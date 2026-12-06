/* =====================================================================
   LE COACH AUTOMATIQUE (sans IA, hors ligne, gratuit)
   ---------------------------------------------------------------------
   Règle d'or : le coach n'est JAMAIS oppressant.
   - Il ne valide rien à ta place. Il propose des charges et des reps,
     que tu acceptes d'un appui (✓ OK) ou que tu modifies.
   - Il parle dans une petite bulle qui se ferme d'un appui, seulement :
     en fin d'exercice (mode Bavard), en fin de séance, ou à l'ouverture
     de l'app (1 message par jour au maximum).
   - Désactivable, avec 3 niveaux de présence (Profil → Coach et mascotte) :
       Discret : seulement les conseils de charge
       Normal  : + messages d'ouverture et de fin de séance
       Bavard  : + un mot à la fin de chaque exercice

   ─────────────────────────────────────────────────────────────────────
   DOUBLE PROGRESSION (fonction analyser)
   Fourchette de reps = celle du programme (ex. « 8-12 »), sinon 8-12.
   On regarde les séries de travail de la dernière séance de l'exercice
   (sans les échauffements ni les séries dégressives) :
   1. Toutes les séries au HAUT de la fourchette
        → augmenter la charge d'un palier (2,5 kg barre…), viser le BAS.
          Sauf si RPE ≥ 9,5 partout (c'était à fond) → on consolide.
   2. STAGNATION : 3 séances de suite à la même charge sans gagner de reps
        → proposer un deload (−10 %, puis remonter), une autre fourchette
          ou une variante de l'exercice.
   3. Toutes les séries SOUS le bas de la fourchette
        → 1re fois : garder la charge et viser le bas.
          2 séances de suite : baisser d'un palier.
   4. Dans la fourchette → même charge, +1 rep par série (objectif série
      par série), sans dépasser le haut. Si RPE 10 partout : mêmes reps.
   Exercices au poids du corps : +1 rep ; au haut de la fourchette,
   ajouter 2,5 kg de lest. Exercices en durée / distance : pas de conseil.
   ===================================================================== */

