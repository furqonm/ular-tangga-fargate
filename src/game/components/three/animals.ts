import * as THREE from 'three';

/** Satwa khas Indonesia di pemandangan proyektor. update(t) dipanggil tiap frame dengan waktu dalam detik. */
export interface Animal {
  group: THREE.Group;
  update: (t: number) => void;
}

/** Satu irisan badan: posisi z, tinggi pusat, jari-jari x dan y, kecerahan warna (lipatan kulit lebih gelap). */
type Station = [z: number, y: number, rx: number, ry: number, shade?: number];

/** Badan mulus dari irisan elips berurutan sepanjang sumbu z. */
function loft(stations: Station[], segs = 22): THREE.BufferGeometry {
  const pos: number[] = [];
  const col: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  stations.forEach(([z, y, rx, ry, shade = 1], i) => {
    for (let s = 0; s <= segs; s++) {
      const a = (s / segs) * Math.PI * 2;
      pos.push(Math.sin(a) * rx, y + Math.cos(a) * ry, z);
      col.push(shade, shade, shade);
      uv.push((s / segs) * 3, z * 1.6);
      if (i > 0 && s < segs) {
        const b = i * (segs + 1) + s;
        const p = b - segs - 1;
        index.push(p, b, p + 1, b, b + 1, p + 1);
      }
    }
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(index);
  geo.computeVertexNormals();
  // Sambungan keliling: samakan normal titik pertama dan terakhir supaya tidak tampak garis
  const n = geo.attributes.normal;
  for (let i = 0; i < stations.length; i++) {
    const a = i * (segs + 1);
    const b = a + segs;
    const v = new THREE.Vector3(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize();
    n.setXYZ(a, v.x, v.y, v.z);
    n.setXYZ(b, v.x, v.y, v.z);
  }
  return geo;
}

function speckleTexture(base: string, marks: string[], draw: (ctx: CanvasRenderingContext2D, x: number, y: number) => void, count: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < count; i++) {
    ctx.fillStyle = ctx.strokeStyle = marks[i % marks.length];
    ctx.globalAlpha = 0.25 + Math.random() * 0.3;
    draw(ctx, Math.random() * 256, Math.random() * 256);
  }
  ctx.globalAlpha = 1;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function add(parent: THREE.Object3D, geo: THREE.BufferGeometry, mat: THREE.Material, p: [number, number, number], scale?: [number, number, number]): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(...p);
  if (scale) m.scale.set(...scale);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

function limb(points: Array<[number, number, number]>, radius: number): THREE.BufferGeometry {
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), 14, radius, 10, false);
}

/** Badak Jawa (Ujung Kulon): bercula satu, kulit berlipat seperti lempengan baju zirah. Menghadap +z, kaki di y = 0. */
export function createJavanRhino(): Animal {
  const group = new THREE.Group();
  const skin = new THREE.MeshStandardMaterial({
    map: speckleTexture('#8d8780', ['#6f6962', '#a39c93'], (ctx, x, y) => {
      ctx.beginPath();
      ctx.arc(x, y, 1.5 + Math.random() * 3, 0, Math.PI * 2);
      ctx.fill();
    }, 900),
    vertexColors: true,
    roughness: 0.95,
  });
  const plain = new THREE.MeshStandardMaterial({ color: '#857f77', roughness: 0.95 });
  const dark = new THREE.MeshStandardMaterial({ color: '#5b554e', roughness: 0.95 });
  const hornMat = new THREE.MeshStandardMaterial({ color: '#3f3a35', roughness: 0.6 });
  const nailMat = new THREE.MeshStandardMaterial({ color: '#cbbfae', roughness: 0.7 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: '#0c0a09', roughness: 0.15 });

  // Lempengan pinggul, badan dan bahu, dipisah lipatan kulit yang gelap
  add(group, loft([
    [-1.0, 0.68, 0.01, 0.01], [-0.97, 0.68, 0.17, 0.2], [-0.86, 0.68, 0.32, 0.36], [-0.68, 0.67, 0.42, 0.44],
    [-0.46, 0.66, 0.46, 0.465], [-0.4, 0.66, 0.455, 0.46], [-0.375, 0.65, 0.405, 0.415, 0.45], [-0.34, 0.64, 0.445, 0.44],
    [-0.1, 0.61, 0.49, 0.455], [0.14, 0.62, 0.475, 0.45], [0.2, 0.63, 0.465, 0.445], [0.225, 0.64, 0.415, 0.41, 0.45],
    [0.26, 0.67, 0.455, 0.465], [0.44, 0.7, 0.43, 0.46], [0.62, 0.7, 0.37, 0.41], [0.655, 0.69, 0.315, 0.35, 0.45],
    [0.69, 0.69, 0.335, 0.37], [0.8, 0.68, 0.29, 0.32], [0.825, 0.68, 0.25, 0.275, 0.5], [0.86, 0.68, 0.26, 0.28], [1.05, 0.66, 0.2, 0.22],
  ]), skin, [0, 0, 0]);

  const thigh = new THREE.SphereGeometry(1, 16, 12);
  const leg = new THREE.CylinderGeometry(0.145, 0.115, 0.42, 14);
  const foot = new THREE.CylinderGeometry(0.125, 0.15, 0.09, 14);
  const nail = new THREE.SphereGeometry(0.045, 8, 6);
  for (const z of [-0.64, 0.46]) {
    for (const side of [-1, 1]) {
      const x = side * 0.27;
      add(group, thigh, plain, [side * 0.26, 0.5, z], z < 0 ? [0.2, 0.3, 0.27] : [0.18, 0.27, 0.22]);
      add(group, leg, plain, [x, 0.24, z]);
      add(group, foot, dark, [x, 0.045, z]);
      for (const a of [-0.75, 0, 0.75]) add(group, nail, nailMat, [x + Math.sin(a) * 0.135, 0.04, z + Math.cos(a) * 0.135]);
    }
  }

  const head = new THREE.Group();
  head.position.set(0, 0.7, 0.95);
  group.add(head);
  add(head, loft([
    [-0.08, 0, 0.19, 0.22], [0.08, 0.0, 0.215, 0.235], [0.22, -0.03, 0.19, 0.205], [0.36, -0.08, 0.145, 0.155],
    [0.48, -0.1, 0.13, 0.14], [0.6, -0.13, 0.12, 0.12], [0.69, -0.17, 0.085, 0.085], [0.73, -0.2, 0.01, 0.01],
  ]), skin, [0, 0, 0]);
  // Satu cula di atas hidung, melengkung ke belakang
  add(head, loft([[0, 0, 0.075, 0.085], [0.08, 0, 0.056, 0.064], [0.18, 0.025, 0.036, 0.04], [0.28, 0.07, 0.016, 0.018], [0.32, 0.095, 0.002, 0.002]], 12),
    hornMat, [0, 0.0, 0.53]).rotation.x = -Math.PI / 2 + 0.12;
  const ears = [-1, 1].map((side) => {
    const ear = new THREE.Group();
    ear.position.set(side * 0.14, 0.18, 0.02);
    ear.rotation.z = -side * 0.4;
    add(ear, new THREE.ConeGeometry(0.075, 0.2, 10), plain, [0, 0.09, 0], [1, 1, 0.45]);
    add(ear, new THREE.ConeGeometry(0.045, 0.14, 8), dark, [0, 0.085, 0.022], [1, 1, 0.4]);
    head.add(ear);
    return ear;
  });
  for (const side of [-1, 1]) {
    add(head, new THREE.SphereGeometry(0.045, 10, 8), dark, [side * 0.158, 0.0, 0.29], [0.6, 0.8, 1]);
    add(head, new THREE.SphereGeometry(0.027, 10, 8), eyeMat, [side * 0.178, 0.005, 0.3]);
    add(head, new THREE.SphereGeometry(0.022, 8, 6), eyeMat, [side * 0.082, -0.11, 0.65], [0.7, 1, 1]);
  }

  const tail = new THREE.Group();
  tail.position.set(0, 0.82, -0.96);
  add(tail, limb([[0, 0, 0], [0, -0.14, -0.07], [0, -0.34, -0.06]], 0.024), plain, [0, 0, 0]);
  add(tail, new THREE.SphereGeometry(0.045, 8, 6), hornMat, [0, -0.37, -0.06], [0.7, 1.5, 0.7]);
  group.add(tail);

  return {
    group,
    update: (t) => {
      // Sesekali menunduk merumput, lalu mengangkat kepala lagi
      const graze = Math.max(0, Math.sin(t * 0.35));
      head.rotation.x = 0.16 + graze * graze * 0.5 + Math.sin(t * 1.1) * 0.02;
      head.rotation.y = Math.sin(t * 0.5) * 0.16;
      ears[0].rotation.x = Math.max(0, Math.sin(t * 2.3)) ** 8 * 0.5;
      ears[1].rotation.x = Math.max(0, Math.sin(t * 1.7 + 1)) ** 8 * 0.5;
      tail.rotation.z = Math.sin(t * 2.1) * 0.35;
    },
  };
}

/**
 * Orang utan bergelantung di sisi batang pohon: tangan dan kaki kiri memegang batang, tangan kanan melambai.
 * Batang pohon ada di titik asal grup; wajah menghadap +z.
 */
export function createOrangutan(phase = 0): Animal {
  const group = new THREE.Group();
  const body = new THREE.Group();
  body.position.x = 0.46;
  group.add(body);

  const fur = new THREE.MeshStandardMaterial({
    map: speckleTexture('#b4541a', ['#7c2d12', '#d97732', '#93400f'], (ctx, x, y) => {
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + (Math.random() - 0.5) * 7, y + 12 + Math.random() * 16);
      ctx.stroke();
    }, 1100),
    roughness: 1,
  });
  const face = new THREE.MeshStandardMaterial({ color: '#5f4a40', roughness: 0.85 });
  const muzzleMat = new THREE.MeshStandardMaterial({ color: '#8f7364', roughness: 0.85 });
  const white = new THREE.MeshStandardMaterial({ color: '#f5efe6', roughness: 0.3 });
  const black = new THREE.MeshStandardMaterial({ color: '#0c0a09', roughness: 0.2 });
  const ball = new THREE.SphereGeometry(1, 18, 14);

  add(body, ball, fur, [0, -0.02, 0], [0.29, 0.4, 0.25]);
  add(body, ball, fur, [0, -0.17, 0.05], [0.28, 0.27, 0.25]);

  const head = new THREE.Group();
  head.position.set(0, 0.46, 0.05);
  body.add(head);
  add(head, ball, fur, [0, 0.03, -0.02], [0.21, 0.225, 0.2]);
  // Bantalan pipi khas jantan dewasa, lalu wajah, moncong dan mata
  add(head, ball, face, [0, 0.0, 0.1], [0.215, 0.17, 0.09]);
  add(head, ball, muzzleMat, [0, -0.075, 0.18], [0.115, 0.085, 0.085]);
  add(head, ball, black, [0, -0.095, 0.256], [0.06, 0.007, 0.012]);
  add(head, ball, fur, [0, -0.19, 0.12], [0.1, 0.09, 0.07]);
  for (const side of [-1, 1]) {
    add(head, ball, white, [side * 0.068, 0.045, 0.176], [0.034, 0.034, 0.02]);
    add(head, ball, black, [side * 0.066, 0.045, 0.192], [0.02, 0.022, 0.012]);
    add(head, ball, black, [side * 0.02, -0.03, 0.258], [0.009, 0.009, 0.009]);
  }

  // Lengan kiri memegang batang di atas kepala, kedua kaki menjepit batang di bawah
  add(body, limb([[-0.2, 0.22, 0], [-0.38, 0.46, 0.06], [-0.42, 0.78, 0.1], [-0.46, 1.0, 0.16]], 0.08), fur, [0, 0, 0]);
  add(body, ball, face, [-0.46, 1.02, 0.16], [0.12, 0.07, 0.075]);
  add(body, limb([[-0.12, -0.28, 0.06], [-0.2, -0.36, 0.26], [-0.38, -0.42, 0.22]], 0.085), fur, [0, 0, 0]);
  add(body, ball, face, [-0.44, -0.43, 0.17], [0.12, 0.06, 0.07]);
  add(body, limb([[0.13, -0.28, 0.06], [0.24, -0.42, 0.18], [0.2, -0.64, 0.12]], 0.085), fur, [0, 0, 0]);
  add(body, ball, face, [0.2, -0.69, 0.16], [0.065, 0.055, 0.11]);

  const wave = new THREE.Group();
  wave.position.set(0.22, 0.2, 0.02);
  add(wave, limb([[0, 0, 0], [0.24, -0.02, 0.06], [0.36, 0.22, 0.1], [0.38, 0.48, 0.1]], 0.078), fur, [0, 0, 0]);
  add(wave, ball, face, [0.385, 0.55, 0.1], [0.07, 0.085, 0.04]);
  for (let i = -1; i <= 1; i++) add(wave, ball, face, [0.385 + i * 0.042, 0.645, 0.1], [0.019, 0.05, 0.022]);
  body.add(wave);

  return {
    group,
    update: (t) => {
      const s = t + phase;
      // Melambai beberapa detik, lalu diam sebentar
      const waving = THREE.MathUtils.smoothstep(Math.sin(s * 0.55), -0.1, 0.3);
      wave.rotation.z = -0.5 + waving * (0.5 + Math.sin(s * 5.5) * 0.2);
      body.rotation.z = Math.sin(s * 0.9) * 0.035;
      head.rotation.y = Math.sin(s * 0.6) * 0.3;
      head.rotation.z = Math.sin(s * 0.8 + 1) * 0.1;
    },
  };
}
