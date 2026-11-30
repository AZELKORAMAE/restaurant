"use client";
import React from 'react';
import Link from 'next/link';
import { ShoppingCart, User, Search } from 'lucide-react';
import { useI18n } from '@/i18n/client';
import LanguageSwitcher from '@/components/LanguageSwitcher';

export default function Header({ restaurant = null, tableNumber = null, cartCount = 0, onCartClick, searchQuery, setSearchQuery, dishes = [], collections = [], onSelectDish, onSelectCollection, selectedCollection }) {
    const { t } = useI18n();
    const [showSuggestions, setShowSuggestions] = React.useState(false);

    const suggestions = searchQuery.length > 0 ? {
        dishes: dishes.filter(d => d.name.toLowerCase().includes(searchQuery.toLowerCase())).slice(0, 5),
        collections: collections.filter(c => c.name.toLowerCase().includes(searchQuery.toLowerCase())).slice(0, 3)
    } : { dishes: [], collections: [] };

    const hasSuggestions = suggestions.dishes.length > 0 || suggestions.collections.length > 0;
    return (
        <header style={{
            position: 'sticky',
            top: 0,
            zIndex: 100,
            backgroundColor: 'var(--glovo-white)',
            borderBottom: '1px solid #eee',
            padding: '1rem 0'
        }}>
            <div className="container" style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center'
            }}>
                <Link href={restaurant ? `/r/${restaurant.slug}` : '/'} style={{
                    fontSize: '1.1rem',
                    fontWeight: 900,
                    color: 'var(--glovo-dark)',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.5rem',
                    flexShrink: 0,
                    maxWidth: '45%',
                    minWidth: 0
                }}>
                    {restaurant?.logo ? (
                        <img src={restaurant.logo} alt="" style={{ width: 36, height: 36, borderRadius: '50%', objectFit: 'cover', flexShrink: 0 }} />
                    ) : (
                        <span style={{ width: 36, height: 36, borderRadius: '50%', background: 'var(--tabli-mint)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                            {(restaurant?.name || 'M')[0].toUpperCase()}
                        </span>
                    )}
                    <span className="hide-mobile" dir="auto" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontFamily: 'var(--font-serif)' }}>{restaurant?.name || t("Menu")}</span>
                    {tableNumber && (
                        <span style={{
                            fontSize: '0.7rem',
                            backgroundColor: 'var(--tabli-mint)',
                            color: 'var(--glovo-dark)',
                            padding: '0.2rem 0.5rem',
                            borderRadius: '1rem',
                            whiteSpace: 'nowrap'
                        }}>
                            {t("Table {tableNumber}", { tableNumber })}
                        </span>
                    )}
                </Link>

                <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.8rem',
                    flexGrow: 1,
                    justifyContent: 'flex-end'
                }}>
                    <div style={{
                        position: 'relative',
                        zIndex: showSuggestions ? 950 : 'auto',
                        display: 'flex',
                        alignItems: 'center',
                        flexGrow: 1,
                        maxWidth: '300px'
                    }}>
                        <Search size={18} style={{ position: 'absolute', insetInlineStart: '10px', color: 'var(--glovo-gray)' }} />
                        <input
                            type="text"
                            aria-label={t("Chercher un plat ou une collection")}
                            placeholder={t("Chercher un plat…")}
                            value={searchQuery}
                            onChange={(e) => {
                                setSearchQuery(e.target.value);
                                setShowSuggestions(true);
                            }}
                            onFocus={() => setShowSuggestions(true)}
                            style={{
                                width: '100%',
                                paddingBlock: '0.6rem',
                                paddingInlineStart: '2.5rem',
                                paddingInlineEnd: '1rem',
                                borderRadius: '2rem',
                                border: '1px solid #eee',
                                backgroundColor: '#f9f9f9',
                                fontSize: '0.9rem',
                                outline: 'none'
                            }}
                        />

                        {showSuggestions && hasSuggestions && (
                            <div style={{
                                position: 'absolute',
                                top: '110%',
                                left: 0,
                                right: 0,
                                backgroundColor: 'white',
                                borderRadius: '1rem',
                                boxShadow: '0 10px 25px rgba(0,0,0,0.1)',
                                border: '1px solid #eee',
                                overflow: 'hidden',
                                zIndex: 1000
                            }}>
                                {suggestions.collections.length > 0 && (
                                    <div style={{ padding: '0.5rem 0' }}>
                                        <div style={{ padding: '0.5rem 1rem', fontSize: '0.75rem', fontWeight: 800, color: 'var(--glovo-gray)', textTransform: 'uppercase' }}>{t("Catégories")}</div>
                                        {suggestions.collections.map(c => (
                                            <div
                                                key={c._id}
                                                onClick={() => {
                                                    onSelectCollection(c);
                                                    setSearchQuery('');
                                                    setShowSuggestions(false);
                                                }}
                                                style={{
                                                    padding: '0.7rem 1rem',
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    gap: '0.8rem',
                                                    cursor: 'pointer',
                                                    transition: 'background 0.2s',
                                                    opacity: c.isActive === false ? 0.6 : 1
                                                }}
                                                onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#f9f9f9'}
                                                onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
                                            >
                                                <img src={c.image} style={{ width: '30px', height: '30px', borderRadius: '0.3rem', objectFit: 'cover', filter: c.isActive === false ? 'grayscale(100%)' : 'none' }} />
                                                <span style={{ fontWeight: 600, fontSize: '0.9rem' }}><bdi>{c.name}</bdi> {c.isActive === false && t("(Hors ligne)")}</span>
                                            </div>
                                        ))}
                                    </div>
                                )}

                                {suggestions.dishes.length > 0 && (
                                    <div style={{ padding: '0.5rem 0', borderTop: suggestions.collections.length > 0 ? '1px solid #eee' : 'none' }}>
                                        <div style={{ padding: '0.5rem 1rem', fontSize: '0.75rem', fontWeight: 800, color: 'var(--glovo-gray)', textTransform: 'uppercase' }}>{t("Produits")}</div>
                                        {suggestions.dishes.map(d => (
                                            <div
                                                key={d._id}
                                                onClick={() => {
                                                    onSelectDish(d);
                                                    setSearchQuery('');
                                                    setShowSuggestions(false);
                                                }}
                                                style={{
                                                    padding: '0.7rem 1rem',
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    gap: '0.8rem',
                                                    cursor: 'pointer',
                                                    transition: 'background 0.2s',
                                                    opacity: d.isActive === false ? 0.6 : 1
                                                }}
                                                onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#f9f9f9'}
                                                onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
                                            >
                                                <img src={d.image} style={{ width: '30px', height: '30px', borderRadius: '0.3rem', objectFit: 'cover', filter: d.isActive === false ? 'grayscale(100%)' : 'none' }} />
                                                <div style={{ display: 'flex', flexDirection: 'column' }}>
                                                    <span style={{ fontWeight: 600, fontSize: '0.9rem' }}><bdi>{d.name}</bdi> {d.isActive === false && t("(Hors ligne)")}</span>
                                                    <span style={{ fontSize: '0.8rem', color: 'var(--glovo-green)', fontWeight: 700 }}>{d.price}{restaurant?.currency || t("DH")}</span>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        )}
                    </div>

                    {showSuggestions && (
                        <div
                            onClick={() => setShowSuggestions(false)}
                            style={{ position: 'fixed', inset: 0, zIndex: 900 }}
                        />
                    )}

                    <LanguageSwitcher compact />

                    <button
                        aria-label={t("Ouvrir le panier, {cartCount} article(s)", { cartCount })}
                        onClick={onCartClick}
                        style={{
                            backgroundColor: 'var(--tabli-mint)',
                            padding: '0.6rem',
                            borderRadius: '50%',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontWeight: 700,
                            position: 'relative',
                            flexShrink: 0,
                            boxShadow: '0 4px 10px rgba(0,0,0,0.1)'
                        }}
                    >
                        <ShoppingCart size={22} />
                        {cartCount > 0 && (
                            <span style={{
                                position: 'absolute',
                                top: '-2px',
                                right: '-2px',
                                backgroundColor: '#ef4444',
                                color: 'white',
                                borderRadius: '50%',
                                width: '18px',
                                height: '18px',
                                fontSize: '0.65rem',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                border: '2px solid white'
                            }}>
                                {cartCount}
                            </span>
                        )}
                    </button>
                </div>
            </div>

            <div style={{
                overflowX: 'auto',
                borderTop: '1px solid #f9f9f9',
                marginTop: '0.2rem',
                scrollbarWidth: 'none',
                msOverflowStyle: 'none',
                scrollSnapType: 'x mandatory',
                WebkitOverflowScrolling: 'touch'
            }}>
                <style>{t("\n                    .collections-scroll-container::-webkit-scrollbar {\n                        display: none;\n                    }\n                    .collection-card {\n                        scroll-snap-align: start;\n                        min-width: 100px;\n                    }\n                    @media (max-width: 480px) {\n                        .collection-icon {\n                            width: 50px !important;\n                            height: 50px !important;\n                        }\n                        .collections-scroll-container {\n                            gap: 1.2rem !important;\n                        }\n                    }\n                ")}</style>
                <div className="container collections-scroll-container" style={{
                    display: 'flex',
                    gap: '2rem',
                    padding: '1rem',
                    flexWrap: 'nowrap',
                    width: 'max-content',
                    minWidth: '100%'
                }}>
                    <div
                        className={`collection-card ${!selectedCollection ? 'active' : ''}`}
                        onClick={() => onSelectCollection(null)}
                        style={{
                            cursor: 'pointer',
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            gap: '0.4rem',
                            flexShrink: 0,
                            width: 'auto'
                        }}
                    >
                        <div
                            className="collection-icon"
                            style={{
                                width: '64px',
                                height: '64px',
                                borderRadius: '50%',
                                backgroundColor: !selectedCollection ? 'var(--tabli-mint)' : '#f3f4f6',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                fontSize: '0.9rem',
                                fontWeight: 800,
                                color: !selectedCollection ? 'var(--glovo-dark)' : '#6b7280',
                                transition: 'all 0.2s',
                                boxShadow: !selectedCollection ? '0 4px 12px rgba(0,0,0,0.15)' : 'none'
                            }}
                        >
                            {t("ALL")}
                        </div>
                        <span style={{ fontSize: '0.75rem', fontWeight: 700 }}>{t("Tout")}</span>
                    </div>
                    {collections.map(cat => {
                        const isInactive = cat.isActive === false;
                        const isSelected = selectedCollection?._id === cat._id;
                        return (
                            <div
                                key={cat._id}
                                className={`collection-card ${isSelected ? 'active' : ''}`}
                                onClick={() => onSelectCollection(cat)}
                                style={{
                                    opacity: isInactive ? 0.5 : 1,
                                    filter: isInactive ? 'grayscale(100%)' : 'none',
                                    cursor: 'pointer',
                                    position: 'relative',
                                    display: 'flex',
                                    flexDirection: 'column',
                                    alignItems: 'center',
                                    gap: '0.4rem',
                                    flexShrink: 0,
                                    width: 'auto'
                                }}
                            >
                                {cat.image ? (
                                <img
                                        src={cat.image}
                                        alt={cat.name}
                                        className="collection-icon"
                                        style={{
                                            width: '64px',
                                            height: '64px',
                                            borderRadius: '1rem',
                                            objectFit: 'cover',
                                            transition: 'all 0.2s',
                                            boxShadow: isSelected ? '0 4px 15px rgba(0,0,0,0.15)' : '0 2px 8px rgba(0,0,0,0.05)',
                                            border: isSelected ? '2px solid var(--tabli-mint)' : 'none'
                                        }}
                                    />
                                ) : (
                                    <div className="collection-icon" style={{ width: '64px', height: '64px', borderRadius: '1rem', background: isSelected ? 'var(--tabli-mint)' : '#f3f4f6', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 900, fontSize: '1.3rem', border: isSelected ? '2px solid var(--tabli-mint)' : 'none' }}>
                                        {cat.name[0]?.toUpperCase()}
                                    </div>
                                )}
                                <span style={{ fontSize: '0.8rem', fontWeight: isSelected ? 800 : 700 }}>{cat.name}</span>
                                {isInactive && (
                                    <div style={{
                                        position: 'absolute',
                                        top: '-4px',
                                        right: '-4px',
                                        backgroundColor: '#ef4444',
                                        color: 'white',
                                        fontSize: '0.5rem',
                                        padding: '1px 4px',
                                        borderRadius: '4px',
                                        fontWeight: 900,
                                        zIndex: 5,
                                        boxShadow: '0 2px 5px rgba(0,0,0,0.2)'
                                    }}>
                                        {t("OFF")}
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </div>
            </div>
        </header>
    );
}
