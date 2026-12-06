/* =====================================================================
   MON PLAN REPAS — logique de l'application
   ---------------------------------------------------------------------
   Organisation du fichier :
     1. Constantes et état (données enregistrées)
     2. Outils (format des nombres, échappement HTML, calculs)
     3. Sauvegarde (localStorage)
     4. Écran Menu : tableau, lignes, totaux, progression
     5. Choix d'un aliment (liste déroulante avec recherche)
     6. Écran Mes produits : scan, recherche OFF, fiche, liste
     7. Écran Réglages : objectifs, thème, export/import, réinitialiser
     8. Fenêtres (modale, confirmation, saisie de texte, toast)
     9. Démarrage
   ===================================================================== */

'use strict';

/* ---------- 1. Constantes et état ---------- */

const CLE_STOCKAGE = 'mpr_donnees_v1';

/* Les 4 repas de la journée (v3.7). Les anciennes rubriques « Compléments »
   et « Autres » sont regroupées dans « Collation » (voir js/nutrition.js). */
const SECTIONS = [
  { cle: 'petitdej',  nom: 'Petit-déjeuner', icone: '☀️' },
  { cle: 'dejeuner',  nom: 'Déjeuner',       icone: '🍽️' },
  { cle: 'diner',     nom: 'Dîner',          icone: '🌙' },
  { cle: 'collation', nom: 'Collation',      icone: '🍎' }
];

const MACROS = [
  { cle: 'kcal', nom: 'Calories',  court: 'kcal', unite: 'kcal' },
  { cle: 'p',    nom: 'Protéines', court: 'P',    unite: 'g' },
  { cle: 'l',    nom: 'Lipides',   court: 'L',    unite: 'g' },
  { cle: 'g',    nom: 'Glucides',  court: 'G',    unite: 'g' }
];

const OBJECTIFS_DEFAUT = { kcal: 2000, p: 140, l: 65, g: 210 };

let etat = null;            // toutes les données enregistrées

/* ---------- 2. Outils ---------- */

const $ = (sel, racine = document) => racine.querySelector(sel);
const $$ = (sel, racine = document) => [...racine.querySelectorAll(sel)];

/** Identifiant unique court */
const nouvelId = (prefixe = '') => prefixe + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

