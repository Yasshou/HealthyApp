/* =====================================================================
   PROFIL, CALCUL DES CALORIES ET SUIVI DU POIDS
   ---------------------------------------------------------------------
   Formules :
   - Métabolisme de base (Mifflin-St Jeor) :
       homme : 10 × poids + 6,25 × taille − 5 × âge + 5
       femme : 10 × poids + 6,25 × taille − 5 × âge − 161
   - Dépense journalière = métabolisme × facteur d'activité
   - Calories cibles = dépense + (rythme kg/semaine × 7700 kcal) / 7
   - Sécurité : jamais sous le métabolisme de base, jamais plus de 25 % de déficit
   - Protéines = g/kg × poids ; lipides = g/kg × poids (au moins 20 % des kcal) ;
     glucides = le reste
   ===================================================================== */

const Profil = (() => {
  const NIVEAUX = [
    { cle: 'sedentaire', nom: 'Sédentaire', facteur: 1.2, aide: 'Travail assis, peu ou pas de sport' },
    { cle: 'leger', nom: 'Légèrement actif', facteur: 1.375, aide: '1 à 3 séances par semaine, ou travail un peu actif' },
    { cle: 'actif', nom: 'Actif', facteur: 1.55, aide: '3 à 5 séances par semaine' },
    { cle: 'tres-actif', nom: 'Très actif', facteur: 1.725, aide: '6 à 7 séances par semaine, ou travail physique' }
  ];
  const OBJECTIFS = [
    { cle: 'perte', nom: 'Perte de gras', rythmes: [-0.25, -0.5, -0.75] },
    { cle: 'maintien', nom: 'Maintien', rythmes: [0] },
    { cle: 'prise', nom: 'Prise de muscle', rythmes: [0.25, 0.5] }
  ];
  const KCAL_PAR_KG = 7700;
  const PROFIL_DEFAUT = {
    // Champs obligatoires (sexe, âge, taille, poids) VIDES au départ : rien n'est inventé.
    id: 'moi', prenom: '', sexe: null, age: null, taille: null, poids: null, niveau: null,
    activite: 'actif', objectif: 'maintien', rythme: 0, protParKg: 2.0, lipParKg: 0.9
  };

  /* ---------- Calculs (fonctions pures, faciles à tester) ---------- */

  /** Le profil a-t-il tout ce qu'il faut pour calculer les besoins ? */
  const complet = (p) => !!(p.sexe && p.age > 0 && p.taille > 0 && p.poids > 0);

  function metabolismeBase({ sexe, poids, taille, age }) {
    return 10 * poids + 6.25 * taille - 5 * age + (sexe === 'f' ? -161 : 5);
  }

  /** Renvoie tous les résultats + les alertes de sécurité */
  function calculer(p) {
    const niveau = NIVEAUX.find((n) => n.cle === p.activite) || NIVEAUX[2];
    const bmr = metabolismeBase(p);
    const tdee = bmr * niveau.facteur;
    const ajustement = (p.rythme || 0) * KCAL_PAR_KG / 7;
    let cible = tdee + ajustement;
    const alertes = [];

    // Sécurité 1 : pas plus de 25 % de déficit
    if (cible < tdee * 0.75) {
      cible = tdee * 0.75;
      alertes.push('Rythme trop rapide : le déficit est limité à 25 % de ta dépense. Tu perdras un peu moins vite, mais sans abîmer tes muscles ni ton énergie.');
    }
    // Sécurité 2 : jamais sous le métabolisme de base
    if (cible < bmr) {
      cible = bmr;
      alertes.push('Les calories sont remontées à ton métabolisme de base : descendre plus bas n\'est pas conseillé.');
    }
    cible = Math.round(cible / 10) * 10;

    const p_g = Math.round(p.protParKg * p.poids);
    const lipMin = (cible * 0.2) / 9;                 // 20 % des calories minimum
    const l_g = Math.round(Math.max(p.lipParKg * p.poids, lipMin));
    let g_g = Math.round((cible - p_g * 4 - l_g * 9) / 4);
    if (g_g < 50) alertes.push('Il reste très peu de glucides : baisse un peu les protéines ou les lipides.');
    g_g = Math.max(0, g_g);

    return {
      bmr: Math.round(bmr), tdee: Math.round(tdee), facteur: niveau.facteur,
      ajustement: Math.round(ajustement), cible, p: p_g, l: l_g, g: g_g, alertes,
      deficitPct: Math.round((1 - cible / tdee) * 100)
    };
  }

  /* ---------- Données ---------- */

  const lire = () => ({ ...PROFIL_DEFAUT, ...(Base.get('profil', 'moi') || {}) });
  const enregistrer = (p) => Base.mettre('profil', p);
  const pesees = () => Base.liste('poids').sort((a, b) => a.date.localeCompare(b.date));

  /** Moyenne des pesées des 7 derniers jours (ou null) */
  function moyenne7j(liste = pesees(), jusquA = new Date()) {
    const fin = new Date(jusquA); fin.setHours(23, 59, 59, 999);
    const debut = new Date(fin); debut.setDate(debut.getDate() - 7);   // setDate : sûr au changement d'heure
    const dans = liste.filter((x) => { const t = +new Date(x.date + 'T12:00'); return t > +debut && t <= +fin; });
    return dans.length ? dans.reduce((s, x) => s + x.kg, 0) / dans.length : null;
  }

  /* ---------- Affichage ---------- */

  function afficher() {
    const p = lire();
    const f = $('#form-profil');
    f.elements.prenom.value = p.prenom || '';
    // Champ vide si pas encore rempli (l'exemple grisé « Ex. 25 » s'affiche alors)
    const ecrire = (nom, v) => { const c = f.elements[nom]; if (document.activeElement !== c) c.value = v ? fmt(v) : ''; };
    ecrire('age', p.age);
    ecrire('taille', p.taille);
    ecrire('poids', p.poids);
    f.elements.protParKg.value = p.protParKg;
    f.elements.lipParKg.value = p.lipParKg;
    $$('#profil-sexe button').forEach((b) => b.setAttribute('aria-checked', b.dataset.v === p.sexe));
    $$('#profil-niveau button').forEach((b) => b.setAttribute('aria-checked', b.dataset.v === (p.niveau || 'intermediaire')));
    // Niveau d'activité : liste de choix iOS (coche à droite)
    $('#profil-activite').innerHTML = NIVEAUX.map((n) => `
      <li><button type="button" class="item-content choix-ligne" data-v="${n.cle}" role="radio" aria-checked="${n.cle === p.activite}">
        <div class="item-inner"><div class="item-title">${n.nom}<div class="item-footer">${n.aide}</div></div>
          <div class="item-after">${n.cle === p.activite ? IOS.icone('coche') : ''}</div></div></button></li>`).join('');
    $$('#profil-objectif button').forEach((b) => b.setAttribute('aria-checked', b.dataset.v === p.objectif));
    const obj = OBJECTIFS.find((o) => o.cle === p.objectif);
    $('#profil-rythme').innerHTML = obj.cle === 'maintien' ? '' : obj.rythmes.map((r) => `
      <button type="button" role="radio" data-v="${r}" aria-checked="${r === p.rythme}">${r > 0 ? '+' : '−'}${fmt(Math.abs(r), 2)} kg</button>`).join('');
    $('#bloc-rythme').hidden = obj.cle === 'maintien';
    afficherEntete(p);
    afficherResultats(p);
    afficherPoids();
    const rappel = $('#notif-rappel');
    if (rappel) rappel.checked = (Base.get('reglages', 'progres') || {}).rappelMensuel !== false;
    afficherReglagesNatifs();
  }

  /* ---------- Réglages de l'app iPhone : rappels de séance, Apple Santé ---------- */
  const JOURS = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
  const NOMS_JOURS = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];
  function afficherReglagesNatifs() {
    if (!Natif.estNatif()) return;
    const r = Natif.reglagesRappels();
    $('#notif-seance').checked = r.seance;
    $('#notif-heure').value = r.heure;
    $('#ligne-notif-heure').hidden = !r.seance;
    const jours = $('#notif-jours');
    jours.hidden = !r.seance;
    jours.innerHTML = JOURS.map((j, i) => `<button type="button" class="puce" data-jour="${i + 1}" aria-label="${NOMS_JOURS[i]}" aria-pressed="${r.jours.includes(i + 1)}">${j}</button>`).join('');
    $('#sante-actif').checked = Natif.santeActive();
  }

  /* ---------- Photo de profil ----------
     Elle reste sur ce téléphone (localStorage), en petit format (256 × 256,
     environ 20 Ko) : elle n'est ni synchronisée ni envoyée nulle part. */
  const CLE_PHOTO = 'mpr_photo_profil';
  const photo = () => { try { return localStorage.getItem(CLE_PHOTO) || ''; } catch { return ''; } };

  /** Initiales du prénom (« Yassine » → « Y », « Jean Marc » → « JM ») */
  function initiales(prenom = lire().prenom) {
    const mots = String(prenom || '').trim().split(/[\s-]+/).filter(Boolean);
    return mots.length ? mots.slice(0, 2).map((m) => m.charAt(0).toUpperCase()).join('') : '';
  }

  /** Contenu d'un rond d'avatar : la photo, sinon les initiales, sinon une silhouette */
  function htmlAvatar(p = lire()) {
    const ph = photo();
    if (ph) return `<img src="${ph}" alt="">`;
    const ini = initiales(p.prenom);
    return ini ? `<span class="initiales">${esc(ini)}</span>`
      : '<svg class="icone-pleine" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8.5" r="4.2"/><path d="M4 20.5c.7-4.2 4-6.6 8-6.6s7.3 2.4 8 6.6Z"/></svg>';
  }

  /** Met à jour les boutons ronds de profil en haut à droite des 4 onglets */
  function majBoutonsProfil(p = lire()) {
    const contenu = htmlAvatar(p);
    $$('.avatar-profil').forEach((el) => { el.innerHTML = contenu; });
  }

  /** Réduit et recadre la photo choisie (carré centré de 256 px), puis l'enregistre */
  function choisirPhoto(fichier) {
    if (!fichier || !fichier.type.startsWith('image/')) return;
    const url = URL.createObjectURL(fichier);
    const img = new Image();
    img.onload = () => {
      const cote = Math.min(img.naturalWidth, img.naturalHeight);
      const c = document.createElement('canvas');
      c.width = c.height = 256;
      c.getContext('2d').drawImage(img, (img.naturalWidth - cote) / 2, (img.naturalHeight - cote) / 2, cote, cote, 0, 0, 256, 256);
      URL.revokeObjectURL(url);
      try {
        localStorage.setItem(CLE_PHOTO, c.toDataURL('image/jpeg', 0.85));
        IOS.haptique('succes');
        toast('Photo de profil mise à jour');
      } catch { toast('Photo trop lourde pour être enregistrée'); }
      afficherEntete();
    };
    img.onerror = () => { URL.revokeObjectURL(url); toast('Cette image ne peut pas être lue'); };
    img.src = url;
  }

  /** Appui sur l'avatar ou « Modifier » : galerie, ou retirer la photo actuelle */
  /** Ouvre la galerie : celle de l'iPhone dans l'app, sinon le sélecteur de fichiers */
  async function ouvrirGalerie() {
    if (Natif.cameraDispo()) {
      try { choisirPhoto(await Natif.choisirPhoto()); } catch { toast('Galerie indisponible'); }
      return;
    }
    $('#input-photo-profil').click();
  }

  async function modifierPhoto() {
    if (!photo()) { ouvrirGalerie(); return; }
    const c = await ouvrirModale(`<h2>Photo de profil</h2>
      <div class="pile-boutons">
        <button class="btn btn-large" data-valeur="galerie">Choisir une autre photo</button>
        <button class="btn btn-large btn-danger" data-valeur="retirer">Retirer la photo</button>
        <button class="btn btn-lien" data-valeur="">Annuler</button></div>`, 'modale-petite');
    if (c === 'galerie') ouvrirGalerie();
    if (c === 'retirer') { localStorage.removeItem(CLE_PHOTO); afficherEntete(); }
  }

  /** En-tête : grand avatar (photo ou initiales), prénom, niveau (comme la carte Apple ID des Réglages) */
  function afficherEntete(p = lire()) {
    majBoutonsProfil(p);
    const el = $('#profil-entete');
    if (!el) return;
    const nom = p.prenom || 'Mon profil';
    let sous = complet(p) ? `${fmt(p.poids)} kg · ${p.taille} cm · ${p.age} ans` : 'Profil à compléter';
    try { const n = Recompenses.niveau(); if (n?.niveau) sous = `Niveau ${n.niveau} · ${sous}`; } catch { /* récompenses pas prêtes */ }
    el.innerHTML = `<button type="button" class="avatar" data-photo-profil aria-label="Changer ma photo de profil">${htmlAvatar(p)}</button>
      <button type="button" class="lien-photo" data-photo-profil>${photo() ? 'Modifier la photo' : 'Ajouter une photo'}</button>
      <div class="profil-nom">${esc(nom)}</div>
      <div class="profil-sous">${esc(sous)}</div>`;
  }

  function afficherResultats(p) {
    $('#lbl-prot').textContent = `${fmt(p.protParKg)} g/kg`;
    $('#lbl-lip').textContent = `${fmt(p.lipParKg, 2)} g/kg`;
    // Remplissage coloré à gauche du curseur (comme sur iPhone)
    $$('#form-profil input[type="range"]').forEach((c) => c.style.setProperty('--p', `${((c.value - c.min) / (c.max - c.min)) * 100}%`));
    // Tant que sexe, âge, taille et poids ne sont pas remplis : aucun calcul
    const btn = $('#btn-appliquer-objectifs');
    if (!complet(p)) {
      const manque = [!p.sexe && 'sexe', !(p.age > 0) && 'âge', !(p.taille > 0) && 'taille', !(p.poids > 0) && 'poids'].filter(Boolean);
      $('#resultats-profil').innerHTML = `<p class="profil-incomplet"><b>Complète ton profil pour calculer tes besoins</b><br><small>Il manque : ${manque.join(', ')}.</small></p>`;
      if (btn) btn.disabled = true;
      return;
    }
    if (btn) btn.disabled = false;
    const r = calculer(p);
    $('#resultats-profil').innerHTML = `
      <div class="resultat-gros"><b data-n="${r.cible}">${fmt(r.cible, 0)}</b><span>kcal / jour</span></div>
      <div class="total-chiffres">
        <div class="chiffre"><b>${r.p}</b><span>Protéines (g)</span></div>
        <div class="chiffre"><b>${r.l}</b><span>Lipides (g)</span></div>
        <div class="chiffre"><b>${r.g}</b><span>Glucides (g)</span></div>
        <div class="chiffre"><b>${fmt(r.tdee, 0)}</b><span>Dépense</span></div>
      </div>
      ${r.alertes.map((a) => `<p class="alerte">${a}</p>`).join('')}
      <details class="explication"><summary>Comment c'est calculé ?</summary>
        <ol>
          <li><b>Métabolisme de base</b> (ce que ton corps brûle au repos, formule de Mifflin-St Jeor) : <b>${fmt(r.bmr, 0)} kcal</b>.</li>
          <li><b>Dépense journalière</b> = ${fmt(r.bmr, 0)} × ${fmt(r.facteur, 3)} (activité) = <b>${fmt(r.tdee, 0)} kcal</b>.</li>
          <li><b>Objectif</b> : ${p.rythme ? `${p.rythme > 0 ? '+' : '−'}${fmt(Math.abs(p.rythme), 2)} kg/semaine × 7700 kcal ÷ 7 jours = ${r.ajustement > 0 ? '+' : ''}${fmt(r.ajustement, 0)} kcal/jour` : 'maintien, pas d\'ajustement'} → <b>${fmt(r.cible, 0)} kcal</b>${r.deficitPct > 0 ? ` (déficit de ${r.deficitPct} %)` : ''}.</li>
          <li><b>Protéines</b> : ${fmt(p.protParKg)} g × ${fmt(p.poids)} kg = ${r.p} g · <b>Lipides</b> : ${r.l} g (≥ 20 % des kcal) · <b>Glucides</b> : le reste = ${r.g} g.</li>
        </ol>
      </details>
      <p class="aide">Ce sont des estimations ; ajuste selon l'évolution de ton poids sur 2-3 semaines.</p>`;
  }

  function afficherPoids() {
    const liste = pesees();
    const derniers = [...liste].reverse().slice(0, 8);
    // Pesées : glisser vers la gauche pour supprimer (comme dans Mail)
    $('#liste-poids').innerHTML = derniers.length ? derniers.map((x) => `
      <li class="swipeout"><div class="swipeout-content item-content"><div class="item-inner">
        <div class="item-title">${new Date(x.date + 'T12:00').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}</div>
        <div class="item-after chiffre-ligne">${fmt(x.kg)} kg</div></div></div>
        <div class="swipeout-actions-right"><a class="swipeout-delete" data-suppr-poids="${esc(x.id)}" aria-label="Supprimer cette pesée">Supprimer</a></div></li>`).join('')
      : '<li class="item-content"><div class="item-inner"><div class="item-title texte-doux">Aucune pesée pour l\'instant.</div></div></li>';

    // Courbe : pesées + moyenne glissante sur 7 jours
    const moyennes = liste.map((x) => ({ x: x.date + 'T12:00', y: moyenne7j(liste, new Date(x.date + 'T12:00')) }));
    Graphique.courbe($('#graphique-poids'), [
      { nom: 'Pesées', couleur: 'var(--texte-doux)', points: liste.map((x) => ({ x: x.date + 'T12:00', y: x.kg })) },
      { nom: 'Moyenne 7 jours', couleur: 'var(--accent)', points: moyennes, sansPoints: true }
    ], { unite: 'kg' });

    // Proposition de recalcul si le poids moyen a nettement changé
    const moy = moyenne7j(liste);
    const p = lire();
    const bloc = $('#suggestion-poids');
    if (moy && Math.abs(moy - p.poids) >= 1.5) {
      bloc.hidden = false;
      bloc.innerHTML = `<p>Ton poids moyen sur 7 jours est de <b>${fmt(moy)} kg</b> (profil : ${fmt(p.poids)} kg).</p>
        <button class="btn btn-principal" id="btn-recalculer">Recalculer mes besoins</button>`;
      $('#btn-recalculer').onclick = () => {
        p.poids = Math.round(moy * 10) / 10;
        enregistrer(p); afficher();
        toast('Besoins recalculés. Pense à les appliquer à tes objectifs nutrition.');
      };
    } else bloc.hidden = true;
  }

  /* ---------- Événements ---------- */

  function brancher() {
    const f = $('#form-profil');
    const majChamp = () => {
      const p = lire();
      p.prenom = f.elements.prenom.value.trim().slice(0, 30);
      for (const k of ['age', 'taille', 'poids', 'protParKg', 'lipParKg']) {
        const v = lireNombre(f.elements[k].value);
        if (v !== null && v > 0) p[k] = v;
        else if (['age', 'taille', 'poids'].includes(k)) p[k] = null;   // champ vidé : on n'invente pas de valeur
      }
      enregistrer(p);
      afficherResultats(p);
      afficherEntete(p);
      if (typeof Accueil !== 'undefined') Accueil.afficher();
    };
    f.addEventListener('input', majChamp);

    // Boutons à choix (sexe, activité, objectif, rythme)
    f.addEventListener('click', (e) => {
      const b = e.target.closest('button[data-v]');
      if (!b) return;
      const groupe = b.closest('[data-champ]')?.dataset.champ;
      if (!groupe) return;
      const p = lire();
      if (groupe === 'rythme') p.rythme = parseFloat(b.dataset.v);
      else p[groupe] = b.dataset.v;
      if (groupe === 'objectif') {
        const obj = OBJECTIFS.find((o) => o.cle === p.objectif);
        // Rythme par défaut : modéré
        p.rythme = obj.cle === 'perte' ? -0.5 : obj.cle === 'prise' ? 0.25 : 0;
      }
      enregistrer(p);
      afficher();
    });

    $('#btn-appliquer-objectifs').addEventListener('click', async () => {
      if (!complet(lire())) { toast('Complète d’abord ton profil'); return; }
      const r = calculer(lire());
      const ok = await confirmer('Appliquer à mes objectifs nutrition ?',
        `Tes objectifs deviendront : <b>${fmt(r.cible, 0)} kcal</b>, ${r.p} g de protéines, ${r.l} g de lipides, ${r.g} g de glucides. Tu pourras toujours les modifier à la main dans Nutrition.`, 'Appliquer', false);
      if (!ok) return;
      etat.objectifs = { kcal: r.cible, p: r.p, l: r.l, g: r.g };
      sauvegarder(); majTotaux(); afficherReglages();
      toast('Objectifs nutrition mis à jour ✓');
    });

    // Photo de profil : avatar ou lien « Modifier la photo »
    $('#profil-entete').addEventListener('click', (e) => { if (e.target.closest('[data-photo-profil]')) modifierPhoto(); });
    $('#input-photo-profil').addEventListener('change', (e) => { choisirPhoto(e.target.files[0]); e.target.value = ''; });

    // Rappel mensuel des mesures (même réglage que dans Progrès › Corps)
    $('#notif-rappel').addEventListener('change', (e) => {
      Base.mettre('reglages', { rappelMensuel: true, rappelPlusTard: 0, ...(Base.get('reglages', 'progres') || {}), id: 'progres', rappelMensuel: e.target.checked });
      if (typeof Accueil !== 'undefined') Accueil.afficher();
      Natif.programmerRappels(e.target.checked);  // notification du 1er du mois (app iPhone)
    });

    // Rappels de séance (app iPhone) : interrupteur, heure, jours
    $('#notif-seance').addEventListener('change', async (e) => {
      const r = { ...Natif.reglagesRappels(), seance: e.target.checked };
      if (r.seance && !(await Natif.autoriserNotifications())) {
        e.target.checked = false;
        informer('Notifications désactivées', 'Autorise les notifications de Mon Plan Repas dans Réglages › Notifications de l’iPhone, puis réessaie.');
        return;
      }
      await Natif.enregistrerRappels(r);
      afficherReglagesNatifs();
      if (r.seance) toast('Rappel de séance activé');
    });
    $('#notif-heure').addEventListener('change', (e) => {
      if (!e.target.value) return;
      Natif.enregistrerRappels({ ...Natif.reglagesRappels(), heure: e.target.value });
    });
    $('#notif-jours').addEventListener('click', (e) => {
      const b = e.target.closest('[data-jour]');
      if (!b) return;
      IOS.haptique('selection');
      const r = Natif.reglagesRappels();
      const j = +b.dataset.jour;
      r.jours = r.jours.includes(j) ? r.jours.filter((x) => x !== j) : [...r.jours, j].sort();
      Natif.enregistrerRappels(r);
      afficherReglagesNatifs();
    });

    // Apple Santé
    $('#sante-actif').addEventListener('change', async (e) => {
      if (!e.target.checked) { Natif.desactiverSante(); toast('Santé n’est plus synchronisé'); return; }
      if (!(await Natif.santeDisponible()) || !(await Natif.activerSante())) {
        e.target.checked = false;
        informer('Apple Santé indisponible', 'Santé n’a pas pu être ouvert sur cet appareil. Vérifie dans Réglages › Santé › Accès aux données que Mon Plan Repas est autorisé.');
        return;
      }
      // Les pesées déjà dans l'app partent aussi vers Santé (une seule fois sur ce téléphone)
      await Natif.exporterPeseesUneFois(pesees());
      afficherPoids();
      toast('Synchronisé avec Apple Santé');
    });

    // Pesées
    $('#form-poids').elements.date.value = aujourdhui();
    $('#form-poids').addEventListener('submit', (e) => {
      e.preventDefault();
      const kg = lireNombre(e.target.elements.kg.value);
      const date = e.target.elements.date.value || aujourdhui();
      if (!kg || kg < 25 || kg > 350) { toast('Poids invalide'); return; }
      const pesee = { id: 'p_' + date, date, kg: Math.round(kg * 10) / 10 };
      Base.mettre('poids', pesee);
      Natif.ecrirePoids(pesee);                  // Apple Santé, si activé (app iPhone)
      e.target.elements.kg.value = '';
      afficherPoids();
      toast('Pesée enregistrée');
    });
    $('#liste-poids').addEventListener('click', (e) => {
      const b = e.target.closest('[data-suppr-poids]');
      if (!b) return;
      // swipeout-delete : Framework7 fait disparaître la ligne en douceur, puis on supprime
      IOS.haptique('moyen');
      const id = b.dataset.supprPoids;
      setTimeout(() => { Base.supprimer('poids', id); afficherPoids(); }, IOS.app ? 350 : 0);
    });
  }

  return { brancher, afficher, majBoutonsProfil, CLE_PHOTO, calculer, metabolismeBase, lire, complet, pesees, moyenne7j, NIVEAUX };
})();

/* aujourdhui() est maintenant dans js/dates.js (DateLocale) */
