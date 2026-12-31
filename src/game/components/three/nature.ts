import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** What the scenery of the projector is made of: noise, textures painted in code (nothing is downloaded) and materials. */

/** Seconds; the shaders of water, leaves and sky read it */
export const uTime = { value: 0 };
/** Towards the sun: light, sky, glints on the water and the light through leaves all use it */
export const SUN = new THREE.Vector3(15, 22, 5).normalize();

/** The same scenery every time */
export function seeded(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const LATTICE = (() => { const r = seeded(7); return Float32Array.from({ length: 65536 }, r); })();

/** Value noise 0-1 that repeats every `period` */
function noise(px: number, py: number, period: number): number {
  const ix = Math.floor(px), iy = Math.floor(py), fx = px - ix, fy = py - iy;
  const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
  const x0 = ix - Math.floor(ix / period) * period, y = iy - Math.floor(iy / period) * period;
  const x1 = x0 + 1 === period ? 0 : x0 + 1, y0 = y * 256, y1 = (y + 1 === period ? 0 : y + 1) * 256;
  const a = LATTICE[y0 + x0], b = LATTICE[y0 + x1], c = LATTICE[y1 + x0], d = LATTICE[y1 + x1];
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

/** Several layers of noise, 0-1; repeats every `period` */
export function fbm(x: number, y: number, octaves = 4, period = 16): number {
  let sum = 0, amp = 0.5, all = 0;
  for (let i = 0; i < octaves; i++) {
    sum += amp * noise(x, y, Math.min(256, period));
    all += amp; amp *= 0.5; x *= 2; y *= 2; period *= 2;
  }
  return sum / all;
}

export const smooth = THREE.MathUtils.smoothstep;
const mix = THREE.MathUtils.lerp;

function finish(tex: THREE.Texture, color: boolean): THREE.Texture {
  if (color) tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

/** rg = slope of the surface, b = its height */
function slopes(size: number, height: (i: number) => number, strength: number): THREE.Texture {
  const out = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const at = (dx: number, dy: number) => height(((y + dy + size) % size) * size + ((x + dx + size) % size));
    const i = (y * size + x) * 4;
    out[i] = THREE.MathUtils.clamp(128 + (at(-1, 0) - at(1, 0)) * strength * 128, 0, 255);
    out[i + 1] = THREE.MathUtils.clamp(128 + (at(0, -1) - at(0, 1)) * strength * 128, 0, 255);
    out[i + 2] = height(y * size + x) * 255;
    out[i + 3] = 255;
  }
  return finish(new THREE.DataTexture(out, size, size), false);
}

export interface Surface { map: THREE.Texture; bump: THREE.Texture }
type Pen = CanvasRenderingContext2D;

/** A colour picture and the height that belongs to it, painted side by side */
function paint(size: number, strength: number, draw: (color: Pen, height: Pen) => void): Surface {
  const [color, height] = [0, 1].map(() => {
    const c = document.createElement('canvas');
    c.width = c.height = size;
    return c.getContext('2d', { willReadFrequently: true })!;
  });
  draw(color, height);
  const h = height.getImageData(0, 0, size, size).data;
  // The canvas starts at the top, a data texture at the bottom
  return {
    map: finish(new THREE.CanvasTexture(color.canvas), true),
    bump: slopes(size, (i) => h[((size - 1 - Math.floor(i / size)) * size + (i % size)) * 4] / 255, strength),
  };
}

/** One noise for all pictures: made once, it is most of the work */
let field: Float32Array | null = null;
const FIELD = 512;

/** Multiplies the picture with noise, so that no area is one flat colour; `fine` = how many times the noise repeats */
function weather(g: Pen, size: number, fine: number, dark: number, light: number, grain = 0) {
  field ??= Float32Array.from({ length: FIELD * FIELD }, (_, i) => fbm(((i % FIELD) / FIELD) * 8, (Math.floor(i / FIELD) / FIELD) * 8, 5, 8));
  const img = g.getImageData(0, 0, size, size), d = img.data, r = seeded(3), step = (FIELD / size) * fine;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const k = mix(dark, light, field[((y * step) % FIELD) * FIELD + ((x * step) % FIELD)]) + (r() - 0.5) * grain;
    const i = (y * size + x) * 4;
    d[i] *= k; d[i + 1] *= k; d[i + 2] *= k;
  }
  g.putImageData(img, 0, 0);
}

export function grassSurface(): Surface {
  const size = 512, r = seeded(11);
  return paint(size, 1.6, (g, h) => {
    g.fillStyle = '#35561c'; g.fillRect(0, 0, size, size);
    h.fillStyle = '#222'; h.fillRect(0, 0, size, size);
    const greens = ['#476f22', '#5a8429', '#3b6420', '#6f9632', '#4d7a2b', '#83a03f'];
    for (let i = 0; i < 9000; i++) {
      const x = r() * size, y = r() * size, a = r() * Math.PI * 2, len = 7 + r() * 13, up = i / 9000;
      const dx = Math.cos(a) * len, dy = Math.sin(a) * len;
      for (const ox of [0, size, -size]) for (const oy of [0, size, -size]) {
        if (x + ox < -20 || x + ox > size + 20 || y + oy < -20 || y + oy > size + 20) continue;
        for (const [pen, style] of [[g, greens[i % 6]], [h, `rgba(255,255,255,${0.15 + up * 0.5})`]] as const) {
          pen.strokeStyle = style; pen.globalAlpha = pen === g ? 0.35 + up * 0.5 : 1; pen.lineWidth = 1.6;
          pen.beginPath(); pen.moveTo(x + ox, y + oy); pen.quadraticCurveTo(x + ox + dx * 0.6 + 2, y + oy + dy * 0.4, x + ox + dx, y + oy + dy); pen.stroke();
        }
      }
    }
  });
}

export function sandSurface(): Surface {
  const size = 512, r = seeded(5);
  return paint(size, 1.4, (g, h) => {
    g.fillStyle = '#ecd2a0'; g.fillRect(0, 0, size, size);
    h.fillStyle = '#999'; h.fillRect(0, 0, size, size);
    weather(g, size, 1, 0.8, 1.12, 0.1);
    weather(h, size, 1, 0.4, 1.5, 0.22);
    for (let i = 0; i < 260; i++) {
      const x = 6 + r() * (size - 12), y = 6 + r() * (size - 12), s = 0.7 + r() * 1.8;
      g.fillStyle = ['#fff6e2', '#a98a60', '#c9a877'][i % 3]; g.beginPath(); g.ellipse(x, y, s * 1.4, s, r() * 3, 0, 7); g.fill();
      h.fillStyle = '#fff'; h.beginPath(); h.ellipse(x, y, s * 1.4, s, 0, 0, 7); h.fill();
    }
  });
}

/** Laid blocks: rows of uneven length, each with its own shade and round edges */
export function blockSurface(colors: string[], joint: string, rows: number, long: number): Surface {
  const size = 512, r = seeded(rows), row = size / rows;
  return paint(size, 2.2, (g, h) => {
    g.fillStyle = joint; g.fillRect(0, 0, size, size);
    h.fillStyle = '#000'; h.fillRect(0, 0, size, size);
    for (let y = 0; y < rows; y++) {
      const n = Math.round(size / (row * long)), first = (y % 2) * 0.5 + r() * 0.2;
      for (let i = -1; i <= n; i++) {
        const x = ((i + first) / n) * size, w = size / n;
        if (x > size || x + w < 0) continue;
        const k = ((i + n) % n) * 7 + y * 13;
        const box = (pen: Pen, grow: number) => { pen.beginPath(); pen.roundRect(x + 2 - grow, y * row + 2 - grow, w - 4 + grow * 2, row - 4 + grow * 2, 5); pen.fill(); };
        g.fillStyle = colors[k % colors.length]; box(g, 0);
        for (let s = 0; s < 3; s++) { h.fillStyle = `rgb(${[90, 140, 170 + (k % 5) * 8][s]},0,0)`; box(h, -s * 1.6); }
      }
    }
    weather(g, size, 1, 0.62, 1.3, 0.16);
    weather(h, size, 3, 0.75, 1.2, 0.12);
  });
}

export function rockSurface(base: string): Surface {
  const size = 256;
  return paint(size, 3, (g, h) => {
    g.fillStyle = base; g.fillRect(0, 0, size, size);
    h.fillStyle = '#aaa'; h.fillRect(0, 0, size, size);
    weather(g, size, 1, 0.55, 1.4, 0.12);
    weather(h, size, 1, 0.2, 1.5, 0.05);
  });
}

/** A round shape with bumps; its surface stays smooth */
export function lumpy(geo: THREE.BufferGeometry, size: (x: number, y: number, z: number) => number): THREE.BufferGeometry {
  geo.deleteAttribute('uv'); geo.deleteAttribute('normal');
  const g = mergeVertices(geo), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)], k = size(x, y, z);
    p.setXYZ(i, x * k, y * k, z * k);
  }
  g.computeVertexNormals();
  return g;
}

