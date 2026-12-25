import { supabaseAdmin } from '@/lib/supabase-admin';

export const dynamic = 'force-dynamic';

// Chaque jour : une vraie lecture, pour que Supabase ne mette pas le projet en pause
export async function GET(req) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get('authorization') !== `Bearer ${secret}`) {
    return new Response('Unauthorized', { status: 401 });
  }
  const { error } = await supabaseAdmin.from('profiles').select('id').limit(1);
  return Response.json({ ok: !error, error: error?.message ?? null }, { status: error ? 500 : 200 });
}
