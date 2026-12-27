import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { SoundEngine } from '../audio/SoundEngine';
import { LEVELS_3D } from '../levels/levels3d';
import {
  ANCHOR_MAX_RANGE,
  BridgeDef,
  CAUGHT_WHISPERS,
  ENEMY_CATCH_DIST,
  ENEMY_CHASE_SPEED,
  ENEMY_ESCAPE_SPEED,
  ENEMY_LOSE_SIGHT_TIME,
  ENEMY_PATROL_SPEED,
  ENEMY_RADIUS,
  ESCAPE_COUNTDOWN,
  FINALE_DURATION,
  FOV_NORMAL,
  GameMode,
  GameSnapshot3D,
  LANTERN_SHATTER_TIME,
  LevelDef3D,
  PLAYER_EYE_HEIGHT,
  PLAYER_GRACE_TIME,
  PLAYER_RADIUS,
  PLAYER_SPRINT_SPEED,
  PLAYER_WALK_SPEED,
  Rect2D,
  WALTZ_BPM,
  WATER_LEVEL,
  WaxRank,
} from '../types/game3d';
import { AssetLibrary, loadAssetLibrary } from './AssetLibrary';
import {
  ExitPortalRig,
  PlagueDoctorRig,
  RealityPrismRig,
  SealRig,
  createExitPortal,
  createGoldenSeal,
  createPlagueDoctor,
  createRealityPrism,
  createStilettoViewmodel,
  createTruthGlassViewmodel,
  createWallSconce,
} from './Meshes';
import {
  applySubsurfaceScattering,
  createCanalWaterMaterial,
  createVolumetricBeamMaterial,
} from './Shaders';
import { ProceduralTextureSet, createProceduralTextures } from './Textures';

interface BridgeRuntime {
  def: BridgeDef;
  solidMesh: THREE.Mesh;
  wireMesh: THREE.LineSegments;
  mistMat: THREE.MeshBasicMaterial;
  solidMat: THREE.MeshStandardMaterial;
  wireMat: THREE.LineBasicMaterial;
  hitbox: THREE.Mesh;
  anchored: boolean;
  graceTimer: number;
  cx: number;
  cz: number;
  w: number;
  d: number;
}

interface AssassinRuntime {
  id: string;
  root: THREE.Group;
  mixer: THREE.AnimationMixer | null;
  actions: Record<string, THREE.AnimationAction>;
  activeAction: THREE.AnimationAction | null;
  revealGroup: THREE.Group;
  daggerMount: THREE.Group | null;
  revealMaterials: (THREE.MeshStandardMaterial | THREE.MeshBasicMaterial)[];
  x: number;
  y: number;
  z: number;
  vy: number;
  rotSpeedX: number;
  rotSpeedZ: number;
  facing: number;
  waypoints: { x: number; z: number }[];
  waypointIndex: number;
  mode: 'patrol' | 'chase' | 'return';
  loseSightTimer: number;
  visionRange: number;
  visionHalfAngle: number;
  alive: boolean;
  falling: boolean;
  splashed: boolean;
  chaseStartIndex: number;
  avoidDir: number;
  stuckTimer: number;
  stunTimer: number;
  coneMat: THREE.MeshBasicMaterial;
  coneLineMat: THREE.LineBasicMaterial;
  dangerRingMat: THREE.MeshBasicMaterial;
  bladeMat: THREE.MeshStandardMaterial;
  stunHalo: THREE.Mesh;
}

interface GuestRuntime {
  root: THREE.Group;
  mixer: THREE.AnimationMixer | null;
  revealGroup: THREE.Group;
  revealMat: THREE.MeshBasicMaterial;
  x: number;
  z: number;
  facing: number;
  waypoints: { x: number; z: number }[];
  wpIndex: number;
  avoidDir: number;
  stuckTimer: number;
  speed: number;
  phaseOffset: number;
}

interface SealRuntime {
  id: string;
  x: number;
  z: number;
  isSovereign: boolean;
  collected: boolean;
  rig: SealRig;
}

interface ShardParticle {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  life: number;
  maxLife: number;
  kind: 'shard' | 'ripple' | 'spark';
  targetPos?: THREE.Vector3;
}

interface CheckpointData {
  x: number;
  z: number;
  yaw: number;
  collectedSealIds: string[];
  eliminatedAssassinIds: string[];
  elapsedAtCheckpoint: number;
}

