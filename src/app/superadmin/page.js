"use client";
import React, { useEffect, useState } from 'react';
import { signOut } from 'next-auth/react';
import {
    Inbox, Store, Wallet, Settings, LogOut, CheckCircle2, XCircle, PauseCircle, PlayCircle, ExternalLink, Box,
    ShoppingBag, UtensilsCrossed, Trash2, Wrench, Send, MessageCircle, Mail, Copy, X, Crown, LayoutDashboard, Lock, FileText,
} from 'lucide-react';
import { useI18n, intlLocale } from '@/i18n/client';
import LanguageSwitcher from '@/components/LanguageSwitcher';

const STATUS = {
    pending: { label: 'En attente', bg: '#fef3c7', color: '#92400e' },
    approved: { label: 'Validé', bg: '#dcfce7', color: '#166534' },
    rejected: { label: 'Refusé', bg: '#fee2e2', color: '#991b1b' },
    suspended: { label: 'Suspendu', bg: '#e5e7eb', color: '#374151' },
};
const SUB = {
    trial: { label: 'Essai', bg: '#eff6ff', color: '#1d4ed8' },
    active: { label: 'Payé', bg: '#dcfce7', color: '#166534' },
    grace: { label: 'Délai de grâce', bg: '#fef3c7', color: '#92400e' },
    expired: { label: 'Expiré', bg: '#fee2e2', color: '#991b1b' },
};
const PLAN_NAMES = { essentiel: 'Essentiel', pro: 'Pro', premium: 'Premium' };
const fmt = (d) => (d ? new Date(d).toLocaleDateString(intlLocale()) : '—');
const chip = (s) => ({ background: s.bg, color: s.color, fontSize: '0.7rem', fontWeight: 800, padding: '0.15rem 0.55rem', borderRadius: '1rem', whiteSpace: 'nowrap' });
const btn = (bg, color = 'white') => ({ display: 'flex', alignItems: 'center', gap: 6, padding: '0.55rem 0.9rem', borderRadius: '0.7rem', background: bg, color, fontWeight: 700, fontSize: '0.85rem', whiteSpace: 'nowrap' });
const input = { width: '100%', padding: '0.7rem 0.8rem', borderRadius: '0.6rem', border: '1px solid #ddd' };

async function api(url, method = 'GET', body) {
    const res = await fetch(url, { method, headers: body ? { 'Content-Type': 'application/json' } : undefined, body: body ? JSON.stringify(body) : undefined });
    const json = await res.json();
    if (!json.success) throw new Error(json.error);
    return json.data;
}

function Modal({ title, onClose, children, width = 560 }) {
    const { t, tn } = useI18n();
    return (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }}>
            <div style={{ background: 'white', borderRadius: '1.2rem', width: '100%', maxWidth: width, maxHeight: '90vh', overflowY: 'auto', padding: '1.5rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.2rem' }}>
                    <h2 style={{ fontSize: '1.3rem' }}>{title}</h2>
                    <button onClick={onClose} aria-label={t("Fermer")}><X size={22} /></button>
                </div>
                {children}
            </div>
        </div>
    );
}

/** Sends the access link to the manager: e-mail (automatic when configured), WhatsApp, e-mail app, copy. */
function ShareModal({ share, restaurant, onClose }) {
    const { t, tn } = useI18n();
    const [copied, setCopied] = useState(false);
    return (
        <Modal title={t("Envoyer l’accès au gérant")} onClose={onClose}>
            <p style={{ marginBottom: '1rem', color: 'var(--glovo-gray)' }}>
                {t("{name} est validé.", { name: restaurant.name })}{' '}
                {share.emailSent ? <strong style={{ color: '#166534' }}>{t("Le lien a été envoyé automatiquement par e-mail.")}</strong>
                    : share.mailConfigured ? t("L’e-mail automatique n’a pas pu partir : envoyez le lien ci-dessous.")
                        : t("Envoyez-lui son lien de connexion :")}
            </p>
            <pre style={{ whiteSpace: 'pre-wrap', background: '#f9fafb', border: '1px solid #eee', borderRadius: '0.8rem', padding: '1rem', fontSize: '0.85rem', fontFamily: 'inherit', marginBottom: '1rem' }}>{share.message}</pre>
            <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
                {share.whatsapp && <a href={share.whatsapp} target="_blank" rel="noreferrer" style={btn('#25D366')}><MessageCircle size={16} /> {t("WhatsApp")}</a>}
                <a href={share.mailto} style={btn('#1a1a1a')}><Mail size={16} /> {t("E-mail")}</a>
                <button onClick={() => { navigator.clipboard?.writeText(share.message); setCopied(true); }} style={btn('#f3f4f6', '#1a1a1a')}><Copy size={16} /> {copied ? t("Copié !") : t("Copier le message")}</button>
            </div>
        </Modal>
    );
}

