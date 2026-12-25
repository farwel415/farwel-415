// Limbs poured rather than assembled: one tube swept along a smooth curve, its section swelling and thinning
// as it goes, cut across into pieces where a joint would be. A cut shows as a hairline, not as a ball.
type Three = typeof import('three');
type Rad = number | [number, number];           // round, or [depth along the frame normal, width across]
export type Piece = { geo: import('three').BufferGeometry; cap: import('three').BufferGeometry; at: import('three').Vector3; r: number };

const cr = (v: number[], t: number) => {         // smooth interpolation through the control values
  const n = v.length - 1, x = Math.min(n, Math.max(0, t * n)), i = Math.min(n - 1, Math.floor(x)), u = x - i;
  const p0 = v[Math.max(0, i - 1)], p1 = v[i], p2 = v[i + 1], p3 = v[Math.min(n, i + 2)];
  const r = 0.5 * (2 * p1 + (p2 - p0) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u * u + (3 * p1 - p0 - 3 * p2 + p3) * u * u * u);
  return Math.max(Math.min(p1, p2) * 0.7, r);
};

export function sweep(T: Three, pts: number[][], radii: Rad[], o: { cuts?: number[]; n0?: number[]; gap?: number } = {}): Piece[] {
  const curve = new T.CatmullRomCurve3(pts.map((p) => new T.Vector3(p[0], p[1], p[2])), false, 'centripetal');
  const nP = pts.length - 1, K = 48, F = 400;
  const rn = radii.map((r) => (typeof r === 'number' ? r : r[0])), rb = radii.map((r) => (typeof r === 'number' ? r : r[1]));
  // a frame carried along the curve without twisting
  const frames: import('three').Vector3[] = [];
  let nrm = new T.Vector3(...(o.n0 ?? [0, 0, 1]));
  for (let i = 0; i <= F; i++) {
    const tg = curve.getTangent(i / F);
    nrm = nrm.clone().addScaledVector(tg, -nrm.dot(tg)).normalize();
    frames.push(nrm);
  }
  const len = curve.getLength(), gap = (o.gap ?? 0.004) / len, lip = 0.022 / len;
  const cuts = [0, ...(o.cuts ?? []).map((c) => c / nP), 1];
  const out: Piece[] = [];
  for (let s = 0; s < cuts.length - 1; s++) {
    const cutA = s > 0, cutB = s < cuts.length - 2;
    const t0 = cuts[s] + (cutA ? gap : 0), t1 = cuts[s + 1] - (cutB ? gap : 0);
    const M = Math.max(14, Math.ceil((t1 - t0) * len * 110));
    // a free end closes as a dome instead of a flat disc
    const dome = (t: number) => { let f = 1; for (const [end, free] of [[t0, !cutA], [t1, !cutB]] as [number, boolean][]) { if (!free) continue; const re = Math.max(cr(rn, end), cr(rb, end)), x = Math.abs(t - end) * len; if (x < re) f = Math.min(f, Math.sqrt(Math.max(0.0009, 1 - Math.pow((re - x) / re, 2)))); } return f; };
    const ts: [number, number][] = [];            // [t, scale]
    if (cutA) ts.push([t0, 0.9], [t0 + lip * 0.35, 0.965]);
    for (let i = 0; i <= M; i++) ts.push([t0 + (cutA ? lip : 0) + ((t1 - t0 - (cutA ? lip : 0) - (cutB ? lip : 0)) * i) / M, 1]);
    if (cutB) ts.push([t1 - lip * 0.35, 0.965], [t1, 0.9]);
    const at = curve.getPoint((t0 + t1) / 2), pos: number[] = [], idx: number[] = [], rings: import('three').Vector3[][] = [];
    let rmax = 0;
    for (const [t, sc] of ts) {
      const c = curve.getPoint(t), tg = curve.getTangent(t), N = frames[Math.round(t * F)].clone().addScaledVector(tg, -frames[Math.round(t * F)].dot(tg)).normalize(), B = new T.Vector3().crossVectors(tg, N);
      const dm = dome(t), a = cr(rn, t) * sc * dm, b = cr(rb, t) * sc * dm, ring: import('three').Vector3[] = [];
      rmax = Math.max(rmax, a, b);
      for (let k = 0; k < K; k++) { const th = (k / K) * Math.PI * 2, v = c.clone().addScaledVector(N, Math.cos(th) * a).addScaledVector(B, Math.sin(th) * b).sub(at); ring.push(v); pos.push(v.x, v.y, v.z); }
      rings.push(ring);
    }
    for (let i = 0; i < ts.length - 1; i++) for (let k = 0; k < K; k++) { const a = i * K + k, b = i * K + ((k + 1) % K), c = a + K, d = b + K; idx.push(a, b, c, b, d, c); }
    const cp: number[] = [];
    const fan = (ring: import('three').Vector3[], flip: boolean, into: number[] | null) => {
      const m = ring.reduce((q, v) => q.add(v), new T.Vector3()).multiplyScalar(1 / K);
      if (into) for (let k = 0; k < K; k++) { const a = ring[k], b = ring[(k + 1) % K]; const tri = flip ? [m, b, a] : [m, a, b]; for (const v of tri) into.push(v.x, v.y, v.z); }
      else { const mi = pos.length / 3; pos.push(m.x, m.y, m.z); const base = flip ? 0 : (rings.length - 1) * K; for (let k = 0; k < K; k++) { const a = base + k, b = base + ((k + 1) % K); if (flip) idx.push(mi, b, a); else idx.push(mi, a, b); } }
    };
    fan(rings[0], true, cutA ? cp : null);
    fan(rings[rings.length - 1], false, cutB ? cp : null);
    const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals();
    const cap = new T.BufferGeometry(); cap.setAttribute('position', new T.Float32BufferAttribute(cp.length ? cp : [0, 0, 0, 0, 0, 0, 0, 0, 0], 3)); cap.computeVertexNormals();
    out.push({ geo, cap, at, r: rmax });
  }
  return out;
}

