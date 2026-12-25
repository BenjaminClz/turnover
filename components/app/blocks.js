'use client';

// Blocs communs aux écrans connectés. Mêmes proportions et mêmes classes que les
// pages publiques (app/site.css) pour que l'on passe de l'une à l'autre sans rupture.
import Photo, { coverPhoto } from '@/components/Photo';
import { Icon } from '@/components/icons';

// Bandeau photo pleine largeur avec grand titre
export function AppHero({ photo, position, title, lead, children, compact = false }) {
  return (
    <section className={`ta-bleed ta-hero${compact ? ' ta-hero-compact' : ''}`}>
      <Photo name={photo} position={position} decorative priority className="ta-photo" />
      <div className="ts-wrap ta-hero-in">
        <h1 className="ta-h1">{title}</h1>
        {lead && <p className="ts-lead">{lead}</p>}
        {children}
      </div>
    </section>
  );
}

// Le bandeau « numéro + poste » de la page d'accueil, avec les vraies infos du compte
export function LowerThird({ n, icon, title, sub, actions = [], loading = false }) {
  return (
    <div className={`ts-lower ta-lower${loading ? ' ta-lower-wait' : ''}`} aria-busy={loading}>
      <div className="ts-lower-n" data-long={String(n ?? '').length > 3 ? '1' : undefined}>{icon ? <Icon name={icon} size={32} strokeWidth={2} /> : n}</div>
      <div className="ts-lower-t"><strong>{title}</strong>{sub && <span>{sub}</span>}</div>
      {actions.length > 0 && (
        <div className="ts-lower-a">
          {actions.map((a) => <button key={a.label} type="button" onClick={a.onClick}>{a.label}</button>)}
        </div>
      )}
    </div>
  );
}

// En-tête de profil : couverture, photo, nom, numéro de maillot, actions
export function ProfileHeader({ role, cover, avatar, name, number, badge, meta, actions, onBack }) {
  return (
    <header className="ta-profile">
      <div className="ta-bleed ta-cover">
        {cover ? <img src={cover} alt="" className="ta-photo" /> : <Photo {...coverPhoto(role)} decorative priority className="ta-photo" />}
        {onBack && (
          <div className="ts-wrap">
            <button type="button" className="ta-back" onClick={onBack}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6" /></svg>
              Retour
            </button>
          </div>
        )}
      </div>
      <div className="ta-id">
        <div className="ta-id-av">{avatar}</div>
        <div className="ta-id-main">
          <h1 className="ta-id-name">{name}{badge}</h1>
          <div className="ta-id-meta">
            {number && <span className="ta-num" title="Numéro de maillot">{number}</span>}
            {meta}
          </div>
        </div>
        {actions && <div className="ta-id-actions">{actions}</div>}
      </div>
    </header>
  );
}

// Écran vide : une photo plutôt qu'une page nue
export function PhotoEmpty({ title, sub, action }) {
  return (
    <div className="ta-empty">
      <Photo name="ballon" sizes="(max-width: 800px) 100vw, 560px" decorative className="ta-empty-photo" />
      <div>
        <h2 className="tv-h3">{title}</h2>
        <p>{sub}</p>
        {action && <button type="button" className="tv-b tv-b-primary tv-b-lg" onClick={action.onClick}>{action.label}</button>}
      </div>
    </div>
  );
}
