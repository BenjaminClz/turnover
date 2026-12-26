'use client';

import { useEffect, useRef } from 'react';
import { chargerGoogle } from '@/components/GoogleMaps';

// Style sombre pour rester cohérent avec le reste du site.
const DARK_MAP_STYLE = [
  { elementType: 'geometry', stylers: [{ color: '#0F241E' }] },
  { elementType: 'labels.text.stroke', stylers: [{ color: '#0B1F1A' }] },
  { elementType: 'labels.text.fill', stylers: [{ color: '#94A399' }] },
  { featureType: 'administrative', elementType: 'geometry', stylers: [{ color: '#24423A' }] },
  { featureType: 'road', elementType: 'geometry', stylers: [{ color: '#1C332A' }] },
  { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#0B1F1A' }] },
  { featureType: 'poi', stylers: [{ visibility: 'off' }] },
  { featureType: 'transit', stylers: [{ visibility: 'off' }] },
];

export default function SearchMap({ markers, onMarkerClick }) {
  const mapRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const gMarkersRef = useRef([]);

  useEffect(() => {
    let cancelled = false;

    const init = () => {
      if (cancelled || !window.google?.maps || !mapRef.current) return;

      if (!mapInstanceRef.current) {
        mapInstanceRef.current = new window.google.maps.Map(mapRef.current, {
          center: { lat: 46.6, lng: 2.2 }, // centre approximatif de la France
          zoom: 5,
          disableDefaultUI: true,
          zoomControl: true,
          styles: DARK_MAP_STYLE,
        });
      }

      gMarkersRef.current.forEach((m) => m.setMap(null));
      gMarkersRef.current = [];

      const withCoords = (markers || []).filter((m) => m.lat != null && m.lng != null);
      if (withCoords.length === 0) return;

      const bounds = new window.google.maps.LatLngBounds();
      withCoords.forEach((m) => {
        const marker = new window.google.maps.Marker({
          position: { lat: m.lat, lng: m.lng },
          map: mapInstanceRef.current,
          title: m.title,
          icon: {
            path: window.google.maps.SymbolPath.CIRCLE,
            scale: 8,
            fillColor: m.color || '#D4FF3F',
            fillOpacity: 1,
            strokeColor: '#0B1F1A',
            strokeWeight: 2,
          },
        });
        marker.addListener('click', () => onMarkerClick?.(m));
        gMarkersRef.current.push(marker);
        bounds.extend(marker.getPosition());
      });

      if (withCoords.length === 1) {
        mapInstanceRef.current.setCenter(bounds.getCenter());
        mapInstanceRef.current.setZoom(11);
      } else {
        mapInstanceRef.current.fitBounds(bounds, 60);
      }
    };

    // La carte ne se charge que si elle est sur le point d'apparaître à l'écran
    const vue = new IntersectionObserver(([entree]) => {
      if (entree.isIntersecting) { vue.disconnect(); chargerGoogle().then(init); }
    }, { rootMargin: '300px' });
    vue.observe(mapRef.current);

    return () => { cancelled = true; vue.disconnect(); };
  }, [markers, onMarkerClick]);

  return <div ref={mapRef} style={{ width: '100%', height: 440, borderRadius: 12, border: '1px solid var(--line)' }} />;
}
