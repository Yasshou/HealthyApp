// =====================================================================
//  MON PLAN REPAS — fonction serveur « supprimer-compte » (Supabase Edge Function)
//  ---------------------------------------------------------------------
//  Rôle : supprimer DÉFINITIVEMENT le compte de la personne connectée et
//  toutes ses données en ligne. Apple l'exige pour publier une app qui
//  permet de créer un compte.
//
//  Pourquoi une fonction serveur ? Supprimer un compte demande la clé
//  « service_role », qui a tous les droits : elle ne doit JAMAIS être dans
//  l'app. Supabase la donne automatiquement aux fonctions serveur
//  (SUPABASE_SERVICE_ROLE_KEY), rien à régler.
//
//  Sécurité : la fonction ne supprime que le compte du jeton envoyé
//  (la personne connectée), jamais un autre.
// =====================================================================

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const repondre = (statut: number, corps: unknown) =>
  new Response(JSON.stringify(corps), { status: statut, headers: { ...CORS, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return repondre(405, { message: "Méthode non autorisée." });

  const url = Deno.env.get("SUPABASE_URL");
  const anon = Deno.env.get("SUPABASE_ANON_KEY") || "";
  const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !service) return repondre(500, { message: "Configuration du serveur incomplète." });

  // 1. Qui fait la demande ? Supabase vérifie le jeton de connexion.
  const auth = req.headers.get("Authorization") || "";
  if (!auth.startsWith("Bearer ")) return repondre(401, { code: "auth", message: "Connexion requise." });
  const qui = await fetch(`${url}/auth/v1/user`, { headers: { apikey: anon, Authorization: auth } });
  if (!qui.ok) return repondre(401, { code: "auth", message: "Connexion expirée : reconnecte-toi." });
  const { id } = await qui.json();
  if (!id) return repondre(401, { code: "auth", message: "Compte introuvable." });

  const admin = { apikey: service, Authorization: `Bearer ${service}` };

  // 2. Ses données (menus, séances, photos…) : effacées explicitement…
  const docs = await fetch(`${url}/rest/v1/docs?user_id=eq.${encodeURIComponent(id)}`, { method: "DELETE", headers: admin });
  if (!docs.ok && docs.status !== 404) return repondre(500, { message: "Effacement des données impossible, réessaie." });

  // 3. … puis le compte lui-même (le compteur du coach IA part avec : « on delete cascade »)
  const compte = await fetch(`${url}/auth/v1/admin/users/${encodeURIComponent(id)}`, { method: "DELETE", headers: admin });
  if (!compte.ok) return repondre(500, { message: "Suppression du compte impossible, réessaie." });

  return repondre(200, { ok: true });
});
