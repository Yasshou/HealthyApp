/* =====================================================================
   NUTRITION — journal par repas (v3.7)
   ---------------------------------------------------------------------
   Organisation :
     1. Journées : aujourd'hui (etat.jour), jours passés (collection
        'journal'), jours à venir planifiés (etat.planifies)
     2. Calculs : valeurs d'une ligne, totaux, objectifs par repas
     3. Écran Nutrition : en-tête du jour, résumé, 4 cartes repas
     4. Glisser entre les jours + petit calendrier
     5. Fenêtre « Ajouter » : recherche unique (mes produits + base + Open
        Food Facts), récents, favoris, scan, créer un produit
     6. Quantité : portions ou grammes, boutons rapides, − / +
     7. Copier un repas (hier / autre jour)
     8. Objectifs dans le Profil : Guidé / Personnalisé, répartition des repas

   Une LIGNE de repas = { id, alimentId, grammes, snap? }.
   « snap » = photo des valeurs de l'aliment au moment où la journée a été
   enregistrée : si l'aliment est supprimé plus tard, la journée passée
   garde ses vraies valeurs.
   ===================================================================== */

'use strict';

/* =================================================================
   1. JOURNÉES
   ================================================================= */

let jourVu = null;                      // date affichée dans l'onglet Nutrition (AAAA-MM-JJ), null = aujourd'hui
let modeNutrition = 'jour';             // (gardé pour compatibilité : il n'y a plus de « menus types »)
let retourAjout = null;                 // { cle, date } : repas à compléter après création / scan d'un produit
const cachePasses = new Map();          // jours passés ouverts (modifiables) : date → jour

const dateVue = () => jourVu || etat.jour?.date || aujourdhui();
const sectionsVides = () => Object.fromEntries(SECTIONS.map((s) => [s.cle, []]));

/** Anciennes rubriques (avant la v3.7) → nouveaux repas */
const ANCIENNES_SECTIONS = { complements: 'collation', autres: 'collation' };

/** Remet des sections au format actuel (4 repas), sans rien perdre */
function sectionsNormalisees(src) {
  const res = sectionsVides();
  for (const [cle, lignes] of Object.entries(src || {})) {
    const cible = res[cle] ? cle : ANCIENNES_SECTIONS[cle];
    if (!cible || !Array.isArray(lignes)) continue;
    for (const l of lignes) {
      if (!l) continue;
      const ligne = { id: l.id || nouvelId('l'), alimentId: l.alimentId || null, grammes: lireNombre(l.grammes) ?? 0 };
      if (l.snap) ligne.snap = l.snap;
      // Ligne venue du journal (déjà « photographiée ») : on garde ses valeurs
      else if (l.nom && l.kcal != null) ligne.snap = { nom: l.nom, marque: l.marque || '', grammes: lireNombre(l.grammes) || 0, p: l.p || 0, l: l.l || 0, g: l.g || 0, kcal: l.kcal || 0 };
      res[cible].push(ligne);
    }
  }
  return res;
}

/** Copie de lignes avec de nouveaux identifiants */
function copierSections(sections) {
  const copie = sectionsVides();
  for (const s of SECTIONS) copie[s.cle] = (sections?.[s.cle] || []).map((l) => ({ ...l, id: nouvelId('l') }));
  return copie;
}
const nouveauJour = (date) => ({ date, sections: sectionsVides() });
const jourAvecAliments = (jour) => !!jour && SECTIONS.some((s) => (jour.sections[s.cle] || []).some((l) => l.alimentId || l.snap));

/** Compatibilité : ancien nom utilisé par l'accueil et le widget */
const menuActif = () => etat.jour || nouveauJour(aujourdhui());

/** Journée affichée dans l'onglet Nutrition (modifiable, quel que soit le jour) */
function obtenirJour(date = dateVue()) {
  const auj = etat.jour?.date || aujourdhui();
  if (date === auj) return etat.jour;
  if (date > auj) {
    etat.planifies = etat.planifies || {};
    return etat.planifies[date] || (etat.planifies[date] = nouveauJour(date));
  }
  if (!cachePasses.has(date)) {
    const j = Base.get('journal', 'j_' + date);
    cachePasses.set(date, { date, sections: sectionsNormalisees(j?.sections), objectifs: j?.objectifs || null, valide: j?.valide });
  }
  return cachePasses.get(date);
}
const menuEdite = () => obtenirJour();

/** Enregistre la journée affichée (aujourd'hui, jour planifié ou jour passé) */
function enregistrerJourVu(jour = obtenirJour()) {
  const auj = etat.jour?.date || aujourdhui();
  if (jour.date > auj && !jourAvecAliments(jour)) delete etat.planifies[jour.date];   // jour planifié vidé
  if (jour.date < auj) {
    const existait = Base.get('journal', 'j_' + jour.date);
    if (jourAvecAliments(jour) || existait) enregistrerJournal(jour, existait ? existait.valide : undefined);
    return;
  }
  sauvegarder();
}

/** Photo d'une journée pour l'historique : aliments (nom, grammes, macros) + totaux */
function instantaneJour(jour) {
  const sections = {};
  for (const s of SECTIONS) {
    sections[s.cle] = (jour.sections[s.cle] || []).map((l) => {
      const x = valeursLigne(l);
      if (!x.nom) return null;
      return { alimentId: l.alimentId, nom: x.nom, marque: x.marque, grammes: arrondi(l.grammes, 1), p: arrondi(x.v.p, 1), l: arrondi(x.v.l, 1), g: arrondi(x.v.g, 1), kcal: Math.round(x.v.kcal) };
    }).filter(Boolean);
  }
  const t = totalJour(jour);
  return {
    id: 'j_' + jour.date, date: jour.date, menu: '',
    kcal: Math.round(t.kcal), p: Math.round(t.p), l: Math.round(t.l), g: Math.round(t.g),
    objectifs: { ...(jour.objectifs || etat.objectifs) }, sections
  };
}

/**
 * Enregistre une journée dans l'historique.
 * valide : true / false, ou undefined = garde ce qui était noté ; une nouvelle
 * journée avec des aliments compte comme « suivie » (il n'y a plus de bouton à toucher).
 * maj : date de la version (une version plus récente venue d'un autre appareil n'est pas écrasée).
 */
function enregistrerJournal(jour, valide, maj = Date.now()) {
  const id = 'j_' + jour.date;
  const ex = Base.brut('journal', id);
  const existe = ex && !ex.suppr;
  if (existe && ex.maj > maj) return;
  const v = valide ?? (existe ? ex.data.valide !== false : jourAvecAliments(jour));
  return Base.mettre('journal', { ...instantaneJour(jour), valide: v }, maj);
}

/**
 * Changement de jour (minuit, heure locale) : la journée finie est rangée dans
 * l'historique, la nouvelle reprend ce qui avait été planifié pour elle. → true si changé
 */
function verifierJour() {
  const d = aujourdhui();
  if (etat.jour?.date === d) return false;
  if (etat.jour?.date && etat.jour.date > d) return false;      // horloge du téléphone reculée : on ne touche à rien
  if (etat.jour?.date && jourAvecAliments(etat.jour)) {
    // Date de version = dernière vraie modification : si un autre appareil a une version
    // plus complète de cette journée, c'est elle qui est gardée.
    enregistrerJournal(etat.jour, undefined, Number(localStorage.getItem(CLE_MAJ_NUTRITION)) || Date.now());
  }
  // Jours planifiés déjà passés (app pas ouverte ces jours-là) : rangés dans l'historique
  etat.planifies = etat.planifies || {};
  for (const [date, jour] of Object.entries(etat.planifies)) {
    if (date < d) { if (jourAvecAliments(jour)) enregistrerJournal(jour); delete etat.planifies[date]; }
  }
  etat.jour = etat.planifies[d] ? { date: d, sections: sectionsNormalisees(etat.planifies[d].sections) } : nouveauJour(d);
  delete etat.planifies[d];
  if (jourVu && jourVu < d && !cachePasses.has(jourVu)) jourVu = null;
  cachePasses.clear();
  ecrireMaintenant();   // écriture automatique : ne compte pas comme une modification de l'utilisateur
  return true;
}

