'use client';
import { buildHead } from '@/lib/head';
import { sweep, foot } from '@/lib/body';
// The hero figure: a smooth white mannequin lying in parts around a faint ember.
// As pieces of the model are checked, the parts lift, turn and lock together, feet first,
// until it stands, lights up and looks at you.
import { useEffect, useRef } from 'react';
import { useFarwel, progress } from '@/lib/store';

export default function Well({ height = 380 }: { height?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const target = useRef(0);
  const s = useFarwel();
  target.current = progress(s);

  useEffect(() => {
    const host = ref.current;
    if (!host) return;
    let dead = false, raf = 0, cleanup = () => {};
    (async () => {
      const T = await import('three');
      const { RoomEnvironment } = await import('three/examples/jsm/environments/RoomEnvironment.js');
            if (dead) return;
      const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
      const renderer = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
      renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = T.PCFSoftShadowMap;
      renderer.toneMapping = T.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.0;
      host.appendChild(renderer.domElement);
      const scene = new T.Scene();
      const cam = new T.PerspectiveCamera(30, 1, 0.1, 60);
      const LOOK = new T.Vector3(0.3, 1.55, 0);
      cam.position.set(0.3, 2.2, 8.4);
      cam.lookAt(LOOK);

      scene.add(new T.HemisphereLight(0xfff0dc, 0x10131f, 0.22));
      const key = new T.DirectionalLight(0xfff0dc, 3.5);
      key.position.set(-6, 7.5, 3.6);
      key.castShadow = true;
      key.shadow.mapSize.set(2048, 2048);
      key.shadow.camera.left = -6; key.shadow.camera.right = 6; key.shadow.camera.top = 6; key.shadow.camera.bottom = -4;
      key.shadow.radius = 5; key.shadow.bias = -0.0003; key.shadow.normalBias = 0.022;
      scene.add(key);
      const rim = new T.DirectionalLight(0x9fb0ff, 1.3);
      rim.position.set(5, 4, -6);
      scene.add(rim);
      const ember = new T.PointLight(0xffb35a, 0, 7, 1.6);
      ember.position.set(0, 2.7, 1.1);
      scene.add(ember);

      const floor = new T.Mesh(new T.PlaneGeometry(30, 30), new T.ShadowMaterial({ opacity: 0.45 }));
      floor.rotation.x = -Math.PI / 2;
      floor.receiveShadow = true;
      scene.add(floor);

      const gc = document.createElement('canvas');
      gc.width = gc.height = 256;
      const g2 = gc.getContext('2d')!;
      const gr = g2.createRadialGradient(128, 128, 0, 128, 128, 128);
      gr.addColorStop(0, 'rgba(255,196,110,1)'); gr.addColorStop(0.25, 'rgba(255,160,60,.5)');
      gr.addColorStop(0.6, 'rgba(255,140,40,.1)'); gr.addColorStop(1, 'rgba(255,140,40,0)');
      g2.fillStyle = gr; g2.fillRect(0, 0, 256, 256);
      const glowTex = new T.CanvasTexture(gc);
      const glow = new T.Mesh(new T.PlaneGeometry(5, 5), new T.MeshBasicMaterial({ map: glowTex, transparent: true, blending: T.AdditiveBlending, depthWrite: false, opacity: 0.2 }));
      glow.rotation.x = -Math.PI / 2; glow.position.set(0.1, 0.012, 0.75); glow.scale.setScalar(0.6);

      const pm = new T.PMREMGenerator(renderer);
      const env = pm.fromScene(new RoomEnvironment(), 0.04).texture;
      const white = new T.MeshPhysicalMaterial({ color: 0xeadfc6, roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.08, envMap: env, envMapIntensity: 0.5 });
                  const disposables: { dispose(): void }[] = [white, env, pm, glowTex];

      const group = new T.Group();
      scene.add(group);
      type Obj = InstanceType<typeof T.Object3D>;
      type Part = { o: Obj; hp: InstanceType<typeof T.Vector3>; hq: InstanceType<typeof T.Quaternion>; sp: InstanceType<typeof T.Vector3>; sq: InstanceType<typeof T.Quaternion>; a: number; began: number; lie: number };
      const parts: Part[] = [];
      let seed = 23;
      const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
      const mesh = (g: ConstructorParameters<typeof T.Mesh>[0] & { dispose(): void }, m: InstanceType<typeof T.Material>) => {
        disposables.push(g);
        const x = new T.Mesh(g, m); x.castShadow = true; x.receiveShadow = true; return x;
      };
      const ball = (r: number, m: InstanceType<typeof T.Material> = white) => mesh(new T.SphereGeometry(r, 48, 36), m);
      // lie = how high the part rests when it lies on the floor
      const add = (o: Obj, x: number, y: number, z: number, lie: number, rz = 0, home?: InstanceType<typeof T.Quaternion>) => {
        const hp = new T.Vector3(x, y, z);
        const hq = home ?? new T.Quaternion().setFromEuler(new T.Euler(0, 0, rz));
        // before it is built the figure is a mess on the floor, thrown about in depth: some pieces far behind,
        // some close to the lens, some out to the sides, none where the figure will sit
        let sp = new T.Vector3();
        for (let tries = 0; tries < 120; tries++) {
          const z = -6.5 + Math.pow(rnd(), 0.75) * 8.9, reach = 0.3 * (8.4 - z) + 0.3;
          const x = 0.3 + (rnd() * 2 - 1) * reach;
          sp = new T.Vector3(x, lie + (rnd() < 0.3 ? rnd() * 0.12 : 0), z);
          if (Math.hypot(x, z * 0.8) > 0.95 && parts.every((p) => p.sp.distanceTo(sp) > 0.6)) break;
        }
        // most lie flat at any heading, some are tipped up against nothing, as if dropped
        const tip = rnd() < 0.35 ? (rnd() - 0.5) * 1.5 : (rnd() - 0.5) * 0.3;
        if (Math.abs(tip) > 0.3) sp.y += Math.abs(tip) * 0.14;
        const sq = new T.Quaternion().setFromEuler(new T.Euler(Math.PI / 2 + tip, rnd() * 6.28, (rnd() - 0.5) * 0.9));
        o.position.copy(sp); o.quaternion.copy(sq);
        group.add(o);
        parts.push({ o, hp, hq, sp, sq, a: 0, began: -1, lie });
      };

      // a sculpted porcelain figure, seated in the air: every limb is turned on a lathe from its own profile,
      // with a hairline seam where two pieces meet, a hollow face and a cupped hand with fingers
      const UP = new T.Vector3(0, 1, 0);
      const dark = new T.MeshStandardMaterial({ color: 0x0b0d14, roughness: 0.6 });
      disposables.push(dark);
      const P = (x: number, y: number, z: number) => new T.Vector3(x, y, z);
      type V3 = InstanceType<typeof T.Vector3>;
      const turned = (prof: [number, number][], len: number, y0 = -len / 2) => {
        const c = new T.SplineCurve(prof.map(([t, r]) => new T.Vector2(r, y0 + t * len)));
        return mesh(new T.LatheGeometry(c.getPoints(56), 72), white);
      };
      const seam = (r: number, y: number, flat = 1) => {
        const s = mesh(new T.TorusGeometry(r, 0.0065, 8, 40), dark);
        s.rotation.x = Math.PI / 2; s.position.y = y; s.scale.y = flat; s.castShadow = false; return s;
      };
      const limb = (a: V3, b: V3, prof: [number, number][]) => {
        const len = a.distanceTo(b), g = new T.Group(), r0 = prof[0][1], r1 = prof[prof.length - 1][1];
        g.add(turned(prof, len));
        const sa = ball(r0); sa.position.y = -len / 2; g.add(sa);
        const sb = ball(r1); sb.position.y = len / 2; g.add(sb);
        g.add(seam(r0 * 1.01, -len / 2 + r0 * 0.25));
        const mid = a.clone().add(b).multiplyScalar(0.5);
        add(g, mid.x, mid.y, mid.z, Math.max(...prof.map((p) => p[1])), 0, new T.Quaternion().setFromUnitVectors(UP, b.clone().sub(a).normalize()));
      };
      // the body is poured, not assembled: each limb is one tube swept along a curve, swelling and thinning as it
      // goes, and cut across where a joint would be. Every piece between two cuts is a part of the pile.
      const capM = new T.MeshStandardMaterial({ color: 0x0b0d14, roughness: 0.7, side: T.DoubleSide }); disposables.push(capM);
      const tube = (pts: number[][], radii: (number | [number, number])[], cuts: number[], n0?: number[]) => {
        for (const pc of sweep(T, pts, radii, { cuts, n0 })) {
          const g = new T.Group(); g.add(mesh(pc.geo, white));
          const c = mesh(pc.cap, capM); c.castShadow = false; g.add(c);
          add(g, pc.at.x, pc.at.y, pc.at.z, pc.r);
        }
      };
      const palm = P(1.07, 2.13, 0.66);
      // legs first: the left hangs with the knee forward, the right is crossed over it. A thigh, a shin like the
      // shaft of a boot, and a foot of its own: full at the heel, drawn out to a point
      tube([[-0.16, 1.5, -0.02], [-0.21, 1.5, 0.45], [-0.23, 1.42, 0.88], [-0.23, 1.12, 0.985], [-0.23, 0.86, 0.975], [-0.23, 0.66, 1.0], [-0.23, 0.5, 1.05]], [0.2, 0.19, 0.135, 0.156, 0.108, 0.078, 0.07], [2], [1, 0, 0]);
      // feet shaped like feet: heel, instep, ball, no toes
      const shoe = (o: number[], ax: number[], ay: number[], az: number[]) => {
        const fg = foot(T, 0.54); fg.scale(1.02, 1, 1);
        fg.applyMatrix4(new T.Matrix4().makeBasis(new T.Vector3(...ax).normalize(), new T.Vector3(...ay).normalize(), new T.Vector3(...az).normalize()).setPosition(o[0], o[1], o[2]));
        fg.computeBoundingSphere(); const c = fg.boundingSphere!.center.clone(), rr = fg.boundingSphere!.radius; fg.translate(-c.x, -c.y, -c.z);
        const g = new T.Group(); g.add(mesh(fg, white)); add(g, c.x, c.y, c.z, rr * 0.6);
      };
      shoe([-0.23, 0.374, 0.924], [1, 0, 0], [0, 0.73, 0.68], [0, -0.68, 0.73]);
      tube([[0.16, 1.5, -0.02], [0.5, 1.52, 0.26], [0.78, 1.5, 0.56], [0.3, 1.58, 0.73], [-0.02, 1.635, 0.835], [-0.2, 1.665, 0.9], [-0.3, 1.68, 0.93]], [0.2, 0.188, 0.135, 0.15, 0.104, 0.076, 0.07], [2], [0, 1, 0]);
      shoe([-0.424, 1.746, 0.896], [-0.3, -0.817, -0.487], [0.922, -0.38, 0.071], [-0.245, -0.427, 0.868]);
      // the trunk: full hips, a narrow waist, a chest that runs up into the neck in one line, no collar
      tube([[0, 1.34, -0.04], [0, 1.52, -0.04], [0, 1.78, -0.07], [0, 2.06, -0.04], [0, 2.3, 0.06], [0, 2.46, 0.19], [-0.02, 2.58, 0.3], [-0.03, 2.72, 0.42]], [[0.18, 0.235], [0.22, 0.272], [0.168, 0.205], [0.228, 0.312], [0.195, 0.272], [0.122, 0.14], [0.088, 0.092], [0.082, 0.085]], [2], [0, 0, 1]);
      // arms: each starts inside the chest and comes out as the slope of the shoulder; one reaches out and ends
      // in an open leaf of a hand, the other folds up to carry the head
      const ARMR = [0.13, 0.14, 0.135, 0.11, 0.095, 0.078, 0.056, [0.03, 0.09], [0.012, 0.03]] as (number | [number, number])[];
      tube([[0.0, 2.38, 0.08], [0.17, 2.38, 0.09], [0.36, 2.28, 0.15], [0.54, 2.1, 0.24], [0.7, 1.95, 0.3], [0.9, 1.96, 0.47], [1.0, 2.04, 0.58], [1.1, 2.07, 0.67], [1.25, 2.17, 0.8]], ARMR, [4], [0, 1, 0]);
      tube([[0.0, 2.38, 0.08], [-0.17, 2.38, 0.09], [-0.35, 2.27, 0.2], [-0.46, 2.12, 0.38], [-0.49, 2.03, 0.54], [-0.4, 2.26, 0.66], [-0.31, 2.48, 0.66], [-0.23, 2.61, 0.66], [-0.15, 2.71, 0.69]], ARMR, [4], [0, 0, 1]);
      // the head: a porcelain shell with a hollow where the face would be
      const head = new T.Group();
      const goldM = new T.MeshStandardMaterial({ color: 0xd6a544, roughness: 0.5, metalness: 0.15 }); disposables.push(goldM);
      const paint = white.clone(); paint.vertexColors = true; disposables.push(paint);
      head.add(buildHead(T, (g, m) => mesh(g, m === 'paint' ? paint : goldM), 0.27));
      add(head, -0.04, 2.85, 0.47, 0.24, 0, new T.Quaternion().setFromEuler(new T.Euler(0.26, 0.42, 0.27)));
      const headPart = parts[parts.length - 1];

      // the key is the mark itself: flat, golden, always facing you, its outlines glowing a little
      const kc = document.createElement('canvas');
      kc.width = kc.height = 512;
      const kTex = new T.CanvasTexture(kc);
      kTex.colorSpace = T.SRGBColorSpace;
      const kmat = new T.SpriteMaterial({ map: kTex, transparent: true, depthWrite: false, toneMapped: false });
      const feather = new T.Sprite(kmat);
      feather.scale.setScalar(0.62);
      scene.add(feather);
      disposables.push(kmat, kTex);
      fetch('/mark.svg').then((r) => r.text()).then((txt) => {
        if (dead) return;
        const img = new Image();
        img.onload = () => {
          const c = kc.getContext('2d')!;
          c.clearRect(0, 0, 512, 512);
          c.shadowColor = 'rgba(226, 168, 72, 0.7)'; c.shadowBlur = 26;
          c.drawImage(img, 56, 56, 400, 400);
          c.shadowBlur = 0;
          c.drawImage(img, 56, 56, 400, 400);
          kTex.needsUpdate = true;
        };
        img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(txt.replace(/#f6f4ee/g, '#d6a544').replace('<svg ', '<svg width="400" height="400" '));
      }).catch(() => {});
      const fFloor = new T.Vector3(0.1, 0.12, 0.75), fHand = new T.Vector3();
      let fa = 0;
      const MN = 40;
      const mp = new Float32Array(MN * 3), ms = new Float32Array(MN);
      for (let i = 0; i < MN; i++) ms[i] = rnd();
      const mg = new T.BufferGeometry();
      mg.setAttribute('position', new T.BufferAttribute(mp, 3));
      const motes = new T.Points(mg, new T.PointsMaterial({ color: 0xffc77a, size: 0.045, transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false }));
      disposables.push(mg, motes.material as InstanceType<typeof T.PointsMaterial>);

      const resize = () => {
        const w = host.clientWidth, h = host.clientHeight;
        renderer.setSize(w, h, false);
        renderer.domElement.style.width = w + 'px'; renderer.domElement.style.height = h + 'px';
        cam.aspect = w / h;
        cam.fov = Math.min(58, Math.max(30, (30 * 2) / (w / h)));
        cam.updateProjectionMatrix();
      };
      resize();
      const ro = new ResizeObserver(resize);
      ro.observe(host);
      let visible = true;
      const io = new IntersectionObserver((e) => { visible = e[0].isIntersecting; });
      io.observe(host);
      const px = 0, py = 0; // the figure does not follow the pointer

      const ease = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
      const v = new T.Vector3(), q = new T.Quaternion(), look = new T.Quaternion(), eul = new T.Euler();
      let last = performance.now(), lastStart = -1, glowAmt = 0, time = 0, hx = 0, hy = 0;
      const N = parts.length;
      const frame = (now: number) => {
        raf = requestAnimationFrame(frame);
        if (!visible) { last = now; return; }
        const dt = Math.min(0.05, (now - last) / 1000); last = now; time += dt;
        const want = Math.round(target.current * N);
        let standing = 0;
        for (let i = 0; i < N; i++) {
          const p = parts[i];
          if (reduce) p.a = i < want ? 1 : 0;
          else if (i < want) {
            if (p.began < 0 && time - lastStart > 0.045) { p.began = time; lastStart = time; }
            if (p.began >= 0) p.a = Math.min(1, p.a + dt / 0.7);
          } else { p.began = -1; p.a = Math.max(0, p.a - dt / 0.6); }
          const e = ease(p.a);
          v.lerpVectors(p.sp, p.hp, e);
          v.y += Math.sin(Math.PI * e) * 0.7;
          p.o.position.copy(v);
          q.slerpQuaternions(p.sq, p.hq, e);
          p.o.quaternion.copy(q);
          if (p.a >= 1) standing++;
        }
        const full = standing / N;
        glowAmt += (full - glowAmt) * Math.min(1, dt * 6);
        const awake = Math.max(0, (glowAmt - 0.9) * 10);
        const breathe = 1 + Math.sin(time * 1.4) * 0.1;
        // once it stands, the head follows the pointer
        hx += (px * 0.35 * awake - hx) * Math.min(1, dt * 4);
        hy += (py * 0.15 * awake - hy) * Math.min(1, dt * 4);
        if (headPart.a >= 1) { look.setFromEuler(eul.set(hy, hx, 0)); headPart.o.quaternion.multiply(look); }
        // the feather waits on the floor, then rises to float just above the open palm
        fa = reduce ? (full >= 1 ? 1 : 0) : Math.max(0, Math.min(1, fa + (full >= 1 ? dt / 1.1 : -dt / 0.4)));
        const fe = ease(fa);
        fHand.copy(palm); fHand.x += 0.035; fHand.z += 0.028; fHand.applyAxisAngle(UP, group.rotation.y); fHand.y += group.position.y + 0.4 + Math.sin(time * 1.7) * 0.035;
        // it is not part of the pile: it appears over the palm once the figure is whole,
        // fading in while it grows a little past its size and settles
        const pop = fe < 1 ? 1 + 2.2 * Math.pow(fe - 1, 3) + 1.2 * Math.pow(fe - 1, 2) : 1;
        feather.position.copy(fHand); feather.position.y -= (1 - fe) * 0.14;
        feather.scale.setScalar(0.62 * (0.55 + 0.45 * pop));
        kmat.opacity = Math.min(1, fa * 1.6);
        feather.visible = fa > 0.001;
        group.rotation.y = 0.42 + px * 0.25;
        group.position.y = awake * (0.1 + (reduce ? 0 : Math.sin(time * 1.1) * 0.03));
        cam.position.y = 2.2 - py * 0.4;
        cam.lookAt(LOOK);
        for (let i = 0; i < MN; i++) {
          const ph = (ms[i] + time * (0.04 + (i % 5) * 0.01)) % 1;
          const rr = 0.7 + ((i * 37) % 60) / 70;
          const aa = i * 2.4 + time * 0.25;
          mp[i * 3] = Math.cos(aa) * rr; mp[i * 3 + 1] = 0.1 + ph * 3.8; mp[i * 3 + 2] = Math.sin(aa) * rr * 0.6;
        }
        mg.attributes.position.needsUpdate = true;
        renderer.render(scene, cam);
      };
      raf = requestAnimationFrame(frame);
      cleanup = () => {
        ro.disconnect(); io.disconnect();
        disposables.forEach((d) => d.dispose());
        renderer.dispose();
        renderer.domElement.remove();
      };
    })();
    return () => { dead = true; cancelAnimationFrame(raf); cleanup(); };
  }, []);

  return <div ref={ref} className="well" style={{ height }} aria-hidden="true" />;
}
