// The porcelain figure again, this time standing: same turned limbs, seams and hollow face as the one on the
// front page, but jointed at hip, knee, shoulder and elbow so it can walk and hold a pose.
import type { Stage } from './stage';
import { buildHead } from './head';
import { sweep, foot } from './body';

export function buildFigure(s: Stage) {
  const { T, mesh } = s;
  // cream porcelain, a little matt, so light falls off across each limb instead of glaring
  const cream = { roughness: 0.52, clearcoat: 0.28, clearcoatRoughness: 0.4, envMapIntensity: 0.38 };
  const white = s.mat(0xeadfc6, cream);
  const dark = s.keep(new T.MeshStandardMaterial({ color: 0x07090f, roughness: 0.7 }));
  const turned = (prof: number[][]) => mesh(new T.LatheGeometry(new T.SplineCurve(prof.map(([r, y]) => new T.Vector2(r, y))).getPoints(48), 56), white);
  const ball = (r: number, m: import('three').Material = white) => mesh(new T.SphereGeometry(r, 40, 30), m);
  const seam = (r: number) => { const o = mesh(new T.TorusGeometry(r, 0.0035, 6, 32), dark); o.rotation.x = Math.PI / 2; return o; };
  const G = (parent: InstanceType<typeof T.Object3D>, x = 0, y = 0, z = 0) => { const g = new T.Group(); g.position.set(x, y, z); parent.add(g); return g; };

  const root = new T.Group();
  const pelvis = G(root, 0, 0.97, 0);
  const hips = ball(1); hips.scale.set(0.142, 0.112, 0.112); pelvis.add(hips);
  const torso = G(pelvis);
  const chest = turned([[0, -0.03], [0.098, 0], [0.088, 0.1], [0.072, 0.22], [0.098, 0.36], [0.128, 0.47], [0.112, 0.545], [0.074, 0.59], [0.04, 0.607], [0, 0.61]]); chest.scale.z = 0.76; torso.add(chest);
  const waist = seam(0.0725); waist.position.y = 0.22; waist.scale.y = 0.76; torso.add(waist);
  // neck: a turned column that flares into the shoulders and under the skull, leaning forward a little
  const yoke = ball(1); yoke.scale.set(0.09, 0.03, 0.06); yoke.position.set(0, 0.578, 0); torso.add(yoke);
  const neck = turned([[0, -0.03], [0.085, -0.02], [0.062, 0.02], [0.046, 0.07], [0.042, 0.12], [0.046, 0.17], [0.05, 0.2], [0, 0.21]]); neck.scale.z = 0.92; neck.position.set(0, 0.59, 0); neck.rotation.x = 0.2; torso.add(neck);
  const head = G(torso, 0, 0.86, 0.045); head.rotation.x = 0.04;
  const paint = s.mat(0xeadfc6, { ...cream, vertexColors: true });
  head.add(buildHead(T, (g, m) => mesh(g, m === 'paint' ? paint : s.gold)));

  // limbs: each piece ends at the radius the next one starts with, so a joint reads as one soft swelling
  // with a hairline round it, not as a ball between two sticks
  const cap = (r: number, len: number) => mesh(new T.CapsuleGeometry(r, len, 10, 24), white);
  const arm = (side: number) => {
    const sh = G(torso, side * 0.162, 0.505, 0); sh.add(ball(0.05));
    sh.add(turned([[0, -0.31], [0.031, -0.3], [0.033, -0.24], [0.041, -0.1], [0.049, -0.02], [0.05, 0]]));
    const el = G(sh, 0, -0.31, 0); el.add(ball(0.0325)); el.add(seam(0.0318));
    el.add(turned([[0, -0.285], [0.02, -0.28], [0.022, -0.24], [0.031, -0.1], [0.0335, -0.03], [0.032, 0]]));
    // a long, slim hand: a flat palm that tapers, fingers held together and barely curled, a thumb along the side
    const hand = G(el, 0, -0.285, 0); hand.add(ball(0.021));
    const palm = cap(0.019, 0.062); palm.scale.set(0.5, 1, 1.05); palm.position.y = -0.048; hand.add(palm);
    const fingers = G(hand, 0, -0.092, 0); fingers.rotation.x = -0.22;
    const fg = cap(0.0155, 0.06); fg.scale.set(0.44, 1, 1.02); fg.position.y = -0.038; fingers.add(fg);
    const tip = G(fingers, 0, -0.078, 0); tip.rotation.x = -0.3; const tp = cap(0.012, 0.026); tp.scale.set(0.42, 1, 1.02); tp.position.y = -0.018; tip.add(tp);
    const thumb = cap(0.0085, 0.04); thumb.scale.x = 0.7; thumb.position.set(0, -0.052, 0.024); thumb.rotation.x = -0.42; hand.add(thumb);
    return { sh, el, hand };
  };
  const leg = (side: number) => {
    const hip = G(pelvis, side * 0.078, -0.02, 0); hip.add(ball(0.08));
    hip.add(turned([[0, -0.475], [0.045, -0.47], [0.047, -0.42], [0.063, -0.27], [0.079, -0.1], [0.08, 0]]));
    const knee = G(hip, 0, -0.475, 0); knee.add(ball(0.0475)); knee.add(seam(0.0465));
    knee.add(turned([[0, -0.455], [0.023, -0.45], [0.025, -0.4], [0.037, -0.3], [0.052, -0.17], [0.05, -0.07], [0.047, 0]]));
    const ankle = ball(0.025); ankle.position.y = -0.448; knee.add(ankle);
    const foot = ball(0.058); foot.scale.set(0.56, 0.4, 2.15); foot.position.set(0, -0.462, 0.068); knee.add(foot);
    return { hip, knee };
  };
  const L = { ...arm(-1), ...leg(-1) }, R = { ...arm(1), ...leg(1) };

  return {
    root, pelvis, torso, head, L, R,
    // w: how much of the walk shows (0 standing, 1 full stride); ph: where in the stride
    walk(ph: number, w: number) {
      for (const [j, o] of [[L, 0], [R, Math.PI]] as const) {
        j.hip.rotation.x = -Math.sin(ph + o) * 0.52 * w;
        j.knee.rotation.x = (0.08 + Math.max(0, Math.cos(ph + o)) * 0.78) * w;
        j.sh.rotation.x = Math.sin(ph + o) * 0.5 * w; j.sh.rotation.z = (j === L ? -1 : 1) * 0.1;
        j.el.rotation.x = -(0.22 + 0.2 * w);
      }
      pelvis.position.y = 0.97 - 0.012 * w + Math.cos(ph * 2) * 0.014 * w;
      torso.rotation.x = 0.06 * w;
    },
  };
}

