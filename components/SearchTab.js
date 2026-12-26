'use client';

import { useState, useEffect } from 'react';
import { createClient } from '@/lib/supabase-client';
import { isVisibleNeed } from '@/lib/needs';
import { useBlocage } from '@/lib/blocage';
import { SPORTS, NIVEAUX, URGENCES, ROLE_LABELS } from '@/lib/constants';
import { EmptyState, TextInput, Select, Field } from '@/components/ui';
import { AppHero } from '@/components/app/blocks';
import { geocodeVille, distanceKm } from '@/lib/geo';
import { avatarUrl } from '@/components/AvatarUpload';
import ReportButton from '@/components/ReportButton';
import FavoriteButton from '@/components/FavoriteButton';
import { SkeletonList } from '@/components/Skeleton';
import SearchMap from '@/components/SearchMap';
import { Icon } from '@/components/icons';

const RAYONS = [10, 25, 50, 100, 'Toute la France'];
const STAFF_ROLES = ['sante', 'preparateur', 'entraineur', 'arbitre', 'benevole'];
const CARD_GRID = { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: 14 };

function staffDetails(l) {
  if (l.role === 'sante') return `${l.specialite || 'Professionnel de santé'}${l.sport ? ' · ' + l.sport : ''}`;
  if (l.role === 'preparateur') return `Préparateur physique${l.sport ? ' · ' + l.sport : ''}`;
  if (l.role === 'entraineur') return `Entraîneur${l.sport ? ' ' + l.sport : ''}${l.niveau ? ' · ' + l.niveau : ''}`;
  if (l.role === 'arbitre') return `Arbitre${l.sport ? ' ' + l.sport : ''}${l.niveau ? ' · ' + l.niveau : ''}`;
  if (l.role === 'benevole') return l.type_mission === 'Autre' && l.type_mission_autre ? l.type_mission_autre : (l.type_mission || 'Bénévole');
  return '';
}

function needDetails(n) {
  if (n.besoin_type === 'joueur' || !n.besoin_type) {
    const base = `${n.poste || ''} · ${n.niveau || ''}`.trim();
    return n.remuneration ? `${base} · ${n.remuneration}` : base;
  }
  if (n.besoin_type === 'sante') return `${n.specialite || 'Professionnel de santé'}${n.sport ? ' · ' + n.sport : ''}`;
  if (n.besoin_type === 'preparateur') return `Préparateur physique${n.sport ? ' · ' + n.sport : ''}`;
  if (n.besoin_type === 'entraineur') return `${n.specialite || 'Entraîneur'}${n.sport ? ' ' + n.sport : ''}${n.niveau ? ' · ' + n.niveau : ''}`;
  if (n.besoin_type === 'arbitre') return `Arbitre${n.sport ? ' ' + n.sport : ''}${n.niveau ? ' · ' + n.niveau : ''}`;
  if (n.besoin_type === 'benevole') return n.type_mission === 'Autre' && n.type_mission_autre ? n.type_mission_autre : (n.type_mission || 'Bénévole');
  return '';
}

