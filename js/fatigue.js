/* =====================================================================
   FATIGUE MUSCULAIRE (en %) — calcul, textes et carte de l'accueil
   ---------------------------------------------------------------------
   Les nombres et leurs sources sont dans js/fatigue-reglages.js ;
   les études sont résumées dans RECHERCHE_FATIGUE.md.

   1. Chaque série de travail cochée apporte au muscle principal :
        parSerie × facteur RIR × facteur charge × rendement décroissant
      (et 50 % de cet apport à chaque muscle secondaire).
   2. Chaque apport baisse ensuite de façon exponentielle :
        apport × exp(−temps écoulé / τ)
      avec τ choisi pour qu'un muscle à 100 % repasse à 20 % (« prêt »)
      en « recuperationH » heures × ajustements (étirement, niveau, âge,
      sèche, ressenti personnel).
   3. Fatigue d'un muscle = somme des apports, plafonnée à 100 %.
   L'heure prise en compte est celle de CHAQUE série (enregistrée quand tu
   la coches) ; la séance en cours compte donc déjà. Rien n'est remis à
   zéro à minuit : seul le temps réel écoulé compte.
   ===================================================================== */

const Fatigue = (() => {
  const R = REGLAGES_FATIGUE;
  const M = MuscuOutils;
  const H = 3600e3;
  const LN = Math.log(100 / R.seuilPret);           // 100 % → seuil en exactement T heures
  const CLE_PERSO = 'fatigue-perso';                  // rythme personnel appris (questionnaire)
  const HORIZON = 12 * 24 * H;                         // au-delà, une série ne compte plus

  /* ---------- Rythme personnel (questionnaire « Courbatures ? ») ---------- */
  const perso = () => ({ id: CLE_PERSO, muscles: {}, reponses: {}, ...(Base.get('reglages', CLE_PERSO) || {}) });

  /** Multiplicateur du temps de récupération lié à la personne (niveau, âge, sèche) */
  function facteurPersonne() {
    let f = 1;
    try {
      const p = Profil.lire();
      f *= R.niveau[p.niveau] || 1;
      const age = Number(p.age);
      if (age) { const palier = R.age.find(([a]) => age >= a); if (palier) f *= palier[1]; }
      if (p.objectif === 'perte') f *= R.seche;
    } catch { /* profil pas encore prêt */ }
    return f;
  }

  /** Temps de récupération (h) d'un muscle pour un exercice donné */
  function heuresRecup(m, exId, fPersonne, pers) {
    let h = (R.recuperationH[m] || 72) * fPersonne * (pers.muscles[m] || 1);
    if (R.etirement.exercices.includes(exId)) h *= R.etirement.facteur;
    return h;
  }

  /* ---------- Apport d'une série ---------- */

  /** RIR de la série : noté (RPE), sinon estimé à partir de ton meilleur 1RM estimé */
  function rirSerie(s, e, ref) {
    if (s.rpe) return Math.max(0, Math.round(10 - Number(s.rpe)));
    if (!ref || e.type === 'duree') return R.rirParDefaut;
    const kg = Number(s.kg) || 0, reps = Number(s.reps) || 0;
    // Exercices au poids du corps : on compare les répétitions à ton record
    const valeur = e.type === 'pdc' && !kg ? reps : M.e1rm(kg, reps);
    if (!valeur) return R.rirParDefaut;
    const rapport = valeur / Math.max(ref, valeur);
    const seuil = R.seuilsRirEstime.find(([min]) => rapport >= min);
    return seuil ? seuil[1] : R.rirLoin;
  }

  /** Facteur charge : % du 1RM estimé (Pareja-Blanco 2019) */
  function facteurCharge(s, e, ref, rir) {
    const kg = Number(s.kg) || 0;
    if (e.type !== 'poids' || !ref || !kg) return 1;
    const pct = kg / ref;
    if (pct < R.chargeLegere.pct && rir <= R.chargeLegere.rirMax) return R.chargeLegere.facteur;
    if (pct > R.chargeLourde.pct) return R.chargeLourde.facteur;
    return 1;
  }

  /** Référence (meilleur 1RM estimé, ou record de reps au poids du corps) avant cette séance */
  function reference(exId, e, avant, cache) {
    const cle = exId + '|' + avant;
    if (cache.has(cle)) return cache.get(cle);
    const b = M.meilleurs(M.historique(exId, avant));
    const ref = e.type === 'pdc' && !b.e1rm ? b.repsMax : b.e1rm;
    cache.set(cle, ref || 0);
    return ref || 0;
  }

  /** Séances à prendre en compte : enregistrées + séance en cours */
  function seancesRecentes(maintenant) {
    const liste = M.seances().filter((s) => (s.fin || s.debut) >= maintenant - HORIZON && s.debut <= maintenant);
    const enCours = typeof Muscu !== 'undefined' && Muscu.seanceEnCours && Muscu.seanceEnCours();
    if (enCours && !liste.some((s) => s.id === enCours.id)) liste.unshift({ ...enCours, enCours: true });
    return liste;
  }

  /**
   * Apports de fatigue → { muscle: [{ t, v, tau, seanceId }] }
   * t = heure de la série, v = apport (en %), tau = constante de temps (ms)
   */
  function apports(maintenant = Date.now()) {
    const res = {};
    const fP = facteurPersonne();
    const pers = perso();
    const cache = new Map();
    const ajouter = (m, a) => { (res[m] = res[m] || []).push(a); };
    for (const s of seancesRecentes(maintenant)) {
      const rang = {};                                  // nombre de séries déjà faites par muscle dans CETTE séance
      const series = [];
      for (const ex of s.exercices || []) {
        const e = M.exo(ex.exId);
        if (!e || e.groupe === 'cardio' || e.type === 'distance') continue;
        for (const serie of M.seriesTravail(ex)) series.push({ ex, e, serie, t: serie.t || (s.enCours ? maintenant : s.fin || s.debut) });
      }
      series.sort((a, b) => a.t - b.t);                 // ordre réel des séries (rendements décroissants)
      for (const { ex, e, serie, t } of series) {
        if (t > maintenant || t < maintenant - HORIZON) continue;
        const ref = reference(ex.exId, e, s.debut, cache);
        const rir = rirSerie(serie, e, ref);
        let v = R.parSerie * R.facteurRir[Math.min(rir, R.facteurRir.length - 1)] * facteurCharge(serie, e, ref, rir);
        if (e.type === 'duree') v *= Math.min(R.volumeMax, Math.max(R.volumeMin, (Number(serie.sec) || 0) / R.secondesReference));
        const muscles = [[e.muscle, 1], ...(e.secondaires || []).map((m) => [m, R.secondaire])];
        for (const [m, part] of muscles) {
          rang[m] = (rang[m] || 0) + part;               // une série secondaire compte pour une demi-série
          const decroissance = 1 / (1 + R.decroissance * (rang[m] - part));
          ajouter(m, { t, v: v * part * decroissance, tau: heuresRecup(m, ex.exId, fP, pers) * H / LN, seanceId: s.id, principal: part === 1 });
        }
      }
    }
    return res;
  }

  /** Fatigue (0-100) à l'instant t, à partir des apports d'un muscle */
  function fatigueA(liste, t) {
    let f = 0;
    for (const a of liste || []) if (t >= a.t) f += a.v * Math.exp(-(t - a.t) / a.tau);
    return Math.min(100, f);
  }

  /** Heure où la fatigue passe sous le seuil « prêt » (recherche par dichotomie : la courbe ne fait que baisser) */
  function heurePret(liste, maintenant) {
    if (fatigueA(liste, maintenant) < R.seuilPret) return null;
    let bas = maintenant, haut = maintenant + HORIZON;
    for (let i = 0; i < 30; i++) {
      const mil = (bas + haut) / 2;
      if (fatigueA(liste, mil) < R.seuilPret) haut = mil; else bas = mil;
    }
    return haut;
  }

  /**
   * État de chaque muscle →
   * { muscle: { pourcent, palier (1 à 4), pretA (heure « prêt », null si déjà prêt), derniere (heure de la dernière série) } }
   */
  function etat(maintenant = Date.now()) {
    const ap = apports(maintenant);
    const res = {};
    for (const m of Corps.LISTE) {
      const liste = ap[m];
      const pourcent = Math.round(fatigueA(liste, maintenant));
      res[m] = { pourcent, palier: palier(pourcent), pretA: heurePret(liste, maintenant), derniere: liste ? Math.max(...liste.map((a) => a.t)) : null };
    }
    return res;
  }

  /** 4 = très fatigué (80-100 %) … 1 = reposé (0-20 %) */
  function palier(p) {
    const [p4, p3, p2] = R.paliers;
    return p >= p4 ? 4 : p >= p3 ? 3 : p >= p2 ? 2 : 1;
  }
  const couleur = (p) => `var(--fatigue-${palier(p)})`;

  /* ---------- Textes ---------- */

  /** « aujourd'hui », « hier », « demain », « jeudi » ou « 12 mars » */
  function nomJour(d, maintenant = Date.now()) {
    const ecart = Math.round((DateLocale.debutJour(d) - DateLocale.debutJour(maintenant)) / (24 * H));
    if (ecart === 0) return 'aujourd’hui';
    if (ecart === -1) return 'hier';
    if (ecart === 1) return 'demain';
    if (Math.abs(ecart) < 7) return new Date(d).toLocaleDateString('fr-FR', { weekday: 'long' });
    return new Date(d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' });
  }
  const heureTexte = (d) => { const x = new Date(d); return `${x.getHours()} h${x.getMinutes() ? ' ' + String(x.getMinutes()).padStart(2, '0') : ''}`; };

  /** « hier à 18 h 30 » */
  const texteDerniere = (t, maintenant = Date.now()) => (t ? `${nomJour(t, maintenant)} à ${heureTexte(t)}` : 'jamais');

  /** « prêt maintenant », « prêt aujourd'hui vers 18 h », « prêt demain vers 14 h » (arrondi à l'heure) */
  function textePret(pretA, maintenant = Date.now()) {
    if (!pretA) return 'prêt maintenant';
    const d = new Date(pretA);
    if (d.getMinutes() >= 30) d.setHours(d.getHours() + 1);
    d.setMinutes(0, 0, 0);
    return `prêt ${nomJour(d, maintenant)} vers ${d.getHours()} h`;
  }

  /** Phrase « Muscles prêts aujourd'hui : … » */
  function textePrets(et, maintenant = Date.now()) {
    const finJour = DateLocale.finJour(maintenant);
    const prets = [], pasPrets = [];
    for (const m of Corps.LISTE) (!et[m].pretA || et[m].pretA <= finJour ? prets : pasPrets).push(m);
    const noms = (l) => l.map((m) => {
      const x = et[m];
      return esc(MUSCLES[m]) + (x.pretA ? ` <small>(${esc(textePret(x.pretA, maintenant).replace('prêt aujourd’hui ', ''))})</small>` : '');
    }).join(', ');
    if (!pasPrets.length) return '<b>Muscles prêts aujourd’hui :</b> tout le corps 💪';
    if (!prets.length) return '<b>Muscles prêts aujourd’hui :</b> aucun, journée de repos conseillée 😴';
    if (prets.length > pasPrets.length) return `<b>Muscles prêts aujourd’hui :</b> tous sauf ${pasPrets.map((m) => esc(MUSCLES[m])).join(', ')}`;
    return `<b>Muscles prêts aujourd’hui :</b> ${noms(prets)}`;
  }

  const MENTION = 'Estimation basée sur la recherche scientifique ; écoute aussi tes sensations.';

  /** Légende des couleurs */
  function htmlLegende() {
    const [p4, p3, p2] = R.paliers;
    return `<div class="legende-muscles">
      <span><i style="background:var(--fatigue-4)"></i>${p4}-100 %</span>
      <span><i style="background:var(--fatigue-3)"></i>${p3}-${p4} %</span>
      <span><i style="background:var(--fatigue-2)"></i>${p2}-${p3} %</span>
      <span><i style="background:var(--fatigue-1)"></i>0-${p2} %</span></div>`;
  }

  /* ---------- Questionnaire du lendemain « Courbatures ? » ---------- */

  /**
   * Séance à laquelle poser la question : terminée hier (ou avant-hier au plus tard),
   * pas encore répondue → { seance, muscles } ou null.
   */
  function questionCourbatures(maintenant = Date.now()) {
    const p = perso();
    const aujourd = DateLocale.debutJour(maintenant);
    for (const s of M.seances()) {
      if (!s.fin || s.fin >= aujourd) continue;               // séance d'aujourd'hui : on attend demain
      if (s.fin < aujourd - 2 * 24 * H) break;                 // trop ancienne
      if (p.reponses[s.id]) continue;
      const muscles = [];
      for (const ex of s.exercices || []) {
        const e = M.exo(ex.exId);
        if (e && e.groupe !== 'cardio' && M.seriesTravail(ex).length && !muscles.includes(e.muscle)) muscles.push(e.muscle);
      }
      if (muscles.length) return { seance: s, muscles };
    }
    return null;
  }

  /** Enregistre la réponse et ajuste le rythme personnel des muscles concernés */
  async function repondreCourbatures(seanceId, reponse) {
    const p = perso();
    const q = questionCourbatures();
    const muscles = q && q.seance.id === seanceId ? q.muscles : [];
    const f = R.ressenti[reponse] || 1;
    for (const m of muscles) {
      p.muscles[m] = Math.min(R.ressenti.max, Math.max(R.ressenti.min, (p.muscles[m] || 1) * f));
    }
    p.reponses[seanceId] = reponse;
    // On ne garde que les 60 dernières réponses
    const cles = Object.keys(p.reponses);
    if (cles.length > 60) cles.slice(0, cles.length - 60).forEach((c) => delete p.reponses[c]);
    await Base.mettre('reglages', p);
  }

  function htmlQuestion() {
    const q = questionCourbatures();
    if (!q) return '';
    const noms = q.muscles.slice(0, 4).map((m) => esc(MUSCLES[m].toLowerCase())).join(', ');
    return `<div class="question-courbatures" data-seance="${esc(q.seance.id)}">
      <p><b>Courbatures ?</b> <small>après « ${esc(q.seance.nom || 'ta séance')} » (${noms})</small></p>
      <div class="segment segment-mini" role="group" aria-label="Courbatures">
        <button type="button" data-action="courbatures" data-r="aucune">Aucune</button>
        <button type="button" data-action="courbatures" data-r="legeres">Légères</button>
        <button type="button" data-action="courbatures" data-r="fortes">Fortes</button>
      </div></div>`;
  }

  /* ---------- Carte de l'accueil ---------- */

  /** Liste des muscles, du plus fatigué au plus reposé (avec le %) */
  function htmlListe(et = etat()) {
    const lignes = Corps.LISTE.map((m) => ({ m, ...et[m] }))
      .sort((a, b) => b.pourcent - a.pourcent || MUSCLES[a.m].localeCompare(MUSCLES[b.m]))
      .map((x) => `<li><button type="button" data-action="muscle" data-muscle="${x.m}">
        <span class="pastille-etat" style="background:var(--fatigue-${x.palier})"></span>
        <span class="nom">${esc(MUSCLES[x.m])}</span>
        <span class="mini-barre"><i style="width:${Math.min(100, x.pourcent)}%;background:var(--fatigue-${x.palier})"></i></span>
        <b class="valeur">${x.pourcent} %</b></button></li>`);
    // Les 5 plus fatigués sont visibles ; les autres d'un appui
    return `<div class="liste-fatigue"><p class="titre-liste">Du plus fatigué au plus reposé</p>
      <ul class="liste-muscles">${lignes.slice(0, 5).join('')}</ul>
      <details><summary>Voir les ${lignes.length - 5} autres muscles</summary><ul class="liste-muscles">${lignes.slice(5).join('')}</ul></details></div>`;
  }

  /** Carte de l'accueil : corps (face OU dos, bascule d'un appui), légende, muscles prêts */
  function htmlAccueil(vue = 'face') {
    const et = etat();
    const couleurs = {};
    for (const m of Corps.LISTE) couleurs[m] = couleur(et[m].pourcent);
    return `<section class="carte carte-fatigue" aria-label="Fatigue des muscles">
      <div class="carte-titre-ligne">
        <h2>Fatigue musculaire</h2>
        <div class="segment segment-mini" role="radiogroup" aria-label="Vue du corps">
          <button type="button" role="radio" data-action="vue-corps" data-v="face" aria-checked="${vue === 'face'}">Face</button>
          <button type="button" role="radio" data-action="vue-corps" data-v="dos" aria-checked="${vue === 'dos'}">Dos</button>
        </div>
      </div>
      <div class="corps-zone">
        <!-- Petit écran : une seule vue (bouton Face / Dos). Assez de place : face et dos côte à côte (voir ios.css) -->
        <div class="corps-accueil corps-simple">${Corps.svg({ couleurs, titre: `Fatigue des muscles, vue de ${vue === 'face' ? 'face' : 'dos'}`, interactif: true, vue, classe: 'corps-fatigue' })}</div>
        <div class="corps-accueil corps-double">${Corps.svg({ couleurs, titre: 'Fatigue des muscles, face et dos', interactif: true, classe: 'corps-fatigue' })}</div>
        <div class="corps-cote">
          ${htmlLegende()}
          <p class="muscles-prets">${textePrets(et)}</p>
          <p class="aide">Touche un muscle pour le détail · double appui ou pince pour zoomer.</p>
        </div>
      </div>
      ${htmlListe(et)}
      ${htmlQuestion()}
      <p class="aide mention-fatigue">${MENTION} <button type="button" class="btn-lien-texte" data-action="fatigue-calcul">Comment c’est calculé ?</button></p>
    </section>`;
  }

  /* ---------- Page « Comment c'est calculé ? » ---------- */
  function ouvrirExplications() {
    const src = (auteurs, annee, titre, revue, lien) => `<li><b>${auteurs} (${annee})</b> — <i>${titre}</i>. ${revue}. <a href="${lien}" target="_blank" rel="noopener">Lien</a></li>`;
    const pers = perso();
    const appris = Object.entries(pers.muscles).filter(([, f]) => Math.abs(f - 1) > 0.01);
    ouvrirModale(`
      <h2>Comment c’est calculé ?</h2>
      <p class="aide">${MENTION}</p>
      <h3>1. Chaque série ajoute de la fatigue</h3>
      <p>Chaque série de travail cochée (pas les échauffements) ajoute environ <b>${R.parSerie} %</b> au muscle principal et la moitié aux muscles secondaires. Cet apport est :</p>
      <ul>
        <li><b>plus grand près de l’échec</b> : on utilise ton RPE (RPE 10 = échec, RPE 8 = 2 reps en réserve). Sans RPE, l’appli compare la série à ton meilleur niveau sur l’exercice ;</li>
        <li><b>un peu plus grand</b> avec une charge légère poussée jusqu’à l’échec, <b>un peu plus petit</b> au-delà de 85 % de ton max ;</li>
        <li><b>dégressif</b> : la 6ᵉ série d’un muscle dans la séance compte environ deux tiers de la 1ʳᵉ.</li>
      </ul>
      <h3>2. Puis elle baisse avec le temps</h3>
      <p>La fatigue baisse vite au début puis plus lentement (courbe exponentielle), selon le temps réel écoulé — rien n’est remis à zéro à minuit. Un muscle est « prêt » sous <b>${R.seuilPret} %</b>. Depuis 100 %, il faut environ :</p>
      <ul>
        <li>72 h : quadriceps, ischios, fessiers, lombaires, adducteurs</li>
        <li>60 h : pectoraux · 54 h : dos</li>
        <li>48 h : épaules, biceps, triceps, trapèzes</li>
        <li>36 h : mollets, abdos, obliques, avant-bras</li>
      </ul>
      <p>Ces durées sont allongées pour les exercices qui étirent beaucoup le muscle (soulevé roumain, écartés, curl incliné…), pour un niveau débutant, après 40 ans, ou en période de sèche ; raccourcies pour un niveau confirmé. Ton niveau se règle dans Profil.</p>
      <h3>3. Ton ressenti compte</h3>
      <p>Le lendemain d’une séance, l’appli te demande si tu as des courbatures. Tes réponses ajustent petit à petit la vitesse de récupération de chaque muscle.${appris.length ? ` Déjà appris : ${appris.map(([m, f]) => `${esc(MUSCLES[m] || m)} ${f > 1 ? 'plus lent' : 'plus rapide'} (×${fmt(f, 2)})`).join(', ')}.` : ''}</p>
      <h3>Sources principales</h3>
      <ul class="sources">
        ${src('Morán-Navarro R. et al.', 2017, 'Time course of recovery following resistance training leading or not to failure', 'Eur J Appl Physiol', 'https://doi.org/10.1007/s00421-017-3725-7')}
        ${src('Pareja-Blanco F. et al.', 2019, 'Time Course of Recovery Following Resistance Exercise with Different Loading Magnitudes and Velocity Loss in the Set', 'Sports', 'https://doi.org/10.3390/sports7030059')}
        ${src('Belcher D. J. et al.', 2019, 'Time course of recovery is similar for the back squat, bench press, and deadlift in well-trained males', 'Appl Physiol Nutr Metab', 'https://pubmed.ncbi.nlm.nih.gov/30779596/')}
        ${src('Korak J. A. et al.', 2015, 'Resistance Training Recovery: Considerations for Single vs. Multi-joint Movements and Upper vs. Lower Body Muscles', 'Int J Exerc Sci', 'https://doi.org/10.70252/PNGM5741')}
        ${src('Vieira J. G. et al.', 2022, 'Effects of Resistance Training to Muscle Failure on Acute Fatigue: A Systematic Review and Meta-Analysis', 'Sports Med', 'https://doi.org/10.1007/s40279-021-01602-x')}
        ${src('Zourdos M. C. et al.', 2016, 'Novel Resistance Training-Specific RPE Scale Measuring Repetitions in Reserve', 'J Strength Cond Res', 'https://doi.org/10.1519/JSC.0000000000001049')}
        ${src('Chen T. C. et al.', 2011, 'Comparison in eccentric exercise-induced muscle damage among four limb muscles', 'Eur J Appl Physiol', 'https://doi.org/10.1007/s00421-010-1648-7')}
        ${src('Lievens E. et al.', 2020, 'Muscle fiber typology substantially influences time to recover from high-intensity exercise', 'J Appl Physiol', 'https://doi.org/10.1152/japplphysiol.00636.2019')}
        ${src('Nosaka K., Sakamoto K.', 2001, 'Effect of elbow joint angle on the magnitude of muscle damage to the elbow flexors', 'Med Sci Sports Exerc', 'https://pubmed.ncbi.nlm.nih.gov/11194107/')}
        ${src('Newton M. J. et al.', 2008, 'Comparison of responses to strenuous eccentric exercise of the elbow flexors between resistance-trained and untrained men', 'J Strength Cond Res', 'https://doi.org/10.1519/JSC.0b013e3181660003')}
        ${src('Fell J., Williams A.', 2008, 'The effect of aging on skeletal-muscle recovery from exercise', 'J Aging Phys Act', 'https://doi.org/10.1123/japa.16.1.97')}
        ${src('Davies R. W. et al.', 2018, 'Sex Differences in the Temporal Recovery of Neuromuscular Function Following Resistance Training', 'Front Physiol', 'https://doi.org/10.3389/fphys.2018.01480')}
      </ul>
      <p class="aide">Les études ne mesurent pas toutes la même chose et ne sont pas toujours d’accord (par exemple sur les différences hommes / femmes : l’appli n’en fait donc pas). Plusieurs nombres sont des estimations raisonnables, signalées comme telles dans le code.</p>
      <div class="pile-boutons"><button class="btn btn-large btn-lien" data-valeur="">Fermer</button></div>`, 'modale-pleine');
  }

  return {
    etat, apports, palier, couleur, textePret, textePrets, texteDerniere, htmlLegende, htmlAccueil,
    questionCourbatures, repondreCourbatures, ouvrirExplications, MENTION
  };
})();
