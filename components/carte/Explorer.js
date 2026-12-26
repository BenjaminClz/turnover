'use client';

import { useEffect, useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import { reunir, autourDe, deVille } from '@/lib/clubs';
import { VilleAutocomplete } from '@/components/VilleAutocomplete';
import VeuxJouer from '@/components/carte/VeuxJouer';

const Carte = dynamic(() => import('@/components/carte/Carte'), { ssr: false });
const RAYONS = [15, 30, 60];
const pluriel = (n, un, plusieurs) => `${n} ${n > 1 ? plusieurs : un}`;

function Etat({ club }) {
  if (club.statut === 2) return <p className="tc-cherche">Cherche {club.annonces.slice(0, 2).join(', ')}{club.annonces.length > 2 ? '…' : ''}</p>;
  if (club.attendu > 0) return <p>{pluriel(club.attendu, 'personne veut y jouer', 'personnes veulent y jouer')}</p>;
  return null;
}

function Action({ club, principal }) {
  if (club.page) return <a href={club.page} className={`tv-b ${principal || club.statut === 2 ? 'tv-b-primary' : 'tv-b-secondary'}`}>Entrer au vestiaire</a>;
  return <VeuxJouer club={club} className={`tv-b ${principal ? 'tv-b-primary' : 'tv-b-secondary'}`} />;
}

// Carte + recherche. `depart` : lieu affiché à l'ouverture. `dep` : page d'un département.
export default function Explorer({ titre, membres, interets, dep, depart, children }) {
  const [annuaire, setAnnuaire] = useState(null);
  const [ici, setIci] = useState(null);
  const [vers, setVers] = useState(null);
  const [rayon, setRayon] = useState(30);
  const [choisi, setChoisi] = useState(null);
  const [geo, setGeo] = useState('libre');

  useEffect(() => { fetch('/data/clubs.json').then((r) => r.json()).then((d) => setAnnuaire(d.clubs || [])).catch(() => setAnnuaire([])); }, []);
  const points = useMemo(() => (annuaire ? reunir(annuaire, membres, interets) : []), [annuaire, membres, interets]);
  const proches = useMemo(() => (ici ? autourDe(points, ici.lat, ici.lon) : []), [points, ici]);
  const dansLeRayon = proches.filter((c) => c.distance <= rayon);

  const aller = (nom, lat, lon) => {
    setIci({ nom, lat, lon }); setChoisi(null);
    setVers({ lat, lon, d: 0.19 });
    const u = new URL(window.location.href); u.search = new URLSearchParams({ ville: nom, lat: lat.toFixed(3), lon: lon.toFixed(3) }); window.history.replaceState(null, '', u);
  };
  // Lien partagé : /clubs?ville=Annecy&lat=…&lon=…
  useEffect(() => {
    const q = new URLSearchParams(window.location.search), lat = parseFloat(q.get('lat')), lon = parseFloat(q.get('lon'));
    if (q.get('ville') && lat && lon) aller(q.get('ville').slice(0, 60), lat, lon);
  }, []);

  const localiser = () => {
    setGeo('attente');
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => { setGeo('libre'); aller('toi', coords.latitude, coords.longitude); },
      () => setGeo('refus'), { timeout: 9000, maximumAge: 6e5 },
    );
  };
  const choisirClub = (c) => { setChoisi(c); if (c) setVers({ lat: c.lat, lon: c.lon, d: 0.12, ms: 800 }); };

  const recrutent = dansLeRayon.filter((c) => c.statut === 2).length;
  const distance = choisi && ici ? Math.round(autourDe([choisi], ici.lat, ici.lon)[0].distance) : null;

  return (
    <>
      <section className="tc-hero" aria-label="Carte des clubs">
        <Carte points={points} depart={depart} vers={vers} ici={ici} rayon={rayon} choisi={choisi} onChoisir={choisirClub} dep={dep} />
        <div className="ts-wrap tc-tete">
          <h1 className="ts-h1">{titre}</h1>
          <div className="tc-recherche">
            <label htmlFor="tc-ville">Ta ville</label>
            <VilleAutocomplete id="tc-ville" onSelect={(v) => { if (v.latitude) aller(v.ville, v.latitude, v.longitude); }} />
            <button type="button" className="tc-lien" onClick={localiser} disabled={geo === 'attente'}>{geo === 'attente' ? 'Localisation…' : 'Utiliser ma position'}</button>
            {geo === 'refus' && <p role="alert">Position indisponible. Écris ta ville.</p>}
          </div>
        </div>
        <div className="ts-wrap tc-bas" aria-live="polite">
          {choisi ? (
            <div className="ts-lower tc-bandeau">
              {distance != null && <div className="ts-lower-n">{distance}<small>km</small></div>}
              <div className="ts-lower-t"><strong>{choisi.nom}</strong><span>{[choisi.ville, choisi.statut === 0 ? (choisi.attendu ? pluriel(choisi.attendu, 'joueur l’attend', 'joueurs l’attendent') : 'pas encore sur Turnover') : choisi.statut === 2 ? `cherche ${choisi.annonces[0]}` : 'sur Turnover'].filter(Boolean).join(', ')}</span></div>
              <div className="tc-bandeau-a"><Action club={choisi} principal /></div>
            </div>
          ) : ici && points.length > 0 ? (
            <div className="ts-lower tc-bandeau">
              <div className="ts-lower-n">{dansLeRayon.length}</div>
              <div className="ts-lower-t"><strong>{dansLeRayon.length > 1 ? 'clubs' : 'club'} à moins de {rayon} km {ici.nom === 'toi' ? 'de toi' : deVille(ici.nom)}</strong><span>{recrutent > 0 ? pluriel(recrutent, 'recrute en ce moment', 'recrutent en ce moment') : 'Touche un club pour le voir'}</span></div>
              <div className="ts-lower-a">{RAYONS.map((r) => <button key={r} type="button" aria-pressed={r === rayon} onClick={() => { setRayon(r); setVers({ lat: ici.lat, lon: ici.lon, d: { 15: 0.11, 30: 0.19, 60: 0.33 }[r], ms: 700 }); }}>{r} km</button>)}</div>
            </div>
          ) : null}
        </div>
      </section>

      {ici && proches.length > 0 && (
        <section className="ts-wrap tc-section">
          <h2 className="ts-h2">Les clubs autour {ici.nom === 'toi' ? 'de toi' : deVille(ici.nom)}</h2>
          <ul className="tc-liste">
            {proches.slice(0, 12).map((c) => (
              <li key={c.siren || c.id}>
                <button type="button" className="tc-km" onClick={() => { choisirClub(c); window.scrollTo({ top: 0, behavior: 'smooth' }); }} aria-label={`Voir ${c.nom} sur la carte`}>{Math.round(c.distance)}<small>km</small></button>
                <div><h3>{c.nom}</h3>{c.ville && <p>{c.ville}</p>}<Etat club={c} /></div>
                <Action club={c} />
              </li>
            ))}
          </ul>
        </section>
      )}
      {children}
    </>
  );
}
