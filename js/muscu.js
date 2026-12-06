/* =====================================================================
   MUSCULATION — ÉCRANS
   ---------------------------------------------------------------------
   1. Vue principale : séance du jour, programmes, bibliothèque
   2. Bibliothèque d'exercices : liste, filtres, fiche, exercices perso
   3. Éditeur de programme
   4. Séance en cours : tableau des séries, minuteur de repos, chrono
   5. Fin de séance : résumé
   6. Progrès : historique des séances
   7. Réglages musculation (barre, disques, pas)
   Les calculs sont dans muscu-outils.js (objet MuscuOutils, alias M).
   ===================================================================== */

const Muscu = (() => {
  const M = MuscuOutils;
  const CLE_EN_COURS = 'seance-en-cours';
  const JOURS = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
  const JOURS_LONGS = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];
  const REPOS = [30, 45, 60, 75, 90, 120, 150, 180, 240, 300];
  const TYPES_SERIE = { E: 'Échauffement', N: 'Normale', D: 'Dégressive', F: 'À l\'échec' };
  const TYPES_COURTS = { E: 'Échauff.', N: 'Normale', D: 'Dégressive', F: 'Échec' };
  // Crans de la roue « repos » (en secondes)
  const REPOS_ROUE = [15, 30, 45, 60, 75, 90, 105, 120, 135, 150, 165, 180, 210, 240, 270, 300, 360, 420, 480, 600];
  const valeursRepos = (v) => (REPOS_ROUE.includes(v) || !v ? REPOS_ROUE : [...REPOS_ROUE, v].sort((a, b) => a - b));
  const icone = (nom) => IOS.icone(nom);
  const volumeTexte = (v) => (v >= 1000 ? `${fmt(v / 1000, 1)} t` : `${fmt(v, 0)} kg`);
  const listeIOS = (contenu, classe = '') => (contenu.trim() ? `<div class="list list-strong inset list-dividers-ios liste-ios ${classe}"><ul>${contenu}</ul></div>` : '');
  /** Ligne « bouton » d'une liste iOS */
  const rangee = (valeur, titre, { classe = '', apres = '', lien = true, attr = 'data-valeur', media = '' } = {}) =>
    `<li><a class="${lien ? 'item-link ' : ''}item-content" role="button" tabindex="0" ${attr}="${valeur}">${media ? `<div class="item-media">${media}</div>` : ''}<div class="item-inner"><div class="item-title ${classe}">${titre}</div>${apres ? `<div class="item-after">${apres}</div>` : ''}</div></a></li>`;
  /** Ligne avec un interrupteur iOS */
  const bascule = (attr, titre, actif, extra = '') =>
    `<li class="item-content"><div class="item-inner"><div class="item-title">${titre}</div><div class="item-after"><label class="toggle"><input type="checkbox" ${attr} ${actif ? 'checked' : ''} ${extra}><span class="toggle-icon"></span></label></div></div></li>`;
  /** Ligne « titre … valeur » */
  const info = (titre, valeur) => `<li class="item-content"><div class="item-inner"><div class="item-title">${titre}</div><div class="item-after">${valeur}</div></div></li>`;

  let vue = 'liste';               // 'liste' | 'programme' | 'seance'
  let sousOnglet = 'programmes';   // 'programmes' | 'exercices'
  let progEditeId = null;
  let filtreGroupe = '';
  let filtreMateriel = '';
  let rechercheExo = '';
  let enCours = null;              // séance en cours (sauvegardée en continu)

  const contenu = () => $('#muscu-contenu');
  const imgHtml = (e, classe = 'vignette') => {
    const src = M.imageExo(e);
    return src ? `<img class="${classe}" src="${esc(src)}" alt="" loading="lazy">` : `<span class="${classe} vignette-vide" aria-hidden="true">🏋️</span>`;
  };
  const nomExo = (id) => M.exo(id)?.nom || 'Exercice supprimé';
  const fmtRepos = (s) => (s >= 60 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : `${s} s`);

  /* =================================================================
     1. VUE PRINCIPALE
     ================================================================= */

  function afficher() {
    if (vue === 'seance' && enCours) return afficherSeance();
    if (vue === 'programme' && Base.get('programmes', progEditeId)) return afficherEditeur();
    vue = 'liste';
    contenu().innerHTML = `
      ${htmlCarteDuJour({ carrousel: true })}
      ${htmlCarrousels()}
      <div class="segment sous-onglets" role="tablist">
        <button role="tab" data-action="onglet" data-v="programmes" aria-checked="${sousOnglet === 'programmes'}">Programmes</button>
        <button role="tab" data-action="onglet" data-v="exercices" aria-checked="${sousOnglet === 'exercices'}">Exercices</button>
      </div>
      <div id="muscu-sous">${sousOnglet === 'programmes' ? htmlProgrammes() : htmlBibliotheque()}</div>`;
    if (sousOnglet === 'exercices') remplirListeExos();
    centrerSeanceProposee();
  }

  /* ---------- Programmes favoris + carrousel des séances (v3.7) ---------- */
  const JOURS_COURTS = ['', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];

  const progFavoris = () => M.reglages().programmesFavoris || [];
  function basculerProgFavori(id) {
    const r = M.reglages();
    const f = r.programmesFavoris || [];
    r.programmesFavoris = f.includes(id) ? f.filter((x) => x !== id) : [...f, id];
    M.enregistrerReglages(r);
    IOS.haptique('selection');
    return r.programmesFavoris.includes(id);
  }

  /** Muscles principaux d'une séance (noms lisibles, sans doublon) */
  function musclesSeance(x) {
    const m = [...new Set(x.exercices.map((e) => M.exo(e.exId)?.muscle).filter((k) => k && MUSCLES[k]))];
    return m.map((k) => MUSCLES[k]);
  }

  /** Séance proposée : celle du jour, sinon la prochaine prévue → { index, quand } */
  function seanceProposee(p) {
    if (!p?.seances.length) return { index: -1, quand: '' };
    if (p.mode === 'jours') {
      const auj = M.jourSemaine();
      for (let d = 0; d < 7; d++) {
        const j = ((auj - 1 + d) % 7) + 1;
        const i = p.seances.findIndex((x) => (x.jours || []).includes(j));
        if (i >= 0) return { index: i, quand: d === 0 ? 'Aujourd’hui' : d === 1 ? 'Demain' : JOURS_LONGS[j - 1].replace(/^./, (c) => c.toUpperCase()) };
      }
      return { index: 0, quand: '' };
    }
    const sdj = M.seanceDuJour();
    const i = sdj?.programme?.id === p.id ? p.seances.findIndex((x) => x.id === sdj.seance?.id) : 0;
    return { index: Math.max(0, i), quand: 'Prochaine' };
  }

  /** Puces des programmes favoris (+ le programme actif) : un appui = il devient actif */
  function htmlSelecteurProgrammes(actif) {
    const tous = M.programmes();
    if (tous.length < 2) return '';
    const fav = progFavoris();
    const liste = tous.filter((p) => fav.includes(p.id) || p.id === actif?.id);
    return `<div class="selecteur-progs" role="radiogroup" aria-label="Mes programmes favoris">
      ${liste.map((p) => `<button type="button" role="radio" class="puce-prog" data-action="choisir-prog" data-id="${esc(p.id)}" aria-checked="${p.id === actif?.id}">${fav.includes(p.id) ? '★ ' : ''}${esc(p.nom)}</button>`).join('')}
      ${liste.length < tous.length ? `<button type="button" class="puce-prog puce-prog-plus" data-action="tous-progs" aria-label="Choisir un autre programme">…</button>` : ''}
    </div>`;
  }

  /** Carrousel des séances du programme : un appui sur une carte lance la séance */
  function htmlCarrouselSeances(p) {
    const prop = seanceProposee(p);
    return `<div class="carrousel carrousel-seances" role="list" aria-label="Séances de ${esc(p.nom)}">${p.seances.map((x, i) => {
      const muscles = musclesSeance(x);
      const jours = p.mode === 'jours'
        ? ((x.jours || []).length ? x.jours.slice().sort().map((j) => JOURS_COURTS[j]).join(' · ') : 'Sans jour fixe')
        : `Séance ${i + 1} sur ${p.seances.length}`;
      return `<button type="button" role="listitem" class="carte-carrousel carte-seance-prog ${i === prop.index ? 'proposee' : ''}" data-action="lancer-seance" data-prog="${esc(p.id)}" data-id="${esc(x.id)}" ${i === prop.index ? 'data-defaut' : ''}>
        <span class="seance-quand">${i === prop.index && prop.quand ? esc(prop.quand) : esc(jours)}</span>
        <b>${esc(x.nom)}</b>
        <small class="seance-muscles">${muscles.length ? esc(muscles.slice(0, 4).join(', ')) + (muscles.length > 4 ? '…' : '') : 'Aucun exercice'}</small>
        <small>${x.exercices.length} exercice${x.exercices.length > 1 ? 's' : ''}${i === prop.index && prop.quand ? ' · ' + esc(jours) : ''}</small>
        <span class="seance-go">▶ Commencer</span>
      </button>`;
    }).join('')}</div>`;
  }

  /** Fait défiler le carrousel jusqu'à la séance proposée */
  function centrerSeanceProposee() {
    const carte = contenu().querySelector('.carrousel-seances [data-defaut]');
    if (!carte) return;
    const c = carte.parentElement;
    const marge = parseFloat(getComputedStyle(c).paddingLeft) || 16;
    c.scrollLeft += carte.getBoundingClientRect().left - c.getBoundingClientRect().left - marge;
  }

  /** Liste de tous les programmes (pour en activer un qui n'est pas en favori) */
  async function choisirProgrammeListe() {
    const actif = M.reglages().programmeActif;
    const fav = progFavoris();
    const choix = await ouvrirModale(`<h2>Mes programmes</h2>
      <p class="aide">Touche un programme pour l’utiliser. L’étoile le garde en haut de l’onglet.</p>
      ${listeIOS(M.programmes().map((p) => `<li><a class="item-link item-content" role="button" tabindex="0" data-valeur="${esc(p.id)}">
        <div class="item-inner"><div class="item-title">${fav.includes(p.id) ? '★ ' : ''}${esc(p.nom)}<div class="item-footer">${p.seances.length} séance${p.seances.length > 1 ? 's' : ''}</div></div>
        <div class="item-after">${p.id === actif ? 'Actif' : ''}</div></div></a></li>`).join(''))}`);
    if (choix) { definirActif(choix); IOS.haptique('selection'); afficher(); }
  }

  /** Carrousels horizontaux (comme Apple Music) : séances récentes, exercices favoris */
  function htmlCarrousels() {
    const recentes = M.seances().slice(0, 8);
    const favoris = exosFavoris();
    let html = '';
    if (recentes.length) html += `
      <p class="titre-groupe">Séances récentes</p>
      <div class="carrousel" role="list" aria-label="Séances récentes">${recentes.map((x) => `
        <button type="button" role="listitem" class="carte-carrousel carte-seance-recente" data-action="voir-seance" data-id="${esc(x.id)}">
          <small>${new Date(x.debut).toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' })}</small>
          <b>${esc(x.nom)}</b>
          <span>${M.duree(x.stats?.duree || 0)} · ${volumeTexte(x.stats?.volume || 0)}</span>
          ${x.records?.length ? `<span class="pastille-record">${x.records.length} record${x.records.length > 1 ? 's' : ''}</span>` : ''}
        </button>`).join('')}</div>`;
    if (favoris.length) html += `
      <p class="titre-groupe">Mes exercices favoris</p>
      <div class="carrousel" role="list" aria-label="Exercices favoris">${favoris.map((e) => `
        <button type="button" role="listitem" class="carte-carrousel carte-exo-favori" data-action="fiche" data-id="${esc(e.id)}">
          ${imgHtml(e, 'carrousel-image')}<b>${esc(e.nom)}</b></button>`).join('')}</div>`;
    return html;
  }

  /** Les exercices que tu fais le plus souvent */
  function exosFavoris() {
    const n = new Map();
    for (const x of M.seances()) for (const ex of x.exercices) n.set(ex.exId, (n.get(ex.exId) || 0) + 1);
    return [...n].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([id]) => M.exo(id)).filter(Boolean);
  }

  /** Carte « séance du jour » (aussi utilisée sur l'accueil) */
  function htmlCarteDuJour({ carrousel = false } = {}) {
    if (enCours) {
      return `<section class="carte carte-jour">
        <h2>Séance en cours</h2>
        <p class="gros-texte">${esc(enCours.nom)} · <span data-chrono>${M.duree((Date.now() - enCours.debut) / 1000, true)}</span></p>
        <button class="btn btn-principal btn-large" data-action="reprendre">Reprendre la séance</button></section>`;
    }
    const sdj = M.seanceDuJour();
    // Onglet Muscu : programmes favoris en haut, puis les séances qui défilent (un appui = c'est parti)
    if (carrousel && sdj?.programme?.seances?.length) {
      const p = sdj.programme;
      let serieC = '';
      if (typeof Recompenses !== 'undefined' && reglagesCoach().recompenses) {
        const se = Recompenses.semaines();
        serieC = `<p class="ligne-serie">Cette semaine : <b>${se.enCours.n} / ${se.enCours.objectif}</b> séance${se.enCours.objectif > 1 ? 's' : ''}${se.serie ? ` · ${se.serie} semaine${se.serie > 1 ? 's' : ''} de suite` : ''}</p>`;
      }
      const repos = p.mode === 'jours' && !sdj.seance;
      return `<section class="carte carte-jour carte-jour-carrousel"><h2>Mes séances</h2>
        ${htmlSelecteurProgrammes(p)}
        ${repos ? '<p class="aide">Aujourd’hui : repos prévu. Tu peux quand même lancer une séance.</p>' : ''}
        ${htmlCarrouselSeances(p)}
        ${serieC}
        <div class="ligne-boutons"><button class="btn" data-action="seance-libre">Séance libre</button></div></section>`;
    }
    let corps;
    if (!sdj) {
      corps = `<p>Pas encore de programme actif. Crée ton programme ou pars d'un modèle.</p>`;
    } else if (!sdj.seance) {
      corps = `<p class="gros-texte">Aujourd'hui : repos</p><p class="aide">Programme « ${esc(sdj.programme.nom)} ». Le repos fait partie de la progression.</p>`;
    } else {
      corps = `<p class="gros-texte">${esc(sdj.seance.nom)}</p>
        <p class="aide">${sdj.seance.exercices.length} exercices · ${esc(sdj.programme.nom)}</p>
        <button class="btn btn-principal btn-large btn-commencer" data-action="demarrer-jour">Commencer</button>`;
    }
    const autres = sdj?.programme?.seances?.length
      ? `<select class="choix-seance" data-action="demarrer-autre" aria-label="Choisir une autre séance">
          <option value="">Autre séance…</option>
          ${sdj.programme.seances.map((s) => `<option value="${esc(s.id)}">${esc(s.nom)}</option>`).join('')}</select>` : '';
    // Série de semaines (petite ligne, si les récompenses sont affichées)
    let serie = '';
    if (typeof Recompenses !== 'undefined' && reglagesCoach().recompenses) {
      const se = Recompenses.semaines();
      serie = `<p class="ligne-serie">Cette semaine : <b>${se.enCours.n} / ${se.enCours.objectif}</b> séance${se.enCours.objectif > 1 ? 's' : ''}${se.serie ? ` · ${se.serie} semaine${se.serie > 1 ? 's' : ''} de suite` : ''}</p>`;
    }
    return `<section class="carte carte-jour"><h2>Séance du jour</h2>${corps}${serie}
      <div class="ligne-boutons">${autres}<button class="btn" data-action="seance-libre">Séance libre</button></div></section>`;
  }

  /** Programmes : carrousel de cartes, puis « Nouveau » / « Modèle » */
  function htmlProgrammes() {
    const liste = M.programmes();
    const actif = M.reglages().programmeActif;
    return `
      ${liste.length ? `<div class="carrousel" role="list" aria-label="Mes programmes">${liste.map((p) => {
        const fav = progFavoris().includes(p.id);
        return `<div class="carte-prog-boite" role="listitem">
        <button type="button" class="carte-carrousel carte-prog ${p.id === actif ? 'actif' : ''}" data-action="editer-prog" data-id="${esc(p.id)}">
          <span class="pastille-actif ${p.id === actif ? '' : 'vide'}">Actif</span>
          <b>${esc(p.nom)}</b>
          <small>${p.seances.length} séance${p.seances.length > 1 ? 's' : ''} · ${p.mode === 'jours' ? 'jours fixes' : 'en rotation'}</small>
          <span class="carte-prog-seances">${p.seances.map((x) => esc(x.nom)).join(' · ')}</span>
        </button>
        <button type="button" class="btn-etoile-prog ${fav ? 'actif' : ''}" data-action="fav-prog" data-id="${esc(p.id)}" aria-pressed="${fav}" aria-label="${fav ? 'Retirer des favoris' : 'Mettre en favori'} : ${esc(p.nom)}">${fav ? '★' : '☆'}</button>
        </div>`;
      }).join('')}</div>`
        : '<p class="vide-liste">Aucun programme. Crée le tien ou pars d’un modèle.</p>'}
      ${listeIOS(`
        ${rangee('nouveau-prog', 'Nouveau programme', { classe: 'texte-accent', attr: 'data-action', media: icone('plusRond') })}
        ${rangee('modeles', 'Partir d’un modèle', { classe: 'texte-accent', attr: 'data-action', media: icone('liste') })}`)}`;
  }

  /* =================================================================
     2. BIBLIOTHÈQUE D'EXERCICES
     ================================================================= */

  function htmlBibliotheque() {
    return `
      <div class="recherche-ios">${icone('loupe')}<input type="search" id="recherche-exo" placeholder="Rechercher un exercice" value="${esc(rechercheExo)}" autocomplete="off" aria-label="Rechercher un exercice"></div>
      <div class="puces" id="puces-groupes">
        <button class="puce" data-action="filtre-groupe" data-v="" aria-pressed="${!filtreGroupe}">Tous</button>
        ${Object.entries(GROUPES).map(([k, v]) => `<button class="puce" data-action="filtre-groupe" data-v="${k}" aria-pressed="${filtreGroupe === k}">${v}</button>`).join('')}
      </div>
      ${listeIOS(`
        <li><label class="item-content" for="filtre-materiel"><div class="item-inner"><div class="item-title">Matériel</div>
          <div class="item-after"><select id="filtre-materiel" class="select-ligne">
            <option value="">Tout</option>
            ${Object.entries(MATERIELS).map(([k, v]) => `<option value="${k}" ${filtreMateriel === k ? 'selected' : ''}>${v}</option>`).join('')}
          </select></div></div></label></li>
        ${rangee('creer-exo', 'Créer mon exercice', { classe: 'texte-accent', attr: 'data-action', media: icone('crayon') })}`)}
      <div class="list list-strong inset list-dividers-ios liste-ios liste-exos-ios"><ul id="liste-exos"></ul></div>`;
  }

  /** Exercices filtrés par recherche / groupe / matériel */
  function exercicesFiltres(texte, groupe, materiel) {
    const mots = normaliser(texte).split(/\s+/).filter(Boolean);
    return M.tousExercices().filter((e) => {
      if (groupe && e.groupe !== groupe) return false;
      if (materiel && e.materiel !== materiel) return false;
      const t = normaliser(`${e.nom} ${GROUPES[e.groupe] || ''} ${MUSCLES[e.muscle] || ''} ${MATERIELS[e.materiel] || ''}`);
      return mots.every((m) => t.includes(m));
    });
  }

  /** Lignes d'exercices (liste iOS avec photo). action 'choisir' : pour la feuille de choix. */
  function htmlItemsExos(liste, action = 'fiche') {
    return liste.map((e) => `
      <li><a class="item-link item-content" role="button" tabindex="0" ${action === 'choisir' ? `data-valeur="${esc(e.id)}"` : `data-action="${action}" data-id="${esc(e.id)}"`}>
        <div class="item-media">${imgHtml(e)}</div>
        <div class="item-inner"><div class="item-title">${esc(e.nom)}${e.id.startsWith('x_') ? ' <span class="etiquette-badge">Perso</span>' : ''}
          <div class="item-footer">${esc(MUSCLES[e.muscle] || '')} · ${esc(MATERIELS[e.materiel] || '')}</div></div></div>
      </a></li>`).join('') || '<li class="item-content"><div class="item-inner"><div class="item-title vide-liste">Aucun exercice trouvé.</div></div></li>';
  }

  function remplirListeExos() {
    const l = $('#liste-exos');
    if (l) l.innerHTML = htmlItemsExos(exercicesFiltres(rechercheExo, filtreGroupe, filtreMateriel));
  }

  /** Feuille de choix d'un exercice (recherche + groupes musculaires) → Promise<id|null> */
  async function choisirExercice(titre = 'Choisir un exercice', groupeInitial = '') {
    let groupe = groupeInitial;
    const promesse = ouvrirModale(`
      <div class="feuille-barre">
        <button type="button" class="btn-barre" data-valeur="">Annuler</button>
        <h2>${esc(titre)}</h2>
        <span></span>
      </div>
      <div class="recherche-collante">
        <div class="recherche-ios">${icone('loupe')}<input type="search" id="choix-exo-recherche" placeholder="Rechercher (ex. squat, curl)" autocomplete="off" aria-label="Rechercher un exercice"></div>
        <div class="puces" id="choix-exo-groupes">
          <button type="button" class="puce" data-g="" aria-pressed="${!groupe}">Tous</button>
          ${Object.entries(GROUPES).map(([k, v]) => `<button type="button" class="puce" data-g="${k}" aria-pressed="${groupe === k}">${v}</button>`).join('')}
        </div>
      </div>
      <div class="list list-strong inset list-dividers-ios liste-ios liste-exos-ios"><ul id="choix-exo-liste"></ul></div>`, 'modale-pleine');
    const remplir = () => {
      $('#choix-exo-liste').innerHTML = htmlItemsExos(exercicesFiltres($('#choix-exo-recherche').value, groupe, ''), 'choisir');
    };
    $('#choix-exo-recherche').addEventListener('input', remplir);
    $('#choix-exo-groupes').addEventListener('click', (e) => {
      const b = e.target.closest('[data-g]');
      if (!b) return;
      groupe = b.dataset.g;
      $$('#choix-exo-groupes .puce').forEach((x) => x.setAttribute('aria-pressed', x === b));
      IOS.haptique('selection');
      remplir();
    });
    remplir();
    return (await promesse) || null;
  }

  /** Fiche d'un exercice : grande photo en haut (départ / arrivée), muscles, consignes, historique */
  async function fiche(id) {
    const e = M.exo(id);
    if (!e) return;
    const hist = M.historique(id);
    const rec = M.meilleurs(hist);
    const perso = id.startsWith('x_');
    const images = e.photo ? [e.photo] : (e.images || []);
    const promesse = ouvrirModale(`
      <div class="feuille-barre"><span></span><span></span><button type="button" class="btn-barre gras" data-valeur="">OK</button></div>
      ${images.length ? `
        <div class="fiche-images">
          <div class="fiche-images-rail">${images.map((src, i) => `
            <figure><img src="${esc(src)}" alt="${images.length > 1 ? (i ? 'Position d’arrivée' : 'Position de départ') : esc(e.nom)}">
              ${images.length > 1 ? `<figcaption>${i ? 'Arrivée' : 'Départ'}</figcaption>` : ''}</figure>`).join('')}</div>
          ${images.length > 1 ? `<div class="fiche-points" aria-hidden="true">${images.map((_, i) => `<i class="${i ? '' : 'actif'}"></i>`).join('')}</div>` : ''}
        </div>` : ''}
      <h2 class="fiche-titre">${esc(e.nom)}</h2>
      <p class="fiche-sous-titre">${esc(GROUPES[e.groupe] || '')} · ${esc(MATERIELS[e.materiel] || '')}${perso ? ' · mon exercice' : ''}</p>
      <div class="fiche-muscles">
        <div class="corps-mini">${Corps.svg({ couleurs: Corps.couleursExercice(e) })}</div>
        ${listeIOS(`
          ${info('<span class="pastille-muscle principal"></span>Principal', esc(MUSCLES[e.muscle] || ''))}
          ${e.secondaires?.length ? info('<span class="pastille-muscle secondaire"></span>Aussi', e.secondaires.map((m) => esc(MUSCLES[m] || m)).join(', ')) : ''}
          ${info('Type', esc(TYPES_EXO[e.type] || ''))}
          ${e.type === 'poids' ? info('Palier', `+${fmt(M.pas(e))} kg`) : ''}`)}
      </div>
      ${e.consignes?.length ? `<p class="titre-groupe">Bien le faire</p>${listeIOS(e.consignes.map((c, i) => `
        <li class="item-content"><div class="item-media"><span class="numero">${i + 1}</span></div><div class="item-inner"><div class="item-title">${esc(c)}</div></div></li>`).join(''))}` : ''}
      ${e.erreurs?.length ? `<p class="titre-groupe">Erreurs à éviter</p>${listeIOS(e.erreurs.map((c) => `
        <li class="item-content"><div class="item-media"><span class="numero numero-alerte">!</span></div><div class="item-inner"><div class="item-title">${esc(c)}</div></div></li>`).join(''))}` : ''}
      <p class="titre-groupe">Mon historique</p>
      ${hist.length ? listeIOS(`
        ${e.type === 'poids' ? info('Record', `<b>${fmt(rec.kgMax)} kg × ${rec.kgMaxReps}</b>`) + info('1RM estimé', `<b>${fmt(rec.e1rm)} kg</b>`) : ''}
        ${hist.slice(0, 6).map(({ seance, ex }) => `<li class="item-content"><div class="item-inner"><div class="item-title">${new Date(seance.debut).toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' })}
          <div class="item-footer">${M.seriesTravail(ex).map((x) => esc(M.texteSerie(x, e.type))).join(' · ')}</div></div></div></li>`).join('')}`)
        : '<p class="pied-liste pied-seul">Tu n’as pas encore fait cet exercice.</p>'}
      ${listeIOS(`
        ${enCours ? rangee('ajouter-seance', 'Ajouter à ma séance en cours', { classe: 'texte-accent gras', lien: false, media: icone('plusRond') }) : ''}
        ${perso ? rangee('modifier', 'Modifier mon exercice', { classe: 'texte-accent' }) + rangee('supprimer', 'Supprimer cet exercice', { classe: 'texte-danger', lien: false }) : ''}`)}`, 'modale-pleine');

    // Petits points sous les photos : suivent le défilement
    const rail = [...$$('.fiche-images-rail')].pop();
    if (rail && images.length > 1) {
      rail.addEventListener('scroll', () => {
        const i = Math.round(rail.scrollLeft / rail.clientWidth);
        rail.parentNode.querySelectorAll('.fiche-points i').forEach((p, j) => p.classList.toggle('actif', j === i));
      }, { passive: true });
    }

    const action = await promesse;
    if (action === 'ajouter-seance') { ajouterExerciceSeance(id); allerA('ecran-muscu'); }
    if (action === 'modifier') apresFeuille(() => editerExoPerso(e));
    if (action === 'supprimer') {
      const ok = await confirmer(`Supprimer « ${esc(e.nom)} » ?`, 'Ton historique sur cet exercice restera dans tes séances passées.', 'Supprimer');
      if (ok) { Base.supprimer('exercices', id); afficher(); toast('Exercice supprimé'); }
    }
  }

  /** Réduit une photo de la galerie (max 480 px, WebP ou JPEG) → dataURL */
  function reduirePhoto(fichier, max = 480) {
    return new Promise((ok, ko) => {
      const img = new Image();
      img.onload = () => {
        const r = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.round(img.width * r); c.height = Math.round(img.height * r);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(img.src);
        let url = c.toDataURL('image/webp', 0.75);
        if (!url.startsWith('data:image/webp')) url = c.toDataURL('image/jpeg', 0.8); // vieux Safari
        ok(url);
      };
      img.onerror = () => ko(new Error('Image illisible'));
      img.src = URL.createObjectURL(fichier);
    });
  }

  /** Création / modification d'un exercice perso */
  async function editerExoPerso(e = null) {
    const x = e ? { ...e } : { id: 'x_' + Date.now().toString(36), nom: '', groupe: 'pectoraux', muscle: 'pectoraux', secondaires: [], materiel: 'halteres', type: 'poids', consignes: [], erreurs: [], echauffement: false, photo: '' };
    const options = (obj, v) => Object.entries(obj).map(([k, n]) => `<option value="${k}" ${k === v ? 'selected' : ''}>${n}</option>`).join('');
    const promesse = ouvrirModale(`
      <form class="fiche" id="form-exo" novalidate>
        <h2>${e ? 'Modifier mon exercice' : 'Créer mon exercice'}</h2>
        <label>Nom *<input name="nom" value="${esc(x.nom)}" required maxlength="60" autocomplete="off"></label>
        <div class="grille-fiche">
          <label>Groupe<select name="groupe">${options(GROUPES, x.groupe)}</select></label>
          <label>Muscle principal<select name="muscle">${options(MUSCLES, x.muscle)}</select></label>
          <label>Matériel<select name="materiel">${options(MATERIELS, x.materiel)}</select></label>
          <label>Type<select name="type">${options(TYPES_EXO, x.type)}</select></label>
          <label>Pas de charge (kg)<input name="pas" type="text" inputmode="decimal" step="any" min="0" value="${x.pas ?? ''}" placeholder="auto"></label>
        </div>
        <fieldset><legend>Muscles secondaires</legend><div class="puces puces-multi">
          ${Object.entries(MUSCLES).map(([k, n]) => `<label class="puce"><input type="checkbox" name="sec" value="${k}" ${x.secondaires.includes(k) ? 'checked' : ''}>${n}</label>`).join('')}
        </div></fieldset>
        <label class="ligne-case"><input type="checkbox" name="echauffement" ${x.echauffement ? 'checked' : ''}> Ajouter l'échauffement automatique</label>
        <label>Consignes (une par ligne)<textarea name="consignes" rows="3">${esc(x.consignes.join('\n'))}</textarea></label>
        <label>Erreurs à éviter (une par ligne)<textarea name="erreurs" rows="2">${esc(x.erreurs.join('\n'))}</textarea></label>
        <label>Photo (depuis la galerie)<input type="file" name="photo" accept="image/*"></label>
        <div id="apercu-photo">${x.photo ? `<img class="apercu" src="${esc(x.photo)}" alt="">` : ''}</div>
        <p class="erreur" id="erreur-exo"></p>
        <div class="boutons-fiche">
          <button type="button" class="btn btn-lien" data-valeur="">Annuler</button>
          <button type="submit" class="btn btn-principal">Enregistrer</button>
        </div>
      </form>`, 'modale-pleine');
    const f = $('#form-exo');
    f.elements.photo.addEventListener('change', async (ev) => {
      const fichier = ev.target.files[0];
      if (!fichier) return;
      try { x.photo = await reduirePhoto(fichier); $('#apercu-photo').innerHTML = `<img class="apercu" src="${x.photo}" alt="">`; }
      catch { $('#erreur-exo').textContent = 'Impossible de lire cette image.'; }
    });
    f.addEventListener('submit', (ev) => {
      ev.preventDefault();
      const nom = f.elements.nom.value.trim();
      if (!nom) { $('#erreur-exo').textContent = 'Le nom est obligatoire.'; return; }
      Object.assign(x, {
        nom, groupe: f.elements.groupe.value, muscle: f.elements.muscle.value, materiel: f.elements.materiel.value,
        type: f.elements.type.value, pas: lireNombre(f.elements.pas.value) || null,
        secondaires: [...f.querySelectorAll('input[name=sec]:checked')].map((c) => c.value).filter((m) => m !== f.elements.muscle.value),
        echauffement: f.elements.echauffement.checked,
        consignes: f.elements.consignes.value.split('\n').map((s) => s.trim()).filter(Boolean),
        erreurs: f.elements.erreurs.value.split('\n').map((s) => s.trim()).filter(Boolean),
        images: []
      });
      fermerModale('ok');
    });
    if ((await promesse) === 'ok') {
      Base.mettre('exercices', x);
      sousOnglet = 'exercices';
      afficher();
      toast(`« ${x.nom} » enregistré`);
    }
  }

  /* =================================================================
     3. ÉDITEUR DE PROGRAMME
     ================================================================= */

  const progEdite = () => Base.get('programmes', progEditeId);
  const sauverProg = (p) => Base.mettre('programmes', p);

  async function nouveauProgramme() {
    const nom = await demanderTexte('Nom du programme', 'ex. Mon split 4 jours', '');
    if (!nom) return;
    const p = { id: 'g_' + Date.now().toString(36), nom, mode: 'jours', cree: Date.now(), seances: [{ id: M.uid(), nom: 'Séance A', jours: [1], exercices: [] }] };
    await sauverProg(p);
    if (!M.reglages().programmeActif) definirActif(p.id);
    ouvrirEditeur(p.id);
  }

  async function choisirModele() {
    const modeles = M.modeles();
    const choix = await ouvrirModale(`
      <div class="feuille-barre">
        <button type="button" class="btn-barre" data-valeur="">Annuler</button>
        <h2>Programmes modèles</h2>
        <span></span>
      </div>
      <p class="pied-liste pied-seul">Une copie est créée : tu pourras tout modifier.</p>
      ${listeIOS(modeles.map((m, i) => `<li><a class="item-link item-content" role="button" tabindex="0" data-valeur="${i}">
        <div class="item-inner"><div class="item-title">${esc(m.nom)}<div class="item-footer">${esc(m.description)}</div></div></div></a></li>`).join(''))}`);
    if (choix === null || choix === '' || choix === undefined) return;
    const m = modeles[+choix];
    const p = { id: 'g_' + Date.now().toString(36), nom: m.nom, mode: m.mode, cree: Date.now(), seances: m.seances.map((x) => ({ ...x, id: M.uid() })) };
    await sauverProg(p);
    const actif = M.programmeActif();
    if (!actif || await confirmer('En faire ton programme actif ?', `« ${esc(p.nom)} » servira pour la séance du jour.`, 'Oui', false)) definirActif(p.id);
    ouvrirEditeur(p.id);
    toast('Programme copié ✓');
  }

  function definirActif(id) {
    const r = M.reglages(); r.programmeActif = id; M.enregistrerReglages(r);
  }

  function ouvrirEditeur(id) {
    progEditeId = id; vue = 'programme';
    afficher(); hautDePage();
  }

  function afficherEditeur() {
    const p = progEdite();
    const actif = M.reglages().programmeActif === p.id;
    contenu().innerHTML = `
      <button type="button" class="btn-barre btn-retour" data-action="retour">${icone('retour')}Programmes</button>
      ${listeIOS(`
        <li class="item-content"><div class="item-inner"><div class="item-title">Nom</div>
          <div class="item-after"><input id="prog-nom" class="input-ligne" data-action="prog-nom" value="${esc(p.nom)}" maxlength="50" aria-label="Nom du programme"></div></div></li>
        ${p.mode === 'rotation' ? `<li class="item-content"><div class="item-inner"><div class="item-title">Séances par semaine</div>
          <div class="item-after"><input type="text" inputmode="numeric" min="1" max="14" class="input-ligne input-court" data-action="prog-freq" value="${p.joursParSemaine || p.seances.length}" aria-label="Séances prévues par semaine"></div></div></li>` : ''}
        ${bascule('data-action="prog-actif"', 'Programme actif', actif, actif ? 'disabled' : '')}
        ${bascule('data-action="prog-favori"', '★ Favori (en haut de l’onglet)', progFavoris().includes(p.id))}`)}
      <p class="pied-liste">${actif ? 'Ce programme donne ta séance du jour.' : 'Active-le pour qu’il donne ta séance du jour.'}</p>
      <p class="titre-groupe">Organisation</p>
      <div class="segment" role="radiogroup" aria-label="Organisation">
        <button role="radio" data-action="prog-mode" data-v="jours" aria-checked="${p.mode === 'jours'}">Jours fixes</button>
        <button role="radio" data-action="prog-mode" data-v="rotation" aria-checked="${p.mode === 'rotation'}">En rotation</button>
      </div>
      <p class="pied-liste pied-sous-segment">${p.mode === 'jours' ? 'Chaque séance a ses jours de la semaine.' : 'Les séances s’enchaînent dans l’ordre, quel que soit le jour.'}</p>
      ${p.seances.map((x, si) => htmlSeanceProg(p, x, si)).join('')}
      ${listeIOS(`
        <li class="ligne-ajout">${rangee('ajout-seance-prog', 'Ajouter une séance', { attr: 'data-action', lien: false, media: icone('plusRond') }).slice(4, -5)}</li>
        ${rangee('dupliquer-prog', 'Dupliquer ce programme', { classe: 'texte-accent', attr: 'data-action', lien: false })}
        ${rangee('supprimer-prog', 'Supprimer ce programme', { classe: 'texte-danger', attr: 'data-action', lien: false })}`)}`;
  }

  /** Une séance du programme : nom, jours, exercices (glisser = dupliquer / retirer, appui long = menu) */
  function htmlSeanceProg(p, x, si) {
    return `<section class="seance-prog" data-si="${si}">
      ${listeIOS(`
        <li class="item-content seance-prog-tete"><div class="item-inner">
          <input class="input-titre" data-action="seance-nom" value="${esc(x.nom)}" maxlength="40" aria-label="Nom de la séance">
          <button type="button" class="btn-rond" data-action="seance-menu" aria-label="Options de la séance">${icone('points')}</button>
        </div></li>
        ${p.mode === 'jours' ? `<li class="item-content"><div class="item-inner"><div class="jours">${JOURS.map((j, i) => `<button type="button" class="jour" data-action="seance-jour" data-j="${i + 1}" aria-pressed="${(x.jours || []).includes(i + 1)}" aria-label="${JOURS_LONGS[i]}">${j}</button>`).join('')}</div></div></li>` : ''}
        ${x.exercices.map((ex, xi) => htmlExoProg(ex, xi)).join('')}
        <li class="ligne-ajout">${rangee('exo-prog-ajouter', 'Ajouter un exercice', { attr: 'data-action', lien: false, media: icone('plusRond') }).slice(4, -5)}</li>
        ${x.exercices.length ? rangee('seance-demarrer', 'Démarrer cette séance', { classe: 'texte-accent gras', attr: 'data-action', lien: false, media: icone('lecture') }) : ''}`)}
    </section>`;
  }

  function htmlExoProg(x, xi) {
    const e = M.exo(x.exId);
    const details = [`${x.series} × ${esc(x.reps)}`, x.poids ? `${fmt(x.poids)} kg` : '', `repos ${fmtRepos(x.repos)}`,
      x.echauffement ? 'échauff.' : '', x.lieSuivant ? 'superset avec le suivant' : '', x.note ? esc(x.note) : ''].filter(Boolean).join(' · ');
    return `<li class="swipeout exo-prog-ligne ${x.lieSuivant ? 'superset' : ''}" data-xi="${xi}">
      <div class="swipeout-content"><a class="item-link item-content" role="button" tabindex="0" data-action="exo-prog-modifier">
        <div class="item-media">${imgHtml(e)}</div>
        <div class="item-inner"><div class="item-title">${esc(nomExo(x.exId))}<div class="item-footer">${details}</div></div></div>
      </a></div>
      <div class="swipeout-actions-right">
        <a data-action="exo-prog-dupliquer">Dupliquer</a>
        <a data-action="exo-prog-retirer">Retirer</a>
      </div>
    </li>`;
  }

  /** Feuille de réglage d'un exercice dans un programme */
  async function editerExoProg(x, dernier, premier) {
    const e = M.exo(x.exId);
    const champ = (titre, html) => info(titre, html);
    const options = [
      e?.type === 'poids' ? bascule('name="echauffement"', 'Échauffement automatique', x.echauffement) : '',
      dernier ? '' : bascule('name="lieSuivant"', 'Superset avec le suivant', x.lieSuivant)
    ].join('');
    const promesse = ouvrirModale(`
      <form id="form-exo-prog" novalidate>
        <div class="feuille-barre">
          <button type="button" class="btn-barre" data-valeur="">Annuler</button>
          <h2>${esc(nomExo(x.exId))}</h2>
          <button type="submit" class="btn-barre gras">OK</button>
        </div>
        ${listeIOS(`
          ${champ('Séries', `<div class="pas-a-pas"><button type="button" data-pas="-1" aria-label="Une série de moins">−</button><input name="series" type="text" inputmode="numeric" min="1" max="20" value="${x.series}" aria-label="Séries"><button type="button" data-pas="1" aria-label="Une série de plus">+</button></div>`)}
          ${champ('Reps visées', `<input class="input-ligne input-court" name="reps" type="text" inputmode="text" value="${esc(x.reps)}" placeholder="8-12" maxlength="9" aria-label="Reps visées">`)}
          ${champ('Poids visé', `<input class="input-ligne input-court" name="poids" type="text" inputmode="decimal" step="any" min="0" value="${x.poids ?? ''}" placeholder="—" aria-label="Poids visé en kg"><span class="unite">kg</span>`)}
          ${champ('Repos', `<select name="repos" class="select-ligne" aria-label="Repos entre les séries">${valeursRepos(x.repos).map((r) => `<option value="${r}" ${r === x.repos ? 'selected' : ''}>${fmtRepos(r)}</option>`).join('')}</select>`)}
          ${champ('Note', `<input class="input-ligne" name="note" type="text" value="${esc(x.note || '')}" maxlength="80" placeholder="prise serrée…" aria-label="Note">`)}`)}
        ${listeIOS(options)}
        ${dernier ? '' : '<p class="pied-liste">Superset : pas de repos entre cet exercice et le suivant.</p>'}
        ${listeIOS(`
          ${premier ? '' : rangee('haut', 'Monter', { lien: false, media: icone('haut') })}
          ${dernier ? '' : rangee('bas', 'Descendre', { lien: false, media: icone('bas') })}
          ${rangee('remplacer', 'Remplacer l’exercice', { media: icone('echange') })}
          ${rangee('retirer', 'Retirer de la séance', { classe: 'texte-danger', lien: false, media: icone('corbeille') })}`)}
      </form>`);
    const f = $('#form-exo-prog');
    f.addEventListener('click', (ev) => {
      const b = ev.target.closest('[data-pas]');
      if (!b) return;
      f.elements.series.value = Math.max(1, Math.min(20, (parseInt(f.elements.series.value, 10) || 3) + Number(b.dataset.pas)));
      IOS.haptique('selection');
    });
    f.addEventListener('submit', (ev) => {
      ev.preventDefault();
      const c = f.elements;
      x.series = Math.max(1, Math.min(20, parseInt(c.series.value, 10) || 3));
      x.reps = (c.reps.value.trim() || '10').replace(/\s/g, '');
      x.poids = lireNombre(c.poids.value);
      x.repos = parseInt(c.repos.value, 10);
      x.note = c.note.value.trim();
      if (c.echauffement) x.echauffement = c.echauffement.checked;
      x.lieSuivant = c.lieSuivant ? c.lieSuivant.checked : false;
      fermerModale('ok');
    });
    return promesse;
  }

  async function actionEditeur(action, cible) {
    const p = progEdite();
    if (!p) return;
    const elS = cible.closest('[data-si]');
    const s = elS ? p.seances[+elS.dataset.si] : null;
    const elX = cible.closest('[data-xi]');
    const xi = elX ? +elX.dataset.xi : -1;
    const echanger = (liste, a, b) => { [liste[a], liste[b]] = [liste[b], liste[a]]; };

    switch (action) {
      case 'retour': vue = 'liste'; afficher(); hautDePage(); return;
      case 'prog-mode': if (p.mode === cible.dataset.v) return; p.mode = cible.dataset.v; IOS.haptique('selection'); break;
      case 'seance-jour': {
        const j = +cible.dataset.j;
        s.jours = (s.jours || []).includes(j) ? s.jours.filter((x) => x !== j) : [...(s.jours || []), j].sort();
        IOS.haptique('selection');
        break;
      }
      case 'ajout-seance-prog': {
        const lettre = String.fromCharCode(65 + p.seances.length);
        p.seances.push({ id: M.uid(), nom: `Séance ${lettre}`, jours: [], exercices: [] });
        break;
      }
      case 'seance-menu': {
        const si = p.seances.indexOf(s);
        const c = await IOS.menuContextuel(cible.closest('li'), [
          si > 0 && { id: 'haut', texte: 'Monter', icone: IOS.ICONES.haut },
          si < p.seances.length - 1 && { id: 'bas', texte: 'Descendre', icone: IOS.ICONES.bas },
          { id: 'dupliquer', texte: 'Dupliquer la séance', icone: IOS.ICONES.copie },
          { id: 'supprimer', texte: 'Supprimer la séance', icone: IOS.ICONES.corbeille, danger: true }
        ].filter(Boolean));
        if (c === 'haut') echanger(p.seances, si - 1, si);
        else if (c === 'bas') echanger(p.seances, si + 1, si);
        else if (c === 'dupliquer') {
          const copie = JSON.parse(JSON.stringify(s));
          copie.id = M.uid(); copie.nom = `${s.nom} (copie)`; copie.exercices.forEach((x) => { x.uid = M.uid(); });
          p.seances.splice(si + 1, 0, copie);
        } else if (c === 'supprimer') {
          if (!(await confirmer(`Supprimer « ${esc(s.nom)} » ?`, 'Les séances déjà faites restent dans ton historique.', 'Supprimer'))) return;
          p.seances.splice(si, 1);
        } else return;
        break;
      }
      case 'exo-prog-ajouter': {
        const id = await choisirExercice(`Ajouter à « ${s.nom} »`);
        if (!id) return;
        const e = M.exo(id);
        s.exercices.push({ uid: M.uid(), exId: id, series: 3, reps: e.type === 'duree' ? '30-45' : '8-12', poids: null, repos: e.materiel === 'barre' ? 150 : 90, note: '', echauffement: !!e.echauffement, lieSuivant: false });
        break;
      }
      case 'exo-prog-haut': if (xi > 0) echanger(s.exercices, xi - 1, xi); break;
      case 'exo-prog-bas': if (xi < s.exercices.length - 1) echanger(s.exercices, xi + 1, xi); break;
      case 'exo-prog-dupliquer': {
        s.exercices.splice(xi + 1, 0, { ...JSON.parse(JSON.stringify(s.exercices[xi])), uid: M.uid() });
        IOS.haptique('leger');
        break;
      }
      case 'exo-prog-retirer': {
        s.exercices.splice(xi, 1);
        await sauverProg(p);
        IOS.haptique('leger');
        if (IOS.app && elX) IOS.app.swipeout.delete(elX, afficher); else afficher();
        return;
      }
      case 'exo-prog-remplacer': {
        const x = s.exercices[xi];
        const id = await choisirExercice('Remplacer par…', M.exo(x.exId)?.groupe || '');
        if (!id) return;
        x.exId = id; x.echauffement = !!M.exo(id)?.echauffement;
        break;
      }
      case 'exo-prog-modifier': {
        const x = s.exercices[xi];
        const r = await editerExoProg(x, xi === s.exercices.length - 1, xi === 0);
        if (r === 'retirer') s.exercices.splice(xi, 1);
        else if (r === 'haut' && xi > 0) echanger(s.exercices, xi - 1, xi);
        else if (r === 'bas' && xi < s.exercices.length - 1) echanger(s.exercices, xi + 1, xi);
        else if (r === 'remplacer') {
          await new Promise((ok) => apresFeuille(ok));
          return actionEditeur('exo-prog-remplacer', cible);
        } else if (r !== 'ok') return;
        break;
      }
      case 'seance-demarrer': demarrerSeance(p, s); return;
      case 'dupliquer-prog': {
        const copie = JSON.parse(JSON.stringify(p));
        copie.id = 'g_' + Date.now().toString(36); copie.nom = `${p.nom} (copie)`; copie.cree = Date.now();
        copie.seances.forEach((x) => { x.id = M.uid(); x.exercices.forEach((y) => { y.uid = M.uid(); }); });
        await sauverProg(copie);
        toast('Programme dupliqué');
        ouvrirEditeur(copie.id);
        return;
      }
      case 'supprimer-prog': {
        if (!(await confirmer(`Supprimer « ${esc(p.nom)} » ?`, 'Tes séances déjà faites restent dans l\'historique.', 'Supprimer'))) return;
        Base.supprimer('programmes', p.id);
        if (M.reglages().programmeActif === p.id) definirActif(M.programmes()[0]?.id || null);
        vue = 'liste'; afficher();
        return;
      }
      default: return;
    }
    await sauverProg(p);
    afficher();
  }

  /* =================================================================
     4. SÉANCE EN COURS
     ================================================================= */

  /** Prépare un exercice de séance avec ses séries préremplies */
  function construireExercice(exId, cible = {}) {
    const e = M.exo(exId);
    const derniere = M.historique(exId)[0];
    const prec = derniere ? M.seriesTravail(derniere.ex) : [];
    const nb = cible.series || prec.length || 3;
    const series = [];
    for (let i = 0; i < nb; i++) {
      const p = prec[i] || prec[prec.length - 1];
      series.push({
        type: 'N', fait: false, rpe: null,
        prec: prec[i] ? M.texteSerie(prec[i], e?.type) : '—',
        kg: p?.kg ?? cible.poids ?? '',
        reps: p?.reps ?? M.repsBas(cible.reps),
        sec: p?.sec ?? (e?.type === 'duree' ? M.repsBas(cible.reps) || 30 : ''),
        km: p?.km ?? '', min: p?.min ?? ''
      });
    }
    const ex = {
      uid: M.uid(), exId, repos: cible.repos || (e?.materiel === 'barre' ? 150 : 90), reps: cible.reps || '',
      note: cible.note || '', lieSuivant: !!cible.lieSuivant,
      echauffement: cible.echauffement ?? !!e?.echauffement, series
    };
    // Conseil du coach (js/coach.js) : valeurs préremplies EN SURBRILLANCE,
    // à garder d'un appui (✓ OK) ou à remettre « comme la dernière fois ».
    const conseil = typeof Coach !== 'undefined' ? Coach.suggestion(exId, cible.reps) : null;
    if (conseil) {
      ex.coach = { texte: conseil.texte, message: conseil.message, type: conseil.type, precedent: series.map((s) => ({ kg: s.kg, reps: s.reps })) };
      series.forEach((s, i) => {
        if (conseil.kg != null && (conseil.kg || e?.type === 'poids')) s.kg = conseil.kg;
        s.reps = conseil.cibles[i] ?? conseil.cibles[conseil.cibles.length - 1];
        s.suggere = true;
      });
    }
    regenererEchauffement(ex);
    return ex;
  }

  /** (Re)calcule les séries d'échauffement d'après la 1re série de travail */
  function regenererEchauffement(ex) {
    const e = M.exo(ex.exId);
    if (ex.series.some((s) => s.type === 'E' && s.fait)) return;   // déjà commencé : on ne touche à rien
    ex.series = ex.series.filter((s) => s.type !== 'E');
    if (!ex.echauffement || e?.type !== 'poids') return;
    const premiere = ex.series.find((s) => s.type !== 'E');
    const chauffe = M.echauffement(premiere?.kg, e).map((w) => ({ type: 'E', fait: false, rpe: null, prec: '', kg: w.kg, reps: w.reps, sec: '', km: '', min: '' }));
    ex.series = [...chauffe, ...ex.series];
  }

  /** Démarre une séance (du programme, ou libre ; exIds = exercices de départ d'une séance libre) */
  async function demarrerSeance(programme = null, seance = null, exIds = null) {
    if (enCours) {
      const c = await ouvrirModale(`<h2>Une séance est déjà en cours</h2><p>« ${esc(enCours.nom)} » n'est pas terminée.</p>
        <div class="pile-boutons"><button class="btn btn-principal btn-large" data-valeur="reprendre">Reprendre cette séance</button>
        <button class="btn btn-large btn-danger" data-valeur="abandonner">Abandonner et commencer la nouvelle</button>
        <button class="btn btn-lien" data-valeur="">Annuler</button></div>`, 'modale-petite');
      if (c === 'reprendre') { ouvrirSeance(); return; }
      if (c !== 'abandonner') return;
    }
    enCours = {
      id: 's_' + Date.now().toString(36), debut: Date.now(), fin: null,
      programmeId: programme?.id || null, seanceId: seance?.id || null,
      nom: seance ? seance.nom : 'Séance libre', note: '', minuteur: null,
      exercices: seance ? seance.exercices.map((x) => construireExercice(x.exId, x))
        : (exIds || []).map((id) => construireExercice(id))
    };
    sauverEnCours(true);
    ouvrirSeance();
    if (!seance && !exIds?.length) choisirEtAjouterExercice();
  }

  function ouvrirSeance() {
    vue = 'seance';
    allerA('ecran-muscu');
    activerEcranAllume();
  }

  let minuteurSauvegarde = null;
  function sauverEnCours(immediat = false) {
    clearTimeout(minuteurSauvegarde);
    const ecrire = () => { if (enCours) Base.mettre('etat', { ...enCours, id: CLE_EN_COURS, seanceId_: enCours.id }); };
    if (immediat) ecrire(); else minuteurSauvegarde = setTimeout(ecrire, 400);
  }

  /** Libellés des 2 colonnes de saisie selon le type d'exercice */
  function colonnes(type) {
    if (type === 'duree') return [['kg', 'Kg'], ['sec', 'Sec']];
    if (type === 'distance') return [['km', 'Km'], ['min', 'Min']];
    if (type === 'pdc') return [['kg', 'Lest'], ['reps', 'Reps']];
    return [['kg', 'Kg'], ['reps', 'Reps']];
  }

  function htmlDisques(kg) {
    const d = M.disques(kg);
    if (!d) return '';
    const txt = d.parCote.length ? d.parCote.map((x) => fmt(x, 2)).join(' + ') : 'barre seule';
    return `<div class="disques">🏋️ ${txt}${d.parCote.length ? ' / côté' : ''}${d.reste > 0 ? ` <span class="alerte-txt">(≈ ${fmt(d.reste * 2, 2)} kg impossibles)</span>` : ''}</div>`;
  }

  /** Une série : glisser à gauche = dupliquer / supprimer ; appui long = menu */
  function htmlSerie(ex, s, i, e) {
    const cols = colonnes(e?.type);
    const n = ex.series.slice(0, i + 1).filter((x) => x.type !== 'E').length;
    const libelle = s.type === 'E' ? 'É' : s.type === 'D' ? 'D' : s.type === 'F' ? 'F' : n;
    return `<div class="serie-bloc swipeout" data-i="${i}">
      <div class="swipeout-content">
        <div class="serie ${s.fait ? 'faite' : ''} type-${s.type}" data-i="${i}">
          <button type="button" class="serie-num" data-action="serie-menu" aria-label="Série ${libelle}, modifier">${libelle}${s.rpe ? `<small>@${fmt(s.rpe)}</small>` : ''}</button>
          <span class="serie-prec">${esc(s.type === 'E' ? 'échauff.' : s.prec || '—')}</span>
          ${cols.map(([champ]) => `<input type="text" inputmode="decimal" step="any" min="0" data-champ="${champ}" value="${s[champ] ?? ''}" aria-label="${champ}" class="${s.suggere && !s.fait ? 'suggere' : ''}">`).join('')}
          <button type="button" class="serie-ok" data-action="cocher" aria-label="Valider la série" aria-pressed="${s.fait}">${icone('coche')}</button>
          ${e?.materiel === 'barre' && e.type === 'poids' ? `<div class="serie-disques">${htmlDisques(s.kg)}</div>` : ''}
        </div>
      </div>
      <div class="swipeout-actions-right">
        <a data-action="serie-dupliquer">Dupliquer</a>
        <a data-action="serie-supprimer">Supprimer</a>
      </div>
    </div>`;
  }

  function htmlExerciceSeance(ex, xi) {
    const e = M.exo(ex.exId);
    const cols = colonnes(e?.type);
    return `<section class="carte exo-seance ${ex.lieSuivant ? 'superset' : ''}" data-ex="${esc(ex.uid)}">
      <div class="exo-seance-tete">
        <button type="button" class="exo-seance-nom" data-action="exo-fiche">${imgHtml(e)}<span><b>${esc(nomExo(ex.exId))}</b>
          <small>${ex.reps ? `Objectif ${esc(ex.reps)} reps · ` : ''}repos ${fmtRepos(ex.repos)}${ex.lieSuivant ? ' · superset' : ''}</small></span></button>
        <button type="button" class="btn-rond" data-action="exo-menu" aria-label="Options de l'exercice">${icone('points')}</button>
      </div>
      ${ex.note ? `<p class="aide note-exo">${esc(ex.note)}</p>` : ''}
      ${ex.coach && !ex.coach.ferme ? `<div class="conseil-coach">
        <button class="conseil-texte" data-action="coach-detail" aria-label="Pourquoi ce conseil ?">${Recompenses.dessin(ex.coach.type === 'augmenter' ? 'fiere' : 'motivante', 36)}<span><b>Conseil :</b> ${esc(ex.coach.texte)}</span></button>
        <div class="conseil-boutons"><button class="btn btn-principal" data-action="coach-ok">OK</button>
          <button class="btn btn-lien" data-action="coach-annuler">Comme la dernière fois</button></div>
      </div>` : ''}
      <div class="series">
        <div class="serie serie-entete" aria-hidden="true"><span>Série</span><span>Précédent</span><span>${cols[0][1]}</span><span>${cols[1][1]}</span><span>✓</span></div>
        ${ex.series.map((x, i) => htmlSerie(ex, x, i, e)).join('')}
      </div>
      <button type="button" class="btn-ajout-serie" data-action="ajout-serie">${icone('plus')}Ajouter une série</button>
    </section>`;
  }

  function afficherSeance() {
    contenu().innerHTML = `
      <div class="seance-entete">
        <div><b>${esc(enCours.nom)}</b><span class="chrono" data-chrono>${M.duree((Date.now() - enCours.debut) / 1000, true)}</span></div>
        <button class="btn btn-principal btn-pilule" data-action="terminer">Terminer</button>
      </div>
      <div id="exos-seance">${enCours.exercices.map(htmlExerciceSeance).join('') || '<p class="vide-liste">Ajoute ton premier exercice.</p>'}</div>
      ${listeIOS(`<li class="ligne-ajout">${rangee('ajout-exo-seance', 'Ajouter un exercice', { attr: 'data-action', lien: false, media: icone('plusRond') }).slice(4, -5)}</li>`)}
      <p class="titre-groupe">Note de séance</p>
      ${listeIOS(`<li class="item-content"><div class="item-inner"><textarea id="note-seance" rows="2" placeholder="Sensations, énergie, douleurs…" aria-label="Note de séance">${esc(enCours.note || '')}</textarea></div></li>`)}
      ${listeIOS(`
        ${rangee('terminer', 'Terminer la séance', { classe: 'texte-accent gras', attr: 'data-action', lien: false })}
        ${rangee('abandonner', 'Abandonner la séance', { classe: 'texte-danger', attr: 'data-action', lien: false })}`)}`;
  }

  /** Re-dessine une seule carte d'exercice (garde la position de défilement) */
  function redessinerExercice(uid) {
    const el = $(`.exo-seance[data-ex="${CSS.escape(uid)}"]`);
    const xi = enCours.exercices.findIndex((x) => x.uid === uid);
    if (!el || xi < 0) return afficher();
    el.outerHTML = htmlExerciceSeance(enCours.exercices[xi], xi);
  }

  async function choisirEtAjouterExercice(groupe = '') {
    const id = await choisirExercice('Ajouter un exercice', groupe);
    if (id) ajouterExerciceSeance(id);
  }

  function ajouterExerciceSeance(exId) {
    if (!enCours) return;
    enCours.exercices.push(construireExercice(exId));
    sauverEnCours();
    if (vue === 'seance') { afficher(); setTimeout(() => $$('.exo-seance').pop()?.scrollIntoView({ behavior: animationsOk() ? 'smooth' : 'auto', block: 'start' }), 50); }
    toast(`${nomExo(exId)} ajouté`);
  }

  async function actionSeance(action, cible) {
    const elEx = cible.closest('[data-ex]');
    const ex = elEx ? enCours.exercices.find((x) => x.uid === elEx.dataset.ex) : null;
    const elS = cible.closest('.serie[data-i]');
    const i = elS ? +elS.dataset.i : -1;
    const e = ex ? M.exo(ex.exId) : null;

    switch (action) {
      case 'coach-ok': {        // on garde les valeurs proposées
        ex.series.forEach((s) => { s.suggere = false; });
        ex.coach.ferme = true;
        sauverEnCours(); redessinerExercice(ex.uid);
        return;
      }
      case 'coach-annuler': {   // on remet les valeurs de la dernière séance
        const travail = ex.series.filter((s) => s.type !== 'E');
        travail.forEach((s, j) => {
          if (s.fait) return;
          const p = ex.coach.precedent[j] || ex.coach.precedent[ex.coach.precedent.length - 1];
          if (p) { s.kg = p.kg; s.reps = p.reps; }
          s.suggere = false;
        });
        ex.coach.ferme = true;
        regenererEchauffement(ex);
        sauverEnCours(); redessinerExercice(ex.uid);
        return;
      }
      case 'coach-detail': {
        informer('Pourquoi ce conseil ?', esc(ex.coach.message || ex.coach.texte));
        return;
      }
      case 'cocher': {
        const s = ex.series[i];
        // On recopie les valeurs tapées au cas où l'événement input n'aurait pas eu lieu
        elS.querySelectorAll('input[data-champ]').forEach((inp) => { s[inp.dataset.champ] = lireNombre(inp.value) ?? ''; });
        const [c1, c2] = colonnes(e?.type).map((c) => c[0]);
        if (!s.fait && (s[c2] === '' || s[c2] === null) && (s[c1] === '' || s[c1] === null)) { toast('Indique d\'abord ta performance'); return; }
        s.fait = !s.fait;
        // Heure exacte de la série (sert au calcul de la fatigue musculaire)
        if (s.fait) s.t = Date.now(); else delete s.t;
        s.suggere = false;
        elS.querySelectorAll('input.suggere').forEach((x) => x.classList.remove('suggere'));
        sauverEnCours();
        elS.classList.toggle('faite', s.fait);
        cible.setAttribute('aria-pressed', s.fait);
        if (s.fait) {
          debloquerSon();
          Rappel.autoriser();
          IOS.haptique('moyen');
          cible.classList.remove('pop'); void cible.offsetWidth; cible.classList.add('pop');
          // Superset : pas de repos entre les deux exercices liés
          if (!ex.lieSuivant) Minuteur.demarrer(s.type === 'E' ? Math.min(60, ex.repos) : ex.repos);
          // Prochaine série non faite : on recopie la charge si elle est vide
          const suiv = ex.series[i + 1];
          if (suiv && !suiv.fait && suiv.type !== 'E' && s.type !== 'E' && (suiv.kg === '' || suiv.kg == null)) { suiv.kg = s.kg; redessinerExercice(ex.uid); }
          // Dernière série de travail cochée : un petit mot du coach (selon sa présence)
          if (s.type !== 'E' && ex.series.every((x) => x.type === 'E' || x.fait) && typeof Coach !== 'undefined') Coach.finExercice(ex);
        }
        return;
      }
      case 'serie-menu': {
        // Feuille « modifier une série » : type, RPE, dupliquer, supprimer (changements immédiats)
        const s = ex.series[i];
        const titre = elS.querySelector('.serie-num').firstChild.textContent.trim();
        const promesse = ouvrirModale(`
          <div class="feuille-barre"><span></span><h2>Série ${esc(titre)}<small>${esc(nomExo(ex.exId))}</small></h2><button type="button" class="btn-barre gras" data-valeur="">OK</button></div>
          <p class="titre-groupe">Type de série</p>
          <div class="segment segment-4" id="serie-type" role="radiogroup" aria-label="Type de série">${Object.entries(TYPES_COURTS).map(([k, v]) => `<button type="button" role="radio" data-type="${k}" aria-checked="${s.type === k}" aria-label="${TYPES_SERIE[k]}">${v}</button>`).join('')}</div>
          <p class="titre-groupe">RPE · difficulté ressentie</p>
          <div class="puces" id="serie-rpe">${[0, 6, 7, 7.5, 8, 8.5, 9, 9.5, 10].map((r) => `<button type="button" class="puce" data-rpe="${r}" aria-pressed="${(s.rpe || 0) === r}">${r ? fmt(r) : 'Aucun'}</button>`).join('')}</div>
          <p class="pied-liste pied-seul">RPE 10 = impossible de faire une rep de plus · RPE 8 = encore 2 reps en réserve.</p>
          ${listeIOS(`
            ${rangee('dupliquer', 'Dupliquer cette série', { classe: 'texte-accent', lien: false, media: icone('copie') })}
            ${rangee('supprimer', 'Supprimer cette série', { classe: 'texte-danger', lien: false, media: icone('corbeille') })}`)}`);
        const zone = $('#serie-type').closest('.modale-contenu');
        zone.addEventListener('click', (ev) => {
          const t = ev.target.closest('[data-type]'), r = ev.target.closest('[data-rpe]');
          if (t) { s.type = t.dataset.type; zone.querySelectorAll('[data-type]').forEach((x) => x.setAttribute('aria-checked', x === t)); IOS.haptique('selection'); }
          if (r) { s.rpe = parseFloat(r.dataset.rpe) || null; zone.querySelectorAll('[data-rpe]').forEach((x) => x.setAttribute('aria-pressed', x === r)); IOS.haptique('selection'); }
        });
        const c = await promesse;
        if (c === 'dupliquer') ex.series.splice(i + 1, 0, { ...s, fait: false, prec: '—', suggere: false });
        if (c === 'supprimer') ex.series.splice(i, 1);
        sauverEnCours(); redessinerExercice(ex.uid);
        return;
      }
      case 'serie-dupliquer': {
        const j = +cible.closest('.serie-bloc').dataset.i;
        ex.series.splice(j + 1, 0, { ...ex.series[j], fait: false, prec: '—', suggere: false });
        IOS.haptique('leger');
        sauverEnCours(); redessinerExercice(ex.uid);
        return;
      }
      case 'serie-supprimer': {
        const bloc = cible.closest('.serie-bloc');
        ex.series.splice(+bloc.dataset.i, 1);
        IOS.haptique('leger');
        sauverEnCours();
        if (IOS.app) IOS.app.swipeout.delete(bloc, () => redessinerExercice(ex.uid)); else redessinerExercice(ex.uid);
        return;
      }
      case 'ajout-serie': {
        const travail = ex.series.filter((x) => x.type !== 'E');
        const der = travail[travail.length - 1];
        ex.series.push({ type: 'N', fait: false, rpe: null, prec: '—', kg: der?.kg ?? '', reps: der?.reps ?? '', sec: der?.sec ?? '', km: der?.km ?? '', min: der?.min ?? '' });
        sauverEnCours(); redessinerExercice(ex.uid);
        return;
      }
      case 'exo-fiche': fiche(ex.exId); return;
      case 'exo-menu': {
        // Feuille « options de l'exercice » : repos (roue), interrupteurs, ordre, remplacer, retirer
        const xi = enCours.exercices.indexOf(ex);
        const dernier = xi === enCours.exercices.length - 1;
        const promesse = ouvrirModale(`
          <div class="feuille-barre"><span></span><h2>${esc(nomExo(ex.exId))}</h2><button type="button" class="btn-barre gras" data-valeur="">OK</button></div>
          ${listeIOS(`
            ${rangee('repos', 'Repos entre les séries', { apres: fmtRepos(ex.repos) })}
            ${e?.type === 'poids' ? bascule('data-bascule="echauff"', 'Échauffement automatique', ex.echauffement) : ''}
            ${!dernier ? bascule('data-bascule="superset"', 'Superset avec le suivant', ex.lieSuivant) : ''}
            ${rangee('note', 'Note', { apres: esc(ex.note || '') })}`)}
          ${listeIOS(`
            ${rangee('fiche', 'Voir la fiche', { media: icone('info') })}
            ${xi > 0 ? rangee('haut', 'Monter', { lien: false, media: icone('haut') }) : ''}
            ${!dernier ? rangee('bas', 'Descendre', { lien: false, media: icone('bas') }) : ''}
            ${rangee('remplacer', 'Remplacer l’exercice', { media: icone('echange') })}`)}
          ${listeIOS(rangee('retirer', 'Retirer de la séance', { classe: 'texte-danger', lien: false, media: icone('corbeille') }))}`);
        let modifie = false;
        const zone = [...$$('.feuille .modale-contenu')].pop();
        zone.addEventListener('change', (ev) => {
          const t = ev.target.closest('[data-bascule]');
          if (!t) return;
          modifie = true;
          if (t.dataset.bascule === 'echauff') { ex.echauffement = t.checked; regenererEchauffement(ex); }
          if (t.dataset.bascule === 'superset') ex.lieSuivant = t.checked;
        });
        const c = await promesse;
        if (modifie) { sauverEnCours(); afficher(); }
        if (await appliquerMenuExo(c, ex, true)) { sauverEnCours(); afficher(); }
        return;
      }
      case 'ajout-exo-seance': choisirEtAjouterExercice(); return;
      case 'terminer': terminerSeance(); return;
      case 'abandonner': {
        if (!(await confirmer('Abandonner la séance ?', 'Rien ne sera enregistré dans ton historique.', 'Abandonner'))) return;
        fermerSeance();
        afficher();
        toast('Séance abandonnée');
        return;
      }
      default:
    }
  }

  /**
   * Action choisie dans le menu d'un exercice (feuille ou appui long).
   * depuisFeuille : on attend que la feuille ait fini de se fermer avant d'en ouvrir une autre.
   * Renvoie true si la séance a changé.
   */
  async function appliquerMenuExo(c, ex, depuisFeuille = false) {
    if (!c) return false;
    const xi = enCours.exercices.indexOf(ex);
    const e = M.exo(ex.exId);
    const attendre = () => (depuisFeuille ? new Promise((ok) => apresFeuille(ok)) : Promise.resolve());
    if (c === 'repos') {
      await attendre();
      const v = await IOS.roue({ titre: 'Repos entre les séries', valeurs: valeursRepos(ex.repos), valeur: ex.repos, format: fmtRepos });
      if (v == null) return false;
      ex.repos = v;
      return true;
    }
    if (c === 'note') { const t = await demanderTexte('Note pour cet exercice', 'ex. prise serrée', ex.note || ''); if (t === null) return false; ex.note = t; return true; }
    if (c === 'fiche') { await attendre(); fiche(ex.exId); return false; }
    if (c === 'haut' && xi > 0) { [enCours.exercices[xi - 1], enCours.exercices[xi]] = [enCours.exercices[xi], enCours.exercices[xi - 1]]; return true; }
    if (c === 'bas' && xi < enCours.exercices.length - 1) { [enCours.exercices[xi + 1], enCours.exercices[xi]] = [enCours.exercices[xi], enCours.exercices[xi + 1]]; return true; }
    if (c === 'remplacer') {
      await attendre();
      const id = await choisirExercice('Remplacer par…', e?.groupe || '');
      if (!id) return false;
      enCours.exercices[xi] = construireExercice(id, { series: ex.series.filter((x) => x.type !== 'E').length, reps: ex.reps, repos: ex.repos, lieSuivant: ex.lieSuivant });
      return true;
    }
    if (c === 'retirer') {
      if (ex.series.some((x) => x.fait) && !(await confirmer('Retirer cet exercice ?', 'Les séries déjà validées seront perdues.', 'Retirer'))) return false;
      enCours.exercices.splice(xi, 1);
      return true;
    }
    return false;
  }

  /** Saisie dans le tableau des séries (sans tout redessiner) */
  function saisieSeance(inp) {
    const elEx = inp.closest('[data-ex]');
    const ex = enCours.exercices.find((x) => x.uid === elEx.dataset.ex);
    const elS = inp.closest('.serie[data-i]');
    const s = ex.series[+elS.dataset.i];
    s[inp.dataset.champ] = lireNombre(inp.value) ?? '';
    if (s.suggere) { s.suggere = false; elS.querySelectorAll('input.suggere').forEach((x) => x.classList.remove('suggere')); }
    const e = M.exo(ex.exId);
    if (inp.dataset.champ === 'kg' && e?.materiel === 'barre') {
      const d = elS.querySelector('.serie-disques');
      if (d) d.innerHTML = htmlDisques(s.kg);
    }
    sauverEnCours();
  }

  /** Quand la charge de la 1re série de travail change : on recalcule l'échauffement */
  function changementSeance(inp) {
    if (inp.id === 'note-seance') { enCours.note = inp.value; sauverEnCours(); return; }
    if (inp.dataset.champ !== 'kg') return;
    const elEx = inp.closest('[data-ex]');
    const ex = enCours.exercices.find((x) => x.uid === elEx.dataset.ex);
    const i = +inp.closest('.serie[data-i]').dataset.i;
    const premiere = ex.series.findIndex((s) => s.type !== 'E');
    if (i === premiere && ex.echauffement) {
      // Les séries de travail suivantes non faites prennent la même charge
      ex.series.forEach((s, j) => { if (j > i && s.type !== 'E' && !s.fait) s.kg = ex.series[i].kg; });
      regenererEchauffement(ex);
      sauverEnCours(); redessinerExercice(ex.uid);
    }
  }

  function fermerSeance() {
    enCours = null;
    Base.supprimer('etat', CLE_EN_COURS);
    Minuteur.arreter();
    relacherEcran();
    vue = 'liste';
    if (typeof Accueil !== 'undefined') Accueil.afficher();
  }

  /* =================================================================
     5. FIN DE SÉANCE
     ================================================================= */

  async function terminerSeance() {
    const nbFaites = enCours.exercices.reduce((n, x) => n + x.series.filter((s) => s.fait).length, 0);
    const nbRestantes = enCours.exercices.reduce((n, x) => n + x.series.filter((s) => !s.fait && s.type !== 'E').length, 0);
    if (!nbFaites) {
      if (await confirmer('Aucune série validée', 'Coche ✓ les séries que tu as faites. Abandonner la séance sans rien enregistrer ?', 'Abandonner')) { fermerSeance(); afficher(); }
      return;
    }
    if (nbRestantes && !(await confirmer('Terminer la séance ?', `${nbRestantes} série(s) non cochée(s) ne seront pas enregistrées.`, 'Terminer', false))) return;

    const seance = JSON.parse(JSON.stringify(enCours));
    seance.fin = Date.now();
    delete seance.minuteur;
    seance.exercices = seance.exercices
      .map((x) => ({ exId: x.exId, uid: x.uid, repos: x.repos, reps: x.reps, note: x.note, lieSuivant: x.lieSuivant, series: x.series.filter((s) => s.fait).map(({ prec, fait, suggere, ...reste }) => ({ ...reste, fait: true })) }))
      .filter((x) => x.series.length);
    seance.stats = M.stats(seance);
    seance.records = M.recordsBattus(seance);
    await Base.mettre('seances', seance);
    Natif.enregistrerSeance(seance);           // Apple Santé, si activé (app iPhone)
    if (typeof Recompenses !== 'undefined') Recompenses.verifierBadges();
    if (typeof Coach !== 'undefined') Coach.fermerBulle();
    fermerSeance();
    afficher();
    afficherResume(seance);
  }

  async function afficherResume(seance) {
    const st = seance.stats;
    const vol = st.volume >= 1000 ? `${fmt(st.volume / 1000, 2)} t` : `${fmt(st.volume, 0)} kg`;
    const promesse = ouvrirModale(`
      <div class="resume">
        <h2 class="fiche-titre">Séance terminée</h2>
        <p class="aide">${esc(seance.nom)} · ${new Date(seance.debut).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
        <div class="total-chiffres">
          <div class="chiffre gros"><b>${M.duree(st.duree)}</b><span>Durée</span></div>
          <div class="chiffre gros"><b data-n="${st.nbSeries}">${st.nbSeries}</b><span>Séries</span></div>
          <div class="chiffre gros"><b>${vol}</b><span>Volume</span></div>
          <div class="chiffre gros"><b data-n="${seance.records.length}">${seance.records.length}</b><span>Records</span></div>
        </div>
        ${seance.records.length ? `<h3>Records battus</h3><ul class="liste-records">${seance.records.map((r) => `<li><b>${esc(nomExo(r.exId))}</b><span>${esc(r.type)} : ${esc(r.valeur)}</span></li>`).join('')}</ul>` : ''}
        ${typeof Coach !== 'undefined' ? Coach.htmlResume(seance) : ''}
        <label class="etiquette" for="note-fin">Note libre</label>
        <textarea id="note-fin" rows="3" placeholder="Comment tu t'es senti ?">${esc(seance.note || '')}</textarea>
        <div class="boutons-fiche"><button class="btn btn-principal btn-large" data-valeur="ok">Super !</button></div>
      </div>`, 'modale-pleine');
    const champ = $('#note-fin');
    // Les chiffres défilent depuis 0 ; un record = vibration de réussite
    $$('.resume [data-n]').forEach((b) => { b.dataset.valeur = 0; IOS.animerNombre(b, Number(b.dataset.n), (x) => String(Math.round(x)), 900); });
    if (seance.records.length) IOS.haptique('succes');
    // Nouveau niveau de la mascotte : petite animation, une seule fois, qu'on passe d'un appui
    const fete = typeof Recompenses !== 'undefined' ? Recompenses.niveauAFeter() : null;
    if (fete) {
      const zone = $('.resume');
      const anim = document.createElement('button');
      anim.type = 'button';
      anim.className = 'fete-niveau';
      anim.innerHTML = `${Recompenses.dessin('fiere', 150, 'monte')}<b>Niveau ${fete.niveau} !</b>
        <span>${esc(reglagesCoach().nomMascotte)} devient « ${esc(fete.nom)} »${Object.values(Recompenses.ACCESSOIRES).filter((a) => a.niveau === fete.niveau).map((a) => ` et débloque : ${a.nom}`).join('')}</span><small>Touche pour continuer</small>`;
      anim.addEventListener('click', (ev) => { ev.stopPropagation(); anim.remove(); });
      zone.prepend(anim);
    }
    await promesse;
    const note = champ.value.trim();
    if (note !== (seance.note || '')) { seance.note = note; Base.mettre('seances', seance); }
    if (typeof Progres !== 'undefined') Progres.afficher();
  }

  /* =================================================================
     MINUTEUR DE REPOS (reste visible en bas de l'écran)
     ================================================================= */

  const Minuteur = (() => {
    let intervalle = null;
    let finSignalee = false;
    const el = () => $('#minuteur');

    /*
     * Le temps n'est JAMAIS compté par un compteur qui tourne dans l'app :
     * on enregistre l'heure de FIN prévue du repos (et l'heure de début de la
     * séance), puis on recalcule le temps restant à partir de l'heure réelle à
     * chaque affichage. Fermer l'app, la mettre en arrière-plan ou verrouiller
     * le téléphone ne change donc rien : au retour, le temps est juste.
     */
    function demarrer(secondes) {
      if (!enCours) return;
      enCours.minuteur = { fin: Date.now() + secondes * 1000, total: secondes };
      finSignalee = false;
      sauverEnCours(true);                               // écrit TOUT DE SUITE (l'app peut être fermée juste après)
      boucle();
      Natif.programmerFinRepos(enCours.minuteur.fin);   // notification même app fermée (app iPhone)
      Rappel.programmer(enCours.minuteur.fin);           // navigateur : notification si l'app est en arrière-plan
    }
    function ajuster(delta) {
      if (!enCours?.minuteur) return;
      enCours.minuteur.fin += delta * 1000;
      enCours.minuteur.total = Math.max(1, enCours.minuteur.total + delta);
      sauverEnCours(true); dessiner();
      Natif.programmerFinRepos(enCours.minuteur.fin);
      Rappel.programmer(enCours.minuteur.fin);
    }
    function arreter() {
      clearInterval(intervalle); intervalle = null;
      if (enCours?.minuteur && enCours.minuteur.fin > Date.now()) Natif.annulerFinRepos();   // repos passé avant la fin
      Rappel.annuler();
      if (enCours) { enCours.minuteur = null; sauverEnCours(true); }
      const m = el(); if (m) m.hidden = true;
      document.body.classList.remove('avec-minuteur');
    }
    function boucle() {
      clearInterval(intervalle);
      intervalle = setInterval(dessiner, 250);
      dessiner();
    }
    function dessiner() {
      const m = el();
      const t = enCours?.minuteur;
      if (!m || !t) { arreter(); return; }
      const reste = Math.ceil((t.fin - Date.now()) / 1000);
      m.hidden = false;
      document.body.classList.add('avec-minuteur');
      if (reste <= 0) {
        // Repos fini depuis longtemps (app rouverte bien après) : on le range sans bip
        if (Date.now() - t.fin > 30e3) { arreter(); return; }
        m.querySelector('.minuteur-temps').textContent = 'C\'est reparti ! 💪';
        m.querySelector('.minuteur-barre div').style.width = '100%';
        m.classList.add('fini');
        if (!finSignalee) { finSignalee = true; signalFin(); setTimeout(() => { if (enCours?.minuteur && enCours.minuteur.fin <= Date.now()) arreter(); m.classList.remove('fini'); }, 4000); }
        return;
      }
      m.classList.remove('fini');
      m.querySelector('.minuteur-temps').textContent = M.duree(reste, true);
      m.querySelector('.minuteur-barre div').style.width = `${Math.min(100, 100 - (reste / t.total) * 100)}%`;
    }
    /** Reprise après fermeture de l'app : tout est recalculé depuis l'heure réelle */
    function reprendre() { if (enCours?.minuteur) boucle(); }
    return { demarrer, ajuster, arreter, reprendre };
  })();

  /*
   * Notification de fin de repos dans le NAVIGATEUR (app installée sur l'écran
   * d'accueil). Un site web ne peut pas programmer une notification pour plus
   * tard : on l'affiche au moment voulu si l'app tourne encore en arrière-plan.
   * L'app de l'App Store, elle, programme une vraie notification locale
   * (Natif.programmerFinRepos) qui arrive même app fermée.
   */
  const Rappel = (() => {
    let id = null;
    async function afficher() {
      try {
        if (!document.hidden || Notification.permission !== 'granted') return;
        const reg = await navigator.serviceWorker?.getRegistration();
        const options = { body: 'C’est reparti pour la série suivante 💪', tag: 'fin-repos', vibrate: [250, 120, 250], renotify: true };
        if (reg) reg.showNotification('Repos terminé', options); else new Notification('Repos terminé', options);
      } catch { /* notifications indisponibles */ }
    }
    function programmer(fin) {
      clearTimeout(id);
      if (Natif.estNatif() || !('Notification' in window)) return;
      id = setTimeout(afficher, Math.max(0, fin - Date.now()));
    }
    const annuler = () => clearTimeout(id);
    /** Demande l'autorisation (au premier repos lancé, suite à un appui) */
    function autoriser() {
      if (!Natif.estNatif() && 'Notification' in window && Notification.permission === 'default') Notification.requestPermission().catch(() => {});
    }
    return { programmer, annuler, autoriser };
  })();

  // Son de fin de repos (Web Audio, débloqué au premier appui)
  let audio = null;
  function debloquerSon() {
    try { if (!audio) audio = new (window.AudioContext || window.webkitAudioContext)(); if (audio.state === 'suspended') audio.resume(); }
    catch { audio = null; }
  }
  function signalFin() {
    const r = M.reglages();
    if (r.vibration) { if (window.Capacitor) IOS.haptique('succes'); else vibrer([250, 120, 250]); }
    if (r.son && audio) {
      [0, 0.25, 0.5].forEach((t) => {
        const o = audio.createOscillator(), g = audio.createGain();
        o.frequency.value = 880; o.connect(g); g.connect(audio.destination);
        g.gain.setValueAtTime(0.25, audio.currentTime + t);
        g.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + t + 0.18);
        o.start(audio.currentTime + t); o.stop(audio.currentTime + t + 0.2);
      });
    }
  }

  /* ---------- Écran toujours allumé pendant la séance (Wake Lock) ---------- */
  let verrou = null;
  async function activerEcranAllume() {
    if (!enCours || !('wakeLock' in navigator) || document.hidden) return;
    try { verrou = await navigator.wakeLock.request('screen'); } catch { verrou = null; }
  }
  function relacherEcran() { if (verrou) { verrou.release().catch(() => {}); verrou = null; } }

  /* =================================================================
     7. RÉGLAGES MUSCULATION (écran Profil)
     ================================================================= */

  const DISQUES_POSSIBLES = [25, 20, 15, 10, 5, 2.5, 2, 1.25, 1, 0.5];

  function afficherReglagesMuscu() {
    const r = M.reglages();
    const f = $('#form-reglages-muscu');
    if (!f) return;
    f.elements.barre.value = r.barre;
    f.elements.pasBarre.value = r.pasBarre;
    f.elements.pasMachine.value = r.pasMachine;
    f.elements.pasHalteres.value = r.pasHalteres;
    f.elements.son.checked = r.son;
    f.elements.vibration.checked = r.vibration;
    $('#choix-disques').innerHTML = DISQUES_POSSIBLES.map((d) => `<button type="button" class="puce" data-disque="${d}" aria-pressed="${r.disques.includes(d)}">${fmt(d, 2)}</button>`).join('');
  }

  function brancherReglagesMuscu() {
    const f = $('#form-reglages-muscu');
    f.addEventListener('input', () => {
      const r = M.reglages();
      for (const k of ['barre', 'pasBarre', 'pasMachine', 'pasHalteres']) { const v = lireNombre(f.elements[k].value); if (v !== null) r[k] = v; }
      r.son = f.elements.son.checked; r.vibration = f.elements.vibration.checked;
      M.enregistrerReglages(r);
    });
    $('#choix-disques').addEventListener('click', (e) => {
      const b = e.target.closest('[data-disque]');
      if (!b) return;
      const r = M.reglages(); const d = +b.dataset.disque;
      r.disques = r.disques.includes(d) ? r.disques.filter((x) => x !== d) : [...r.disques, d].sort((a, b2) => b2 - a);
      if (!r.disques.length) r.disques = [1.25];
      M.enregistrerReglages(r); afficherReglagesMuscu();
    });
  }

  /* =================================================================
     ÉVÉNEMENTS ET DÉMARRAGE
     ================================================================= */

  function brancher() {
    const c = contenu();
    c.addEventListener('click', async (ev) => {
      const b = ev.target.closest('[data-action]');
      if (!b || b.tagName === 'SELECT' || b.tagName === 'INPUT') return;
      const a = b.dataset.action;
      if (vue === 'seance') return actionSeance(a, b);
      if (vue === 'programme') return actionEditeur(a, b);
      switch (a) {
        case 'onglet': sousOnglet = b.dataset.v; afficher(); break;
        case 'reprendre': ouvrirSeance(); break;
        case 'demarrer-jour': { const sdj = M.seanceDuJour(); demarrerSeance(sdj.programme, sdj.seance); break; }
        case 'seance-libre': demarrerSeance(); break;
        case 'editer-prog': ouvrirEditeur(b.dataset.id); break;
        case 'fav-prog': { const f = basculerProgFavori(b.dataset.id); toast(f ? 'Ajouté aux favoris ★' : 'Retiré des favoris'); afficher(); break; }
        case 'choisir-prog': if (M.reglages().programmeActif !== b.dataset.id) { definirActif(b.dataset.id); IOS.haptique('selection'); afficher(); } break;
        case 'tous-progs': choisirProgrammeListe(); break;
        case 'lancer-seance': {
          const p = M.programmes().find((x) => x.id === b.dataset.prog);
          const x = p?.seances.find((y) => y.id === b.dataset.id);
          if (x) { IOS.haptique('leger'); demarrerSeance(p, x); }
          break;
        }
        case 'nouveau-prog': nouveauProgramme(); break;
        case 'modeles': choisirModele(); break;
        case 'filtre-groupe': IOS.haptique('selection'); filtreGroupe = b.dataset.v; $$('#puces-groupes .puce').forEach((x) => x.setAttribute('aria-pressed', x === b)); remplirListeExos(); break;
        case 'fiche': fiche(b.dataset.id); break;
        case 'voir-seance': if (typeof Progres !== 'undefined') Progres.detail(b.dataset.id); break;
        case 'creer-exo': editerExoPerso(); break;
        default:
      }
    });
    c.addEventListener('change', (ev) => {
      const t = ev.target;
      if (t.matches('[data-action="demarrer-autre"]') && t.value) {
        const p = M.programmeActif(); const s = p?.seances.find((x) => x.id === t.value);
        t.value = '';
        if (s) demarrerSeance(p, s);
      }
      if (t.id === 'filtre-materiel') { filtreMateriel = t.value; remplirListeExos(); }
      if (vue === 'seance') changementSeance(t);
      if (vue === 'programme') {
        const p = progEdite();
        if (t.dataset.action === 'prog-actif' && t.checked) { definirActif(p.id); toast('Programme actif ✓'); afficher(); return; }
        if (t.dataset.action === 'prog-favori') { if (t.checked !== progFavoris().includes(p.id)) basculerProgFavori(p.id); return; }
        if (t.dataset.action === 'prog-freq') { p.joursParSemaine = Math.max(1, parseInt(t.value, 10) || 3); sauverProg(p); }
      }
    });
    c.addEventListener('input', (ev) => {
      const t = ev.target;
      if (t.id === 'recherche-exo') { rechercheExo = t.value; remplirListeExos(); }
      if (vue === 'seance' && t.matches('input[data-champ]')) saisieSeance(t);
      if (vue === 'seance' && t.id === 'note-seance') { enCours.note = t.value; sauverEnCours(); }
      if (vue === 'programme') {
        const p = progEdite();
        if (t.dataset.action === 'prog-nom') { p.nom = t.value.trim() || 'Programme'; sauverProg(p); }
        if (t.dataset.action === 'seance-nom') { p.seances[+t.closest('[data-si]').dataset.si].nom = t.value.trim() || 'Séance'; sauverProg(p); }
      }
    });
    // Sélectionner le contenu d'un champ au toucher (plus rapide à corriger)
    c.addEventListener('focusin', (ev) => { if (ev.target.matches('.serie input')) ev.target.select(); });

    // Appui long : menu d'une série, d'un exercice (séance) ou d'un exercice de programme
    IOS.appuiLong(c, '.serie-bloc', async (bloc) => {
      if (vue !== 'seance') return;
      const choix = await IOS.menuContextuel(bloc, [
        { id: 'serie-menu', texte: 'Type et RPE', icone: IOS.ICONES.crayon },
        { id: 'serie-dupliquer', texte: 'Dupliquer', icone: IOS.ICONES.copie },
        { id: 'serie-supprimer', texte: 'Supprimer', icone: IOS.ICONES.corbeille, danger: true }
      ]);
      if (choix === 'serie-menu') actionSeance(choix, bloc.querySelector('.serie-num'));
      else if (choix) actionSeance(choix, bloc.querySelector(`[data-action="${choix}"]`));
    });
    IOS.appuiLong(c, '.exo-seance-tete', async (tete) => {
      if (vue !== 'seance') return;
      const ex = enCours.exercices.find((x) => x.uid === tete.closest('[data-ex]').dataset.ex);
      if (!ex) return;
      const xi = enCours.exercices.indexOf(ex);
      const choix = await IOS.menuContextuel(tete, [
        { id: 'fiche', texte: 'Voir la fiche', icone: IOS.ICONES.info },
        { id: 'repos', texte: 'Temps de repos', icone: IOS.ICONES.points },
        { id: 'note', texte: 'Note', icone: IOS.ICONES.note },
        xi > 0 && { id: 'haut', texte: 'Monter', icone: IOS.ICONES.haut },
        xi < enCours.exercices.length - 1 && { id: 'bas', texte: 'Descendre', icone: IOS.ICONES.bas },
        { id: 'remplacer', texte: 'Remplacer', icone: IOS.ICONES.echange },
        { id: 'retirer', texte: 'Retirer de la séance', icone: IOS.ICONES.corbeille, danger: true }
      ].filter(Boolean));
      if (await appliquerMenuExo(choix, ex)) { sauverEnCours(); afficher(); }
    });
    IOS.appuiLong(c, '.exo-prog-ligne', async (li) => {
      if (vue !== 'programme') return;
      const s = progEdite()?.seances[+li.closest('[data-si]').dataset.si];
      const xi = +li.dataset.xi;
      const choix = await IOS.menuContextuel(li, [
        { id: 'exo-prog-modifier', texte: 'Modifier', icone: IOS.ICONES.crayon },
        xi > 0 && { id: 'exo-prog-haut', texte: 'Monter', icone: IOS.ICONES.haut },
        xi < (s?.exercices.length || 0) - 1 && { id: 'exo-prog-bas', texte: 'Descendre', icone: IOS.ICONES.bas },
        { id: 'exo-prog-dupliquer', texte: 'Dupliquer', icone: IOS.ICONES.copie },
        { id: 'exo-prog-remplacer', texte: 'Remplacer', icone: IOS.ICONES.echange },
        { id: 'exo-prog-retirer', texte: 'Retirer', icone: IOS.ICONES.corbeille, danger: true }
      ].filter(Boolean));
      if (choix) actionEditeur(choix, li);
    });

    // Minuteur : boutons −15 / +15 / passer
    $('#minuteur').addEventListener('click', (ev) => {
      const b = ev.target.closest('[data-minuteur]');
      if (!b) return;
      const a = b.dataset.minuteur;
      if (a === 'moins') Minuteur.ajuster(-15);
      if (a === 'plus') Minuteur.ajuster(15);
      if (a === 'passer') Minuteur.arreter();
    });

    // Chrono : temps écoulé = maintenant − heure de début (recalculé, jamais compté)
    const majChrono = () => {
      if (!enCours) return;
      const t = M.duree((Date.now() - enCours.debut) / 1000, true);
      $$('[data-chrono]').forEach((x) => { x.textContent = t; });
    };
    setInterval(majChrono, 1000);

    // Retour dans l'app (déverrouillage, retour d'arrière-plan, page restaurée) : tout est remis à l'heure tout de suite
    const auRetour = () => { if (!document.hidden) { activerEcranAllume(); majChrono(); Minuteur.reprendre(); } };
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) auRetour();
      else if (enCours) sauverEnCours(true);
    });
    window.addEventListener('pageshow', auRetour);
    window.addEventListener('focus', auRetour);
    brancherReglagesMuscu();
  }

  function init() {
    // Reprise d'une séance en cours (si l'app a été fermée)
    const sauve = Base.get('etat', CLE_EN_COURS);
    if (sauve) {
      enCours = { ...sauve, id: sauve.seanceId_ || ('s_' + Date.now().toString(36)) };
      delete enCours.seanceId_;
      vue = 'seance';
      Minuteur.reprendre();
    }
    brancher();
    afficher();
    afficherReglagesMuscu();
  }

  const seanceEnCours = () => enCours;
  /** Oublie la séance en mémoire (avant un import / une réinitialisation) */
  const oublierSeance = () => { clearTimeout(minuteurSauvegarde); enCours = null; };

  return { init, afficher, htmlCarteDuJour, demarrerSeance, seanceEnCours, ouvrirSeance, oublierSeance, fiche, choisirExercice, ajouterExerciceSeance, afficherReglagesMuscu, nomExo };
})();

/** Vibration, seulement si le navigateur l'autorise (après un premier toucher) */
function vibrer(motif) {
  if (!navigator.vibrate) return;
  if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
  try { navigator.vibrate(motif); } catch { /* rien */ }
}

/** Vrai si le téléphone n'est pas réglé sur « réduire les animations » */
const animationsOk = () => !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
