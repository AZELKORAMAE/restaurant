"use client";
import { useEffect, useRef, useState } from 'react';
import { useI18n } from '@/i18n/client';

export default function DishPhotoReview({ file, onAccept, onCancel, busy }) {
    const { t } = useI18n();
    const canvas = useRef(null);
    const [image, setImage] = useState(null);
    const [zoom, setZoom] = useState(1);
    const [x, setX] = useState(50);
    const [y, setY] = useState(50);
    const [error, setError] = useState('');

    useEffect(() => {
        const url = URL.createObjectURL(file);
        const img = new Image();
        img.onload = () => setImage(img);
        img.onerror = () => setError(t("Cette photo ne peut pas être ouverte."));
        img.src = url;
        return () => { img.onload = img.onerror = null; URL.revokeObjectURL(url); };
    }, [file]);

    useEffect(() => {
        if (!image) return;
        const el = canvas.current;
        const scale = Math.max(el.width / image.width, el.height / image.height) * zoom;
        const width = image.width * scale, height = image.height * scale;
        el.getContext('2d').drawImage(image, (el.width - width) * x / 100, (el.height - height) * y / 100, width, height);
    }, [image, zoom, x, y]);

    return (
        <section style={{ marginBlock: '1rem' }}>
            <h4>{t("Cadrer la photo")}</h4>
            <p>{t("La partie visible dans ce cadre sera affichée dans le menu.")}</p>
            <canvas ref={canvas} width="1200" height="960" style={{ width: '100%', maxWidth: 480, height: 'auto', display: 'block', borderRadius: 12 }} />
            {[[ 'Zoom', zoom, setZoom, 1, 3, .05 ], ['Horizontal', x, setX, 0, 100, 1], ['Vertical', y, setY, 0, 100, 1]].map(([text, value, change, min, max, step]) => (
                <label key={text} style={{ display: 'flex', gap: 12, alignItems: 'center', marginBlock: 8 }}>
                    {text}<input type="range" min={min} max={max} step={step} value={value} onChange={e => change(Number(e.target.value))} disabled={busy} />
                </label>
            ))}
            {error && <p role="alert">{error}</p>}
            <div style={{ display: 'flex', gap: 16 }}>
                <button type="button" className="btn-primary" disabled={!image || busy} onClick={() => canvas.current.toBlob(blob => blob ? onAccept(blob) : setError(t("Impossible de préparer la photo.")), 'image/jpeg', .88)}>{busy ? t("Envoi…") : t("Utiliser ce cadrage")}</button>
                <button type="button" disabled={busy} onClick={onCancel}>{t("Ignorer")}</button>
            </div>
        </section>
    );
}
