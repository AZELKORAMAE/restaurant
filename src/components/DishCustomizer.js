"use client";
import React, { useState, useEffect, useRef } from 'react';
import { X, Minus, Plus, ShoppingBag, Box, Image as ImageIcon, Clock, Flame, AlertTriangle } from 'lucide-react';
import DishViewer3D from '@/components/ar/DishViewer3D';
import { useI18n } from '@/i18n/client';

export default function DishCustomizer({ dish, onClose, onAddToCart, currency = 'DH', canOrder = true, initialView = 'photo' }) {
    const { t } = useI18n();
    const has3d = dish.model3d?.status === 'ready' && dish.model3d?.glb;
    const [view, setView] = useState(has3d && initialView === '3d' ? '3d' : 'photo');
    const photos = [dish.image, ...(dish.images || [])].filter(Boolean);
    const [fullPhoto, setFullPhoto] = useState(null);
    const [selectedSize, setSelectedSize] = useState(null);
    const [selectedSupplements, setSelectedSupplements] = useState([]);
    const [quantity, setQuantity] = useState(1);
    const [totalPrice, setTotalPrice] = useState(dish.price);

    useEffect(() => {
        let price = dish.price;
        if (selectedSize !== null && dish.sizes && dish.sizes[selectedSize]) {
            price += dish.sizes[selectedSize].price;
        }

        selectedSupplements.forEach(supId => {
            const sup = dish.supplements.find(s => s._id === supId);
            if (sup) price += sup.price;
        });

        setTotalPrice(price * quantity);
    }, [selectedSize, selectedSupplements, quantity, dish]);

    const dialog = useRef(null);
    useEffect(() => {
        const el = dialog.current;
        const previous = document.activeElement;
        const page = document.documentElement;
        const overflow = page.style.overflow;
        const bodyOverflow = document.body.style.overflow;
        page.style.overflow = document.body.style.overflow = 'hidden';
        el.showModal();
        return () => {
            el.close();
            page.style.overflow = overflow;
            document.body.style.overflow = bodyOverflow;
            previous?.focus?.({ preventScroll: true });
        };
    }, []);

    const toggleSupplement = (id) => {
        if (selectedSupplements.includes(id)) {
            setSelectedSupplements(selectedSupplements.filter(sid => sid !== id));
        } else {
            setSelectedSupplements([...selectedSupplements, id]);
        }
    };

    const handleConfirm = () => {
        const customData = {
            ...dish,
            selectedSize: selectedSize !== null ? dish.sizes[selectedSize] : null,
            selectedSupplements: dish.supplements.filter(s => selectedSupplements.includes(s._id)),
            quantity,
            finalPrice: totalPrice
        };
        onAddToCart(customData);
        onClose();
    };

    if (!dish) return null;

    return (
        <dialog ref={dialog} className="dish-dialog" aria-labelledby="dish-heading" onCancel={event => { event.preventDefault(); if (fullPhoto !== null) setFullPhoto(null); else onClose(); }}>
            <div className="dish-customizer-modal" style={{
                backgroundColor: 'white',
                width: '100%',
                maxWidth: '600px',
                height: '92vh',
                display: 'flex',
                flexDirection: 'column',
                boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.5)',
                position: 'relative'
            }}>
                {fullPhoto !== null && (
                    <div className="dish-photo-full">
                        <button type="button" autoFocus onClick={() => setFullPhoto(null)}>{t("Revenir au plat")}</button>
                        <img src={photos[fullPhoto]} alt={dish.name} />
                        {photos.length > 1 && <nav aria-label={t("Photos du plat")}>
                            <button type="button" disabled={fullPhoto === 0} onClick={() => setFullPhoto(i => i - 1)}>{t("Précédente")}</button>
                            <span>{fullPhoto + 1} / {photos.length}</span>
                            <button type="button" disabled={fullPhoto === photos.length - 1} onClick={() => setFullPhoto(i => i + 1)}>{t("Suivante")}</button>
                        </nav>}
                    </div>
                )}
                {/* Absolute Close Button - Enhanced Touch Area and Priority */}
                <button inert={fullPhoto !== null} type="button" aria-label={t("Fermer la fiche")}
                    onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        onClose();
                    }}
                    onPointerDown={(e) => e.stopPropagation()} // Stop bubbling on touch too
                    style={{
                        position: 'absolute',
                        top: '1.2rem',
                        right: '1.2rem',
                        backgroundColor: 'white',
                        borderRadius: '50%',
                        width: '44px',
                        height: '44px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        boxShadow: '0 8px 30px rgba(0,0,0,0.4)',
                        zIndex: 2000,
                        cursor: 'pointer',
                        border: 'none',
                        transition: 'transform 0.2s cubic-bezier(0.175, 0.885, 0.32, 1.275)',
                        touchAction: 'manipulation',
                        WebkitTapHighlightColor: 'transparent',
                        userSelect: 'none'
                    }}
                    onMouseEnter={(e) => e.currentTarget.style.transform = 'scale(1.15)'}
                    onMouseLeave={(e) => e.currentTarget.style.transform = 'scale(1)'}
                >
                    <X size={26} color="#1A1A1A" strokeWidth={3} />
                </button>

                <div inert={fullPhoto !== null} className="dish-scroll">
                {/* Media: photo gallery or 3D / AR */}
                <div style={{ position: 'relative', flexShrink: 0 }}>
                    {view === '3d' && has3d ? (
                        <DishViewer3D model3d={dish.model3d} name={dish.name} poster={dish.image} height={340} />
                    ) : (
                        <div style={{ position: 'relative', height: '300px', backgroundColor: '#000', overflow: 'hidden' }}>
                            <div style={{
                                position: 'absolute', inset: '-20px', backgroundImage: `url("${dish.image}")`,
                                backgroundSize: 'cover', backgroundPosition: 'center', filter: 'blur(20px) brightness(0.7)',
                                opacity: 0.5, pointerEvents: 'none'
                            }} />
                            <div style={{ position: 'relative', zIndex: 1, display: 'flex', height: '100%', overflowX: 'auto', scrollSnapType: 'x mandatory' }}>
                                {photos.map((src, i) => (
                                    <button type="button" key={src + i} onClick={() => setFullPhoto(i)} aria-label={t("Agrandir la photo {n} de {name}", { n: i + 1, name: dish.name })}
                                        style={{ flex: '0 0 100%', height: '100%', scrollSnapAlign: 'center', cursor: 'zoom-in' }}>
                                        <img src={src} alt={dish.name} style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
                                    </button>
                                ))}
                            </div>
                            {photos.length > 1 && (
                                <div style={{ position: 'absolute', bottom: 10, left: 0, right: 0, textAlign: 'center', zIndex: 2, color: 'white', fontSize: '0.75rem', fontWeight: 700, textShadow: '0 1px 4px rgba(0,0,0,0.6)' }}>
                                    {t("← {length} photos →", { length: photos.length })}
                                </div>
                            )}
                        </div>
                    )}

                    {has3d && (
                        <div style={{ position: 'absolute', top: '1.2rem', left: '1.2rem', zIndex: 5, display: 'flex', background: 'white', borderRadius: '2rem', padding: 4, boxShadow: '0 6px 20px rgba(0,0,0,0.25)' }}>
                            {[['photo', <ImageIcon key="i" size={15} />, 'Photos'], ['3d', <Box key="b" size={15} />, '3D & AR']].map(([key, icon, label]) => (
                                <button key={key} onClick={() => setView(key)} style={{
                                    display: 'flex', alignItems: 'center', gap: 5, padding: '0.45rem 0.85rem', borderRadius: '2rem', fontWeight: 800, fontSize: '0.8rem',
                                    background: view === key ? 'var(--glovo-dark)' : 'transparent', color: view === key ? 'white' : 'var(--glovo-dark)'
                                }}>{icon}{t(label)}</button>
                            ))}
                        </div>
                    )}
                </div>

                <div style={{ padding: '2rem' }}>
                    <h2 id="dish-heading" dir="auto" style={{ fontSize: '2rem', marginBottom: '0.5rem', fontFamily: 'var(--font-serif)' }}>{dish.name}</h2>
                    <p dir="auto" style={{ color: 'var(--glovo-gray)', marginBottom: '1.2rem', lineHeight: 1.6 }}>{dish.description}</p>

                    {(dish.prepTime || dish.calories || dish.tags?.length > 0) && (
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '1.5rem' }}>
                            {dish.prepTime ? <span style={pill('#fff7ed', '#9a3412')}><Clock size={14} /> {t("{prepTime} min", { prepTime: dish.prepTime })}</span> : null}
                            {dish.calories ? <span style={pill('#fef2f2', '#991b1b')}><Flame size={14} /> {t("{calories} kcal", { calories: dish.calories })}</span> : null}
                            {(dish.tags || []).map(tag => <span key={tag} style={pill('#f0fdf4', '#166534')}>{t(tag)}</span>)}
                        </div>
                    )}

                    {dish.ingredients?.length > 0 && (
                        <div style={{ marginBottom: '1.5rem' }}>
                            <h3 style={{ fontSize: '1.1rem', marginBottom: '0.7rem' }}>{t("Ingrédients")}</h3>
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
                                {dish.ingredients.map((ing, i) => (
                                    <span key={i} style={pill('#f3f4f6', 'var(--glovo-dark)')}>
                                        <bdi>{ing.name}</bdi>{ing.quantity ? <em style={{ fontStyle: 'normal', color: 'var(--glovo-gray)' }}> · <bdi>{ing.quantity}</bdi></em> : null}
                                    </span>
                                ))}
                            </div>
                        </div>
                    )}

                    {dish.allergens?.length > 0 && (
                        <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'flex-start', background: '#fffbeb', color: '#92400e', padding: '0.8rem 1rem', borderRadius: '1rem', fontSize: '0.85rem', marginBottom: '2rem' }}>
                            <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: 2 }} />
                            <span><strong>{t("Allergènes :")}</strong> {dish.allergens.map((a) => t(a)).join(', ')}</span>
                        </div>
                    )}

                    {/* Sizes */}
                    {dish.sizes && dish.sizes.length > 0 && (
                        <div style={{ marginBottom: '2rem' }}>
                            <h3 style={{ fontSize: '1.1rem', fontWeight: 800, marginBottom: '1rem' }}>{t("Choisir la taille")}</h3>
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.8rem' }}>
                                <button
                                    onClick={() => setSelectedSize(null)}
                                    style={{
                                        padding: '0.8rem 1.2rem',
                                        borderRadius: '1rem',
                                        border: `2px solid ${selectedSize === null ? 'var(--tabli-mint)' : '#eee'}`,
                                        background: selectedSize === null ? 'var(--accent-soft)' : 'white',
                                        fontWeight: 700
                                    }}
                                >
                                    {t("Standard")}
                                </button>
                                {dish.sizes.map((size, index) => (
                                    <button
                                        key={index}
                                        onClick={() => setSelectedSize(index)}
                                        style={{
                                            padding: '0.8rem 1.2rem',
                                            borderRadius: '1rem',
                                            border: `2px solid ${selectedSize === index ? 'var(--tabli-mint)' : '#eee'}`,
                                            background: selectedSize === index ? 'var(--accent-soft)' : 'white',
                                            fontWeight: 700
                                        }}
                                    >
                                        <bdi>{size.name}</bdi> <bdi dir="ltr">(+{size.price}{currency})</bdi>
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* Supplements */}
                    {dish.supplements && dish.supplements.length > 0 && (
                        <div style={{ marginBottom: '2rem' }}>
                            <h3 style={{ fontSize: '1.1rem', fontWeight: 800, marginBottom: '1rem' }}>{t("Ajouter des suppléments")}</h3>
                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: '1rem' }}>
                                {dish.supplements?.map(sup => {
                                    const isInactive = sup.isActive === false;
                                    return (
                                        <div
                                            key={sup._id}
                                            onClick={() => !isInactive && toggleSupplement(sup._id)}
                                            style={{
                                                display: 'flex',
                                                alignItems: 'center',
                                                padding: '1rem',
                                                borderRadius: '1rem',
                                                border: `2px solid ${selectedSupplements.includes(sup._id) ? 'var(--glovo-green)' : '#eee'}`,
                                                background: isInactive ? '#f9f9f9' : (selectedSupplements.includes(sup._id) ? '#f0fdf4' : 'white'),
                                                cursor: isInactive ? 'not-allowed' : 'pointer',
                                                gap: '1rem',
                                                opacity: isInactive ? 0.6 : 1,
                                                filter: isInactive ? 'grayscale(100%)' : 'none'
                                            }}
                                        >
                                            <div style={{
                                                width: '48px',
                                                height: '48px',
                                                borderRadius: '50%',
                                                backgroundColor: '#f3f4f6',
                                                display: 'flex',
                                                alignItems: 'center',
                                                justifyContent: 'center',
                                                overflow: 'hidden',
                                                flexShrink: 0,
                                                border: '1px solid #eee'
                                            }}>
                                                {sup.image ? (
                                                    <img src={sup.image} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                                                ) : (
                                                    <div style={{ color: '#9ca3af', fontSize: '0.7rem' }}>{t("Icon")}</div>
                                                )}
                                            </div>
                                            <div style={{ flexGrow: 1 }}>
                                                <div style={{ fontWeight: 700, fontSize: '0.9rem' }}>{sup.name}</div>
                                                <div style={{ fontSize: '0.8rem', color: 'var(--glovo-gray)' }}><bdi dir="ltr">+{sup.price}{currency}</bdi></div>
                                            </div>
                                            <input
                                                type="checkbox"
                                                checked={selectedSupplements.includes(sup._id)}
                                                readOnly
                                                disabled={isInactive}
                                                style={{ accentColor: 'var(--glovo-green)' }}
                                            />
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    )}
                </div>

                </div>
                {/* Footer / Actions */}
                <div inert={fullPhoto !== null} className="customizer-footer" style={{
                    padding: '1rem',
                    borderTop: '1px solid #eee',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '1rem',
                    background: '#fcfcfc',
                    paddingBottom: 'calc(1rem + env(safe-area-inset-bottom))'
                }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', backgroundColor: '#f1f1f1', padding: '0.4rem 0.8rem', borderRadius: '2rem' }}>
                        <button
                            onClick={() => setQuantity(Math.max(1, quantity - 1))}
                            style={{ width: '28px', height: '28px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                        >
                            <Minus size={18} />
                        </button>
                        <span style={{ fontWeight: 800, fontSize: '1.1rem', minWidth: '15px', textAlign: 'center' }}>{quantity}</span>
                        <button
                            onClick={() => setQuantity(quantity + 1)}
                            style={{ width: '28px', height: '28px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                        >
                            <Plus size={18} />
                        </button>
                    </div>

                    <button
                        onClick={handleConfirm}
                        className="btn-primary"
                        style={{ flexGrow: 1, justifyContent: 'center', padding: '1rem', fontSize: '0.95rem' }}
                    >
                        <ShoppingBag size={18} />
                        <span className="hide-mobile" style={{ marginInlineStart: '0.5rem' }}>{t("Ajouter")}</span>
                        <span style={{ marginInlineStart: '0.5rem', borderInlineStart: '1px solid rgba(0,0,0,0.1)', paddingInlineStart: '0.5rem' }}>
                            <bdi dir="ltr">{totalPrice.toFixed(2)}{currency}</bdi>
                        </span>
                    </button>
                </div>
            </div>
        </dialog>
    );
}

function pill(bg, color) {
    return { display: 'inline-flex', alignItems: 'center', gap: 5, padding: '0.35rem 0.75rem', borderRadius: '1rem', background: bg, color, fontSize: '0.8rem', fontWeight: 700 };
}
