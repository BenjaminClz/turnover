'use client';

import { useState } from 'react';
import { TextInput } from '@/components/ui';

export default function PasswordInput(props) {
  const [shown, setShown] = useState(false);
  return (
    <span className="ts-pass" style={{ display: 'block' }}>
      <TextInput {...props} type={shown ? 'text' : 'password'} />
      <button type="button" onClick={() => setShown(!shown)} aria-pressed={shown} aria-label={shown ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}>
        {shown ? 'Masquer' : 'Afficher'}
      </button>
    </span>
  );
}
