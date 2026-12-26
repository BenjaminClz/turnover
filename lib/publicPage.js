import { isHeicPath } from '@/lib/heic';
import { photo, petite } from '@/lib/images';
import { supaGet, publicUrl } from '@/lib/lecture';

// Styles et éléments communs aux pages publiques (/j joueur, /c club)
export const PUBLIC_CSS = `
.pj-wrap { max-width: 820px; margin: 0 auto; padding: 0 5vw 40px; }
body { padding-bottom: 92px; }
.pj-niche { --w: clamp(250px, 30vw, 330px); height: calc(var(--h) * .47); }
.pj-head { position: relative; display: flex; gap: 28px; align-items: flex-start; padding: 22px 0 28px; }
.pj-head h1 { font-family: 'Archivo', 'Inter', sans-serif; font-stretch: 114%; font-weight: 640 !important; letter-spacing: -0.034em; line-height: 1.05; }
.pj-avatar { width: 128px; height: 128px; margin-top: -76px; border-radius: 999px; flex-shrink: 0; object-fit: cover; background: var(--surface-2); border: 5px solid var(--bg); }
.pj-pills { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 14px; }
.pj-pill { display: inline-flex; align-items: center; gap: 6px; font-size: 13px; padding: 5px 11px; border-radius: 999px; border: 1px solid var(--line); color: var(--text-2); white-space: nowrap; }
.pj-pill-lime { border-color: transparent; background: var(--lime-soft); color: var(--lime); font-weight: 600; }
.pj-grid-stats { display: grid; grid-template-columns: auto 1fr; gap: 32px; align-items: center; }
.pj-bars { display: grid; grid-template-columns: 1fr 1fr; gap: 14px 28px; }
.pj-photos { display: grid; grid-template-columns: repeat(3, 1fr); gap: 4px; border-radius: 12px; overflow: hidden; }
.pj-photo { position: relative; aspect-ratio: 1; background: var(--surface); overflow: hidden; display: block; }
.pj-photo img, .pj-photo video { width: 100%; height: 100%; object-fit: cover; display: block; transition: transform .3s var(--ease); }
.pj-photo:hover img { transform: scale(1.04); }
.pj-cta-bar { position: fixed; left: 0; right: 0; bottom: 0; z-index: 30; padding: 12px 5vw calc(12px + env(safe-area-inset-bottom)); background: rgba(11,31,26,0.94); backdrop-filter: blur(10px); border-top: 1px solid var(--line); }
.pj-cta-inner { max-width: 820px; margin: 0 auto; display: flex; gap: 16px; align-items: center; justify-content: space-between; }
@media (max-width: 640px) {
  .pj-head { flex-direction: column; align-items: center; text-align: center; gap: 14px; padding-top: 0; }
  .pj-pills-head { justify-content: center; }
  .pj-avatar { width: 112px; height: 112px; margin-top: -56px; }
  .pj-grid-stats { grid-template-columns: 1fr; gap: 20px; }
  .pj-bars { grid-template-columns: 1fr; }
  .pj-cta-text { display: none; }
  .pj-cta-inner .tv-b { width: 100%; }
}
`;

const PIN = 'M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21zM12 12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z';

export const Icon = ({ d = PIN, size = 14 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
);

export function Section({ title, children }) {
  return (
    <section style={{ padding: '28px 0', borderTop: '1px solid var(--line-soft)' }}>
      <div className="tv-section-label">{title}</div>
      {children}
    </section>
  );
}

export function PhotoGrid({ items }) {
  return (
    <div className="pj-photos">
      {items.map((it) => (
        <a key={it.id} className="pj-photo" href={it.url} target="_blank" rel="noopener noreferrer">
          {it.media_type === 'video'
            ? <video src={`${it.url}#t=0.1`} muted playsInline preload="metadata" />
            : <img {...photo(it.url, '(max-width: 820px) 33vw, 270px')} alt="" loading="lazy" decoding="async" />}
        </a>
      ))}
    </div>
  );
}

export function CtaBar({ title, subtitle, label, href = '/inscription' }) {
  return (
    <div className="pj-cta-bar">
      <div className="pj-cta-inner">
        <div className="pj-cta-text" style={{ minWidth: 0 }}>
          <div style={{ fontWeight: 600 }}>{title}</div>
          <div style={{ fontSize: 13, color: 'var(--muted)' }}>{subtitle}</div>
        </div>
        <a href={href} className="tv-b tv-b-primary tv-b-lg">{label}</a>
      </div>
    </div>
  );
}

export { supaGet, publicUrl };
export const avatarPublic = (path, w = 384) => petite(publicUrl('avatars', path), w);
export const initials = (nom) => (nom || '?').split(' ').filter(Boolean).map((w) => w[0]).slice(0, 2).join('').toUpperCase();

export async function fetchGallery(ownerId) {
  const rows = await supaGet(`gallery_items?owner_id=eq.${ownerId}&select=id,file_path,media_type&order=pinned.desc.nullslast,created_at.desc&limit=12`);
  // Les anciennes photos HEIC, illisibles hors Safari, sont masquées tant qu'elles ne sont pas converties
  return (rows || []).filter((it) => !isHeicPath(it.file_path)).map((it) => ({ ...it, url: publicUrl('gallery', it.file_path) }));
}
