import * as THREE from 'three';
import { fbm, lumpy, seeded } from './nature';

/** Palms, bushes, grass and trees of the projector, leaf by leaf. */

const UP = new THREE.Vector3(0, 1, 0);
type V = THREE.Vector3;
const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

interface Leaf {
  length: number; width: number;
  /** How far the tip hangs down */
  droop: number;
  /** Height of the edges above the middle rib, in widths; 0 = flat */
  fold?: number;
  rows?: number;
  /** Where it is widest: small = near the stalk */
  belly?: number;
  colors: [string, string];
  /** Movement in the wind at the stalk and at the tip */
  sway: [number, number];
}

/** Collects leaves into one shape */
export class Foliage {
  private pos: number[] = []; private col: number[] = []; private swing: number[] = []; private index: number[] = [];

  /** One leaf from `at` towards `dir`; `side` = across the leaf. Returns the line of its middle rib. */
  leaf(at: V, dir: V, side: V, o: Leaf): V[] {
    const { rows = 3, fold = 0, belly = 0.8 } = o, across = fold ? 3 : 2;
    const [a, b] = o.colors.map((c) => new THREE.Color(c)), p = at.clone(), d = dir.clone().normalize(), s = side.clone().normalize();
    const line = [p.clone()], first = this.pos.length / 3, up = new THREE.Vector3();
    for (let i = 0; i <= rows; i++) {
      const t = i / rows, w = i === rows ? 0.02 : Math.sin(Math.PI * Math.pow(Math.min(1, t * 0.96 + 0.05), belly)) * o.width * 0.5;
      up.crossVectors(s, d).normalize();
      if (up.y < 0) up.negate();
      for (let k = 0; k < across; k++) {
        const x = (k / (across - 1)) * 2 - 1, q = p.clone().addScaledVector(s, x * w).addScaledVector(up, Math.abs(x) * w * fold);
        this.pos.push(q.x, q.y, q.z);
        const c = a.clone().lerp(b, t).multiplyScalar(fold && k === 1 ? 1.25 : 1);
        this.col.push(c.r, c.g, c.b);
        this.swing.push(o.sway[0] + (o.sway[1] - o.sway[0]) * t * t);
        if (i && k) { const n = first + i * across + k; this.index.push(n - across - 1, n - 1, n - across, n - across, n - 1, n); }
      }
      if (i < rows) { p.addScaledVector(d, o.length / rows); d.y -= o.droop / rows; d.normalize(); line.push(p.clone()); }
    }
    return line;
  }

