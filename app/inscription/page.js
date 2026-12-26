import AuthShell from '@/components/auth/AuthShell';
import SignupForm from '@/components/auth/SignupForm';
import { ROLES } from '@/lib/constants';
import { supaGet } from '@/lib/lecture';
import { ficheAnnuaire } from '@/lib/annuaire';
import CoteMaillot from '@/components/auth/CoteMaillot';
import { dosDe, MOTS } from '@/lib/maillot';
import { PLACES } from '@/lib/places';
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
    supaGet(`public_club_profiles?id=eq.${id}&select=*`),
    supaGet(`public_player_profiles?owner_id=eq.${id}&select=nom`),
    cleanId(annonce) ? supaGet(`public_club_needs?id=eq.${annonce}&owner_id=eq.${id}&select=*`) : null,
  ]);
  const nom = clubs?.[0]?.nom || players?.[0]?.nom;
  const need = needs?.[0];
  return nom ? { contact: id, nom, annonce: need?.id || null, titre: need ? describeNeed(need) : null, club: clubs?.[0], dos: need ? dosDe(need) : null } : null;
}

// Arrivée par le lien d'une équipe : /inscription?rejoindre=<code>
async function fetchInvitation(code) {
  if (!/^[a-z0-9]{10}$/.test(code || '')) return null;
  const c = (await supaGet(`rpc/voir_invitation?p_code=${code}`, 0))?.[0];
  return c ? { code, nom: c.nom, club: c } : null;
}

// Arrivée par la carte : la fiche du club à inscrire, et combien de personnes l'attendent
async function fetchFiche(siren) {
  const f = await ficheAnnuaire(siren);
  return f && { ...f, attendu: (await supaGet(`public_interets?siren=eq.${f.siren}&select=joueurs`))?.[0]?.joueurs || 0 };
}

const maillot = (c) => c && { couleur1: c.couleur1, couleur2: c.couleur2, motif: c.motif };

export default async function InscriptionPage({ searchParams }) {
  const q = searchParams || {};
  const role = ROLES.some((r) => r.value === q.role) ? q.role : 'joueur';
  const [cible, invitation, interet, fiche] = await Promise.all([
    fetchCible(q), fetchInvitation(q.rejoindre), role === 'club' ? null : ficheAnnuaire(q.veut), role === 'club' ? fetchFiche(q.fiche) : null,
  ]);
  // Le maillot à côté du formulaire est celui qu'on vient de choisir
  const place = PLACES.find((p) => p.cle === q.place && p.role === role);
  const choisi = /^(1[0-5]|[1-9])$/.test(q.numero || '') ? q.numero : '10';
  const dos = invitation ? '' : cible?.dos ?? place?.numero ?? (role === 'joueur' ? choisi : MOTS[role]);
  const dosChoisi = { club: maillot(cible?.club || invitation?.club || place?.club), role, numero: dos };
  return (
    <AuthShell cote={<CoteMaillot {...dosChoisi} />}>
      <SignupForm
        mini={<CoteMaillot {...dosChoisi} mini />} initialRole={role} interet={interet} fiche={fiche}
        cible={cible && { contact: cible.contact, nom: cible.nom, annonce: cible.annonce, titre: cible.titre }}
        invitation={invitation && { code: invitation.code, nom: invitation.nom }}
      />
    </AuthShell>
  );
}