/** Échappe le texte avant de l'insérer dans du HTML (sécurité) */
function esc(texte) {
  return String(texte ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

/** Nombre au format français : 1 décimale max (ou 0 pour les kcal) */
const fmt = (n, dec = 1) => (Number(n) || 0).toLocaleString('fr-FR', { maximumFractionDigits: dec });
const fmtMacro = (cle, n) => fmt(n, cle === 'kcal' ? 0 : 1);

/** Arrondi pour les champs de saisie (le point décimal est obligatoire dans <input type=number>) */
const arrondi = (n, dec = 2) => Math.round((Number(n) || 0) * 10 ** dec) / 10 ** dec;

/** Texte sans accents ni majuscules, pour la recherche */
const normaliser = (t) => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** Lit un nombre saisi (accepte la virgule) ; renvoie null si vide/invalide */
function lireNombre(v) {
  if (v === null || v === undefined || String(v).trim() === '') return null;
  const n = parseFloat(String(v).replace(',', '.'));
  return Number.isFinite(n) && n >= 0 ? n : null;
}

/* ---------- Champs numériques (partout dans l'appli) ----------
   Les champs de nombres sont des champs texte avec un clavier numérique
   (inputmode="numeric" : chiffres seuls ; inputmode="decimal" : chiffres + virgule).
   - On accepte la virgule ET le point (75,5 ou 75.5), lus par lireNombre().
   - On retire tout caractère qui n'est pas un chiffre (ou un séparateur décimal).
   - Toucher un champ qui contient déjà une valeur la sélectionne entièrement :
     on tape directement la nouvelle valeur. */
const CHAMP_NOMBRE = 'input[inputmode="numeric"], input[inputmode="decimal"]';
document.addEventListener('input', (e) => {
  const c = e.target;
  if (!c.matches?.(CHAMP_NOMBRE) || c.type !== 'text') return;
  const decimal = c.inputMode === 'decimal';
  let v = c.value.replace(decimal ? /[^0-9.,]/g : /[^0-9]/g, '');
  if (decimal) {
    // Un seul séparateur décimal
    const i = v.search(/[.,]/);
    if (i >= 0) v = v.slice(0, i + 1) + v.slice(i + 1).replace(/[.,]/g, '');
  }
  if (v !== c.value) c.value = v;
}, true);   // phase de capture : nettoyé AVANT que les autres écouteurs lisent la valeur
document.addEventListener('focusin', (e) => {
  const c = e.target;
  // setSelectionRange (plutôt que select()) : plus fiable sur iPhone
  if (c.matches?.(CHAMP_NOMBRE) && c.value) setTimeout(() => { try { c.setSelectionRange(0, c.value.length); } catch { /* champ disparu */ } }, 10);
});

/** Retrouve un aliment (base intégrée ou Mes produits) à partir de son id */
function trouverAliment(id) {
  if (!id) return null;
  if (id.startsWith('p_')) return etat.produits.find((p) => p.id === id) || null;
  return ALIMENTS_BASE.find((a) => a.id === id) || null;
}

/** LE calcul : valeurs nutritionnelles pour `grammes` d'un aliment (valeurs /100 g) */
function calculer(aliment, grammes) {
  const r = { p: 0, l: 0, g: 0, kcal: 0 };
  if (!aliment || !grammes) return r;
  for (const m of MACROS) r[m.cle] = (Number(aliment[m.cle]) || 0) * grammes / 100;
  return r;
}

const additionner = (a, b) => ({ p: a.p + b.p, l: a.l + b.l, g: a.g + b.g, kcal: a.kcal + b.kcal });
const ZERO = () => ({ p: 0, l: 0, g: 0, kcal: 0 });

/* ---------- 3. Sauvegarde ---------- */

/** Crée un menu à partir du modèle « Jour type » (ou vide) */
function creerMenu(nom, modele = null) {
  const sections = {};
  for (const s of SECTIONS) {
    sections[s.cle] = (modele?.[s.cle] || []).map(([alimentId, grammes]) => ({ id: nouvelId('l'), alimentId, grammes }));
  }
  return { id: nouvelId('m'), nom, sections };
}
/* Les « menus types » ont été supprimés de l'écran (v3.7) ; etat.menus reste
   dans les données (anciennes sauvegardes, synchronisation) mais n'est plus affiché. */

function etatInitial() {
  const jourType = creerMenu('Jour type', MENU_JOUR_TYPE);
  return { version: 1, objectifs: { ...OBJECTIFS_DEFAUT }, produits: [], menus: [jourType], menuActifId: jourType.id, theme: 'auto', style: 'boxe',
    modeObjectifs: 'guide', repartition: { ...REPARTITION_DEFAUT }, recents: [], favoris: [], planifies: {}, produitsSuppr: {} };
}

/** Vérifie et complète des données lues (stockage ou import) */
function valider(d) {
  if (!d || typeof d !== 'object' || !Array.isArray(d.menus) || !d.menus.length) throw new Error('Fichier non reconnu');
  d.objectifs = { ...OBJECTIFS_DEFAUT, ...(d.objectifs || {}) };
  d.produits = Array.isArray(d.produits) ? d.produits.filter((p) => p && p.id && p.nom) : [];
  // Anciennes rubriques (Compléments, Autres) regroupées dans Collation : rien n'est perdu
  const normaliserSections = (m) => { m.sections = sectionsNormalisees(m.sections); };
  d.menus.forEach((m) => {
    m.id = m.id || nouvelId('m');
    m.nom = m.nom || 'Menu';
    normaliserSections(m);
  });
  if (!d.menus.some((m) => m.id === d.menuActifId)) d.menuActifId = d.menus[0].id;
  // Journée en cours (ajoutée en version 2.5)
  if (d.jour && typeof d.jour === 'object' && /^\d{4}-\d{2}-\d{2}$/.test(d.jour.date)) normaliserSections(d.jour);
  else delete d.jour;
  // v3.7 : objectifs guidés / personnalisés, répartition des repas, récents, favoris, jours planifiés
  d.modeObjectifs = ['guide', 'perso'].includes(d.modeObjectifs) ? d.modeObjectifs : 'perso';   // anciens utilisateurs : on garde leurs objectifs
  d.repartition = { ...REPARTITION_DEFAUT, ...(d.repartition || {}) };
  d.recents = Array.isArray(d.recents) ? d.recents.filter((r) => r && r.id) : [];
  d.favoris = Array.isArray(d.favoris) ? d.favoris.filter(Boolean) : [];
  d.produitsSuppr = d.produitsSuppr && typeof d.produitsSuppr === 'object' ? d.produitsSuppr : {};
  const planifies = {};
  for (const [date, j] of Object.entries(d.planifies || {})) if (/^\d{4}-\d{2}-\d{2}$/.test(date) && j) planifies[date] = { date, sections: sectionsNormalisees(j.sections) };
  d.planifies = planifies;
  d.theme = ['auto', 'light', 'dark'].includes(d.theme) ? d.theme : 'auto';
  d.style = STYLES_THEME.some((x) => x.id === d.style) ? d.style : 'boxe';
  d.version = 1;
  return d;
}

function charger() {
  try {
    const brut = localStorage.getItem(CLE_STOCKAGE);
    etat = brut ? valider(JSON.parse(brut)) : etatInitial();
  } catch (e) {
    console.warn('Données illisibles, on repart de zéro', e);
    etat = etatInitial();
  }
}

let minuteurSauvegarde = null;
/** Sauvegarde automatique (regroupée toutes les 300 ms) */
function sauvegarder() {
  nutritionModifiee();
  clearTimeout(minuteurSauvegarde);
  minuteurSauvegarde = setTimeout(ecrireMaintenant, 300);
}
/**
 * Date de la dernière modification FAITE PAR L'UTILISATEUR (pour la
 * synchronisation : la plus récente gagne). Les écritures automatiques
 * (démarrage, mise en arrière-plan) ne changent pas cette date.
 */
const CLE_MAJ_NUTRITION = 'mpr_nutrition_maj';
function nutritionModifiee() {
  localStorage.setItem(CLE_MAJ_NUTRITION, String(Date.now()));
  if (typeof Sync !== 'undefined') Sync.marquer('nutrition', 'etat');
}
function ecrireMaintenant() {
  clearTimeout(minuteurSauvegarde);
  if (window.__reinitialisation) return;     // réinitialisation en cours : surtout ne rien réécrire
  try { localStorage.setItem(CLE_STOCKAGE, JSON.stringify(etat)); }
  catch { toast('⚠️ Impossible d\'enregistrer : stockage du téléphone plein ?'); }
}

/* ---------- 6. Écran Mes produits ---------- */

function afficherProduits() {
  const liste = $('#liste-produits');
  const filtre = normaliser($('#filtre-produits').value || '');
  $('#compteur-produits').textContent = etat.produits.length ? `(${etat.produits.length})` : '';
  $('#zone-filtre-produits').hidden = etat.produits.length < 6;
  const produits = etat.produits.filter((p) => !filtre || normaliser(`${p.nom} ${p.marque || ''}`).includes(filtre));
  liste.innerHTML = produits.length ? produits.map((p) => `
    <li class="swipeout produit-ligne" data-id="${esc(p.id)}">
      <div class="swipeout-content">
        <a class="item-link item-content" role="button" tabindex="0" data-action="modifier">
          <div class="item-media">${imageProduit(p.image)}</div>
          <div class="item-inner"><div class="item-title">${esc(p.nom)}${p.marque ? ` <span class="marque">${esc(p.marque)}</span>` : ''}
            <div class="item-footer">${fmt(p.kcal, 0)} kcal · P ${fmt(p.p)} · L ${fmt(p.l)} · G ${fmt(p.g)} /100 g${p.piece ? ` · portion ${fmt(p.piece)} g` : ''}</div></div></div>
        </a>
      </div>
      <div class="swipeout-actions-right"><a class="color-red" data-action="supprimer">Supprimer</a></div>
    </li>`).join('')
    : `<li class="item-content"><div class="item-inner"><div class="item-title vide-liste">${etat.produits.length ? 'Aucun produit ne correspond.' : 'Aucun produit pour l’instant. Scanne ou recherche un produit ci-dessus.'}</div></div></li>`;

  $('#bandeau-retour').hidden = true;
}

/** N'affiche que des images https (sécurité) */
function imageProduit(url) {
  return /^https:\/\//.test(url || '')
    ? `<img class="vignette" src="${esc(url)}" alt="" loading="lazy" referrerpolicy="no-referrer">`
    : '<span class="vignette vignette-vide" aria-hidden="true">🥫</span>';
}

function brancherProduits() {
  // Scanner, recherche Open Food Facts, code tapé, création à la main
  $('#actions-produits').addEventListener('click', (e) => {
    const b = e.target.closest('[data-action]');
    if (!b) return;
    const a = b.dataset.action;
    if (a === 'scanner') ouvrirScanner();
    if (a === 'rechercher') ouvrirRechercheOFF();
    if (a === 'code') saisirCode();
    if (a === 'main') ouvrirFiche({});
  });

  // Gros bouton en haut : créer un produit à la main
  $('#btn-ajout-produit').addEventListener('click', () => ouvrirFiche({}));

  // Filtre de mes produits
  $('#filtre-produits').addEventListener('input', afficherProduits);

  // Modifier (toucher) / supprimer (glisser à gauche) un de mes produits
  $('#liste-produits').addEventListener('click', async (e) => {
    const b = e.target.closest('[data-action]');
    if (!b) return;
    const li = b.closest('.produit-ligne');
    const p = etat.produits.find((x) => x.id === li?.dataset.id);
    if (!p) return;
    if (b.dataset.action === 'modifier') ouvrirFiche({ ...p });
    if (b.dataset.action === 'supprimer') {
      const ok = await confirmer(`Supprimer « ${esc(p.nom)} » ?`,
        'Les journées déjà enregistrées gardent leurs valeurs. Cette action est définitive.', 'Supprimer');
      if (!ok) { IOS.app?.swipeout.close(li); return; }
      etat.produits = etat.produits.filter((x) => x.id !== p.id);
      etat.produitsSuppr = { ...(etat.produitsSuppr || {}), [p.id]: Date.now() };   // ne revient pas à la synchronisation
      etat.favoris = (etat.favoris || []).filter((x) => x !== p.id);
      sauvegarder();
      const fin = () => { afficherProduits(); afficherMenu(); toast('Produit supprimé'); };
      if (IOS.app) IOS.app.swipeout.delete(li, fin); else fin();
    }
  });
}

/** Code-barres tapé à la main (petite fenêtre) */
async function saisirCode() {
  const code = await demanderTexte('Code-barres', 'ex. 3017620422003', '', 'numeric');
  if (code) chercherCode(code.replace(/\s/g, ''));
}

/** Feuille de recherche dans Open Food Facts (par nom ou marque) */
function ouvrirRechercheOFF() {
  ouvrirModale(`
    <div class="feuille-barre">
      <span></span>
      <h2>Open Food Facts</h2>
      <button type="button" class="btn-barre gras" data-valeur="">OK</button>
    </div>
    <div class="recherche-ios recherche-collante"><svg class="icone-trait" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg><input type="search" id="input-recherche" placeholder="ex. skyr, poulet Isla Délice" autocomplete="off" enterkeyhint="search" aria-label="Rechercher un produit"></div>
    <p id="etat-recherche" class="pied-liste" aria-live="polite">Tape au moins 3 lettres. Touche un produit pour vérifier sa fiche.</p>
    <div class="list list-strong inset list-dividers-ios liste-ios"><ul id="resultats-recherche"></ul></div>`, 'modale-pleine');

  // Recherche : on attend 700 ms après la dernière frappe (debounce)
  let minuteur = null;
  let derniere = '';
  const champ = $('#input-recherche');
  champ.addEventListener('input', (e) => {
    clearTimeout(minuteur);
    const texte = e.target.value.trim();
    if (texte.length < 3) { $('#etat-recherche').textContent = texte ? 'Tape au moins 3 lettres…' : ''; $('#resultats-recherche').innerHTML = ''; return; }
    $('#etat-recherche').textContent = '…';
    minuteur = setTimeout(() => { if (texte !== derniere) { derniere = texte; lancerRecherche(texte); } }, 700);
  });
  champ.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { clearTimeout(minuteur); derniere = e.target.value.trim(); champ.blur(); lancerRecherche(derniere); }
  });
  // Choix d'un résultat : sa fiche s'ouvre à la place
  $('#resultats-recherche').addEventListener('click', (e) => {
    const b = e.target.closest('[data-index]');
    if (b) ouvrirFicheOuEnregistre(resultatsCourants[b.dataset.index]);
  });
  if (window.matchMedia('(pointer: fine)').matches) champ.focus();
}

