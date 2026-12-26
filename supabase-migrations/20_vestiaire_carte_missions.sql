-- =========================================================
-- Migration 20 : le vestiaire, la carte, les missions, les essais
-- À exécuter une fois dans Supabase > SQL Editor (peut être relancée sans risque)
-- =========================================================
begin;

-- ---------------------------------------------------------
-- 1) Page du club : maillot, adresse courte, fiche de l'annuaire
-- ---------------------------------------------------------
alter table public.profiles add column if not exists couleur1 text;
alter table public.profiles add column if not exists couleur2 text;
alter table public.profiles add column if not exists motif text;
alter table public.profiles add column if not exists adresse_page text;  -- turnover-sport.fr/c/rc-annemasse
alter table public.profiles add column if not exists siren text;         -- fiche de l'annuaire public

alter table public.profiles drop constraint if exists maillot_valide;
alter table public.profiles add constraint maillot_valide check (
  (couleur1 is null or couleur1 ~ '^#[0-9a-f]{6}$') and (couleur2 is null or couleur2 ~ '^#[0-9a-f]{6}$')
  and (motif is null or motif in ('uni', 'cerceaux', 'bande', 'rayures', 'moities', 'epaules'))
  and (siren is null or siren ~ '^[0-9]{9}$'));

create unique index if not exists profiles_adresse_page_idx on public.profiles (adresse_page) where adresse_page is not null;
create unique index if not exists profiles_siren_idx on public.profiles (siren) where siren is not null;

create or replace function public.adresse_simple(texte text)
returns text language sql immutable set search_path = '' as $$
  select left(trim(both '-' from regexp_replace(
    translate(lower(coalesce(texte, '')), 'àâäáãéèêëíìîïóòôöõúùûüçñ''’', 'aaaaaeeeeiiiiooooouuuucn--'),
    '[^a-z0-9]+', '-', 'g')), 60);
$$;

-- Attribuée une fois, à la création : les liens déjà partagés continuent de marcher si le club change de nom
create or replace function public.attribuer_adresse_page()
returns trigger language plpgsql security definer set search_path = '' as $$
declare base text; essai text; n int := 1;
begin
  if new.role is distinct from 'club' then new.adresse_page := null; new.siren := null; return new; end if;
  if tg_op = 'UPDATE' and old.adresse_page is not null then new.adresse_page := old.adresse_page; return new; end if;
  base := public.adresse_simple(new.nom);
  if base = '' then return new; end if;
  essai := base;
  while exists (select 1 from public.profiles where adresse_page = essai and id <> new.id) loop
    n := n + 1; essai := base || '-' || n;
  end loop;
  new.adresse_page := essai;
  return new;
end;
$$;
drop trigger if exists attribuer_adresse_page on public.profiles;
create trigger attribuer_adresse_page before insert or update on public.profiles
  for each row execute function public.attribuer_adresse_page();

-- Clubs existants : celui qui a déjà des annonces passe en premier
do $$
declare c record;
begin
  for c in select p.id from public.profiles p where p.role = 'club' and p.adresse_page is null
           order by (select count(*) from public.club_needs n where n.owner_id = p.id) desc, p.id loop
    update public.profiles set nom = nom where id = c.id;
  end loop;
end;
$$;

create or replace view public.public_club_profiles as
select p.id, p.nom, p.avatar_path, p.adresse, p.infrastructures,
       p.adresse_page, p.couleur1, p.couleur2, p.motif, p.siren, p.latitude, p.longitude, p.verified
from public.profiles p
where p.role = 'club';
grant select on public.public_club_profiles to anon, authenticated;

-- ---------------------------------------------------------
-- 2) L'équipe : joueurs, staff et bénévoles rattachés à leur club
-- ---------------------------------------------------------
create table if not exists public.equipe (
  club uuid not null references public.profiles(id) on delete cascade,
  membre uuid not null references public.profiles(id) on delete cascade,
  statut text not null default 'demande' check (statut in ('demande', 'membre')),
  fonction text check (char_length(fonction) <= 40),
  numero smallint check (numero between 1 and 99),
  visible boolean not null default true,
  cree_le timestamptz not null default now(),
  primary key (club, membre),
  check (club <> membre)
);
create index if not exists equipe_membre_idx on public.equipe (membre);
alter table public.equipe enable row level security;

