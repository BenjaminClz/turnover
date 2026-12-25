import { supabaseAdmin } from '@/lib/supabase-admin';
import { checkUnsubscribe, LISTES } from '@/lib/email';

export const dynamic = 'force-dynamic';

// Appelée par le bouton de /desabonnement, ou directement par la messagerie (désabonnement en un clic).
// En POST seulement : les antivirus qui ouvrent les liens des e-mails ne désabonnent personne.
export async function POST(request) {
  const q = new URL(request.url).searchParams;
  const [u, l, k] = [q.get('u'), q.get('l'), q.get('k')];
  if (!checkUnsubscribe(u, l, k)) return Response.json({ error: 'Lien non valable.' }, { status: 400 });

  const { error } = await supabaseAdmin.from('profils_prives').upsert({ id: u, [LISTES[l].colonne]: false }, { onConflict: 'id' });
  if (error) console.error('Désabonnement :', error);

  if ((request.headers.get('accept') || '').includes('text/html')) {
    return new Response(null, { status: 303, headers: { Location: `/desabonnement?l=${l}&${error ? 'erreur' : 'ok'}=1` } });
  }
  return Response.json({ ok: !error }, { status: error ? 500 : 200 });
}
