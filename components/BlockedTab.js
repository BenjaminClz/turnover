'use client';

import { createClient } from '@/lib/supabase-client';
import { avatarUrl } from '@/components/AvatarUpload';
import { ROLE_LABELS } from '@/lib/constants';
import { useBlocage } from '@/lib/blocage';

export default function BlockedTab() {
  const supabase = createClient();
  const { mine, unblock } = useBlocage();

  return (
    <div className="ta-narrow">
      <h1 className="tv-page-title">Membres bloqués</h1>
      <p className="ta-lead">Vous ne pouvez plus vous écrire ni voir vos profils. Pour bloquer quelqu’un, ouvre son profil ou votre conversation.</p>
      {mine.length === 0 ? (
        <p className="ta-none">Tu n’as bloqué personne.</p>
      ) : (
        <ul className="ta-people">
          {mine.map(({ bloque, profil }) => {
            const nom = profil?.nom || 'Ce membre';
            const url = avatarUrl(supabase, profil?.avatar_path);
            return (
              <li key={bloque}>
                {url ? <img src={url} alt="" /> : <span aria-hidden="true">{nom.charAt(0).toUpperCase()}</span>}
                <div><b>{nom}</b>{profil?.role && <small>{ROLE_LABELS[profil.role]}</small>}</div>
                <button type="button" className="tv-b tv-b-secondary" onClick={() => unblock(bloque, nom)}>Débloquer</button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