/** Soft waves: rg = slope, b = height */
export function waveTexture(): THREE.Texture {
  const size = 256, f = new Float32Array(size * size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const v = fbm((x / size) * 5, (y / size) * 8, 5, 40);
    f[y * size + x] = 1 - Math.abs(v * 2 - 1);
  }
  return slopes(size, (i) => f[i], 7);
}

/** r = broad noise, g = fine noise; for clouds, foam and to break up what repeats */
export function noiseTexture(): THREE.Texture {
  const size = 256, out = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = (y * size + x) * 4;
    out[i] = fbm((x / size) * 4, (y / size) * 4, 6, 4) * 255;
    out[i + 1] = fbm((x / size) * 16, (y / size) * 16, 4, 16) * 255;
    out[i + 3] = 255;
  }
  return finish(new THREE.DataTexture(out, size, size), false);
}

/** A soft puff for steam and mist */
export function puffTexture(): THREE.Texture {
  const size = 128, out = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const far = Math.hypot(x - 63.5, y - 63.5) / 64, i = (y * size + x) * 4;
    out[i] = out[i + 1] = out[i + 2] = 255;
    out[i + 3] = 255 * smooth(1 - far + (fbm(x / 16, y / 16, 4, 8) - 0.5) * 0.7, 0.05, 0.9) * smooth(1 - far, 0, 0.25);
  }
  return finish(new THREE.DataTexture(out, size, size), true);
}

