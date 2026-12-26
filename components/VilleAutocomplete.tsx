'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { chercherVilles } from '@/lib/geo';

// Champ ville avec propositions : communes françaises et suisses
export function VilleAutocomplete({ onSelect, id, defaultValue = '', placeholder = 'Annemasse, Genève…' }) {
  const [texte, setTexte] = useState(defaultValue);
  const [villes, setVilles] = useState([]);
  const [actif, setActif] = useState(0);
  const listId = useId();
  const choisi = useRef(defaultValue);

  useEffect(() => {
    if (texte === choisi.current || texte.trim().length < 2) { setVilles([]); return undefined; }
    let garde = true;
    const t = setTimeout(async () => { const r = await chercherVilles(texte); if (garde) { setVilles(r); setActif(0); } }, 180);
    return () => { garde = false; clearTimeout(t); };
  }, [texte]);

  const choisir = (v) => {
    choisi.current = v.nom;
    setTexte(v.nom);
    setVilles([]);
    onSelect({ ville: v.nom, pays: v.pays, latitude: v.latitude, longitude: v.longitude });
  };
  // Ville tapée sans choisir de proposition : la première convient si le nom est complet
  const quitter = () => setTimeout(() => {
    setVilles([]);
    if (texte.trim() && texte !== choisi.current) onSelect({ ville: texte.trim(), pays: '', latitude: null, longitude: null });
  }, 150);

  const touche = (e) => {
    if (!villes.length) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); setActif((a) => (a + (e.key === 'ArrowDown' ? 1 : villes.length - 1)) % villes.length); }
    if (e.key === 'Enter') { e.preventDefault(); choisir(villes[actif]); }
    if (e.key === 'Escape') setVilles([]);
  };

  return (
    <div className="tv-ville">
      <input
        id={id} className="tv-input" value={texte} placeholder={placeholder} autoComplete="off" name="turnover-ville"
        role="combobox" aria-expanded={villes.length > 0} aria-controls={listId} aria-autocomplete="list"
        aria-activedescendant={villes.length ? `${listId}-${actif}` : undefined}
        onChange={(e) => setTexte(e.target.value)} onKeyDown={touche} onBlur={quitter}
      />
      {villes.length > 0 && (
        <ul id={listId} role="listbox">
          {villes.map((v, i) => (
            <li key={`${v.nom}${v.dep}${v.latitude}`} id={`${listId}-${i}`} role="option" aria-selected={i === actif} onMouseDown={(e) => e.preventDefault()} onClick={() => choisir(v)} onMouseEnter={() => setActif(i)}>
              {v.nom}<span>{v.pays === 'Suisse' ? `Suisse${v.dep ? ` (${v.dep})` : ''}` : v.dep}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default VilleAutocomplete;
