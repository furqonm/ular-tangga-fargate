import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { Compass, Eye, Maximize2 } from 'lucide-react';
import { BOARD_COLS, BOARD_ROWS, BOARD_SIZE } from '../data/board';
import { say } from '../lang';
import { GAME, T } from '../texts';
import type { Player } from '../types';
import { createFullBoardArtworkTexture } from './three/boardArtwork';
import { buildIndonesiaEnvironment } from './three/indonesiaEnvironment';
import { SUN } from './three/nature';
import { HAZE } from './three/ocean';
import { createPicture } from './three/picture';
import { createAvatarTexture, createDieFaceTexture } from './three/textures';

export interface DiceThrowState {
  value: number;
  rolling: boolean;
  rollIndex: number;
  totalRolls: number;
  label?: string;
}

interface SnakesAndLadders3DProps {
  players: Player[];
  activeEvent?: { tile: number; type: 'ladder' | 'snake' } | null;
  /** Hanya dikirim di sisi client peserta itu sendiri — tidak pernah terlihat oleh peserta lain / trainer */
  personalDice?: DiceThrowState | null;
  height?: number | string;
  /** The picture moves this part of its width to the left, to make room for something wide on the right */
  shift?: number;
}

const TILE_SIZE = 1.6;
const BOARD_WIDTH = BOARD_COLS * TILE_SIZE; // 9.6
const BOARD_TOP_Y = 0.56;

function getTileWorldPos(tile: number): THREE.Vector3 {
  const clamped = Math.max(1, Math.min(BOARD_SIZE, tile));
  const zeroBased = clamped - 1;
  const rowFromBottom = Math.floor(zeroBased / BOARD_COLS);
  const colInRow = zeroBased % BOARD_COLS;
  const col = rowFromBottom % 2 === 0 ? colInRow : BOARD_COLS - 1 - colInRow;

  const x = (col - (BOARD_COLS - 1) / 2) * TILE_SIZE;
  const z = ((BOARD_ROWS - 1) / 2 - rowFromBottom) * TILE_SIZE;
  return new THREE.Vector3(x, BOARD_TOP_Y, z);
}

const DIE_FACE_ROTATIONS: Record<number, [number, number, number]> = {
  1: [0, 0, 0],
  6: [Math.PI, 0, 0],
  2: [-Math.PI / 2, 0, 0],
  5: [Math.PI / 2, 0, 0],
  3: [0, 0, Math.PI / 2],
  4: [0, 0, -Math.PI / 2],
};

type CameraPreset = '3d' | 'panorama' | 'top';

const CAMERA_PRESETS: Record<CameraPreset, { pos: [number, number, number]; target: [number, number, number] }> = {
  // Default angle matches the preferred front-left 3D view with extra room so START pins & Candi stay unclipped
  '3d': { pos: [-5.8, 10.6, 15.8], target: [0.3, 0.35, -0.4] },
  panorama: { pos: [-15.5, 11.2, 22.5], target: [0, 1.9, -4.8] },
  top: { pos: [0, 16.5, 2.2], target: [0, 0.5, 0] },
};

function createBoardMeshGroup(): THREE.Group {
  const group = new THREE.Group();

  // Sculpted dark teak wood base pedestal
  const frameMat = new THREE.MeshStandardMaterial({
    color: '#5c2d0c',
    roughness: 0.72,
    metalness: 0.08,
  });
  const rimMat = new THREE.MeshStandardMaterial({
    color: '#92400e',
    roughness: 0.62,
    metalness: 0.1,
  });

  const pedestal = new THREE.Mesh(
    new THREE.BoxGeometry(BOARD_WIDTH + 0.78, 0.56, BOARD_WIDTH + 0.78),
    frameMat
  );
  pedestal.position.y = 0.22;
  pedestal.castShadow = true;
  pedestal.receiveShadow = true;
  group.add(pedestal);

  const trim = new THREE.Mesh(
    new THREE.BoxGeometry(BOARD_WIDTH + 0.34, 0.62, BOARD_WIDTH + 0.34),
    rimMat
  );
  trim.position.y = 0.22;
  trim.receiveShadow = true;
  group.add(trim);

  // Classic crisp 2D illustrated Snakes & Ladders board artwork mapped cleanly on top
  const boardTex = createFullBoardArtworkTexture();
  const topSurface = new THREE.Mesh(
    new THREE.PlaneGeometry(BOARD_WIDTH, BOARD_WIDTH),
    new THREE.MeshStandardMaterial({
      map: boardTex,
      roughness: 0.58,
      metalness: 0.02,
    })
  );
  topSurface.rotation.x = -Math.PI / 2;
  topSurface.position.y = BOARD_TOP_Y;
  topSurface.receiveShadow = true;
  group.add(topSurface);

  // Subtle corner brass caps
  const brassMat = new THREE.MeshStandardMaterial({
    color: '#d97706',
    metalness: 0.75,
    roughness: 0.28,
  });
  const offset = BOARD_WIDTH / 2 + 0.24;
  [
    [-offset, -offset],
    [offset, -offset],
    [-offset, offset],
    [offset, offset],
  ].forEach(([cx, cz]) => {
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.12, 12), brassMat);
    cap.position.set(cx, BOARD_TOP_Y + 0.02, cz);
    group.add(cap);
  });

  return group;
}

