'use client';

import { useState, useEffect } from 'react';
import { createClient } from '@/lib/supabase-client';

// Mon profil, plus mes informations privées (téléphone, choix d'e-mails) que je suis seul à pouvoir lire
async function fetchMyProfile(supabase, userId) {
  const [{ data: profil }, { data: prive }] = await Promise.all([
    supabase.from('profiles').select('*').eq('id', userId).single(),
    supabase.from('profils_prives').select('telephone, email_messages, email_offres').eq('id', userId).maybeSingle(),
  ]);
  if (!profil) return null;
  return { ...profil, ...prive, telephone: prive?.telephone ?? profil.telephone };
}

export function useUser() {
  const supabase = createClient();
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [suspended, setSuspended] = useState(false);

  const refreshProfile = async (userId) => {
    setProfile(await fetchMyProfile(supabase, userId));
  };

  useEffect(() => {
    let active = true;

    const load = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!active) return;
      if (!session) {
        setUser(null); setProfile(null); setLoading(false);
        return;
      }
      const profileData = await fetchMyProfile(supabase, session.user.id);
      if (!active) return;

      if (profileData?.suspended) {
        setSuspended(true);
        await supabase.auth.signOut();
        setUser(null); setProfile(null); setLoading(false);
        return;
      }

      setUser(session.user);
      setProfile(profileData || null);
      setLoading(false);
    };

    load();

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!session) {
        setUser(null); setProfile(null); setLoading(false);
      } else {
        load();
      }
    });

    return () => { active = false; listener.subscription.unsubscribe(); };
  }, []);

  return { user, profile, loading, refreshProfile, suspended };
}
