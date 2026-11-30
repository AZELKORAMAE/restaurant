import './globals.css';
import { Outfit, Playfair_Display, Arizonia, Permanent_Marker, Sora, Tajawal, Amiri } from 'next/font/google';
import { Providers } from '@/components/Providers';
import I18nProvider from '@/i18n/I18nProvider';
import { getLocale, getMessages, getT } from '@/i18n/server';
import { localeInfo } from '@/i18n/config';

const outfit = Outfit({
  subsets: ['latin'],
  variable: '--font-outfit',
});

const playfair = Playfair_Display({
  subsets: ['latin'],
  variable: '--font-playfair',
});

const sora = Sora({
  subsets: ['latin'],
  weight: ['600', '700', '800'],
  variable: '--font-sora',
});

const arizonia = Arizonia({
  weight: '400',
  subsets: ['latin'],
  variable: '--font-arizonia',
});

const permanentMarker = Permanent_Marker({
  weight: '400',
  subsets: ['latin'],
  variable: '--font-permanent',
});

// Arabic: Tajawal for text, Amiri (classic naskh) for titles — loaded only when the page is in Arabic.
const tajawal = Tajawal({ weight: ['400', '500', '700', '800'], subsets: ['arabic'], variable: '--font-tajawal', preload: false });
const amiri = Amiri({ weight: ['400', '700'], subsets: ['arabic'], variable: '--font-amiri', preload: false });

export async function generateMetadata() {
  const t = await getT();
  return {
    title: t('Tabli – Le menu en 3D et en réalité augmentée'),
    description: t('Scannez le QR code de votre table, découvrez le menu et posez les plats en 3D sur votre table avant de commander.'),
  };
}

export default async function RootLayout({ children }) {
  const locale = await getLocale();
  const dict = await getMessages(locale);
  const fonts = [outfit, playfair, arizonia, permanentMarker, sora, ...(locale === 'ar' ? [tajawal, amiri] : [])].map((f) => f.variable).join(' ');
  return (
    <html lang={locale} dir={localeInfo(locale).dir} className={fonts}>
      <body>
        <I18nProvider locale={locale} dict={dict}>
          <Providers>
            {children}
          </Providers>
        </I18nProvider>
      </body>
    </html>
  );
}
