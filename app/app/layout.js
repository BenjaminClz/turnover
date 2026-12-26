import { preconnect } from 'react-dom';
import './app.css';

export const metadata = { robots: { index: false } };

export default function AppLayout({ children }) {
  // La connexion à la base s'ouvre pendant que la page se télécharge : une à trois centaines de millisecondes gagnées
  preconnect(new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).origin, { crossOrigin: 'anonymous' });
  return children;
}
