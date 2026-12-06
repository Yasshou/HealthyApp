/* =====================================================================
   COMPORTEMENTS iOS (avec Framework7, licence MIT)
   ---------------------------------------------------------------------
   - démarre Framework7 en mode iOS : grands titres qui rétrécissent au
     défilement, barre d'onglets translucide, gestes natifs ;
   - une « vue » par onglet : chaque onglet garde sa position de défilement,
     et toucher l'onglet déjà ouvert remonte en haut (comme sur iPhone) ;
   - petits outils : vibration légère, chiffres qui défilent vers leur
     nouvelle valeur, animations réduites si l'iPhone le demande.
   ===================================================================== */

const IOS = (() => {
  let app = null;
  /** Appelée à chaque affichage d'un onglet (branchée par app.js) */
  let surOnglet = () => {};

  const reduireAnimations = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

  function init({ accent, sombre, quandOnglet, quandActualiser }) {
    surOnglet = quandOnglet || surOnglet;
    // « Tirer pour actualiser » : on prépare chaque onglet AVANT que Framework7 ne démarre
    if (quandActualiser) preparerActualisation();
    if (typeof Framework7 === 'undefined') { console.warn('Framework7 absent : affichage simple'); return null; }
    app = new Framework7({
      el: '#app',
      name: 'Mon Plan Repas',
      theme: 'ios',
      colors: { primary: accent },
      darkMode: sombre,
      touch: { tapHold: false, iosTouchRipple: false, activeState: true },
      navbar: { collapseLargeTitleOnScroll: true, iosCenterTitle: true, hideOnPageScroll: false, snapPageScrollToLargeTitle: true },
      toolbar: { hideOnPageScroll: false },
      view: { iosDynamicNavbar: false, browserHistory: false, animate: !reduireAnimations() }
    });
    // Une vue par onglet ; la page déjà présente dans le HTML est initialisée tout de suite
    $$('.views > .view').forEach((el, i) => app.views.create(el, { name: el.id, main: i === 0 }));
    if (quandActualiser) brancherActualisation(quandActualiser);
    // Interrupteurs iOS : petite vibration à chaque bascule
    document.addEventListener('change', (e) => { if (e.target.closest?.('.toggle')) haptique('selection'); });
    // Clavier : Entrée / Espace sur une ligne de liste « bouton »
    document.addEventListener('keydown', (e) => {
      if ((e.key === 'Enter' || e.key === ' ') && e.target.matches?.('[role="button"]:not(button)')) { e.preventDefault(); e.target.click(); }
    });
    // Un onglet s'affiche (appui sur la barre ou allerA) → on le dessine, la pastille glisse
    app.on('tabShow', (el) => {
      if (el?.dataset?.ecran) surOnglet(el.dataset.ecran);
      reduireBarre(false);
      // Framework7 marque l'onglet actif juste après cet événement : on attend l'image suivante
      requestAnimationFrame(() => placerPastille(true));
    });
    brancherBarreOnglets();
    // L'onglet change DÈS que le doigt touche l'écran (pointerdown), sans attendre
    // qu'il se lève (click) : l'appli paraît beaucoup plus réactive.
    // Appui sur l'onglet déjà ouvert : retour en haut, comme sur iPhone.
    $$('.tabbar .tab-link').forEach((lien) => {
      lien.addEventListener('pointerdown', (e) => {
        if (e.button > 0) return;
        lien.dataset.etaitActif = lien.classList.contains('tab-link-active');
        if (lien.dataset.etaitActif === 'true') return;
        placerPastille(true, lien);
        haptique('selection');
        app.tab.show(lien.getAttribute('href'));
      });
      lien.addEventListener('click', () => {
        if (lien.dataset.etaitActif === 'true') hautDePage(true);
        else if (lien.dataset.etaitActif === undefined) haptique('selection');   // clavier / lecteur d'écran
        delete lien.dataset.etaitActif;
      });
    });
    return app;
  }

  /* ---------- Tirer pour actualiser (comme dans Mail ou Music) ---------- */

  /** Ajoute la petite roue de chargement en haut de chaque onglet */
  function preparerActualisation() {
    $$('.page-onglet > .page-content').forEach((pc) => {
      pc.classList.add('ptr-content');
      pc.dataset.ptrDistance = '60';
      pc.insertAdjacentHTML('afterbegin', '<div class="ptr-preloader"><div class="preloader"></div><div class="ptr-arrow"></div></div>');
    });
  }

  /** Quand on tire vers le bas puis relâche : on appelle quandActualiser(idEcran), puis on range la roue */
  function brancherActualisation(quandActualiser) {
    $$('.ptr-content').forEach((pc) => {
      if (!app.ptr.get(pc)) app.ptr.create(pc);
      app.ptr.get(pc).on('refresh', async () => {
        haptique('leger');
        const ecran = pc.closest('.view')?.dataset.ecran;
        const debut = Date.now();
        try { await quandActualiser(ecran); } catch (e) { console.warn('Actualisation :', e); }
        // La roue reste au moins 0,6 s : sinon on ne voit pas que quelque chose s'est passé
        const reste = 600 - (Date.now() - debut);
        if (reste > 0) await new Promise((ok) => setTimeout(ok, reste));
        app.ptr.done(pc);
      });
    });
  }

  /* ---------- Briques de listes iOS (utilisées par Muscu, Progrès, Profil) ---------- */

  /** Liste groupée en encart (« inset grouped ») ; rien si le contenu est vide */
  const liste = (contenu, classe = '') => (contenu.trim() ? `<div class="list list-strong inset list-dividers-ios liste-ios ${classe}"><ul>${contenu}</ul></div>` : '');
  /** Ligne « bouton » */
  const rangee = (valeur, titre, { classe = '', apres = '', lien = true, attr = 'data-valeur', media = '', sousTitre = '' } = {}) =>
    `<li><a class="${lien ? 'item-link ' : ''}item-content" role="button" tabindex="0" ${attr}="${valeur}">${media ? `<div class="item-media">${media}</div>` : ''}<div class="item-inner"><div class="item-title ${classe}">${titre}${sousTitre ? `<div class="item-footer">${sousTitre}</div>` : ''}</div>${apres ? `<div class="item-after">${apres}</div>` : ''}</div></a></li>`;
  /** Ligne avec un interrupteur */
  const bascule = (attr, titre, actif, extra = '') =>
    `<li class="item-content"><div class="item-inner"><div class="item-title">${titre}</div><div class="item-after"><label class="toggle"><input type="checkbox" ${attr} ${actif ? 'checked' : ''} ${extra}><span class="toggle-icon"></span></label></div></div></li>`;
  /** Ligne « titre … valeur » (la valeur peut être un champ) */
  const info = (titre, valeur, classe = '') => `<li class="item-content ${classe}"><div class="item-inner"><div class="item-title">${titre}</div><div class="item-after">${valeur}</div></div></li>`;

  /* ---------- Barre d'onglets en capsule (style Apple Music / App Store) ---------- */

  /**
   * Pastille de l'onglet actif : un fond arrondi posé derrière l'icône et le
   * texte. On la place à la position de l'onglet actif ; la transition CSS
   * (effet ressort) la fait glisser d'un onglet à l'autre.
   */
  function placerPastille(anime = true, cible = null) {
    const barre = document.querySelector('.tabbar-capsule');
    const pastille = barre?.querySelector('.tabbar-pastille');
    const actif = cible || barre?.querySelector('.tab-link-active');
    if (!pastille || !actif) return;
    pastille.classList.toggle('sans-anim', !anime || reduireAnimations());
    pastille.style.width = `${actif.offsetWidth}px`;
    pastille.style.transform = `translateX(${actif.offsetLeft}px)`;
  }

  /** Barre réduite (icônes seules) ou normale */
  function reduireBarre(oui) {
    document.documentElement.classList.toggle('tabbar-reduite', !!oui);
  }

  /**
   * Défiler vers le bas réduit la barre ; remonter (ou revenir en haut) la
   * remet en taille normale. Petite marge (8 px) pour ignorer les micro-mouvements.
   */
  function brancherBarreOnglets() {
    const barre = document.querySelector('.tabbar-capsule');
    if (!barre) return;
    $$('.page-onglet > .page-content').forEach((zone) => {
      let dernier = 0;
      zone.addEventListener('scroll', () => {
        const y = zone.scrollTop;
        if (y < 40) reduireBarre(false);
        else if (y > dernier + 8) reduireBarre(true);
        else if (y < dernier - 8) reduireBarre(false);
        else return;                         // mouvement trop petit : on garde la position de référence
        dernier = y;
      }, { passive: true });
    });
    // Appui sur un onglet : la pastille part tout de suite vers lui (sans attendre le changement d'écran)
    barre.addEventListener('click', (e) => { const lien = e.target.closest('.tab-link'); if (lien) placerPastille(true, lien); });
    // La barre change de taille (réduction, rotation, police plus grande) → la pastille suit
    if ('ResizeObserver' in window) new ResizeObserver(() => placerPastille(false)).observe(barre.querySelector('.toolbar-inner'));
    window.addEventListener('resize', () => placerPastille(false));
    requestAnimationFrame(() => placerPastille(false));
  }

  /** Affiche l'onglet d'un écran (« ecran-muscu »…). Renvoie false s'il était déjà affiché. */
  function montrerOnglet(idEcran) {
    const vue = document.querySelector(`.views > .view[data-ecran="${idEcran}"]`);
    if (!vue || vue.classList.contains('tab-active')) return false;
    if (app) app.tab.show(vue, false);
    else {   // sans Framework7 (secours) : simple bascule
      $$('.views > .view').forEach((v) => v.classList.toggle('tab-active', v === vue));
      surOnglet(idEcran);
    }
    $$('.tabbar .tab-link').forEach((l) => l.classList.toggle('tab-link-active', l.dataset.ecran === idEcran));
    return true;
  }

  /** Zone qui défile dans l'onglet affiché */
  const zoneDefilement = () => document.querySelector('.views > .view.tab-active .page-content');

  function hautDePage(anime = false) {
    const z = zoneDefilement();
    if (z) z.scrollTo({ top: 0, behavior: anime && !reduireAnimations() ? 'smooth' : 'auto' });
  }

  /** Mode sombre et couleur d'accent (appelé par appliquerTheme) */
  function theme(accent, sombre) {
    if (!app) return;
    app.setDarkMode(sombre);
    app.setColorTheme(accent);
  }

  /**
   * Vibration légère (haptique).
   * Sur iPhone, seule l'app installée depuis l'App Store peut vibrer (Capacitor) ;
   * dans Safari, rien ne se passe. Sur Android, le navigateur sait vibrer.
   * type : 'selection' | 'leger' | 'moyen' | 'succes'
   */
  function haptique(type = 'leger') {
    // Réglage « Vibrations » de l'onglet Muscu (Profil → Réglages muscu)
    if (typeof MuscuOutils !== 'undefined' && typeof Base !== 'undefined' && MuscuOutils.reglages().vibration === false) return;
    const H = window.Capacitor?.Plugins?.Haptics;
    if (H) {
      if (type === 'selection') H.selectionChanged?.();
      else if (type === 'succes') H.notification?.({ type: 'SUCCESS' });
      else H.impact?.({ style: type === 'moyen' ? 'MEDIUM' : 'LIGHT' });
      return;
    }
    // Le navigateur refuse de vibrer avant le premier toucher
    if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
    if (navigator.vibrate) navigator.vibrate(type === 'succes' ? [12, 60, 18] : type === 'moyen' ? 18 : 8);
  }

  /**
   * Fait défiler un nombre affiché vers sa nouvelle valeur (calories, kg…).
   * L'élément garde sa dernière valeur dans data-valeur.
   */
  function animerNombre(el, cible, format = (x) => Math.round(x).toLocaleString('fr-FR'), duree = 600) {
    if (!el) return;
    const depart = Number(el.dataset.valeur);
    el.dataset.valeur = cible;
    if (!Number.isFinite(depart) || depart === cible || reduireAnimations()) { el.textContent = format(cible); return; }
    const t0 = performance.now();
    const etape = (t) => {
      const p = Math.min(1, (t - t0) / duree);
      const e = 1 - Math.pow(1 - p, 3);                 // ralentit à l'arrivée
      el.textContent = format(depart + (cible - depart) * e);
      if (p < 1 && el.isConnected) requestAnimationFrame(etape);
    };
    requestAnimationFrame(etape);
  }

  /**
   * Appui long sur un élément (comme sur iPhone) : après 450 ms sans bouger.
   * Marche aussi au clic droit sur ordinateur. Le « clic » qui suit est ignoré.
   * zone : conteneur ; selecteur : éléments concernés ; fn(element)
   */
  function appuiLong(zone, selecteur, fn) {
    let minuteur = null, depart = null, cible = null, declenche = false;
    const annuler = () => { clearTimeout(minuteur); minuteur = null; };
    zone.addEventListener('pointerdown', (e) => {
      if (e.button > 0) return;
      if (e.target.closest('input, textarea, select')) return;   // dans un champ : sélection du texte
      cible = e.target.closest(selecteur);
      if (!cible || !zone.contains(cible)) return;
      declenche = false; depart = { x: e.clientX, y: e.clientY };
      annuler();
      minuteur = setTimeout(() => { declenche = true; minuteur = null; fn(cible); }, 450);
    });
    zone.addEventListener('pointermove', (e) => {
      if (minuteur && depart && Math.hypot(e.clientX - depart.x, e.clientY - depart.y) > 8) annuler();
    });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach((t) => zone.addEventListener(t, annuler));
    zone.addEventListener('scroll', annuler, true);
    // Après un appui long, le relâchement ne doit pas « cliquer » la ligne
    zone.addEventListener('click', (e) => { if (declenche) { declenche = false; e.stopPropagation(); e.preventDefault(); } }, true);
    zone.addEventListener('contextmenu', (e) => {
      const el = e.target.closest(selecteur);
      if (!el || !zone.contains(el)) return;
      e.preventDefault(); annuler();
      if (!declenche) fn(el);
    });
  }

  /**
   * Menu contextuel iOS : l'élément se soulève, le reste de l'écran se floute,
   * un petit menu apparaît dessous (ou dessus s'il n'y a pas la place).
   * items : [{ id, texte, icone (SVG facultatif), danger }] → Promise(id choisi ou null)
   */
  function menuContextuel(el, items) {
    haptique('moyen');
    return new Promise((ok) => {
      const r = el.getBoundingClientRect();
      const fond = document.createElement('div');
      fond.className = 'menu-ctx-fond';
      let copie = el.cloneNode(true);
      copie.removeAttribute('id');
      copie.querySelectorAll('[id]').forEach((x) => x.removeAttribute('id'));
      // Une ligne de liste garde son style dans une petite liste à elle
      if (el.tagName === 'LI') {
        const liste = document.createElement('div');
        liste.className = 'list list-strong liste-ios';
        const ul = document.createElement('ul');
        ul.appendChild(copie); liste.appendChild(ul); copie = liste;
      }
      copie.classList.add('menu-ctx-copie');
      Object.assign(copie.style, { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px' });
      const menu = document.createElement('div');
      menu.className = 'menu-ctx';
      menu.setAttribute('role', 'menu');
      menu.innerHTML = items.map((it) => `<button type="button" role="menuitem" data-id="${it.id}" class="${it.danger ? 'danger' : ''}">
        <span>${it.texte}</span>${it.icone ? `<svg class="icone-trait" viewBox="0 0 24 24" aria-hidden="true">${it.icone}</svg>` : ''}</button>`).join('');
      fond.append(copie, menu);
      document.body.appendChild(fond);
      // Position du menu : sous l'élément, sinon au-dessus
      const hMenu = menu.offsetHeight, bas = window.innerHeight - 90;
      const dessous = r.bottom + 8 + hMenu < bas;
      menu.style.top = (dessous ? r.bottom + 8 : Math.max(60, r.top - 8 - hMenu)) + 'px';
      menu.style.left = Math.min(Math.max(16, r.left), window.innerWidth - menu.offsetWidth - 16) + 'px';
      menu.style.transformOrigin = dessous ? 'top left' : 'bottom left';
      requestAnimationFrame(() => fond.classList.add('ouvert'));
      const fermer = (id) => {
        fond.classList.remove('ouvert');
        setTimeout(() => fond.parentNode && fond.parentNode.removeChild(fond), reduireAnimations() ? 0 : 220);
        ok(id);
      };
      fond.addEventListener('click', (e) => {
        const b = e.target.closest('[data-id]');
        fermer(b ? b.dataset.id : null);
      });
      menu.querySelector('button')?.focus({ preventScroll: true });
    });
  }

  /** Icônes au trait (style Lucide) pour les menus */
  const ICONES = {
    crayon: '<path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Z"/>',
    copie: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
    corbeille: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3"/>',
    echange: '<path d="M7 4 3 8l4 4M3 8h14M17 20l4-4-4-4M21 16H7"/>',
    loupe: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    plusRond: '<circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/>',
    points: '<circle cx="5" cy="12" r="1.3" fill="currentColor"/><circle cx="12" cy="12" r="1.3" fill="currentColor"/><circle cx="19" cy="12" r="1.3" fill="currentColor"/>',
    haut: '<path d="M12 19V5M6 11l6-6 6 6"/>',
    bas: '<path d="M12 5v14M6 13l6 6 6-6"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5h.01"/>',
    note: '<path d="M5 4h14v16H5zM9 9h6M9 13h6M9 17h3"/>',
    liste: '<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>',
    lecture: '<path d="M7 4.5v15l12-7.5Z"/>',
    retour: '<path d="m15 5-7 7 7 7"/>',
    coche: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
    partage: '<path d="M12 3v12M7.5 7.5 12 3l4.5 4.5M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/>',
    importer: '<path d="M12 15V3M7.5 10.5 12 15l4.5-4.5M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/>',
    reinit: '<path d="M4 12a8 8 0 1 0 2.4-5.7M4 4v4h4"/>',
    nuage: '<path d="M7 18h10.5a4 4 0 0 0 .6-7.95A6 6 0 0 0 6.4 9.1 4.5 4.5 0 0 0 7 18Z"/>',
    synchro: '<path d="M20 12a8 8 0 0 1-14 5.3M4 12a8 8 0 0 1 14-5.3M18 3v4h-4M6 21v-4h4"/>',
    trophee: '<path d="M8 4h8v5a4 4 0 0 1-8 0zM8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8.5 20h7M10 17h4v3h-4z"/>',
    tableur: '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M4 10h16M4 15h16M10 4v16"/>',
    bulle: '<path d="M4 6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H9l-5 4z"/>',
    telephone: '<rect x="7" y="2.5" width="10" height="19" rx="2.2"/><path d="M11 18.5h2"/>'
  };
  /** Une icône au trait prête à mettre dans le HTML */
  const icone = (nom) => `<svg class="icone-trait" viewBox="0 0 24 24" aria-hidden="true">${ICONES[nom] || ''}</svg>`;

  /**
   * Roue de sélection iOS (temps de repos…) dans une petite feuille.
   * On fait tourner la roue du doigt ; chaque cran vibre légèrement.
   * → Promise(valeur choisie, ou null si on annule)
   */
  async function roue({ titre, valeurs, valeur, format = String, aide = '' }) {
    const H = 36;                                       // hauteur d'un cran (px)
    const depart = Math.max(0, valeurs.indexOf(valeur));
    const promesse = ouvrirModale(`
      <div class="feuille-barre">
        <button type="button" class="btn-barre" data-valeur="">Annuler</button>
        <h2>${titre}</h2>
        <button type="button" class="btn-barre gras" data-roue-ok>OK</button>
      </div>
      <div class="roue-cadre">
        <div class="roue-loupe" aria-hidden="true"></div>
        <div class="roue" role="listbox" tabindex="0" aria-label="${titre}">
          <div class="roue-rail">${valeurs.map((v, i) => `<div class="roue-item" role="option" data-i="${i}" aria-selected="${i === depart}">${format(v)}</div>`).join('')}</div>
        </div>
      </div>
      ${aide ? `<p class="pied-liste pied-seul">${aide}</p>` : ''}`, 'feuille-roue');
    const zone = [...document.querySelectorAll('.feuille-roue .roue')].pop();
    let courant = depart;
    zone.scrollTop = depart * H;
    const items = zone.querySelectorAll('.roue-item');
    const aller = (i, anime = true) => zone.scrollTo({ top: i * H, behavior: anime && !reduireAnimations() ? 'smooth' : 'auto' });
    zone.addEventListener('scroll', () => {
      const i = Math.max(0, Math.min(valeurs.length - 1, Math.round(zone.scrollTop / H)));
      if (i === courant) return;
      items[courant].setAttribute('aria-selected', 'false');
      items[i].setAttribute('aria-selected', 'true');
      courant = i;
      haptique('selection');
    }, { passive: true });
    zone.addEventListener('click', (e) => { const it = e.target.closest('.roue-item'); if (it) aller(+it.dataset.i); });
    zone.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown') { e.preventDefault(); aller(Math.min(valeurs.length - 1, courant + 1)); }
      if (e.key === 'ArrowUp') { e.preventDefault(); aller(Math.max(0, courant - 1)); }
      if (e.key === 'Enter') { e.preventDefault(); fermerModale(String(courant)); }
    });
    zone.closest('.modale-contenu').querySelector('[data-roue-ok]').addEventListener('click', () => fermerModale(String(courant)));
    const r = await promesse;
    return r === null || r === '' || r === undefined ? null : valeurs[+r];
  }

  return { init, montrerOnglet, hautDePage, zoneDefilement, theme, haptique, animerNombre, reduireAnimations, appuiLong, menuContextuel, ICONES, icone, roue, liste, rangee, bascule, info, get app() { return app; } };
})();

/** Raccourci global : remonter en haut de l'onglet affiché */
function hautDePage(anime) { IOS.hautDePage(anime); }