export default function SearchTab({ user, viewerRole, showToast, onContact, onViewGallery, onOpenProfile }) {
  const supabase = createClient();
  const isClub = viewerRole === 'club';
  const { hidden } = useBlocage();
  const [needs, setNeeds] = useState([]);
  const [players, setPlayers] = useState([]);
  const [playerSearches, setPlayerSearches] = useState([]);
  const [staff, setStaff] = useState([]);
  const [loading, setLoading] = useState(true);

  const [searchCategory, setSearchCategory] = useState(isClub ? 'Tous' : 'club');
  const [searchSport, setSearchSport] = useState(() => (typeof window !== 'undefined' && localStorage.getItem('tv-search-sport')) || 'Tous');
  const [searchNiveau, setSearchNiveau] = useState(() => (typeof window !== 'undefined' && localStorage.getItem('tv-search-niveau')) || 'Tous');
  const [searchName, setSearchName] = useState('');
  const [searchUrgence, setSearchUrgence] = useState('Tous');
  const [playerDispoFilter, setPlayerDispoFilter] = useState('Tous');
  const [villeInput, setVilleInput] = useState(() => (typeof window !== 'undefined' && localStorage.getItem('tv-search-ville')) || '');
  const [originCoords, setOriginCoords] = useState(() => {
    if (typeof window === 'undefined') return null;
    const saved = localStorage.getItem('tv-search-coords');
    return saved ? JSON.parse(saved) : null;
  });
  const [rayon, setRayon] = useState('Toute la France');
  const [geocodingOrigin, setGeocodingOrigin] = useState(false);
  const [viewMode, setViewMode] = useState('liste');

  useEffect(() => {
    (async () => {
      setLoading(true);
      if (isClub) {
        const [{ data: n }, { data: p }, { data: ps }, { data: s }] = await Promise.all([
          supabase.from('club_needs').select('*, profiles(avatar_path, verified)').order('created_at', { ascending: false }).limit(400),
          supabase.from('player_listings').select('*, profiles(nom, avatar_path, last_seen_at)').eq('published', true).order('created_at', { ascending: false }).limit(400),
          supabase.from('player_searches').select('*, profiles(nom, avatar_path)').order('created_at', { ascending: false }).limit(400),
          supabase.from('staff_listings').select('*, profiles(nom, avatar_path)').order('created_at', { ascending: false }).limit(400),
        ]);
        setNeeds((n || []).filter(isVisibleNeed));
        setPlayers(p || []);
        setPlayerSearches(ps || []);
        setStaff(s || []);
      } else {
        const { data } = await supabase.from('club_needs').select('*, profiles(avatar_path, verified)').order('created_at', { ascending: false }).limit(400);
        const n = (data || []).filter(isVisibleNeed);
        const ownerIds = [...new Set(n.map((x) => x.owner_id))];
        let activeOwners = new Set();
        if (ownerIds.length > 0) {
          const { data: subs } = await supabase.from('subscriptions').select('owner_id, status').in('owner_id', ownerIds).eq('status', 'active');
          activeOwners = new Set((subs || []).map((s) => s.owner_id));
        }
        const withFeatured = n.map((x) => ({ ...x, _featured: activeOwners.has(x.owner_id) }));
        withFeatured.sort((a, b) => (b._featured ? 1 : 0) - (a._featured ? 1 : 0));
        setNeeds(withFeatured);

        // Un joueur/staff peut aussi voir les autres profils.
        const [{ data: p }, { data: s }] = await Promise.all([
          supabase.from('player_listings').select('*, profiles(nom, avatar_path, last_seen_at)').eq('published', true).order('created_at', { ascending: false }).limit(400),
          supabase.from('staff_listings').select('*, profiles(nom, avatar_path)').order('created_at', { ascending: false }).limit(400),
        ]);
        setPlayers(p || []);
        setStaff(s || []);
      }
      setLoading(false);
    })();
  }, []);

  useEffect(() => { localStorage.setItem('tv-search-sport', searchSport); }, [searchSport]);
  useEffect(() => { localStorage.setItem('tv-search-niveau', searchNiveau); }, [searchNiveau]);

  const handleLocate = async () => {
    if (!villeInput.trim()) { setOriginCoords(null); return; }
    setGeocodingOrigin(true);
    const geo = await geocodeVille(villeInput);
    setGeocodingOrigin(false);
    if (!geo) { showToast(`Ville "${villeInput}" non reconnue.`); setOriginCoords(null); localStorage.removeItem('tv-search-coords'); return; }
    setOriginCoords(geo);
    localStorage.setItem('tv-search-ville', villeInput);
    localStorage.setItem('tv-search-coords', JSON.stringify(geo));
  };

  const withDistance = (list) => list.map((item) => ({
    ...item,
    _distance: originCoords ? distanceKm(originCoords.latitude, originCoords.longitude, item.latitude, item.longitude) : null,
  }));

  const applyCommonFilters = (list) => {
    let out = withDistance(list.filter((it) => !hidden.has(it.owner_id)));
    if (searchSport !== 'Tous') out = out.filter((it) => it.sport === searchSport);
    if (originCoords && rayon !== 'Toute la France') out = out.filter((it) => it._distance != null && it._distance <= rayon);
    out = out.sort((a, b) => {
      const featuredDiff = (b._featured ? 1 : 0) - (a._featured ? 1 : 0);
      if (featuredDiff !== 0) return featuredDiff;
      if (originCoords) return (a._distance ?? Infinity) - (b._distance ?? Infinity);
      return 0;
    });
    return out;
  };

  const nameFilter = (name) => {
    if (!searchName.trim()) return true;
    return (name || '').toLowerCase().includes(searchName.trim().toLowerCase());
  };

  const filteredNeeds = applyCommonFilters(
    (searchNiveau !== 'Tous' ? needs.filter((n) => n.niveau === searchNiveau) : needs)
      .filter((n) => searchUrgence === 'Tous' || n.urgence === searchUrgence)
  ).filter((n) => nameFilter(n.club));
  const filteredPlayers = applyCommonFilters(searchNiveau !== 'Tous' ? players.filter((p) => p.niveau === searchNiveau) : players)
    .filter((p) => playerDispoFilter === 'Tous' || p.dispo === playerDispoFilter)
    .filter((p) => nameFilter(p.profiles?.nom));
  const filteredPlayerSearches = applyCommonFilters(searchNiveau !== 'Tous' ? playerSearches.filter((s) => s.niveau === searchNiveau) : playerSearches)
    .filter((s) => nameFilter(s.profiles?.nom));
  const filteredStaff = applyCommonFilters(staff)
    .filter((s) => nameFilter(s.profiles?.nom));

  const showNeeds = searchCategory === 'Tous' || searchCategory === 'club';
  const showPlayers = searchCategory === 'Tous' || searchCategory === 'joueur';
  const showStaffRoles = searchCategory === 'Tous' ? STAFF_ROLES : (STAFF_ROLES.includes(searchCategory) ? [searchCategory] : []);

  // On affiche les résultats uniquement si l'utilisateur a explicitement lancé une recherche
  // (localisé une ville ou tapé un nom). Les filtres dropdown seuls ne déclenchent pas l'affichage.
  const hasActiveFilter = !!originCoords || searchName.trim() !== '';

  const mapMarkers = [
    ...(showNeeds ? filteredNeeds.map((n) => ({ lat: n.latitude, lng: n.longitude, title: `${n.club} · ${needDetails(n)}`, color: '#D4FF3F', kind: 'need', data: n })) : []),
    ...(showPlayers ? filteredPlayers.map((p) => ({ lat: p.latitude, lng: p.longitude, title: `${p.profiles?.nom} · ${p.poste}`, color: '#7FD1FF', kind: 'player', data: p })) : []),
    ...(showStaffRoles.length > 0 ? filteredStaff.filter((s) => showStaffRoles.includes(s.role)).map((s) => ({ lat: s.latitude, lng: s.longitude, title: `${s.profiles?.nom} · ${ROLE_LABELS[s.role]}`, color: '#FFB86B', kind: 'staff', data: s })) : []),
  ];

  const handleMarkerClick = (marker) => {
    onOpenProfile(marker.data.owner_id);
  };

  return (
    <div>
      <AppHero
        compact photo="touche" position="50% 30%"
        title={isClub ? 'Trouve ton prochain joueur' : 'Trouve ton prochain club'}
        lead="Indique ta ville, les résultats s’affichent du plus proche au plus loin."
      >
        <form className="ta-search" onSubmit={(e) => { e.preventDefault(); handleLocate(); }}>
          <label>
            <span>Autour de</span>
            <input autoFocus value={villeInput} onChange={(e) => setVilleInput(e.target.value)} placeholder="Ta ville" autoComplete="address-level2" />
          </label>
          <button type="submit" disabled={geocodingOrigin}>{geocodingOrigin ? 'Recherche…' : 'Rechercher'}</button>
        </form>
        {!isClub && <a className="ta-textlink" style={{ alignSelf: 'flex-start', marginTop: 12, color: 'var(--text)' }} href="/clubs">Voir tous les clubs de France sur la carte</a>}
      </AppHero>

      {originCoords && (
        <div className="ta-chips" role="group" aria-label="Rayon de recherche" style={{ marginBottom: 28 }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, marginRight: 8 }}><Icon name="pin" size={15} />Autour de {originCoords.label}</span>
          {RAYONS.map((r) => (
            <button key={r} type="button" aria-pressed={rayon === r} onClick={() => setRayon(r)}>{r === 'Toute la France' ? r : `${r} km`}</button>
          ))}
        </div>
      )}

      <div className="ta-filters" style={{ marginBottom: 28 }}>
        <Field label="Catégorie">
          <Select value={searchCategory} onChange={(e) => setSearchCategory(e.target.value)} options={
            isClub
              ? [{ value: 'Tous', label: 'Toutes les catégories' }, { value: 'joueur', label: 'Joueurs' }, ...STAFF_ROLES.map((r) => ({ value: r, label: ROLE_LABELS[r] }))]
              : [{ value: 'club', label: 'Clubs' }, { value: 'joueur', label: 'Joueurs' }, ...STAFF_ROLES.map((r) => ({ value: r, label: ROLE_LABELS[r] }))]
          } />
        </Field>
        {/* Le filtre sport réapparaîtra dès que plusieurs sports seront actifs (lib/constants.js) */}
        {SPORTS.length > 1 && <Field label="Sport"><Select value={searchSport} onChange={(e) => setSearchSport(e.target.value)} options={['Tous', ...SPORTS]} /></Field>}
        <Field label="Niveau"><Select value={searchNiveau} onChange={(e) => setSearchNiveau(e.target.value)} options={['Tous', ...NIVEAUX]} /></Field>
        <Field label="Nom"><TextInput value={searchName} onChange={(e) => setSearchName(e.target.value)} placeholder={isClub ? 'Nom du joueur' : 'Nom du club ou du joueur'} /></Field>
      </div>

      {loading ? (
        <SkeletonList count={4} />
      ) : !hasActiveFilter ? (
        <EmptyState icon="search" title="Lance ta recherche" sub="Indique une ville ou un nom pour voir les profils." />
      ) : (
        <>
          <div role="tablist" aria-label="Affichage des résultats" style={{ display: 'inline-flex', padding: 3, gap: 2, border: '1px solid var(--line)', borderRadius: 8, background: 'var(--surface)', marginBottom: 20 }}>
            {[['liste', 'Liste', 'clipboard'], ['carte', 'Carte', 'pin']].map(([v, label, icon]) => (
              <button key={v} role="tab" aria-selected={viewMode === v} onClick={() => setViewMode(v)} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '6px 14px', borderRadius: 6, fontSize: 13, fontWeight: 500, cursor: 'pointer', border: 'none', background: viewMode === v ? 'var(--surface-2)' : 'transparent', color: viewMode === v ? 'var(--text)' : 'var(--muted)', transition: 'background .15s ease, color .15s ease' }}>
                <Icon name={icon} size={14} />{label}
              </button>
            ))}
          </div>

          {viewMode === 'carte' ? (
            <div>
              <SearchMap markers={mapMarkers} onMarkerClick={handleMarkerClick} />
              <div style={{ display: 'flex', gap: 18, flexWrap: 'wrap', marginTop: 14, fontSize: 13, color: 'var(--muted)' }}>
                {showNeeds && <span><span style={{ color: 'var(--lime)' }}>●</span> Postes ouverts</span>}
                {showPlayers && <span><span style={{ color: 'var(--info)' }}>●</span> Joueurs</span>}
                {showStaffRoles.length > 0 && <span><span style={{ color: 'var(--warning)' }}>●</span> Staff</span>}
              </div>
            </div>
          ) : (
            <div style={{ display: 'grid', gap: 32 }}>
              {showNeeds && filteredNeeds.length > 0 && (
                <div>
                  <h2 className="tv-h3" style={{ marginBottom: 16 }}>Postes ouverts ({filteredNeeds.length})</h2>
                  <div style={CARD_GRID}>
                    {filteredNeeds.map((n) => (
                      <ResultCard key={n.id} title={n.club} verified={n.profiles?.verified} details={`${needDetails(n)} · ${n.ville}`} distance={n._distance} showContact={n.owner_id !== user.id} onContact={() => onContact(n.owner_id, n.club, needDetails(n), n.id)} onClickProfile={() => onOpenProfile(n.owner_id)} avatarPath={n.profiles?.avatar_path} supabase={supabase} featured={n._featured} reportProps={{ targetType: 'club_need', targetId: n.id, targetOwnerId: n.owner_id, reporterId: user.id, showToast }} favoriteProps={{ targetType: 'club_need', targetId: n.id, ownerId: user.id }} />
                    ))}
                  </div>
                </div>
              )}

              {showPlayers && filteredPlayers.length > 0 && (
                <div>
                  <h2 className="tv-h3" style={{ marginBottom: 16 }}>Joueurs ({filteredPlayers.length})</h2>
                  <div style={CARD_GRID}>
                    {filteredPlayers.map((p) => (
                      <ResultCard key={p.id} title={p.profiles?.nom} details={`${p.poste} · ${p.niveau} · ${p.ville}`} distance={p._distance} showContact={p.owner_id !== user.id} onContact={() => onContact(p.owner_id, p.profiles?.nom, `${p.poste} · ${p.ville}`)} onClickProfile={() => onOpenProfile(p.owner_id)} avatarPath={p.profiles?.avatar_path} supabase={supabase} reportProps={{ targetType: 'player_listing', targetId: p.id, targetOwnerId: p.owner_id, reporterId: user.id, showToast }} favoriteProps={{ targetType: 'player_listing', targetId: p.id, ownerId: user.id }} />
                    ))}
                  </div>
                </div>
              )}

              {showStaffRoles.map((role) => {
                const list = filteredStaff.filter((s) => s.role === role);
                if (list.length === 0) return null;
                return (
                  <div key={role}>
                    <h2 className="tv-h3" style={{ marginBottom: 16 }}>{ROLE_LABELS[role]} ({list.length})</h2>
                    <div style={CARD_GRID}>
                      {list.map((s) => (
                        <ResultCard key={s.id} title={s.profiles?.nom} details={`${staffDetails(s)} · ${s.ville}`} distance={s._distance} showContact={s.owner_id !== user.id} onContact={() => onContact(s.owner_id, s.profiles?.nom, staffDetails(s))} onClickProfile={() => onOpenProfile(s.owner_id)} avatarPath={s.profiles?.avatar_path} supabase={supabase} reportProps={{ targetType: 'staff_listing', targetId: s.id, targetOwnerId: s.owner_id, reporterId: user.id, showToast }} favoriteProps={{ targetType: 'staff_listing', targetId: s.id, ownerId: user.id }} />
                      ))}
                    </div>
                  </div>
                );
              })}

              {filteredNeeds.length === 0 && filteredPlayers.length === 0 && filteredStaff.length === 0 && (
                <EmptyState icon="search" title="Aucun résultat" sub="Essaie d'élargir tes critères de recherche." />
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}

const initials = (name) => (name || '?').split(' ').map((w) => w[0]).filter(Boolean).slice(0, 2).join('').toUpperCase();

function ResultCard({ title, verified, details, distance, showContact, onContact, onClickProfile, avatarPath, supabase, featured, reportProps, favoriteProps }) {
  const url = avatarPath ? avatarUrl(supabase, avatarPath) : null;
  return (
    <div className="tv-card" style={{ position: 'relative', background: featured ? 'rgba(212,255,63,0.05)' : 'var(--surface)', border: featured ? '1.5px solid var(--lime)' : '1px solid var(--line)', borderRadius: 12, padding: '20px 16px 16px', display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center' }}>
      <div style={{ position: 'absolute', top: 10, right: 10, display: 'flex', gap: 6 }} onClick={(e) => e.stopPropagation()}>
        {favoriteProps && <FavoriteButton {...favoriteProps} />}
        {reportProps && <ReportButton {...reportProps} />}
      </div>
      {featured && <span style={{ position: 'absolute', top: 10, left: 10, fontSize: 12, fontWeight: 600, color: 'var(--on-lime)', background: 'var(--lime)', padding: '2px 7px', borderRadius: 8, letterSpacing: '0.02em' }}>MIS EN AVANT</span>}

      <button onClick={onClickProfile} style={{ background: 'transparent', border: 'none', cursor: 'pointer', padding: 0 }}>
        <div style={{ position: 'relative', marginTop: featured ? 14 : 0, marginBottom: 10 }}>
          {url ? (
            <img src={url} alt="" style={{ width: 64, height: 64, borderRadius: '50%', objectFit: 'cover', display: 'block' }} />
          ) : (
            <div style={{ width: 64, height: 64, borderRadius: '50%', background: 'var(--surface-2)', border: '1px solid var(--line)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 600, color: 'var(--text-2)', fontSize: 22 }}>
              {initials(title)}
            </div>
          )}
          {verified && (
            <span title="Vérifié" style={{ position: 'absolute', bottom: -2, right: -2, background: 'var(--lime)', color: 'var(--on-lime)', width: 19, height: 19, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', border: '2px solid var(--surface)' }}><Icon name="check" size={11} strokeWidth={3} /></span>
          )}
        </div>
        <div style={{ fontWeight: 600, fontSize: 14, marginBottom: 4, color: 'var(--text)' }}>{title}</div>
      </button>
      <div style={{ fontSize: 13, color: 'var(--muted)', lineHeight: 1.4, marginBottom: distance != null ? 2 : 14 }}>{details}</div>
      {distance != null && <div style={{ fontSize: 12, color: 'var(--lime)', marginBottom: 14 }}>{distance.toFixed(0)} km</div>}
      {showContact && (
        <button type="button" className="tv-b tv-b-secondary tv-b-block" onClick={onContact} style={{ marginTop: 'auto' }}>
          Contacter
        </button>
      )}
    </div>
  );
}
