/* =====================================================================
   NATIF — les fonctions de l'iPhone quand l'app tourne en app iOS
   (Capacitor). Dans le navigateur, tout ici ne fait simplement rien :
   l'app web continue de marcher comme avant.

   - Notifications locales : fin du repos (même app fermée), rappels de
     séance, rappel mensuel des mesures.
   - Apple Santé : pesées (écriture + lecture), séances de musculation.
   - Appareil photo natif : scan de code-barres, photos.
   - Widget d'écran d'accueil : calories restantes + séance du jour.
   (Les vibrations natives sont dans IOS.haptique, js/ios.js.)
   ===================================================================== */

const Natif = (() => {
  const cap = () => window.Capacitor;
  /** Vrai seulement dans l'app iPhone (pas dans Safari ni sur ordinateur) */
  const estNatif = () => !!cap()?.isNativePlatform?.();

  const plugins = {};
  /** Accès à un plugin natif ; null hors de l'app iPhone */
  function plugin(nom) {
    if (!estNatif()) return null;
    if (!plugins[nom]) {
      try { plugins[nom] = cap().Plugins?.[nom] || cap().registerPlugin?.(nom) || null; } catch { plugins[nom] = null; }
    }
    return plugins[nom];
  }
  /** Appel natif sans jamais faire planter l'app : renvoie null en cas d'échec */
  async function essayer(fn) {
    try { return await fn(); } catch (e) { console.warn('[Natif]', e?.message || e); return null; }
  }

  /** « 2026-12-05 » à l'heure locale */
  const jourLocal = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

  /* -----------------------------------------------------------------
     1. NOTIFICATIONS LOCALES
     ----------------------------------------------------------------- */
  const ID_REPOS = 1000;          // fin du repos
  const ID_SEANCE = 2000;         // + 1 à 7 : rappels de séance (un par jour de la semaine)
  const ID_MESURES = 3000;        // rappel mensuel des mesures

  const notifs = () => plugin('LocalNotifications');

  /**
   * Demande l'autorisation (une seule fois : ensuite iOS se souvient de la réponse).
   * demander = false : vérifie seulement, sans afficher la question d'Apple.
   */
  async function autoriserNotifications(demander = true) {
    const N = notifs();
    if (!N) return false;
    const etat = await essayer(() => N.checkPermissions());
    if (etat?.display === 'granted') return true;
    if (etat?.display === 'denied' || !demander) return false;
    const rep = await essayer(() => N.requestPermissions());
    return rep?.display === 'granted';
  }

  async function annuler(ids) {
    const N = notifs();
    if (N && ids.length) await essayer(() => N.cancel({ notifications: ids.map((id) => ({ id })) }));
  }

  /** Programme l'alerte « repos terminé » (s'affiche même si l'app est fermée) */
  async function programmerFinRepos(finMs, texte = 'Repos terminé, c’est reparti !') {
    const N = notifs();
    if (!N) return;
    await annuler([ID_REPOS]);
    if (finMs - Date.now() < 2000) return;                  // trop court pour valoir une notification
    if (!(await autoriserNotifications())) return;
    await essayer(() => N.schedule({ notifications: [{
      id: ID_REPOS, title: 'Repos terminé', body: texte,
      schedule: { at: new Date(finMs), allowWhileIdle: true }, threadIdentifier: 'repos'
    }] }));
  }
  const annulerFinRepos = () => annuler([ID_REPOS]);

  /* Réglages des rappels (propres à ce téléphone) */
  const CLE_RAPPELS = 'mpr_rappels';
  const RAPPELS_DEFAUT = { seance: false, heure: '18:00', jours: [1, 3, 5] };   // 1 = lundi … 7 = dimanche
  function reglagesRappels() {
    try { return { ...RAPPELS_DEFAUT, ...JSON.parse(localStorage.getItem(CLE_RAPPELS) || '{}') }; } catch { return { ...RAPPELS_DEFAUT }; }
  }
  function enregistrerRappels(r) {
    localStorage.setItem(CLE_RAPPELS, JSON.stringify(r));
    return programmerRappels(true);
  }

  /**
   * (Re)programme les rappels répétés : séance (jours et heure choisis)
   * et mesures (le 1er du mois à 10 h, si le rappel mensuel est activé).
   * Au démarrage (demander = false), on ne pose pas la question des notifications :
   * elle vient au bon moment (premier repos, ou activation d'un rappel).
   */
  async function programmerRappels(demander = false) {
    const N = notifs();
    if (!N) return;
    await annuler([1, 2, 3, 4, 5, 6, 7].map((j) => ID_SEANCE + j).concat(ID_MESURES));
    const r = reglagesRappels();
    const mesures = (typeof Base !== 'undefined' ? Base.get('reglages', 'progres') : null)?.rappelMensuel !== false;
    if (!r.seance && !mesures) return;
    if (!(await autoriserNotifications(demander))) return;
    const [h, m] = r.heure.split(':').map(Number);
    const liste = [];
    if (r.seance) {
      for (const j of r.jours) {
        // Capacitor compte les jours de 1 (dimanche) à 7 (samedi)
        liste.push({ id: ID_SEANCE + j, title: 'C’est l’heure de ta séance 💪', body: 'Ton programme t’attend. Touche pour commencer.',
          schedule: { on: { weekday: (j % 7) + 1, hour: h, minute: m }, repeats: true }, threadIdentifier: 'seance' });
      }
    }
    if (mesures) {
      liste.push({ id: ID_MESURES, title: 'Le point du mois', body: 'Prends tes mesures et tes photos de progression : 5 minutes suffisent.',
        schedule: { on: { day: 1, hour: 10, minute: 0 }, repeats: true }, threadIdentifier: 'mesures' });
    }
    if (liste.length) await essayer(() => N.schedule({ notifications: liste }));
  }

  /* -----------------------------------------------------------------
     2. APPLE SANTÉ (plugin maison « MonPlan », natif-ios/App/MonPlanPlugin.swift)
     ----------------------------------------------------------------- */
  const CLE_SANTE = 'mpr_sante';
  const monPlan = () => plugin('MonPlan');
  function reglagesSante() {
    try { return { actif: false, dernierImport: 0, ...JSON.parse(localStorage.getItem(CLE_SANTE) || '{}') }; } catch { return { actif: false, dernierImport: 0 }; }
  }
  const sauverSante = (s) => localStorage.setItem(CLE_SANTE, JSON.stringify(s));
  const santeActive = () => estNatif() && reglagesSante().actif;

  async function santeDisponible() {
    const P = monPlan();
    if (!P) return false;
    return !!(await essayer(() => P.santeDisponible()))?.disponible;
  }

  /** Active la liaison : fenêtre d'autorisation d'Apple, puis import du poids */
  async function activerSante() {
    const P = monPlan();
    if (!P) return false;
    const rep = await essayer(() => P.santeAutoriser());
    if (!rep) return false;
    sauverSante({ ...reglagesSante(), actif: true });
    await importerPoids();
    return true;
  }
  function desactiverSante() { sauverSante({ ...reglagesSante(), actif: false }); }

  /** Envoie une pesée vers Santé : { id, date: '2026-12-05', kg } */
  async function ecrirePoids(p) {
    if (!santeActive()) return;
    const [a, mo, j] = p.date.split('-').map(Number);
    const quand = p.date === jourLocal() ? Date.now() : new Date(a, mo - 1, j, 8).getTime();
    await essayer(() => monPlan().santeEcrirePoids({ kg: p.kg, date: quand, id: p.id }));
  }

  /** À la première activation : envoie vers Santé les pesées déjà notées (jamais deux fois) */
  async function exporterPeseesUneFois(liste) {
    const reg = reglagesSante();
    if (!santeActive() || reg.exporte) return;
    for (const p of liste) if (p.source !== 'sante') await ecrirePoids(p);
    sauverSante({ ...reglagesSante(), exporte: true });
  }

  /**
   * Récupère les pesées des autres apps (balance connectée…). Un jour qui a
   * déjà une pesée dans l'app n'est pas modifié. Renvoie le nombre ajouté.
   */
  async function importerPoids() {
    if (!santeActive() || typeof Base === 'undefined') return 0;
    const reg = reglagesSante();
    const depuis = reg.dernierImport || Date.now() - 365 * 86400000;
    const rep = await essayer(() => monPlan().santeLirePoids({ depuis }));
    if (!rep) return 0;
    let n = 0;
    for (const s of rep.pesees || []) {
      const date = jourLocal(new Date(s.date));
      if (Base.get('poids', 'p_' + date)) continue;
      await Base.mettre('poids', { id: 'p_' + date, date, kg: Math.round(s.kg * 10) / 10, source: 'sante' });
      n++;
    }
    sauverSante({ ...reglagesSante(), dernierImport: Date.now() });
    return n;
  }

  /** Enregistre une séance terminée comme entraînement de musculation */
  async function enregistrerSeance(seance) {
    if (!santeActive() || !seance?.debut || !seance?.fin) return;
    await essayer(() => monPlan().santeEnregistrerSeance({ debut: seance.debut, fin: seance.fin, nom: seance.nom || 'Musculation' }));
  }

  /* -----------------------------------------------------------------
     3. APPAREIL PHOTO ET SCANNER NATIFS
     ----------------------------------------------------------------- */
  const scannerNatifDispo = () => !!plugin('BarcodeScanner');

  /** Ouvre le scanner d'Apple/Google ML Kit. Renvoie le code, ou null si annulé */
  async function scannerCode() {
    const S = plugin('BarcodeScanner');
    if (!S) return null;
    try {
      const { barcodes } = await S.scan({ formats: ['EAN_13', 'EAN_8', 'UPC_A', 'UPC_E'] });
      return barcodes?.[0]?.rawValue || null;
    } catch (e) {
      if (/cancel/i.test(e?.message || '')) return null;      // la personne a fermé le scanner
      throw e;
    }
  }

  const cameraDispo = () => !!plugin('Camera');

  /** Résultat du plugin Caméra → File (que l'app traite comme un fichier choisi) */
  async function versFichier(res) {
    if (!res?.webPath) return null;
    const blob = await (await fetch(res.webPath)).blob();
    return new File([blob], 'photo.jpg', { type: blob.type || 'image/jpeg' });
  }

  /** Photo avec l'appareil photo de l'iPhone. null si annulé */
  async function prendrePhoto() {
    const C = plugin('Camera');
    if (!C) return null;
    try { return await versFichier(await C.takePhoto({ quality: 85, correctOrientation: true })); }
    catch (e) { if (/cancel/i.test(e?.message || '')) return null; throw e; }
  }

  /** Photo choisie dans la galerie. null si annulé */
  async function choisirPhoto() {
    const C = plugin('Camera');
    if (!C) return null;
    try { return await versFichier((await C.chooseFromGallery({ quality: 85, correctOrientation: true }))?.results?.[0]); }
    catch (e) { if (/cancel/i.test(e?.message || '')) return null; throw e; }
  }

  /* -----------------------------------------------------------------
     4. WIDGET D'ÉCRAN D'ACCUEIL
     ----------------------------------------------------------------- */
  let attenteWidget = null, dernierWidget = '';
  /** Transmet les chiffres du jour au widget (regroupé : au plus une fois par seconde) */
  function majWidget(donnees, immediat = false) {
    if (!monPlan()) return;
    clearTimeout(attenteWidget);
    const envoyer = () => {
      const accent = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim();
      const d = { jour: jourLocal(), couleur: /^#[0-9a-f]{6}$/i.test(accent) ? accent : '#E63946', ...donnees };
      const cle = JSON.stringify(d);
      if (cle === dernierWidget) return;                   // rien n'a changé
      dernierWidget = cle;
      essayer(() => monPlan().majWidget(d));
    };
    if (immediat) envoyer(); else attenteWidget = setTimeout(envoyer, 1000);
  }

  /* -----------------------------------------------------------------
     5. DÉMARRAGE
     ----------------------------------------------------------------- */
  function init() {
    if (!estNatif()) return;
    document.documentElement.classList.add('app-native');
    programmerRappels();
    importerPoids().then((n) => { if (n && typeof Profil !== 'undefined') Profil.afficher(); });
    // Retour dans l'app : nouvelles pesées de Santé, rappels à jour
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) importerPoids().then((n) => { if (n && typeof Profil !== 'undefined') Profil.afficher(); });
      // Départ de l'app : le widget reçoit les derniers chiffres du jour
      else if (typeof Accueil !== 'undefined') Accueil.majWidget(true);
    });
  }

  return {
    estNatif, init,
    autoriserNotifications, programmerFinRepos, annulerFinRepos, reglagesRappels, enregistrerRappels, programmerRappels,
    santeDisponible, santeActive, activerSante, desactiverSante, ecrirePoids, exporterPeseesUneFois, importerPoids, enregistrerSeance,
    scannerNatifDispo, scannerCode, cameraDispo, prendrePhoto, choisirPhoto,
    majWidget
  };
})();
