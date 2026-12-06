/* =====================================================================
   ÉCRAN PROGRÈS
   ---------------------------------------------------------------------
   4 sous-onglets :
   - Séances   : régularité (séances par semaine), calendrier, historique
                 (détail modifiable et supprimable), export CSV
   - Exercices : graphiques par exercice (poids max, 1RM estimé, volume)
                 et liste de tous les records avec leur date
   - Muscles   : carte des muscles (récupération / volume) → carte-muscles.js
   - Corps     : poids, mensurations et photos → mensurations.js
   ===================================================================== */

const Progres = (() => {
  const M = MuscuOutils;
  let onglet = 'seances';
  let vueMuscles = 'recup';
  let exoChoisi = null;                 // exercice affiché dans l'onglet Exercices
  let mois = new Date(); mois.setDate(1); mois.setHours(0, 0, 0, 0);   // mois du calendrier

  const ONGLETS = { seances: 'Séances', exercices: 'Exercices', muscles: 'Muscles', corps: 'Corps' };
  const dateCourte = (t) => new Date(t).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
  const memeJour = (a, b) => new Date(a).toDateString() === new Date(b).toDateString();
  // Briques iOS (ios.js est chargé après ce fichier : on passe par de petites fonctions)
  const listeIOS = (...a) => IOS.liste(...a);
  const rangee = (...a) => IOS.rangee(...a);
  const info = (...a) => IOS.info(...a);
  const icone = (nom) => IOS.icone(nom);
  const pastille = (nom) => `<span class="pastille-icone">${icone(nom)}</span>`;

  /* =================================================================
     AFFICHAGE GÉNÉRAL
     ================================================================= */

  function afficher() {
    const el = $('#progres-contenu');
    if (!el) return;
    el.innerHTML = `
      <div class="segment sous-onglets segment-4 segment-encart segment-haut" role="tablist">
        ${Object.entries(ONGLETS).map(([k, v]) => `<button role="tab" data-action="onglet" data-v="${k}" aria-checked="${onglet === k}">${v}</button>`).join('')}
      </div>
      <div id="progres-sous"></div>`;
    const sous = $('#progres-sous');
    if (onglet === 'seances') afficherSeances(sous);
    else if (onglet === 'exercices') afficherExercices(sous);
    else if (onglet === 'muscles') afficherMuscles(sous);
    else Mensurations.afficher(sous);
  }

  /** Ouvre l'écran Progrès sur un sous-onglet (utilisé par l'accueil) */
  function ouvrir(o) {
    if (ONGLETS[o]) onglet = o;
    allerA('ecran-progres');
  }

  /* =================================================================
     ONGLET SÉANCES
     ================================================================= */

  /** Nombre de séances par semaine sur les 12 dernières semaines */
  function regularite(nbSemaines = 12) {
    const lundi = CarteMuscles.debutSemaine();
    const liste = M.seances();
    const res = [];
    for (let i = nbSemaines - 1; i >= 0; i--) {
      // (on recalcule chaque lundi avec setDate pour gérer le changement d'heure)
      const d = new Date(lundi); d.setDate(d.getDate() - 7 * i);
      const f = new Date(d); f.setDate(f.getDate() + 7);
      res.push({ libelle: dateCourte(d), valeur: liste.filter((s) => s.debut >= +d && s.debut < +f).length, debut: +d });
    }
    return res;
  }

  function afficherSeances(el) {
    const liste = M.seances();
    const reg = regularite();
    const objectif = M.programmeActif() ? M.seancesParSemaine() : 0;
    const dernieres4 = reg.slice(-5, -1);              // 4 semaines complètes avant celle-ci
    const moy = dernieres4.reduce((t, x) => t + x.valeur, 0) / 4;

    el.innerHTML = `
      <section class="carte carte-stat">
        <p class="stat-titre">Régularité</p>
        <p class="stat-valeur"><b data-n="${moy}">${fmt(moy)}</b> <span>séance${moy >= 2 ? 's' : ''} / semaine</span></p>
        <p class="stat-aide">Moyenne des 4 dernières semaines</p>
        <div id="graphique-regularite"></div>
        ${objectif ? `<p class="aide">Ligne pointillée : ton objectif (${objectif} par semaine). Barres pleines : objectif atteint.</p>` : ''}
      </section>
      <section class="carte">
        <div class="entete-calendrier">
          <button class="btn-rond" data-action="mois" data-v="-1" aria-label="Mois précédent">${icone('retour')}</button>
          <h2>${mois.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })}</h2>
          <button class="btn-rond btn-suivant" data-action="mois" data-v="1" aria-label="Mois suivant">${icone('retour')}</button>
        </div>
        ${htmlCalendrier(liste)}
      </section>
      <p class="titre-groupe">Historique</p>
      ${liste.length
        ? `${listeIOS(liste.map((s) => htmlLigneSeance(s)).join(''), 'liste-historique')}
           <p class="pied-liste">Glisse une séance vers la gauche pour la supprimer.</p>
           ${listeIOS(rangee('csv', 'Exporter l’historique (Excel)', { attr: 'data-action', lien: false, media: pastille('tableur') }))}`
        : listeIOS(info('Aucune séance pour l’instant', ''), 'liste-vide') + '<p class="pied-liste">Lance ta première séance depuis l’onglet Muscu.</p>'}`;
    Graphique.barres($('#graphique-regularite'), reg, { objectif, unite: 'séances' });
    // Le chiffre défile de 0 jusqu'à sa valeur (comme dans Forme)
    $$('#progres-sous [data-n]').forEach((b) => { b.dataset.valeur = 0; IOS.animerNombre(b, Number(b.dataset.n), (v) => fmt(v)); });
  }

  /** Une séance de l'historique : date, nom, résumé ; glisser à gauche = supprimer */
  function htmlLigneSeance(s) {
    const d = new Date(s.debut);
    return `<li class="swipeout">
      <div class="swipeout-content"><a class="item-link item-content" role="button" tabindex="0" data-seance="${esc(s.id)}">
        <div class="item-media"><span class="date-bloc"><b>${d.getDate()}</b><small>${d.toLocaleDateString('fr-FR', { month: 'short' })}</small></span></div>
        <div class="item-inner"><div class="item-title">${esc(s.nom)}
          <div class="item-footer">${M.duree(s.stats?.duree || 0)} · ${s.stats?.nbSeries || 0} séries · ${fmt(s.stats?.volume || 0, 0)} kg</div></div>
          ${s.records?.length ? `<div class="item-after"><span class="badge-record">${icone('trophee')}${s.records.length}</span></div>` : ''}</div></a></div>
      <div class="swipeout-actions-right"><a class="action-suppr" data-action="seance-suppr" data-v="${esc(s.id)}">Supprimer</a></div>
    </li>`;
  }

  /** Calendrier du mois (semaines commençant le lundi) */
  function htmlCalendrier(liste) {
    const premier = new Date(mois);
    const decalage = (premier.getDay() + 6) % 7;          // 0 = lundi
    const nbJours = new Date(mois.getFullYear(), mois.getMonth() + 1, 0).getDate();
    const auj = new Date();
    let cases = ['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((j) => `<span class="cal-entete">${j}</span>`).join('');
    cases += '<span></span>'.repeat(decalage);
    for (let j = 1; j <= nbJours; j++) {
      const d = new Date(mois.getFullYear(), mois.getMonth(), j);
      const n = liste.filter((s) => memeJour(s.debut, d)).length;
      const classes = [n ? 'avec-seance' : '', memeJour(d, auj) ? 'aujourdhui' : ''].join(' ');
      cases += n
        ? `<button class="cal-jour ${classes}" data-action="jour" data-v="${+d}" aria-label="${j} : ${n} séance${n > 1 ? 's' : ''}">${j}${n > 1 ? `<small>×${n}</small>` : ''}</button>`
        : `<span class="cal-jour ${classes}">${j}</span>`;
    }
    const nbMois = liste.filter((s) => { const d = new Date(s.debut); return d.getMonth() === mois.getMonth() && d.getFullYear() === mois.getFullYear(); }).length;
    return `<div class="calendrier">${cases}</div><p class="aide">${nbMois} séance${nbMois > 1 ? 's' : ''} ce mois-ci. Touche un jour coloré pour voir la séance.</p>`;
  }

  async function jour(t) {
    const liste = M.seances().filter((s) => memeJour(s.debut, t));
    if (liste.length === 1) return detail(liste[0].id);
    const c = await ouvrirModale(`<h2>${new Date(t).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}</h2>
      <ul class="liste-seances">${liste.map((s) => `<li><button data-valeur="${esc(s.id)}"><span class="produit-infos"><b>${esc(s.nom)}</b><small class="details">${new Date(s.debut).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })} · ${s.stats?.nbSeries || 0} séries</small></span></button></li>`).join('')}</ul>
      <div class="pile-boutons"><button class="btn btn-lien" data-valeur="">Fermer</button></div>`, 'modale-petite');
    if (c) detail(c);
  }

  /** Détail d'une séance passée */
  async function detail(id) {
    const s = Base.get('seances', id);
    if (!s) return;
    const TYPES = { E: 'Échauff.', D: 'Dégressive', F: 'Échec' };
    const c = await ouvrirModale(`
      <div class="feuille-barre">
        <button type="button" class="btn-barre" data-valeur="">Fermer</button>
        <h2>${esc(s.nom)}</h2>
        <button type="button" class="btn-barre gras" data-valeur="modifier">Modifier</button>
      </div>
      <div class="total-chiffres total-encart">
        <div class="chiffre"><b>${M.duree(s.stats?.duree || 0)}</b><span>Durée</span></div>
        <div class="chiffre"><b>${s.stats?.nbSeries || 0}</b><span>Séries</span></div>
        <div class="chiffre"><b>${fmt(s.stats?.volume || 0, 0)}</b><span>kg</span></div>
        <div class="chiffre"><b>${s.records?.length || 0}</b><span>Records</span></div>
      </div>
      <p class="pied-seul">${new Date(s.debut).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</p>
      ${s.exercices.map((x) => {
        const e = M.exo(x.exId);
        let n = 0;
        return `<p class="titre-groupe">${esc(Muscu.nomExo(x.exId))}</p>
          ${listeIOS(x.series.map((se) => {
            const titre = se.type === 'E' ? 'Échauffement' : `Série ${++n}${TYPES[se.type] ? ` · ${TYPES[se.type]}` : ''}`;
            return info(`<span class="${se.type === 'E' ? 'texte-doux' : ''}">${titre}</span>`, `<span class="chiffre-ligne">${esc(M.texteSerie(se, e?.type))}${se.rpe ? ` · RPE ${fmt(se.rpe)}` : ''}</span>`);
          }).join(''))}`;
      }).join('')}
      ${s.records?.length ? `<p class="titre-groupe">Records battus</p>${listeIOS(s.records.map((r) => info(`<span class="titre-avec-icone">${pastille('trophee')}${esc(Muscu.nomExo(r.exId))}</span>`, esc(r.valeur))).join(''))}` : ''}
      ${s.note ? `<p class="titre-groupe">Note</p><div class="carte carte-note">${esc(s.note)}</div>` : ''}
      ${listeIOS(rangee('supprimer', 'Supprimer cette séance', { classe: 'texte-danger', lien: false, media: icone('corbeille') }))}`, 'modale-pleine');
    if (c === 'modifier') apresFeuille(() => editer(id));
    if (c === 'supprimer') apresFeuille(() => supprimer(id));
  }

  /** Suppression d'une séance (après confirmation) */
  async function supprimer(id) {
    if (!await confirmer('Supprimer cette séance ?', 'Elle disparaîtra de ton historique et de tes records.', 'Supprimer')) {
      $$('#progres-sous .swipeout-opened').forEach((li) => IOS.app?.swipeout.close(li));
      return false;
    }
    Base.supprimer('seances', id);
    IOS.haptique('moyen');
    afficher(); Accueil.afficher();
    toast('Séance supprimée');
    return true;
  }

  /** Colonnes de saisie selon le type d'exercice */
  function colonnes(type) {
    if (type === 'duree') return [['kg', 'Kg'], ['sec', 'Sec']];
    if (type === 'distance') return [['km', 'Km'], ['min', 'Min']];
    if (type === 'pdc') return [['kg', 'Lest'], ['reps', 'Reps']];
    return [['kg', 'Kg'], ['reps', 'Reps']];
  }

  /** Modification d'une séance passée : nom, date, valeurs des séries, note */
  async function editer(id) {
    const s = Base.get('seances', id);
    if (!s) return;
    const d = new Date(s.debut);
    const promesse = ouvrirModale(`
      <form id="form-edit-seance" class="form-edit-seance" novalidate>
        <div class="feuille-barre">
          <button type="button" class="btn-barre" data-valeur="">Annuler</button>
          <h2>Modifier</h2>
          <button class="btn-barre gras">Enregistrer</button>
        </div>
        ${listeIOS(`
          ${info('Nom', `<input class="input-ligne" name="nom" value="${esc(s.nom)}" maxlength="60" required aria-label="Nom de la séance">`)}
          ${info('Date', `<input class="input-ligne input-date" type="date" name="date" value="${aujourdhui(d)}" required aria-label="Date">`)}`)}
        ${s.exercices.map((x, ie) => {
          const e = M.exo(x.exId);
          const cols = colonnes(e?.type);
          return `<p class="titre-groupe">${esc(Muscu.nomExo(x.exId))}</p><fieldset class="edit-exo carte">
            <div class="edit-serie entete"><span>#</span>${cols.map(([, l]) => `<span>${l}</span>`).join('')}<span></span></div>
            ${x.series.map((se, is) => `
              <div class="edit-serie" data-ie="${ie}" data-is="${is}">
                <span class="${se.type === 'E' ? 'alerte-txt' : ''}">${se.type === 'E' ? 'É' : se.type === 'D' ? 'D' : se.type === 'F' ? 'F' : is + 1 - x.series.filter((y, k) => k < is && y.type === 'E').length}</span>
                ${cols.map(([c]) => `<input inputmode="decimal" data-champ="${c}" value="${se[c] ?? ''}" aria-label="${c}">`).join('')}
                <button type="button" class="btn-rond" data-suppr-serie aria-label="Supprimer cette série">${icone('corbeille')}</button>
              </div>`).join('')}
          </fieldset>`;
        }).join('')}
        <p class="titre-groupe">Note</p>
        ${listeIOS(`<li class="item-content"><div class="item-inner"><textarea class="zone-note" name="note" rows="2" maxlength="300" placeholder="Comment tu t’es senti ?" aria-label="Note">${esc(s.note || '')}</textarea></div></li>`)}
        <p class="pied-liste">Touche la corbeille d’une série pour la retirer (touche encore pour annuler).</p>
      </form>`, 'modale-pleine');
    const f = $('#form-edit-seance');
    // ✕ : barre la série (elle sera retirée à l'enregistrement) ; re-toucher annule
    f.addEventListener('click', (ev) => {
      const b = ev.target.closest('[data-suppr-serie]');
      if (!b) return;
      const ligne = b.closest('.edit-serie');
      ligne.classList.toggle('supprimee');
      b.innerHTML = icone(ligne.classList.contains('supprimee') ? 'reinit' : 'corbeille');
      IOS.haptique('selection');
    });
    f.addEventListener('submit', (ev) => {
      ev.preventDefault();
      // Nouvelles valeurs des séries
      f.querySelectorAll('.edit-serie[data-ie]').forEach((l) => {
        const se = s.exercices[+l.dataset.ie].series[+l.dataset.is];
        l.querySelectorAll('input').forEach((inp) => { se[inp.dataset.champ] = lireNombre(inp.value) ?? ''; });
        if (l.classList.contains('supprimee')) se._suppr = true;
      });
      s.exercices.forEach((x) => { x.series = x.series.filter((se) => !se._suppr); });
      s.exercices = s.exercices.filter((x) => x.series.length);
      s.nom = f.elements.nom.value.trim() || s.nom;
      s.note = f.elements.note.value.trim();
      // Changement de date : on garde l'heure et la durée
      const [a, mo, j] = f.elements.date.value.split('-').map(Number);
      const nd = new Date(s.debut); nd.setFullYear(a, mo - 1, j);
      const ecart = +nd - s.debut;
      s.debut += ecart; if (s.fin) s.fin += ecart;
      fermerModale('ok');
    });
    if ((await promesse) !== 'ok') return;
    s.stats = M.stats(s);
    s.records = M.recordsBattus(s);
    Base.mettre('seances', s);
    afficher(); Accueil.afficher();
    toast('Séance modifiée ✓');
  }

  /** Export de toutes les séances en CSV (une ligne par série) */
  function exporterCSV() {
    const n = (x, d = 2) => (x === '' || x == null ? '' : String(arrondi(Number(x), d)).replace('.', ','));
    const cellule = (t) => `"${String(t ?? '').replace(/"/g, '""')}"`;
    const TYPES = { E: 'Échauffement', N: 'Normale', D: 'Dégressive', F: 'Échec' };
    const lignes = [['Date', 'Heure', 'Séance', 'Exercice', 'Série', 'Type', 'Kg', 'Reps', 'Secondes', 'Km', 'Minutes', 'RPE', 'Volume (kg)', '1RM estimé (kg)'].map(cellule).join(';')];
    for (const s of [...M.seances()].reverse()) {
      const d = new Date(s.debut);
      for (const x of s.exercices) {
        x.series.filter((se) => se.fait !== false).forEach((se, i) => {
          const travail = se.type !== 'E';
          lignes.push([cellule(d.toLocaleDateString('fr-FR')), cellule(d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })),
            cellule(s.nom), cellule(Muscu.nomExo(x.exId)), i + 1, cellule(TYPES[se.type] || 'Normale'),
            n(se.kg), n(se.reps, 0), n(se.sec, 0), n(se.km), n(se.min, 1), n(se.rpe, 1),
            travail ? n(M.volumeSerie(se), 1) : '', travail && se.reps ? n(M.e1rm(Number(se.kg), Number(se.reps)), 1) : ''].join(';'));
        });
      }
    }
    telecharger(`historique-seances-${aujourdhui()}.csv`, '﻿' + lignes.join('\r\n'), 'text/csv;charset=utf-8');
    toast('Historique exporté');
  }

  /* =================================================================
     ONGLET EXERCICES : graphiques et records
     ================================================================= */

  /** Exercices déjà pratiqués, du plus récent au plus ancien */
  function exercicesFaits() {
    const vus = [];
    for (const s of M.seances()) for (const x of s.exercices) {
      if (!vus.includes(x.exId) && M.seriesTravail(x).length && M.exo(x.exId)) vus.push(x.exId);
    }
    return vus;
  }

  /** Points des graphiques d'un exercice, une entrée par séance */
  function pointsExercice(exId) {
    const e = M.exo(exId);
    return M.historique(exId).reverse().map(({ seance, ex }) => {
      const series = M.seriesTravail(ex);
      const num = (c) => series.map((s) => Number(s[c]) || 0);
      return {
        x: seance.debut,
        kgMax: Math.max(...num('kg')),
        e1rm: Math.max(...series.map((s) => M.e1rm(Number(s.kg) || 0, Number(s.reps) || 0))),
        volume: series.reduce((t, s) => t + M.volumeSerie(s), 0),
        repsMax: Math.max(...num('reps')),
        repsTotal: num('reps').reduce((a, b) => a + b, 0),
        secMax: Math.max(...num('sec')),
        kmMax: Math.max(...num('km')),
        type: e?.type
      };
    });
  }

  /** Meilleures valeurs d'un exercice, avec la date */
  function recordsExo(exId) {
    const e = M.exo(exId);
    const pts = pointsExercice(exId);
    const meilleur = (cle) => pts.reduce((b, p) => (p[cle] > (b?.[cle] ?? 0) ? p : b), null);
    const r = M.meilleurs(M.historique(exId));
    const lignes = [];
    if (e.type === 'poids') {
      if (r.kgMax) lignes.push(['Poids max', `${fmt(r.kgMax)} kg × ${r.kgMaxReps}`, r.dates.kgMax]);
      if (r.e1rm) lignes.push(['1RM estimé', `${fmt(Math.round(r.e1rm * 2) / 2)} kg`, r.dates.e1rm]);
      if (r.repsMax) lignes.push(['Reps max', `${r.repsMax} reps`, r.dates.repsMax]);
      if (r.volume) lignes.push(['Volume (1 séance)', `${fmt(r.volume, 0)} kg`, r.dates.volume]);
    } else if (e.type === 'pdc') {
      if (r.repsMax) lignes.push(['Reps max (1 série)', `${r.repsMax} reps`, r.dates.repsMax]);
      const b = meilleur('repsTotal'); if (b) lignes.push(['Reps (1 séance)', `${b.repsTotal} reps`, b.x]);
      if (r.kgMax) lignes.push(['Lest max', `+${fmt(r.kgMax)} kg × ${r.kgMaxReps}`, r.dates.kgMax]);
    } else if (e.type === 'duree') {
      const b = meilleur('secMax'); if (b) lignes.push(['Durée max', `${b.secMax} s`, b.x]);
    } else if (e.type === 'distance') {
      const b = meilleur('kmMax'); if (b) lignes.push(['Distance max', `${fmt(b.kmMax, 2)} km`, b.x]);
    }
    return lignes;
  }

  function afficherExercices(el) {
    const faits = exercicesFaits();
    if (!faits.length) {
      el.innerHTML = listeIOS(info('Pas encore de records', '')) + '<p class="pied-liste">Tes graphiques et tes records apparaîtront ici après ta première séance.</p>';
      return;
    }
    if (!faits.includes(exoChoisi)) exoChoisi = faits[0];
    const e = M.exo(exoChoisi);
    const pts = pointsExercice(exoChoisi);
    const records = recordsExo(exoChoisi);

    // Tous les records : la meilleure valeur principale de chaque exercice
    const tous = faits.map((id) => ({ id, r: recordsExo(id)[0] })).filter((x) => x.r)
      .sort((a, b) => Muscu.nomExo(a.id).localeCompare(Muscu.nomExo(b.id), 'fr'));

    el.innerHTML = `
      ${listeIOS(info('Exercice', `<select data-action="choisir-exo" class="select-ligne" aria-label="Exercice">${faits.map((id) => `<option value="${esc(id)}" ${id === exoChoisi ? 'selected' : ''}>${esc(Muscu.nomExo(id))}</option>`).join('')}</select>`))}
      <p class="pied-liste">${pts.length} séance${pts.length > 1 ? 's' : ''} · dernière le ${dateCourte(pts[pts.length - 1].x)}</p>
      <section class="carte">
        ${e.type === 'poids' ? `
          <p class="stat-titre">Poids max et 1RM estimé (kg)</p><div id="graph-exo-1"></div>
          <p class="aide">1RM estimé = la charge que tu pourrais soulever une seule fois (formule d'Epley : poids × (1 + reps / 30)).</p>`
        : e.type === 'pdc' ? `<p class="stat-titre">Répétitions</p><div id="graph-exo-1"></div>`
        : e.type === 'duree' ? `<p class="stat-titre">Durée max (secondes)</p><div id="graph-exo-1"></div>`
        : `<p class="stat-titre">Distance (km)</p><div id="graph-exo-1"></div>`}
      </section>
      ${e.type === 'poids' ? '<section class="carte"><p class="stat-titre">Volume par séance (kg)</p><div id="graph-exo-2"></div></section>' : ''}
      ${listeIOS(rangee('fiche-exo', 'Voir la fiche de l’exercice', { attr: 'data-action', media: pastille('info') }))}
      <p class="titre-groupe">Records · ${esc(e.nom)}</p>
      ${listeIOS(records.map(([t, v, d]) => info(t, `<span class="chiffre-ligne"><b>${esc(v)}</b>${d ? `<small>${dateCourte(d)}</small>` : ''}</span>`)).join(''), 'liste-records-ios')}
      <p class="titre-groupe">Tous mes records</p>
      ${listeIOS(tous.map(({ id, r }) => `<li><a class="item-link item-content" role="button" tabindex="0" data-action="voir-exo" data-v="${esc(id)}">
        <div class="item-inner"><div class="item-title">${esc(Muscu.nomExo(id))}<div class="item-footer">${esc(r[0])}${r[2] ? ` · ${dateCourte(r[2])}` : ''}</div></div>
        <div class="item-after chiffre-ligne">${esc(r[1])}</div></div></a></li>`).join(''), 'liste-records-ios')}`;

    const g1 = $('#graph-exo-1'), g2 = $('#graph-exo-2');
    const P = (cle) => pts.map((p) => ({ x: p.x, y: Math.round(p[cle] * 10) / 10 }));
    if (e.type === 'poids') {
      Graphique.courbe(g1, [
        { nom: '1RM estimé', couleur: 'var(--accent)', points: P('e1rm') },
        { nom: 'Poids max', couleur: 'var(--c-p)', points: P('kgMax') }
      ], { unite: 'kg' });
      Graphique.courbe(g2, [{ nom: 'Volume', couleur: 'var(--c-g)', points: P('volume') }], { unite: 'kg' });
    } else if (e.type === 'pdc') {
      Graphique.courbe(g1, [
        { nom: 'Reps sur la séance', couleur: 'var(--accent)', points: P('repsTotal') },
        { nom: 'Meilleure série', couleur: 'var(--c-p)', points: P('repsMax') }
      ], { unite: 'reps' });
    } else if (e.type === 'duree') {
      Graphique.courbe(g1, [{ nom: 'Durée', couleur: 'var(--accent)', points: P('secMax') }], { unite: 's' });
    } else {
      Graphique.courbe(g1, [{ nom: 'Distance', couleur: 'var(--accent)', points: P('kmMax') }], { unite: 'km' });
    }
  }

  /* =================================================================
     ONGLET MUSCLES
     ================================================================= */

  function afficherMuscles(el) {
    el.innerHTML = `
      <div class="segment segment-2 segment-encart" role="tablist">
        <button role="tab" data-action="vue-muscles" data-v="recup" aria-checked="${vueMuscles === 'recup'}">Fatigue</button>
        <button role="tab" data-action="vue-muscles" data-v="volume" aria-checked="${vueMuscles === 'volume'}">Volume semaine</button>
      </div>
      <section class="carte">${CarteMuscles.html(vueMuscles)}</section>`;
  }

  /* =================================================================
     ÉVÉNEMENTS
     ================================================================= */

  function brancher() {
    const el = $('#progres-contenu');
    Corps.brancherTactile(el, (m) => CarteMuscles.detail(m));
    el.addEventListener('click', (ev) => {
      const s = ev.target.closest('[data-seance]');
      if (s) { detail(s.dataset.seance); return; }
      const zone = ev.target.closest('.corps-muscle.cliquable');
      if (zone) { CarteMuscles.detail(zone.dataset.muscle); return; }
      const b = ev.target.closest('[data-action]');
      if (!b || b.tagName === 'SELECT') return;
      const a = b.dataset.action, v = b.dataset.v;
      if (a === 'onglet') { if (onglet === v) return; onglet = v; IOS.haptique('selection'); afficher(); }
      else if (a === 'seance-suppr') supprimer(v);
      else if (a === 'mois') { mois.setMonth(mois.getMonth() + Number(v)); afficher(); }
      else if (a === 'jour') jour(Number(v));
      else if (a === 'csv') exporterCSV();
      else if (a === 'voir-exo') { exoChoisi = v; afficher(); IOS.hautDePage(true); }
      else if (a === 'fiche-exo') Muscu.fiche(exoChoisi);
      else if (a === 'vue-muscles') { vueMuscles = v; IOS.haptique('selection'); afficher(); }
      else if (a === 'muscle') CarteMuscles.detail(b.dataset.muscle);
      else Mensurations.action(a, b);
    });
    el.addEventListener('change', (ev) => {
      const t = ev.target;
      if (t.matches('[data-action="choisir-exo"]')) { exoChoisi = t.value; afficher(); }
      else Mensurations.changement(t);
    });
    // Clavier : Entrée ou Espace sur une zone du corps
    el.addEventListener('keydown', (ev) => {
      const zone = ev.target.closest?.('.corps-muscle.cliquable');
      if (zone && (ev.key === 'Enter' || ev.key === ' ')) { ev.preventDefault(); CarteMuscles.detail(zone.dataset.muscle); }
    });
  }

  return { afficher, brancher, ouvrir, detail };
})();
