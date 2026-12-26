import './maillot.css';
import { couleursDe, fondMaillot, flocage, nomDos } from '@/lib/maillot';

const trait = (couleur) => (couleur ? { WebkitTextStroke: `.085em ${couleur}` } : null);

// Maillot vu de dos. Le tissu, les plis et la lumière sont trois images communes à tous les clubs :
// seules les couleurs, le nom et le numéro changent, donc rien à recalculer ni à stocker par club.
// `chasuble` : gilet jaune-vert des bénévoles.
export default function Maillot({ club, nom, numero, chasuble = false, grand = false, className = '', style, label }) {
  const c = chasuble ? { couleur1: '#d4ff3f', couleur2: '#0b1f1a', motif: 'uni' } : couleursDe(club);
  const f = flocage(c);
  const dos = nomDos(nom), num = String(numero || '');
  return (
    <span
      className={`tm${grand ? ' tm-grand' : ''} ${className}`} role="img" aria-label={label || `Maillot ${[num, nom].filter(Boolean).join(', ')}`}
      style={{ '--tm-c2': c.couleur2, ...style }}
    >
      <span className="tm-ombre" />
      <span className="tm-tissu" style={{ background: fondMaillot(c) }}>
        <span className="tm-lisere" />
        {dos && <span className="tm-nom" style={{ '--l': Math.max(6, dos.length), color: f.nom, ...trait(f.contourNom) }} aria-hidden="true">{dos}</span>}
        {num && <span className={`tm-num${/^\d+$/.test(num) ? '' : ' tm-mot'}`} style={{ '--l': num.length, color: f.num, ...trait(f.contourNum) }} aria-hidden="true">{num}</span>}
        <span className="tm-relief" />
      </span>
    </span>
  );
}
