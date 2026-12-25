import AuthShell from '@/components/auth/AuthShell';
import SignupForm from '@/components/auth/SignupForm';
import GoogleMaps from '@/components/GoogleMaps';
import { ROLES } from '@/lib/constants';
import { supaGet } from '@/lib/publicPage';
import { describeNeed } from '@/lib/needs';
import { cleanId } from '@/lib/candidature';

export const metadata = {
  title: 'Créer un compte — Turnover',
  description: 'Crée gratuitement ton profil joueur, club ou staff sur Turnover, le marché des transferts du rugby amateur.',
  alternates: { canonical: '/inscription' },
};

// Arrivée par « Postuler » ou « Contacter » : qui la personne veut-elle joindre, et pour quelle annonce ?
async function fetchCible({ contact, annonce }) {
  const id = cleanId(contact);
  if (!id) return null;
  const [clubs, players, needs] = await Promise.all([
    supaGet(`public_club_profiles?id=eq.${id}&select=nom`),
    supaGet(`public_player_profiles?owner_id=eq.${id}&select=nom`),
    cleanId(annonce) ? supaGet(`public_club_needs?id=eq.${annonce}&owner_id=eq.${id}&select=*`) : null,
  ]);
  const nom = clubs?.[0]?.nom || players?.[0]?.nom;
  const need = needs?.[0];
  return nom ? { contact: id, nom, annonce: need?.id || null, titre: need ? describeNeed(need) : null } : null;
}

export default async function InscriptionPage({ searchParams }) {
  const role = ROLES.some((r) => r.value === searchParams?.role) ? searchParams.role : 'joueur';
  const cible = await fetchCible(searchParams || {});
  return (
    <>
      <GoogleMaps />
      <AuthShell><SignupForm initialRole={role} cible={cible} /></AuthShell>
    </>
  );
}
