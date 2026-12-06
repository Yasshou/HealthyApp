/* =====================================================================
   APPLICATION : version, mises à jour, « Quoi de neuf », réinitialisation
   ---------------------------------------------------------------------
   - VERSION_APP doit être la même que VERSION dans sw.js (« mpr-v » + VERSION_APP).
   - Rechercher les mises à jour : on lit sw.js sur le serveur (sans cache)
     et on compare son numéro de version au nôtre.
   - Une mise à jour remplace seulement les FICHIERS de l'appli (cache du
     service worker) : les données (localStorage + IndexedDB) ne sont jamais
     touchées.
   - Réinitialiser : export proposé, double confirmation (taper EFFACER),
     question sur les données en ligne, puis TOUT est effacé et l'appli
     redémarre comme au premier lancement.
   ===================================================================== */

const VERSION_APP = '3.7.0';

/** Historique « Quoi de neuf » (le plus récent d'abord) */
const NOUVEAUTES = [
  { version: '3.7.0', date: 'décembre 2026', points: [
    'Nutrition en 4 repas (petit-déjeuner, déjeuner, dîner, collation) avec un ＋ par repas, et la part de calories de chaque repas (réglable dans le Profil).',
    'Glisse l’écran pour changer de jour : Hier, Avant-hier… ou Demain pour planifier. Appui sur le jour = calendrier.',
    'Nouvelle fenêtre d’ajout : une seule recherche (mes produits, la base, Open Food Facts), récents et favoris, portions (1 pot, 1 tranche…), boutons ½ / 1 / 2.',
    'Copier le repas d’hier ou d’un autre jour en un appui. La journée s’enregistre toute seule à minuit.',
    'Objectifs « Guidé » ou « Personnalisé » dans le Profil ; appui sur le chiffre des calories de l’accueil pour le changer.',
    'Tes produits enregistrés ne sont plus jamais modifiés tout seuls (recherche, synchronisation).',
    'Carte des muscles : zones plus grandes, muscle le plus proche, zoom (double appui ou pincer) et liste du plus fatigué au plus reposé.',
    'Muscu : programmes favoris en haut et séances qui défilent ; un appui pour commencer.',
    'Chrono et repos justes même après avoir fermé l’appli, avec une notification de fin de repos.'
  ] },
  { version: '3.6.0', date: 'décembre 2026', points: [
    'Fatigue musculaire recalculée à partir de la recherche scientifique (heure de chaque série, proximité de l’échec, charge, rendements décroissants, niveau, âge…), avec la page « Comment c’est calculé ? ».',
    'Questionnaire « Courbatures ? » le lendemain d’une séance : l’appli apprend ton rythme de récupération.',
    'Niveau en musculation (débutant, intermédiaire, confirmé) dans le profil.',
    'Champs de saisie vides avec exemples, unités à droite, clavier numérique, virgule acceptée (75,5).',
    'Barre d’onglets plus rapide.',
    'Journée qui change à minuit pile, flèches pour revoir les jours précédents, semaines du lundi au dimanche partout.',
    'Réglages : numéro de version, recherche de mises à jour, et « Zone de danger » pour tout réinitialiser.'
  ] },
  { version: '3.5.1', date: 'décembre 2026', points: ['Correction de la sauvegarde en ligne (adresse du serveur).'] },
  { version: '3.5', date: 'décembre 2026', points: ['Préparation de l’app iPhone (App Store) : rappels, Apple Santé, widget, scanner natif.'] }
];

