import { handler, ok, requireManager, assertId, HttpError } from '@/lib/api';
import { readFileBuffer, saveFile, mediaIdFromUrl } from '@/lib/gridfs';
import { processStoredModel, processBuffer, deleteOwnedFile } from '@/lib/model-store';
import { toGlb, QUALITY } from '@/lib/model-pipeline';
import { assert3dAllowed } from '@/lib/dishes';
import { kiriEnabled, startKiriScan, getKiriScan, downloadKiriScan, KIRI_MIN_PHOTOS } from '@/lib/kiri';
import { meshyEnabled, startReconstruction, getReconstruction, spread } from '@/lib/meshy';
import { trellisBackend, startFal, checkFal, generateOnHf } from '@/lib/trellis';
import Dish from '@/models/Dish';
import { after } from 'next/server';

// The free TRELLIS.2 demo runs in the background of the request that starts it (it must stay connected).
export const maxDuration = 300;
const HF_BUDGET_MS = 235000; // generation, leaving time for the studio pipeline within maxDuration
const HF_STALE_MS = 6 * 60000; // a free generation still "processing" after this was cut off

// Tasks whose finished model is being downloaded and processed by this server: a second poll
// arriving meanwhile (dish form + menu list) must not process the same model twice.
const finishing = new Set();

async function loadDish(params, restaurantId) {
    const { id } = await params;
    assertId(id);
    const dish = await Dish.findOne({ _id: id, restaurant: restaurantId });
    if (!dish) throw new HttpError(404, 'Plat introuvable.');
    return dish;
}

async function readPhoto(url, i) {
    const id = mediaIdFromUrl(url);
    const f = id && await readFileBuffer(id);
    return f ? { buffer: f.buffer, contentType: f.contentType || 'image/jpeg', filename: `photo-${String(i + 1).padStart(3, '0')}.jpg` } : null;
}

/** The dish photo sent to TRELLIS.2, as a compact JPEG (our own file, or a photo given by web address). */
async function trellisInput(url) {
    let buffer = (await readPhoto(url, 0))?.buffer;
    if (!buffer && /^https:\/\//.test(url || '')) {
        const res = await fetch(url, { cache: 'no-store' }).catch(() => null);
        if (res?.ok) buffer = Buffer.from(await res.arrayBuffer());
    }
    if (!buffer) return null;
    const sharp = (await import('sharp')).default;
    return sharp(buffer).rotate().resize(1024, 1024, { fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 92 }).toBuffer().catch(() => null);
}

/** Free TRELLIS.2 demo: whole generation in the background, then the studio pipeline. */
async function runOnHf(dishId, taskId, jpeg, owner) {
    const ours = { _id: dishId, 'model3d.status': 'processing', 'model3d.taskId': taskId };
    let saved = 0;
    try {
        const raw = await generateOnHf(jpeg, {
            deadline: Number(taskId.slice(3)) + HF_BUDGET_MS,
            onProgress: (progress) => {
                if (Date.now() - saved < 4000) return;
                saved = Date.now();
                Dish.updateOne(ours, { $set: { 'model3d.progress': progress } }).catch(() => {});
            },
        });
        const dish = await Dish.findOne(ours);
        if (dish) await applyModel(dish, dish.model3d, raw, owner);
    } catch (e) {
        const dish = await Dish.findOne(ours).catch(() => null);
        if (dish) {
            failModel(dish, dish.model3d, e.message);
            await dish.save();
        }
    }
}

function setModel(dish, fields) {
    for (const [k, v] of Object.entries(fields)) dish.set(`model3d.${k}`, v);
    dish.set('model3d.updatedAt', new Date());
}

/**
 * Starts the automatic 3D reconstruction.
 *  - { provider: 'trellis', image? }: Microsoft TRELLIS.2 from ONE photo of the dish (any plan with 3D)
 *  - otherwise, from the photos captured around the dish (Premium):
 *    KIRI Engine photogrammetry (real scan, 20+ photos) when configured — best realism,
 *    Meshy AI reconstruction (up to 4 photos) otherwise
 */
