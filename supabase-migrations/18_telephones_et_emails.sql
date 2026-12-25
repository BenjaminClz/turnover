-- =========================================================
-- Migration 18 : téléphones privés et préférences d'e-mail
-- À exécuter une fois dans Supabase > SQL Editor (peut être relancée sans risque)
-- =========================================================
-- Avant : le téléphone était dans "profiles", une table que les autres membres
-- peuvent lire. Il passe dans une table que seul son propriétaire peut lire.
begin;

-- 1) Table privée : une ligne par compte
create table if not exists public.profils_prives (
  id uuid primary key references auth.users(id) on delete cascade,
  telephone text,
  email_messages boolean not null default true,  -- e-mail à la réception d'un message
  email_offres boolean not null default true     -- e-mail du lundi avec les offres
);

alter table public.profils_prives enable row level security;

drop policy if exists "Chacun lit ses informations privées" on public.profils_prives;
create policy "Chacun lit ses informations privées"
  on public.profils_prives for select to authenticated using (auth.uid() = id);

drop policy if exists "Chacun crée ses informations privées" on public.profils_prives;
create policy "Chacun crée ses informations privées"
  on public.profils_prives for insert to authenticated with check (auth.uid() = id);

drop policy if exists "Chacun modifie ses informations privées" on public.profils_prives;
create policy "Chacun modifie ses informations privées"
  on public.profils_prives for update to authenticated using (auth.uid() = id) with check (auth.uid() = id);

revoke all on public.profils_prives from anon, authenticated;
grant select, insert, update on public.profils_prives to authenticated;
grant all on public.profils_prives to service_role;

-- 2) Copie des numéros existants
insert into public.profils_prives (id, telephone)
select p.id, p.telephone
from public.profiles p
join auth.users u on u.id = p.id
on conflict (id) do update
  set telephone = coalesce(excluded.telephone, public.profils_prives.telephone);

-- 3) Tout numéro écrit dans "profiles" (inscription, modification du compte) est
--    déplacé aussitôt : le reste du site n'a rien à changer.
create or replace function public.deplacer_telephone()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.telephone is not null then
    insert into public.profils_prives (id, telephone) values (new.id, new.telephone)
    on conflict (id) do update set telephone = excluded.telephone;
    new.telephone := null;
  end if;
  return new;
end;
$$;

alter table public.profiles alter column telephone drop not null;

drop trigger if exists deplacer_telephone on public.profiles;
create trigger deplacer_telephone
  before insert or update on public.profiles
  for each row execute function public.deplacer_telephone();

-- 4) Effacement des numéros de la table lisible par tous, seulement s'ils ont été copiés
update public.profiles p set telephone = null
where p.telephone is not null
  and exists (select 1 from public.profils_prives v where v.id = p.id and v.telephone is not null);

-- 5) Un membre peut modifier sa propre ligne dans "profiles". Sans ce verrou, il pourrait
--    aussi s'y déclarer administrateur, club vérifié, ou lever sa suspension.
create or replace function public.proteger_champs_admin()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  -- Supabase, le serveur du site et les administrateurs gardent la main
  if auth.uid() is null
     or exists (select 1 from public.profiles where id = auth.uid() and is_admin) then
    return new;
  end if;
  if tg_op = 'INSERT' then
    new.is_admin := false; new.verified := false; new.suspended := false;
  else
    new.is_admin := old.is_admin; new.verified := old.verified; new.suspended := old.suspended;
  end if;
  return new;
end;
$$;

drop trigger if exists proteger_champs_admin on public.profiles;
do $$
begin
  if (select count(*) from information_schema.columns
      where table_schema = 'public' and table_name = 'profiles'
        and column_name in ('is_admin', 'verified', 'suspended')) = 3 then
    create trigger proteger_champs_admin
      before insert or update on public.profiles
      for each row execute function public.proteger_champs_admin();
  end if;
end;
$$;

commit;

notify pgrst, 'reload schema';

-- Résultat attendu : 0 dans la première colonne
select
  (select count(*) from public.profiles where telephone is not null) as numeros_encore_lisibles,
  (select count(*) from public.profils_prives where telephone is not null) as numeros_proteges;
