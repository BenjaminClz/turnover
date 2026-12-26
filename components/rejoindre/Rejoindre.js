'use client';

import { useEffect, useState } from 'react';
import Niche from '@/components/vestiaire/Niche';
import { lireNom, garderNom } from '@/lib/mon-nom';
import { estConnecte } from '@/lib/interets';
import { ROLE_LABELS } from '@/lib/constants';

// Invitation d'un club : on prend son maillot
export default function Rejoindre({ club, code }) {
  const [nom, setNom] = useState('');
  const [moi, setMoi] = useState(undefined); // undefined : on cherche, null : pas connecté, sinon { id, nom, role }
  const [etat, setEtat] = useState('libre'); // libre, envoi, fait, erreur
  const [message, setMessage] = useState('');

  useEffect(() => {
    setNom(lireNom());
    if (!estConnecte()) { setMoi(null); return; }
    (async () => {
      const { createClient } = await import('@/lib/supabase-client');
      const supabase = createClient();
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) { setMoi(null); return; }
      const [{ data: p }, { data: deja }] = await Promise.all([
        supabase.from('profiles').select('id, nom, role').eq('id', session.user.id).maybeSingle(),
        supabase.from('equipe').select('statut').eq('club', club.id).eq('membre', session.user.id).maybeSingle(),
      ]);
      setMoi(p || null);
      if (p?.role !== 'club' && p?.nom) setNom(p.nom.split(' ')[0]);
      if (deja?.statut === 'membre') setEtat('fait');
    })().catch(() => setMoi(null));
  }, [club.id]);

  const prendre = async () => {
    setEtat('envoi'); setMessage('');
    const [{ createClient }, { prevenir }] = await Promise.all([import('@/lib/supabase-client'), import('@/lib/prevenir')]);
    const supabase = createClient();
    const { error } = await supabase.rpc('rejoindre_club', { p_code: code });
    if (error) { setEtat('libre'); setMessage(/expirée|impossible/i.test(error.message) ? `${error.message}. Demande un nouveau lien au club.` : 'La connexion a été coupée. Réessaie.'); return; }
    prevenir(supabase);
    setEtat('fait');
  };

  return (
    <div className="tb">
      <Niche className="tb-niche" club={club} nom={nom || 'Ton prénom'} label={`Maillot de ${club.nom}`} />
      <div className="tb-texte">
        <h1 className="ts-h1">{etat === 'fait' ? 'Tu es dans l’équipe' : <>{club.nom} t’attend dans son vestiaire</>}</h1>
        <p className="ts-lead" style={{ marginTop: 20, maxWidth: '42ch' }}>
          {etat === 'fait' ? `Ton maillot est accroché dans le vestiaire de ${club.nom}. Le club te donnera ton numéro.`
            : club.membres > 1 ? `${club.membres} membres y ont déjà leur maillot. Prends le tien.` : 'Prends ton maillot parmi les premiers.'}
        </p>
        <div className="tb-action" aria-live="polite">
          {etat === 'fait' ? (
            <div className="tb-boutons" style={{ marginTop: 0 }}>
              <a href={club.chemin} className="tv-b tv-b-primary tv-b-lg">Voir le vestiaire</a>
              <a href="/app" className="tv-b tv-b-secondary tv-b-lg">Ouvrir Turnover</a>
            </div>
          ) : moi === null ? (
            <>
              <form action="/inscription" onSubmit={() => garderNom(nom)}>
                <input type="hidden" name="rejoindre" value={code} />
                <label>Ton prénom<input className="tv-input" value={nom} onChange={(e) => setNom(e.target.value)} maxLength={14} autoComplete="given-name" /></label>
                <button className="tv-b tv-b-primary ts-b-xl">Prendre mon maillot</button>
              </form>
              <p className="tb-note">On te demandera ton e-mail pour créer ton compte. C’est gratuit pour les joueurs, le staff et les bénévoles.</p>
              <a className="tb-lien" style={{ display: 'inline-block' }} href={`/connexion?suite=/rejoindre/${code}`}>J’ai déjà un compte</a>
            </>
          ) : moi?.role === 'club' ? (
            <p>Tu es connecté avec le compte de {moi.nom}. Cette invitation s’adresse aux joueurs, au staff et aux bénévoles.</p>
          ) : (
            <>
              {moi && <p style={{ marginBottom: 16 }}>Connecté en tant que {moi.nom}, {ROLE_LABELS[moi.role]?.toLowerCase()}.</p>}
              <button type="button" className="tv-b tv-b-primary ts-b-xl" style={{ marginTop: 0 }} disabled={!moi || etat === 'envoi'} onClick={prendre}>{etat === 'envoi' ? 'Un instant…' : 'Prendre mon maillot'}</button>
            </>
          )}
          {message && <p className="tb-message" role="alert">{message}</p>}
        </div>
      </div>
    </div>
  );
}
