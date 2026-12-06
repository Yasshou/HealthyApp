/* =====================================================================
   SAUVEGARDE EN LIGNE ET SYNCHRONISATION (Supabase, sans bibliothèque)
   ---------------------------------------------------------------------
   Principe « hors ligne d'abord » :
   1. Tout s'enregistre d'abord sur le téléphone (comme avant).
   2. Chaque modification est notée « en attente » (liste dans localStorage).
   3. Dès qu'il y a du réseau : on RÉCUPÈRE ce qui a changé en ligne,
      puis on ENVOIE ce qui est en attente.
   4. Conflit (même donnée modifiée sur 2 appareils) : la modification la
      plus récente gagne (champ « maj », comparé ici ET sur le serveur).

   Ce qui est synchronisé : tout (nutrition, produits, objectifs, profil,
   poids, mensurations, exercices, programmes, séances, mascotte, badges…)
   SAUF la séance en cours (propre à chaque appareil) et les photos,
   qui ne partent que si l'option « photos en ligne » est cochée.

   Connexion : code à 6 chiffres reçu par e-mail (le plus fiable, surtout
   sur iPhone), lien magique du même e-mail, ou Google (optionnel).
   Configuration : js/config.js — Base de données : supabase/installation.sql
   ===================================================================== */

const Sync = (() => {
  const CLE_SESSION = 'mpr_sync_session';
  const CLE_ETAT = 'mpr_sync_etat';
  const COLLECTIONS_LOCALES = ['etat'];        // jamais envoyées (séance en cours)
  const TAILLE_PAQUET = 700 * 1024;            // envoi par paquets de ~700 Ko
  const MARGE_CURSEUR = 10e3;                  // on relit 10 s en arrière, par sécurité

  const lire = (cle, defaut) => { try { return JSON.parse(localStorage.getItem(cle)) ?? defaut; } catch { return defaut; } };
  const ecrire = (cle, v) => { try { localStorage.setItem(cle, JSON.stringify(v)); } catch { /* stockage plein */ } };

  let session = lire(CLE_SESSION, null);       // { access_token, refresh_token, expires_at, user: { id, email } }
  let st = { curseur: null, attente: [], derniere: 0, photos: false, ...lire(CLE_ETAT, {}) };
  let statut = 'deconnecte';                   // synchro | attente | hors-ligne | erreur | en-cours | reconnecter
  let enCours = null;
  let minuteur = null;
  let surChangement = () => {};
  let emailEnCours = '';

  const configure = () => typeof CONFIG_SYNC !== 'undefined' && !!(CONFIG_SYNC.url && CONFIG_SYNC.cleAnon);
  const connecte = () => !!session;
  const sauverEtat = () => ecrire(CLE_ETAT, st);
  const urlApp = () => location.origin + location.pathname;
  // Adresse du projet seule (on enlève un « /rest/v1 » ou « /auth/v1 » collé par erreur)
  const base = () => CONFIG_SYNC.url.trim().replace(/\/+$/, '').replace(/\/(rest|auth)\/v1$/, '');

  /* =================================================================
     1. APPELS AU SERVEUR
     ================================================================= */

  /** Appel HTTP à Supabase. auth = true : avec le jeton de l'utilisateur connecté. */
  async function appel(chemin, { methode = 'GET', corps, auth = true } = {}) {
    const entetes = { apikey: CONFIG_SYNC.cleAnon, 'Content-Type': 'application/json' };
    if (auth) entetes.Authorization = 'Bearer ' + (await jeton());
    const rep = await fetch(base() + chemin, { method: methode, headers: entetes, body: corps === undefined ? undefined : JSON.stringify(corps) });
    const texte = await rep.text();
    let json = null;
    try { json = texte ? JSON.parse(texte) : null; } catch { /* pas du JSON */ }
    if (!rep.ok) {
      const err = new Error(json?.msg || json?.message || json?.error_description || json?.error || `Erreur ${rep.status}`);
      err.status = rep.status;
      err.code = json?.code;
      throw err;
    }
    return json;
  }

  /** Jeton d'accès valide (renouvelé automatiquement quand il expire) */
  async function jeton() {
    if (!session) throw new Error('Non connecté');
    if (Date.now() < session.expires_at - 60e3) return session.access_token;
    try {
      const r = await appel('/auth/v1/token?grant_type=refresh_token', { methode: 'POST', corps: { refresh_token: session.refresh_token }, auth: false });
      enregistrerSession(r, false);
      return session.access_token;
    } catch (e) {
      if (e.status >= 400 && e.status < 500) { statut = 'reconnecter'; majIndicateur(); }
      throw e;
    }
  }

  /* =================================================================
     2. CONNEXION
     ================================================================= */

  /** Envoie l'e-mail de connexion (code à 6 chiffres + lien) */
  async function envoyerCode(email) {
    emailEnCours = email.trim().toLowerCase();
    await appel(`/auth/v1/otp?redirect_to=${encodeURIComponent(urlApp())}`, { methode: 'POST', corps: { email: emailEnCours, create_user: true }, auth: false });
  }

  /** Vérifie le code reçu par e-mail */
  async function verifierCode(code) {
    const r = await appel('/auth/v1/verify', { methode: 'POST', corps: { type: 'email', email: emailEnCours, token: code.trim() }, auth: false });
    enregistrerSession(r, true);
  }

  /** Appelle une fonction serveur (Edge Function), ex. le coach IA */
  const appelFonction = (nom, corps) => appel(`/functions/v1/${nom}`, { methode: 'POST', corps });

  function connexionGoogle() {
    location.href = `${base()}/auth/v1/authorize?provider=google&redirect_to=${encodeURIComponent(urlApp())}`;
  }

  /** Retour d'un lien magique ou de Google : les jetons sont dans l'adresse (#access_token=…) */
  function lireRetourLien() {
    if (!location.hash.includes('access_token=') && !location.hash.includes('error_description=')) return;
    const p = new URLSearchParams(location.hash.slice(1));
    history.replaceState(null, '', urlApp());           // on nettoie l'adresse
    if (p.get('error_description')) { setTimeout(() => informer('Connexion impossible', esc(p.get('error_description')) + '<br>Demande un nouveau code.'), 500); return; }
    // L'e-mail sera complété à la première synchronisation (via /auth/v1/user)
    enregistrerSession({ access_token: p.get('access_token'), refresh_token: p.get('refresh_token'), expires_in: Number(p.get('expires_in')) || 3600, user: null }, true);
  }

  function enregistrerSession(r, nouvelle) {
    session = {
      access_token: r.access_token, refresh_token: r.refresh_token,
      expires_at: Date.now() + (r.expires_in || 3600) * 1000,
      user: r.user ? { id: r.user.id, email: r.user.email } : session?.user || null
    };
    ecrire(CLE_SESSION, session);
    if (nouvelle) premiereConnexion();
  }

  /**
   * Première connexion sur cet appareil : on relit TOUT ce qui est en ligne
   * et on envoie TOUT ce qui est sur le téléphone. Rien n'est perdu : pour
   * chaque donnée, c'est la version la plus récente qui est gardée.
   */
  function premiereConnexion() {
    st.curseur = null;
    st.attente = [];
    for (const d of Base.tousLesDocs()) if (synchronisable(d.col)) st.attente.push(`${d.col}|${d.id}`);
    if (nutritionMaj() > 0) st.attente.push('nutrition|etat');
    sauverEtat();
    statut = 'attente';
    majIndicateur();
    synchroniser().then(() => { if (typeof toast === 'function') toast('Connecté ✓ Tes données sont sauvegardées en ligne'); afficherReglages(); });
  }

  /** Déconnexion : les données restent sur le téléphone */
  async function deconnecter() {
    try { if (session) await appel('/auth/v1/logout', { methode: 'POST' }); } catch { /* hors ligne : tant pis */ }
    session = null;
    localStorage.removeItem(CLE_SESSION);
    st = { curseur: null, attente: [], derniere: 0, photos: false };
    sauverEtat();
    statut = 'deconnecte';
    majIndicateur();
  }

  /**
   * Supprime définitivement le compte en ligne et tout ce qui est stocké sur le
   * serveur. C'est la fonction serveur « supprimer-compte » qui le fait (elle
   * seule a le droit d'effacer un compte) ; ensuite on oublie la session ici.
   * Les données de ce téléphone ne sont pas touchées.
   */
  async function supprimerCompte() {
    await appelFonction('supprimer-compte', {});
    session = null;
    localStorage.removeItem(CLE_SESSION);
    st = { curseur: null, attente: [], derniere: 0, photos: false };
    sauverEtat();
    statut = 'deconnecte';
    majIndicateur();
    afficherReglages();
  }

  /**
   * Efface TOUTES mes données en ligne (le compte reste) — utilisé par
   * « Réinitialiser l'application » quand on répond « Oui » à « Effacer aussi les données en ligne ? ».
   * La sécurité du serveur (RLS) limite la suppression à MES lignes uniquement.
   */
  async function effacerDonneesEnLigne() {
    await appel('/rest/v1/docs?id=not.is.null', { methode: 'DELETE' });
  }

  /* =================================================================
     3. SUIVI DES MODIFICATIONS LOCALES
     ================================================================= */

  function synchronisable(col) {
    return !COLLECTIONS_LOCALES.includes(col) && (col !== 'photos' || st.photos);
  }

  /** Date de dernière modification de la nutrition (gérée par app.js) */
  const nutritionMaj = () => Number(localStorage.getItem('mpr_nutrition_maj')) || 0;

  /** Note une donnée « à envoyer » et programme une synchronisation */
  function marquer(col, id) {
    if (!session || !synchronisable(col)) return;
    const k = `${col}|${id}`;
    if (!st.attente.includes(k)) { st.attente.push(k); sauverEtat(); }
    if (statut === 'synchro') statut = 'attente';
    majIndicateur();
    planifier();
  }

  function planifier(delai = 4000) {
    clearTimeout(minuteur);
    minuteur = setTimeout(synchroniser, delai);
  }

  /* =================================================================
     4. SYNCHRONISATION : récupérer, puis envoyer
     ================================================================= */

  async function synchroniser() {
    if (!session || !configure()) return;
    if (enCours) return enCours;
    if (!navigator.onLine) { statut = 'hors-ligne'; majIndicateur(); return; }
    statut = 'en-cours'; majIndicateur();
    enCours = (async () => {
      try {
        if (!session.user) {                                     // retour de lien magique
          const u = await appel('/auth/v1/user');
          session.user = { id: u.id, email: u.email }; ecrire(CLE_SESSION, session);
        }
        await tirer();
        await pousser();
        st.derniere = Date.now(); sauverEtat();
        statut = st.attente.length ? 'attente' : 'synchro';
      } catch (e) {
        console.warn('Synchronisation', e);
        if (statut !== 'reconnecter') statut = navigator.onLine ? 'erreur' : 'hors-ligne';
        st.erreur = e.message; sauverEtat();
      } finally {
        enCours = null;
        majIndicateur();
        afficherReglages();
      }
    })();
    return enCours;
  }

  /** Récupère les lignes modifiées en ligne depuis la dernière fois */
  async function tirer() {
    const depuis = st.curseur ? new Date(new Date(st.curseur).getTime() - MARGE_CURSEUR).toISOString() : null;
    let offset = 0, max = st.curseur, change = false;
    for (;;) {
      const filtre = depuis ? `&serveur_maj=gt.${encodeURIComponent(depuis)}` : '';
      const lignes = await appel(`/rest/v1/docs?select=col,id,maj,suppr,data,serveur_maj${filtre}&order=serveur_maj.asc,col.asc,id.asc&limit=200&offset=${offset}`);
      for (const l of lignes) {
        if (appliquer(l)) change = true;
        if (!max || l.serveur_maj > max) max = l.serveur_maj;
      }
      if (lignes.length < 200) break;
      offset += 200;
    }
    st.curseur = max; sauverEtat();
    if (change) surChangement();
  }

  /** Applique une ligne venue du serveur si elle est plus récente. → true si quelque chose a changé */
  function appliquer(l) {
    const k = `${l.col}|${l.id}`;
    const retirer = () => { st.attente = st.attente.filter((x) => x !== k); };
    if (l.col === 'nutrition') {
      if (l.maj <= nutritionMaj() || !l.data) return false;
      appliquerNutrition(l.data, l.maj);
      retirer();
      return true;
    }
    if (!synchronisable(l.col)) return false;
    const local = Base.brut(l.col, l.id);
    if (local && local.maj >= l.maj) return false;            // la version du téléphone est plus récente (ou identique)
    Base.appliquerDistant({ col: l.col, id: l.id, maj: Number(l.maj), suppr: !!l.suppr, data: l.suppr ? null : l.data });
    retirer();
    return true;
  }

  /** Envoie les données en attente, par paquets */
  async function pousser() {
    const lignes = [];
    for (const k of st.attente) {
      const [col, ...reste] = k.split('|');
      const id = reste.join('|');
      if (col === 'nutrition') { lignes.push({ k, col, id, maj: nutritionMaj() || Date.now(), suppr: false, data: lireNutrition() }); continue; }
      const d = Base.brut(col, id);
      if (d && synchronisable(col)) lignes.push({ k, col, id, maj: d.maj, suppr: !!d.suppr, data: d.suppr ? null : d.data });
    }
    // Paquets de taille raisonnable (les photos peuvent être lourdes)
    const paquets = [];
    let p = [], taille = 0;
    for (const l of lignes) {
      const t = JSON.stringify(l.data || '').length;
      if (p.length && taille + t > TAILLE_PAQUET) { paquets.push(p); p = []; taille = 0; }
      p.push(l); taille += t;
    }
    if (p.length) paquets.push(p);
    for (const paquet of paquets) {
      await appel('/rest/v1/rpc/sync_pousser', { methode: 'POST', corps: { lignes: paquet.map(({ k, ...l }) => l) } });
      // Retirées de l'attente, sauf si elles ont encore été modifiées pendant l'envoi
      for (const l of paquet) {
        const maintenant = l.col === 'nutrition' ? nutritionMaj() || l.maj : Base.brut(l.col, l.id)?.maj;
        if (maintenant === l.maj) st.attente = st.attente.filter((x) => x !== l.k);
      }
      sauverEtat();
    }
  }

  /* ---------- Nutrition (gardée dans localStorage par app.js) ---------- */
  const lireNutrition = () => JSON.parse(JSON.stringify(etat));
  function appliquerNutrition(data, maj) {
    const distant = valider(data);
    // Produits : chacun garde TA dernière version (voir fusionnerProduits dans js/nutrition.js)
    Object.assign(distant, fusionnerProduits(etat, distant));
    etat = distant;
    ecrireMaintenant();
    localStorage.setItem('mpr_nutrition_maj', String(maj));
  }

  /* =================================================================
     5. PHOTOS EN LIGNE (option séparée, désactivée par défaut)
     ================================================================= */

  async function activerPhotos(oui) {
    if (oui) {
      st.photos = true;
      for (const d of Base.tousLesDocs()) if (d.col === 'photos' && !st.attente.includes(`photos|${d.id}`)) st.attente.push(`photos|${d.id}`);
      st.curseur = null;                     // pour récupérer les photos des autres appareils
      sauverEtat();
      synchroniser();
      return;
    }
    const effacer = await confirmer('Arrêter la sauvegarde des photos ?',
      'Tes photos resteront sur ce téléphone. Celles déjà envoyées en ligne seront <b>effacées du serveur</b> (pas de ce téléphone).', 'Arrêter et effacer en ligne');
    if (!effacer) { afficherReglages(); return; }
    st.photos = false;
    st.attente = st.attente.filter((k) => !k.startsWith('photos|'));
    sauverEtat();
    try { await appel('/rest/v1/docs?col=eq.photos', { methode: 'DELETE' }); toast('Photos effacées du serveur'); }
    catch { informer('Effacement en attente', 'Pas de réseau : reconnecte-toi à internet puis décoche à nouveau l\'option pour effacer les photos en ligne.'); st.photos = true; sauverEtat(); }
    afficherReglages();
  }

  /* =================================================================
     6. AFFICHAGE : indicateur dans l'en-tête + carte du Profil
     ================================================================= */

  const LIBELLES = {
    synchro: ['☁️', 'Synchronisé'], attente: ['⏳', 'En attente'], 'hors-ligne': ['📴', 'Hors ligne'],
    erreur: ['⏳', 'En attente'], 'en-cours': ['🔄', 'Synchro…'], reconnecter: ['⚠️', 'Reconnecte-toi']
  };

  function majIndicateur() {
    const el = $('#indicateur-sync');
    if (!el) return;
    if (!session) { el.hidden = true; return; }
    const [icone, texte] = LIBELLES[statut] || LIBELLES.attente;
    el.hidden = false;
    el.className = `indicateur-sync etat-${statut}`;
    el.innerHTML = `<span aria-hidden="true">${icone}</span> ${texte}`;
    el.title = statut === 'erreur' ? `La synchronisation réessaiera bientôt (${st.erreur || 'erreur'})` : texte;
    // La ligne d'état de la carte du Profil suit aussi (hors ligne, en attente…)
    const ligne = $('#reglages-sync .etat-sync');
    if (ligne) ligne.textContent = texteEtat();
  }

  /** Texte d'état détaillé (carte du Profil) */
  function texteEtat() {
    const [icone, texte] = LIBELLES[statut] || LIBELLES.attente;
    const quand = st.derniere ? ` · dernière synchro ${new Date(st.derniere).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}` : '';
    const attente = st.attente.length ? ` · ${st.attente.length} modification(s) en attente` : '';
    return `${icone} ${texte}${quand}${attente}`;
  }

  function afficherReglages() {
    const el = $('#reglages-sync');
    if (!el) return;
    const titre = '<p class="titre-groupe">Sauvegarde en ligne</p>';
    const nuage = `<span class="pastille-icone pastille-bleue">${IOS.icone('nuage')}</span>`;
    if (!configure()) {
      el.innerHTML = `${titre}
        ${IOS.liste(IOS.info(`<span class="titre-avec-icone">${nuage}Sauvegarde en ligne</span>`, 'Désactivée'))}
        <p class="pied-liste">Tout reste sur ce téléphone (c'est très bien aussi). Pour retrouver tes données sur plusieurs appareils, suis le guide « Sauvegarde en ligne » du fichier README.</p>`;
      return;
    }
    if (!session) {
      el.innerHTML = `${titre}
        <form id="form-sync-email" novalidate>
          ${IOS.liste(`
            ${IOS.info('E-mail', `<input type="email" class="input-ligne" name="email" placeholder="ton@email.fr" autocomplete="email" required value="${esc(emailEnCours)}" aria-label="Adresse e-mail">`)}
            <li><button class="item-content bouton-ligne"><div class="item-inner"><div class="item-title texte-accent">Recevoir un code</div></div></button></li>`)}
        </form>
        <form id="form-sync-code" ${emailEnCours ? '' : 'hidden'} novalidate>
          ${IOS.liste(`
            ${IOS.info('Code', `<input class="input-ligne" name="code" inputmode="numeric" autocomplete="one-time-code" placeholder="Code reçu par e-mail" pattern="[0-9]{6,10}" required aria-label="Code reçu par e-mail">`)}
            <li><button class="item-content bouton-ligne"><div class="item-inner"><div class="item-title texte-accent">Valider</div></div></button></li>`)}
        </form>
        <p class="pied-liste" id="sync-message">${emailEnCours ? `E-mail envoyé à <b>${esc(emailEnCours)}</b>. Tape le code, ou touche le lien de l'e-mail sur ce téléphone.` : 'Optionnel. Connecte-toi pour sauvegarder tes données et les retrouver sur un autre appareil. Rien de ce qui est sur ce téléphone ne sera perdu.'}</p>
        ${CONFIG_SYNC.google ? IOS.liste(IOS.rangee('google', 'Continuer avec Google', { attr: 'data-sync', classe: 'texte-accent', lien: false })) : ''}`;
      return;
    }
    el.innerHTML = `${titre}
      ${IOS.liste(`
        ${IOS.info(`<span class="titre-avec-icone">${nuage}Compte</span>`, esc(session.user?.email || '…'))}
        ${IOS.rangee('maintenant', 'Synchroniser maintenant', { attr: 'data-sync', classe: 'texte-accent', lien: false })}
        ${IOS.bascule('data-sync="photos"', 'Sauvegarder aussi mes photos', st.photos)}`)}
      <p class="pied-liste"><span class="etat-sync">${esc(texteEtat())}</span><br>Photos : désactivé par défaut. Elles sont alors stockées dans ton espace privé, lisible par toi seul.</p>
      ${statut === 'reconnecter' ? '<p class="alerte alerte-encart">Ta connexion a expiré : déconnecte-toi puis reconnecte-toi. Tes données du téléphone restent en sécurité.</p>' : ''}
      ${IOS.liste(IOS.rangee('deconnecter', 'Se déconnecter', { attr: 'data-sync', classe: 'texte-danger', lien: false }))}`;
  }

  function brancherReglages() {
    const el = $('#reglages-sync');
    if (!el) return;
    el.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const f = ev.target;
      const bouton = f.querySelector('button');
      bouton.disabled = true;
      try {
        if (f.id === 'form-sync-email') {
          await envoyerCode(f.elements.email.value);
          afficherReglages();
          $('#form-sync-code input')?.focus();
        } else if (f.id === 'form-sync-code') {
          await verifierCode(f.elements.code.value);
          afficherReglages();
        }
      } catch (e) {
        bouton.disabled = false;
        const msg = $('#sync-message');
        const texte = !navigator.onLine ? 'Pas de connexion internet.'
          : e.status === 429 ? 'Trop de demandes : attends une minute avant de redemander un code.'
          : f.id === 'form-sync-code' ? 'Code incorrect ou expiré. Vérifie-le, ou demande un nouveau code.'
          : `Envoi impossible (${e.message}).`;
        if (msg) msg.innerHTML = `<span class="alerte-txt">${esc(texte)}</span>`;
      }
    });
    el.addEventListener('click', async (ev) => {
      const b = ev.target.closest('[data-sync]');
      if (!b || b.type === 'checkbox') return;
      ev.preventDefault();
      if (b.dataset.sync === 'maintenant') { await synchroniser(); toast(statut === 'synchro' ? 'Synchronisé ✓' : LIBELLES[statut][1]); }
      if (b.dataset.sync === 'google') connexionGoogle();
      if (b.dataset.sync === 'deconnecter' && await confirmer('Se déconnecter ?', `Tes données restent sur ce téléphone.${st.attente.length ? ` ⚠️ ${st.attente.length} modification(s) pas encore envoyée(s) ne seront pas sauvegardées en ligne.` : ''}`, 'Se déconnecter', false)) {
        await deconnecter(); afficherReglages(); toast('Déconnecté');
      }
    });
    el.addEventListener('change', (ev) => {
      if (ev.target.dataset.sync === 'photos') activerPhotos(ev.target.checked);
    });
  }

  /* =================================================================
     7. DÉMARRAGE
     ================================================================= */

  /** À appeler une fois au démarrage. rappel = fonction appelée quand des données arrivent du serveur. */
  function init(rappel) {
    surChangement = rappel || surChangement;
    afficherReglages();
    if (!configure()) return;
    lireRetourLien();
    Base.surModification((doc) => marquer(doc.col, doc.id));
    window.addEventListener('online', () => synchroniser());
    window.addEventListener('offline', () => { if (session) { statut = 'hors-ligne'; majIndicateur(); } });
    document.addEventListener('visibilitychange', () => { if (!document.hidden) synchroniser(); });
    setInterval(() => { if (!document.hidden) synchroniser(); }, 60e3);
    if (session) { statut = navigator.onLine ? (st.attente.length ? 'attente' : 'synchro') : 'hors-ligne'; majIndicateur(); synchroniser(); }
  }

  return { init, synchroniser, marquer, connecte, deconnecter, supprimerCompte, effacerDonneesEnLigne, afficherReglages, brancherReglages, premiereConnexion, configure, appelFonction, statut: () => statut };
})();
