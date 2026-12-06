/* =====================================================================
   PETITS GRAPHIQUES EN SVG (sans bibliothèque)
   Graphique.courbe(conteneur, series, options)
     series  : [{ nom, couleur, points: [{ x: Date|timestamp, y: nombre }], pointilles?, sansPoints? }]
     options : { unite: 'kg', hauteur: 180 }
   Graphique.barres(conteneur, donnees, options)
     donnees : [{ libelle: '4 nov.', valeur: 3 }]
     options : { objectif: 3, unite: 'séances', hauteur: 150 }
   ===================================================================== */

const Graphique = (() => {
  const fmtDate = (t) => new Date(t).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });

  function courbe(conteneur, series, options = {}) {
    const H = options.hauteur || 180;
    const W = 340;                       // largeur logique (le SVG s'adapte à l'écran)
    const m = { h: 12, b: 24, g: 36, d: 10 };
    const tous = series.flatMap((s) => s.points.map((p) => ({ x: +new Date(p.x), y: p.y })));
    if (!tous.length) {
      conteneur.innerHTML = '<p class="aide graphique-vide">Pas encore de données.</p>';
      return;
    }
    let xMin = Math.min(...tous.map((p) => p.x)), xMax = Math.max(...tous.map((p) => p.x));
    let yMin = Math.min(...tous.map((p) => p.y)), yMax = Math.max(...tous.map((p) => p.y));
    if (xMin === xMax) { xMin -= 86400e3; xMax += 86400e3; }
    const marge = (yMax - yMin) * 0.15 || Math.max(1, Math.abs(yMax) * 0.05);
    yMin -= marge; yMax += marge;
    const X = (x) => m.g + ((x - xMin) / (xMax - xMin)) * (W - m.g - m.d);
    const Y = (y) => m.h + (1 - (y - yMin) / (yMax - yMin)) * (H - m.h - m.b);
    const nb = (v) => (Math.abs(v) >= 100 ? Math.round(v) : Math.round(v * 10) / 10).toLocaleString('fr-FR');

    // Lignes de repère horizontales (3)
    let svg = '';
    for (let i = 0; i <= 2; i++) {
      const v = yMin + ((yMax - yMin) * i) / 2;
      svg += `<line x1="${m.g}" x2="${W - m.d}" y1="${Y(v)}" y2="${Y(v)}" class="g-grille"/>
              <text x="${m.g - 4}" y="${Y(v) + 3}" class="g-texte" text-anchor="end">${nb(v)}</text>`;
    }
    svg += `<text x="${m.g}" y="${H - 6}" class="g-texte">${fmtDate(xMin)}</text>
            <text x="${W - m.d}" y="${H - 6}" class="g-texte" text-anchor="end">${fmtDate(xMax)}</text>`;

    for (const s of series) {
      const pts = [...s.points].map((p) => ({ x: +new Date(p.x), y: p.y })).sort((a, b) => a.x - b.x);
      if (!pts.length) continue;
      const d = pts.map((p, i) => `${i ? 'L' : 'M'}${X(p.x).toFixed(1)} ${Y(p.y).toFixed(1)}`).join(' ');
      svg += `<path d="${d}" fill="none" stroke="${s.couleur}" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round" ${s.pointilles ? 'stroke-dasharray="5 4"' : ''}/>`;
      if (!s.sansPoints) svg += pts.map((p) => `<circle cx="${X(p.x).toFixed(1)}" cy="${Y(p.y).toFixed(1)}" r="3" fill="${s.couleur}"><title>${fmtDate(p.x)} : ${nb(p.y)} ${options.unite || ''}</title></circle>`).join('');
    }
    const legende = series.length > 1
      ? `<div class="g-legende">${series.map((s) => `<span><i style="background:${s.couleur}"></i>${s.nom}</span>`).join('')}</div>` : '';
    conteneur.innerHTML = `<svg viewBox="0 0 ${W} ${H}" class="graphique" role="img" aria-label="Graphique">${svg}</svg>${legende}`;
  }

  /** Diagramme en barres (ex. séances par semaine), avec une ligne d'objectif */
  function barres(conteneur, donnees, options = {}) {
    const H = options.hauteur || 150;
    const W = 340;
    const m = { h: 14, b: 22, g: 22, d: 6 };
    if (!donnees.length) {
      conteneur.innerHTML = '<p class="aide graphique-vide">Pas encore de données.</p>';
      return;
    }
    const max = Math.max(1, options.objectif || 0, ...donnees.map((d) => d.valeur));
    const largeur = (W - m.g - m.d) / donnees.length;
    const Y = (v) => m.h + (1 - v / max) * (H - m.h - m.b);
    let svg = `<line x1="${m.g}" x2="${W - m.d}" y1="${Y(0)}" y2="${Y(0)}" class="g-grille"/>
      <text x="${m.g - 4}" y="${Y(max) + 4}" class="g-texte" text-anchor="end">${max}</text>`;
    donnees.forEach((d, i) => {
      const x = m.g + i * largeur;
      const h = Y(0) - Y(d.valeur);
      const atteint = options.objectif && d.valeur >= options.objectif;
      svg += `<rect x="${(x + largeur * 0.18).toFixed(1)}" y="${Y(d.valeur).toFixed(1)}" width="${(largeur * 0.64).toFixed(1)}" height="${Math.max(0, h).toFixed(1)}" rx="3"
        class="g-barre ${atteint ? 'atteint' : ''}"><title>${d.libelle} : ${d.valeur} ${options.unite || ''}</title></rect>`;
      if (d.valeur) svg += `<text x="${(x + largeur / 2).toFixed(1)}" y="${(Y(d.valeur) - 3).toFixed(1)}" class="g-texte" text-anchor="middle">${d.valeur}</text>`;
      // Une étiquette sur deux pour rester lisible sur téléphone
      if (i % 2 === donnees.length % 2 || donnees.length <= 6) svg += `<text x="${(x + largeur / 2).toFixed(1)}" y="${H - 6}" class="g-texte" text-anchor="middle">${d.libelle}</text>`;
    });
    if (options.objectif) {
      svg += `<line x1="${m.g}" x2="${W - m.d}" y1="${Y(options.objectif)}" y2="${Y(options.objectif)}" class="g-objectif"/>`;
    }
    conteneur.innerHTML = `<svg viewBox="0 0 ${W} ${H}" class="graphique" role="img" aria-label="Diagramme en barres">${svg}</svg>`;
  }

  return { courbe, barres };
})();