/* =================================================================
   2. CALCULS
   ================================================================= */

/** Valeurs d'une ligne : l'aliment s'il existe, sinon sa « photo » enregistrée */
function valeursLigne(l) {
  const a = trouverAliment(l.alimentId);
  if (a) return { a, nom: a.nom, marque: a.marque || '', v: calculer(a, l.grammes) };
  if (l.snap) {
    const k = l.snap.grammes > 0 ? (Number(l.grammes) || 0) / l.snap.grammes : 1;
    return { a: null, nom: l.snap.nom, marque: l.snap.marque || '', v: { p: l.snap.p * k, l: l.snap.l * k, g: l.snap.g * k, kcal: l.snap.kcal * k } };
  }
  return { a: null, nom: l.alimentId ? 'Produit supprimé' : '', marque: '', v: ZERO() };
}

function totalSection(jour, cle) {
  return (jour?.sections?.[cle] || []).reduce((t, l) => additionner(t, valeursLigne(l).v), ZERO());
}
function totalJour(jour) {
  return SECTIONS.reduce((t, s) => additionner(t, totalSection(jour, s.cle)), ZERO());
}

/** Répartition des calories entre les repas (en %), modifiable dans le Profil */
const REPARTITION_DEFAUT = { petitdej: 25, dejeuner: 35, diner: 30, collation: 10 };
const repartition = () => ({ ...REPARTITION_DEFAUT, ...(etat.repartition || {}) });
const objectifsDuJour = (jour) => jour?.objectifs || etat.objectifs;
/** Objectif de calories d'un repas */
const objectifRepas = (cle, objectifs = etat.objectifs) => Math.round((objectifs.kcal || 0) * (repartition()[cle] || 0) / 100);

/** Texte de quantité : « 1 pot · 125 g » ou « 150 g » */
function texteQuantite(a, grammes) {
  if (a?.piece > 0) {
    const n = arrondi(grammes / a.piece, 2);
    if (Math.abs(n * 4 - Math.round(n * 4)) < 0.01) return `${fmtPortions(n)} ${pluriel(a.unite || 'portion', n)} · ${fmt(grammes, 0)} g`;
  }
  return `${fmt(grammes, 0)} g`;
}
/** « tranche » → « tranches », « pomme de terre » → « pommes de terre » (au-delà de 1) */
function pluriel(unite, n) {
  if (n < 2 || /\(/.test(unite)) return unite;
  const [premier, ...reste] = unite.split(' ');
  const p = /[sxz]$/.test(premier) ? premier : premier.replace(/(eau|au|eu)$/, '$1x').replace(/^(.*[^x])$/, '$1s');
  return [p, ...reste].join(' ');
}
const fmtPortions = (n) => ({ 0.25: '¼', 0.5: '½', 0.75: '¾', 1.5: '1 ½' }[n] || fmt(n, 2));

/** Petit anneau de progression (SVG) */
function anneau(pc, taille = 34, classe = '') {
  const r = taille / 2 - 3, tour = 2 * Math.PI * r;
  const plein = Math.min(1, Math.max(0, pc)) * tour;
  return `<svg class="anneau ${classe} ${pc > 1.05 ? 'depasse' : ''}" width="${taille}" height="${taille}" viewBox="0 0 ${taille} ${taille}" aria-hidden="true">
    <circle cx="${taille / 2}" cy="${taille / 2}" r="${r}" class="anneau-fond"/>
    <circle cx="${taille / 2}" cy="${taille / 2}" r="${r}" class="anneau-plein" stroke-dasharray="${plein} ${tour}" transform="rotate(-90 ${taille / 2} ${taille / 2})"/></svg>`;
}

/* =================================================================
   3. ÉCRAN NUTRITION
   ================================================================= */

/** « Aujourd'hui », « Hier », « Avant-hier », « Demain », « Après-demain », sinon « Jeudi 3 décembre » */
function nomDuJour(date) {
  const auj = etat.jour?.date || aujourdhui();
  const noms = { '-2': 'Avant-hier', '-1': 'Hier', 0: 'Aujourd’hui', 1: 'Demain', 2: 'Après-demain' };
  for (const [k, n] of Object.entries(noms)) if (DateLocale.decalerJour(auj, Number(k)) === date) return n;
  const d = DateLocale.depuisCle(date);
  const texte = d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: date.slice(0, 4) === auj.slice(0, 4) ? undefined : 'numeric' });
  return texte.charAt(0).toUpperCase() + texte.slice(1);
}

/** Dessine tout l'écran Nutrition (journal du jour affiché) */
function afficherMenu() {
  const jour = obtenirJour();
  const date = jour.date;
  const auj = etat.jour?.date || aujourdhui();
  const dateLongue = DateLocale.depuisCle(date).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
  const nom = nomDuJour(date);
  $('#nav-jour').innerHTML = `
    <button type="button" class="fleche-jour" data-jour-delta="-1" aria-label="Jour précédent">‹</button>
    <button type="button" class="titre-jour" data-action="calendrier" aria-label="${esc(nom)}, choisir une date">
      <b>${esc(nom)}</b>${/^[A-Z]/.test(nom) && !nom.includes(' ') ? `<small>${esc(dateLongue)}</small>` : '<small>Toucher pour choisir une date</small>'}
    </button>
    <button type="button" class="fleche-jour" data-jour-delta="1" aria-label="Jour suivant">›</button>
    ${date !== auj ? '<button type="button" class="btn-aujourdhui" data-action="aujourdhui">Aujourd’hui</button>' : ''}`;
  $('#page-jour').innerHTML = htmlJournee(jour);
  majTotaux();
}

/** Contenu d'une journée : résumé + 4 cartes repas + total */
function htmlJournee(jour) {
  const o = objectifsDuJour(jour);
  const repas = SECTIONS.map((s) => {
    const lignes = jour.sections[s.cle] || [];
    const t = totalSection(jour, s.cle);
    const obj = objectifRepas(s.cle, o);
    const pc = obj ? t.kcal / obj : 0;
    return `
    <section class="repas carte-repas" data-section="${s.cle}" aria-label="${s.nom}">
      <div class="repas-tete">
        <span class="repas-icone" aria-hidden="true">${s.icone}</span>
        <div class="repas-titre"><b>${s.nom}</b><small><b>${fmt(t.kcal, 0)}</b> / ${fmt(obj, 0)} kcal</small></div>
        ${anneau(pc)}
        <button type="button" class="btn-ajout-repas" data-action="ajouter" aria-label="Ajouter au ${s.nom.toLowerCase()}">＋</button>
      </div>
      ${lignes.length ? `<div class="list list-strong list-dividers-ios liste-ios liste-repas"><ul>${lignes.map(htmlLigne).join('')}</ul></div>` : ''}
      <div class="repas-pied">
        ${lignes.length ? `<span class="repas-macros">P ${fmt(t.p, 0)} · L ${fmt(t.l, 0)} · G ${fmt(t.g, 0)} g</span>` : '<span class="repas-vide">Rien pour l’instant</span>'}
        <span class="repas-copier">
          <button type="button" class="puce-texte" data-action="copier-hier">⧉ Copier d’hier</button>
          <button type="button" class="puce-texte" data-action="copier-jour">Autre jour…</button>
        </span>
      </div>
    </section>`;
  }).join('');
  return `${repas}
    <section class="carte total-jour" aria-label="Total de la journée">
      <h2 id="titre-total">Total de la journée</h2>
      <div class="total-chiffres" id="total-chiffres"></div>
      <div id="progressions"></div>
      <button class="btn btn-lien" id="btn-csv-menu" data-action="csv">Exporter cette journée (CSV)</button>
    </section>`;
}