/** Subscription, plan and restrictions of one restaurant. */
function ManageModal({ restaurant, onClose, onSaved }) {
    const { t, tn } = useI18n();
    const [plan, setPlan] = useState(restaurant.plan || 'pro');
    const [amount, setAmount] = useState('');
    const [method, setMethod] = useState('especes');
    const [r, setR] = useState({ readOnly: false, ordersDisabled: false, threeDDisabled: false, maxDishes: '', note: '', ...(restaurant.restrictions || {}) });
    const [busy, setBusy] = useState(false);
    const sub = restaurant.subscription;

    const run = async (body, msg) => {
        setBusy(true);
        try {
            await api(`/api/superadmin/restaurants/${restaurant._id}`, 'PATCH', body);
            onSaved(msg);
        } catch (e) { alert(t(e.message)); } finally { setBusy(false); }
    };
    const extend = (addMonths, addDays = 0) => run({ action: 'subscription', plan, addMonths, addDays, amount: Number(amount) || 0, method: Number(amount) ? method : 'offert' }, 'Abonnement prolongé.');

    return (
        <Modal title={t("Abonnement & accès — {name}", { name: restaurant.name })} onClose={onClose} width={640}>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', marginBottom: '1.2rem' }}>
                <span style={chip(SUB[sub.state])}>{t(SUB[sub.state].label)}</span>
                <span style={{ fontSize: '0.9rem' }}>{sub.state === 'expired' ? t("Expiré depuis le {endsAt}", { endsAt: fmt(sub.endsAt) }) : t("Jusqu’au {endsAt} ({daysLeft} j)", { endsAt: fmt(sub.endsAt), daysLeft: sub.daysLeft })}</span>
            </div>

            <h3 style={{ fontSize: '1rem', marginBottom: '0.6rem' }}>{t("Offre")}</h3>
            <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1.2rem', flexWrap: 'wrap' }}>
                {Object.entries(PLAN_NAMES).map(([k, n]) => (
                    <button key={k} onClick={() => setPlan(k)} style={{ ...btn(plan === k ? '#1a1a1a' : '#f3f4f6', plan === k ? 'white' : '#1a1a1a') }}>{t(n)}</button>
                ))}
                {plan !== restaurant.plan && <button disabled={busy} onClick={() => run({ action: 'subscription', plan }, 'Offre modifiée.')} style={btn('#16a34a')}>{t("Enregistrer l’offre")}</button>}
            </div>

            <h3 style={{ fontSize: '1rem', marginBottom: '0.6rem' }}>{t("Prolonger (paiement reçu en main propre, geste commercial…)")}</h3>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.6rem', marginBottom: '0.6rem' }}>
                <input style={input} type="number" min="0" placeholder={t("Montant encaissé (optionnel)")} value={amount} onChange={(e) => setAmount(e.target.value)} />
                <select style={input} value={method} onChange={(e) => setMethod(e.target.value)}>
                    <option value="especes">{t("Espèces")}</option><option value="virement">{t("Virement")}</option><option value="cheque">{t("Chèque")}</option><option value="carte">{t("Carte")}</option>
                </select>
            </div>
            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '1.4rem' }}>
                <button disabled={busy} onClick={() => extend(0, 7)} style={btn('#f3f4f6', '#1a1a1a')}>{t("+7 jours")}</button>
                <button disabled={busy} onClick={() => extend(1)} style={btn('#1a1a1a')}>{t("+1 mois")}</button>
                <button disabled={busy} onClick={() => extend(3)} style={btn('#1a1a1a')}>{t("+3 mois")}</button>
                <button disabled={busy} onClick={() => extend(12)} style={btn('#1a1a1a')}>{t("+12 mois")}</button>
                <button disabled={busy} onClick={() => confirm(t("Terminer l’essai maintenant ?")) && run({ action: 'subscription', endTrial: true }, 'Essai terminé.')} style={btn('#fee2e2', '#991b1b')}>{t("Terminer l’essai")}</button>
            </div>

            <h3 style={{ fontSize: '1rem', marginBottom: '0.6rem', display: 'flex', gap: 6, alignItems: 'center' }}><Lock size={16} /> {t("Restreindre l’accès du gérant")}</h3>
            <div style={{ display: 'grid', gap: '0.5rem', marginBottom: '0.8rem' }}>
                {[['readOnly', 'Lecture seule (aucune modification du menu)'], ['ordersDisabled', 'Désactiver les commandes en ligne'], ['threeDDisabled', 'Désactiver la 3D et la réalité augmentée']].map(([k, l]) => (
                    <label key={k} style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                        <input type="checkbox" checked={Boolean(r[k])} onChange={(e) => setR({ ...r, [k]: e.target.checked })} /> {t(l)}
                    </label>
                ))}
                <label style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                    {t("Nombre maximum de plats")}
                    <input style={{ ...input, width: 110 }} type="number" min="0" placeholder={t("Offre")} value={r.maxDishes ?? ''} onChange={(e) => setR({ ...r, maxDishes: e.target.value })} />
                </label>
                <input style={input} placeholder={t("Message affiché au gérant (optionnel)")} value={r.note || ''} onChange={(e) => setR({ ...r, note: e.target.value })} />
            </div>
            <button disabled={busy} onClick={() => run({ action: 'restrictions', restrictions: r }, 'Restrictions enregistrées.')} className="btn-primary" style={{ justifyContent: 'center', width: '100%' }}>
                {t("Enregistrer les restrictions")}
            </button>
            <p style={{ fontSize: '0.8rem', color: 'var(--glovo-gray)', marginTop: '0.8rem' }}>
                {t("Pour bloquer complètement l’accès (connexion impossible), utilisez « Suspendre ».")}
            </p>
        </Modal>
    );
}