drop policy if exists "Équipe visible" on public.equipe;
create policy "Équipe visible" on public.equipe for select to authenticated
  using ((statut = 'membre' and visible) or auth.uid() in (club, membre));
drop policy if exists "Demander à rejoindre" on public.equipe;
create policy "Demander à rejoindre" on public.equipe for insert to authenticated
  with check (auth.uid() = membre and statut = 'demande');
drop policy if exists "Le club et le membre modifient" on public.equipe;
create policy "Le club et le membre modifient" on public.equipe for update to authenticated
  using (auth.uid() in (club, membre)) with check (auth.uid() in (club, membre));
drop policy if exists "Le club et le membre retirent" on public.equipe;
create policy "Le club et le membre retirent" on public.equipe for delete to authenticated
  using (auth.uid() in (club, membre));
revoke all on public.equipe from anon, authenticated;
grant select, insert, update, delete on public.equipe to authenticated;
grant all on public.equipe to service_role;

create or replace function public.verifier_equipe()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' then
    new.club := old.club; new.membre := old.membre; new.cree_le := old.cree_le;
    -- Seul le club accepte quelqu'un (ou le lien d'invitation), seul le membre choisit d'être visible
    if auth.uid() = old.membre and coalesce(current_setting('turnover.invitation', true), '') <> 'oui' then new.statut := old.statut; end if;
    if auth.uid() = old.club then new.visible := old.visible; end if;
    return new;
  end if;
  if not exists (select 1 from public.profiles where id = new.club and role = 'club')
     or exists (select 1 from public.profiles where id = new.membre and role = 'club') then
    raise exception 'Seule une personne peut rejoindre un club' using errcode = 'P0001';
  end if;
  if public.est_bloque(new.club, new.membre) then
    raise exception 'Demande impossible auprès de ce club' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
drop trigger if exists verifier_equipe on public.equipe;
create trigger verifier_equipe before insert or update on public.equipe
  for each row execute function public.verifier_equipe();

-- Lien d'invitation : qui l'ouvre rejoint l'équipe sans attendre. Le club peut le changer à tout moment.
create table if not exists public.invitations (
  club uuid primary key references public.profiles(id) on delete cascade,
  code text not null unique check (code ~ '^[a-z0-9]{10}$'),
  cree_le timestamptz not null default now()
);
alter table public.invitations enable row level security;
revoke all on public.invitations from anon, authenticated;
grant all on public.invitations to service_role;

create or replace function public.mon_invitation(nouvelle boolean default false)
returns text language plpgsql security definer set search_path = '' as $$
declare c text;
begin
  if not exists (select 1 from public.profiles where id = auth.uid() and role = 'club') then return null; end if;
  if not nouvelle then
    select code into c from public.invitations where club = auth.uid();
    if c is not null then return c; end if;
  end if;
  c := substr(translate(encode(sha256((gen_random_uuid()::text || gen_random_uuid()::text)::bytea), 'base64'), '+/=ABCDEFGHIJKLMNOPQRSTUVWXYZ', '789abcdefghijklmnopqrstuvwxyz'), 1, 10);
  insert into public.invitations (club, code) values (auth.uid(), c)
    on conflict (club) do update set code = excluded.code, cree_le = now();
  return c;
end;
$$;

create or replace function public.voir_invitation(p_code text)
returns table (club uuid, nom text, avatar_path text, adresse_page text, couleur1 text, couleur2 text, motif text, membres int)
language sql stable security definer set search_path = '' as $$
  select p.id, p.nom, p.avatar_path, p.adresse_page, p.couleur1, p.couleur2, p.motif,
         (select count(*)::int from public.equipe e where e.club = p.id and e.statut = 'membre')
  from public.invitations i join public.profiles p on p.id = i.club where i.code = p_code;
