'use client';

import { useEffect, useState } from 'react';

// QR code en SVG. Le générateur n'est téléchargé que si on en affiche un.
export default function QrCode({ texte, taille = 220 }) {
  const [qr, setQr] = useState(null);
  useEffect(() => {
    let actif = true;
    import('qrcode-generator').then(({ default: qrcode }) => {
      const q = qrcode(0, 'M'); q.addData(texte); q.make();
      const n = q.getModuleCount();
      let d = '';
      for (let y = 0; y < n; y += 1) for (let x = 0; x < n; x += 1) if (q.isDark(y, x)) d += `M${x} ${y}h1v1h-1z`;
      if (actif) setQr({ n, d });
    });
    return () => { actif = false; };
  }, [texte]);
  return (
    <svg className="ta-qr" width={taille} height={taille} viewBox={qr ? `-2 -2 ${qr.n + 4} ${qr.n + 4}` : '0 0 1 1'} role="img" aria-label="QR code" shapeRendering="crispEdges">
      <rect x="-2" y="-2" width="100%" height="100%" fill="#fff" />{qr && <path d={qr.d} fill="#0B1F1A" />}
    </svg>
  );
}
