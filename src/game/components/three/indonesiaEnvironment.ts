import * as THREE from 'three';
import { createJavanRhino, createOrangutan, type Animal } from './animals';
import { createCandi, createCandiBentar, createLantern, createPhinisi, createSaung } from './buildings';
import {
  Mold, blockSurface, fbm, grassSurface, leafMaterial, lumpy, noiseTexture, patch, puffTexture, rockSurface, sandSurface, seeded, smooth, stoneMaterial, treeMaterial, uTime, waveTexture, type Surface,
} from './nature';
import { WATER_Y, createSky, createWater, depthTexture } from './ocean';
import { createBanana, createFern, createPalm, createShrub, createTreetop, createTuft, nuts } from './plants';

export interface Environment {
  /** Sky, sea and land for the light in the scene and its reflections */
  light: THREE.Scene;
  update: (t: number) => void;
  /** 1 = all grass and trees, less on a slow computer (they are mixed, so that a smaller number thins them out everywhere) */
  setDetail: (part: number) => void;
}

const { lerp, clamp } = THREE.MathUtils;
const CANDI = { x: 14.6, z: -11.4 };
/** Rice terraces: left and right of the board. `side` = away from the board */
const TERRACES = [{ x: -9.4, z: 0.2, side: -1 }, { x: 9.5, z: 0.9, side: 1 }];
const LEVELS = [1, 0.81, 0.63, 0.46];
const LEVEL_HEIGHT = 0.31;
const GATE_Z = 8.1;
/** Free ground around the board; its own frame ends at 5.19 */
const BOARD = 5.2;

/** The edge of a terrace: how far from its centre at this angle, 1 = the ellipse of 3.3 x 4.7 */
const contour = (a: number, side: number) => 1 + 0.06 * Math.sin(a * 3 + side) + 0.035 * Math.sin(a * 5 + side * 2) + 0.02 * Math.sin(a * 9);
function onTerrace(x: number, z: number): number {
  return Math.min(...TERRACES.map((t) => {
    const [dx, dz] = [(x - t.x) / 3.3, (z - t.z) / 4.7];
    return Math.hypot(dx, dz) / contour(Math.atan2(dz, dx), t.side);
  }));
}
const offBoard = (x: number, z: number) => Math.hypot(Math.max(0, Math.abs(x) - BOARD), Math.max(0, Math.abs(z) - BOARD));
/** 1 on the path from the beach through the gate to the board */
const onPath = (x: number, z: number) => smooth(0.95 + (fbm(x * 0.9, z * 0.9, 3) - 0.5) * 0.9 - Math.abs(x - Math.sin(z * 0.6) * 0.18), 0, 0.4) * smooth(z, 4.5, 5.4) * (1 - smooth(z, 10.2, 11.5));

/** Height of the ground of both islands */
function ground(x: number, z: number): number {
  const isle = (cx: number, cz: number, rx: number, rz: number, top: number, turn: number) => {
    const a = Math.atan2(z - cz, x - cx), r = Math.hypot((x - cx) / rx, (z - cz) / rz) / (1 + 0.055 * Math.sin(a * 3 + turn) + 0.04 * Math.sin(a * 5 - turn * 2) + 0.015 * Math.sin(a * 11));
    // Flat, then a beach that gets steeper under water
    return r < 1 ? lerp(top, WATER_Y, Math.pow(smooth(r, 0.66, 1.06) / 0.94, 1.15)) : WATER_Y - (r - 1) * 5.5 - 0.02;
  };
  const a = isle(0, 0.6, 14.4, 12.6, 0, 0.6), b = isle(CANDI.x, CANDI.z, 6.9, 6.6, 0.3, 2.1);
  const k = 1.1, h = clamp(0.5 + (0.5 * (a - b)) / k, 0, 1), y = lerp(b, a, h) + k * h * (1 - h) * 0.6;
  const wild = smooth(offBoard(x, z), 0.1, 2) * (1 - smooth(1.15 - onTerrace(x, z), 0, 0.2));
  return Math.max(-6, y + (fbm(x * 0.35 + 3, z * 0.35, 4) - 0.5) * 0.34 * wild);
}

