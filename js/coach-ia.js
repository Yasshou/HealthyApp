/* =====================================================================
   COACH IA (optionnel, désactivé par défaut)
   ---------------------------------------------------------------------
   Un petit chat avec la mascotte, propulsé par Claude (Anthropic).
   - L'app n'a JAMAIS la clé API : elle parle à la fonction serveur
     « coach-ia » (supabase/functions/coach-ia), qui garde la clé secrète
     et limite le nombre de messages par jour et par mois.
   - Il faut donc être connecté à la sauvegarde en ligne (js/sync.js).
   - L'IA reçoit seulement un résumé utile : profil (sans prénom ni e-mail),
     objectifs, programme actif et 5 dernières séances.
   - Elle peut PROPOSER des changements du programme : rien n'est appliqué
     sans validation (boutons « Appliquer » / « Non merci »).
   - Sans IA ou sans réseau, le coach automatique (js/coach.js) continue
     de fonctionner normalement.
   La conversation reste sur ce téléphone (elle n'est pas synchronisée).
   ===================================================================== */

const CoachIA = (() => {
  const CLE = 'mpr_coach_ia';            // conversation (localStorage)
  const MAX_GARDES = 40;                 // messages gardés sur le téléphone
  const M = MuscuOutils;

  const AVERTISSEMENT = '⚕️ Je ne remplace pas un médecin ni un kiné : en cas de douleur vive, qui dure ou qui empire, consulte un professionnel.';
  const SUGGESTIONS = ['Comment bien faire le squat ?', 'J’ai mal à l’épaule au développé couché', 'Remplace un exercice de mon programme', 'Fais-moi un bilan de ma semaine'];

  let conv = lireConv();
  let envoiEnCours = false;
  let restants = null;

  function lireConv() {
    try { const c = JSON.parse(localStorage.getItem(CLE)); return Array.isArray(c?.messages) ? c : { messages: [] }; } catch { return { messages: [] }; }
  }
  function sauverConv() {
    conv.messages = conv.messages.slice(-MAX_GARDES);
    try { localStorage.setItem(CLE, JSON.stringify(conv)); } catch { /* stockage plein */ }
  }

  /** Option activée dans les réglages ET sauvegarde en ligne connectée */
  const active = () => !!reglagesCoach().ia;
  const pret = () => active() && typeof Sync !== 'undefined' && Sync.configure() && Sync.connecte();
  const nom = () => reglagesCoach().nomMascotte || 'Kiwi';

  /* =================================================================
     1. CE QUE L'IA REÇOIT (le strict nécessaire)
     ================================================================= */

  function contexte() {
    const p = Profil.lire();
    const poidsRecent = Profil.moyenne7j() || p.poids;
    const prog = M.programmeActif();
    const nomExo = (id) => M.exo(id)?.nom || id;
    const seances = M.seances().slice(0, 5).map((s) => ({
      date: new Date(s.debut).toISOString().slice(0, 10),
      seance: s.nom,
      exercices: (s.exercices || []).map((x) => {
        const type = M.exo(x.exId)?.type;
        return `${nomExo(x.exId)} : ${x.series.filter((se) => se.type !== 'E').map((se) => M.texteSerie(se, type)).join(', ')}`;
      })
    }));
    const se = Recompenses.semaines();
    return JSON.stringify({
      date: new Date().toISOString().slice(0, 10),
      profil: { sexe: p.sexe === 'f' ? 'femme' : 'homme', age: p.age, tailleCm: p.taille, poidsKg: Math.round(poidsRecent * 10) / 10, activite: p.activite, objectif: p.objectif, rythmeKgParSemaine: p.rythme },
      objectifsNutrition: { kcal: etat.objectifs.kcal, proteinesG: etat.objectifs.p, lipidesG: etat.objectifs.l, glucidesG: etat.objectifs.g },
      programmeActif: prog ? {
        nom: prog.nom,
        seances: prog.seances.map((s) => ({
          seanceId: s.id, nom: s.nom,
          // Format compact : « uid · exId · séries x reps · repos »
          exercices: s.exercices.map((x) => `${x.uid} · ${x.exId} · ${x.series}x${x.reps} · repos ${x.repos}s`)
        }))
      } : null,
      dernieresSeances: seances,
      semaine: { faites: se.enCours.n, objectif: se.enCours.objectif, serieDeSemaines: se.serie }
    });
  }

  /** Catalogue compact des exercices (pour proposer des remplacements valides) */
  const catalogue = () => M.tousExercices().map((e) => `${e.id} : ${e.nom}`).join('\n');

  /* =================================================================
     2. ENVOI D'UN MESSAGE
     ================================================================= */

  async function envoyer(texte) {
    texte = String(texte || '').trim().slice(0, 1500);
    if (!texte || envoiEnCours) return;
    if (!navigator.onLine) { ajouterSysteme('📴 Pas de réseau : le coach IA a besoin d’internet. Le coach automatique continue de t’aider pendant tes séances.'); return; }
    const question = { role: 'user', content: texte, t: Date.now() };
    conv.messages.push(question);
    sauverConv();
    envoiEnCours = true;
    afficherFil();
    try {
      // Historique envoyé : du texte seulement (les propositions sont résumées)
      const historique = conv.messages.filter((m) => (m.role === 'user' || m.role === 'assistant') && !m.echec).slice(-12)
        .map((m) => ({ role: m.role, content: m.role === 'assistant' && m.proposition ? `${m.content}\n[Proposition de modification : ${m.proposition.resume || ''} → ${m.etat === 'appliquee' ? 'appliquée' : m.etat === 'refusee' ? 'refusée' : 'en attente'}]` : m.content }));
      const r = await Sync.appelFonction('coach-ia', { messages: historique, contexte: contexte(), catalogue: catalogue(), nomMascotte: nom() });
      restants = Number.isFinite(r?.restants) ? r.restants : restants;
      const prop = preparerProposition(r?.proposition);
      conv.messages.push({ role: 'assistant', content: String(r?.texte || '…'), t: Date.now(), ...(prop ? { proposition: prop, etat: 'attente' } : {}) });
    } catch (e) {
      question.echec = true;                 // question sans réponse : pas renvoyée à l'IA plus tard
      ajouterSysteme(messageErreur(e), false);
    } finally {
      envoiEnCours = false;
      sauverConv();
      afficherFil();
    }
  }

  function messageErreur(e) {
    if (!navigator.onLine) return '📴 Pas de réseau : réessaie quand tu seras connecté.';
    if (e.status === 429 || e.code === 'limite') return '⏳ Limite de messages atteinte. Le coach IA revient demain (la limite protège ta facture). Le coach automatique reste là !';
    if (e.status === 401 || e.code === 'auth') return '🔑 Ta connexion a expiré : va dans Profil → Sauvegarde en ligne pour te reconnecter.';
    if (e.status === 404) return '🔧 La fonction « coach-ia » n’est pas encore installée dans Supabase (voir le guide du README).';
    return `😕 Le coach IA ne répond pas pour le moment (${e.message}). Réessaie un peu plus tard.`;
  }

  function ajouterSysteme(texte, sauver = true) {
    conv.messages.push({ role: 'systeme', content: texte, t: Date.now() });
    if (sauver) sauverConv();
    afficherFil();
  }

  /* =================================================================
     3. PROPOSITIONS DE MODIFICATION DU PROGRAMME
     ================================================================= */

  const ACTIONS = ['remplacer', 'series', 'reps', 'repos', 'ajouter', 'retirer'];
  const repsValides = (r) => /^\d{1,3}(\s*[-–]\s*\d{1,3})?$/.test(String(r || '').trim());

  /** Garde seulement les changements applicables au programme actif (l'IA peut se tromper) */
  function preparerProposition(p) {
    const prog = M.programmeActif();
    if (!p || !prog || !Array.isArray(p.changements)) return null;
    const changements = p.changements.filter((c) => {
      if (!c || !ACTIONS.includes(c.action)) return false;
      const seance = prog.seances.find((s) => s.id === c.seanceId) || prog.seances.find((s) => s.exercices.some((x) => x.uid === c.uid));
      if (!seance) return false;
      c.seanceId = seance.id;
      const ex = seance.exercices.find((x) => x.uid === c.uid);
      if (c.action === 'ajouter') return !!M.exo(c.nouvelExId);
      if (!ex) return false;
      if (c.action === 'remplacer') return !!M.exo(c.nouvelExId) && c.nouvelExId !== ex.exId;
      if (c.action === 'series') return c.series >= 1 && c.series <= 10;
      if (c.action === 'reps') return repsValides(c.reps);
      if (c.action === 'repos') return c.repos >= 15 && c.repos <= 600;
      return true;   // retirer
    }).slice(0, 8);
    return changements.length ? { programmeId: prog.id, resume: String(p.resume || '').slice(0, 300), changements } : null;
  }

  /** Phrase lisible pour un changement */
  function decrire(c, prog) {
    const seance = prog?.seances.find((s) => s.id === c.seanceId);
    const ex = seance?.exercices.find((x) => x.uid === c.uid);
    const n = (id) => esc(M.exo(id)?.nom || id);
    const ou = seance ? ` <small>(${esc(seance.nom)})</small>` : '';
    switch (c.action) {
      case 'remplacer': return `🔁 Remplacer <b>${n(ex?.exId)}</b> par <b>${n(c.nouvelExId)}</b>${ou}`;
      case 'series': return `🔢 <b>${n(ex?.exId)}</b> : ${ex?.series} → <b>${c.series} séries</b>${ou}`;
      case 'reps': return `🎯 <b>${n(ex?.exId)}</b> : ${esc(ex?.reps)} → <b>${esc(c.reps)} reps</b>${ou}`;
      case 'repos': return `⏱️ <b>${n(ex?.exId)}</b> : repos ${ex?.repos} s → <b>${c.repos} s</b>${ou}`;
      case 'ajouter': return `➕ Ajouter <b>${n(c.nouvelExId)}</b>${c.series ? ` · ${c.series} × ${esc(c.reps || '8-12')}` : ''}${ou}`;
      case 'retirer': return `➖ Retirer <b>${n(ex?.exId)}</b>${ou}`;
      default: return '';
    }
  }

  /** Applique une proposition validée par l'utilisateur */
  async function appliquer(i) {
    const m = conv.messages[i];
    const prog = m?.proposition && Base.get('programmes', m.proposition.programmeId);
    if (!prog) { toast('Programme introuvable'); return; }
    let n = 0;
    for (const c of m.proposition.changements) {
      const seance = prog.seances.find((s) => s.id === c.seanceId);
      if (!seance) continue;
      const idx = seance.exercices.findIndex((x) => x.uid === c.uid);
      const ex = seance.exercices[idx];
      if (c.action === 'ajouter' && M.exo(c.nouvelExId)) {
        seance.exercices.push({ uid: M.uid(), exId: c.nouvelExId, series: c.series >= 1 && c.series <= 10 ? c.series : 3, reps: repsValides(c.reps) ? c.reps.trim() : '8-12', poids: null, repos: c.repos >= 15 && c.repos <= 600 ? c.repos : 90, note: '', echauffement: !!M.exo(c.nouvelExId)?.echauffement, lieSuivant: false });
      } else if (!ex) continue;
      else if (c.action === 'remplacer' && M.exo(c.nouvelExId)) { ex.exId = c.nouvelExId; ex.poids = null; ex.echauffement = !!M.exo(c.nouvelExId)?.echauffement; }
      else if (c.action === 'series') ex.series = c.series;
      else if (c.action === 'reps') ex.reps = c.reps.trim();
      else if (c.action === 'repos') ex.repos = c.repos;
      else if (c.action === 'retirer') seance.exercices.splice(idx, 1);
      else continue;
      n++;
    }
    await Base.mettre('programmes', prog);
    m.etat = 'appliquee';
    sauverConv();
    afficherFil();
    toast(n ? `Programme mis à jour ✓ (${n} changement${n > 1 ? 's' : ''})` : 'Rien à changer');
    if (typeof Muscu !== 'undefined') Muscu.afficher?.();
  }

  function refuser(i) {
    const m = conv.messages[i];
    if (!m) return;
    m.etat = 'refusee';
    sauverConv();
    afficherFil();
  }

  /* =================================================================
     4. AFFICHAGE DU CHAT
     ================================================================= */

  async function ouvrir() {
    if (!active()) return;
    const promesse = ouvrirModale(`
      <div class="chat-ia">
        <div class="chat-entete">
          ${Recompenses.dessin('contente', 48)}
          <div><h2>${esc(nom())}</h2><small class="aide">Coach IA · réponses courtes</small></div>
          <button class="btn-icone" data-valeur="" aria-label="Fermer">✕</button>
        </div>
        <p class="chat-avertissement">${AVERTISSEMENT}</p>
        <div class="chat-fil" id="chat-fil" aria-live="polite"></div>
        <form class="chat-saisie" id="chat-form">
          <textarea id="chat-texte" rows="1" maxlength="1500" placeholder="Pose ta question…" aria-label="Ta question"></textarea>
          <button class="btn btn-principal" aria-label="Envoyer">➤</button>
        </form>
      </div>`, 'modale-pleine modale-chat');
    afficherFil();
    const champ = $('#chat-texte');
    $('#chat-form').addEventListener('submit', (ev) => { ev.preventDefault(); const t = champ.value; champ.value = ''; champ.style.height = ''; envoyer(t); });
    champ.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' && !ev.shiftKey && !ev.isComposing) { ev.preventDefault(); $('#chat-form').requestSubmit(); } });
    champ.addEventListener('input', () => { champ.style.height = ''; champ.style.height = Math.min(champ.scrollHeight, 120) + 'px'; });
    $('#chat-fil').addEventListener('click', (ev) => {
      const b = ev.target.closest('[data-chat]');
      if (!b) return;
      const i = Number(b.dataset.i);
      if (b.dataset.chat === 'appliquer') appliquer(i);
      if (b.dataset.chat === 'refuser') refuser(i);
      if (b.dataset.chat === 'suggestion') envoyer(b.textContent);
      if (b.dataset.chat === 'effacer') effacer();
    });
    await promesse;
  }

  async function effacer() {
    conv = { messages: [] };
    sauverConv();
    afficherFil();
  }

  function afficherFil() {
    const el = $('#chat-fil');
    if (!el) return;
    const prog = M.programmeActif();
    let html = '';
    if (!pret()) {
      html += `<p class="chat-systeme">🔑 Le coach IA a besoin de la sauvegarde en ligne : connecte-toi dans <b>Profil → Sauvegarde en ligne</b>.</p>`;
    }
    if (!conv.messages.length) {
      html += `<div class="chat-msg chat-ia-msg"><p>Salut ! Je suis ${esc(nom())} 🥝 Pose-moi une question sur un exercice, une douleur, un remplacement, ton alimentation, ou demande-moi un bilan.</p></div>
        <div class="puces chat-suggestions">${SUGGESTIONS.map((s) => `<button type="button" class="puce" data-chat="suggestion">${esc(s)}</button>`).join('')}</div>`;
    }
    html += conv.messages.map((m, i) => {
      if (m.role === 'systeme') return `<p class="chat-systeme">${esc(m.content)}</p>`;
      const corps = esc(m.content).replace(/\n/g, '<br>');
      let prop = '';
      if (m.proposition) {
        const lignes = m.proposition.changements.map((c) => `<li>${decrire(c, prog?.id === m.proposition.programmeId ? prog : Base.get('programmes', m.proposition.programmeId))}</li>`).join('');
        prop = `<div class="chat-proposition"><b>Proposition pour ton programme</b><ul>${lignes}</ul>
          ${m.etat === 'attente'
            ? `<div class="boutons-fiche"><button class="btn btn-lien" data-chat="refuser" data-i="${i}">Non merci</button><button class="btn btn-principal" data-chat="appliquer" data-i="${i}">✓ Appliquer</button></div>`
            : `<p class="aide">${m.etat === 'appliquee' ? '✅ Appliquée' : '✖️ Refusée'}</p>`}</div>`;
      }
      return `<div class="chat-msg ${m.role === 'user' ? 'chat-moi' : 'chat-ia-msg'}"><p>${corps}</p>${prop}</div>`;
    }).join('');
    if (envoiEnCours) html += `<div class="chat-msg chat-ia-msg chat-attente"><p><span></span><span></span><span></span></p></div>`;
    if (conv.messages.length) html += `<p class="chat-pied">${restants !== null ? `${restants} message(s) restant(s) aujourd’hui · ` : ''}<button type="button" class="btn-lien-petit" data-chat="effacer">effacer la conversation</button></p>`;
    el.innerHTML = html;
    el.scrollTop = el.scrollHeight;
    const bouton = $('#chat-form button');
    if (bouton) bouton.disabled = envoiEnCours || !pret();
  }

  /* =================================================================
     5. RÉGLAGES (dans la carte « Coach et mascotte »)
     ================================================================= */

  /** Bloc HTML ajouté à la carte des réglages du coach */
  function htmlReglages() {
    const r = reglagesCoach();
    const configure = typeof Sync !== 'undefined' && Sync.configure();
    return `<p class="titre-groupe">Coach IA</p>
      ${IOS.liste(`
        ${IOS.bascule('data-reglage-ia', 'Activer le coach IA', r.ia, configure ? '' : 'disabled')}
        ${r.ia ? IOS.rangee('ouvrir-chat', 'Parler au coach IA', { attr: 'data-action', media: `<span class="pastille-icone">${IOS.icone('bulle')}</span>` }) : ''}`)}
      <p class="pied-liste">${configure
        ? 'Optionnel. Un chat avec ta mascotte, propulsé par Claude (Anthropic). Il reçoit seulement un résumé de ton profil, de ton programme et de tes dernières séances. Il peut proposer des changements de programme : tu valides chacun.'
        : 'Optionnel. Nécessite d’abord la sauvegarde en ligne (voir le guide « Coach IA » du README).'}</p>`;
  }

  async function basculer(oui) {
    if (oui && !(await confirmer('Activer le coach IA ?',
      `Tes questions et un résumé de tes données (profil sans prénom ni e-mail, objectifs, programme, 5 dernières séances) seront envoyés à l'IA Claude d'Anthropic, via ton serveur Supabase.<br><br>${AVERTISSEMENT}`, 'Activer', false))) {
      Recompenses.afficherReglages();
      return;
    }
    const r = reglagesCoach();
    r.ia = !!oui;
    enregistrerReglagesCoach(r);
    Recompenses.afficherReglages();
    Accueil.afficher();
    if (oui && !Sync.connecte()) toast('Connecte-toi dans « Sauvegarde en ligne » pour utiliser le coach IA');
  }

  return { active, pret, ouvrir, envoyer, htmlReglages, basculer, contexte, preparerProposition };
})();
