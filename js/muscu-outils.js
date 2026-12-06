/* =====================================================================
   MUSCULATION — CALCULS (sans affichage)
   ---------------------------------------------------------------------
   Tout ce qui se calcule est ici, pour pouvoir le modifier facilement :
   - réglages (barre, disques, pas d'augmentation)
   - séries d'échauffement automatiques
   - calculateur de disques
   - 1RM estimé (Epley), volume, records
   - historique d'un exercice, séance du jour
   - programmes modèles
   ===================================================================== */

const MuscuOutils = (() => {
  const REGLAGES_DEFAUT = {
    id: 'muscu', barre: 20, disques: [25, 20, 15, 10, 5, 2.5, 1.25],
    pasBarre: 2.5, pasMachine: 2.5, pasHalteres: 2, pasKettlebell: 4,
    son: true, vibration: true, programmeActif: null
  };
  const reglages = () => ({ ...REGLAGES_DEFAUT, ...(Base.get('reglages', 'muscu') || {}) });
  const enregistrerReglages = (r) => Base.mettre('reglages', r);

  /* ---------- Exercices (base + perso) ---------- */
  const exercicesPerso = () => Base.liste('exercices');
  const tousExercices = () => [...exercicesPerso(), ...EXERCICES_BASE];
  function exo(id) {
    return exercicesPerso().find((e) => e.id === id) || EXERCICES_BASE.find((e) => e.id === id) || null;
  }
  /** Image principale d'un exercice (photo perso ou image de la base) */
  const imageExo = (e) => (e && (e.photo || e.images?.[0])) || '';

  /** Pas d'augmentation de charge selon le matériel (réglable) */
  function pas(e, r = reglages()) {
    if (e?.pas) return e.pas;
    switch (e?.materiel) {
      case 'barre': return r.pasBarre;
      case 'machine': case 'poulie': return r.pasMachine;
      case 'halteres': return r.pasHalteres;
      case 'kettlebell': return r.pasKettlebell;
      default: return 2.5;
    }
  }

  /** Arrondit une charge à ce qu'on peut vraiment charger */
  function arrondirCharge(kg, e, r = reglages()) {
    if (e?.materiel === 'barre') {
      const plusPetit = Math.min(...r.disques);
      const pasBarre = plusPetit * 2;           // un disque de chaque côté
      return Math.max(r.barre, r.barre + Math.round((kg - r.barre) / pasBarre) * pasBarre);
    }
    const p = pas(e, r);
    return Math.max(0, Math.round(kg / p) * p);
  }

  /* ---------- Échauffement ----------
     Exemple pour 100 kg à la barre : barre × 10 → 50 % × 8 → 70 % × 5 → 85 % × 2
     Moins de séries si la charge est légère. */
  function echauffement(kgTravail, e, r = reglages()) {
    const W = Number(kgTravail) || 0;
    if (!e || e.type !== 'poids' || W <= 0) return [];
    let plan;
    if (e.materiel === 'barre') {
      const B = r.barre;
      if (W <= B) return [];
      if (W < B * 1.5) plan = [['barre', 10]];
      else if (W < 60) plan = [['barre', 10], [0.7, 5]];
      else plan = [['barre', 10], [0.5, 8], [0.7, 5], [0.85, 2]];
      const series = [];
      for (const [pct, reps] of plan) {
        const kg = pct === 'barre' ? B : arrondirCharge(W * pct, e, r);
        if (pct !== 'barre' && (kg <= B || kg >= W)) continue;
        if (series.some((s) => s.kg === kg)) continue;
        series.push({ kg, reps });
      }
      return series;
    }
    // Haltères, machines, poulies…
    if (W < 10) return [];
    plan = W < 30 ? [[0.6, 8]] : [[0.5, 8], [0.75, 4]];
    const series = [];
    for (const [pct, reps] of plan) {
      const kg = arrondirCharge(W * pct, e, r);
      if (kg <= 0 || kg >= W || series.some((s) => s.kg === kg)) continue;
      series.push({ kg, reps });
    }
    return series;
  }

  /* ---------- Calculateur de disques ----------
     Renvoie les disques à mettre DE CHAQUE CÔTÉ, ou null si < barre. */
  function disques(kg, r = reglages()) {
    const total = Number(kg) || 0;
    if (total < r.barre) return null;
    let reste = Math.round(((total - r.barre) / 2) * 1000) / 1000;
    const liste = [];
    for (const d of [...r.disques].sort((a, b) => b - a)) {
      while (reste >= d - 1e-9) { liste.push(d); reste = Math.round((reste - d) * 1000) / 1000; }
    }
    return { parCote: liste, reste };
  }

  /* ---------- Performances ---------- */
  const e1rm = (kg, reps) => (kg > 0 && reps > 0 ? kg * (1 + reps / 30) : 0);   // formule d'Epley
  /** Séries de travail validées (sans échauffement) */
  const seriesTravail = (ex) => (ex.series || []).filter((s) => s.fait && s.type !== 'E');
  const volumeSerie = (s) => (Number(s.kg) || 0) * (Number(s.reps) || 0);

  /** Toutes les séances terminées, de la plus récente à la plus ancienne */
  const seances = () => Base.liste('seances').sort((a, b) => b.debut - a.debut);

  /** Historique d'un exercice : [{ seance, ex }] (plus récent d'abord) */
  function historique(exId, avant = Infinity) {
    const res = [];
    for (const s of seances()) {
      if (s.debut >= avant) continue;
      for (const ex of s.exercices) if (ex.exId === exId && seriesTravail(ex).length) res.push({ seance: s, ex });
    }
    return res;
  }

  /** Meilleures performances sur un ensemble d'entrées d'historique */
  function meilleurs(entrees) {
    const r = { kgMax: 0, kgMaxReps: 0, e1rm: 0, repsMax: 0, volume: 0, dates: {} };
    // Ordre chronologique : à égalité, la date retenue est celle de la PREMIÈRE fois
    for (const { seance, ex } of [...entrees].sort((a, b) => a.seance.debut - b.seance.debut)) {
      let vol = 0;
      for (const s of seriesTravail(ex)) {
        const kg = Number(s.kg) || 0, reps = Number(s.reps) || 0;
        vol += volumeSerie(s);
        if (kg > r.kgMax || (kg === r.kgMax && reps > r.kgMaxReps)) { r.kgMax = kg; r.kgMaxReps = reps; r.dates.kgMax = seance.debut; }
        const est = e1rm(kg, reps);
        if (est > r.e1rm) { r.e1rm = est; r.dates.e1rm = seance.debut; }
        if (reps > r.repsMax) { r.repsMax = reps; r.dates.repsMax = seance.debut; }
      }
      if (vol > r.volume) { r.volume = vol; r.dates.volume = seance.debut; }
    }
    return r;
  }

  /** Records battus pendant une séance (comparés à toutes les séances d'avant) */
  function recordsBattus(seance) {
    const res = [];
    for (const ex of seance.exercices) {
      const e = exo(ex.exId);
      if (!e || !seriesTravail(ex).length) continue;
      const avant = meilleurs(historique(ex.exId, seance.debut));
      const now = meilleurs([{ seance, ex }]);
      const premiere = !historique(ex.exId, seance.debut).length;
      if (premiere) continue; // une première fois n'est pas un record
      if (e.type === 'poids' && now.kgMax > avant.kgMax) res.push({ exId: ex.exId, type: 'Poids max', valeur: `${fmt(now.kgMax)} kg × ${now.kgMaxReps}` });
      else if (e.type === 'poids' && now.e1rm > avant.e1rm + 0.01) res.push({ exId: ex.exId, type: '1RM estimé', valeur: `${fmt(now.e1rm)} kg` });
      if (e.type === 'pdc' && now.repsMax > avant.repsMax) res.push({ exId: ex.exId, type: 'Reps max', valeur: `${now.repsMax} reps` });
    }
    return res;
  }

  /** Statistiques d'une séance */
  function stats(seance) {
    let nbSeries = 0, volume = 0;
    for (const ex of seance.exercices) for (const s of seriesTravail(ex)) { nbSeries++; volume += volumeSerie(s); }
    return { nbSeries, volume: Math.round(volume), duree: Math.round(((seance.fin || Date.now()) - seance.debut) / 1000) };
  }

  /** Texte court d'une série : « 80 kg × 8 », « 45 s », « 2,5 km en 15 min » */
  function texteSerie(s, type) {
    if (!s) return '—';
    if (type === 'duree') return `${s.kg ? fmt(s.kg) + ' kg · ' : ''}${s.sec || 0} s`;
    if (type === 'distance') return `${fmt(s.km || 0, 2)} km · ${s.min || 0} min`;
    if (type === 'pdc') return `${s.kg ? '+' + fmt(s.kg) + ' kg × ' : ''}${s.reps || 0} reps`;
    return `${fmt(s.kg || 0)} kg × ${s.reps || 0}`;
  }

  /** Durée lisible : « 1 h 05 », « 12:34 » pour un chrono */
  function duree(secondes, chrono = false) {
    const s = Math.max(0, Math.round(secondes));
    const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
    if (chrono) return `${h ? h + ':' + String(m).padStart(2, '0') : m}:${String(sec).padStart(2, '0')}`;
    return h ? `${h} h ${String(m).padStart(2, '0')}` : `${m} min`;
  }

  /** Bas de la fourchette de reps : « 8-12 » → 8 */
  const repsBas = (reps) => parseInt(String(reps || '').split(/[-–]/)[0], 10) || '';

  /* ---------- Programme actif et séance du jour ---------- */
  const programmes = () => Base.liste('programmes').sort((a, b) => (a.cree || 0) - (b.cree || 0));
  function programmeActif() {
    const id = reglages().programmeActif;
    return programmes().find((p) => p.id === id) || null;
  }
  /** Jour de la semaine 1 = lundi … 7 = dimanche */
  const jourSemaine = (d = new Date()) => DateLocale.jourSemaine(d);   // 1 = lundi … 7 = dimanche

  /** Séance prévue aujourd'hui (ou la suivante en mode rotation) */
  function seanceDuJour() {
    const p = programmeActif();
    if (!p || !p.seances.length) return null;
    if (p.mode === 'jours') {
      const s = p.seances.find((x) => (x.jours || []).includes(jourSemaine()));
      return s ? { programme: p, seance: s } : { programme: p, seance: null };
    }
    // Rotation : la séance qui suit la dernière faite dans ce programme
    const derniere = seances().find((s) => s.programmeId === p.id);
    const i = derniere ? p.seances.findIndex((x) => x.id === derniere.seanceId) : -1;
    return { programme: p, seance: p.seances[(i + 1) % p.seances.length] };
  }

  /** Nombre de séances prévues par semaine dans le programme actif */
  function seancesParSemaine(p = programmeActif()) {
    if (!p) return 3;
    if (p.mode === 'jours') return p.seances.reduce((n, s) => n + (s.jours || []).length, 0) || p.seances.length;
    return p.joursParSemaine || p.seances.length;
  }

  /* ---------- Programmes modèles ---------- */
  let compteur = 0;
  const uid = () => 'u' + Date.now().toString(36) + (compteur++).toString(36) + Math.random().toString(36).slice(2, 5);
  /** e(exId, séries, reps, repos en s) */
  const e = (exId, series, reps, repos = 90) => {
    const ex = exo(exId);
    return { uid: uid(), exId, series, reps, poids: null, repos, note: '', echauffement: !!ex?.echauffement, lieSuivant: false };
  };

  function modeles() {
    return [
      {
        nom: 'Full body 3 jours', mode: 'jours', description: '3 séances complètes par semaine (lundi, mercredi, vendredi). Idéal pour débuter ou reprendre.',
        seances: [
          { nom: 'Full body A', jours: [1], exercices: [e('squat', 3, '6-8', 180), e('developpe-couche', 3, '6-8', 180), e('rowing-barre', 3, '8-10', 150), e('elevations-laterales', 3, '12-15', 60), e('curl-halteres', 2, '10-12', 60), e('gainage', 3, '30-45', 60)] },
          { nom: 'Full body B', jours: [3], exercices: [e('souleve-de-terre', 3, '5', 180), e('developpe-militaire', 3, '6-8', 150), e('tractions', 3, '6-10', 150), e('fentes-halteres', 3, '10-12', 90), e('extension-poulie', 2, '10-12', 60), e('crunch-poulie', 3, '12-15', 60)] },
          { nom: 'Full body C', jours: [5], exercices: [e('presse-cuisses', 3, '10-12', 120), e('developpe-incline-halteres', 3, '8-12', 120), e('tirage-vertical', 3, '10-12', 90), e('souleve-roumain', 3, '8-10', 120), e('face-pull', 3, '12-15', 60), e('curl-marteau', 2, '10-12', 60)] }
        ]
      },
      {
        nom: 'Push Pull Legs 6 jours', mode: 'jours', description: 'Poussée / tirage / jambes, deux fois par semaine. Pour les pratiquants réguliers.',
        seances: [
          { nom: 'Push', jours: [1, 4], exercices: [e('developpe-couche', 4, '6-8', 180), e('developpe-militaire', 3, '8-10', 150), e('developpe-incline-halteres', 3, '8-12', 120), e('elevations-laterales', 4, '12-15', 60), e('extension-poulie-corde', 3, '10-12', 60), e('barre-front', 3, '8-12', 90)] },
          { nom: 'Pull', jours: [2, 5], exercices: [e('rowing-barre', 4, '6-8', 150), e('tractions', 4, '6-10', 150), e('tirage-horizontal', 3, '10-12', 90), e('face-pull', 3, '12-15', 60), e('curl-barre', 3, '8-12', 90), e('curl-marteau', 3, '10-12', 60)] },
          { nom: 'Jambes', jours: [3, 6], exercices: [e('squat', 4, '6-8', 180), e('souleve-roumain', 3, '8-10', 150), e('presse-cuisses', 3, '10-12', 120), e('leg-curl-allonge', 3, '10-12', 90), e('leg-extension', 3, '12-15', 60), e('mollets-debout', 4, '10-15', 60)] }
        ]
      },
      {
        nom: 'Haut / Bas 4 jours', mode: 'jours', description: 'Haut du corps et bas du corps en alternance, 4 jours par semaine.',
        seances: [
          { nom: 'Haut A', jours: [1], exercices: [e('developpe-couche', 4, '6-8', 180), e('rowing-barre', 4, '6-8', 150), e('developpe-halteres-assis', 3, '8-12', 120), e('tirage-vertical', 3, '10-12', 90), e('curl-ez', 2, '10-12', 60), e('extension-poulie', 2, '10-12', 60)] },
          { nom: 'Bas A', jours: [2], exercices: [e('squat', 4, '6-8', 180), e('souleve-roumain', 3, '8-10', 150), e('fentes-halteres', 3, '10-12', 90), e('leg-curl-assis', 3, '10-12', 90), e('mollets-debout', 4, '10-15', 60), e('gainage', 3, '30-60', 60)] },
          { nom: 'Haut B', jours: [4], exercices: [e('developpe-militaire', 4, '6-8', 150), e('tractions', 4, '6-10', 150), e('developpe-incline-halteres', 3, '8-12', 120), e('tirage-horizontal', 3, '10-12', 90), e('elevations-laterales', 3, '12-15', 60), e('curl-marteau', 2, '10-12', 60)] },
          { nom: 'Bas B', jours: [5], exercices: [e('souleve-de-terre', 3, '5', 180), e('presse-cuisses', 3, '10-12', 120), e('hip-thrust', 3, '8-12', 120), e('leg-extension', 3, '12-15', 60), e('mollets-assis', 4, '12-15', 60), e('releve-jambes-suspendu', 3, '10-15', 60)] }
        ]
      }
    ];
  }

  return {
    reglages, enregistrerReglages, exercicesPerso, tousExercices, exo, imageExo, pas, arrondirCharge,
    echauffement, disques, e1rm, seriesTravail, volumeSerie, seances, historique, meilleurs, recordsBattus,
    stats, texteSerie, duree, repsBas, programmes, programmeActif, jourSemaine, seanceDuJour,
    seancesParSemaine, modeles, uid
  };
})();
