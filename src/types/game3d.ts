export const PLAYER_EYE_HEIGHT = 1.68;
export const PLAYER_RADIUS = 0.45;
export const PLAYER_WALK_SPEED = 6.8;
export const PLAYER_SPRINT_SPEED = 10.2;

export const ENEMY_RADIUS = 0.46;
export const ENEMY_PATROL_SPEED = 3.2;
export const ENEMY_CHASE_SPEED = 5.4;
export const ENEMY_ESCAPE_SPEED = 6.1;
export const ENEMY_CATCH_DIST = 1.1;
export const ENEMY_VISION_RANGE = 15.0;
export const ENEMY_VISION_HALF_ANGLE = (36 * Math.PI) / 180;
export const ENEMY_LOSE_SIGHT_TIME = 2.6;

export const ANCHOR_MAX_RANGE = 38.0;
export const PLAYER_GRACE_TIME = 0.7;
export const LANTERN_SHATTER_TIME = 0.8;
export const ESCAPE_COUNTDOWN = 22.0;
export const FINALE_DURATION = 1.8;

export const CEILING_HEIGHT = 10.5;
export const WATER_LEVEL = -1.65;
export const WALTZ_BPM = 118;

export const FOV_NORMAL = 72;
export const FOV_GLASS = 60;

export const CAUGHT_WHISPERS = [
  'A mask never forgets.',
  'Your reflection cracked.',
  'The waltz claims another.',
] as const;

export interface Vec2 {
  x: number;
  z: number;
}

export interface Rect2D {
  xMin: number;
  xMax: number;
  zMin: number;
  zMax: number;
}

export interface PillarDef {
  x: number;
  z: number;
  w: number;
  d: number;
}

export interface BridgeDef {
  id: string;
  xMin: number;
  xMax: number;
  zMin: number;
  zMax: number;
}

export interface SealDef3D {
  id: string;
  x: number;
  z: number;
  isSovereign?: boolean;
}

export interface GuestDef3D {
  id: string;
  x: number;
  z: number;
  facing: number; // radians, 0 = -Z
  phaseOffset: number;
  patrolRadius?: number;
}

export interface AssassinDef3D {
  id: string;
  waypoints: Vec2[];
  initialFacing?: number;
  visionRange?: number;
  visionHalfAngle?: number;
  chaseStartIndex?: number;
}

export interface PlagueDoctorDef3D {
  x: number;
  z: number;
  plinthRadius: number;
  lanternSpeed: number; // rad/s
  initialAngle: number;
  lanternRange: number;
  lanternFovRad: number;
}

export interface SconceDef3D {
  x: number;
  y: number;
  z: number;
  nx: number;
  nz: number;
  hasLight?: boolean;
}

export interface BannerDef3D {
  x: number;
  y: number;
  z: number;
  rotY: number;
}

export interface ChandelierDef3D {
  x: number;
  y: number;
  z: number;
  hasLight?: boolean;
}

export interface LevelDef3D {
  id: number;
  roman: string;
  name: string;
  subtitle: string;
  parTime: number;
  bounds: Rect2D;
  stones: Rect2D[];
  canals: Rect2D[];
  pillars: PillarDef[];
  bridges: BridgeDef[];
  seals: SealDef3D[];
  exit: { x: number; z: number; r: number; style: 'arch' | 'balcony' };
  playerStart: { x: number; z: number; yaw: number };
  guests: GuestDef3D[];
  assassins: AssassinDef3D[];
  sconces: SconceDef3D[];
  banners: BannerDef3D[];
  chandeliers: ChandelierDef3D[];
  plagueDoctor?: PlagueDoctorDef3D;
}

export type GameMode =
  | 'title'
  | 'playing'
  | 'paused'
  | 'caught'
  | 'level_clear'
  | 'finale'
  | 'victory';

export type WaxRank = 'S' | 'A' | 'B';

export interface GameSnapshot3D {
  mode: GameMode;
  levelIndex: number;
  levelCount: number;
  levelRoman: string;
  levelName: string;
  levelSubtitle: string;
  parTime: number;
  elapsed: number;
  sealsCollected: number;
  sealsTotal: number;
  exitUnlocked: boolean;
  glassRaised: boolean;
  anchorActive: boolean;
  targetingBridge: boolean;
  graceRatio: number;
  lanternWarningRatio: number;
  takedowns: number;
  escapeActive: boolean;
  escapeRemaining: number;
  checkpointActive: boolean;
  pointerLocked: boolean;
  caughtWhisper: string;
  caughtByCanal: boolean;
  unmaskedFlash: number;
  sovereignFlash: boolean;
  rank: WaxRank;
  muted: boolean;
  sensitivity: number;
  subtitleKey: number;
  totalTakedowns: number;
  completedRanks: Partial<Record<number, WaxRank>>;
  objectiveLabel: string;
  objectiveDist: number;
  objectiveRelAngle: number; // radians: 0 straight ahead, + right, - left
  shardCharges: number;
  shardMaxCharges: number;
  shardCooldownRatio: number; // 0 ready, 1 cooling
  stunFlash: number; // increments when an assassin is stunned
}