// A human foot without toes: a round heel behind the ankle, the instep sloping down, a wide ball, a flat sole.
// Origin on the sole under the ankle, toes toward +z, L its length. The shin runs into its top at z = 0.
export function foot(T: Three, L: number) {
  const RN = 64, SN = 48, pos: number[] = [], idx: number[] = [];
  const key = (ks: [number, number][], u: number) => { let i = 0; while (i < ks.length - 2 && u > ks[i + 1][0]) i++; const [u0, v0] = ks[i], [u1, v1] = ks[i + 1], t = Math.min(1, Math.max(0, (u - u0) / (u1 - u0))), w = t * t * (3 - 2 * t); return v0 + (v1 - v0) * w; };
  const TOP: [number, number][] = [[0, 0.2], [0.08, 0.37], [0.2, 0.47], [0.3, 0.43], [0.46, 0.3], [0.68, 0.19], [0.86, 0.145], [1, 0.1]];
  const WID: [number, number][] = [[0, 0.1], [0.14, 0.132], [0.4, 0.128], [0.7, 0.175], [0.88, 0.16], [1, 0.12]];
  for (let r = 0; r <= RN; r++) {
    const u = r / RN, e = u < 0.1 ? Math.sqrt(1 - ((0.1 - u) / 0.1) ** 2) : u > 0.86 ? Math.sqrt(Math.max(0, 1 - ((u - 0.86) / 0.14) ** 2)) : 1;
    const top = key(TOP, u) * L, w = key(WID, u) * L * e, c = top / 2, hh = (top / 2) * e, z = (u - 0.19) * L;
    for (let k = 0; k <= SN; k++) {
      const a = (k / SN) * Math.PI * 2, cs = Math.cos(a), sn = Math.sin(a);
      pos.push(w * cs * (1.18 - 0.18 * cs * cs), c + hh * sn * (sn < 0 ? 1.5 - 0.5 * sn * sn : 1.12 - 0.12 * sn * sn), z);
    }
  }
  for (let r = 0; r < RN; r++) for (let k = 0; k < SN; k++) { const i = r * (SN + 1) + k; idx.push(i, i + 1, i + SN + 1, i + 1, i + SN + 2, i + SN + 1); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  // the ring closes on itself: give both ends of the seam one shared normal so no ridge shows along the foot
  const nr = g.attributes.normal;
  for (let r = 0; r <= RN; r++) { const i0 = r * (SN + 1), i1 = i0 + SN, v = new T.Vector3(nr.getX(i0) + nr.getX(i1), nr.getY(i0) + nr.getY(i1), nr.getZ(i0) + nr.getZ(i1)).normalize(); nr.setXYZ(i0, v.x, v.y, v.z); nr.setXYZ(i1, v.x, v.y, v.z); }
  return g;
}
