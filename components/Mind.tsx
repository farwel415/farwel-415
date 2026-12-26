'use client';
// Farwel's mind as a small world you can turn in your hands: the figure's head in the middle, the models it keeps
// winding outwards, and around them the things each one depends on. Every fact shown comes from the manifest,
// the library file or the reader in this tab.
import { useEffect, useMemo, useRef, useState } from 'react';
import { useFarwel } from '@/lib/store';
import { CA, fmt, short, explorerAddr } from '@/lib/site';
import manifest from '@/lib/manifest.json';
import library from '@/lib/library.json';
import lines from '@/lib/lines.json';
import { buildHead } from '@/lib/head';
import { sweep } from '@/lib/body';

type Kind = 'self' | 'sealed' | 'here' | 'next';
type Node = {
  id: string; label: string; kind: Kind; pos: [number, number, number]; r: number; model?: boolean;
  kicker: string; lede: string; quote?: string; rows?: [string, string][]; href?: [string, string];
};
type Edge = { a: string; b: string; ab: string; ba: string };

const FEE = 0.000005;
const size = (b: number) => (b < 1e6 ? Math.round(b / 1024) + ' KB' : (b / 1e6).toFixed(1) + ' MB');
const memosFor = (b: number) => { const p = Math.ceil(b / manifest.z); return p + Math.ceil((p * 32) / 704) + 1; };
const spine = manifest.memos - manifest.p - 1;
const line = lines[0];

