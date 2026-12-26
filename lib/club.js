import { supaGet } from '@/lib/lecture';
import { cleanId } from '@/lib/candidature';

// Une page de club s'ouvre par son adresse courte (/c/rc-annemasse) ou par son identifiant (anciens liens, affiches imprimées)
export async function fetchClub(ref) {
  const id = cleanId(ref);
  if (!id && !/^[a-z0-9-]{2,60}$/.test(ref || '')) return null;
  return (await supaGet(`public_club_profiles?${id ? 'id' : 'adresse_page'}=eq.${ref}&select=*`))?.[0] || null;
}
export const cheminClub = (club) => `/c/${club.adresse_page || club.id}`;

export const fetchNeeds = async (clubId) => (await supaGet(`public_club_needs?owner_id=eq.${clubId}&select=*&order=created_at.desc`)) || [];
export const fetchEquipe = async (clubId) => (await supaGet(`public_equipe?club=eq.${clubId}&select=*&order=numero.asc.nullslast,prenom&limit=60`)) || [];
export const fetchMissions = async (clubId) => (await supaGet(`public_missions?club=eq.${clubId}&select=*&order=debut&limit=20`, 60)) || [];

// Ville du club : celle de ses annonces, sinon tirée de l'adresse (« 74000 Annecy » → « Annecy »)
export function villeDuClub(club, needs = []) {
  const annonce = needs.find((n) => n.ville)?.ville;
  if (annonce) return annonce;
  const parts = (club.adresse || '').split(',').map((x) => x.trim()).filter(Boolean);
  const avecCode = parts.map((x) => x.match(/\b\d{4,5}\s+(.+)$/)?.[1]).find(Boolean);
  if (avecCode) return avecCode;
  return parts.length > 1 ? parts[parts.length - 2] : parts[0] || null;
}
