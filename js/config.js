/* =====================================================================
   CONFIGURATION DE LA SAUVEGARDE EN LIGNE (Supabase)
   ---------------------------------------------------------------------
   Laisse vide pour utiliser l'app SANS compte (tout reste sur le téléphone).
   Pour l'activer, suis le guide « Sauvegarde en ligne » du README.md.

   url     : Supabase → Project Settings → Data API → Project URL
             (ex. https://abcdefghijkl.supabase.co)
   cleAnon : Supabase → Project Settings → API Keys → clé « publishable »
             (commence par sb_publishable_…) ou, sur les anciens projets,
             la clé « anon public ».

   🔐 Ces deux valeurs sont PUBLIQUES par conception : elles servent
      seulement à « frapper à la porte ». Ce qui protège tes données, c'est
      la connexion (code reçu par e-mail) + la sécurité Row Level Security
      installée par supabase/installation.sql.
      ⚠️ Ne mets JAMAIS ici la clé « secret » ou « service_role ».

   google  : mets true seulement si tu as configuré la connexion Google
             dans Supabase (optionnel, voir README).
   ===================================================================== */

const CONFIG_SYNC = {
  url: 'https://rnghabpmpfjeddrngmyv.supabase.co/rest/v1/',
  cleAnon: 'sb_publishable_jNBqtYdWYJrKbGNVbV16tg_eggraAI-',
  google: false
};
