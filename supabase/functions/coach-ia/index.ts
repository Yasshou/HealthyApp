// =====================================================================
//  MON PLAN REPAS — fonction serveur « coach-ia » (Supabase Edge Function)
//  ---------------------------------------------------------------------
//  Rôle : garder la clé API Anthropic SECRÈTE. L'app n'a jamais la clé :
//  elle envoie la question ici, cette fonction vérifie que tu es connecté,
//  compte le message (limite par jour et par mois), appelle Claude et
//  renvoie la réponse.
//
//  Réglages (Supabase → Edge Functions → Secrets) :
//    ANTHROPIC_API_KEY  (obligatoire) ta clé créée sur console.anthropic.com
//    LIMITE_JOUR        (facultatif)  messages par jour, 20 par défaut
//    LIMITE_MOIS        (facultatif)  messages par mois, 300 par défaut
//    MODELE_IA          (facultatif)  modèle Claude, claude-opus-5-5 par défaut
//                                     (claude-haiku-5-5 coûte bien moins cher)
//  Le compteur vient de supabase/coach-ia.sql (à installer avant).
// =====================================================================

import Anthropic from "npm:@anthropic-ai/sdk";

const MODELE = Deno.env.get("MODELE_IA") || "claude-opus-5-5";
const LIMITE_JOUR = Number(Deno.env.get("LIMITE_JOUR")) || 20;
const LIMITE_MOIS = Number(Deno.env.get("LIMITE_MOIS")) || 300;

// Tailles maximales acceptées (pour éviter les envois énormes et coûteux)
const MAX_MESSAGES = 12;          // seulement les derniers échanges du chat
const MAX_CAR_MESSAGE = 1500;
const MAX_CAR_CONTEXTE = 16000;
const MAX_CAR_CATALOGUE = 16000;

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const repondre = (statut: number, corps: unknown) =>
  new Response(JSON.stringify(corps), { status: statut, headers: { ...CORS, "Content-Type": "application/json" } });

// ---------- Personnalité et règles du coach ----------
const consignes = (nomMascotte: string) => `Tu es ${nomMascotte}, la mascotte coach de l'app « Mon Plan Repas » (nutrition + musculation).
Personnalité : enthousiaste, bienveillante, encourageante, un brin d'humour, jamais culpabilisante. Tu tutoies.
Réponds TOUJOURS en français, brièvement : 2 à 5 phrases courtes (120 mots maximum), lisibles sur un téléphone à la salle. Pas de titres, pas de tableaux ; une petite liste à puces seulement si c'est vraiment utile.
Tu reçois un résumé des données de l'utilisateur (profil, objectifs, programme actif, dernières séances). Appuie-toi dessus, sans tout répéter. Dans le programme, chaque exercice est écrit « uid · exId · séries x reps · repos ».
Sujets : technique d'un exercice, remplacement d'exercice, douleurs, récupération, alimentation et macros, bilan de progression.
Douleur ou blessure : conseille d'arrêter l'exercice qui fait mal, propose une alternative sans douleur si c'est raisonnable, et rappelle clairement que tu ne remplaces pas un médecin ou un kinésithérapeute ; une douleur vive, qui dure ou qui empire doit être montrée à un professionnel. Ne pose jamais de diagnostic.
Pas de conseils dangereux (régimes très bas en calories, produits dopants, charges excessives).
Modifier le programme : tu ne peux rien changer toi-même. Si un changement du programme actif est utile (ou demandé), appelle l'outil proposer_modification ; l'utilisateur validera ou refusera chaque proposition dans l'app. Utilise UNIQUEMENT les identifiants (seanceId, uid, exId) présents dans le contexte et le catalogue. Dans ton texte, explique en une phrase pourquoi tu proposes ce changement.
Si la question sort du sport et de la nutrition, ramène gentiment la conversation vers ces sujets.`;

// ---------- Outil : proposition de modification du programme ----------
const OUTIL_PROPOSITION = {
  name: "proposer_modification",
  description:
    "Propose une ou plusieurs modifications du programme actif de l'utilisateur. Rien n'est appliqué sans sa validation dans l'app. " +
    "Actions : remplacer (change l'exercice uid par nouvelExId), series / reps / repos (change ce réglage pour l'exercice uid), " +
    "ajouter (ajoute nouvelExId à la séance seanceId), retirer (retire l'exercice uid). " +
    "Champs inutiles pour l'action : chaîne vide ou 0.",
  strict: true,
  input_schema: {
    type: "object",
    additionalProperties: false,
    required: ["resume", "changements"],
    properties: {
      resume: { type: "string", description: "Résumé en une phrase de la proposition, en français." },
      changements: {
        type: "array",
        items: {
          type: "object",
          additionalProperties: false,
          required: ["action", "seanceId", "uid", "nouvelExId", "series", "reps", "repos"],
          properties: {
            action: { type: "string", enum: ["remplacer", "series", "reps", "repos", "ajouter", "retirer"] },
            seanceId: { type: "string", description: "id de la séance du programme concernée" },
            uid: { type: "string", description: "uid de l'exercice dans le programme (vide pour ajouter)" },
            nouvelExId: { type: "string", description: "exId du catalogue pour remplacer ou ajouter, sinon vide" },
            series: { type: "integer", description: "nombre de séries (ajouter, series), sinon 0" },
            reps: { type: "string", description: "fourchette de répétitions comme « 8-12 » (ajouter, reps), sinon vide" },
            repos: { type: "integer", description: "repos en secondes (ajouter, repos), sinon 0" },
          },
        },
      },
    },
  },
};