function build(checked: number, address: string, cluster: string): { nodes: Node[]; edges: Edge[] } {
  const next = (id: string, label: string, from: string, bytes: number, pos: [number, number, number], r: number, lede: string): Node => ({
    id, label, kind: 'next', model: true, pos, r, kicker: 'Still to come', lede,
    rows: [['Made from', from], ['Size', 'about ' + size(bytes)], ['Records to write', 'about ' + fmt(memosFor(bytes))], ['Fees to seal', 'about ' + (memosFor(bytes) * FEE).toFixed(2) + ' SOL'], ['Licence', 'MIT']],
  });
  const nodes: Node[] = [
    { id: 'farwel', label: 'Farwel', kind: 'self', pos: [0, 0, 0], r: 0.95, kicker: 'The keeper', lede: 'Farwel keeps open models by writing them onchain, and runs the one it holds right in your browser.', rows: [['Holds now', 'Farwel 415'], ['On the shelf', '1 model, ' + fmt(manifest.p) + ' pieces'], ['Runs on', 'your device']] },
    { id: 'm415', label: 'Farwel 415', kind: 'sealed', model: true, pos: [-2.5, 0.7, 0.6], r: 0.5, kicker: 'Sealed model', lede: 'The first mind on the shelf. It writes short stories in simple English, and every piece of it is onchain.', quote: `Farwel 415 writes: “${line.q}${line.text}…”`, rows: [['Pieces', `${fmt(manifest.p)} of ${fmt(manifest.p)}`], ['Size', size(manifest.b)], ['Records onchain', fmt(manifest.memos)], ['Fees to seal', (manifest.memos * FEE).toFixed(4) + ' SOL'], ['Licence', 'MIT']] },
    next('m15', 'Farwel 15', 'stories15M', 15_300_000, [-0.4, 2.4, -2.6], 0.66, 'Fifty-eight times the weights. Sentences start to hold together from one to the next.'),
    next('m42', 'Farwel 42', 'stories42M', 42_300_000, [2.9, 0.9, -2.9], 0.82, 'Stories start to have a plot: something goes wrong, and the next lines deal with it.'),
    next('m110', 'Farwel 110', 'stories110M', 110_400_000, [4.6, -0.5, 1.4], 1.0, 'The largest of the family. Longer stories that stay on their subject to the end.'),
    { id: 'print', label: 'Fingerprint', kind: 'sealed', pos: [-4.0, 1.7, 1.5], r: 0.17, kicker: 'Onchain', lede: 'Thirty-two bytes that stand for the whole file. Change one bit of the model and they no longer match.', rows: [['sha256', short(manifest.h, 10, 10)], ['Of', fmt(manifest.b) + ' bytes']] },
    { id: 'spine', label: 'Spine', kind: 'sealed', pos: [-4.3, 0.1, 0.0], r: 0.17, kicker: 'Onchain', lede: 'One hash for every piece, in order. It lets a reader refuse a wrong piece on its own, without waiting for the rest.', rows: [['Records', fmt(spine)], ['Hashes', fmt(manifest.p)], ['sha256', short(manifest.s, 10, 10)]] },
    { id: 'pieces', label: fmt(manifest.p) + ' pieces', kind: 'sealed', pos: [-3.5, -1.0, 1.9], r: 0.2, kicker: 'Onchain', lede: `The model itself, cut into pieces of ${manifest.z} bytes. Each one is a single transaction.`, rows: [['Pieces', fmt(manifest.p)], ['Bytes each', fmt(manifest.z)], ['Checked in this tab', `${fmt(checked)} of ${fmt(manifest.p)}`]], href: ['/library#pieces', 'See every piece'] },
    { id: 'line', label: 'A line', kind: 'here', pos: [-2.0, -1.5, 2.6], r: 0.16, kicker: 'Written by Farwel 415', lede: 'A line is seeded by a block of the chain, so nobody chooses the dice. Anyone can run it again and get the same words.', quote: `“${line.q}${line.text}…”`, rows: [['Seeded by slot', fmt(line.slot)], ['Tokens', String(line.n)]], href: ['/proof', 'Check a line'] },
    { id: 'account', label: 'Library account', kind: 'here', pos: [-2.3, 2.7, -0.5], r: 0.2, kicker: 'Onchain', lede: 'The one address that signs every record. A reader only trusts records this key paid for.', rows: [['Address', short(address || library.address, 6, 6)], ['Network', cluster === 'devnet' ? 'Devnet' : 'Mainnet']], href: [explorerAddr(address || library.address, cluster), 'Open the account'] },
    { id: 'memo', label: 'Memo program', kind: 'here', pos: [-3.5, 3.5, -1.1], r: 0.15, kicker: 'Part of the chain', lede: 'Records are plain memos. There is no contract of ours in the middle, so nothing to pause, upgrade or take down.' },
    { id: 'engine', label: 'Whole-number engine', kind: 'here', pos: [2.3, -1.7, 0.2], r: 0.2, kicker: 'Runs in this tab', lede: 'The model is run with whole numbers only, so every machine computes exactly the same answer.', rows: [['Arithmetic', 'integers only'], ['Sent to a server', 'nothing']] },
    { id: 'tokens', label: '512 tokens', kind: 'here', pos: [3.6, -2.7, 0.5], r: 0.14, kicker: 'Inside the file', lede: 'The word pieces the model reads and writes. They travel in the same sealed file as the weights.' },
    { id: 'you', label: 'Your browser', kind: 'here', pos: [-1.3, -2.6, -0.7], r: 0.17, kicker: 'Here today', lede: 'Your browser takes the pieces, checks each against the spine and the whole against the fingerprint, then runs the model.', rows: [['Checked so far', `${fmt(checked)} of ${fmt(manifest.p)}`]] },
    { id: 'maker', label: 'Andrej Karpathy', kind: 'here', pos: [2.2, 2.9, -3.4], r: 0.16, kicker: 'Maker', lede: 'The story models come from his tinyllamas release, under the MIT licence.' },
    { id: 'tiny', label: 'TinyStories', kind: 'here', pos: [3.7, 3.6, -3.9], r: 0.13, kicker: 'Dataset, 2023', lede: 'Short stories in the words a small child knows, by Ronen Eldan and Yuanzhi Li. It is what these models learned from.' },
    { id: 'token', label: '$F415', kind: CA ? 'here' : 'next', pos: [2.3, 2.2, -0.7], r: 0.16, kicker: 'The token', lede: CA ? 'The token of the project. Its fees pay for the sealing, and the wallets that hold it vote on the model sealed next.' : 'The token of the project. Its address appears here when it is live.', rows: CA ? [['Address', short(CA, 6, 6)]] : undefined },
  ];
  const edges: Edge[] = [
    { a: 'farwel', b: 'm415', ab: 'holds', ba: 'is held by' },
    { a: 'm415', b: 'm15', ab: 'makes way for', ba: 'takes over from' },
    { a: 'm15', b: 'm42', ab: 'makes way for', ba: 'takes over from' },
    { a: 'm42', b: 'm110', ab: 'makes way for', ba: 'takes over from' },
    { a: 'm415', b: 'print', ab: 'is proven by its', ba: 'proves' },
    { a: 'm415', b: 'spine', ab: 'is listed in its', ba: 'lists the pieces of' },
    { a: 'm415', b: 'pieces', ab: 'is cut into', ba: 'make up' },
    { a: 'm415', b: 'line', ab: 'wrote', ba: 'was written by' },
    { a: 'farwel', b: 'account', ab: 'signs with the', ba: 'signs for' },
    { a: 'account', b: 'memo', ab: 'writes through the', ba: 'carries the records of the' },
    { a: 'farwel', b: 'engine', ab: 'thinks with the', ba: 'runs' },
    { a: 'engine', b: 'tokens', ab: 'reads and writes', ba: 'are used by the' },
    { a: 'farwel', b: 'you', ab: 'runs in', ba: 'runs' },
    { a: 'm42', b: 'maker', ab: 'was made by', ba: 'made' },
    { a: 'maker', b: 'tiny', ab: 'trained them on', ba: 'was used by' },
    { a: 'farwel', b: 'token', ab: 'has a token,', ba: 'belongs to' },
  ];
  return { nodes, edges };
}

