"use client";
import { useEffect, useRef, useState } from 'react';
import { Globe, Check } from 'lucide-react';
import { useI18n } from '@/i18n/client';
import { LOCALES, localeInfo } from '@/i18n/config';

/** Language menu. tone: 'light' on dark backgrounds (hero), 'dark' on light ones. */
export default function LanguageSwitcher({ tone = 'dark', compact = false, up = false }) {
    const { locale, setLocale } = useI18n();
    const [open, setOpen] = useState(false);
    const ref = useRef(null);
    useEffect(() => {
        const close = (e) => { if (!ref.current?.contains(e.target)) setOpen(false); };
        document.addEventListener('pointerdown', close);
        return () => document.removeEventListener('pointerdown', close);
    }, []);
    const light = tone === 'light';
    return (
        <div ref={ref} style={{ position: 'relative' }}>
            <button type="button" onClick={() => setOpen((v) => !v)} aria-haspopup="listbox" aria-expanded={open} aria-label="Langue / Language / اللغة"
                style={{
                    display: 'flex', alignItems: 'center', gap: 6, height: 42, padding: compact ? '0 0.7rem' : '0 0.9rem', borderRadius: 999, fontWeight: 700, fontSize: '0.82rem',
                    color: light ? 'white' : 'var(--glovo-dark)', background: light ? 'rgba(255,255,255,0.16)' : 'white',
                    border: light ? '1px solid rgba(255,255,255,0.3)' : '1px solid var(--line)', backdropFilter: 'blur(8px)', WebkitBackdropFilter: 'blur(8px)',
                }}>
                <Globe size={16} /> {localeInfo(locale).short}
            </button>
            {open && (
                <div role="listbox" className="anim-pop" style={{
                    position: 'absolute', [up ? 'bottom' : 'top']: 'calc(100% + 8px)', insetInlineEnd: 0, zIndex: 2000, minWidth: 170, background: 'white',
                    color: 'var(--glovo-dark)', borderRadius: 16, boxShadow: 'var(--shadow-float)', border: '1px solid var(--line)', padding: 6,
                }}>
                    {LOCALES.map((l) => (
                        <button key={l.code} type="button" role="option" aria-selected={l.code === locale} onClick={() => l.code !== locale && setLocale(l.code)}
                            lang={l.code} dir={l.dir}
                            style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, width: '100%', padding: '0.6rem 0.8rem', borderRadius: 10, fontWeight: 600, fontSize: '0.92rem', background: l.code === locale ? '#f6f2ea' : 'transparent' }}>
                            {l.label} {l.code === locale && <Check size={15} />}
                        </button>
                    ))}
                </div>
            )}
        </div>
    );
}