$$;

create or replace function public.rejoindre_club(p_code text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare c uuid;
begin
  select club into c from public.invitations where code = p_code;
  if c is null then raise exception 'Invitation expirée' using errcode = 'P0001'; end if;
  insert into public.equipe (club, membre, statut) values (c, auth.uid(), 'membre')
    on conflict (club, membre) do nothing;
  perform set_config('turnover.invitation', 'oui', true);
  update public.equipe set statut = 'membre' where club = c and membre = auth.uid() and statut = 'demande';
  perform set_config('turnover.invitation', '', true);
  return c;
end;
$$;

-- Page publique : prénom, poste et numéro, rien d'autre. Lien seulement si la personne a une page publique.
-- Colonne du mode discret (voir 3), déjà utile ici : pas de lien vers une fiche discrète
alter table public.player_listings add column if not exists discret boolean not null default false;

create or replace view public.public_equipe as
select e.club, split_part(p.nom, ' ', 1) as prenom, p.role, e.fonction, e.numero,
       case when pl.published and not pl.discret then pl.id end as page
from public.equipe e
join public.profiles p on p.id = e.membre
left join public.player_listings pl on pl.owner_id = p.id
where e.statut = 'membre' and e.visible;

-- ---------------------------------------------------------
-- 3) Mode discret : un joueur cherche un club sans que le sien le sache
-- ---------------------------------------------------------

create or replace function public.meme_club(autre uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.equipe e
    where e.membre = autre and e.statut = 'membre'
      and (e.club = auth.uid() or exists (
        select 1 from public.equipe f where f.club = e.club and f.membre = auth.uid() and f.statut = 'membre')));
$$;

drop policy if exists "Mode discret" on public.player_listings;
create policy "Mode discret" on public.player_listings as restrictive for select to authenticated
  using (not discret or owner_id = auth.uid() or not public.meme_club(owner_id));

create or replace view public.public_player_profiles as
select pl.id, pl.owner_id, pl.sport, pl.poste, pl.niveau, pl.ville, pl.dispo,
       pl.taille_cm, pl.poids_kg, pl.annees_pratique, pl.nationalites, pl.pied_fort,
       pl.stat_vitesse, pl.stat_defense, pl.stat_vision, pl.stat_technique,
       pl.stat_combat, pl.stat_attaque, pl.stat_physique,
       pl.dernier_club, pl.dernier_club_niveau, pl.bio,
       p.nom, p.avatar_path
from public.player_listings pl
join public.profiles p on p.id = pl.owner_id
where pl.published = true and not pl.discret;
grant select on public.public_player_profiles, public.public_equipe to anon, authenticated;

-- ---------------------------------------------------------
-- 4) La carte : « je veux y jouer », même pour un club pas encore inscrit
-- ---------------------------------------------------------
create table if not exists public.interets (
  siren text not null check (siren ~ '^[0-9]{9}$'),
  membre uuid not null references public.profiles(id) on delete cascade,
  nom text not null check (char_length(nom) <= 120),
  ville text check (char_length(ville) <= 80),
  cree_le timestamptz not null default now(),
  primary key (siren, membre)
);
create index if not exists interets_membre_idx on public.interets (membre);
alter table public.interets enable row level security;
drop policy if exists "Mes intérêts, et ceux pour mon club vérifié" on public.interets;
create policy "Mes intérêts, et ceux pour mon club vérifié" on public.interets for select to authenticated
  using (membre = auth.uid() or exists (
    select 1 from public.profiles p where p.id = auth.uid() and p.siren = interets.siren and p.verified));
drop policy if exists "Je signale mon intérêt" on public.interets;
create policy "Je signale mon intérêt" on public.interets for insert to authenticated
  with check (membre = auth.uid());
drop policy if exists "Je retire mon intérêt" on public.interets;
create policy "Je retire mon intérêt" on public.interets for delete to authenticated using (membre = auth.uid());
revoke all on public.interets from anon, authenticated;
grant select, insert, delete on public.interets to authenticated;
grant all on public.interets to service_role;

