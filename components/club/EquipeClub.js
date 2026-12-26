'use client';

import { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase-client';
import { avatarUrl } from '@/components/AvatarUpload';
import QrCode from '@/components/QrCode';
import ConfirmDialog from '@/components/ConfirmDialog';
import { SkeletonList } from '@/components/Skeleton';
import { ROLE_LABELS } from '@/lib/constants';
import { prevenir } from '@/lib/prevenir';
import { SITE_URL } from '@/lib/site';

const initiale = (nom) => (nom || '?').trim().charAt(0).toUpperCase();

export default function EquipeClub({ user, profile, showToast, onOpenProfile }) {
  const supabase = createClient();
  const [equipe, setEquipe] = useState(null);
  const [code, setCode] = useState('');
  const [dialogue, setDialogue] = useState(null); // { type: 'lien' } ou { type: 'membre', m }

  const charger = async () => {
    const { data, error } = await supabase.from('equipe').select('membre, statut, fonction, numero, visible, cree_le, personne:profiles!equipe_membre_fkey(id, nom, role, avatar_path)').eq('club', user.id).order('cree_le');
    if (error) showToast('L’équipe n’a pas pu être chargée.');
    setEquipe((data || []).filter((m) => m.personne));
  };
  useEffect(() => {
    charger();
    supabase.rpc('mon_invitation', { nouvelle: false }).then(({ data }) => setCode(data || ''));
  }, []);

  const lien = `${SITE_URL}/rejoindre/${code}`;
  const inviter = async () => {
    const texte = `${profile.nom} t’attend dans son vestiaire sur Turnover. Prends ton maillot\u00a0: ${lien}`;
    if (navigator.share && window.matchMedia('(pointer: coarse)').matches) { try { await navigator.share({ text: texte }); return; } catch (err) { if (err?.name === 'AbortError') return; } }
    try { await navigator.clipboard.writeText(texte); showToast('Message copié\u00a0: colle-le dans le groupe de l’équipe.'); } catch { showToast('La copie n’a pas fonctionné.'); }
  };
  const nouveauLien = async () => {
    setDialogue(null);
    const { data, error } = await supabase.rpc('mon_invitation', { nouvelle: true });
    if (error || !data) { showToast('Le lien n’a pas changé. Réessaie.'); return; }
    setCode(data); showToast('Nouveau lien prêt. L’ancien ne marche plus.');
  };

  const modifier = async (m, champs) => {
    const { error } = await supabase.from('equipe').update(champs).eq('club', user.id).eq('membre', m.membre);
    if (error) { showToast('La modification n’a pas été enregistrée. Réessaie.'); return false; }
    setEquipe((l) => l.map((x) => (x.membre === m.membre ? { ...x, ...champs } : x)));
    return true;
  };
  const accepter = async (m) => { if (await modifier(m, { statut: 'membre' })) { showToast(`${m.personne.nom} est dans l’équipe`); prevenir(supabase); } };
  const retirer = async (m) => {
    setDialogue(null);
    const { error } = await supabase.from('equipe').delete().eq('club', user.id).eq('membre', m.membre);
    if (error) { showToast('Réessaie dans un instant.'); return; }
    setEquipe((l) => l.filter((x) => x.membre !== m.membre));
  };

  if (!equipe) return <SkeletonList count={3} />;
  const demandes = equipe.filter((m) => m.statut === 'demande'), membres = equipe.filter((m) => m.statut === 'membre');
  const Qui = ({ p, children }) => {
    const url = avatarUrl(supabase, p.avatar_path);
    return (
      <>
        {url ? <img src={url} alt="" /> : <span aria-hidden="true">{initiale(p.nom)}</span>}
        <div><button type="button" className="ta-nom" onClick={() => onOpenProfile(p.id)}>{p.nom}</button><small>{ROLE_LABELS[p.role]}</small></div>
        {children}
      </>
    );
  };

  return (
    <div className="ta-vue">
      <h2 className="tv-page-title">L’équipe</h2>
      <p className="ta-lead">Chaque membre a son maillot dans ton vestiaire. Un joueur qui visite ta page voit tout de suite à qui il aura affaire.</p>

      {code && (
        <section className="ta-invitation">
          <QrCode texte={lien} />
          <div>
            <h3 className="tv-h3">Invite tout le monde d’un coup</h3>
            <p>Envoie le lien dans le groupe de l’équipe, ou montre le QR code au club-house. Celui qui l’ouvre rejoint le vestiaire.</p>
            <p className="ta-lien">{lien.replace('https://www.', '')}</p>
            <div className="ta-ad-actions">
              <button type="button" className="tv-b tv-b-primary" onClick={inviter}>Envoyer au groupe</button>
              <button type="button" className="tv-b tv-b-secondary" onClick={() => setDialogue({ type: 'lien' })}>Changer le lien</button>
            </div>
          </div>
        </section>
      )}

      {demandes.length > 0 && (
        <>
          <h3 className="tv-h3" style={{ marginTop: 44 }}>{demandes.length > 1 ? `${demandes.length} personnes veulent` : 'Une personne veut'} rejoindre l’équipe</h3>
          <ul className="ta-people" style={{ marginTop: 14 }}>
            {demandes.map((m) => (
              <li key={m.membre}><Qui p={m.personne}>
                <button type="button" className="tv-b tv-b-primary" onClick={() => accepter(m)}>Accepter</button>
                <button type="button" className="tv-b tv-b-secondary" onClick={() => retirer(m)}>Refuser</button>
              </Qui></li>
            ))}
          </ul>
        </>
      )}

      <h3 className="tv-h3" style={{ marginTop: 44 }}>{membres.length > 0 ? `${membres.length} dans l’équipe` : 'Personne pour l’instant'}</h3>
      {membres.length === 0 ? <p className="ta-none" style={{ marginTop: 14 }}>Le premier membre arrive avec le premier lien envoyé.</p> : (
        <ul className="ta-people ta-membres" style={{ marginTop: 14 }}>
          {membres.map((m) => (
            <li key={m.membre}><Qui p={m.personne}>
              <label>N°<input className="tv-input" type="number" inputMode="numeric" min={1} max={99} defaultValue={m.numero ?? ''} onBlur={(e) => { const v = parseInt(e.target.value, 10); const n = v >= 1 && v <= 99 ? v : null; e.target.value = n ?? ''; if (n !== (m.numero ?? null)) modifier(m, { numero: n }); }} /></label>
              <label>Rôle<input className="tv-input" defaultValue={m.fonction || ''} maxLength={40} placeholder="Capitaine…" onBlur={(e) => { const v = e.target.value.trim() || null; if (v !== (m.fonction || null)) modifier(m, { fonction: v }); }} /></label>
              <button type="button" className="ta-textlink" onClick={() => setDialogue({ type: 'membre', m })}>Retirer</button>
            </Qui></li>
          ))}
        </ul>
      )}

      <ConfirmDialog open={dialogue?.type === 'lien'} title="Changer le lien d’invitation&nbsp;?" message="L’ancien lien et l’ancien QR code ne marcheront plus. Les membres déjà là restent dans l’équipe." confirmLabel="Changer le lien" onConfirm={nouveauLien} onCancel={() => setDialogue(null)} />
      <ConfirmDialog open={dialogue?.type === 'membre'} title={`Retirer ${dialogue?.m?.personne.nom} de l’équipe\u00a0?`} message="Son maillot disparaît du vestiaire. Son compte et vos messages ne changent pas." confirmLabel="Retirer" onConfirm={() => retirer(dialogue.m)} onCancel={() => setDialogue(null)} />
    </div>
  );
}