const coupe = (t: unknown, max: number) => String(t ?? "").slice(0, max);

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  if (req.method !== "POST") return repondre(405, { code: "methode", message: "POST uniquement" });

  const cleApi = Deno.env.get("ANTHROPIC_API_KEY");
  if (!cleApi) return repondre(500, { code: "config", message: "Clé ANTHROPIC_API_KEY absente des secrets Supabase." });

  // 1. Qui appelle ? On compte le message AVEC le jeton de l'utilisateur :
  //    si le jeton n'est pas valide, Supabase refuse (personne d'autre ne peut utiliser ta clé).
  const auth = req.headers.get("Authorization") || "";
  const apikey = req.headers.get("apikey") || Deno.env.get("SUPABASE_ANON_KEY") || "";
  if (!auth.startsWith("Bearer ")) return repondre(401, { code: "auth", message: "Connexion requise." });
  const rep = await fetch(`${Deno.env.get("SUPABASE_URL")}/rest/v1/rpc/ia_consommer`, {
    method: "POST",
    headers: { apikey, Authorization: auth, "Content-Type": "application/json" },
    body: JSON.stringify({ limite_jour: LIMITE_JOUR, limite_mois: LIMITE_MOIS }),
  });
  if (rep.status === 401 || rep.status === 403) return repondre(401, { code: "auth", message: "Connexion expirée : reconnecte-toi." });
  if (!rep.ok) return repondre(500, { code: "compteur", message: "Compteur introuvable : as-tu installé supabase/coach-ia.sql ?" });
  const restants = Number(await rep.json());
  if (restants < 0) return repondre(429, { code: "limite", message: "Limite de messages atteinte pour aujourd'hui (ou ce mois-ci)." });

  // 2. Lecture et nettoyage de la demande
  let corps: { messages?: { role: string; content: string }[]; contexte?: string; catalogue?: string; nomMascotte?: string };
  try { corps = await req.json(); } catch { return repondre(400, { code: "format", message: "Demande illisible." }); }
  const messages: Anthropic.Beta.BetaMessageParam[] = (Array.isArray(corps.messages) ? corps.messages : [])
    .filter((m) => (m.role === "user" || m.role === "assistant") && typeof m.content === "string" && m.content.trim())
    .slice(-MAX_MESSAGES)
    .map((m) => ({ role: m.role as "user" | "assistant", content: coupe(m.content, MAX_CAR_MESSAGE) }));
  while (messages.length && messages[0].role !== "user") messages.shift();   // l'échange doit commencer par l'utilisateur
  if (!messages.length || messages[messages.length - 1].role !== "user") return repondre(400, { code: "format", message: "Question manquante." });

  // 3. Appel à Claude
  const client = new Anthropic({ apiKey: cleApi });
  const estHaiku = MODELE.includes("haiku");
  try {
    // Paramètres de la requête (objet simple : compatible avec toutes les versions du SDK)
    const parametres: Record<string, unknown> = {
      model: MODELE,
      max_tokens: 3000,
      output_config: { effort: "low" },          // réponses courtes de chat : peu de réflexion, coût réduit
      system: [
        { type: "text", text: consignes(coupe(corps.nomMascotte, 20) || "Kiwi") },
        { type: "text", text: "Catalogue des exercices (exId : nom) :\n" + coupe(corps.catalogue, MAX_CAR_CATALOGUE) },
        { type: "text", text: "Données de l'utilisateur (JSON) :\n" + coupe(corps.contexte, MAX_CAR_CONTEXTE) },
      ],
      tools: [OUTIL_PROPOSITION],
      messages,
      // Si le modèle principal refuse une demande, un autre modèle prend le relais (pas disponible sur Haiku)
      ...(estHaiku ? {} : { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" }),
    };
    const reponse = (await client.beta.messages.create(parametres as never)) as Anthropic.Beta.BetaMessage;

    if (reponse.stop_reason === "refusal") {
      return repondre(200, { texte: "Je préfère ne pas répondre à ça. Pose-moi plutôt une question sur ton entraînement ou ton alimentation ! 💪", proposition: null, restants });
    }
    let texte = "";
    let proposition: unknown = null;
    for (const bloc of reponse.content) {
      if (bloc.type === "text") texte += bloc.text;
      else if (bloc.type === "tool_use" && bloc.name === "proposer_modification" && !proposition) proposition = bloc.input;
    }
    if (!texte.trim() && proposition) texte = (proposition as { resume?: string }).resume || "J'ai une proposition pour ton programme :";
    return repondre(200, { texte: texte.trim(), proposition, restants });
  } catch (e) {
    if (e instanceof Anthropic.AuthenticationError) return repondre(500, { code: "config", message: "Clé API Anthropic refusée : vérifie ANTHROPIC_API_KEY." });
    if (e instanceof Anthropic.RateLimitError) return repondre(503, { code: "occupe", message: "L'IA est très demandée : réessaie dans une minute." });
    if (e instanceof Anthropic.APIError) {
      console.error("Erreur Anthropic", e.status, e.message);
      return repondre(502, { code: "ia", message: e.status === 400 ? "Demande refusée par l'IA (crédit épuisé ?)." : "L'IA ne répond pas pour le moment." });
    }
    console.error(e);
    return repondre(500, { code: "inconnu", message: "Erreur inattendue." });
  }
});