  /** `lawn`: every point is lit from above, like the ground below it */
  build(lawn = false): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute('sway', new THREE.Float32BufferAttribute(this.swing, 1));
    g.setIndex(this.index);
    if (lawn) g.setAttribute('normal', new THREE.Float32BufferAttribute(this.pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
    else g.computeVertexNormals();
    return g;
  }
}

const aim = (yaw: number, pitch: number) => v(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
const beside = (dir: V) => new THREE.Vector3().crossVectors(UP, dir).normalize();

export interface Palm { trunk: THREE.CatmullRomCurve3; wood: THREE.BufferGeometry; crown: THREE.BufferGeometry }

/** A coconut palm: ringed trunk, about 18 fronds with their own leaflets, nuts */
export function createPalm(seed: number): Palm {
  const r = seeded(seed), lean = 0.35 + r() * 0.5;
  const trunk = new THREE.CatmullRomCurve3([v(0, -0.3, 0), v(lean * 0.45, 0.9, 0.05), v(lean * 1.05, 2.5, -0.05), v(lean * 1.2, 4.4, 0.05)]);

  // Trunk: rings of old fronds, thick at the foot
  const rings = 58, around = 10, pos: number[] = [], col: number[] = [], index: number[] = [];
  for (let i = 0; i <= rings; i++) {
    const t = i / rings, p = trunk.getPointAt(t), wide = (0.12 + 0.13 * Math.pow(1 - t, 5)) * (1 + (i % 2) * 0.1);
    for (let k = 0; k <= around; k++) {
      const a = (k / around) * Math.PI * 2, shade = (i % 2 ? 1.1 : 0.62) * (0.8 + 0.4 * fbm(k * 0.7, i * 0.4, 2)) * Math.min(1, 0.45 + t * 3);
      pos.push(p.x + Math.cos(a) * wide, p.y, p.z + Math.sin(a) * wide);
      col.push(0.36 * shade, 0.27 * shade, 0.18 * shade);
      if (i && k) { const n = i * (around + 1) + k; index.push(n - around - 2, n - 1, n - around - 1, n - around - 1, n - 1, n); }
    }
  }
  const wood = new THREE.BufferGeometry();
  wood.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  wood.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  wood.setIndex(index);
  wood.computeVertexNormals();

  const f = new Foliage(), top = trunk.getPointAt(1), fronds = 19;
  for (let i = 0; i < fronds; i++) {
    const t = i / (fronds - 1), yaw = i * 2.4 + r() * 0.35, old = t > 0.88;
    const dir = aim(yaw, 1.15 - t * 1.45 + r() * 0.12), side = beside(dir), long = 1.95 + r() * 0.4 - Math.abs(t - 0.5) * 0.5;
    const tint = old ? ['#7d6a2c', '#a08a45'] : t < 0.3 ? ['#5b8a2a', '#9cbc4b'] : ['#2f6220', '#6b9a35'];
    const rib = f.leaf(top.clone().addScaledVector(dir, 0.06), dir, side, { length: long, width: 0.05, droop: 1.15 + t * 0.55, rows: 9, belly: 0.35, colors: ['#8a8a3c', '#7c9a3a'], sway: [0, 1.6] });
    const line = new THREE.CatmullRomCurve3(rib), pairs = 25;
    for (let k = 0; k < pairs; k++) {
      const u = 0.1 + (k / pairs) * 0.89, p = line.getPointAt(u), along = line.getTangentAt(u);
      const len = long * (0.36 * Math.pow(Math.sin(Math.PI * Math.min(1, u * 0.8 + 0.16)), 0.7) + 0.03);
      for (const s of [-1, 1]) {
        const open = 1.05 - u * 0.55 + r() * 0.12;
        const d = along.clone().multiplyScalar(Math.cos(open)).addScaledVector(side, s * Math.sin(open)).addScaledVector(UP, 0.12 - r() * 0.1);
        f.leaf(p, d, along, { length: len, width: 0.085, droop: 0.75 + r() * 0.5, rows: 3, belly: 0.55, colors: tint as [string, string], sway: [u * u * 1.6, u * u * 1.6 + 0.8] });
      }
    }
  }
  return { trunk, wood, crown: f.build() };
}

export function nuts(at: V): Array<[number, number, number]> {
  return Array.from({ length: 6 }, (_, i) => [at.x + Math.cos(i * 1.05) * 0.17, at.y - 0.16 - (i % 2) * 0.12, at.z + Math.sin(i * 1.05) * 0.17]);
}

/** A tuft of grass; also the rice, which stands straighter */
export function createTuft(blades: number, height: number, spread: number, colors: [string, string], seed: number): THREE.BufferGeometry {
  const f = new Foliage(), r = seeded(seed);
  for (let i = 0; i < blades; i++) {
    const yaw = i * 2.4 + r(), d = aim(yaw, 1.25 - r() * 0.45);
    f.leaf(v(Math.sin(yaw) * spread * r(), -0.02, Math.cos(yaw) * spread * r()), d, beside(d), { length: height * (0.65 + r() * 0.6), width: 0.024, droop: 0.35 + r() * 0.5, rows: 2, belly: 0.5, colors, sway: [0, 0.9] });
  }
  return f.build(true);
}

/** Banana plant: large folded leaves */
export function createBanana(seed: number): THREE.BufferGeometry {
  const f = new Foliage(), r = seeded(seed);
  for (let i = 0; i < 9; i++) {
    const yaw = i * 2.4 + r() * 0.4, d = aim(yaw, 1.3 - i * 0.085);
    f.leaf(v(Math.sin(yaw) * 0.05, 0, Math.cos(yaw) * 0.05), aim(yaw, 1.45), beside(d), { length: 0.75, width: 0.09, droop: 0, rows: 1, belly: 0.4, colors: ['#5d7a33', '#7d9a45'], sway: [0, 0.2] });
    f.leaf(v(Math.sin(yaw) * 0.12, 0.66, Math.cos(yaw) * 0.12), d, beside(d), { length: 1.05 + r() * 0.35, width: 0.4, droop: 1.35, rows: 7, fold: 0.35, belly: 0.75, colors: i % 3 ? ['#3f7a26', '#6ba035'] : ['#5b9130', '#9cc04c'], sway: [0.2, 1.4] });
  }
  return f.build();
}

/** Fern or low palm on the ground */
export function createFern(seed: number): THREE.BufferGeometry {
  const f = new Foliage(), r = seeded(seed);
  for (let i = 0; i < 13; i++) {
    const yaw = i * 2.4 + r() * 0.3, d = aim(yaw, 1.05 - (i / 13) * 0.65), side = beside(d), long = 0.62 + r() * 0.25;
    const line = f.leaf(v(0, 0, 0), d, side, { length: long, width: 0.02, droop: 1.1, rows: 7, belly: 0.4, colors: ['#4c6b25', '#6d9438'], sway: [0, 0.8] });
    for (let k = 1; k < line.length; k++) for (const s of [-1, 1]) {
      const u = k / line.length, along = line[k].clone().sub(line[k - 1]).normalize();
      f.leaf(line[k], along.clone().multiplyScalar(0.6).addScaledVector(side, s), along, { length: 0.27 * Math.sin(Math.PI * (u * 0.8 + 0.15)), width: 0.1, droop: 0.4, rows: 2, belly: 0.7, colors: ['#33681f', '#74a63a'], sway: [u * 0.8, u + 0.2] });
    }
  }
  return f.build();
}

/** A bush of small leaves with flowers on it */
export function createShrub(seed: number, flower: [string, string]): THREE.BufferGeometry {
  const f = new Foliage(), r = seeded(seed);
  for (let i = 0; i < 330; i++) {
    const yaw = i * 2.4, h = r(), out = v(Math.sin(yaw) * Math.sqrt(1 - h * h), h, Math.cos(yaw) * Math.sqrt(1 - h * h)), deep = 0.72 + r() * 0.28;
    const lump = 0.42 * deep * (0.8 + 0.4 * fbm(out.x * 2 + 4, out.z * 2 + h * 3 + 4, 2)), at = v(out.x * lump, out.y * lump * 0.95 + 0.05, out.z * lump);
    const d = out.clone().add(v((r() - 0.5) * 0.9, 0.3 + (r() - 0.5) * 0.6, (r() - 0.5) * 0.9)).normalize(), dark = (0.3 + h * 0.7) * deep;
    const c = (hex: string) => `#${new THREE.Color(hex).multiplyScalar(dark).getHexString()}`;
    f.leaf(at, d, beside(d), { length: 0.17, width: 0.085, droop: 0.5, rows: 2, fold: 0.3, belly: 0.8, colors: [c('#3d7a2a'), c('#7fb045')], sway: [0.3, 0.7] });
    if (i % 17 === 0 && h > 0.15) for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2, s = beside(out), u = new THREE.Vector3().crossVectors(out, s), petal = s.multiplyScalar(Math.cos(a)).addScaledVector(u, Math.sin(a)).addScaledVector(out, 0.5);
      f.leaf(at.clone().addScaledVector(out, 0.13), petal, new THREE.Vector3().crossVectors(petal, out), { length: 0.085, width: 0.075, droop: 0, rows: 2, belly: 0.9, colors: flower, sway: [0.4, 0.4] });
    }
  }
  return f.build();
}

/** The crown of a tree far away */
export function createTreetop(seed: number): THREE.BufferGeometry {
  const g = lumpy(new THREE.IcosahedronGeometry(1, 1), (x, y, z) => (0.72 + 0.6 * fbm(x * 1.7 + seed + 5, z * 1.7 + y * 2.3 + 5, 2)) * (y < -0.3 ? 0.8 : 1));
  const p = g.attributes.position, col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const light = 0.3 + 0.7 * THREE.MathUtils.smoothstep(p.getY(i), -0.6, 0.9);
    col.set([light, light, light], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}
