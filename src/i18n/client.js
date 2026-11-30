"use client";
import { createContext, useContext, createElement, Fragment } from 'react';
import { translate, translatePlural, localeInfo, DEFAULT_LOCALE } from '@/i18n/config';

export const I18nContext = createContext({ locale: DEFAULT_LOCALE, dict: {} });

/** In components: const { t, locale, dir } = useI18n(); */
export function useI18n() {
    const { locale, dict, setLocale } = useContext(I18nContext);
    const info = localeInfo(locale);
    return {
        t: (key, vars) => translate(dict, key, vars),
        /** tn('{months} mois', 3, { months: 3 }) — plural forms come from "key|one", "key|many"… */
        tn: (key, n, vars) => translatePlural(dict, key, n, vars, info.intl),
        locale, dir: info.dir, setLocale,
    };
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

/**
 * Translated sentence with React parts inside it, so word order follows the language:
 * rich(t("Bonjour {name} !"), { name: <strong>Ali</strong> })
 */
export function rich(str, parts) {
    return String(str).split(/(\{\w+\})/).map((seg, i) => {
        const m = /^\{(\w+)\}$/.exec(seg);
        return m && parts[m[1]] !== undefined ? createElement(Fragment, { key: i }, parts[m[1]]) : seg;
    });
}
