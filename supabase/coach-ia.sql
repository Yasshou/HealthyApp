-- =====================================================================
--  MON PLAN REPAS — compteur du coach IA (à coller UNE fois, après
--  installation.sql) : Supabase → SQL Editor → New query → coller → Run
--
--  Sert à LIMITER le nombre de messages envoyés à l'IA, pour maîtriser
--  la facture Anthropic. La fonction « coach-ia » appelle ia_consommer()
--  avant chaque message : au-delà de la limite, l'IA n'est pas appelée.
-- =====================================================================

create table if not exists public.ia_usage (
  user_id uuid    not null default auth.uid() references auth.users (id) on delete cascade,
  jour    date    not null,
  nb      integer not null default 0,
  primary key (user_id, jour)
);

-- Sécurité : chacun ne peut que LIRE son propre compteur (jamais le modifier)
alter table public.ia_usage enable row level security;
drop policy if exists "lire mon compteur ia" on public.ia_usage;
create policy "lire mon compteur ia" on public.ia_usage for select to authenticated using (auth.uid() = user_id);
revoke all on public.ia_usage from anon, authenticated;
grant select on public.ia_usage to authenticated;

-- Compte un message si les limites le permettent.
-- Renvoie le nombre de messages restants aujourd'hui, ou -1 si une limite
-- (par jour ou par mois) est atteinte.
create or replace function public.ia_consommer(limite_jour integer, limite_mois integer)
returns integer
language plpgsql
security definer            -- seule cette fonction peut écrire dans le compteur
set search_path = public
as $$
declare
  moi uuid := auth.uid();
  aujourdhui integer;
  ce_mois integer;
begin
  if moi is null then
    raise exception 'Non connecté' using errcode = '28000';
  end if;

  select coalesce(sum(nb), 0) into ce_mois from public.ia_usage
   where user_id = moi and jour >= date_trunc('month', current_date)::date;
  select coalesce(max(nb), 0) into aujourdhui from public.ia_usage
   where user_id = moi and jour = current_date;

  if aujourdhui >= limite_jour or ce_mois >= limite_mois then
    return -1;
  end if;

  insert into public.ia_usage (user_id, jour, nb) values (moi, current_date, 1)
  on conflict (user_id, jour) do update set nb = public.ia_usage.nb + 1;

  return limite_jour - aujourdhui - 1;
end;
$$;

revoke all on function public.ia_consommer(integer, integer) from public, anon;
grant execute on function public.ia_consommer(integer, integer) to authenticated;
