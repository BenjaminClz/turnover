'use client';

import { Suspense, useState, useEffect, useRef } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useUser } from '@/lib/use-user';
import { createClient } from '@/lib/supabase-client';
import { Badge, GhostButton, Toast, ToggleSwitch } from '@/components/ui';
import { ROLE_LABELS } from '@/lib/constants';
import {
  FeedTab, PlayersTab, ClubsTab, StaffTab, SearchTab, MessagesTab, ProfilePage, FavoritesTab, GalleryTab,
  SubscriptionTab, AdminTab, AfficheTab, BlockedTab, AccountSettingsModal, precharger, prechargerLaSuite,
} from '@/components/app/onglets';
import { lire, garder, oublier } from '@/lib/memoire';
import NotificationsBell from '@/components/NotificationsBell';
import UserMenu from '@/components/UserMenu';
import ConfirmDialog from '@/components/ConfirmDialog';
import AppPrompts from '@/components/app/AppPrompts';
import AppSplash from '@/components/app/AppSplash';
import { isProfileComplete } from '@/lib/profile-completion';
import { cleanId, saveCandidature, readCandidature, clearCandidature } from '@/lib/candidature';
import { reprendreIntentions } from '@/lib/intentions';
import { describeNeed, needTitle } from '@/lib/needs';
import { useInstall, usePush, forgetDevice } from '@/lib/appareil';
import { BlocageContext, useBlocageState } from '@/lib/blocage';
import { useSubscription } from '@/lib/use-subscription';
import { useUnread } from '@/lib/use-unread';
import { Icon } from '@/components/icons';

const ROLE_HOME_TAB = {
  joueur: 'joueur', club: 'club', sante: 'sante', preparateur: 'preparateur',
  entraineur: 'entraineur', arbitre: 'arbitre', benevole: 'benevole',
};

// Titres d'onglet affichés dans la barre du navigateur (utile quand plusieurs
// onglets Turnover sont ouverts en même temps).
const TAB_TITLES = {
  joueur: 'Mon profil', club: 'Mon espace', sante: 'Mon profil', preparateur: 'Mon profil',
  entraineur: 'Mon profil', arbitre: 'Mon profil', benevole: 'Mon profil',
  recherche: 'Rechercher', messages: 'Messages', favoris: 'Favoris', abonnement: 'Abonnement',
  actualites: 'Actualités', admin: 'Admin', galerie: 'Galerie', profil: 'Profil',
  affiche: 'Affiche', bloques: 'Membres bloqués',
};

const TAB_ICONS = {
  message: (c) => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" /></svg>,
};

export default function AppPage() {
  return (
    <Suspense fallback={<AppSplash />}>
      <AppPageInner />
    </Suspense>
  );
}

