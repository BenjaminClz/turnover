import AuthShell from '@/components/auth/AuthShell';
import SignupForm from '@/components/auth/SignupForm';
import GoogleMaps from '@/components/GoogleMaps';
import { ROLES } from '@/lib/constants';

export const metadata = {
  title: 'Créer un compte — Turnover',
  description: 'Crée gratuitement ton profil joueur, club ou staff sur Turnover, le marché des transferts du rugby amateur.',
  alternates: { canonical: '/inscription' },
};

export default function InscriptionPage({ searchParams }) {
  const role = ROLES.some((r) => r.value === searchParams?.role) ? searchParams.role : 'joueur';
  return (
    <>
      <GoogleMaps />
      <AuthShell><SignupForm initialRole={role} /></AuthShell>
    </>
  );
}
