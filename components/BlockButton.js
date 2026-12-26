'use client';

import { useState } from 'react';
import ConfirmDialog from '@/components/ConfirmDialog';
import { useBlocage } from '@/lib/blocage';

export default function BlockButton({ userId, nom, onBlocked, style }) {
  const { available, block } = useBlocage();
  const [asking, setAsking] = useState(false);
  if (!available) return null;

  return (
    <>
      <button type="button" className="ta-textlink" onClick={() => setAsking(true)} style={style}>Bloquer</button>
      <ConfirmDialog
        open={asking}
        title={`Bloquer ${nom} ?`}
        message="Vous ne pourrez plus vous écrire, et vous ne verrez plus vos profils ni vos publications dans Turnover. Cette personne n'est pas prévenue. Tu peux la débloquer depuis le menu de ton compte."
        confirmLabel="Bloquer"
        onConfirm={async () => { setAsking(false); if (await block(userId, nom)) onBlocked?.(); }}
        onCancel={() => setAsking(false)}
      />
    </>
  );
}
