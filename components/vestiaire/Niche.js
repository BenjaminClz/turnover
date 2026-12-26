import './vestiaire.css';
import Maillot from '@/components/Maillot';

// Un seul casier allumé au milieu des autres : pour montrer un maillot en dehors du vestiaire d'un club
export default function Niche({ className = '', children, ...maillot }) {
  return (
    <div className={`tl-niche ${className}`}>
      <div><span className="tl-patere"><Maillot grand {...maillot} /></span></div>
      {children}
    </div>
  );
}
