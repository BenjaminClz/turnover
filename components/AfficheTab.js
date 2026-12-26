'use client';

import { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase-client';
import { needPhrase, needStatus } from '@/lib/needs';
import { SITE_URL } from '@/lib/site';
import { ShareIcon } from '@/lib/share';

const FORMATS = [
  { value: 'story', label: 'Story', ratio: '9 / 16' },
  { value: 'publication', label: 'Publication', ratio: '4 / 5' },
];

// Page « Affiche » d'une annonce : aperçu, partage, téléchargement et texte prêt à coller
export default function AfficheTab({ annonceId, user, profile, showToast, onBack }) {
  const supabase = createClient();
  const [need, setNeed] = useState(undefined);
  const [format, setFormat] = useState('story');
  const [ready, setReady] = useState(false);
  const [canShare, setCanShare] = useState(false);

  useEffect(() => {
    (async () => {
      const { data } = await supabase.from('club_needs').select('*').eq('id', annonceId).eq('owner_id', user.id).maybeSingle();
      setNeed(data || null);
    })();
    try { setCanShare(navigator.canShare?.({ files: [new File([''], 'a.png', { type: 'image/png' })] }) === true); } catch { /* partage indisponible */ }
  }, [annonceId]);
  useEffect(() => { setReady(false); }, [format]);

  const back = <button type="button" className="ta-textlink" onClick={onBack}>Retour à mon espace</button>;
  if (need === undefined) return <div className="ta-narrow">{back}</div>;
  if (!need || needStatus(need) === 'masquee') {
    return (
      <div className="ta-narrow">
        {back}
        <h1 className="tv-page-title" style={{ marginTop: 20 }}>Affiche indisponible</h1>
        <p className="ta-lead">{need ? 'Cette annonce est masquée. Confirme-la dans ton espace pour créer son affiche.' : 'Cette annonce n’existe plus.'}</p>
      </div>
    );
  }

  // La version change avec l'annonce ou le logo : l'image n'est jamais une ancienne copie
  const version = [need.poste, need.specialite, need.niveau, need.ville, need.urgence, profile?.nom, profile?.avatar_path].join('|');
  const src = `/c/${user.id}/affiche/${need.id}?format=${format}&v=${encodeURIComponent(version)}`;
  const link = `${SITE_URL}/c/${profile?.adresse_page || user.id}`;
  const caption = `${profile?.nom} cherche ${needPhrase(need)}${need.ville ? ` à ${need.ville}` : ''}${need.niveau ? ` (${need.niveau})` : ''}. Pour postuler : ${link}`;
  const fileName = `Affiche ${profile?.nom || 'club'} ${format}.png`.replace(/[^\p{L}\p{N} ._-]/gu, '');

  const file = async () => {
    const res = await fetch(src);
    if (!res.ok) throw new Error(`Affiche : ${res.status}`);
    return new File([await res.blob()], fileName, { type: 'image/png' });
  };
  const share = async () => {
    try { await navigator.share({ files: [await file()], text: caption }); } catch (err) {
      if (err?.name !== 'AbortError') showToast('Le partage n’a pas fonctionné. Télécharge l’image à la place.');
    }
  };
  const download = async () => {
    try {
      const url = URL.createObjectURL(await file());
      const a = document.createElement('a');
      a.href = url; a.download = fileName; a.click();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
    } catch { showToast('L’image n’a pas pu être téléchargée. Réessaie.'); }
  };
  const copy = async (text, done) => {
    try { await navigator.clipboard.writeText(text); showToast(done); } catch { showToast('La copie n’a pas fonctionné.'); }
  };

  return (
    <div className="ta-affiche">
      <div className="ta-affiche-head">
        {back}
        <h1 className="tv-page-title">Affiche de l’annonce</h1>
        <p className="ta-lead">Partage-la avec tes joueurs et leurs amis. Le QR code ouvre la page de ton club, où l’on peut postuler.</p>
        <div className="ta-chips" role="group" aria-label="Format de l’affiche">
          {FORMATS.map((f) => <button key={f.value} type="button" aria-pressed={format === f.value} onClick={() => setFormat(f.value)}>{f.label}</button>)}
        </div>
      </div>

      <div className={`ta-affiche-img${ready ? ' is-ready' : ''}`} style={{ aspectRatio: FORMATS.find((f) => f.value === format).ratio }}>
        <img key={src} src={src} alt={`Affiche : ${profile?.nom} cherche ${needPhrase(need)}`} onLoad={() => setReady(true)} onError={() => showToast('L’affiche n’a pas pu être créée. Réessaie dans un instant.')} />
      </div>

      <div className="ta-affiche-out">
        <div className="ta-affiche-actions">
          {canShare && <button type="button" className="tv-b tv-b-primary tv-b-lg" onClick={share}><ShareIcon />Partager l’affiche</button>}
          <button type="button" className={`tv-b tv-b-lg ${canShare ? 'tv-b-secondary' : 'tv-b-primary'}`} onClick={download}>Télécharger l’image</button>
        </div>
        <h2 className="tv-h3">Texte à coller avec l’affiche</h2>
        <p className="ta-caption">{caption}</p>
        <div className="ta-affiche-actions">
          <button type="button" className="tv-b tv-b-secondary" onClick={() => copy(caption, 'Texte copié.')}>Copier le texte</button>
          <button type="button" className="tv-b tv-b-secondary" onClick={() => copy(link, 'Lien copié. Dans une story, colle-le avec l’autocollant « Lien ».')}>Copier le lien</button>
        </div>
      </div>
    </div>
  );
}
