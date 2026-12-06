/* =====================================================================
   FATIGUE MUSCULAIRE (en %) — calcul et carte de l'accueil
   ---------------------------------------------------------------------
   Les nombres (durées de récupération, fatigue par série…) sont dans
   js/fatigue-reglages.js, avec leurs explications.

   Fatigue d'un muscle à l'instant t =
     somme, pour chaque série récente qui l'a travaillé, de
       apport × (1 − temps écoulé / durée de récupération du muscle)
     plafonnée à 100 %.
   apport = parSerie × volume (reps) × intensité (RPE), × 0,5 si muscle secondaire.
   L'heure prise en compte est la fin de la séance.
   ===================================================================== */

const Fatigue = (() => {
  const R = REGLAGES_FATIGUE;
  const M = MuscuOutils;
  const H = 3600e3;
  const dureeH = (m) => R.recuperationH[m] || 72;
  const DUREE_MAX = Math.max(...Object.values(R.recuperationH)) * H;

  /** Volume d'une série (1 = série normale) */
  function volume(s, type) {
    const brut = type === 'duree' ? (Number(s.sec) || 0) / R.secondesReference : (Number(s.reps) || 0) / R.repsReference;
    return Math.min(R.volumeMax, Math.max(R.volumeMin, brut));
  }
  const intensite = (s) => (s.rpe ? R.rpeFacteur(Number(s.rpe)) : R.sansRpe);

  /** Apports de fatigue des séances récentes → { muscle: [{ t, v }] } */
  function apports(maintenant) {
    const res = {};
    const ajouter = (m, t, v) => { (res[m] = res[m] || []).push({ t, v }); };
    for (const s of M.seances()) {
      const t = s.fin || s.debut;
      if (t < maintenant - DUREE_MAX) break;          // séances triées : plus récentes d'abord
      if (t > maintenant) continue;
      for (const ex of s.exercices || []) {
        const e = M.exo(ex.exId);
        if (!e || e.groupe === 'cardio' || e.type === 'distance') continue;
        for (const serie of M.seriesTravail(ex)) {
          const v = R.parSerie * volume(serie, e.type) * intensite(serie);
          ajouter(e.muscle, t, v);
          (e.secondaires || []).forEach((m) => ajouter(m, t, v * R.secondaire));
        }
      }
    }
    return res;
  }

  /** Fatigue (0-100) d'un muscle à l'instant t, à partir de ses apports */
  function fatigueA(liste, m, t) {
    const d = dureeH(m) * H;
    let f = 0;
    for (const a of liste || []) {
      const ecoule = t - a.t;
      if (ecoule >= 0 && ecoule < d) f += a.v * (1 - ecoule / d);
    }
    return Math.min(100, f);
  }

  /**
   * État de chaque muscle →
   * { muscle: { pourcent, palier (1 à 4), pretA (heure où il sera prêt, null si déjà prêt), derniere } }
   */
  function etat(maintenant = Date.now()) {
    const ap = apports(maintenant);
    const res = {};
    for (const m of Corps.LISTE) {
      const liste = ap[m];
      const pourcent = Math.round(fatigueA(liste, m, maintenant));
      let pretA = null;
      if (pourcent >= R.seuilPret) {
        // On avance par quarts d'heure jusqu'à passer sous le seuil
        for (let t = maintenant; t <= maintenant + dureeH(m) * H; t += H / 4) {
          if (fatigueA(liste, m, t) < R.seuilPret) { pretA = t; break; }
        }
      }
      res[m] = { pourcent, palier: palier(pourcent), pretA, derniere: liste ? Math.max(...liste.map((a) => a.t)) : null };
    }
    return res;
  }

  /** 4 = très fatigué (80-100 %) … 1 = reposé (0-20 %) */
  function palier(p) {
    const [p4, p3, p2] = R.paliers;
    return p >= p4 ? 4 : p >= p3 ? 3 : p >= p2 ? 2 : 1;
  }
  const couleur = (p) => `var(--fatigue-${palier(p)})`;

  /** « prêt aujourd'hui vers 18 h », « prêt demain vers 9 h », « prêt jeudi vers 14 h » */
  function textePret(pretA, maintenant = Date.now()) {
    if (!pretA) return 'prêt maintenant';
    const d = new Date(pretA);
    if (d.getMinutes() >= 30) d.setHours(d.getHours() + 1);    // arrondi à l'heure
    const heure = `${d.getHours()} h`;
    const jour = (x) => aujourdhui(x);
    const demain = new Date(maintenant); demain.setDate(demain.getDate() + 1);
    if (jour(d) === jour(new Date(maintenant))) return `prêt aujourd’hui vers ${heure}`;
    if (jour(d) === jour(demain)) return `prêt demain vers ${heure}`;
    return `prêt ${d.toLocaleDateString('fr-FR', { weekday: 'long' })} vers ${heure}`;
  }

  /** Phrase « Muscles prêts aujourd'hui : … » */
  function textePrets(et, maintenant = Date.now()) {
    const finJour = new Date(maintenant); finJour.setHours(23, 59, 59, 999);
    const prets = [], pasPrets = [];
    for (const m of Corps.LISTE) (!et[m].pretA || et[m].pretA <= +finJour ? prets : pasPrets).push(m);
    const noms = (l) => l.map((m) => {
      const x = et[m];
      return esc(MUSCLES[m]) + (x.pretA ? ` <small>(dès ${new Date(x.pretA + (new Date(x.pretA).getMinutes() >= 30 ? H : 0)).getHours()} h)</small>` : '');
    }).join(', ');
    if (!pasPrets.length) return '<b>Muscles prêts aujourd’hui :</b> tout le corps 💪';
    if (!prets.length) return '<b>Muscles prêts aujourd’hui :</b> aucun, journée de repos conseillée 😴';
    if (prets.length > pasPrets.length) return `<b>Muscles prêts aujourd’hui :</b> tous sauf ${pasPrets.map((m) => esc(MUSCLES[m])).join(', ')}`;
    return `<b>Muscles prêts aujourd’hui :</b> ${noms(prets)}`;
  }

  /** Légende des couleurs */
  function htmlLegende() {
    const [p4, p3, p2] = R.paliers;
    return `<div class="legende-muscles">
      <span><i style="background:var(--fatigue-4)"></i>${p4}-100 %</span>
      <span><i style="background:var(--fatigue-3)"></i>${p3}-${p4} %</span>
      <span><i style="background:var(--fatigue-2)"></i>${p2}-${p3} %</span>
      <span><i style="background:var(--fatigue-1)"></i>0-${p2} %</span></div>`;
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
          <p class="aide">Touche un muscle pour le détail.</p>
        </div>
      </div>
    </section>`;
  }

  return { etat, apports, palier, couleur, textePret, textePrets, htmlLegende, htmlAccueil };
})();
