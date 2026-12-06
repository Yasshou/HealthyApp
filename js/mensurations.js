/* =====================================================================
   CORPS : POIDS, MENSURATIONS ET PHOTOS (onglet Progrès → Corps)
   ---------------------------------------------------------------------
   Données (IndexedDB, voir js/db.js) :
   - 'mesures' : { id: 'm_AAAA-MM-JJ', date, brasG, brasD, ..., mg }
                 toutes les valeurs sont optionnelles (en cm, mg en %)
   - 'photos'  : { id: 'ph_xxx', date, angle: 'face'|'profil'|'dos', img }
                 img = image réduite (1080 px max) en dataURL.
     🔒 Les photos restent UNIQUEMENT sur ce téléphone. Plus tard, la
        sauvegarde en ligne les ignorera, sauf si une option séparée
        (désactivée par défaut) est cochée.
   - 'reglages' id 'progres' : { rappelMensuel: true, rappelPlusTard: 0 }
   ===================================================================== */

const Mensurations = (() => {
  const CHAMPS = [
    ['brasG', 'Bras gauche', 'cm'], ['brasD', 'Bras droit', 'cm'], ['avantBras', 'Avant-bras', 'cm'],
    ['poitrine', 'Poitrine', 'cm'], ['epaules', 'Épaules', 'cm'], ['taille', 'Taille', 'cm'],
    ['hanches', 'Hanches', 'cm'], ['cuisses', 'Cuisses', 'cm'], ['mollets', 'Mollets', 'cm'],
    ['cou', 'Cou', 'cm'], ['mg', 'Masse grasse', '%']
  ];
  const ANGLES = { face: 'Face', profil: 'Profil', dos: 'Dos' };
  const JOUR = 86400e3;
  let mesureChoisie = 'taille';          // mensuration affichée sur le graphique
  let flux = null;                        // flux de la caméra en cours

  const dateLongue = (d) => new Date(d + 'T12:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
  const dateCourte = (d) => new Date(d + 'T12:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
  const mesures = () => Base.liste('mesures').sort((a, b) => a.date.localeCompare(b.date));
  const photos = () => Base.liste('photos').sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
  const reglages = () => ({ rappelMensuel: true, rappelPlusTard: 0, ...(Base.get('reglages', 'progres') || {}), id: 'progres' });
  const libelle = (cle) => CHAMPS.find((c) => c[0] === cle) || [cle, cle, ''];

  /** La donnée la plus proche d'une date (à ± tolérance jours), ou null */
  function plusProche(liste, date, tolerance) {
    const t = +new Date(date + 'T12:00');
    let best = null, ecart = Infinity;
    for (const x of liste) {
      const e = Math.abs(+new Date(x.date + 'T12:00') - t);
      if (e < ecart) { ecart = e; best = x; }
    }
    return ecart <= tolerance * JOUR ? best : null;
  }

  /* =================================================================
     AFFICHAGE
     ================================================================= */

  function afficher(el) {
    const liste = mesures();
    const ph = photos();
    const r = reglages();
    const remplis = CHAMPS.filter(([c]) => liste.some((m) => m[c] != null));
    if (remplis.length && !remplis.some(([c]) => c === mesureChoisie)) mesureChoisie = remplis[0][0];
    const dates = [...new Set(ph.map((p) => p.date))].reverse();

    el.innerHTML = `
      <section class="carte">
        <h2>Poids</h2>
        <div id="graphique-poids-progres"></div>
        <button class="btn btn-large btn-secondaire" data-action="mes-pesee">＋ Ajouter une pesée</button>
      </section>

      <section class="carte">
        <h2>Mensurations</h2>
        ${remplis.length ? `
          <div class="puces">${remplis.map(([c, l]) => `<button class="puce" data-action="mes-choix" data-v="${c}" aria-pressed="${c === mesureChoisie}">${l}</button>`).join('')}</div>
          <div id="graphique-mesure"></div>` : '<p class="aide">Mesure-toi le matin, à jeun, toujours au même endroit avec un mètre ruban. Toutes les mesures sont facultatives.</p>'}
        <button class="btn btn-large btn-principal" data-action="mes-nouvelle">＋ Nouvelles mesures</button>
        ${liste.length ? `<ul class="liste-mesures">${[...liste].reverse().slice(0, 6).map((m) => `
          <li><button data-action="mes-editer" data-v="${esc(m.id)}"><span>${dateCourte(m.date)}</span>
            <small>${CHAMPS.filter(([c]) => m[c] != null).map(([c, l, u]) => `${l} ${fmt(m[c])}${u === '%' ? ' %' : ''}`).join(' · ')}</small></button></li>`).join('')}</ul>` : ''}
      </section>

      <section class="carte">
        <h2>Photos de progression</h2>
        <p class="aide">Tes photos restent uniquement sur ce téléphone. Elles ne sont envoyées nulle part.</p>
        <button class="btn btn-large btn-principal" data-action="photo-prendre">Prendre mes photos</button>
        ${dates.length >= 2 ? '<button class="btn btn-large btn-secondaire" data-action="photo-comparer">Comparer avant / après</button>' : ''}
        ${dates.length ? dates.map((d) => `
          <h3 class="date-photos">${dateLongue(d)}</h3>
          <div class="grille-photos">${ph.filter((p) => p.date === d).map((p) => `
            <button data-action="photo-voir" data-v="${esc(p.id)}"><img src="${p.img}" alt="Photo ${ANGLES[p.angle]} du ${dateCourte(d)}"><span>${ANGLES[p.angle]}</span></button>`).join('')}</div>`).join('')
        : '<p class="vide-liste">Aucune photo. Face, profil et dos, une fois par mois, suffisent pour voir les changements que le miroir ne montre pas.</p>'}
      </section>

      <section class="carte">
        <label class="ligne-interrupteur"><input type="checkbox" data-action="mes-rappel" ${r.rappelMensuel ? 'checked' : ''}>
          <span>Me rappeler chaque mois de prendre mes mesures et mes photos <small class="aide">(un petit message sur l'accueil)</small></span></label>
      </section>`;

    const pes = Profil.pesees();
    Graphique.courbe($('#graphique-poids-progres'), [
      { nom: 'Pesées', couleur: 'var(--texte-doux)', points: pes.map((x) => ({ x: x.date + 'T12:00', y: x.kg })) },
      { nom: 'Moyenne 7 jours', couleur: 'var(--accent)', points: pes.map((x) => ({ x: x.date + 'T12:00', y: Profil.moyenne7j(pes, new Date(x.date + 'T12:00')) })), sansPoints: true }
    ], { unite: 'kg' });
    if (remplis.length) {
      const [, l, u] = libelle(mesureChoisie);
      Graphique.courbe($('#graphique-mesure'), [{ nom: l, couleur: 'var(--accent)', points: liste.filter((m) => m[mesureChoisie] != null).map((m) => ({ x: m.date + 'T12:00', y: m[mesureChoisie] })) }], { unite: u });
    }
  }

  const rafraichir = () => { Progres.afficher(); Accueil.afficher(); };

  /* =================================================================
     ACTIONS (appelées par Progres.brancher)
     ================================================================= */

  function action(a, b) {
    if (a === 'mes-choix') { mesureChoisie = b.dataset.v; Progres.afficher(); }
    else if (a === 'mes-nouvelle') editerMesures();
    else if (a === 'mes-editer') editerMesures(Base.get('mesures', b.dataset.v));
    else if (a === 'mes-pesee') ajouterPesee();
    else if (a === 'photo-prendre') prendrePhotos();
    else if (a === 'photo-voir') voirPhoto(b.dataset.v);
    else if (a === 'photo-comparer') comparer();
  }

  function changement(t) {
    if (t.matches('[data-action="mes-rappel"]')) {
      Base.mettre('reglages', { ...reglages(), rappelMensuel: t.checked });
      Accueil.afficher();
      toast(t.checked ? 'Rappel mensuel activé' : 'Rappel mensuel désactivé');
    }
  }

  /** Pesée rapide (même enregistrement que dans le Profil) */
  async function ajouterPesee() {
    const derniere = Profil.pesees().slice(-1)[0];
    const promesse = ouvrirModale(`
      <form id="form-pesee-rapide"><h2>Nouvelle pesée</h2>
        <div class="grille-2">
          <label>Poids (kg)<input name="kg" inputmode="decimal" required placeholder="${derniere ? fmt(derniere.kg) : '75'}" autocomplete="off"></label>
          <label>Date<input type="date" name="date" value="${aujourdhui()}" max="${aujourdhui()}" required></label>
        </div>
        <div class="boutons-fiche"><button type="button" class="btn btn-lien" data-valeur="">Annuler</button><button class="btn btn-principal">Enregistrer</button></div>
      </form>`, 'modale-petite');
    const f = $('#form-pesee-rapide');
    f.elements.kg.focus();
    let res = null;
    f.addEventListener('submit', (ev) => {
      ev.preventDefault();
      const kg = lireNombre(f.elements.kg.value);
      if (!kg || kg < 25 || kg > 350) { toast('Poids invalide'); return; }
      res = { kg, date: f.elements.date.value };
      fermerModale('ok');
    });
    if ((await promesse) !== 'ok' || !res) return;
    Base.mettre('poids', { id: 'p_' + res.date, date: res.date, kg: Math.round(res.kg * 10) / 10 });
    rafraichir();
    toast('Pesée enregistrée ✓');
  }

  /** Formulaire des mensurations (nouvelle ou modification) */
  async function editerMesures(m = null) {
    const derniere = mesures().slice(-1)[0] || {};
    const promesse = ouvrirModale(`
      <form id="form-mesures"><h2>${m ? 'Modifier les mesures' : 'Nouvelles mesures'}</h2>
        <label>Date<input type="date" name="date" value="${m ? m.date : aujourdhui()}" max="${aujourdhui()}" required ${m ? 'disabled' : ''}></label>
        <p class="aide">Remplis seulement ce que tu veux suivre. En gris : ta dernière valeur.</p>
        <div class="grille-2">${CHAMPS.map(([c, l, u]) => `
          <label>${l} (${u})<input name="${c}" inputmode="decimal" value="${m?.[c] != null ? fmt(m[c]) : ''}" placeholder="${derniere[c] != null ? fmt(derniere[c]) : ''}" autocomplete="off"></label>`).join('')}</div>
        <div class="boutons-fiche">
          ${m ? '<button type="button" class="btn btn-danger" data-valeur="supprimer">Supprimer</button>' : '<button type="button" class="btn btn-lien" data-valeur="">Annuler</button>'}
          <button class="btn btn-principal">Enregistrer</button></div>
      </form>`, 'modale-pleine');
    const f = $('#form-mesures');
    let res = null;
    f.addEventListener('submit', (ev) => {
      ev.preventDefault();
      const date = m ? m.date : f.elements.date.value;
      const d = { id: 'm_' + date, date };
      for (const [c, , u] of CHAMPS) {
        const v = lireNombre(f.elements[c].value);
        if (v == null) continue;
        if (v <= 0 || v > (u === '%' ? 70 : 250)) { toast(`Valeur impossible : ${libelle(c)[1]}`); return; }
        d[c] = Math.round(v * 10) / 10;
      }
      if (Object.keys(d).length <= 2) { toast('Remplis au moins une mesure'); return; }
      res = d;
      fermerModale('ok');
    });
    const c = await promesse;
    if (c === 'supprimer' && await confirmer('Supprimer ces mesures ?', `Mesures du ${dateLongue(m.date)}.`, 'Supprimer')) {
      Base.supprimer('mesures', m.id); rafraichir(); toast('Mesures supprimées'); return;
    }
    if (c !== 'ok' || !res) return;
    // Même date qu'une mesure existante : on complète au lieu d'écraser
    const existante = !m && Base.get('mesures', res.id);
    Base.mettre('mesures', existante ? { ...existante, ...res } : res);
    rafraichir();
    toast('Mesures enregistrées ✓');
  }

  /* =================================================================
     PHOTOS
     ================================================================= */

  /** Réduit une image (fichier, vidéo ou canvas) à 1080 px max → dataURL */
  function versDataURL(source, largeur, hauteur, miroir = false) {
    const r = Math.min(1, 1080 / Math.max(largeur, hauteur));
    const c = document.createElement('canvas');
    c.width = Math.round(largeur * r); c.height = Math.round(hauteur * r);
    const ctx = c.getContext('2d');
    if (miroir) { ctx.translate(c.width, 0); ctx.scale(-1, 1); }
    ctx.drawImage(source, 0, 0, c.width, c.height);
    let url = c.toDataURL('image/webp', 0.8);
    if (!url.startsWith('data:image/webp')) url = c.toDataURL('image/jpeg', 0.82);   // vieux Safari
    return url;
  }

  function lireFichier(fichier) {
    return new Promise((ok, ko) => {
      const img = new Image();
      img.onload = () => { ok(versDataURL(img, img.naturalWidth, img.naturalHeight)); URL.revokeObjectURL(img.src); };
      img.onerror = () => ko(new Error('Image illisible'));
      img.src = URL.createObjectURL(fichier);
    });
  }

  function couperCamera() {
    if (flux) flux.getTracks().forEach((t) => t.stop());
    flux = null;
  }

  /**
   * Prise des photos : face → profil → dos (on peut en sauter).
   * La dernière photo du même angle s'affiche en transparence par-dessus
   * l'image de la caméra pour reprendre la même pose.
   */
  async function prendrePhotos() {
    const date = aujourdhui();
    let angle = 'face';
    let camera = 'user';                  // 'user' = caméra avant (selfie), 'environment' = arrière
    let opacite = 0.35;
    let retardateur = 0;
    let enregistrees = 0;

    const precedente = (a) => photos().filter((p) => p.angle === a && p.date !== date).slice(-1)[0];

    const promesse = ouvrirModale(`
      <div class="prise-photo">
        <h2>Photos du ${dateCourte(date)}</h2>
        <div class="segment" role="tablist" id="choix-angle">${Object.entries(ANGLES).map(([k, v]) => `<button type="button" role="tab" data-angle="${k}" aria-checked="${k === angle}">${v}</button>`).join('')}</div>
        <div class="cadre-photo" id="cadre-photo">
          <video id="video-photo" playsinline muted autoplay></video>
          <img id="fantome" alt="" hidden>
          <img id="apercu-photo" alt="Photo prise" hidden>
          <div id="compte-rebours" class="compte-rebours" hidden></div>
          <p id="msg-camera" class="msg-camera" hidden></p>
        </div>
        <label class="ligne-curseur" id="ligne-fantome">Photo précédente en transparence
          <input type="range" min="0" max="0.8" step="0.05" value="${opacite}" id="curseur-fantome"></label>
        <div class="barre-prise" id="barre-prise">
          <button type="button" class="btn" id="btn-retardateur">⏱ Off</button>
          <button type="button" class="btn-declencheur" id="btn-declencher" aria-label="Prendre la photo"></button>
          <button type="button" class="btn" id="btn-retourner" aria-label="Changer de caméra">🔄</button>
        </div>
        <div class="barre-prise" id="barre-valider" hidden>
          <button type="button" class="btn btn-large" id="btn-reprendre">↺ Reprendre</button>
          <button type="button" class="btn btn-large btn-principal" id="btn-garder">✓ Garder</button>
        </div>
        ${Natif.cameraDispo() ? `<button type="button" class="btn btn-large btn-secondaire" id="btn-photo-iphone">Appareil photo de l’iPhone</button>
        <button type="button" class="btn btn-large btn-secondaire" id="btn-galerie-iphone">Choisir dans la galerie</button>`
    : '<label class="btn btn-large btn-secondaire">Choisir dans la galerie<input type="file" accept="image/*" id="fichier-photo" hidden></label>'}
        <button class="btn btn-large btn-lien" data-valeur="fini">Terminer</button>
      </div>`, 'modale-pleine');

    const video = $('#video-photo'), fantome = $('#fantome'), apercu = $('#apercu-photo'), msg = $('#msg-camera');
    let photoEnAttente = null;

    function majFantome() {
      const p = precedente(angle);
      fantome.hidden = !p || !!photoEnAttente;
      if (p) { fantome.src = p.img; fantome.style.opacity = opacite; }
      $('#ligne-fantome').hidden = !p || !!photoEnAttente;
    }

    async function demarrerCamera() {
      couperCamera();
      if (!navigator.mediaDevices?.getUserMedia) {
        msg.hidden = false; msg.textContent = 'Caméra indisponible ici : choisis une photo dans ta galerie.'; return;
      }
      try {
        flux = await navigator.mediaDevices.getUserMedia({ video: { facingMode: camera, width: { ideal: 1440 }, height: { ideal: 1920 } }, audio: false });
        if (!$('#video-photo')) { couperCamera(); return; }     // fenêtre fermée entre-temps
        video.srcObject = flux;
        video.classList.toggle('miroir', camera === 'user');
        fantome.classList.toggle('miroir', false);
        msg.hidden = true;
      } catch (err) {
        msg.hidden = false;
        msg.textContent = err?.name === 'NotAllowedError'
          ? 'Accès à la caméra refusé. Autorise-le dans les réglages du navigateur, ou choisis une photo dans ta galerie.'
          : 'Impossible d\'ouvrir la caméra. Choisis une photo dans ta galerie.';
      }
    }

    function montrerApercu(url) {
      photoEnAttente = url;
      apercu.src = url; apercu.hidden = false; video.hidden = true;
      msg.classList.add('cache');                // le message de caméra gênerait la vue
      $('#barre-prise').hidden = true; $('#barre-valider').hidden = false;
      majFantome();
    }
    function annulerApercu() {
      photoEnAttente = null;
      apercu.hidden = true; video.hidden = false;
      msg.classList.remove('cache');
      $('#barre-prise').hidden = false; $('#barre-valider').hidden = true;
      majFantome();
    }

    function declencher() {
      if (!flux || !video.videoWidth) { toast('La caméra n\'est pas prête'); return; }
      const prendre = () => {
        montrerApercu(versDataURL(video, video.videoWidth, video.videoHeight, camera === 'user'));
        vibrer(30);
      };
      if (!retardateur) { prendre(); return; }
      const cr = $('#compte-rebours');
      let n = retardateur;
      cr.hidden = false; cr.textContent = n;
      const t = setInterval(() => {
        n--;
        if (!$('#compte-rebours')) { clearInterval(t); return; }
        if (n <= 0) { clearInterval(t); cr.hidden = true; prendre(); } else cr.textContent = n;
      }, 1000);
    }

    function garder() {
      // Une seule photo par angle et par jour : la nouvelle remplace l'ancienne
      const ancienne = photos().find((p) => p.date === date && p.angle === angle);
      Base.mettre('photos', { id: ancienne?.id || 'ph_' + M_uid(), date, angle, img: photoEnAttente });
      enregistrees++;
      toast(`Photo ${ANGLES[angle].toLowerCase()} enregistrée ✓`);
      annulerApercu();
      // Angle suivant automatiquement
      const ordre = Object.keys(ANGLES);
      const suivant = ordre[ordre.indexOf(angle) + 1];
      if (suivant) choisirAngle(suivant);
    }

    function choisirAngle(a) {
      angle = a;
      $$('#choix-angle [data-angle]').forEach((b) => b.setAttribute('aria-checked', b.dataset.angle === a));
      majFantome();
    }

    const zone = $('.prise-photo');
    zone.addEventListener('click', (ev) => {
      const b = ev.target.closest('button');
      if (!b) return;
      if (b.dataset.angle) choisirAngle(b.dataset.angle);
      else if (b.id === 'btn-declencher') declencher();
      else if (b.id === 'btn-retourner') { camera = camera === 'user' ? 'environment' : 'user'; demarrerCamera(); }
      else if (b.id === 'btn-retardateur') { retardateur = retardateur === 0 ? 5 : retardateur === 5 ? 10 : 0; b.textContent = retardateur ? `⏱ ${retardateur} s` : '⏱ Off'; }
      else if (b.id === 'btn-reprendre') annulerApercu();
      else if (b.id === 'btn-garder') garder();
    });
    $('#curseur-fantome').addEventListener('input', (ev) => { opacite = Number(ev.target.value); fantome.style.opacity = opacite; });
    $('#fichier-photo')?.addEventListener('change', async (ev) => {
      const f = ev.target.files?.[0];
      ev.target.value = '';
      if (!f) return;
      try { montrerApercu(await lireFichier(f)); } catch { toast('Image illisible'); }
    });
    // App iPhone : appareil photo et galerie natifs (même traitement qu'un fichier choisi)
    const photoNative = async (prendre) => {
      couperCamera();                            // libère la caméra de l'aperçu
      try { const f = await prendre(); if (f) montrerApercu(await lireFichier(f)); }
      catch { toast('Photo impossible : autorise la caméra et les photos dans Réglages › Mon Plan Repas'); }
      if (!photoEnAttente) demarrerCamera();
    };
    $('#btn-photo-iphone')?.addEventListener('click', () => photoNative(Natif.prendrePhoto));
    $('#btn-galerie-iphone')?.addEventListener('click', () => photoNative(Natif.choisirPhoto));

    majFantome();
    demarrerCamera();
    await promesse;                       // fermeture (Terminer, Échap, retour…)
    couperCamera();
    if (enregistrees) rafraichir();
  }

  const M_uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

  async function voirPhoto(id) {
    const p = Base.get('photos', id);
    if (!p) return;
    const c = await ouvrirModale(`
      <h2>${ANGLES[p.angle]} · ${dateLongue(p.date)}</h2>
      <img class="photo-grande" src="${p.img}" alt="Photo ${ANGLES[p.angle]}">
      <div class="boutons-fiche">
        <button class="btn btn-danger" data-valeur="supprimer">Supprimer</button>
        <button class="btn btn-principal" data-valeur="">Fermer</button></div>`, 'modale-pleine');
    if (c === 'supprimer' && await confirmer('Supprimer cette photo ?', 'Elle sera effacée de ce téléphone.', 'Supprimer')) {
      Base.supprimer('photos', id); rafraichir(); toast('Photo supprimée');
    }
  }

  /** Comparaison avant / après : côte à côte ou superposées avec un curseur */
  async function comparer() {
    const ph = photos();
    const dates = [...new Set(ph.map((p) => p.date))];
    let angle = ['face', 'profil', 'dos'].find((a) => ph.filter((p) => p.angle === a).length >= 2) || 'face';
    let mode = 'cote';
    let dA = dates[0], dB = dates[dates.length - 1];

    const promesse = ouvrirModale(`
      <div class="comparaison">
        <h2>Avant / après</h2>
        <div class="segment" id="cmp-angle">${Object.entries(ANGLES).map(([k, v]) => `<button type="button" data-angle="${k}">${v}</button>`).join('')}</div>
        <div class="grille-2">
          <label>Avant<select id="cmp-a"></select></label>
          <label>Après<select id="cmp-b"></select></label>
        </div>
        <div class="segment segment-2" id="cmp-mode">
          <button type="button" data-mode="cote">Côte à côte</button><button type="button" data-mode="curseur">Superposées</button></div>
        <div id="cmp-zone"></div>
        <button class="btn btn-large btn-lien" data-valeur="">Fermer</button>
      </div>`, 'modale-pleine');

    function rendre() {
      const ds = [...new Set(ph.filter((p) => p.angle === angle).map((p) => p.date))];
      if (!ds.includes(dA)) dA = ds[0];
      if (!ds.includes(dB)) dB = ds[ds.length - 1];
      const opts = (sel) => ds.map((d) => `<option value="${d}" ${d === sel ? 'selected' : ''}>${dateLongue(d)}</option>`).join('');
      $('#cmp-a').innerHTML = opts(dA); $('#cmp-b').innerHTML = opts(dB);
      $$('#cmp-angle [data-angle]').forEach((b) => b.setAttribute('aria-checked', b.dataset.angle === angle));
      $$('#cmp-mode [data-mode]').forEach((b) => b.setAttribute('aria-checked', b.dataset.mode === mode));
      const zone = $('#cmp-zone');
      if (ds.length < 1) { zone.innerHTML = '<p class="vide-liste">Pas de photo pour cet angle.</p>'; return; }
      const pA = ph.find((p) => p.angle === angle && p.date === dA);
      const pB = ph.find((p) => p.angle === angle && p.date === dB);
      const images = mode === 'cote'
        ? `<div class="cmp-cote"><figure><img src="${pA.img}" alt="Avant"><figcaption>${dateCourte(dA)}</figcaption></figure>
             <figure><img src="${pB.img}" alt="Après"><figcaption>${dateCourte(dB)}</figcaption></figure></div>`
        : `<div class="cmp-superpose" id="cmp-superpose" style="--pos:50%">
             <img src="${pB.img}" alt="Après"><img src="${pA.img}" alt="Avant" class="cmp-dessus">
             <span class="cmp-trait"></span><span class="cmp-etiq g">${dateCourte(dA)}</span><span class="cmp-etiq d">${dateCourte(dB)}</span></div>
           <input type="range" min="0" max="100" value="50" id="cmp-curseur" aria-label="Curseur avant / après">`;
      zone.innerHTML = images + tableau(dA, dB);
      $('#cmp-curseur')?.addEventListener('input', (ev) => $('#cmp-superpose').style.setProperty('--pos', ev.target.value + '%'));
    }

    /** Poids et mensurations aux deux dates, avec l'écart */
    function tableau(a, b) {
      const pes = Profil.pesees(), mes = mesures();
      const lignes = [];
      const pa = plusProche(pes, a, 7), pb = plusProche(pes, b, 7);
      if (pa || pb) lignes.push(['Poids', pa?.kg, pb?.kg, 'kg']);
      const ma = plusProche(mes, a, 14), mb = plusProche(mes, b, 14);
      for (const [c, l, u] of CHAMPS) if (ma?.[c] != null || mb?.[c] != null) lignes.push([l, ma?.[c], mb?.[c], u]);
      if (!lignes.length) return '<p class="aide">Ajoute des pesées et des mensurations proches de ces dates pour les voir ici.</p>';
      const ecart = (x, y) => (x != null && y != null ? `${y - x > 0 ? '+' : ''}${fmt(Math.round((y - x) * 10) / 10)}` : '');
      return `<table class="table-cmp"><thead><tr><th></th><th>${dateCourte(a)}</th><th>${dateCourte(b)}</th><th>Écart</th></tr></thead>
        <tbody>${lignes.map(([l, x, y, u]) => `<tr><td>${l}</td><td>${x != null ? fmt(x) + ' ' + u : '—'}</td><td>${y != null ? fmt(y) + ' ' + u : '—'}</td><td>${ecart(x, y)}</td></tr>`).join('')}</tbody></table>
        <p class="aide">Valeurs les plus proches de chaque date (pesée à 7 jours près, mesures à 14 jours près).</p>`;
    }

    const z = $('.comparaison');
    z.addEventListener('click', (ev) => {
      const b = ev.target.closest('button');
      if (b?.dataset.angle) { angle = b.dataset.angle; rendre(); }
      if (b?.dataset.mode) { mode = b.dataset.mode; rendre(); }
    });
    $('#cmp-a').addEventListener('change', (ev) => { dA = ev.target.value; rendre(); });
    $('#cmp-b').addEventListener('change', (ev) => { dB = ev.target.value; rendre(); });
    rendre();
    await promesse;
  }

  /* =================================================================
     RAPPEL MENSUEL (carte sur l'accueil, jamais insistant)
     ================================================================= */

  /** Carte de rappel pour l'accueil, ou '' si rien à rappeler */
  /** Texte du rappel mensuel (mesures + photos), ou null s'il n'est pas dû */
  function texteRappel() {
    const r = reglages();
    if (!r.rappelMensuel || Date.now() < (r.rappelPlusTard || 0)) return null;
    const dernieres = [...mesures().map((m) => m.date), ...photos().map((p) => p.date)].sort();
    const derniere = dernieres[dernieres.length - 1];
    // Rien encore : on attend que le profil soit rempli pour ne pas surcharger le premier lancement
    if (!derniere && !Profil.lire().prenom) return null;
    if (derniere && Date.now() - +new Date(derniere + 'T12:00') < 30 * JOUR) return null;
    return `${derniere ? `Tes dernières mesures datent du ${dateLongue(derniere)}.` : 'Prends tes premières mesures et photos : dans quelques semaines, tu pourras comparer.'} 5 minutes suffisent.`;
  }

  function htmlRappel() {
    const texte = texteRappel();
    if (!texte) return '';
    return `<section class="carte carte-rappel">
      <h2>Le point du mois</h2>
      <p>${texte}</p>
      <div class="boutons-fiche">
        <button class="btn btn-lien" data-action="rappel-plus-tard">Plus tard</button>
        <button class="btn btn-principal" data-action="rappel-ouvrir">C'est parti</button></div>
    </section>`;
  }

  /** « Plus tard » : on n'en reparle pas pendant 7 jours */
  function reporterRappel() {
    Base.mettre('reglages', { ...reglages(), rappelPlusTard: Date.now() + 7 * JOUR });
  }

  return { afficher, action, changement, htmlRappel, texteRappel, reporterRappel, CHAMPS };
})();
