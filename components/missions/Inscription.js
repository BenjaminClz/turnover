'use client';

import { useEffect, useState } from 'react';
import Niche from '@/components/vestiaire/Niche';
import { lireNom, garderNom } from '@/lib/mon-nom';
import { estConnecte } from '@/lib/interets';
import { telechargerAgenda } from '@/lib/dates';
import { sharePublicLink } from '@/lib/share';
import { useSaisiePrecoce } from '@/lib/saisie';

const cle = (id) => `tv-mission-${id}`;
const lire = (id) => { try { return JSON.parse(localStorage.getItem(cle(id))); } catch { return null; } };
const garder = (id, v) => { try { if (v) localStorage.setItem(cle(id), JSON.stringify(v)); else localStorage.removeItem(cle(id)); } catch { /* navigation privée */ } };

async function jeton() {
  if (!estConnecte()) return null;
  const { createClient } = await import('@/lib/supabase-client');
  return (await createClient().auth.getSession()).data.session?.access_token || null;
}

// mission : { id, titre, debut, fin, lieu, details, url, chemin, quand, reste }, club : couleurs et nom
export default function Inscription({ mission, club, children }) {
  const [prenom, setPrenom] = useState('');
  const [tel, setTel] = useState('');
  const [connecte, setConnecte] = useState(false);
  const [inscrit, setInscrit] = useState(null); // { prenom, inscription } une fois la place prise
  const [envoi, setEnvoi] = useState(false);
  const [message, setMessage] = useState('');
  const [reste, setReste] = useState(mission.reste);

  const formRef = useSaisiePrecoce((v) => { if (v.prenom) setPrenom(v.prenom); if (v.tel) setTel(v.tel); });
  useEffect(() => { setPrenom((p) => p || lireNom()); setInscrit(lire(mission.id)); setConnecte(estConnecte()); }, [mission.id]);

  const appeler = async (method, corps) => {
    const t = await jeton();
    const res = await fetch('/api/missions', { method, headers: { 'Content-Type': 'application/json', ...(t && { Authorization: `Bearer ${t}` }) }, body: JSON.stringify(corps) });
    const r = await res.json().catch(() => ({}));
    if (!res.ok) throw Object.assign(new Error(r.error || 'La connexion a été coupée. Réessaie.'), { statut: res.status });
    return r;
  };

  const venir = async (e) => {
    e.preventDefault();
    setEnvoi(true); setMessage('');
    try {
      const r = await appeler('POST', { mission: mission.id, prenom, telephone: tel });
      garderNom(prenom);
      const moi = { prenom: prenom.trim(), inscription: r.inscription || null };
      garder(mission.id, moi); setInscrit(moi);
      setReste(r.reste);
    } catch (err) {
      setMessage(err.message);
      if (err.statut === 409) setReste(0);
    }
    setEnvoi(false);
  };

  const annuler = async () => {
    setEnvoi(true); setMessage('');
    try {
      const r = await appeler('DELETE', { inscription: inscrit.inscription });
      garder(mission.id, null); setInscrit(null); setReste((n) => r.reste ?? n);
      setMessage('C’est annulé, le club est prévenu.');
    } catch (err) { setMessage(err.message); }
    setEnvoi(false);
  };

  const etat = inscrit ? 'inscrit' : reste > 0 ? 'libre' : 'complet';
  return (
    <div className="tb">
      <Niche className="tb-niche" club={club} chasuble nom={inscrit?.prenom || prenom || 'Ton prénom'} numero="BÉNÉVOLE" />
      <div className="tb-texte">
        {children}
        <div className="tb-action" aria-live="polite">
          {etat === 'inscrit' && (
            <>
              <h2>C’est noté{inscrit.prenom ? `, ${inscrit.prenom}` : ''}. Merci !</h2>
              <p>{club.nom} est prévenu et compte sur toi.</p>
              <div className="tb-boutons">
                <button type="button" className="tv-b tv-b-primary tv-b-lg" onClick={() => telechargerAgenda({ ...mission, titre: `${mission.titre}, ${club.nom}` })}>Ajouter à mon agenda</button>
                <button type="button" className="tv-b tv-b-secondary tv-b-lg" onClick={() => sharePublicLink(mission.chemin, mission.titre, setMessage)}>{reste > 0 ? 'Amener quelqu’un' : 'Partager'}</button>
              </div>
              {inscrit.inscription && <button type="button" className="tb-lien" onClick={annuler} disabled={envoi}>{envoi ? 'Un instant…' : 'Je ne peux plus venir'}</button>}
            </>
          )}
          {etat === 'libre' && (
            <>
              <h2>Il manque {reste > 1 ? `${reste} personnes` : '1 personne'}</h2>
              <form ref={formRef} onSubmit={venir}>
                <label>Ton prénom<input name="prenom" className="tv-input" value={prenom} onChange={(e) => setPrenom(e.target.value)} maxLength={40} autoComplete="given-name" required /></label>
                {!connecte && <label>Ton téléphone<input name="tel" className="tv-input" type="tel" inputMode="tel" value={tel} onChange={(e) => setTel(e.target.value)} autoComplete="tel" placeholder="06 12 34 56 78" required /></label>}
                <button className="tv-b tv-b-primary ts-b-xl" disabled={envoi}>{envoi ? 'Un instant…' : 'Je viens aider'}</button>
              </form>
              {!connecte && <p className="tb-note">Pas besoin de compte. Seul le club voit ton numéro, et il est effacé un mois après.</p>}
            </>
          )}
          {etat === 'complet' && <><h2>L’équipe est au complet</h2><p>Merci d’avoir voulu aider. {club.nom} a sûrement d’autres rendez-vous à venir.</p><a href={`${club.chemin}#benevoles`} className="tv-b tv-b-secondary tv-b-lg">Voir le vestiaire</a></>}
          {message && <p className="tb-message" role="alert">{message}</p>}
        </div>
      </div>
    </div>
  );
}