function htmlLigne(ligne) {
  const x = valeursLigne(ligne);
  const nom = x.nom ? esc(x.nom) : 'Aliment inconnu';
  const qte = x.a ? texteQuantite(x.a, ligne.grammes) : `${fmt(ligne.grammes, 0)} g`;
  return `
    <li class="swipeout ligne-aliment" data-ligne="${esc(ligne.id)}">
      <div class="swipeout-content">
        <a class="item-content" role="button" tabindex="0" data-action="editer" aria-label="${nom}, ${fmt(x.v.kcal, 0)} kilocalories. Modifier">
          <div class="item-inner">
            <div class="item-title">${nom}${x.marque ? ` <span class="marque">${esc(x.marque)}</span>` : ''}
              <div class="item-footer">${esc(qte)}</div></div>
            <div class="item-after"><span class="kcal-ligne"><b>${fmt(x.v.kcal, 0)}</b> kcal</span></div>
          </div>
        </a>
      </div>
      <div class="swipeout-actions-right">
        <a class="color-gray" data-action="dupliquer">Dupliquer</a>
        <a class="color-red swipeout-delete" data-action="supprimer">Supprimer</a>
      </div>
    </li>`;
}

function trouverLigne(cleSection, idLigne) {
  return (obtenirJour().sections[cleSection] || []).find((l) => l.id === idLigne);
}

function htmlChiffres(t, classe = '') {
  return MACROS.map((m) => `<div class="chiffre ${classe}"><b>${fmtMacro(m.cle, t[m.cle])}</b><span>${m.cle === 'kcal' ? 'kcal' : m.nom + ' (g)'}</span></div>`).join('');
}

/** Barre des totaux (en haut), résumé et progression des macros (en bas) */
function majTotaux() {
  const jour = obtenirJour();
  const t = totalJour(jour);
  const o = objectifsDuJour(jour);
  $('#barre-totaux').innerHTML = MACROS.map((m) => {
    const pc = o[m.cle] ? (t[m.cle] / o[m.cle]) * 100 : 0;
    return `<div class="mini ${classeProgression(m.cle, pc)}">
      <div class="mini-val"><b>${fmtMacro(m.cle, t[m.cle])}</b><span>/${fmt(o[m.cle], 0)} ${m.court}</span></div>
      <div class="barre"><div style="width:${Math.min(pc, 100)}%"></div></div>
    </div>`;
  }).join('');
  const tc = $('#total-chiffres');
  if (!tc) return;
  tc.innerHTML = htmlChiffres(t, 'gros');
  $('#progressions').innerHTML = MACROS.map((m) => {
    const pc = o[m.cle] ? (t[m.cle] / o[m.cle]) * 100 : 0;
    const reste = o[m.cle] - t[m.cle];
    const texte = reste >= 0 ? `reste ${fmtMacro(m.cle, reste)} ${m.unite}` : `+${fmtMacro(m.cle, -reste)} ${m.unite} au-dessus`;
    return `<div class="progression ${classeProgression(m.cle, pc)}">
      <div class="progression-haut"><span>${m.nom}</span><span>${fmtMacro(m.cle, t[m.cle])} / ${fmt(o[m.cle], 0)} ${m.unite} · <b>${fmt(pc, 0)} %</b></span></div>
      <div class="barre"><div style="width:${Math.min(pc, 100)}%"></div></div>
      <div class="progression-bas">${texte}</div>
    </div>`;
  }).join('');
}

/** Couleur de la barre : vert si on est dans l'objectif, orange si on le dépasse nettement */
function classeProgression(cle, pc) {
  if (cle === 'p') return pc >= 90 ? 'ok' : 'encours';
  if (pc > 110) return 'trop';
  if (pc >= 90) return 'ok';
  return 'encours';
}

/** Après une modification : enregistre, redessine, et met l'accueil à jour */
function apresModif() {
  enregistrerJourVu();
  afficherMenu();
  if (typeof Accueil !== 'undefined') Accueil.majWidget();
}

/** Touches dans l'écran Nutrition (délégation d'événements) */
function brancherMenu() {
  const ecran = $('#ecran-menu');
  ecran.addEventListener('click', (e) => {
    const b = e.target.closest('[data-action], [data-jour-delta]');
    if (!b || !ecran.contains(b)) return;
    if (b.dataset.jourDelta) { changerJour(Number(b.dataset.jourDelta)); return; }
    const action = b.dataset.action;
    if (action === 'calendrier') { choisirDate(dateVue()).then((d) => { if (d) allerAuJour(d); }); return; }
    if (action === 'aujourdhui') { allerAuJour(null); return; }
    if (action === 'csv') { exporterCSV(); return; }
    const elRepas = b.closest('.repas');
    if (!elRepas) return;
    const cle = elRepas.dataset.section;
    const elLigne = b.closest('.ligne-aliment');
    if (action === 'ajouter') { IOS.haptique('selection'); choisirAliment(cle); }
    if (action === 'editer') editerLigne(cle, elLigne.dataset.ligne);
    if (action === 'dupliquer') dupliquerLigne(cle, elLigne.dataset.ligne);
    if (action === 'supprimer') supprimerLigne(cle, elLigne);
    if (action === 'copier-hier') copierRepas(cle, DateLocale.decalerJour(dateVue(), -1));
    if (action === 'copier-jour') choisirDate(DateLocale.decalerJour(dateVue(), -1), `Copier le ${SECTIONS.find((s) => s.cle === cle).nom.toLowerCase()} de…`).then((d) => { if (d) copierRepas(cle, d); });
  });

  // Appui long sur un aliment : menu Modifier / Dupliquer / Supprimer
  IOS.appuiLong(ecran, '.ligne-aliment', async (li) => {
    const cle = li.closest('.repas').dataset.section;
    const id = li.dataset.ligne;
    const choix = await IOS.menuContextuel(li, [
      { id: 'editer', texte: 'Modifier la quantité', icone: IOS.ICONES.crayon },
      { id: 'dupliquer', texte: 'Dupliquer', icone: IOS.ICONES.copie },
      { id: 'supprimer', texte: 'Supprimer', icone: IOS.ICONES.corbeille, danger: true }
    ]);
    if (choix === 'editer') editerLigne(cle, id);
    if (choix === 'dupliquer') dupliquerLigne(cle, id);
    if (choix === 'supprimer') supprimerLigne(cle, li);
  });

  brancherGlissementJours();
}

/** Supprime un aliment d'un repas (la ligne se replie en douceur) */
function supprimerLigne(cleSection, elLigne) {
  const jour = obtenirJour();
  jour.sections[cleSection] = jour.sections[cleSection].filter((l) => l.id !== elLigne.dataset.ligne);
  enregistrerJourVu(jour);
  IOS.haptique('leger');
  const fin = () => afficherMenu();
  if (IOS.app && elLigne.isConnected) IOS.app.swipeout.delete(elLigne, fin); else fin();
}

/** Copie un aliment juste en dessous (même quantité) */
function dupliquerLigne(cleSection, idLigne) {
  const lignes = obtenirJour().sections[cleSection];
  const i = lignes.findIndex((l) => l.id === idLigne);
  if (i < 0) return;
  lignes.splice(i + 1, 0, { ...lignes[i], id: nouvelId('l') });
  apresModif();
  IOS.haptique('leger');
  toast('Aliment dupliqué');
}

/** Attend la fin de l'animation de fermeture d'une feuille avant d'en ouvrir une autre */
const apresFeuille = (fn) => setTimeout(fn, IOS.reduireAnimations() ? 0 : 320);

