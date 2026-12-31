import * as THREE from 'three';
import { Mold, seeded } from './nature';

/** What people built on the island of the projector: temple, gate, lanterns, ship. */

/** A storey with corners that step back twice, like the old temples of Java: foot, wall and cornice */
function storey(m: Mold, half: number, y: number, h: number, notch: number, shade: string) {
  for (const [grow, from, high, dark] of [[0.09, 0, 0.14, 0.7], [0.045, 0.14, 0.08, 0.9], [0, 0.22, 0.56, 0.62], [0.05, 0.78, 0.09, 0.9], [0.11, 0.87, 0.13, 0.95]]) {
    for (let i = 0; i < 3; i++) {
      const w = (half + grow - notch * i) * 2, d = (half + grow - notch * (2 - i)) * 2;
      m.box(w, h * high, d, [0, y + h * (from + high / 2), 0], shade, dark);
    }
  }
}

function stupa(size: number, spire = 1): THREE.BufferGeometry {
  const at = (x: number, y: number) => new THREE.Vector2(x * size, y * size);
  return new THREE.LatheGeometry([
    at(1.12, 0), at(1.12, 0.12), at(0.98, 0.16), at(1.05, 0.26), at(0.98, 0.34), at(0.9, 0.38), at(0.88, 0.7), at(0.78, 1.02), at(0.56, 1.28), at(0.34, 1.4),
    at(0.34, 1.6), at(0.22, 1.62), at(0.17, 1.62 + 0.4 * spire), at(0.05, 1.62 + 0.95 * spire), at(0, 1.62 + spire),
  ], 18);
}

/** A temple after Borobudur: square galleries with niches, round terraces with stupas, the large stupa on top */
export function createCandi(stone: THREE.Material): THREE.Group {
  const group = new THREE.Group(), m = new Mold(), r = seeded(4), greys = ['#d8d4cc', '#c9c7c4', '#e2ddd2'];
  const levels: Array<[number, number, number]> = [[3.0, 0, 0.5], [2.62, 0.5, 0.56], [2.2, 1.06, 0.52], [1.8, 1.58, 0.48]];
  m.box(6.9, 0.16, 6.9, [0, -0.02, 0], '#b9b4aa', 0.7);
  const small = stupa(0.085, 1.2);
  levels.forEach(([half, y, h], i) => {
    storey(m, half, y, h, 0.24, greys[i % 3]);
    // Niches with a figure in them along the wall, small stupas on the edge above
    const n = Math.max(3, Math.round(half * 2.3));
    for (let side = 0; side < 4; side++) {
      const a = (side * Math.PI) / 2, put = (x: number, up: number, z: number): [number, number, number] => [x * Math.cos(a) + z * Math.sin(a), up, -x * Math.sin(a) + z * Math.cos(a)];
      for (let k = 0; k < n; k++) {
        const x = ((k + 0.5) / n - 0.5) * (half - 0.45) * 2;
        if (Math.abs(x) < 0.42) continue;
        const z = half + 0.01, base = y + h;
        m.box(0.3, h * 0.55, 0.07, put(x, y + h * 0.5, z), greys[k % 3], 0.85, [0, a, 0]);
        m.box(0.17, h * 0.4, 0.075, put(x, y + h * 0.46, z + 0.004), '#3a3733', 1, [0, a, 0]);
        m.put(new THREE.SphereGeometry(0.055, 7, 6), put(x, y + h * 0.42, z + 0.03), '#aaa69e', 1, [0, 0, 0], [1, 1.5, 0.7]);
        m.box(0.24, 0.12, 0.13, put(x, base + 0.06, z - 0.05), greys[(k + 1) % 3], 0.8, [0, a, 0]);
        m.put(small, put(x, base + 0.11, z - 0.05), '#cfcac0', 0.7);
      }
    }
  });
  // Stairs in the middle of the four sides, with a gate on each level
  for (let side = 0; side < 4; side++) {
    const a = (side * Math.PI) / 2, put = (x: number, up: number, z: number): [number, number, number] => [x * Math.cos(a) + z * Math.sin(a), up, -x * Math.sin(a) + z * Math.cos(a)];
    const steps = 18, high = 2.06, from = 3.62, to = 1.75;
    for (let k = 0; k < steps; k++) {
      const t = k / steps, z = from + (to - from) * t, y = (high * (k + 1)) / steps;
      m.box(0.46, y, (from - to) / steps + 0.01, put(0, y / 2, z), k % 2 ? '#c4bfb5' : '#d6d1c6', 0.8, [0, a, 0]);
      for (const s of [-0.29, 0.29]) m.box(0.12, y + 0.1, (from - to) / steps + 0.01, put(s, y / 2 + 0.05, z), '#b3aea4', 0.8, [0, a, 0]);
    }
    for (const [half, y, h] of levels.slice(1)) {
      for (const s of [-0.34, 0.34]) m.box(0.16, h + 0.42, 0.24, put(s, y + h / 2 + 0.16, half + 0.06), '#d2cdc3', 0.7, [0, a, 0]);
      m.box(0.94, 0.12, 0.3, put(0, y + h + 0.4, half + 0.06), '#dcd7cc', 1, [0, a, 0]);
      m.box(0.62, 0.12, 0.24, put(0, y + h + 0.52, half + 0.06), '#cbc6bc', 1, [0, a, 0]);
      m.put(small, put(0, y + h + 0.57, half + 0.06), '#d8d3c8', 0.8);
    }
  }
  [[1.62, 2.06, 0.2, 14, 1.42], [1.2, 2.26, 0.2, 10, 1.0]].forEach(([radius, y, h, count, ring]) => {
    m.put(new THREE.CylinderGeometry(radius, radius + 0.04, h, 40), [0, y + h / 2, 0], '#cdc8be', 0.75);
    m.put(new THREE.CylinderGeometry(radius + 0.05, radius + 0.05, 0.05, 40), [0, y + h, 0], '#ddd8cd');
    const bell = stupa(0.155, 0.8);
    for (let i = 0; i < count; i++) {
      const a = ((i + r() * 0.05) / count) * Math.PI * 2;
      m.put(bell, [Math.cos(a) * ring, y + h + 0.02, Math.sin(a) * ring], greys[i % 3], 0.6);
    }
  });
  m.put(stupa(0.62, 1.15), [0, 2.46, 0], '#d9d4c9', 0.65);
  group.add(m.mesh(stone));
  return group;
}

