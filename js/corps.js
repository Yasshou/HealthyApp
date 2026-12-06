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

  /* -----------------------------------------------------------------
     CARTE TACTILE : grandes zones, muscle le plus proche, zoom
     -----------------------------------------------------------------
     brancherTactile(racine, ouvrir) s'occupe de toutes les cartes
     interactives (svg.corps[role="group"]) contenues dans « racine » :
     - un appui n'importe où sur le corps choisit le muscle le plus proche
       (jusqu'à PORTEE px autour du dessin : zone d'au moins 44 × 44 pt) ;
     - le muscle s'illumine, petite vibration, puis ouvrir(muscle) ;
     - double appui : zoom ×2 (ou retour à la taille normale) ;
     - pincer à deux doigts : zoom de 1× à 3×, glisser un doigt pour se déplacer.
     ----------------------------------------------------------------- */
  const PORTEE = 30;            // distance max (px écran) autour d'un muscle
  const ZOOM_MAX = 3;
  const zooms = new WeakMap();  // svg → { s: échelle, x, y: décalage }

  /** Muscle le plus proche d'un point de l'écran (null si trop loin) */
  function muscleProche(svg, cx, cy) {
    let meilleur = null, dMin = Infinity, centreMin = Infinity;
    svg.querySelectorAll('.corps-muscle[data-muscle]').forEach((g) => {
      const r = g.getBoundingClientRect();
      if (!r.width) return;
      // Distance du point au rectangle (0 si dedans)
      const dx = Math.max(r.left - cx, 0, cx - r.right);
      const dy = Math.max(r.top - cy, 0, cy - r.bottom);
      const d = Math.hypot(dx, dy);
      const centre = Math.hypot(cx - (r.left + r.right) / 2, cy - (r.top + r.bottom) / 2);
      if (d < dMin - 0.5 || (Math.abs(d - dMin) <= 0.5 && centre < centreMin)) { meilleur = g; dMin = d; centreMin = centre; }
    });
    return dMin <= PORTEE ? meilleur : null;
  }

  /** Illumine un muscle (les deux côtés) ; renvoie la fonction qui l'éteint */
  function illuminer(svg, m) {
    svg.querySelectorAll('.muscle-actif').forEach((x) => x.classList.remove('muscle-actif'));
    const zones = svg.querySelectorAll(`[data-muscle="${m}"]`);
    zones.forEach((x) => x.classList.add('muscle-actif'));
    return () => zones.forEach((x) => x.classList.remove('muscle-actif'));
  }

  /* ---------- Zoom ---------- */
  function lireZoom(svg) { return zooms.get(svg) || { s: 1, x: 0, y: 0 }; }

  /** Applique un zoom, en gardant le dessin dans son cadre */
  function appliquerZoom(svg, z, anime = false) {
    const r = svg.getBoundingClientRect();
    const actuel = lireZoom(svg);
    const w = r.width / actuel.s, h = r.height / actuel.s;   // taille sans zoom
    z.s = Math.min(ZOOM_MAX, Math.max(1, z.s));
    z.x = Math.min(0, Math.max(w * (1 - z.s), z.x));
    z.y = Math.min(0, Math.max(h * (1 - z.s), z.y));
    if (z.s <= 1.01) { z.s = 1; z.x = 0; z.y = 0; }
    zooms.set(svg, z);
    svg.classList.toggle('zoom-anime', anime);
    svg.style.transformOrigin = '0 0';
    svg.style.transform = z.s === 1 ? '' : `translate(${z.x}px, ${z.y}px) scale(${z.s})`;
    const cadre = svg.parentElement;
    cadre.classList.add('corps-zoomable');
    cadre.classList.toggle('corps-zoome', z.s > 1);
  }

  /** Point de l'écran → coordonnées dans le cadre du dessin non zoomé */
  function pointLocal(svg, cx, cy) {
    const r = svg.getBoundingClientRect(), z = lireZoom(svg);
    return { x: cx - (r.left - z.x), y: cy - (r.top - z.y) };
  }

  /** Zoome à l'échelle s en gardant le point (cx, cy) sous le doigt */
  function zoomerVers(svg, s, cx, cy, anime) {
    const z = lireZoom(svg), q = pointLocal(svg, cx, cy);
    const px = (q.x - z.x) / z.s, py = (q.y - z.y) / z.s;   // point du dessin
    appliquerZoom(svg, { s, x: q.x - px * s, y: q.y - py * s }, anime);
  }

  /** Une carte est-elle zoomée (pour ne pas la redessiner pendant ce temps) ? */
  function zoomActif(racine) {
    return [...racine.querySelectorAll('svg.corps')].some((svg) => lireZoom(svg).s > 1);
  }

  function brancherTactile(racine, ouvrir) {
    const SEL = 'svg.corps[role="group"]';
    let dernierAppui = null, attente = null, ignorerClicJusqua = 0;
    let geste = null;   // { type: 'pince' | 'glisse', ... }

    // ----- Appui (clic) : simple = ouvrir le muscle ; double = zoom -----
    racine.addEventListener('click', (ev) => {
      const svg = ev.target.closest?.(SEL);
      if (!svg) return;
      ev.stopPropagation();
      if (Date.now() < ignorerClicJusqua) return;      // fin d'un glissement ou d'un pincement
      const maintenant = Date.now();
      const double = dernierAppui && dernierAppui.svg === svg && maintenant - dernierAppui.t < 320 &&
        Math.hypot(ev.clientX - dernierAppui.x, ev.clientY - dernierAppui.y) < 40;
      if (double) {
        clearTimeout(attente); attente = null; dernierAppui = null;
        const z = lireZoom(svg);
        if (z.s > 1) appliquerZoom(svg, { s: 1, x: 0, y: 0 }, true);
        else zoomerVers(svg, 2, ev.clientX, ev.clientY, true);
        if (typeof IOS !== 'undefined') IOS.haptique('leger');
        return;
      }
      dernierAppui = { svg, t: maintenant, x: ev.clientX, y: ev.clientY };
      // Muscle touché exactement, sinon le plus proche
      const g = ev.target.closest('.corps-muscle[data-muscle]') || muscleProche(svg, ev.clientX, ev.clientY);
      if (!g) return;
      const m = g.dataset.muscle;
      const eteindre = illuminer(svg, m);
      if (typeof IOS !== 'undefined') IOS.haptique('selection');
      // Petite attente : laisse la place à un éventuel double appui
      attente = setTimeout(() => {
        attente = null;
        Promise.resolve(ouvrir(m)).finally(eteindre);
      }, 260);
    }, true);

    // ----- Clavier : Entrée / Espace sur un muscle -----
    racine.addEventListener('keydown', (ev) => {
      if (ev.key !== 'Enter' && ev.key !== ' ') return;
      const g = ev.target.closest?.(`${SEL} .corps-muscle[data-muscle]`);
      if (!g) return;
      ev.preventDefault(); ev.stopPropagation();
      const eteindre = illuminer(g.ownerSVGElement, g.dataset.muscle);
      Promise.resolve(ouvrir(g.dataset.muscle)).finally(eteindre);
    }, true);

    // ----- Pincer (2 doigts) et glisser quand c'est zoomé (1 doigt) -----
    const distance = (t) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
    const milieu = (t) => ({ x: (t[0].clientX + t[1].clientX) / 2, y: (t[0].clientY + t[1].clientY) / 2 });

    racine.addEventListener('touchstart', (ev) => {
      const svg = ev.target.closest?.(SEL);
      if (!svg) return;
      const z = lireZoom(svg);
      if (ev.touches.length === 2) {
        const mi = milieu(ev.touches), q = pointLocal(svg, mi.x, mi.y);
        geste = { type: 'pince', svg, d0: distance(ev.touches), z0: { ...z }, p: { x: (q.x - z.x) / z.s, y: (q.y - z.y) / z.s } };
      } else if (ev.touches.length === 1 && z.s > 1) {
        geste = { type: 'glisse', svg, x0: ev.touches[0].clientX, y0: ev.touches[0].clientY, z0: { ...z }, bouge: false };
      }
    }, { passive: true });

    racine.addEventListener('touchmove', (ev) => {
      if (!geste) return;
      const { svg } = geste;
      if (geste.type === 'pince' && ev.touches.length === 2) {
        ev.preventDefault();
        const s = Math.min(ZOOM_MAX, Math.max(1, geste.z0.s * distance(ev.touches) / geste.d0));
        const mi = milieu(ev.touches), q = pointLocal(svg, mi.x, mi.y);
        appliquerZoom(svg, { s, x: q.x - geste.p.x * s, y: q.y - geste.p.y * s });
      } else if (geste.type === 'glisse' && ev.touches.length === 1) {
        const dx = ev.touches[0].clientX - geste.x0, dy = ev.touches[0].clientY - geste.y0;
        if (!geste.bouge && Math.hypot(dx, dy) < 8) return;
        geste.bouge = true;
        ev.preventDefault();
        appliquerZoom(svg, { s: geste.z0.s, x: geste.z0.x + dx, y: geste.z0.y + dy });
      }
    }, { passive: false });

    const finGeste = (ev) => {
      if (!geste) return;
      if (geste.type === 'pince' || geste.bouge) ignorerClicJusqua = Date.now() + 400;
      if (ev.touches.length === 0) geste = null;
    };
    racine.addEventListener('touchend', finGeste);
    racine.addEventListener('touchcancel', finGeste);
  }

  return { svg, couleursExercice, LISTE, brancherTactile, zoomActif };
})();
