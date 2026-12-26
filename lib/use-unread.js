'use client';

import { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase-client';

// Nombre de messages non lus, pour l'onglet Messages, la bulle et l'icône de l'application.
// Les candidatures qu'un club gratuit n'a pas débloquées ne comptent pas : il ne peut pas les lire.
export function useUnread({ user, role, isActive, hidden }) {
  const supabase = createClient();
  const [rows, setRows] = useState([]);

  const refresh = async () => {
    if (!user?.id) return;
    const { data } = await supabase.from('messages')
      .select('id, sender_id, conversations!inner(unlocked_by_club)')
      .neq('sender_id', user.id).is('read_at', null).limit(100);
    if (data) setRows(data);
  };

  useEffect(() => {
    if (!user?.id) return undefined;
    refresh();
    const channel = supabase.channel(`non-lus:${user.id}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'notifications', filter: `user_id=eq.${user.id}` }, refresh)
      .subscribe();
    const onVisible = () => { if (document.visibilityState === 'visible') refresh(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => { document.removeEventListener('visibilitychange', onVisible); supabase.removeChannel(channel); };
  }, [user?.id]);

  const count = rows.filter((m) => !hidden.has(m.sender_id) && (role !== 'club' || isActive || m.conversations?.unlocked_by_club)).length;
  useEffect(() => {
    if (count > 0) navigator.setAppBadge?.(count).catch(() => {});
    else navigator.clearAppBadge?.().catch(() => {});
  }, [count]);

  return { count, refresh };
}
