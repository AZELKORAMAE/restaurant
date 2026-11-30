// Languages of the site. French is the source language: every text is written in French
// in the code and used as the key of the translation dictionaries (messages/*.json).
export const LOCALES = [
    { code: 'fr', label: 'Français', short: 'FR', intl: 'fr-FR', dir: 'ltr' },
    { code: 'en', label: 'English', short: 'EN', intl: 'en-GB', dir: 'ltr' },
    { code: 'es', label: 'Español', short: 'ES', intl: 'es-ES', dir: 'ltr' },
    { code: 'ar', label: 'العربية', short: 'ع', intl: 'ar-MA', dir: 'rtl' },
];
export const DEFAULT_LOCALE = 'fr';
export const LOCALE_COOKIE = 'lang';
export const CODES = LOCALES.map((l) => l.code);

export const localeInfo = (code) => LOCALES.find((l) => l.code === code) || LOCALES[0];

/** Chosen language: cookie first, then the browser's preferred languages, then French. */
export function pickLocale(cookieValue, acceptLanguage = '') {
    if (CODES.includes(cookieValue)) return cookieValue;
    for (const part of String(acceptLanguage).split(',')) {
        const code = part.trim().slice(0, 2).toLowerCase();
        if (CODES.includes(code)) return code;
    }
    return DEFAULT_LOCALE;
}

/** Translates a French text; {name} placeholders are filled from `vars`. Unknown texts stay in French. */
export function translate(dict, key, vars) {
    if (key == null) return '';
    let s = (dict && typeof key === 'string' && dict[key]) || key;
    if (vars && typeof s === 'string') s = s.replace(/\{(\w+)\}/g, (m, name) => (vars[name] !== undefined && vars[name] !== null ? String(vars[name]) : m));
    return s;
}

/**
 * Plural-aware translation: looks for "key|one", "key|few", "key|many"… (Intl plural category of n
 * in the page language) and falls back to the key itself.
 */
export function translatePlural(dict, key, n, vars, intl) {
    let cat = 'other';
    try { cat = new Intl.PluralRules(intl).select(Number(n)); } catch { /* old browser */ }
    const k = `${key}|${cat}`;
    return translate(dict, dict && dict[k] ? k : key, vars);
}