// The same figure as on the front page, poured the same way, caught mid-stride: one foot landing, the other
// pushing off, arms swinging against the legs. It faces +z; turn the root to show it in profile.
export function buildStrider(s: Stage) {
  const { T, mesh } = s;
  const body = s.mat(0xeadfc6, { roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.08, envMapIntensity: 0.5 });
  const paint = s.mat(0xeadfc6, { roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.08, envMapIntensity: 0.5, vertexColors: true });
  const cut = s.keep(new T.MeshStandardMaterial({ color: 0x0b0d14, roughness: 0.7, side: T.DoubleSide }));
  const root = new T.Group();
  const tube = (pts: number[][], radii: (number | [number, number])[], cuts: number[], n0: number[]) => {
    const fat = radii.map((r) => (typeof r === 'number' ? r * 1.2 : [r[0] * 1.2, r[1] * 1.2])) as (number | [number, number])[];
    for (const pc of sweep(T, pts, fat, { cuts, n0, gap: 0.0022 })) { const a = mesh(pc.geo, body), b = mesh(pc.cap, cut); a.position.copy(pc.at); b.position.copy(pc.at); root.add(a, b); }
  };
  // a man mid-stride, built like a body: wide thighs set into the pelvis, a narrow knee, a calf that swells
  // behind the shin and thins to the ankle, and a real foot (heel, instep, ball) with no toes.
  const LEG = [0.088, 0.085, 0.07, 0.053, 0.063, 0.054, 0.038, 0.033, 0.036] as (number | [number, number])[];
  const ARM = [0.062, 0.068, 0.063, 0.05, 0.04, 0.043, 0.034, 0.024, [0.012, 0.031], [0.005, 0.012]] as (number | [number, number])[];
  const shoe = (x: number, y: number, z: number, pitch: number) => { const f = mesh(foot(T, 0.31), body); f.position.set(x, y, z); f.rotation.x = pitch; f.scale.x = 1.1; root.add(f); };
  // front leg reaching, heel about to land; back leg pushing off the ball of its foot
  tube([[0.082, 1.0, 0], [0.086, 0.84, 0.1], [0.084, 0.68, 0.185], [0.08, 0.53, 0.235], [0.078, 0.42, 0.206], [0.077, 0.3, 0.224], [0.076, 0.19, 0.262], [0.075, 0.115, 0.288], [0.075, 0.065, 0.3]], LEG, [3], [1, 0, 0]);
  shoe(0.075, 0.034, 0.3, -0.24);
  tube([[-0.082, 1.0, 0], [-0.086, 0.84, -0.03], [-0.084, 0.68, -0.075], [-0.08, 0.53, -0.125], [-0.078, 0.44, -0.214], [-0.077, 0.35, -0.272], [-0.076, 0.26, -0.3], [-0.075, 0.185, -0.318], [-0.075, 0.135, -0.345]], LEG, [3], [1, 0, 0]);
  shoe(-0.075, 0.1, -0.4, 0.6);
  // the spine is an S: a full pelvis set back, the small of the back hollow, the chest carried forward, then the
  // shoulders slope into a slim neck
  tube([[0, 0.86, -0.005], [0, 0.97, -0.02], [0, 1.06, -0.012], [0, 1.16, 0.004], [0, 1.3, 0.04], [0, 1.44, 0.062], [0, 1.54, 0.056], [0, 1.6, 0.058], [0, 1.66, 0.07], [0, 1.72, 0.088], [0, 1.79, 0.108]], [[0.062, 0.09], [0.1, 0.136], [0.092, 0.118], [0.072, 0.092], [0.09, 0.118], [0.104, 0.147], [0.088, 0.13], [0.066, 0.094], [0.043, 0.048], [0.038, 0.04], [0.037, 0.039]], [3], [0, 0, 1]);
  // arms swing against the legs, elbows bent; forearm, wrist and hand are one piece
  tube([[0, 1.535, 0.05], [-0.085, 1.535, 0.05], [-0.16, 1.47, 0.055], [-0.185, 1.34, 0.085], [-0.19, 1.21, 0.14], [-0.19, 1.13, 0.235], [-0.188, 1.07, 0.33], [-0.186, 1.03, 0.41], [-0.184, 1.005, 0.47], [-0.182, 0.985, 0.545]], ARM, [4], [1, 0, 0]);
  tube([[0, 1.535, 0.05], [0.085, 1.535, 0.05], [0.16, 1.47, 0.045], [0.185, 1.34, -0.01], [0.19, 1.2, -0.075], [0.19, 1.1, -0.15], [0.19, 1.0, -0.2], [0.19, 0.925, -0.215], [0.19, 0.87, -0.215], [0.19, 0.8, -0.2]], ARM, [4], [1, 0, 0]);
  const head = buildHead(T, (g, m) => mesh(g, m === 'paint' ? paint : s.gold)); head.scale.setScalar(1.1); head.position.set(0, 1.92, 0.15); head.rotation.x = 0.05; root.add(head);
  return { root };
}
