// Radar des 7 qualités, dessiné directement en SVG (l'ancienne bibliothèque de graphiques pesait plus que toute la page)
const AXES = [
  ['Vitesse', 'stat_vitesse'], ['Défense', 'stat_defense'], ['Vision', 'stat_vision'], ['Technique', 'stat_technique'],
  ['Combat', 'stat_combat'], ['Attaque', 'stat_attaque'], ['Physique', 'stat_physique'],
];
const R = 96;
const point = (i: number, r: number) => {
  const a = -Math.PI / 2 + (i * 2 * Math.PI) / AXES.length;
  return [Math.cos(a) * r, Math.sin(a) * r];
};
const polygon = (radius: (i: number) => number) => AXES.map((_, i) => point(i, radius(i)).map((v) => v.toFixed(1)).join(',')).join(' ');

export function StatsRadar({ stats }: { stats: Record<string, number | null | undefined> }) {
  const valeurs = AXES.map(([, k]) => stats[k] ?? 50);
  return (
    <svg viewBox="-160 -128 320 256" width="100%" height={280} role="img" aria-label={AXES.map(([nom], i) => `${nom} ${valeurs[i]}`).join(', ')}>
      <g fill="none" stroke="var(--line)">
        {[25, 50, 75, 100].map((n) => <polygon key={n} points={polygon(() => (R * n) / 100)} />)}
        {AXES.map(([nom], i) => { const [x, y] = point(i, R); return <line key={nom} x1="0" y1="0" x2={x} y2={y} />; })}
      </g>
      <polygon points={polygon((i) => (R * valeurs[i]) / 100)} fill="var(--lime)" fillOpacity="0.32" stroke="var(--lime)" strokeWidth="1.5" strokeLinejoin="round" />
      {AXES.map(([nom], i) => {
        const [x, y] = point(i, R + 12);
        return <text key={nom} x={x} y={y} fontSize="12" fill="var(--muted)" textAnchor={Math.abs(x) < 8 ? 'middle' : x > 0 ? 'start' : 'end'} dominantBaseline={y < -90 ? 'auto' : y > 60 ? 'hanging' : 'middle'}>{nom}</text>;
      })}
    </svg>
  );
}

export default StatsRadar;
