'use client';

import { reprendreInteret, enregistrer } from '@/lib/interets';

// Ce que la personne voulait faire avant de créer son compte : rejoindre une équipe, ou signaler
// qu'elle veut jouer dans un club. Gardé dans le compte, car le mail de confirmation est souvent
// ouvert sur un autre appareil. Renvoie une phrase à afficher, ou null.
export async function reprendreIntentions(supabase, user, profile) {
  const { rejoindre, interet } = user.user_metadata || {};
  let message = null;
  if (profile.role !== 'club') {
    if (/^[a-z0-9]{10}$/.test(rejoindre || '')) {
      const { data: club, error } = await supabase.rpc('rejoindre_club', { p_code: rejoindre });
      if (!error && club) {
        const { data } = await supabase.from('profiles').select('nom').eq('id', club).maybeSingle();
        message = `Bienvenue dans le vestiaire${data?.nom ? ` de ${data.nom}` : ''}`;
      }
    }
    if (/^\d{9}$/.test(interet?.siren || '')) {
      const note = await enregistrer(supabase, user.id, { siren: interet.siren, nom: String(interet.nom).slice(0, 120), ville: interet.ville }).then(() => true, () => false);
      if (note) message ||= `C’est noté\u00a0: tu veux jouer à ${interet.nom}`;
    }
    const local = await reprendreInteret(supabase, user.id).catch(() => null);
    if (local) message ||= `C’est noté\u00a0: tu veux jouer à ${local.nom}`;
  }
  if (rejoindre || interet) await supabase.auth.updateUser({ data: { rejoindre: null, interet: null } });
  return message;
}
