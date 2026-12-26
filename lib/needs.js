import { ROLE_LABELS } from '@/lib/constants';

const join = (...parts) => parts.filter(Boolean).join(', ');

// « Pilier, Régionale 1 », « Kinésithérapeute, Rugby »…
export function describeNeed(n) {
  if (n.besoin_type === 'joueur' || !n.besoin_type) return join(n.poste, n.niveau);
  if (n.besoin_type === 'sante') return join(n.specialite || 'Pro santé', n.sport);
  if (n.besoin_type === 'preparateur') return join('Prép. physique', n.sport);
  if (n.besoin_type === 'entraineur') return join(n.specialite || 'Entraîneur', n.niveau);
  if (n.besoin_type === 'arbitre') return join('Arbitre', n.niveau);
  if (n.besoin_type === 'benevole') return n.type_mission || 'Bénévole';
  return '';
}

// Titre court d'une annonce : « Pilier » pour un joueur, sinon le type de profil
export function needTitle(n) {
  if ((n.besoin_type === 'joueur' || !n.besoin_type) && n.poste) return n.poste;
  return ROLE_LABELS[n.besoin_type] || 'Joueur';
}

// Le plus précis : « Pilier », « Kinésithérapeute », « Buvette »…
export const needPoste = (n) => ((n.besoin_type === 'joueur' || !n.besoin_type) ? needTitle(n) : n.specialite || (n.type_mission === 'Autre' ? n.type_mission_autre : n.type_mission) || needTitle(n));

// Ligne secondaire sous le titre, sans répéter le poste déjà affiché
export function needSub(n) {
  if ((n.besoin_type === 'joueur' || !n.besoin_type) && n.poste) return n.niveau || '';
  return describeNeed(n);
}

// « un demi d'ouverture », « un kinésithérapeute », « un arbitre »…
export function needPhrase(n) {
  const type = n.besoin_type || 'joueur';
  const nom = type === 'joueur' ? (n.poste || 'joueur')
    : type === 'sante' ? (n.specialite || 'professionnel de santé')
    : (ROLE_LABELS[type] || 'joueur').split(' / ')[0];
  return `un ${nom.charAt(0).toLowerCase()}${nom.slice(1)}`;
}

// Une annonce est à confirmer au bout de 60 jours, et masquée 14 jours plus tard.
// Même règle dans la base (vue public_club_needs, migration 19).
const DAY = 24 * 60 * 60 * 1000;
export const CONFIRM_AFTER_DAYS = 60;
export const HIDE_AFTER_DAYS = 74;

export function needStatus(n) {
  if (!n?.confirmee_le) return 'active'; // base pas encore à jour
  const age = (Date.now() - new Date(n.confirmee_le)) / DAY;
  return age >= HIDE_AFTER_DAYS ? 'masquee' : age >= CONFIRM_AFTER_DAYS ? 'a_confirmer' : 'active';
}
export const isVisibleNeed = (n) => needStatus(n) !== 'masquee';
export const hideDate = (n) => new Date(new Date(n.confirmee_le).getTime() + HIDE_AFTER_DAYS * DAY);
