/* =====================================================================
   BASE LOCALE (IndexedDB) pour la musculation, le profil, le poids…
   ---------------------------------------------------------------------
   Pourquoi IndexedDB ? L'historique des séances et les photos peuvent
   devenir gros ; localStorage est limité à ~5 Mo.
   (La partie nutrition reste dans localStorage, comme avant.)

   Chaque donnée est un « document » rangé dans une « collection » :
     { col: 'seances', id: 's_abc', maj: 1733300000000, suppr: false, data: {...} }
   - maj   = date de dernière modification (servira à la synchronisation)
   - suppr = vrai si supprimé (on garde une trace pour la synchronisation)
   - La collection 'photos' (photos de progression) est PRIVÉE : elle
     reste sur ce téléphone et ne sera synchronisée que si l'option
     séparée « sauvegarder mes photos en ligne » est activée.

   Utilisation (tout est en mémoire après Base.ouvrir()) :
     Base.liste('programmes')            → tableau des données
     Base.get('profil', 'moi')           → une donnée ou null
     Base.mettre('programmes', objet)    → enregistre (objet.id obligatoire)
     Base.supprimer('programmes', id)
   ===================================================================== */

const Base = (() => {
  const NOM_BASE = 'mon-plan-repas';
  const STORE = 'docs';
  let idb = null;                 // connexion IndexedDB (null = mode secours localStorage)
  const memoire = new Map();      // clé "col|id" → document
  const CLE_SECOURS = 'mpr_base_secours';
  const ecouteurs = new Set();    // fonctions appelées à chaque modification

  const cle = (col, id) => `${col}|${id}`;

  function ouvrirIDB() {
    return new Promise((ok, ko) => {
      if (!('indexedDB' in window)) return ko(new Error('IndexedDB absent'));
      const req = indexedDB.open(NOM_BASE, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(STORE);
      req.onsuccess = () => ok(req.result);
      req.onerror = () => ko(req.error);
    });
  }

  function toutLireIDB() {
    return new Promise((ok, ko) => {
      const tx = idb.transaction(STORE, 'readonly');
      const req = tx.objectStore(STORE).getAll();
      req.onsuccess = () => ok(req.result || []);
      req.onerror = () => ko(req.error);
    });
  }

  function ecrireIDB(doc) {
    return new Promise((ok, ko) => {
      const tx = idb.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).put(doc, cle(doc.col, doc.id));
      tx.oncomplete = ok;
      tx.onerror = () => ko(tx.error);
    });
  }

  function viderIDB() {
    return new Promise((ok, ko) => {
      const tx = idb.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).clear();
      tx.oncomplete = ok;
      tx.onerror = () => ko(tx.error);
    });
  }

  // Mode secours (navigation privée très ancienne…) : tout dans localStorage
  function ecrireSecours() {
    try { localStorage.setItem(CLE_SECOURS, JSON.stringify([...memoire.values()])); }
    catch { if (typeof toast === 'function') toast('⚠️ Stockage plein : exportez vos données'); }
  }

  /** À appeler une fois au démarrage */
  async function ouvrir() {
    try {
      idb = await ouvrirIDB();
      (await toutLireIDB()).forEach((d) => memoire.set(cle(d.col, d.id), d));
    } catch (e) {
      console.warn('IndexedDB indisponible, mode secours', e);
      idb = null;
      try { (JSON.parse(localStorage.getItem(CLE_SECOURS)) || []).forEach((d) => memoire.set(cle(d.col, d.id), d)); }
      catch { /* rien */ }
    }
    // Demande au navigateur de ne pas effacer nos données (utile sur iPhone)
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  }

  function liste(col) {
    const res = [];
    for (const d of memoire.values()) if (d.col === col && !d.suppr) res.push(d.data);
    return res;
  }

  function get(col, id) {
    const d = memoire.get(cle(col, id));
    return d && !d.suppr ? d.data : null;
  }

  /** Enregistre un document (copie profonde pour éviter les surprises) */
  function mettre(col, data, maj = Date.now()) {
    if (!data || !data.id) throw new Error('id manquant');
    const doc = { col, id: data.id, maj, suppr: false, data: JSON.parse(JSON.stringify(data)) };
    return enregistrer(doc);
  }

  function supprimer(col, id) {
    return enregistrer({ col, id, maj: Date.now(), suppr: true, data: null });
  }

  function enregistrer(doc) {
    memoire.set(cle(doc.col, doc.id), doc);
    ecouteurs.forEach((f) => { try { f(doc); } catch (e) { console.error(e); } });
    if (idb) return ecrireIDB(doc).catch((e) => { console.error(e); if (typeof toast === 'function') toast('⚠️ Enregistrement impossible'); });
    ecrireSecours();
    return Promise.resolve();
  }

  /** Tous les documents (y compris supprimés) : pour l'export et la synchro */
  const tousLesDocs = () => [...memoire.values()];

  /** Remplace tout le contenu (import d'une sauvegarde) */
  async function remplacerTout(docs) {
    memoire.clear();
    if (idb) await viderIDB();
    for (const d of docs) {
      if (!d || !d.col || !d.id) continue;
      memoire.set(cle(d.col, d.id), d);
      if (idb) await ecrireIDB(d);
    }
    if (!idb) ecrireSecours();
  }

  async function toutEffacer() { await remplacerTout([]); }

  const surModification = (f) => ecouteurs.add(f);

  /** Document brut (avec maj et suppr), même supprimé : pour la synchronisation */
  const brut = (col, id) => memoire.get(cle(col, id)) || null;

  /**
   * Enregistre un document venu du serveur (synchronisation) SANS prévenir
   * les écouteurs : sinon il serait renvoyé au serveur en boucle.
   */
  function appliquerDistant(doc) {
    memoire.set(cle(doc.col, doc.id), doc);
    if (idb) return ecrireIDB(doc).catch((e) => console.error(e));
    ecrireSecours();
    return Promise.resolve();
  }

  return { ouvrir, liste, get, mettre, supprimer, tousLesDocs, remplacerTout, toutEffacer, surModification, brut, appliquerDistant };
})();