interface PinEntry {
  group: THREE.Group;
  avatarKey: string;
  currentPos: THREE.Vector3;
  targetPos: THREE.Vector3;
  hopProgress: number;
  isCurrentUser: boolean;
  finished: boolean;
}

function createPinGroup(player: Player): PinEntry {
  const group = new THREE.Group();

  // Pawn pedestal base
  const baseMat = new THREE.MeshStandardMaterial({
    color: player.color,
    roughness: 0.32,
    metalness: 0.2,
  });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.28, 0.42, 18), baseMat);
  base.position.y = 0.21;
  base.castShadow = true;
  group.add(base);

  const collar = new THREE.Mesh(
    new THREE.TorusGeometry(0.19, 0.04, 10, 20),
    new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.35 })
  );
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 0.42;
  group.add(collar);

  // Floating selfie photo billboard
  const tex = createAvatarTexture(player.name, player.color, player.avatar);
  const spriteMat = new THREE.SpriteMaterial({ map: tex, transparent: true });
  const sprite = new THREE.Sprite(spriteMat);
  sprite.scale.setScalar(player.isCurrentUser ? 0.94 : 0.74);
  sprite.position.y = player.isCurrentUser ? 0.98 : 0.88;
  group.add(sprite);

  const pos = getTileWorldPos(player.position);
  group.position.copy(pos);

  return {
    group,
    avatarKey: `${player.name}|${player.color}|${player.avatar}`,
    currentPos: pos.clone(),
    targetPos: pos.clone(),
    hopProgress: 1,
    isCurrentUser: Boolean(player.isCurrentUser),
    finished: player.finished,
  };
}