const Application = (() => {
  const CLE_VERSION_VUE = 'mpr_version_vue';     // dernière version dont on a montré les nouveautés
  const CLE_BANDEAU = 'mpr_bandeau_maj';         // version pour laquelle le bandeau a déjà été montré
  const CLE_BIENVENUE = 'mpr_bienvenue_vue';
  let distante = null;                            // version trouvée sur le serveur

  /* ---------- Version et mises à jour ---------- */

  /** Lit le numéro de version publié sur le serveur → '3.6.0' (ou null hors ligne) */
  async function versionServeur() {
    if (Natif.estNatif()) return VERSION_APP;     // app iPhone : les mises à jour passent par l'App Store
    try {
      const r = await fetch(`sw.js?verif=${Date.now()}`, { cache: 'no-store' });
      if (!r.ok) return null;
      const m = (await r.text()).match(/VERSION\s*=\s*'mpr-v([^']+)'/);
      return m ? m[1] : null;
    } catch { return null; }
  }

  function afficherEtat(texte) {
    const el = $('#etat-maj');
    if (el) el.textContent = texte || '';
  }

  /** Bouton « Rechercher les mises à jour » */
  async function rechercher(manuel = true) {
    if (manuel) afficherEtat('Recherche…');
    if (!navigator.onLine) { afficherEtat(''); if (manuel) informer('Pas de connexion', 'Connecte-toi à internet pour rechercher une mise à jour.'); return false; }
    distante = await versionServeur();
    if (!distante) { afficherEtat(''); if (manuel) informer('Recherche impossible', 'Le serveur ne répond pas. Réessaie dans un moment.'); return false; }
    if (distante === VERSION_APP) {
      afficherEtat('À jour');
      if (manuel) toast('Tu as la dernière version ✓');
      return false;
    }
    afficherEtat(`${distante} disponible`);
    if (manuel) {
      const ok = await confirmer('Nouvelle version disponible',
        `La version <b>${esc(distante)}</b> est prête (tu as la ${VERSION_APP}). L’appli va redémarrer ; tes données restent intactes.`, 'Mettre à jour', false);
      if (ok) mettreAJour();
    }
    return true;
  }

  /** Installe la nouvelle version puis recharge (les données ne sont pas touchées) */
  async function mettreAJour() {
    toast('Mise à jour en cours…');
    ecrireMaintenant();
    try {
      const reg = await navigator.serviceWorker?.getRegistration();
      if (reg) {
        await reg.update();
        // Le nouveau service worker s'installe puis prend la main (skipWaiting) :
        // app.js recharge alors la page. Sécurité : on recharge nous-mêmes au bout de 8 s.
        setTimeout(() => location.reload(), 8000);
        return;
      }
    } catch { /* pas de service worker : simple rechargement */ }
    location.reload();
  }

  /** Petit bandeau discret (une seule fois par version) */
  function bandeau(version) {
    if (localStorage.getItem(CLE_BANDEAU) === version || $('#bandeau-maj')) return;
    localStorage.setItem(CLE_BANDEAU, version);
    const b = document.createElement('div');
    b.id = 'bandeau-maj';
    b.className = 'bandeau-maj';
    b.setAttribute('role', 'status');
    b.innerHTML = `<span>Nouvelle version disponible</span>
      <button type="button" class="btn btn-petit btn-principal" data-maj>Mettre à jour</button>
      <button type="button" class="btn-icone" data-fermer aria-label="Fermer">✕</button>`;
    b.addEventListener('click', (e) => {
      if (e.target.closest('[data-maj]')) mettreAJour();
      if (e.target.closest('[data-maj], [data-fermer]')) b.remove();
    });
    document.body.appendChild(b);
  }

  /** Fenêtre « Quoi de neuf ? » */
  function ouvrirNouveautes() {
    ouvrirModale(`<h2>Quoi de neuf ?</h2>
      ${NOUVEAUTES.map((n) => `<h3>Version ${esc(n.version)} <small>${esc(n.date)}</small></h3>
        <ul>${n.points.map((p) => `<li>${esc(p)}</li>`).join('')}</ul>`).join('')}
      <div class="pile-boutons"><button class="btn btn-large btn-lien" data-valeur="">Fermer</button></div>`, 'modale-pleine');
  }

  /* ---------- Réinitialisation complète ---------- */

  /** Efface absolument tout sur ce téléphone puis redémarre comme au premier lancement */
  async function toutEffacerLocal() {
    try { await Natif.enregistrerRappels({ seance: false }); await Natif.annulerFinRepos(); } catch { /* web */ }
    try { Muscu.oublierSeance(); } catch { /* rien en cours */ }
    try { await Base.toutEffacer(); } catch { /* base déjà vide */ }
    // Bases IndexedDB, caches du service worker, service worker, stockages
    try {
      const bases = indexedDB.databases ? await indexedDB.databases() : [];
      await Promise.all(bases.map((b) => b.name && new Promise((ok) => { const r = indexedDB.deleteDatabase(b.name); r.onsuccess = r.onerror = r.onblocked = () => ok(); })));
    } catch { /* navigateur ancien */ }
    try { for (const c of await caches.keys()) await caches.delete(c); } catch { /* pas de cache */ }
    try { for (const r of (await navigator.serviceWorker?.getRegistrations()) || []) await r.unregister(); } catch { /* pas de SW */ }
    window.__reinitialisation = true;              // empêche la sauvegarde automatique à la fermeture
    localStorage.clear();
    sessionStorage.clear();
    location.replace(location.pathname);
  }

  async function reinitialiser() {
    // 1. Proposer d'exporter d'abord
    const choix = await ouvrirModale(`<h2>Réinitialiser l’application</h2>
      <p>Tout sera effacé de ce téléphone : menus, produits, profil, poids, mensurations, photos, programmes, séances, badges, mascotte et réglages.</p>
      <p><b>Veux-tu d’abord exporter une sauvegarde ?</b> Tu pourras la réimporter plus tard.</p>
      <div class="pile-boutons">
        <button class="btn btn-large btn-principal" data-valeur="exporter">Exporter mes données d’abord</button>
        <button class="btn btn-large btn-secondaire texte-danger" data-valeur="continuer">Continuer sans exporter</button>
        <button class="btn btn-large btn-lien" data-valeur="">Annuler</button>
      </div>`, 'modale-petite');
    if (!choix) return;
    if (choix === 'exporter') $('#btn-export-json').click();

    // 2. Double confirmation : taper EFFACER
    const promesse = ouvrirModale(`<h2>Dernière confirmation</h2>
      <p>Cette action est <b>définitive</b>. Pour confirmer, tape <b>EFFACER</b> ci-dessous.</p>
      <input class="input-ligne champ-effacer" id="champ-effacer" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="EFFACER" aria-label="Tape EFFACER pour confirmer">
      <div class="pile-boutons">
        <button class="btn btn-large btn-danger" id="btn-effacer-ok" data-valeur="ok" disabled>Tout effacer</button>
        <button class="btn btn-large btn-lien" data-valeur="">Annuler</button>
      </div>`, 'modale-petite');
    const champ = $('#champ-effacer');
    champ?.addEventListener('input', () => { $('#btn-effacer-ok').disabled = champ.value.trim().toUpperCase() !== 'EFFACER'; });
    setTimeout(() => champ?.focus(), 300);
    if ((await promesse) !== 'ok') return;

    // 3. Données en ligne ?
    if (Sync.configure() && Sync.connecte()) {
      const enLigne = await ouvrirModale(`<h2>Effacer aussi les données en ligne ?</h2>
        <p>Tu es connecté à la sauvegarde en ligne. Ton compte n’est pas supprimé dans les deux cas.</p>
        <div class="pile-boutons">
          <button class="btn btn-large btn-danger" data-valeur="oui">Oui, effacer aussi en ligne</button>
          <button class="btn btn-large btn-secondaire" data-valeur="local">Seulement sur ce téléphone</button>
          <button class="btn btn-large btn-lien" data-valeur="">Annuler</button>
        </div>`, 'modale-petite');
      if (!enLigne) return;
      if (enLigne === 'oui') {
        if (!navigator.onLine) { informer('Pas de connexion', 'Connecte-toi à internet pour effacer les données en ligne. Rien n’a été effacé.'); return; }
        try { await Sync.effacerDonneesEnLigne(); }
        catch (e) { informer('Effacement en ligne impossible', `Rien n’a été effacé. Réessaie dans un moment (${esc(e.message)}).`); return; }
      }
      try { await Sync.deconnecter(); } catch { /* hors ligne : la session locale est effacée quand même */ }
    }
    toast('Effacement…');
    await toutEffacerLocal();
  }

  /* ---------- Premier lancement : écran de bienvenue ---------- */
  async function bienvenue() {
    if (localStorage.getItem(CLE_BIENVENUE)) return;
    localStorage.setItem(CLE_BIENVENUE, '1');
    if (Base.get('profil', 'moi') || Base.liste('seances').length) return;   // déjà utilisateur
    const ok = await ouvrirModale(`<div class="bienvenue">
        <div class="bienvenue-icone" aria-hidden="true">👋</div>
        <h2>Bienvenue !</h2>
        <p>Commence par créer ton profil : sexe, âge, taille et poids. L’appli pourra alors calculer tes besoins et suivre ta récupération.</p>
        <div class="pile-boutons">
          <button class="btn btn-large btn-principal" data-valeur="profil">Créer mon profil</button>
          <button class="btn btn-large btn-lien" data-valeur="">Plus tard</button>
        </div></div>`, 'modale-petite');
    if (ok === 'profil') allerA('ecran-profil');
  }

  /* ---------- Démarrage ---------- */
  function demarrer() {
    $('#version-app').textContent = VERSION_APP;
    $$('.version-texte').forEach((e) => { e.textContent = VERSION_APP; });
    $('#btn-maj')?.addEventListener('click', () => rechercher(true));
    $('#btn-nouveautes')?.addEventListener('click', ouvrirNouveautes);
    // Après une mise à jour : petit message (une fois) avec « Quoi de neuf »
    const vue = localStorage.getItem(CLE_VERSION_VUE);
    localStorage.setItem(CLE_VERSION_VUE, VERSION_APP);
    if (vue && vue !== VERSION_APP) setTimeout(() => toast(`Appli mise à jour (${VERSION_APP}) : Réglages › Quoi de neuf ?`), 1500);
    // Vérification automatique discrète à l'ouverture
    setTimeout(async () => { if (await rechercher(false)) bandeau(distante); }, 4000);
    setTimeout(bienvenue, 800);
  }
  document.addEventListener('DOMContentLoaded', demarrer);

  return { VERSION: VERSION_APP, rechercher, mettreAJour, ouvrirNouveautes, reinitialiser, toutEffacerLocal };
})();