/* =================================================================
   4. CHANGER DE JOUR : flèches, glisser, calendrier
   ================================================================= */

/** Va à une date (null = aujourd'hui) */
function allerAuJour(date) {
  const auj = etat.jour?.date || aujourdhui();
  jourVu = date && date !== auj ? date : null;
  afficherMenu();
}

/** Jour précédent (−1) ou suivant (+1), avec glissement animé */
function changerJour(delta, depuisGeste = false) {
  const page = $('#page-jour');
  const suivant = DateLocale.decalerJour(dateVue(), delta);
  IOS.haptique('selection');
  if (!page || IOS.reduireAnimations()) { allerAuJour(suivant); return; }
  // Jour précédent : la page part vers la gauche (comme le doigt) ; jour suivant : vers la droite
  const sens = delta < 0 ? -1 : 1;
  const largeur = page.parentElement.clientWidth || 360;
  page.style.transition = `transform ${depuisGeste ? 0.16 : 0.2}s ease-out, opacity .16s`;
  page.style.transform = `translateX(${sens * largeur}px)`;
  page.style.opacity = '0.3';
  setTimeout(() => {
    allerAuJour(suivant);
    page.style.transition = 'none';
    page.style.transform = `translateX(${-sens * largeur * 0.6}px)`;
    page.style.opacity = '0.3';
    requestAnimationFrame(() => requestAnimationFrame(() => {
      page.style.transition = 'transform .22s cubic-bezier(.2, .9, .3, 1), opacity .18s';
      page.style.transform = '';
      page.style.opacity = '';
    }));
  }, depuisGeste ? 150 : 180);
}

/**
 * Glisser l'écran pour changer de jour : la page suit le doigt.
 * Doigt vers la GAUCHE → jour précédent ; doigt vers la DROITE → jour suivant.
 * Sur une ligne d'aliment, le glissement sert à la supprimer : on ne change pas de jour.
 */
function brancherGlissementJours() {
  const zone = $('#zone-jour');
  const page = $('#page-jour');
  let x0 = 0, y0 = 0, t0 = 0, dx = 0, mode = null;
  zone.addEventListener('touchstart', (e) => {
    if (e.touches.length !== 1 || e.target.closest('.swipeout, input, select, textarea')) { mode = 'non'; return; }
    x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; t0 = Date.now(); dx = 0; mode = null;
  }, { passive: true });
  zone.addEventListener('touchmove', (e) => {
    if (mode === 'non' || mode === 'vertical') return;
    const x = e.touches[0].clientX - x0, y = e.touches[0].clientY - y0;
    if (!mode) {
      if (Math.abs(x) < 10 && Math.abs(y) < 10) return;
      mode = Math.abs(x) > Math.abs(y) * 1.2 ? 'horizontal' : 'vertical';
      if (mode === 'vertical') return;
      page.style.transition = 'none';
    }
    e.preventDefault();                     // la page ne défile pas pendant le glissement horizontal
    dx = x;
    page.style.transform = `translateX(${dx}px)`;
    page.style.opacity = String(1 - Math.min(0.5, Math.abs(dx) / 800));
  }, { passive: false });
  const fin = () => {
    if (mode !== 'horizontal') { mode = null; return; }
    mode = null;
    const vitesse = Math.abs(dx) / Math.max(1, Date.now() - t0);
    if (Math.abs(dx) > zone.clientWidth * 0.22 || (vitesse > 0.5 && Math.abs(dx) > 40)) {
      changerJour(dx < 0 ? -1 : 1, true);
    } else {
      page.style.transition = 'transform .2s cubic-bezier(.2, .9, .3, 1), opacity .2s';
      page.style.transform = '';
      page.style.opacity = '';
    }
  };
  zone.addEventListener('touchend', fin);
  zone.addEventListener('touchcancel', fin);
}

/**
 * Petit calendrier (feuille) → Promise<date AAAA-MM-JJ | null>.
 * Un point sous les jours où quelque chose a été noté.
 */
async function choisirDate(dateInitiale = dateVue(), titre = 'Aller à une date') {
  const auj = etat.jour?.date || aujourdhui();
  const notes = new Set(Base.liste('journal').filter((j) => j.kcal > 0).map((j) => j.date));
  if (jourAvecAliments(etat.jour)) notes.add(auj);
  Object.entries(etat.planifies || {}).forEach(([d, j]) => { if (jourAvecAliments(j)) notes.add(d); });
  let mois = DateLocale.depuisCle(dateInitiale); mois.setDate(1);
  const html = () => {
    const premier = new Date(mois);
    const decalage = (premier.getDay() + 6) % 7;               // 0 = lundi
    const nbJours = new Date(mois.getFullYear(), mois.getMonth() + 1, 0).getDate();
    const cases = [];
    for (let i = 0; i < decalage; i++) cases.push('<span></span>');
    for (let j = 1; j <= nbJours; j++) {
      const d = DateLocale.cleJour(new Date(mois.getFullYear(), mois.getMonth(), j, 12));
      cases.push(`<button type="button" class="jour-cal ${d === auj ? 'auj' : ''} ${d === dateInitiale ? 'choisi' : ''} ${notes.has(d) ? 'note' : ''}" data-valeur="${d}" aria-label="${DateLocale.depuisCle(d).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}">${j}</button>`);
    }
    return `<div class="cal-entete">
        <button type="button" class="fleche-jour" data-mois="-1" aria-label="Mois précédent">‹</button>
        <b>${mois.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })}</b>
        <button type="button" class="fleche-jour" data-mois="1" aria-label="Mois suivant">›</button>
      </div>
      <div class="cal-grille cal-jours-semaine">${['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((x) => `<span>${x}</span>`).join('')}</div>
      <div class="cal-grille">${cases.join('')}</div>`;
  };
  const promesse = ouvrirModale(`
    <div class="feuille-barre"><button type="button" class="btn-barre" data-valeur="">Annuler</button><h2>${esc(titre)}</h2>
      <button type="button" class="btn-barre gras" data-valeur="${auj}">Aujourd’hui</button></div>
    <div id="calendrier-nutri" class="calendrier-nutri">${html()}</div>
    <p class="pied-liste">• = jour où tu as noté des aliments.</p>`);
  const cal = $('#calendrier-nutri');
  cal.addEventListener('click', (e) => {
    const b = e.target.closest('[data-mois]');
    if (!b) return;
    mois.setMonth(mois.getMonth() + Number(b.dataset.mois));
    cal.innerHTML = html();
  });
  return promesse;
}

/* Historique (ancienne fenêtre) : remplacé par les jours glissés et le calendrier */
function ouvrirHistorique(date) {
  allerA('ecran-menu');
  if (date) allerAuJour(date);
}

/* =================================================================
   5. FENÊTRE « AJOUTER UN ALIMENT »
   ================================================================= */

/** Liste de tous les aliments sélectionnables : Mes produits d'abord */
function tousLesAliments() {
  return [
    ...etat.produits.map((p) => ({ ...p, cat: 'Mes produits' })),
    ...ALIMENTS_BASE
  ];
}

/** Dernière quantité utilisée pour un aliment (récents), sinon 1 portion ou 100 g */
function quantiteParDefaut(a) {
  const r = (etat.recents || []).find((x) => x.id === a.id);
  if (r?.g > 0) return r.g;
  return a.piece > 0 ? a.piece : 100;
}
function memoriserRecent(id, grammes) {
  etat.recents = [{ id, g: grammes, t: Date.now() }, ...(etat.recents || []).filter((x) => x.id !== id)].slice(0, 30);
}
const estFavori = (id) => (etat.favoris || []).includes(id);
function basculerFavori(id) {
  etat.favoris = estFavori(id) ? etat.favoris.filter((x) => x !== id) : [id, ...(etat.favoris || [])];
  sauvegarder();
  return estFavori(id);
}

