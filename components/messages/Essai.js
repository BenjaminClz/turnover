'use client';

import { useState } from 'react';
import { Field, TextInput } from '@/components/ui';
import { cleJour, instantParis, Jour, heure, telechargerAgenda } from '@/lib/dates';
import { prevenir } from '@/lib/prevenir';

const dansTroisJours = () => cleJour(Date.now() + 3 * 24 * 36e5);

// Formulaire au-dessus de la zone d'écriture : une date, une heure, un lieu
export function FormEssai({ supabase, conversationId, lieuParDefaut, onEnvoye, onFermer, showToast }) {
  const [form, setForm] = useState({ date: dansTroisJours(), a: '19:30', lieu: lieuParDefaut || '' });
  const [busy, setBusy] = useState(false);

  const envoyer = async (e) => {
    e.preventDefault();
    const quand = instantParis(form.date, form.a), lieu = form.lieu.trim();
    if (quand < new Date()) { showToast('Choisis une date à venir.'); return; }
    if (lieu.length < 2) { showToast('Indique le lieu.'); return; }
    setBusy(true);
    const { data: messageId, error } = await supabase.rpc('proposer_essai', {
      p_conversation: conversationId, p_quand: quand.toISOString(), p_lieu: lieu,
      p_texte: `Essai proposé\u00a0: ${Jour(quand)}, ${heure(quand)}, ${lieu}`,
    });
    setBusy(false);
    if (error) { showToast(/Choisis|Trop de messages|Envoi impossible/.test(error.message) ? error.message : 'L’essai n’a pas été envoyé. Réessaie.'); return; }
    onEnvoye(messageId);
  };

  return (
    <form className="ta-essai-form" onSubmit={envoyer}>
      <Field label="Jour"><TextInput type="date" min={cleJour(Date.now())} value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} required /></Field>
      <Field label="Heure"><TextInput type="time" value={form.a} onChange={(e) => setForm({ ...form, a: e.target.value })} required /></Field>
      <Field label="Lieu"><TextInput value={form.lieu} onChange={(e) => setForm({ ...form, lieu: e.target.value })} maxLength={160} placeholder="Stade, club-house…" required /></Field>
      <div>
        <button className="tv-b tv-b-primary" disabled={busy}>{busy ? 'Envoi…' : 'Proposer cet essai'}</button>
        <button type="button" className="tv-b tv-b-secondary" onClick={onFermer}>Annuler</button>
      </div>
    </form>
  );
}

const ETATS = { accepte: 'Accepté', refuse: 'Refusé', annule: 'Annulé' };

// L'essai dans la conversation : on répond en un clic, et il part dans l'agenda
export function CarteEssai({ essai, moi, autre, supabase, onChange, showToast }) {
  const [busy, setBusy] = useState(false);
  const passe = new Date(essai.quand) < new Date();
  const repondre = async (statut) => {
    setBusy(true);
    const { error } = await supabase.from('essais').update({ statut }).eq('id', essai.id);
    setBusy(false);
    if (error) { showToast('La réponse n’est pas partie. Réessaie.'); return; }
    onChange({ ...essai, statut });
    prevenir(supabase);
  };
  const ouvert = essai.statut === 'propose' && !passe;

  return (
    <div className="ta-essai" data-statut={essai.statut}>
      <p className="ta-essai-titre">Essai à l’entraînement</p>
      <p className="ta-essai-quand">{Jour(essai.quand)}, {heure(essai.quand)}</p>
      <p>{essai.lieu}</p>
      {ouvert ? (
        essai.auteur === moi ? (
          <div><span>En attente de {autre}</span><button type="button" className="ta-textlink" disabled={busy} onClick={() => repondre('annule')}>Annuler l’essai</button></div>
        ) : (
          <div>
            <button type="button" className="tv-b tv-b-primary" disabled={busy} onClick={() => repondre('accepte')}>J’y serai</button>
            <button type="button" className="tv-b tv-b-secondary" disabled={busy} onClick={() => repondre('refuse')}>Impossible</button>
          </div>
        )
      ) : (
        <div>
          <span className="ta-essai-etat">{ETATS[essai.statut] || 'Sans réponse'}</span>
          {essai.statut === 'accepte' && !passe && <button type="button" className="ta-textlink" onClick={() => telechargerAgenda({ id: essai.id, titre: `Essai avec ${autre}`, debut: essai.quand, lieu: essai.lieu })}>Ajouter à mon agenda</button>}
          {essai.statut === 'accepte' && !passe && essai.auteur === moi && <button type="button" className="ta-textlink" disabled={busy} onClick={() => repondre('annule')}>Annuler</button>}
        </div>
      )}
    </div>
  );
}
