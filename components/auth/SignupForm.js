'use client';

import { useState, useEffect } from 'react';
import { createClient } from '@/lib/supabase-client';
import { Field, TextInput, Select, PrimaryButton } from '@/components/ui';
import PasswordInput from '@/components/auth/PasswordInput';
import { useSaisiePrecoce } from '@/lib/saisie';
import { ROLES } from '@/lib/constants';
import { geocodeAdresse } from '@/lib/geo';
import { contactQuery } from '@/lib/candidature';
import { lireNom, garderNom } from '@/lib/mon-nom';

const STAFF = ROLES.filter((r) => r.value !== 'joueur' && r.value !== 'club');
const GROUPS = [
  { key: 'joueur', label: 'Joueur' },
  { key: 'club', label: 'Club' },
  { key: 'staff', label: 'Staff' },
];
const TITLES = { joueur: 'Crée ton profil joueur', club: 'Inscris ton club', staff: 'Crée ton profil staff' };

// Les messages de Supabase arrivent en anglais : on les traduit en consignes claires
function signupErrorFr(message = '') {
  const m = message.toLowerCase();
  if (m.includes('already registered') || m.includes('already been registered')) return 'Un compte existe déjà avec cet e-mail. Connecte-toi ou réinitialise ton mot de passe.';
  if (m.includes('rate limit') || m.includes('security purposes')) return 'Trop de tentatives. Réessaie dans une minute.';
  if (m.includes('password')) return 'Ce mot de passe est trop faible. Choisis-en un plus long.';
  if (m.includes('email')) return "Cette adresse e-mail n'est pas acceptée. Vérifie qu'elle est bien écrite.";
  return "La création du compte a échoué. Réessaie dans un instant.";
}

