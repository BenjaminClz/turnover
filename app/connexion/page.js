import AuthShell from '@/components/auth/AuthShell';
import LoginForm from '@/components/auth/LoginForm';

export const metadata = { title: 'Se connecter — Turnover', robots: { index: false } };

export default function ConnexionPage() {
  return <AuthShell><LoginForm /></AuthShell>;
}
