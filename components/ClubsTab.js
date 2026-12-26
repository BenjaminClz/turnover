'use client';

import { useState, useEffect, useRef } from 'react';
import dynamic from 'next/dynamic';
import { createClient } from '@/lib/supabase-client';
import ClubFacilitiesEditor from './ClubFacilities';
import { SPORTS, NIVEAUX, POSTES, URGENCES, ROLE_LABELS, SPECIALITES_SANTE, TYPES_ENTRAINEUR, TYPES_MISSION_BENEVOLE, NIVEAUX_ARBITRAGE } from '@/lib/constants';
import { Field, TextInput, TextArea, Select, Badge, EmptyState, PrimaryButton, SecondaryButton, GhostButton, Stat, StatStrip } from '@/components/ui';
import { geocodeVille } from '@/lib/geo';
import AvatarUpload, { avatarUrl } from '@/components/AvatarUpload';
import { sharePublicLink, ShareIcon } from '@/lib/share';
import GalleryTab from '@/components/GalleryTab';
import { useSubscription } from '@/lib/use-subscription';
import { SkeletonList } from '@/components/Skeleton';
import { Icon } from '@/components/icons';
import { ProfileHeader } from '@/components/app/blocks';
import { needTitle, needSub, needStatus, isVisibleNeed, hideDate } from '@/lib/needs';
import { useBlocage } from '@/lib/blocage';
import FicheClub from '@/components/club/FicheClub';

const attente = () => <SkeletonList count={2} />;
const MissionsClub = dynamic(() => import('@/components/club/MissionsClub'), { ssr: false, loading: attente });
const EquipeClub = dynamic(() => import('@/components/club/EquipeClub'), { ssr: false, loading: attente });
const CouleursClub = dynamic(() => import('@/components/club/CouleursClub'), { ssr: false, loading: attente });

const VUES = [{ value: 'annonces', label: 'Annonces' }, { value: 'benevoles', label: 'Bénévoles' }, { value: 'equipe', label: 'Équipe' }, { value: 'club', label: 'Le club' }];

const BESOIN_TYPES = [
  { value: 'joueur', label: 'Un joueur', icon: 'ball' },
  { value: 'sante', label: 'Un professionnel de santé', icon: 'stethoscope' },
  { value: 'preparateur', label: 'Un préparateur physique', icon: 'dumbbell' },
  { value: 'entraineur', label: 'Un entraîneur / coach', icon: 'clipboard' },
  { value: 'arbitre', label: 'Un arbitre', icon: 'card' },
  { value: 'benevole', label: 'Un bénévole', icon: 'users' },
];

const emptyForm = {
  besoin_type: 'joueur', sport: 'Rugby', poste: '', niveau: 'Régionale 2', ville: '',
  urgence: 'Dès que possible', details: '', specialite: '', diplome: '', type_mission: '', type_mission_autre: '', remuneration: '',
};

const DELETE_UNDO_DELAY_MS = 5000;
const jour = (date) => new Date(date).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' });

