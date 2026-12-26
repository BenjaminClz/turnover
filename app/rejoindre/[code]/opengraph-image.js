import { imagePartage, TAILLE } from '@/lib/partage';
import { supaGet } from '@/lib/lecture';

export const alt = 'Invitation dans une équipe sur Turnover';
export const size = TAILLE;
export const contentType = 'image/png';
export const revalidate = 600;

export default async function Image({ params }) {
  const c = /^[a-z0-9]{10}$/.test(params.code) && (await supaGet(`rpc/voir_invitation?p_code=${params.code}`, 600))?.[0];
  return imagePartage({ titre: c ? `${c.nom} t’attend dans son vestiaire` : 'Prends ton maillot', club: c || null, nom: 'Ton prénom', note: 'Prends ton maillot' });
}
