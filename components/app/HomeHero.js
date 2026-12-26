'use client';

import { useEffect, useState } from 'react';
import { NUMEROS, ROLE_ICONS, ROLE_LABELS } from '@/lib/constants';
import { needTitle, needSub, needStatus, isVisibleNeed } from '@/lib/needs';
import { homePhoto } from '@/components/Photo';
import { lire, garder } from '@/lib/memoire';
import { AppHero, LowerThird } from '@/components/app/blocks';

const STAFF_UN = {
  sante: 'un professionnel de santé', preparateur: 'un préparateur physique', entraineur: 'un entraîneur',
  arbitre: 'un arbitre', benevole: 'un bénévole',
};
const pluriel = (n, un, plusieurs) => `${n} ${n > 1 ? plusieurs : un}`;
const clubsQuiCherchent = (n, quoi) => `${pluriel(n, 'club cherche', 'clubs cherchent')} ${quoi} en ce moment.`;

// Données de l'accueil connecté : ma fiche, et l'autre côté du marché
// (les postes ouverts pour un joueur ou un staff, les joueurs pour un club).
export function useHomeData(supabase, user, profile) {
  const [data, setData] = useState(() => {
    const connu = lire(user.id, 'accueil');
    return connu ? { ...connu, loading: false } : { loading: true, listing: null, mine: [], needs: [], players: [] };
  });
  const role = profile?.role;

  useEffect(() => {
    if (!role) return undefined;
    let active = true;
    (async () => {
      let next;
      if (role === 'club') {
        const [{ data: mine }, { data: players }] = await Promise.all([
          supabase.from('club_needs').select('*').eq('owner_id', user.id).order('created_at', { ascending: false }),
          supabase.from('player_listings').select('*, profiles(nom, avatar_path)').eq('published', true).order('created_at', { ascending: false }).limit(4),
        ]);
        next = { mine: mine || [], players: players || [], needs: [], listing: null };
      } else {
        const own = role === 'joueur'
          ? supabase.from('player_listings').select('*').eq('owner_id', user.id).limit(1)
          : supabase.from('staff_listings').select('*').eq('owner_id', user.id).eq('role', role).limit(1);
        const [{ data: listing }, { data: needs }] = await Promise.all([
          own,
          supabase.from('club_needs').select('*').order('created_at', { ascending: false }).limit(100),
        ]);
        next = { listing: listing?.[0] || null, needs: (needs || []).filter(isVisibleNeed), mine: [], players: [] };
      }
      garder(user.id, 'accueil', next);
      if (active) setData({ loading: false, ...next });
    })();
    return () => { active = false; };
  }, [role]);

  return data;
}

// Une annonce correspond-elle à mon profil ?
export const matchesMe = (need, role, listing) => (
  role === 'joueur'
    ? (need.besoin_type || 'joueur') === 'joueur' && !!listing?.poste && need.poste === listing.poste
    : need.besoin_type === role
);

export default function HomeHero({ profile, home, onNavigate }) {
  const role = profile?.role;
  const { loading, listing, mine, needs } = home;
  const enLigne = mine.filter(isVisibleNeed);
  const prenom = role === 'club' ? profile?.nom : (profile?.prenom || (profile?.nom || '').split(' ')[0]);

  let lead = '\u00a0';
  let lower = { n: '\u00a0', title: '\u00a0', sub: '\u00a0' };
  const chercher = { label: 'Chercher un club', onClick: () => onNavigate('recherche') };

  if (!loading && role === 'club') {
    const aConfirmer = mine.filter((n) => needStatus(n) !== 'active').length;
    lead = aConfirmer > 0
      ? `${pluriel(aConfirmer, 'annonce est', 'annonces sont')} à confirmer dans ton espace.`
      : mine.length > 0
      ? 'Les candidats t’écrivent directement dans Messages.'
      : 'Publie un poste pour recevoir des candidatures.';
    lower = {
      n: enLigne.length,
      title: enLigne.length > 1 ? 'Annonces en ligne' : enLigne.length === 1 ? 'Annonce en ligne' : 'Aucune annonce en ligne',
      sub: enLigne.length > 0 ? [needTitle(enLigne[0]), needSub(enLigne[0])].filter(Boolean).join(', ')
        : mine.length > 0 ? 'Remets la tienne en ligne en un clic' : 'Ton premier poste est gratuit',
      actions: [
        { label: mine.length > 0 ? 'Gérer mes annonces' : 'Publier un poste', onClick: () => onNavigate('club') },
        { label: 'Chercher un joueur', onClick: () => onNavigate('recherche') },
      ],
    };
  } else if (!loading) {
    const isPlayer = role === 'joueur';
    const clubs = new Set(needs.filter((n) => matchesMe(n, role, listing)).map((n) => n.owner_id)).size;
    const quoi = isPlayer ? listing?.poste && `un ${listing.poste.toLowerCase()}` : STAFF_UN[role];
    lead = clubs > 0 && quoi ? clubsQuiCherchent(clubs, quoi)
      : needs.length > 0 ? `${pluriel(needs.length, 'poste ouvert', 'postes ouverts')} en ce moment.`
      : 'Aucun poste ouvert pour l’instant. Les prochaines annonces arriveront ici.';
    const where = listing && [listing.niveau, listing.ville].filter(Boolean).join(', ');
    if (isPlayer) {
      const published = listing?.published === true;
      lower = {
        n: NUMEROS[listing?.poste] || '?',
        title: listing?.poste || 'Quel est ton poste\u00a0?',
        sub: !listing ? 'Ton profil n’est pas encore créé' : published ? where : 'Profil pas encore visible des clubs',
        actions: [{ label: !listing ? 'Créer mon profil' : published ? 'Mon profil' : 'Finaliser mon profil', onClick: () => onNavigate('joueur') }, chercher],
      };
    } else {
      lower = {
        icon: ROLE_ICONS[role],
        title: listing?.specialite || ROLE_LABELS[role],
        sub: listing ? where : 'Ton profil n’est pas encore publié',
        actions: [{ label: listing ? 'Mon profil' : 'Publier mon profil', onClick: () => onNavigate(role) }, chercher],
      };
    }
  }

  return (
    <AppHero {...homePhoto(role)} title={role === 'club' ? prenom : `Salut ${prenom}`} lead={lead}>
      <LowerThird {...lower} loading={loading} />
    </AppHero>
  );
}
