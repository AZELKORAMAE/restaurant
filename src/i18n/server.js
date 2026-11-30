import { cookies, headers } from 'next/headers';
import { pickLocale, translate, LOCALE_COOKIE } from '@/i18n/config';

const LOADERS = {
    en: () => import('./messages/en.json'),
    es: () => import('./messages/es.json'),
    ar: () => import('./messages/ar.json'),
};

export async function getLocale() {
    const [c, h] = await Promise.all([cookies(), headers()]);
    return pickLocale(c.get(LOCALE_COOKIE)?.value, h.get('accept-language'));
}

export async function getMessages(locale) {
    return LOADERS[locale] ? (await LOADERS[locale]()).default : {};
}

/** Translator for server components. */
export async function getT() {
    const locale = await getLocale();
    const dict = await getMessages(locale);
    const t = (key, vars) => translate(dict, key, vars);
    t.locale = locale;
    return t;
}