function ResetCard() {
    const { t, tn } = useI18n();
    const [groups, setGroups] = useState(null);
    const [scope, setScope] = useState({ accounts: true, menu: true, activity: true, files: true });
    const [confirmText, setConfirmText] = useState('');
    const [busy, setBusy] = useState(false);
    const [result, setResult] = useState(null);
    const [version, setVersion] = useState(0);
    useEffect(() => { api('/api/superadmin/reset').then(setGroups).catch((e) => alert(t(e.message))); }, [version]);

    const run = async () => {
        if (!confirm(t("Cette suppression est définitive. Continuer ?"))) return;
        setBusy(true);
        try {
            const res = await api('/api/superadmin/reset', 'POST', { confirm: confirmText, scope });
            setResult(res.deleted); setConfirmText(''); setVersion((v) => v + 1);
        } catch (e) { alert(t(e.message)); } finally { setBusy(false); }
    };

    return (
        <div className="card" style={{ padding: '1.5rem', border: '1px solid #fecaca', background: '#fffafa' }}>
            <h3 style={{ marginBottom: 6, color: '#991b1b', display: 'flex', alignItems: 'center', gap: 8 }}><Trash2 size={18} /> {t("Zone de danger : réinitialiser la plateforme")}</h3>
            <p style={{ fontSize: '0.88rem', color: 'var(--glovo-gray)', marginBottom: '1rem' }}>
                {t("Efface définitivement les données choisies. Votre compte administrateur et ces paramètres sont toujours conservés.")}
            </p>
            {!groups ? <p>{t("Chargement…")}</p> : (
                <div style={{ display: 'grid', gap: '0.6rem', marginBottom: '1rem' }}>
                    {Object.entries(groups).map(([key, g]) => (
                        <label key={key} style={{ display: 'flex', gap: 10, alignItems: 'flex-start', padding: '0.7rem 0.9rem', borderRadius: 12, background: 'white', border: '1px solid #f3d4d4', cursor: 'pointer' }}>
                            <input type="checkbox" checked={Boolean(scope[key])} onChange={(e) => setScope({ ...scope, [key]: e.target.checked })} style={{ marginTop: 3, accentColor: '#dc2626' }} />
                            <span>
                                <strong>{t(g.label)}</strong>
                                <span style={{ display: 'block', fontSize: '0.8rem', color: 'var(--glovo-gray)' }}>
                                    {Object.entries(g.counts).map(([n, c]) => `${c} ${t(n).toLowerCase()}`).join(' · ')}
                                </span>
                            </span>
                        </label>
                    ))}
                </div>
            )}
            <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap', alignItems: 'center' }}>
                <input style={{ ...input, maxWidth: 260 }} placeholder={t("Tapez SUPPRIMER")} value={confirmText} onChange={(e) => setConfirmText(e.target.value)} />
                <button type="button" disabled={busy || confirmText !== 'SUPPRIMER'} onClick={run} style={{ ...btn(confirmText === 'SUPPRIMER' ? '#dc2626' : '#e5a5a5'), padding: '0.75rem 1.1rem' }}>
                    <Trash2 size={16} /> {busy ? t("Suppression…") : t("Effacer définitivement")}
                </button>
            </div>
            {result && (
                <p style={{ marginTop: '0.9rem', fontSize: '0.88rem', color: '#166534', fontWeight: 600 }}>
                    {t("Effacé : {n}.", { n: Object.entries(result).map(([n, c]) => `${c} ${t(n).toLowerCase()}`).join(' · ') })}
                </p>
            )}
        </div>
    );
}

