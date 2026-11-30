"use client";
import { useMemo } from 'react';
import { I18nContext, setClientDict } from '@/i18n/client';
import { LOCALE_COOKIE } from '@/i18n/config';

export function setLocale(code) {
    document.cookie = `${LOCALE_COOKIE}=${code}; path=/; max-age=31536000; samesite=lax`;
    window.location.reload();
}

export default function I18nProvider({ locale, dict, children }) {
    if (typeof window !== 'undefined') setClientDict(dict);
    const value = useMemo(() => ({ locale, dict, setLocale }), [locale, dict]);
    return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}
