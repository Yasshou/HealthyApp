/* =====================================================================
   RÉGLAGES DE LA FATIGUE MUSCULAIRE
   ---------------------------------------------------------------------
   Tous les nombres du modèle sont ici, avec leur source.
   Le calcul est dans js/fatigue.js ; le détail des études est dans
   RECHERCHE_FATIGUE.md (à la racine du projet).

   ⚠️ ESTIMATION = aucune étude ne donne ce chiffre directement : c'est
   un choix raisonnable, cohérent avec la recherche, que tu peux modifier.

   Principe :
   - Chaque SÉRIE DE TRAVAIL cochée (pas les échauffements) ajoute de la
     fatigue au muscle principal (100 %) et aux secondaires (50 %).
   - Cet apport dépend de la proximité de l'échec (RIR), de la charge
     par rapport à ton max estimé, et du rang de la série dans la séance.
   - La fatigue baisse ensuite de façon exponentielle avec le temps réel :
     un muscle à 100 % repasse sous 20 % (« prêt ») en « recuperationH »
     heures, ajustées selon l'exercice, ton niveau, ton âge, ta sèche
     et tes réponses au questionnaire « Courbatures ? ».
   ===================================================================== */

const REGLAGES_FATIGUE = {
  /**
   * Heures pour passer de 100 % à 20 % de fatigue (muscle « prêt »).
   * Sources : Belcher 2019 (jambes 72-96 h après 4 séries à l'échec),
   * Korak 2015 (poly-articulaires plus lents, développé couché le plus lent du haut du corps),
   * Morán-Navarro 2017 (24-72 h selon l'échec), Chen 2011 (ischios ≥ quadriceps).
   */
  recuperationH: {
    quadriceps: 72,          // Belcher 2019, Korak 2015
    ischios: 72,             // Chen 2011 : plus sensibles aux dommages que les quadriceps
    fessiers: 72,            // ⚠️ ESTIMATION : travaillés avec squat / soulevé de terre (Belcher 2019)
    lombaires: 72,           // ⚠️ ESTIMATION : soulevé de terre parmi les plus lents (Korak 2015)
    adducteurs: 72,          // ⚠️ ESTIMATION : mêmes mouvements que les quadriceps
    pectoraux: 60,           // Korak 2015 / Belcher 2019 : développé couché le plus lent du haut du corps
    dorsaux: 54,             // ⚠️ ESTIMATION : entre pectoraux et petits muscles
    'epaules-avant': 48,     // ⚠️ ESTIMATION (Korak 2015 : mono-articulaires plus rapides)
    'epaules-cote': 48,      // ⚠️ ESTIMATION
    'epaules-arriere': 48,   // ⚠️ ESTIMATION
    biceps: 48,              // Morán-Navarro 2017 / Newton 2008 (entraînés : force revenue en ~3 j après excentrique extrême)
    triceps: 48,             // ⚠️ ESTIMATION, comme les biceps
    trapezes: 48,            // ⚠️ ESTIMATION
    mollets: 36,             // ⚠️ ESTIMATION : riches en fibres lentes (Lievens 2020)
    abdos: 36,               // ⚠️ ESTIMATION : idem
    obliques: 36,            // ⚠️ ESTIMATION : idem
    'avant-bras': 36         // ⚠️ ESTIMATION : idem
  },

  /** Fatigue ajoutée par une série « classique » (RIR 0, 1ʳᵉ série du muscle).
   *  ⚠️ ESTIMATION calibrée : ~12 séries dures d'un même muscle ≈ 90 %, 3 séries faciles ≈ 20 %. */
  parSerie: 12,

  /** Part de l'apport pour un muscle secondaire (⚠️ ESTIMATION couramment utilisée : 50 %) */
  secondaire: 0.5,

  /**
   * Facteur selon les répétitions en réserve (RIR = 10 − RPE, Zourdos 2016).
   * Index = RIR (0, 1, 2, 3, 4, 5 et plus). Plus on est proche de l'échec,
   * plus la série fatigue (Vieira 2022, Morán-Navarro 2017). Valeurs : ⚠️ ESTIMATION.
   */
  facteurRir: [1.0, 0.9, 0.8, 0.65, 0.5, 0.35],

  /** RIR supposé quand on ne sait rien (pas de RPE, pas d'historique) — ⚠️ ESTIMATION */
  rirParDefaut: 2,

  /**
   * Sans RPE : on estime le RIR en comparant le 1RM estimé de la série (Epley)
   * à ton meilleur 1RM estimé sur cet exercice. [rapport minimum, RIR estimé]
   * Au-dessous du dernier seuil : rirLoin. ⚠️ ESTIMATION (un 1RM estimé à 97 % de
   * ton record correspond en pratique à une série presque à l'échec).
   */
  seuilsRirEstime: [[0.97, 1], [0.92, 2], [0.87, 3]],
  rirLoin: 4,

  /**
   * Charge par rapport au 1RM estimé (Pareja-Blanco 2019) :
   * - charge légère (< 60 %) poussée près de l'échec (RIR ≤ 1) → un peu plus de fatigue ;
   * - charge très lourde (> 85 %) → séries courtes, un peu moins de fatigue musculaire.
   * Les facteurs 1,1 et 0,9 sont des ⚠️ ESTIMATIONS.
   */
  chargeLegere: { pct: 0.60, rirMax: 1, facteur: 1.1 },
  chargeLourde: { pct: 0.85, facteur: 0.9 },

  /** Rendements décroissants : la k-ième série d'un muscle dans la séance compte
   *  1 / (1 + decroissance × (k − 1)). ⚠️ ESTIMATION (aucune étude ne chiffre ça). */
  decroissance: 0.1,

  /** Exercices chronométrés (gainage…) : une série de 45 s = 1 série normale */
  secondesReference: 45,
  volumeMin: 0.7,
  volumeMax: 1.3,

  /**
   * Exercices qui étirent fortement le muscle sous charge ou très excentriques :
   * récupération allongée (Nosaka & Sakamoto 2001, Hyldahl 2017).
   * Le +20 % est une ⚠️ ESTIMATION.
   */
  etirement: {
    facteur: 1.2,
    exercices: [
      'souleve-roumain', 'souleve-jambes-tendues-halteres', 'good-morning', 'nordic-curl',
      'ecarte-halteres', 'ecarte-incline', 'pullover-haltere', 'pullover-poulie',
      'curl-incline', 'extension-nuque-corde', 'extension-haltere-nuque',
      'squat-bulgare', 'fentes-halteres', 'fentes-marchees'
    ]
  },

  /** Niveau d'entraînement (Newton 2008 : les non-entraînés récupèrent nettement moins vite).
   *  Valeurs : ⚠️ ESTIMATION. */
  niveau: { debutant: 1.25, intermediaire: 1.0, confirme: 0.9 },

  /** Âge (Fell & Williams 2008 : récupération plus lente plausible, preuves mélangées).
   *  [à partir de l'âge, facteur] — ⚠️ ESTIMATION prudente. */
  age: [[55, 1.2], [40, 1.1]],

  /** Objectif « perte de poids » (déficit calorique, Murphy & Koehler 2022) — ⚠️ ESTIMATION */
  seche: 1.1,

  /**
   * Questionnaire du lendemain « Courbatures ? » : le rythme personnel de chaque
   * muscle est multiplié par ce facteur à chaque réponse, puis borné.
   * ⚠️ ESTIMATION : petits pas pour apprendre doucement.
   */
  ressenti: { aucune: 0.95, legeres: 1.0, fortes: 1.1, min: 0.75, max: 1.35 },

  /** Sous ce pourcentage, le muscle est « prêt » */
  seuilPret: 20,

  /** Paliers de couleur de la carte : 80-100 %, 50-80 %, 20-50 %, 0-20 % */
  paliers: [80, 50, 20]
};
