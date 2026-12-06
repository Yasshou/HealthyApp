/* =====================================================================
   CARTE DES MUSCLES (onglet Progrès → Muscles)
   ---------------------------------------------------------------------
   Deux vues sur la même silhouette (js/corps.js) :

   1. FATIGUE — pourcentage de fatigue de chaque muscle, calculé par
      js/fatigue.js (réglages dans js/fatigue-reglages.js), en 4 couleurs :
      80-100 % / 50-80 % / 20-50 % / 0-20 %. C'est la même carte que sur
      l'accueil.

   2. VOLUME — séries de la semaine (lundi → dimanche) par muscle,
      comparées à la fourchette conseillée de 10 à 20 séries :
        bleu = en dessous, vert = dans la fourchette, orange = au-dessus.

   Les échauffements ne comptent jamais (MuscuOutils.seriesTravail).
   Les exercices de cardio sont ignorés.
   ===================================================================== */

const CarteMuscles = (() => {
  const M = MuscuOutils;
  const FOURCHETTE = { min: 10, max: 20 };

  /** Lundi 0 h de la semaine en cours */
  function debutSemaine(d = new Date()) {
    const l = new Date(DateLocale.debutSemaine(d));   // lundi 00:00 (js/dates.js)
    return +l;
  }

  /**
   * Parcourt les séances terminées depuis une date et appelle
   * rappel(muscle, nbSeriesPondérées, séance, exercice) pour chaque muscle touché.
   */
  function parcourir(depuis, rappel) {
    for (const s of M.seances()) {
      if (s.debut < depuis) break;             // les séances sont triées, plus récentes d'abord
      for (const ex of s.exercices) {
        const e = M.exo(ex.exId);
        const n = M.seriesTravail(ex).length;
        if (!e || !n || e.groupe === 'cardio') continue;
        rappel(e.muscle, n, s, ex);
        (e.secondaires || []).forEach((m) => rappel(m, n / 2, s, ex));
      }
    }
  }

  /** Séries pondérées par muscle depuis une date → { pectoraux: 12, ... } */
  function seriesParMuscle(depuis = debutSemaine()) {
    const r = {};
    parcourir(depuis, (m, n) => { r[m] = (r[m] || 0) + n; });
    return r;
  }

  /** Couleur d'un muscle dans la vue volume */
  function etatVolume(n) {
    if (!n) return 'aucun';
    if (n < FOURCHETTE.min) return 'bas';
    if (n <= FOURCHETTE.max) return 'ok';
    return 'haut';
  }
  const COULEURS_VOLUME = { aucun: '', bas: 'var(--vol-bas)', ok: 'var(--accent)', haut: 'var(--orange)' };

  const nb = (v) => fmt(Math.round(v * 2) / 2);   // arrondi à la demi-série

  /* ---------- Affichage ---------- */

  /** Code HTML de la carte (vue = 'recup' ou 'volume') */
  function html(vue) {
    const couleurs = {};
    let liste;
    if (vue === 'volume') {
      const v = seriesParMuscle();
      for (const m of Corps.LISTE) couleurs[m] = COULEURS_VOLUME[etatVolume(v[m] || 0)];
      liste = Corps.LISTE.map((m) => ({ m, n: v[m] || 0 })).sort((a, b) => b.n - a.n).map(({ m, n }) => `
        <li><button data-action="muscle" data-muscle="${m}">
          <span class="pastille-etat vol-${etatVolume(n)}"></span><span class="nom">${esc(MUSCLES[m])}</span>
          <span class="mini-barre"><i class="vol-${etatVolume(n)}" style="width:${Math.min(100, (n / FOURCHETTE.max) * 100)}%"></i><b style="left:${(FOURCHETTE.min / FOURCHETTE.max) * 100}%"></b></span>
          <span class="valeur">${nb(n)}</span></button></li>`).join('');
    } else {
      const f = Fatigue.etat();
      for (const m of Corps.LISTE) couleurs[m] = Fatigue.couleur(f[m].pourcent);
      liste = Corps.LISTE.map((m) => ({ m, ...f[m] }))
        .sort((a, b) => b.pourcent - a.pourcent || MUSCLES[a.m].localeCompare(MUSCLES[b.m]))
        .map((x) => `
        <li><button data-action="muscle" data-muscle="${x.m}">
          <span class="pastille-etat" style="background:var(--fatigue-${x.palier})"></span><span class="nom">${esc(MUSCLES[x.m])}</span>
          <span class="details">${x.pourcent} %${x.pretA ? ' · ' + Fatigue.textePret(x.pretA) : ''}</span></button></li>`).join('');
    }
    const legende = vue === 'volume'
      ? `<div class="legende-muscles"><span><i class="vol-bas"></i>Moins de ${FOURCHETTE.min}</span><span><i class="vol-ok"></i>${FOURCHETTE.min} à ${FOURCHETTE.max}</span><span><i class="vol-haut"></i>Plus de ${FOURCHETTE.max}</span></div>`
      : Fatigue.htmlLegende();
    const aide = vue === 'volume'
      ? `Séries de travail de la semaine (depuis lundi). Un muscle secondaire compte pour ½ série. Repère conseillé : ${FOURCHETTE.min} à ${FOURCHETTE.max} séries par semaine.`
      : 'Fatigue selon tes séries récentes (volume et RPE). Elle baisse en 48 h pour les petits muscles et 72 h pour les gros.';
    return `
      <div class="carte-muscles">${Corps.svg({ couleurs, titre: 'Carte des muscles', interactif: true, classe: 'corps-grand' })}</div>
      ${legende}
      <p class="aide">${aide} Touche un muscle pour le détail.</p>
      <ul class="liste-muscles">${liste}</ul>`;
  }

  /** Fiche d'un muscle : séries, dernière séance, exercices pour le travailler */
  async function detail(m) {
    const semaine = seriesParMuscle()[m] || 0;
    const f = Fatigue.etat()[m];
    // Dernière séance où ce muscle a travaillé (principal ou secondaire)
    let derniere = null;
    const exosDerniere = [];
    parcourir(0, (mu, n, s, ex) => {
      if (mu !== m) return;
      if (!derniere) derniere = s;
      if (s === derniere && !exosDerniere.includes(ex)) exosDerniere.push(ex);
    });
    const exos = M.tousExercices().filter((e) => e.muscle === m && e.groupe !== 'cardio');
    const img = (e) => {
      const src = M.imageExo(e);
      return src ? `<img class="vignette" src="${esc(src)}" alt="" loading="lazy">` : '<span class="vignette vignette-vide" aria-hidden="true">🏋️</span>';
    };
    const enCours = Muscu.seanceEnCours();
    const choix = await ouvrirModale(`
      <h2>${esc(MUSCLES[m])}</h2>
      <div class="corps-mini corps-centre">${Corps.svg({ couleurs: { [m]: Fatigue.couleur(f.pourcent) }, titre: MUSCLES[m] })}</div>
      <div class="chiffres-muscle">
        <div><b>${nb(semaine)}</b><small>séries cette semaine<br>(repère ${FOURCHETTE.min}–${FOURCHETTE.max})</small></div>
        <div><b>${f.pourcent} %</b><small>de fatigue<br>${Fatigue.textePret(f.pretA)}</small></div>
      </div>
      <p class="aide centre">${f.derniere ? `Dernière série : ${esc(Fatigue.texteDerniere(f.derniere))} · ` : ''}${esc(Fatigue.textePret(f.pretA))}<br>${esc(Fatigue.MENTION)}
        <button type="button" class="btn-lien-texte" data-valeur="calcul:">Comment c’est calculé ?</button></p>
      <h3>🗓️ Dernière séance</h3>
      ${derniere ? `<p><b>${esc(derniere.nom)}</b> · ${new Date(derniere.debut).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
        <ul class="historique-exo">${exosDerniere.map((ex) => `<li><span>${esc(Muscu.nomExo(ex.exId))}</span><span>${M.seriesTravail(ex).map((s) => esc(M.texteSerie(s, M.exo(ex.exId)?.type))).join(' · ')}</span></li>`).join('')}</ul>`
        : '<p class="aide">Pas encore travaillé.</p>'}
      <h3>💪 Exercices pour ce muscle</h3>
      <p class="aide">Touche ＋ pour l'ajouter ${enCours ? 'à ta séance en cours' : 'à une nouvelle séance'}, ou le nom pour voir la fiche.</p>
      <ul class="liste-exos liste-exos-ajout">${exos.map((e) => `
        <li><button data-valeur="fiche:${esc(e.id)}">${img(e)}<span class="produit-infos"><b>${esc(e.nom)}</b><small class="details">${esc(MATERIELS[e.materiel] || '')}</small></span></button>
          <button class="btn-icone btn-plus" data-valeur="ajouter:${esc(e.id)}" aria-label="Ajouter ${esc(e.nom)} à ma séance">＋</button></li>`).join('') || '<li class="vide-liste">Aucun exercice.</li>'}</ul>
      <div class="pile-boutons"><button class="btn btn-large btn-lien" data-valeur="">Fermer</button></div>`, 'feuille-muscle');

    if (!choix) return;
    const [action, id] = choix.split(':');
    if (action === 'calcul') { Fatigue.ouvrirExplications(); return; }
    if (action === 'fiche') { await Muscu.fiche(id); return; }
    if (action === 'ajouter') {
      if (Muscu.seanceEnCours()) { Muscu.ajouterExerciceSeance(id); Muscu.ouvrirSeance(); return; }
      const ok = await confirmer('Démarrer une séance ?', `Une séance libre va commencer avec « ${esc(Muscu.nomExo(id))} ». Tu pourras ajouter d'autres exercices ensuite.`, 'Démarrer', false);
      if (ok) Muscu.demarrerSeance(null, null, [id]);
    }
  }

  return { html, detail, seriesParMuscle, debutSemaine, FOURCHETTE };
})();
