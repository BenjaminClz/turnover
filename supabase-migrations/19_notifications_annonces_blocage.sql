-- =========================================================
-- Migration 19 : notifications sur l'appareil, annonces à jour, blocage
-- À exécuter une fois dans Supabase > SQL Editor (peut être relancée sans risque)
-- =========================================================
begin;

-- ---------------------------------------------------------
-- 1) Notifications sur le téléphone ou l'ordinateur
-- ---------------------------------------------------------
-- Clé qui signe les notifications : créée ici une fois pour toutes, lue par le serveur du site
create table if not exists public.cles_serveur (
  nom text primary key,
  valeur text not null
);
alter table public.cles_serveur enable row level security;
revoke all on public.cles_serveur from anon, authenticated;
grant all on public.cles_serveur to service_role;

insert into public.cles_serveur (nom, valeur)
values ('vapid', replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', ''))
on conflict (nom) do nothing;

-- Un appareil par ligne. Seul le serveur du site y accède.
create table if not exists public.appareils (
  endpoint text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);
create index if not exists appareils_user_id_idx on public.appareils (user_id);
alter table public.appareils enable row level security;
revoke all on public.appareils from anon, authenticated;
grant all on public.appareils to service_role;

-- Mémoire des envois, pour ne jamais prévenir deux fois de la même chose
create table if not exists public.envois (
  cle text primary key,
  created_at timestamptz not null default now()
);
alter table public.envois enable row level security;
revoke all on public.envois from anon, authenticated;
grant all on public.envois to service_role;

-- ---------------------------------------------------------
-- 2) Annonces : « Toujours d'actualité ? » au bout de 60 jours,
--    masquées 14 jours plus tard sans réponse du club
-- ---------------------------------------------------------
do $$
begin
  if not exists (select 1 from information_schema.columns
                 where table_schema = 'public' and table_name = 'club_needs' and column_name = 'confirmee_le') then
    alter table public.club_needs add column confirmee_le timestamptz not null default now();
    -- Les annonces déjà anciennes ne disparaissent pas d'un coup : le club a 14 jours pour répondre
    update public.club_needs
      set confirmee_le = greatest(coalesce(created_at, now()), now() - interval '60 days');
  end if;
end;
$$;

-- Pages publiques : uniquement les annonces à jour
create or replace view public.public_club_needs as
select n.id, n.owner_id, n.club, n.besoin_type, n.sport, n.poste, n.niveau,
       n.ville, n.urgence, n.details, n.specialite, n.type_mission,
       n.remuneration, n.created_at
from public.club_needs n
where n.confirmee_le > now() - interval '74 days';

grant select on public.public_club_needs to anon, authenticated;

-- ---------------------------------------------------------
-- 3) Bloquer un membre
-- ---------------------------------------------------------
create table if not exists public.blocages (
  bloqueur uuid not null references public.profiles(id) on delete cascade,
  bloque uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (bloqueur, bloque),
  check (bloqueur <> bloque)
);
create index if not exists blocages_bloque_idx on public.blocages (bloque);
alter table public.blocages enable row level security;

-- Chacun ne voit et ne gère que ses propres blocages : la personne bloquée n'en est pas informée
drop policy if exists "Chacun voit ses blocages" on public.blocages;
create policy "Chacun voit ses blocages"
  on public.blocages for select to authenticated using (auth.uid() = bloqueur);
drop policy if exists "Chacun bloque en son nom" on public.blocages;
create policy "Chacun bloque en son nom"
  on public.blocages for insert to authenticated with check (auth.uid() = bloqueur);
drop policy if exists "Chacun débloque ses blocages" on public.blocages;
create policy "Chacun débloque ses blocages"
  on public.blocages for delete to authenticated using (auth.uid() = bloqueur);
revoke all on public.blocages from anon, authenticated;
grant select, insert, delete on public.blocages to authenticated;
grant all on public.blocages to service_role;

