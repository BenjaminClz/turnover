'use client';

import { useState } from 'react';
import { createClient } from '@/lib/supabase-client';
import { Field, TextInput, PrimaryButton } from '@/components/ui';
import PasswordInput from '@/components/auth/PasswordInput';
import { useSaisiePrecoce } from '@/lib/saisie';

export default function LoginForm({ suite = '/app', signupHref = '/inscription' }) {
  const supabase = createClient();
  const [mode, setMode] = useState('login'); // login | forgot | sent-reset
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const formRef = useSaisiePrecoce((v) => { if (v.email) setEmail(v.email); if (v.password) setPassword(v.password); });

  const go = (m) => { setMode(m); setError(''); };

  const handleLogin = async (e) => {
    e.preventDefault();
    setError(''); setLoading(true);
    const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
    setLoading(false);
    if (signInError) {
      setError(
        signInError.message.includes('Email not confirmed')
          ? 'Confirme ton e-mail avant de te connecter : le lien est dans ta boîte de réception.'
          : 'E-mail ou mot de passe incorrect.'
      );
      return;
    }
    window.location.href = suite;
  };

  const handleForgot = async (e) => {
    e.preventDefault();
    setError(''); setLoading(true);
    const { error: resetError } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    setLoading(false);
    if (resetError) { setError("L'envoi a échoué. Vérifie l'adresse et réessaie dans une minute."); return; }
    go('sent-reset');
  };

  const emailField = (
    <Field label="E-mail">
      <TextInput type="email" name="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="toi@exemple.com" />
    </Field>
  );

  if (mode === 'sent-reset') {
    return (
      <div role="status">
        <h1>Regarde tes e-mails</h1>
        <p className="ts-auth-sub">Si un compte existe avec <strong style={{ color: 'var(--text)' }}>{email}</strong>, un lien vient d'être envoyé pour choisir un nouveau mot de passe.</p>
        <button type="button" className="ts-link" onClick={() => go('login')}>Retour à la connexion</button>
      </div>
    );
  }

  if (mode === 'forgot') {
    return (
      <form onSubmit={handleForgot}>
        <h1>Mot de passe oublié</h1>
        <p className="ts-auth-sub">Indique ton e-mail, tu recevras un lien pour en choisir un nouveau.</p>
        {emailField}
        {error && <div className="ts-err" role="alert">{error}</div>}
        <PrimaryButton type="submit" size="lg" disabled={loading}>{loading ? 'Envoi…' : 'Envoyer le lien'}</PrimaryButton>
        <p className="ts-auth-alt"><button type="button" className="ts-link" onClick={() => go('login')}>Retour à la connexion</button></p>
      </form>
    );
  }

  return (
    <form ref={formRef} onSubmit={handleLogin}>
      <h1>Se connecter</h1>
      <p className="ts-auth-sub">Pas encore de compte&nbsp;? <a href={signupHref}>Créer un compte</a></p>
      {emailField}
      <Field label="Mot de passe">
        <PasswordInput name="password" required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
      </Field>
      {error && <div className="ts-err" role="alert">{error}</div>}
      <PrimaryButton type="submit" size="lg" disabled={loading}>{loading ? 'Connexion…' : 'Se connecter'}</PrimaryButton>
      <p className="ts-auth-alt"><button type="button" className="ts-link" onClick={() => go('forgot')}>Mot de passe oublié&nbsp;?</button></p>
    </form>
  );
}
