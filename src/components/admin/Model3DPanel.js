"use client";
import React, { useEffect, useState } from 'react';
import { Box, ScanLine, Wand2, Trash2, Sparkles, Info, Loader2, SlidersHorizontal, Crown, ChevronDown, ChevronUp } from 'lucide-react';
import DishViewer3D from '@/components/ar/DishViewer3D';
import DishScanStudio from '@/components/admin/DishScanStudio';
import ModelStudio from '@/components/admin/ModelStudio';
import { uploadFile } from '@/lib/upload-client';
import { useI18n, rich } from '@/i18n/client';

const SOURCE_LABEL = { scan: 'Scan 3D réel', ai: 'Reconstruction IA', plate: 'Aperçu depuis la photo' };
const sourceLabel = (m) => (m.source === 'ai' && m.provider === 'trellis' ? 'IA · TRELLIS.2' : SOURCE_LABEL[m.source] || 'Modèle prêt');

const box = { padding: '1.5rem', background: '#f7f3ec', borderRadius: 'var(--radius-lg)', marginBottom: '2rem' };
const card = { background: 'white', borderRadius: '0.9rem', padding: '1rem' };
const btn = (bg = 'white', color = 'var(--glovo-dark)') => ({ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.7rem 1rem', borderRadius: '0.8rem', border: '1px solid #ddd', background: bg, color, fontWeight: 700, fontSize: '0.85rem', cursor: 'pointer' });

const LUXURY_TIPS = [
    ['Lumière', 'Lumière du jour douce ou deux lampes diffuses. Pas de spot direct, pas de flash : aucune ombre dure ni reflet.'],
    ['Fond', 'Posez le plat sur une table unie et mate (nappe, bois clair). Dégagez tout autour : verres, couverts, mains.'],
    ['Le plat', 'Dressage final, sauce bien nette, bords d’assiette essuyés. Ne touchez plus au plat pendant le scan.'],
    ['Les photos', '3 tours complets : au-dessus, à hauteur d’épaule, presque au ras de la table. 40 à 60 photos, chacune nette, le plat entier dans le cadre.'],
    ['Mouvement', 'C’est vous qui tournez autour du plat, à pas réguliers (une photo tous les 20-30 cm). Ne faites pas tourner l’assiette.'],
    ['Après', 'Ouvrez le Studio 3D : mettez le plat à niveau, entrez son diamètre réel mesuré au mètre, retirez la table. C’est ce qui donne un rendu « vitrine ».'],
];

/**
 * 3D section of the dish form. `model3d` is part of the form data; actions that need the
 * server (automatic scan, studio) are available once the dish has been saved (`dishId`).
 */
export default function Model3DPanel({ dishId, model3d = {}, photo, onChange, onImportBusyChange, features = {}, canAutoScan = false }) {
    const { t } = useI18n();
    const [captureOpen, setCaptureOpen] = useState(false);
    const [studioOpen, setStudioOpen] = useState(false);
    const [tipsOpen, setTipsOpen] = useState(false);
    const [busy, setBusy] = useState('');
    const [progress, setProgress] = useState(null);
    const m = { status: 'none', captureImages: [], realDiameterCm: 26, ...model3d };
    const minPhotos = features.minScanPhotos || 20;

    const set = (patch) => onChange({ ...m, ...patch });

    // Poll the automatic reconstruction while it runs
    useEffect(() => {
        if (m.status !== 'processing' || !dishId) return;
        const t = setInterval(async () => {
            try {
                const json = await (await fetch(`/api/dishes/${dishId}/model3d`)).json();
                if (json.success) onChange((prev) => ({ ...(prev || {}), ...json.data }));
            } catch { /* retry on next tick */ }
        }, 6000);
        return () => clearInterval(t);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [m.status, dishId]);

    /** Saves a new 3D file on the dish right away (it goes through the server pipeline). */
    const attach = async (fields) => {
        if (!dishId) { set({ ...fields, status: 'ready' }); return; } // new dish: saved with the form
        const res = await fetch(`/api/dishes/${dishId}`, {
            method: 'PATCH', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ model3d: { ...fields, realDiameterCm: m.realDiameterCm } }),
        });
        const json = await res.json();
        if (!json.success) throw new Error(json.error);
        onChange(json.data.model3d);
    };

    const importModel = async (e) => {
        const file = e.target.files?.[0];
        e.target.value = '';
        if (!file) return;
        const ext = file.name.toLowerCase().split('.').pop();
        if (!['glb', 'usdz'].includes(ext)) return alert(t("Formats acceptés : .glb (Android / Web) et .usdz (iPhone)."));
        onImportBusyChange(true);
        setBusy('upload');
        setProgress(0);
        try {
            if (ext === 'usdz') {
                // Scan iPhone (Object Capture) : on garde le USDZ pour l'AR iPhone et on le convertit
                // en GLB pour l'affichage dans la page et sur Android
                const usdzUrl = await uploadFile(file, { onProgress: (p) => setProgress(p * 0.5) });
                const { usdzToGlb } = await import('@/lib/usdz-to-glb');
                const glb = await usdzToGlb(file);
                const glbUrl = await uploadFile(glb, { filename: file.name.replace(/.usdz$/i, '.glb'), onProgress: (p) => setProgress(0.5 + p * 0.5) });
                setBusy('process');
                await attach({ glb: glbUrl, source: 'scan', usdz: usdzUrl });
            } else {
                const url = await uploadFile(file, { onProgress: setProgress });
                setBusy('process');
                await attach({ glb: url, source: 'scan', usdz: null });
            }
        } catch (err) {
            alert(t("Erreur d'import : {message}", { message: err.message }));
        } finally {
            setBusy('');
            setProgress(null);
            onImportBusyChange(false);
        }
    };

    const generatePreview = async () => {
        if (!photo) return alert(t("Ajoutez d'abord la photo principale du plat."));
        setBusy('plate');
        try {
            const { generatePlateGlb } = await import('@/lib/plate-generator');
            const blob = await generatePlateGlb(photo, { diameterCm: m.realDiameterCm || 26 });
            const url = await uploadFile(blob, { filename: 'apercu-3d.glb' });
            await attach({ glb: url, source: 'plate' });
        } catch (err) {
            alert(t("Impossible de générer l'aperçu : {message}", { message: err.message }));
        } finally {
            setBusy('');
        }
    };

    const autoScan = async () => {
        if (!dishId) return alert(t("Enregistrez le plat une première fois, puis lancez le scan automatique."));
        setBusy('auto');
        try {
            await fetch(`/api/dishes/${dishId}`, {
                method: 'PATCH', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ model3d: { captureImages: m.captureImages, realDiameterCm: m.realDiameterCm } }),
            });
            const json = await (await fetch(`/api/dishes/${dishId}/model3d`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' })).json();
            if (!json.success) throw new Error(json.error);
            onChange({ ...m, ...json.data });
        } catch (err) {
            alert(t(err.message));
        } finally {
            setBusy('');
        }
    };

    /** One photo → 3D with Microsoft TRELLIS.2 (platform's fal.ai account, or the free Hugging Face demo). */
    const generateAI = async () => {
        if (m.glb && !confirm(t("Remplacer le modèle 3D actuel par une génération IA ?"))) return;
        setBusy('trellis');
        try {
            const json = await (await fetch(`/api/dishes/${dishId}/model3d`, {
                method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ provider: 'trellis', image: photo }),
            })).json();
            if (!json.success) throw new Error(json.error);
            onChange({ ...m, ...json.data });
        } catch (err) {
            alert(t(err.message));
        } finally {
            setBusy('');
        }
    };

    const remove = () => {
        if (!confirm(t("Retirer le modèle 3D de ce plat ?"))) return;
        set({ glb: null, usdz: null, source: null, status: 'none', error: null, dimensions: null });
    };

    const d = m.dimensions;
    const enoughPhotos = m.captureImages?.length >= minPhotos;

    const filePicker = (
        <div style={card}>
            <label htmlFor="dish-model-file" style={{ display: 'block', fontWeight: 700, marginBottom: 6 }}>{t("Importer un fichier 3D")}</label>
            <p id="dish-model-formats" style={{ color: 'var(--glovo-gray)', marginBottom: 10 }}>{t("Formats acceptés : GLB ou USDZ.")}</p>
            <label style={{ display: 'block', marginBottom: 12 }}>
                {t("Largeur réelle du plat (cm)")}
                <input type="number" required min="1" max="200" step="any" value={m.realDiameterCm ?? ''}
                    onChange={e => set({ realDiameterCm: e.target.value === '' ? '' : Number(e.target.value) })}
                    style={{ marginLeft: 8, width: 80, padding: 6 }} />
            </label>
            <input id="dish-model-file" aria-describedby="dish-model-formats" type="file"
                accept=".glb,.usdz,model/gltf-binary,model/vnd.usdz+zip" onChange={importModel}
                disabled={!!busy || !(m.realDiameterCm >= 1 && m.realDiameterCm <= 200)} style={{ maxWidth: '100%' }} />
            <p role="status" style={{ color: 'var(--glovo-green)' }}>
                {busy === 'upload' ? t("Import en cours… {n} %", { n: Math.round((progress || 0) * 100) })
                    : busy === 'process' ? t("Préparation du modèle…") : m.glb ? t("Modèle 3D prêt.") : ''}
            </p>
        </div>
    );

    if (!dishId) {
        return (
            <section style={{ ...box, background: 'var(--accent-soft)' }}>
                <h3 style={{ marginBottom: 12 }}>{t("Modèle 3D du plat")}</h3>
                {features.trellis && (
                    <p style={{ fontSize: '0.82rem', marginBottom: 10, display: 'flex', gap: 6, alignItems: 'center' }}>
                        <Sparkles size={15} color="#42775b" /> {t("Enregistrez le plat : vous pourrez ensuite créer sa 3D en un clic depuis la photo (IA TRELLIS.2).")}
                    </p>
                )}
                {filePicker}
                {m.glb && <button type="button" disabled={!!busy} onClick={remove} style={btn()}>{t("Retirer le fichier")}</button>}
            </section>
        );
    }

    return (
        <div style={box}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '1rem', marginBottom: '1rem', flexWrap: 'wrap' }}>
                <h3 style={{ fontSize: '1rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <Box size={18} /> {t("Plat en 3D & réalité augmentée")}
                </h3>
                {m.status === 'ready' && <span style={{ fontSize: '0.75rem', fontWeight: 800, background: '#dcfce7', color: '#166534', padding: '0.25rem 0.6rem', borderRadius: '1rem' }}>{t(sourceLabel(m))}</span>}
            </div>

            {m.status === 'ready' && m.glb && (
                <div style={{ marginBottom: '1rem' }}>
                    <DishViewer3D model3d={m} name="Aperçu" poster={photo} height={280} compact />
                    <div style={{ display: 'flex', gap: '0.6rem', alignItems: 'center', flexWrap: 'wrap', marginTop: '0.8rem' }}>
                        {d?.widthCm ? <span style={{ fontSize: '0.85rem', fontWeight: 700 }}>{t("Taille réelle : {widthCm} × {depthCm} × {heightCm} cm", { widthCm: d.widthCm, depthCm: d.depthCm, heightCm: d.heightCm })}</span> : null}
                        <span style={{ flex: 1 }} />
                        {dishId ? (
                            <button type="button" onClick={() => setStudioOpen(true)} style={btn('#1a1a1a', 'white')}><SlidersHorizontal size={16} /> {t("Studio 3D")}</button>
                        ) : <span style={{ fontSize: '0.75rem', color: 'var(--glovo-gray)' }}>{t("Enregistrez le plat pour ouvrir le Studio 3D")}</span>}
                        <button type="button" onClick={remove} style={{ ...btn(), color: '#b91c1c' }} aria-label={t("Retirer le modèle")}><Trash2 size={16} /></button>
                    </div>
                    <p style={{ fontSize: '0.75rem', color: 'var(--glovo-gray)', marginTop: 6 }}>
                        {t("Studio 3D : mise à niveau, taille réelle exacte, suppression de la table, qualité. Indispensable pour un rendu haut de gamme.")}
                    </p>
                </div>
            )}

            {m.status === 'processing' && (
                <div style={{ ...card, display: 'flex', alignItems: 'center', gap: '0.8rem', marginBottom: '1rem' }}>
                    <Loader2 size={20} className="spin-slow" />
                    <div style={{ flex: 1 }}>
                        <div style={{ fontWeight: 700, fontSize: '0.9rem' }}>{m.provider === 'kiri' ? t("Photogrammétrie en cours") : m.provider === 'trellis' ? t("Génération 3D par IA (TRELLIS.2) en cours") : t("Reconstruction 3D en cours")}… {m.progress ? `${m.progress}%` : ''}</div>
                        <div style={{ height: 6, background: '#eee', borderRadius: 3, marginTop: 6 }}>
                            <div style={{ height: '100%', width: `${m.progress || 3}%`, background: '#42775b', borderRadius: 3, transition: 'width 0.5s' }} />
                        </div>
                        <div style={{ fontSize: '0.75rem', color: 'var(--glovo-gray)', marginTop: 4 }}>{m.provider === 'kiri' ? t("Comptez 10 à 30 minutes") : m.provider === 'trellis' ? t("Comptez 1 à 3 minutes") : t("Comptez 2 à 5 minutes")}{t(". Vous pouvez fermer cette fenêtre, le résultat apparaîtra ici.")}</div>
                    </div>
                </div>
            )}

            {(busy === 'process' || busy === 'plate') && (
                <div style={{ ...card, display: 'flex', alignItems: 'center', gap: 8, marginBottom: '1rem', fontSize: '0.9rem' }}>
                    <Loader2 size={18} className="spin-slow" /> {t("Optimisation du modèle : mise à l’échelle réelle, nettoyage, textures…")}
                </div>
            )}

            {m.error && (m.status === 'failed' || m.provider === 'trellis') && m.status !== 'processing' && (
                <div style={{ padding: '0.8rem', background: '#fee2e2', color: '#991b1b', borderRadius: '0.8rem', fontSize: '0.85rem', marginBottom: '1rem' }}>{t(m.error)}</div>
            )}

            {/* Guide */}
            <div style={{ ...card, marginBottom: '0.8rem', border: '1px solid #ead9b8' }}>
                <button type="button" onClick={() => setTipsOpen((v) => !v)} style={{ display: 'flex', width: '100%', alignItems: 'center', justifyContent: 'space-between', fontWeight: 800, fontSize: '0.9rem' }}>
                    <span style={{ display: 'flex', gap: 6, alignItems: 'center' }}><Sparkles size={16} color="#42775b" /> {t("Guide pour un rendu « vitrine »")}</span>
                    {tipsOpen ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                </button>
                {tipsOpen && (
                    <ol style={{ margin: '0.8rem 0 0 1.1rem', display: 'grid', gap: 6, fontSize: '0.82rem' }}>
                        {LUXURY_TIPS.map(([title, d2]) => <li key={title}><strong>{t(title)}.</strong> {t(d2)}</li>)}
                    </ol>
                )}
            </div>

            <div style={{ display: 'grid', gap: '0.8rem' }}>
                {/* One-click AI generation from the dish photo */}
                {features.trellis && (
                    <div style={{ ...card, background: 'linear-gradient(135deg,#203e32,#2f5a46)', color: 'white' }}>
                        <div style={{ fontWeight: 800, fontSize: '0.95rem', marginBottom: 4, display: 'flex', alignItems: 'center', gap: 6 }}>
                            <Sparkles size={17} color="#a9daba" /> {t("Créer la 3D en un clic depuis la photo")}
                        </div>
                        <p style={{ fontSize: '0.8rem', opacity: 0.85, marginBottom: '0.7rem' }}>
                            {t("L’IA Microsoft TRELLIS.2 génère un modèle 3D texturé à partir de la photo principale du plat, en 1 à 3 minutes. Pour un meilleur résultat : plat entier, bien éclairé, vu de trois quarts.")}
                        </p>
                        <button type="button" onClick={generateAI} disabled={!!busy || m.status === 'processing' || !photo}
                            style={{ ...btn('#a9daba', '#203e32'), border: 'none' }}>
                            {busy === 'trellis' ? <Loader2 size={17} className="spin-slow" /> : <Wand2 size={17} />}
                            {busy === 'trellis' ? t("Envoi de la photo…") : m.glb ? t("Régénérer avec l’IA") : t("Générer la 3D avec l’IA")}
                        </button>
                        {!photo && <p style={{ fontSize: '0.78rem', marginTop: 6, opacity: 0.85 }}>{t("Ajoutez d’abord une photo du plat.")}</p>}
                        {features.trellis === 'hf' && <p style={{ fontSize: '0.75rem', marginTop: 6, opacity: 0.75 }}>{t("Mode gratuit (démo Hugging Face) : quelques plats par jour, un à la fois.")}</p>}
                    </div>
                )}

                {/* 1. Scan */}
                <div style={card}>
                    <div style={{ fontWeight: 800, fontSize: '0.9rem', marginBottom: 4 }}>{t("① Scanner le plat avec la caméra")}</div>
                    <p style={{ fontSize: '0.8rem', color: 'var(--glovo-gray)', marginBottom: '0.7rem' }}>
                        {t("Capture guidée en 3 hauteurs avec contrôle de netteté.")} {features.photogrammetry ? t("{minPhotos} photos minimum pour la photogrammétrie (idéal : 40 à 60).", { minPhotos }) : ''}
                    </p>
                    <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap', alignItems: 'center' }}>
                        <button type="button" onClick={() => setCaptureOpen(true)} style={btn('var(--tabli-mint)')}><ScanLine size={18} /> {m.captureImages?.length ? t("Compléter le scan") : t("Lancer le scan")}</button>
                        {m.captureImages?.length > 0 && (
                            <>
                                <span style={{ fontSize: '0.8rem', fontWeight: 700, color: enoughPhotos ? '#166534' : '#92400e' }}>{t("{length} photos", { length: m.captureImages.length })}{features.photogrammetry && !enoughPhotos ? t(" (min. {minPhotos})", { minPhotos }) : ''}</span>
                                <button type="button" onClick={() => confirm(t("Supprimer toutes les photos du scan ?")) && set({ captureImages: [] })} style={{ ...btn(), padding: '0.4rem 0.6rem' }} aria-label={t("Supprimer les photos")}><Trash2 size={14} /></button>
                            </>
                        )}
                    </div>
                    {m.captureImages?.length > 0 && (
                        <div style={{ display: 'flex', gap: 4, overflowX: 'auto', marginTop: '0.7rem' }}>
                            {m.captureImages.slice(0, 24).map((u) => <img key={u} src={u} alt="" style={{ width: 44, height: 44, objectFit: 'cover', borderRadius: 6, flexShrink: 0 }} />)}
                        </div>
                    )}
                    {m.captureImages?.length > 0 && (
                        <div style={{ marginTop: '0.8rem' }}>
                            {!features.autoScan ? (
                                <p style={{ fontSize: '0.78rem', color: 'var(--glovo-gray)', display: 'flex', gap: 6 }}>
                                    <Info size={14} style={{ flexShrink: 0, marginTop: 2 }} />
                                    {t("Le scan automatique n’est pas encore activé sur la plateforme. Vos photos sont conservées ; vous pouvez importer un fichier.")}
                                </p>
                            ) : !canAutoScan ? (
                                <p style={{ fontSize: '0.8rem', color: '#92400e', display: 'flex', gap: 6, alignItems: 'center' }}>
                                    <Crown size={15} /> {rich(t("La transformation automatique des photos en 3D est incluse dans l’offre {plan} (onglet Abonnement)."), { plan: <strong>{t("Premium")}</strong> })}
                                </p>
                            ) : (
                                <button type="button" onClick={autoScan} disabled={busy === 'auto' || m.status === 'processing' || (features.photogrammetry && !enoughPhotos)} style={btn('linear-gradient(135deg,#1a1a1a,#4a3a1e)', 'white')}>
                                    <Sparkles size={18} color="#a9daba" /> {busy === 'auto' ? t("Envoi des photos…") : features.photogrammetry ? t("Créer le scan 3D (photogrammétrie 4K)") : t("Créer le modèle 3D")}
                                </button>
                            )}
                        </div>
                    )}
                </div>

                {filePicker}

                {/* 3. Instant preview */}
                <div style={card}>
                    <div style={{ fontWeight: 800, fontSize: '0.9rem', marginBottom: 4 }}>{t("③ Aperçu 3D instantané depuis la photo")}</div>
                    <p style={{ fontSize: '0.8rem', color: 'var(--glovo-gray)', marginBottom: '0.7rem' }}>
                        {t("Une assiette en 3D au diamètre réel avec la photo du plat, en attendant un vrai scan.")}
                    </p>
                    <div style={{ display: 'flex', gap: '0.8rem', alignItems: 'center', flexWrap: 'wrap' }}>
                        <button type="button" onClick={generatePreview} disabled={!!busy || !photo} style={btn()}>
                            <Wand2 size={18} /> {busy === 'plate' ? t("Génération…") : t("Générer l’aperçu")}
                        </button>

                    </div>
                </div>
            </div>

            {captureOpen && (
                <DishScanStudio
                    initialPhotos={m.captureImages || []}
                    minPhotos={features.photogrammetry ? minPhotos : 8}
                    onClose={() => setCaptureOpen(false)}
                    onDone={(urls) => { set({ captureImages: urls }); setCaptureOpen(false); }}
                />
            )}
            {studioOpen && (
                <ModelStudio
                    dishId={dishId}
                    model3d={m}
                    onClose={() => setStudioOpen(false)}
                    onApplied={(next) => { onChange(next); setStudioOpen(false); }}
                />
            )}
        </div>
    );
}
