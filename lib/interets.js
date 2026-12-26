'use client';

import { SITE_URL } from '@/lib/site';

// « Je veux y jouer » : noté tout de suite si la personne est connectée, sinon gardé jusqu'à la fin de l'inscription
const ATTENTE = 'tv-interet', FAITS = 'tv-interets';
const lireJson = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const ecrireJson = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* navigation privée */ } };

export const dejaNote = (siren) => lireJson(FAITS, []).includes(siren);
const marquer = (siren) => ecrireJson(FAITS, [...new Set([...lireJson(FAITS, []), siren])]);

export const estConnecte = () => /-auth-token(\.0)?=/.test(document.cookie);

export async function enregistrer(supabase, userId, { siren, nom, ville }) {
  const { error } = await supabase.from('interets').upsert({ siren, nom, ville: ville || null, membre: userId }, { onConflict: 'siren,membre', ignoreDuplicates: true });
  if (error) throw error;
  marquer(siren);
}

// Renvoie true si c'est noté, false s'il faut d'abord créer un compte
export async function vouloirJouer(club) {
  if (estConnecte()) {
    const { createClient } = await import('@/lib/supabase-client');
    const supabase = createClient();
    const { data: { session } } = await supabase.auth.getSession();
    if (session) { await enregistrer(supabase, session.user.id, club); return true; }
  }
  ecrireJson(ATTENTE, { ...club, t: Date.now() });
  return false;
}

// Appelé à l'ouverture de l'espace connecté
export async function reprendreInteret(supabase, userId) {
  const club = lireJson(ATTENTE, null);
  if (!club?.siren || Date.now() - club.t > 7 * 864e5) return null;
  await enregistrer(supabase, userId, club);
  try { localStorage.removeItem(ATTENTE); } catch { /* sans gravité */ }
  return club;
}

export const lienFiche = (siren) => `${SITE_URL}/inscription?role=club&fiche=${siren}`;
export const messageAuClub = ({ nom, siren }) => `Bonjour, j’aimerais rejoindre votre club, ${nom}. Vous pouvez voir mon profil et me répondre en créant la page du club, c’est gratuit : ${lienFiche(siren)}`;