function AppPageInner() {
  const { user, profile, loading, suspended, failed, retry, majProfil } = useUser();
  const supabase = createClient();
  const router = useRouter();
  const searchParams = useSearchParams();

  const tabUrl = searchParams.get('tab');
  const profileUid = searchParams.get('uid');
  const setTab = (newTab, { replace = false } = {}) => {
    const method = replace ? 'replace' : 'push';
    router[method](`/app?tab=${newTab}`, { scroll: false });
    // Ramène en haut de page lors d'un changement d'onglet volontaire (clic),
    // sans perturber le comportement du bouton retour du navigateur.
    if (!replace && typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  };

  const [toast, setToast] = useState(null);
  const [viewingGallery, setViewingGallery] = useState(null);
  const [pendingConvTarget, setPendingConvTarget] = useState(null);
  const [myPlayerListing, setMyPlayerListing] = useState(null);
  const [confirmDeleteAccount, setConfirmDeleteAccount] = useState(false);
  const [accountSettingsOpen, setAccountSettingsOpen] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);
  // Arrivée par un lien : « Postuler », « Contacter » ou e-mail de nouveau message
  const [arrivee] = useState(() => ({
    contact: cleanId(searchParams.get('contact')),
    annonce: cleanId(searchParams.get('annonce')),
    conv: cleanId(searchParams.get('conv')),
    uid: cleanId(searchParams.get('uid')),
    sansOnglet: !searchParams.get('tab'),
  }));
  const [candidature, setCandidature] = useState(null); // { contact, annonce, nom, contexte, poste, brouillon }
  const [arriveeTraitee, setArriveeTraitee] = useState(false);
  // Sans onglet dans l'adresse : le fil, dès qu'on sait qu'aucune candidature n'est à reprendre
  const tab = tabUrl || (arriveeTraitee ? 'actualites' : null);
  const arriveeLue = useRef(false);
  const leaving = useRef(false);

  const showToast = (msg) => { setToast(msg); setTimeout(() => setToast(null), 2800); };

  const install = useInstall();
  const push = usePush(user);
  const blocage = useBlocageState(user, showToast);
  const { isActive } = useSubscription(profile?.role === 'club' ? user?.id : null);
  const { count: unreadCount, refresh: refreshUnread } = useUnread({ user, role: profile?.role, isActive, hidden: blocage.hidden });
  useEffect(() => { refreshUnread(); }, [tab]);

  useEffect(() => {
    if (!loading && !user && !suspended && !leaving.current) {
      const { pathname, search } = window.location;
      window.location.href = arrivee.contact || arrivee.conv || arrivee.uid ? `/connexion?suite=${encodeURIComponent(pathname + search)}` : '/connexion';
    }
  }, [loading, user, suspended]);

  useEffect(() => {
    if (!user) return;
    supabase.from('profiles').update({ last_seen_at: new Date().toISOString() }).eq('id', user.id).then(() => {}); // sans .then(), Supabase n'envoie rien
  }, [user]);

  useEffect(() => {
    if (profile?.role !== 'joueur') return;
    setMyPlayerListing((l) => l || lire(user.id, 'fiche'));
    supabase.from('player_listings').select('*').eq('owner_id', user.id).maybeSingle().then(({ data, error }) => {
      if (error) return;
      setMyPlayerListing(data || null);
      garder(user.id, 'fiche', data);
    });
  }, [profile?.id]);

  // Une fois le premier écran affiché, les autres arrivent en arrière-plan : on change d'onglet sans attendre
  useEffect(() => { if (profile?.role) prechargerLaSuite(profile.role); }, [profile?.role]);

  useEffect(() => {
    if (profile && !tabUrl && arriveeTraitee) {
      // Accueil connecté : le fil, avec le bandeau de mon profil et les postes ouverts
      setTab('actualites', { replace: true });
    }
  }, [profile, tabUrl, arriveeTraitee]);

  // Reprend une candidature commencée sur une page publique, ou ouvre la conversation d'un e-mail
  useEffect(() => {
    if (!user || !profile || arriveeLue.current) return;
    arriveeLue.current = true;
    (async () => {
      if (arrivee.conv) {
        setPendingConvTarget({ conversationId: arrivee.conv });
        setTab('messages', { replace: true });
        return;
      }
      const demande = arrivee.contact ? arrivee : readCandidature(user);
      if (!demande || demande.contact === user.id || !(await reprendreCandidature(demande))) setArriveeTraitee(true);
    })().catch(() => setArriveeTraitee(true));
    // La candidature ne doit jamais empêcher d'ouvrir l'application
    setTimeout(() => setArriveeTraitee(true), 8000);
  }, [user, profile]);

  // Équipe à rejoindre ou club où l'on veut jouer, choisis avant de créer le compte
  const intentionsLues = useRef(false);
  useEffect(() => {
    if (!user || !profile || intentionsLues.current || !('adresse_page' in profile)) return;
    intentionsLues.current = true;
    reprendreIntentions(supabase, user, profile).then((m) => { if (m) showToast(m); }).catch((err) => console.error('Reprise :', err));
  }, [user, profile]);

  useEffect(() => {
    if (!user || !profile) return;
    const key = `tv-welcomed-${user.id}`;
    if (!localStorage.getItem(key)) {
      localStorage.setItem(key, '1');
      const msg = profile.role === 'club'
        ? 'Bienvenue sur Turnover ! Publie ton premier besoin pour commencer à recevoir des candidatures.'
        : 'Bienvenue sur Turnover ! Complète ton profil pour apparaître auprès des clubs qui recrutent.';
      setTimeout(() => showToast(msg), 600);
    }
  }, [user, profile]);

  // Le profil vient d'être complété : on remonte vers « Écrire maintenant », en haut de page
  useEffect(() => {
    if (candidature && tab === 'joueur' && isProfileComplete(myPlayerListing)) window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [myPlayerListing]);

  // Titre de l'onglet du navigateur, mis à jour selon l'écran affiché.
  useEffect(() => {
    if (!tab) return;
    document.title = `${TAB_TITLES[tab] || 'Turnover'} — Turnover`;
  }, [tab]);

  // Raccourci clavier "/" pour aller directement à la recherche, sauf si
  // l'utilisateur est en train de taper dans un champ.
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key !== '/') return;
      const target = e.target;
      const isTyping = target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable;
      if (isTyping) return;
      e.preventDefault();
      setTab('recherche');
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, []);

  const logout = async () => {
    leaving.current = true; // retour à l'accueil du site, pas à la page de connexion
    oublier();
    await forgetDevice().catch(() => {});
    await supabase.auth.signOut();
    window.location.href = '/';
  };

  const exportMyData = async () => {
    const { data: sessionData } = await supabase.auth.getSession();
    const token = sessionData?.session?.access_token;
    if (!token) { showToast('Session expirée.'); return; }
    const res = await fetch('/api/export-data', { headers: { Authorization: `Bearer ${token}` } });
    if (!res.ok) { showToast("Erreur lors de l'export."); return; }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'turnover-mes-donnees.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const deleteMyAccount = async () => {
    setDeletingAccount(true);
    const { data: sessionData } = await supabase.auth.getSession();
    const token = sessionData?.session?.access_token;
    if (!token) { showToast('Session expirée.'); setDeletingAccount(false); return; }
    const res = await fetch('/api/delete-account', { method: 'POST', headers: { Authorization: `Bearer ${token}` } });
    if (!res.ok) { showToast('Erreur lors de la suppression du compte.'); setDeletingAccount(false); return; }
    window.location.href = '/';
  };

  // Renvoie true si l'écran a changé, false s'il faut afficher l'accueil
  const reprendreCandidature = async ({ contact, annonce }) => {
    const [{ data: cible }, { data: need }, { data: joueur }, { data: monProfil }] = await Promise.all([
      supabase.from('profiles').select('id, nom, role').eq('id', contact).maybeSingle(),
      annonce ? supabase.from('club_needs').select('*').eq('id', annonce).eq('owner_id', contact).maybeSingle() : { data: null },
      supabase.from('player_listings').select('poste, ville').eq('owner_id', contact).maybeSingle(),
      supabase.from('player_listings').select('*').eq('owner_id', user.id).maybeSingle(),
    ]);
    if (!cible) { clearCandidature(supabase, user); return false; }

    const suivante = {
      contact, annonce: need?.id || null, nom: cible.nom,
      poste: need ? needTitle(need) : null,
      contexte: need ? describeNeed(need) : joueur ? [joueur.poste, joueur.ville].filter(Boolean).join(' · ') : 'Contact',
      brouillon: need ? `Bonjour, votre annonce « ${describeNeed(need)} » m'intéresse. ` : '',
    };
    saveCandidature(user.id, suivante);
    setCandidature(suivante);

    const arriveMaintenant = arrivee.contact || arrivee.sansOnglet;
    if (profile.role === 'joueur' && !isProfileComplete(monProfil)) {
      if (arriveMaintenant) setTab('joueur', { replace: true });
      return Boolean(arriveMaintenant);
    }
    return arriveMaintenant ? ouvrirCandidature(suivante, monProfil) : false;
  };

  const ouvrirCandidature = async (c, listing = myPlayerListing) => {
    const ok = await startConversation(c.contact, c.nom, c.contexte, c.annonce, { listing, brouillon: c.brouillon, replace: true });
    if (ok) { setCandidature(null); clearCandidature(supabase, user); }
    return ok;
  };

  const abandonnerCandidature = () => { setCandidature(null); clearCandidature(supabase, user); };

  const startConversation = async (otherId, otherName, contextLabel, clubNeedId = null, { listing = myPlayerListing, brouillon = '', replace = false } = {}) => {
    if (otherId === user.id) { showToast("C'est ton propre profil."); return false; }
    if (profile.role === 'joueur' && !isProfileComplete(listing)) {
      showToast('Complète ton profil (date de naissance, taille, poids) pour débloquer la messagerie.');
      setTab('joueur');
      return true;
    }
    const [p1, p2] = [user.id, otherId].sort();
    let { data: existing } = await supabase
      .from('conversations').select('id').eq('participant_1', p1).eq('participant_2', p2).maybeSingle();
    if (!existing) {
      const { data: created, error } = await supabase
        .from('conversations').insert({ participant_1: p1, participant_2: p2, context: contextLabel, club_need_id: clubNeedId }).select('id').single();
      if (error) { showToast(/Trop de nouvelles conversations|Envoi impossible/.test(error.message) ? error.message : "Impossible d'ouvrir la conversation."); return false; }
      existing = created;
    }
    setPendingConvTarget({ conversationId: existing.id, otherName, brouillon });
    setTab('messages', { replace });
    return true;
  };

  const openProfile = (userId) => {
    router.push(`/app?tab=profil&uid=${userId}`);
  };

  // Lien d'une notification : la bonne conversation, ou la bonne partie de Mon espace
  const suivreLien = (lien) => {
    const conv = cleanId(new URL(lien, window.location.origin).searchParams.get('conv'));
    if (conv) { setPendingConvTarget({ conversationId: conv }); setTab('messages'); return; }
    router.push(lien, { scroll: false });
    window.scrollTo(0, 0);
  };

  const openAffiche = (annonceId) => {
    router.push(`/app?tab=affiche&annonce=${annonceId}`);
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const openGallery = (userId, ownerName) => {
    setViewingGallery({ userId, ownerName });
    setTab('galerie');
  };

  if (suspended) {
    return (
      <div style={{ minHeight: '100vh', background: 'var(--bg)', color: 'var(--text)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24, textAlign: 'center' }}>
        <div style={{ maxWidth: 420 }}>
          <div style={{ width: 56, height: 56, borderRadius: '50%', border: '1px solid var(--line)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--muted)', margin: '0 auto 20px' }}><Icon name="ban" size={22} /></div>
          <h1 style={{ fontSize: 24, marginBottom: 12 }}>Ton compte a été suspendu</h1>
          <p style={{ fontSize: 14, color: 'var(--muted)', lineHeight: 1.6, marginBottom: 20 }}>
            L'accès à ton compte a été temporairement suspendu suite à un ou plusieurs signalements.
            Si tu penses qu'il s'agit d'une erreur, contacte-nous.
          </p>
          <a href="mailto:turn-over@outlook.fr" style={{ color: 'var(--lime)', fontWeight: 600, textDecoration: 'underline' }}>turn-over@outlook.fr</a>
        </div>
      </div>
    );
  }

  if (loading || !user || !profile || !tab) {
    return <AppSplash failed={failed} onRetry={retry} />;
  }

  const candidaturePrete = profile.role !== 'joueur' || isProfileComplete(myPlayerListing);

  const STAFF_ROLES = ['sante', 'preparateur', 'entraineur', 'arbitre', 'benevole'];

  // "Abonnement" est un réglage de compte, pas un contenu à parcourir : il vit
  // désormais dans le menu déroulant du profil, pas dans la barre d'onglets.
  // L'ordre des onglets restants reflète la fréquence d'usage réelle :
  // Messages (consulté au quotidien) passe avant Favoris (consulté occasionnellement).
  const tabs = profile.role === 'club'
    ? [
        { key: 'actualites', label: 'Actualités', icon: 'home' },
        { key: 'club', label: 'Mon espace', icon: 'user' },
        { key: 'recherche', label: 'Rechercher', icon: 'search' },
        { key: 'messages', label: `Messages${unreadCount ? ` (${unreadCount})` : ''}`, icon: 'message' },
        { key: 'favoris', label: 'Favoris', icon: 'heart' },
        ...(profile.is_admin ? [{ key: 'admin', label: 'Admin' }] : []),
      ]
    : [
        { key: 'actualites', label: 'Actualités', icon: 'home' },
        { key: ROLE_HOME_TAB[profile.role], label: 'Mon profil', icon: 'user' },
        { key: 'recherche', label: 'Rechercher', icon: 'search' },
        { key: 'messages', label: `Messages${unreadCount ? ` (${unreadCount})` : ''}`, icon: 'message' },
        { key: 'favoris', label: 'Favoris', icon: 'heart' },
        ...(profile.is_admin ? [{ key: 'admin', label: 'Admin' }] : []),
      ];

  return (
    <BlocageContext.Provider value={blocage}>
    <div className="ta-app" style={{ minHeight: '100vh', color: 'var(--text)' }}>
      <nav className="ta-nav" aria-label="Navigation principale">
        <div className="ts-wrap tv-navbar">
        <button type="button" className="ts-logo" onClick={() => setTab('actualites')} aria-label="Turnover, accueil">
          <img src="/logo.png" alt="" width="28" height="28" />
          <span>TURNOVER</span>
        </button>
        <div className="tv-tabs-scroll">
          {tabs.map((t) => {
            // Le joueur a créé son profil mais ne l'a pas encore publié (ou pas complété à 80%) :
            // un point visible sur l'onglet le rappelle, où qu'il soit dans l'app.
            const needsAttention = t.key === 'joueur' && myPlayerListing && myPlayerListing.published !== true;
            return (
              <button
                key={t.key}
                type="button"
                className="tv-tab-btn"
                aria-current={tab === t.key ? 'page' : undefined}
                onPointerEnter={() => precharger(t.key)}
                onClick={() => {
                  if (t.key === 'messages' && profile.role === 'joueur' && !isProfileComplete(myPlayerListing)) {
                    showToast('Complète ton profil pour débloquer la messagerie.');
                    setTab('joueur');
                    return;
                  }
                  if (t.key === 'galerie') setViewingGallery({ userId: user.id, ownerName: profile.nom });
                  setTab(t.key);
                }}
              >
                {t.label}
                {needsAttention && <span className="ta-dot" title="Profil non publié" />}
              </button>
            );
          })}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <NotificationsBell user={user} onNavigate={(t) => setTab(t)} onLien={suivreLien} />
          <UserMenu
            nom={profile.nom}
            roleLabel={ROLE_LABELS[profile.role]}
            showSubscription={profile.role === 'club'}
            onSubscription={() => setTab('abonnement')}
            onEditAccount={() => setAccountSettingsOpen(true)}
            onBlocked={blocage.available ? () => setTab('bloques') : null}
            onInstall={install.ready && !install.installed ? async () => { if (install.canPrompt) await install.install(); else window.location.href = '/installer'; } : null}
            onExport={exportMyData}
            onDeleteRequest={() => setConfirmDeleteAccount(true)}
            onLogout={logout}
          />
        </div>
        </div>
      </nav>

      {candidature && tab !== 'messages' && (
        <div className="ta-candidature" role="status">
          <div className="ts-wrap">
            <p>
              <strong>{candidaturePrete ? `Tu peux écrire à ${candidature.nom}` : `Complète ton profil pour écrire à ${candidature.nom}`}</strong>
              <span>
                {candidature.poste && `Annonce : ${candidature.contexte}. `}
                {!candidaturePrete && 'Il faut au moins ton poste, ta ville, ta date de naissance, ta taille et ton poids.'}
              </span>
            </p>
            <div>
              {candidaturePrete && <button type="button" className="tv-b tv-b-primary" onClick={() => ouvrirCandidature(candidature)}>Écrire maintenant</button>}
              {!candidaturePrete && tab !== 'joueur' && <button type="button" className="tv-b tv-b-primary" onClick={() => setTab('joueur')}>Compléter mon profil</button>}
              <button type="button" className="tv-b tv-b-secondary" onClick={abandonnerCandidature}>Annuler</button>
            </div>
          </div>
        </div>
      )}

      {!candidature && ['actualites', 'messages'].includes(tab) && (
        <AppPrompts role={profile.role} push={push} install={install} showToast={showToast} />
      )}

      <main key={tab} className="tv-fade-in tv-main">
        {profile.role === 'joueur' && myPlayerListing && myPlayerListing.published !== true && !['joueur', 'actualites', 'recherche', 'profil'].includes(tab) && (
          <div style={{ background: 'rgba(255,107,107,0.08)', border: '1.5px solid var(--danger)', borderRadius: 12, padding: '16px 20px', marginBottom: 28, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
            <span style={{ fontSize: 14 }}>Ton profil n'est pas encore publié — les clubs ne peuvent pas te trouver pour l'instant.</span>
            <button onClick={() => setTab('joueur')} style={{ background: 'var(--danger)', color: 'var(--on-lime)', border: 'none', padding: '10px 20px', borderRadius: 8, fontWeight: 600, fontSize: 14, cursor: 'pointer', flexShrink: 0 }}>
              Finaliser mon profil
            </button>
          </div>
        )}
        {tab === 'joueur' && <PlayersTab onListingChange={setMyPlayerListing} user={user} profile={profile} showToast={showToast} onOpenProfile={openProfile} onNavigate={setTab} />}
        {tab === 'club' && <ClubsTab user={user} profile={profile} vue={searchParams.get('vue')} onVue={(v) => router.push(`/app?tab=club${v === 'annonces' ? '' : `&vue=${v}`}`, { scroll: false })} onProfile={majProfil} showToast={showToast} onContact={startConversation} onOpenProfile={openProfile} onEditAccount={() => setAccountSettingsOpen(true)} onAffiche={openAffiche} />}
        {tab === 'affiche' && <AfficheTab annonceId={searchParams.get('annonce')} user={user} profile={profile} showToast={showToast} onBack={() => setTab('club')} />}
        {tab === 'bloques' && <BlockedTab />}
        {STAFF_ROLES.includes(tab) && <StaffTab role={tab} user={user} profile={profile} showToast={showToast} onContact={startConversation} onOpenProfile={openProfile} onNavigate={setTab} />}
        {tab === 'actualites' && <FeedTab user={user} profile={profile} showToast={showToast} onContact={startConversation} onViewGallery={openGallery} onOpenProfile={openProfile} onNavigate={setTab} />}
        {tab === 'profil' && profileUid && <ProfilePage targetUserId={profileUid} currentUserId={user.id} monRole={profile.role} onBack={() => router.back()} onContact={startConversation} onOpenProfile={openProfile} showToast={showToast} />}
        {tab === 'recherche' && <SearchTab user={user} viewerRole={profile.role} showToast={showToast} onContact={startConversation} onViewGallery={openGallery} onOpenProfile={openProfile} />}
        {tab === 'messages' && <MessagesTab user={user} profile={profile} onNavigate={setTab} onRead={refreshUnread} pendingConvTarget={pendingConvTarget} clearPendingConvTarget={() => setPendingConvTarget(null)} showToast={showToast} />}
        {tab === 'abonnement' && <SubscriptionTab user={user} showToast={showToast} />}
        {tab === 'favoris' && <FavoritesTab user={user} onNavigate={setTab} onContact={startConversation} onViewGallery={openGallery} />}
        {tab === 'admin' && profile.is_admin && <AdminTab showToast={showToast} />}
        {tab === 'galerie' && viewingGallery && (
          <GalleryTab
            userId={viewingGallery.userId}
            ownerName={viewingGallery.ownerName}
            readOnly={viewingGallery.userId !== user.id}
            showToast={showToast}
            onShareToMessage={(ownerId, ownerName) => startConversation(ownerId, ownerName, 'Publication partagée')}
          />
        )}
      </main>

      {tab !== 'messages' && (
        <button
          className="tv-msg-fab"
          onClick={() => {
            if (profile.role === 'joueur' && !isProfileComplete(myPlayerListing)) {
              showToast('Complète ton profil pour débloquer la messagerie.');
              setTab('joueur');
              return;
            }
            setTab('messages');
          }}
          aria-label={unreadCount ? `Messages, ${unreadCount} non lus` : 'Messages'}
          title="Messages"
          style={{ position: 'fixed', bottom: 24, right: 24, zIndex: 60, display: 'flex', alignItems: 'center', gap: 12, background: 'var(--surface)', color: 'var(--text)', border: '1px solid var(--line)', borderRadius: 999, width: 54, height: 54, justifyContent: 'center', fontSize: 14, fontWeight: 600, cursor: 'pointer', boxShadow: 'var(--shadow-pop)' }}
        >
          <span style={{ position: 'relative', display: 'inline-flex' }}>
            {TAB_ICONS.message && TAB_ICONS.message('currentColor')}
            {unreadCount > 0 && (
              <span style={{ position: 'absolute', top: -8, right: -10, minWidth: 18, height: 18, padding: '0 5px', borderRadius: 8, background: 'var(--danger)', color: 'var(--on-lime)', fontSize: 12, fontWeight: 600, display: 'flex', alignItems: 'center', justifyContent: 'center', border: '2px solid var(--surface)' }}>{unreadCount}</span>
            )}
          </span>
        </button>
      )}

      {accountSettingsOpen && <AccountSettingsModal
        open
        profile={profile}
        push={push}
        onClose={() => setAccountSettingsOpen(false)}
        showToast={showToast}
      />}

      <ConfirmDialog
        open={confirmDeleteAccount}
        title="Supprimer définitivement ton compte ?"
        message="Cette action est irréversible : ton profil, tes annonces, tes messages et toutes tes données seront définitivement supprimés. Pense à exporter tes données avant si tu veux les conserver."
        confirmLabel={deletingAccount ? 'Suppression…' : 'Supprimer mon compte'}
        onConfirm={deleteMyAccount}
        onCancel={() => setConfirmDeleteAccount(false)}
      />

      <Toast message={toast} />
    </div>
    </BlocageContext.Provider>
  );
}
