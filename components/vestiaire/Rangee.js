'use client';

import './vestiaire.css';
import { useEffect, useRef, useState } from 'react';
import { useBalancement } from '@/components/vestiaire/balancement';

const typo = (s) => (typeof s === 'string' ? s.replace(/'/g, '’') : s);

// Le maillot choisi fait le trajet jusqu'à la page suivante (voir @view-transition dans globals.css)
const emporter = (e) => {
  document.querySelectorAll('.tl-emporte').forEach((x) => x.classList.remove('tl-emporte'));
  e.currentTarget.querySelector('.tm').classList.add('tl-emporte');
};

// Un casier : allumé quand la place est à prendre, éteint quand elle est occupée
export function Casier({ allume, plaque, sous, maillot, pied, href }) {
  const dedans = (
    <>
      <span className="tl-plaque"><strong>{typo(plaque)}</strong>{sous && <span>{typo(sous)}</span>}</span>
      <span className="tl-patere">{maillot}</span>
      {pied && <span className="tl-pied">{pied}</span>}
    </>
  );
  return (
    <li className={`tl-casier${allume ? ' tl-allume' : ''}`}>
      {href ? <a href={href} onClick={emporter}>{dedans}</a> : <div>{dedans}</div>}
    </li>
  );
}

// La rangée de casiers : elle défile, les maillots se balancent
export function Rangee({ children }) {
  const [bords, setBords] = useState({ g: false, d: false });
  const rangee = useRef(null);
  useBalancement(rangee);

  // Flèches visibles seulement s'il y a quelque chose à voir de ce côté
  useEffect(() => {
    const el = rangee.current;
    const voir = () => setBords((b) => {
      const g = el.scrollLeft > 8, d = el.scrollLeft < el.scrollWidth - el.clientWidth - 8;
      return b.g === g && b.d === d ? b : { g, d };
    });
    voir();
    const taille = new ResizeObserver(voir); taille.observe(el);
    el.addEventListener('scroll', voir, { passive: true });
    return () => { taille.disconnect(); el.removeEventListener('scroll', voir); };
  }, []);
  const glisser = (sens) => rangee.current.scrollBy({ left: sens * rangee.current.clientWidth * 0.7, behavior: 'smooth' });

  return (
    <div className="tl-scene">
      <div className="tl-rangee" ref={rangee}><ul className="tl-piste">{children}</ul></div>
      {bords.g && <button type="button" className="tl-fleche" onClick={() => glisser(-1)} aria-label="Casiers précédents"><Chevron sens={-1} /></button>}
      {bords.d && <button type="button" className="tl-fleche tl-fleche-d" onClick={() => glisser(1)} aria-label="Casiers suivants"><Chevron sens={1} /></button>}
    </div>
  );
}

const Chevron = ({ sens }) => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={sens < 0 ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'} /></svg>
);
