'use client';

import '@/app/clubs/clubs.css';
import { useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';

const Carte = dynamic(() => import('@/components/carte/Carte'), { ssr: false });
const Recherche = dynamic(() => import('@/components/VilleAutocomplete').then((m) => m.VilleAutocomplete), { ssr: false, loading: () => <div className="tv-ville"><div className="tv-input" /></div> });

// La carte de tous les clubs, en vitrine. Rien n'est téléchargé avant qu'on s'en approche.
export default function CarteAccueil({ nombre, membres }) {
  const [proche, setProche] = useState(false);
  const [points, setPoints] = useState([]);
  const boite = useRef(null);

  useEffect(() => {
    const io = new IntersectionObserver(([x]) => { if (x.isIntersecting) { setProche(true); io.disconnect(); } }, { rootMargin: '500px' });
    io.observe(boite.current);
    return () => io.disconnect();
  }, []);
  useEffect(() => {
    if (!proche) return;
    Promise.all([fetch('/data/clubs.json').then((r) => r.json()), import('@/lib/clubs')]).then(([d, { reunir }]) => setPoints(reunir(d.clubs || [], membres))).catch(() => {});
  }, [proche, membres]);

  return (
    <section ref={boite} className="tc-accueil" id="carte" aria-label="Carte des clubs">
      {proche && <Carte vitrine points={points} noms={false} label={`Carte de France avec ${nombre} clubs de rugby`} />}
      <div className="ts-wrap">
        <h2 className="ts-h2">{nombre.toLocaleString('fr-FR')} clubs de rugby en France. Lequel est près de chez toi{'\u00a0'}?</h2>
        <p className="ts-lead">Il n’est pas encore sur Turnover{'\u00a0'}? Dis que tu veux y jouer{'\u00a0'}: on te donne le message à lui envoyer, et tu es prévenu dès qu’il arrive.</p>
        <div className="tc-recherche">
          <label htmlFor="accueil-ville">Ta ville</label>
          {proche ? <Recherche id="accueil-ville" onSelect={(v) => { if (v.latitude) window.location.href = `/clubs?${new URLSearchParams({ ville: v.ville, lat: v.latitude.toFixed(3), lon: v.longitude.toFixed(3) })}`; }} /> : <div className="tv-ville"><div className="tv-input" /></div>}
          <a className="tc-lien" href="/clubs">Ouvrir la carte</a>
        </div>
      </div>
    </section>
  );
}