/** Ajoute un aliment à un repas du jour affiché (ou d'une date donnée) */
function ajouterLigne(cle, alimentId, grammes, date = dateVue()) {
  const jour = obtenirJour(date);
  jour.sections[cle].push({ id: nouvelId('l'), alimentId, grammes: arrondi(grammes, 1) });
  memoriserRecent(alimentId, grammes);
  enregistrerJourVu(jour);
  if (jour.date !== obtenirJour().date) return;
  afficherMenu();
  if (typeof Accueil !== 'undefined') Accueil.majWidget();
}

/** Une ligne de résultat : toucher = choisir la quantité ; ＋ = ajout direct (dernière quantité) */
function htmlResultat(a, attr) {
  const fav = estFavori(a.id);
  const portion = a.piece > 0 ? ` · 1 ${esc(a.unite || 'portion')} = ${fmt(a.piece, 0)} g` : '';
  return `<li class="resultat-aliment"><div class="item-content">
      <button type="button" class="resultat-choisir" ${attr}>
        <span class="resultat-nom">${fav ? '<span class="etoile-mini" aria-label="favori">★</span> ' : ''}${esc(a.nom)}${a.marque ? ` <span class="marque">${esc(a.marque)}</span>` : ''}</span>
        <span class="resultat-detail">${a.kcal != null ? `${fmt(a.kcal, 0)} kcal /100 g${portion}` : 'Valeurs à compléter'}</span>
      </button>
      ${a.id ? `<button type="button" class="btn-plus-rond" data-rapide="${esc(a.id)}" aria-label="Ajouter ${esc(a.nom)} directement">＋</button>` : ''}
    </div></li>`;
}

/**
 * Feuille d'ajout : une seule recherche (mes produits + base + Open Food Facts),
 * récents et favoris avant de taper, scan, création d'un produit.
 * La feuille reste ouverte : on peut ajouter plusieurs aliments d'affilée.
 * options.alimentId : ouvre directement la quantité de cet aliment (après un scan).
 */
async function choisirAliment(cle, options = {}) {
  const date = options.date || dateVue();
  const section = SECTIONS.find((s) => s.cle === cle);
  let ajoutes = 0;
  let resultatsOFF = [];
  let minuteurOFF = null;
  let derniereOFF = '';

  const promesse = ouvrirModale(`
    <div class="feuille-barre">
      <button type="button" class="btn-barre" data-valeur="">Fermer</button>
      <h2>${esc(section.icone)} ${esc(section.nom)}<small id="compteur-ajouts">${esc(nomDuJour(date))}</small></h2>
      <button type="button" class="btn-barre gras" data-valeur="creer">Créer</button>
    </div>
    <div class="ligne-recherche">
      <div class="recherche-ios"><svg class="icone-trait" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg><input type="search" id="recherche-aliment" placeholder="Rechercher (skyr, poulet, dattes…)" autocomplete="off" enterkeyhint="search" aria-label="Rechercher un aliment"></div>
      <button type="button" class="btn-scan" data-valeur="scanner" aria-label="Scanner un code-barres"><svg class="icone-trait" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2M7 8v8M10.5 8v8M14 8v8M17 8v8"/></svg></button>
    </div>
    <div id="zone-ajout"></div>`, 'modale-pleine feuille-ajout');

  const champ = $('#recherche-aliment');
  const zone = $('#zone-ajout');
  const feuille = zone.closest('.modale-contenu');

  /* --- Liste (récents / favoris, ou résultats de la recherche) --- */
  const liste = () => {
    const texte = champ.value.trim();
    const mots = normaliser(texte).split(/\s+/).filter(Boolean);
    if (!mots.length) {
      const favoris = (etat.favoris || []).map(trouverAliment).filter(Boolean);
      const recents = (etat.recents || []).map((r) => trouverAliment(r.id)).filter((a) => a && !estFavori(a.id)).slice(0, 15);
      const groupe = (titre, l) => (l.length ? `<p class="titre-groupe">${titre}</p><div class="list list-strong inset list-dividers-ios liste-ios liste-resultats"><ul>${l.map((a) => htmlResultat(a, `data-choisir="${esc(a.id)}"`)).join('')}</ul></div>` : '');
      zone.innerHTML = (groupe('★ Favoris', favoris) + groupe('Récents', recents))
        || `<p class="vide-liste">Tape le nom d’un aliment ou scanne un code-barres.<br>Tes aliments récents et favoris apparaîtront ici, à ajouter en un appui.</p>
            <p class="titre-groupe">Aliments de base</p><div class="list list-strong inset list-dividers-ios liste-ios liste-resultats"><ul>${ALIMENTS_BASE.slice(0, 25).map((a) => htmlResultat(a, `data-choisir="${esc(a.id)}"`)).join('')}</ul></div>`;
      return;
    }
    const trouves = tousLesAliments().filter((a) => {
      const t = normaliser(`${a.nom} ${a.marque || ''} ${a.cat}`);
      return mots.every((m) => t.includes(m));
    }).slice(0, 40);
    const locaux = trouves.length
      ? `<div class="list list-strong inset list-dividers-ios liste-ios liste-resultats"><ul>${trouves.map((a) => htmlResultat(a, `data-choisir="${esc(a.id)}"`)).join('')}</ul></div>` : '';
    const off = resultatsOFF.length
      ? `<p class="titre-groupe">Open Food Facts</p><div class="list list-strong inset list-dividers-ios liste-ios liste-resultats"><ul>${resultatsOFF.map((r, i) => htmlResultat({ ...r, id: '' }, `data-off="${i}"`)).join('')}</ul></div>`
      : `<p class="pied-liste" id="etat-off">${texte.length < 3 ? '' : navigator.onLine ? 'Recherche dans Open Food Facts…' : 'Hors ligne : Open Food Facts indisponible.'}</p>`;
    zone.innerHTML = (locaux || '<p class="vide-liste">Rien dans tes produits ni dans la base.</p>') + off;
  };

  const chercherOFF = (texte) => {
    clearTimeout(minuteurOFF);
    resultatsOFF = [];
    if (texte.length < 3 || !navigator.onLine) return;
    minuteurOFF = setTimeout(async () => {
      derniereOFF = texte;
      try {
        const r = await OFF.rechercher(texte);
        if (!zone.isConnected || champ.value.trim() !== texte || derniereOFF !== texte) return;
        // Produits déjà enregistrés (même code-barres) : on montre TA version, pas celle d'Open Food Facts
        resultatsOFF = r.filter((x) => !etat.produits.some((p) => p.code && p.code === x.code));
        if (!zone.querySelector('.panneau-quantite')) liste();
        if (!resultatsOFF.length) { const e = $('#etat-off'); if (e) e.textContent = 'Rien de plus dans Open Food Facts.'; }
      } catch (err) {
        const e = $('#etat-off'); if (e) e.textContent = err.message || 'Open Food Facts ne répond pas.';
      }
    }, 600);
  };

  /* --- Quantité d'un aliment choisi (dans la même feuille) --- */
  const montrerQuantite = (a) => {
    champ.blur();
    zone.innerHTML = `<button type="button" class="btn btn-lien btn-retour-liste" data-retour>‹ Résultats</button>
      ${htmlPanneauQuantite(a, quantiteParDefaut(a), 'Ajouter')}`;
    brancherPanneauQuantite(zone, a, (g) => {
      ajouterLigne(cle, a.id, g, date);
      ajoutes++;
      IOS.haptique('succes');
      toast(`${a.nom} ajouté (${texteQuantite(a, g)})`);
      $('#compteur-ajouts').textContent = `${ajoutes} ajouté${ajoutes > 1 ? 's' : ''} · ${nomDuJour(date)}`;
      champ.value = '';
      resultatsOFF = [];
      liste();
    });
    feuille.scrollTop = 0;
  };

  /** Résultat Open Food Facts : déjà enregistré → ta version ; sinon enregistré dans Mes produits */
  const depuisOFF = (r) => {
    const existant = etat.produits.find((p) => p.code && p.code === r.code);
    if (existant) return existant;
    if (r.p == null || r.l == null || r.g == null || !r.nom) return null;
    return enregistrerProduitOFF(r);
  };

  zone.addEventListener('click', (e) => {
    if (e.target.closest('[data-retour]')) { liste(); return; }
    const rapide = e.target.closest('[data-rapide]');
    if (rapide) {
      const a = trouverAliment(rapide.dataset.rapide);
      if (!a) return;
      const g = quantiteParDefaut(a);
      ajouterLigne(cle, a.id, g, date);
      ajoutes++;
      rapide.classList.add('ajoute'); rapide.textContent = '✓';
      IOS.haptique('succes');
      $('#compteur-ajouts').textContent = `${ajoutes} ajouté${ajoutes > 1 ? 's' : ''} · ${nomDuJour(date)}`;
      toast(`${a.nom} ajouté (${texteQuantite(a, g)})`);
      return;
    }
    const choisir = e.target.closest('[data-choisir]');
    if (choisir) { const a = trouverAliment(choisir.dataset.choisir); if (a) montrerQuantite(a); return; }
    const off = e.target.closest('[data-off]');
    if (off) {
      const r = resultatsOFF[off.dataset.off];
      const a = r && depuisOFF(r);
      if (a) { montrerQuantite(a); return; }
      // Valeurs incomplètes : on ouvre la fiche pour les compléter, puis on revient ici
      retourAjout = { cle, date };
      fermerModale(null);
      apresFeuille(() => ouvrirFiche({ ...r }));
    }
  });

  champ.addEventListener('input', () => { liste(); chercherOFF(champ.value.trim()); });
  champ.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); champ.blur(); } });

  const directe = options.alimentId && trouverAliment(options.alimentId);
  if (directe) montrerQuantite(directe); else liste();
  if (!directe && window.matchMedia('(pointer: fine)').matches) champ.focus();

  const choix = await promesse;
  clearTimeout(minuteurOFF);
  if (choix === 'creer') { retourAjout = { cle, date }; apresFeuille(() => ouvrirFiche({})); }
  if (choix === 'scanner') { retourAjout = { cle, date }; apresFeuille(ouvrirScanner); }
  if (ajoutes) afficherMenu();
}

