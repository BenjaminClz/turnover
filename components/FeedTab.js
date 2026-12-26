'use client';

import { useState, useEffect, useRef } from 'react';
import { createClient } from '@/lib/supabase-client';
import { TextArea } from '@/components/ui';
import { avatarUrl } from '@/components/AvatarUpload';
import ConfirmDialog from '@/components/ConfirmDialog';
import { ROLE_LABELS } from '@/lib/constants';
import { SkeletonFeed } from '@/components/Skeleton';
import { preparerPhoto, isHeicPath, heicError } from '@/lib/heic';
import HomeHero, { useHomeData, matchesMe } from '@/components/app/HomeHero';
import { useBlocage } from '@/lib/blocage';
import CoupDeMain from '@/components/app/CoupDeMain';
import { NUMEROS } from '@/lib/constants';
import { needTitle, needSub } from '@/lib/needs';
import { photo } from '@/lib/images';
import { lire, garder } from '@/lib/memoire';

const C = { bg: 'var(--bg)', panel: 'var(--surface)', line: 'var(--line)', soft: 'var(--surface-2)', text: 'var(--text)', muted: 'var(--muted)', sub: 'var(--text-2)', lime: 'var(--lime)', ink: 'var(--on-lime)' };
const MAX_FILES = 10;
const PAR_PAGE = 12;
const LONG_TEXT = 180;

const initials = (name) => (name || '?').split(' ').map((w) => w[0]).filter(Boolean).slice(0, 2).join('').toUpperCase();
const firstName = (name) => (name || '').split(' ')[0];

const timeAgo = (dateStr) => {
  const mins = Math.floor((Date.now() - new Date(dateStr).getTime()) / 60000);
  if (mins < 1) return "à l'instant";
  if (mins < 60) return `${mins} min`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs} h`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days} j`;
  return new Date(dateStr).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
};

