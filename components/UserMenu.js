'use client';

import { useState, useEffect, useRef } from 'react';
import { Badge } from '@/components/ui';

const initials = (name) => (name || '?').split(' ').map((w) => w[0]).filter(Boolean).slice(0, 2).join('').toUpperCase();

export default function UserMenu({ nom, roleLabel, showSubscription, onSubscription, onEditAccount, onInstall, onBlocked, onExport, onDeleteRequest, onLogout }) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);

  useEffect(() => {
    const onClickOutside = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [open]);

  return (
    <div ref={wrapRef} style={{ position: 'relative' }}>
      <button
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label={`Menu du compte, ${nom}`}
        style={{ display: 'flex', alignItems: 'center', gap: 8, background: 'transparent', border: 'none', cursor: 'pointer', padding: '4px 6px', borderRadius: 8 }}
      >
        <div style={{ width: 30, height: 30, borderRadius: '50%', background: 'var(--surface-2)', border: '1px solid var(--line)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 600, color: 'var(--text-2)', fontSize: 12, flexShrink: 0 }}>
          {initials(nom)}
        </div>
        <span className="ta-um-wide" style={{ fontSize: 14, color: 'var(--text)', fontWeight: 600, whiteSpace: 'nowrap' }}>{nom}</span>
        <span className="ta-um-wide"><Badge>{roleLabel}</Badge></span>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#A4B0A6" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ transform: open ? 'rotate(180deg)' : 'none', transition: 'transform .15s ease' }}>
          <polyline points="6 9 12 15 18 9" />
        </svg>
      </button>

      {open && (
        <div style={{ position: 'absolute', top: 42, right: 0, width: 'min(220px, calc(100vw - 32px))', background: 'var(--surface)', border: '1px solid var(--line)', borderRadius: 12, boxShadow: 'var(--shadow-pop)', zIndex: 300, overflow: 'hidden' }}>
          <div className="ta-um-id"><b>{nom}</b><span>{roleLabel}</span></div>
          <button
            onClick={() => { setOpen(false); onEditAccount(); }}
            onMouseEnter={(e) => e.currentTarget.style.background = 'rgba(212,255,63,0.06)'}
            onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}
            style={{ ...menuItemStyle, borderBottom: '1px solid var(--line)' }}
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 20h9" /><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z" /></svg>
            Modifier mes informations
          </button>
          {showSubscription && (
            <button
              onClick={() => { setOpen(false); onSubscription(); }}
              onMouseEnter={(e) => e.currentTarget.style.background = 'rgba(212,255,63,0.06)'}
              onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}
              style={{ ...menuItemStyle, borderBottom: '1px solid var(--line)' }}
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="1" y="4" width="22" height="16" rx="2" /><line x1="1" y1="10" x2="23" y2="10" /></svg>
              Abonnement
            </button>
          )}
          {onInstall && (
            <button
              onClick={() => { setOpen(false); onInstall(); }}
              onMouseEnter={(e) => e.currentTarget.style.background = 'rgba(212,255,63,0.06)'}
              onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}
              style={menuItemStyle}
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="6" y="2" width="12" height="20" rx="2" /><path d="M12 7v7" /><polyline points="9 11 12 14 15 11" /></svg>
              Installer Turnover
            </button>
          )}
          {onBlocked && (
            <button
              onClick={() => { setOpen(false); onBlocked(); }}
              onMouseEnter={(e) => e.currentTarget.style.background = 'rgba(212,255,63,0.06)'}
              onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}
              style={menuItemStyle}
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="9" /><path d="M5.7 5.7l12.6 12.6" /></svg>
              Membres bloqués
            </button>
          )}
          <button
            onClick={() => { setOpen(false); onExport(); }}
            onMouseEnter={(e) => e.currentTarget.style.background = 'rgba(212,255,63,0.06)'}
            onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}
            style={menuItemStyle}
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="7 10 12 15 17 10" /><line x1="12" y1="15" x2="12" y2="3" /></svg>
            Exporter mes données
          </button>
          <button
            onClick={() => { setOpen(false); onDeleteRequest(); }}
            onMouseEnter={(e) => e.currentTarget.style.background = 'rgba(255,107,107,0.08)'}
            onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}
            style={{ ...menuItemStyle, color: 'var(--danger)' }}
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="3 6 5 6 21 6" /><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" /></svg>
            Supprimer mon compte
          </button>
          <button
            onClick={() => { setOpen(false); onLogout(); }}
            onMouseEnter={(e) => e.currentTarget.style.background = 'rgba(212,255,63,0.06)'}
            onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}
            style={{ ...menuItemStyle, borderTop: '1px solid var(--line)' }}
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><polyline points="16 17 21 12 16 7" /><line x1="21" y1="12" x2="9" y2="12" /></svg>
            Se déconnecter
          </button>
        </div>
      )}
    </div>
  );
}

const menuItemStyle = {
  display: 'flex', alignItems: 'center', gap: 10, width: '100%', background: 'transparent', border: 'none',
  color: 'var(--text-2)', fontSize: 14, fontWeight: 500, padding: '11px 14px', cursor: 'pointer', textAlign: 'left',
};
