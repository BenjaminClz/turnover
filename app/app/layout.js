import './app.css';
import GoogleMaps from '@/components/GoogleMaps';

export const metadata = { robots: { index: false } };

export default function AppLayout({ children }) {
  return <><GoogleMaps />{children}</>;
}