/** Lawn over sand, or forest over rock. Attribute `blend`: x = upper surface, y = path, z = light that reaches the corner */
function groundMaterial(top: Surface, base: Surface, noise: THREE.Texture, scale: number, tint: string, mountain = false): THREE.MeshStandardMaterial {
  return patch(new THREE.MeshStandardMaterial({ roughness: 0.95, envMapIntensity: 0.8 }), 'ground', {
    tTop: { value: top.map }, tTopBump: { value: top.bump }, tBase: { value: base.map }, tBaseBump: { value: base.bump }, tNoise: { value: noise },
    uScale: { value: scale }, uTint: { value: new THREE.Color(tint) }, uMountain: { value: mountain ? 1 : 0 },
  }, ['attribute vec3 blend; varying vec3 vW, vBlend;', 'vBlend = blend; vW = (modelMatrix * vec4(position, 1.0)).xyz;'], [
    ['map_fragment', `
      vec2 q = (vW.xz + vW.y * vec2(0.9, 0.7)) * uScale;
      vec2 wide = texture2D(tNoise, vW.xz * 0.043).rg, fine = texture2D(tNoise, vW.xz * 0.31).rg;
      vec4 topBump = texture2D(tTopBump, q), baseBump = texture2D(tBaseBump, q * 0.8);
      vec3 lawn = mix(texture2D(tTop, q).rgb, texture2D(tTop, q * 0.37 + 0.3).rgb, 0.4) * uTint;
      lawn *= mix(vec3(0.72, 0.86, 0.7), vec3(1.42, 1.22, 0.86), smoothstep(0.3, 0.7, wide.r));
      vec3 sand = mix(texture2D(tBase, q * 0.8).rgb, texture2D(tBase, q * 0.23).rgb, 0.45) * mix(0.88, 1.1, wide.g);
      sand *= mix(vec3(1.0), vec3(0.42, 0.4, 0.38), uMountain * smoothstep(0.0, 1.2, vW.y + fine.r));
      float wet = (1.0 - uMountain) * smoothstep(${(WATER_Y + 0.24).toFixed(2)}, ${(WATER_Y + 0.05).toFixed(2)}, vW.y + (fine.r - 0.5) * 0.12);
      sand *= mix(vec3(1.0), vec3(0.52, 0.47, 0.42), wet);
      float cover = smoothstep(0.4, 0.6, vBlend.x + (fine.r - 0.5) * 0.7 + (topBump.b - 0.5) * 0.25);
      vec3 earth = mix(vec3(0.24, 0.15, 0.075), sand * 0.8, 0.5) * (0.65 + 0.7 * baseBump.b);
      float way = smoothstep(0.35, 0.65, vBlend.y + (fine.g - 0.5) * 0.5);
      diffuseColor.rgb = mix(mix(sand, lawn, cover), earth, way) * vBlend.z;`],
    ['roughnessmap_fragment', 'float roughnessFactor = mix(roughness, 0.28, wet);'],
    ['normal_fragment_maps', `
      vec2 slope = mix(baseBump.xy, topBump.xy, cover * (1.0 - way)) * 2.0 - 1.0;
      normal = normalize(normal + (viewMatrix * vec4(slope.x, 0.0, -slope.y, 0.0)).xyz * mix(0.7, 0.25, wet));`],
  ], 'varying vec3 vW, vBlend; uniform sampler2D tTop, tTopBump, tBase, tBaseBump, tNoise; uniform float uScale, uMountain; uniform vec3 uTint;');
}

/** A square piece of land from a height; `blend` gives the three values of the ground material */
function land(cx: number, cz: number, size: number, parts: number, height: (x: number, z: number) => number, blend: (x: number, z: number, y: number, up: number) => [number, number, number], mat: THREE.Material): THREE.Mesh {
  const g = new THREE.PlaneGeometry(size, size, parts, parts).rotateX(-Math.PI / 2).translate(cx, 0, cz), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, height(p.getX(i), p.getZ(i)));
  g.computeVertexNormals();
  const n = g.attributes.normal, b = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) b.set(blend(p.getX(i), p.getZ(i), p.getY(i), n.getY(i)), i * 3);
  g.setAttribute('blend', new THREE.BufferAttribute(b, 3));
  const m = new THREE.Mesh(g, mat);
  m.receiveShadow = true;
  return m;
}

