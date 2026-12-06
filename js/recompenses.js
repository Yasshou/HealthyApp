/* =====================================================================
   RÉCOMPENSES : niveaux de la mascotte, série de semaines, badges,
   journal nutrition, et réglages du coach / de la mascotte.
   ---------------------------------------------------------------------
   Rien n'est « gagné en restant dans l'app » : tout se calcule à partir
   de tes séances, de tes semaines validées et de tes records.

   ▸ EXPÉRIENCE (XP) de la mascotte
       séance terminée       : 50 XP + 2 XP par série de travail (max +30)
       record battu          : 25 XP chacun
       semaine validée       : 100 XP
     → 10 niveaux (tableau NIVEAUX ci-dessous, modifiable).

   ▸ SÉRIE EN SEMAINES
     Une semaine (lundi → dimanche) est validée si tu as fait le nombre de
     séances prévu par ton programme actif (ou l'objectif choisi dans le
     Profil si tu n'as pas de programme). Les jours de repos ne comptent
     pas : seule la semaine entière compte.
     Joker : 1 par mois. Une semaine ratée utilise automatiquement le joker
     du mois : la série ne tombe pas à zéro (elle n'augmente pas non plus).
     La semaine en cours ne casse jamais la série tant qu'elle n'est pas finie.

   ▸ BADGES : liste BADGES ci-dessous. Ils ne déclenchent AUCUNE
     notification : on les voit dans le résumé de fin de séance (un seul
     message même s'il y en a plusieurs) et dans « Mes badges ».

   ▸ JOURNAL NUTRITION : le bouton « J'ai suivi mon menu aujourd'hui » de
     l'accueil enregistre les totaux du jour (collection 'journal').
   ===================================================================== */

/* ---------- Réglages du coach, de la mascotte et des récompenses ---------- */
const REGLAGES_COACH_DEFAUT = {
  id: 'coach',
  actif: true,                 // coach activé
  presence: 'normal',          // 'discret' | 'normal' | 'bavard'
  nomMascotte: 'Kiwi',
  accessoiresRetires: [],      // accessoires débloqués mais retirés par l'utilisateur
  recompenses: true,           // série de semaines + badges visibles
  objectifSemaine: 3,          // séances / semaine si aucun programme actif
  niveauVu: 1,                 // dernier niveau dont l'animation a été montrée
  dernierMessage: '',          // date du dernier message d'ouverture (1 par jour max)
  memo: {},                    // dates des derniers messages par type (anti-répétition)
  ia: false                    // coach IA (optionnel, désactivé par défaut) : js/coach-ia.js
};
function reglagesCoach() {
  const r = { ...REGLAGES_COACH_DEFAUT, ...(Base.get('reglages', 'coach') || {}) };
  r.memo = { ...(r.memo || {}) };
  return r;
}
function enregistrerReglagesCoach(r) { Base.mettre('reglages', { ...r, id: 'coach' }); }