create or replace function public.limiter_interets()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.profiles where id = new.membre and role = 'club') then
    raise exception 'Réservé aux joueurs et au staff' using errcode = 'P0001';
  end if;
  if (select count(*) from public.interets where membre = new.membre) >= 30 then
    raise exception 'Trente clubs au maximum' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
drop trigger if exists limiter_interets on public.interets;
create trigger limiter_interets before insert on public.interets
  for each row execute function public.limiter_interets();

create or replace view public.public_interets as
select siren, count(*)::int as joueurs from public.interets group by siren;
grant select on public.public_interets to anon, authenticated;

alter table public.notifications add column if not exists lien text;
-- De nouveaux types de notifications arrivent : aucune liste fermée ne doit les refuser
do $$
declare c record;
begin
  for c in select conname from pg_constraint
           where conrelid = 'public.notifications'::regclass and contype = 'c'
             and conkey && (select array_agg(attnum) from pg_attribute
                            where attrelid = 'public.notifications'::regclass and attname in ('type', 'link_tab')) loop
    execute format('alter table public.notifications drop constraint %I', c.conname);
  end loop;
end;
$$;

-- Une fiche reliée se vérifie : l'administrateur confirme que le compte est bien ce club.
-- S'exécute après « proteger_champs_admin » (les déclencheurs passent par ordre alphabétique).
create or replace function public.verifier_fiche()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.siren is not null and new.siren is distinct from old.siren and auth.uid() is not null
     and not exists (select 1 from public.profiles where id = auth.uid() and is_admin) then
    new.verified := false;
    insert into public.notifications (user_id, type, title, body, link_tab, lien)
    select id, 'club_a_verifier', new.nom || ' a relié sa fiche', 'Vérifie que c’est bien ce club : les joueurs qui l’attendent seront prévenus.', 'admin', '/app?tab=admin'
    from public.profiles where is_admin;
  end if;
  return new;
end;
$$;
drop trigger if exists verifier_fiche on public.profiles;
create trigger verifier_fiche before update on public.profiles
  for each row execute function public.verifier_fiche();

-- Le club est vérifié : ceux qui l'attendaient sont prévenus, une seule fois
create or replace function public.annoncer_club()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.siren is not null and new.verified
     and (tg_op = 'INSERT' or old.siren is distinct from new.siren or old.verified is distinct from new.verified) then
    insert into public.notifications (user_id, type, title, body, link_tab, lien)
    select i.membre, 'club_arrive', new.nom || ' est sur Turnover', 'Tu voulais y jouer : écris-lui maintenant.', 'profil', '/app?tab=profil&uid=' || new.id
    from public.interets i
    where i.siren = new.siren and not exists (
      select 1 from public.notifications n where n.user_id = i.membre and n.type = 'club_arrive' and n.lien = '/app?tab=profil&uid=' || new.id);
  end if;
  return null;
end;
$$;
drop trigger if exists annoncer_club on public.profiles;
create trigger annoncer_club after insert or update on public.profiles
  for each row execute function public.annoncer_club();

-- ---------------------------------------------------------
-- 5) Missions bénévoles
-- ---------------------------------------------------------
create table if not exists public.missions (
  id uuid primary key default gen_random_uuid(),
  club uuid not null references public.profiles(id) on delete cascade,
  titre text not null check (char_length(titre) between 3 and 80),
  debut timestamptz not null,
  fin timestamptz check (fin is null or fin > debut),
  lieu text check (char_length(lieu) <= 160),
  details text check (char_length(details) <= 1000),
  places smallint not null check (places between 1 and 50),
  cree_le timestamptz not null default now()
);
create index if not exists missions_club_debut_idx on public.missions (club, debut);
alter table public.missions enable row level security;
drop policy if exists "Missions visibles" on public.missions;
create policy "Missions visibles" on public.missions for select to authenticated using (true);
drop policy if exists "Le club gère ses missions" on public.missions;
create policy "Le club gère ses missions" on public.missions for all to authenticated
  using (club = auth.uid())
  with check (club = auth.uid() and exists (select 1 from public.profiles where id = auth.uid() and role = 'club'));