/** Enregistre un produit Open Food Facts (valeurs complètes) dans Mes produits, tel quel */
function enregistrerProduitOFF(r) {
  const unite = uniteDepuisPortion(r.portionTexte);
  const produit = {
    id: nouvelId('p_'), code: r.code || '', image: /^https:\/\//.test(r.image || '') ? r.image : '',
    nom: r.nom, marque: r.marque || '', p: r.p, l: r.l, g: r.g,
    kcal: r.kcal ?? Math.round(r.p * 4 + r.g * 4 + r.l * 9),
    fibres: r.fibres ?? null, sucres: r.sucres ?? null, sel: r.sel ?? null,
    unite, maj: Date.now()
  };
  if (r.portion > 0) produit.piece = r.portion;
  etat.produits.unshift(produit);
  sauvegarder();
  return produit;
}

/** « 1 pot (125 g) » → « pot » ; « 30 g » → « portion » */
function uniteDepuisPortion(texte) {
  const t = normaliser(texte || '');
  const mots = ['pot', 'tranche', 'biscuit', 'barre', 'oeuf', 'sachet', 'yaourt', 'bouteille', 'canette', 'part', 'piece', 'gateau', 'carre', 'verre', 'tasse', 'cuillere', 'boule', 'portion'];
  const m = mots.find((x) => new RegExp(`\\b${x}s?\\b`).test(t));
  const noms = { oeuf: 'œuf', piece: 'pièce', gateau: 'gâteau', carre: 'carré', cuillere: 'cuillère' };
  return m ? (noms[m] || m) : 'portion';
}

/* =================================================================
   6. QUANTITÉ : portions ou grammes, boutons rapides, − / +
   ================================================================= */

/** Panneau de quantité (utilisé pour ajouter ET pour modifier) */
function htmlPanneauQuantite(a, grammes, libelleOk) {
  const portions = a.piece > 0;
  const enPortions = portions && Math.abs(grammes / a.piece * 4 - Math.round(grammes / a.piece * 4)) < 0.01;
  return `<div class="panneau-quantite" data-mode="${enPortions ? 'portion' : 'g'}">
    <div class="pq-entete">
      <div><b class="pq-nom">${esc(a.nom)}</b>${a.marque ? `<small class="marque">${esc(a.marque)}</small>` : ''}</div>
      <button type="button" class="btn-etoile" data-etoile aria-pressed="${estFavori(a.id)}" aria-label="Favori">${estFavori(a.id) ? '★' : '☆'}</button>
    </div>
    ${portions ? `<div class="segment segment-encart" role="radiogroup" aria-label="Mesurer en">
      <button type="button" role="radio" data-pq-mode="portion" aria-checked="${enPortions}">${esc(a.unite || 'portion')} (${fmt(a.piece, 0)} g)</button>
      <button type="button" role="radio" data-pq-mode="g" aria-checked="${!enPortions}">grammes</button></div>` : ''}
    <div class="pq-reglage">
      <button type="button" class="pq-pas" data-pq-pas="-1" aria-label="Moins">−</button>
      <div class="pq-valeur"><input id="pq-champ" type="text" inputmode="decimal" aria-label="Quantité" enterkeyhint="done"><span id="pq-unite"></span></div>
      <button type="button" class="pq-pas" data-pq-pas="1" aria-label="Plus">+</button>
    </div>
    <div class="pq-rapides" id="pq-rapides"></div>
    <div class="total-chiffres pq-chiffres" id="pq-chiffres" aria-live="polite"></div>
    <button type="button" class="btn btn-principal btn-large" data-pq-ok>${esc(libelleOk)}</button>
  </div>`;
}

/** Branche le panneau : surOk(grammes) est appelé au bouton principal */
function brancherPanneauQuantite(racine, a, surOk) {
  const p = racine.querySelector('.panneau-quantite');
  const champ = p.querySelector('#pq-champ');
  let grammes = quantiteParDefaut(a);
  const init = p.dataset.initial; if (init) grammes = Number(init);
  const mode = () => p.dataset.mode;
  const maj = (depuisChamp = false) => {
    const enP = mode() === 'portion';
    if (!depuisChamp) champ.value = enP ? String(arrondi(grammes / a.piece, 2)).replace('.', ',') : String(Math.round(grammes));
    p.querySelector('#pq-unite').textContent = enP ? pluriel(a.unite || 'portion', grammes / a.piece) : 'g';
    p.querySelector('#pq-rapides').innerHTML = (enP ? [0.5, 1, 2] : [50, 100, 150]).map((v) => {
      const g = enP ? v * a.piece : v;
      return `<button type="button" class="puce ${Math.abs(g - grammes) < 0.5 ? 'actif' : ''}" data-pq-g="${g}">${enP ? fmtPortions(v) : v + ' g'}</button>`;
    }).join('');
    p.querySelector('#pq-chiffres').innerHTML = htmlChiffres(calculer(a, grammes));
    p.querySelectorAll('[data-pq-mode]').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.pqMode === mode())));
  };
  p.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.pqMode) { p.dataset.mode = b.dataset.pqMode; IOS.haptique('selection'); maj(); }
    if (b.dataset.pqG) { grammes = Number(b.dataset.pqG); IOS.haptique('selection'); maj(); }
    if (b.dataset.pqPas) {
      const d = Number(b.dataset.pqPas);
      if (mode() === 'portion') grammes = Math.max(0.5, arrondi(grammes / a.piece, 2) + d * 0.5) * a.piece;
      else { const pas = grammes < 50 || (grammes === 50 && d < 0) ? 5 : 10; grammes = Math.max(pas, Math.round((grammes + d * pas) / pas) * pas); }
      IOS.haptique('selection'); maj();
    }
    if (b.hasAttribute('data-etoile')) {
      const fav = basculerFavori(a.id);
      b.textContent = fav ? '★' : '☆'; b.setAttribute('aria-pressed', String(fav));
      toast(fav ? 'Ajouté aux favoris ★' : 'Retiré des favoris');
    }
    if (b.hasAttribute('data-pq-ok') && grammes > 0) surOk(grammes);
  });
  champ.addEventListener('input', () => {
    const n = lireNombre(champ.value);
    if (n === null) return;
    grammes = mode() === 'portion' ? n * a.piece : n;
    p.querySelector('#pq-chiffres').innerHTML = htmlChiffres(calculer(a, grammes));
  });
  champ.addEventListener('blur', () => maj());
  champ.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); champ.blur(); } });
  maj();
}

