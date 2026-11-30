"use client";
import React, { useState } from 'react';
import Link from 'next/link';
import { ChefHat, CheckCircle2, ArrowLeft } from 'lucide-react';
import { useI18n, rich } from '@/i18n/client';
import LanguageSwitcher from '@/components/LanguageSwitcher';

const input = { width: '100%', padding: '0.85rem 1rem', borderRadius: '0.8rem', border: '1px solid #e5e7eb', fontSize: '1rem' };
const label = { display: 'block', fontWeight: 600, fontSize: '0.85rem', marginBottom: '0.35rem' };

export default function RegisterPage() {
    const { t } = useI18n();
    const [form, setForm] = useState({ name: '', email: '', phone: '', password: '', restaurantName: '', cuisine: '', city: '', address: '', description: '' });
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);
    const [visible, setVisible] = useState(false);
    const [done, setDone] = useState(false);
    const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

    const submit = async (e) => {
        e.preventDefault();
        setError('');
        setLoading(true);
        try {
            const res = await fetch('/api/register', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) });
            const json = await res.json();
            if (!json.success) throw new Error(json.error);
            setDone(true);
        } catch (err) {
            setError(t(err.message || 'Une erreur est survenue.'));
        } finally {
            setLoading(false);
        }
    };

    return (
        <main style={{ minHeight: '100vh', background: 'var(--glovo-light)', padding: '2rem 1rem' }}>
            <div style={{ maxWidth: 640, margin: '0 auto' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: '1.5rem' }}>
                    <Link href="/" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: 'var(--glovo-gray)', fontWeight: 600 }}><ArrowLeft size={18} className="flip-rtl" /> {t("Accueil")}</Link>
                    <LanguageSwitcher compact />
                </div>
                <div className="card" style={{ padding: 'clamp(1.2rem, 5vw, 2.5rem)' }}>
                    {done ? (
                        <div style={{ textAlign: 'center', padding: '2rem 0' }}>
                            <CheckCircle2 size={56} color="var(--glovo-green)" style={{ marginBottom: '1rem' }} />
                            <h1 style={{ fontSize: '1.8rem', marginBottom: '0.8rem' }}>{t("Demande envoyée !")}</h1>
                            <p style={{ color: 'var(--glovo-gray)', marginBottom: '2rem' }}>
                                {rich(t("Votre demande pour {restaurant} est en attente de validation par notre équipe. Vous pourrez vous connecter avec {email} dès qu’elle sera approuvée."), { restaurant: <strong dir="auto">{form.restaurantName}</strong>, email: <strong dir="ltr">{form.email}</strong> })}
                            </p>
                            <Link href="/admin/login" className="btn-primary" style={{ display: 'inline-flex' }}>{t("Aller à la connexion")}</Link>
                        </div>
                    ) : (
                        <form onSubmit={submit}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: '0.5rem' }}>
                                <span style={{ width: 48, height: 48, borderRadius: 14, background: 'var(--tabli-mint)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><ChefHat /></span>
                                <h1 style={{ fontSize: '1.7rem' }}>{t("Inscrire mon restaurant")}</h1>
                            </div>
                            <p style={{ color: 'var(--glovo-gray)', marginBottom: '2rem' }}>{t("Renseignez vos coordonnées et le nom de votre restaurant. Notre équipe validera ensuite votre demande.")}</p>

                            <h2 style={{ fontSize: '1.05rem', marginBottom: '1rem' }}>{t("Le gérant")}</h2>
                            <div className="entry-grid">
                                <div><label htmlFor="name" style={label}>{t("Nom complet *")}</label><input id="name" name="name" placeholder={t("Prénom et nom")} autoComplete="name" style={input} required value={form.name} onChange={set('name')} /></div>
                                <div><label htmlFor="phone" style={label}>{t("Téléphone *")}</label><input id="phone" name="phone" placeholder={t("Votre numéro de téléphone")} autoComplete="tel" style={input} required type="tel" value={form.phone} onChange={set('phone')} /></div>
                                <div><label htmlFor="email" style={label}>{t("E-mail *")}</label><input id="email" name="email" placeholder={t("vous@exemple.com")} autoComplete="email" style={input} required type="email" value={form.email} onChange={set('email')} /></div>
                                <div><label htmlFor="password" style={label}>{t("Mot de passe * (8 caractères min.)")}</label><input id="password" name="password" placeholder={t("Au moins 8 caractères")} autoComplete="new-password" style={input} required type={visible ? "text" : "password"} minLength={8} value={form.password} onChange={set('password')} /><button type="button" className="password-toggle" onClick={() => setVisible(!visible)}>{visible ? t("Masquer le mot de passe") : t("Afficher le mot de passe")}</button></div>
                            </div>

                            <h2 style={{ fontSize: '1.05rem', marginBottom: '1rem' }}>{t("Le restaurant")}</h2>
                            <div className="entry-grid">
                                <div><label htmlFor="restaurantName" style={label}>{t("Nom du restaurant *")}</label><input id="restaurantName" name="restaurantName" placeholder={t("Nom affiché sur votre carte")} autoComplete="organization" style={input} required value={form.restaurantName} onChange={set('restaurantName')} /></div>
                            </div>
                            <details className="registration-extras">
                                <summary>{t("Ajouter des informations facultatives")}</summary>
                                <div className="entry-grid">
                                <div><label htmlFor="cuisine" style={label}>{t("Type de cuisine")}</label><input id="cuisine" name="cuisine" placeholder={t("Marocaine, italienne, burgers…")} style={input} value={form.cuisine} onChange={set('cuisine')} /></div>
                                <div><label htmlFor="city" style={label}>{t("Ville")}</label><input id="city" name="city" placeholder={t("Votre ville")} autoComplete="address-level2" style={input} value={form.city} onChange={set('city')} /></div>
                                <div><label htmlFor="address" style={label}>{t("Adresse")}</label><input id="address" name="address" placeholder={t("Rue et numéro")} autoComplete="street-address" style={input} value={form.address} onChange={set('address')} /></div>
                            </div>
                            <div style={{ marginBottom: '1.5rem' }}>
                                <label htmlFor="description" style={label}>{t("Présentation")}</label>
                                <textarea name="description" id="description" style={{ ...input, height: 90 }} maxLength={600} value={form.description} onChange={set('description')} placeholder={t("Quelques mots sur votre restaurant")} />
                            </div>

                            </details>

                            {error && <div role="alert" style={{ background: '#fee2e2', color: '#991b1b', padding: '0.8rem 1rem', borderRadius: '0.8rem', marginBottom: '1rem', fontSize: '0.9rem' }}>{error}</div>}
                            <button type="submit" className="btn-primary" disabled={loading} style={{ width: '100%', justifyContent: 'center' }}>
                                {loading ? t("Envoi…") : t("Envoyer ma demande")}
                            </button>
                            <p style={{ textAlign: 'center', marginTop: '1rem', fontSize: '0.9rem', color: 'var(--glovo-gray)' }}>
                                {t("Déjà un compte ?")} <Link href="/admin/login" style={{ fontWeight: 700, color: 'var(--glovo-dark)' }}>{t("Se connecter")}</Link>
                            </p>
                        </form>
                    )}
                </div>
            </div>
        </main>
    );
}
