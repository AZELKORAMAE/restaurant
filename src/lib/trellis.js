// Photo → 3D with Microsoft TRELLIS.2 (open model, MIT), run on fal.ai's hosted GPUs.
// Enabled only when FAL_KEY is set. Docs: https://fal.ai/models/fal-ai/trellis-2/api
// One photo of the dish is enough; the result is a textured GLB that goes through our studio pipeline.
const ENDPOINT = 'fal-ai/trellis-2';
// FAL_QUEUE_URL only points tests to a local stand-in of fal's queue API.
const QUEUE = `${process.env.FAL_QUEUE_URL || 'https://queue.fal.run'}/${ENDPOINT}`;

export const trellisEnabled = () => Boolean(process.env.FAL_KEY);

async function call(url, init = {}) {
    const res = await fetch(url, {
        ...init,
        headers: { Authorization: `Key ${process.env.FAL_KEY}`, 'Content-Type': 'application/json', ...(init.headers || {}) },
        cache: 'no-store',
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
        const detail = Array.isArray(json?.detail) ? json.detail.map((d) => d.msg || d.message).filter(Boolean).join(' ; ') : json?.detail || json?.error;
        const err = new Error(detail ? `TRELLIS.2 : ${detail}` : `TRELLIS.2 a répondu ${res.status}`);
        err.status = res.status;
        throw err;
    }
    return json;
}

const RESOLUTIONS = [512, 1024, 1536]; // $0.25 / $0.30 / $0.35 per model on fal.ai

/**
 * Sends one photo (data URI or public URL). Returns the fal request id.
 * Mesh and texture are asked at the size our "balanced" pipeline keeps (≈200k triangles, 2K texture),
 * so nothing is downloaded for nothing.
 */
export async function startTrellis(imageUrl, { seed } = {}) {
    const wanted = Number(process.env.TRELLIS_RESOLUTION);
    const json = await call(QUEUE, {
        method: 'POST',
        body: JSON.stringify({
            image_url: imageUrl,
            resolution: RESOLUTIONS.includes(wanted) ? wanted : 1024,
            texture_size: 2048,
            decimation_target: 100000, // vertices (≈ 200k triangles)
            remesh: true,
            ...(Number.isInteger(seed) ? { seed } : {}),
        }),
    });
    if (!json.request_id) throw new Error('TRELLIS.2 : aucune tâche créée.');
    return json.request_id;
}

/** Returns { status: 'queued'|'running'|'done'|'failed', glb, error }. */
export async function getTrellis(requestId) {
    const id = encodeURIComponent(requestId);
    const st = await call(`${QUEUE}/requests/${id}/status`);
    if (st.error) return { status: 'failed', error: String(st.error) };
    if (st.status === 'IN_QUEUE') return { status: 'queued', position: st.queue_position ?? null };
    if (st.status !== 'COMPLETED') return { status: 'running' };
    try {
        const out = await call(`${QUEUE}/requests/${id}`);
        const glb = out?.model_glb?.url;
        return glb ? { status: 'done', glb } : { status: 'failed', error: 'TRELLIS.2 n’a renvoyé aucun modèle.' };
    } catch (e) {
        return { status: 'failed', error: e.message };
    }
}
