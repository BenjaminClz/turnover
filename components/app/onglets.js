'use client';

import dynamic from 'next/dynamic';
import { SkeletonList, SkeletonFeed, SkeletonProfile } from '@/components/Skeleton';

// Chaque écran est un fichier séparé : on ne télécharge que celui qu'on ouvre, puis les autres
// pendant que l'appareil ne fait rien. Avant, tout arrivait d'un bloc à l'ouverture.
const FICHIERS = {
  actualites: () => import('@/components/FeedTab'),
  joueur: () => import('@/components/PlayersTab'),
  club: () => import('@/components/ClubsTab'),
  staff: () => import('@/components/StaffTab'),
  recherche: () => import('@/components/SearchTab'),
  messages: () => import('@/components/MessagesTab'),
  profil: () => import('@/components/ProfilePage'),
  favoris: () => import('@/components/FavoritesTab'),
  galerie: () => import('@/components/GalleryTab'),
  abonnement: () => import('@/components/SubscriptionTab'),
  admin: () => import('@/components/AdminTab'),
  affiche: () => import('@/components/AfficheTab'),
  bloques: () => import('@/components/BlockedTab'),
};
const STAFF = ['sante', 'preparateur', 'entraineur', 'arbitre', 'benevole'];

export const precharger = (tab) => FICHIERS[STAFF.includes(tab) ? 'staff' : tab]?.().catch(() => {});

// Le premier écran part en même temps que le reste, sans attendre de savoir qui est connecté
if (typeof window !== 'undefined') precharger(new URLSearchParams(window.location.search).get('tab') || 'actualites');

// Les écrans principaux, une fois le premier affiché et si la connexion le permet
export function prechargerLaSuite(role) {
  if (navigator.connection?.saveData) return;
  const go = () => [role, 'recherche', 'messages', 'profil'].forEach(precharger);
  if ('requestIdleCallback' in window) requestIdleCallback(go, { timeout: 4000 }); else setTimeout(go, 2500);
}

const ecran = (tab, loading = () => <SkeletonList />) => dynamic(FICHIERS[tab], { ssr: false, loading });

export const FeedTab = ecran('actualites', () => <SkeletonFeed />);
export const PlayersTab = ecran('joueur', () => <SkeletonProfile />);
export const ClubsTab = ecran('club', () => <SkeletonProfile />);
export const StaffTab = ecran('staff');
export const SearchTab = ecran('recherche');
export const MessagesTab = ecran('messages');
export const ProfilePage = ecran('profil', () => <SkeletonProfile />);
export const FavoritesTab = ecran('favoris');
export const GalleryTab = ecran('galerie');
export const SubscriptionTab = ecran('abonnement');
export const AdminTab = ecran('admin');
export const AfficheTab = ecran('affiche');
export const BlockedTab = ecran('bloques');
export const AccountSettingsModal = dynamic(() => import('@/components/AccountSettingsModal'), { ssr: false });
