'use client';

import { useState } from 'react';
import { createClient } from '@/lib/supabase-client';
import Niche from '@/components/vestiaire/Niche';
import Maillot from '@/components/Maillot';
import { MOTIFS, COULEURS_CLUB, couleursDe } from '@/lib/maillot';

// Le maillot du club : deux couleurs, un motif, et l'aperçu grandeur nature
export default function CouleursClub({ profile, onSaved, showToast }) {
  const [choix, setChoix] = useState(() => couleursDe(profile));
  const [busy, setBusy] = useState(false);
  const enregistre = couleursDe(profile);
  const change = !profile.couleur1 || ['couleur1', 'couleur2', 'motif'].some((k) => choix[k] !== enregistre[k]);

  const enregistrer = async () => {
    setBusy(true);
    const { error } = await createClient().from('profiles').update(choix).eq('id', profile.id);
    setBusy(false);
    if (error) { showToast('Les couleurs n’ont pas été enregistrées. Réessaie.'); return; }
    onSaved(choix);
    showToast('Maillot enregistré. Ton vestiaire est à tes couleurs.');
  };

  const Teintes = ({ cle, titre }) => (
    <fieldset className="ta-teintes">
      <legend>{titre}</legend>
      {COULEURS_CLUB.map((c) => (
        <button key={c} type="button" style={{ background: c }} aria-label={`${titre} ${c}`} aria-pressed={choix[cle] === c} onClick={() => setChoix({ ...choix, [cle]: c })} />
      ))}
      <label title="Autre couleur" data-on={!COULEURS_CLUB.includes(choix[cle]) || undefined} style={!COULEURS_CLUB.includes(choix[cle]) ? { background: choix[cle] } : undefined}>
        <input type="color" value={choix[cle]} onChange={(e) => setChoix({ ...choix, [cle]: e.target.value.toLowerCase() })} aria-label={`${titre} : autre couleur`} />
        <span aria-hidden="true">+</span>
      </label>
    </fieldset>
  );

  return (
    <section className="ta-couleurs">
      <Niche club={choix} nom="Ton nom" numero="10" />
      <div>
        <h2 className="tv-h3">Le maillot du club</h2>
        <p>Il habille ton vestiaire public, tes missions et tes invitations.</p>
        <Teintes cle="couleur1" titre="Couleur principale" />
        <Teintes cle="couleur2" titre="Deuxième couleur" />
        <fieldset className="ta-motifs">
          <legend>Motif</legend>
          {MOTIFS.map((m) => (
            <button key={m.value} type="button" aria-pressed={choix.motif === m.value} onClick={() => setChoix({ ...choix, motif: m.value })}>
              <Maillot club={{ ...choix, motif: m.value }} label="" />{m.label}
            </button>
          ))}
        </fieldset>
        <button type="button" className="tv-b tv-b-primary tv-b-lg" disabled={!change || busy} onClick={enregistrer}>{busy ? 'Enregistrement…' : 'Enregistrer le maillot'}</button>
      </div>
    </section>
  );
}
