import Photo from '@/components/Photo';

// Aperçus du produit pour la page d'accueil. Données d'exemple, annoncées comme telles.

const STATS = [['Vitesse', 74], ['Défense', 81], ['Vision', 88], ['Technique', 84], ['Combat', 66], ['Attaque', 79], ['Physique', 70]];

function Radar() {
  const c = [140, 116], R = 82;
  const at = (i, r) => { const a = -Math.PI / 2 + (i * 2 * Math.PI) / STATS.length; return [c[0] + r * Math.cos(a), c[1] + r * Math.sin(a)]; };
  const ring = (k) => STATS.map((_, i) => at(i, R * k).map((v) => v.toFixed(1)).join(',')).join(' ');
  return (
    <svg className="ts-radar" viewBox="0 0 280 230" role="img" aria-label="Radar d'auto-évaluation sur sept critères">
      {[0.33, 0.66, 1].map((k) => <polygon key={k} points={ring(k)} fill="none" stroke="var(--line)" />)}
      <polygon points={STATS.map(([, v], i) => at(i, (R * v) / 100).map((n) => n.toFixed(1)).join(',')).join(' ')} fill="var(--lime)" fillOpacity="0.2" stroke="var(--lime)" strokeWidth="1.75" strokeLinejoin="round" />
      {STATS.map(([label], i) => {
        const [x, y] = at(i, R + 15);
        const anchor = Math.abs(x - c[0]) < 12 ? 'middle' : x > c[0] ? 'start' : 'end';
        return <text key={label} x={x.toFixed(1)} y={(y + 4).toFixed(1)} textAnchor={anchor}>{label}</text>;
      })}
    </svg>
  );
}

export function ProfileExample() {
  return (
    <figure className="ts-shot">
      <div className="ts-screen">
        <Photo name="course" className="ts-pf-cover" sizes="(max-width: 980px) 100vw, 45vw" position="50% 30%" decorative />
        <div className="ts-screen-pad">
        <div className="ts-pf-head">
          <div className="ts-pf-av" aria-hidden="true">MD</div>
          <div style={{ minWidth: 0 }}>
            <div className="ts-pf-name">Marc Dupuis<span className="ts-pf-num">10</span></div>
            <div className="ts-tags">
              <span className="ts-tag ts-tag-on">Disponible</span>
              <span className="ts-tag">Annemasse</span>
              <span className="ts-tag">Demi d'ouverture</span>
            </div>
          </div>
        </div>
        <dl className="ts-pf-nums">
          <div><dt>Niveau</dt><dd>Fédérale 3</dd></div>
          <div><dt>Taille</dt><dd>1,79 m</dd></div>
          <div><dt>Poids</dt><dd>84 kg</dd></div>
          <div><dt>Pratique</dt><dd>14 ans</dd></div>
        </dl>
        <div className="ts-pf-body">
          <Radar />
          <ul className="ts-pf-clubs">
            <li><b>Dernier club en Fédérale 3</b><span>Trois saisons, buteur</span></li>
            <li><b>Formation en Régionale 1</b><span>Cinq saisons, 9 puis 10</span></li>
            <li><b>Pied fort</b><span>Droit</span></li>
          </ul>
        </div>
        </div>
      </div>
      <figcaption>Profil d'exemple. Les notes sont déclarées par le joueur.</figcaption>
    </figure>
  );
}

const INBOX = [
  { i: 'TL', nom: 'Thomas L.', msg: 'Bonjour, pilier droit, je joue en Régionale 1 depuis quatre saisons.', t: '18:42', on: true },
  { i: 'KB', nom: 'Karim B.', msg: "J'habite à vingt minutes du stade. Je peux passer mardi ?", t: '12:10', on: true },
  { i: 'JM', nom: 'Julien M.', msg: 'Gauche ou droit, les deux me vont. Mes vidéos sont sur mon profil.', t: 'Hier' },
];

export function AdExample() {
  return (
    <figure className="ts-shot">
      <div className="ts-screen">
        <div className="ts-ad">
          <div className="ts-ad-top">
            <div>
              <div className="ts-ad-title">Pilier</div>
              <div className="ts-ad-meta">Régionale 1, Annecy</div>
            </div>
            <span className="ts-tag ts-tag-on">Dès que possible</span>
          </div>
          <p className="ts-ad-txt">Deux entraînements par semaine, groupe de 32 joueurs, objectif montée. On cherche un pilier qui tient sa mêlée et qui aime les troisièmes mi-temps.</p>
        </div>
        <ul className="ts-inbox">
          {INBOX.map((m) => (
            <li key={m.i}>
              <span className="ts-inbox-av" aria-hidden="true">{m.i}</span>
              <div className="ts-inbox-main"><b>{m.nom}</b><p>{m.msg}</p></div>
              <time>{m.t}</time>
              <span className="ts-new" style={m.on ? undefined : { visibility: 'hidden' }} />
            </li>
          ))}
        </ul>
      </div>
      <figcaption>Annonce et messages d'exemple.</figcaption>
    </figure>
  );
}