/** A mountain with valleys washed out by the rain */
function mountain(cx: number, cz: number, radius: number, high: number, seed: number, crater: boolean): (x: number, z: number) => number {
  return (x, z) => {
    const [dx, dz] = [x - cx, z - cz], bend = (fbm(dx * 0.12 + seed, dz * 0.12, 3) - 0.5) * 1.1, d = Math.hypot(dx, dz) / radius + bend * 0.12, a = Math.atan2(dz, dx) + bend;
    const ridge = 1 - Math.abs(fbm(Math.cos(a) * 3.2 + seed * 3 + 8, Math.sin(a) * 3.2 + d * 1.4 + 8, 4) * 2 - 1);
    const cone = Math.pow(Math.max(0, 1 - d), 1.5);
    let y = high * cone * (1 - (1 - ridge) * 1.35 * smooth(d, 0.03, 0.35)) + (fbm(x * 0.5, z * 0.5, 3) - 0.5) * 0.9 * smooth(1 - d, 0, 0.3);
    if (crater) { const rim = high * 0.79 + (fbm(a * 1.5 + 9, 3, 2) - 0.5) * 0.9; if (y > rim) y = rim - (y - rim) * 0.8; }
    return WATER_Y - 0.5 + y - smooth(d, 0.95, 1.15) * 3;
  };
}

type Spot = { x: number; y: number; z: number; size: number; turn: number; color?: THREE.Color; flat?: number };
function scatter(geo: THREE.BufferGeometry, mat: THREE.Material, spots: Spot[], shadow = true): THREE.InstancedMesh {
  const mesh = new THREE.InstancedMesh(geo, mat, spots.length), o = new THREE.Object3D();
  spots.forEach((s, i) => {
    o.position.set(s.x, s.y, s.z); o.rotation.set(0, s.turn, 0); o.scale.set(s.size, s.size * (s.flat ?? 1), s.size); o.updateMatrix();
    mesh.setMatrixAt(i, o.matrix);
    if (s.color) mesh.setColorAt(i, s.color);
  });
  mesh.castShadow = shadow;
  mesh.receiveShadow = true;
  return mesh;
}

/** One terrace: the banks of its levels and the fields between them */
function terrace(at: (typeof TERRACES)[number], bank: THREE.Material, field: THREE.Material, lawn: THREE.Material): THREE.Group {
  const g = new THREE.Group(), n = 96, y0 = -0.1;
  const ring = (level: number, k: number, y: number): THREE.Vector3[] => Array.from({ length: n + 1 }, (_, i) => {
    const a = (i / n) * Math.PI * 2, r = LEVELS[level] * contour(a, at.side) * k;
    return new THREE.Vector3(at.x + at.side * (1 - LEVELS[level]) * 0.9 + Math.cos(a) * r * 3.3, y, at.z + Math.sin(a) * r * 4.7);
  });
  LEVELS.forEach((_, l) => {
    const top = y0 + (l + 1) * LEVEL_HEIGHT, last = l === LEVELS.length - 1;
    // Foot, slope, the round edge that holds the water, and down to it again
    const rings = [ring(l, 1.035, top - LEVEL_HEIGHT - 0.05), ring(l, 1.005, top - 0.05), ring(l, 0.985, top + 0.02), ring(l, 0.955, top + 0.015), ring(l, 0.93, top - 0.09)];
    const pos: number[] = [], blend: number[] = [], index: number[] = [];
    rings.forEach((r, j) => r.forEach((p, i) => {
      pos.push(p.x, p.y, p.z); blend.push(1, [0.55, 0.3, 0.1, 0.2, 0.9][j], [0.7, 1.15, 1.35, 1.25, 0.7][j]);
      if (j && i) { const k = j * (n + 1) + i; index.push(k - n - 2, k - 1, k - n - 1, k - n - 1, k - 1, k); }
    }));
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('blend', new THREE.Float32BufferAttribute(blend, 3));
    geo.setIndex(index); geo.computeVertexNormals();
    const wall = new THREE.Mesh(geo, bank); wall.castShadow = wall.receiveShadow = true;
    const edge = ring(l, 0.95, 0), shape = new THREE.Shape(edge.map((p) => new THREE.Vector2(p.x, -p.z)));
    const flat = new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2).translate(0, last ? top - 0.01 : top - 0.05, 0);
    flat.setAttribute('blend', new THREE.Float32BufferAttribute(Array.from({ length: flat.attributes.position.count }, () => [1, 0, 1]).flat(), 3));
    const floor = new THREE.Mesh(flat, last ? lawn : field); floor.receiveShadow = true;
    g.add(wall, floor);
  });
  return g;
}

