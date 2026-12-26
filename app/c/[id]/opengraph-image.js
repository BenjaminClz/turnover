import { imagePartage, TAILLE } from '@/lib/partage';
import { fetchImageDataUrl } from '@/lib/og';
import { fetchClub, fetchNeeds, villeDuClub } from '@/lib/club';
import { publicUrl } from '@/lib/lecture';
import { needPoste } from '@/lib/needs';
import { dosDe } from '@/lib/maillot';

export const alt = 'Le vestiaire d’un club sur Turnover';
export const size = TAILLE;
export const contentType = 'image/png';
export const revalidate = 3600;

export default async function Image({ params }) {
  const club = await fetchClub(params.id);
  if (!club) return imagePartage({ titre: 'Le marché des transferts du rugby amateur', numero: 10 });
  const needs = await fetchNeeds(club.id);
  const n = needs.length;
  return imagePartage({
    titre: club.nom, club,
    sous: n ? [...new Set(needs.map(needPoste))].slice(0, 3).join(', ') : villeDuClub(club, needs),
    note: n ? `${n} place${n > 1 ? 's' : ''} à prendre` : 'Entre au vestiaire',
    numero: n ? dosDe(needs[0]) : '', chasuble: needs[0]?.besoin_type === 'benevole',
    logo: await fetchImageDataUrl(publicUrl('avatars', club.avatar_path)),
  });
}
