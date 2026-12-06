/* =====================================================================
   SCHÉMA DU CORPS (face + dos) EN SVG
   ---------------------------------------------------------------------
   Corps.svg({ couleurs: { pectoraux: '#16a34a', ... }, titre, interactif })
   → renvoie le code SVG. Chaque muscle est une zone avec l'attribut
     data-muscle="...". Avec interactif: true, les zones deviennent des
     boutons (clic, ou touche Entrée au clavier).
   Les formes sont dessinées pour le côté gauche puis copiées en miroir.
   ===================================================================== */

const Corps = (() => {
  // Silhouette (même forme pour la face et le dos), côté gauche
  const SILHOUETTE = `
    <ellipse cx="100" cy="28" rx="17" ry="20"/>
    <rect x="91" y="44" width="9" height="16"/>
    <path d="M100 58 L74 61 Q62 64 56 78 L48 138 L42 190 L52 192 L60 142 L70 104 L74 166 L72 186 L70 260 L74 330 L72 374 L86 376 L90 330 L96 262 L100 196 Z"/>
    <ellipse cx="46" cy="198" rx="6" ry="8"/>`;

  // Muscles visibles de face (côté gauche)
  const FACE = {
    trapezes: '<path d="M91 52 L74 62 L91 60 Z"/>',
    'epaules-cote': '<ellipse cx="58" cy="78" rx="6" ry="12"/>',
    'epaules-avant': '<ellipse cx="68" cy="74" rx="7" ry="11"/>',
    pectoraux: '<path d="M99 64 L78 66 Q70 78 76 94 Q90 100 99 96 Z"/>',
    biceps: '<ellipse cx="59" cy="108" rx="7" ry="17"/>',
    'avant-bras': '<path d="M51 128 L62 131 L54 186 L45 185 Z"/>',
    abdos: '<rect x="89" y="101" width="10" height="58" rx="3"/>',
    obliques: '<path d="M86 101 L78 101 Q74 130 78 160 L86 160 Z"/>',
    quadriceps: '<path d="M76 190 L96 193 L95 255 Q86 268 78 255 Q71 222 76 190 Z"/>',
    adducteurs: '<path d="M97 194 L100 194 L100 232 L96 246 Z"/>',
    mollets: '<path d="M77 282 Q72 302 78 332 L87 332 Q91 302 87 282 Z"/>'
  };
  // Muscles visibles de dos (côté gauche)
  const DOS = {
    trapezes: '<path d="M100 46 L76 63 L100 100 Z"/>',
    'epaules-arriere': '<ellipse cx="63" cy="75" rx="9" ry="11"/>',
    dorsaux: '<path d="M80 82 L99 104 L99 140 Q87 136 77 112 Z"/>',
    triceps: '<ellipse cx="58" cy="107" rx="7" ry="18"/>',
    'avant-bras': '<path d="M51 128 L62 131 L54 186 L45 185 Z"/>',
    lombaires: '<rect x="89" y="136" width="10" height="28" rx="3"/>',
    fessiers: '<path d="M76 168 L99 168 L99 202 Q86 208 73 196 Z"/>',
    ischios: '<path d="M75 205 L97 207 L95 262 L80 264 Q72 232 75 205 Z"/>',
    mollets: '<path d="M75 274 Q69 298 78 330 L88 330 Q93 300 88 274 Z"/>'
  };

  function moitie(muscles, couleurs, interactif, cotes) {
    let s = `<g class="corps-base">${SILHOUETTE}</g>`;
    for (const [nom, forme] of Object.entries(muscles)) {
      const c = couleurs[nom];
      const nomLisible = (typeof MUSCLES !== 'undefined' && MUSCLES[nom]) || nom;
      // Seul le côté gauche est atteignable au clavier (le droit est son reflet)
      const attrs = interactif ? `role="button" aria-label="${nomLisible}" ${cotes === 'g' ? 'tabindex="0"' : ''}` : '';
      s += `<g class="corps-muscle${interactif ? ' cliquable' : ''}" data-muscle="${nom}" ${attrs} ${c ? `style="fill:${c}"` : ''}><title>${nomLisible}</title>${forme}</g>`;
    }
    return s;
  }

  function vue(muscles, couleurs, decalage, libelle, interactif) {
    return `<g transform="translate(${decalage} 0)">
      ${moitie(muscles, couleurs, interactif, 'g')}<g transform="translate(200 0) scale(-1 1)">${moitie(muscles, couleurs, interactif, 'd')}</g>
      <text x="100" y="396" text-anchor="middle" class="corps-legende">${libelle}</text></g>`;
  }

  /** Code SVG du corps : face + dos (par défaut), ou une seule vue (vue: 'face' | 'dos') */
  function svg({ couleurs = {}, titre = 'Muscles travaillés', classe = '', interactif = false, vue: seule = null } = {}) {
    const boite = seule === 'face' ? '32 0 136 402' : seule === 'dos' ? '222 0 136 402' : '30 0 360 402';
    return `<svg viewBox="${boite}" class="corps ${classe}" ${interactif ? 'role="group"' : 'role="img"'} aria-label="${titre}">
      ${seule !== 'dos' ? vue(FACE, couleurs, 0, 'Face', interactif) : ''}${seule !== 'face' ? vue(DOS, couleurs, 190, 'Dos', interactif) : ''}</svg>`;
  }

  /** Couleurs pour un exercice : muscle principal fort, secondaires plus clairs */
  function couleursExercice(exo) {
    const c = {};
    (exo.secondaires || []).forEach((m) => { c[m] = 'var(--muscle-secondaire)'; });
    c[exo.muscle] = 'var(--muscle-principal)';
    return c;
  }

  /** Liste des muscles dessinés (face + dos) */
  const LISTE = [...new Set([...Object.keys(FACE), ...Object.keys(DOS)])];

  return { svg, couleursExercice, LISTE };
})();
