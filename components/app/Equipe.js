'use client';

import { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase-client';
import { prevenir } from '@/lib/prevenir';

// Sur le profil d'un club : demander à rejoindre l'équipe
export function RejoindreEquipe({ clubId, moi, monRole, showToast }) {
  const supabase = createClient();
  const [statut, setStatut] = useState(undefined);
  useEffect(() => {
    if (monRole === 'club') return;
    supabase.from('equipe').select('statut').eq('club', clubId).eq('membre', moi).maybeSingle().then(({ data }) => setStatut(data?.statut || null));
  }, [clubId, moi, monRole]);
  if (monRole === 'club' || statut === undefined) return null;
  if (statut) return <span className="ta-equipe-etat">{statut === 'membre' ? 'Tu es dans l’équipe' : 'Demande envoyée au club'}</span>;
  const demander = async () => {
    const { error } = await supabase.from('equipe').insert({ club: clubId, membre: moi });
    if (error) { showToast(/impossible/i.test(error.message) ? error.message : 'La demande n’est pas partie. Réessaie.'); return; }
    setStatut('demande');
    prevenir(supabase);
    showToast('Demande envoyée au club');
  };
  return <button type="button" className="tv-b tv-b-secondary" onClick={demander}>Je suis dans l’équipe</button>;
}

// Sur le profil d'une personne : son club
export function SonClub({ userId, onOpenProfile }) {
  const supabase = createClient();
  const [clubs, setClubs] = useState([]);
  useEffect(() => {
    supabase.from('equipe').select('club, fonction, numero, fiche:profiles!equipe_club_fkey(nom)').eq('membre', userId).eq('statut', 'membre').eq('visible', true).limit(3)
      .then(({ data }) => setClubs((data || []).filter((e) => e.fiche)));
  }, [userId]);
  return clubs.map((e) => (
    <button key={e.club} type="button" className="ta-sonclub" onClick={() => onOpenProfile(e.club)}>{e.fiche.nom}{e.fonction ? `, ${e.fonction.charAt(0).toLowerCase()}${e.fonction.slice(1)}` : e.numero ? `, numéro ${e.numero}` : ''}</button>
  ));
}

// Une visite par personne et par jour. Le joueur voit quels clubs sont passés, un club ne voit qu'un nombre.
export function noterVisite(supabase, cible, moi) {
  if (cible !== moi) supabase.rpc('noter_visite', { p_cible: cible }).then(() => {});
}