revoke all on public.missions from anon, authenticated;
grant select, insert, update, delete on public.missions to authenticated;
grant all on public.missions to service_role;

-- Le téléphone n'est lu que par le club, et effacé 30 jours après la mission
create table if not exists public.missions_inscrits (
  id uuid primary key default gen_random_uuid(),
  mission uuid not null references public.missions(id) on delete cascade,
  membre uuid references public.profiles(id) on delete cascade,
  prenom text not null check (char_length(prenom) between 1 and 40),
  telephone text check (telephone ~ '^\+?[0-9]{8,15}$'),
  cree_le timestamptz not null default now()
);
create unique index if not exists missions_inscrits_membre_idx on public.missions_inscrits (mission, membre) where membre is not null;
create unique index if not exists missions_inscrits_tel_idx on public.missions_inscrits (mission, telephone) where telephone is not null;
create index if not exists missions_inscrits_membre_seul_idx on public.missions_inscrits (membre);
alter table public.missions_inscrits enable row level security;
drop policy if exists "Le club et l'inscrit voient l'inscription" on public.missions_inscrits;
create policy "Le club et l'inscrit voient l'inscription" on public.missions_inscrits for select to authenticated
  using (membre = auth.uid() or exists (select 1 from public.missions m where m.id = mission and m.club = auth.uid()));
drop policy if exists "Le club et l'inscrit annulent" on public.missions_inscrits;
create policy "Le club et l'inscrit annulent" on public.missions_inscrits for delete to authenticated
  using (membre = auth.uid() or exists (select 1 from public.missions m where m.id = mission and m.club = auth.uid()));
revoke all on public.missions_inscrits from anon, authenticated;
grant select, delete on public.missions_inscrits to authenticated;
grant all on public.missions_inscrits to service_role;

create or replace view public.public_missions as
select m.id, m.club, m.titre, m.debut, m.fin, m.lieu, m.details, m.places,
       (select count(*)::int from public.missions_inscrits i where i.mission = m.id) as inscrits,
       p.nom as club_nom, p.avatar_path, p.adresse_page, p.adresse as club_adresse, p.couleur1, p.couleur2, p.motif
from public.missions m join public.profiles p on p.id = m.club
where coalesce(m.fin, m.debut + interval '3 hours') > now();
grant select on public.public_missions to anon, authenticated;

-- Appelée par le serveur du site seulement. Compte les places sous verrou : pas de surréservation.
create or replace function public.inscrire_mission(p_mission uuid, p_membre uuid, p_prenom text, p_telephone text)
returns table (resultat text, inscription uuid) language plpgsql security definer set search_path = '' as $$
declare m public.missions; n int; i uuid;
begin
  select * into m from public.missions where id = p_mission for update;
  if m.id is null then return query select 'inconnue'::text, null::uuid; return; end if;
  if coalesce(m.fin, m.debut) < now() then return query select 'passee'::text, null::uuid; return; end if;
  select x.id into i from public.missions_inscrits x
    where x.mission = p_mission and ((p_membre is not null and x.membre = p_membre) or (p_telephone is not null and x.telephone = p_telephone));
  if i is not null then return query select 'deja'::text, null::uuid; return; end if;
  select count(*) into n from public.missions_inscrits x where x.mission = p_mission;
  if n >= m.places then return query select 'complet'::text, null::uuid; return; end if;
  insert into public.missions_inscrits (mission, membre, prenom, telephone)
    values (p_mission, p_membre, p_prenom, p_telephone) returning id into i;
  return query select 'ok'::text, i;
end;
$$;
revoke all on function public.inscrire_mission(uuid, uuid, text, text) from public, anon, authenticated;
grant execute on function public.inscrire_mission(uuid, uuid, text, text) to service_role;