function SettingsTab() {
    const { t, tn } = useI18n();
    const [data, setData] = useState(null);
    const [busy, setBusy] = useState(false);
    useEffect(() => { api('/api/superadmin/settings').then(setData).catch((e) => alert(t(e.message))); }, []);
    if (!data) return <p>{t("Chargement…")}</p>;
    const s = data.settings;
    const set = (patch) => setData({ ...data, settings: { ...s, ...patch } });
    const save = async () => {
        setBusy(true);
        try {
            const saved = await api('/api/superadmin/settings', 'PATCH', s);
            setData({ ...data, settings: saved });
            alert(t("Paramètres enregistrés."));
        } catch (e) { alert(t(e.message)); } finally { setBusy(false); }
    };
    const field = (label, el) => <label style={{ display: 'grid', gap: 4, fontWeight: 600, fontSize: '0.9rem' }}>{t(label)}{el}</label>;
    return (
        <div style={{ display: 'grid', gap: '1.5rem', maxWidth: 820 }}>
            <div className="card" style={{ padding: '1.5rem' }}>
                <h3 style={{ marginBottom: '1rem' }}>{t("Offres et prix (par mois)")}</h3>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '1rem' }}>
                    {data.plans.map((p) => field(`${t(p.name)} (${s.currency})`, <input key={p.key} style={input} type="number" min="0" value={s.prices[p.key] ?? ''} onChange={(e) => set({ prices: { ...s.prices, [p.key]: e.target.value } })} />))}
                </div>
                <p style={{ fontSize: '0.8rem', color: 'var(--glovo-gray)', marginTop: 8 }}>{t("L’abonnement annuel offre automatiquement 2 mois.")}</p>
            </div>
            <div className="card" style={{ padding: '1.5rem', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '1rem' }}>
                {field('Essai gratuit (jours)', <input style={input} type="number" value={s.trialDays} onChange={(e) => set({ trialDays: e.target.value })} />)}
                {field('Délai de grâce (jours)', <input style={input} type="number" value={s.graceDays} onChange={(e) => set({ graceDays: e.target.value })} />)}
                {field('Alerte avant expiration (jours)', <input style={input} type="number" value={s.reminderDays} onChange={(e) => set({ reminderDays: e.target.value })} />)}
                {field('Offre à la validation', <select style={input} value={s.defaultPlan} onChange={(e) => set({ defaultPlan: e.target.value })}>{data.plans.map((p) => <option key={p.key} value={p.key}>{p.name}</option>)}</select>)}
                {field('Devise', <input style={input} value={s.currency} onChange={(e) => set({ currency: e.target.value })} />)}
                {field('Indicatif WhatsApp', <input style={input} value={s.countryCode} onChange={(e) => set({ countryCode: e.target.value })} />)}
            </div>
            <div className="card" style={{ padding: '1.5rem', display: 'grid', gap: '1rem' }}>
                {field('Instructions de paiement (RIB, bénéficiaire…)', <textarea style={{ ...input, height: 110 }} value={s.paymentInstructions} onChange={(e) => set({ paymentInstructions: e.target.value })} placeholder={t("Virement à : …\nRIB : …\nRéférence : nom du restaurant")} />)}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                    {field('Téléphone de contact', <input style={input} value={s.contactPhone || ''} onChange={(e) => set({ contactPhone: e.target.value })} />)}
                    {field('E-mail de contact', <input style={input} value={s.contactEmail || ''} onChange={(e) => set({ contactEmail: e.target.value })} />)}
                </div>
            </div>
            <div className="card" style={{ padding: '1.5rem' }}>
                <h3 style={{ marginBottom: '0.8rem' }}>{t("Services connectés")}</h3>
                {[['mail', 'E-mails automatiques (RESEND_API_KEY + MAIL_FROM)'], ['kiri', 'Scan 3D photogrammétrique — KIRI Engine (KIRI_API_KEY)'], ['meshy', 'Reconstruction 3D par IA — Meshy (MESHY_API_KEY)'], ['trellis', data.services.trellis === 'hf' ? 'Photo → 3D par IA — Microsoft TRELLIS.2, démo gratuite Hugging Face (HF_TOKEN, quelques plats par jour)' : 'Photo → 3D par IA — Microsoft TRELLIS.2 via fal.ai (FAL_KEY)']].map(([k, l]) => (
                    <div key={k} style={{ display: 'flex', gap: 8, alignItems: 'center', padding: '0.3rem 0' }}>
                        {data.services[k] ? <CheckCircle2 size={18} color="#16a34a" /> : <XCircle size={18} color="#9ca3af" />} {t(l)}
                    </div>
                ))}
            </div>
            <button className="btn-primary" disabled={busy} onClick={save} style={{ justifyContent: 'center' }}>{busy ? t("Enregistrement…") : t("Enregistrer les paramètres")}</button>
            <ResetCard />
        </div>
    );
}