let resultatsCourants = [];

async function lancerRecherche(texte) {
  const etatEl = $('#etat-recherche');
  const liste = $('#resultats-recherche');
  if (!liste) return;                       // feuille fermée entre-temps
  etatEl.textContent = 'Recherche en cours…';
  try {
    resultatsCourants = await OFF.rechercher(texte);
    // On ignore une réponse arrivée trop tard (l'utilisateur a retapé)
    if (!liste.isConnected || $('#input-recherche')?.value.trim() !== texte) return;
    etatEl.textContent = resultatsCourants.length ? `${resultatsCourants.length} résultat(s) — touche un produit pour vérifier sa fiche` : 'Aucun produit trouvé. Tu peux le créer à la main.';
    liste.innerHTML = resultatsCourants.map((r, i) => `
      <li><a class="item-link item-content" role="button" tabindex="0" data-index="${i}">
        <div class="item-media">${imageProduit(r.image)}</div>
        <div class="item-inner"><div class="item-title">${esc(r.nom || 'Sans nom')}${r.marque ? ` <span class="marque">${esc(r.marque)}</span>` : ''}
          <div class="item-footer">${r.kcal != null ? `${fmt(r.kcal, 0)} kcal · P ${fmt(r.p)} g /100 g` : 'Valeurs incomplètes'}${r.quantite ? ` · ${esc(r.quantite)}` : ''}</div></div></div>
      </a></li>`).join('');
  } catch (err) {
    etatEl.textContent = err.message || 'Erreur pendant la recherche.';
    liste.innerHTML = '';
  }
}

/** Recherche par code-barres puis ouverture de la fiche */
async function chercherCode(code) {
  toast('Recherche du produit…', 1500);
  try {
    // Déjà dans Mes produits : on utilise TA version (jamais écrasée par Open Food Facts)
    const enregistre = etat.produits.find((p) => p.code && p.code === code);
    if (enregistre) { apresProduitChoisi(enregistre, true); return; }
    const produit = await OFF.produitParCode(code);
    // Venu du bouton « scanner » d'un repas et valeurs complètes : enregistré tel quel, puis quantité
    if (retourAjout && produit.nom && produit.p != null && produit.l != null && produit.g != null) { apresProduitChoisi(enregistrerProduitOFF(produit)); return; }
    ouvrirFiche({ ...produit });
  } catch (err) {
    if (err.type === 'introuvable') {
      const ok = await confirmer('Produit introuvable', `Le code ${esc(code)} n'est pas dans Open Food Facts. Voulez-vous le créer à la main ?`, 'Créer le produit', false);
      if (ok) ouvrirFiche({ code: String(code).replace(/\D/g, '') });
    } else {
      await informer('Oups', esc(err.message || 'Erreur inconnue.'));
    }
  }
}

