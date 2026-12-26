'use client';

import { useState } from 'react';

function Players({ players, k, selected, onSelect }) {
  // Du plus loin au plus proche : les numéros proches passent devant
  const ordered = [...players].sort((a, b) => a.y - b.y);
  return ordered.map((p) => {
    const size = p.s * k;
    const w = size * (p.n > 9 ? 1.35 : 0.8);
    return (
      <g
        key={p.n} className="ts-num" role="button" tabIndex={0}
        aria-pressed={selected === p.n} aria-label={`Numéro ${p.n}, ${p.poste}`}
        onClick={() => onSelect(p.n)}
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSelect(p.n); } }}
      >
        <rect x={p.x - w / 2 - 4} y={p.y - size * 0.86} width={w + 8} height={size * 1.1} fill="transparent" />
        <ellipse className="ts-foot" cx={p.x} cy={p.y} rx={Math.max(w * 0.62, size * 0.62)} ry={size * 0.15} />
        <text x={p.x} y={p.y} fontSize={size} textAnchor="middle">{p.n}</text>
      </g>
    );
  });
}

// Le XV de départ : on choisit un numéro, le bandeau propose les deux côtés du
// marché (je joue à ce poste / mon club le recherche).
export default function TeamSheet({ children, wide, tall, wideGround, tallGround }) {
  const [selected, setSelected] = useState(10);
  const poste = wide.players.find((p) => p.n === selected)?.poste;

  return (
    <section className="ts-hero" aria-label="Présentation">
      <svg className="ts-scene ts-scene-wide" viewBox={`0 0 ${wide.width} ${wide.height}`} preserveAspectRatio="xMaxYMax slice" role="group" aria-label="Le quinze de départ : choisis un numéro">
        {wideGround}
        <Players players={wide.players} k={wide.k} selected={selected} onSelect={setSelected} />
      </svg>

      <div className="ts-wrap ts-hero-copy"><div>{children}</div></div>

      <svg className="ts-scene ts-scene-tall" viewBox={`0 0 ${tall.width} ${tall.height}`} role="group" aria-label="Le quinze de départ : choisis un numéro">
        {tallGround}
        <Players players={tall.players} k={tall.k} selected={selected} onSelect={setSelected} />
      </svg>

      <div className="ts-wrap ts-hero-bottom">
        <div className="ts-lower">
          <div className="ts-lower-n" aria-hidden="true">{selected}</div>
          <div className="ts-lower-t" aria-live="polite">
            <strong>{poste}</strong>
            <span>Choisis un numéro sur le terrain</span>
          </div>
          <div className="ts-lower-a">
            <a href={`/inscription?role=joueur&numero=${selected}`}>Je joue à ce poste</a>
            <a href="/inscription?role=club">Mon club le recherche</a>
          </div>
        </div>
      </div>
    </section>
  );
}