-- ---------------------------------------------------------
-- 6) L'essai : une invitation à l'entraînement dans la conversation
-- ---------------------------------------------------------
create table if not exists public.essais (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  auteur uuid not null references public.profiles(id) on delete cascade,
  quand timestamptz not null,
  lieu text not null check (char_length(lieu) between 2 and 160),
  statut text not null default 'propose' check (statut in ('propose', 'accepte', 'refuse', 'annule')),
  cree_le timestamptz not null default now()
);
create index if not exists essais_conversation_idx on public.essais (conversation_id);
alter table public.essais enable row level security;
drop policy if exists "Les participants voient l'essai" on public.essais;
create policy "Les participants voient l'essai" on public.essais for select to authenticated
  using (exists (select 1 from public.conversations c where c.id = conversation_id and auth.uid() in (c.participant_1, c.participant_2)));
drop policy if exists "Un participant propose un essai" on public.essais;
create policy "Un participant propose un essai" on public.essais for insert to authenticated
  with check (auteur = auth.uid() and statut = 'propose' and exists (
    select 1 from public.conversations c where c.id = conversation_id and auth.uid() in (c.participant_1, c.participant_2)));
drop policy if exists "Les participants répondent" on public.essais;
create policy "Les participants répondent" on public.essais for update to authenticated
  using (exists (select 1 from public.conversations c where c.id = conversation_id and auth.uid() in (c.participant_1, c.participant_2)));
revoke all on public.essais from anon, authenticated;
grant select, insert, update on public.essais to authenticated;
grant all on public.essais to service_role;

create or replace function public.verifier_reponse_essai()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  new.conversation_id := old.conversation_id; new.auteur := old.auteur; new.quand := old.quand; new.lieu := old.lieu; new.cree_le := old.cree_le;
  if auth.uid() is null or new.statut = old.statut then return new; end if;
  if old.statut in ('refuse', 'annule')
     or (auth.uid() = old.auteur and new.statut <> 'annule')
     or (auth.uid() <> old.auteur and new.statut not in ('accepte', 'refuse')) then
    raise exception 'Réponse impossible' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
drop trigger if exists verifier_reponse_essai on public.essais;
create trigger verifier_reponse_essai before update on public.essais
  for each row execute function public.verifier_reponse_essai();

alter table public.messages add column if not exists essai_id uuid references public.essais(id) on delete set null;

-- La réponse apparaît aussitôt chez l'autre, sans recharger la page
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime' and not puballtables)
     and not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'essais') then
    alter publication supabase_realtime add table public.essais;
  end if;
end;
$$;

-- L'essai et son message partent ensemble, avec les droits de la personne connectée
create or replace function public.proposer_essai(p_conversation uuid, p_quand timestamptz, p_lieu text, p_texte text)
returns uuid language plpgsql security invoker set search_path = '' as $$
declare e uuid; m uuid;
begin
  if p_quand < now() then raise exception 'Choisis une date à venir' using errcode = 'P0001'; end if;
  insert into public.essais (conversation_id, auteur, quand, lieu) values (p_conversation, auth.uid(), p_quand, p_lieu) returning id into e;
  insert into public.messages (conversation_id, sender_id, content, essai_id) values (p_conversation, auth.uid(), p_texte, e) returning id into m;
  return m;
end;
$$;

-- ---------------------------------------------------------
-- 7) Qui a vu mon profil : un joueur voit les clubs, un club voit seulement un nombre
-- ---------------------------------------------------------
create table if not exists public.vues (
  cible uuid not null references public.profiles(id) on delete cascade,
  visiteur uuid not null references public.profiles(id) on delete cascade,
  jour date not null default current_date,
  primary key (cible, visiteur, jour),
  check (cible <> visiteur)
);
create index if not exists vues_visiteur_idx on public.vues (visiteur);
alter table public.vues enable row level security;
revoke all on public.vues from anon, authenticated;
grant all on public.vues to service_role;

