// Photo → 3D with Microsoft TRELLIS.2 (open model, MIT). One photo of the dish is enough; the result is a
// textured GLB that goes through our studio pipeline. Two ways to run it:
//  - FAL_KEY  → fal.ai hosted GPUs (paid, ~$0.30 per model, no daily limit): https://fal.ai/models/fal-ai/trellis-2/api
//  - HF_TOKEN → Microsoft's free demo on Hugging Face, within the token account's daily ZeroGPU quota
//               (a few dishes a day: for testing): https://huggingface.co/spaces/microsoft/TRELLIS.2
// fal.ai is used when both are set.

export const trellisBackend = () => (process.env.FAL_KEY ? 'fal' : process.env.HF_TOKEN ? 'hf' : null);
export const trellisEnabled = () => Boolean(trellisBackend());

const RESOLUTIONS = [512, 1024, 1536]; // $0.25 / $0.30 / $0.35 per model on fal.ai
const resolution = () => {
    const wanted = Number(process.env.TRELLIS_RESOLUTION);
    return RESOLUTIONS.includes(wanted) ? wanted : 1024;
};
// Mesh and texture at the size our "balanced" pipeline keeps (≈200k triangles, 2K texture)
const VERTICES = 100000;
const TEXTURE = 2048;

/* ------------------------------------------------------------------ fal.ai */

// FAL_QUEUE_URL only points tests to a local stand-in of fal's queue API.
const FAL_QUEUE = `${process.env.FAL_QUEUE_URL || 'https://queue.fal.run'}/fal-ai/trellis-2`;

async function fal(url, init = {}) {
    const res = await fetch(url, {
        ...init,
        headers: { Authorization: `Key ${process.env.FAL_KEY}`, 'Content-Type': 'application/json', ...(init.headers || {}) },
        cache: 'no-store',
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
        if (res.status === 401 || res.status === 403) throw new Error('Clé FAL_KEY refusée par fal.ai : vérifiez-la dans la configuration.');
        const detail = Array.isArray(json?.detail) ? json.detail.map((d) => d.msg || d.message).filter(Boolean).join(' ; ') : json?.detail || json?.error;
        throw new Error(detail ? `TRELLIS.2 : ${detail}` : `TRELLIS.2 a répondu ${res.status}`);
    }
    return json;
}

/** Sends one photo (JPEG buffer) to fal.ai. Returns the request id, followed by checkFal(). */
export async function startFal(jpeg) {
    const json = await fal(FAL_QUEUE, {
        method: 'POST',
        body: JSON.stringify({
            image_url: `data:image/jpeg;base64,${jpeg.toString('base64')}`,
            resolution: resolution(),
            texture_size: TEXTURE,
            decimation_target: VERTICES,
            remesh: true,
        }),
    });
    if (!json.request_id) throw new Error('TRELLIS.2 : aucune tâche créée.');
    return json.request_id;
}

/** Returns { status: 'queued'|'running'|'done'|'failed', glb, error }. */
export async function checkFal(requestId) {
    if (!process.env.FAL_KEY) return { status: 'failed', error: 'FAL_KEY n’est plus configurée.' };
    const id = encodeURIComponent(requestId);
    const st = await fal(`${FAL_QUEUE}/requests/${id}/status`);
    if (st.error) return { status: 'failed', error: String(st.error) };
    if (st.status === 'IN_QUEUE') return { status: 'queued' };
    if (st.status !== 'COMPLETED') return { status: 'running' };
    try {
        const out = await fal(`${FAL_QUEUE}/requests/${id}`);
        const glb = out?.model_glb?.url;
        return glb ? { status: 'done', glb } : { status: 'failed', error: 'TRELLIS.2 n’a renvoyé aucun modèle.' };
    } catch (e) {
        return { status: 'failed', error: e.message };
    }
}

/* ------------------------------------------------- Hugging Face (free demo) */
// The demo is a Gradio app. A job is cancelled as soon as nobody listens to it any more, so the whole
// generation runs in ONE call that keeps the event stream open (in the background of the request).

const HF_SPACE = (process.env.TRELLIS_SPACE_URL || 'https://microsoft-trellis-2.hf.space').replace(/\/$/, '');
const HF_API = `${HF_SPACE}/gradio_api`;
const hfAuth = () => ({ Authorization: `Bearer ${process.env.HF_TOKEN}` });

export class TrellisError extends Error {}

function hfError(message) {
    const m = String(message || '').trim();
    if (/quota|runs limit|exceeded/i.test(m)) return new TrellisError('Quota gratuit Hugging Face du jour atteint. Réessayez plus tard, ou activez fal.ai (FAL_KEY) pour générer sans limite.');
    if (/invalid.*(token|credentials)|unauthori[sz]ed|\b401\b/i.test(m)) return new TrellisError('Jeton HF_TOKEN refusé par Hugging Face : vérifiez-le dans la configuration.');
    return new TrellisError(m ? `TRELLIS.2 (Hugging Face) : ${m}` : 'La démo gratuite TRELLIS.2 n’a pas pu générer ce plat. Réessayez dans quelques minutes.');
}

async function hfFetch(path, init = {}) {
    const res = await fetch(`${HF_API}${path}`, { ...init, headers: { ...hfAuth(), ...(init.headers || {}) }, cache: 'no-store' });
    if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        throw hfError(res.status === 401 ? 'unauthorized' : json.detail || json.error || `la démo a répondu ${res.status}`);
    }
    return res;
}

