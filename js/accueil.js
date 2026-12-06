/* =====================================================================
   ACCUEIL (l'écran Progrès est dans js/progres.js)
   ---------------------------------------------------------------------
   Ordre, de haut en bas :
   1. Nutrition du jour : grande jauge des calories + barres P / L / G
      (un appui ouvre l'onglet Nutrition).
   2. Carte des muscles avec la fatigue en % (js/fatigue.js), face ou dos.
   3. Séance du jour (js/muscu.js).
   4. Mascotte : petite bulle discrète, seulement si elle a quelque chose
      d'utile à dire (message du jour, point du mois, profil à remplir).
   ===================================================================== */

const Accueil = (() => {
  let vueCorps = 'face';           // 'face' | 'dos'
  // Dernières valeurs affichées : la jauge et les chiffres partent de là (animation)
  let dernier = { kcal: 0, pc: 0, p: 0, l: 0, g: 0 };

  function afficher() {
    const el = $('#accueil-contenu');
    if (!el || typeof Muscu === 'undefined') return;
    el.innerHTML = `
      ${htmlNutrition()}
      ${Fatigue.htmlAccueil(vueCorps)}
      <div id="accueil-jour">${Muscu.htmlCarteDuJour()}</div>
      ${htmlMascotte()}`;
    animerNutrition();
    majWidget();
  }

  /** Widget d'écran d'accueil (app iPhone) : calories du jour et séance prévue */
  function majWidget(immediat = false) {
    if (!Natif.estNatif()) return;
    const t = totalJour(etat.jour || menuActif());
    const sdj = MuscuOutils.seanceDuJour();
    const enCours = Muscu.seanceEnCours();
    Natif.majWidget({
      kcalMangees: Math.round(t.kcal),
      kcalObjectif: Math.round(etat.objectifs.kcal || 0),
      seance: enCours ? 'Séance en cours' : (sdj?.seance?.nom || ''),
      seanceDetail: enCours ? '' : sdj?.seance ? `${sdj.seance.exercices.length} exercices` : sdj ? 'Jour de repos' : 'Pas encore de programme'
    }, immediat);
  }

  /** Jauge et barres partent des dernières valeurs puis glissent « à ressort » vers les nouvelles */
  function animerNutrition() {
    const el = $('#accueil-contenu');
    const jauge = el.querySelector('.jauge-plein');
    if (!jauge) return;
    const barres = [...el.querySelectorAll('.repas-jour .barre > div')];
    const cibles = { dash: jauge.getAttribute('stroke-dasharray'), barres: barres.map((b) => b.style.width) };
    // Position de départ (sans transition), puis cible au prochain affichage
    jauge.style.transition = 'none';
    jauge.setAttribute('stroke-dasharray', jauge.dataset.depart);
    barres.forEach((b) => { b.style.transition = 'none'; b.style.width = b.dataset.depart; });
    requestAnimationFrame(() => requestAnimationFrame(() => {
      jauge.style.transition = '';
      jauge.setAttribute('stroke-dasharray', cibles.dash);
      barres.forEach((b, i) => { b.style.transition = ''; b.style.width = cibles.barres[i]; });
    }));
    // Chiffre des calories : défile vers sa nouvelle valeur
    const v = el.querySelector('.jauge-valeur');
    v.dataset.valeur = dernier.kcalAffiche ?? 0;
    IOS.animerNombre(v, Number(v.dataset.cible), (x) => fmt(x, 0));
    dernier.kcalAffiche = Number(v.dataset.cible);
  }

  /* ---------- 1. Nutrition du jour ---------- */

  function htmlNutrition() {
    const jour = etat.jour || menuActif();
    const t = totalJour(jour);
    const o = etat.objectifs;
    const pc = o.kcal ? t.kcal / o.kcal : 0;
    const reste = o.kcal - t.kcal;
    // Jauge en arc (3/4 de cercle) : longueur visible proportionnelle aux calories mangées
    const R = 52, TOUR = 2 * Math.PI * R, ARC = TOUR * 0.75;
    const plein = Math.min(1, pc) * ARC;
    const depasse = pc > 1.05;
    const pleinAvant = Math.min(1, dernier.pc) * ARC;
    const pcBarre = (val, obj) => Math.min(100, obj ? (val / obj) * 100 : 0);
    // Les 4 repas du jour : calories mangées / objectif du repas (répartition réglable dans le Profil)
    const repas = SECTIONS.map((s) => {
      const tr = totalSection(jour, s.cle);
      const obj = objectifRepas(s.cle, o);
      const pcr = pcBarre(tr.kcal, obj);
      return `<div class="macro-ligne repas-ligne ${tr.kcal > obj * 1.1 && obj ? 'depasse' : ''}">
        <div class="macro-haut"><span>${s.icone} ${s.nom}</span><span><b>${fmt(tr.kcal, 0)}</b> / ${fmt(obj, 0)} kcal
          <button type="button" class="btn-plus-mini" data-action="ajouter-repas" data-cle="${s.cle}" aria-label="Ajouter au ${s.nom.toLowerCase()}">＋</button></span></div>
        <div class="barre"><div style="width:${pcr}%" data-depart="${dernier['r_' + s.cle] || 0}%"></div></div>
      </div>`;
    }).join('');
    const res = `<section class="carte carte-nutri-jour" data-action="ouvrir-nutrition" role="link" tabindex="0" aria-label="Nutrition du jour : ${fmt(t.kcal, 0)} kilocalories sur ${fmt(o.kcal, 0)}. Ouvrir l'onglet Nutrition">
      <div class="carte-titre-ligne">
        <h2>Nutrition</h2>
        <small class="aide">${new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}</small>
      </div>
      <div class="jauge-kcal ${depasse ? 'depasse' : ''}">
        <svg viewBox="0 0 120 120" aria-hidden="true">
          <circle cx="60" cy="60" r="${R}" class="jauge-fond" stroke-dasharray="${ARC} ${TOUR}" transform="rotate(135 60 60)"/>
          <circle cx="60" cy="60" r="${R}" class="jauge-plein" stroke-dasharray="${plein} ${TOUR}" data-depart="${pleinAvant} ${TOUR}" transform="rotate(135 60 60)"/>
        </svg>
        <div class="jauge-centre">
          <b class="jauge-valeur" data-cible="${Math.round(t.kcal)}">${fmt(t.kcal, 0)}</b>
          <button type="button" class="jauge-objectif" data-action="objectif-kcal" aria-label="Modifier mon objectif de calories (${fmt(o.kcal, 0)} kcal)">sur <u>${fmt(o.kcal, 0)}</u> kcal ✎</button>
        </div>
      </div>
      <p class="jauge-reste">${reste >= 0 ? `Reste <b>${fmt(reste, 0)} kcal</b>` : `<b>${fmt(-reste, 0)} kcal</b> au-dessus de l’objectif`}</p>
      <div class="macros-jour repas-jour">${repas}</div>
      <p class="aide journee-auto">La journée s’enregistre toute seule à minuit.</p>
    </section>`;
    // Mémorise pour la prochaine animation
    dernier = { ...dernier, pc };
    SECTIONS.forEach((s) => { dernier['r_' + s.cle] = pcBarre(totalSection(jour, s.cle).kcal, objectifRepas(s.cle, o)); });
    return res;
  }

  /* ---------- 4. Mascotte : petite bulle, seulement si utile ---------- */

  function htmlMascotte() {
    const r = reglagesCoach();
    if (!r.actif) return '';
    const p = Profil.lire();
    let texte = '', expression = 'contente', boutons = '';
    const rappel = Mensurations.texteRappel();
    const msg = Coach.messageAccueil();
    if (!p.prenom) {
      texte = 'Bienvenue ! Remplis ton profil : je pourrai calculer tes besoins et t’aider à progresser.';
      boutons = '<button class="btn btn-petit btn-principal" data-aller="ecran-profil">Remplir mon profil</button>';
    } else if (rappel) {
      texte = `📏 Le point du mois : ${rappel}`;
      boutons = `<button class="btn btn-petit" data-action="rappel-plus-tard">Plus tard</button>
        <button class="btn btn-petit btn-principal" data-action="rappel-ouvrir">C’est parti</button>`;
    } else if (msg) {
      texte = msg.texte; expression = msg.expression || 'contente';
    } else return '';
    const ia = typeof CoachIA !== 'undefined' && CoachIA.active()
      ? `<button class="btn btn-petit" data-action="chat-ia">💬 Lui parler</button>` : '';
    return `<div class="bulle-accueil" role="status">
      <button class="mascotte-bouton" data-action="badges" aria-label="${esc(r.nomMascotte)} : voir mes badges et niveaux">${Recompenses.dessin(expression, 52)}</button>
      <div class="bulle-texte">
        <p><b>${esc(r.nomMascotte)}</b> ${esc(texte)}</p>
        ${boutons || ia ? `<div class="bulle-boutons">${boutons}${ia}</div>` : ''}
      </div>
      ${msg && !rappel && p.prenom ? '<button class="btn-icone bulle-fermer-accueil" data-action="fermer-bulle" aria-label="Fermer le message">✕</button>' : ''}
    </div>`;
  }

  /* ---------- Événements ---------- */

  function brancher() {
    // La fatigue baisse en continu : la carte est recalculée chaque minute tant qu'elle est visible
    setInterval(() => {
      const c = $('#accueil-contenu .carte-fatigue');
      if (c && !document.hidden && c.offsetParent !== null && !Corps.zoomActif(c)) afficherFatigue();
    }, 60e3);
    const zone = $('#accueil-contenu');
    // Carte des muscles : grandes zones tactiles, muscle le plus proche, zoom (voir corps.js)
    Corps.brancherTactile(zone, (m) => CarteMuscles.detail(m));
    zone.addEventListener('click', (ev) => {
      // Muscle de la liste sous la carte
      const muscle = ev.target.closest('[data-action="muscle"]');
      if (muscle) { IOS.haptique('selection'); CarteMuscles.detail(muscle.dataset.muscle); return; }
      const aller = ev.target.closest('[data-aller]');
      if (aller) { allerA(aller.dataset.aller); return; }
      const b = ev.target.closest('[data-action]');
      if (!b || b.tagName === 'SELECT') return;
      const a = b.dataset.action;
      if (a === 'objectif-kcal') { modifierObjectifKcal(); return; }
      if (a === 'ajouter-repas') { allerAuJour(null); allerA('ecran-menu'); apresFeuille(() => choisirAliment(b.dataset.cle)); return; }
      if (a === 'ouvrir-nutrition') { allerAuJour(null); allerA('ecran-menu'); }
      if (a === 'fatigue-calcul') { Fatigue.ouvrirExplications(); return; }
      if (a === 'courbatures') {
        const q = b.closest('[data-seance]');
        if (q) Fatigue.repondreCourbatures(q.dataset.seance, b.dataset.r).then(() => { toast('Merci, c’est noté ✓'); afficherFatigue(); });
        return;
      }
      if (a === 'vue-corps') { if (b.dataset.v !== vueCorps) { vueCorps = b.dataset.v; IOS.haptique('selection'); afficherFatigue(); } return; }
      if (a === 'reprendre') Muscu.ouvrirSeance();
      if (a === 'demarrer-jour') { const sdj = MuscuOutils.seanceDuJour(); Muscu.demarrerSeance(sdj.programme, sdj.seance); }
      if (a === 'seance-libre') Muscu.demarrerSeance();
      if (a === 'rappel-ouvrir') Progres.ouvrir('corps');
      if (a === 'badges') Recompenses.pageBadges();
      if (a === 'chat-ia') CoachIA.ouvrir();
      if (a === 'fermer-bulle') { Coach.fermerMessageAccueil(); afficher(); }
      if (a === 'rappel-plus-tard') { Mensurations.reporterRappel(); afficher(); toast('D’accord, je te le redemanderai dans une semaine'); }
    });
    // Clavier : Entrée sur la carte nutrition ou sur un muscle
    zone.addEventListener('keydown', (ev) => {
      if (ev.key !== 'Enter' && ev.key !== ' ') return;
      const muscle = ev.target.closest('.corps-fatigue [data-muscle]');
      if (muscle) { ev.preventDefault(); CarteMuscles.detail(muscle.dataset.muscle); return; }
      if (ev.target.matches('.carte-nutri-jour')) { ev.preventDefault(); allerAuJour(null); allerA('ecran-menu'); }
    });
    zone.addEventListener('change', (ev) => {
      const t = ev.target;
      if (!t.matches('[data-action="demarrer-autre"]') || !t.value) return;
      const p = MuscuOutils.programmeActif(); const s = p?.seances.find((x) => x.id === t.value);
      t.value = '';
      if (s) Muscu.demarrerSeance(p, s);
    });
  }

  /** Redessine seulement la carte de fatigue (bascule Face / Dos sans relancer les autres animations) */
  function afficherFatigue() {
    const c = $('#accueil-contenu .carte-fatigue');
    if (c) c.outerHTML = Fatigue.htmlAccueil(vueCorps);
  }

  return { afficher, brancher, majWidget };
})();