function createFlag(): { group: THREE.Group; wave: (t: number) => void } {
  const group = new THREE.Group();
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, y: number) => { const m = new THREE.Mesh(geo, mat); m.position.y = y; m.castShadow = m.receiveShadow = true; group.add(m); return m; };
  add(new THREE.CylinderGeometry(0.05, 0.085, 5.8, 14), new THREE.MeshStandardMaterial({ color: '#e8ebee', metalness: 0.7, roughness: 0.28 }), 2.9);
  add(new THREE.SphereGeometry(0.13, 16, 12), new THREE.MeshStandardMaterial({ color: '#f2b632', metalness: 1, roughness: 0.22 }), 5.88);
  const plinth = new THREE.MeshStandardMaterial({ color: '#e9e4da', roughness: 0.8 });
  add(new THREE.CylinderGeometry(0.62, 0.7, 0.16, 8), plinth, 0.06);
  add(new THREE.CylinderGeometry(0.4, 0.46, 0.18, 8), plinth, 0.22);

  const geo = new THREE.PlaneGeometry(2.35, 1.5, 28, 8).translate(1.175, 0, 0), p = geo.attributes.position, base = Float32Array.from(p.array);
  const c = document.createElement('canvas'); c.width = 4; c.height = 128;
  const pen = c.getContext('2d')!; pen.fillStyle = '#d3121f'; pen.fillRect(0, 0, 4, 64); pen.fillStyle = '#ffffff'; pen.fillRect(0, 64, 4, 64);
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace;
  const cloth = add(geo, new THREE.MeshStandardMaterial({ map, side: THREE.DoubleSide, roughness: 0.8, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: 0.12 }), 4.98);
  cloth.position.x = 0.05;
  return {
    group,
    wave: (t) => {
      for (let i = 0; i < p.count; i++) {
        const [x, y] = [base[i * 3], base[i * 3 + 1]], k = x / 2.35;
        p.setXYZ(i, x - k * k * 0.12, y + Math.sin(t * 2.4 - x * 1.5) * 0.05 * k - k * k * 0.1, Math.sin(t * 4.2 - x * 3 + y * 0.8) * 0.17 * Math.pow(k, 0.7) + Math.sin(t * 2.3 - x * 1.4) * 0.1 * k);
      }
      p.needsUpdate = true;
      geo.computeVertexNormals();
    },
  };
}

/** A white seabird; the wings are the first two children */
function createBird(mat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  for (const s of [1, -1]) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -0.1, 0, 0, 0.12, s * 0.34, 0.07, -0.02, s * 0.32, 0.07, 0.12, s * 0.75, 0, -0.14], 3));
    geo.setIndex([0, 1, 2, 1, 3, 2, 2, 3, 4]); geo.computeVertexNormals();
    g.add(new THREE.Mesh(geo, mat));
  }
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 6), mat); body.scale.set(0.8, 0.7, 3);
  g.add(body);
  return g;
}

