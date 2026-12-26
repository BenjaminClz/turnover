'use client';

import { useState, useRef } from 'react';
import { createClient } from '@/lib/supabase-client';
import { preparerPhoto, heicError } from '@/lib/heic';
import { petite } from '@/lib/images';

const BUCKET = 'avatars';
const MAX_FILE_BYTES = 5 * 1024 * 1024; // 5 Mo, largement suffisant pour une photo de profil

// w : largeur voulue, en pixels réels (un écran récent en affiche 2 ou 3 par point)
export function avatarUrl(supabase, path, w = 96) {
  if (!path) return null;
  return petite(supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl, w);
}

export default function AvatarUpload({ userId, currentPath, onUploaded, showToast, size = 84, overlay = false }) {
  const supabase = createClient();
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef(null);
  const url = avatarUrl(supabase, currentPath, 384);

  const handleFile = async (original) => {
    if (!original) return;
    let file;
    setUploading(true);
    try { file = await preparerPhoto(original, 640); } catch { showToast(heicError(original.name)); return; } finally { setUploading(false); }
    if (!file.type.startsWith('image/')) { showToast('Choisis une image (jpg, png…).'); return; }
    if (file.size > MAX_FILE_BYTES) { showToast('Image trop lourde (max 5 Mo).'); return; }

    setUploading(true);
    const ext = file.name.split('.').pop();
    const path = `${userId}/avatar_${Date.now()}.${ext}`;

    const { error: uploadError } = await supabase.storage.from(BUCKET).upload(path, file, { upsert: true });
    if (uploadError) { showToast("Échec de l'envoi de la photo."); setUploading(false); return; }

    const { error: dbError } = await supabase.from('profiles').update({ avatar_path: path }).eq('id', userId);
    setUploading(false);
    if (dbError) { showToast("Photo envoyée mais erreur d'enregistrement."); return; }

    showToast('Photo de profil mise à jour');
    onUploaded?.(path);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  if (overlay) {
    const label = url ? 'Changer la photo de profil' : 'Ajouter une photo de profil';
    return (
      <div className="ta-avatar" aria-busy={uploading}>
        <div style={{ width: size, height: size, borderRadius: '50%', overflow: 'hidden', background: 'var(--surface-2)', display: 'grid', placeItems: 'center', opacity: uploading ? 0.5 : 1 }}>
          {url
            ? <img src={url} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
            : <svg width={size * 0.4} height={size * 0.4} viewBox="0 0 24 24" fill="none" stroke="var(--muted)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="12" cy="7" r="4" /></svg>}
        </div>
        <input ref={fileInputRef} type="file" accept="image/*,.heic,.heif" className="tv-sr" aria-label={label} onChange={(e) => handleFile(e.target.files?.[0])} id={`avatar-upload-${userId}`} />
        <label htmlFor={`avatar-upload-${userId}`} className="ta-avatar-edit" title={label}>
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" /><circle cx="12" cy="13" r="4" /></svg>
        </label>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
      <div style={{
        width: size, height: size, borderRadius: '50%', overflow: 'hidden', flexShrink: 0,
        background: url ? 'transparent' : 'var(--surface-2)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        border: '2px solid var(--line)',
      }}>
        {url ? (
          <img src={url} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
        ) : (
          <svg width={size * 0.42} height={size * 0.42} viewBox="0 0 24 24" fill="none" stroke="var(--muted)" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="12" cy="7" r="4" /></svg>
        )}
      </div>
      <div>
        <input ref={fileInputRef} type="file" accept="image/*,.heic,.heif" onChange={(e) => handleFile(e.target.files?.[0])} style={{ display: 'none' }} id={`avatar-upload-${userId}`} />
        <label htmlFor={`avatar-upload-${userId}`} style={{ display: 'inline-block', background: 'transparent', border: '1px solid var(--line)', color: 'var(--text)', padding: '9px 18px', borderRadius: 8, fontWeight: 600, fontSize: 14, cursor: 'pointer' }}>
          {uploading ? 'Envoi…' : (url ? 'Changer la photo' : 'Ajouter une photo')}
        </label>
      </div>
    </div>
  );
}
