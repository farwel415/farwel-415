'use client';
// Small still scenes for the ideas further out: built once in porcelain, photographed, and shown as a picture.
import { useEffect, useRef, useState } from 'react';
import { stage } from '@/lib/stage';
import { buildFigure } from '@/lib/figure';

export default function Vignette({ kind, label }: { kind: 'layers' | 'shelf' | 'purse'; label: string }) {
  const host = useRef<HTMLDivElement>(null);
  const [src, setSrc] = useState('');
  useEffect(() => {
    const el = host.current;
    if (!el || src) return;
    let dead = false;
    stage(el, 30).then((s) => {
      if (dead) return s.dispose();
      const { T, scene, cam, mesh, white, night, band, gold } = s;
      const fig = buildFigure(s); scene.add(fig.root);
      const model = (r: number, x: number, y: number, z = 0) => { const g = new T.Group(); g.position.set(x, y, z); g.add(mesh(new T.SphereGeometry(r, 32, 24), white)); for (let j = 1; j < 5; j++) { const a = (j / 5) * Math.PI, t = mesh(new T.TorusGeometry(Math.sin(a) * r * 1.003, r * 0.05, 8, 48), gold); t.rotation.x = Math.PI / 2; t.position.y = Math.cos(a) * r; g.add(t); } g.rotation.set(0.5, 0.3, 0.3); scene.add(g); return g; };
      if (kind === 'layers') {
        // one slab per transaction, each with its stud, and the figure climbing them
        for (let i = 0; i < 8; i++) {
          const slab = mesh(new T.BoxGeometry(0.95, 0.1, 1.0), i < 5 ? white : i === 5 ? band : night); slab.position.set(-1.9 + i * 0.52, 0.05 + i * 0.21, 0); scene.add(slab);
          const stud = mesh(new T.SphereGeometry(0.05, 12, 10), i < 5 ? gold : band); stud.position.set(-1.9 + i * 0.52 + 0.3, 0.05 + i * 0.21, 0.5); scene.add(stud);
        }
        fig.walk(1.2, 1); fig.root.position.set(-0.05, 0.94 + 0.1, 0.1); fig.root.rotation.y = Math.PI / 2 - 0.45; fig.root.scale.setScalar(0.95);
        fig.pelvis.position.y += 0.02; fig.R.hip.rotation.x = -1.0; fig.R.knee.rotation.x = 1.1;
        cam.position.set(0.5, 2.2, 6.9); cam.lookAt(0.05, 1.42, 0);
      } else if (kind === 'shelf') {
        // a shelf with no door, models on every board, one more going up
        for (const y of [0.05, 0.95, 1.85, 2.75]) { const b = mesh(new T.BoxGeometry(2.7, 0.08, 0.7), night); b.position.set(-0.75, y, 0); scene.add(b); }
        for (const x of [-2.1, 0.6]) { const p = mesh(new T.BoxGeometry(0.09, 2.78, 0.7), night); p.position.set(x, 1.4, 0); scene.add(p); }
        const back = mesh(new T.BoxGeometry(2.7, 2.78, 0.04), band); back.position.set(-0.75, 1.4, -0.35); scene.add(back);
        [[0.3, -1.6, 0], [0.24, -0.9, 0], [0.34, -0.1, 0], [0.26, -1.5, 1], [0.36, -0.7, 1], [0.22, 0.1, 1], [0.3, -1.3, 2], [0.25, -0.5, 2]].forEach(([r, x, row]) => model(r, x, 0.09 + row * 0.9 + r, 0.05));
        fig.walk(0, 0); fig.root.position.set(1.35, 0, 0.2); fig.root.rotation.y = -0.75;
        fig.L.sh.rotation.x = -2.5; fig.L.el.rotation.x = -0.35; fig.head.rotation.x = -0.35; fig.R.sh.rotation.z = 0.12;
        model(0.2, 0.62, 2.28, 0.72);
        cam.position.set(0.3, 1.8, 7.2); cam.lookAt(-0.1, 1.45, 0);
      } else {
        // a model on its plinth with its own purse: stacks of coins, and one more on the way
        const plinth = mesh(new T.CylinderGeometry(0.62, 0.72, 0.5, 48), night); plinth.position.set(-1.1, 0.25, 0); scene.add(plinth);
        const lip = mesh(new T.TorusGeometry(0.62, 0.03, 8, 48), band); lip.rotation.x = Math.PI / 2; lip.position.set(-1.1, 0.5, 0); scene.add(lip);
        model(0.6, -1.1, 1.12);
        [[0.05, 4, 0.4], [0.5, 9, 0.1], [0.95, 6, 0.45], [0.32, 2, 0.85]].forEach(([x, n, z], k) => { for (let i = 0; i < n; i++) { const c = mesh(new T.CylinderGeometry(0.19, 0.19, 0.055, 28), gold); c.position.set(x + Math.sin(i * 2.1 + k) * 0.012, 0.03 + i * 0.062, z + Math.cos(i * 1.7 + k) * 0.012); scene.add(c); } });
        const coin = mesh(new T.CylinderGeometry(0.19, 0.19, 0.055, 28), gold); coin.position.set(0.56, 1.05, 0.16); coin.rotation.set(0.5, 0, 0.35); scene.add(coin);
        fig.walk(0, 0); fig.root.position.set(1.75, 0, 0); fig.root.rotation.y = -0.95;
        fig.L.sh.rotation.x = -1.0; fig.L.el.rotation.x = -0.9; fig.head.rotation.x = 0.3; fig.torso.rotation.x = 0.08;
        cam.position.set(0.4, 1.6, 6.3); cam.lookAt(0.3, 0.98, 0);
      }
      cam.updateProjectionMatrix();
      const url = s.shot();
      s.dispose();
      if (!dead) setSrc(url);
    });
    return () => { dead = true; };
  }, [kind, src]);
  // eslint-disable-next-line @next/next/no-img-element
  return src ? <img className="vignette" src={src} alt={label} /> : <div ref={host} className="vignette" role="img" aria-label={label} />;
}