/** Toucher un aliment d'un repas : quantité (portions / grammes) ou suppression */
async function editerLigne(cle, idLigne) {
  const ligne = trouverLigne(cle, idLigne);
  if (!ligne) return;
  const a = trouverAliment(ligne.alimentId);
  if (!a) {
    // Aliment supprimé depuis : on peut seulement retirer la ligne
    if (await confirmer('Aliment introuvable', 'Cet aliment n’existe plus dans tes produits. Le retirer de ce repas ?', 'Retirer')) {
      const li = $(`.ligne-aliment[data-ligne="${idLigne}"]`); if (li) supprimerLigne(cle, li);
    }
    return;
  }
  const promesse = ouvrirModale(`
    <div class="feuille-barre"><button type="button" class="btn-barre" data-valeur="">Annuler</button><h2>Modifier</h2><span></span></div>
    <div id="zone-edition">${htmlPanneauQuantite(a, ligne.grammes, 'Enregistrer')}</div>
    <div class="list list-strong inset list-dividers-ios liste-ios"><ul>
      <li><a class="item-content" role="button" tabindex="0" data-valeur="supprimer"><div class="item-inner"><div class="item-title texte-danger">Supprimer de ce repas</div></div></a></li>
    </ul></div>`);
  const zone = $('#zone-edition');
  zone.querySelector('.panneau-quantite').dataset.initial = ligne.grammes;
  let nouveau = null;
  brancherPanneauQuantite(zone, a, (g) => { nouveau = g; fermerModale('ok'); });
  const choix = await promesse;
  if (choix === 'ok' && nouveau) { ligne.grammes = arrondi(nouveau, 1); memoriserRecent(a.id, ligne.grammes); apresModif(); IOS.haptique('leger'); }
  if (choix === 'supprimer') { const li = $(`.ligne-aliment[data-ligne="${idLigne}"]`); if (li) supprimerLigne(cle, li); }
}

/* =================================================================
   7. COPIER UN REPAS
   ================================================================= */
function copierRepas(cle, depuis) {
  const source = obtenirJour(depuis).sections[cle] || [];
  const nom = SECTIONS.find((s) => s.cle === cle).nom.toLowerCase();
  if (!source.length) { toast(`Rien au ${nom} ce jour-là (${nomDuJour(depuis).toLowerCase()})`); return; }
  const jour = obtenirJour();
  jour.sections[cle].push(...source.map((l) => ({ ...l, id: nouvelId('l') })));
  apresModif();
  IOS.haptique('succes');
  toast(`${source.length} aliment${source.length > 1 ? 's' : ''} copié${source.length > 1 ? 's' : ''} (${nomDuJour(depuis).toLowerCase()})`);
}

/* =================================================================
   8. OBJECTIFS (dans le Profil) : Guidé / Personnalisé + répartition
   ================================================================= */

/** Mode Guidé : les objectifs suivent le calcul du profil */
function appliquerObjectifsGuides() {
  if ((etat.modeObjectifs || 'perso') !== 'guide') return false;
  const p = Profil.lire();
  if (!Profil.complet(p)) return false;
  const r = Profil.calculer(p);
  const o = { kcal: r.cible, p: r.p, l: r.l, g: r.g };
  if (MACROS.every((m) => etat.objectifs[m.cle] === o[m.cle])) return false;
  etat.objectifs = o;
  sauvegarder();
  return true;
}

let uniteMacros = 'g';   // affichage des macros en mode Personnalisé : 'g' ou '%'

function afficherObjectifsProfil() {
  const el = $('#objectifs-profil');
  if (!el) return;
  const mode = etat.modeObjectifs || 'perso';
  const o = etat.objectifs;
  const rep = repartition();
  const totalRep = SECTIONS.reduce((s, x) => s + (rep[x.cle] || 0), 0);
  const kcalMacros = o.p * 4 + o.g * 4 + o.l * 9;
  const ecart = o.kcal ? (kcalMacros - o.kcal) / o.kcal : 0;
  const pct = (cle) => (o.kcal ? Math.round((o[cle] * (cle === 'l' ? 9 : 4)) / o.kcal * 100) : 0);
  const ligne = (cle, nom, valeur, unite, pas) => `
    <li class="item-content"><div class="item-inner"><div class="item-title">${nom}</div>
      <div class="item-after"><div class="pas-a-pas">
        <button type="button" data-obj-pas="${-pas}" data-obj="${cle}" aria-label="Moins">−</button>
        <input type="text" inputmode="numeric" data-obj-champ="${cle}" value="${valeur}" aria-label="${nom} en ${unite}">
        <button type="button" data-obj-pas="${pas}" data-obj="${cle}" aria-label="Plus">+</button>
      </div><span class="unite">${unite}</span></div></div></li>`;
  el.innerHTML = `
    <div class="segment segment-encart" role="radiogroup" aria-label="Mode des objectifs">
      <button type="button" role="radio" data-mode-obj="guide" aria-checked="${mode === 'guide'}">Guidé</button>
      <button type="button" role="radio" data-mode-obj="perso" aria-checked="${mode === 'perso'}">Personnalisé</button>
    </div>
    ${mode === 'guide'
      ? `<p class="pied-liste">L’appli calcule tes objectifs à partir de ton profil (ci-dessus) et les met à jour toute seule : <b>${fmt(o.kcal, 0)} kcal</b> · P ${fmt(o.p, 0)} g · L ${fmt(o.l, 0)} g · G ${fmt(o.g, 0)} g.</p>`
      : `<div class="list list-strong inset list-dividers-ios liste-ios liste-objectifs"><ul>
          ${ligne('kcal', 'Calories', fmt(o.kcal, 0).replace(/\s/g, ''), 'kcal', 50)}
          <li class="item-content"><div class="item-inner"><div class="item-title">Macros en</div><div class="item-after">
            <div class="segment segment-mini" role="radiogroup" aria-label="Unité des macros">
              <button type="button" role="radio" data-unite-macros="g" aria-checked="${uniteMacros === 'g'}">g</button>
              <button type="button" role="radio" data-unite-macros="%" aria-checked="${uniteMacros === '%'}">%</button></div></div></div></li>
          ${ligne('p', 'Protéines', uniteMacros === 'g' ? Math.round(o.p) : pct('p'), uniteMacros, uniteMacros === 'g' ? 5 : 1)}
          ${ligne('l', 'Lipides', uniteMacros === 'g' ? Math.round(o.l) : pct('l'), uniteMacros, uniteMacros === 'g' ? 5 : 1)}
          ${ligne('g', 'Glucides', uniteMacros === 'g' ? Math.round(o.g) : pct('g'), uniteMacros, uniteMacros === 'g' ? 5 : 1)}
        </ul></div>
        <p class="pied-liste ${Math.abs(ecart) > 0.05 ? 'texte-alerte' : ''}">${Math.abs(ecart) > 0.05
          ? `⚠️ Tes macros font <b>${fmt(kcalMacros, 0)} kcal</b> (P×4 + G×4 + L×9), soit ${ecart > 0 ? '+' : ''}${fmt(ecart * 100, 0)} % par rapport à ton objectif de ${fmt(o.kcal, 0)} kcal. Ajuste l’un ou l’autre.`
          : `✓ Tes macros (${fmt(kcalMacros, 0)} kcal) correspondent à ton objectif.`}</p>`}
    <p class="titre-groupe">Répartition entre les repas</p>
    <div class="list list-strong inset list-dividers-ios liste-ios"><ul>
      ${SECTIONS.map((s) => `<li class="item-content"><div class="item-inner"><div class="item-title">${s.icone} ${s.nom}<div class="item-footer">${fmt(objectifRepas(s.cle), 0)} kcal</div></div>
        <div class="item-after"><div class="pas-a-pas">
          <button type="button" data-rep-pas="-5" data-rep="${s.cle}" aria-label="Moins 5 %">−</button>
          <span class="pas-valeur">${rep[s.cle]} %</span>
          <button type="button" data-rep-pas="5" data-rep="${s.cle}" aria-label="Plus 5 %">+</button></div></div></div></li>`).join('')}
    </ul></div>
    <p class="pied-liste ${totalRep !== 100 ? 'texte-alerte' : ''}">${totalRep === 100 ? 'Total : 100 % ✓' : `⚠️ Total : ${totalRep} % (il faut 100 %).`} <button type="button" class="btn-lien-texte" data-rep-defaut>Par défaut (25 / 35 / 30 / 10)</button></p>`;
}

