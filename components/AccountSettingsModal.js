'use client';

import { useState, useEffect } from 'react';
import { createClient } from '@/lib/supabase-client';
import { Field, TextInput, PrimaryButton } from '@/components/ui';
import { geocodeAdresse } from '@/lib/geo';

export default function AccountSettingsModal({ open, profile, onClose, showToast }) {
  const supabase = createClient();
  const isClub = profile?.role === 'club';
  const [nom, setNom] = useState('');
  const [prenom, setPrenom] = useState('');
  const [telephone, setTelephone] = useState('');
  const [adresse, setAdresse] = useState('');
  const [emailMessages, setEmailMessages] = useState(true);
  const [emailOffres, setEmailOffres] = useState(true);
  const [saving, setSaving] = useState(false);
  const hasEmailPrefs = typeof profile?.email_messages === 'boolean';

  useEffect(() => {
    if (!open || !profile) return;
    setNom(profile.nom || '');
    setPrenom(profile.prenom || '');
    setTelephone(profile.telephone || '');
    setAdresse(profile.adresse || '');
    setEmailMessages(profile.email_messages !== false);
    setEmailOffres(profile.email_offres !== false);
  }, [open, profile]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleSave = async (e) => {
    e.preventDefault();
    if (!nom.trim() || !telephone.trim() || (isClub && !adresse.trim())) {
      showToast('Tous les champs sont requis.');
      return;
    }
    setSaving(true);

    const payload = {
      nom: isClub ? nom.trim() : `${prenom.trim()} ${nom.trim()}`.trim(),
      prenom: isClub ? null : prenom.trim(),
      telephone: telephone.trim(),
    };

    // Si l'adresse du club a changé, on la re-géolocalise avant d'enregistrer.
    if (isClub && adresse.trim() !== (profile.adresse || '')) {
      const geo = await geocodeAdresse(adresse.trim());
      if (!geo) {
        setSaving(false);
        showToast("Adresse non reconnue. Vérifie l'orthographe.");
        return;
      }
      payload.adresse = adresse.trim();
      payload.latitude = geo.latitude;
      payload.longitude = geo.longitude;
    }

    // Le téléphone est rangé aussitôt dans la table privée (voir migration 18)
    let { error } = await supabase.from('profiles').update(payload).eq('id', profile.id);
    if (!error && hasEmailPrefs) {
      ({ error } = await supabase.from('profils_prives').update({ email_messages: emailMessages, email_offres: emailOffres }).eq('id', profile.id));
    }
    setSaving(false);
    if (error) {
      showToast(`Erreur : ${error.message}`);
      return;
    }
    showToast('Informations mises à jour');
    window.location.reload();
  };

  return (
    <div
      onClick={onClose}
      style={{ position: 'fixed', inset: 0, background: 'rgba(11,31,26,0.75)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 400, padding: 20 }}
    >
      <div onClick={(e) => e.stopPropagation()} className="tv-panel" style={{ maxWidth: 420, width: '100%' }}>
        <h3 style={{ fontSize: 16, marginBottom: 20 }}>Modifier mes informations</h3>
        <form onSubmit={handleSave}>
          {isClub ? (
            <Field label="Nom du club">
              <TextInput value={nom} onChange={(e) => setNom(e.target.value)} required />
            </Field>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
              <Field label="Prénom">
                <TextInput value={prenom} onChange={(e) => setPrenom(e.target.value)} required />
              </Field>
              <Field label="Nom">
                <TextInput value={nom} onChange={(e) => setNom(e.target.value)} required />
              </Field>
            </div>
          )}
          <Field label="Téléphone" hint="Jamais montré aux autres membres.">
            <TextInput type="tel" value={telephone} onChange={(e) => setTelephone(e.target.value)} required />
          </Field>
          {isClub && (
            <Field label="Adresse des locaux" hint="Adresse complète, ex. « 12 rue du Stade, Annemasse ».">
              <TextInput value={adresse} onChange={(e) => setAdresse(e.target.value)} required />
            </Field>
          )}
          {hasEmailPrefs && (
            <fieldset className="ta-checks">
              <legend>Me prévenir par e-mail</legend>
              <label><input type="checkbox" checked={emailMessages} onChange={(e) => setEmailMessages(e.target.checked)} />Quand je reçois un message</label>
              {profile.role === 'joueur' && (
                <label><input type="checkbox" checked={emailOffres} onChange={(e) => setEmailOffres(e.target.checked)} />Le lundi, si un club cherche mon poste</label>
              )}
            </fieldset>
          )}
          <div style={{ display: 'flex', gap: 12, marginTop: 8 }}>
            <PrimaryButton type="submit" disabled={saving} style={{ width: 'auto', flex: 1 }}>
              {saving ? 'Enregistrement…' : 'Enregistrer'}
            </PrimaryButton>
            <button className="tv-b tv-b-secondary" type="button" onClick={onClose}>
              Annuler
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
