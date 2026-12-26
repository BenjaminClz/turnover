// Lecture des données publiques de Supabase avec la clé publique (anon). Sans dépendance : utilisable partout,
// y compris dans les images d'aperçu.
const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

export const publicUrl = (bucket, path) => (path ? `${SUPABASE_URL}/storage/v1/object/public/${bucket}/${path}` : null);

// `revalidate` : durée en secondes pendant laquelle la même réponse est réutilisée
export async function supaGet(pathAndQuery, revalidate = 600) {
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/${pathAndQuery}`, {
      headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}` },
      next: { revalidate },
    });
    return res.ok ? await res.json() : null;
  } catch {
    return null;
  }
}