-- Une visite par personne et par jour, jamais la sienne ni celle d'un compte bloqué
create or replace function public.noter_visite(p_cible uuid)
returns void language sql volatile security definer set search_path = '' as $$
  insert into public.vues (cible, visiteur)
  select p.id, auth.uid() from public.profiles p
  where p.id = p_cible and auth.uid() is not null and p.id <> auth.uid() and not public.est_bloque(p.id, auth.uid())
  on conflict do nothing;
$$;

create or replace function public.mes_vues()
returns table (visites int, clubs jsonb) language sql stable security definer set search_path = '' as $$
  select (select count(*)::int from public.vues v where v.cible = auth.uid() and v.jour > current_date - 30),
         case when exists (select 1 from public.profiles where id = auth.uid() and role <> 'club') then
           (select coalesce(jsonb_agg(to_jsonb(c) order by c.dernier desc), '[]'::jsonb) from (
              select p.id, p.nom, p.avatar_path, max(v.jour) as dernier
              from public.vues v join public.profiles p on p.id = v.visiteur and p.role = 'club'
              where v.cible = auth.uid() and v.jour > current_date - 30 and not public.est_bloque(p.id, auth.uid())
              group by p.id, p.nom, p.avatar_path order by max(v.jour) desc limit 20) c)
         else '[]'::jsonb end;
$$;

-- ---------------------------------------------------------
-- 8) Prévenir : la base écrit la notification, le site l'envoie ensuite sur le téléphone
-- ---------------------------------------------------------
create or replace function public.annoncer_equipe()
returns trigger language plpgsql security definer set search_path = '' as $$
declare qui text; club_nom text;
begin
  select nom into qui from public.profiles where id = new.membre;
  select nom into club_nom from public.profiles where id = new.club;
  if tg_op = 'INSERT' and new.statut = 'demande' then
    insert into public.notifications (user_id, type, title, body, link_tab, lien)
    values (new.club, 'equipe_demande', qui || ' veut rejoindre l’équipe', 'Accepte ou refuse dans Mon espace.', 'club', '/app?tab=club&vue=equipe');
  elsif new.statut = 'membre' and (tg_op = 'INSERT' or old.statut = 'demande') then
    if auth.uid() = new.club then
      insert into public.notifications (user_id, type, title, body, link_tab, lien)
      values (new.membre, 'equipe_acceptee', 'Tu es dans l’équipe', club_nom || ' t’a fait une place dans son vestiaire.', 'profil', '/app?tab=profil&uid=' || new.club);
    else
      insert into public.notifications (user_id, type, title, body, link_tab, lien)
      values (new.club, 'equipe_arrivee', qui || ' a rejoint l’équipe', 'Donne-lui son numéro dans Mon espace.', 'club', '/app?tab=club&vue=equipe');
    end if;
  end if;
  return null;
end;
$$;
drop trigger if exists annoncer_equipe on public.equipe;
create trigger annoncer_equipe after insert or update on public.equipe
  for each row execute function public.annoncer_equipe();

create or replace function public.annoncer_essai()
returns trigger language plpgsql security definer set search_path = '' as $$
declare c public.conversations; qui text;
begin
  if new.statut = old.statut or auth.uid() is null then return null; end if;
  select * into c from public.conversations where id = new.conversation_id;
  select nom into qui from public.profiles where id = auth.uid();
  insert into public.notifications (user_id, type, title, body, link_tab, lien)
  values (case when c.participant_1 = auth.uid() then c.participant_2 else c.participant_1 end, 'essai_' || new.statut,
          qui || case new.statut when 'accepte' then ' a accepté l’essai' when 'refuse' then ' a refusé l’essai' else ' a annulé l’essai' end,
          'Le ' || to_char(new.quand at time zone 'Europe/Paris', 'DD/MM à HH24hMI') || ', ' || new.lieu,
          'messages', '/app?tab=messages&conv=' || new.conversation_id);
  return null;
end;
$$;
drop trigger if exists annoncer_essai on public.essais;
create trigger annoncer_essai after update on public.essais
  for each row execute function public.annoncer_essai();

