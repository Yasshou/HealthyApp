-- =====================================================================
--  MON PLAN REPAS — installation de la base Supabase (à coller UNE fois)
--  Supabase → SQL Editor → New query → coller tout ce fichier → Run
--
--  Une seule table « docs » : chaque donnée de l'app (menus, séances,
--  pesées, badges…) est une ligne. Chaque ligne appartient à un
--  utilisateur, et la sécurité « Row Level Security » (RLS) garantit
--  que personne d'autre que toi ne peut la lire ou la modifier.
-- =====================================================================

create table if not exists public.docs (
  user_id     uuid        not null default auth.uid() references auth.users (id) on delete cascade,
  col         text        not null,              -- collection : 'seances', 'poids', 'nutrition'…
  id          text        not null,              -- identifiant de la donnée dans l'app
  maj         bigint      not null,              -- date de modification sur le téléphone (ms)
  suppr       boolean     not null default false,-- donnée supprimée (on garde une trace)
  data        jsonb,                             -- le contenu
  serveur_maj timestamptz not null default clock_timestamp(),  -- date d'arrivée sur le serveur
  primary key (user_id, col, id)
);

create index if not exists docs_user_serveur_maj on public.docs (user_id, serveur_maj);

-- ---------- Sécurité : chacun ne voit QUE ses propres lignes ----------
alter table public.docs enable row level security;

drop policy if exists "lire mes donnees"      on public.docs;
drop policy if exists "ajouter mes donnees"   on public.docs;
drop policy if exists "modifier mes donnees"  on public.docs;
drop policy if exists "supprimer mes donnees" on public.docs;

create policy "lire mes donnees"      on public.docs for select to authenticated using (auth.uid() = user_id);
create policy "ajouter mes donnees"   on public.docs for insert to authenticated with check (auth.uid() = user_id);
create policy "modifier mes donnees"  on public.docs for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "supprimer mes donnees" on public.docs for delete to authenticated using (auth.uid() = user_id);

-- Les visiteurs non connectés n'ont accès à rien
revoke all on public.docs from anon;
grant select, insert, update, delete on public.docs to authenticated;

-- ---------- Envoi des modifications : « la plus récente gagne » ----------
-- Reçoit une liste de lignes et ne remplace une ligne existante que si la
-- version envoyée est PLUS RÉCENTE (maj plus grand). Tourne avec les droits
-- de l'utilisateur connecté : la sécurité RLS s'applique.
create or replace function public.sync_pousser(lignes jsonb)
returns integer
language plpgsql
security invoker
set search_path = public
as $$
declare
  n integer;
begin
  insert into public.docs (user_id, col, id, maj, suppr, data, serveur_maj)
  select auth.uid(), l->>'col', l->>'id', (l->>'maj')::bigint,
         coalesce((l->>'suppr')::boolean, false), l->'data', clock_timestamp()
  from jsonb_array_elements(lignes) as l
  on conflict (user_id, col, id) do update
    set maj = excluded.maj, suppr = excluded.suppr, data = excluded.data, serveur_maj = clock_timestamp()
    where public.docs.maj < excluded.maj;
  get diagnostics n = row_count;
  return n;
end;
$$;

revoke all on function public.sync_pousser(jsonb) from public, anon;
grant execute on function public.sync_pousser(jsonb) to authenticated;