/** The split gate of Bali: red brick with bands of pale stone, the inner sides flat as if cut with a knife */
export function createCandiBentar(brick: THREE.Material, paras: THREE.Material): THREE.Group {
  const gate = new THREE.Group(), red = new Mold(), pale = new Mold();
  const ear = new THREE.ConeGeometry(0.075, 0.26, 4);
  for (const side of [-1, 1]) {
    const inner = side * 0.62;
    let y = 0;
    const layer = (m: Mold, w: number, h: number, d: number, shade = '#ffffff', foot = 0.85) => { m.box(w, h, d, [inner + (side * w) / 2, y + h / 2, 0], shade, foot); y += h; };
    layer(pale, 1.72, 0.14, 1.36, '#cfc8ba', 0.6);
    layer(red, 1.6, 0.26, 1.24);
    layer(pale, 1.66, 0.07, 1.3);
    layer(red, 1.36, 0.62, 1.02, '#ffffff', 0.7);
    for (const z of [-1, 1]) {
      pale.box(0.62, 0.42, 0.05, [inner + side * 0.68, y - 0.31, z * 0.52], '#e5dfd2', 0.8);
      red.box(0.4, 0.24, 0.05, [inner + side * 0.68, y - 0.31, z * 0.535], '#d8d0c8');
    }
    let w = 1.5, d = 1.14;
    for (let i = 0; i < 6; i++) {
      const h = 0.27 - i * 0.018;
      layer(pale, w, 0.06, d);
      layer(red, w - 0.08, 0.05, d - 0.06);
      // Turned-up corners on every step
      for (const z of [-1, 1]) pale.put(ear, [inner + side * (w - 0.1), y + 0.1, z * (d / 2 - 0.1)], '#efe8da', 0.8, [z * 0.28, Math.PI / 4, -side * 0.28]);
      w -= 0.21; d -= 0.145;
      layer(red, w - 0.05, h, d - 0.05, '#ffffff', 0.7);
      if (i < 4) for (const z of [-1, 1]) pale.box(w * 0.34, h * 0.62, 0.04, [inner + side * w * 0.5, y - h / 2, z * (d / 2 - 0.015)], '#e5dfd2');
    }
    layer(pale, 0.26, 0.07, 0.3);
    pale.put(new THREE.ConeGeometry(0.13, 0.5, 4), [inner + side * 0.11, y + 0.24, 0], '#efe8da', 0.8, [0, Math.PI / 4, 0]);
  }
  gate.add(red.mesh(brick), pale.mesh(paras));
  return gate;
}

