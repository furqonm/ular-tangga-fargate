import * as THREE from 'three';
import { SUN, patch, uTime } from './nature';

/** Sky and sea of the projector. */

/** Colour of the air far away: fog and the sky at the horizon are the same */
export const HAZE = new THREE.Color(0.47, 0.72, 0.95);
export const WATER_Y = -0.75;

/** The sky with moving clouds. `forLight`: the copy that lights the scene has sea and land below the horizon */
export function createSky(noiseTex: THREE.Texture, forLight = false): THREE.Mesh {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { uTime, uSun: { value: SUN }, uHaze: { value: HAZE }, tNoise: { value: noiseTex }, uLight: { value: forLight ? 1 : 0 } },
    vertexShader: 'varying vec3 vD; void main() { vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      varying vec3 vD; uniform vec3 uSun, uHaze; uniform float uTime, uLight; uniform sampler2D tNoise;
      float cloud(vec2 p) { return texture2D(tNoise, p).r * 0.68 + texture2D(tNoise, p * 3.1 + 0.4).r * 0.24 + texture2D(tNoise, p * 6.0).g * 0.08; }
      void main() {
        vec3 d = normalize(vD);
        vec3 c = mix(uHaze, vec3(0.13, 0.43, 0.88), smoothstep(0.0, 0.2, d.y));
        c = mix(c, vec3(0.04, 0.19, 0.56), smoothstep(0.12, 0.8, d.y));
        float s = max(dot(d, uSun), 0.0);
        c += vec3(1.0, 0.74, 0.42) * (0.22 * pow(s, 6.0) + 0.5 * pow(s, 60.0)) + vec3(1.0, 0.9, 0.7) * 14.0 * smoothstep(0.9992, 0.9997, s);
        if (d.y > 0.0) {
          vec2 p = d.xz / (d.y + 0.16) * 0.15 + vec2(uTime * 0.0008, 0.0);
          float n = cloud(p), toSun = cloud(p + uSun.xz * 0.016);
          float thick = smoothstep(0.55, 0.64, n) * smoothstep(0.03, 0.14, d.y);
          float lit = clamp(0.62 + (n - toSun) * 6.0, 0.0, 1.0);
          c = mix(c, mix(vec3(0.72, 0.8, 0.9), vec3(1.35, 1.28, 1.18), lit), thick * 0.93);
        }
        c = mix(c, vec3(0.13, 0.22, 0.17), uLight * smoothstep(0.0, -0.12, d.y));
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(170, 40, 24), mat);
  sky.renderOrder = -1;
  sky.frustumCulled = false;
  return sky;
}

/** Height of the ground as a picture, so that the water knows how deep it is. `area` = x, z of the corner and the size */
export function depthTexture(height: (x: number, z: number) => number, area: THREE.Vector3): THREE.DataTexture {
  const n = 160, data = new Uint16Array(n * n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    data[j * n + i] = THREE.DataUtils.toHalfFloat(height(area.x + ((i + 0.5) / n) * area.z, area.y + ((j + 0.5) / n) * area.z));
  }
  const tex = new THREE.DataTexture(data, n, n, THREE.RedFormat, THREE.HalfFloatType);
  tex.minFilter = tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

/** Turquoise where it is shallow, blue where it is deep, foam that runs up the beach */
export function createWater(waves: THREE.Texture, noiseTex: THREE.Texture, depth: THREE.Texture, area: THREE.Vector3): THREE.Mesh {
  const mat = patch(new THREE.MeshStandardMaterial({ roughness: 0.1, metalness: 0, transparent: true, envMapIntensity: 1.15 }), 'water', {
    uTime, tWaves: { value: waves }, tNoise: { value: noiseTex }, tDepth: { value: depth }, uArea: { value: area },
  }, ['varying vec3 vW;', 'vW = (modelMatrix * vec4(position, 1.0)).xyz;'], [
    ['map_fragment', `
      vec2 uvD = (vW.xz - uArea.xy) / uArea.z;
      float edge = max(abs(uvD.x - 0.5), abs(uvD.y - 0.5));
      float deep = mix(${WATER_Y.toFixed(2)} - texture2D(tDepth, uvD).r, 6.0, smoothstep(0.44, 0.5, edge));
      float far = length(vW - cameraPosition);
      vec2 p = vW.xz;
      vec3 w1 = texture2D(tWaves, p * 0.085 + vec2(uTime * 0.011, uTime * 0.007)).xyz;
      vec3 w2 = texture2D(tWaves, p.yx * 0.19 + vec2(-uTime * 0.014, uTime * 0.012)).xyz;
      vec3 w3 = texture2D(tWaves, p * 0.021 + vec2(uTime * 0.003, -uTime * 0.004)).xyz;
      float n1 = texture2D(tNoise, p * 0.12 + uTime * 0.006).r, n2 = texture2D(tNoise, p * 0.55 - uTime * 0.015).g;
      vec3 water = mix(vec3(0.16, 0.62, 0.55), vec3(0.015, 0.31, 0.37), smoothstep(0.05, 1.3, deep));
      water = mix(water, vec3(0.006, 0.105, 0.2), smoothstep(0.9, 4.2, deep));
      water *= 0.82 + 0.4 * w3.z;
      // Light on the bottom, dancing with the waves
      float net = smoothstep(0.78, 1.0, w1.z * 0.55 + w2.z * 0.55);
      water += vec3(0.35, 0.5, 0.36) * net * smoothstep(1.5, 0.1, deep) * 0.55;
      // Two waves of foam on their way to the beach, and the rim that stays
      float run = fract(deep * 1.15 + uTime * 0.085 + n1 * 0.55);
      float foam = smoothstep(0.86, 0.97, run) * smoothstep(1.5, 0.35, deep) * smoothstep(0.36, 0.62, n2 + 0.12);
      foam = max(foam, smoothstep(0.16 + 0.1 * sin(uTime * 0.7 + n1 * 9.0), 0.02, deep) * smoothstep(0.28, 0.55, n2));
      diffuseColor.rgb = mix(water, vec3(0.93, 0.97, 0.96), clamp(foam, 0.0, 1.0) * 0.88);
      diffuseColor.a = max(smoothstep(-0.02, 0.9, deep) * 0.6 + smoothstep(0.0, 0.1, deep) * 0.36, foam * 0.9);`],
    ['roughnessmap_fragment', 'float roughnessFactor = mix(0.09, 0.32, smoothstep(12.0, 90.0, far)) + foam * 0.6;'],
    ['normal_fragment_maps', `
      vec2 slope = (w1.xy * 2.0 - 1.0) * 0.42 + (w2.yx * 2.0 - 1.0) * 0.3 + (w3.xy * 2.0 - 1.0) * 0.5;
      slope *= mix(0.42, 0.12, smoothstep(10.0, 80.0, far)) * smoothstep(-0.1, 0.5, deep);
      normal = normalize((viewMatrix * vec4(slope.x, 1.0, slope.y, 0.0)).xyz);`],
  ], 'varying vec3 vW; uniform float uTime; uniform sampler2D tWaves, tNoise, tDepth; uniform vec3 uArea;');
  const water = new THREE.Mesh(new THREE.CircleGeometry(165, 64), mat);
  water.rotation.x = -Math.PI / 2;
  water.position.y = WATER_Y;
  return water;
}
