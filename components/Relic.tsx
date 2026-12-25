'use client';
// Two porcelain objects for the Builders page: a white book lying open with the mark on its page, and a launch pad in dark grey. Both stand still.
import { useEffect, useRef } from 'react';
import { stage } from '@/lib/stage';

export default function Relic({ kind, label }: { kind: 'book' | 'pad'; label: string }) {
  const host = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = host.current;
    if (!el) return;
    let dead = false, off = () => {};
    stage(el, 28).then((s) => {
      if (dead) return s.dispose();
      off = s.dispose;
      const { T, scene, cam, mesh } = s;
      const g = new T.Group(); scene.add(g);
      cam.position.set(0, 2.7, 8.6); cam.lookAt(0, 0.38, 0);
      if (kind === 'book') {
        // an open book, all white and soft-edged, lying still: two swelling blocks of pages on rounded boards,
        // lines of text pressed into the left page, and the mark in gold on the right
        const W = 1.3, D = 1.74;
        const bez = (t: number) => { const u = 1 - t; return [3 * u * u * t * 0.3 + 3 * u * t * t * 0.86 + t * t * t * W, u * u * u * 0.04 + 3 * u * u * t * 0.44 + 3 * u * t * t * 0.34 + t * t * t * 0.1] as const; };
        const leaf = (lift: number, thick: number) => { const sh = new T.Shape(); sh.moveTo(0, -thick); sh.lineTo(0, 0.04 * lift); sh.bezierCurveTo(0.3, 0.44 * lift, 0.86, 0.34 * lift, W, 0.1 * lift); sh.quadraticCurveTo(W + 0.03, 0.1 * lift - thick / 2, W, 0.1 * lift - thick); sh.closePath(); return sh; };
        const paper = s.mat(0xf1efe9, { roughness: 0.62, clearcoat: 0.2, clearcoatRoughness: 0.4, envMapIntensity: 0.35 }), edge = s.mat(0xd4d1ca, { roughness: 0.7, clearcoat: 0, envMapIntensity: 0.3 });
        const line = (side: InstanceType<typeof T.Group>, z: number, from: number, to: number) => { const pts = []; for (let k = 0; k <= 14; k++) { const [x, y] = bez(from + ((to - from) * k) / 14); pts.push(new T.Vector3(x, y + 0.044, z)); } side.add(mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 24, 0.015, 8), edge)); };
        for (const sd of [1, -1]) {
          const side = new T.Group(); side.rotation.y = sd === 1 ? 0 : Math.PI; g.add(side);
          const top = mesh(new T.ExtrudeGeometry(leaf(1, 0.03), { depth: D - 0.08, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 6, curveSegments: 40 }), paper); top.position.z = -(D - 0.08) / 2; side.add(top);
          for (let i = 1; i <= 6; i++) {
            const d = D - 0.06 + i * 0.008, lf = mesh(new T.ExtrudeGeometry(leaf(1 - i * 0.08, 0.036), { depth: d - 0.06, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 4, curveSegments: 32 }), i % 2 ? edge : paper);
            lf.position.set(0, -i * 0.036, -(d - 0.06) / 2); lf.scale.x = 1 + i * 0.005; side.add(lf);
          }
          if (sd === -1) [-0.6, -0.45, -0.3, -0.15, 0, 0.15, 0.3, 0.45, 0.6].forEach((z, i) => line(side, -z, 0.18, [0.62, 0.9, 0.86, 0.9, 0.74, 0.9, 0.88, 0.9, 0.5][i]));
          else {
            // the mark, flat on the page and following its slope
            const [x0, y0] = bez(0.5), [x1, y1] = bez(0.62);
            const c = document.createElement('canvas'); c.width = c.height = 512;
            const tex = s.keep(new T.CanvasTexture(c)); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 8;
            const holder = new T.Group(); holder.position.set((x0 + x1) / 2, (y0 + y1) / 2 + 0.05, 0); holder.rotation.z = Math.atan2(y1 - y0, x1 - x0); side.add(holder);
            const pl = mesh(new T.PlaneGeometry(0.86, 0.86), s.keep(new T.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false }))); pl.rotation.x = -Math.PI / 2; holder.add(pl);
            fetch('/mark.svg').then((r) => r.text()).then((txt) => { const img = new Image(); img.onload = () => { c.getContext('2d')!.drawImage(img, 16, 16, 480, 480); tex.needsUpdate = true; }; img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(txt.replace(/#f6f4ee/g, '#d2a03c').replace('<svg ', '<svg width="480" height="480" ')); }).catch(() => {});
          }
        }
        // the binding: white boards with wide round corners and a rounded back
        const rr = (w: number, h: number, r: number) => { const sh = new T.Shape(); sh.moveTo(-w / 2 + r, -h / 2); sh.lineTo(w / 2 - r, -h / 2); sh.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r); sh.lineTo(w / 2, h / 2 - r); sh.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2); sh.lineTo(-w / 2 + r, h / 2); sh.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r); sh.lineTo(-w / 2, -h / 2 + r); sh.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2); return sh; };
        const board = mesh(new T.ExtrudeGeometry(rr(2.92, 1.98, 0.26), { depth: 0.06, bevelEnabled: true, bevelSize: 0.045, bevelThickness: 0.045, bevelSegments: 8, curveSegments: 24 }), paper); board.rotation.x = -Math.PI / 2; board.position.y = -0.36; g.add(board);
        const back = mesh(new T.CapsuleGeometry(0.15, 1.6, 12, 32), paper); back.rotation.x = Math.PI / 2; back.position.y = -0.3; g.add(back);
        g.rotation.set(0.62, -0.4, 0.04); g.position.y = 0.34; g.scale.setScalar(1.12);
      } else {
        // a pad and a rocket that has not left yet, in one dark grey from top to bottom, standing still
        const grey = s.mat(0x3b3e46, { roughness: 0.36, clearcoat: 0.6, clearcoatRoughness: 0.25, envMapIntensity: 0.6 });
        const petal = (R: number, a: number, n = 6) => { const sh = new T.Shape(); for (let i = 0; i <= 160; i++) { const th = (i / 160) * Math.PI * 2, r = R * (1 + a * Math.cos(n * th)); if (i) sh.lineTo(r * Math.cos(th), r * Math.sin(th)); else sh.moveTo(r * Math.cos(th), r * Math.sin(th)); } return sh; };
        const slab = (R: number, h: number, y: number) => { const o = mesh(new T.ExtrudeGeometry(petal(R, 0.09), { depth: h, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.06, bevelSegments: 8, curveSegments: 48 }), grey); o.rotation.x = -Math.PI / 2; o.position.y = y; return o; };
        g.add(slab(1.3, 0.1, -0.5), slab(0.95, 0.09, -0.32), slab(0.6, 0.08, -0.15));
        const prof = [[0, 0], [0.3, 0.02], [0.39, 0.2], [0.42, 0.6], [0.38, 1.05], [0.26, 1.42], [0.1, 1.66], [0, 1.72]].map(([x, y]) => new T.Vector2(x, y));
        const body = mesh(new T.LatheGeometry(new T.SplineCurve(prof).getPoints(64), 72), grey); body.position.y = -0.02; g.add(body);
        const collar = mesh(new T.TorusGeometry(0.4, 0.035, 14, 72), grey); collar.rotation.x = Math.PI / 2; collar.position.y = 0.92; g.add(collar);
        const port = mesh(new T.TorusGeometry(0.13, 0.04, 14, 48), grey); port.position.set(0, 0.62, 0.41); g.add(port);
        for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2 + 0.5, f = mesh(new T.SphereGeometry(0.3, 36, 26), grey); f.scale.set(0.42, 1, 0.9); f.position.set(Math.sin(a) * 0.46, 0.22, Math.cos(a) * 0.46); f.rotation.y = a; g.add(f); }
        g.rotation.set(0.1, 0.35, 0); g.position.y = 0.05;
      }
    });
    return () => { dead = true; off(); };
  }, [kind]);
  return <div ref={host} className="relic" role="img" aria-label={label} />;
}
