'use client';

import { useState } from 'react';
import { sharePublicLink } from '@/lib/share';

export default function Partager({ path, titre, children = 'Partager le vestiaire', className = 'tv-b tv-b-secondary' }) {
  const [etat, setEtat] = useState('');
  return (
    <button type="button" className={className} onClick={() => sharePublicLink(path, titre, (m) => { setEtat(/copié/.test(m) ? 'Lien copié' : 'Partage impossible'); setTimeout(() => setEtat(''), 2600); })}>
      <span aria-live="polite">{etat || children}</span>
    </button>
  );
}
