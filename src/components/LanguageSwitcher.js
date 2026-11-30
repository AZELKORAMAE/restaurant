"use client";
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Globe, Check } from 'lucide-react';
import { useI18n } from '@/i18n/client';
import { LOCALES, localeInfo } from '@/i18n/config';

const MENU_W = 180;
const MENU_H = LOCALES.length * 44 + 14;

/**
 * Language menu. tone: 'light' on dark backgrounds (sidebars, hero), 'dark' on light ones.
 * The list is rendered in <body> with fixed positioning, so scrolling bars and blurred headers never clip it.
 */
export default function LanguageSwitcher({ tone = 'dark', compact = false, up = false }) {
    const { locale, setLocale } = useI18n();
    const [pos, setPos] = useState(null);
    const btnRef = useRef(null);
    const menuRef = useRef(null);

    useEffect(() => {
        if (!pos) return;
        const close = (e) => { if (!btnRef.current?.contains(e.target) && !menuRef.current?.contains(e.target)) setPos(null); };
        const hide = () => setPos(null);
        const key = (e) => { if (e.key === 'Escape') { setPos(null); btnRef.current?.focus(); } };
        document.addEventListener('pointerdown', close);
        document.addEventListener('keydown', key);
        window.addEventListener('resize', hide);
        window.addEventListener('scroll', hide, true);
        return () => {
            document.removeEventListener('pointerdown', close);
            document.removeEventListener('keydown', key);
            window.removeEventListener('resize', hide);
            window.removeEventListener('scroll', hide, true);
        };
    }, [pos]);

    const toggle = () => {
        if (pos) return setPos(null);
        const r = btnRef.current.getBoundingClientRect();
        const vw = window.innerWidth, vh = window.innerHeight;
        const rtl = document.documentElement.dir === 'rtl';
        const roomBelow = vh - r.bottom, roomAbove = r.top;
        const goUp = (up && roomAbove > MENU_H) || (roomBelow < MENU_H + 12 && roomAbove > roomBelow);
        const left = Math.max(8, Math.min(rtl ? r.left : r.right - MENU_W, vw - MENU_W - 8));
        setPos(goUp ? { left, bottom: vh - r.top + 8 } : { left, top: r.bottom + 8 });
    };

    const light = tone === 'light';
    return (
        <>
            <button ref={btnRef} type="button" onClick={toggle} aria-haspopup="listbox" aria-expanded={!!pos} aria-label="Langue / Language / Idioma / اللغة"
                style={{
                    display: 'flex', alignItems: 'center', gap: 6, height: 40, padding: compact ? '0 0.7rem' : '0 0.9rem', borderRadius: 999, fontWeight: 700, fontSize: '0.82rem',
                    flexShrink: 0, whiteSpace: 'nowrap',
                    color: light ? 'white' : 'var(--glovo-dark)', background: light ? 'rgba(255,255,255,0.1)' : 'white',
                    border: light ? '1px solid rgba(255,255,255,0.25)' : '1px solid rgba(32,62,50,0.14)',
                }}>
                <Globe size={16} aria-hidden="true" /> {compact ? localeInfo(locale).short : localeInfo(locale).label}
            </button>
            {pos && createPortal(
                <div ref={menuRef} role="listbox" aria-label="Langue / Language / Idioma / اللغة" className="anim-pop" style={{
                    position: 'fixed', ...pos, width: MENU_W, zIndex: 5000, background: 'white',
                    color: 'var(--glovo-dark)', borderRadius: 16, boxShadow: '0 18px 40px -12px rgba(32,62,50,0.35)', border: '1px solid rgba(32,62,50,0.12)', padding: 6,
                }}>
                    {LOCALES.map((l) => (
                        <button key={l.code} type="button" role="option" aria-selected={l.code === locale} onClick={() => (l.code !== locale ? setLocale(l.code) : setPos(null))}
                            lang={l.code} dir={l.dir}
                            style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, width: '100%', height: 40, padding: '0 0.8rem', borderRadius: 10, fontWeight: 600, fontSize: '0.92rem', background: l.code === locale ? 'var(--accent-soft, #e6f2ec)' : 'transparent' }}>
                            {l.label} {l.code === locale && <Check size={15} />}
                        </button>
                    ))}
                </div>,
                document.body,
            )}
        </>
    );
}
