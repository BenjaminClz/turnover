import AuthShell from '@/components/auth/AuthShell';
import LoginForm from '@/components/auth/LoginForm';
import { safeNext } from '@/lib/candidature';

export const metadata = { title: 'Se connecter — Turnover', robots: { index: false } };

// ?suite= : la page de l'application à ouvrir une fois connecté (conversation, candidature…)
export default function ConnexionPage({ searchParams }) {
  const suite = safeNext(searchParams?.suite);
  const signupHref = suite.includes('contact=') ? suite.replace('/app', '/inscription') : '/inscription';
  return <AuthShell><LoginForm suite={suite} signupHref={signupHref} /></AuthShell>;
}