export const POST = handler(async (request, { params }) => {
    const { restaurantId, access, user } = await requireManager({ write: true });
    const dish = await loadDish(params, restaurantId);
    const body = await request.json().catch(() => ({}));

    if (body.provider === 'trellis') {
        const backend = trellisBackend();
        if (!backend) throw new HttpError(501, 'La génération 3D par IA (TRELLIS.2) n’est pas configurée sur la plateforme (clé FAL_KEY ou HF_TOKEN).');
        if (!access.can3d) throw new HttpError(403, 'Les plats en 3D sont désactivés pour votre compte.', 'feature_disabled');
        await assert3dAllowed(access, restaurantId, dish._id);
        if (dish.model3d?.status === 'processing') throw new HttpError(409, 'Une génération 3D est déjà en cours pour ce plat.');
        const allowed = [dish.image, ...(dish.images || []), ...(dish.model3d?.captureImages || [])].filter(Boolean);
        const chosen = allowed.includes(body.image) ? body.image : dish.image || allowed[0];
        const input = chosen && await trellisInput(chosen);
        if (!input) throw new HttpError(400, 'Ajoutez d’abord une photo du plat.');
        let taskId = `hf:${Date.now()}`;
        if (backend === 'fal') {
            try {
                taskId = await startFal(input);
            } catch (e) {
                throw new HttpError(502, e.message);
            }
        }
        setModel(dish, { status: 'processing', provider: 'trellis', taskId, progress: 2, error: null });
        await dish.save();
        if (backend === 'hf') {
            after(() => runOnHf(dish._id, taskId, input, user._id.toString()));
        }
        return ok(dish.model3d, 202);
    }

    if (!access.canAutoScan) {
        throw new HttpError(403, 'Le scan 3D automatique est inclus dans l’offre Premium. Vous pouvez importer un scan GLB ou créer un aperçu.', 'plan_limit');
    }
    await assert3dAllowed(access, restaurantId, dish._id);
    if (dish.model3d?.status === 'processing') throw new HttpError(409, 'Une reconstruction est déjà en cours.');

    const photos = dish.model3d?.captureImages || [];
    const wantKiri = body.provider !== 'meshy' && kiriEnabled();

    let provider, taskId;
    if (wantKiri) {
        if (photos.length < KIRI_MIN_PHOTOS) {
            throw new HttpError(400, `Le scan photogrammétrique demande au moins ${KIRI_MIN_PHOTOS} photos (vous en avez ${photos.length}). Complétez le scan.`);
        }
        const files = (await Promise.all(photos.slice(0, 300).map(readPhoto))).filter(Boolean);
        taskId = await startKiriScan(files);
        provider = 'kiri';
    } else if (meshyEnabled()) {
        const source = photos.length ? photos : [dish.image, ...(dish.images || [])].filter(Boolean);
        const files = (await Promise.all(spread(source, 4).map(readPhoto))).filter(Boolean);
        if (!files.length) throw new HttpError(400, 'Aucune photo exploitable. Faites d’abord le scan du plat.');
        taskId = await startReconstruction(files.map((f) => `data:${f.contentType};base64,${f.buffer.toString('base64')}`));
        provider = 'meshy';
    } else {
        throw new HttpError(501, 'Le scan automatique n’est pas configuré sur la plateforme (clé KIRI_API_KEY ou MESHY_API_KEY). Importez un scan GLB à la place.');
    }

    setModel(dish, { status: 'processing', provider, taskId, progress: 0, error: null });
    await dish.save();
    return ok(dish.model3d, 202);
});

/** Polls the reconstruction; when finished the model goes through the studio pipeline. */
export const GET = handler(async (request, { params }) => {
    const { restaurantId, user } = await requireManager();
    const dish = await loadDish(params, restaurantId);
    const m = dish.model3d || {};
    if (m.status !== 'processing' || !m.taskId) return ok(m);
    if (finishing.has(m.taskId)) return ok(m);
    finishing.add(m.taskId);
    try {
        return ok(await followTask(dish, m, user._id.toString()));
    } finally {
        finishing.delete(m.taskId);
    }
});

/** Checks the provider; a finished model is downloaded and goes through the studio pipeline. */
async function followTask(dish, m, owner) {
    let raw = null, failed = null, progress = m.progress || 0;
    if (m.provider === 'kiri' && kiriEnabled()) {
        const st = await getKiriScan(m.taskId);
        if (st === 'done') raw = await toGlb(await downloadKiriScan(m.taskId));
        else if (st === 'failed' || st === 'expired') failed = 'La photogrammétrie a échoué : reprenez le scan avec plus de photos, nettes et bien éclairées.';
        else progress = Math.min(95, progress + 3); // KIRI gives no percentage
    } else if (m.provider === 'meshy' && meshyEnabled()) {
        const t = await getReconstruction(m.taskId);
        if (t.status === 'SUCCEEDED' && t.glb) {
            const res = await fetch(t.glb, { cache: 'no-store' });
            if (!res.ok) throw new HttpError(502, `Téléchargement du modèle impossible (${res.status}).`);
            raw = Buffer.from(await res.arrayBuffer());
        } else if (t.status === 'FAILED' || t.status === 'CANCELED') {
            failed = t.error || 'La reconstruction a échoué. Reprenez des photos plus nettes, bien éclairées.';
        } else progress = t.progress;
    } else if (m.provider === 'trellis' && m.taskId.startsWith('hf:')) {
        // Free demo: runs in the background of the request that started it (runOnHf) and saves its own progress.
        if (Date.now() - Number(m.taskId.slice(3)) < HF_STALE_MS) return m;
        failed = 'La génération 3D n’a pas abouti à temps. Réessayez.';
    } else if (m.provider === 'trellis') {
        const t = await checkFal(m.taskId);
        if (t.status === 'done') {
            const res = await fetch(t.glb, { cache: 'no-store' });
            if (!res.ok) throw new HttpError(502, `Téléchargement du modèle impossible (${res.status}).`);
            raw = Buffer.from(await res.arrayBuffer());
        } else if (t.status === 'failed') {
            failed = t.error || 'La génération 3D a échoué. Essayez avec une photo plus nette, le plat bien centré.';
        } else progress = Math.min(95, progress + (t.status === 'queued' ? 2 : 9)); // fal gives no percentage
    }

    if (raw) return applyModel(dish, m, raw, owner);
    if (failed) failModel(dish, m, failed);
    else setModel(dish, { progress });
    await dish.save();
    return dish.model3d;
}

