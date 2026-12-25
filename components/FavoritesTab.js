'use client';

import { useState, useEffect } from 'react';
import { createClient } from '@/lib/supabase-client';
import { PageTitle, PageSubtitle } from '@/components/ui';
import { avatarUrl } from '@/components/AvatarUpload';
import FavoriteButton from '@/components/FavoriteButton';
import { SkeletonList } from '@/components/Skeleton';
import { PhotoEmpty } from '@/components/app/blocks';

function staffDetails(l) {
  if (l.role === 'sante') return `${l.specialite || 'Professionnel de santé'}${l.sport ? ' · ' + l.sport : ''}`;
  if (l.role === 'preparateur') return `Préparateur physique${l.sport ? ' · ' + l.sport : ''}`;
  if (l.role === 'entraineur') return `Entraîneur${l.sport ? ' ' + l.sport : ''}${l.niveau ? ' · ' + l.niveau : ''}`;
  if (l.role === 'arbitre') return `Arbitre${l.sport ? ' ' + l.sport : ''}${l.niveau ? ' · ' + l.niveau : ''}`;
  if (l.role === 'benevole') return l.type_mission || 'Bénévole';
  return '';
}

const TABLE_BY_TYPE = {
  player_listing: 'player_listings', staff_listing: 'staff_listings',
  club_need: 'club_needs', player_search: 'player_searches',
};

export default function FavoritesTab({ user, onContact, onViewGallery, onNavigate }) {
  const supabase = createClient();
  const [favorites, setFavorites] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    const { data: favs } = await supabase.from('favorites').select('*').eq('owner_id', user.id).order('created_at', { ascending: false });
    if (!favs || favs.length === 0) { setFavorites([]); setLoading(false); return; }

    const byType = {};
    for (const f of favs) (byType[f.target_type] ||= []).push(f.target_id);

    const enriched = [];
    for (const [type, ids] of Object.entries(byType)) {
      const table = TABLE_BY_TYPE[type];
      const selectExtra = type === 'club_need' ? '*' : '*, profiles(nom, avatar_path)';
      const { data } = await supabase.from(table).select(selectExtra).in('id', ids);
      for (const item of data || []) enriched.push({ ...item, _favType: type });
    }
    setFavorites(enriched);
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const describe = (item) => {
    if (item._favType === 'player_listing' || item._favType === 'player_search') return `${item.poste} · ${item.niveau} · ${item.ville}`;
    if (item._favType === 'club_need') return `${item.club} · ${item.poste || item.specialite || item.type_mission || ''} · ${item.ville}`;
    if (item._favType === 'staff_listing') return `${staffDetails(item)} · ${item.ville}`;
    return '';
  };

  const titleOf = (item) => {
    if (item._favType === 'club_need') return item.club;
    return item.profiles?.nom;
  };

  return (
    <div>
      <PageTitle>Favoris</PageTitle>
      <PageSubtitle>Les profils et annonces que tu as mis de côté.</PageSubtitle>

      {loading ? (
        <SkeletonList count={3} />
      ) : favorites.length === 0 ? (
        <PhotoEmpty title="Aucun favori pour le moment" sub="Touche le cœur sur une annonce ou un profil pour le retrouver ici." action={{ label: 'Lancer une recherche', onClick: () => onNavigate('recherche') }} />
      ) : (
        <div style={{ display: 'grid', gap: 12 }}>
          {favorites.map((item) => {
            const url = item.profiles?.avatar_path ? avatarUrl(supabase, item.profiles.avatar_path) : null;
            return (
              <div key={`${item._favType}:${item.id}`} style={{ background: 'var(--surface)', border: '1px solid var(--line)', borderRadius: 12, padding: 18, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                  {url && <img src={url} alt="" style={{ width: 42, height: 42, borderRadius: 8, objectFit: 'cover' }} />}
                  <div>
                    <div style={{ fontWeight: 600, fontSize: 14 }}>{titleOf(item)}</div>
                    <div style={{ fontSize: 14, color: 'var(--muted)', marginTop: 2 }}>{describe(item)}</div>
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <FavoriteButton targetType={item._favType} targetId={item.id} ownerId={user.id} />
                  {item.owner_id !== user.id && (
                    <button className="tv-b tv-b-primary" onClick={() => onContact(item.owner_id, titleOf(item), describe(item))}>Contacter</button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
