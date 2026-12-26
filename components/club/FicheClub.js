'use client';

import { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase-client';
import { avatarUrl } from '@/components/AvatarUpload';
import { fichesPossibles } from '@/lib/clubs';
import { prevenir } from '@/lib/prevenir';

// Relie le compte à la fiche du club sur la carte : une seule fiche par club. L'administrateur vérifie,
// puis les joueurs qui voulaient y jouer sont prévenus de son arrivée.
export default function FicheClub({ profile, onSaved, showToast, onOpenProfile }) {
  const supabase = createClient();
  const [fiches, setFiches] = useState(null);
  const [attendu, setAttendu] = useState(null); // { nombre, joueurs }

  useEffect(() => {
    if (profile.siren) {
      Promise.all([
        supabase.from('public_interets').select('joueurs').eq('siren', profile.siren).maybeSingle(),
        profile.verified ? supabase.from('interets').select('membre, cree_le, joueur:profiles!interets_membre_fkey(id, nom, avatar_path)').eq('siren', profile.siren).order('cree_le', { ascending: false }) : { data: [] },
      ]).then(([{ data: n }, { data: l }]) => setAttendu({ nombre: n?.joueurs || 0, joueurs: (l || []).filter((x) => x.joueur) }));
      return;
    }
    const demandee = profile.fiche_demandee;
    fetch('/data/clubs.json').then((r) => r.json()).then(({ clubs }) => setFiches(fichesPossibles(clubs, profile, demandee))).catch(() => setFiches([]));
  }, [profile.siren, profile.verified]);

  const prendre = async (f) => {
    const { error } = await supabase.from('profiles').update({ siren: f.siren }).eq('id', profile.id);
    if (error) { showToast(error.code === '23505' ? 'Cette fiche est déjà reliée à un autre compte. Écris-nous : turn-over@outlook.fr' : 'La fiche n’a pas été reliée. Réessaie.'); return; }
    onSaved({ siren: f.siren, verified: false });
    showToast('Ton club est sur la carte.');
    prevenir(supabase);
  };

  if (!profile.siren) {
    if (!fiches?.length) return null;
    return (
      <section className="tv-panel ta-fiche">
        <h3 className="tv-h3">C’est bien votre club&nbsp;?</h3>
        <p>Les clubs de rugby de France sont sur la carte de Turnover. Relie ton compte à la fiche du tien&nbsp;: dès qu’elle est vérifiée, ceux qui veulent y jouer sont prévenus.</p>
        <ul>{fiches.map((f) => <li key={f.siren}><div><b>{f.nom}</b><small>{f.ville}</small></div><button type="button" className="tv-b tv-b-primary" onClick={() => prendre(f)}>Oui, c’est nous</button></li>)}</ul>
      </section>
    );
  }
  if (!attendu?.nombre) return null;
  return (
    <section className="tv-panel ta-fiche">
      <h3 className="tv-h3">{attendu.nombre > 1 ? `${attendu.nombre} personnes veulent jouer chez toi` : 'Une personne veut jouer chez toi'}</h3>
      {profile.verified ? (
        <ul>
          {attendu.joueurs.map(({ joueur }) => {
            const url = avatarUrl(supabase, joueur.avatar_path);
            return <li key={joueur.id}>{url ? <img src={url} alt="" /> : <span aria-hidden="true">{joueur.nom?.charAt(0)}</span>}<div><b>{joueur.nom}</b></div><button type="button" className="tv-b tv-b-secondary" onClick={() => onOpenProfile(joueur.id)}>Voir le profil</button></li>;
          })}
        </ul>
      ) : <p>{attendu.nombre > 1 ? 'Leurs noms s’affichent' : 'Son nom s’affiche'} dès que ton club est vérifié. Écris-nous depuis l’adresse officielle du club : <a href={`mailto:turn-over@outlook.fr?subject=${encodeURIComponent(`Vérifier ${profile.nom}`)}`}>turn-over@outlook.fr</a>.</p>}
    </section>
  );
}