export function buildIndonesiaEnvironment(scene: THREE.Scene): Environment {
  const r = seeded(21), noise = noiseTexture(), waves = waveTexture();
  const grass = grassSurface(), sand = sandSurface(), rock = rockSurface('#b3aa9b');
  const andesite = blockSurface(['#c2beb4', '#aeaaa1', '#cfcabd', '#9e9b94', '#bdb5a5'], '#55524c', 8, 1.9);
  const bricks = blockSurface(['#b5532c', '#a5472a', '#c26236', '#9a4026', '#b85a34'], '#6d4a38', 16, 2.6);

  const sky = createSky(noise), light = new THREE.Scene();
  light.add(createSky(noise, true));
  scene.add(sky);

  // === Sea ===
  const area = new THREE.Vector3(-26, -30, 58);
  scene.add(createWater(waves, noise, depthTexture(ground, area), area));

  // === Plants, rocks and buildings: where they stand (their foot darkens the ground) ===
  const palmSpots: Array<[number, number, number, number]> = [
    [9.0, 7.4, 1.0, 2.5], [-11.9, 6.0, 1.0, 0.4], [-13.1, 3.3, 0.9, 3.4], [-12.6, -4.6, 1.05, 1.2], [-8.8, -7.4, 0.94, 4.4], [-2.2, -9.3, 0.98, 0.8],
    [7.2, -7.9, 0.86, -2.1], [13.2, -3.4, 0.9, -0.9], [13.0, 4.9, 0.8, 1.1], [19.4, -9.0, 0.9, 0.3], [10.4, -15.6, 1.0, 2.2], [18.4, -15.6, 0.84, 5.0],
  ];
  const lanterns = [[-1.75, 6.5], [1.75, 6.5], [-2.0, 9.9], [2.0, 9.9]];
  const boulders = [[-11.7, -5.4, 0.85], [-12.4, -3.6, 0.5], [9.3, 8.6, 0.6], [11.8, 6.6, 0.42], [6.0, -8.8, 0.62], [-6.8, 10.2, 0.55], [5.6, 10.1, 0.5], [-9.6, 8.5, 0.5], [9.4, -8.0, 0.75], [-4.6, -9.9, 0.7], [18.6, -6.6, 0.7], [-13.9, 1.4, 0.55], [14.1, 2.6, 0.5], [4.9, 10.8, 0.28], [8.0, -10.9, 0.8], [8.5, -12.6, 0.6], [7.7, -9.6, 0.42], [-6.0, 10.9, 0.3]];
  const feet: Array<[number, number, number]> = [
    ...palmSpots.map(([x, z]) => [x, z, 0.75] as [number, number, number]), ...lanterns.map(([x, z]) => [x, z, 0.5] as [number, number, number]), ...boulders.map(([x, z, s]) => [x, z, s * 1.8] as [number, number, number]),
    [-1.45, GATE_Z, 1.5], [1.45, GATE_Z, 1.5], [CANDI.x, CANDI.z, 4.6],
  ];

  // === Ground ===
  const soil = groundMaterial(grass, sand, noise, 0.42, '#ffffff');
  const lawnAt = (x: number, z: number, y: number) => smooth(y + (fbm(x * 0.6, z * 0.6, 3) - 0.5) * 0.3, -0.36, -0.1);
  scene.add(land(3, -2, 50, 190, ground, (x, z, y) => {
    let dark = lerp(0.42, 1, smooth(offBoard(x, z), 0, 1.1)) * lerp(0.6, 1, smooth(onTerrace(x, z), 1, 1.16));
    for (const [fx, fz, fr] of feet) dark *= lerp(0.6, 1, smooth(Math.hypot(x - fx, z - fz), fr * 0.35, fr));
    return [lawnAt(x, z, y), onPath(x, z), dark];
  }, soil));

  // === Rice terraces ===
  const paddy = new THREE.MeshStandardMaterial({ color: '#66763c', roughness: 0.2, envMapIntensity: 1 });
  const bank = groundMaterial(grass, sand, noise, 0.6, '#ecf7a8'); bank.side = THREE.DoubleSide;
  const rice: Spot[] = [];
  for (const t of TERRACES) {
    scene.add(terrace(t, bank, paddy, soil));
    for (let l = 0; l < LEVELS.length - 1; l++) for (let k = 0.93; k > LEVELS[l + 1] / LEVELS[l] * 1.09; k -= 0.04) {
      const count = Math.round(LEVELS[l] * k * 170);
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2 + r() * 0.012, d = LEVELS[l] * contour(a, t.side) * k;
        const x = t.x + t.side * (1 - LEVELS[l]) * 0.9 + Math.cos(a) * d * 3.3, z = t.z + Math.sin(a) * d * 4.7;
        const next = LEVELS[l + 1], nx = (x - t.x - t.side * (1 - next) * 0.9) / 3.3, nz = (z - t.z) / 4.7;
        if (Math.hypot(nx, nz) < next * contour(Math.atan2(nz, nx), t.side) * 1.06) continue;
        rice.push({ x, y: -0.1 + (l + 1) * LEVEL_HEIGHT - 0.06, z, size: 0.85 + r() * 0.35, turn: r() * 6, color: new THREE.Color().setHSL(0.25 + r() * 0.04, 0.5, 0.42 + r() * 0.16) });
      }
    }
  }

  rice.sort(() => r() - 0.5);

  // === Grass, thickest where the camera looks at it ===
  const lawnLeaf = leafMaterial(true), leaf = leafMaterial();
  const tufts: Spot[] = [];
  for (let i = 0; i < 80000 && tufts.length < 15000; i++) {
    const near = i % 4 > 0, x = near ? (r() - 0.5) * 28 : CANDI.x + (r() - 0.5) * 14, z = near ? 0.6 + (r() - 0.5) * 25 : CANDI.z + (r() - 0.5) * 14;
    const off = offBoard(x, z);
    if (off < 0.04 || onTerrace(x, z) < 1.03 || onPath(x, z) > 0.35 || Math.max(Math.abs(x - CANDI.x), Math.abs(z - CANDI.z)) < 3.9) continue;
    const y = ground(x, z), cover = lawnAt(x, z, y);
    if (cover < 0.5 + r() * 0.4) continue;
    const dry = fbm(x * 0.7, z * 0.7, 3);
    tufts.push({ x, y, z, size: (0.65 + r() * 0.7) * lerp(0.7, 1.15, cover) * lerp(0.75, 1, smooth(off, 0, 0.6)), turn: r() * 6, color: new THREE.Color().setHSL(0.25 + (0.5 - dry) * 0.16, 0.42, 0.5 + r() * 0.2) });
  }
  const lawnTufts = scatter(createTuft(8, 0.17, 0.11, ['#4c7526', '#9dc25c'], 1), lawnLeaf, tufts, false);
  const riceTufts = scatter(createTuft(7, 0.25, 0.05, ['#5d8a26', '#c3dc6a'], 2), lawnLeaf, rice, false);
  scene.add(lawnTufts, riceTufts);

  // === Bushes, bananas and ferns ===
  const plant = (geo: THREE.BufferGeometry, spots: number[][]) => scene.add(scatter(geo, leaf, spots.map(([x, z, size]) => ({ x, y: ground(x, z) - 0.03, z, size, turn: r() * 6 }))));
  plant(createShrub(1, ['#ff5d7d', '#d81848']), [[-6.6, 6.5, 1.35], [6.4, 6.3, 1.25], [-5.7, -6.9, 1.4], [6.0, -6.6, 1.3], [-3.2, 7.4, 0.9], [11.2, -4.6, 1.3], [19.3, -11.6, 1.3], [-11.4, 5.7, 1.1]]);
  plant(createShrub(2, ['#fffdf2', '#ffc93c']), [[-7.6, 7.3, 1.1], [7.6, 6.9, 1.35], [3.3, 7.5, 0.95], [-7.4, -6.2, 1.25], [2.0, -7.6, 1.3], [12.0, -5.6, 1.1], [10.0, -10.2, 1.4], [-10.9, -5.9, 1.2]]);
  plant(createBanana(3), [[-11.0, 5.9, 1.3], [-9.6, -5.7, 1.5], [-10.4, -6.2, 1.15], [8.9, -5.3, 1.35], [12.2, 6.3, 1.1], [19.8, -13.4, 1.4], [10.3, -8.6, 1.25], [0.6, -8.6, 1.1]]);
  plant(createFern(4), [[-5.8, 5.9, 1.1], [5.8, 5.8, 1.0], [-5.9, 7.6, 0.9], [8.7, 7.4, 1.2], [-9.2, 6.3, 1.2], [-6.4, -5.9, 1.2], [-0.8, -6.6, 1.2], [4.2, -6.7, 1.2], [7.3, -5.9, 1.3], [-11.8, -4.0, 1.3], [12.4, -2.0, 1.2], [9.7, -13.6, 1.4], [18.9, -7.7, 1.3], [-12.2, 5.0, 1.2], [8.9, -11.5, 1.5], [8.6, -9.8, 1.3], [9.2, -14.0, 1.4], [-3.6, -7.5, 1.3], [10.2, 6.7, 1.1]]);

  // === Coconut palms ===
  const bark = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 }), nut = new THREE.MeshStandardMaterial({ color: '#7c7a2c', roughness: 0.55 });
  const kinds = [1, 2, 3].map(createPalm), nutShape = new THREE.SphereGeometry(0.12, 12, 9).scale(1, 1.2, 1);
  const palms = palmSpots.map(([x, z, size, turn], i) => {
    const kind = kinds[i % 3], g = new THREE.Group();
    for (const [geo, mat] of [[kind.wood, bark], [kind.crown, leaf]] as const) { const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; g.add(m); }
    for (const at of nuts(kind.trunk.getPointAt(1))) { const n = new THREE.Mesh(nutShape, nut); n.position.set(...at); n.castShadow = true; g.add(n); }
    g.position.set(x, ground(x, z), z); g.rotation.y = turn; g.scale.setScalar(size);
    scene.add(g);
    return g;
  });

  // === Rocks ===
  const stones = new Mold();
  boulders.forEach(([x, z, size], i) => {
    const g = lumpy(new THREE.IcosahedronGeometry(1, 5), (a, b, c) => 0.6 + 0.75 * fbm(a * 1.3 + i * 3 + 9, c * 1.3 + b * 1.7 + 9, 4));
    stones.put(g, [x, ground(x, z) + size * 0.2, z], i % 2 ? '#cfc8bd' : '#b9b4ac', 0.4, [0, i * 1.7, 0], [size * 1.25, size * 0.85, size]);
  });
  scene.add(stones.mesh(stoneMaterial(rock, 0.7, noise, 0.55, 0.8)));
  // Stepping stones on the path to START
  const flags = new Mold();
  for (let i = 0; i < 8; i++) flags.put(new THREE.CylinderGeometry(0.34, 0.38, 0.09, 9), [Math.sin(i * 2.4) * 0.16, 0.0 + (i > 6 ? -0.05 : 0.01), 5.62 + i * 0.66], i % 2 ? '#e2ddd2' : '#cdc8be', 0.6, [0, i * 1.3, 0], [1.35, 1, 0.8]);
  scene.add(flags.mesh(stoneMaterial(rock, 1.1, noise, 0.35, 0.5)));

  // === Temple, gate, lanterns, flag ===
  const temple = stoneMaterial(andesite, 0.62, noise, 0.4, 0.9);
  const candi = createCandi(temple);
  candi.position.set(CANDI.x, 0.28, CANDI.z); candi.rotation.y = -0.38;
  scene.add(candi);
  const paras = stoneMaterial(rockSurface('#bdb6a8'), 0.9, noise, 0.55, 0.5);
  const gate = createCandiBentar(stoneMaterial(bricks, 0.85, noise, 0.4, 0.8), paras);
  gate.position.set(0, -0.06, GATE_Z); gate.scale.setScalar(0.84);
  scene.add(gate);
  const glow = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 1.7, 0.6) });
  for (const [x, z] of lanterns) { const l = createLantern(paras, glow); l.position.set(x, ground(x, z) - 0.03, z); scene.add(l); }
  const saung = createSaung();
  saung.position.set(TERRACES[0].x - 0.45, -0.1 + LEVELS.length * LEVEL_HEIGHT - 0.02, TERRACES[0].z); saung.rotation.y = 0.55;
  scene.add(saung);
  const flag = createFlag();
  flag.group.position.set(-6.3, ground(-6.3, -6.2), -6.2); flag.group.rotation.y = 0.25;
  scene.add(flag.group);

  // === Mountains and far islands, with forest on them ===
  const forest = groundMaterial(grass, rock, noise, 0.16, '#7fae5c', true);
  const crowns: Spot[] = [];
  const peaks: Array<[number, number, number, number, boolean, number, number]> = [
    // x, z, radius, height, crater, fineness, trees
    [-14, -37, 20, 19, true, 150, 4200], [17, -45, 19, 14, false, 110, 1900], [-37, -10, 9, 5, false, 60, 260], [40, -12, 10, 6, false, 60, 260], [-34, 24, 7, 4, false, 44, 140], [33, 14, 7, 3.6, false, 44, 160],
  ];
  peaks.forEach(([x, z, radius, high, crater, parts, trees], i) => {
    const h = mountain(x, z, radius, high, i + 1, crater);
    scene.add(land(x, z, radius * 2.3, parts, h, (px, pz, y, up) => [smooth(up, 0.3, 0.5) * (1 - smooth(y + (fbm(px * 0.4, pz * 0.4, 3) - 0.5) * 5, high * 0.46, high * 0.68)) * smooth(y, WATER_Y + 0.05, WATER_Y + 0.5), 0, lerp(0.75, 1.1, smooth(fbm(px * 0.3, pz * 0.3, 3), 0.3, 0.7))], forest));
    for (let k = 0, found = 0; k < trees * 6 && found < trees; k++) {
      const a = r() * Math.PI * 2, d = Math.sqrt(r()) * radius, [px, pz] = [x + Math.cos(a) * d, z + Math.sin(a) * d], y = h(px, pz);
      if (y < WATER_Y + 0.25 || y > high * (0.36 + r() * 0.2)) continue;
      found++;
      crowns.push({ x: px, y: y + 0.12, z: pz, size: 0.24 + r() * 0.3, turn: r() * 6, flat: 0.8 + r() * 0.4, color: new THREE.Color().setHSL(0.25 + r() * 0.08, 0.62, 0.1 + r() * 0.1) });
    }
  });
  crowns.sort(() => r() - 0.5);
  const trees = scatter(createTreetop(1), treeMaterial(noise), crowns, false);
  trees.receiveShadow = false;
  scene.add(trees);

  // === Steam from the crater, mist at the foot of the mountains ===
  const puff = puffTexture();
  const cloud = (opacity: number) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puff, color: '#f4f7fa', transparent: true, opacity, depthWrite: false, fog: false })); scene.add(s); return s; };
  const steam = Array.from({ length: 9 }, () => cloud(0.5));
  const mist = Array.from({ length: 9 }, (_, i) => { const s = cloud(0.22); s.scale.set(17 + (i % 3) * 5, 3.4 + (i % 2) * 1.4, 1); return s; });

  // === Javan rhino on the right terrace, orangutan on the palm in front of it (the face to the first camera) ===
  const rhino = createJavanRhino();
  rhino.group.position.set(TERRACES[1].x + 0.45, -0.1 + LEVELS.length * LEVEL_HEIGHT - 0.01, TERRACES[1].z - 0.1);
  rhino.group.rotation.y = 0.35; rhino.group.scale.setScalar(1.35);
  scene.add(rhino.group);
  const ape = createOrangutan(), home = palms[0], size = 1.1;
  ape.group.position.copy(kinds[0].trunk.getPointAt(0.5));
  ape.group.rotation.y = Math.atan2(-5.8 - home.position.x, 15.8 - home.position.z) - home.rotation.y;
  ape.group.scale.set(-size, size, size);
  home.add(ape.group);
  const animals: Animal[] = [rhino, ape];

  // === Ships and birds ===
  const boats = [[18.5, 10.5, -0.85, 1.15], [-18.5, -4, 0.65, 1], [2, -21, 1.9, 0.9]].map(([x, z, turn, scale]) => {
    const b = createPhinisi(); b.position.set(x, WATER_Y, z); b.rotation.y = turn; b.scale.setScalar(scale); scene.add(b); return b;
  });
  const feather = new THREE.MeshStandardMaterial({ color: '#ffffff', side: THREE.DoubleSide, roughness: 0.7, emissive: '#8b98a5', emissiveIntensity: 0.4 });
  const birds = Array.from({ length: 7 }, () => { const b = createBird(feather); scene.add(b); return b; });

  return {
    light,
    setDetail: (part) => {
      for (const [mesh, all] of [[lawnTufts, tufts.length], [riceTufts, rice.length], [trees, crowns.length]] as const) mesh.count = Math.round(all * (mesh === riceTufts ? Math.max(0.6, part) : part));
    },
    update: (t) => {
      uTime.value = t;
      flag.wave(t);
      palms.forEach((p, i) => { p.rotation.z = Math.sin(t * 0.9 + i * 1.1) * 0.012; });
      animals.forEach((a) => a.update(t));
      boats.forEach((b, i) => {
        b.position.y = WATER_Y + Math.sin(t * 1.1 + i * 2) * 0.06;
        b.rotation.z = Math.sin(t * 0.9 + i) * 0.04; b.rotation.x = Math.cos(t * 0.8 + i) * 0.02;
      });
      steam.forEach((s, i) => {
        const k = (t * 0.045 + i / steam.length) % 1;
        s.position.set(-14 + k * 5 + Math.sin(i * 2.1) * 0.5, 13.2 + k * 7, -37); s.scale.setScalar(2 + k * 6);
        s.material.opacity = 0.62 * smooth(k, 0, 0.12) * (1 - smooth(k, 0.35, 1));
      });
      mist.forEach((s, i) => s.position.set(-30 + i * 7.4 + Math.sin(t * 0.05 + i) * 2.5, 0.6 + (i % 3) * 1.2, -20 - (i % 4) * 2.4));
      birds.forEach((b, i) => {
        const a = t * (0.16 + i * 0.012) + i * 0.9, far = 10 + (i % 3) * 3.5;
        b.position.set(4 + Math.cos(a) * far, 6.4 + (i % 4) * 0.9 + Math.sin(t * 0.7 + i) * 0.5, -13 + Math.sin(a) * far * 0.6);
        b.rotation.set(0, -a, 0.25);
        const flap = Math.sin(t * 6 + i * 1.9) * 0.45 * smooth(Math.sin(t * 0.6 + i), -0.5, 0.2);
        b.children[0].rotation.z = flap; b.children[1].rotation.z = -flap;
      });
    },
  };
}