let fnIndexes = null;
/** fn_index of the demo's functions, read once from its Gradio config. */
async function fnIndex(apiName) {
    if (!fnIndexes) {
        const res = await fetch(`${HF_SPACE}/config`, { headers: hfAuth(), cache: 'no-store' });
        if (!res.ok) throw hfError(res.status === 401 ? 'unauthorized' : `démo indisponible (${res.status})`);
        const config = await res.json();
        fnIndexes = Object.fromEntries((config.dependencies || []).map((d, i) => [d.api_name, d.id ?? i]));
    }
    if (fnIndexes[apiName] == null) throw hfError(`fonction ${apiName} introuvable`);
    return fnIndexes[apiName];
}

/**
 * Queues one call and listens to it until it ends. Calls onEvent(message) for queue and progress news.
 * Returns the output data, throws a TrellisError on failure.
 */
async function hfRun(apiName, data, session, { signal, onEvent } = {}) {
    const join = await hfFetch('/queue/join', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, signal,
        body: JSON.stringify({ data, event_data: null, fn_index: await fnIndex(apiName), trigger_id: null, session_hash: session }),
    });
    const { event_id: eventId } = await join.json();
    const res = await hfFetch(`/queue/data?session_hash=${encodeURIComponent(session)}`, { signal, headers: { Accept: 'text/event-stream' } });
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buf = '';
    try {
        for (;;) {
            const { done, value } = await reader.read();
            if (done) throw hfError('connexion interrompue par la démo');
            buf += decoder.decode(value, { stream: true }).replace(/\r\n/g, '\n');
            let cut;
            while ((cut = buf.indexOf('\n\n')) >= 0) {
                const line = buf.slice(0, cut).split('\n').find((l) => l.startsWith('data:'));
                buf = buf.slice(cut + 2);
                let msg;
                try { msg = JSON.parse(line?.slice(5) || 'null'); } catch { msg = null; }
                if (!msg) continue;
                if (msg.msg === 'unexpected_error') throw hfError(msg.message);
                if (msg.event_id && msg.event_id !== eventId) continue;
                if (msg.msg === 'process_completed') {
                    if (!msg.success || msg.output?.error) throw hfError(msg.output?.error || msg.output?.title);
                    return msg.output?.data || [];
                }
                onEvent?.(msg);
            }
        }
    } finally {
        reader.cancel().catch(() => {});
    }
}

/**
 * Whole generation on the free demo, from a JPEG buffer to the GLB file (Buffer).
 * onProgress(percent) is called as the demo reports its progress. `deadline` is a Date.now() limit.
 */
export async function generateOnHf(jpeg, { deadline, onProgress } = {}) {
    if (!process.env.HF_TOKEN) throw new TrellisError('HF_TOKEN n’est pas configuré.');
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), Math.max(10000, (deadline || Date.now() + 240000) - Date.now()));
    const session = Math.random().toString(36).slice(2, 13);
    let progress = 3;
    const step = (p) => { if (p > progress) { progress = Math.min(95, Math.round(p)); onProgress?.(progress); } };
    const stages = []; // the model reports one progress bar per stage (structure, shape, material, export)
    try {
        const form = new FormData();
        form.append('files', new Blob([jpeg], { type: 'image/jpeg' }), 'plat.jpg');
        const [path] = await (await hfFetch('/upload', { method: 'POST', body: form, signal: ctrl.signal })).json();
        // 1. Background removal and framing on the dish, as on the demo page
        const [image] = await hfRun('preprocess_image', [{ path, meta: { _type: 'gradio.FileData' } }], session, { signal: ctrl.signal });
        if (!image) throw hfError('');
        step(10);
        // 2. 3D generation (GPU): queue position, then the steps reported by the model
        const [glb] = await hfRun('generate_glb', [
            image, 0, String(resolution()),
            7.5, 0.7, 12, 5, // sparse structure
            7.5, 0.5, 12, 3, // shape
            1, 0, 12, 3, // material
            VERTICES, TEXTURE,
        ], session, {
            signal: ctrl.signal,
            onEvent: (msg) => {
                if (msg.msg === 'process_starts') step(15);
                const bar = msg.msg === 'progress' && msg.progress_data?.find((p) => p.length);
                if (!bar) return;
                if (!stages.includes(bar.desc)) stages.push(bar.desc);
                step(15 + 70 * Math.min(1, (stages.length - 1 + bar.index / bar.length) / 4));
            },
        });
        const url = glb?.url || (glb?.path && `${HF_API}/file=${glb.path}`);
        if (!url) throw new TrellisError('TRELLIS.2 n’a renvoyé aucun modèle.');
        step(90);
        const file = await fetch(url, { headers: hfAuth(), signal: ctrl.signal, cache: 'no-store' });
        if (!file.ok) throw new TrellisError(`Téléchargement du modèle impossible (${file.status}).`);
        return Buffer.from(await file.arrayBuffer());
    } catch (e) {
        if (ctrl.signal.aborted) throw new TrellisError('La démo gratuite TRELLIS.2 est trop chargée en ce moment (délai dépassé). Réessayez plus tard.');
        if (e instanceof TrellisError) throw e;
        throw hfError(e.message);
    } finally {
        clearTimeout(timer);
    }
}
