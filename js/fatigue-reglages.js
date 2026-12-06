/* =====================================================================
   RÉGLAGES DE LA FATIGUE MUSCULAIRE (carte des muscles de l'accueil)
   ---------------------------------------------------------------------
   Tu peux modifier ces nombres : le calcul est dans js/fatigue.js.

   Principe :
   - Chaque SÉRIE DE TRAVAIL (les échauffements ne comptent pas) ajoute
     de la fatigue au muscle principal de l'exercice (100 %) et à ses
     muscles secondaires (50 %).
   - Cette fatigue dépend du VOLUME de la série (nombre de reps) et de
     son INTENSITÉ (RPE, si tu l'as noté).
   - Elle baisse ensuite régulièrement jusqu'à 0 % en « recuperationH »
     heures (48 h pour les petits muscles, 72 h pour les gros).
   - La fatigue d'un muscle est plafonnée à 100 %.
   ===================================================================== */

const REGLAGES_FATIGUE = {
  /** Temps de récupération complet, en heures, par muscle */
  recuperationH: {
    // Petits muscles : environ 48 h
    biceps: 48, triceps: 48, mollets: 48, 'avant-bras': 48,
    'epaules-avant': 48, 'epaules-cote': 48, 'epaules-arriere': 48,
    abdos: 48, obliques: 48, trapezes: 48,
    // Gros muscles : environ 72 h
    pectoraux: 72, dorsaux: 72, quadriceps: 72, ischios: 72, fessiers: 72,
    lombaires: 72, adducteurs: 72
  },

  /** Fatigue (en %) ajoutée au muscle principal par une série « normale » (10 reps, RPE 9) */
  parSerie: 15,

  /** Part de cette fatigue pour un muscle secondaire (0.5 = 50 %) */
  secondaire: 0.5,

  /** Volume : une série de 10 reps compte pour 1. 5 reps → 0,7 (minimum) ; 15 reps → 1,3 (maximum) */
  repsReference: 10,
  volumeMin: 0.7,
  volumeMax: 1.3,
  /** Pour les exercices en durée (gainage…) : 45 secondes comptent comme une série normale */
  secondesReference: 45,

  /**
   * Intensité selon le RPE noté (difficulté ressentie de 6 à 10).
   * RPE 6 → 0,6 · RPE 8 → 0,9 · RPE 9 → 1,05 · RPE 10 → 1,2.
   * Sans RPE noté, on compte « sansRpe ».
   */
  rpeFacteur: (rpe) => Math.min(1.2, Math.max(0.5, 0.6 + (rpe - 6) * 0.15)),
  sansRpe: 0.9,

  /** Paliers de couleur de la légende (en %) : 80-100 / 50-80 / 20-50 / 0-20 */
  paliers: [80, 50, 20],

  /** Un muscle est « prêt » quand sa fatigue passe sous ce seuil (en %) */
  seuilPret: 20
};
