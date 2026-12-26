import { ImageResponse } from 'next/og';
import { supaGet } from '@/lib/publicPage';
import { fetchImageDataUrl } from '@/lib/og';
import { cleanId } from '@/lib/candidature';
import { Affiche, FORMATS, loadAfficheFonts } from '@/lib/affiche';

// Image à partager pour une annonce : /c/<club>/affiche/<annonce>?format=story ou publication
export async function GET(request, { params }) {
  const url = new URL(request.url);
  const format = FORMATS[url.searchParams.get('format')] ? url.searchParams.get('format') : 'story';
  const [clubId, needId] = [cleanId(params.id), cleanId(params.annonce)];
  if (!clubId || !needId) return new Response('Annonce introuvable', { status: 404 });

  const [clubs, needs] = await Promise.all([
    supaGet(`public_club_profiles?id=eq.${clubId}&select=id,nom,avatar_path`, 0),
    supaGet(`public_club_needs?id=eq.${needId}&owner_id=eq.${clubId}&select=*`, 0),
  ]);
  const [club, need] = [clubs?.[0], needs?.[0]];
  if (!club || !need) return new Response('Annonce introuvable', { status: 404 });

  const [logo, fonts] = await Promise.all([
    fetchImageDataUrl(club.avatar_path ? `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/avatars/${club.avatar_path}` : null),
    loadAfficheFonts(url.origin),
  ]);
  return new ImageResponse(<Affiche club={club} need={need} logo={logo} format={format} />, {
    ...FORMATS[format],
    fonts,
    headers: { 'Cache-Control': 'public, max-age=300, s-maxage=3600' },
  });
}
