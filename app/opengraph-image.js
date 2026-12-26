import { imagePartage, TAILLE } from '@/lib/partage';

export const alt = 'Turnover, le marché des transferts du rugby amateur';
export const size = TAILLE;
export const contentType = 'image/png';

export default () => imagePartage({ titre: 'Ton prochain maillot est ici', sous: 'Le marché des transferts du rugby amateur', note: 'Joueurs, clubs, staff et bénévoles', numero: 10 });