function normalizeAngle(a: number): number {
  let out = a;
  while (out > Math.PI) out -= Math.PI * 2;
  while (out < -Math.PI) out += Math.PI * 2;
  return out;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function pointInRect(x: number, z: number, r: Rect2D): boolean {
  return x >= r.xMin && x <= r.xMax && z >= r.zMin && z <= r.zMax;
}

function segmentIntersectsBoxXZ(
  x1: number,
  z1: number,
  x2: number,
  z2: number,
  minX: number,
  maxX: number,
  minZ: number,
  maxZ: number
): boolean {
  const dx = x2 - x1;
  const dz = z2 - z1;
  let t0 = 0;
  let t1 = 1;
  const checks: [number, number][] = [
    [-dx, x1 - minX],
    [dx, maxX - x1],
    [-dz, z1 - minZ],
    [dz, maxZ - z1],
  ];
  for (const [p, q] of checks) {
    if (Math.abs(p) < 1e-8) {
      if (q < 0) return false;
    } else {
      const t = q / p;
      if (p < 0) {
        if (t > t1) return false;
        if (t > t0) t0 = t;
      } else {
        if (t < t0) return false;
        if (t < t1) t1 = t;
      }
    }
  }
  return t0 <= t1;
}

function circleIntersectsConeXZ(
  cx: number,
  cz: number,
  cr: number,
  ox: number,
  oz: number,
  yaw: number,
  halfAngle: number,
  range: number
): boolean {
  const fx = -Math.sin(yaw);
  const fz = -Math.cos(yaw);
  const dx = cx - ox;
  const dz = cz - oz;
  const d = Math.hypot(dx, dz);
  if (d <= cr) return true;
  if (d > range + cr) return false;

  const dot = (dx * fx + dz * fz) / d;
  const angle = Math.acos(clamp(dot, -1, 1));
  if (angle <= halfAngle) return true;

  for (const sign of [-1, 1]) {
    const a = yaw + sign * halfAngle;
    const rx = -Math.sin(a) * range;
    const rz = -Math.cos(a) * range;
    const lenSq = rx * rx + rz * rz;
    const t = clamp((dx * rx + dz * rz) / lenSq, 0, 1);
    if (Math.hypot(dx - t * rx, dz - t * rz) <= cr) return true;
  }
  return false;
}

export class MascheraEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private composer: EffectComposer;
  private bloomPass: UnrealBloomPass;
  private textures: ProceduralTextureSet;
  private assets: AssetLibrary | null = null;
  public sound: SoundEngine;
  private onSnapshot: (snap: GameSnapshot3D) => void;
  private onLoadProgress?: (label: string, ratio: number) => void;

  private levelGroup = new THREE.Group();
  private fxGroup = new THREE.Group();
  private dustPoints: THREE.Points | null = null;
  private truthGlass: THREE.Group;
  private stilettoView: THREE.Group;
  private stilettoSlashAnim = 0;
  private shardCharges = 3;
  private readonly shardMaxCharges = 3;
  private shardCooldown = 0;
  private stunFlash = 0;
  private prismRig: RealityPrismRig;
  private bloomSphere: THREE.Mesh;
  private bloomSphereMat: THREE.MeshBasicMaterial;
  private fog: THREE.FogExp2;
  private playerFillLight: THREE.PointLight;

  private level: LevelDef3D = LEVELS_3D[1];
  private levelIndex = 0;
  private mode: GameMode = 'title';
  private bridges: BridgeRuntime[] = [];
  private assassins: AssassinRuntime[] = [];
  private guests: GuestRuntime[] = [];
  private seals: SealRuntime[] = [];
  private sconces: { flame: THREE.Mesh; light?: THREE.PointLight; baseIntensity: number; seed: number }[] = [];
  private chandelierLights: { light: THREE.PointLight; base: number; seed: number }[] = [];
  private heroMasks: THREE.Group[] = [];
  private exitRig: ExitPortalRig | null = null;
  private doctorRig: PlagueDoctorRig | null = null;
  private doctorAngle = 0;
  private particles: ShardParticle[] = [];
  private waterMats: THREE.ShaderMaterial[] = [];
  private volumetricMats: THREE.ShaderMaterial[] = [];
  private mixers: THREE.AnimationMixer[] = [];
  private matCache = new Map<string, THREE.MeshStandardMaterial>();

  private px = 0;
  private pz = 16;
  private py = 0;
  private playerVy = 0;
  private playerYaw = 0;
  private playerPitch = 0;
  private headBobPhase = 0;
  private lastStepSign = 1;
  private keys = new Set<string>();
  private pointerLocked = false;
  private sensitivity = 1.0;
  private isSprinting = false;

  private glassHold = false;
  private glassToggle = false;
  private glassBlend = 0;
  private anchoredBridgeId: string | null = null;
  private targetingBridgeId: string | null = null;
  private lanternHeat = 0;
  private raycaster = new THREE.Raycaster();

  private globalTime = 0;
  private elapsed = 0;
  private takedowns = 0;
  private unmaskedFlash = 0;
  private escapeActive = false;
  private escapeRemaining = ESCAPE_COUNTDOWN;
  private finaleTimer = 0;
  private screenShake = 0;
  private crackTickTimer = 0;
  private caughtWhisper: string = CAUGHT_WHISPERS[0];
  private caughtByCanal = false;
  private rank: WaxRank = 'A';
  private checkpoint: CheckpointData | null = null;
  private completedRanks: Partial<Record<number, WaxRank>> = {};
  private levelTakedowns: Partial<Record<number, number>> = {};
  private subtitleKey = 1;

  private shardGeo = new THREE.OctahedronGeometry(0.11, 0);
  private rippleGeo = new THREE.RingGeometry(0.45, 0.72, 28);
  private emberGeo = new THREE.OctahedronGeometry(0.065, 0);

  private rafId = 0;
  private lastFrameMs = 0;
  private lastSnapTime = 0;
  private contextLost = false;
  private disposed = false;

  constructor(
    container: HTMLElement,
    onSnapshot: (snap: GameSnapshot3D) => void,
    onLoadProgress?: (label: string, ratio: number) => void
  ) {
    this.container = container;
    this.onSnapshot = onSnapshot;
    this.onLoadProgress = onLoadProgress;
    this.sound = new SoundEngine();

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    this.renderer.setSize(container.clientWidth, container.clientHeight);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.88;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    // Real Venetian sunset atmosphere with ultra-gentle golden-hour atmospheric haze
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x283044);
    this.fog = new THREE.FogExp2(0x3a3238, 0.0082);
    this.scene.fog = this.fog;

    this.camera = new THREE.PerspectiveCamera(
      FOV_NORMAL,
      Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
      0.08,
      200
    );
    this.camera.rotation.order = 'YXZ';
    this.scene.add(this.camera);

    this.truthGlass = createTruthGlassViewmodel();
    this.truthGlass.position.set(0.56, -0.5, -0.68);
    this.camera.add(this.truthGlass);

    this.stilettoView = createStilettoViewmodel();
    this.stilettoView.position.set(-0.44, -0.46, -0.58);
    this.stilettoView.rotation.set(0.3, -0.25, -0.4);
    this.camera.add(this.stilettoView);

    this.playerFillLight = new THREE.PointLight(0xffdfb0, 1.5, 11.0, 1.6);
    this.playerFillLight.position.set(0, -0.25, -0.9);
    this.camera.add(this.playerFillLight);

    // Ultra-refined filmic bloom with NaN/Infinity sanitizer pass beforehand!
    // Prevents any single bad GPU/HDR pixel from smearing pure white across the viewport!
    const sanitizeHDRPass = new ShaderPass({
      uniforms: { tDiffuse: { value: null } },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D tDiffuse;
        varying vec2 vUv;
        void main() {
          vec4 c = texture2D(tDiffuse, vUv);
          vec3 rgb = c.rgb;
          // Scrub NaN / Inf values (ANGLE/D3D11 safe check: !(x >= 0.0 && x <= 100.0))
          rgb.r = (rgb.r >= 0.0 && rgb.r <= 6.0) ? rgb.r : 0.0;
          rgb.g = (rgb.g >= 0.0 && rgb.g <= 6.0) ? rgb.g : 0.0;
          rgb.b = (rgb.b >= 0.0 && rgb.b <= 6.0) ? rgb.b : 0.0;
          gl_FragColor = vec4(rgb, 1.0);
        }
      `,
    });

    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.composer.addPass(sanitizeHDRPass);
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(Math.max(1, container.clientWidth), Math.max(1, container.clientHeight)),
      0.08,
      0.24,
      1.85
    );
    this.composer.addPass(this.bloomPass);

    // Physical golden-hour sun + Venetian sunset sky bounce
    const hemi = new THREE.HemisphereLight(0xd9c2a8, 0x4b433b, 0.95);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xffdca8, 1.65);
    sun.position.set(28, 32, 22);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.near = 2;
    sun.shadow.camera.far = 100;
    const d = 32;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
    sun.shadow.bias = -0.0004;
    this.scene.add(sun);

    const skyRim = new THREE.DirectionalLight(0x88b0e8, 0.55);
    skyRim.position.set(-24, 18, -22);
    this.scene.add(skyRim);

    this.textures = createProceduralTextures();
    this.scene.add(this.levelGroup);
    this.scene.add(this.fxGroup);

    this.prismRig = createRealityPrism();
    this.prismRig.root.visible = false;
    this.scene.add(this.prismRig.root);

    this.bloomSphereMat = new THREE.MeshBasicMaterial({
      color: 0xffd27a,
      transparent: true,
      opacity: 0,
      side: THREE.BackSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.bloomSphere = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 24), this.bloomSphereMat);
    this.bloomSphere.visible = false;
    this.scene.add(this.bloomSphere);

    this.rippleGeo.rotateX(-Math.PI / 2);

    this.bindEvents();

    // Stream real CC0 HDRI, 1K PBR textures, rigged humans & Venetian props!
    loadAssetLibrary(this.renderer, (label, ratio) => {
      if (this.disposed) return;
      this.onLoadProgress?.(label, Math.min(0.95, ratio));
    })
      .then((lib) => {
        if (this.disposed) {
          lib.dispose();
          return;
        }
        this.assets = lib;
        this.scene.environment = lib.envMap;
        this.scene.background = lib.skyTexture;
        this.scene.backgroundBlurriness = 0.03;
        this.scene.backgroundIntensity = 0.62;
        this.buildLevel(1, true);
        this.mode = 'title';
        this.onLoadProgress?.('Ready', 1);
        this.emitSnapshot(true);
      })
      .catch((err) => {
        console.warn('Asset load fallback:', err);
        if (!this.disposed) {
          this.buildLevel(1, true);
          this.mode = 'title';
          this.onLoadProgress?.('Ready', 1);
          this.emitSnapshot(true);
        }
      });

    this.lastFrameMs = performance.now();
    this.rafId = requestAnimationFrame(this.loop);
  }

  private bindEvents(): void {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown, { passive: false });
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
    document.addEventListener('mousemove', this.handleMouseMove);
    document.addEventListener('mousedown', this.handleMouseDown);
    document.addEventListener('mouseup', this.handleMouseUp);
    document.addEventListener('contextmenu', this.handleContextMenu);
    document.addEventListener('pointerlockchange', this.handlePointerLockChange);
    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost, false);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.handleContextRestored, false);
  }

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
    this.contextLost = true;
  };

  private handleContextRestored = (): void => {
    this.contextLost = false;
    this.handleResize();
  };

  private handleResize = (): void => {
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.composer.setSize(w, h);
    this.bloomPass.setSize(w, h);
  };

  private handleContextMenu = (e: MouseEvent): void => {
    if (this.mode === 'playing') e.preventDefault();
  };

  private handlePointerLockChange = (): void => {
    const locked = document.pointerLockElement === this.renderer.domElement;
    this.pointerLocked = locked;
    if (!locked) {
      this.keys.clear();
      this.glassHold = false;
    }
    this.emitSnapshot(true);
  };

  private handleBlur = (): void => {
    this.keys.clear();
    this.glassHold = false;
  };

  private handleMouseMove = (e: MouseEvent): void => {
    if (this.mode !== 'playing' || !this.pointerLocked) return;
    if (!Number.isFinite(e.movementX) || !Number.isFinite(e.movementY)) return;
    const scale = 0.0021 * this.sensitivity;
    this.playerYaw = normalizeAngle(this.playerYaw - clamp(e.movementX, -180, 180) * scale);
    this.playerPitch = clamp(
      this.playerPitch - clamp(e.movementY, -180, 180) * scale,
      (-75 * Math.PI) / 180,
      (75 * Math.PI) / 180
    );
  };

  private handleMouseDown = (e: MouseEvent): void => {
    if (this.mode !== 'playing') return;
    const target = e.target as HTMLElement | null;
    if (target && target !== this.renderer.domElement && target.closest('button, input, [data-ui]')) {
      return;
    }
    this.sound.unlock();
    if (!this.pointerLocked) {
      this.requestLock();
      return;
    }
    if (e.button === 2) {
      this.glassHold = true;
      this.sound.playGlassToggle(true);
      this.emitSnapshot(true);
    } else if (e.button === 0) {
      this.handleAnchorAction();
    }
  };

  private handleMouseUp = (e: MouseEvent): void => {
    if (e.button === 2 && this.glassHold) {
      this.glassHold = false;
      if (!this.glassToggle && this.mode === 'playing') {
        this.sound.playGlassToggle(false);
      }
      this.emitSnapshot(true);
    }
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    const code = e.code;
    if (['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code)) {
      e.preventDefault();
    }
    if (code === 'Tab' && !e.repeat) {
      if (this.mode === 'playing') this.pauseGame();
      else if (this.mode === 'paused') this.resumeGame();
      return;
    }
    if (code === 'Escape' && !e.repeat && this.mode === 'paused') {
      this.resumeGame();
      return;
    }
    if (code === 'KeyM' && !e.repeat) {
      this.sound.unlock();
      this.sound.toggleMute();
      this.emitSnapshot(true);
      return;
    }
    if (code === 'KeyR' && !e.repeat) {
      if (this.mode === 'playing' || this.mode === 'caught' || this.mode === 'paused') {
        this.restartLevel();
      } else if (this.mode === 'level_clear') {
        this.restartFullChamber();
      }
      return;
    }
    if (code === 'KeyQ' && !e.repeat && this.mode === 'playing') {
      this.glassToggle = !this.glassToggle;
      this.sound.playGlassToggle(this.isGlassRaised());
      this.emitSnapshot(true);
      return;
    }
    if (code === 'KeyE' && !e.repeat && this.mode === 'playing') {
      this.triggerShardDefense();
      return;
    }
    if ((code === 'Space' || code === 'KeyF') && !e.repeat) {
      if (this.mode === 'playing') {
        if (code === 'Space' && this.anchoredBridgeId) this.shatterAnchor(false);
        else this.handleAnchorAction();
      } else if (this.mode === 'caught') {
        this.restartLevel();
      } else if (this.mode === 'level_clear') {
        this.nextLevel();
      }
      return;
    }
    this.keys.add(code);
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  private isGlassRaised(): boolean {
    return this.glassHold || this.glassToggle;
  }

  public requestLock(): void {
    try {
      const res = this.renderer.domElement.requestPointerLock?.() as unknown as Promise<void> | undefined;
      if (res && typeof res.catch === 'function') res.catch(() => {});
    } catch {
      // ignore
    }
  }

  public releaseLock(): void {
    try {
      if (document.pointerLockElement) document.exitPointerLock?.();
    } catch {
      // ignore
    }
  }

  public setSensitivity(val: number): void {
    this.sensitivity = clamp(val, 0.35, 2.5);
    this.emitSnapshot(true);
  }

  public toggleMute(): void {
    this.sound.unlock();
    this.sound.toggleMute();
    this.emitSnapshot(true);
  }

  public startLevel(index: number): void {
    this.sound.unlock();
    this.levelIndex = clamp(index, 0, LEVELS_3D.length - 1);
    this.checkpoint = null;
    this.buildLevel(this.levelIndex, false);
    this.mode = 'playing';
    this.subtitleKey++;
    this.keys.clear();
    this.glassHold = false;
    this.glassToggle = false;
    this.glassBlend = 0;
    this.requestLock();
    this.emitSnapshot(true);
  }

  public restartLevel(): void {
    this.sound.unlock();
    if (this.checkpoint && this.levelIndex === 3) {
      this.restoreCheckpoint();
      return;
    }
    this.startLevel(this.levelIndex);
  }

  public restartFullChamber(): void {
    this.startLevel(this.levelIndex);
  }

  private restoreCheckpoint(): void {
    const cp = this.checkpoint;
    if (!cp) return;
    this.px = cp.x;
    this.pz = cp.z;
    this.py = 0;
    this.playerVy = 0;
    this.playerYaw = cp.yaw;
    this.playerPitch = 0;
    this.mode = 'playing';
    this.elapsed = cp.elapsedAtCheckpoint;
    this.escapeActive = true;
    this.escapeRemaining = ESCAPE_COUNTDOWN;
    this.anchoredBridgeId = null;
    this.prismRig.root.visible = false;
    this.lanternHeat = 0;
    this.caughtByCanal = false;
    this.keys.clear();
    this.glassHold = false;
    this.glassToggle = false;
    this.fog.color.setHex(0x4a1d1f);
    this.fog.density = 0.011;

    for (const b of this.bridges) {
      b.anchored = false;
      b.graceTimer = 0;
      b.solidMesh.visible = false;
    }
    for (const s of this.seals) {
      s.collected = cp.collectedSealIds.includes(s.id);
      s.rig.root.visible = !s.collected;
    }
    for (const a of this.assassins) {
      const dead = cp.eliminatedAssassinIds.includes(a.id);
      a.alive = !dead;
      a.falling = false;
      a.splashed = false;
      a.root.visible = !dead;
      a.stuckTimer = 0;
      if (!dead) {
        const wp = a.waypoints[a.chaseStartIndex] ?? a.waypoints[0];
        a.x = wp.x;
        a.y = 0;
        a.z = wp.z;
        a.vy = 0;
        a.mode = 'patrol';
        a.waypointIndex = (a.chaseStartIndex + 1) % a.waypoints.length;
        a.root.rotation.set(0, a.facing, 0);
        a.root.position.set(a.x, 0, a.z);
        this.switchAssassinAnim(a, 'walk');
      }
    }
    this.sound.updateLanternHum(0);
    this.sound.playBellToll(0.75);
    this.requestLock();
    this.emitSnapshot(true);
  }

  public pauseGame(): void {
    if (this.mode !== 'playing') return;
    this.mode = 'paused';
    this.keys.clear();
    this.glassHold = false;
    this.sound.updateLanternHum(0);
    this.releaseLock();
    this.emitSnapshot(true);
  }

  public resumeGame(): void {
    if (this.mode !== 'paused') return;
    this.mode = 'playing';
    this.requestLock();
    this.emitSnapshot(true);
  }

  public nextLevel(): void {
    if (this.levelIndex + 1 < LEVELS_3D.length) this.startLevel(this.levelIndex + 1);
    else this.returnToTitle();
  }

  public returnToTitle(): void {
    this.releaseLock();
    this.keys.clear();
    this.glassHold = false;
    this.glassToggle = false;
    this.glassBlend = 0;
    this.mode = 'title';
    this.sound.updateLanternHum(0);
    this.fog.color.setHex(0x3a3238);
    this.fog.density = 0.0082;
    this.buildLevel(1, true);
    this.emitSnapshot(true);
  }

  private clearLevelGroup(): void {
    for (const wm of this.waterMats) wm.dispose();
    this.waterMats = [];
    for (const vm of this.volumetricMats) vm.dispose();
    this.volumetricMats = [];
    for (const m of this.mixers) m.stopAllAction();
    this.mixers = [];

    while (this.levelGroup.children.length > 0) this.levelGroup.remove(this.levelGroup.children[0]);
    while (this.fxGroup.children.length > 0) this.fxGroup.remove(this.fxGroup.children[0]);

    this.bridges = [];
    this.assassins = [];
    this.guests = [];
    this.seals = [];
    this.sconces = [];
    this.chandelierLights = [];
    this.heroMasks = [];
    this.particles = [];
    this.exitRig = null;
    this.doctorRig = null;
    this.dustPoints = null;
    this.prismRig.root.visible = false;
    this.bloomSphere.visible = false;
  }

  private enableAOChannel(geo: THREE.BufferGeometry): void {
    const uv = geo.getAttribute('uv');
    if (uv) geo.setAttribute('uv1', uv.clone());
  }

  private addEdgeAOStrip(x: number, z: number, width: number, depth: number, rotY: number): void {
    const mat = new THREE.MeshBasicMaterial({
      map: this.textures.edgeAO,
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, depth), mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.rotation.z = rotY;
    mesh.position.set(x, 0.012, z);
    this.levelGroup.add(mesh);
  }

  /** Opaque, fast, realistic PBR marble floor (uses real HDRI IBL + roughnessMap instead of heavy double-render Reflectors!). */
  private clonePBRFloorMat(repX: number, repY: number): THREE.MeshStandardMaterial {
    const key = `floor:${repX.toFixed(1)}:${repY.toFixed(1)}`;
    const cached = this.matCache.get(key);
    if (cached) return cached;

    let mat: THREE.MeshStandardMaterial;
    if (this.assets) {
      const p = this.assets.floorPBR;
      const map = p.map.clone();
      const normalMap = p.normalMap.clone();
      const roughnessMap = p.roughnessMap.clone();
      const aoMap = p.aoMap.clone();
      [map, normalMap, roughnessMap, aoMap].forEach((t) => {
        t.needsUpdate = true;
        t.repeat.set(repX, repY);
      });
      mat = new THREE.MeshStandardMaterial({
        map,
        normalMap,
        normalScale: new THREE.Vector2(0.85, 0.85),
        roughnessMap,
        aoMap,
        aoMapIntensity: 1.05,
        roughness: 0.62,
        metalness: 0.08,
        envMapIntensity: 0.38,
      });
    } else {
      const map = this.textures.marble.map.clone();
      map.needsUpdate = true;
      map.repeat.set(repX, repY);
      mat = new THREE.MeshStandardMaterial({
        map,
        roughness: 0.62,
      });
    }
    this.matCache.set(key, mat);
    return mat;
  }

  private clonePBRWallMat(repX: number, repY: number): THREE.MeshStandardMaterial {
    const key = `wall:${repX.toFixed(1)}:${repY.toFixed(1)}`;
    const cached = this.matCache.get(key);
    if (cached) return cached;

    let mat: THREE.MeshStandardMaterial;
    if (this.assets) {
      const p = this.assets.wallPBR;
      const map = p.map.clone();
      const normalMap = p.normalMap.clone();
      const roughnessMap = p.roughnessMap.clone();
      const aoMap = p.aoMap.clone();
      [map, normalMap, roughnessMap, aoMap].forEach((t) => {
        t.needsUpdate = true;
        t.repeat.set(repX, repY);
      });
      mat = new THREE.MeshStandardMaterial({
        map,
        normalMap,
        normalScale: new THREE.Vector2(1.1, 1.1),
        roughnessMap,
        aoMap,
        aoMapIntensity: 1.05,
        roughness: 0.88,
        metalness: 0.04,
        envMapIntensity: 0.72,
      });
    } else {
      const map = this.textures.stone.map.clone();
      map.needsUpdate = true;
      map.repeat.set(repX, repY);
      mat = new THREE.MeshStandardMaterial({ map, roughness: 0.85 });
    }
    this.matCache.set(key, mat);
    return mat;
  }

  private switchAssassinAnim(a: AssassinRuntime, name: 'walk' | 'run' | 'idle'): void {
    const target = a.actions[name] || a.actions['default'];
    if (!target || target === a.activeAction) return;
    target.reset().fadeIn(0.22).play();
    a.activeAction?.fadeOut(0.22);
    a.activeAction = target;
  }

  private buildLevel(index: number, _isTitleBackdrop: boolean): void {
    this.clearLevelGroup();
    const level = LEVELS_3D[index] ?? LEVELS_3D[0];
    this.level = level;

    this.fog.color.setHex(0x3a3238);
    this.fog.density = 0.0082;
    if (this.assets) {
      this.scene.background = this.assets.skyTexture;
    }

    this.px = level.playerStart.x;
    this.pz = level.playerStart.z;
    this.py = 0;
    this.playerVy = 0;
    this.playerYaw = level.playerStart.yaw;
    this.playerPitch = index === 0 ? -0.08 : 0;
    this.camera.rotation.order = 'YXZ';
    this.camera.rotation.set(this.playerPitch, this.playerYaw, 0);
    this.camera.position.set(this.px, PLAYER_EYE_HEIGHT, this.pz);
    this.elapsed = 0;
    this.takedowns = 0;
    this.shardCharges = this.shardMaxCharges;
    this.shardCooldown = 0;
    this.stilettoSlashAnim = 0;
    this.anchoredBridgeId = null;
    this.targetingBridgeId = null;
    this.lanternHeat = 0;
    this.escapeActive = false;
    this.escapeRemaining = ESCAPE_COUNTDOWN;
    this.caughtByCanal = false;
    this.finaleTimer = 0;
    this.doctorAngle = level.plagueDoctor?.initialAngle ?? 0;

    // 1. Opaque High-Performance 1K PBR Venetian Floor Terraces (NO laggy double-render Reflector!)
    const subStoneMat = this.clonePBRWallMat(8, 1);
    const copingMat = new THREE.MeshStandardMaterial({
      color: 0xbda98d,
      roughness: 0.6,
      metalness: 0.08,
    });

    for (const s of level.stones) {
      const w = s.xMax - s.xMin;
      const d = s.zMax - s.zMin;
      const cx = (s.xMin + s.xMax) / 2;
      const cz = (s.zMin + s.zMax) / 2;

      const subSlab = new THREE.Mesh(new THREE.BoxGeometry(w, 2.74, d), subStoneMat);
      subSlab.position.set(cx, -1.41, cz);
      subSlab.receiveShadow = true;
      this.levelGroup.add(subSlab);

      const topGeo = new THREE.PlaneGeometry(w, d);
      this.enableAOChannel(topGeo);
      const topPlane = new THREE.Mesh(topGeo, this.clonePBRFloorMat(w / 5.5, d / 5.5));
      topPlane.rotation.x = -Math.PI / 2;
      topPlane.position.set(cx, 0.0, cz);
      topPlane.receiveShadow = true;
      this.levelGroup.add(topPlane);

      const curb = new THREE.Mesh(new THREE.BoxGeometry(w, 0.1, 0.22), copingMat);
      curb.position.set(cx, 0.05, s.zMin + 0.11);
      this.levelGroup.add(curb);
      const curb2 = curb.clone();
      curb2.position.z = s.zMax - 0.11;
      this.levelGroup.add(curb2);

      this.addEdgeAOStrip(cx, s.zMin + 0.6, w, 1.2, 0);
      this.addEdgeAOStrip(cx, s.zMax - 0.6, w, 1.2, Math.PI);
      this.addEdgeAOStrip(s.xMin + 0.6, cz, d, 1.2, Math.PI / 2);
      this.addEdgeAOStrip(s.xMax - 0.6, cz, d, 1.2, -Math.PI / 2);
    }

    // 2. Single-Pass Animated GLSL fBm Emerald-Sapphire Venetian Lagoon Canals (blazing 60 FPS!)
    if (level.canals.length > 0) {
      const waterShaderMat = createCanalWaterMaterial();
      this.waterMats.push(waterShaderMat);
      for (const c of level.canals) {
        const plane = new THREE.Mesh(new THREE.PlaneGeometry(c.xMax - c.xMin, c.zMax - c.zMin), waterShaderMat);
        plane.rotation.x = -Math.PI / 2;
        plane.position.set((c.xMin + c.xMax) / 2, WATER_LEVEL, (c.zMin + c.zMax) / 2);
        this.levelGroup.add(plane);
      }
    }

    // 3. Open-Air Venetian Palazzo Parapet Walls & Arched Perimeter (OPEN TO REAL VENICE SUNSET SKY!)
    const b = level.bounds;
    const roomW = b.xMax - b.xMin;
    const roomD = b.zMax - b.zMin;
    const wallH = 3.8; // Open-air courtyard parapet showing real sunset skyline!
    const wallThick = 0.9;

    const addParapet = (x: number, z: number, w: number, d: number) => {
      const horiz = w > d;
      const geo = new THREE.BoxGeometry(w, wallH + 2.8, d);
      this.enableAOChannel(geo);
      const wall = new THREE.Mesh(geo, this.clonePBRWallMat((horiz ? w : d) / 4.2, (wallH + 2.8) / 4.2));
      wall.position.set(x, wallH / 2 - 1.4, z);
      wall.receiveShadow = true;
      wall.castShadow = true;
      this.levelGroup.add(wall);

      // Carved stone cornice cap along top of parapet
      const cap = new THREE.Mesh(new THREE.BoxGeometry(w + 0.25, 0.28, d + 0.25), copingMat);
      cap.position.set(x, wallH + 0.14, z);
      cap.castShadow = true;
      this.levelGroup.add(cap);
    };

    addParapet((b.xMin + b.xMax) / 2, b.zMin - wallThick / 2, roomW + wallThick * 2, wallThick);
    addParapet((b.xMin + b.xMax) / 2, b.zMax + wallThick / 2, roomW + wallThick * 2, wallThick);
    addParapet(b.xMin - wallThick / 2, (b.zMin + b.zMax) / 2, wallThick, roomD);
    addParapet(b.xMax + wallThick / 2, (b.zMin + b.zMax) / 2, wallThick, roomD);

    // Detailed Venetian Palazzo Facade Towers & St. Mark Campanile outside perimeter!
    const distantMat = this.clonePBRWallMat(4, 6);
    const roofMat = new THREE.MeshStandardMaterial({ color: 0x703b2e, roughness: 0.86 });
    const winDarkMat = new THREE.MeshStandardMaterial({ color: 0x1e222e, roughness: 0.35, metalness: 0.3 });
    const winGlowMat = new THREE.MeshBasicMaterial({ color: 0xffc97a });
    const towerPositions: [number, number, number, number, number][] = [
      [b.xMin - 18, b.zMin - 14, 14, 22, 14],
      [b.xMax + 18, b.zMin - 12, 16, 19, 14],
      [0, b.zMin - 24, 10, 34, 10], // St. Mark's Campanile silhouette!
      [b.xMin - 22, 6, 12, 16, 22],
      [b.xMax + 22, -4, 12, 18, 22],
    ];
    for (const [tx, tz, tw, th, td] of towerPositions) {
      const tGroup = new THREE.Group();
      tGroup.position.set(tx, -2.5, tz);

      const body = new THREE.Mesh(new THREE.BoxGeometry(tw, th, td), distantMat);
      body.position.y = th / 2;
      tGroup.add(body);

      // Carved travertine cornice floor bands
      const bandCount = Math.max(2, Math.floor(th / 7));
      for (let bi = 1; bi <= bandCount; bi++) {
        const band = new THREE.Mesh(new THREE.BoxGeometry(tw + 0.55, 0.38, td + 0.55), copingMat);
        band.position.y = (bi / bandCount) * th;
        tGroup.add(band);
      }

      // Warm lit & dark arched Venetian facade windows facing inward toward courtyard
      const cols = Math.max(2, Math.floor(tw / 4.2));
      for (let floor = 1; floor < bandCount; floor++) {
        const wy = ((floor - 0.45) / bandCount) * th;
        for (let ci = 0; ci < cols; ci++) {
          const wx = (ci - (cols - 1) / 2) * (tw / (cols + 0.6));
          const lit = (ci + floor + Math.abs(Math.round(tx))) % 3 === 0;
          const win = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 2.2), lit ? winGlowMat : winDarkMat);
          win.position.set(wx, wy, td / 2 + 0.06);
          tGroup.add(win);
          const winBack = win.clone();
          winBack.position.z = -td / 2 - 0.06;
          winBack.rotation.y = Math.PI;
          tGroup.add(winBack);
        }
      }

      // Terracotta hipped roof
      const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.max(tw, td) * 0.68, th * 0.24, 4), roofMat);
      roof.rotation.y = Math.PI / 4;
      roof.position.y = th + th * 0.12;
      tGroup.add(roof);

      this.levelGroup.add(tGroup);
    }

    // 4. Grand Carved Byzantine Columns + Real Horse Statues of St. Mark!
    const contactMat = new THREE.MeshBasicMaterial({ map: this.textures.contactAO, transparent: true, opacity: 0.7, depthWrite: false });
    const colH = 8.4;

    for (const p of level.pillars) {
      const colGeo = new THREE.BoxGeometry(p.w, colH, p.d);
      this.enableAOChannel(colGeo);
      const col = new THREE.Mesh(colGeo, this.clonePBRWallMat(1, 2.2));
      col.position.set(p.x, colH / 2, p.z);
      col.castShadow = true;
      col.receiveShadow = true;
      this.levelGroup.add(col);

      const base = new THREE.Mesh(new THREE.BoxGeometry(p.w + 0.36, 0.45, p.d + 0.36), copingMat);
      base.position.set(p.x, 0.225, p.z);
      this.levelGroup.add(base);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(p.w + 0.44, 0.48, p.d + 0.44), copingMat);
      cap.position.set(p.x, colH + 0.1, p.z);
      this.levelGroup.add(cap);

      const pAO = new THREE.Mesh(new THREE.PlaneGeometry(p.w * 2.5, p.d * 2.5), contactMat);
      pAO.rotation.x = -Math.PI / 2;
      pAO.position.set(p.x, 0.015, p.z);
      this.levelGroup.add(pAO);
    }

    // Place museum-quality Poly Haven horse_statue_01 sculptures flanking the courtyard entrance!
    if (this.assets) {
      const statueSpots: [number, number, number][] = [
        [level.exit.x - 5.2, level.exit.z + 1.2, Math.PI * 0.2],
        [level.exit.x + 5.2, level.exit.z + 1.2, -Math.PI * 0.2],
      ];
      for (const [sx, sz, rotY] of statueSpots) {
        const ped = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.35, 1.9), this.clonePBRWallMat(1, 0.6));
        ped.position.set(sx, 0.675, sz);
        ped.castShadow = true;
        ped.receiveShadow = true;
        this.levelGroup.add(ped);

        const statue = this.assets.cloneProp(this.assets.horseStatue);
        statue.position.set(sx, 1.35, sz);
        statue.rotation.y = rotY;
        this.levelGroup.add(statue);
      }
    }

    // 4b. Soft Diagonal Golden-Hour Volumetric Sun Shafts
    for (let i = 0; i < 2; i++) {
      const rayMat = createVolumetricBeamMaterial({
        color: 0xffd59c,
        opacity: 0.09,
        speed: 0.14 + i * 0.04,
        noiseScale: 3.4,
        edgePower: 2.6,
        invertV: true,
      });
      this.volumetricMats.push(rayMat);
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 3.6, 11.5, 24, 1, true), rayMat);
      shaft.position.set(i === 0 ? -5.5 : 6.0, 5.2, i === 0 ? -6.0 : -16.0);
      shaft.rotation.z = -0.34;
      this.levelGroup.add(shaft);
    }

    // 5. Spectral Bridges (Crystal-marble when anchored, ghostly cyan wireframe inside Truth Glass!)
    for (const bd of level.bridges) {
      const w = bd.xMax - bd.xMin;
      const d = bd.zMax - bd.zMin;
      const cx = (bd.xMin + bd.xMax) / 2;
      const cz = (bd.zMin + bd.zMax) / 2;

      const solidMat = new THREE.MeshStandardMaterial({
        map: this.textures.crystalBridge,
        color: 0x62f5ff,
        emissive: new THREE.Color(0x1b9aaa),
        emissiveIntensity: 0.8,
        roughness: 0.16,
        metalness: 0.45,
        transparent: true,
        opacity: 0.94,
      });
      const solidMesh = new THREE.Mesh(new THREE.BoxGeometry(w, 0.28, d), solidMat);
      solidMesh.position.set(cx, -0.1, cz);
      solidMesh.visible = false;
      this.levelGroup.add(solidMesh);

      const wireMat = new THREE.LineBasicMaterial({ color: 0x38f2ff, transparent: true, opacity: 0 });
      const wireMesh = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(w, 0.26, d)), wireMat);
      wireMesh.position.set(cx, -0.06, cz);
      this.levelGroup.add(wireMesh);

      const mistMat = new THREE.MeshBasicMaterial({ color: 0x38f2ff, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false });
      const mist = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mistMat);
      mist.rotation.x = -Math.PI / 2;
      mist.position.set(cx, 0.02, cz);
      this.levelGroup.add(mist);

      const pinGeo = new THREE.CylinderGeometry(0.14, 0.18, 0.34, 8);
      const pinMat = new THREE.MeshStandardMaterial({ color: 0xb8904a, metalness: 0.72, roughness: 0.38 });
      const horiz = w > d;
      const ends = horiz
        ? [[bd.xMin + 0.2, cz - d / 2 + 0.2], [bd.xMin + 0.2, cz + d / 2 - 0.2], [bd.xMax - 0.2, cz - d / 2 + 0.2], [bd.xMax - 0.2, cz + d / 2 - 0.2]]
        : [[cx - w / 2 + 0.2, bd.zMin + 0.2], [cx + w / 2 - 0.2, bd.zMin + 0.2], [cx - w / 2 + 0.2, bd.zMax - 0.2], [cx + w / 2 - 0.2, bd.zMax - 0.2]];
      for (const [ex, ez] of ends) {
        const pm = new THREE.Mesh(pinGeo, pinMat);
        pm.position.set(ex, 0.17, ez);
        this.levelGroup.add(pm);
      }

      const hitbox = new THREE.Mesh(new THREE.BoxGeometry(w + 0.5, 2.5, d + 0.5), new THREE.MeshBasicMaterial({ visible: false }));
      hitbox.position.set(cx, 0.9, cz);
      hitbox.userData.bridgeId = bd.id;
      this.levelGroup.add(hitbox);

      this.bridges.push({ def: bd, solidMesh, wireMesh, mistMat, solidMat, wireMat, hitbox, anchored: false, graceTimer: 0, cx, cz, w, d });
    }

    // 6. Grounded Venetian Bronze Lamp Posts holding real Poly Haven Lantern_01 (no floating chandeliers in open sky!)
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x2a2522, metalness: 0.78, roughness: 0.36 });
    level.chandeliers.forEach((ch, i) => {
      const nearSeal = level.seals.some((s) => Math.hypot(s.x - ch.x, s.z - ch.z) < 2.2);
      const nearGuest = level.guests.some((g) => Math.hypot(g.x - ch.x, g.z - ch.z) < 2.2);
      const nearDoctor = level.plagueDoctor ? Math.hypot(level.plagueDoctor.x - ch.x, level.plagueDoctor.z - ch.z) < 3.0 : false;
      if (this.assets && this.isOnStone(ch.x, ch.z) && !nearSeal && !nearGuest && !nearDoctor) {
        const post = new THREE.Group();
        post.position.set(ch.x, 0, ch.z);

        const base = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.34, 0.42, 8), poleMat);
        base.position.y = 0.21;
        base.castShadow = true;
        post.add(base);

        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.095, 3.6, 10), poleMat);
        pole.position.y = 2.0;
        pole.castShadow = true;
        post.add(pole);

        const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.12, 0.14, 8), poleMat);
        cap.position.y = 3.82;
        post.add(cap);

        const lanternProp = this.assets.cloneProp(this.assets.lantern);
        lanternProp.position.set(0, 3.88, 0);
        lanternProp.scale.setScalar(1.35);
        post.add(lanternProp);

        if (ch.hasLight) {
          const pl = new THREE.PointLight(0xffcb82, 26, 22, 1.45);
          pl.position.y = 4.1;
          post.add(pl);
          this.chandelierLights.push({ light: pl, base: 26, seed: i * 1.7 });
        }
        this.levelGroup.add(post);
      }
    });

    level.sconces.forEach((sc, i) => {
      const rig = createWallSconce(!!sc.hasLight);
      rig.group.position.set(sc.x, Math.min(sc.y, wallH - 0.6), sc.z);
      rig.group.rotation.y = Math.atan2(sc.nx, sc.nz);
      this.levelGroup.add(rig.group);
      this.sconces.push({ flame: rig.flame, light: rig.light, baseIntensity: 26, seed: i * 1.9 });
    });

    const bannerMat = new THREE.MeshPhysicalMaterial({
      map: this.textures.banner,
      roughness: 0.72,
      sheen: 0.55,
      sheenColor: new THREE.Color(0xc42a46),
      side: THREE.DoubleSide,
    });
    applySubsurfaceScattering(bannerMat, { color: 0xa81c36, intensity: 0.32, power: 2.8, distortion: 0.3, ambient: 0.08 });
    for (const ban of level.banners) {
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1.75, 2.9), bannerMat);
      mesh.position.set(ban.x, 2.25, ban.z);
      mesh.rotation.y = ban.rotY;
      this.levelGroup.add(mesh);
    }

    // 7. Golden Seals + Authentic Museum 3D Venice Mask Centerpiece above Exit!
    for (const sd of level.seals) {
      const rig = createGoldenSeal(!!sd.isSovereign);
      rig.root.position.set(sd.x, 0, sd.z);
      this.levelGroup.add(rig.root);
      this.volumetricMats.push(rig.beamMat);
      this.seals.push({ id: sd.id, x: sd.x, z: sd.z, isSovereign: !!sd.isSovereign, collected: false, rig });
    }

    const exitRig = createExitPortal(level.exit.r, level.exit.style);
    exitRig.root.position.set(level.exit.x, 0, level.exit.z);
    if (level.exit.style === 'balcony') exitRig.root.rotation.y = Math.PI;
    this.levelGroup.add(exitRig.root);
    this.exitRig = exitRig;

    if (this.assets) {
      const heroMask = this.assets.cloneProp(this.assets.veniceMask);
      heroMask.position.set(level.exit.x, level.exit.r + 3.25, level.exit.z);
      heroMask.scale.setScalar(1.25);
      this.levelGroup.add(heroMask);
      this.heroMasks.push(heroMask);
    }

    // 8. Unified Realistic Strolling Venetian Masquerade Guests (ALL people move smoothly!)
    const noblePalette = [0x6e2234, 0x223654, 0x214a3b, 0x453129, 0x4e264f];
    level.guests.forEach((g, idx) => {
      const root = new THREE.Group();
      let mixer: THREE.AnimationMixer | null = null;
      if (this.assets) {
        const dressed = this.assets.cloneMasqueradeHuman(noblePalette[idx % noblePalette.length], false);
        root.add(dressed.root);
        mixer = dressed.mixer;
        const walkAct = dressed.actions['walk'] || dressed.actions['idle'] || dressed.actions['default'];
        if (walkAct) {
          walkAct.time = g.phaseOffset * walkAct.getClip().duration;
          walkAct.timeScale = 0.78 + (idx % 3) * 0.08;
          walkAct.play();
        }
        if (mixer) this.mixers.push(mixer);
      }

      const aoDisc = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.4), contactMat);
      aoDisc.rotation.x = -Math.PI / 2;
      aoDisc.position.y = 0.014;
      root.add(aoDisc);

      const revealGroup = new THREE.Group();
      revealGroup.visible = false;
      const revealMat = new THREE.MeshBasicMaterial({ color: 0x00e5ff, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false });
      const halo = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.64, 28), revealMat);
      halo.rotation.x = -Math.PI / 2;
      halo.position.y = 0.07;
      halo.renderOrder = 10;
      revealGroup.add(halo);
      root.add(revealGroup);

      // Generate a smooth strolling loop staying strictly on the guest's stone terrace!
      const rad = 3.2 + (idx % 2) * 1.4;
      const rawWps = [
        { x: g.x, z: g.z },
        { x: g.x + rad, z: g.z + (idx % 2 === 0 ? 1.8 : -1.8) },
        { x: g.x + rad * 0.3, z: g.z + rad },
        { x: g.x - rad * 0.8, z: g.z + rad * 0.5 },
      ];
      const safeWps = rawWps.filter((pt) => this.isWalkable(pt.x, pt.z, 0.75, false));
      const waypoints = safeWps.length >= 2 ? safeWps : [{ x: g.x, z: g.z }, { x: g.x + 1.4, z: g.z }];

      root.position.set(g.x, 0, g.z);
      root.rotation.y = g.facing;
      this.levelGroup.add(root);
      this.guests.push({
        root,
        mixer,
        revealGroup,
        revealMat,
        x: g.x,
        z: g.z,
        facing: g.facing,
        waypoints,
        wpIndex: 1 % waypoints.length,
        avoidDir: idx % 2 === 0 ? 1 : -1,
        stuckTimer: 0,
        speed: 1.9 + (idx % 3) * 0.25,
        phaseOffset: g.phaseOffset,
      });
    });

    // 9. Unified Realistic Venetian Masquerade Assassins (HIGH-CONTRAST BLOOD-CRIMSON sight cones!)
    level.assassins.forEach((a, idx) => {
      const root = new THREE.Group();
      let mixer: THREE.AnimationMixer | null = null;
      let actions: Record<string, THREE.AnimationAction> = {};
      let activeAction: THREE.AnimationAction | null = null;
      let daggerMount: THREE.Group | null = null;

      if (this.assets) {
        const dressed = this.assets.cloneMasqueradeHuman(noblePalette[(idx + 1) % noblePalette.length], true);
        root.add(dressed.root);
        mixer = dressed.mixer;
        actions = dressed.actions;
        daggerMount = dressed.daggerMount;
        const walkAct = actions['walk'] || actions['default'];
        if (walkAct) {
          walkAct.play();
          activeAction = walkAct;
        }
        if (mixer) this.mixers.push(mixer);
      }

      const aoDisc = new THREE.Mesh(new THREE.PlaneGeometry(1.45, 1.45), contactMat);
      aoDisc.rotation.x = -Math.PI / 2;
      aoDisc.position.y = 0.014;
      root.add(aoDisc);

      // Hidden Truth Glass reveal: bold saturated CRIMSON (NormalBlending — razor-sharp on bright marble!)
      const revealGroup = new THREE.Group();
      revealGroup.visible = false;
      const revealMaterials: (THREE.MeshStandardMaterial | THREE.MeshBasicMaterial)[] = [];

      const bladeMat = new THREE.MeshStandardMaterial({
        color: 0xff1744,
        emissive: new THREE.Color(0xd90429),
        emissiveIntensity: 2.2,
        transparent: true,
        opacity: 0,
      });
      revealMaterials.push(bladeMat);
      const blade = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.58, 4), bladeMat);
      blade.position.set(0, -0.22, -0.05);
      blade.rotation.x = Math.PI;
      if (daggerMount) {
        daggerMount.add(blade);
      } else {
        blade.position.set(0.36, 1.12, -0.35);
        blade.rotation.x = -Math.PI * 0.45;
        revealGroup.add(blade);
      }

      const vr = a.visionRange ?? 15.0;
      const va = a.visionHalfAngle ?? (36 * Math.PI) / 180;
      const shape = new THREE.Shape();
      const borderPts: THREE.Vector3[] = [new THREE.Vector3(0, 0.085, 0)];
      shape.moveTo(0, 0);
      for (let i = 0; i <= 24; i++) {
        const ang = -va + (i / 24) * va * 2;
        const sx = Math.sin(ang) * vr;
        const sy = Math.cos(ang) * vr;
        shape.lineTo(sx, sy);
        borderPts.push(new THREE.Vector3(sx, 0.085, -sy));
      }
      shape.closePath();

      // NormalBlending deep crimson floor fill (pops clearly even over bright ivory marble!)
      const coneMat = new THREE.MeshBasicMaterial({
        color: 0xd90429,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.NormalBlending,
      });
      revealMaterials.push(coneMat);
      const cone = new THREE.Mesh(new THREE.ShapeGeometry(shape), coneMat);
      cone.rotation.x = -Math.PI / 2;
      cone.position.y = 0.075;
      cone.renderOrder = 11;
      revealGroup.add(cone);

      // Bold glowing red perimeter outline around the floor cone
      const coneLineMat = new THREE.LineBasicMaterial({
        color: 0xff1744,
        transparent: true,
        opacity: 0,
      });
      const coneBorder = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(borderPts), coneLineMat);
      coneBorder.renderOrder = 12;
      revealGroup.add(coneBorder);

      // Saturated crimson danger ring directly under killer's boots
      const dangerRingMat = new THREE.MeshBasicMaterial({
        color: 0xd90429,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.NormalBlending,
      });
      revealMaterials.push(dangerRingMat);
      const dangerRing = new THREE.Mesh(new THREE.RingGeometry(0.48, 0.72, 32), dangerRingMat);
      dangerRing.rotation.x = -Math.PI / 2;
      dangerRing.position.y = 0.085;
      dangerRing.renderOrder = 12;
      revealGroup.add(dangerRing);
      root.add(revealGroup);

      // Orbiting cyan stun crystal ring (visible only while stunned by player's E Glass Ward!)
      const stunHalo = new THREE.Mesh(
        new THREE.TorusGeometry(0.42, 0.025, 8, 24),
        new THREE.MeshBasicMaterial({ color: 0x38f2ff })
      );
      stunHalo.rotation.x = Math.PI / 2;
      stunHalo.position.y = 2.15;
      stunHalo.visible = false;
      root.add(stunHalo);

      const start = a.waypoints[0];
      const facing = a.initialFacing ?? 0;
      root.position.set(start.x, 0, start.z);
      root.rotation.y = facing;
      this.levelGroup.add(root);

      this.assassins.push({
        id: a.id,
        root,
        mixer,
        actions,
        activeAction,
        revealGroup,
        daggerMount,
        revealMaterials,
        x: start.x,
        y: 0,
        z: start.z,
        vy: 0,
        rotSpeedX: (Math.random() - 0.5) * 4,
        rotSpeedZ: (Math.random() - 0.5) * 4,
        facing,
        waypoints: a.waypoints,
        waypointIndex: a.waypoints.length > 1 ? 1 : 0,
        mode: 'patrol',
        loseSightTimer: 0,
        visionRange: vr,
        visionHalfAngle: va,
        alive: true,
        falling: false,
        splashed: false,
        chaseStartIndex: a.chaseStartIndex ?? 0,
        avoidDir: idx % 2 === 0 ? 1 : -1,
        stuckTimer: 0,
        stunTimer: 0,
        coneMat,
        coneLineMat,
        dangerRingMat,
        bladeMat,
        stunHalo,
      });
    });

    // 10. Plague Doctor (with real Poly Haven Lantern_01 prop mounted on his hand!)
    if (level.plagueDoctor) {
      const pd = level.plagueDoctor;
      const rig = createPlagueDoctor(pd.plinthRadius, pd.lanternRange, pd.lanternFovRad, this.textures.contactAO);
      if (this.assets) {
        const realLantern = this.assets.cloneProp(this.assets.lantern);
        realLantern.position.set(0.28, 1.02, -0.66);
        rig.rotor.add(realLantern);
      }
      rig.root.position.set(pd.x, 0, pd.z);
      rig.rotor.rotation.y = this.doctorAngle;
      this.levelGroup.add(rig.root);
      this.volumetricMats.push(rig.coneMat);
      this.doctorRig = rig;
    }

    // 11. Subtle Golden Evening Dust Motes
    const count = 180;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = b.xMin + Math.random() * roomW;
      positions[i * 3 + 1] = 0.5 + Math.random() * 8.5;
      positions[i * 3 + 2] = b.zMin + Math.random() * roomD;
    }
    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const dustMat = new THREE.PointsMaterial({
      color: 0xf7d89c,
      map: this.textures.dustSprite,
      size: 0.16,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.dustPoints = new THREE.Points(dustGeo, dustMat);
    this.levelGroup.add(this.dustPoints);
  }

  /** Defensive Venetian Glass Ward / Stiletto counter burst (E key) — stuns nearby killers! */
  public triggerShardDefense(): void {
    if (this.mode !== 'playing' || this.shardCharges <= 0 || this.shardCooldown > 0) return;
    this.sound.unlock();
    this.shardCharges--;
    this.shardCooldown = 0.65;
    this.stilettoSlashAnim = 1.0;
    this.screenShake = Math.max(this.screenShake, 0.14);
    this.sound.playShardDefend();

    const fx = -Math.sin(this.playerYaw);
    const fz = -Math.cos(this.playerYaw);
    const burstPos = new THREE.Vector3(this.px + fx * 2.2, 1.35, this.pz + fz * 2.2);
    this.spawnGlassBurst(burstPos, 22, 'out', 0x38f2ff);

    let stunnedAny = false;
    for (const a of this.assassins) {
      if (!a.alive || a.falling) continue;
      const dx = a.x - this.px;
      const dz = a.z - this.pz;
      const d = Math.hypot(dx, dz);
      // Generous 6.8m cone in front (or very close 2.6m all-around defensive push!)
      const dot = d > 1e-4 ? (dx * fx + dz * fz) / d : 1;
      if (d <= 2.6 || (d <= 6.8 && dot > 0.25)) {
        a.stunTimer = 3.5;
        a.mode = 'patrol';
        a.loseSightTimer = 0;
        a.stunHalo.visible = true;
        this.switchAssassinAnim(a, 'idle');
        this.spawnGlassBurst(new THREE.Vector3(a.x, 1.45, a.z), 16, 'out', 0x38f2ff);
        // Gentle knockback along look direction (can even knock stunned killers onto/off unpinned bridges!)
        const pushX = a.x + (dx / Math.max(0.1, d)) * 1.1;
        const pushZ = a.z + (dz / Math.max(0.1, d)) * 1.1;
        if (this.isWalkable(pushX, pushZ, ENEMY_RADIUS * 0.9, false)) {
          a.x = pushX;
          a.z = pushZ;
        }
        stunnedAny = true;
      }
    }
    if (stunnedAny) {
      this.stunFlash++;
    }
    this.emitSnapshot(true);
  }

  private handleAnchorAction(): void {
    const targetId = this.targetingBridgeId;
    if (targetId && targetId !== this.anchoredBridgeId) {
      if (this.anchoredBridgeId) this.shatterAnchor(false, true);
      this.anchorBridge(targetId);
    } else if (this.anchoredBridgeId) {
      this.shatterAnchor(false, false);
    }
  }

  private anchorBridge(bridgeId: string): void {
    const b = this.bridges.find((x) => x.def.id === bridgeId);
    if (!b) return;
    b.anchored = true;
    b.graceTimer = 0;
    b.solidMesh.visible = true;
    b.solidMat.emissive.setHex(0x1b9aaa);
    b.solidMat.emissiveIntensity = 0.85;
    this.anchoredBridgeId = bridgeId;
    this.lanternHeat = 0;
    this.prismRig.root.position.set(b.cx, 0, b.cz);
    this.prismRig.root.visible = true;
    this.spawnGlassBurst(new THREE.Vector3(b.cx, 1.45, b.cz), 24, 'out', 0x38f2ff);
    this.sound.playAnchor();
    this.emitSnapshot(true);
  }

  private shatterAnchor(byLantern: boolean, silentReplace = false): void {
    if (!this.anchoredBridgeId) return;
    const b = this.bridges.find((x) => x.def.id === this.anchoredBridgeId);
    this.anchoredBridgeId = null;
    this.lanternHeat = 0;
    this.sound.updateLanternHum(0);
    this.prismRig.root.visible = false;

    if (b) {
      b.anchored = false;
      if (pointInRect(this.px, this.pz, b.def) && !this.isOnStone(this.px, this.pz)) {
        b.graceTimer = PLAYER_GRACE_TIME;
        b.solidMesh.visible = true;
      } else {
        b.solidMesh.visible = false;
      }
      this.spawnGlassBurst(new THREE.Vector3(b.cx, 1.45, b.cz), byLantern ? 28 : 20, byLantern ? 'out' : 'in', byLantern ? 0xffb020 : 0x38f2ff);
    }
    if (byLantern) {
      this.screenShake = Math.max(this.screenShake, 0.25);
      this.sound.playShatter(true);
    } else if (!silentReplace) {
      this.sound.playShatter(false);
    }
    this.checkAssassinDrops();
    this.emitSnapshot(true);
  }

  private checkAssassinDrops(): void {
    for (const a of this.assassins) {
      if (!a.alive || a.falling) continue;
      if (this.isOverCanal(a.x, a.z) && !this.isOnStone(a.x, a.z) && !this.isOnAnchoredBridge(a.x, a.z)) {
        a.falling = true;
        a.vy = 0.6;
        a.revealGroup.visible = true;
        for (const m of a.revealMaterials) m.opacity = 0.9;
      }
    }
  }

  private isOnStone(x: number, z: number): boolean {
    for (const s of this.level.stones) if (pointInRect(x, z, s)) return true;
    return false;
  }

  private isOverCanal(x: number, z: number): boolean {
    for (const c of this.level.canals) if (pointInRect(x, z, c)) return true;
    return false;
  }

  private isOnAnchoredBridge(x: number, z: number): boolean {
    for (const b of this.bridges) if (b.anchored && pointInRect(x, z, b.def)) return true;
    return false;
  }

  private isWalkable(x: number, z: number, radius: number, includeGrace: boolean): boolean {
    const b = this.level.bounds;
    if (x - radius < b.xMin || x + radius > b.xMax || z - radius < b.zMin || z + radius > b.zMax) return false;
    for (const p of this.level.pillars) {
      const nx = clamp(x, p.x - p.w / 2, p.x + p.w / 2);
      const nz = clamp(z, p.z - p.d / 2, p.z + p.d / 2);
      if (Math.hypot(x - nx, z - nz) < radius) return false;
    }
    if (this.level.plagueDoctor) {
      const pd = this.level.plagueDoctor;
      if (Math.hypot(x - pd.x, z - pd.z) < pd.plinthRadius + radius) return false;
    }
    const ok = (sx: number, sz: number) => {
      if (this.isOnStone(sx, sz)) return true;
      for (const br of this.bridges) {
        if ((br.anchored || (includeGrace && br.graceTimer > 0)) && pointInRect(sx, sz, br.def)) return true;
      }
      return false;
    };
    if (!ok(x, z)) return false;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      if (!ok(x + Math.cos(a) * radius * 0.72, z + Math.sin(a) * radius * 0.72)) return false;
    }
    return true;
  }

  private hasLineOfSight(x1: number, z1: number, x2: number, z2: number): boolean {
    for (const p of this.level.pillars) {
      if (segmentIntersectsBoxXZ(x1, z1, x2, z2, p.x - p.w / 2, p.x + p.w / 2, p.z - p.d / 2, p.z + p.d / 2)) {
        return false;
      }
    }
    return true;
  }

  private waltzBob(offset: number): number {
    const beatsPerSec = WALTZ_BPM / 60;
    const phase = (this.globalTime * beatsPerSec + offset) % 3;
    const beatFrac = phase % 1;
    return Math.abs(Math.sin(beatFrac * Math.PI)) * (phase < 1 ? 0.08 : 0.04);
  }

  private loop = (nowMs: number): void => {
    if (this.disposed) return;
    const dt = Math.min(Math.max((nowMs - this.lastFrameMs) / 1000, 0), 0.05);
    this.lastFrameMs = nowMs;
    if (!this.contextLost) {
      this.update(dt);
      this.composer.render();
    }
    this.rafId = requestAnimationFrame(this.loop);
  };

  private update(dt: number): void {
    this.globalTime += dt;

    // Advance ALL real skeletal AnimationMixers!
    for (const m of this.mixers) m.update(dt);

    for (const wm of this.waterMats) wm.uniforms.uTime.value = this.globalTime;
    for (const vm of this.volumetricMats) vm.uniforms.uTime.value = this.globalTime;

    for (const ch of this.chandelierLights) {
      ch.light.intensity = ch.base * (0.93 + Math.sin(this.globalTime * 4.5 + ch.seed) * 0.07);
    }
    for (const sc of this.sconces) {
      const f = 0.88 + Math.sin(this.globalTime * 6.5 + sc.seed) * 0.09;
      sc.flame.scale.set(0.8 * f, 1.5 * f, 0.8 * f);
      if (sc.light) sc.light.intensity = sc.baseIntensity * f;
    }
    for (const hm of this.heroMasks) {
      hm.rotation.y += dt * 0.35;
      hm.position.y = this.level.exit.r + 3.25 + Math.sin(this.globalTime * 1.4) * 0.16;
    }

    if (this.dustPoints) {
      const attr = this.dustPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < attr.count; i++) {
        let y = attr.getY(i) + dt * 0.15;
        if (y > 9.2) y = 0.4;
        attr.setY(i, y);
      }
      attr.needsUpdate = true;
    }

    const showGlass = this.glassBlend;
    for (const s of this.seals) {
      if (s.collected) continue;
      s.rig.core.rotation.y += dt * (s.isSovereign ? 1.4 : 1.0);
      s.rig.core.position.y = (s.isSovereign ? 1.85 : 1.5) + Math.sin(this.globalTime * 2.6 + s.x) * 0.16;
      s.rig.beamMat.uniforms.uOpacity.value = (s.isSovereign ? 0.3 : 0.14) + showGlass * 0.32;
    }

    if (this.exitRig) {
      const unlocked = this.seals.every((s) => s.collected);
      this.exitRig.veilMat.color.setHex(unlocked ? 0xe5b869 : 0x5c7296);
      this.exitRig.veilMat.opacity = unlocked ? 0.38 + Math.sin(this.globalTime * 3.5) * 0.12 : 0.2;
      this.exitRig.light.intensity = unlocked ? 24 + Math.sin(this.globalTime * 4.2) * 5 : 8;
    }

    this.updateParticles(dt);

    // Grand open-air Venetian sunset Title Screen orbit (unobstructed center nave — zero poles crossing frame!)
    if (this.mode === 'title') {
      const a = this.globalTime * 0.08;
      this.camera.position.set(Math.sin(a) * 4.2, 2.75 + Math.sin(this.globalTime * 0.3) * 0.14, 14.5 + Math.cos(a) * 2.2);
      this.camera.lookAt(0, 1.65, -8.0);
      this.truthGlass.visible = false;
      this.stilettoView.visible = false;
      this.updateWaltzingGuests(dt);
      return;
    }

    this.truthGlass.visible = true;

    const targetGlass = this.mode === 'playing' && this.isGlassRaised() ? 1 : 0;
    this.glassBlend += (targetGlass - this.glassBlend) * Math.min(1, dt * 11);

    // Dynamic GTA-style FOV + upgraded Truth Glass optical zoom (72° -> 58°)
    const baseFov = this.isSprinting && this.mode === 'playing' ? FOV_NORMAL + 5 : FOV_NORMAL;
    const targetFov = baseFov + (58 - baseFov) * this.glassBlend;
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov += (targetFov - this.camera.fov) * Math.min(1, dt * 9);
      this.camera.updateProjectionMatrix();
    }

    // Subtle engraved compass ticks rotation inside Truth Glass while raised
    const ticks = this.truthGlass.getObjectByName('compassTicks');
    if (ticks) ticks.rotation.z += dt * (this.glassBlend > 0.5 ? 0.16 : 0.03);

    this.truthGlass.position.set(0.56 * (1 - this.glassBlend), -0.5 * (1 - this.glassBlend), -0.68 + 0.31 * this.glassBlend);
    this.truthGlass.rotation.z = 0.28 * (1 - this.glassBlend);

    // First-person Venetian Stiletto slash animation on E!
    this.shardCooldown = Math.max(0, this.shardCooldown - dt);
    this.stilettoSlashAnim = Math.max(0, this.stilettoSlashAnim - dt * 3.8);
    const slash = Math.sin(this.stilettoSlashAnim * Math.PI);
    this.stilettoView.visible = this.mode === 'playing';
    this.stilettoView.position.set(-0.44 + slash * 0.34, -0.46 + slash * 0.14, -0.58 - slash * 0.16);
    this.stilettoView.rotation.set(0.3 - slash * 0.55, -0.25 + slash * 0.6, -0.4 - slash * 1.15);

    for (const b of this.bridges) {
      if (!b.anchored) {
        b.wireMat.opacity = this.glassBlend * 0.92;
        b.mistMat.opacity = this.glassBlend * 0.26;
      } else {
        b.wireMat.opacity = 0.42;
        b.mistMat.opacity = 0;
      }
    }
    for (const g of this.guests) {
      g.revealGroup.visible = this.glassBlend > 0.04;
      g.revealMat.opacity = this.glassBlend * 0.68;
    }
    for (const a of this.assassins) {
      if (!a.alive || a.falling) continue;
      const show = this.glassBlend > 0.04 || a.stunTimer > 0;
      a.revealGroup.visible = show;
      if (a.daggerMount) a.daggerMount.visible = this.glassBlend > 0.04;
      const coneAlpha = this.glassBlend * (a.mode === 'chase' ? 0.62 : 0.44);
      a.coneMat.opacity = a.stunTimer > 0 ? 0 : coneAlpha;
      a.coneLineMat.opacity = a.stunTimer > 0 ? 0 : this.glassBlend * 0.95;
      a.dangerRingMat.opacity = Math.max(this.glassBlend * 0.88, a.mode === 'chase' ? 0.5 : 0);
      a.bladeMat.opacity = this.glassBlend;
      a.stunHalo.visible = a.stunTimer > 0;
      if (a.stunTimer > 0) a.stunHalo.rotation.z += dt * 4.5;
    }

    if (this.prismRig.root.visible) {
      this.prismRig.crystal.rotation.y += dt * 1.9;
      this.prismRig.crystal.rotation.x += dt * 0.9;
      this.prismRig.crystal.position.y = 1.45 + Math.sin(this.globalTime * 3.2) * 0.12;
      this.prismRig.outerRing.rotation.z -= dt * 1.2;
      this.prismRig.floorRing.rotation.z += dt * 0.6;
      const hot = this.lanternHeat / LANTERN_SHATTER_TIME;
      this.prismRig.crystalMat.color.setHex(hot > 0.1 ? 0xffb020 : 0x38f2ff);
      this.prismRig.crystalMat.emissive.setHex(hot > 0.1 ? 0xffb020 : 0x38f2ff);
      this.prismRig.light.color.setHex(hot > 0.1 ? 0xffb020 : 0x38f2ff);
    }

    if (this.mode === 'finale') {
      this.updateFinale(dt);
      return;
    }
    if (this.mode !== 'playing') {
      this.sound.updateLanternHum(0);
      this.updateWaltzingGuests(dt);
      return;
    }

    this.elapsed += dt;
    this.screenShake = Math.max(0, this.screenShake - dt * 1.2);
    this.updateWaltzingGuests(dt);
    this.updatePlayer(dt);
    this.updateRaycastTarget();
    this.updateBridgeGrace(dt);
    this.updatePlagueDoctor(dt);
    this.updateAssassins(dt);
    this.checkSealsAndExit();

    if (this.escapeActive && this.mode === 'playing') {
      this.escapeRemaining = Math.max(0, this.escapeRemaining - dt);
      if (this.escapeRemaining <= 0) this.triggerCaught('The twelfth bell fell before your escape.', false);
    }
    if (this.globalTime - this.lastSnapTime >= 0.06) this.emitSnapshot(false);
  }

  private updateWaltzingGuests(dt = 0.016): void {
    const bob = this.waltzBob(0);
    for (const g of this.guests) {
      if (g.waypoints.length >= 2) {
        const wp = g.waypoints[g.wpIndex];
        const dx = wp.x - g.x;
        const dz = wp.z - g.z;
        const d = Math.hypot(dx, dz);
        if (d < 0.5) {
          g.wpIndex = (g.wpIndex + 1) % g.waypoints.length;
        } else {
          const baseAng = Math.atan2(dx, dz);
          const step = Math.min(d, g.speed * dt);
          const prevX = g.x;
          const prevZ = g.z;
          const offsets = [0, g.avoidDir * 0.6, -g.avoidDir * 0.6, g.avoidDir * 1.2, -g.avoidDir * 1.2];
          let chosenAng = baseAng;
          for (const off of offsets) {
            const ang = baseAng + off;
            const nx = g.x + Math.sin(ang) * step;
            const nz = g.z + Math.cos(ang) * step;
            if (this.isWalkable(nx, nz, 0.52, false)) {
              g.x = nx;
              g.z = nz;
              chosenAng = ang;
              if (off !== 0) g.avoidDir = off > 0 ? 1 : -1;
              break;
            }
          }
          if (Math.hypot(g.x - prevX, g.z - prevZ) < g.speed * dt * 0.15) {
            g.stuckTimer += dt;
            if (g.stuckTimer > 0.6) {
              g.stuckTimer = 0;
              g.avoidDir *= -1;
              g.wpIndex = (g.wpIndex + 1) % g.waypoints.length;
            }
          } else {
            g.stuckTimer = Math.max(0, g.stuckTimer - dt);
          }
          const desired = Math.atan2(-Math.sin(chosenAng), -Math.cos(chosenAng));
          g.facing = normalizeAngle(g.facing + clamp(normalizeAngle(desired - g.facing), -dt * 4.2, dt * 4.2));
        }
      }
      g.root.position.set(g.x, bob * 0.18, g.z);
      g.root.rotation.y = g.facing;
    }
  }

  private updatePlayer(dt: number): void {
    if (this.py < 0) {
      this.playerVy -= 18 * dt;
      this.py += this.playerVy * dt;
      this.camera.position.set(this.px, PLAYER_EYE_HEIGHT + this.py, this.pz);
      if (this.py < -2.4) this.triggerCaught('The lagoon swallows what glass forgets.', true);
      return;
    }

    let forward = 0;
    let strafe = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) forward += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) forward -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) strafe += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) strafe -= 1;

    const moving = forward !== 0 || strafe !== 0;
    const sprinting = moving && (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight'));
    this.isSprinting = sprinting;
    const speed = sprinting ? PLAYER_SPRINT_SPEED : PLAYER_WALK_SPEED;

    let bobY = 0;
    if (moving) {
      const len = Math.hypot(forward, strafe);
      forward /= len;
      strafe /= len;
      const fx = -Math.sin(this.playerYaw);
      const fz = -Math.cos(this.playerYaw);
      const rx = Math.cos(this.playerYaw);
      const rz = -Math.sin(this.playerYaw);
      const nx = this.px + (fx * forward + rx * strafe) * speed * dt;
      const nz = this.pz + (fz * forward + rz * strafe) * speed * dt;

      if (this.isWalkable(nx, nz, PLAYER_RADIUS, true)) {
        this.px = nx;
        this.pz = nz;
      } else if (this.isWalkable(nx, this.pz, PLAYER_RADIUS, true)) {
        this.px = nx;
      } else if (this.isWalkable(this.px, nz, PLAYER_RADIUS, true)) {
        this.pz = nz;
      }

      this.headBobPhase += dt * (sprinting ? 12.2 : 8.8);
      bobY = Math.sin(this.headBobPhase) * (sprinting ? 0.068 : 0.042);
      const stepSign = Math.cos(this.headBobPhase) >= 0 ? 1 : -1;
      if (stepSign !== this.lastStepSign) {
        this.lastStepSign = stepSign;
        if (stepSign === 1) this.sound.playFootstep(sprinting);
      }
    }

    const shakeX = this.screenShake > 0 ? (Math.random() - 0.5) * this.screenShake : 0;
    const shakeY = this.screenShake > 0 ? (Math.random() - 0.5) * this.screenShake : 0;
    this.camera.position.set(this.px + shakeX, PLAYER_EYE_HEIGHT + bobY + shakeY, this.pz);
    this.camera.rotation.order = 'YXZ';
    this.camera.rotation.set(this.playerPitch, this.playerYaw, 0);
  }

  private updateRaycastTarget(): void {
    if (this.bridges.length === 0) {
      this.targetingBridgeId = null;
      return;
    }
    this.raycaster.setFromCamera(new THREE.Vector2(0, 0), this.camera);
    this.raycaster.far = ANCHOR_MAX_RANGE;
    const hits = this.raycaster.intersectObjects(this.bridges.map((b) => b.hitbox), false);
    this.targetingBridgeId = hits.length > 0 ? (hits[0].object.userData.bridgeId as string) : null;
  }

  private updateBridgeGrace(dt: number): void {
    for (const b of this.bridges) {
      if (b.graceTimer > 0) {
        b.graceTimer = Math.max(0, b.graceTimer - dt);
        b.solidMesh.visible = Math.sin(this.globalTime * 55) > -0.2;
        b.solidMat.emissive.setHex(0xff2e55);
        b.solidMat.emissiveIntensity = 1.6;
        this.crackTickTimer -= dt;
        if (this.crackTickTimer <= 0) {
          this.crackTickTimer = 0.14;
          this.sound.playCrackTick();
        }
        if (b.graceTimer === 0) {
          b.solidMesh.visible = false;
          if (this.isOverCanal(this.px, this.pz) && !this.isOnStone(this.px, this.pz) && !this.isOnAnchoredBridge(this.px, this.pz)) {
            this.py = -0.05;
            this.playerVy = 0;
            this.sound.playTakedown();
          }
        }
      }
    }
  }

  private updatePlagueDoctor(dt: number): void {
    const pd = this.level.plagueDoctor;
    if (!pd || !this.doctorRig) {
      this.lanternHeat = 0;
      this.sound.updateLanternHum(0);
      return;
    }
    this.doctorAngle = normalizeAngle(this.doctorAngle + pd.lanternSpeed * dt);
    this.doctorRig.rotor.rotation.y = this.doctorAngle;

    if (this.anchoredBridgeId) {
      const br = this.bridges.find((b) => b.def.id === this.anchoredBridgeId);
      if (br) {
        const hit = circleIntersectsConeXZ(br.cx, br.cz, 1.45, pd.x, pd.z, this.doctorAngle, pd.lanternFovRad / 2, pd.lanternRange);
        if (hit) {
          this.lanternHeat = Math.min(LANTERN_SHATTER_TIME, this.lanternHeat + dt);
          this.doctorRig.coneMat.uniforms.uOpacity.value = 0.62;
          if (Math.random() < 0.7) this.spawnSpark(br.cx + (Math.random() - 0.5) * 0.8, 1.45, br.cz + (Math.random() - 0.5) * 0.8);
          if (this.lanternHeat >= LANTERN_SHATTER_TIME) {
            this.shatterAnchor(true);
            return;
          }
        } else {
          this.doctorRig.coneMat.uniforms.uOpacity.value = 0.44;
          this.lanternHeat = Math.max(0, this.lanternHeat - dt * 1.8);
        }
        this.sound.updateLanternHum(this.lanternHeat / LANTERN_SHATTER_TIME);
        return;
      }
    }
    this.doctorRig.coneMat.uniforms.uOpacity.value = 0.44;
    this.lanternHeat = Math.max(0, this.lanternHeat - dt * 2.5);
    this.sound.updateLanternHum(0);
  }

  private updateAssassins(dt: number): void {
    const chaseSpeed = this.escapeActive ? ENEMY_ESCAPE_SPEED : ENEMY_CHASE_SPEED;

    for (const a of this.assassins) {
      if (!a.alive) continue;

      if (a.falling) {
        a.vy -= 18 * dt;
        a.y += a.vy * dt;
        a.root.position.set(a.x, a.y, a.z);
        a.root.rotation.x += a.rotSpeedX * dt;
        a.root.rotation.z += a.rotSpeedZ * dt;
        if (!a.splashed && a.y <= WATER_LEVEL + 0.15) {
          a.splashed = true;
          this.takedowns++;
          this.unmaskedFlash++;
          this.screenShake = Math.max(this.screenShake, 0.2);
          this.spawnCanalSplash(a.x, a.z);
          this.sound.playTakedown();
          this.emitSnapshot(true);
        }
        if (a.y < WATER_LEVEL - 2.2) {
          a.alive = false;
          a.root.visible = false;
        }
        continue;
      }

      if (this.isOverCanal(a.x, a.z) && !this.isOnStone(a.x, a.z) && !this.isOnAnchoredBridge(a.x, a.z)) {
        a.falling = true;
        a.vy = 0.5;
        continue;
      }

      // Stunned by player's E Glass Ward burst!
      if (a.stunTimer > 0) {
        a.stunTimer = Math.max(0, a.stunTimer - dt);
        a.root.position.set(a.x, 0, a.z);
        a.root.rotation.y = a.facing;
        if (a.stunTimer === 0) {
          a.stunHalo.visible = false;
          this.switchAssassinAnim(a, 'walk');
        }
        continue;
      }

      const dxp = this.px - a.x;
      const dzp = this.pz - a.z;
      const distP = Math.hypot(dxp, dzp);
      const fx = -Math.sin(a.facing);
      const fz = -Math.cos(a.facing);
      const angle = distP > 1e-4 ? Math.acos(clamp((dxp * fx + dzp * fz) / distP, -1, 1)) : 0;
      const seesPlayer =
        this.py >= -0.1 &&
        distP <= a.visionRange &&
        angle <= a.visionHalfAngle &&
        this.hasLineOfSight(a.x, a.z, this.px, this.pz);

      if (seesPlayer) {
        a.mode = 'chase';
        a.loseSightTimer = 0;
      } else if (a.mode === 'chase') {
        a.loseSightTimer += dt;
        if (a.loseSightTimer >= ENEMY_LOSE_SIGHT_TIME) {
          a.mode = 'return';
          a.loseSightTimer = 0;
        }
      }

      this.switchAssassinAnim(a, a.mode === 'chase' ? 'run' : 'walk');

      let tx = a.x;
      let tz = a.z;
      let speed = ENEMY_PATROL_SPEED;
      if (a.mode === 'chase') {
        tx = this.px;
        tz = this.pz;
        speed = chaseSpeed;
      } else if (a.waypoints.length > 0) {
        const wp = a.waypoints[a.waypointIndex];
        tx = wp.x;
        tz = wp.z;
        if (Math.hypot(tx - a.x, tz - a.z) < 0.45) {
          a.mode = 'patrol';
          a.waypointIndex = (a.waypointIndex + 1) % a.waypoints.length;
        }
      }

      const dx = tx - a.x;
      const dz = tz - a.z;
      const d = Math.hypot(dx, dz);
      const prevX = a.x;
      const prevZ = a.z;

      if (d > 0.08) {
        const baseAngle = Math.atan2(dx, dz);
        const step = Math.min(d, speed * dt);
        const testRadius = ENEMY_RADIUS * 0.92;
        const offsets = [0, a.avoidDir * 0.52, -a.avoidDir * 0.52, a.avoidDir * 1.05, -a.avoidDir * 1.05, a.avoidDir * 1.57, -a.avoidDir * 1.57, a.avoidDir * 2.1, -a.avoidDir * 2.1];
        let chosenAngle = baseAngle;
        let moved = false;
        for (const off of offsets) {
          const ang = baseAngle + off;
          const nx = a.x + Math.sin(ang) * step;
          const nz = a.z + Math.cos(ang) * step;
          if (this.isWalkable(nx, nz, testRadius, false)) {
            a.x = nx;
            a.z = nz;
            chosenAngle = ang;
            if (off !== 0) a.avoidDir = off > 0 ? 1 : -1;
            moved = true;
            break;
          }
        }
        if (!moved) {
          const nx = a.x + (dx / d) * step;
          const nz = a.z + (dz / d) * step;
          if (this.isWalkable(nx, a.z, testRadius, false)) a.x = nx;
          else if (this.isWalkable(a.x, nz, testRadius, false)) a.z = nz;
        }
        const desiredFacing = Math.atan2(-Math.sin(chosenAngle), -Math.cos(chosenAngle));
        const turn = normalizeAngle(desiredFacing - a.facing);
        a.facing = normalizeAngle(a.facing + clamp(turn, -dt * 6.0, dt * 6.0));
      }

      const movedDist = Math.hypot(a.x - prevX, a.z - prevZ);
      if (movedDist < speed * dt * 0.15 && d > 0.35) {
        a.stuckTimer += dt;
        if (a.stuckTimer > 0.55) {
          a.stuckTimer = 0;
          a.avoidDir *= -1;
          if (a.mode !== 'chase' && a.waypoints.length > 1) a.waypointIndex = (a.waypointIndex + 1) % a.waypoints.length;
          else if (a.mode === 'chase') a.mode = 'return';
        }
      } else {
        a.stuckTimer = Math.max(0, a.stuckTimer - dt * 2);
      }

      a.root.position.set(a.x, 0, a.z);
      a.root.rotation.y = a.facing;

      if (Math.hypot(this.px - a.x, this.pz - a.z) < ENEMY_CATCH_DIST) {
        const w = CAUGHT_WHISPERS[Math.floor(Math.random() * CAUGHT_WHISPERS.length)];
        this.triggerCaught(w, false);
        return;
      }
    }
  }

  private checkSealsAndExit(): void {
    for (const s of this.seals) {
      if (s.collected) continue;
      if (Math.hypot(this.px - s.x, this.pz - s.z) < 2.0) {
        s.collected = true;
        s.rig.root.visible = false;
        this.shardCharges = Math.min(this.shardMaxCharges, this.shardCharges + 1); // +1 Glass Ward charge!
        this.spawnGlassBurst(new THREE.Vector3(s.x, 1.5, s.z), s.isSovereign ? 36 : 20, 'out', 0xe5b869);
        if (s.isSovereign) {
          this.escapeActive = true;
          this.escapeRemaining = ESCAPE_COUNTDOWN;
          this.fog.color.setHex(0x4a1d1f);
          this.fog.density = 0.011;
          this.screenShake = 0.25;
          this.checkpoint = {
            x: s.x,
            z: s.z,
            yaw: Math.PI,
            collectedSealIds: this.seals.filter((x) => x.collected).map((x) => x.id),
            eliminatedAssassinIds: this.assassins.filter((a) => !a.alive || a.falling).map((a) => a.id),
            elapsedAtCheckpoint: this.elapsed,
          };
          this.sound.playBellToll(1.05);
          this.sound.playSeal();
        } else {
          this.sound.playSeal();
        }
        this.emitSnapshot(true);
      }
    }

    const allSeals = this.seals.every((s) => s.collected);
    if (allSeals && Math.hypot(this.px - this.level.exit.x, this.pz - this.level.exit.z) < this.level.exit.r + 0.5) {
      this.computeAndStoreRank();
      if (this.levelIndex === LEVELS_3D.length - 1) {
        this.mode = 'finale';
        this.finaleTimer = 0;
        this.escapeActive = false;
        this.bloomSphere.visible = true;
        this.bloomSphere.position.set(this.px, 1.5, this.pz);
        this.sound.updateLanternHum(0);
        this.sound.playBellToll(1.3);
        this.sound.playClear();
        this.releaseLock();
      } else {
        this.mode = 'level_clear';
        this.sound.updateLanternHum(0);
        this.sound.playClear();
        this.releaseLock();
      }
      this.emitSnapshot(true);
    }
  }

  private updateFinale(dt: number): void {
    this.finaleTimer += dt;
    const t = clamp(this.finaleTimer / FINALE_DURATION, 0, 1);
    this.bloomSphere.scale.setScalar(0.5 + 56 * (t * t * t));
    this.bloomSphereMat.opacity = Math.sin(t * Math.PI) * 0.65;
    this.bloomPass.strength = 0.2 + t * 0.85;
    if (this.finaleTimer >= FINALE_DURATION) {
      this.bloomSphere.visible = false;
      this.bloomPass.strength = 0.18;
      this.mode = 'victory';
      this.emitSnapshot(true);
    }
  }

  private computeAndStoreRank(): void {
    const eff = this.elapsed - this.takedowns * 5.0;
    let rank: WaxRank = 'B';
    if (eff <= this.level.parTime) rank = 'S';
    else if (eff <= this.level.parTime * 1.45) rank = 'A';
    this.rank = rank;
    const prev = this.completedRanks[this.levelIndex];
    const order: Record<WaxRank, number> = { S: 3, A: 2, B: 1 };
    if (!prev || order[rank] > order[prev]) this.completedRanks[this.levelIndex] = rank;
    this.levelTakedowns[this.levelIndex] = this.takedowns;
  }

  private triggerCaught(whisper: string, byCanal: boolean): void {
    this.mode = 'caught';
    this.caughtWhisper = whisper;
    this.caughtByCanal = byCanal;
    this.sound.updateLanternHum(0);
    this.sound.playCaught();
    this.releaseLock();
    this.emitSnapshot(true);
  }

  private spawnGlassBurst(origin: THREE.Vector3, count: number, dir: 'out' | 'in', hex: number): void {
    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: i % 3 === 0 ? 0xe5b869 : hex, transparent: true, opacity: 1 });
      const mesh = new THREE.Mesh(this.shardGeo, mat);
      const a = Math.random() * Math.PI * 2;
      if (dir === 'out') {
        mesh.position.copy(origin);
        const spd = 2.5 + Math.random() * 4.5;
        this.particles.push({ mesh, vx: Math.cos(a) * spd, vy: 1.5 + Math.random() * 3.0, vz: Math.sin(a) * spd, rx: 5, ry: 6, life: 0.9, maxLife: 0.9, kind: 'shard' });
      } else {
        const dist = 2.2 + Math.random() * 1.4;
        mesh.position.set(origin.x + Math.cos(a) * dist, origin.y + (Math.random() - 0.5) * 1.4, origin.z + Math.sin(a) * dist);
        this.particles.push({ mesh, vx: 0, vy: 0, vz: 0, rx: 5, ry: 6, life: 0.36, maxLife: 0.36, kind: 'shard', targetPos: origin.clone() });
      }
      this.fxGroup.add(mesh);
    }
  }

  private spawnSpark(x: number, y: number, z: number): void {
    const mesh = new THREE.Mesh(this.emberGeo, new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 1 }));
    mesh.position.set(x, y, z);
    this.fxGroup.add(mesh);
    this.particles.push({ mesh, vx: (Math.random() - 0.5) * 3.5, vy: 1.5 + Math.random() * 2.8, vz: (Math.random() - 0.5) * 3.5, rx: 6, ry: 6, life: 0.45, maxLife: 0.45, kind: 'spark' });
  }

  private spawnCanalSplash(x: number, z: number): void {
    for (let i = 0; i < 3; i++) {
      const mesh = new THREE.Mesh(this.rippleGeo, new THREE.MeshBasicMaterial({ color: i === 0 ? 0x38f2ff : 0x6ea8e5, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false }));
      mesh.position.set(x, WATER_LEVEL + 0.06 + i * 0.02, z);
      mesh.scale.setScalar(0.6 + i * 0.45);
      this.fxGroup.add(mesh);
      this.particles.push({ mesh, vx: 0, vy: 0, vz: 0, rx: 0, ry: 0, life: 1.0, maxLife: 1.0, kind: 'ripple' });
    }
    this.spawnGlassBurst(new THREE.Vector3(x, WATER_LEVEL + 0.35, z), 20, 'out', 0xf4eee4);
  }

  private updateParticles(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.fxGroup.remove(p.mesh);
        (p.mesh.material as THREE.Material).dispose();
        this.particles.splice(i, 1);
        continue;
      }
      (p.mesh.material as THREE.MeshBasicMaterial).opacity = p.life / p.maxLife;
      if (p.kind === 'ripple') {
        p.mesh.scale.setScalar(p.mesh.scale.x + dt * 5.2);
      } else if (p.targetPos) {
        p.mesh.position.lerp(p.targetPos, Math.min(1, dt * 13));
      } else {
        p.vy -= 8.5 * dt;
        p.mesh.position.x += p.vx * dt;
        p.mesh.position.y += p.vy * dt;
        p.mesh.position.z += p.vz * dt;
        p.mesh.rotation.x += p.rx * dt;
        p.mesh.rotation.y += p.ry * dt;
      }
    }
  }

  public getSnapshot(): GameSnapshot3D {
    const sealsCollected = this.seals.filter((s) => s.collected).length;
    const totalTakedowns = Object.values(this.levelTakedowns).reduce<number>((a, v) => a + (v ?? 0), 0);
    let maxGrace = 0;
    for (const b of this.bridges) maxGrace = Math.max(maxGrace, b.graceTimer);

    // Compute live objective compass (nearest uncollected Seal, or unlocked Exit Portal!)
    let targetX = this.level.exit.x;
    let targetZ = this.level.exit.z;
    let objectiveLabel = this.level.exit.style === 'balcony' ? 'BALCONY' : 'EXIT';
    let bestD = Infinity;
    for (const s of this.seals) {
      if (s.collected) continue;
      const d = Math.hypot(s.x - this.px, s.z - this.pz);
      if (d < bestD) {
        bestD = d;
        targetX = s.x;
        targetZ = s.z;
        objectiveLabel = s.isSovereign ? 'SOVEREIGN' : 'SEAL';
      }
    }
    const objDx = targetX - this.px;
    const objDz = targetZ - this.pz;
    const objectiveDist = Math.hypot(objDx, objDz);
    const angleToObj = Math.atan2(-objDx, -objDz); // matches playerYaw (0 = -Z)
    const objectiveRelAngle = normalizeAngle(this.playerYaw - angleToObj);

    return {
      mode: this.mode,
      levelIndex: this.levelIndex,
      levelCount: LEVELS_3D.length,
      levelRoman: this.level.roman,
      levelName: this.level.name,
      levelSubtitle: this.level.subtitle,
      parTime: this.level.parTime,
      elapsed: this.elapsed,
      sealsCollected,
      sealsTotal: this.seals.length,
      exitUnlocked: sealsCollected === this.seals.length,
      glassRaised: this.isGlassRaised(),
      anchorActive: this.anchoredBridgeId !== null,
      targetingBridge: this.targetingBridgeId !== null,
      graceRatio: maxGrace / PLAYER_GRACE_TIME,
      lanternWarningRatio: this.lanternHeat / LANTERN_SHATTER_TIME,
      takedowns: this.takedowns,
      escapeActive: this.escapeActive,
      escapeRemaining: this.escapeRemaining,
      checkpointActive: this.checkpoint !== null,
      pointerLocked: this.pointerLocked,
      caughtWhisper: this.caughtWhisper,
      caughtByCanal: this.caughtByCanal,
      unmaskedFlash: this.unmaskedFlash,
      sovereignFlash: this.escapeActive && this.escapeRemaining > ESCAPE_COUNTDOWN - 1.2,
      rank: this.rank,
      muted: this.sound.isMuted(),
      sensitivity: this.sensitivity,
      subtitleKey: this.subtitleKey,
      totalTakedowns,
      completedRanks: { ...this.completedRanks },
      objectiveLabel,
      objectiveDist,
      objectiveRelAngle,
      shardCharges: this.shardCharges,
      shardMaxCharges: this.shardMaxCharges,
      shardCooldownRatio: clamp(this.shardCooldown / 0.65, 0, 1),
      stunFlash: this.stunFlash,
    };
  }

  private emitSnapshot(force: boolean): void {
    if (force || this.globalTime - this.lastSnapTime >= 0.06) {
      this.lastSnapTime = this.globalTime;
      this.onSnapshot(this.getSnapshot());
    }
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
    document.removeEventListener('mousemove', this.handleMouseMove);
    document.removeEventListener('mousedown', this.handleMouseDown);
    document.removeEventListener('mouseup', this.handleMouseUp);
    document.removeEventListener('contextmenu', this.handleContextMenu);
    document.removeEventListener('pointerlockchange', this.handlePointerLockChange);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.handleContextRestored);
    this.clearLevelGroup();
    this.assets?.dispose();
    this.sound.dispose();
    this.textures.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
