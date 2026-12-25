// Chargé uniquement là où une adresse ou une carte est nécessaire (application,
// inscription club) : les pages publiques restent légères et n'appellent pas Google.
// Balise simple et non next/script : VilleAutocomplete a besoin que Google soit
// prêt au moment où il s'affiche, donc le script doit partir dès le HTML.
export default function GoogleMaps() {
  return <script async src={`https://maps.googleapis.com/maps/api/js?key=${process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY}&libraries=places`} />;
}
