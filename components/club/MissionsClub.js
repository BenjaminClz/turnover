'use client';

import { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase-client';
import { Field, TextInput, TextArea } from '@/components/ui';
import ConfirmDialog from '@/components/ConfirmDialog';
import { SkeletonList } from '@/components/Skeleton';
import { creneau, cleJour, instantParis, Jour } from '@/lib/dates';
import { afficherTelephone } from '@/lib/telephone';
import { SITE_URL } from '@/lib/site';

const IDEES = ['Buvette', 'Grillades', 'Installer le terrain', 'Table de marque', 'Transport des jeunes', 'Rangement'];
const SEMAINE = 7 * 24 * 60 * 60 * 1000;
const hm = (d) => new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', hour: '2-digit', minute: '2-digit' }).format(new Date(d));
const samedi = () => { const d = new Date(); d.setDate(d.getDate() + ((6 - d.getDay() + 7) % 7 || 7)); return cleJour(d); };
const lien = (m) => `${SITE_URL}/m/${m.id}`;

export const messageMission = (m, inscrits) => {
  const n = m.places - inscrits;
  return `${m.titre}\n${creneau(m)}${m.lieu ? `, ${m.lieu}` : ''}\n${n > 1 ? `Il manque ${n} personnes` : 'Il manque 1 personne'}. Tu t’inscris ici en dix secondes, sans compte :\n${lien(m)}`;
};

export default function MissionsClub({ user, profile, showToast }) {
  const supabase = createClient();
  const [missions, setMissions] = useState(null);
  const [form, setForm] = useState(null);
  const [busy, setBusy] = useState(false);
  const [aSupprimer, setASupprimer] = useState(null);
  const [nouvelle, setNouvelle] = useState(null); // vient d'être créée : on met le partage en avant

  const charger = async () => {
    const { data, error } = await supabase.from('missions').select('*, missions_inscrits(id, prenom, telephone, membre, cree_le)')
      .eq('club', user.id).gte('debut', new Date(Date.now() - 60 * 24 * 36e5).toISOString()).order('debut');
    if (error) showToast('Les missions n’ont pas pu être chargées.');
    setMissions(data || []);
  };
  useEffect(() => { charger(); }, []);

  const vide = () => ({ titre: '', date: samedi(), de: '13:00', a: '17:00', places: 4, lieu: missions?.at(-1)?.lieu || profile.adresse || '', details: '' });
  const depuis = (m, decalage = 0) => {
    const d = new Date(new Date(m.debut).getTime() + decalage);
    return { id: decalage ? undefined : m.id, titre: m.titre, date: cleJour(d), de: hm(m.debut), a: m.fin ? hm(m.fin) : '', places: m.places, lieu: m.lieu || '', details: m.details || '' };
  };
  // « Refaire » : la même, au prochain jour semblable à venir
  const refaire = (m) => setForm(depuis(m, Math.max(1, Math.ceil((Date.now() - new Date(m.debut).getTime()) / SEMAINE)) * SEMAINE));

  const enregistrer = async (e) => {
    e.preventDefault();
    const debut = instantParis(form.date, form.de);
    let fin = form.a ? instantParis(form.date, form.a) : null;
    if (fin && fin <= debut) fin = new Date(fin.getTime() + 24 * 36e5); // se termine après minuit
    if (debut < new Date()) { showToast('Choisis une date à venir.'); return; }
    const ligne = { titre: form.titre.trim(), debut: debut.toISOString(), fin: fin?.toISOString() || null, places: Math.min(50, Math.max(1, Number(form.places) || 1)), lieu: form.lieu.trim() || null, details: form.details.trim() || null };
    setBusy(true);
    const { data, error } = form.id
      ? await supabase.from('missions').update(ligne).eq('id', form.id).select().single()
      : await supabase.from('missions').insert({ ...ligne, club: user.id }).select().single();
    setBusy(false);
    if (error) { showToast('La mission n’a pas été enregistrée. Réessaie.'); return; }
    if (!form.id) setNouvelle(data.id);
    setForm(null);
    showToast(form.id ? 'Mission modifiée' : 'Mission en ligne. Envoie le lien dans ton groupe.');
    charger();
  };
  const supprimer = async () => {
    const { error } = await supabase.from('missions').delete().eq('id', aSupprimer.id);
    setASupprimer(null);
    if (error) showToast('La mission n’a pas été supprimée. Réessaie.'); else charger();
  };
  const retirer = async (i) => {
    const { error } = await supabase.from('missions_inscrits').delete().eq('id', i.id);
    if (error) showToast('Réessaie dans un instant.'); else charger();
  };
  const partager = async (m) => {
    const texte = messageMission(m, m.missions_inscrits.length);
    if (navigator.share && window.matchMedia('(pointer: coarse)').matches) { try { await navigator.share({ text: texte }); return; } catch (err) { if (err?.name === 'AbortError') return; } }
    try { await navigator.clipboard.writeText(texte); showToast('Message copié\u00a0: colle-le dans ton groupe.'); } catch { showToast('La copie n’a pas fonctionné.'); }
  };

  if (!missions) return <SkeletonList count={2} />;
  const maintenant = Date.now();
  const finie = (m) => new Date(m.fin || new Date(m.debut).getTime() + 3 * 36e5) < maintenant;
  const aVenir = missions.filter((m) => !finie(m)), passees = missions.filter(finie).reverse().slice(0, 5);

  return (
    <div className="ta-vue">
      <div className="ta-vue-tete">
        <div>
          <h2 className="tv-page-title">Bénévoles</h2>
          <p className="ta-lead">Dis ce qu’il faut faire et combien vous devez être. Tu envoies un seul lien dans ton groupe, chacun s’inscrit sans créer de compte, et tu vois qui vient.</p>
        </div>
        {!form && <button type="button" className="tv-b tv-b-primary tv-b-lg" onClick={() => setForm(vide())}>Nouvelle mission</button>}
      </div>

      {form && (
        <form className="tv-panel ta-mission-form" onSubmit={enregistrer}>
          <Field label="Mission"><TextInput value={form.titre} onChange={(e) => setForm({ ...form, titre: e.target.value })} placeholder="Buvette du match" minLength={3} maxLength={80} required /></Field>
          {!form.id && !form.titre && <div className="ta-chips">{IDEES.map((i) => <button key={i} type="button" onClick={() => setForm({ ...form, titre: i })}>{i}</button>)}</div>}
          <div className="ta-mission-quand">
            <Field label="Jour"><TextInput type="date" value={form.date} min={cleJour(new Date())} onChange={(e) => setForm({ ...form, date: e.target.value })} required /></Field>
            <Field label="De"><TextInput type="time" value={form.de} onChange={(e) => setForm({ ...form, de: e.target.value })} required /></Field>
            <Field label="À"><TextInput type="time" value={form.a} onChange={(e) => setForm({ ...form, a: e.target.value })} /></Field>
            <Field label="Personnes"><TextInput type="number" inputMode="numeric" min={1} max={50} value={form.places} onChange={(e) => setForm({ ...form, places: e.target.value })} required /></Field>
          </div>
          <Field label="Lieu"><TextInput value={form.lieu} onChange={(e) => setForm({ ...form, lieu: e.target.value })} maxLength={160} placeholder="Stade, club-house…" /></Field>
          <Field label="À savoir (facultatif)"><TextArea value={form.details} onChange={(e) => setForm({ ...form, details: e.target.value })} maxLength={1000} placeholder="Ce qu’il y a à faire, à apporter, à qui s’adresser." /></Field>
          <div className="ta-actions" style={{ marginTop: 4 }}>
            <button className="tv-b tv-b-primary tv-b-lg" disabled={busy}>{busy ? 'Un instant…' : form.id ? 'Enregistrer' : 'Mettre en ligne'}</button>
            <button type="button" className="tv-b tv-b-secondary tv-b-lg" onClick={() => setForm(null)}>Annuler</button>
          </div>
        </form>
      )}

      {aVenir.length === 0 && !form && <p className="ta-none">Aucune mission à venir.</p>}
      <ul className="ta-missions">
        {aVenir.map((m) => {
          const n = m.missions_inscrits.length;
          return (
            <li key={m.id} data-nouvelle={nouvelle === m.id || undefined}>
              <div className="ta-mission-tete">
                <div><h3>{m.titre}</h3><p>{creneau(m)}{m.lieu ? `, ${m.lieu}` : ''}</p></div>
                <p className="ta-mission-n" data-complet={n >= m.places || undefined}><b>{n}</b> sur {m.places}</p>
              </div>
              {n > 0 && (
                <ul className="ta-inscrits">
                  {m.missions_inscrits.map((i) => (
                    <li key={i.id}>
                      <b>{i.prenom}</b>
                      {i.telephone && <a href={`tel:${i.telephone}`}>{afficherTelephone(i.telephone)}</a>}
                      <button type="button" className="ta-textlink" onClick={() => retirer(i)} aria-label={`Retirer ${i.prenom}`}>Retirer</button>
                    </li>
                  ))}
                </ul>
              )}
              <div className="ta-ad-actions">
                {n < m.places && <button type="button" className="tv-b tv-b-primary" onClick={() => partager(m)}>Envoyer au groupe</button>}
                <a className="tv-b tv-b-secondary" href={`/m/${m.id}`} target="_blank" rel="noopener noreferrer">Voir la page</a>
                <button type="button" className="tv-b tv-b-secondary" onClick={() => { setForm(depuis(m)); window.scrollTo({ top: 0, behavior: 'smooth' }); }}>Modifier</button>
                <button type="button" className="tv-b tv-b-secondary" onClick={() => setASupprimer(m)}>Supprimer</button>
              </div>
            </li>
          );
        })}
      </ul>

      {passees.length > 0 && (
        <>
          <h3 className="tv-h3" style={{ marginTop: 48 }}>Terminées</h3>
          <ul className="ta-missions ta-missions-passees">
            {passees.map((m) => (
              <li key={m.id}>
                <div className="ta-mission-tete"><div><h3>{m.titre}</h3><p>{Jour(m.debut)}, {m.missions_inscrits.length} sur {m.places}</p></div>
                  <button type="button" className="tv-b tv-b-secondary" onClick={() => { refaire(m); window.scrollTo({ top: 0, behavior: 'smooth' }); }}>Refaire</button></div>
              </li>
            ))}
          </ul>
        </>
      )}

      <ConfirmDialog
        open={!!aSupprimer} title={`Supprimer «\u00a0${aSupprimer?.titre}\u00a0»\u00a0?`} confirmLabel="Supprimer" onConfirm={supprimer} onCancel={() => setASupprimer(null)}
        message={aSupprimer?.missions_inscrits.length ? `${aSupprimer.missions_inscrits.map((i) => i.prenom).join(', ')} : pense à les prévenir, leur numéro disparaît avec la mission.` : 'Le lien ne marchera plus.'}
      />
    </div>
  );
}
