/* =====================================================================
   LA MASCOTTE (dessin en SVG)
   ---------------------------------------------------------------------
   Un petit personnage rond et vert, original, nommé « Kiwi » par défaut
   (le nom se change dans Profil → Coach et mascotte).

   Mascotte.svg({ expression, niveau, accessoires, taille })
     expression  : 'contente' | 'fiere' | 'motivante' | 'detendue' | 'inquiete'
     niveau      : 1 à 10 → plus le niveau est haut, plus elle est musclée
                   (niveaux 1-3 : fine ; 4-6 : costaude ; 7-10 : très musclée)
     accessoires : ['bandeau', 'gants', 'ceinture', 'medaille', 'cape', 'couronne']

   Les niveaux et les accessoires débloqués sont définis dans
   js/recompenses.js (NIVEAUX et ACCESSOIRES).
   ===================================================================== */

const Mascotte = (() => {
  const VERT = '#22c55e', VERT_FONCE = '#15803d', VENTRE = '#bbf7d0', TRAIT = '#14532d';

  /** Yeux, sourcils et bouche selon l'expression */
  function visage(expression) {
    const yeuxOuverts = `<ellipse cx="48" cy="58" rx="5" ry="6.5" fill="${TRAIT}"/><ellipse cx="72" cy="58" rx="5" ry="6.5" fill="${TRAIT}"/>
      <circle cx="49.5" cy="55.5" r="1.8" fill="#fff"/><circle cx="73.5" cy="55.5" r="1.8" fill="#fff"/>`;
    const joues = '<ellipse cx="40" cy="70" rx="5" ry="3" fill="#f9a8d4" opacity=".7"/><ellipse cx="80" cy="70" rx="5" ry="3" fill="#f9a8d4" opacity=".7"/>';
    switch (expression) {
      case 'fiere':      // yeux plissés de joie, grand sourire
        return `<path d="M42 59 Q48 52 54 59 M66 59 Q72 52 78 59" stroke="${TRAIT}" stroke-width="3" fill="none" stroke-linecap="round"/>
          ${joues}<path d="M48 70 Q60 84 72 70 Z" fill="${TRAIT}"/><path d="M53 75 Q60 80 67 75" fill="#f87171"/>`;
      case 'motivante':  // sourcils déterminés, bouche ouverte
        return `${yeuxOuverts}<path d="M41 49 L54 52 M79 49 L66 52" stroke="${TRAIT}" stroke-width="3" stroke-linecap="round"/>
          ${joues}<ellipse cx="60" cy="73" rx="7" ry="5.5" fill="${TRAIT}"/>`;
      case 'detendue':   // yeux mi-clos, petit sourire
        return `<path d="M43 59 L53 59 M67 59 L77 59" stroke="${TRAIT}" stroke-width="3" stroke-linecap="round"/>
          <path d="M43 59 Q48 63 53 59 M67 59 Q72 63 77 59" stroke="${TRAIT}" stroke-width="2" fill="none"/>
          ${joues}<path d="M53 71 Q60 75 67 71" stroke="${TRAIT}" stroke-width="2.6" fill="none" stroke-linecap="round"/>`;
      case 'inquiete':   // sourcils relevés au centre, bouche ondulée
        return `${yeuxOuverts}<path d="M42 51 L53 48 M78 51 L67 48" stroke="${TRAIT}" stroke-width="2.6" stroke-linecap="round"/>
          <path d="M51 74 Q55 70 60 74 Q65 78 69 74" stroke="${TRAIT}" stroke-width="2.6" fill="none" stroke-linecap="round"/>`;
      default:           // contente
        return `${yeuxOuverts}${joues}<path d="M50 70 Q60 79 70 70" stroke="${TRAIT}" stroke-width="2.8" fill="none" stroke-linecap="round"/>`;
    }
  }

  /** Bras en position « biceps », plus gros selon le stade */
  function bras(stade, gants) {
    const b = [5, 7.5, 10][stade];                 // taille du biceps
    const un = (sens) => {
      const x = sens < 0 ? 0 : 120;
      const s = sens;                               // -1 = gauche, 1 = droite (miroir)
      return `<g transform="translate(${x} 0) scale(${s < 0 ? 1 : -1} 1)">
        <path d="M28 82 Q12 80 11 58" stroke="${VERT}" stroke-width="${7 + stade * 2}" fill="none" stroke-linecap="round"/>
        <path d="M28 82 Q12 80 11 58" stroke="${VERT_FONCE}" stroke-width="1.5" fill="none" opacity=".5"/>
        <circle cx="${15 - stade}" cy="${74 - stade}" r="${b}" fill="${VERT}" stroke="${VERT_FONCE}" stroke-width="1.8"/>
        <path d="M${12 - stade} ${72 - stade} q3 -3 6 0" stroke="${VENTRE}" stroke-width="1.6" fill="none" opacity="${stade ? 0.9 : 0}"/>
        <circle cx="11" cy="54" r="${5 + stade}" fill="${gants ? '#1f2937' : VERT}" stroke="${gants ? '#111827' : VERT_FONCE}" stroke-width="1.8"/>
      </g>`;
    };
    return un(-1) + un(1);
  }

  function svg({ expression = 'contente', niveau = 1, accessoires = [], taille = 96, classe = '' } = {}) {
    const stade = niveau >= 7 ? 2 : niveau >= 4 ? 1 : 0;
    const a = new Set(accessoires);
    const epaules = stade ? `<ellipse cx="60" cy="82" rx="${40 + stade * 3}" ry="${30 + stade}" fill="${VERT_FONCE}" opacity=".35"/>` : '';
    return `<svg viewBox="-4 0 128 132" width="${taille}" height="${Math.round(taille * 1.1)}" class="mascotte ${classe}" role="img" aria-label="Mascotte">
      ${a.has('cape') ? `<path d="M30 58 Q60 50 90 58 L104 124 Q60 132 16 124 Z" fill="#dc2626"/><path d="M30 58 Q60 50 90 58 L92 66 Q60 58 28 66 Z" fill="#991b1b"/>` : ''}
      ${epaules}
      <ellipse cx="46" cy="120" rx="11" ry="6" fill="${VERT_FONCE}"/><ellipse cx="74" cy="120" rx="11" ry="6" fill="${VERT_FONCE}"/>
      <ellipse cx="60" cy="74" rx="38" ry="44" fill="${VERT}" stroke="${VERT_FONCE}" stroke-width="2.5"/>
      ${bras(stade, a.has('gants'))}
      <ellipse cx="60" cy="92" rx="22" ry="20" fill="${VENTRE}" opacity=".75"/>
      ${stade === 2 ? `<path d="M52 86 h16 M52 95 h16 M60 82 v20" stroke="${VERT}" stroke-width="2" opacity=".8"/>` : ''}
      ${a.has('ceinture') ? `<rect x="22" y="96" width="76" height="11" rx="3" fill="#78350f"/><rect x="53" y="94" width="14" height="15" rx="2" fill="#facc15" stroke="#a16207" stroke-width="1.5"/>` : ''}
      ${a.has('medaille') ? `<path d="M36 84 L60 100 L84 84" stroke="#2563eb" stroke-width="5" fill="none" stroke-linejoin="round"/><circle cx="60" cy="104" r="8" fill="#facc15" stroke="#a16207" stroke-width="2"/><text x="60" y="108" text-anchor="middle" font-size="9" font-weight="700" fill="#a16207">1</text>` : ''}
      ${a.has('bandeau') ? `<path d="M23 46 Q60 30 97 46 L97 54 Q60 38 23 54 Z" fill="#ef4444"/><path d="M96 48 L110 42 L106 52 Z M96 50 L108 58 L100 60 Z" fill="#ef4444"/>` : ''}
      ${a.has('couronne') ? `<path d="M42 30 L46 14 L53 25 L60 10 L67 25 L74 14 L78 30 Z" fill="#facc15" stroke="#a16207" stroke-width="1.8"/>` : ''}
      ${visage(expression)}
    </svg>`;
  }

  return { svg };
})();