async function ouvrirScanner() {
  // App iPhone : scanner natif plein écran (plus rapide, marche même avec peu de lumière)
  if (Natif.scannerNatifDispo()) {
    let code = null;
    try { code = await Natif.scannerCode(); }
    catch (err) {
      await informer('Caméra indisponible', `${esc(err?.message || 'Le scanner n’a pas pu s’ouvrir.')} Autorise la caméra dans Réglages › Mon Plan Repas.`);
      saisirCode();
      return;
    }
    if (code) { IOS.haptique('succes'); chercherCode(code); }
    return;
  }
  const promesse = ouvrirModale(`
    <h2>Scanner un code-barres</h2>
    <p class="aide">Placez le code-barres dans le cadre, bien éclairé.</p>
    <div class="zone-camera" id="zone-camera"><div class="chargement">Ouverture de la caméra…</div></div>
    <button class="btn btn-large btn-lien" data-valeur="">Annuler</button>`);
  let code = null;
  try {
    code = await Promise.race([Scanner.demarrer($('#zone-camera')), promesse.then(() => null)]);
  } catch (err) {
    Scanner.arreter();
    fermerModale();
    await informer('Caméra indisponible', esc(err.message));
    saisirCode();
    return;
  }
  Scanner.arreter();
  if (code) {
    fermerModale();
    IOS.haptique('succes');
    chercherCode(code);
  }
}

/** Résultat Open Food Facts touché dans « Mes produits » : déjà enregistré → ta fiche, sinon la fiche OFF à vérifier */
function ouvrirFicheOuEnregistre(r) {
  const enregistre = etat.produits.find((p) => p.code && p.code === r.code);
  if (enregistre) { toast('Déjà dans Mes produits : voici tes valeurs'); ouvrirFiche({ ...enregistre }); return; }
  ouvrirFiche({ ...r });
}

/** Un produit vient d'être choisi / enregistré : si on venait d'un repas, on y retourne pour la quantité */
function apresProduitChoisi(produit, dejaEnregistre = false) {
  if (retourAjout) {
    const r = retourAjout; retourAjout = null;
    if (sousEcranNutrition !== 'ecran-menu') allerA('ecran-menu');
    apresFeuille(() => choisirAliment(r.cle, { date: r.date, alimentId: produit.id }));
    return;
  }
  if (dejaEnregistre) { toast('Déjà dans Mes produits : voici tes valeurs'); ouvrirFiche({ ...produit }); }
}