export function SnakesAndLadders3D({
  players,
  personalDice,
  height = 'clamp(420px, 64vh, 640px)',
  shift = 0,
}: SnakesAndLadders3DProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [preset, setPreset] = useState<CameraPreset>('3d');
  const [ready, setReady] = useState(false);

  const controlsRef = useRef<OrbitControls | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const cameraGoalRef = useRef<{ pos: THREE.Vector3; target: THREE.Vector3 } | null>(null);

  const pinsRef = useRef<Map<string, PinEntry>>(new Map());
  const sceneRef = useRef<THREE.Scene | null>(null);
  const dieRef = useRef<THREE.Mesh | null>(null);
  const diceStateRef = useRef<DiceThrowState | null>(null);

  const shiftRef = useRef(shift);
  shiftRef.current = shift;

  useEffect(() => {
    diceStateRef.current = personalDice ?? null;
  }, [personalDice]);

  const applyPreset = (next: CameraPreset) => {
    setPreset(next);
    const p = CAMERA_PRESETS[next];
    cameraGoalRef.current = {
      pos: new THREE.Vector3(...p.pos),
      target: new THREE.Vector3(...p.target),
    };
  };

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const pins = pinsRef.current;

    const scene = new THREE.Scene();
    scene.fog = new THREE.Fog(HAZE, 26, 135);
    sceneRef.current = scene;

    const width = container.clientWidth || 640;
    const h = container.clientHeight || 480;

    const camera = new THREE.PerspectiveCamera(44, width / h, 0.5, 260);
    camera.position.set(...CAMERA_PRESETS['3d'].pos);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({ powerPreference: 'high-performance' });
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1;
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(...CAMERA_PRESETS['3d'].target);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.minDistance = 6.5;
    controls.maxDistance = 42;
    controls.maxPolarAngle = Math.PI / 2 - 0.07;
    controls.update();
    controlsRef.current = controls;

    const onUserInteract = () => {
      cameraGoalRef.current = null;
    };
    controls.addEventListener('start', onUserInteract);

    // === Morning sun over the sea; the light from the sky comes from the environment below ===
    const sun = new THREE.DirectionalLight('#ffe7c4', 2.75);
    sun.position.copy(SUN).multiplyScalar(40);
    sun.castShadow = true;
    sun.shadow.camera.near = 5;
    sun.shadow.camera.far = 80;
    const d = 21;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
    sun.shadow.bias = -0.0003;
    sun.shadow.normalBias = 0.025;
    scene.add(sun);
    scene.add(new THREE.HemisphereLight('#fff1dc', '#7a8a5a', 0.3));

    // === Realistic Indonesian Environment + Flat Illustrated 3D Board ===
    const env = buildIndonesiaEnvironment(scene);
    const boardGroup = createBoardMeshGroup();
    scene.add(boardGroup);

    // The sky lights the scene and is reflected by the sea
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envRT = pmrem.fromScene(env.light, 0, 1, 200);
    scene.environment = envRT.texture;
    pmrem.dispose();

    // === Private 3D Dice Mesh ===
    const dieMats = [
      new THREE.MeshStandardMaterial({ map: createDieFaceTexture(3), roughness: 0.25 }),
      new THREE.MeshStandardMaterial({ map: createDieFaceTexture(4), roughness: 0.25 }),
      new THREE.MeshStandardMaterial({ map: createDieFaceTexture(1), roughness: 0.25 }),
      new THREE.MeshStandardMaterial({ map: createDieFaceTexture(6), roughness: 0.25 }),
      new THREE.MeshStandardMaterial({ map: createDieFaceTexture(2), roughness: 0.25 }),
      new THREE.MeshStandardMaterial({ map: createDieFaceTexture(5), roughness: 0.25 }),
    ];
    const dieMesh = new THREE.Mesh(new THREE.BoxGeometry(1.18, 1.18, 1.18), dieMats);
    dieMesh.castShadow = true;
    dieMesh.visible = false;
    dieMesh.position.set(0, 2.2, 0);
    scene.add(dieMesh);
    dieRef.current = dieMesh;

    const picture = createPicture(renderer, scene, camera, sun, env.setDetail);
    picture.setSize(width, h);

    let shifted = 0; // px; NaN = set it again for the new size
    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(100, entry.contentRect.width);
        const ch = Math.max(100, entry.contentRect.height);
        camera.aspect = w / ch;
        camera.updateProjectionMatrix();
        picture.setSize(w, ch);
        shifted = NaN;
      }
    });
    resizeObserver.observe(container);

    const clock = new THREE.Clock();
    let rafId = 0;

    const animate = () => {
      rafId = window.requestAnimationFrame(animate);
      const dt = Math.min(0.05, clock.getDelta());
      const t = clock.elapsedTime;

      if (cameraGoalRef.current) {
        camera.position.lerp(cameraGoalRef.current.pos, 0.08);
        controls.target.lerp(cameraGoalRef.current.target, 0.08);
        if (
          camera.position.distanceTo(cameraGoalRef.current.pos) < 0.08 &&
          controls.target.distanceTo(cameraGoalRef.current.target) < 0.08
        ) {
          cameraGoalRef.current = null;
        }
      }
      controls.update();
      const { clientWidth: w, clientHeight: h } = container;
      const goal = Math.round(shiftRef.current * w);
      if (shifted !== goal) {
        const step = (goal - shifted) * 0.08;
        shifted = Math.abs(step) > 0.05 ? shifted + step : goal;
        if (shifted) camera.setViewOffset(w, h, shifted, 0, w, h);
        else camera.clearViewOffset();
      }

      env.update(t);

      // Player pin parabolic hop
      pinsRef.current.forEach((pin) => {
        if (pin.hopProgress < 1) {
          pin.hopProgress = Math.min(1, pin.hopProgress + dt * 3.4);
          const p = pin.hopProgress;
          pin.group.position.lerpVectors(pin.currentPos, pin.targetPos, p);
          pin.group.position.y = BOARD_TOP_Y + Math.sin(p * Math.PI) * 0.95;
          if (p >= 1) {
            pin.currentPos.copy(pin.targetPos);
          }
        } else if (pin.finished) {
          pin.group.position.y = BOARD_TOP_Y + Math.abs(Math.sin(t * 4.5)) * 0.42;
        }
      });

      // Private 3D Dice toss
      const ds = diceStateRef.current;
      if (ds && dieRef.current) {
        dieRef.current.visible = true;
        if (ds.rolling) {
          dieRef.current.position.set(
            Math.sin(t * 14) * 0.95,
            BOARD_TOP_Y + 1.45 + Math.abs(Math.sin(t * 10)) * 1.35,
            Math.cos(t * 12) * 0.75
          );
          dieRef.current.rotation.x += dt * 16;
          dieRef.current.rotation.y += dt * 13;
          dieRef.current.rotation.z += dt * 9;
        } else {
          const goalPos = new THREE.Vector3(0, BOARD_TOP_Y + 0.68, 0);
          dieRef.current.position.lerp(goalPos, 0.24);
          const [rx, ry, rz] = DIE_FACE_ROTATIONS[ds.value] || [0, 0, 0];
          const targetQuat = new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz));
          dieRef.current.quaternion.slerp(targetQuat, 0.25);
        }
      } else if (dieRef.current) {
        dieRef.current.visible = false;
      }

      picture.draw();
    };

    let open = true;
    const started = picture.prepare().catch(() => {}).then(() => {
      if (!open) return;
      clock.start();
      setReady(true);
      animate();
    });

    return () => {
      open = false;
      window.cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      controls.removeEventListener('start', onUserInteract);
      controls.dispose();
      // Not while the shaders are still being prepared
      void started.then(() => {
        picture.dispose();
        envRT.dispose();
        renderer.dispose();
        renderer.forceContextLoss();
      });
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      pins.clear();
    };
  }, []);

  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;

    const activeIds = new Set(players.map((p) => p.id));
    pinsRef.current.forEach((entry, id) => {
      if (!activeIds.has(id)) {
        scene.remove(entry.group);
        pinsRef.current.delete(id);
      }
    });

    const byTile = new Map<number, Player[]>();
    players.forEach((p) => {
      const arr = byTile.get(p.position) || [];
      arr.push(p);
      byTile.set(p.position, arr);
    });

    players.forEach((player) => {
      const group = byTile.get(player.position) || [player];
      const idx = group.findIndex((g) => g.id === player.id);
      const count = group.length;

      let ox = 0;
      let oz = 0;
      if (count === 2) {
        ox = idx === 0 ? -0.34 : 0.34;
      } else if (count === 3) {
        ox = idx === 0 ? -0.38 : idx === 1 ? 0.38 : 0;
        oz = idx === 2 ? 0.34 : -0.22;
      } else if (count >= 4) {
        ox = idx % 2 === 0 ? -0.38 : 0.38;
        oz = Math.floor(idx / 2) === 0 ? -0.36 : 0.36;
      }

      const target = getTileWorldPos(player.position);
      target.x += ox;
      target.z += oz;

      const existing = pinsRef.current.get(player.id);
      const avatarKey = `${player.name}|${player.color}|${player.avatar}`;

      if (!existing || existing.avatarKey !== avatarKey) {
        if (existing) scene.remove(existing.group);
        const created = createPinGroup(player);
        created.currentPos.copy(target);
        created.targetPos.copy(target);
        created.group.position.copy(target);
        scene.add(created.group);
        pinsRef.current.set(player.id, created);
      } else {
        existing.finished = player.finished;
        existing.isCurrentUser = Boolean(player.isCurrentUser);
        if (existing.targetPos.distanceToSquared(target) > 0.001) {
          existing.currentPos.copy(existing.group.position);
          existing.targetPos.copy(target);
          existing.hopProgress = 0;
        }
      }
    });
  }, [players]);

  return (
    <div className="board-3d-shell" style={{ height }}>
      <div
        ref={containerRef}
        className="board-3d-canvas"
        aria-label={say(T.board3d)}
      />
      {!ready && <div className="qv-loading" style={{ position: 'absolute', inset: 0, height: 'auto' }}>{say(T.loadingGame)(say(GAME.snakes))}</div>}

      <div className="cam-hud" role="group" aria-label={say(T.camera)}>
        <button
          type="button"
          className={`cam-btn ${preset === '3d' ? 'cam-active' : ''}`}
          onClick={() => applyPreset('3d')}
        >
          <Compass size={14} aria-hidden="true" />
          3D
        </button>
        <button
          type="button"
          className={`cam-btn ${preset === 'panorama' ? 'cam-active' : ''}`}
          onClick={() => applyPreset('panorama')}
        >
          <Maximize2 size={14} aria-hidden="true" />
          Indonesia
        </button>
        <button
          type="button"
          className={`cam-btn ${preset === 'top' ? 'cam-active' : ''}`}
          onClick={() => applyPreset('top')}
        >
          <Eye size={14} aria-hidden="true" />
          {say(T.fromAbove)}
        </button>
      </div>

      <div className="cam-hint" aria-hidden="true">
        {say(T.turnBoard)}
      </div>

      {personalDice && (
        <div className="dice-3d-caption" role="status" aria-live="polite">
          <strong>
            {personalDice.rolling
              ? say(T.rollingDie)(personalDice.rollIndex, personalDice.totalRolls)
              : say(T.rolled)(personalDice.value)}
          </strong>
          {personalDice.label && <span>{personalDice.label}</span>}
        </div>
      )}
    </div>
  );
}
