'use client';

import { useState, useEffect, useRef } from 'react';
import { createClient } from '@/lib/supabase-client';

// ---------------------------------------------------------------------------
// Installer Turnover sur l'appareil
// ---------------------------------------------------------------------------
function platformOf() {
  const ua = navigator.userAgent;
  if (/iPhone|iPod/.test(ua)) return 'iphone';
  if (/iPad/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return 'ipad';
  if (/Android/.test(ua)) return 'android';
  return 'ordinateur';
}

// canPrompt : le navigateur sait installer en un clic (Chrome, Edge, Android). Ailleurs, on explique.
export function useInstall() {
  const [state, setState] = useState({ ready: false, installed: false, canPrompt: false, platform: null });
  const read = () => setState({
    ready: true,
    installed: window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true,
    canPrompt: Boolean(window.__tvInstall),
    platform: platformOf(),
  });

  useEffect(() => {
    read();
    window.addEventListener('tv-install', read);
    return () => window.removeEventListener('tv-install', read);
  }, []);

  const install = async () => {
    const event = window.__tvInstall;
    if (!event) return false;
    event.prompt();
    const { outcome } = await event.userChoice;
    window.__tvInstall = null; // l'invitation ne sert qu'une fois
    read();
    return outcome === 'accepted';
  };
  return { ...state, install };
}

// ---------------------------------------------------------------------------
// Notifications sur l'appareil
// ---------------------------------------------------------------------------
const toBytes = (base64url) => {
  const raw = atob(base64url.replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
};

async function callPush(method, body) {
  const { data } = await createClient().auth.getSession();
  const res = await fetch('/api/push', {
    method,
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${data?.session?.access_token}` },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`Notifications : ${res.status}`);
}

const supported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

// status : loading, unavailable, install (iPhone : à installer d'abord), denied, off, on
export function usePush(user) {
  const [status, setStatus] = useState('loading');
  const [emails, setEmails] = useState(false);
  const keyRef = useRef(null);

  useEffect(() => {
    if (!user?.id) return;
    let active = true;
    (async () => {
      const infos = await (await fetch('/api/push')).json();
      if (!active) return;
      setEmails(infos.emails === true);
      keyRef.current = infos.cle;
      if (!infos.cle) { setStatus('unavailable'); return; }
      if (!supported()) {
        const ios = ['iphone', 'ipad'].includes(platformOf());
        const standalone = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
        setStatus(ios && !standalone ? 'install' : 'unavailable');
        return;
      }
      const registration = await navigator.serviceWorker.register('/sw.js');
      const sub = await registration.pushManager.getSubscription();
      if (!active) return;
      if (Notification.permission === 'denied') { setStatus('denied'); return; }
      if (!sub || Notification.permission !== 'granted') { setStatus('off'); return; }
      setStatus('on');
      // L'adresse d'un appareil peut changer : on la renvoie une fois par visite
      const seen = `tv-appareil-${user.id}`;
      if (sessionStorage.getItem(seen) !== sub.endpoint) {
        await callPush('POST', { subscription: sub.toJSON() });
        sessionStorage.setItem(seen, sub.endpoint);
      }
    })().catch((err) => {
      console.error('Notifications :', err);
      if (active) setStatus((s) => (s === 'loading' ? 'unavailable' : s));
    });
    return () => { active = false; };
  }, [user?.id]);

  const enable = async () => {
    // La demande doit partir directement du clic, avant toute attente (règle de Safari)
    const permission = await Notification.requestPermission();
    if (permission !== 'granted') { setStatus(permission === 'denied' ? 'denied' : 'off'); return false; }
    const registration = await navigator.serviceWorker.ready;
    const options = { userVisibleOnly: true, applicationServerKey: toBytes(keyRef.current) };
    let sub;
    try {
      sub = await registration.pushManager.subscribe(options);
    } catch {
      // Ancien abonnement signé avec une autre clé
      await (await registration.pushManager.getSubscription())?.unsubscribe();
      sub = await registration.pushManager.subscribe(options);
    }
    await callPush('POST', { subscription: sub.toJSON() });
    setStatus('on');
    return true;
  };

  const disable = async () => { await forgetDevice(); setStatus('off'); };

  return { status, emails, enable, disable };
}

// À la déconnexion aussi : la personne suivante sur cet appareil ne doit pas recevoir ces messages
export async function forgetDevice() {
  if (!supported()) return;
  const sub = await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription();
  if (!sub) return;
  await callPush('DELETE', { endpoint: sub.endpoint }).catch(() => {});
  await sub.unsubscribe();
}