/** Changes the built-in material: keeps its light, shadow and fog */
export function patch(mat: THREE.MeshStandardMaterial, key: string, uniforms: Record<string, THREE.IUniform>, vertex: [string, string], fragment: Array<[string, string]>, head: string): THREE.MeshStandardMaterial {
  mat.customProgramCacheKey = () => key;
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${vertex[0]}`).replace('#include <begin_vertex>', `#include <begin_vertex>\n${vertex[1]}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${head}`);
    for (const [chunk, code] of fragment) s.fragmentShader = s.fragmentShader.replace(`#include <${chunk}>`, code);
  };
  return mat;
}

/** Stone, brick and rock: the picture comes from the three sides, so no shape needs its own unwrapping. `moss` grows on what faces up. */
export function stoneMaterial(s: Surface, scale: number, noiseTex: THREE.Texture, moss = 0.6, depth = 1): THREE.MeshStandardMaterial {
  return patch(new THREE.MeshStandardMaterial({ roughness: 0.93, vertexColors: true }), 'stone', {
    tMap: { value: s.map }, tBump: { value: s.bump }, tNoise: { value: noiseTex }, uStone: { value: new THREE.Vector3(scale, moss, depth) },
  }, ['varying vec3 vP; varying vec3 vN;', 'vP = position; vN = normal;'], [
    ['map_fragment', `
      vec3 w = pow(abs(normalize(vN)), vec3(6.0)); w /= w.x + w.y + w.z;
      vec3 q = vP * uStone.x;
      vec3 stone = texture2D(tMap, q.zy).rgb * w.x + texture2D(tMap, q.xz).rgb * w.y + texture2D(tMap, q.xy).rgb * w.z;
      float grow = texture2D(tNoise, vP.xz * 0.21 + vP.y * 0.17).r + texture2D(tNoise, vP.xz * 0.9 + vP.yy * 0.6).g * 0.5;
      float moss = uStone.y * smoothstep(0.62, 0.95, grow + vN.y * 0.22);
      stone = mix(stone * (0.85 + 0.4 * grow), vec3(0.075, 0.125, 0.03) * (0.6 + grow), moss * 0.75);
      diffuseColor.rgb *= stone;`],
    ['normal_fragment_maps', `
      vec2 bx = texture2D(tBump, q.zy).xy * 2.0 - 1.0, by = texture2D(tBump, q.xz).xy * 2.0 - 1.0, bz = texture2D(tBump, q.xy).xy * 2.0 - 1.0;
      vec3 bent = vec3(0.0, bx.y, bx.x) * w.x + vec3(by.x, 0.0, by.y) * w.y + vec3(bz, 0.0) * w.z;
      normal = normalize(normal + normalMatrix * bent * uStone.z);`],
  ], 'varying vec3 vP; varying vec3 vN; uniform sampler2D tMap, tBump, tNoise; uniform vec3 uStone; uniform mat3 normalMatrix;');
}

