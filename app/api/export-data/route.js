export const dynamic = 'force-dynamic';

import { supabaseAdmin } from '@/lib/supabase-admin';

export async function GET(request) {
  try {
    const authHeader = request.headers.get('authorization') || '';
    const token = authHeader.replace('Bearer ', '');
    if (!token) return Response.json({ error: 'Non authentifié.' }, { status: 401 });

    const { data: authData, error: authError } = await supabaseAdmin.auth.getUser(token);
    if (authError || !authData?.user) return Response.json({ error: 'Session invalide.' }, { status: 401 });
    const userId = authData.user.id;
    const userEmail = authData.user.email;

    const [profile, playerListings, clubNeeds, staffListings, playerSearches, messages, conversations, recommendationsReceived, recommendationsWritten, favorites, privateData, devices, blocked, posts, equipe, interets, missions, inscriptions, essais, visites] = await Promise.all([
      supabaseAdmin.from('profiles').select('*').eq('id', userId).maybeSingle(),
      supabaseAdmin.from('player_listings').select('*').eq('owner_id', userId),
      supabaseAdmin.from('club_needs').select('*').eq('owner_id', userId),
      supabaseAdmin.from('staff_listings').select('*').eq('owner_id', userId),
      supabaseAdmin.from('player_searches').select('*').eq('owner_id', userId),
      supabaseAdmin.from('messages').select('*').eq('sender_id', userId),
      supabaseAdmin.from('conversations').select('*').or(`participant_1.eq.${userId},participant_2.eq.${userId}`),
      supabaseAdmin.from('recommendations').select('*').eq('target_id', userId),
      supabaseAdmin.from('recommendations').select('*').eq('author_id', userId),
      supabaseAdmin.from('favorites').select('*').eq('owner_id', userId),
      supabaseAdmin.from('profils_prives').select('*').eq('id', userId).maybeSingle(),
      supabaseAdmin.from('appareils').select('created_at').eq('user_id', userId),
      supabaseAdmin.from('blocages').select('bloque, created_at').eq('bloqueur', userId),
      supabaseAdmin.from('posts').select('*').eq('author_id', userId),
      supabaseAdmin.from('equipe').select('*').or(`club.eq.${userId},membre.eq.${userId}`),
      supabaseAdmin.from('interets').select('siren, nom, ville, cree_le').eq('membre', userId),
      supabaseAdmin.from('missions').select('*').eq('club', userId),
      supabaseAdmin.from('missions_inscrits').select('mission, prenom, telephone, cree_le').eq('membre', userId),
      supabaseAdmin.from('essais').select('quand, lieu, statut, cree_le').eq('auteur', userId),
      supabaseAdmin.from('vues').select('cible, jour').eq('visiteur', userId),
    ]);

    const exportData = {
      export_genere_le: new Date().toISOString(),
      compte: { id: userId, email: userEmail },
      profil: profile.data,
      informations_privees: privateData.data,
      profils_joueur: playerListings.data,
      annonces_club: clubNeeds.data,
      profils_staff: staffListings.data,
      recherches_joueur: playerSearches.data,
      messages_envoyes: messages.data,
      conversations: conversations.data,
      recommandations_recues: recommendationsReceived.data,
      recommandations_ecrites: recommendationsWritten.data,
      favoris: favorites.data,
      appareils_avec_notifications: devices.data,
      membres_bloques: blocked.data,
      publications: posts.data,
      equipe: equipe.data,
      clubs_souhaites: interets.data,
      missions_creees: missions.data,
      missions_benevoles: inscriptions.data,
      essais_proposes: essais.data,
      profils_consultes: visites.data,
    };

    return new Response(JSON.stringify(exportData, null, 2), {
      headers: {
        'Content-Type': 'application/json',
        'Content-Disposition': 'attachment; filename="turnover-mes-donnees.json"',
      },
    });
  } catch (err) {
    console.error('Erreur export données:', err);
    return Response.json({ error: 'Erreur interne.' }, { status: 500 });
  }
}
