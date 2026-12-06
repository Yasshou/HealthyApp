/* =====================================================================
   OPEN FOOD FACTS — recherche de produits du commerce
   ---------------------------------------------------------------------
   Endpoints utilisés (vérifiés en décembre 2026) :
   - Produit par code-barres :
       GET https://world.openfoodfacts.org/api/v2/product/{code}.json?fields=...
   - Recherche plein texte (Search-a-licious, recommandé par OFF) :
       GET https://search.openfoodfacts.org/search?q=...&page_size=...&fields=...
       Le filtre pays s'écrit dans q en syntaxe Lucene : countries:"en:france"
   Règles respectées :
   - Identification de l'app : en-tête X-User-Agent (les navigateurs
     interdisent de modifier le vrai User-Agent ; OFF accepte celui-ci).
   - Max 10 recherches / minute et 15 lectures produit / minute.
   - Cache local des produits et des recherches déjà consultés.
   ===================================================================== */

const OFF = (() => {
  const APP_UA = 'MonPlanRepas/1.0 (PWA perso, sans serveur)';
  const URL_PRODUIT = 'https://world.openfoodfacts.org/api/v2/product/';
  const URL_RECHERCHE = 'https://search.openfoodfacts.org/search';
  const CHAMPS = 'code,product_name,product_name_fr,brands,image_small_url,image_front_small_url,nutriments,serving_quantity,serving_size,quantity';
  const CLE_CACHE = 'mpr_cache_off';

  // ---------- Erreur « parlante » en français ----------
  class ErreurOFF extends Error {
    constructor(type, message) { super(message); this.type = type; }
  }

  // ---------- Limiteur : n appels max par fenêtre de 60 s ----------
  function creerLimiteur(max) {
    const appels = [];
    return () => {
      const maintenant = Date.now();
      while (appels.length && maintenant - appels[0] > 60000) appels.shift();
      if (appels.length >= max) {
        const attente = Math.ceil((60000 - (maintenant - appels[0])) / 1000);
        throw new ErreurOFF('limite', `Trop de recherches d'un coup. Réessayez dans ${attente} s (limite Open Food Facts).`);
      }
      appels.push(maintenant);
    };
  }
  const limiteRecherche = creerLimiteur(10);
  const limiteProduit = creerLimiteur(15);

  // ---------- Cache (localStorage) ----------
  function lireCache() {
    try { return JSON.parse(localStorage.getItem(CLE_CACHE)) || { produits: {}, recherches: {} }; }
    catch { return { produits: {}, recherches: {} }; }
  }
  function ecrireCache(c) {
    // On garde au maximum 200 produits et 50 recherches
    const garder = (obj, n) => Object.fromEntries(
      Object.entries(obj).sort((a, b) => b[1].t - a[1].t).slice(0, n));
    c.produits = garder(c.produits, 200);
    c.recherches = garder(c.recherches, 50);
    try { localStorage.setItem(CLE_CACHE, JSON.stringify(c)); } catch { /* stockage plein : tant pis */ }
  }

  // ---------- Appel réseau avec messages d'erreur clairs ----------
  async function appeler(url) {
    if (!navigator.onLine) throw new ErreurOFF('hors-ligne', 'Pas de connexion internet. La base intégrée et vos produits restent disponibles.');
    let rep;
    try {
      rep = await fetch(url, { headers: { 'X-User-Agent': APP_UA } });
    } catch {
      throw new ErreurOFF('reseau', 'Impossible de joindre Open Food Facts. Vérifiez votre connexion.');
    }
    if (rep.status === 404) throw new ErreurOFF('introuvable', 'Produit introuvable sur Open Food Facts.');
    if (rep.status === 429 || rep.status === 503) throw new ErreurOFF('limite', 'Open Food Facts est surchargé. Réessayez dans une minute.');
    if (!rep.ok) throw new ErreurOFF('serveur', `Erreur Open Food Facts (${rep.status}). Réessayez plus tard.`);
    return rep.json();
  }

  // ---------- Conversion d'un produit OFF vers notre format ----------
  const nombre = (v) => {
    const n = parseFloat(v);
    return Number.isFinite(n) ? Math.round(n * 10) / 10 : null;
  };
  // Les marques arrivent soit en texte « A, B », soit en liste ["xx:A"]
  function nettoyerMarque(brands) {
    if (!brands) return '';
    const liste = Array.isArray(brands) ? brands : String(brands).split(',');
    return liste.map((b) => String(b).replace(/^[a-z]{2}:/, '').trim()).filter(Boolean)[0] || '';
  }
  function convertir(p) {
    const n = p.nutriments || {};
    let kcal = nombre(n['energy-kcal_100g']);
    if (kcal === null && n['energy-kj_100g'] != null) kcal = nombre(n['energy-kj_100g'] / 4.184);
    if (kcal === null && n['energy_100g'] != null) kcal = nombre(n['energy_100g'] / 4.184); // energy_100g est en kJ
    return {
      code: String(p.code || ''),
      nom: (p.product_name_fr || p.product_name || '').trim(),
      marque: nettoyerMarque(p.brands),
      image: p.image_front_small_url || p.image_small_url || '',
      p: nombre(n.proteins_100g),
      l: nombre(n.fat_100g),
      g: nombre(n.carbohydrates_100g),
      kcal,
      fibres: nombre(n.fiber_100g),
      sucres: nombre(n.sugars_100g),
      sel: nombre(n.salt_100g),
      portion: nombre(p.serving_quantity),
      portionTexte: p.serving_size || '',
      quantite: p.quantity || ''
    };
  }

  // ---------- API publique ----------

  /** Cherche un produit par code-barres. Renvoie notre format ou lève ErreurOFF. */
  async function produitParCode(code) {
    code = String(code).replace(/\D/g, '');
    if (code.length < 6) throw new ErreurOFF('code', 'Code-barres invalide (il faut au moins 6 chiffres).');
    const cache = lireCache();
    if (cache.produits[code]) return cache.produits[code].d;
    limiteProduit();
    const json = await appeler(`${URL_PRODUIT}${code}.json?fields=${CHAMPS}`);
    if (json.status !== 1 || !json.product) throw new ErreurOFF('introuvable', 'Produit introuvable sur Open Food Facts.');
    const produit = convertir({ ...json.product, code });
    cache.produits[code] = { t: Date.now(), d: produit };
    ecrireCache(cache);
    return produit;
  }

  /** Recherche plein texte, produits vendus en France en priorité. */
  async function rechercher(texte) {
    texte = texte.trim();
    if (texte.length < 2) return [];
    const cle = texte.toLowerCase();
    const cache = lireCache();
    if (cache.recherches[cle] && Date.now() - cache.recherches[cle].t < 24 * 3600e3) return cache.recherches[cle].d;

    // On retire les caractères spéciaux Lucene pour éviter les erreurs de syntaxe
    const propre = texte.replace(/[+\-!(){}[\]^"~*?:\\/]/g, ' ');
    const url = (q) => `${URL_RECHERCHE}?q=${encodeURIComponent(q)}&page_size=25&langs=fr&fields=${CHAMPS}`;

    limiteRecherche();
    let json = await appeler(url(`${propre} countries:"en:france"`));
    let hits = json.hits || [];
    // Rien en France ? On élargit au monde entier (1 recherche de plus)
    if (!hits.length) {
      limiteRecherche();
      json = await appeler(url(propre));
      hits = json.hits || [];
    }
    const resultats = hits.map(convertir).filter((r) => r.nom || r.marque);
    cache.recherches[cle] = { t: Date.now(), d: resultats };
    ecrireCache(cache);
    return resultats;
  }

  return { produitParCode, rechercher, ErreurOFF };
})();