function PaymentsTab({ onChanged }) {
    const { t, tn } = useI18n();
    const [list, setList] = useState(null);
    const [version, setVersion] = useState(0);
    useEffect(() => { api('/api/superadmin/payments').then(setList).catch((e) => alert(t(e.message))); }, [version]);
    if (!list) return <p>{t("Chargement…")}</p>;
    const act = async (p, action) => {
        let note;
        if (action === 'reject') { note = prompt(t("Motif du refus :")); if (note === null) return; }
        try { await api(`/api/superadmin/payments/${p._id}`, 'PATCH', { action, note }); setVersion((v) => v + 1); onChanged(); } catch (e) { alert(t(e.message)); }
    };
    const pending = list.filter((p) => p.status === 'pending');
    const done = list.filter((p) => p.status !== 'pending');
    const Row = ({ p }) => (
        <div className="card" style={{ padding: '1rem 1.2rem', display: 'flex', gap: '1rem', alignItems: 'center', flexWrap: 'wrap' }}>
            <div style={{ flex: 1, minWidth: 220 }}>
                <strong>{p.restaurant?.name || '—'}</strong>
                <div style={{ fontSize: '0.85rem', color: 'var(--glovo-gray)' }}>
                    {t(PLAN_NAMES[p.plan])} · {p.months ? tn("{months} mois", p.months, { months: p.months }) : ''}{p.days ? ` ${tn('{days} j', p.days, { days: p.days })}` : ''} · {p.method} {p.reference ? t("· réf. {reference}", { reference: p.reference }) : ''} · {fmt(p.createdAt)}{p.declaredBy === 'admin' ? t(" · saisi par l’admin") : ''}
                </div>
            </div>
            <strong style={{ fontSize: '1.1rem' }}>{p.amount} {p.currency}</strong>
            {p.receiptUrl && <a href={p.receiptUrl} target="_blank" rel="noreferrer" style={btn('#f3f4f6', '#1a1a1a')}><FileText size={15} /> {t("Justificatif")}</a>}
            {p.status === 'pending' ? (
                <>
                    <button onClick={() => act(p, 'validate')} style={btn('#16a34a')}><CheckCircle2 size={16} /> {t("Valider")}</button>
                    <button onClick={() => act(p, 'reject')} style={btn('#dc2626')}><XCircle size={16} /> {t("Refuser")}</button>
                </>
            ) : (
                <span style={chip(p.status === 'validated' ? SUB.active : SUB.expired)}>{p.status === 'validated' ? (p.periodEnd ? t("Validé → {date}", { date: fmt(p.periodEnd) }) : t("Validé")) : t("Refusé")}</span>
            )}
        </div>
    );
    return (
        <div style={{ display: 'grid', gap: '1.5rem' }}>
            <div>
                <h3 style={{ marginBottom: '0.8rem' }}>{t("À vérifier ({length})", { length: pending.length })}</h3>
                <div style={{ display: 'grid', gap: '0.7rem' }}>
                    {pending.length ? pending.map((p) => <Row key={p._id} p={p} />) : <div className="card" style={{ padding: '1.5rem', color: 'var(--glovo-gray)' }}>{t("Aucun paiement en attente.")}</div>}
                </div>
            </div>
            {done.length > 0 && (
                <div>
                    <h3 style={{ marginBottom: '0.8rem' }}>{t("Historique")}</h3>
                    <div style={{ display: 'grid', gap: '0.7rem' }}>{done.map((p) => <Row key={p._id} p={p} />)}</div>
                </div>
            )}
        </div>
    );
}