export default function Mind({ full = false, onClose }: { full?: boolean; onClose?: () => void }) {
  const host = useRef<HTMLDivElement>(null);
  const labelsRef = useRef<HTMLDivElement>(null);
  const api = useRef<{ focus(id: string | null): void; zoom(k: number): void } | null>(null);
  const s = useFarwel();
  const checked = Math.max(s.local, s.read);
  const { nodes, edges } = useMemo(() => build(checked, s.address, s.cluster), [checked, s.address, s.cluster]);
  const [sel, setSel] = useState<string | null>(null);
  const pick = (id: string | null) => { setSel(id); api.current?.focus(id); };
  const node = nodes.find((n) => n.id === sel);

  useEffect(() => {
    if (!full) return;
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose?.(); };
    addEventListener('keydown', k);
    const o = document.body.style.overflow; document.body.style.overflow = 'hidden';
    return () => { removeEventListener('keydown', k); document.body.style.overflow = o; };
  }, [full, onClose]);

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    let dead = false, raf = 0, cleanup = () => {};
    (async () => {
      const T = await import('three');
      const { RoomEnvironment } = await import('three/examples/jsm/environments/RoomEnvironment.js');
      if (dead) return;
      const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
      const renderer = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
      renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
      renderer.toneMapping = T.ACESFilmicToneMapping;
      el.appendChild(renderer.domElement);
      const scene = new T.Scene();
      const cam = new T.PerspectiveCamera(34, 1, 0.1, 80);
      // glazed porcelain under one warm key light: bright streaks on the glaze, real falloff into shade
      scene.add(new T.HemisphereLight(0xfff0dc, 0x0d101c, 0.28));
      const key = new T.DirectionalLight(0xfff0dc, 3.3); key.position.set(-6, 8, 6); scene.add(key);
      const rim = new T.DirectionalLight(0x9fb0ff, 1.5); rim.position.set(6, 3, -7); scene.add(rim);
      const fill = new T.PointLight(0xffc266, 14, 9, 1.6); fill.position.set(0, 0.4, 2.2); scene.add(fill);
      const pm = new T.PMREMGenerator(renderer);
      const env = pm.fromScene(new RoomEnvironment(), 0.04).texture;
      const mat = (color: number, o: object = {}) => new T.MeshPhysicalMaterial({ color, roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.08, envMap: env, envMapIntensity: 0.55, ...o });
      const cream = mat(0xeadfc6), creamV = mat(0xffffff, { vertexColors: true }), paint = mat(0xeadfc6, { vertexColors: true });
      const gold = mat(0xd9a441, { roughness: 0.32, clearcoat: 0.6, metalness: 0.35 }), plum = mat(0x2b2356, { envMapIntensity: 0.75 }), plumThread = mat(0x4a3f86, { envMapIntensity: 0.6 });
      // the keyhole is a true black: no glaze, no reflection, whatever the light does
      paint.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight *= smoothstep(0.08, 0.85, vColor.r);\n#include <opaque_fragment>'); };
      const bin: { dispose(): void }[] = [cream, creamV, paint, gold, plum, plumThread, env, pm];
      const mesh = (g: ConstructorParameters<typeof T.Mesh>[0] & { dispose(): void }, m: InstanceType<typeof T.Material>) => { bin.push(g); return new T.Mesh(g, m); };
      // a model is a pod: a ball gathered into lobes that close at both ends, with a line of gold (or of violet,
      // for the ones not sealed yet) laid in every groove. The bigger the model, the more lobes.
      const pod = (r: number, lobes: number, body: [number, number, number], groove: [number, number, number]) => {
        const g = new T.SphereGeometry(1, 180, 120), p = g.attributes.position, col = new Float32Array(p.count * 3);
        for (let i = 0; i < p.count; i++) {
          const x = p.getX(i), y = p.getY(i), z = p.getZ(i), ring = Math.hypot(x, z), ph = Math.atan2(z, x);
          const wave = Math.cos(lobes * (ph + y * 0.22)), open = Math.pow(ring, 0.8);
          const k = 1 + 0.1 * open * (Math.sqrt(Math.abs(wave)) * Math.sign(wave) * 0.5 + 0.5) - 0.05 * open, sq = 0.9 + 0.1 * ring;
          p.setXYZ(i, x * k * r, y * sq * r, z * k * r);
          const t = Math.min(1, Math.max(0, (-wave - 0.86) / 0.1)) * Math.min(1, open * 1.6), w = t * t * (3 - 2 * t);
          for (let c = 0; c < 3; c++) col[i * 3 + c] = body[c] + (groove[c] - body[c]) * w;
        }
        g.setAttribute('color', new T.BufferAttribute(col, 3)); g.computeVertexNormals(); return g;
      };
      const CREAM: [number, number, number] = [0.82, 0.74, 0.56], GOLD: [number, number, number] = [0.72, 0.38, 0.05], PLUM: [number, number, number] = [0.028, 0.02, 0.1], LILAC: [number, number, number] = [0.3, 0.2, 0.62];
      const world = new T.Group(); scene.add(world);
      const hit: InstanceType<typeof T.Object3D>[] = [];
      const at = new Map<string, InstanceType<typeof T.Vector3>>();
      const bob: { o: InstanceType<typeof T.Object3D>; y: number; p: number }[] = [];
      nodes.forEach((n, i) => {
        const g = new T.Group(); g.position.set(...n.pos); at.set(n.id, g.position.clone());
        if (n.kind === 'self') {
          // the figure's own head, in the same off-white as the figure
          g.add(buildHead(T, (geo) => mesh(geo, paint), 0.98));
          g.rotation.set(0.1, 0.3, 0.06);
        } else if (n.model) {
          const sealedM = n.kind === 'sealed';
          g.add(mesh(pod(n.r, Math.round(6 + n.r * 5), sealedM ? CREAM : PLUM, sealedM ? GOLD : LILAC), creamV));
          g.rotation.set(0.35 + i * 0.3, i, 0.25);
        } else {
          const m = n.kind === 'sealed' ? gold : n.kind === 'next' ? plum : cream;
          const ball = mesh(new T.SphereGeometry(n.r, 48, 36), m); ball.scale.y = 0.94; g.add(ball);
        }
        g.traverse((o) => { o.userData.id = n.id; });
        hit.push(g); world.add(g); bob.push({ o: g, y: n.pos[1], p: i * 1.7 });
      });
      // threads grow out of one node and into the next: wide where they leave, fine in the middle, wide again
      const up = new T.Vector3(0, 1, 0);
      edges.forEach((e, i) => {
        const a = at.get(e.a)!, b = at.get(e.b)!, na = nodes.find((n) => n.id === e.a)!, nb = nodes.find((n) => n.id === e.b)!;
        const dir = b.clone().sub(a), len = dir.length(); dir.normalize();
        const side = new T.Vector3().crossVectors(dir, up).normalize().multiplyScalar(len * 0.2 * (i % 2 ? 1 : -1)).add(new T.Vector3(0, len * 0.08, 0));
        const P = (t: number, k: number) => { const v = a.clone().lerp(b, t).addScaledVector(side, k); return [v.x, v.y, v.z]; };
        // a fine stem; at each end it opens like the neck of a vase, from inside the node, so the two read as one piece
        const ta = (na.r * 0.5) / len, tb = 1 - (nb.r * 0.5) / len;
        const sa = (na.r * 1.02) / len, sb = 1 - (nb.r * 1.02) / len, ua = (na.r * 1.02 + 0.3) / len, ub = 1 - (nb.r * 1.02 + 0.3) / len;
        const fa = Math.min(0.2, na.r * 0.5), fb = Math.min(0.2, nb.r * 0.5), ma = Math.min(0.095, na.r * 0.2 + 0.03), mb = Math.min(0.095, nb.r * 0.2 + 0.03);
        const bow = (t: number) => Math.sin(Math.PI * Math.min(1, Math.max(0, t)));
        // the stem takes the colour of the node it leaves and eases into the colour of the node it reaches
        const hue = (n: Node) => new T.Color(n.kind === 'next' ? 0x2b2356 : n.kind === 'sealed' && !n.model ? 0xd9a441 : 0xeadfc6);
        const ca = hue(na), cb = hue(nb), cc = new T.Color();
        // a rounded lip where each stem meets its node, in the node's own matter, so the two hold each other
        const lip = (n: Node, t: number, w: number) => {
          const o = mesh(new T.SphereGeometry(Math.min(w * 2.1, n.r * 0.62), 32, 24), n.kind === 'next' ? plum : n.kind === 'sealed' && !n.model ? gold : cream);
          o.position.set(...(P(t, bow(t)) as [number, number, number])); o.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), dir); o.scale.z = 0.62; world.add(o);
        };
        lip(na, (na.r * (na.kind === 'self' ? 0.84 : 0.9)) / len, ma); lip(nb, 1 - (nb.r * (nb.kind === 'self' ? 0.84 : 0.9)) / len, mb);
        for (const pc of sweep(T, [ta, sa, ua, 0.5, ub, sb, tb].map((t) => P(t, bow(t))), [fa, ma, 0.034, 0.026, 0.034, mb, fb])) {
          const p = pc.geo.attributes.position, col = new Float32Array(p.count * 3);
          for (let k = 0; k < p.count; k++) {
            const t = Math.min(1, Math.max(0, ((p.getX(k) + pc.at.x - a.x) * dir.x + (p.getY(k) + pc.at.y - a.y) * dir.y + (p.getZ(k) + pc.at.z - a.z) * dir.z) / len));
            const u = Math.min(1, Math.max(0, (t - 0.2) / 0.6)), w = u * u * u * (u * (u * 6 - 15) + 10);
            cc.copy(ca).lerp(cb, w); col[k * 3] = cc.r; col[k * 3 + 1] = cc.g; col[k * 3 + 2] = cc.b;
          }
          pc.geo.setAttribute('color', new T.BufferAttribute(col, 3));
          const o = mesh(pc.geo, creamV); o.position.copy(pc.at); world.add(o); pc.cap.dispose();
        }
      });

      const HOME = 15.5, target = new T.Vector3(0.4, 0.2, 0), want = target.clone();
      let yaw = 0.35, pitch = 0.2, dist = HOME, wDist = HOME, drag = false, moved = 0, lx = 0, ly = 0, idle = 0, shift = 0, wShift = 0;
      api.current = {
        focus(id) { wShift = id ? 1 : 0; if (id && at.has(id)) { want.copy(at.get(id)!); wDist = 5.2 + (nodes.find((n) => n.id === id)!.r) * 5; } else { want.set(0.4, 0.2, 0); wDist = HOME; } },
        zoom(k) { wDist = Math.max(3, Math.min(24, wDist * k)); },
      };
      const resize = () => { const w = el.clientWidth, h = el.clientHeight; renderer.setSize(w, h, false); renderer.domElement.style.width = w + 'px'; renderer.domElement.style.height = h + 'px'; cam.aspect = w / h; cam.fov = w / h < 1 ? 52 : 34; cam.updateProjectionMatrix(); };
      resize();
      const ro = new ResizeObserver(resize); ro.observe(el);
      const ray = new T.Raycaster(), ptr = new T.Vector2();
      const down = (e: PointerEvent) => { drag = true; moved = 0; lx = e.clientX; ly = e.clientY; };
      const move = (e: PointerEvent) => { if (!drag) return; const dx = e.clientX - lx, dy = e.clientY - ly; lx = e.clientX; ly = e.clientY; moved += Math.abs(dx) + Math.abs(dy); yaw -= dx * 0.006; pitch = Math.max(-1.1, Math.min(1.1, pitch + dy * 0.005)); idle = 0; };
      const upH = (e: PointerEvent) => {
        if (!drag) return; drag = false;
        if (moved > 6) return;
        const b = el.getBoundingClientRect(); ptr.set(((e.clientX - b.left) / b.width) * 2 - 1, -((e.clientY - b.top) / b.height) * 2 + 1);
        ray.setFromCamera(ptr, cam);
        const h = ray.intersectObjects(hit, true)[0];
        if (h) { const id = h.object.userData.id as string; setSel(id); api.current?.focus(id); }
      };
      const wheel = (e: WheelEvent) => { e.preventDefault(); api.current?.zoom(e.deltaY > 0 ? 1.12 : 0.89); };
      if (full) { el.addEventListener('pointerdown', down); addEventListener('pointermove', move); addEventListener('pointerup', upH); el.addEventListener('wheel', wheel, { passive: false }); }
      const v = new T.Vector3();
      let last = performance.now(), time = 0;
      const frame = (now: number) => {
        raf = requestAnimationFrame(frame);
        const dt = Math.min(0.05, (now - last) / 1000); last = now; time += dt; idle += dt;
        if (!full) yaw = 0.35 + (reduce ? 0 : Math.sin(time * 0.3) * 0.55); else if (!reduce && !drag && idle > 3 && wDist > HOME - 1) yaw += dt * 0.035;
        target.lerp(want, Math.min(1, dt * 3.2)); dist += (wDist - dist) * Math.min(1, dt * 3.2);
        cam.position.set(target.x + Math.sin(yaw) * Math.cos(pitch) * dist, target.y + Math.sin(pitch) * dist, target.z + Math.cos(yaw) * Math.cos(pitch) * dist);
        cam.lookAt(target);
        // with the panel open, slide the picture left so the chosen part is not hidden under it
        shift += (wShift - shift) * Math.min(1, dt * 3.2);
        if (full && el.clientWidth > 760) cam.setViewOffset(el.clientWidth, el.clientHeight, shift * el.clientWidth * 0.17, 0, el.clientWidth, el.clientHeight);
        if (!reduce) for (const b of bob) b.o.position.y = b.y + Math.sin(time * 0.7 + b.p) * 0.035;
        renderer.render(scene, cam);
        const box = labelsRef.current;
        if (box) {
          const w = el.clientWidth, h = el.clientHeight;
          for (let i = 0; i < nodes.length; i++) {
            const d = box.children[i] as HTMLElement | undefined; if (!d) continue;
            v.set(...nodes[i].pos); v.y -= nodes[i].r + 0.18; v.project(cam);
            const on = v.z < 1 && Math.abs(v.x) < 1.1 && Math.abs(v.y) < 1.1;
            d.style.opacity = on ? '1' : '0';
            d.style.transform = `translate(-50%, 0) translate(${((v.x + 1) / 2) * w}px, ${((1 - v.y) / 2) * h}px)`;
          }
        }
      };
      raf = requestAnimationFrame(frame);
      cleanup = () => { ro.disconnect(); el.removeEventListener('pointerdown', down); removeEventListener('pointermove', move); removeEventListener('pointerup', upH); el.removeEventListener('wheel', wheel); bin.forEach((d) => d.dispose()); renderer.dispose(); renderer.domElement.remove(); api.current = null; };
    })();
    return () => { dead = true; cancelAnimationFrame(raf); cleanup(); };
    // the scene is built once; live numbers reach the panel through React
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [full]);

  if (!full) return <div ref={host} className="mindprev" role="img" aria-label="Farwel’s mind as a graph in porcelain: its head in the middle, the models it keeps winding outwards, and the things each one depends on around them." />;

  const threads = node ? edges.filter((e) => e.a === node.id || e.b === node.id).map((e) => ({ verb: e.a === node.id ? e.ab : e.ba, to: nodes.find((n) => n.id === (e.a === node.id ? e.b : e.a))! })) : [];
  return (
    <div className="mind" role="dialog" aria-modal="true" aria-label="Farwel’s mind">
      <div ref={host} className="mindcanvas" />
      <div ref={labelsRef} className="mindlabels" aria-hidden="true">
        {nodes.map((n) => <button key={n.id} tabIndex={-1} className={n.id === sel ? 'on' : ''} onClick={() => pick(n.id)}>{n.label}</button>)}
      </div>
      <div className="mindhead">
        <b>Farwel’s mind</b>
        {!node && <span>Drag to turn it, zoom in, and pick any part to see what it is.</span>}
      </div>
      <button className="mindclose" onClick={onClose}>Close</button>
      {node && (
        <aside className="mindpanel" key={node.id}>
          <small>{node.kicker}</small>
          <h3>{node.label}</h3>
          <p>{node.lede}</p>
          {node.quote && <p className="q">{node.quote}</p>}
          {node.rows && <dl>{node.rows.map(([k, val]) => <div key={k}><dt>{k}</dt><dd>{val}</dd></div>)}</dl>}
          {node.href && <a className="go" href={node.href[0]} target={node.href[0].startsWith('http') ? '_blank' : undefined} rel="noreferrer" onClick={() => { if (!node.href![0].startsWith("http")) onClose?.(); }}>{node.href[1]}</a>}
          {threads.length > 0 && <><b className="th">Follow a thread</b>{threads.map((t) => <span key={t.to.id} className="thread">{t.verb} <button onClick={() => pick(t.to.id)}>{t.to.label}</button></span>)}</>}
        </aside>
      )}
      <div className="mindfoot">
        <div className="zoom">
          <button aria-label="Zoom in" onClick={() => api.current?.zoom(0.8)}>+</button>
          <button aria-label="Zoom out" onClick={() => api.current?.zoom(1.25)}>−</button>
          {node && <button onClick={() => pick(null)}>See all of it</button>}
        </div>
        {!node && <div className="key"><span><i className="g" />Sealed onchain</span><span><i className="w" />Here today</span><span><i className="n" />Still to come</span></div>}
      </div>
    </div>
  );
}
