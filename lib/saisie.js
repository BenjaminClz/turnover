'use client';

import { useEffect, useRef } from 'react';

// Sur une connexion lente, on peut taper (ou le téléphone peut remplir) un champ avant que la page
// soit prête. Sans ceci, ce texte serait ignoré, puis effacé à la frappe suivante.
// À poser sur le <form> ; chaque champ porte un attribut name.
export function useSaisiePrecoce(remplir) {
  const ref = useRef(null);
  useEffect(() => {
    const deja = Object.fromEntries([...(ref.current?.elements || [])].filter((el) => el.name && el.type !== 'hidden' && el.value).map((el) => [el.name, el.value]));
    if (Object.keys(deja).length) remplir(deja);
  }, []);
  return ref;
}
