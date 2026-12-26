'use client';

import { useEffect, useState } from 'react';
import Niche from '@/components/vestiaire/Niche';
import Maillot from '@/components/Maillot';
import { MOTS } from '@/lib/maillot';
import { lireNom } from '@/lib/mon-nom';

// « Rugby Club Annemasse » ne tient pas sur un maillot : on garde « Annemasse »
const nomClub = (nom = '') => (nom.trim().length > 14 ? nom.trim().split(/\s+/).pop() : nom.trim()) || 'Ton club';

// À côté du formulaire d'inscription : le maillot prend le nom qu'on tape (voir SignupForm).
// role, numero : ceux du maillot choisi à la page d'avant. Changer de type de compte change le dos.
// mini : petit maillot à côté du titre, sur téléphone.
export default function CoteMaillot({ club, role, numero, mini = false }) {
  const [saisie, setSaisie] = useState({ role });
  useEffect(() => {
    if (role !== 'club') setSaisie((s) => ({ ...s, nom: lireNom() }));
    const suivre = (e) => setSaisie(e.detail);
    window.addEventListener('tv-maillot', suivre);
    return () => window.removeEventListener('tv-maillot', suivre);
  }, []);
  const dos = saisie.role === role ? numero : saisie.role === 'joueur' ? '10' : MOTS[saisie.role];
  const maillot = { club, chasuble: saisie.role === 'benevole', nom: saisie.role === 'club' ? nomClub(saisie.nom) : saisie.nom || 'Ton nom', numero: dos };
  return mini ? <Maillot className="ts-mini" {...maillot} /> : <Niche className="ts-auth-niche" {...maillot} />;
}