create or replace function public.annoncer_benevole()
returns trigger language plpgsql security definer set search_path = '' as $$
declare m public.missions; n int; l public.missions_inscrits;
begin
  l := case when tg_op = 'DELETE' then old else new end;
  select * into m from public.missions where id = l.mission;
  -- Mission supprimée, terminée, ou bénévole retiré par le club lui-même : rien à annoncer
  if m.id is null or m.debut < now() or auth.uid() = m.club then return null; end if;
  select count(*) into n from public.missions_inscrits where mission = m.id;
  insert into public.notifications (user_id, type, title, body, link_tab, lien)
  values (m.club, case when tg_op = 'DELETE' then 'mission_desistement' else 'mission_inscription' end,
          l.prenom || case when tg_op = 'DELETE' then ' ne peut plus venir' else ' vient aider' end,
          m.titre || ' : ' || n || ' sur ' || m.places, 'club', '/app?tab=club&vue=benevoles');
  return null;
end;
$$;
drop trigger if exists annoncer_benevole on public.missions_inscrits;
create trigger annoncer_benevole after insert or delete on public.missions_inscrits
  for each row execute function public.annoncer_benevole();

-- ---------------------------------------------------------
-- 9) Droits d'appel des fonctions
-- ---------------------------------------------------------
revoke all on function public.mon_invitation(boolean), public.rejoindre_club(text), public.mes_vues(), public.noter_visite(uuid), public.meme_club(uuid),
  public.proposer_essai(uuid, timestamptz, text, text), public.voir_invitation(text) from public, anon;
grant execute on function public.mon_invitation(boolean), public.rejoindre_club(text), public.mes_vues(), public.noter_visite(uuid), public.meme_club(uuid),
  public.proposer_essai(uuid, timestamptz, text, text) to authenticated;
grant execute on function public.voir_invitation(text) to anon, authenticated;

-- ---------------------------------------------------------
-- 10) Vitesse : les recherches les plus fréquentes ont leur index
-- ---------------------------------------------------------
do $$
declare i record;
begin
  for i in select * from (values
    ('messages', 'messages_conversation_idx', '(conversation_id, created_at)'),
    ('messages', 'messages_non_lus_idx', '(conversation_id) where read_at is null'),
    ('conversations', 'conversations_p1_idx', '(participant_1, created_at desc)'),
    ('conversations', 'conversations_p2_idx', '(participant_2, created_at desc)'),
    ('notifications', 'notifications_user_idx', '(user_id, created_at desc)'),
    ('posts', 'posts_date_idx', '(created_at desc)'),
    ('posts', 'posts_auteur_idx', '(author_id, created_at desc)'),
    ('follows', 'follows_suivi_idx', '(following_id)'),
    ('gallery_items', 'gallery_auteur_idx', '(owner_id, created_at desc)'),
    ('club_needs', 'club_needs_auteur_idx', '(owner_id, created_at desc)'),
    ('club_needs', 'club_needs_date_idx', '(created_at desc)'),
    ('player_listings', 'player_listings_auteur_idx', '(owner_id)'),
    ('player_listings', 'player_listings_date_idx', '(created_at desc) where published'),
    ('staff_listings', 'staff_listings_auteur_idx', '(owner_id)'),
    ('favorites', 'favorites_auteur_idx', '(owner_id)'),
    ('recommendations', 'recommendations_cible_idx', '(target_id, created_at desc)')
  ) as t(nom_table, nom_index, colonnes) loop
    if to_regclass('public.' || i.nom_table) is not null then
      execute format('create index if not exists %I on public.%I %s', i.nom_index, i.nom_table, i.colonnes);
    end if;
  end loop;
end;
$$;

commit;

notify pgrst, 'reload schema';

-- Résultat attendu : l'adresse courte de chaque club, puis « prêt »
select nom, 'turnover-sport.fr/c/' || adresse_page as page_du_club,
       case when to_regclass('public.missions') is not null and to_regclass('public.equipe') is not null then 'prêt' else 'à revoir' end as vestiaire
from public.profiles where role = 'club' order by adresse_page;
