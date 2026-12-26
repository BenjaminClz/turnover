import { supaGet } from '@/lib/lecture';
import { lireAnnuaire, DEPARTEMENTS } from '@/lib/annuaire';
import { cheminClub } from '@/lib/club';
import { SITE_URL } from '@/lib/site';

// Régénéré au plus toutes les heures : assez frais pour Google, sans solliciter Supabase à chaque visite
export const revalidate = 3600;

export default async function sitemap() {
  const now = new Date();
  const staticPages = [
    { url: `${SITE_URL}/`, lastModified: now, changeFrequency: 'daily', priority: 1 },
    { url: `${SITE_URL}/clubs`, lastModified: now, changeFrequency: 'daily', priority: 0.9 },
    { url: `${SITE_URL}/inscription`, changeFrequency: 'monthly', priority: 0.7 },
    { url: `${SITE_URL}/installer`, changeFrequency: 'yearly', priority: 0.3 },
    { url: `${SITE_URL}/mentions-legales`, changeFrequency: 'yearly', priority: 0.2 },
    { url: `${SITE_URL}/cgu`, changeFrequency: 'yearly', priority: 0.2 },
    { url: `${SITE_URL}/confidentialite`, changeFrequency: 'yearly', priority: 0.2 },
  ];

  const [players, clubs, needs, annuaire] = await Promise.all([
    supaGet('public_player_profiles?select=id&limit=5000', 3600),
    supaGet('public_club_profiles?select=*&limit=5000', 3600),
    supaGet('public_club_needs?select=owner_id,created_at&order=created_at.desc&limit=5000', 3600),
    lireAnnuaire(),
  ]);

  // Date de la dernière annonce de chaque club : signale à Google que la page a changé
  const lastNeed = {};
  for (const n of needs || []) if (!lastNeed[n.owner_id]) lastNeed[n.owner_id] = n.created_at;

  const clubPages = (clubs || []).map((c) => ({
    url: `${SITE_URL}${cheminClub(c)}`,
    ...(lastNeed[c.id] && { lastModified: new Date(lastNeed[c.id]) }),
    changeFrequency: 'weekly',
    // Les clubs qui recrutent passent devant
    priority: lastNeed[c.id] ? 0.8 : 0.5,
  }));

  const playerPages = (players || []).map((p) => ({
    url: `${SITE_URL}/j/${p.id}`,
    changeFrequency: 'weekly',
    priority: 0.6,
  }));

  const presents = new Set(annuaire.clubs.map((c) => c[3]));
  const depPages = DEPARTEMENTS.filter((d) => presents.has(d.code)).map((d) => ({ url: `${SITE_URL}/clubs/${d.slug}`, changeFrequency: 'weekly', priority: 0.7 }));

  return [...staticPages, ...depPages, ...clubPages, ...playerPages];
}
