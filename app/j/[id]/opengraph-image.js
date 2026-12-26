import { imagePartage, TAILLE } from '@/lib/partage';
import { supaGet } from '@/lib/lecture';
import { cleanId } from '@/lib/candidature';
import { dosDe } from '@/lib/maillot';

export const alt = 'Profil joueur sur Turnover';
export const size = TAILLE;
export const contentType = 'image/png';
export const revalidate = 3600;

export default async function Image({ params }) {
  const j = cleanId(params.id) && (await supaGet(`public_player_profiles?id=eq.${params.id}&select=nom,poste,niveau,ville,dispo`, 3600))?.[0];
  if (!j) return imagePartage({ titre: 'Le marché des transferts du rugby amateur', numero: 10 });
  return imagePartage({ titre: j.nom, sous: [j.poste, j.niveau, j.ville].filter(Boolean).join(', '), note: j.dispo ? `Disponible\u00a0: ${j.dispo.charAt(0).toLowerCase()}${j.dispo.slice(1)}` : 'Voir son profil', nom: j.nom.split(' ')[0], numero: dosDe({ besoin_type: 'joueur', poste: j.poste }) });
}