// cible : la personne à contacter quand on arrive par « Postuler » ou « Contacter »
// invitation : { code, nom } quand on arrive par le lien d'une équipe
// interet : { siren, nom, ville } après « Je veux y jouer » ; fiche : { siren, nom, ville, attendu } du club à inscrire
// mini : le maillot à côté du titre, sur téléphone
export default function SignupForm({ initialRole = 'joueur', cible = null, invitation = null, interet = null, fiche = null, mini = null }) {
  const supabase = createClient();
  const suite = cible ? `/app${contactQuery({ role: initialRole, contact: cible.contact, annonce: cible.annonce })}` : invitation ? `/rejoindre/${invitation.code}` : interet ? '/app' : null;
  const [form, setForm] = useState({ nom: fiche?.nom || '', prenom: '', email: '', password: '', role: initialRole, telephone: '', adresse: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const formRef = useSaisiePrecoce((v) => setForm((f) => ({ ...f, ...v })));

  // Déjà connecté : inutile de s'inscrire, on ouvre directement la conversation
  useEffect(() => {
    if (!suite) return;
    supabase.auth.getSession().then(({ data }) => { if (data?.session) window.location.replace(suite); });
  }, []);

  useEffect(() => { const connu = lireNom(); if (connu) setForm((f) => (f.prenom || f.role === 'club' ? f : { ...f, prenom: connu })); }, []);
  // Le nom tapé s'écrit sur le maillot à côté (components/auth/CoteMaillot)
  useEffect(() => {
    const nom = form.role === 'club' ? form.nom : form.prenom;
    window.dispatchEvent(new CustomEvent('tv-maillot', { detail: { nom, role: form.role } }));
    if (form.role !== 'club' && form.prenom.trim()) garderNom(form.prenom);
  }, [form.nom, form.prenom, form.role]);

  const isClub = form.role === 'club';
  const group = isClub ? 'club' : form.role === 'joueur' ? 'joueur' : 'staff';
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
  const setGroup = (key) => {
    setError('');
    setForm((f) => ({ ...f, role: key === 'staff' ? STAFF[0].value : key }));
  };

  // Inscription : validation puis création du compte. Supabase envoie un email de
  // confirmation ; le compte n'est actif qu'une fois le lien du mail cliqué.
  const handleSignup = async (e) => {
    e.preventDefault();
    setError('');
    const nomOk = isClub ? form.nom.trim() : (form.prenom.trim() && form.nom.trim());
    if (!nomOk || !form.email.trim() || !form.password || !form.telephone.trim()) {
      setError('Tous les champs sont requis, y compris le téléphone.'); return;
    }
    if (isClub && !form.adresse.trim()) {
      setError("L'adresse des locaux du club est requise."); return;
    }
    if (form.password.length < 6) { setError('Le mot de passe doit faire au moins 6 caractères.'); return; }

    setLoading(true);
    // Pour un club, on géolocalise l'adresse des locaux avant de créer le compte,
    // pour que les joueurs puissent la situer sur la carte depuis leur domicile.
    let geo = null;
    if (isClub) {
      geo = await geocodeAdresse(form.adresse);
      if (!geo) {
        setLoading(false);
        setError("Adresse non reconnue. Vérifie l'orthographe (ex. « 12 rue du Stade, Annemasse »).");
        return;
      }
    }

    const nomComplet = isClub ? form.nom.trim() : `${form.prenom.trim()} ${form.nom.trim()}`;
    const { error: signUpError } = await supabase.auth.signUp({
      email: form.email,
      password: form.password,
      options: {
        emailRedirectTo: `${window.location.origin}/app`,
        data: {
          nom: nomComplet,
          prenom: isClub ? null : form.prenom.trim(),
          role: form.role,
          telephone: form.telephone,
          adresse: isClub ? form.adresse.trim() : null,
          latitude: isClub ? geo.latitude : null,
          longitude: isClub ? geo.longitude : null,
          // Gardé dans le compte : le mail de confirmation est souvent ouvert sur un autre appareil
          ...(cible && { candidature: { contact: cible.contact, annonce: cible.annonce, at: Date.now() } }),
          ...(invitation && !isClub && { rejoindre: invitation.code }),
          ...(interet && !isClub && { interet }),
          ...(fiche && isClub && { fiche: fiche.siren }),
        },
      },
    });
    setLoading(false);
    if (signUpError) { setError(signupErrorFr(signUpError.message)); return; }
    setSent(true);
    window.scrollTo(0, 0);
  };

  if (sent) {
    return (
      <div role="status">
        <h1>Regarde tes e-mails</h1>
        <p className="ts-auth-sub">
          Un lien de confirmation a été envoyé à <strong style={{ color: 'var(--text)' }}>{form.email}</strong>.
          Clique dessus pour activer ton compte.
          {cible && ` Tu pourras ensuite écrire à ${cible.nom}.`}
          {invitation && !isClub && ` Ton maillot t’attend dans le vestiaire de ${invitation.nom}.`}
        </p>
        <a href="/connexion" className="ts-link">Aller à la connexion</a>
      </div>
    );
  }

  return (
    <form ref={formRef} onSubmit={handleSignup}>
      {cible && (
        <p className="ts-cible">
          <strong>{cible.titre ? `Tu postules chez ${cible.nom}` : `Tu veux écrire à ${cible.nom}`}</strong>
          {cible.titre && <span>{cible.titre}</span>}
        </p>
      )}
      {!cible && (invitation || interet || fiche) && (
        <p className="ts-cible">
          {invitation && <><strong>{invitation.nom} t’attend dans son vestiaire</strong><span>Tu rejoins l’équipe dès que ton compte est activé.</span></>}
          {interet && <><strong>Tu veux jouer à {interet.nom}</strong><span>On le dira au club dès qu’il arrive sur Turnover.</span></>}
          {fiche && <><strong>{fiche.nom}{fiche.ville ? `, ${fiche.ville}` : ''}</strong><span>{fiche.attendu > 1 ? `${fiche.attendu} personnes veulent déjà y jouer. Inscris le club pour leur répondre.` : fiche.attendu ? 'Quelqu’un veut déjà y jouer. Inscris le club pour lui répondre.' : 'Inscris le club pour ouvrir son vestiaire.'}</span></>}
        </p>
      )}
      <div className="ts-auth-tete">
        <div>
          <h1>{TITLES[group]}</h1>
          <p className="ts-auth-sub">Déjà inscrit{'\u00a0'}? <a href={suite ? `/connexion?suite=${encodeURIComponent(suite)}` : '/connexion'}>Se connecter</a></p>
        </div>
        {mini}
      </div>

      <div className="ts-seg" role="group" aria-label="Type de compte">
        {GROUPS.map((g) => (
          <button key={g.key} type="button" aria-pressed={group === g.key} onClick={() => setGroup(g.key)}>{g.label}</button>
        ))}
      </div>

      {group === 'staff' && (
        <Field label="Ton rôle">
          <Select value={form.role} onChange={set('role')} options={STAFF} />
        </Field>
      )}
      {isClub ? (
        <>
          <Field label="Nom du club">
            <TextInput name="nom" required autoComplete="organization" value={form.nom} onChange={set('nom')} placeholder="RC Annemasse" />
          </Field>
          <Field label="Adresse des locaux" hint="Visible des joueurs, pour situer le club.">
            <TextInput name="adresse" required autoComplete="street-address" value={form.adresse} onChange={set('adresse')} placeholder="12 rue du Stade, Annemasse" />
          </Field>
        </>
      ) : (
        <div className="ts-duo">
          <Field label="Prénom">
            <TextInput name="prenom" required autoComplete="given-name" value={form.prenom} onChange={set('prenom')} />
          </Field>
          <Field label="Nom">
            <TextInput name="nom" required autoComplete="family-name" value={form.nom} onChange={set('nom')} />
          </Field>
        </div>
      )}
      <Field label="E-mail">
        <TextInput type="email" name="email" required autoComplete="email" value={form.email} onChange={set('email')} placeholder="toi@exemple.com" />
      </Field>
      <Field label="Téléphone">
        <TextInput type="tel" name="telephone" required autoComplete="tel" value={form.telephone} onChange={set('telephone')} placeholder="06 12 34 56 78" />
      </Field>
      <Field label="Mot de passe" hint="6 caractères minimum.">
        <PasswordInput name="password" required minLength={6} autoComplete="new-password" value={form.password} onChange={set('password')} />
      </Field>
      {error && <div className="ts-err" role="alert">{error}</div>}
      <PrimaryButton type="submit" size="lg" disabled={loading}>{loading ? 'Création du compte…' : 'Créer mon compte'}</PrimaryButton>
      <p className="ts-auth-alt">
        Turnover est réservé aux personnes de 18 ans et plus. En créant un compte, tu acceptes les <a href="/cgu">CGU</a> et la <a href="/confidentialite">politique de confidentialité</a>.
      </p>
    </form>
  );
}
