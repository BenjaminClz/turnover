'use client';

import { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase-client';
import { avatarUrl } from '@/components/AvatarUpload';
import { ToggleSwitch } from '@/components/ui';
import Maillot from '@/components/Maillot';
import { jour, creneau } from '@/lib/dates';

const initiale = (nom) => (nom || '?').trim().charAt(0).toUpperCase();

// Dans « Mon profil » : les clubs qui m'ont regardé, mon équipe, les clubs où je veux jouer
export default function MonClub({ user, profile, listing, onListing, showToast, onOpenProfile, onNavigate }) {
  const supabase = createClient();
  const [d, setD] = useState(null);

  useEffect(() => {
    let actif = true;
    Promise.all([
      supabase.rpc('mes_vues'),
      supabase.from('equipe').select('club, statut, fonction, numero, visible, fiche:profiles!equipe_club_fkey(id, nom, avatar_path, adresse_page, couleur1, couleur2, motif)').eq('membre', user.id),
      supabase.from('interets').select('siren, nom, ville').eq('membre', user.id).order('cree_le', { ascending: false }),
      supabase.from('missions_inscrits').select('id, mission:missions(id, titre, debut, fin, lieu, club:profiles!missions_club_fkey(nom))').eq('membre', user.id),
    ]).then(([vues, equipes, interets, inscriptions]) => {
      const missions = (inscriptions.data || []).map((i) => i.mission).filter((m) => m && new Date(m.fin || m.debut) > new Date()).sort((a, b) => new Date(a.debut) - new Date(b.debut));
      if (actif) setD({ missions, clubs: vues.data?.[0]?.clubs || [], visites: vues.data?.[0]?.visites || 0, equipes: (equipes.data || []).filter((e) => e.fiche), interets: interets.data || [] });
    });
    return () => { actif = false; };
  }, [user.id]);
  if (!d) return null;

  const majEquipe = async (club, champs) => {
    setD((x) => ({ ...x, equipes: x.equipes.map((e) => (e.club === club ? { ...e, ...champs } : e)) }));
    const { error } = await supabase.from('equipe').update(champs).eq('club', club).eq('membre', user.id);
    if (error) showToast('Le réglage n’a pas été enregistré. Réessaie.');
  };
  const quitter = async (e) => {
    const { error } = await supabase.from('equipe').delete().eq('club', e.club).eq('membre', user.id);
    if (error) { showToast('Réessaie dans un instant.'); return; }
    setD((x) => ({ ...x, equipes: x.equipes.filter((y) => y.club !== e.club) }));
    showToast(e.statut === 'demande' ? 'Demande retirée' : `Tu n’es plus dans l’équipe de ${e.fiche.nom}`);
  };
  const oublierClub = async (i) => {
    const { error } = await supabase.from('interets').delete().eq('siren', i.siren).eq('membre', user.id);
    if (!error) setD((x) => ({ ...x, interets: x.interets.filter((y) => y.siren !== i.siren) }));
  };
  const changerDiscret = async () => {
    const discret = !listing.discret;
    const { error } = await supabase.from('player_listings').update({ discret }).eq('id', listing.id);
    if (error) { showToast('Le réglage n’a pas été enregistré. Réessaie.'); return; }
    // La publication automatique « est maintenant disponible » dirait tout au club : on la retire
    if (discret) await supabase.from('posts').delete().eq('author_id', user.id).like('content', '% est maintenant disponible%');
    onListing({ ...listing, discret });
    showToast(discret ? 'Mode discret activé' : 'Mode discret coupé');
  };

  const membre = d.equipes.some((e) => e.statut === 'membre');
  return (
    <section className="ta-monclub">
      {d.visites > 0 && (
        <div>
          <h2 className="tv-h3">{d.clubs.length > 1 ? `${d.clubs.length} clubs ont vu ton profil` : d.clubs.length === 1 ? 'Un club a vu ton profil' : `${d.visites} ${d.visites > 1 ? 'visites' : 'visite'} sur ton profil`}</h2>
          <p>Ces 30 derniers jours{d.clubs.length > 0 && d.visites > d.clubs.length ? `, sur ${d.visites} visites` : ''}.</p>
          {d.clubs.length > 0 && (
            <ul className="ta-people" style={{ marginTop: 14 }}>
              {d.clubs.slice(0, 5).map((c) => {
                const url = avatarUrl(supabase, c.avatar_path);
                return <li key={c.id}>{url ? <img src={url} alt="" /> : <span aria-hidden="true">{initiale(c.nom)}</span>}<div><button type="button" className="ta-nom" onClick={() => onOpenProfile(c.id)}>{c.nom}</button><small>Le {jour(`${c.dernier}T12:00:00Z`)}</small></div><button type="button" className="tv-b tv-b-secondary" onClick={() => onOpenProfile(c.id)}>Voir le club</button></li>;
              })}
            </ul>
          )}
        </div>
      )}

      <div>
        <h2 className="tv-h3">Mon équipe</h2>
        {d.equipes.length === 0 && <p>Tu joues ou tu aides déjà dans un club{'\u00a0'}? Ouvre son profil et demande à rejoindre l’équipe{'\u00a0'}: ton maillot sera accroché dans son vestiaire. <button type="button" className="ta-textlink" onClick={() => onNavigate('recherche')}>Chercher mon club</button></p>}
        {d.equipes.map((e) => (
          <div key={e.club} className="ta-monequipe">
            <Maillot club={e.fiche} nom={profile.nom.split(' ')[0]} numero={e.numero || ''} />
            <div>
              <button type="button" className="ta-nom" onClick={() => onOpenProfile(e.club)}>{e.fiche.nom}</button>
              <small>{e.statut === 'demande' ? 'Demande envoyée, le club doit l’accepter' : [e.fonction, e.numero && `numéro ${e.numero}`].filter(Boolean).join(', ') || 'Dans l’équipe'}</small>
              <div>
                {e.statut === 'membre' && <label><ToggleSwitch type="button" checked={e.visible} onChange={() => majEquipe(e.club, { visible: !e.visible })} aria-label="Montrer mon maillot dans le vestiaire" />Montrer mon maillot dans le vestiaire</label>}
                <button type="button" className="ta-textlink" onClick={() => quitter(e)}>{e.statut === 'demande' ? 'Retirer ma demande' : 'Quitter l’équipe'}</button>
              </div>
            </div>
          </div>
        ))}
        {listing && (membre || listing.discret) && (
          <div className="ta-setting">
            <div><strong>Chercher un club discrètement</strong><span>Ton club actuel et ses membres ne voient plus ton annonce, et ta page publique est coupée. Les autres clubs te trouvent toujours.</span></div>
            <ToggleSwitch type="button" checked={listing.discret === true} onChange={changerDiscret} aria-label="Chercher un club discrètement" />
          </div>
        )}
      </div>

      {d.missions.length > 0 && (
        <div>
          <h2 className="tv-h3">{d.missions.length > 1 ? 'Tes prochaines missions' : 'Ta prochaine mission'}</h2>
          <ul className="ta-people" style={{ marginTop: 14 }}>
            {d.missions.slice(0, 4).map((m) => <li key={m.id}><div><b>{m.titre}</b><small>{creneau(m)}, {m.club?.nom}</small></div><a className="tv-b tv-b-secondary" href={`/m/${m.id}`}>Voir</a></li>)}
          </ul>
        </div>
      )}

      {d.interets.length > 0 && (
        <div>
          <h2 className="tv-h3">Les clubs où tu veux jouer</h2>
          <p>Tu seras prévenu dès qu’ils arrivent sur Turnover.</p>
          <ul className="ta-people" style={{ marginTop: 14 }}>
            {d.interets.map((i) => <li key={i.siren}><div><b>{i.nom}</b><small>{i.ville}</small></div><button type="button" className="ta-textlink" onClick={() => oublierClub(i)}>Retirer</button></li>)}
          </ul>
        </div>
      )}
    </section>
  );
}