const Icon = ({ d, size = 24, fill = 'none', stroke = 'currentColor', width = 1.8 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill={fill} stroke={stroke} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={d} />
  </svg>
);
const HEART = 'M12 20.5s-7.5-4.6-9.2-9.4C1.6 7.6 3.9 4 7.4 4c2 0 3.5 1.1 4.6 2.7C13.1 5.1 14.6 4 16.6 4c3.5 0 5.8 3.6 4.6 7.1-1.7 4.8-9.2 9.4-9.2 9.4z';
const SEND = 'M22 3 9.5 15.5M22 3l-7 19-5.5-6.5L3 10l19-7z';
const MORE = 'M5 12h.01M12 12h.01M19 12h.01';
const IMAGE = 'M4 5h16v14H4zM4 15l5-5 4 4 3-3 4 4M15.5 8.5h.01';
const CLOSE = 'M18 6 6 18M6 6l12 12';
const COMMENT = 'M20.7 15.4A8.5 8.5 0 1 0 17 19.6L21 21z';
const CHEV_L = 'M15 18l-6-6 6-6';
const CHEV_R = 'M9 18l6-6-6-6';

const css = `
.fd-tab { background: transparent; border: none; border-bottom: 2px solid transparent; padding: 12px 0; margin-right: 24px; color: ${C.muted}; font-size: 15px; font-weight: 600; cursor: pointer; }
.fd-tab[aria-selected="true"] { color: ${C.text}; border-bottom-color: ${C.lime}; }
.fd-icon { background: transparent; border: none; padding: 6px; margin-left: -6px; color: ${C.text}; cursor: pointer; display: inline-flex; border-radius: 50%; transition: color .12s ease, transform .1s ease; }
.fd-icon:hover { color: ${C.muted}; }
.fd-icon:active { transform: scale(0.88); }
.fd-link { background: transparent; border: none; padding: 0; color: inherit; cursor: pointer; font: inherit; text-align: left; }
.fd-link:hover { opacity: .8; }
.fd-arrow { position: absolute; top: 50%; transform: translateY(-50%); width: 28px; height: 28px; border-radius: 50%; background: rgba(232,238,233,0.85); color: ${C.ink}; border: none; cursor: pointer; display: flex; align-items: center; justify-content: center; opacity: .9; }
.fd-arrow:hover { opacity: 1; }
@keyframes fd-pop { 0% { transform: translate(-50%,-50%) scale(.3); opacity: 0; } 15% { transform: translate(-50%,-50%) scale(1.15); opacity: 1; } 30% { transform: translate(-50%,-50%) scale(.95); } 45%, 80% { transform: translate(-50%,-50%) scale(1); opacity: 1; } 100% { transform: translate(-50%,-50%) scale(1); opacity: 0; } }
@keyframes fd-like { 0% { transform: scale(1); } 40% { transform: scale(1.25); } 100% { transform: scale(1); } }
.fd-liked { animation: fd-like .3s ease; }
.fd-comment-input { flex: 1; min-width: 0; background: transparent; border: none; border-bottom: 1px solid transparent; padding: 6px 0; font-size: 14px; color: ${C.text}; outline: none; transition: border-color .12s ease; }
.fd-comment-input:focus { border-bottom-color: ${C.line}; }
.fd-comment-input:focus-visible { outline: none; }
.fd-comment-del { background: transparent; border: none; color: ${C.muted}; cursor: pointer; padding: 3px; display: inline-flex; border-radius: 4px; opacity: 0; transition: opacity .12s ease, color .12s ease; }
.fd-comment:hover .fd-comment-del, .fd-comment-del:focus-visible { opacity: 1; }
.fd-comment-del:hover { color: var(--danger); }
@media (hover: none) { .fd-comment-del { opacity: 1; } }
@media (max-width: 640px) { .fd-comment-input { font-size: 16px; } }
`;

function Avatar({ supabase, path, name, size = 32 }) {
  const src = path ? avatarUrl(supabase, path) : null;
  if (src) return <img src={src} alt="" style={{ width: size, height: size, borderRadius: '50%', objectFit: 'cover', flexShrink: 0, border: `1px solid ${C.line}` }} />;
  return (
    <div style={{ width: size, height: size, borderRadius: '50%', background: C.soft, border: `1px solid ${C.line}`, display: 'flex', alignItems: 'center', justifyContent: 'center', color: C.text, fontSize: Math.round(size * 0.36), fontWeight: 600, flexShrink: 0 }}>
      {initials(name)}
    </div>
  );
}

function MediaCarousel({ media, onDoubleTap, pop }) {
  const [idx, setIdx] = useState(0);
  if (!media || media.length === 0) return null;
  const current = media[idx];

  return (
    <div style={{ marginTop: 10 }}>
      <div onDoubleClick={onDoubleTap} style={{ position: 'relative', borderRadius: 6, overflow: 'hidden', background: '#000', border: `1px solid ${C.line}`, userSelect: 'none' }}>
        {current.type === 'video' ? (
          <video src={current.url} controls preload="metadata" style={{ width: '100%', maxHeight: 600, objectFit: 'contain', display: 'block' }} />
        ) : (
          <img {...photo(current.url, '(max-width: 800px) 100vw, 760px', [640, 1080, 1920])} alt="" loading="lazy" decoding="async" draggable={false} style={{ width: '100%', maxHeight: 600, objectFit: 'contain', display: 'block' }} />
        )}
        {pop && (
          <span style={{ position: 'absolute', top: '50%', left: '50%', color: C.lime, animation: 'fd-pop .9s ease forwards', pointerEvents: 'none', filter: 'drop-shadow(0 4px 16px rgba(0,0,0,.45))' }}>
            <Icon d={HEART} size={96} fill="currentColor" stroke="none" />
          </span>
        )}
        {media.length > 1 && (
          <>
            {idx > 0 && <button className="fd-arrow" style={{ left: 10 }} onClick={() => setIdx(idx - 1)} aria-label="Précédent"><Icon d={CHEV_L} size={16} width={2.4} /></button>}
            {idx < media.length - 1 && <button className="fd-arrow" style={{ right: 10 }} onClick={() => setIdx(idx + 1)} aria-label="Suivant"><Icon d={CHEV_R} size={16} width={2.4} /></button>}
            <div style={{ position: 'absolute', top: 10, right: 10, background: 'rgba(0,0,0,0.6)', color: '#fff', fontSize: 12, fontWeight: 500, padding: '2px 8px', borderRadius: 8 }}>
              {idx + 1}/{media.length}
            </div>
          </>
        )}
      </div>
      {media.length > 1 && (
        <div style={{ display: 'flex', justifyContent: 'center', gap: 4, marginTop: 10 }}>
          {media.map((_, i) => (
            <span key={i} style={{ width: 6, height: 6, borderRadius: '50%', background: i === idx ? C.lime : C.line, transition: 'background .15s ease' }} />
          ))}
        </div>
      )}
    </div>
  );
}

// Une seule requête par page : publications, auteurs, mentions « J'aime » et commentaires arrivent ensemble.
// Si la base ne sait pas relier ces tables entre elles, on les lit l'une après l'autre.
const AUTEUR = 'profiles!author_id(nom, avatar_path, role)';
const COMMENTAIRE = `id, post_id, author_id, content, created_at, ${AUTEUR}`;
async function lireFil(supabase, avant) {
  const page = (champs) => {
    const q = supabase.from('posts').select(champs).order('created_at', { ascending: false }).limit(PAR_PAGE);
    return avant ? q.lt('created_at', avant) : q;
  };
  const tout = await page(`*, ${AUTEUR}, post_likes(user_id), post_comments(${COMMENTAIRE})`);
  if (!tout.error) return tout;
  const { data, error } = await page(`*, ${AUTEUR}`);
  if (error || !data.length) return { data, error };
  const ids = data.map((p) => p.id), de = (l, p) => (l || []).filter((x) => x.post_id === p.id);
  const [{ data: likes }, { data: comments }] = await Promise.all([
    supabase.from('post_likes').select('post_id, user_id').in('post_id', ids),
    supabase.from('post_comments').select(COMMENTAIRE).in('post_id', ids),
  ]);
  return { data: data.map((p) => ({ ...p, post_likes: de(likes, p), post_comments: de(comments, p) })) };
}

export default function FeedTab({ user, profile, showToast, onContact, onViewGallery, onOpenProfile, onNavigate }) {
  const supabase = createClient();
  const { hidden } = useBlocage();
  const homeData = useHomeData(supabase, user, profile);
  const seen = (list) => list.filter((x) => !hidden.has(x.owner_id));
  const home = { ...homeData, needs: seen(homeData.needs), players: seen(homeData.players) };
  const [posts, setPosts] = useState([]);
  const [likesByPost, setLikesByPost] = useState({});
  const [likersModal, setLikersModal] = useState(null); // { loading, users }
  const [loading, setLoading] = useState(true);
  const [composerOpen, setComposerOpen] = useState(false);
  const [composerText, setComposerText] = useState('');
  const [mediaFiles, setMediaFiles] = useState([]);
  const [publishing, setPublishing] = useState(false);
  const [preparing, setPreparing] = useState(false); // conversion des photos d'iPhone
  const [uploadingMedia, setUploadingMedia] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [menuPostId, setMenuPostId] = useState(null);
  const [expanded, setExpanded] = useState({});
  const [popPostId, setPopPostId] = useState(null);
  const [feedTab, setFeedTab] = useState('tous');
  const [followingIds, setFollowingIds] = useState(new Set());
  const [suggestions, setSuggestions] = useState([]);
  const [commentsByPost, setCommentsByPost] = useState({});
  const [allCommentsOpen, setAllCommentsOpen] = useState({});
  const [commentDrafts, setCommentDrafts] = useState({});

  const [finDuFil, setFinDuFil] = useState(false);
  const enCours = useRef(false);

  const recevoir = (rows, suite) => {
    const likes = {}, comments = {};
    rows.forEach((p) => {
      likes[p.id] = { count: p.post_likes?.length || 0, likedByMe: (p.post_likes || []).some((l) => l.user_id === user.id) };
      comments[p.id] = [...(p.post_comments || [])].sort((a, b) => (a.created_at < b.created_at ? -1 : 1));
    });
    // Anciennes photos HEIC, illisibles hors Safari : masquées tant qu'elles ne sont pas converties
    const affichables = rows
      .map(({ post_likes: _l, post_comments: _c, ...p }) => (Array.isArray(p.media) ? { ...p, media: p.media.filter((m) => !isHeicPath(m.url)) } : p))
      .filter((p) => p.content || p.media_url || p.media?.length);
    setPosts((prev) => (suite ? [...prev, ...affichables.filter((p) => !prev.some((x) => x.id === p.id))] : affichables));
    setLikesByPost((prev) => (suite ? { ...prev, ...likes } : likes));
    setCommentsByPost((prev) => (suite ? { ...prev, ...comments } : comments));
    setFinDuFil(rows.length < PAR_PAGE);
  };

  const load = async (avant = null) => {
    if (enCours.current) return;
    enCours.current = true;
    if (!avant) {
      const connu = lire(user.id, 'fil');
      if (connu) { recevoir(connu, false); setLoading(false); }
    }
    const { data, error } = await lireFil(supabase, avant);
    enCours.current = false;
    setLoading(false);
    if (error) { showToast('Erreur de chargement du fil.'); return; }
    recevoir(data || [], Boolean(avant));
    if (!avant) garder(user.id, 'fil', data || []);
  };

  // La suite du fil se charge en approchant du bas de la page
  const basRef = useRef(null);
  useEffect(() => {
    if (loading || finDuFil || posts.length === 0 || !basRef.current) return undefined;
    const vue = new IntersectionObserver(([e]) => { if (e.isIntersecting) load(posts[posts.length - 1].created_at); }, { rootMargin: '900px' });
    vue.observe(basRef.current);
    return () => vue.disconnect();
  }, [posts, loading, finDuFil]);

  const loadNetwork = async () => {
    const { data: fol } = await supabase.from('follows').select('following_id').eq('follower_id', user.id);
    const ids = new Set((fol || []).map((f) => f.following_id));
    setFollowingIds(ids);
    const { data: people } = await supabase.from('profiles').select('id, nom, avatar_path, role').neq('id', user.id).limit(40);
    setSuggestions((people || []).filter((p) => !ids.has(p.id) && p.nom).slice(0, 5));
  };

  useEffect(() => { load(); loadNetwork(); }, []);

  const onSelectMedia = async (e) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length === 0) return;
    if (mediaFiles.length + files.length > MAX_FILES) {
      showToast(`Maximum ${MAX_FILES} fichiers par publication.`);
      return;
    }
    const valid = [];
    setComposerOpen(true);
    setPreparing(true);
    for (const original of files) {
      let file;
      try { file = await preparerPhoto(original); } catch { showToast(heicError(original.name)); continue; }
      if (!file.type.startsWith('image/') && !file.type.startsWith('video/')) {
        showToast(`${file.name} : type non supporté.`);
        continue;
      }
      if (file.size > 25 * 1024 * 1024) {
        showToast(`${file.name} dépasse 25 Mo.`);
        continue;
      }
      valid.push({ file, url: URL.createObjectURL(file), type: file.type.startsWith('video') ? 'video' : 'image' });
    }
    setMediaFiles((prev) => [...prev, ...valid]);
    setPreparing(false);
  };

  const removeMediaAt = (i) => setMediaFiles((prev) => prev.filter((_, idx) => idx !== i));

  const closeComposer = () => {
    setComposerOpen(false);
    setComposerText('');
    setMediaFiles([]);
  };

  const publish = async () => {
    if (!composerText.trim() && mediaFiles.length === 0) return;
    setPublishing(true);

    const uploadedMedia = [];
    if (mediaFiles.length > 0) {
      setUploadingMedia(true);
      for (const { file, type } of mediaFiles) {
        const ext = file.name.split('.').pop();
        const path = `${user.id}/${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${ext}`;

        // Même bucket que la galerie de profil : les médias publiés apparaissent aussi dans « Ma galerie »
        const { error: uploadError } = await supabase.storage.from('gallery').upload(path, file);
        if (uploadError) {
          showToast(`Erreur média (${file.name}) : ${uploadError.message}`);
          continue;
        }
        const { error: galleryError } = await supabase.from('gallery_items').insert({ owner_id: user.id, file_path: path, media_type: type });
        if (galleryError) console.error('Ajout galerie :', galleryError);

        const { data: publicUrlData } = supabase.storage.from('gallery').getPublicUrl(path);
        uploadedMedia.push({ url: publicUrlData.publicUrl, type });
      }
      setUploadingMedia(false);
    }

    const { error } = await supabase.from('posts').insert({ author_id: user.id, content: composerText.trim(), media: uploadedMedia });
    setPublishing(false);
    if (error) {
      showToast(`Erreur : ${error.message}`);
      return;
    }
    closeComposer();
    showToast('Publication partagée.');
    load();
  };

  const toggleLike = async (postId) => {
    const current = likesByPost[postId] || { count: 0, likedByMe: false };
    setLikesByPost((prev) => ({ ...prev, [postId]: { count: current.count + (current.likedByMe ? -1 : 1), likedByMe: !current.likedByMe } }));
    if (current.likedByMe) {
      const { error } = await supabase.from('post_likes').delete().eq('post_id', postId).eq('user_id', user.id);
      if (error) setLikesByPost((prev) => ({ ...prev, [postId]: current }));
    } else {
      const { error } = await supabase.from('post_likes').insert({ post_id: postId, user_id: user.id });
      if (error) setLikesByPost((prev) => ({ ...prev, [postId]: current }));
    }
  };

  // Double-clic sur une photo : aime la publication (comme Instagram), sans jamais retirer le j'aime
  const doubleTapLike = (postId) => {
    setPopPostId(postId);
    setTimeout(() => setPopPostId((id) => (id === postId ? null : id)), 900);
    if (!likesByPost[postId]?.likedByMe) toggleLike(postId);
  };

  const openPostLikers = async (postId) => {
    setLikersModal({ loading: true, users: [] });
    const { data: likes } = await supabase.from('post_likes').select('user_id').eq('post_id', postId);
    const ids = (likes || []).map((l) => l.user_id);
    let users = [];
    if (ids.length > 0) {
      const { data: profiles } = await supabase.from('profiles').select('id, nom, avatar_path, role').in('id', ids);
      users = profiles || [];
    }
    setLikersModal({ loading: false, users });
  };

  const addComment = async (post) => {
    const content = (commentDrafts[post.id] || '').trim();
    if (!content) return;
    const tempId = `tmp-${Date.now()}`;
    const temp = {
      id: tempId, post_id: post.id, author_id: user.id, content, created_at: new Date().toISOString(),
      profiles: { nom: profile?.nom, avatar_path: profile?.avatar_path, role: profile?.role }, pending: true,
    };
    // Affichage immédiat, retiré si le serveur refuse
    setCommentsByPost((prev) => ({ ...prev, [post.id]: [...(prev[post.id] || []), temp] }));
    setCommentDrafts((d) => ({ ...d, [post.id]: '' }));
    const { data, error } = await supabase
      .from('post_comments')
      .insert({ post_id: post.id, author_id: user.id, content })
      .select('id, created_at')
      .single();
    if (error) {
      setCommentsByPost((prev) => ({ ...prev, [post.id]: (prev[post.id] || []).filter((c) => c.id !== tempId) }));
      setCommentDrafts((d) => ({ ...d, [post.id]: content }));
      showToast("Le commentaire n'a pas pu être publié. Réessaie.");
      return;
    }
    setCommentsByPost((prev) => ({
      ...prev,
      [post.id]: (prev[post.id] || []).map((c) => (c.id === tempId ? { ...c, id: data.id, created_at: data.created_at, pending: false } : c)),
    }));
    if (post.author_id !== user.id) {
      const extrait = content.length > 80 ? `${content.slice(0, 80).trimEnd()}…` : content;
      await supabase.from('notifications').insert({
        user_id: post.author_id,
        type: 'nouveau_commentaire',
        title: 'Nouveau commentaire',
        body: `${profile?.nom || 'Quelqu’un'} a commenté ta publication : « ${extrait} »`,
        link_tab: 'actualites',
      });
    }
  };

  const deleteComment = async (postId, comment) => {
    setCommentsByPost((prev) => ({ ...prev, [postId]: (prev[postId] || []).filter((c) => c.id !== comment.id) }));
    const { error } = await supabase.from('post_comments').delete().eq('id', comment.id);
    if (error) {
      setCommentsByPost((prev) => ({
        ...prev,
        [postId]: [...(prev[postId] || []), comment].sort((a, b) => a.created_at.localeCompare(b.created_at)),
      }));
      showToast("La suppression n'a pas fonctionné. Réessaie.");
    }
  };

  const handleDelete = async (id) => {
    const { error } = await supabase.from('posts').delete().eq('id', id);
    if (error) { showToast('Erreur lors de la suppression.'); return; }
    setPosts((prev) => prev.filter((p) => p.id !== id));
  };

  const follow = async (person) => {
    setFollowingIds((prev) => new Set(prev).add(person.id));
    const { error } = await supabase.from('follows').insert({ follower_id: user.id, following_id: person.id });
    if (error) {
      setFollowingIds((prev) => { const s = new Set(prev); s.delete(person.id); return s; });
      showToast("L'abonnement n'a pas fonctionné. Réessaie.");
      return;
    }
    await supabase.from('notifications').insert({
      user_id: person.id,
      type: 'nouvel_abonne',
      title: 'Nouvel abonné',
      body: `${profile?.nom || 'Quelqu’un'} s’est abonné à ton profil.`,
      link_tab: person.role,
    });
  };

  const visiblePosts = posts.filter((p) => !hidden.has(p.author_id)
    && (feedTab !== 'abonnements' || followingIds.has(p.author_id) || p.author_id === user.id));
  const people = suggestions.filter((p) => !hidden.has(p.id));
  const canPublish = (composerText.trim() || mediaFiles.length > 0) && !publishing && !preparing;

  const isClub = profile?.role === 'club';
  // Les annonces qui correspondent à mon profil passent devant
  const openNeeds = [...home.needs]
    .sort((a, b) => Number(matchesMe(b, profile?.role, home.listing)) - Number(matchesMe(a, profile?.role, home.listing)))
    .slice(0, 4);

  return (
    <>
    <HomeHero profile={profile} home={home} onNavigate={onNavigate} />
    <div className="fd-layout" onClick={() => menuPostId && setMenuPostId(null)}>
      <style>{css}</style>

      {/* Colonne principale */}
      <div style={{ minWidth: 0 }}>
        <div role="tablist" style={{ display: 'flex', borderBottom: `1px solid ${C.line}`, marginBottom: 24 }}>
          <button role="tab" aria-selected={feedTab === 'tous'} className="fd-tab" onClick={() => setFeedTab('tous')}>Pour toi</button>
          <button role="tab" aria-selected={feedTab === 'abonnements'} className="fd-tab" onClick={() => setFeedTab('abonnements')}>Abonnements</button>
        </div>

        {/* Composeur */}
        <div style={{ borderBottom: `1px solid ${C.line}`, paddingBottom: 24, marginBottom: 28 }}>
          {!composerOpen ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <Avatar supabase={supabase} path={profile?.avatar_path} name={profile?.nom} size={36} />
              <button
                onClick={() => setComposerOpen(true)}
                style={{ flex: 1, textAlign: 'left', background: C.panel, border: `1px solid ${C.line}`, borderRadius: 999, padding: '9px 16px', color: C.muted, fontSize: 14, cursor: 'text' }}
              >
                {isClub ? 'Un résultat, une info, une recherche de joueurs…' : `Quoi de neuf${firstName(profile?.nom) ? `, ${firstName(profile?.nom)}` : ''}\u00a0?`}
              </button>
              <label className="fd-icon" style={{ marginLeft: 0, color: C.muted }} title="Ajouter des photos ou vidéos">
                <Icon d={IMAGE} size={22} />
                <input type="file" accept="image/*,video/*,.heic,.heif" multiple onChange={onSelectMedia} style={{ display: 'none' }} />
              </label>
            </div>
          ) : (
            <div style={{ display: 'flex', gap: 12 }}>
              <Avatar supabase={supabase} path={profile?.avatar_path} name={profile?.nom} size={36} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <TextArea
                  autoFocus
                  value={composerText}
                  onChange={(e) => setComposerText(e.target.value)}
                  placeholder="Un résultat, une info, une recherche de joueurs…"
                  style={{ minHeight: 80 }}
                />
                {mediaFiles.length > 0 && (
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 10 }}>
                    {mediaFiles.map((m, i) => (
                      <div key={i} style={{ position: 'relative' }}>
                        {m.type === 'video' ? (
                          <video src={m.url} style={{ width: 72, height: 72, objectFit: 'cover', borderRadius: 6, display: 'block' }} />
                        ) : (
                          <img src={m.url} alt="" style={{ width: 72, height: 72, objectFit: 'cover', borderRadius: 6, display: 'block' }} />
                        )}
                        <button
                          onClick={() => removeMediaAt(i)}
                          aria-label="Retirer"
                          style={{ position: 'absolute', top: 4, right: 4, width: 20, height: 20, borderRadius: '50%', background: 'rgba(0,0,0,0.65)', border: 'none', color: '#fff', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 0 }}
                        >
                          <Icon d={CLOSE} size={12} width={2.4} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 10 }}>
                  <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 14, color: C.muted, cursor: 'pointer' }}>
                    <Icon d={IMAGE} size={18} />
                    Photos / vidéos
                    <input type="file" accept="image/*,video/*,.heic,.heif" multiple onChange={onSelectMedia} style={{ display: 'none' }} />
                  </label>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button onClick={closeComposer} disabled={publishing} style={{ background: 'transparent', color: C.muted, border: 'none', padding: '8px 12px', borderRadius: 8, fontWeight: 500, fontSize: 14, cursor: 'pointer' }}>
                      Annuler
                    </button>
                    <button
                      onClick={publish}
                      disabled={!canPublish}
                      style={{ background: C.lime, color: C.ink, border: 'none', padding: '8px 18px', borderRadius: 8, fontWeight: 600, fontSize: 14, cursor: canPublish ? 'pointer' : 'default', opacity: canPublish ? 1 : 0.5 }}
                    >
                      {preparing ? 'Préparation des photos…' : uploadingMedia ? 'Envoi des médias…' : publishing ? 'Publication…' : 'Publier'}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Publications */}
        {loading ? (
          <SkeletonFeed />
        ) : visiblePosts.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '48px 20px' }}>
            <div style={{ fontWeight: 600, fontSize: 16, marginBottom: 6 }}>
              {feedTab === 'abonnements' ? 'Rien de neuf de tes abonnements' : 'Aucune publication pour le moment'}
            </div>
            <div style={{ color: C.muted, fontSize: 14 }}>
              {feedTab === 'abonnements' ? 'Abonne-toi à des clubs et des joueurs pour voir leurs publications ici.' : 'Sois le premier à partager une actualité avec la communauté.'}
            </div>
          </div>
        ) : (
          visiblePosts.map((post) => {
            const likes = likesByPost[post.id] || { count: 0, likedByMe: false };
            const author = post.profiles || {};
            const mediaList = post.media?.length > 0 ? post.media : (post.media_url ? [{ url: post.media_url, type: post.media_type }] : []);
            const isMine = post.author_id === user.id;
            const text = post.content || '';
            const isLong = text.length > LONG_TEXT;
            const shownText = isLong && !expanded[post.id] ? `${text.slice(0, LONG_TEXT).trimEnd()}…` : text;

            return (
              <article key={post.id} style={{ borderBottom: `1px solid ${C.line}`, paddingBottom: 28, marginBottom: 28 }}>
                {/* En-tête */}
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <button className="fd-link" onClick={() => onOpenProfile(post.author_id)} style={{ display: 'flex' }}>
                    <Avatar supabase={supabase} path={author.avatar_path} name={author.nom} size={34} />
                  </button>
                  <div style={{ flex: 1, minWidth: 0, display: 'flex', alignItems: 'baseline', flexWrap: 'wrap', gap: '0 8px', fontSize: 14 }}>
                    <button className="fd-link" onClick={() => onOpenProfile(post.author_id)} style={{ fontWeight: 600, color: C.text }}>{author.nom}</button>
                    {author.role && <span style={{ color: C.muted, fontSize: 13 }}>{ROLE_LABELS[author.role] || author.role}</span>}
                    <span style={{ color: C.muted, fontSize: 13 }}>{timeAgo(post.created_at)}</span>
                  </div>
                  {isMine && (
                    <div style={{ position: 'relative' }}>
                      <button className="fd-icon" style={{ marginLeft: 0 }} aria-label="Options" onClick={(e) => { e.stopPropagation(); setMenuPostId(menuPostId === post.id ? null : post.id); }}>
                        <Icon d={MORE} size={22} width={2.6} />
                      </button>
                      {menuPostId === post.id && (
                        <div onClick={(e) => e.stopPropagation()} style={{ position: 'absolute', right: 0, top: '100%', zIndex: 20, minWidth: 180, background: C.panel, border: `1px solid ${C.line}`, borderRadius: 8, boxShadow: 'var(--shadow-pop)', overflow: 'hidden' }}>
                          <button
                            onClick={() => { setMenuPostId(null); setConfirmDeleteId(post.id); }}
                            style={{ display: 'block', width: '100%', textAlign: 'left', background: 'transparent', border: 'none', padding: '11px 14px', color: 'var(--danger)', fontSize: 14, fontWeight: 500, cursor: 'pointer' }}
                          >
                            Supprimer la publication
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Média */}
                <MediaCarousel media={mediaList} onDoubleTap={() => doubleTapLike(post.id)} pop={popPostId === post.id} />

                {/* Texte seul : affiché en grand, avant les actions */}
                {mediaList.length === 0 && text && (
                  <div style={{ fontSize: 16, color: C.text, lineHeight: 1.6, whiteSpace: 'pre-wrap', marginTop: 10 }}>
                    {shownText}
                    {isLong && !expanded[post.id] && (
                      <button className="fd-link" onClick={() => setExpanded((e) => ({ ...e, [post.id]: true }))} style={{ color: C.muted, marginLeft: 4 }}>plus</button>
                    )}
                  </div>
                )}

                {/* Actions */}
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 8 }}>
                  <button
                    className="fd-icon"
                    onClick={() => toggleLike(post.id)}
                    aria-label={likes.likedByMe ? "Je n'aime plus" : "J'aime"}
                    aria-pressed={likes.likedByMe}
                    style={{ color: likes.likedByMe ? C.lime : C.text }}
                  >
                    <span key={likes.likedByMe ? 'on' : 'off'} className={likes.likedByMe ? 'fd-liked' : ''} style={{ display: 'inline-flex' }}>
                      <Icon d={HEART} fill={likes.likedByMe ? 'currentColor' : 'none'} />
                    </span>
                  </button>
                  <button
                    className="fd-icon"
                    onClick={() => document.getElementById(`fd-c-${post.id}`)?.focus()}
                    aria-label="Commenter"
                    title="Commenter"
                  >
                    <Icon d={COMMENT} />
                  </button>
                  {!isMine && (
                    <button
                      className="fd-icon"
                      onClick={() => onContact(post.author_id, author.nom, 'Réponse à une publication')}
                      aria-label={`Envoyer un message à ${author.nom}`}
                      title="Envoyer un message"
                    >
                      <Icon d={SEND} />
                    </button>
                  )}
                </div>

                {likes.count > 0 && (
                  <button className="fd-link" onClick={() => openPostLikers(post.id)} style={{ fontWeight: 600, fontSize: 14, color: C.text, marginTop: 2 }}>
                    {likes.count} J'aime
                  </button>
                )}

                {/* Légende sous la photo, précédée du nom */}
                {mediaList.length > 0 && text && (
                  <div style={{ fontSize: 14, color: C.text, lineHeight: 1.55, whiteSpace: 'pre-wrap', marginTop: 4 }}>
                    <button className="fd-link" onClick={() => onOpenProfile(post.author_id)} style={{ fontWeight: 600, marginRight: 6 }}>{author.nom}</button>
                    {shownText}
                    {isLong && !expanded[post.id] && (
                      <button className="fd-link" onClick={() => setExpanded((e) => ({ ...e, [post.id]: true }))} style={{ color: C.muted, marginLeft: 4 }}>plus</button>
                    )}
                  </div>
                )}

                {/* Commentaires : les 2 derniers, puis « Voir les N commentaires » */}
                {(() => {
                  const list = (commentsByPost[post.id] || []).filter((c) => !hidden.has(c.author_id));
                  const showAll = allCommentsOpen[post.id];
                  const shown = showAll ? list : list.slice(-2);
                  const draft = commentDrafts[post.id] || '';
                  return (
                    <div style={{ marginTop: 6 }}>
                      {list.length > 2 && !showAll && (
                        <button className="fd-link" onClick={() => setAllCommentsOpen((o) => ({ ...o, [post.id]: true }))} style={{ color: C.muted, fontSize: 14, marginBottom: 2 }}>
                          Voir les {list.length} commentaires
                        </button>
                      )}
                      {shown.map((c) => (
                        <div key={c.id} className="fd-comment" style={{ display: 'flex', alignItems: 'flex-start', gap: 10, fontSize: 14, lineHeight: 1.5, marginTop: 8, opacity: c.pending ? 0.55 : 1 }}>
                          <button className="fd-link" onClick={() => onOpenProfile(c.author_id)} aria-label={`Voir le profil de ${c.profiles?.nom || 'cet utilisateur'}`} style={{ display: 'flex', marginTop: 1 }}>
                            <Avatar supabase={supabase} path={c.profiles?.avatar_path} name={c.profiles?.nom} size={26} />
                          </button>
                          <div style={{ flex: 1, minWidth: 0, color: C.text, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
                            <button className="fd-link" onClick={() => onOpenProfile(c.author_id)} style={{ fontWeight: 600, marginRight: 6 }}>{c.profiles?.nom || 'Utilisateur'}</button>
                            {c.content}
                            <span style={{ color: C.muted, fontSize: 12, marginLeft: 8, whiteSpace: 'nowrap' }}>{c.pending ? 'envoi…' : timeAgo(c.created_at)}</span>
                          </div>
                          {!c.pending && (c.author_id === user.id || isMine) && (
                            <button className="fd-comment-del" onClick={() => deleteComment(post.id, c)} aria-label="Supprimer le commentaire" title="Supprimer">
                              <Icon d={CLOSE} size={14} width={2} />
                            </button>
                          )}
                        </div>
                      ))}
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: list.length > 0 ? 10 : 6 }}>
                        <Avatar supabase={supabase} path={profile?.avatar_path} name={profile?.nom} size={26} />
                        <input
                          id={`fd-c-${post.id}`}
                          className="fd-comment-input"
                          value={draft}
                          onChange={(e) => setCommentDrafts((d) => ({ ...d, [post.id]: e.target.value }))}
                          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); addComment(post); } }}
                          placeholder="Ajouter un commentaire…"
                          maxLength={1000}
                          aria-label={`Commenter la publication de ${author.nom || 'cet utilisateur'}`}
                        />
                        {draft.trim() && (
                          <button className="fd-link" onClick={() => addComment(post)} style={{ color: C.lime, fontWeight: 600, fontSize: 14 }}>Publier</button>
                        )}
                      </div>
                    </div>
                  );
                })()}
              </article>
            );
          })
        )}
        <div ref={basRef} aria-hidden="true" />
      </div>

      {/* Colonne de droite (ordinateur) */}
      <aside className="fd-side">
        {'adresse_page' in (profile || {}) && <CoupDeMain user={user} role={profile.role} onVoir={() => onNavigate('club&vue=benevoles')} />}
        {isClub ? home.players.length > 0 && (
          <section>
            <h2 className="tv-h3">Derniers profils joueurs</h2>
            <ul className="ta-list">
              {home.players.map((p) => (
                <li key={p.id}>
                  <button type="button" className="ta-row" onClick={() => onOpenProfile(p.owner_id)}>
                    <Avatar supabase={supabase} path={p.profiles?.avatar_path} name={p.profiles?.nom} size={40} />
                    <div className="ta-row-t"><b>{p.profiles?.nom || 'Joueur'}</b><span>{[p.poste, p.niveau, p.ville].filter(Boolean).join(', ')}</span></div>
                    {NUMEROS[p.poste] && <span className="ta-num">{NUMEROS[p.poste]}</span>}
                  </button>
                </li>
              ))}
            </ul>
            <button type="button" className="ta-more" onClick={() => onNavigate('recherche')}>Chercher un joueur</button>
          </section>
        ) : openNeeds.length > 0 && (
          <section>
            <h2 className="tv-h3">Postes ouverts</h2>
            <ul className="ta-list">
              {openNeeds.map((n) => (
                <li key={n.id}>
                  <button type="button" className="ta-row" onClick={() => onOpenProfile(n.owner_id)}>
                    <div className="ta-row-t"><b>{needTitle(n)}</b><span>{[n.club, needSub(n), n.ville].filter(Boolean).join(', ')}</span></div>
                    {matchesMe(n, profile?.role, home.listing) && <span className="ta-num" style={{ width: 'auto', fontFamily: 'inherit', fontStretch: 'normal', fontWeight: 600, fontSize: 13, letterSpacing: 0 }}>Pour toi</span>}
                  </button>
                </li>
              ))}
            </ul>
            <button type="button" className="ta-more" onClick={() => onNavigate('recherche')}>Chercher un club</button>
          </section>
        )}

        {people.length > 0 && (
          <section className="fd-sugg">
            <h2 className="tv-h3">À suivre</h2>
            <ul className="ta-list">
              {people.map((p) => {
                const followed = followingIds.has(p.id);
                return (
                  <li key={p.id} style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <button type="button" className="ta-row" onClick={() => onOpenProfile(p.id)} style={{ minWidth: 0 }}>
                      <Avatar supabase={supabase} path={p.avatar_path} name={p.nom} size={40} />
                      <div className="ta-row-t"><b style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.nom}</b><span>{ROLE_LABELS[p.role] || p.role}</span></div>
                    </button>
                    <button type="button" className="tv-b tv-b-secondary tv-b-sm" onClick={() => !followed && follow(p)} disabled={followed}>{followed ? 'Abonné' : 'Suivre'}</button>
                  </li>
                );
              })}
            </ul>
          </section>
        )}
      </aside>
      <ConfirmDialog
        open={!!confirmDeleteId}
        title="Supprimer cette publication ?"
        message="Cette action est irréversible."
        confirmLabel="Supprimer"
        onConfirm={() => { const id = confirmDeleteId; setConfirmDeleteId(null); handleDelete(id); }}
        onCancel={() => setConfirmDeleteId(null)}
      />
      {likersModal && (
        <div onClick={() => setLikersModal(null)} style={{ position: 'fixed', inset: 0, background: 'rgba(5,15,12,0.7)', backdropFilter: 'blur(3px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 400, padding: 20 }}>
          <div onClick={(e) => e.stopPropagation()} style={{ width: '100%', maxWidth: 400, background: C.panel, border: `1px solid ${C.line}`, borderRadius: 8, maxHeight: '70vh', display: 'flex', flexDirection: 'column', boxShadow: 'var(--shadow-pop)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '14px 16px', borderBottom: `1px solid ${C.line}` }}>
              <span style={{ fontWeight: 600, fontSize: 14 }}>J'aime</span>
              <button onClick={() => setLikersModal(null)} aria-label="Fermer" style={{ background: 'transparent', border: 'none', color: C.muted, cursor: 'pointer', display: 'inline-flex', padding: 4 }}><Icon d={CLOSE} size={18} /></button>
            </div>
            <div style={{ overflowY: 'auto' }}>
              {likersModal.loading ? (
                <div style={{ padding: 24, textAlign: 'center', color: C.muted, fontSize: 14 }}>Chargement…</div>
              ) : likersModal.users.length === 0 ? (
                <div style={{ padding: 24, textAlign: 'center', color: C.muted, fontSize: 14 }}>Personne pour le moment.</div>
              ) : likersModal.users.filter((u) => !hidden.has(u.id)).map((u) => (
                <button key={u.id} onClick={() => { setLikersModal(null); onOpenProfile(u.id); }} style={{ display: 'flex', alignItems: 'center', gap: 12, width: '100%', padding: '10px 16px', background: 'transparent', border: 'none', borderBottom: `1px solid ${C.line}`, cursor: 'pointer', textAlign: 'left', color: C.text }}>
                  <Avatar supabase={supabase} path={u.avatar_path} name={u.nom} size={36} />
                  <div>
                    <div style={{ fontWeight: 500, fontSize: 14 }}>{u.nom}</div>
                    <div style={{ fontSize: 13, color: C.muted }}>{ROLE_LABELS[u.role] || u.role}</div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
    </>
  );
}
