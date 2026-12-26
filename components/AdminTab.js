'use client';

import { useState, useEffect } from 'react';
import { createClient } from '@/lib/supabase-client';
import { PageTitle, PageSubtitle, EmptyState, Badge } from '@/components/ui';
import ConfirmDialog from '@/components/ConfirmDialog';
import { SkeletonList } from '@/components/Skeleton';
import { Icon } from '@/components/icons';
import { prevenir } from '@/lib/prevenir';

const TARGET_LABELS = {
  player_listing: 'Profil joueur', staff_listing: 'Profil staff', club_need: 'Annonce club',
  message: 'Message', profile: 'Profil utilisateur',
};

export default function AdminTab({ showToast }) {
  const supabase = createClient();
  const [reports, setReports] = useState([]);
  const [suspendedProfiles, setSuspendedProfiles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [confirmSuspendId, setConfirmSuspendId] = useState(null);
  const [clubs, setClubs] = useState([]);

  const load = async () => {
    setLoading(true);
    const [{ data: r }, { data: s }, { data: c }] = await Promise.all([
      supabase.from('reports').select('*, reporter:profiles!reports_reporter_id_fkey(nom), target_owner:profiles!reports_target_owner_id_fkey(nom, suspended)').order('created_at', { ascending: false }),
      supabase.from('profiles').select('*').eq('suspended', true),
      supabase.from('profiles').select('*').eq('role', 'club').order('nom'),
    ]);
    setReports(r || []);
    setSuspendedProfiles(s || []);
    setClubs(c || []);
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  // Regroupe les signalements par cible (target_owner_id + target_type + target_id)
  const grouped = {};
  for (const r of reports) {
    const key = `${r.target_type}:${r.target_id}`;
    if (!grouped[key]) grouped[key] = { ...r, reports: [] };
    grouped[key].reports.push(r);
  }
  const groupedList = Object.values(grouped).sort((a, b) => b.reports.length - a.reports.length);

  const handleReactivate = async (profileId) => {
    const { error } = await supabase.from('profiles').update({ suspended: false }).eq('id', profileId);
    if (error) { showToast('Erreur lors de la réactivation.'); return; }
    showToast('Compte réactivé.');
    load();
  };

  const handleSuspend = async (profileId) => {
    const { error } = await supabase.from('profiles').update({ suspended: true }).eq('id', profileId);
    if (error) { showToast('Erreur lors de la suspension.'); return; }
    showToast('Compte suspendu.');
    load();
  };

  const toggleVerified = async (clubId, current) => {
    const { error } = await supabase.from('profiles').update({ verified: !current }).eq('id', clubId);
    if (error) { showToast('Erreur.'); return; }
    showToast(!current ? 'Club vérifié' : 'Vérification retirée.');
    prevenir(supabase);
    load();
  };

  const handleDismiss = async (reportIds) => {
    const { error } = await supabase.from('reports').delete().in('id', reportIds);
    if (error) { showToast('Erreur lors du rejet.'); return; }
    showToast('Signalement(s) rejeté(s).');
    load();
  };

  return (
    <div>
      <PageTitle>Administration</PageTitle>
      <PageSubtitle>Signalements reçus et comptes suspendus.</PageSubtitle>

      <div style={{ marginBottom: 36 }}>
        <h2 style={{ fontSize: 16, color: 'var(--text)', marginBottom: 14, fontWeight: 600 }}>
          Clubs — vérification ({clubs.length})
        </h2>
        <div style={{ display: 'grid', gap: 8 }}>
          {clubs.map((c) => (
            <div key={c.id} style={{ background: 'var(--surface)', border: '1px solid var(--line)', borderRadius: 8, padding: '12px 16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: 14, display: 'flex', alignItems: 'center', gap: 8 }}>
                <span>
                  {c.nom}
                  <span style={{ display: 'block', fontSize: 13, color: 'var(--muted)' }}>
                    {c.adresse}{c.siren && <>{c.adresse && ', '}<a href={`https://annuaire-entreprises.data.gouv.fr/entreprise/${c.siren}`} target="_blank" rel="noopener noreferrer" style={{ textDecoration: 'underline', textUnderlineOffset: 3 }}>fiche officielle {c.siren}</a></>}
                  </span>
                </span>
                {c.verified && <Icon name="check" size={14} strokeWidth={2.5} title="Vérifié" style={{ color: 'var(--lime)' }} />}
              </span>
              <button
                onClick={() => toggleVerified(c.id, c.verified)}
                style={{ background: c.verified ? 'transparent' : 'var(--lime)', border: c.verified ? '1px solid var(--line)' : 'none', color: c.verified ? 'var(--muted)' : 'var(--bg)', padding: '7px 14px', borderRadius: 8, fontWeight: 600, fontSize: 13, cursor: 'pointer' }}
              >
                {c.verified ? 'Retirer la vérification' : 'Vérifier ce club'}
              </button>
            </div>
          ))}
        </div>
      </div>

      {suspendedProfiles.length > 0 && (
        <div style={{ marginBottom: 36 }}>
          <h2 style={{ fontSize: 14, color: 'var(--danger)', marginBottom: 14, fontWeight: 600 }}>
            Comptes suspendus ({suspendedProfiles.length})
          </h2>
          <div style={{ display: 'grid', gap: 10 }}>
            {suspendedProfiles.map((p) => (
              <div key={p.id} style={{ background: 'rgba(255,107,107,0.06)', border: '1.5px solid var(--danger)', borderRadius: 12, padding: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
                <div>
                  <div style={{ fontWeight: 600 }}>{p.nom}</div>
                  <div style={{ fontSize: 13, color: 'var(--muted)' }}>{p.role}</div>
                </div>
                <button className="tv-b tv-b-primary" onClick={() => handleReactivate(p.id)}>Réactiver le compte</button>
              </div>
            ))}
          </div>
        </div>
      )}

      {loading ? (
        <SkeletonList count={4} />
      ) : groupedList.length === 0 ? (
        <EmptyState icon="shield" title="Aucun signalement" sub="Tout est calme pour l'instant." />
      ) : (
        <div>
          <h2 style={{ fontSize: 16, color: 'var(--text)', marginBottom: 14, fontWeight: 600 }}>
            Signalements groupés par cible ({groupedList.length})
          </h2>
          <div style={{ display: 'grid', gap: 12 }}>
            {groupedList.map((g) => (
              <div key={`${g.target_type}:${g.target_id}`} style={{ background: 'var(--surface)', border: '1px solid var(--line)', borderRadius: 12, padding: 18 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 12, marginBottom: 12 }}>
                  <div>
                    <div style={{ fontWeight: 600, fontSize: 14 }}>{TARGET_LABELS[g.target_type]} — {g.target_owner?.nom}</div>
                    <div style={{ fontSize: 13, color: 'var(--muted)', marginTop: 2 }}>
                      {g.reports.length} signalement{g.reports.length > 1 ? 's' : ''}
                      {g.target_owner?.suspended && <span style={{ marginLeft: 8 }}><Badge tone="urgent">Compte suspendu</Badge></span>}
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    {!g.target_owner?.suspended && (
                      <button onClick={() => setConfirmSuspendId(g.target_owner_id)} style={{ background: 'var(--danger)', color: 'var(--on-lime)', border: 'none', padding: '8px 14px', borderRadius: 8, fontWeight: 600, fontSize: 13, cursor: 'pointer' }}>
                        Suspendre ce compte
                      </button>
                    )}
                    <button className="tv-b tv-b-secondary" onClick={() => handleDismiss(g.reports.map((r) => r.id))}>Rejeter ces signalements</button>
                  </div>
                </div>
                <div style={{ display: 'grid', gap: 8 }}>
                  {g.reports.map((r) => (
                    <div key={r.id} style={{ fontSize: 13, color: 'var(--text-2)', background: 'var(--bg)', borderRadius: 8, padding: '8px 12px' }}>
                      <span style={{ color: 'var(--muted)' }}>Signalé par {r.reporter?.nom} :</span> {r.reason || <em>aucune raison donnée</em>}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <ConfirmDialog
        open={!!confirmSuspendId}
        title="Suspendre ce compte ?"
        message="Le compte ne pourra plus se connecter ni utiliser la messagerie tant qu'il n'est pas réactivé."
        confirmLabel="Suspendre"
        onConfirm={() => { const id = confirmSuspendId; setConfirmSuspendId(null); handleSuspend(id); }}
        onCancel={() => setConfirmSuspendId(null)}
      />
    </div>
  );
}
