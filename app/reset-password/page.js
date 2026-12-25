'use client';

import { useState } from 'react';
import { createClient } from '@/lib/supabase-client';
import { Field, PrimaryButton } from '@/components/ui';
import AuthShell from '@/components/auth/AuthShell';
import PasswordInput from '@/components/auth/PasswordInput';

export default function ResetPasswordPage() {
  const supabase = createClient();
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleReset = async (e) => {
    e.preventDefault();
    setError(''); setLoading(true);
    if (password.length < 6) {
      setError('6 caractères minimum.'); setLoading(false); return;
    }
    const { error: updateError } = await supabase.auth.updateUser({ password });
    setLoading(false);
    if (updateError) { setError(updateError.message); return; }
    setDone(true);
    setTimeout(() => { window.location.href = '/app'; }, 1500);
  };

  return (
    <AuthShell>
      {done ? (
        <div role="status">
          <h1>Mot de passe mis à jour</h1>
          <p className="ts-auth-sub">Ouverture de ton espace…</p>
        </div>
      ) : (
        <form onSubmit={handleReset}>
          <h1>Nouveau mot de passe</h1>
          <p className="ts-auth-sub">6 caractères minimum.</p>
          <Field label="Nouveau mot de passe">
            <PasswordInput required minLength={6} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
          </Field>
          {error && <div className="ts-err" role="alert">{error}</div>}
          <PrimaryButton type="submit" size="lg" disabled={loading}>{loading ? 'Mise à jour…' : 'Enregistrer'}</PrimaryButton>
        </form>
      )}
    </AuthShell>
  );
}
