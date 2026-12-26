'use client';

import { useState } from 'react';
import { Icon } from '@/components/icons';
import { photo } from '@/lib/images';

export default function ProfileMediaGrid({ items }) {
  const [lightboxIdx, setLightboxIdx] = useState(null);

  if (!items || items.length === 0) return null;

  return (
    <>
      <div className="tv-masonry">
        {items.map((it, i) => (
          <button
            key={it.id}
            onClick={() => setLightboxIdx(i)}
            style={{ position: 'relative', display: 'block', borderRadius: 8, overflow: 'hidden', border: '1px solid var(--line)', padding: 0, cursor: 'pointer', background: 'var(--bg)' }}
          >
            {it.media_type === 'video' ? (
              <video src={it.url} preload="metadata" style={{ width: '100%', height: 'auto', display: 'block' }} />
            ) : (
              <img {...photo(it.url, '(max-width: 700px) 33vw, 300px')} alt="" loading="lazy" decoding="async" style={{ width: '100%', height: 'auto', display: 'block' }} />
            )}
            {it.media_type === 'video' && (
              <span style={{ position: 'absolute', top: 6, right: 6, fontSize: 14, filter: 'drop-shadow(0 0 3px rgba(0,0,0,0.6))' }}>▶️</span>
            )}
          </button>
        ))}
      </div>

      {lightboxIdx != null && (
        <div
          onClick={() => setLightboxIdx(null)}
          style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.92)', zIndex: 500, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}
        >
          <button onClick={() => setLightboxIdx(null)} style={{ position: 'absolute', top: 20, right: 20, background: 'transparent', border: 'none', color: 'var(--text)', fontSize: 28, cursor: 'pointer', display: 'flex' }} aria-label="Fermer"><Icon name="close" size={26} /></button>
          {lightboxIdx > 0 && (
            <button onClick={(e) => { e.stopPropagation(); setLightboxIdx(lightboxIdx - 1); }} style={{ position: 'absolute', left: 16, top: '50%', transform: 'translateY(-50%)', background: 'rgba(255,255,255,0.12)', border: 'none', color: 'var(--text)', fontSize: 24, width: 42, height: 42, borderRadius: '50%', cursor: 'pointer' }}>‹</button>
          )}
          {lightboxIdx < items.length - 1 && (
            <button onClick={(e) => { e.stopPropagation(); setLightboxIdx(lightboxIdx + 1); }} style={{ position: 'absolute', right: 16, top: '50%', transform: 'translateY(-50%)', background: 'rgba(255,255,255,0.12)', border: 'none', color: 'var(--text)', fontSize: 24, width: 42, height: 42, borderRadius: '50%', cursor: 'pointer' }}>›</button>
          )}
          <div onClick={(e) => e.stopPropagation()}>
            {items[lightboxIdx].media_type === 'video' ? (
              <video src={items[lightboxIdx].url} controls autoPlay style={{ maxWidth: '90vw', maxHeight: '85vh', borderRadius: 8 }} />
            ) : (
              <img {...photo(items[lightboxIdx].url, '90vw', [640, 1080, 1920])} alt="" style={{ maxWidth: '90vw', maxHeight: '85vh', objectFit: 'contain', borderRadius: 8 }} />
            )}
          </div>
        </div>
      )}
    </>
  );
}
