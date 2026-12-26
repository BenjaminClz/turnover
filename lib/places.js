// Les places qui manquent le plus souvent : montrées sur l'accueil quand il y a peu d'annonces en ligne.
// La page d'inscription reprend le maillot choisi (?place=pilier). Couleurs inventées.
export const PLACES = [
  { cle: 'ouverture', plaque: 'Demi d’ouverture', numero: '10', role: 'joueur' },
  { cle: 'pilier', plaque: 'Pilier', numero: '3', role: 'joueur', club: { couleur1: '#7a1020', couleur2: '#f4f4f0', motif: 'uni' } },
  { cle: 'benevole', plaque: 'Bénévole', numero: 'BÉNÉVOLE', role: 'benevole', chasuble: true },
  { cle: 'melee', plaque: 'Demi de mêlée', numero: '9', role: 'joueur', club: { couleur1: '#12356b', couleur2: '#ffd100', motif: 'cerceaux' } },
  { cle: 'kine', plaque: 'Kinésithérapeute', numero: 'KINÉ', role: 'sante', club: { couleur1: '#f4f4f0', couleur2: '#c8102e', motif: 'epaules' } },
  { cle: 'ailier', plaque: 'Ailier', numero: '14', role: 'joueur', club: { couleur1: '#101820', couleur2: '#6db3e8', motif: 'bande' } },
  { cle: 'entraineur', plaque: 'Entraîneur', numero: 'COACH', role: 'entraineur', club: { couleur1: '#0f6b3f', couleur2: '#f0b81e', motif: 'uni' } },
];
