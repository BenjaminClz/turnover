'use client';

import { useState, useEffect, useMemo, useRef } from 'react';
import { createClient } from '@/lib/supabase-client';
import { EmptyState, TextInput, PrimaryButton } from '@/components/ui';
import { avatarUrl } from '@/components/AvatarUpload';
import { useSubscription } from '@/lib/use-subscription';
import ReportButton from '@/components/ReportButton';
import { SkeletonList } from '@/components/Skeleton';
import { PhotoEmpty } from '@/components/app/blocks';
import { Icon } from '@/components/icons';
import { lire, garder } from '@/lib/memoire';
import BlockButton from '@/components/BlockButton';
import { useBlocage } from '@/lib/blocage';
import { FormEssai, CarteEssai } from '@/components/messages/Essai';

const ESSAI = 'essai:essais(id, quand, lieu, statut, auteur)';
const quandCourt = (d) => { const h = (Date.now() - new Date(d)) / 36e5; return new Intl.DateTimeFormat('fr-FR', h < 20 ? { hour: '2-digit', minute: '2-digit' } : h < 150 ? { weekday: 'short' } : { day: 'numeric', month: 'short' }).format(new Date(d)); };

export default function MessagesTab({ user, profile, onRead, pendingConvTarget, clearPendingConvTarget, showToast, onNavigate }) {
  const supabase = createClient();
  const isClub = profile?.role === 'club';
  const pret = 'adresse_page' in (profile || {}); // script SQL 20 lancé : les essais existent
  const { isActive } = useSubscription(isClub ? user.id : null);
  const { hidden } = useBlocage();
  const [allConversations, setConversations] = useState(() => lire(user.id, 'conversations') || []);
  const [activeConvId, setActiveConvId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [msgInput, setMsgInput] = useState('');
  const [loading, setLoading] = useState(allConversations.length === 0);
  const [unlocking, setUnlocking] = useState(false);
  const [otherTyping, setOtherTyping] = useState(false);
  const [formEssai, setFormEssai] = useState(false);
  const bottomRef = useRef(null);
  const channelRef = useRef(null);
  const typingTimeoutRef = useRef(null);
  const lastTypingSentRef = useRef(0);

  // Les conversations avec un membre bloqué disparaissent des deux côtés ; elles reviennent au déblocage
  const conversations = useMemo(
    () => allConversations.filter((c) => !hidden.has(c.participant_1) && !hidden.has(c.participant_2)),
    [allConversations, hidden],
  );

  const loadConversations = async () => {
    const { data, error } = await supabase
      .from('conversations')
      .select(`
        id, context, participant_1, participant_2, unlocked_by_club, club_need_id,
        created_at,
        p1:profiles!conversations_participant_1_fkey(id, nom, avatar_path, role, adresse),
        p2:profiles!conversations_participant_2_fkey(id, nom, avatar_path, role, adresse),
        messages(content, created_at, sender_id, read_at)
      `)
      .or(`participant_1.eq.${user.id},participant_2.eq.${user.id}`)
      .order('created_at', { referencedTable: 'messages', ascending: false })
      .limit(1, { referencedTable: 'messages' });
    if (error) { setLoading(false); return; }
    // La plus récente en haut, comme dans toutes les messageries
    const liste = (data || []).map(({ messages: [dernier], ...c }) => ({ ...c, dernier })).sort((a, b) => new Date(b.dernier?.created_at || b.created_at) - new Date(a.dernier?.created_at || a.created_at));
    setConversations(liste);
    garder(user.id, 'conversations', liste);
    setLoading(false);
    return liste;
  };
  const noterDernier = (convId, dernier) => setConversations((l) => l.map((c) => (c.id === convId ? { ...c, dernier } : c)));

  useEffect(() => { loadConversations(); }, []);

  // Si on arrive depuis un bouton "Contacter", on ouvre directement la conversation créée
  useEffect(() => {
    if (pendingConvTarget) {
      setActiveConvId(pendingConvTarget.conversationId);
      if (pendingConvTarget.brouillon) setMsgInput(pendingConvTarget.brouillon);
      loadConversations().then(clearPendingConvTarget);
    }
  }, [pendingConvTarget]);

  // Un club gratuit a-t-il déjà utilisé son déblocage gratuit pour CETTE offre précise
  // (ou, pour les contacts hors offre, son déblocage gratuit "général") ?
  const alreadyUnlockedForScope = (convId, clubNeedId) =>
    conversations.some((c) =>
      c.unlocked_by_club &&
      c.id !== convId &&
      (clubNeedId ? c.club_need_id === clubNeedId : !c.club_need_id)
    );

  const isLockedForMe = (conv) => {
    if (!conv) return false;
    if (!isClub) return false; // un joueur n'est jamais bloqué pour voir SES propres messages
    if (isActive) return false; // club abonné : jamais bloqué
    return !conv.unlocked_by_club; // club gratuit : bloqué sauf si cette conversation précise est débloquée
  };

  const handleUnlock = async (conv) => {
    if (alreadyUnlockedForScope(conv.id, conv.club_need_id)) {
      return; // sécurité : ne devrait pas arriver, le bouton est déjà caché dans ce cas
    }
    setUnlocking(true);
    const { error } = await supabase.from('conversations').update({ unlocked_by_club: true }).eq('id', conv.id);
    setUnlocking(false);
    if (error) {
      showToast(`Erreur déblocage : ${error.message}`);
      console.error('DEBUG déblocage conversation :', error);
      return;
    }
    await loadConversations();
  };

  const activeConv = conversations.find((c) => c.id === activeConvId);
  const activeLocked = isLockedForMe(activeConv);

  // Charge les messages de la conversation active + s'abonne au temps réel
  useEffect(() => {
    setFormEssai(false);
    setMessages([]);
    if (!activeConvId || !activeConv || activeLocked) return undefined; // ne charge pas le contenu si verrouillé

    let isMounted = true;
    (async () => {
      const { data } = await supabase
        .from('messages')
        .select(pret ? `*, ${ESSAI}` : '*')
        .eq('conversation_id', activeConvId)
        .order('created_at', { ascending: true });
      if (isMounted) setMessages(data || []);
      await supabase.from('messages')
        .update({ read_at: new Date().toISOString() })
        .eq('conversation_id', activeConvId)
        .neq('sender_id', user.id)
        .is('read_at', null);
      onRead();
      setConversations((l) => l.map((c) => (c.id === activeConvId && c.dernier && c.dernier.sender_id !== user.id ? { ...c, dernier: { ...c.dernier, read_at: c.dernier.read_at || new Date().toISOString() } } : c)));
    })();

    setOtherTyping(false);
    const channel = supabase
      .channel(`messages:${activeConvId}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages', filter: `conversation_id=eq.${activeConvId}` }, async (payload) => {
        ajouter(payload.new);
        if (payload.new.sender_id !== user.id) {
          await supabase.from('messages').update({ read_at: new Date().toISOString() }).eq('id', payload.new.id);
          onRead();
        }
      })
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'messages', filter: `conversation_id=eq.${activeConvId}` }, (payload) => {
        setMessages((prev) => prev.map((m) => (m.id === payload.new.id ? { ...m, ...payload.new } : m)));
      })
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'essais', filter: `conversation_id=eq.${activeConvId}` }, (payload) => majEssai(payload.new))
      .on('broadcast', { event: 'typing' }, ({ payload }) => {
        if (payload.userId === user.id) return; // ignore ses propres notifications de saisie
        setOtherTyping(true);
        clearTimeout(typingTimeoutRef.current);
        typingTimeoutRef.current = setTimeout(() => setOtherTyping(false), 3000);
      })
      .subscribe();
    channelRef.current = channel;

    return () => { isMounted = false; clearTimeout(typingTimeoutRef.current); supabase.removeChannel(channel); channelRef.current = null; };
  }, [activeConvId, !!activeConv, activeLocked]);

  // Un message peut arriver deux fois : à l'envoi, puis par le temps réel
  async function ajouter(m) {
    let complet = m;
    if (m.essai_id && !m.essai) { const { data } = await supabase.from('essais').select('id, quand, lieu, statut, auteur').eq('id', m.essai_id).maybeSingle(); complet = { ...m, essai: data }; }
    setMessages((prev) => {
      if (prev.some((x) => x.id === m.id)) return prev.map((x) => (x.id === m.id ? { ...x, ...complet } : x));
      const provisoire = prev.findIndex((x) => x.envoi && x.content === m.content && m.sender_id === user.id);
      return provisoire < 0 ? [...prev, complet] : prev.map((x, i) => (i === provisoire ? complet : x));
    });
    noterDernier(m.conversation_id, m);
  }
  const majEssai = (essai) => setMessages((prev) => prev.map((m) => (m.essai?.id === essai.id ? { ...m, essai: { ...m.essai, statut: essai.statut } } : m)));

  useEffect(() => {
    // On fait défiler la conversation, pas la page : sinon son en-tête passe sous la barre du site
    const box = bottomRef.current?.parentElement;
    box?.scrollTo({ top: box.scrollHeight, behavior: 'smooth' });
  }, [messages]);

  const sendMessage = async () => {
    if (!msgInput.trim() || !activeConvId) return;
    const content = msgInput.trim();
    setMsgInput('');
    // Affiché tout de suite, confirmé quand la base répond
    const provisoire = { id: `envoi-${Date.now()}`, conversation_id: activeConvId, sender_id: user.id, content, created_at: new Date().toISOString(), envoi: true };
    setMessages((prev) => [...prev, provisoire]);
    const { data: sentMessage, error } = await supabase.from('messages').insert({
      conversation_id: activeConvId, sender_id: user.id, content,
    }).select('*').single();
    if (error) {
      setMessages((prev) => prev.filter((m) => m.id !== provisoire.id));
      setMsgInput(content);
      showToast(/Trop de messages|Envoi impossible/.test(error.message) ? error.message : "Erreur lors de l'envoi du message.");
      return;
    }
    setMessages((prev) => (prev.some((m) => m.id === sentMessage.id) ? prev.filter((m) => m.id !== provisoire.id) : prev.map((m) => (m.id === provisoire.id ? sentMessage : m))));
    noterDernier(activeConvId, sentMessage);
    signaler(sentMessage);
  };

  const essaiEnvoye = async (messageId) => {
    setFormEssai(false);
    const { data } = await supabase.from('messages').select(`*, ${ESSAI}`).eq('id', messageId).maybeSingle();
    if (data) { ajouter(data); signaler(data); }
  };

  // Prévient le destinataire : la cloche, puis son téléphone s'il ne lit pas le message
  const signaler = async ({ id, content }) => {
    const conv = conversations.find((c) => c.id === activeConvId);
    const recipient = conv?.participant_1 === user.id ? conv?.participant_2 : conv?.participant_1;
    if (recipient) {
      await supabase.from('notifications').insert({
        user_id: recipient,
        type: 'nouveau_message',
        title: `Nouveau message de ${profile?.nom || ''}`,
        body: content.length > 90 ? `${content.slice(0, 90)}…` : content,
        link_tab: 'messages',
      });
      // Et par e-mail, s'il ne lit pas le message dans la minute (vérifié côté serveur)
      const { data: { session } } = await supabase.auth.getSession();
      fetch('/api/notify-message', {
        method: 'POST', keepalive: true,
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session?.access_token}` },
        body: JSON.stringify({ messageId: id }),
      }).catch(() => {});
    }
  };

  const otherOf = (conv) => (conv.participant_1 === user.id ? conv.p2 : conv.p1);
  if (loading) return <SkeletonList count={4} />;

  return (
    <div>
      <h1 className="tv-page-title" style={{ marginBottom: 24 }}>Messages</h1>
      {conversations.length === 0 ? (
        <PhotoEmpty title="Aucune conversation" sub="Choisis « Contacter » sur un profil ou une annonce pour démarrer une discussion." action={{ label: 'Lancer une recherche', onClick: () => onNavigate('recherche') }} />
      ) : (
        <div className="tv-messages-grid" style={{ background: 'var(--surface)', border: '1px solid var(--line)', borderRadius: 12, overflow: 'hidden', height: 'max(440px, min(680px, calc(100vh - 250px)))', gridTemplateRows: 'minmax(0, 1fr)' }}>
          <div className={activeConvId ? 'tv-messages-list-mobile-hidden' : ''} style={{ borderRight: '1px solid var(--line)', overflowY: 'auto' }}>
            {conversations.map((c) => {
              const other = otherOf(c);
              const url = avatarUrl(supabase, other?.avatar_path);
              const locked = isLockedForMe(c);
              return (
                <button type="button" key={c.id} className="tv-card ta-conv" aria-current={activeConvId === c.id || undefined} onClick={() => setActiveConvId(c.id)}>
                  {url
                    ? <img src={url} alt="" style={{ width: 42, height: 42, borderRadius: '50%', objectFit: 'cover', flexShrink: 0, opacity: locked ? 0.5 : 1 }} />
                    : <span aria-hidden="true" style={{ width: 42, height: 42, borderRadius: '50%', flexShrink: 0, display: 'grid', placeItems: 'center', background: 'var(--surface-2)', border: '1px solid var(--line)', color: 'var(--text-2)', fontSize: 14, fontWeight: 600 }}>{(other?.nom || '?').split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase()}</span>}
                  <span className="ta-conv-texte">
                    <span className="ta-conv-nom">
                      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{other?.nom}</span>
                      {locked && <Icon name="lock" size={12} style={{ color: 'var(--muted)' }} />}
                      {c.dernier && <time style={{ marginLeft: 'auto', flexShrink: 0, fontSize: 12, fontWeight: 400, color: 'var(--muted)' }}>{quandCourt(c.dernier.created_at)}</time>}
                    </span>
                    <span className="ta-conv-extrait" data-nouveau={(!locked && c.dernier && !c.dernier.read_at && c.dernier.sender_id !== user.id) || undefined}>
                      {locked || !c.dernier ? c.context : `${c.dernier.sender_id === user.id ? 'Toi\u00a0: ' : ''}${c.dernier.content}`}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
          <div className={activeConvId ? '' : 'tv-messages-detail-mobile-hidden'} style={{ display: 'flex', flexDirection: 'column', minHeight: 0 }}>
            {activeConv && (
              <button
                className="tv-messages-back"
                onClick={() => setActiveConvId(null)}
                style={{ display: 'none', background: 'transparent', border: 'none', color: 'var(--lime)', fontSize: 13, fontWeight: 600, cursor: 'pointer', padding: '12px 16px', textAlign: 'left' }}
              >
                Retour aux conversations
              </button>
            )}
            {!activeConv ? (
              <EmptyState icon="message" title="Sélectionne une conversation" sub="Choisis une discussion dans la liste à gauche." />
            ) : activeLocked ? (
              <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: 32, textAlign: 'center' }}>
                <div style={{ width: 56, height: 56, borderRadius: '50%', border: '1px solid var(--line)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--muted)', marginBottom: 16 }}><Icon name="lock" size={22} /></div>
                <h3 style={{ fontSize: 16, marginBottom: 8 }}>Candidature de {otherOf(activeConv)?.nom}</h3>
                <p style={{ fontSize: 14, color: 'var(--muted)', marginBottom: 24, maxWidth: 340 }}>
                  {alreadyUnlockedForScope(activeConv.id, activeConv.club_need_id)
                    ? (activeConv.club_need_id
                        ? "Tu as déjà choisi un joueur pour cette offre. Passe à l'abonnement Pro pour voir tous les autres candidats."
                        : "Tu as déjà débloqué une autre candidature gratuitement. Passe à l'abonnement Pro pour accéder à toutes tes candidatures.")
                    : (activeConv.club_need_id
                        ? "Débloque ce joueur gratuitement pour cette offre (un seul choix gratuit par offre), ou passe à l'abonnement Pro pour voir tous les candidats sans limite."
                        : "Débloque cette candidature gratuitement (une seule fois), ou passe à l'abonnement Pro pour accéder à toutes tes candidatures sans limite.")}
                </p>
                {!alreadyUnlockedForScope(activeConv.id, activeConv.club_need_id) && (
                  <PrimaryButton onClick={() => handleUnlock(activeConv)} disabled={unlocking} style={{ width: 'auto', marginBottom: 12 }}>
                    {unlocking ? 'Déblocage…' : (activeConv.club_need_id ? 'Choisir ce joueur (gratuit)' : 'Débloquer cette candidature (gratuit)')}
                  </PrimaryButton>
                )}
              </div>
            ) : (
              <>
                <div style={{ padding: 16, borderBottom: '1px solid var(--line)', display: 'flex', alignItems: 'center', gap: 12 }}>
                  {avatarUrl(supabase, otherOf(activeConv)?.avatar_path) && (
                    <img src={avatarUrl(supabase, otherOf(activeConv)?.avatar_path)} alt="" style={{ width: 40, height: 40, borderRadius: '50%', objectFit: 'cover' }} />
                  )}
                  <div>
                    <div style={{ fontWeight: 600 }}>{otherOf(activeConv)?.nom}</div>
                    <div style={{ fontSize: 12, color: 'var(--muted)' }}>{activeConv.context}</div>
                  </div>
                  <BlockButton userId={otherOf(activeConv)?.id} nom={otherOf(activeConv)?.nom} onBlocked={() => setActiveConvId(null)} style={{ marginLeft: 'auto' }} />
                </div>
                <div style={{ flex: 1, padding: 16, overflowY: 'auto', minHeight: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {messages.length === 0 && <div style={{ color: 'var(--muted)', fontSize: 13, textAlign: 'center', marginTop: 20 }}>Dis bonjour pour démarrer la conversation.</div>}
                  {messages.map((m) => (
                    <div key={m.id} style={{ display: 'flex', flexDirection: 'column', alignItems: m.sender_id === user.id ? 'flex-end' : 'flex-start', maxWidth: '75%', alignSelf: m.sender_id === user.id ? 'flex-end' : 'flex-start' }}>
                      {m.essai ? <CarteEssai essai={m.essai} moi={user.id} autre={otherOf(activeConv)?.nom} supabase={supabase} onChange={majEssai} showToast={showToast} /> : <div style={{
                        padding: '10px 14px', borderRadius: 12, fontSize: 15, lineHeight: 1.45, whiteSpace: 'pre-line', overflowWrap: 'anywhere', opacity: m.envoi ? 0.6 : 1,
                        background: m.sender_id === user.id ? 'var(--lime)' : 'var(--bg)',
                        color: m.sender_id === user.id ? 'var(--bg)' : 'var(--text)',
                        fontWeight: m.sender_id === user.id ? 600 : 400,
                        border: m.sender_id === user.id ? 'none' : '1px solid var(--line)',
                      }}>{m.content}</div>}
                      {m.sender_id === user.id ? (
                        <span style={{ fontSize: 12, color: m.read_at ? 'var(--lime)' : 'var(--muted)', marginTop: 3, marginRight: 2 }}>
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>{!m.envoi && <Icon name={m.read_at ? 'checks' : 'check'} size={13} />}{m.envoi ? 'Envoi…' : m.read_at ? 'Lu' : 'Envoyé'}</span>
                        </span>
                      ) : (
                        <ReportButton targetType="message" targetId={m.id} targetOwnerId={m.sender_id} reporterId={user.id} showToast={showToast} style={{ marginTop: 3, marginLeft: 2 }} />
                      )}
                    </div>
                  ))}
                  <div ref={bottomRef} />
                </div>
                {otherTyping && (
                  <div style={{ padding: '4px 16px', fontSize: 13, color: 'var(--muted)', fontStyle: 'italic' }}>
                    {otherOf(activeConv)?.nom} est en train d'écrire…
                  </div>
                )}
                {formEssai && (
                  <FormEssai
                    supabase={supabase} conversationId={activeConvId} showToast={showToast} onEnvoye={essaiEnvoye} onFermer={() => setFormEssai(false)}
                    lieuParDefaut={isClub ? profile.adresse : otherOf(activeConv)?.role === 'club' ? otherOf(activeConv).adresse : ''}
                  />
                )}
                <div style={{ display: 'flex', gap: 10, padding: 16, borderTop: '1px solid var(--line)' }}>
                  {pret && !formEssai && (
                    <button type="button" className="tv-b tv-b-secondary ta-essai-ouvrir" onClick={() => setFormEssai(true)} aria-label="Proposer un essai à l’entraînement">
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18M8 3v4M16 3v4M12 13v5M9.5 15.5h5" /></svg>
                      <span>Proposer un essai</span>
                    </button>
                  )}
                  <TextInput
                    value={msgInput}
                    onChange={(e) => {
                      setMsgInput(e.target.value);
                      const now = Date.now();
                      if (now - lastTypingSentRef.current > 2000) {
                        lastTypingSentRef.current = now;
                        channelRef.current?.send({ type: 'broadcast', event: 'typing', payload: { userId: user.id } });
                      }
                    }}
                    onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); sendMessage(); } }}
                    placeholder="Écris un message…"
                  />
                  <button className="tv-btn" onClick={sendMessage} style={{ background: 'var(--lime)', color: 'var(--on-lime)', border: 'none', padding: '0 20px', borderRadius: 8, fontWeight: 600, cursor: 'pointer' }}>Envoyer</button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
