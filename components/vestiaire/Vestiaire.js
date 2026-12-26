'use client';

import './vestiaire.css';
import { useEffect, useRef, useState } from 'react';
import Maillot from '@/components/Maillot';
import { dosDe } from '@/lib/maillot';
import { lireNom, garderNom } from '@/lib/mon-nom';
import { Casier, Rangee } from '@/components/vestiaire/Rangee';
import { needPoste } from '@/lib/needs';
import { ROLE_LABELS } from '@/lib/constants';

// Le vestiaire d'un club : un maillot par place à prendre, un par membre de l'équipe.
// annonces : [{…annonce, href}], missions : [{ id, titre, quand, reste, href }], equipe : public_equipe
// place : l'annonce choisie sur l'accueil, dont le maillot termine son trajet ici
export default function Vestiaire({ club, place, sous, ecusson, annonces, missions = [], equipe = [], contact, children }) {
  const [nom, setNom] = useState('');
  const champ = useRef(null);
  useEffect(() => { setNom(champ.current?.value || lireNom()); }, []); // déjà tapé avant que la page soit prête, ou nom connu
  const dos = nom.trim() || 'Ton nom';
  const rangs = {};
  const rang = (n) => { const k = n.poste || n.besoin_type; rangs[k] = (rangs[k] ?? -1) + 1; return rangs[k]; };
  const vide = annonces.length === 0;

  return (
    <section className="tl" aria-labelledby="tl-club">
      <div className="ts-wrap tl-tete">
        <div className="tl-club">
          {ecusson}
          <div>
            <h1 id="tl-club" className="ts-h1">{club.nom}</h1>
            <p>{sous}</p>
          </div>
        </div>
        <label className="tl-nom">
          <span>Ton nom sur le maillot</span>
          <input
            ref={champ} type="text" value={nom} maxLength={14} placeholder="Écris-le ici" autoComplete="off" autoCapitalize="words" spellCheck={false} enterKeyHint="done"
            onChange={(e) => { setNom(e.target.value); garderNom(e.target.value); }}
            onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }}
          />
        </label>
      </div>

      <Rangee>
        {annonces.map((n) => (
          <Casier
            key={n.id} allume href={n.href} plaque={needPoste(n)} sous={n.niveau || n.ville}
            maillot={<Maillot className={n.id === place ? 'tl-emporte' : ''} grand club={club} nom={dos} numero={dosDe(n, rang(n))} chasuble={n.besoin_type === 'benevole'} label={`Maillot à prendre : ${needPoste(n)}`} />}
            pied={<><span className="tv-b tv-b-primary">Postuler</span>{n.urgence && <small>{n.urgence}</small>}</>}
          />
        ))}
        {missions.map((m) => (
          <Casier
            key={m.id} allume href={m.href} plaque={m.titre} sous={m.quand}
            maillot={<Maillot grand club={club} nom={dos} numero="BÉNÉVOLE" chasuble label={`Mission bénévole : ${m.titre}`} />}
            pied={<><span className="tv-b tv-b-primary">Je viens aider</span><small>{m.reste > 1 ? `Il manque ${m.reste} personnes` : 'Il manque 1 personne'}</small></>}
          />
        ))}
        {vide && missions.length === 0 && (
          <Casier
            allume href={contact} plaque="Une place pour toi&nbsp;?"
            maillot={<Maillot grand club={club} nom={dos} label="Maillot à ton nom" />}
            pied={<span className="tv-b tv-b-primary">Écrire au club</span>}
          />
        )}
        {equipe.map((e, i) => (
          <Casier
            key={`${e.prenom}${i}`} href={e.page ? `/j/${e.page}` : null} plaque={e.prenom} sous={e.fonction || ROLE_LABELS[e.role]}
            maillot={<Maillot grand club={club} nom={e.prenom} numero={e.numero || (e.role === 'joueur' ? '' : dosDe({ besoin_type: e.role }))} chasuble={e.role === 'benevole'} />}
            pied={e.page ? <span className="tl-voir">Voir le profil</span> : null}
          />
        ))}
      </Rangee>
      {children}
    </section>
  );
}