/** Fiche produit modifiable avant enregistrement */
async function ouvrirFiche(p) {
  const existant = p.id ? true : false;
  const champ = (nom, label, valeur, attrs = '') =>
    `<label>${label}<input name="${nom}" value="${valeur ?? ''}" ${attrs}></label>`;
  const num = (nom, label, valeur, requis = false) =>
    champ(nom, label, valeur, `type="text" inputmode="decimal" min="0" step="any" ${requis ? 'required' : ''}`);

  const promesse = ouvrirModale(`
    <form class="fiche" id="form-fiche" novalidate>
      <div class="fiche-entete">
        ${imageProduit(p.image)}
        <div><h2>${existant ? 'Modifier le produit' : 'Vérifier et enregistrer'}</h2>
        ${p.code ? `<small class="aide">Code-barres : ${esc(p.code)}</small>` : ''}</div>
      </div>
      <p class="aide">Corrigez les valeurs si besoin (comparez avec l'étiquette du paquet).</p>
      ${champ('nom', 'Nom du produit *', esc(p.nom), 'required autocomplete="off"')}
      ${champ('marque', 'Marque', esc(p.marque), 'autocomplete="off"')}
      <fieldset><legend>Valeurs pour 100 g</legend>
        <div class="grille-fiche">
          ${num('p', 'Protéines (g) *', p.p, true)}
          ${num('l', 'Lipides (g) *', p.l, true)}
          ${num('g', 'Glucides (g) *', p.g, true)}
          ${num('kcal', 'Calories (kcal)', p.kcal)}
          ${num('fibres', 'Fibres (g)', p.fibres)}
          ${num('sucres', 'dont sucres (g)', p.sucres)}
          ${num('sel', 'Sel (g)', p.sel)}
        </div>
      </fieldset>
      <fieldset><legend>Portion (facultatif)</legend>
        <div class="grille-fiche">
          ${num('piece', 'Poids d\'une portion (g)', p.piece ?? p.portion)}
          ${champ('unite', 'Nom de la portion', esc(p.unite || 'portion'), 'autocomplete="off"')}
        </div>
      </fieldset>
      <p class="erreur" id="erreur-fiche" aria-live="assertive"></p>
      <div class="boutons-fiche">
        <button type="button" class="btn btn-lien" data-valeur="">Annuler</button>
        <button type="submit" class="btn btn-principal">Enregistrer</button>
      </div>
    </form>`, 'modale-pleine');

  $('#form-fiche').addEventListener('submit', (e) => {
    e.preventDefault();
    const f = new FormData(e.target);
    const nom = String(f.get('nom')).trim();
    const v = {};
    for (const k of ['p', 'l', 'g', 'kcal', 'fibres', 'sucres', 'sel', 'piece']) v[k] = lireNombre(f.get(k));
    const err = $('#erreur-fiche');
    if (!nom) { err.textContent = 'Le nom est obligatoire.'; return; }
    if (v.p === null || v.l === null || v.g === null) { err.textContent = 'Protéines, lipides et glucides sont obligatoires (mettez 0 si besoin).'; return; }
    if (v.p + v.l + v.g > 100.5) { err.textContent = 'Protéines + lipides + glucides dépassent 100 g pour 100 g : vérifiez les valeurs.'; return; }
    // Calories manquantes : on les calcule (4 kcal/g P et G, 9 kcal/g L)
    if (v.kcal === null) v.kcal = Math.round(v.p * 4 + v.g * 4 + v.l * 9);
    fermerModale(JSON.stringify({ nom, marque: String(f.get('marque')).trim(), unite: String(f.get('unite')).trim() || 'portion', ...v }));
  });

  const resultat = await promesse;
  if (!resultat) return;
  const donnees = JSON.parse(resultat);

  // Seul TOI modifies un produit : on ne met à jour que celui ouvert depuis sa fiche (même id).
  // maj = date de ta modification (sert à la synchronisation : ta dernière version gagne).
  let produit = p.id ? etat.produits.find((x) => x.id === p.id) : etat.produits.find((x) => p.code && x.code === p.code);
  if (produit) Object.assign(produit, donnees, { maj: Date.now() });
  else {
    produit = { id: nouvelId('p_'), code: p.code || '', image: /^https:\/\//.test(p.image || '') ? p.image : '', ...donnees, maj: Date.now() };
    etat.produits.unshift(produit);
  }
  if (!(produit.piece > 0)) delete produit.piece;
  sauvegarder();
  afficherProduits();
  toast(`« ${produit.nom} » enregistré dans Mes produits`);

  // Si on venait d'un repas (Créer / scanner) : retour à ce repas pour choisir la quantité
  if (retourAjout) apresProduitChoisi(produit);
  else afficherMenu();
}

/* ---------- 7. Écran Réglages ---------- */

function afficherReglages() {
  $$('#choix-theme button').forEach((b) => b.setAttribute('aria-checked', b.dataset.theme === etat.theme));
  // Styles : une ligne par style, coche à droite sur celui choisi (comme les listes de choix iOS)
  $('#choix-style').innerHTML = STYLES_THEME.map((x) => `
    <li><button type="button" role="radio" class="item-content choix-ligne" data-style="${x.id}" aria-checked="${x.id === etat.style}">
      <div class="item-media"><span class="pastilles-style"><i style="background:${x.accent}"></i></span></div>
      <div class="item-inner"><div class="item-title">${x.nom}<div class="item-footer">${x.description}</div></div>
        <div class="item-after">${x.id === etat.style ? IOS.icone('coche') : ''}</div></div>
    </button></li>`).join('');
}

/* ---------- Thème : style (couleurs, polices) + mode clair / sombre ----------
   Les couleurs elles-mêmes sont dans css/themes.css. Ici on pose seulement
   data-style et data-mode sur <html>. */
const STYLES_THEME = [
  { id: 'boxe', nom: 'Rouge', description: 'L’accent « Salle de boxe » (par défaut)', accent: '#E63946' },
  { id: 'framboise', nom: 'Framboise', description: 'Rouge rosé vif', accent: '#FA2D48' },
  { id: 'energie', nom: 'Bleu électrique', description: 'Énergie', accent: '#2F5BFF' },
  { id: 'orange', nom: 'Orange', description: 'Orange sport', accent: '#FF5A1F' },
  { id: 'jaune', nom: 'Jaune', description: 'Jaune pro', accent: '#FFD400' },
  { id: 'pop', nom: 'Turquoise', description: 'Pop', accent: '#00B8A9' }
];
const sombreSysteme = window.matchMedia('(prefers-color-scheme: dark)');

function appliquerTheme() {
  const sombre = etat.theme === 'dark' || (etat.theme === 'auto' && sombreSysteme.matches);
  const html = document.documentElement;
  html.dataset.style = etat.style;
  html.dataset.mode = sombre ? 'sombre' : 'clair';
  // Mémo pour le prochain lancement : appliqué dès le chargement, sans éclair (voir index.html)
  try { localStorage.setItem('mpr_theme', JSON.stringify({ style: etat.style, theme: etat.theme })); } catch { /* stockage plein : sans gravité */ }
  html.classList.toggle('dark', sombre);
  // Couleur de la barre du navigateur (une seule balise, sans condition de mode)
  const st = STYLES_THEME.find((x) => x.id === etat.style) || STYLES_THEME[0];
  const metas = $$('meta[name="theme-color"]');
  metas.forEach((m, i) => { if (i > 0) m.parentNode.removeChild(m); });
  if (metas[0]) { metas[0].removeAttribute('media'); metas[0].content = sombre ? '#000000' : '#F2F2F7'; }
  // Framework7 : mode sombre et accent des composants iOS
  IOS.theme(st.accent, sombre);
}
// « Auto » : suit le téléphone s'il change de mode pendant que l'app est ouverte
sombreSysteme.addEventListener?.('change', () => { if (etat.theme === 'auto') appliquerTheme(); });

function telecharger(nomFichier, contenu, type) {
  const url = URL.createObjectURL(new Blob([contenu], { type }));
  const a = Object.assign(document.createElement('a'), { href: url, download: nomFichier });
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
const dateDuJour = () => aujourdhui();   // date LOCALE (jamais toISOString, qui donne l'heure de Londres)

/** CSV lisible par Excel en français : séparateur « ; », virgule décimale, BOM UTF-8 */
function exporterCSV() {
  const menu = obtenirJour();
  const n = (x, d = 1) => String(arrondi(x, d)).replace('.', ',');
  const cellule = (t) => `"${String(t ?? '').replace(/"/g, '""')}"`;
  const lignes = [['Section', 'Aliment', 'Marque', 'Quantité', 'Unité', 'Grammes', 'Protéines (g)', 'Lipides (g)', 'Glucides (g)', 'Calories (kcal)'].map(cellule).join(';')];
  for (const s of SECTIONS) {
    for (const l of menu.sections[s.cle]) {
      const { a, nom, marque, v } = valeursLigne(l);
      if (!nom) continue;
      lignes.push([cellule(s.nom), cellule(nom), cellule(marque), a?.piece ? n(l.grammes / a.piece, 2) : '', cellule(a?.piece ? a.unite || 'portion' : ''),
        n(l.grammes), n(v.p), n(v.l), n(v.g), n(v.kcal, 0)].join(';'));
    }
    const t = totalSection(menu, s.cle);
    lignes.push([cellule(`Sous-total ${s.nom}`), '', '', '', '', '', n(t.p), n(t.l), n(t.g), n(t.kcal, 0)].join(';'));
  }
  const t = totalJour(menu);
  lignes.push([cellule('TOTAL'), '', '', '', '', '', n(t.p), n(t.l), n(t.g), n(t.kcal, 0)].join(';'));
  const o = objectifsDuJour(menu);
  lignes.push([cellule('Objectifs'), '', '', '', '', '', n(o.p), n(o.l), n(o.g), n(o.kcal, 0)].join(';'));
  const nomFichier = `journee-${menu.date}.csv`;
  telecharger(nomFichier, '﻿' + lignes.join('\r\n'), 'text/csv;charset=utf-8');
  toast('Fichier CSV téléchargé');
}

function brancherReglages() {
  $('#choix-theme').addEventListener('click', (e) => {
    const b = e.target.closest('[data-theme]');
    if (!b) return;
    etat.theme = b.dataset.theme;
    appliquerTheme(); afficherReglages(); sauvegarder();
  });

  $('#choix-style').addEventListener('click', (e) => {
    const b = e.target.closest('[data-style]');
    if (!b) return;
    etat.style = b.dataset.style;
    appliquerTheme(); afficherReglages(); sauvegarder();
  });

  // Sauvegarde complète : nutrition (localStorage) + musculation/profil (IndexedDB)
  $('#btn-export-json').addEventListener('click', () => {
    const sauvegarde = { format: 'mon-plan-repas', version: 2, date: new Date().toISOString(), nutrition: etat, docs: Base.tousLesDocs() };
    telecharger(`mon-plan-repas-sauvegarde-${dateDuJour()}.json`, JSON.stringify(sauvegarde), 'application/json');
    toast('Sauvegarde téléchargée');
  });

  $('#btn-import-json').addEventListener('click', () => $('#input-import').click());
  $('#input-import').addEventListener('change', async (e) => {
    const fichier = e.target.files[0];
    e.target.value = '';
    if (!fichier) return;
    try {
      const brut = JSON.parse(await fichier.text());
      // Version 2 : { nutrition, docs } — version 1 (ancienne) : nutrition seule
      const v2 = brut && brut.format === 'mon-plan-repas';
      const donnees = valider(v2 ? brut.nutrition : brut);
      const docs = v2 && Array.isArray(brut.docs) ? brut.docs : null;
      const nbSeances = docs ? docs.filter((d) => d.col === 'seances' && !d.suppr).length : 0;
      const ok = await confirmer('Importer ces données ?',
        `${donnees.menus.length} menu(s), ${donnees.produits.length} produit(s)${docs ? `, ${nbSeances} séance(s)` : ''}. Tes données actuelles seront remplacées${docs ? '' : ' (la partie musculation reste inchangée)'}.`, 'Importer');
      if (!ok) return;
      etat = donnees;
      ecrireMaintenant();
      nutritionModifiee();
      if (docs) {
        Muscu.oublierSeance();
        // Connecté en ligne : les données importées doivent gagner sur celles du serveur
        if (Sync.connecte()) { const t = Date.now(); docs.forEach((d) => { d.maj = t; }); }
        await Base.remplacerTout(docs);
        if (Sync.connecte()) Sync.premiereConnexion();
        setTimeout(() => location.reload(), Sync.connecte() ? 1500 : 0);
        return;
      }
      toutAfficher();
      toast('Données importées ✓');
    } catch {
      informer('Import impossible', 'Ce fichier n\'est pas une sauvegarde Mon Plan Repas valide.');
    }
  });

  // (l'export CSV de la journée est en bas de l'écran Journal)

  // Zone de danger : export proposé, taper EFFACER, données en ligne ? (js/application.js)
  $('#btn-reset').addEventListener('click', () => Application.reinitialiser());
  $('#btn-supprimer-compte').addEventListener('click', supprimerMonCompte);

  // Bouton « Installer » (Android / Chrome ordinateur)
  let invite = null;
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); invite = e; $('#btn-installer').hidden = false; });
  $('#btn-installer').addEventListener('click', async () => {
    if (!invite) return;
    invite.prompt();
    await invite.userChoice;
    invite = null; $('#btn-installer').hidden = true;
  });
}