/** Leaves and grass: they move in the wind (`sway` per point) and let the sun shine through. `soft` = lit like a lawn, from above */
export function leafMaterial(soft = false): THREE.MeshStandardMaterial {
  return patch(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: soft ? 0.9 : 0.55, envMapIntensity: 0.7 }), soft ? 'lawn' : 'leaf', { uTime, uSun: { value: SUN } }, [
    'attribute float sway; uniform float uTime;', `
      vec4 at = vec4(position, 1.0);
      #ifdef USE_INSTANCING
        at = instanceMatrix * at;
      #endif
      at = modelMatrix * at;
      float gust = 0.6 + 0.4 * sin(uTime * 0.5 + at.x * 0.15 - at.z * 0.1);
      transformed.x += sway * gust * (sin(uTime * 1.7 + at.x * 0.7 + at.z * 0.5) * 0.07 + sin(uTime * 5.3 + at.x * 3.0 + at.y * 4.0) * 0.012);
      transformed.y += sway * gust * sin(uTime * 2.2 + at.x * 0.9 + at.z * 1.3) * 0.035;`,
  ], [
    ...(soft ? [['normal_fragment_begin', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;'] as [string, string]] : []),
    ['emissivemap_fragment', `
      vec3 sunSide = normalize((viewMatrix * vec4(uSun, 0.0)).xyz);
      totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 1.05, 0.5) * ${soft ? '0.06' : '0.55 * max(0.0, -dot(normal, sunSide))'};`],
  ], 'uniform vec3 uSun;');
}

/** Treetops far away: the noise makes leaves of the smooth shape */
export function treeMaterial(noiseTex: THREE.Texture): THREE.MeshStandardMaterial {
  return patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, envMapIntensity: 0.6 }), 'tree', { tNoise: { value: noiseTex } },
    ['varying vec3 vP;', 'vP = (modelMatrix * instanceMatrix * vec4(position, 1.0)).xyz;'], [
      ['map_fragment', `
        vec2 n1 = texture2D(tNoise, vP.xz * 0.47 + vP.y * 0.39).rg, n2 = texture2D(tNoise, vP.zy * 0.61 + vP.x * 0.27).rg;
        float leaves = n1.g * 0.6 + n2.g * 0.6 - 0.1;
        diffuseColor.rgb *= 0.35 + 1.0 * smoothstep(0.3, 0.8, leaves);`],
      ['normal_fragment_maps', 'normal = normalize(normal + vec3(n1.g - 0.5, n2.g - 0.5, 0.0) * 3.2);'],
    ], 'varying vec3 vP; uniform sampler2D tNoise;');
}

/** Gathers many simple shapes into one, so that a whole temple is drawn at once */
export class Mold {
  private parts: THREE.BufferGeometry[] = [];

  /** `shade`: colour of the shape; its foot is `foot` times as bright (light that does not reach the corner) */
  put(geo: THREE.BufferGeometry, p: [number, number, number], shade: THREE.ColorRepresentation = '#ffffff', foot = 1, turn: [number, number, number] = [0, 0, 0], scale: [number, number, number] = [1, 1, 1]): this {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    for (const name of Object.keys(g.attributes)) if (name !== 'position' && name !== 'normal') g.deleteAttribute(name);
    g.computeBoundingBox();
    const { min, max } = g.boundingBox!;
    const c = new THREE.Color(shade), pos = g.attributes.position, colors = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      const k = mix(foot, 1, smooth(pos.getY(i), min.y, max.y));
      colors[i * 3] = c.r * k; colors[i * 3 + 1] = c.g * k; colors[i * 3 + 2] = c.b * k;
    }
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)), new THREE.Vector3(...scale)));
    this.parts.push(g);
    return this;
  }

  box(w: number, h: number, d: number, p: [number, number, number], shade?: THREE.ColorRepresentation, foot?: number, turn?: [number, number, number]): this {
    return this.put(new THREE.BoxGeometry(w, h, d), p, shade, foot, turn);
  }

  geometry(): THREE.BufferGeometry {
    return mergeGeometries(this.parts)!;
  }

  mesh(mat: THREE.Material): THREE.Mesh {
    const m = new THREE.Mesh(this.geometry(), mat);
    m.castShadow = m.receiveShadow = true;
    return m;
  }
}
