"use client";
import { useEffect, useRef, useState } from 'react';
import { Smartphone } from 'lucide-react';
import { useI18n } from '@/i18n/client';

// All placements use metres in the session's local reference space.
export default function FixedTableAR({ src }) {
    const { t } = useI18n();
    const root = useRef(null);
    const sessionRef = useRef(null);
    const [message, setMessage] = useState('');
    const [active, setActive] = useState(false);
    const starting = useRef(false);
    useEffect(() => () => { sessionRef.current?.end().catch(() => {}); }, []);

    async function start() {
        if (starting.current || sessionRef.current) return;
        starting.current = true;
        setMessage('');
        let session;
        try {
            session = await navigator.xr.requestSession('immersive-ar', {
                requiredFeatures: ['hit-test'], optionalFeatures: ['anchors', 'dom-overlay'],
                domOverlay: { root: root.current },
            });
            if (!root.current) { await session.end(); return; }
            sessionRef.current = session;
            let renderer, source, anchor, scene, ring, ended = false;
            const dispose = () => {
                ended = true;
                renderer?.setAnimationLoop(null);
                source?.cancel();
                anchor?.delete();
                scene?.traverse(object => {
                    object.geometry?.dispose();
                    const materials = [].concat(object.material || []);
                    for (const material of materials) {
                        for (const value of Object.values(material)) if (value?.isTexture) value.dispose();
                        material.dispose();
                    }
                });
                renderer?.dispose();
                renderer?.domElement.remove();
                sessionRef.current = null;
                setActive(false);
                setMessage('');
            };
            session.addEventListener('end', dispose, { once: true });
            setActive(true);
            setMessage('Préparation du plat…');
            const [T, { GLTFLoader }] = await Promise.all([import('three'), import('three/examples/jsm/loaders/GLTFLoader.js')]);
            if (ended) return;
            scene = new T.Scene();
            renderer = new T.WebGLRenderer({ alpha: true, antialias: true });
            renderer.xr.enabled = true;
            renderer.xr.setReferenceSpaceType('local');
            root.current.appendChild(renderer.domElement);
            await renderer.xr.setSession(session);
            if (ended) return;
            const space = renderer.xr.getReferenceSpace();
            const viewer = await session.requestReferenceSpace('viewer');
            source = await session.requestHitTestSource({ space: viewer });
            const { scene: dish } = await new GLTFLoader().loadAsync(src);
            if (ended) return;
            scene.add(new T.HemisphereLight(0xffffff, 0xc6baaa, 2));
            const light = new T.DirectionalLight(0xffffff, 2);
            light.position.set(1, 3, 2);
            scene.add(light, dish);
            dish.matrixAutoUpdate = false;
            dish.visible = false;
            ring = new T.Mesh(new T.RingGeometry(.045, .052, 40).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: 0x74e99c, side: T.DoubleSide }));
            ring.matrixAutoUpdate = false;
            ring.visible = false;
            scene.add(ring);
            const camera = new T.PerspectiveCamera();
            let placed = false;
            setMessage('Visez la table puis touchez l’écran lorsque le cercle apparaît.');
            const surface = frame => {
                const hit = frame.getHitTestResults(source)[0];
                const pose = hit?.getPose(space);
                return pose && pose.transform.matrix[5] > .9 ? { hit, pose } : null;
            };
            session.addEventListener('select', event => {
                if (placed) return;
                const target = surface(event.frame);
                if (!target) return;
                placed = true;
                dish.matrix.fromArray(target.pose.transform.matrix);
                dish.matrixWorldNeedsUpdate = true;
                dish.visible = true;
                ring.visible = false;
                setMessage('Plat posé. Vous pouvez tourner autour de la table.');
                target.hit.createAnchor?.().then(result => { if (ended) result.delete(); else anchor = result; }).catch(() => {});
                source.cancel();
                source = null;
            });
            renderer.setAnimationLoop((_, frame) => {
                if (!frame) return;
                if (!placed) {
                    const target = surface(frame);
                    ring.visible = Boolean(target);
                    if (target) { ring.matrix.fromArray(target.pose.transform.matrix); ring.matrixWorldNeedsUpdate = true; }
                } else if (anchor) {
                    const pose = frame.getPose(anchor.anchorSpace, space);
                    dish.visible = Boolean(pose);
                    if (pose) { dish.matrix.fromArray(pose.transform.matrix); dish.matrixWorldNeedsUpdate = true; }
                }
                renderer.render(scene, camera);
            });
        } catch {
            await session?.end().catch(() => {});
            setMessage('Impossible d’ouvrir la vue sur table. Vérifiez l’accès à la caméra puis réessayez.');
        } finally {
            starting.current = false;
        }
    }
    return <>
        <button type="button" className="fixed-ar-start" onClick={start}><Smartphone size={18} /> {t("Voir sur ma table")}</button>
        <div ref={root} className="fixed-ar-overlay">
            {active && <button type="button" ref={el => { if (el) el.onbeforexrselect = event => event.preventDefault(); }} onClick={() => sessionRef.current?.end()}>{t("Fermer")}</button>}
            {message && <p role="status">{message}</p>}
        </div>
    </>;
}
