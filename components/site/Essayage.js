'use client';

import '@/components/vestiaire/vestiaire.css';
import { useEffect, useRef, useState } from 'react';
import Maillot from '@/components/Maillot';
import { Casier, Rangee } from '@/components/vestiaire/Rangee';
import { needPoste } from '@/lib/needs';
import { dosDe } from '@/lib/maillot';
import { lireNom, garderNom } from '@/lib/mon-nom';
import { PLACES } from '@/lib/places';

// Accueil : on écrit son nom, il s'imprime sur les maillots. annonces : les vraies places, chacune aux couleurs de son club.
export default function Essayage({ annonces = [] }) {
  const [nom, setNom] = useState('');
  const champ = useRef(null);
  useEffect(() => { setNom(champ.current?.value || lireNom()); }, []);
  const dos = nom.trim() || 'Ton nom';
  const reelles = annonces.length > 0;

  return (
    <section className="tl tl-accueil" id="places">
      <div className="ts-wrap tl-tete">
        <div>
          <h2 className="ts-h2">{reelles ? 'Les places à prendre en ce moment' : 'Essaie ton prochain maillot'}</h2>
          <p className="ts-lead">{reelles ? 'Chaque maillot attend quelqu’un dans un vrai vestiaire. Entre, regarde, postule.' : 'Dans le vestiaire de chaque club, une place à prendre est un maillot à ton nom.'}</p>
        </div>
        <label className="tl-nom">
          <span>Ton nom sur le maillot</span>
          <input
            ref={champ} type="text" value={nom} maxLength={14} placeholder="Écris-le ici" autoComplete="off" autoCapitalize="words" spellCheck={false} enterKeyHint="done"
            onChange={(e) => { setNom(e.target.value); garderNom(e.target.value); }} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }}
          />
        </label>
      </div>
      <Rangee>
        {reelles ? annonces.map((n) => (
          <Casier
            key={n.id} allume href={n.href} plaque={needPoste(n)} sous={n.club.nom}
            maillot={<Maillot grand club={n.club} nom={dos} numero={dosDe(n)} chasuble={n.besoin_type === 'benevole'} label={`Maillot à prendre : ${needPoste(n)}, ${n.club.nom}`} />}
            pied={<><span className="tv-b tv-b-primary">Entrer au vestiaire</span><small>{[n.niveau, n.ville].filter(Boolean).join(', ')}</small></>}
          />
        )) : PLACES.map((p) => (
          <Casier
            key={p.cle} allume href={`/inscription?role=${p.role}&place=${p.cle}`} plaque={p.plaque}
            maillot={<Maillot grand club={p.club} nom={dos} numero={p.numero} chasuble={p.chasuble} />}
            pied={<span className="tv-b tv-b-primary">C’est ma place</span>}
          />
        ))}
      </Rangee>
    </section>
  );
}