const Coach = (() => {
  const M = MuscuOutils;
  const FOURCHETTE_DEFAUT = { poids: '8-12', pdc: '8-15' };
  const GROS_MUSCLES = ['pectoraux', 'dorsaux', 'epaules-cote', 'biceps', 'triceps', 'quadriceps', 'ischios', 'fessiers'];

  /* ---------- Réglages ---------- */
  const r = () => reglagesCoach();
  const actif = () => r().actif;
  /** Le coach peut-il parler à ce niveau de présence ? */
  const peutParler = (minimum) => {
    const ordre = { discret: 0, normal: 1, bavard: 2 };
    return actif() && ordre[r().presence] >= ordre[minimum];
  };
  const prenom = () => { const p = Profil.lire().prenom; return p ? ' ' + p : ''; };
  const nom = () => r().nomMascotte || 'Kiwi';
  const auHasard = (liste) => liste[Math.floor(Math.random() * liste.length)];
  const kg = (v) => `${fmt(v, 2)} kg`;

  /* =================================================================
     1. DOUBLE PROGRESSION
     ================================================================= */

  /** « 8-12 » → [8, 12] ; « 10 » → [10, 10] */
  function lireFourchette(texte) {
    const n = String(texte || '').match(/\d+/g)?.map(Number) || [];
    if (!n.length) return null;
    return [Math.min(...n), Math.max(...n)];
  }

  /** Fourchette de reps d'un exercice : programme de la séance, programme actif, dernière séance, défaut */
  function fourchette(exId, repsProgramme) {
    const e = M.exo(exId);
    let f = lireFourchette(repsProgramme);
    if (!f) {
      const p = M.programmeActif();
      const x = p?.seances.flatMap((s) => s.exercices).find((y) => y.exId === exId);
      f = lireFourchette(x?.reps);
    }
    if (!f) f = lireFourchette(M.historique(exId)[0]?.ex.reps);
    return f || lireFourchette(FOURCHETTE_DEFAUT[e?.type] || '8-12');
  }

  /** Séries « clés » : séries de travail normales / à l'échec, à la charge la plus lourde */
  function seriesCles(series) {
    const travail = series.filter((s) => s.type !== 'E' && s.type !== 'D' && (Number(s.reps) || 0) > 0);
    const max = Math.max(0, ...travail.map((s) => Number(s.kg) || 0));
    return travail.filter((s) => (Number(s.kg) || 0) === max);
  }

  /**
   * Analyse et conseil pour la prochaine séance.
   * entrees : [{ series }] de la plus récente à la plus ancienne
   * → { type, kg, cibles: [reps par série], texte (court), message (bulle), expression } ou null
   */
  function analyser(entrees, e, [bas, haut]) {
    if (!e || !['poids', 'pdc'].includes(e.type) || !entrees.length) return null;
    const s0 = seriesCles(entrees[0].series);
    if (!s0.length) return null;
    const kg0 = Number(s0[0].kg) || 0;
    const reps0 = s0.map((s) => Number(s.reps));
    const nbSeries = s0.length;
    const aFond = s0.every((s) => Number(s.rpe) >= 9.5);       // RPE 10 (ou 9,5) partout
    const enHaut = reps0.every((x) => x >= haut);
    const sousBas = reps0.every((x) => x < bas);
    const nomExo = e.nom.toLowerCase().replace(/ \(.*\)/, '');
    const perf = `${reps0.join('-')} ${e.type === 'poids' || kg0 ? `${e.type === 'pdc' ? 'avec ' + kg(kg0) + ' de lest' : 'à ' + kg(kg0)}` : ''}`.trim();
    const repete = (n) => Array(nbSeries).fill(n);
    const objectifsTexte = (c) => c.map((x, i) => `série ${i + 1} : ${x}`).join(', ');

    // --- 1. Haut de la fourchette atteint partout ---
    if (enHaut) {
      if (aFond) {
        return { type: 'consolider', kg: kg0, cibles: repete(haut), expression: 'contente',
          texte: `${kg(kg0)} · vise encore ${haut} reps, plus facile`,
          message: `${reps0.join('-')} au ${nomExo}, mais c'était à fond (RPE 10). On consolide encore une fois à ${kg(kg0)}, et on monte après 💪` };
      }
      if (e.type === 'pdc') {
        const lest = M.arrondirCharge((kg0 || 0) + 2.5, e);
        return { type: 'augmenter', kg: lest, cibles: repete(bas), expression: 'fiere',
          texte: `+${kg(lest)} de lest · vise ${bas} reps`,
          message: `Yo${prenom()} 💪 ${perf} au ${nomExo} ! La prochaine fois, ajoute ${kg(lest)} de lest (ou passe à une variante plus dure) et vise ${bas} reps.` };
      }
      const nouveau = M.arrondirCharge(kg0 + M.pas(e), e);
      return { type: 'augmenter', kg: nouveau, cibles: repete(bas), expression: 'fiere',
        texte: `${kg(nouveau)} · vise ${bas} reps`,
        message: `Yo${prenom()} 💪 ${perf} au ${nomExo} ! La prochaine fois, passe à ${kg(nouveau)} et vise ${bas} reps.` };
    }

    // --- 2. Stagnation : 3 séances de suite à la même charge sans progrès ---
    if (entrees.length >= 3) {
      const trois = entrees.slice(0, 3).map((x) => seriesCles(x.series));
      const memeCharge = trois.every((ss) => ss.length && (Number(ss[0].kg) || 0) === kg0);
      const total = (ss) => ss.reduce((t, s) => t + (Number(s.reps) || 0), 0);
      if (memeCharge && total(trois[0]) <= total(trois[2])) {
        const variante = M.tousExercices().find((x) => x.id !== e.id && x.muscle === e.muscle && x.groupe === e.groupe && x.type === e.type);
        const deload = e.type === 'poids' ? M.arrondirCharge(kg0 * 0.9, e) : kg0;
        return { type: 'stagnation', kg: deload, cibles: reps0, expression: 'motivante',
          texte: `deload ${kg(deload)} (−10 %) · mêmes reps`,
          message: `Ça bloque un peu au ${nomExo} depuis 3 séances, c'est normal. Trois options : 1) un deload à ${kg(deload)} cette fois, puis tu remontes ; 2) changer de fourchette (ex. 5-8 ou 12-15) ; 3) passer à une variante${variante ? ` comme « ${variante.nom} »` : ''}. Je t'ai prérempli le deload, à toi de voir 😉` };
      }
    }

    // --- 3. Sous le bas de la fourchette ---
    if (sousBas) {
      const prec = entrees[1] ? seriesCles(entrees[1].series) : [];
      const aussiAvant = prec.length && (Number(prec[0].kg) || 0) === kg0 && prec.every((s) => Number(s.reps) < bas);
      if (aussiAvant && e.type === 'poids') {
        const moins = M.arrondirCharge(Math.max(0, kg0 - M.pas(e)), e);
        return { type: 'baisser', kg: moins, cibles: repete(bas), expression: 'detendue',
          texte: `${kg(moins)} · vise ${bas} reps`,
          message: `Au ${nomExo}, on redescend un poil à ${kg(moins)} pour viser ${bas}-${haut} reps proprement. Reculer d'un pas pour mieux sauter 😉` };
      }
      return { type: 'garder', kg: kg0, cibles: repete(bas), expression: 'motivante',
        texte: `${kg0 ? kg(kg0) + ' · ' : ''}vise ${bas} reps par série`,
        message: `Au ${nomExo}, garde ${kg0 ? kg(kg0) : 'le même niveau'} et vise ${bas} reps par série. Ça va venir 💪` };
    }

    // --- 4. Dans la fourchette : +1 rep par série ---
    const cibles = aFond ? reps0 : reps0.map((x) => Math.min(haut, Math.max(bas, x + 1)));
    return { type: 'reps', kg: kg0, cibles, expression: 'motivante',
      texte: `${kg0 ? kg(kg0) + ' · ' : ''}vise ${cibles.join(' / ')}`,
      message: aFond
        ? `${perf} au ${nomExo}, c'était dur : refais pareil en plus facile avant d'ajouter des reps.`
        : `Au ${nomExo}, garde ${kg0 ? kg(kg0) : 'le même niveau'} et vise +1 rep : ${objectifsTexte(cibles)}.` };
  }

  /** Conseil d'après l'historique (au lancement d'une séance) */
  function suggestion(exId, repsProgramme) {
    if (!actif()) return null;
    const e = M.exo(exId);
    const entrees = M.historique(exId).map((h) => ({ series: M.seriesTravail(h.ex) }));
    return analyser(entrees, e, fourchette(exId, repsProgramme));
  }

  /** Conseil juste après un exercice de la séance en cours (pas encore enregistrée) */
  function suggestionApres(ex) {
    const e = M.exo(ex.exId);
    const faites = ex.series.filter((s) => s.fait && s.type !== 'E');
    if (!faites.length) return null;
    const entrees = [{ series: faites }, ...M.historique(ex.exId).map((h) => ({ series: M.seriesTravail(h.ex) }))];
    return analyser(entrees, e, fourchette(ex.exId, ex.reps));
  }

  /* =================================================================
     2. LA BULLE (petite, en bas, se ferme d'un appui)
     ================================================================= */

  let minuteurBulle = null;
  function bulle(texte, expression = 'contente', dureeMs = 0) {
    let el = $('#bulle-coach');
    if (!el) {
      el = document.createElement('div');
      el.id = 'bulle-coach';
      el.className = 'bulle-coach';
      el.setAttribute('role', 'status');
      el.addEventListener('click', fermerBulle);
      document.body.appendChild(el);
    }
    el.innerHTML = `${Recompenses.dessin(expression, 46)}<p><b>${esc(nom())}</b> ${esc(texte)}</p><span class="bulle-fermer" aria-hidden="true">✕</span>`;
    el.setAttribute('aria-label', `${nom()} : ${texte} (touche pour fermer)`);
    el.hidden = false;
    el.classList.remove('sort');
    clearTimeout(minuteurBulle);
    if (dureeMs) minuteurBulle = setTimeout(fermerBulle, dureeMs);
  }
  function fermerBulle() {
    const el = $('#bulle-coach');
    if (el) el.hidden = true;
    clearTimeout(minuteurBulle);
  }

  /* =================================================================
     3. PENDANT LA SÉANCE
     ================================================================= */

  /** Fin d'un exercice (toutes les séries de travail cochées) */
  function finExercice(ex) {
    if (!peutParler('normal')) return;
    const s = suggestionApres(ex);
    if (!s) return;
    // Mode Normal : seulement quand il y a une montée de charge à fêter
    if (r().presence === 'normal' && s.type !== 'augmenter') return;
    const intros = { augmenter: ['Propre ! ', 'Énorme ! ', 'Bien joué ! '], reps: ['Bien ! ', 'Ça avance. ', 'Solide. '] };
    const texte = s.type === 'augmenter'
      ? `${auHasard(intros.augmenter)}La prochaine fois : ${s.texte}.`
      : `${auHasard(intros.reps)}Prochaine fois : ${s.texte}.`;
    bulle(texte, s.expression, 9000);
  }

  /* =================================================================
     4. RÉSUMÉ DE FIN DE SÉANCE (HTML ajouté dans la fenêtre de résumé)
     ================================================================= */

  function htmlResume(seance) {
    const conseils = actif() ? seance.exercices
      .map((x) => ({ x, s: suggestion(x.exId, x.reps) }))
      .filter((c) => c.s) : [];
    const rc = r();
    const recomp = rc.recompenses;
    const se = Recompenses.semaines();
    const debutSemaine = +Recompenses.lundi();
    const seancesSemaine = M.seances().filter((s) => s.debut >= debutSemaine).length;
    const semaineJusteValidee = seance.debut >= debutSemaine && seancesSemaine === se.enCours.objectif;
    const badges = Recompenses.badgesAMontrer();

    // Message principal de la mascotte (un seul)
    let msg = '', expr = 'contente';
    if (peutParler('normal')) {
      const monte = conseils.find((c) => c.s.type === 'augmenter');
      if (seance.records?.length) { expr = 'fiere'; msg = `${seance.records.length > 1 ? `${seance.records.length} records` : 'Record'} aujourd'hui${prenom()} ! Tu progresses vraiment 🔥`; }
      else if (monte) { expr = 'fiere'; msg = monte.s.message; }
      else msg = auHasard([`Séance validée ✅ Bien joué${prenom()} !`, `Et une séance de plus dans la poche${prenom()} 💪`, `Propre${prenom()}. Le plus dur, c'était de venir !`]);
      if (recomp && semaineJusteValidee) msg += ` Semaine validée : ${se.serie} semaine${se.serie > 1 ? 's' : ''} de suite 🔥`;
    }
    const xp = Recompenses.xpSeance(seance);
    return `
      ${msg ? `<div class="bulle-resume">${Recompenses.dessin(expr, 64)}<p><b>${esc(nom())}</b> ${esc(msg)}</p></div>` : ''}
      ${conseils.length ? `<h3>🎯 Pour la prochaine fois</h3>
        <ul class="liste-conseils">${conseils.map(({ x, s }) => `<li><b>${esc(M.exo(x.exId)?.nom || '')}</b><span>${esc(s.texte)}</span></li>`).join('')}</ul>
        <p class="aide">Ces valeurs seront préremplies (en surbrillance) à ta prochaine séance. Tu les gardes d'un appui ou tu les changes.</p>` : ''}
      ${recomp && badges.length ? `<div class="bloc-badges-gagnes"><b>🏅 ${badges.length > 1 ? `${badges.length} nouveaux badges` : 'Nouveau badge'} :</b> ${badges.map((b) => `${b[1]} ${esc(b[2])}`).join(' · ')}</div>` : ''}
      <p class="xp-gagne">+${xp} XP pour ${esc(nom())}</p>`;
  }

  /* =================================================================
     5. MESSAGE À L'OUVERTURE DE L'APP (1 par jour au maximum)
     ================================================================= */

  /** Choisit le message du jour, ou null. Ne répète pas le même type trop souvent. */
  function messageDuJour(maintenant = Date.now()) {
    if (!peutParler('normal')) return null;
    const rc = r();
    const auj = aujourdhui(new Date(maintenant));
    if (rc.dernierMessage === auj) return null;
    const liste = M.seances();
    if (!liste.length) return null;
    const JOUR = 86400e3;
    const ilYa = (cle, jours) => !rc.memo[cle] || maintenant - rc.memo[cle] >= jours * JOUR;

    // a) Résumé de la semaine passée (une fois par semaine, en début de semaine)
    const lundiActuel = +Recompenses.lundi(maintenant);
    const lundiPasse = DateLocale.debutSemaine(lundiActuel - 12 * 3600e3);   // lundi précédent (sûr même au changement d'heure)
    const passee = liste.filter((s) => s.debut >= lundiPasse && s.debut < lundiActuel);
    if (passee.length && rc.memo.semaine !== lundiActuel) {
      const vol = passee.reduce((t, s) => t + (s.stats?.volume || 0), 0);
      const recs = passee.reduce((t, s) => t + (s.records?.length || 0), 0);
      const se = Recompenses.semaines();
      return { cle: 'semaine', valeur: lundiActuel, expression: 'fiere',
        texte: `Semaine dernière : ${passee.length} séance${passee.length > 1 ? 's' : ''}, ${vol >= 1000 ? fmt(vol / 1000, 1) + ' t' : fmt(vol, 0) + ' kg'} soulevés${recs ? `, ${recs} record${recs > 1 ? 's' : ''}` : ''} ${passee.length >= Recompenses.objectifSemaine() ? '🔥' : '👍'}${rc.recompenses && se.serie > 1 ? ` Série : ${se.serie} semaines.` : ''}` };
    }

    // b) Rappel doux après plusieurs jours sans séance (à 5, 8, 11… jours)
    const jours = Math.floor((maintenant - liste[0].debut) / JOUR);
    if (jours >= 5 && (jours - 5) % 3 === 0) {
      return { cle: 'pause', expression: 'detendue',
        texte: `Hey${prenom()} ! Ça fait ${jours} jours. Pas de pression : même 30 minutes, ça compte. Je suis là quand tu veux 😉` };
    }

    // c) Nutrition : protéines sous l'objectif au moins 3 jours sur les 7 derniers jours notés
    const notes = Recompenses.journal().filter((j) => maintenant - +new Date(j.date + 'T12:00') <= 7 * JOUR);
    const sous = notes.filter((j) => j.p < 0.9 * (j.objectifs?.p || etat.objectifs.p)).length;
    if (sous >= 3 && ilYa('nutrition', 7)) {
      return { cle: 'nutrition', expression: 'motivante',
        texte: `Tu es sous ton objectif de protéines ${sous} jours sur ${notes.length}. Un skyr, des œufs ou un peu plus de poulet, et c'est réglé 😉` };
    }

    // c bis) Fatigue musculaire (avec parcimonie : au plus tous les 3 jours)
    //   Si la séance prévue aujourd'hui vise un muscle encore très fatigué (≥ 60 %), on le dit doucement.
    if (typeof Fatigue !== 'undefined' && ilYa('fatigue', 3)) {
      const et = Fatigue.etat(maintenant);
      const sdj = M.seanceDuJour();
      const vises = new Set((sdj?.seance?.exercices || []).map((x) => M.exo(x.exId)?.muscle).filter(Boolean));
      const fatigue = [...(vises.size ? vises : GROS_MUSCLES)].filter((m) => et[m]?.pourcent >= 60)
        .sort((a, b) => et[b].pourcent - et[a].pourcent)[0];
      if (fatigue) {
        const bas = ['quadriceps', 'ischios', 'fessiers', 'mollets', 'adducteurs'].includes(fatigue);
        return { cle: 'fatigue', expression: 'detendue',
          texte: `Tes ${MUSCLES[fatigue].toLowerCase()} sont encore à ${et[fatigue].pourcent} %, préfère ${bas ? 'le haut du corps' : 'le bas du corps ou un autre groupe'} aujourd'hui (${Fatigue.textePret(et[fatigue].pretA, maintenant)}).` };
      }
    }

    // d) Muscle négligé (si tu t'entraînes régulièrement) — Bavard, ou Normal une fois par semaine
    const recentes = liste.filter((s) => maintenant - s.debut <= 14 * JOUR);
    if (recentes.length >= 4 && ilYa('neglige', 7)) {
      const v = CarteMuscles.seriesParMuscle(maintenant - 14 * JOUR);
      const oublie = GROS_MUSCLES.find((m) => !v[m]);
      if (oublie) {
        const idee = M.tousExercices().find((e) => e.muscle === oublie && e.groupe !== 'cardio');
        return { cle: 'neglige', expression: 'motivante',
          texte: `Tes ${MUSCLES[oublie].toLowerCase()} n'ont pas bossé depuis 2 semaines.${idee ? ` Pourquoi pas « ${idee.nom} » à ta prochaine séance ?` : ''}` };
      }
    }

    // e) Bavard : petit mot sur la séance du jour
    if (peutParler('bavard')) {
      const sdj = M.seanceDuJour();
      if (sdj?.seance) return { cle: 'jour', expression: 'motivante', texte: `Aujourd'hui c'est « ${sdj.seance.nom} ». On y va${prenom()} ? 💪` };
    }
    return null;
  }

  /** À l'ouverture de l'app : affiche le message du jour (après un court délai) */
  /** À l'ouverture de l'app : le message du jour s'affiche dans la petite bulle en bas de l'accueil */
  function ouverture() {
    const m = messageDuJour();
    if (!m) return;
    const rc = r();
    rc.dernierMessage = aujourdhui();
    rc.memo[m.cle] = m.valeur ?? Date.now();
    rc.messageJour = { date: aujourdhui(), texte: m.texte, expression: m.expression, ferme: false };
    enregistrerReglagesCoach(rc);
    if (typeof Accueil !== 'undefined') Accueil.afficher();
  }

  /** Message du jour à montrer sur l'accueil (ou null) */
  function messageAccueil() {
    const mj = r().messageJour;
    return mj && mj.date === aujourdhui() && !mj.ferme && actif() ? mj : null;
  }
  function fermerMessageAccueil() {
    const rc = r();
    if (rc.messageJour) { rc.messageJour.ferme = true; enregistrerReglagesCoach(rc); }
  }

  return { analyser, suggestion, suggestionApres, fourchette, lireFourchette, finExercice, htmlResume, messageDuJour, ouverture, messageAccueil, fermerMessageAccueil, bulle, fermerBulle, actif };
})();