/** A finished model (GLB buffer) goes through the studio pipeline and becomes the dish's model. */
async function applyModel(dish, m, raw, owner) {
    const originalId = await saveFile({ filename: `${dish.name}-original.glb`, contentType: 'model/gltf-binary', data: raw, metadata: { owner } });
    // Neither photogrammetry without LiDAR nor AI knows the real size: use the plate's diameter.
    const reference = { axis: 'width', cm: m.realDiameterCm || 26 };
    const p = await processBuffer(raw, { reference, quality: 'balanced' }, { owner, name: dish.name });
    setModel(dish, {
        status: 'ready', source: m.provider === 'kiri' ? 'scan' : 'ai', glb: p.glb, originalGlb: `/api/media/${originalId}`,
        dimensions: p.dimensions, triangles: p.triangles, reference, rotation: [0, 0, 0], crop: {}, quality: 'balanced',
        usdz: null, poster: null, progress: 100, error: null,
    });
    await dish.save();
    return dish.model3d;
}

/** A regeneration that fails keeps the model the customers already see. */
function failModel(dish, m, error) {
    setModel(dish, m.glb ? { status: 'ready', error, taskId: null } : { status: 'failed', error });
}

/**
 * Studio: re-processes the ORIGINAL model with the given settings (non-destructive).
 * body: { rotation: [x,y,z] deg, reference: { axis: 'width'|'height'|'keep', cm }, crop: { radiusCm, bottomCm, topCm } | null,
 *         quality: 'light'|'balanced'|'ultra' }   — or the legacy { realDiameterCm }.
 */
export const PUT = handler(async (request, { params }) => {
    const { restaurantId, user, access } = await requireManager({ write: true });
    const dish = await loadDish(params, restaurantId);
    if (!access.can3d) throw new HttpError(403, 'Les plats en 3D sont désactivés pour votre compte.');
    const m = dish.model3d || {};
    const source = m.originalGlb || m.glb;
    if (!source || m.status !== 'ready') throw new HttpError(400, 'Aucun modèle 3D à régler pour ce plat.');

    const body = await request.json();
    const n = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
    const reference = body.reference
        ? { axis: ['width', 'height', 'keep'].includes(body.reference.axis) ? body.reference.axis : 'width', cm: n(body.reference.cm) || null }
        : { axis: 'width', cm: n(body.realDiameterCm) || m.realDiameterCm || 26 };
    if (reference.axis !== 'keep' && !(reference.cm >= 1 && reference.cm <= 200)) throw new HttpError(400, 'Dimension entre 1 et 200 cm.');
    const rotation = Array.isArray(body.rotation) ? body.rotation.slice(0, 3).map((v) => Math.max(-360, Math.min(360, n(v)))) : (m.rotation || [0, 0, 0]);
    const crop = body.crop === null ? {} : body.crop
        ? { radiusCm: n(body.crop.radiusCm) || null, bottomCm: n(body.crop.bottomCm) || null, topCm: n(body.crop.topCm) || null }
        : (m.crop?.toObject?.() || m.crop || {});
    const quality = QUALITY[body.quality] ? body.quality : (m.quality || 'balanced');
    const owner = user._id.toString();

    const previousGlb = m.glb;
    const p = await processStoredModel(source, { rotation, reference: { ...reference, fallbackCm: m.realDiameterCm || 26 }, crop, quality }, { owner, name: dish.name });
    setModel(dish, {
        error: null, glb: p.glb, originalGlb: source, dimensions: p.dimensions, triangles: p.triangles,
        reference, rotation, crop, quality, realDiameterCm: p.dimensions.widthCm, poster: null, usdz: null,
    });
    await dish.save();
    if (previousGlb && previousGlb !== source) await deleteOwnedFile(previousGlb, owner);
    return ok(dish.model3d);
});

/** Removes the 3D model (captured photos are kept). */
export const DELETE = handler(async (request, { params }) => {
    const { restaurantId } = await requireManager({ write: true });
    const dish = await loadDish(params, restaurantId);
    setModel(dish, { glb: null, originalGlb: null, usdz: null, poster: null, taskId: null, provider: null, source: null, error: null, dimensions: null, status: 'none' });
    await dish.save();
    return ok(dish.model3d);
});