create or replace function public.est_bloque(a uuid, b uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.blocages
                 where (bloqueur = a and bloque = b) or (bloqueur = b and bloque = a));
$$;
revoke execute on function public.est_bloque(uuid, uuid) from public, anon, authenticated;
grant execute on function public.est_bloque(uuid, uuid) to service_role;

-- Comptes à masquer pour la personne connectée : ceux qu'elle bloque et ceux qui la bloquent
create or replace function public.comptes_masques()
returns setof uuid language sql stable security definer set search_path = '' as $$
  select bloque from public.blocages where bloqueur = auth.uid()
  union
  select bloqueur from public.blocages where bloque = auth.uid();
$$;
revoke execute on function public.comptes_masques() from public, anon;
grant execute on function public.comptes_masques() to authenticated;

-- Le refus se fait dans la base : impossible à contourner depuis le navigateur
create or replace function public.refuser_message_bloque()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  autre uuid;
begin
  select case when c.participant_1 = new.sender_id then c.participant_2 else c.participant_1 end
    into autre from public.conversations c where c.id = new.conversation_id;
  if public.est_bloque(new.sender_id, autre) then
    raise exception 'Envoi impossible à ce membre' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
drop trigger if exists refuser_message_bloque on public.messages;
create trigger refuser_message_bloque before insert on public.messages
  for each row execute function public.refuser_message_bloque();

create or replace function public.refuser_conversation_bloquee()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if public.est_bloque(new.participant_1, new.participant_2) then
    raise exception 'Envoi impossible à ce membre' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
drop trigger if exists refuser_conversation_bloquee on public.conversations;
create trigger refuser_conversation_bloquee before insert on public.conversations
  for each row execute function public.refuser_conversation_bloquee();

create or replace function public.refuser_abonnement_bloque()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if public.est_bloque(new.follower_id, new.following_id) then
    raise exception 'Abonnement impossible à ce membre' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
drop trigger if exists refuser_abonnement_bloque on public.follows;
create trigger refuser_abonnement_bloque before insert on public.follows
  for each row execute function public.refuser_abonnement_bloque();

create or replace function public.refuser_commentaire_bloque()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if public.est_bloque(new.author_id, (select p.author_id from public.posts p where p.id = new.post_id)) then
    raise exception 'Commentaire impossible sur cette publication' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
drop trigger if exists refuser_commentaire_bloque on public.post_comments;
create trigger refuser_commentaire_bloque before insert on public.post_comments
  for each row execute function public.refuser_commentaire_bloque();

-- Une personne bloquée ne peut plus faire sonner la cloche de l'autre
create or replace function public.ignorer_notification_bloquee()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is not null and public.est_bloque(auth.uid(), new.user_id) then
    return null;
  end if;
  return new;
end;
$$;
drop trigger if exists ignorer_notification_bloquee on public.notifications;
create trigger ignorer_notification_bloquee before insert on public.notifications
  for each row execute function public.ignorer_notification_bloquee();

-- Bloquer quelqu'un supprime l'abonnement dans les deux sens
create or replace function public.rompre_abonnements()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  delete from public.follows
  where (follower_id = new.bloqueur and following_id = new.bloque)
     or (follower_id = new.bloque and following_id = new.bloqueur);
  return new;
end;
$$;
drop trigger if exists rompre_abonnements on public.blocages;
create trigger rompre_abonnements after insert on public.blocages
  for each row execute function public.rompre_abonnements();

commit;

notify pgrst, 'reload schema';

-- Résultat attendu : « prête », puis le nombre d'annonces visibles et à confirmer
select
  (select case when length(valeur) = 64 then 'prête' else 'à revoir' end from public.cles_serveur where nom = 'vapid') as cle_notifications,
  (select count(*) from public.public_club_needs) as annonces_visibles,
  (select count(*) from public.club_needs where confirmee_le <= now() - interval '60 days') as annonces_a_confirmer;
