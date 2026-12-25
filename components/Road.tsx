'use client';
// The road as six plinths in relief, one over each column, and the figure standing on the step we are at.
// The plinths are the same oval of glass: soft green for what is done, soft yellow for the step we are at, soft violet for what is ahead.
import { useEffect, useRef } from 'react';
import { stage } from '@/lib/stage';
import { buildStrider } from '@/lib/figure';

const GAP = 22;

export default function Road({ states, label }: { states: ('done' | 'here' | 'next')[]; label: string }) {
  const host = useRef<HTMLDivElement>(null);
  const key = states.join();
  useEffect(() => {
    const el = host.current;
    if (!el) return;
    let dead = false, off = () => {};
    stage(el).then((s) => {
      if (dead) return s.dispose();
      off = s.dispose;
      const { T, scene, mesh } = s;
      const cam = new T.OrthographicCamera(0, 1, 1, 0, -6000, 6000); cam.rotation.x = -0.34; s.useCamera(cam);
      // glass: one polished oval pebble for every step. No painted spot: the colour sits inside the glass, lighter at
      // the heart and deeper toward the rim, with a glow that fades out before the edge, and the light of the room
      // running along the shoulder. Soft green behind us, soft yellow where we stand, soft violet ahead.
      const cv = document.createElement('canvas'); cv.width = 4; cv.height = 256;
      const cx = cv.getContext('2d')!, gr = cx.createLinearGradient(0, 0, 0, 256);
      gr.addColorStop(0, '#fff'); gr.addColorStop(0.16, '#cfcfcf'); gr.addColorStop(0.32, '#555'); gr.addColorStop(0.46, '#000'); gr.addColorStop(1, '#000');
      cx.fillStyle = gr; cx.fillRect(0, 0, 4, 256);
      const glowMap = new T.CanvasTexture(cv); glowMap.flipY = true; s.keep(glowMap);
      const glass = (mid: number, glow: number, lit: number) => s.mat(0xffffff, { vertexColors: true, transmission: 0.6, thickness: 70, ior: 1.52, attenuationColor: new T.Color(mid), attenuationDistance: 55, roughness: 0.03, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 0.55, specularIntensity: 1, emissive: glow, emissiveMap: glowMap, emissiveIntensity: lit });
      const tint = { done: [0xa9e3c6, 0x5fbf93, 0x1f7a55, 0.5], here: [0xffdcb8, 0xf5a25a, 0xcf5f16, 0.9], next: [0xc3b4f0, 0x8f77dc, 0x4a3299, 0.45] };
      const TOP = 0.34, RX = 0.86, OVAL = 0.95, N = 2.9;
      // profile of the pebble: a superellipse, so the top stays nearly flat to stand on and the shoulder rolls over fully
      const prof: InstanceType<typeof T.Vector2>[] = [];
      for (let i = 0; i <= 64; i++) { const t = -Math.PI / 2 + (i / 64) * Math.PI, c = Math.cos(t), sn = Math.sin(t); prof.push(new T.Vector2(i === 0 || i === 64 ? 0 : RX * Math.pow(Math.abs(c), 2 / N), TOP * 0.26 + TOP * (sn > 0 ? 0.74 : 0.26) * Math.sign(sn) * Math.pow(Math.abs(sn), 2 / N))); }
      const slab = (pale: number, mid: number, deep: number) => {
        const g = new T.LatheGeometry(prof, 160), p = g.attributes.position, col = new Float32Array(p.count * 3);
        const A = new T.Color(pale), B = new T.Color(mid), C = new T.Color(deep), c = new T.Color();
        for (let i = 0; i < p.count; i++) {
          const r = Math.hypot(p.getX(i), p.getZ(i)) / RX, y = p.getY(i) / TOP, t = Math.min(1, r * r * 0.55 + (1 - y) * 0.75);
          if (t < 0.5) c.copy(A).lerp(B, t * 2); else c.copy(B).lerp(C, t * 2 - 1);
          col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
        }
        g.setAttribute('color', new T.BufferAttribute(col, 3)); g.scale(1, 1, OVAL); g.computeVertexNormals(); return g;
      };
      const here = Math.max(0, states.indexOf('here'));
      const plinths = states.map((st) => {
        const g = new T.Group(); scene.add(g);
        const [pale, mid, deep, lit] = tint[st];
        g.add(mesh(slab(pale, mid, deep), glass(mid, pale, lit)));
        return g;
      });
      const fig = buildStrider(s); scene.add(fig.root);
      let u = 80, xs: number[] = [], place = () => {};
      s.onResize((w, h) => {
        cam.left = 0; cam.right = w; cam.top = h * 0.8; cam.bottom = -h * 0.2; cam.updateProjectionMatrix();
        const cw = (w - GAP * (states.length - 1)) / states.length; u = Math.min(cw * 0.52, h * 0.3);
        xs = states.map((_, i) => i * (cw + GAP) + cw / 2);
        plinths.forEach((g, i) => { g.position.x = xs[i]; g.scale.setScalar(u); });
        place();
      });
      // no walk: it stands on the step we are at, in profile, caught mid-stride toward the next plinth
      fig.root.rotation.y = Math.PI / 2;
      place = () => { fig.root.scale.setScalar(u * 0.95); fig.root.position.set((xs[here] ?? 0) - u * 0.04, u * TOP * 0.955, u * 0.16);
        const k = s.key, c = k.shadow.camera, p = fig.root.position; k.target.position.set(p.x, p.y + u, 0); k.position.set(p.x - u * 4, p.y + u * 9, u * 6);
        c.left = -u * 1.6; c.right = u * 1.6; c.top = u * 1.9; c.bottom = -u * 1.9; c.near = u; c.far = u * 24; c.updateProjectionMatrix(); k.shadow.normalBias = u * 0.012; };
      // the figure shades itself and drops a shadow on its plinth
      s.renderer.shadowMap.enabled = true; s.renderer.shadowMap.type = T.PCFSoftShadowMap;
      s.key.castShadow = true; s.key.shadow.mapSize.set(2048, 2048); s.key.shadow.radius = 4; s.key.shadow.bias = -0.0004; scene.add(s.key.target);
      s.key.color.set(0xfff0dc); s.key.intensity = 3.5;
      // deeper modelling on the body: less flat fill, so every curve carries its own shade
      scene.traverse((o) => { if ((o as { isHemisphereLight?: boolean }).isHemisphereLight) (o as InstanceType<typeof T.HemisphereLight>).intensity = 0.38; });
      fig.root.traverse((o) => { o.castShadow = true; o.receiveShadow = true; });
      plinths.forEach((g) => g.traverse((o) => { o.receiveShadow = true; }));
      place();
    });
    return () => { dead = true; off(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return <div ref={host} className="roadscene" role="img" aria-label={label} />;
}