const Recompenses = (() => {
  const M = MuscuOutils;
  const JOUR = 86400e3;

  const NIVEAUX = [
    { nom: 'Débutant', xp: 0 }, { nom: 'Motivé', xp: 150 }, { nom: 'Régulier', xp: 400 },
    { nom: 'Costaud', xp: 800 }, { nom: 'Confirmé', xp: 1300 }, { nom: 'Solide', xp: 2000 },
    { nom: 'Athlète', xp: 2900 }, { nom: 'Machine', xp: 4000 }, { nom: 'Bête de salle', xp: 5400 },
    { nom: 'Légende', xp: 7200 }
  ];
  // Accessoires et niveau qui les débloque
  const ACCESSOIRES = {
    bandeau: { nom: 'Bandeau', niveau: 2 }, gants: { nom: 'Gants', niveau: 3 },
    ceinture: { nom: 'Ceinture de force', niveau: 5 }, medaille: { nom: 'Médaille', niveau: 7 },
    cape: { nom: 'Cape', niveau: 9 }, couronne: { nom: 'Couronne', niveau: 10 }
  };

  /* =================================================================
     SEMAINES ET SÉRIE
     ================================================================= */

  /** Lundi 0 h de la semaine d'une date */
  function lundi(t = Date.now()) {
    const d = new Date(t); d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
    return d;
  }
  /** Mois d'une semaine = mois de son jeudi (une semaine à cheval compte pour le mois qui en a le plus de jours) */
  const cleMois = (lundiSemaine) => { const j = new Date(lundiSemaine); j.setDate(j.getDate() + 3); return `${j.getFullYear()}-${j.getMonth() + 1}`; };

  /** Séances visées par semaine : programme actif, sinon le réglage du profil */
  function objectifSemaine() {
    return M.programmeActif() ? M.seancesParSemaine() : (reglagesCoach().objectifSemaine || 3);
  }

  /**
   * Calcule la série de semaines.
   * → { serie, meilleure, validees, enCours: { n, objectif, validee }, jokerDispo, semaines: [...] }
   */
  function semaines() {
    const liste = M.seances();
    const obj = objectifSemaine();
    const res = { serie: 0, meilleure: 0, validees: 0, enCours: { n: 0, objectif: obj, validee: false }, jokerDispo: true, semaines: [] };
    const actuel = lundi();
    res.enCours.n = liste.filter((s) => s.debut >= +actuel).length;
    res.enCours.validee = res.enCours.n >= obj;
    if (!liste.length) return res;
    const jokers = new Set();
    const d = lundi(liste[liste.length - 1].debut);       // semaine de la toute première séance
    while (+d <= +actuel) {
      const f = new Date(d); f.setDate(f.getDate() + 7);
      const n = liste.filter((s) => s.debut >= +d && s.debut < +f).length;
      const enCours = +d === +actuel;
      let etat;
      if (n >= obj) { etat = 'validee'; res.serie++; res.validees++; }
      else if (enCours) etat = 'en-cours';                        // pas finie : ne casse rien
      else if (!jokers.has(cleMois(d))) { jokers.add(cleMois(d)); etat = 'joker'; }
      else { etat = 'ratee'; res.serie = 0; }
      res.meilleure = Math.max(res.meilleure, res.serie);
      res.semaines.push({ debut: +d, n, etat });
      d.setDate(d.getDate() + 7);
    }
    res.jokerDispo = !jokers.has(cleMois(actuel));
    return res;
  }

  /* =================================================================
     EXPÉRIENCE ET NIVEAUX
     ================================================================= */

  const xpSeance = (s) => 50 + Math.min(30, 2 * (s.stats?.nbSeries || 0)) + 25 * (s.records?.length || 0);

  function xpTotal() {
    return M.seances().reduce((t, s) => t + xpSeance(s), 0) + 100 * semaines().validees;
  }

  /** Niveau pour un total d'XP → { niveau, nom, xp, min, max, pourcent } */
  function niveau(xp = xpTotal()) {
    let i = 0;
    while (i < NIVEAUX.length - 1 && xp >= NIVEAUX[i + 1].xp) i++;
    const min = NIVEAUX[i].xp, max = NIVEAUX[i + 1]?.xp ?? null;
    return { niveau: i + 1, nom: NIVEAUX[i].nom, xp, min, max, pourcent: max ? Math.round(((xp - min) / (max - min)) * 100) : 100 };
  }

  /** Accessoires portés : tous ceux débloqués, sauf ceux retirés */
  function accessoiresPortes(n = niveau().niveau) {
    const r = reglagesCoach();
    return Object.entries(ACCESSOIRES).filter(([k, a]) => n >= a.niveau && !r.accessoiresRetires.includes(k)).map(([k]) => k);
  }

  /** Dessin de la mascotte avec son niveau et ses accessoires */
  function dessin(expression = 'contente', taille = 96, classe = '') {
    const n = niveau().niveau;
    return Mascotte.svg({ expression, niveau: n, accessoires: accessoiresPortes(n), taille, classe });
  }

  /** Niveau gagné et pas encore fêté ? → le nouveau niveau, sinon null (et on le marque comme vu) */
  function niveauAFeter() {
    const r = reglagesCoach();
    const n = niveau();
    if (n.niveau <= (r.niveauVu || 1)) return null;
    r.niveauVu = n.niveau;
    enregistrerReglagesCoach(r);
    return n;
  }

  /* =================================================================
     JOURNAL NUTRITION
     ================================================================= */

  // Le journal contient TOUTES les journées (historique, enregistré à minuit).
  // Pour les badges et la série, on ne compte que les journées VALIDÉES
  // (bouton de l'accueil). Les anciennes notes (avant la v2.5) n'ont pas
  // de champ « valide » : elles comptent comme validées.
  const estValidee = (j) => j && j.valide !== false;
  const journee = (date = aujourdhui()) => { const j = Base.get('journal', 'j_' + date); return estValidee(j) ? j : null; };
  const journal = () => Base.liste('journal').filter(estValidee).sort((a, b) => a.date.localeCompare(b.date));

  /** « Valider ma journée » : enregistre la journée d'aujourd'hui (aliments + totaux) comme validée */
  function noterJournee() {
    enregistrerJournal(etat.jour || nouveauJour(aujourdhui()), true);
    verifierBadges();
  }
  function annulerJournee() { if (etat.jour) enregistrerJournal(etat.jour, false); }

  /** Nombre de jours de suite notés dans le journal (jusqu'à aujourd'hui ou hier) */
  function joursSuiteJournal() {
    const dates = new Set(journal().map((j) => j.date));
    let n = 0;
    const d = new Date();
    if (!dates.has(aujourdhui(d))) d.setDate(d.getDate() - 1);
    while (dates.has(aujourdhui(d))) { n++; d.setDate(d.getDate() - 1); }
    return n;
  }
  /** Meilleure suite de jours notés (pour le badge) */
  function meilleureSuiteJournal() {
    let best = 0, cur = 0, prec = null;
    for (const j of journal()) {
      const t = +new Date(j.date + 'T12:00');
      cur = prec !== null && Math.round((t - prec) / JOUR) === 1 ? cur + 1 : 1;
      best = Math.max(best, cur); prec = t;
    }
    return best;
  }

  /* =================================================================
     BADGES
     ================================================================= */

  /** Données utiles aux badges, calculées une seule fois */
  function bilan() {
    const liste = M.seances();
    let volume = 0, max100 = false;
    for (const s of liste) {
      volume += s.stats?.volume || 0;
      for (const x of s.exercices) {
        if (M.exo(x.exId)?.type === 'poids' && M.seriesTravail(x).some((se) => Number(se.kg) >= 100)) max100 = true;
      }
    }
    return { nb: liste.length, records: liste.some((s) => s.records?.length), volume, max100, meilleureSerie: semaines().meilleure, journal: meilleureSuiteJournal() };
  }

  // id, emoji, nom, description, condition
  const BADGES = [
    ['premiere-seance', '🎬', 'Première séance', 'Terminer ta toute première séance', (b) => b.nb >= 1],
    ['seances-10', '🔟', '10 séances', 'Terminer 10 séances', (b) => b.nb >= 10],
    ['seances-50', '💪', '50 séances', 'Terminer 50 séances', (b) => b.nb >= 50],
    ['seances-100', '💯', '100 séances', 'Terminer 100 séances', (b) => b.nb >= 100],
    ['premier-record', '🏆', 'Premier record', 'Battre un de tes records', (b) => b.records],
    ['semaines-4', '🔥', '4 semaines de suite', 'Valider 4 semaines d\'affilée', (b) => b.meilleureSerie >= 4],
    ['semaines-12', '🌋', '12 semaines de suite', 'Valider 12 semaines d\'affilée (3 mois)', (b) => b.meilleureSerie >= 12],
    ['semaines-26', '☄️', '26 semaines de suite', 'Valider 26 semaines d\'affilée (6 mois)', (b) => b.meilleureSerie >= 26],
    ['cent-kilos', '🏋️', 'Premier 100 kg', 'Soulever 100 kg ou plus sur un exercice', (b) => b.max100],
    ['volume-10t', '🧱', '10 tonnes', 'Soulever 10 tonnes au total', (b) => b.volume >= 10000],
    ['volume-100t', '🚚', '100 tonnes', 'Soulever 100 tonnes au total', (b) => b.volume >= 100000],
    ['volume-500t', '🚢', '500 tonnes', 'Soulever 500 tonnes au total', (b) => b.volume >= 500000],
    ['volume-1000t', '🏔️', '1 000 tonnes', 'Soulever 1 000 tonnes au total', (b) => b.volume >= 1000000],
    ['nutrition-semaine', '🥗', 'Semaine nutrition', 'Noter ton menu 7 jours de suite', (b) => b.journal >= 7]
  ];

  /** Enregistre les badges nouvellement obtenus (sans rien afficher) → liste des nouveaux */
  function verifierBadges() {
    const b = bilan();
    const nouveaux = [];
    for (const [id, , , , cond] of BADGES) {
      if (!Base.get('badges', id) && cond(b)) {
        Base.mettre('badges', { id, date: Date.now(), vu: false });
        nouveaux.push(id);
      }
    }
    return nouveaux;
  }

  /** Badges obtenus mais pas encore montrés (et on les marque comme vus) */
  function badgesAMontrer() {
    const liste = Base.liste('badges').filter((x) => !x.vu);
    liste.forEach((x) => Base.mettre('badges', { ...x, vu: true }));
    return liste.map((x) => BADGES.find((b) => b[0] === x.id)).filter(Boolean);
  }

  /** Page « Mes badges » (fenêtre plein écran) */
  async function pageBadges() {
    const obtenus = Object.fromEntries(Base.liste('badges').map((x) => [x.id, x.date]));
    const se = semaines();
    const n = niveau();
    await ouvrirModale(`
      <h2>🏅 Mes badges</h2>
      <div class="badges-entete">
        ${dessin('fiere', 72)}
        <div><b>${esc(reglagesCoach().nomMascotte)} · niveau ${n.niveau}</b><br><small class="aide">${n.nom} · ${n.xp} XP</small>
          <br><small class="aide">🔥 Série actuelle : ${se.serie} semaine${se.serie > 1 ? 's' : ''} · record : ${se.meilleure}</small></div>
      </div>
      <p class="aide">${Object.keys(obtenus).length} badge${Object.keys(obtenus).length > 1 ? 's' : ''} sur ${BADGES.length}</p>
      <ul class="grille-badges">${BADGES.map(([id, emoji, nom, desc]) => `
        <li class="${obtenus[id] ? 'obtenu' : 'verrouille'}"><span class="badge-emoji">${obtenus[id] ? emoji : '🔒'}</span>
          <b>${nom}</b><small>${obtenus[id] ? 'Obtenu le ' + new Date(obtenus[id]).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' }) : desc}</small></li>`).join('')}</ul>
      <h3>Les niveaux de ${esc(reglagesCoach().nomMascotte)}</h3>
      <ol class="liste-niveaux">${NIVEAUX.map((x, i) => `<li class="${i + 1 <= n.niveau ? 'atteint' : ''}"><b>${i + 1}. ${x.nom}</b><small>${x.xp} XP${Object.values(ACCESSOIRES).filter((a) => a.niveau === i + 1).map((a) => ' · débloque : ' + a.nom).join('')}</small></li>`).join('')}</ol>
      <p class="aide">XP : 50 par séance (+2 par série, max +30), 25 par record, 100 par semaine validée.</p>
      <div class="pile-boutons"><button class="btn btn-large btn-lien" data-valeur="">Fermer</button></div>`, 'modale-pleine');
  }

  /* =================================================================
     RÉGLAGES (carte « Coach et mascotte » du Profil)
     ================================================================= */

  function afficherReglages() {
    const el = $('#reglages-coach');
    if (!el) return;
    const r = reglagesCoach();
    const n = niveau().niveau;
    el.innerHTML = `
      <p class="titre-groupe">Coach et mascotte</p>
      ${IOS.liste(`
        <li class="item-content ligne-mascotte"><div class="item-media">${dessin('contente', 44)}</div><div class="item-inner">
          <div class="item-title">Nom</div>
          <div class="item-after"><input id="nom-mascotte" class="input-ligne" maxlength="20" value="${esc(r.nomMascotte)}" autocomplete="off" aria-label="Nom de la mascotte"></div></div></li>
        ${IOS.bascule('data-reglage="actif"', 'Coach activé', r.actif)}
        ${IOS.bascule('data-reglage="recompenses"', 'Série de semaines et badges', r.recompenses)}
        ${M.programmeActif() ? '' : IOS.info('Séances visées par semaine', `<input type="number" class="input-ligne input-court" inputmode="numeric" min="1" max="7" id="objectif-semaine" value="${r.objectifSemaine}" aria-label="Séances visées par semaine">`)}
        ${IOS.rangee('voir-badges', 'Mes badges et niveaux', { attr: 'data-action', media: `<span class="pastille-icone">${IOS.icone('trophee')}</span>`, apres: `Niveau ${n}` })}`)}
      ${r.actif ? `
        <p class="titre-groupe">Présence du coach</p>
        <div class="segment segment-encart" role="radiogroup" id="choix-presence" aria-label="Présence du coach">
          ${[['discret', 'Discret'], ['normal', 'Normal'], ['bavard', 'Bavard']].map(([k, v]) => `<button role="radio" data-presence="${k}" aria-checked="${r.presence === k}">${v}</button>`).join('')}
        </div>
        <p class="pied-liste pied-sous-segment">${{ discret: 'Seulement les conseils de charge pendant tes séances.', normal: 'Conseils de charge + un petit message de temps en temps (1 par jour au maximum).', bavard: 'Tout le reste, plus un mot à la fin de chaque exercice.' }[r.presence]}</p>` : ''}
      <p class="titre-groupe">Accessoires de ${esc(r.nomMascotte)}</p>
      <div class="puces puces-multi puces-encart">${Object.entries(ACCESSOIRES).map(([k, a]) => n >= a.niveau
        ? `<button type="button" class="puce" data-accessoire="${k}" aria-pressed="${!r.accessoiresRetires.includes(k)}">${a.nom}</button>`
        : `<span class="puce puce-verrou">${a.nom} · niv. ${a.niveau}</span>`).join('')}</div>
      <p class="pied-liste pied-sous-puces">Touche un accessoire pour le mettre ou l'enlever. Les autres se débloquent en montant de niveau.</p>
      ${typeof CoachIA !== 'undefined' ? CoachIA.htmlReglages() : ''}`;
  }

  function brancherReglages() {
    const el = $('#reglages-coach');
    if (!el) return;
    const maj = (f) => { const r = reglagesCoach(); f(r); enregistrerReglagesCoach(r); afficherReglages(); Accueil.afficher(); };
    el.addEventListener('click', (ev) => {
      const b = ev.target.closest('button, [data-action]');
      if (!b) return;
      if (b.dataset.presence) { IOS.haptique('selection'); maj((r) => { r.presence = b.dataset.presence; }); }
      else if (b.dataset.accessoire) maj((r) => {
        const k = b.dataset.accessoire;
        r.accessoiresRetires = r.accessoiresRetires.includes(k) ? r.accessoiresRetires.filter((x) => x !== k) : [...r.accessoiresRetires, k];
      });
      else if (b.dataset.action === 'voir-badges') pageBadges();
      else if (b.dataset.action === 'ouvrir-chat') CoachIA.ouvrir();
    });
    el.addEventListener('change', (ev) => {
      const t = ev.target;
      if ('reglageIa' in t.dataset) CoachIA.basculer(t.checked);
      else if (t.dataset.reglage) maj((r) => { r[t.dataset.reglage] = t.checked; });
      else if (t.id === 'nom-mascotte') maj((r) => { r.nomMascotte = t.value.trim() || 'Kiwi'; });
      else if (t.id === 'objectif-semaine') { const v = Math.round(lireNombre(t.value) || 0); if (v >= 1 && v <= 7) maj((r) => { r.objectifSemaine = v; }); }
    });
  }

  return {
    NIVEAUX, ACCESSOIRES, BADGES, semaines, lundi, objectifSemaine, xpSeance, xpTotal, niveau, accessoiresPortes, dessin,
    niveauAFeter, journee, journal, noterJournee, annulerJournee, joursSuiteJournal, verifierBadges, badgesAMontrer,
    pageBadges, afficherReglages, brancherReglages
  };
})();
