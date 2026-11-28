import Image from 'next/image';

export function LogoMark({ size = 40, title }) {
    return <Image src="/icon.svg" width={size} height={size} alt={title || ''} unoptimized />;
}

export default function Logo({ size = 40, tone = 'light', withText = true }) {
    return (
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: size * 0.24 }}>
            <LogoMark size={size} title={withText ? undefined : 'Tabli'} />
            {withText && (
                <span style={{
                    fontFamily: 'var(--font-sora), sans-serif',
                    fontWeight: 700,
                    fontSize: size * 0.82,
                    letterSpacing: '-0.06em',
                    lineHeight: 1,
                    color: tone === 'light' ? '#fcfaf5' : '#203e32',
                }}>Tabli</span>
            )}
        </span>
    );
}
