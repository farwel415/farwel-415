// One head for every figure on the site. It is not a ball: the cranium sweeps back like a helmet, the jaw narrows
// to a chin, and the face is a shallow dark visor band wrapping from temple to temple, pressed into the shell, with nothing
// standing out in front. A small gold stud sits where an ear would be.
type Three = typeof import('three');
type Mk = (g: import('three').BufferGeometry, m: 'paint' | 'gold') => import('three').Object3D;

// 'paint' is the porcelain material with vertexColors on: the visor is painted into the same surface.
export function buildHead(T: Three, mk: Mk, R = 0.15) {
  const g = new T.SphereGeometry(1, 240, 170), p = g.attributes.position, col = new Float32Array(p.count * 3);
  const sm = (v: number, e0: number, e1: number) => { const t = Math.min(1, Math.max(0, (v - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
  for (let i = 0; i < p.count; i++) {
    const x0 = p.getX(i), y0 = p.getY(i), z0 = p.getZ(i);
    let x = x0 * 0.84, y = y0, z = z0;
    // the back of the head is drawn out into a long drop that lifts as it goes
    if (z < 0) { const t = -z; z = -t * (1.18 + 0.62 * t * t); x *= 1 - 0.5 * t * t * t; y = y * (1 - 0.42 * t * t * t) + 0.2 * t * t; }
    else z *= 0.9;
    // jaw and chin
    if (y0 < 0) { const d = -y0, f = 1 - 0.4 * Math.pow(d, 1.6); x *= f; if (z0 > 0) z = z * (1 - 0.08 * d) + 0.1 * d * d; y = y0 * 1.1 + (y - y0); }
    // the face is a keyhole: a round opening over a slot that widens downward, sunk into the shell
    let d = -1;
    if (z0 > 0.15) {
      const dc = 0.31 - Math.hypot(x0, y0 - 0.2), half = 0.1 + 0.15 * (0.2 - y0) / 0.7;
      const ds = Math.min(half - Math.abs(x0), y0 + 0.5, 0.3 - y0);
      d = Math.max(dc, ds);
    }
    const press = 1 - 0.05 * sm(d, -0.05, 0.06); x *= press; z *= press;
    const wv = sm(d, 0.0, 0.03);
    col[i * 3] = 1 - wv * 0.965; col[i * 3 + 1] = 1 - wv * 0.96; col[i * 3 + 2] = 1 - wv * 0.94;
    p.setXYZ(i, x * R, y * R, z * R);
  }
  g.setAttribute('color', new T.BufferAttribute(col, 3));
  g.computeVertexNormals();
  const head = new T.Group();
  head.add(mk(g, 'paint'));
    return head;
}
