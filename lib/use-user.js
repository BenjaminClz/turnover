'use client';

import { useState, useEffect, useRef } from 'react';
import { createClient } from '@/lib/supabase-client';
import { lire, garder, oublier } from '@/lib/memoire';

const TIMEOUT = 8000;      // au-delà, on considère que la base ne répond pas
const RETRY_DELAY = 4000;  // puis on réessaie, tant que l'écran d'ouverture est affiché

const withTimeout = (promise) => Promise.race([
  promise,
  new Promise((_, reject) => { setTimeout(() => reject(new Error('Pas de réponse')), TIMEOUT); }),
]);

// Mon profil, plus mes informations privées (téléphone, choix d'e-mails) que je suis seul à pouvoir lire.
// Lève une erreur si la base ne répond pas : à ne pas confondre avec un profil absent.
async function fetchMyProfile(supabase, userId) {
  const [{ data: profil, error }, { data: prive }] = await withTimeout(Promise.all([
    supabase.from('profiles').select('*').eq('id', userId).maybeSingle(),
    supabase.from('profils_prives').select('telephone, email_messages, email_offres').eq('id', userId).maybeSingle(),
  ]));
  if (error) throw error;
  if (!profil) throw new Error('Profil introuvable');
  return { ...profil, ...prive, telephone: prive?.telephone ?? profil.telephone };
}

export function useUser() {
  const supabase = createClient();
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [suspended, setSuspended] = useState(false);
  const [failed, setFailed] = useState(false); // rien n'a pu être chargé : l'écran d'ouverture le dit
  const retryRef = useRef(() => {});

  const refreshProfile = async (userId) => {
    try { const p = await fetchMyProfile(supabase, userId); garder(userId, 'profil', p); setProfile(p); } catch { /* on garde le profil déjà affiché */ }
  };
  // Un réglage vient d'être enregistré : l'écran suit sans relire tout le profil
  const majProfil = (champs) => setProfile((p) => { const suite = { ...p, ...champs }; garder(p.id, 'profil', suite); return suite; });

  useEffect(() => {
    let active = true;
    let loaded = false;
    let timer;

    const signedOut = () => { oublier(); loaded = false; setUser(null); setProfile(null); setLoading(false); };

    const load = async () => {
      clearTimeout(timer);
      try {
        const { data: { session }, error } = await withTimeout(supabase.auth.getSession());
        if (!active) return;
        // Réseau coupé pendant le renouvellement de la session : la personne n'est pas déconnectée
        if (!session && error?.name === 'AuthRetryableFetchError') throw error;
        if (!session) { signedOut(); return; }

        // Déjà venu sur cet appareil : on affiche tout de suite, la version à jour arrive juste après
        const connu = !loaded && lire(session.user.id, 'profil');
        if (connu) { setUser(session.user); setProfile(connu); setLoading(false); }

        let profileData;
        try {
          profileData = await fetchMyProfile(supabase, session.user.id);
        } catch (err) {
          // Session refusée par la base alors qu'elle semble valable ici : l'horloge de l'appareil
          // est en retard, donc le renouvellement automatique ne s'est pas déclenché.
          if (!/^PGRST30/.test(err?.code || '')) throw err;
          const { error: refreshError } = await withTimeout(supabase.auth.refreshSession());
          if (refreshError) throw refreshError;
          profileData = await fetchMyProfile(supabase, session.user.id);
        }
        if (!active) return;

        if (profileData.suspended) {
          setSuspended(true);
          await supabase.auth.signOut();
          signedOut();
          return;
        }

        loaded = true;
        garder(session.user.id, 'profil', profileData);
        setUser(session.user);
        setProfile(profileData);
        setFailed(false);
        setLoading(false);
      } catch (err) {
        if (!active || loaded) return; // déjà affiché : une coupure passagère ne doit rien effacer
        console.error('Ouverture de Turnover :', err);
        setFailed(true);
        clearTimeout(timer);
        timer = setTimeout(load, RETRY_DELAY);
      }
    };

    retryRef.current = load;
    load();

    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT') signedOut();
      else if (session && event !== 'INITIAL_SESSION') load(); // la première lecture est déjà lancée ci-dessus
    });
    const onOnline = () => { if (!loaded) load(); };
    window.addEventListener('online', onOnline);

    return () => {
      active = false;
      clearTimeout(timer);
      listener.subscription.unsubscribe();
      window.removeEventListener('online', onOnline);
    };
  }, []);

  return { user, profile, loading, refreshProfile, majProfil, suspended, failed, retry: () => retryRef.current() };
}
