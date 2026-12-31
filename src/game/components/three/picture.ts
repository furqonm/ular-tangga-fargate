import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';

/** `pixels`: at most this many (millions); `detail`: part of the grass and the trees */
const LEVELS = [
  { pixels: 5, shadow: 4096, detail: 1, glow: true },
  { pixels: 2.1, shadow: 2048, detail: 0.6, glow: false },
  { pixels: 1.2, shadow: 1024, detail: 0.3, glow: false },
  { pixels: 0.95, shadow: 1024, detail: 0.12, glow: false },
];
/** Slower than this many pictures a second, and the next level is tried */
const ENOUGH = 40;

/**
 * Draws the picture as beautifully as this computer can: it starts with everything and takes a step down as long as it is not
 * smooth. If even the lowest level is hardly faster (a screen of 30 Hz), the graphics are not to blame and everything comes back.
 */
export function createPicture(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, sun: THREE.DirectionalLight, setDetail: (part: number) => void) {
  const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, target);
  // Only what is brighter than white glows: the lanterns and the sun on the water, never the board
  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.22, 0.5, 1.7);
  const output = new OutputPass();
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(bloom);
  composer.addPass(output);

  let level = 0, w = 1, h = 1, first = 0, settled = false;
  let from = 0, count = 0;

  const apply = () => {
    const l = LEVELS[level], ratio = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt((l.pixels * 1e6) / (w * h)));
    renderer.setPixelRatio(ratio);
    renderer.setSize(w, h);
    composer.setPixelRatio(ratio);
    composer.setSize(w, h);
    bloom.enabled = l.glow;
    if (sun.shadow.mapSize.x !== l.shadow) { sun.shadow.mapSize.set(l.shadow, l.shadow); sun.shadow.map?.dispose(); sun.shadow.map = null; }
    setDetail(l.detail);
  };
  /** The first pictures after a change are slow by themselves */
  const wait = (now: number) => { from = now + 1500; count = 0; };

  const judge = (now: number) => {
    if (settled) return;
    if (!from) wait(now);
    if (now < from) return;
    if (!count++) from = now;
    if (now - from < 2000) return;
    const speed = ((count - 1) * 1000) / (now - from);
    if (!level) first = speed;
    if (speed >= ENOUGH) { settled = true; return; }
    if (level < LEVELS.length - 1) { level = Math.min(LEVELS.length - 1, level + (speed < ENOUGH / 3 ? 2 : 1)); apply(); wait(now); return; }
    settled = true;
    if (speed < first * 1.15) { level = 0; apply(); }
  };

  // A page in the background gets no pictures: that says nothing about the computer
  const shown = () => { from = 0; };
  document.addEventListener('visibilitychange', shown);

  return {
    /** Prepares the shaders without holding up the page. They are made for the target they draw to. */
    prepare: () => {
      renderer.setRenderTarget(composer.readBuffer);
      const ready = renderer.compileAsync(scene, camera);
      renderer.setRenderTarget(null);
      return ready;
    },
    setSize: (width: number, height: number) => { w = width; h = height; apply(); },
    draw: () => {
      judge(performance.now());
      composer.render();
    },
    dispose: () => { document.removeEventListener('visibilitychange', shown); bloom.dispose(); output.dispose(); composer.dispose(); },
  };
}
