"use client";
import { useEffect, useRef, useState } from 'react';
import { Sparkles, Loader2 } from 'lucide-react';
import { useI18n } from '@/i18n/client';

const needs3d = (d) => d.image && !['ready', 'processing'].includes(d.model3d?.status);

/**
 * "Whole menu in 3D": sends every dish that has a photo but no 3D model to TRELLIS.2,
 * then follows the generations until they are ready. Shown only when TRELLIS.2 is configured.
 * backend 'hf' (free demo, daily quota): one dish at a time, the next one starts when the previous is done.
 */
export default function MenuTo3D({ dishes, onDishModel, backend }) {
    const { t } = useI18n();
    const [sending, setSending] = useState(null); // { done, total }
    const [message, setMessage] = useState('');
    const polling = useRef(false);
    const queue = useRef([]); // free demo: dishes waiting for their turn
    const current = useRef(null); // free demo: the dish sent last
    const [waiting, setWaiting] = useState(0);

    const todo = dishes.filter(needs3d);
    const running = dishes.filter((d) => d.model3d?.status === 'processing');
    const runningKey = running.map((d) => d._id).join(',');

    // Follow the generations in progress, one dish at a time (each finished model is processed on the server).
    useEffect(() => {
        if (!runningKey) return;
        const ids = runningKey.split(',');
        const timer = setInterval(async () => {
            if (polling.current) return;
            polling.current = true;
            try {
                for (const id of ids) {
                    const json = await (await fetch(`/api/dishes/${id}/model3d`)).json().catch(() => null);
                    if (json?.success) onDishModel(id, json.data);
                }
            } finally {
                polling.current = false;
            }
        }, 8000);
        return () => clearInterval(timer);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [runningKey]);

    /** Sends one dish; false when the following ones would fail the same way. */
    const send = async (dish) => {
        const json = await (await fetch(`/api/dishes/${dish._id}/model3d`, {
            method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ provider: 'trellis' }),
        })).json().catch(() => ({ success: false, error: 'Erreur réseau.' }));
        if (json.success) onDishModel(dish._id, json.data);
        else setMessage(`${dish.name} : ${t(json.error)}`);
        return json.success || !(json.code === 'plan_limit' || json.code === 'feature_disabled' || /FAL_KEY|HF_TOKEN/.test(json.error || ''));
    };

    const start = async () => {
        if (!confirm(t("Créer la 3D de {n} plat(s) avec l’IA TRELLIS.2, à partir de leur photo principale ?", { n: todo.length }))) return;
        setMessage('');
        if (backend === 'hf') {
            queue.current = todo.map((d) => d._id);
            setWaiting(queue.current.length);
            if (!running.length) next();
            return;
        }
        setSending({ done: 0, total: todo.length });
        for (const [i, dish] of todo.entries()) {
            if (!(await send(dish))) break;
            setSending({ done: i + 1, total: todo.length });
        }
        setSending(null);
    };

    // Free demo: the next dish of the queue starts once nothing is generating any more.
    const next = async () => {
        const id = queue.current.shift();
        current.current = id;
        setWaiting(queue.current.length);
        const dish = id && dishes.find((d) => d._id === id);
        if (!dish) return;
        setSending({ done: 0, total: 1 });
        const goOn = await send(dish);
        setSending(null);
        if (!goOn) {
            queue.current = [];
            setWaiting(0);
        }
    };
    useEffect(() => {
        if (backend !== 'hf' || runningKey || sending || !queue.current.length) return;
        const last = dishes.find((d) => d._id === current.current);
        if (/quota|HF_TOKEN/i.test(last?.model3d?.error || '')) { // the following dishes would fail the same way
            queue.current = [];
            setWaiting(0);
            return;
        }
        next();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [runningKey, sending, backend]);

    if (!todo.length && !running.length && !message) return null;
    return (
        <div className="card" style={{ padding: '1rem 1.2rem', marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '1rem', flexWrap: 'wrap', background: 'linear-gradient(135deg,#203e32,#2f5a46)', color: 'white' }}>
            <Sparkles size={22} color="#a9daba" />
            <div style={{ flex: 1, minWidth: 220 }}>
                <div style={{ fontWeight: 800 }}>{t("Tout le menu en 3D, en un clic")}</div>
                <div style={{ fontSize: '0.82rem', opacity: 0.85 }}>
                    {running.length
                        ? (running.length > 1 ? t("{n} plats en cours de génération (1 à 3 minutes chacun)…", { n: running.length }) : t("1 plat en cours de génération (1 à 3 minutes)…"))
                        : t("L’IA Microsoft TRELLIS.2 crée un modèle 3D texturé depuis la photo de chaque plat. Ajustez ensuite la taille dans le Studio 3D.")}
                    {waiting > 0 && <> {waiting > 1 ? t("{n} autres plats attendent leur tour.", { n: waiting }) : t("1 autre plat attend son tour.")}</>}
                    {backend === 'hf' && !running.length && !waiting && <div style={{ opacity: 0.75, marginTop: 2 }}>{t("Mode gratuit (démo Hugging Face) : quelques plats par jour, un à la fois.")}</div>}
                </div>
                {message && <div role="alert" style={{ fontSize: '0.82rem', marginTop: 6, color: '#fecaca' }}>{message}</div>}
            </div>
            {todo.length > 0 && !waiting && (
                <button type="button" onClick={start} disabled={!!sending || (backend === 'hf' && running.length > 0)} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '0.7rem 1.1rem', borderRadius: '0.8rem', background: '#a9daba', color: '#203e32', fontWeight: 800, fontSize: '0.9rem' }}>
                    {sending ? <Loader2 size={17} className="spin-slow" /> : <Sparkles size={17} />}
                    {sending ? t("Envoi {done}/{total}…", sending) : (todo.length > 1 ? t("Générer la 3D de {n} plats", { n: todo.length }) : t("Générer la 3D de 1 plat"))}
                </button>
            )}
            {!todo.length && running.length > 0 && <Loader2 size={20} className="spin-slow" />}
        </div>
    );
}