/* ---------- 8. Fenêtres ---------- */

let resoudreModale = null;
let feuilleOuverte = null;   // fenêtre iOS (Framework7 « sheet ») actuellement ouverte

/**
 * Ouvre une fenêtre avec du HTML → Promise (valeur du bouton [data-valeur] touché, ou null).
 * - Petites fenêtres (classe « modale-petite ») : alerte iOS au centre de l'écran.
 * - Toutes les autres : feuille iOS qui glisse depuis le bas, avec une poignée ;
 *   on la ferme en la tirant vers le bas (ou en touchant le fond).
 */
function ouvrirModale(html, classe = '') {
  if (resoudreModale) fermerModale(null);
  const promesse = new Promise((ok) => { resoudreModale = ok; });
  if (classe.includes('modale-petite') || !IOS.app) {
    const d = $('#modale');
    d.className = `modale ${classe}`;
    d.innerHTML = `<div class="modale-contenu">${html}</div>`;
    d.showModal();
    return promesse;
  }
  // Une feuille encore en train de se fermer ne doit pas garder ses id (doublons)
  $$('.feuille:not(.feuille-profil)').forEach((f) => f.querySelectorAll('[id]').forEach((x) => x.removeAttribute('id')));
  const feuille = IOS.app.sheet.create({
    content: `<div class="sheet-modal feuille ${classe}">
        <div class="swipe-handler" aria-hidden="true"></div>
        <div class="sheet-modal-inner"><div class="page-content modale-contenu">${html}</div></div>
      </div>`,
    backdrop: true,
    closeByBackdropClick: true,
    swipeToClose: true,
    // Roue de sélection : on ne ferme qu'en tirant la poignée (sinon tourner la roue fermerait la feuille)
    swipeHandler: classe.includes('feuille-roue') ? '.swipe-handler' : undefined,
    push: classe.includes('modale-pleine'),
    animate: !IOS.reduireAnimations(),
    on: {
      // Fermée par un geste (glisser vers le bas, fond) : la promesse renvoie null
      close: () => {
        if (feuilleOuverte === feuille) { feuilleOuverte = null; Scanner.arreter(); const r = resoudreModale; resoudreModale = null; if (r) r(null); }
        // Sécurité : fermée pendant son ouverture, la feuille ne reçoit pas « closed » → on la retire quand même
        setTimeout(() => { if (!feuille.destroyed && !feuille.opened) feuille.destroy(); }, 900);
      },
      closed: () => setTimeout(() => feuille.destroy(), 0)
    }
  });
  feuilleOuverte = feuille;
  feuille.open();
  // Boutons [data-valeur] : ferment la fenêtre et renvoient leur valeur
  feuille.el.addEventListener('click', (e) => {
    const b = e.target.closest('[data-valeur]');
    if (b) { e.preventDefault(); fermerModale(b.dataset.valeur); }
  });
  return promesse;
}

function fermerModale(valeur = null) {
  const r = resoudreModale; resoudreModale = null;
  const d = $('#modale');
  if (d.open) d.close();
  if (feuilleOuverte) { const f = feuilleOuverte; feuilleOuverte = null; f.close(); }
  if (r) r(valeur);
}

function brancherModale() {
  const d = $('#modale');
  d.addEventListener('click', (e) => {
    const b = e.target.closest('[data-valeur]');
    if (b) { e.preventDefault(); fermerModale(b.dataset.valeur); return; }
    if (e.target === d) fermerModale(null); // clic sur le fond
  });
  // Fermeture par la touche Échap / le geste retour : on coupe la caméra.
  // (Si une autre fenêtre s'est rouverte entre-temps, on ne la touche pas.)
  d.addEventListener('close', () => { Scanner.arreter(); if (!d.open && !feuilleOuverte && resoudreModale) fermerModale(null); });
}

/** Confirmation dans la page (remplace confirm()) → Promise<boolean> */
async function confirmer(titre, message, libelleOk = 'Confirmer', danger = true) {
  const r = await ouvrirModale(`
    <h2>${titre}</h2><p>${message}</p>
    <div class="boutons-fiche">
      <button class="btn btn-lien" data-valeur="">Annuler</button>
      <button class="btn ${danger ? 'btn-danger-plein' : 'btn-principal'}" data-valeur="ok">${esc(libelleOk)}</button>
    </div>`, 'modale-petite');
  return r === 'ok';
}

/** Message d'information (remplace alert()) */
function informer(titre, message) {
  return ouvrirModale(`<h2>${esc(titre)}</h2><p>${message}</p>
    <div class="boutons-fiche"><button class="btn btn-principal" data-valeur="ok">OK</button></div>`, 'modale-petite');
}

