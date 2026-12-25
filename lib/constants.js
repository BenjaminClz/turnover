// Temporairement restreint au rugby uniquement — les autres sports restent
// définis ci-dessous (POSTES) pour pouvoir être réactivés facilement plus tard
// en remettant simplement leurs noms dans ce tableau.
export const SPORTS = ['Rugby'];

export const NIVEAUX = ['Fédérale 1', 'Fédérale 2', 'Fédérale 3', 'Régionale 1', 'Régionale 2', 'Régionale 3'];

export const POSTES = {
  Rugby: ['Pilier', 'Talonneur', '2e ligne', '3e ligne', 'Demi de mêlée', "Demi d'ouverture", 'Centre', 'Ailier', 'Arrière'],
  Football: ['Gardien', 'Défenseur central', 'Latéral', 'Milieu défensif', 'Milieu offensif', 'Ailier', 'Attaquant'],
  Basketball: ['Meneur', 'Arrière', 'Ailier', 'Ailier fort', 'Pivot'],
  Handball: ['Gardien', 'Ailier', 'Arrière', 'Demi-centre', 'Pivot'],
  Volleyball: ['Passeur', 'Pointu', 'Central', 'Réceptionneur-attaquant', 'Libéro'],
};

export const URGENCES = ['Dès que possible', 'Saison prochaine', 'Selon profil'];

export const ROLES = [
  { value: 'joueur', label: 'Joueur' },
  { value: 'club', label: 'Club' },
  { value: 'sante', label: 'Professionnel de santé' },
  { value: 'preparateur', label: 'Préparateur physique' },
  { value: 'entraineur', label: 'Entraîneur / Coach' },
  { value: 'arbitre', label: 'Arbitre' },
  { value: 'benevole', label: 'Bénévole' },
];

export const ROLE_LABELS = Object.fromEntries(ROLES.map((r) => [r.value, r.label]));

export const SPECIALITES_SANTE = ['Médecin du sport', 'Kinésithérapeute', 'Ostéopathe', 'Préparateur mental', 'Nutritionniste du sport', 'Infirmier'];

// Spécialités d'entraînement rugby — utilisent la même colonne "specialite"
// que les professionnels de santé, réutilisée ici pour les coachs.
export const TYPES_ENTRAINEUR = ['Entraîneur général', 'Entraîneur avants', 'Entraîneur trois-quarts', 'Entraîneur défense', 'Entraîneur mêlée'];

export const TYPES_MISSION_BENEVOLE = ['Trésorier', 'Comptable', 'Secrétaire', 'Buvette', 'Restauration', 'Sécurité', 'Autre'];

export const NIVEAUX_ARBITRAGE = ['Départemental', 'Régional', 'Fédéral'];

// Numéros de maillot par poste (rugby à XV)
export const NUMEROS = {
  Pilier: '1/3', Talonneur: '2', '2e ligne': '4/5', '3e ligne': '6-8', 'Demi de mêlée': '9',
  "Demi d'ouverture": '10', Centre: '12/13', Ailier: '11/14', 'Arrière': '15',
};

export const ROLE_ICONS = {
  joueur: 'ball', sante: 'stethoscope', preparateur: 'dumbbell', entraineur: 'clipboard', arbitre: 'card', benevole: 'users',
};