function brancherObjectifsProfil() {
  const el = $('#objectifs-profil');
  if (!el) return;
  const apres = (redessiner = true) => { sauvegarder(); if (redessiner) afficherObjectifsProfil(); if (typeof Accueil !== 'undefined') Accueil.afficher(); };
  /** Écrit une valeur (kcal ou macro en g / %) */
  const ecrire = (cle, v) => {
    if (cle === 'kcal') etat.objectifs.kcal = Math.max(800, Math.round(v));
    else if (uniteMacros === '%') etat.objectifs[cle] = Math.max(0, Math.round((etat.objectifs.kcal * v / 100) / (cle === 'l' ? 9 : 4)));
    else etat.objectifs[cle] = Math.max(0, Math.round(v));
  };
  el.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.modeObj) {
      etat.modeObjectifs = b.dataset.modeObj;
      if (etat.modeObjectifs === 'guide' && !Profil.complet(Profil.lire())) toast('Complète ton profil : les objectifs seront calculés dès qu’il sera rempli');
      appliquerObjectifsGuides();
      IOS.haptique('selection'); apres();
    }
    if (b.dataset.uniteMacros) { uniteMacros = b.dataset.uniteMacros; afficherObjectifsProfil(); }
    if (b.dataset.objPas) {
      const cle = b.dataset.obj;
      const champ = el.querySelector(`[data-obj-champ="${cle}"]`);
      ecrire(cle, (lireNombre(champ.value) || 0) + Number(b.dataset.objPas));
      IOS.haptique('selection'); apres();
    }
    if (b.dataset.repPas) {
      const r = repartition();
      r[b.dataset.rep] = Math.max(0, Math.min(100, (r[b.dataset.rep] || 0) + Number(b.dataset.repPas)));
      etat.repartition = r; IOS.haptique('selection'); apres();
    }
    if (b.hasAttribute('data-rep-defaut')) { etat.repartition = { ...REPARTITION_DEFAUT }; apres(); }
  });
  // Saisie au clavier : enregistrée à la sortie du champ (pas à chaque chiffre)
  el.addEventListener('change', (e) => {
    const cle = e.target.dataset.objChamp;
    if (!cle) return;
    const v = lireNombre(e.target.value);
    if (v !== null) { ecrire(cle, v); apres(); }
  });
}

/** Petite fenêtre (depuis l'accueil) : changer directement l'objectif de calories */
async function modifierObjectifKcal() {
  let kcal = Math.round(etat.objectifs.kcal || 2000);
  const promesse = ouvrirModale(`<h2>Objectif de calories</h2>
    <div class="pq-reglage">
      <button type="button" class="pq-pas" data-k="-50" aria-label="Moins 50">−</button>
      <div class="pq-valeur"><input id="champ-kcal" type="text" inputmode="numeric" value="${kcal}" aria-label="Objectif en kcal"><span>kcal</span></div>
      <button type="button" class="pq-pas" data-k="50" aria-label="Plus 50">+</button>
    </div>
    <p class="aide">${(etat.modeObjectifs || 'perso') === 'guide' ? 'Tu passeras en objectifs « Personnalisés » (modifiables dans le Profil). Protéines et lipides restent les mêmes, les glucides s’ajustent.' : 'Protéines et lipides restent les mêmes, les glucides s’ajustent.'}</p>
    <div class="boutons-fiche"><button class="btn btn-lien" data-valeur="">Annuler</button><button class="btn btn-principal" data-valeur="ok">Enregistrer</button></div>`, 'modale-petite');
  const champ = $('#champ-kcal');
  champ.closest('.modale-contenu').addEventListener('click', (e) => {
    const b = e.target.closest('[data-k]');
    if (!b) return;
    kcal = Math.max(800, (lireNombre(champ.value) || kcal) + Number(b.dataset.k));
    champ.value = kcal;
  });
  if ((await promesse) !== 'ok') return;
  kcal = Math.max(800, Math.round(lireNombre(champ.value) || kcal));
  const o = etat.objectifs;
  o.kcal = kcal;
  o.g = Math.max(0, Math.round((kcal - o.p * 4 - o.l * 9) / 4));     // glucides = le reste
  etat.modeObjectifs = 'perso';
  sauvegarder();
  afficherMenu();
  afficherObjectifsProfil();
  if (typeof Accueil !== 'undefined') Accueil.afficher();
  toast(`Objectif : ${fmt(kcal, 0)} kcal ✓`);
}

/* =================================================================
   9. PRODUITS : fusion lors de la synchronisation
   =================================================================
   Les valeurs d'un produit enregistré ne changent JAMAIS toutes seules.
   Quand la sauvegarde en ligne ramène les données d'un autre appareil,
   chaque produit garde la version modifiée en dernier PAR TOI (champ maj),
   et un produit présent seulement sur ce téléphone n'est pas perdu.
   Un produit supprimé (etat.produitsSuppr) ne revient pas. */
function fusionnerProduits(local, distant) {
  const suppr = { ...(local.produitsSuppr || {}), ...(distant.produitsSuppr || {}) };
  for (const [id, t] of Object.entries(local.produitsSuppr || {})) suppr[id] = Math.max(t, suppr[id] || 0);
  const parId = new Map();
  for (const p of distant.produits || []) parId.set(p.id, p);
  for (const p of local.produits || []) {
    const d = parId.get(p.id);
    if (!d || (p.maj || 0) >= (d.maj || 0)) parId.set(p.id, p);          // à égalité : la version du téléphone
  }
  const ordre = [...(local.produits || []).map((p) => p.id), ...(distant.produits || []).map((p) => p.id)];
  const vus = new Set();
  const res = [];
  for (const id of ordre) {
    if (vus.has(id)) continue; vus.add(id);
    const p = parId.get(id);
    if (suppr[id] && suppr[id] >= (p.maj || 0)) continue;
    res.push(p);
  }
  return { produits: res, produitsSuppr: suppr };
}