/** Saisie d'un texte (remplace prompt()) → Promise<string|null> */
async function demanderTexte(titre, placeholder, valeur, clavier = 'text') {
  const promesse = ouvrirModale(`
    <form id="form-texte"><h2>${esc(titre)}</h2>
      <input id="champ-texte" maxlength="60" inputmode="${clavier}" placeholder="${esc(placeholder)}" value="${esc(valeur)}" required autocomplete="off">
      <div class="boutons-fiche">
        <button type="button" class="btn btn-lien" data-valeur="">Annuler</button>
        <button type="submit" class="btn btn-principal">OK</button>
      </div></form>`, 'modale-petite');
  const champ = $('#champ-texte');
  champ.focus(); champ.select();
  $('#form-texte').addEventListener('submit', (e) => { e.preventDefault(); fermerModale(champ.value.trim() || null); });
  return promesse;
}

let minuteurToast = null;
function toast(message, duree = 2500) {
  const t = $('#toast');
  t.textContent = message;
  t.classList.add('visible');
  clearTimeout(minuteurToast);
  minuteurToast = setTimeout(() => t.classList.remove('visible'), duree);
}

/* ---------- 9. Navigation et démarrage ---------- */

const SOUS_ECRANS_NUTRITION = ['ecran-menu', 'ecran-produits'];
let sousEcranNutrition = 'ecran-menu';

/** Affiche un onglet (ou un sous-onglet de Nutrition : menu, produits, objectifs) */
function allerA(idEcran) {
  if (idEcran === 'ecran-profil' || idEcran === 'ecran-objectifs') { ouvrirProfil(); return; }   // les objectifs sont dans le Profil
  if (SOUS_ECRANS_NUTRITION.includes(idEcran)) { sousEcranNutrition = idEcran; idEcran = 'ecran-nutrition'; }
  // Change d'onglet (l'onglet se dessine alors via rendreOnglet), ou redessine celui affiché
  if (!IOS.montrerOnglet(idEcran)) rendreOnglet(idEcran);
  hautDePage();
}

/* ---------- Profil : feuille plein écran ouverte par le bouton rond en haut à droite ----------
   La section #ecran-profil (formulaires, réglages…) est DÉPLACÉE dans la feuille
   à l'ouverture, puis remise à sa place (#reserve-profil) à la fermeture :
   ses écouteurs d'événements restent branchés, rien n'est recréé. */
let feuilleProfil = null;

function ouvrirProfil() {
  const section = $('#ecran-profil');
  if (!IOS.app) { $('#reserve-profil').hidden = false; section.scrollIntoView(); rendreOnglet('ecran-profil'); return; }
  if (feuilleProfil) return;
  IOS.haptique('leger');
  feuilleProfil = IOS.app.sheet.create({
    content: `<div class="sheet-modal feuille modale-pleine feuille-profil" role="dialog" aria-label="Profil">
        <div class="swipe-handler" aria-hidden="true"></div>
        <div class="sheet-modal-inner"><div class="page-content modale-contenu">
          <div class="feuille-barre feuille-barre-collante"><span></span><h2>Profil</h2><button type="button" class="btn-barre gras" data-fermer-profil>OK</button></div>
        </div></div>
      </div>`,
    backdrop: true,
    closeByBackdropClick: true,
    swipeToClose: true,
    push: true,
    animate: !IOS.reduireAnimations(),
    on: {
      // Fermeture demandée : filet de sécurité si l'animation n'arrive pas au bout
      // (app passée en arrière-plan pendant la fermeture, par exemple)
      close: () => { const f = feuilleProfil; setTimeout(() => ranger(f), 900); },
      closed: () => ranger(feuilleProfil)
    }
  });
  /* Remet la section Profil à sa place et détruit la feuille (une seule fois) */
  function ranger(f) {
    if (!f || f !== feuilleProfil) return;   // déjà rangée
    feuilleProfil = null;
    $('#reserve-profil').appendChild(section);
    // Si l'animation a été interrompue, on nettoie aussi le fond sombre et l'effet « poussé »
    document.documentElement.classList.remove('with-modal-sheet-push', 'with-modal-sheet-push-closing');
    $$('.sheet-backdrop.backdrop-in').forEach((b) => b.classList.remove('backdrop-in'));
    const el = f.el;
    setTimeout(() => { try { f.destroy(); } catch { /* déjà détruite */ } el?.remove(); }, 0);
    Accueil.afficher();                      // prénom, objectifs… ont pu changer
  }
  feuilleProfil.el.querySelector('.page-content').appendChild(section);
  feuilleProfil.el.querySelector('[data-fermer-profil]').addEventListener('click', () => feuilleProfil?.close());
  feuilleProfil.open();               // la feuille entre dans la page ici…
  rendreOnglet('ecran-profil');       // … on peut alors remplir les champs du Profil
}

/** Affiche confidentialite.html dans une feuille (même texte que la page publiée en ligne) */
async function ouvrirConfidentialite() {
  let contenu = '<p>Impossible d’afficher la politique de confidentialité pour le moment.</p>';
  try {
    const html = await (await fetch('confidentialite.html')).text();
    const page = new DOMParser().parseFromString(html, 'text/html').querySelector('main');
    if (page) contenu = page.innerHTML;
  } catch { /* hors ligne sans cache : message ci-dessus */ }
  await ouvrirModale(`<div class="page-legale">${contenu}</div>
    <button class="btn btn-large btn-principal" data-valeur="ok">OK</button>`, 'modale-pleine');
}

/** Efface toutes les données de ce téléphone puis relance l'app */
/** Efface TOUTES les données de ce téléphone et redémarre comme au premier lancement */
async function effacerTout() {
  if (Sync.connecte()) { try { await Sync.deconnecter(); } catch { /* hors ligne */ } }
  await Application.toutEffacerLocal();
}

/** « Supprimer mon compte » (obligatoire pour l'App Store quand on peut créer un compte) */
async function supprimerMonCompte() {
  if (Sync.configure() && Sync.connecte()) {
    const ok = await confirmer('Supprimer ton compte ?',
      'Ton compte en ligne et <b>toutes les données sauvegardées en ligne</b> (menus, séances, photos…) seront supprimés définitivement. Cette action est irréversible.', 'Supprimer mon compte');
    if (!ok) return;
    if (!navigator.onLine) { informer('Pas de connexion', 'Connecte-toi à internet pour supprimer ton compte.'); return; }
    try { await Sync.supprimerCompte(); }
    catch (e) {
      informer('Suppression impossible', e.status === 404
        ? 'La fonction « supprimer-compte » n’est pas encore installée sur ton serveur Supabase : suis le guide « Supprimer mon compte » du README.'
        : `Réessaie dans un moment (${esc(e.message)}).`);
      return;
    }
    toast('Compte en ligne supprimé');
    if (await confirmer('Effacer aussi ce téléphone ?', 'Ton compte en ligne n’existe plus. Veux-tu aussi effacer toutes les données de ce téléphone ?', 'Tout effacer')) await effacerTout();
    return;
  }
  const ok = await confirmer('Supprimer mes données ?',
    'Tu n’as pas de compte en ligne : tes données sont seulement sur ce téléphone. Elles seront <b>toutes effacées</b> (menus, produits, profil, séances, photos). Pense à exporter avant. Action définitive.', 'Tout effacer');
  if (ok) await effacerTout();
}

