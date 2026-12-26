// Google Maps n'est téléchargé qu'au moment où une carte s'affiche, jamais à l'ouverture de l'application
let chargement;
export function chargerGoogle() {
  if (window.google?.maps) return Promise.resolve(true);
  chargement ||= new Promise((resolve) => {
    window.__googlePret = () => resolve(true);
    const s = document.createElement('script');
    s.async = true;
    s.src = `https://maps.googleapis.com/maps/api/js?key=${process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY}&callback=__googlePret`;
    s.onerror = () => { chargement = null; resolve(false); };
    document.head.appendChild(s);
  });
  return chargement;
}
