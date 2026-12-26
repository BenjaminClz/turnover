'use client';

import { useEffect, useState } from 'react';
import { vouloirJouer, dejaNote, messageAuClub } from '@/lib/interets';

// Pour un club pas encore inscrit : « Je veux y jouer », puis le message à lui envoyer.
// Et pour celui qui le dirige : « C'est mon club », inscription déjà remplie.
export default function VeuxJouer({ club, className = 'tv-b tv-b-secondary' }) {
  const [etat, setEtat] = useState('libre'); // libre, envoi, note, erreur, refus
  const [copie, setCopie] = useState(false);
  useEffect(() => { setEtat(dejaNote(club.siren) ? 'note' : 'libre'); setCopie(false); }, [club.siren]);

  const cliquer = async () => {
    setEtat('envoi');
    try {
      if (await vouloirJouer({ siren: club.siren, nom: club.nom, ville: club.ville })) setEtat('note');
      else window.location.href = `/inscription?role=joueur&veut=${club.siren}`;
    } catch (err) { if (err?.code === 'P0001') { setEtat('refus'); return; } console.error('Intérêt :', err); setEtat('erreur'); }
  };
  const texte = messageAuClub(club);
  const prevenir = async () => {
    if (navigator.share) { try { await navigator.share({ text: texte }); return; } catch (err) { if (err?.name === 'AbortError') return; } }
    try { await navigator.clipboard.writeText(texte); setCopie(true); } catch { window.location.href = `https://wa.me/?text=${encodeURIComponent(texte)}`; }
  };

  return (
    <span className="tc-actions">
      {etat === 'note' ? <button type="button" className={className} onClick={prevenir}>{copie ? 'Message copié' : 'Prévenir le club'}</button>
        : etat === 'refus' ? <small role="alert">Réservé aux comptes joueur et staff</small>
          : <button type="button" className={className} onClick={cliquer} disabled={etat === 'envoi'}>{etat === 'erreur' ? 'Réessayer' : 'Je veux y jouer'}</button>}
      <a href={`/inscription?role=club&fiche=${club.siren}`} aria-label={`${club.nom}, c’est mon club : l’inscrire`}>C’est mon club</a>
    </span>
  );
}