/** Dessine le contenu d'un onglet quand il s'affiche */
function rendreOnglet(idEcran) {
  if (idEcran === 'ecran-nutrition') {
    $$('.sous-ecran').forEach((e) => e.classList.toggle('actif', e.id === sousEcranNutrition));
    $$('#sous-nav-nutrition button').forEach((b) => b.setAttribute('aria-checked', b.dataset.sous === sousEcranNutrition));
    if (sousEcranNutrition === 'ecran-produits') afficherProduits();
  }
  if (idEcran === 'ecran-accueil') Accueil.afficher();
  if (idEcran === 'ecran-muscu') Muscu.afficher();
  if (idEcran === 'ecran-progres') Progres.afficher();
  if (idEcran === 'ecran-profil') { Profil.afficher(); afficherReglages(); Muscu.afficherReglagesMuscu(); Recompenses.afficherReglages(); }
}

/**
 * « Tirer pour actualiser » : synchronise avec la sauvegarde en ligne (si elle
 * est activée et qu'on est connecté), passe à la nouvelle journée si minuit est
 * passé, puis redessine l'onglet. Hors ligne, on redessine simplement.
 */
async function actualiser(idEcran) {
  if (Sync.configure() && Sync.connecte() && navigator.onLine) await Sync.synchroniser();
  verifierJour();
  if (idEcran === 'ecran-nutrition') afficherMenu();
  rendreOnglet(idEcran);
}

function toutAfficher() {
  verifierJour();          // nouvelle journée si on a passé minuit
  appliquerTheme();
  afficherMenu();
  afficherProduits();
  afficherReglages();
  Profil.afficher();
  Muscu.afficher();
  Muscu.afficherReglagesMuscu();
  Recompenses.afficherReglages();
  Progres.afficher();
  Accueil.afficher();
}

/** Des données sont arrivées d'un autre appareil : on redessine (sans gêner une saisie en cours) */
function rafraichirApresSync() {
  const actif = document.activeElement;
  if (actif && actif.matches('input, textarea, select')) {
    actif.addEventListener('blur', () => setTimeout(rafraichirApresSync, 100), { once: true });
    return;
  }
  toutAfficher();
}

function majHorsLigne() { $('#hors-ligne').hidden = navigator.onLine; }

async function demarrer() {
  // Données nutrition déjà présentes avant la synchronisation : date « très ancienne »
  // (ainsi, une vraie modification faite ailleurs passera devant)
  if (localStorage.getItem(CLE_STOCKAGE) && !localStorage.getItem(CLE_MAJ_NUTRITION)) localStorage.setItem(CLE_MAJ_NUTRITION, '1');
  charger();
  ecrireMaintenant(); // enregistre le « Jour type » dès le premier lancement
  await Base.ouvrir(); // données musculation, profil, poids (IndexedDB)
  // Composants iOS (Framework7) : grands titres, onglets, gestes
  const st = STYLES_THEME.find((x) => x.id === etat.style) || STYLES_THEME[0];
  IOS.init({ accent: st.accent, sombre: document.documentElement.classList.contains('dark'), quandOnglet: rendreOnglet, quandActualiser: actualiser });
  // Icônes au trait des lignes de réglages (<span data-ico="…">)
  $$('[data-ico]').forEach((e) => { e.innerHTML = IOS.icone(e.dataset.ico); });
  brancherModale();
  brancherMenu();
  brancherProduits();
  brancherReglages();
  Profil.brancher();
  Muscu.init();
  Accueil.brancher();
  Progres.brancher();
  Recompenses.brancherReglages();
  Sync.brancherReglages();
  $$('#sous-nav-nutrition button').forEach((b) => b.addEventListener('click', () => allerA(b.dataset.sous)));
  // Bouton rond de profil (en haut à droite des 4 onglets)
  document.addEventListener('click', (e) => { if (e.target.closest('[data-ouvrir-profil]')) ouvrirProfil(); });
  Profil.majBoutonsProfil();
  // Politique de confidentialité : affichée dans l'app (marche aussi hors ligne)
  $('#btn-confidentialite').addEventListener('click', ouvrirConfidentialite);
  // Liens internes <a data-aller="ecran-…">
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[data-aller]');
    if (a) { e.preventDefault(); allerA(a.dataset.aller); }
  });
  window.addEventListener('online', majHorsLigne);
  window.addEventListener('offline', majHorsLigne);
  // Sauvegarde immédiate quand on quitte / met l'app en arrière-plan
  document.addEventListener('visibilitychange', () => { if (document.hidden) ecrireMaintenant(); else if (verifierJour()) rafraichirApresSync(); });
  // Passage de minuit pendant que l'app est ouverte : nouvelle journée À 00:00:00 pile
  // (minuteur réglé sur le prochain minuit, + une vérification chaque minute au cas où
  // le téléphone aurait mis l'app en pause).
  const programmerMinuit = () => {
    clearTimeout(programmerMinuit.id);
    programmerMinuit.id = setTimeout(() => { if (verifierJour()) rafraichirApresSync(); programmerMinuit(); }, DateLocale.prochainMinuit() - Date.now() + 20);
  };
  programmerMinuit();
  setInterval(() => { if (verifierJour()) rafraichirApresSync(); }, 60e3);
  majHorsLigne();
  toutAfficher();
  // Une séance était en cours quand l'app a été fermée : on y retourne
  // Sauvegarde en ligne (si configurée dans js/config.js et si l'utilisateur est connecté)
  Sync.init(rafraichirApresSync);
  // Badges éventuellement gagnés hors séance (journal nutrition…), sans notification
  Recompenses.verifierBadges();
  if (Muscu.seanceEnCours()) Muscu.ouvrirSeance();
  // Petit message du coach (1 par jour au maximum, jamais pendant une séance)
  else Coach.ouverture();

  // Fonctions de l'iPhone (app de l'App Store) : rappels, Apple Santé, widget
  Natif.init();

  // Service worker = fonctionnement hors ligne + installation
  // (inutile dans l'app iPhone : ses fichiers sont déjà dans l'app)
  if (!Natif.estNatif() && 'serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
    // Quand une nouvelle version de l'app est installée, on recharge une fois pour l'utiliser
    // (les données et la séance en cours sont sauvegardées, rien n'est perdu).
    const avaitUneVersion = !!navigator.serviceWorker.controller;
    let recharge = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!avaitUneVersion || recharge) return;
      recharge = true;
      ecrireMaintenant();
      location.reload();
    });
    navigator.serviceWorker.register('sw.js').catch((e) => console.warn('Service worker non enregistré', e));
  }
}

document.addEventListener('DOMContentLoaded', demarrer);