/** A garden lantern of stone with a warm light in it */
export function createLantern(stone: THREE.Material, glow: THREE.Material): THREE.Group {
  const g = new THREE.Group(), m = new Mold();
  m.box(0.4, 0.1, 0.4, [0, 0.05, 0], '#cfcabf', 0.7).box(0.3, 0.08, 0.3, [0, 0.14, 0]).box(0.15, 0.56, 0.15, [0, 0.45, 0], '#d8d2c6', 0.8).box(0.3, 0.07, 0.3, [0, 0.76, 0]).box(0.36, 0.05, 0.36, [0, 0.82, 0]);
  for (const x of [-0.12, 0.12]) for (const z of [-0.12, 0.12]) m.box(0.05, 0.24, 0.05, [x, 0.96, z]);
  m.box(0.46, 0.05, 0.46, [0, 1.1, 0]);
  m.put(new THREE.ConeGeometry(0.32, 0.2, 4), [0, 1.22, 0], '#d8d2c6', 0.8, [0, Math.PI / 4, 0]).put(new THREE.SphereGeometry(0.06, 8, 6), [0, 1.35, 0]);
  const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.22, 0.2), glow);
  lamp.position.y = 0.96;
  g.add(m.mesh(stone), lamp);
  return g;
}

/** A sail with belly: corners counter-clockwise */
function sail(corners: Array<[number, number]>, belly: number): THREE.BufferGeometry {
  const n = 8, g = new THREE.PlaneGeometry(1, 1, n, n), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) + 0.5, w = p.getY(i) + 0.5, [a, b, c, d] = corners;
    const at = (k: 0 | 1) => (a[k] * (1 - u) + b[k] * u) * (1 - w) + (d[k] * (1 - u) + c[k] * u) * w;
    p.setXYZ(i, belly * Math.sin(Math.PI * u) * Math.sin(Math.PI * (0.15 + w * 0.7)), at(1), at(0));
  }
  g.computeVertexNormals();
  return g;
}

