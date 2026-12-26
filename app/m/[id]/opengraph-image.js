import { imagePartage, TAILLE } from '@/lib/partage';
import { supaGet } from '@/lib/lecture';
import { cleanId } from '@/lib/candidature';
import { creneau } from '@/lib/dates';

export const alt = 'Mission bénévole sur Turnover';
export const size = TAILLE;
export const contentType = 'image/png';
export const revalidate = 60;

export default async function Image({ params }) {
  const m = cleanId(params.id) && (await supaGet(`public_missions?id=eq.${params.id}&select=*`, 60))?.[0];
  if (!m) return imagePartage({ titre: 'Un coup de main ?', chasuble: true, nom: 'Ton prénom', numero: 'BÉNÉVOLE' });
  const reste = m.places - m.inscrits;
  return imagePartage({
    titre: m.titre, sous: `${creneau(m)}\n${m.club_nom}`, chasuble: true, nom: 'Ton prénom', numero: 'BÉNÉVOLE',
    note: reste > 1 ? `Il manque ${reste} personnes` : reste === 1 ? 'Il manque 1 personne' : 'Complet, merci',
  });
}