export default function SuperAdminPage() {
    const { t, tn } = useI18n();
    const [tab, setTab] = useState('requests');
    const [data, setData] = useState({ restaurants: [], orphans: 0, pendingPayments: 0 });
    const [loading, setLoading] = useState(true);
    const [busy, setBusy] = useState('');
    const [version, setVersion] = useState(0);
    const [share, setShare] = useState(null);
    const [managing, setManaging] = useState(null);
    const [filter, setFilter] = useState('approved');
    const load = () => setVersion((v) => v + 1);

    useEffect(() => {
        let alive = true;
        fetch('/api/superadmin/restaurants').then((res) => res.json()).then((json) => {
            if (!alive) return;
            if (json.success) setData(json.data);
            setLoading(false);
        });
        return () => { alive = false; };
    }, [version]);

    const act = async (r, action) => {
        let note;
        if (action === 'reject' || action === 'suspend') {
            note = prompt(t(action === 'reject' ? 'Motif du refus (optionnel) :' : 'Motif de la suspension (optionnel) :'));
            if (note === null) return;
        }
        setBusy(r._id + action);
        try {
            const res = await api(`/api/superadmin/restaurants/${r._id}`, 'PATCH', { action, note });
            if (res.share) setShare({ share: res.share, restaurant: r });
            load();
        } catch (e) { alert(t(e.message)); } finally { setBusy(''); }
    };

    const remove = async (r) => {
        if (!confirm(t("Supprimer définitivement la demande « {name} » et le compte du gérant ?", { name: r.name }))) return;
        try { await api(`/api/superadmin/restaurants/${r._id}`, 'DELETE'); load(); } catch (e) { alert(t(e.message)); }
    };

    const manage = async (r) => {
        await api('/api/superadmin/act-as', 'POST', { restaurantId: r._id });
        window.location.href = '/admin/dashboard';
    };

    const maintenance = async (body, confirmText) => {
        if (confirmText && !confirm(t(confirmText))) return;
        setBusy('maintenance');
        try { alert(t("Terminé : {n}", { n: JSON.stringify(await api('/api/superadmin/maintenance', 'POST', body)) })); load(); }
        catch (e) { alert(t(e.message)); } finally { setBusy(''); }
    };

    const requests = data.restaurants.filter((r) => r.status === 'pending');
    const others = data.restaurants.filter((r) => r.status !== 'pending' && (filter === 'all' || r.status === filter));
    const approved = data.restaurants.filter((r) => r.status === 'approved');
    const count = (s) => data.restaurants.filter((r) => r.status === s).length;

    const NAV = [
        ['requests', Inbox, 'Demandes', requests.length],
        ['restaurants', Store, 'Restaurants', 0],
        ['payments', Wallet, 'Paiements', data.pendingPayments],
        ['settings', Settings, 'Paramètres', 0],
    ];

    const RestaurantCard = ({ r }) => {
        const st = STATUS[r.status];
        const sub = r.subscription;
        return (
            <div className="card" style={{ padding: '1.2rem', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '1rem', alignItems: 'center' }}>
                <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4, flexWrap: 'wrap' }}>
                        <strong style={{ fontSize: '1.1rem' }}>{r.name}</strong>
                        <span style={chip(st)}>{t(st.label)}</span>
                        {r.status === 'approved' && sub && <span style={chip(SUB[sub.state])}><Crown size={10} style={{ verticalAlign: -1 }} /> {t(PLAN_NAMES[r.plan])} · {t(SUB[sub.state].label)}{sub.state !== 'expired' ? ` · ${tn('{days} j', sub.daysLeft, { days: sub.daysLeft })}` : ''}</span>}
                        {r.stats.pendingPayments > 0 && <span style={chip(SUB.grace)}>{t("Paiement à vérifier")}</span>}
                    </div>
                    <div style={{ fontSize: '0.85rem', color: 'var(--glovo-gray)' }}>{[r.cuisine, r.city, r.address].filter(Boolean).join(' · ') || '—'}</div>
                    {r.description && <p style={{ fontSize: '0.85rem', marginTop: 6 }}>{r.description}</p>}
                    <div style={{ fontSize: '0.85rem', marginTop: 8 }}><strong>{r.owner?.name}</strong> · {r.owner?.email} · {r.owner?.phone}</div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--glovo-gray)', marginTop: 4 }}>
                        {t("Demande du {createdAt}", { createdAt: fmt(r.createdAt) })}{r.reviewNote ? t(" · Note : {reviewNote}", { reviewNote: r.reviewNote }) : ''}{r.accessSentAt ? t(" · Accès envoyé le {accessSentAt}", { accessSentAt: fmt(r.accessSentAt) }) : ''}
                    </div>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.7rem', alignItems: 'flex-end' }}>
                    {r.status === 'approved' && (
                        <div style={{ display: 'flex', gap: '1rem', fontSize: '0.85rem', color: 'var(--glovo-gray)', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                            <span style={{ display: 'flex', gap: 4, alignItems: 'center' }}><UtensilsCrossed size={14} /> {r.stats.dishes}</span>
                            <span style={{ display: 'flex', gap: 4, alignItems: 'center' }}><Box size={14} /> {t("{dishes3d} en 3D", { dishes3d: r.stats.dishes3d })}</span>
                            <span style={{ display: 'flex', gap: 4, alignItems: 'center' }}><ShoppingBag size={14} /> {r.stats.orders}</span>
                            <a href={`/r/${r.slug}`} target="_blank" rel="noreferrer" style={{ display: 'flex', gap: 4, alignItems: 'center', fontWeight: 700, color: 'var(--glovo-dark)' }}><ExternalLink size={14} /> {t("Menu")}</a>
                        </div>
                    )}
                    <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                        {r.status === 'approved' && (
                            <>
                                <button onClick={() => manage(r)} style={btn('var(--tabli-mint)', '#1a1a1a')}><LayoutDashboard size={16} /> {t("Gérer")}</button>
                                <button onClick={() => setManaging(r)} style={btn('#1a1a1a')}><Crown size={16} /> {t("Abonnement & accès")}</button>
                                <button disabled={!!busy} onClick={() => act(r, 'send-access')} style={btn('#f3f4f6', '#1a1a1a')}><Send size={16} /> {t("Envoyer l’accès")}</button>
                                <button disabled={!!busy} onClick={() => act(r, 'suspend')} style={btn('#4b5563')}><PauseCircle size={16} /> {t("Suspendre")}</button>
                            </>
                        )}
                        {r.status !== 'approved' && (
                            <button disabled={!!busy} onClick={() => act(r, 'approve')} style={btn('#16a34a')}>
                                {r.status === 'suspended' ? <PlayCircle size={16} /> : <CheckCircle2 size={16} />} {r.status === 'suspended' ? t("Réactiver") : t("Valider")}
                            </button>
                        )}
                        {r.status === 'pending' && <button disabled={!!busy} onClick={() => act(r, 'reject')} style={btn('#dc2626')}><XCircle size={16} /> {t("Refuser")}</button>}
                        {r.status !== 'approved' && <button onClick={() => remove(r)} style={btn('#f3f4f6', '#991b1b')} aria-label={t("Supprimer")}><Trash2 size={16} /></button>}
                    </div>
                </div>
            </div>
        );
    };

    return (
        <div className="admin-layout" style={{ display: 'flex', minHeight: '100vh', backgroundColor: '#f9fafb' }}>
            <aside className="admin-sidebar" style={{ width: '260px', backgroundColor: 'var(--glovo-dark)', color: 'white', padding: '2rem 1rem', display: 'flex', flexDirection: 'column' }}>
                <div style={{ fontSize: '1.2rem', fontWeight: 900, color: 'var(--tabli-mint)', marginBottom: '3rem', padding: '0 1rem' }}>
                    {t("ADMIN PANEL")}
                    <div style={{ fontSize: '0.75rem', color: '#9ca3af', fontWeight: 600, marginTop: 4 }}>{t("Plateforme · tous les restaurants")}</div>
                </div>
                <nav style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', flexGrow: 1 }}>
                    {NAV.map(([key, Icon, label, badge]) => (
                        <button key={key} onClick={() => setTab(key)} style={{
                            display: 'flex', alignItems: 'center', gap: '1rem', padding: '1rem', borderRadius: '0.5rem', fontWeight: 600,
                            color: tab === key ? 'var(--glovo-dark)' : 'white', backgroundColor: tab === key ? 'var(--tabli-mint)' : 'transparent',
                        }}>
                            <Icon size={20} /> {t(label)}
                            {badge > 0 && <span style={{ marginInlineStart: 'auto', background: '#ef4444', color: 'white', borderRadius: '1rem', fontSize: '0.75rem', padding: '0 0.45rem', minWidth: 20, textAlign: 'center' }}>{badge}</span>}
                        </button>
                    ))}
                </nav>
                <div className="sidebar-lang"><LanguageSwitcher tone="light" compact up /></div>
                <button onClick={() => signOut({ callbackUrl: '/' })} style={{ display: 'flex', alignItems: 'center', gap: '1rem', padding: '1rem', color: '#9ca3af', marginTop: 'auto' }}>
                    <LogOut size={20} /> {t("Déconnexion")}
                </button>
            </aside>

            <main className="admin-main" style={{ flexGrow: 1, padding: '2rem', minWidth: 0 }}>
                <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem', gap: '1rem', flexWrap: 'wrap' }}>
                    <h1 style={{ fontSize: '1.8rem', fontWeight: 700 }}>
                        {tab === 'requests' && t("Demandes de création de compte")}
                        {tab === 'restaurants' && t("Restaurants")}
                        {tab === 'payments' && t("Paiements des abonnements")}
                        {tab === 'settings' && t("Paramètres de la plateforme")}
                    </h1>
                </header>

                {tab !== 'settings' && tab !== 'payments' && (
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '1rem', marginBottom: '2rem' }}>
                        {[
                            ['Demandes en attente', requests.length, '#f59e0b'],
                            ['Restaurants actifs', count('approved'), '#10b981'],
                            ['Plats en 3D', approved.reduce((t, r) => t + r.stats.dishes3d, 0), '#8b5cf6'],
                            ['Paiements à vérifier', data.pendingPayments, '#3b82f6'],
                        ].map(([label, value, color]) => (
                            <div key={label} className="card" style={{ padding: '1.2rem', borderTop: `4px solid ${color}` }}>
                                <div style={{ fontSize: '0.8rem', color: 'var(--glovo-gray)', fontWeight: 600 }}>{t(label)}</div>
                                <div style={{ fontSize: '2rem', fontWeight: 900 }}>{value}</div>
                            </div>
                        ))}
                    </div>
                )}

                {loading ? <p>{t("Chargement…")}</p> : (
                    <>
                        {tab === 'requests' && (
                            <div style={{ display: 'grid', gap: '1rem' }}>
                                {requests.length ? requests.map((r) => <RestaurantCard key={r._id} r={r} />) : (
                                    <div className="card" style={{ padding: '3rem', textAlign: 'center', color: 'var(--glovo-gray)' }}>{t("Aucune demande en attente.")}</div>
                                )}
                            </div>
                        )}

                        {tab === 'restaurants' && (
                            <>
                                {data.orphans > 0 && (
                                    <div className="card" style={{ padding: '1.2rem', marginBottom: '1.5rem', borderLeft: '4px solid #f59e0b' }}>
                                        <div style={{ fontWeight: 800, marginBottom: 4, display: 'flex', gap: 8, alignItems: 'center' }}><Wrench size={18} /> {t("Données de l’ancienne version")}</div>
                                        <p style={{ fontSize: '0.9rem', color: 'var(--glovo-gray)', marginBottom: '0.8rem' }}>
                                            {t("{orphans} plats/commandes ont été créés avant la plateforme multi-restaurants. Rattachez-les à un restaurant validé :", { orphans: data.orphans })}
                                        </p>
                                        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                                            {approved.map((r) => (
                                                <button key={r._id} disabled={busy === 'maintenance'} onClick={() => maintenance({ action: 'assign-orphans', restaurantId: r._id }, t('Rattacher toutes les anciennes données à « {name} » ?', { name: r.name }))} style={btn('#f3f4f6', 'var(--glovo-dark)')}>{r.name}</button>
                                            ))}
                                            {approved.length === 0 && <span style={{ fontSize: '0.85rem' }}>{t("Validez d’abord un restaurant.")}</span>}
                                        </div>
                                    </div>
                                )}
                                <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1.5rem', overflowX: 'auto', alignItems: 'center' }}>
                                    {[['approved', 'Validés'], ['suspended', 'Suspendus'], ['rejected', 'Refusés'], ['all', 'Tous']].map(([key, label]) => (
                                        <button key={key} onClick={() => setFilter(key)} style={{
                                            padding: '0.5rem 1rem', borderRadius: '2rem', fontWeight: 700, fontSize: '0.85rem', whiteSpace: 'nowrap',
                                            background: filter === key ? 'var(--glovo-dark)' : 'white', color: filter === key ? 'white' : 'var(--glovo-dark)', border: '1px solid #e5e7eb',
                                        }}>{t(label)}{key !== 'all' ? ` (${count(key)})` : ''}</button>
                                    ))}
                                    <button onClick={() => maintenance({ action: 'sync-indexes' })} disabled={busy === 'maintenance'} title={t("Reconstruit les index de la base")} style={{ marginInlineStart: 'auto', color: 'var(--glovo-gray)', display: 'flex', alignItems: 'center', gap: 4, fontSize: '0.8rem' }}>
                                        <Wrench size={14} /> {t("Index")}
                                    </button>
                                </div>
                                <div style={{ display: 'grid', gap: '1rem' }}>
                                    {others.length ? others.map((r) => <RestaurantCard key={r._id} r={r} />) : (
                                        <div className="card" style={{ padding: '3rem', textAlign: 'center', color: 'var(--glovo-gray)' }}>{t("Aucun restaurant dans cette catégorie.")}</div>
                                    )}
                                </div>
                            </>
                        )}

                        {tab === 'payments' && <PaymentsTab onChanged={load} />}
                        {tab === 'settings' && <SettingsTab />}
                    </>
                )}
            </main>

            {share && <ShareModal share={share.share} restaurant={share.restaurant} onClose={() => setShare(null)} />}
            {managing && (
                <ManageModal
                    restaurant={managing}
                    onClose={() => setManaging(null)}
                    onSaved={(msg) => { setManaging(null); load(); if (msg) alert(t(msg)); }}
                />
            )}
        </div>
    );
}