/** A phinisi from Sulawesi: curved hull, two masts, seven sails. The bow is at +z, the water at y = 0. */
export function createPhinisi(): THREE.Group {
  const boat = new THREE.Group(), rows = 26, half = 7, pos: number[] = [], col: number[] = [], index: number[] = [];
  const color = new THREE.Color();
  const line = (t: number) => {
    const e = Math.abs(t * 2 - 1);
    return { z: -2.1 + 4.5 * t, wide: 0.62 * Math.pow(Math.sin(Math.PI * Math.min(1, t * 0.88 + 0.12)), 0.55), keel: -0.34 + 0.75 * Math.pow(e, 4), deck: 0.42 + (t > 0.5 ? 0.5 : 0.3) * e * e };
  };
  for (let i = 0; i <= rows; i++) {
    const { z, wide, keel, deck } = line(i / rows);
    for (let k = -half; k <= half; k++) {
      const a = Math.abs(k) / half, y = keel + (deck - keel) * Math.pow(a, 1.9);
      pos.push(Math.sign(k) * wide * Math.pow(a, 0.62), y, z);
      color.set(a > 0.9 ? '#f3ead6' : a > 0.78 ? '#7c3f1d' : y < 0.06 ? '#3b2415' : (k & 1) ? '#8a4b24' : '#6f3a1b');
      col.push(color.r, color.g, color.b);
      if (i && k > -half) { const w = half * 2 + 1, n = i * w + k + half; index.push(n - w - 1, n - w, n - 1, n - w, n, n - 1); }
    }
  }
  const hull = new THREE.BufferGeometry();
  hull.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  hull.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  hull.setIndex(index);
  hull.computeVertexNormals();
  const wood = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.6 });
  const body = new THREE.Mesh(hull, wood);
  body.castShadow = body.receiveShadow = true;

  const m = new Mold();
  for (let i = 1; i < 22; i++) { const { z, wide, deck } = line(i / rows); m.box(wide * 1.86, 0.03, 0.19, [0, deck - 0.12, z], i % 2 ? '#b98a55' : '#a87a48'); }
  m.box(0.7, 0.36, 1.05, [0, 0.58, -1.05], '#efe3cb', 0.8).box(0.84, 0.05, 1.22, [0, 0.78, -1.05], '#8a4b24');
  for (let i = 0; i < 4; i++) for (const s of [-1, 1]) m.box(0.02, 0.13, 0.13, [s * 0.352, 0.62, -1.42 + i * 0.25], '#23303a');
  const spar = (a: [number, number], b: [number, number], thick: number) => {
    const [dy, dz] = [b[0] - a[0], b[1] - a[1]];
    m.put(new THREE.CylinderGeometry(thick * 0.7, thick, Math.hypot(dy, dz), 7), [0, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2], '#6f4322', 1, [Math.atan2(dz, dy), 0, 0]);
  };
  spar([0.2, 0.75], [4.1, 0.65], 0.05); spar([0.2, -0.75], [3.4, -0.85], 0.045); spar([0.75, 2.0], [1.15, 3.5], 0.04);
  spar([0.95, 0.65], [0.9, -0.6], 0.028); spar([2.7, 0.65], [3.35, -0.35], 0.026); spar([0.98, -0.85], [1.0, -2.2], 0.026); spar([2.2, -0.85], [2.75, -1.75], 0.024);
  const rig = m.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 }));

  const cloth = new THREE.MeshStandardMaterial({ color: '#f6ecd6', side: THREE.DoubleSide, roughness: 0.85, emissive: '#5c5242', emissiveIntensity: 0.35 });
  const red = cloth.clone(); red.color.set('#a8321f'); red.emissive.set('#3a0f08');
  const put = (geo: THREE.BufferGeometry, mat: THREE.Material) => { const s = new THREE.Mesh(geo, mat); s.castShadow = true; boat.add(s); };
  put(sail([[0.6, 1.0], [-0.55, 0.95], [-0.32, 3.3], [0.6, 2.72]], 0.24), cloth);
  put(sail([[-0.9, 1.02], [-2.15, 1.04], [-1.72, 2.7], [-0.9, 2.2]], 0.2), cloth);
  put(sail([[0.6, 2.8], [-0.28, 3.36], [0.58, 3.95], [0.6, 3.95]], 0.08), red);
  put(sail([[3.4, 1.18], [1.5, 1.2], [0.72, 3.95], [0.74, 3.98]], 0.2), cloth);
  put(sail([[2.75, 1.02], [1.15, 1.0], [0.72, 3.2], [0.74, 3.25]], 0.16), red);
  boat.add(body, rig);
  return boat;
}

/** A saung, the hut between the rice fields: a floor on posts under a roof of palm leaves */
export function createSaung(): THREE.Group {
  const g = new THREE.Group(), wood = new Mold(), thatch = new Mold(), r = seeded(9);
  for (const x of [-0.62, 0.62]) for (const z of [-0.5, 0.5]) wood.box(0.07, 1.35, 0.07, [x, 0.67, z], '#8a6238', 0.6);
  for (let i = 0; i < 9; i++) wood.box(0.15, 0.04, 1.14, [-0.62 + i * 0.155, 0.42, 0], i % 2 ? '#a87b48' : '#946a3b');
  for (const y of [0.62, 0.76]) { wood.box(1.3, 0.035, 0.035, [0, y, -0.52], '#8a6238'); for (const x of [-0.64, 0.64]) wood.box(0.035, 0.035, 1.06, [x, y, 0], '#8a6238'); }
  // Bundles of dry leaves, row over row, on both sides of the ridge
  for (const side of [-1, 1]) for (let row = 0; row < 6; row++) for (let i = 0; i < 44; i++) {
    const t = row / 5, shade = 0.4 + r() * 0.42;
    thatch.box(0.05, 0.035 + r() * 0.03, 0.34 + r() * 0.06, [-1.02 + i * 0.0475 + r() * 0.02, 1.22 + t * 0.6 + r() * 0.02, side * (0.86 - t * 0.78)], new THREE.Color(0.42 * shade, 0.3 * shade, 0.15 * shade), 1, [side * 0.66, 0, (r() - 0.5) * 0.1]);
  }
  thatch.put(new THREE.CylinderGeometry(0.09, 0.09, 2.16, 8), [0, 1.9, 0], '#7d5d33', 1, [0, 0, Math.PI / 2]);
  g.add(wood.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 })), thatch.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 })));
  return g;
}
