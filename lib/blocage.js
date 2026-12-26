'use client';

import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { createClient } from '@/lib/supabase-client';

// Membres bloqués. `hidden` contient aussi ceux qui m'ont bloqué : aucun des deux ne voit l'autre.
// Le refus des messages se fait dans la base (migration 19) ; ici, on masque.
const VIDE = { available: false, hidden: new Set(), mine: [] };
export const BlocageContext = createContext({ ...VIDE, block: async () => false, unblock: async () => false });
export const useBlocage = () => useContext(BlocageContext);

// Appelé une seule fois, par la page de l'espace connecté, qui partage le résultat
export function useBlocageState(user, showToast) {
  const supabase = createClient();
  const [state, setState] = useState(VIDE);

  const load = async () => {
    const [{ data: ids, error }, { data: mine }] = await Promise.all([
      supabase.rpc('comptes_masques'),
      supabase.from('blocages').select('bloque, created_at, profil:profiles!blocages_bloque_fkey(id, nom, avatar_path, role)').eq('bloqueur', user.id).order('created_at', { ascending: false }),
    ]);
    if (error) return; // base pas encore à jour : le blocage reste caché
    setState({ available: true, hidden: new Set(ids || []), mine: mine || [] });
  };
  useEffect(() => { if (user?.id) load(); }, [user?.id]);

  return useMemo(() => ({
    ...state,
    block: async (id, nom) => {
      const { error } = await supabase.from('blocages').insert({ bloqueur: user.id, bloque: id });
      if (error && error.code !== '23505') { showToast("Le blocage n'a pas été enregistré. Réessaie."); return false; }
      await load();
      showToast(`Tu as bloqué ${nom}.`);
      return true;
    },
    unblock: async (id, nom) => {
      const { error } = await supabase.from('blocages').delete().eq('bloqueur', user.id).eq('bloque', id);
      if (error) { showToast("Le déblocage n'a pas été enregistré. Réessaie."); return false; }
      await load();
      showToast(`Tu as débloqué ${nom}.`);
      return true;
    },
  }), [state, user?.id]);
}
