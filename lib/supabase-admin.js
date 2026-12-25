import { createClient } from '@supabase/supabase-js';

// Accès complet à la base, côté serveur uniquement (routes /api).
// no-store : sinon Next.js garde les réponses de Supabase en mémoire et la route
// travaille sur des données périmées (désabonnements, messages lus…).
export const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY,
  { global: { fetch: (url, options) => fetch(url, { ...options, cache: 'no-store' }) } }
);
