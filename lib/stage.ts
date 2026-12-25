// A small shared stage for the porcelain objects on the inner pages: one renderer, soft studio light,
// the site's three materials, a loop that sleeps while the canvas is off screen, and one dispose().
export type Stage = Awaited<ReturnType<typeof stage>>;

export async function stage(el: HTMLElement, fov = 30) {
  const T = await import('three');
  const { RoomEnvironment } = await import('three/examples/jsm/environments/RoomEnvironment.js');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const renderer = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.toneMapping = T.ACESFilmicToneMapping;
  el.appendChild(renderer.domElement);
  const scene = new T.Scene();
  const cam = new T.PerspectiveCamera(fov, 1, 0.1, 80);
  scene.add(new T.HemisphereLight(0xe6ebff, 0x141828, 0.9));
  const key = new T.DirectionalLight(0xffffff, 2.3); key.position.set(-5, 8, 7); scene.add(key);
  const rim = new T.DirectionalLight(0x8fa4ff, 1.4); rim.position.set(6, 3, -7); scene.add(rim);
  const pm = new T.PMREMGenerator(renderer);
  const env = pm.fromScene(new RoomEnvironment(), 0.04).texture;
  const bin: { dispose(): void }[] = [env, pm];
  const mat = (color: number, o: object = {}) => { const m = new T.MeshPhysicalMaterial({ color, roughness: 0.32, clearcoat: 0.7, clearcoatRoughness: 0.25, envMap: env, envMapIntensity: 0.6, ...o }); bin.push(m); return m; };
  const white = mat(0xfbf9f4), night = mat(0x141a30, { envMapIntensity: 0.55, roughness: 0.38 }), band = mat(0x2a3358), gold = mat(0xd6a544, { roughness: 0.5, clearcoat: 0.25 });
  const mesh = (g: import('three').BufferGeometry, m: import('three').Material) => { bin.push(g); return new T.Mesh(g, m); };

  // the mark itself as a flat golden sprite with a soft glow, the same key that floats over the figure's palm
  const keySprite = (scale: number) => {
    const c = document.createElement('canvas'); c.width = c.height = 512;
    const tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace;
    const m = new T.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false });
    bin.push(tex, m);
    const s = new T.Sprite(m); s.scale.setScalar(scale);
    fetch('/mark.svg').then((r) => r.text()).then((txt) => {
      const img = new Image();
      img.onload = () => {
        const x = c.getContext('2d')!;
        x.shadowColor = 'rgba(226, 168, 72, 0.7)'; x.shadowBlur = 26; x.drawImage(img, 56, 56, 400, 400);
        x.shadowBlur = 0; x.drawImage(img, 56, 56, 400, 400);
        tex.needsUpdate = true;
      };
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(txt.replace(/#f6f4ee/g, '#d6a544').replace('<svg ', '<svg width="400" height="400" '));
    }).catch(() => {});
    return s;
  };

  let view: import('three').Camera = cam, sized: (w: number, h: number) => void = () => {};
  const resize = () => { const w = el.clientWidth, h = el.clientHeight; if (!w || !h) return; sized(w, h); renderer.setSize(w, h, false); renderer.domElement.style.width = w + 'px'; renderer.domElement.style.height = h + 'px'; cam.aspect = w / h; cam.updateProjectionMatrix(); };
  resize();
  const ro = new ResizeObserver(resize); ro.observe(el);
  let seen = true, raf = 0, last = performance.now(), time = 0, tick: (time: number, dt: number) => void = () => {};
  const io = new IntersectionObserver(([e]) => { seen = e.isIntersecting; }); io.observe(el);
  const loop = (now: number) => {
    raf = requestAnimationFrame(loop);
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (!seen || document.hidden) return;
    time += dt; tick(time, dt); renderer.render(scene, view);
  };
  raf = requestAnimationFrame(loop);
  return {
    T, scene, cam, renderer, key, reduce, mat, mesh, keep<X extends { dispose(): void }>(x: X) { bin.push(x); return x; }, white, night, band, gold, keySprite,
    onFrame(f: (time: number, dt: number) => void) { tick = f; },
    useCamera(c: import('three').Camera) { view = c; },
    onResize(f: (w: number, h: number) => void) { sized = f; f(el.clientWidth, el.clientHeight); },
    shot() { renderer.render(scene, view); return renderer.domElement.toDataURL('image/png'); },
    dispose() { cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); bin.forEach((d) => d.dispose()); renderer.dispose(); renderer.domElement.remove(); },
  };
}
