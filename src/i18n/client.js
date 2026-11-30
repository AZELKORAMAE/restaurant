"use client";
import { createContext, useContext } from 'react';
import { translate, localeInfo, DEFAULT_LOCALE } from '@/i18n/config';

export const I18nContext = createContext({ locale: DEFAULT_LOCALE, dict: {} });

/** In components: const { t, locale, dir } = useI18n(); */
export function useI18n() {
    const { locale, dict, setLocale } = useContext(I18nContext);
    return { t: (key, vars) => translate(dict, key, vars), locale, dir: localeInfo(locale).dir, setLocale };
}

// Browser-only helpers (event handlers outside components): use the dictionary of the page.
let clientDict = {};
export const setClientDict = (d) => { clientDict = d || {}; };
export const tc = (key, vars) => translate(clientDict, key, vars);

/** Locale for dates and numbers (toLocaleDateString…), from the page language. */
export function intlLocale() {
    const lang = typeof document !== 'undefined' ? document.documentElement.lang : DEFAULT_LOCALE;
    return localeInfo(lang).intl;
}
