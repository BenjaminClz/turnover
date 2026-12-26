'use client';

import { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase-client';
import { jourCourt, heure } from '@/lib/dates';

// À côté du fil : les prochaines missions de mon club où il manque du monde
export default function CoupDeMain({ user, role, onVoir }) {
  const [missions, setMissions] = useState([]);
  useEffect(() => {
    const supabase = createClient();
    let actif = true;
    (async () => {
      const clubs = role === 'club' ? [user.id] : ((await supabase.from('equipe').select('club').eq('membre', user.id).eq('statut', 'membre')).data || []).map((e) => e.club);
      if (!clubs.length) return;
      const { data } = await supabase.from('public_missions').select('id, titre, debut, places, inscrits, club_nom').in('club', clubs).order('debut').limit(8);
      if (actif) setMissions((data || []).filter((m) => m.inscrits < m.places).slice(0, 3));
    })();
    return () => { actif = false; };
  }, [user.id, role]);
  if (!missions.length) return null;

  return (
    <section>
      <h2 className="tv-h3">{role === 'club' ? 'Il manque des bras' : 'Ton club a besoin d’aide'}</h2>
      <ul className="ta-list">
        {missions.map((m) => (
          <li key={m.id}>
            <a className="ta-row" href={`/m/${m.id}`}>
              <div className="ta-row-t"><b>{m.titre}</b><span>{[`${jourCourt(m.debut)}, ${heure(m.debut)}`, role !== 'club' && m.club_nom].filter(Boolean).join(', ')}</span></div>
              <span className="ta-num"><span className="tv-sr">Il manque </span><span aria-hidden="true">−</span>{m.places - m.inscrits}</span>
            </a>
          </li>
        ))}
      </ul>
      {role === 'club' && <button type="button" className="ta-more" onClick={onVoir}>Gérer les bénévoles</button>}
    </section>
  );
}