export default function ClubsTab({ user, profile, vue: vueDemandee, onVue, onProfile, showToast, onContact, onOpenProfile, onEditAccount, onAffiche }) {
  // Tant que le script SQL 20 n'a pas été lancé, la base ne connaît ni les missions, ni l'équipe, ni les couleurs
  const pret = 'adresse_page' in (profile || {});
  const vues = pret ? VUES : VUES.filter((v) => ['annonces', 'club'].includes(v.value));
  const vue = vues.some((v) => v.value === vueDemandee) ? vueDemandee : 'annonces';
  const chemin = `/c/${profile?.adresse_page || user.id}`;
  const supabase = createClient();
  const { isActive, loading: subLoading } = useSubscription(user.id);
  const { hidden } = useBlocage();
  const [needs, setNeeds] = useState([]);
  const [myListings, setMyListings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState(null); // id du besoin en cours d'édition, ou null
  const [creatingType, setCreatingType] = useState(null); // type choisi pour une NOUVELLE annonce
  const [geocoding, setGeocoding] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [deletePendingId, setDeletePendingId] = useState(null);
  const [followersCount, setFollowersCount] = useState(0);
  const [followingCount, setFollowingCount] = useState(0);
  const deleteTimerRef = useRef(null);

  const load = async () => {
    setLoading(true);
    const [{ data: miennes, error }, { data: autres }, { count: fwers }, { count: fwing }] = await Promise.all([
      supabase.from('club_needs').select('*').eq('owner_id', user.id).order('created_at', { ascending: false }),
      supabase.from('club_needs').select('*').neq('owner_id', user.id).order('created_at', { ascending: false }).limit(40),
      supabase.from('follows').select('*', { count: 'exact', head: true }).eq('following_id', user.id),
      supabase.from('follows').select('*', { count: 'exact', head: true }).eq('follower_id', user.id),
    ]);
    if (error) { showToast('Erreur de chargement.'); setLoading(false); return; }
    setMyListings(miennes || []);
    setNeeds(autres || []);
    setFollowersCount(fwers || 0);
    setFollowingCount(fwing || 0);

    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  // Annule la suppression programmée si le composant est démonté entre-temps.
  useEffect(() => () => { if (deleteTimerRef.current) clearTimeout(deleteTimerRef.current); }, []);

  // Avertit avant de quitter la page si une annonce est en cours de création/édition.
  useEffect(() => {
    const isEditing = !!creatingType || !!editingId;
    if (!isEditing) return;
    const handler = (e) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [creatingType, editingId]);

  const startCreating = (type) => {
    setForm({ ...emptyForm, besoin_type: type });
    setCreatingType(type);
    setEditingId(null);
  };

  const startEditing = (listing) => {
    setForm({ ...emptyForm, ...listing });
    setEditingId(listing.id);
    setCreatingType(null);
  };

  const cancelForm = () => {
    setCreatingType(null);
    setEditingId(null);
    setForm(emptyForm);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.ville.trim()) { showToast('La ville est obligatoire.'); return; }
    if (form.besoin_type === 'joueur' && !form.poste) { showToast('Choisis le poste recherché.'); return; }

    setGeocoding(true);
    const geo = await geocodeVille(form.ville);
    setGeocoding(false);
    if (!geo) { showToast(`Ville "${form.ville}" non reconnue.`); return; }

    const payload = {
      owner_id: user.id, club: profile.nom, besoin_type: form.besoin_type,
      sport: form.sport, poste: form.poste || null, niveau: form.niveau || null, ville: form.ville,
      urgence: form.urgence, details: form.details,
      specialite: form.specialite, diplome: form.diplome, type_mission: form.type_mission,
      type_mission_autre: form.type_mission === 'Autre' ? (form.type_mission_autre || null) : null,
      remuneration: form.besoin_type === 'joueur' ? (form.remuneration || null) : null,
      latitude: geo.latitude, longitude: geo.longitude,
      nationalites_recherchees: [],
      pied_fort_recherche: null,
      age_min: null,
      age_max: null,
      taille_min_cm: null,
      poids_min_kg: null,
    };

    if (editingId) {
      // Modifier une annonce, c'est aussi confirmer qu'elle est d'actualité
      const dated = 'confirmee_le' in form ? { ...payload, confirmee_le: new Date().toISOString() } : payload;
      const { error } = await supabase.from('club_needs').update(dated).eq('id', editingId);
      if (error) { showToast('Erreur lors de la mise à jour.'); return; }
      showToast('Besoin mis à jour');
    } else {
      const { data: created, error } = await supabase.from('club_needs').insert(payload).select('id').single();
      if (error) { showToast('Erreur lors de la publication.'); return; }
      showToast('Besoin publié');

      // Publication automatique dans le fil d'actualité.
      const typeLabel = BESOIN_TYPES.find((t) => t.value === payload.besoin_type)?.label.toLowerCase() || 'un profil';
      await supabase.from('posts').insert({
        author_id: user.id,
        content: `${profile.nom} recherche ${typeLabel} · ${payload.ville}`,
      });

      if (payload.besoin_type === 'joueur') {
        const { data: matches } = await supabase
          .from('player_listings')
          .select('owner_id')
          .eq('sport', payload.sport)
          .eq('poste', payload.poste);
        const notifRows = (matches || [])
          .filter((m) => m.owner_id !== user.id)
          .map((m) => ({
            user_id: m.owner_id,
            type: 'offre_correspondante',
            title: `Nouvelle offre : ${payload.club}`,
            body: `${payload.poste} · ${payload.niveau || ''} · ${payload.ville}`,
            link_tab: 'recherche',
          }));
        if (notifRows.length > 0) {
          await supabase.from('notifications').insert(notifRows);
        }
        // Et sur le téléphone de ceux qui ont activé les notifications
        const { data: { session } } = await supabase.auth.getSession();
        fetch('/api/notify-annonce', {
          method: 'POST', keepalive: true,
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session?.access_token}` },
          body: JSON.stringify({ needId: created.id }),
        }).catch(() => {});
      }
    }
    cancelForm();
    load();
  };

  const confirmNeed = async (id) => {
    const { error } = await supabase.from('club_needs').update({ confirmee_le: new Date().toISOString() }).eq('id', id);
    if (error) { showToast('Annonce non confirmée. Réessaie.'); return; }
    showToast('Annonce confirmée. Elle reste en ligne.');
    load();
  };

  const handleDelete = async (id) => {
    const { error } = await supabase.from('club_needs').delete().eq('id', id);
    if (error) { showToast('Erreur lors de la suppression.'); return; }
    load();
  };

  // Suppression réversible : la suppression réelle est programmée après un délai
  // pendant lequel on peut annuler (pattern « Annuler l'envoi » de Gmail).
  const requestDelete = (id) => {
    setDeletePendingId(id);
    deleteTimerRef.current = setTimeout(() => {
      handleDelete(id);
      setDeletePendingId(null);
    }, DELETE_UNDO_DELAY_MS);
  };

  const cancelDelete = () => {
    if (deleteTimerRef.current) clearTimeout(deleteTimerRef.current);
    setDeletePendingId(null);
  };

  const renderSpecificFields = (type) => {
    if (type === 'joueur') {
      return (
        <>
          <div className="tv-grid-2" style={{ gap: 18 }}>
            <Field label="Sport"><Select value={form.sport} onChange={(e) => setForm({ ...form, sport: e.target.value, poste: '' })} options={SPORTS} /></Field>
            <Field label="Poste recherché"><Select value={form.poste} onChange={(e) => setForm({ ...form, poste: e.target.value })} options={['', ...(POSTES[form.sport] || [])]} /></Field>
          </div>
          <Field label="Niveau du club"><Select value={form.niveau} onChange={(e) => setForm({ ...form, niveau: e.target.value })} options={NIVEAUX} /></Field>
          <Field label="Rémunération / défraiement (facultatif)" hint="Texte libre, ex. « Défraiement 50€/match », « Logement + indemnités »…">
            <TextInput value={form.remuneration} onChange={(e) => setForm({ ...form, remuneration: e.target.value })} placeholder="ex. Défraiement 50€/match" />
          </Field>
        </>
      );
    }
    if (type === 'sante') {
      return (
        <>
          <Field label="Spécialité recherchée"><Select value={form.specialite} onChange={(e) => setForm({ ...form, specialite: e.target.value })} options={['', ...SPECIALITES_SANTE]} /></Field>
          <Field label="Sport concerné"><Select value={form.sport} onChange={(e) => setForm({ ...form, sport: e.target.value })} options={SPORTS} /></Field>
        </>
      );
    }
    if (type === 'preparateur') {
      return <Field label="Sport concerné"><Select value={form.sport} onChange={(e) => setForm({ ...form, sport: e.target.value })} options={SPORTS} /></Field>;
    }
    if (type === 'entraineur') {
      return (
        <>
          <Field label="Sport"><Select value={form.sport} onChange={(e) => setForm({ ...form, sport: e.target.value })} options={SPORTS} /></Field>
          <Field label="Spécialité recherchée"><Select value={form.specialite} onChange={(e) => setForm({ ...form, specialite: e.target.value })} options={['', ...TYPES_ENTRAINEUR]} /></Field>
          <Field label="Niveau à encadrer"><TextInput value={form.niveau || ''} onChange={(e) => setForm({ ...form, niveau: e.target.value })} placeholder="ex. Seniors Régionale 2, U16…" /></Field>
        </>
      );
    }
    if (type === 'arbitre') {
      return (
        <>
          <Field label="Sport"><Select value={form.sport} onChange={(e) => setForm({ ...form, sport: e.target.value })} options={SPORTS} /></Field>
          <Field label="Niveau d'arbitrage souhaité"><Select value={form.niveau || ''} onChange={(e) => setForm({ ...form, niveau: e.target.value })} options={['', ...NIVEAUX_ARBITRAGE]} /></Field>
        </>
      );
    }
    if (type === 'benevole') {
      return (
        <>
          <Field label="Type de mission"><Select value={form.type_mission} onChange={(e) => setForm({ ...form, type_mission: e.target.value })} options={['', ...TYPES_MISSION_BENEVOLE]} /></Field>
          {form.type_mission === 'Autre' && (
            <Field label="Précise la mission"><TextInput value={form.type_mission_autre} onChange={(e) => setForm({ ...form, type_mission_autre: e.target.value })} placeholder="ex. Animation jeune public, entretien matériel…" /></Field>
          )}
        </>
      );
    }
    return null;
  };

  const renderForm = (type) => (
    <form onSubmit={handleSubmit}>
      {renderSpecificFields(type)}

      <div className="tv-grid-2" style={{ gap: 18 }}>
        <Field label="Ville"><TextInput value={form.ville} onChange={(e) => setForm({ ...form, ville: e.target.value })} placeholder="Annemasse" /></Field>
        <Field label="Urgence"><Select value={form.urgence} onChange={(e) => setForm({ ...form, urgence: e.target.value })} options={URGENCES} /></Field>
      </div>
      <Field label="Détails"><TextArea value={form.details} onChange={(e) => setForm({ ...form, details: e.target.value })} placeholder="Jours d'entraînement, ambiance du club, conditions…" /></Field>
      <div style={{ display: 'flex', gap: 12 }}>
        <PrimaryButton type="submit" disabled={geocoding} style={{ width: 'auto', flex: 1 }}>{geocoding ? 'Localisation…' : (editingId ? 'Enregistrer' : 'Publier ce besoin')}</PrimaryButton>
        <SecondaryButton type="button" onClick={cancelForm}>Annuler</SecondaryButton>
      </div>
    </form>
  );

  const describeNeed = (n) => {
    if (n.besoin_type === 'joueur' || !n.besoin_type) return `${n.poste || ''} · ${n.niveau || ''}`.trim();
    if (n.besoin_type === 'sante') return `${n.specialite || 'Professionnel de santé'} · ${n.sport || ''}`.trim();
    if (n.besoin_type === 'preparateur') return `Préparateur physique · ${n.sport || ''}`.trim();
    if (n.besoin_type === 'entraineur') return `${n.specialite || 'Entraîneur'} ${n.sport || ''} · ${n.niveau || ''}`.trim();
    if (n.besoin_type === 'arbitre') return `Arbitre ${n.sport || ''} · ${n.niveau || ''}`.trim();
    if (n.besoin_type === 'benevole') return n.type_mission === 'Autre' && n.type_mission_autre ? n.type_mission_autre : (n.type_mission || 'Bénévole');
    return '';
  };

  const othersNeeds = needs.filter((n) => isVisibleNeed(n) && !hidden.has(n.owner_id));

  const InfoRow = ({ label, value }) => value ? (
    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14, padding: '10px 0', borderBottom: '1px solid var(--line-soft)' }}>
      <span style={{ color: 'var(--muted)' }}>{label}</span>
      <span style={{ color: 'var(--text)', fontWeight: 600, textAlign: 'right' }}>{value}</span>
    </div>
  ) : null;

  return (
    <div>
      <ProfileHeader
        role="club"
        name={profile?.nom}
        avatar={<AvatarUpload overlay size={124} userId={user.id} currentPath={profile?.avatar_path} showToast={showToast} onUploaded={() => window.location.reload()} />}
        meta={<><span>Club</span>{profile?.adresse && <span>{profile.adresse}</span>}</>}
        actions={(
          <>
            <a href={chemin} target="_blank" rel="noopener noreferrer" className="tv-b tv-b-secondary">{pret ? 'Entrer dans le vestiaire' : 'Voir la page publique'}<Icon name="external" size={14} /></a>
            <button type="button" className="tv-b tv-b-primary" onClick={() => sharePublicLink(chemin, `${profile?.nom || 'Notre club'} sur Turnover`, showToast)}>
              <ShareIcon />{pret ? 'Partager le vestiaire' : 'Partager la page du club'}
            </button>
          </>
        )}
      />

      <StatStrip style={{ marginBottom: 36 }}>
        <Stat label="Annonces" value={myListings.length} />
        <Stat label="Abonnés" value={followersCount} />
        <Stat label="Abonnements" value={followingCount} />
      </StatStrip>

      <nav className="ta-vues" aria-label="Mon espace">
        {vues.map((v) => <button key={v.value} type="button" aria-current={vue === v.value ? 'page' : undefined} onClick={() => onVue(v.value)}>{v.label}</button>)}
      </nav>

      {vue === 'benevoles' && <MissionsClub user={user} profile={profile} showToast={showToast} />}
      {vue === 'equipe' && <EquipeClub user={user} profile={profile} showToast={showToast} onOpenProfile={onOpenProfile} />}

      {vue === 'club' && (
        <>
          {pret && <CouleursClub profile={profile} onSaved={onProfile} showToast={showToast} />}
          <div className="tv-two-col">
          {/* Mes informations club — même principe que la carte du profil joueur */}
      <div className="tv-panel" style={{ marginBottom: 24 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8, flexWrap: 'wrap', gap: 10 }}>
          <h3 className="tv-h3">Mes informations</h3>
          {onEditAccount && <GhostButton onClick={onEditAccount} style={{ fontSize: 13 }}>Modifier</GhostButton>}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10, background: 'var(--bg)', border: '1px solid var(--line)', borderRadius: 8, padding: '12px 14px', marginBottom: 16 }}>
          <Badge tone={isActive ? 'lime' : 'default'}>{isActive ? 'Pro' : 'Gratuit'}</Badge>
          <span style={{ fontSize: 13, color: 'var(--muted)' }}>
            {isActive ? 'Abonnement actif : annonces illimitées et mise en avant.' : 'Compte gratuit : 1 annonce active à la fois.'}
          </span>
        </div>

        <div style={{ marginBottom: 8 }}>
          <InfoRow label="Nom du club" value={profile?.nom} />
          <InfoRow label="Adresse" value={profile?.adresse} />
        </div>
      </div>
          <div style={{ marginBottom: 24 }}><ClubFacilitiesEditor userId={user.id} /></div>
          </div>
      {/* Galerie photos du club, intégrée comme sur le profil joueur */}
      <div style={{ marginBottom: 36 }}>
        <GalleryTab
          userId={user.id}
          ownerName={profile?.nom}
          readOnly={false}
          embedded
          title="Photos du club"
          description="Terrain, vestiaires, club-house… visible par les joueurs que tu contactes. Jusqu'à 20 Mo par fichier."
          showToast={showToast}
        />
      </div>
        </>
      )}

      {vue === 'annonces' && (
        <>
          {pret && <FicheClub profile={{ ...profile, fiche_demandee: user.user_metadata?.fiche }} onSaved={onProfile} showToast={showToast} onOpenProfile={onOpenProfile} />}
          {/* Mes annonces actives, chacune avec son propre Modifier/Supprimer */}
          {myListings.length > 0 && !creatingType && (
            <div style={{ marginBottom: 32 }}>
              <h2 className="tv-h3" style={{ marginBottom: 14 }}>Mes annonces ({myListings.length})</h2>
              <div style={{ display: 'grid', gap: 12 }}>
                {myListings.map((listing) => (
                  deletePendingId === listing.id ? (
                    <div key={listing.id} style={{ background: 'var(--surface)', border: '1.5px solid var(--lime)', borderRadius: 12, padding: 22, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 14 }}>
                      <span style={{ fontSize: 14, color: 'var(--muted)' }}>Annonce supprimée.</span>
                      <button onClick={cancelDelete} style={{ background: 'transparent', border: 'none', color: 'var(--lime)', fontWeight: 600, fontSize: 14, cursor: 'pointer' }}>Annuler</button>
                    </div>
                  ) : editingId === listing.id ? (
                    <div key={listing.id} className="tv-panel">
                      <h3 className="tv-h3" style={{ marginBottom: 20 }}>Modifier — {ROLE_LABELS[listing.besoin_type] || 'Joueur'}</h3>
                      {renderForm(listing.besoin_type)}
                    </div>
                  ) : (
                    <div key={listing.id} className="tv-panel ta-ad" data-status={needStatus(listing)}>
                      <div>
                        <div style={{ fontWeight: 600, fontSize: 18, letterSpacing: '-0.015em', marginBottom: 4 }}>{needTitle(listing)}</div>
                        <div style={{ fontSize: 14, color: 'var(--muted)' }}>{[needSub(listing), listing.ville].filter(Boolean).join(', ')}</div>
                        {listing.remuneration && <div style={{ fontSize: 13, color: 'var(--lime)', marginTop: 4, display: 'flex', alignItems: 'center', gap: 6 }}><Icon name="banknote" size={14} />{listing.remuneration}</div>}
                      </div>
                      <div className="ta-ad-actions">
                        {needStatus(listing) !== 'masquee' && <button className="tv-b tv-b-secondary" onClick={() => onAffiche(listing.id)} aria-label="Créer l’affiche de cette annonce">Affiche</button>}
                        <button className="tv-b tv-b-secondary" onClick={() => startEditing(listing)}>Modifier</button>
                        <button className="tv-b tv-b-secondary" onClick={() => requestDelete(listing.id)}>Supprimer</button>
                      </div>
                      {needStatus(listing) !== 'active' && (
                        <div className="ta-ad-check">
                          <p>
                            <strong>{needStatus(listing) === 'masquee' ? 'Cette annonce est masquée' : 'Toujours d’actualité ?'}</strong>
                            <span>
                              {needStatus(listing) === 'masquee'
                                ? `Les joueurs ne la voient plus depuis le ${jour(hideDate(listing))}, faute de confirmation.`
                                : `Tu l’as publiée le ${jour(listing.created_at)}. Sans réponse, elle sera masquée le ${jour(hideDate(listing))}.`}
                            </span>
                          </p>
                          <button className="tv-b tv-b-primary" onClick={() => confirmNeed(listing.id)}>{needStatus(listing) === 'masquee' ? 'La remettre en ligne' : 'Oui, la garder'}</button>
                        </div>
                      )}
                    </div>
                  )
                ))}
              </div>
            </div>
          )}

          {/* Bouton pour ajouter une nouvelle annonce, ou sélecteur de type si pas encore d'annonce */}
          {!creatingType && !editingId && !(myListings.length >= 1 && !isActive && !subLoading) && (
            <div className="tv-panel" style={{ marginBottom: 36 }}>
              <h3 className="tv-h3" style={{ marginBottom: 20 }}>{myListings.length > 0 ? 'Publier une nouvelle annonce' : 'Tu cherches…'}</h3>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12 }}>
                {BESOIN_TYPES.map((t) => (
                  <button key={t.value} onClick={() => startCreating(t.value)} style={{ background: 'var(--bg)', border: '1px solid var(--line)', borderRadius: 12, padding: '20px 16px', cursor: 'pointer', textAlign: 'left', color: 'var(--text)', transition: 'border-color .15s ease' }}
                    onMouseEnter={(e) => e.currentTarget.style.borderColor = 'var(--lime)'}
                    onMouseLeave={(e) => e.currentTarget.style.borderColor = 'var(--line)'}
                  >
                    <div style={{ color: 'var(--muted)', marginBottom: 12 }}><Icon name={t.icon} size={24} /></div>
                    <div style={{ fontWeight: 600, fontSize: 14 }}>{t.label}</div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Formulaire de création d'une nouvelle annonce */}
          {creatingType && (
            <div className="tv-panel" style={{ marginBottom: 36 }}>
              <h3 className="tv-h3" style={{ marginBottom: 20 }}>Tu cherches {BESOIN_TYPES.find((t) => t.value === creatingType)?.label.toLowerCase()}</h3>
              {renderForm(creatingType)}
            </div>
          )}

          {loading ? (
            <SkeletonList count={3} />
          ) : othersNeeds.length === 0 ? (
            <EmptyState icon="clipboard" title="Aucune autre annonce pour le moment" sub="Les annonces des autres clubs apparaîtront ici." />
          ) : (
            <div style={{ display: 'grid', gap: 12, marginTop: 16 }}>
              <h2 className="tv-h3" style={{ marginBottom: 6 }}>Annonces des autres clubs</h2>
              {othersNeeds.map((n) => (
                <div key={n.id} style={{ background: 'var(--surface)', border: '1px solid var(--line)', borderRadius: 12, padding: 20, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 16, flexWrap: 'wrap' }}>
                  <div>
                    <div style={{ fontWeight: 600, fontSize: 16 }}>{n.club} <span style={{ color: 'var(--muted)', fontWeight: 500 }}>cherche</span> {ROLE_LABELS[n.besoin_type]?.toLowerCase() || 'un joueur'}</div>
                    <div style={{ fontSize: 14, color: 'var(--muted)', marginTop: 4 }}>{describeNeed(n)} · {n.ville}</div>
                    {n.remuneration && <div style={{ fontSize: 14, color: 'var(--lime)', marginTop: 6, display: 'flex', alignItems: 'center', gap: 6 }}><Icon name="banknote" size={14} />{n.remuneration}</div>}
                    {n.details && <div style={{ fontSize: 14, color: 'var(--text-2)', marginTop: 10, maxWidth: 460 }}>{n.details}</div>}
                    <div style={{ marginTop: 12 }}><Badge tone={n.urgence === 'Dès que possible' ? 'urgent' : 'default'}>{n.urgence}</Badge></div>
                  </div>
                  <button className="tv-b tv-b-primary" onClick={() => onContact(n.owner_id, n.club, describeNeed(n))}>Contacter</button>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
