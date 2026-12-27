import {
  ENEMY_VISION_HALF_ANGLE,
  ENEMY_VISION_RANGE,
  LevelDef3D,
} from '../types/game3d';

/**
 * Four expansive, open-world Venetian palazzo chambers (2x-2.5x larger scale!).
 * High 10.5m ceilings, generous promenades, grand suspended chandeliers,
 * wide lagoon canals, and ample pillar clearance (>= 3m around every waypoint)
 * so both player and assassins move freely with zero snagging.
 */
export const LEVELS_3D: LevelDef3D[] = [
  // ════════════════════════════════════════════════════════════════
  // CHAMBER I — Grand Canal Courtyard (44m × 62m Open Atrium)
  // ════════════════════════════════════════════════════════════════
  {
    id: 0,
    roman: 'I',
    name: 'Grand Canal Courtyard',
    subtitle: 'Stone lies to the eye. Raise the glass (Right-Click / Q) to see the bridge. Click to make it real.',
    parTime: 30,
    bounds: { xMin: -22, xMax: 22, zMin: -40, zMax: 22 },
    stones: [
      { xMin: -22, xMax: 22, zMin: 6.0, zMax: 22 }, // South grand terrace
      { xMin: -22, xMax: 22, zMin: -16.0, zMax: -1.0 }, // Expansive central island
      { xMin: -22, xMax: 22, zMin: -40, zMax: -23.0 }, // North palazzo landing
    ],
    canals: [
      { xMin: -22, xMax: 22, zMin: -1.0, zMax: 6.0 }, // 7.0m wide south canal
      { xMin: -22, xMax: 22, zMin: -23.0, zMax: -16.0 }, // 7.0m wide north canal
    ],
    pillars: [
      { x: -13.5, z: 14.0, w: 1.6, d: 1.6 },
      { x: 13.5, z: 14.0, w: 1.6, d: 1.6 },
      { x: -13.5, z: -8.5, w: 1.6, d: 1.6 },
      { x: 13.5, z: -8.5, w: 1.6, d: 1.6 },
      { x: -13.5, z: -31.0, w: 1.6, d: 1.6 },
      { x: 13.5, z: -31.0, w: 1.6, d: 1.6 },
    ],
    bridges: [
      { id: 'c1-b1', xMin: -3.2, xMax: 3.2, zMin: -1.35, zMax: 6.35 },
      { id: 'c1-b2', xMin: -3.2, xMax: 3.2, zMin: -23.35, zMax: -15.65 },
    ],
    seals: [{ id: 'c1-s1', x: 0, z: -8.5 }],
    exit: { x: 0, z: -35.8, r: 2.3, style: 'arch' },
    playerStart: { x: 0, z: 16.5, yaw: 0 },
    guests: [
      { id: 'c1-g1', x: -7.5, z: -8.5, facing: Math.PI / 2, phaseOffset: 0.1, patrolRadius: 1.2 },
      { id: 'c1-g2', x: 7.5, z: -8.5, facing: -Math.PI / 2, phaseOffset: 0.5, patrolRadius: 1.2 },
      { id: 'c1-g3', x: -8.5, z: 12.5, facing: 0.4, phaseOffset: 0.25, patrolRadius: 1.0 },
      { id: 'c1-g4', x: 8.5, z: 12.5, facing: -0.4, phaseOffset: 0.75, patrolRadius: 1.0 },
    ],
    assassins: [],
    chandeliers: [
      { x: -11.0, y: 7.6, z: 14.5, hasLight: true },
      { x: 11.0, y: 7.6, z: 14.5, hasLight: false },
      { x: -11.0, y: 7.6, z: -8.5, hasLight: true },
      { x: 11.0, y: 7.6, z: -8.5, hasLight: false },
      { x: -7.0, y: 7.6, z: -31.0, hasLight: true },
      { x: 7.0, y: 7.6, z: -31.0, hasLight: false },
    ],
    sconces: [
      { x: -21.8, y: 3.4, z: 14.0, nx: 1, nz: 0, hasLight: true },
      { x: 21.8, y: 3.4, z: 14.0, nx: -1, nz: 0, hasLight: true },
      { x: -21.8, y: 3.4, z: -8.5, nx: 1, nz: 0, hasLight: false },
      { x: 21.8, y: 3.4, z: -8.5, nx: -1, nz: 0, hasLight: false },
      { x: -21.8, y: 3.4, z: -31.0, nx: 1, nz: 0, hasLight: true },
      { x: 21.8, y: 3.4, z: -31.0, nx: -1, nz: 0, hasLight: true },
    ],
    banners: [
      { x: -21.85, y: 5.4, z: 2.5, rotY: Math.PI / 2 },
      { x: 21.85, y: 5.4, z: 2.5, rotY: -Math.PI / 2 },
      { x: -21.85, y: 5.4, z: -19.5, rotY: Math.PI / 2 },
      { x: 21.85, y: 5.4, z: -19.5, rotY: -Math.PI / 2 },
      { x: -10.0, y: 5.4, z: -39.85, rotY: 0 },
      { x: 10.0, y: 5.4, z: -39.85, rotY: 0 },
    ],
  },

  // ════════════════════════════════════════════════════════════════
  // CHAMBER II — Grand Ballroom of Waltzing Ghosts (54m × 52m!)
  // Wide open aisles & generous pillar clearance so killers NEVER get stuck.
  // ════════════════════════════════════════════════════════════════
  {
    id: 1,
    roman: 'II',
    name: 'Hall of Waltzing Ghosts',
    subtitle: 'Beneath white porcelain, steel waits. Watch who breaks the rhythm of the waltz.',
    parTime: 40,
    bounds: { xMin: -27, xMax: 27, zMin: -26, zMax: 26 },
    stones: [{ xMin: -27, xMax: 27, zMin: -26, zMax: 26 }],
    canals: [],
    pillars: [
      { x: -11.0, z: 11.0, w: 1.8, d: 1.8 },
      { x: 11.0, z: 11.0, w: 1.8, d: 1.8 },
      { x: -11.0, z: 0.0, w: 1.8, d: 1.8 },
      { x: 11.0, z: 0.0, w: 1.8, d: 1.8 },
      { x: -11.0, z: -11.0, w: 1.8, d: 1.8 },
      { x: 11.0, z: -11.0, w: 1.8, d: 1.8 },
    ],
    bridges: [],
    seals: [
      { id: 'c2-s1', x: -21.5, z: 0.0 },
      { id: 'c2-s2', x: 21.5, z: 0.0 },
    ],
    exit: { x: 0, z: -22.2, r: 2.3, style: 'arch' },
    playerStart: { x: 0, z: 20.5, yaw: 0 },
    guests: [
      { id: 'c2-g1', x: -4.2, z: 7.5, facing: 0.5, phaseOffset: 0.0, patrolRadius: 1.3 },
      { id: 'c2-g2', x: 4.5, z: -4.8, facing: -2.2, phaseOffset: 0.35, patrolRadius: 1.3 },
      { id: 'c2-g3', x: 0.0, z: 0.0, facing: 0.0, phaseOffset: 0.7, patrolRadius: 1.4 },
      { id: 'c2-g4', x: -18.5, z: 12.5, facing: 1.2, phaseOffset: 0.2, patrolRadius: 1.2 },
      { id: 'c2-g5', x: 18.5, z: -12.5, facing: -1.8, phaseOffset: 0.6, patrolRadius: 1.2 },
    ],
    assassins: [
      {
        // Wide outer-west to inner-west loop, ALWAYS >= 4.5m away from every pillar!
        id: 'c2-a1',
        waypoints: [
          { x: -17.5, z: 15.5 },
          { x: -17.5, z: -15.5 },
          { x: -5.5, z: -15.5 },
          { x: -5.5, z: 15.5 },
        ],
        initialFacing: 0,
        visionRange: ENEMY_VISION_RANGE,
        visionHalfAngle: ENEMY_VISION_HALF_ANGLE,
      },
      {
        // Wide outer-east to inner-east loop, ALWAYS >= 4.5m away from every pillar!
        id: 'c2-a2',
        waypoints: [
          { x: 17.5, z: -15.5 },
          { x: 17.5, z: 15.5 },
          { x: 5.5, z: 15.5 },
          { x: 5.5, z: -15.5 },
        ],
        initialFacing: Math.PI,
        visionRange: ENEMY_VISION_RANGE,
        visionHalfAngle: ENEMY_VISION_HALF_ANGLE,
      },
    ],
    chandeliers: [
      { x: -16.0, y: 7.6, z: 12.0, hasLight: true },
      { x: 16.0, y: 7.6, z: 12.0, hasLight: true },
      { x: -16.0, y: 7.6, z: -12.0, hasLight: true },
      { x: 16.0, y: 7.6, z: -12.0, hasLight: true },
    ],
    sconces: [
      { x: -26.8, y: 3.4, z: 14.0, nx: 1, nz: 0, hasLight: false },
      { x: -26.8, y: 3.4, z: -14.0, nx: 1, nz: 0, hasLight: false },
      { x: 26.8, y: 3.4, z: 14.0, nx: -1, nz: 0, hasLight: false },
      { x: 26.8, y: 3.4, z: -14.0, nx: -1, nz: 0, hasLight: false },
      { x: -10.5, y: 3.4, z: -25.8, nx: 0, nz: 1, hasLight: true },
      { x: 10.5, y: 3.4, z: -25.8, nx: 0, nz: 1, hasLight: true },
    ],
    banners: [
      { x: -26.85, y: 5.4, z: 6.5, rotY: Math.PI / 2 },
      { x: -26.85, y: 5.4, z: -6.5, rotY: Math.PI / 2 },
      { x: 26.85, y: 5.4, z: 6.5, rotY: -Math.PI / 2 },
      { x: 26.85, y: 5.4, z: -6.5, rotY: -Math.PI / 2 },
      { x: -11.0, y: 5.4, z: -25.85, rotY: 0 },
      { x: 11.0, y: 5.4, z: -25.85, rotY: 0 },
    ],
  },

  // ════════════════════════════════════════════════════════════════
  // CHAMBER III — The Bridge of Sighs (48m × 56m Open Lagoon Hall)
  // ════════════════════════════════════════════════════════════════
  {
    id: 2,
    roman: 'III',
    name: 'The Bridge of Sighs',
    subtitle: 'What the glass makes solid, the glass can unmake. Lure the hunter onto a lie—then shatter it.',
    parTime: 44,
    bounds: { xMin: -24, xMax: 24, zMin: -36, zMax: 20 },
    stones: [
      { xMin: -24, xMax: 24, zMin: 4.5, zMax: 20 }, // South grand promenade
      { xMin: -24, xMax: 24, zMin: -36, zMax: -3.5 }, // Far palazzo piazza
    ],
    canals: [
      { xMin: -24, xMax: 24, zMin: -3.5, zMax: 4.5 }, // 8.0m wide grand lagoon canal
    ],
    pillars: [
      { x: -11.5, z: -15.5, w: 1.8, d: 1.8 },
      { x: 11.5, z: -15.5, w: 1.8, d: 1.8 },
      { x: -11.5, z: -27.5, w: 1.8, d: 1.8 },
      { x: 11.5, z: -27.5, w: 1.8, d: 1.8 },
    ],
    bridges: [
      { id: 'c3-b-west', xMin: -14.8, xMax: -9.0, zMin: -3.85, zMax: 4.85 },
      { id: 'c3-b-mid', xMin: -2.9, xMax: 2.9, zMin: -3.85, zMax: 4.85 },
      { id: 'c3-b-east', xMin: 9.0, xMax: 14.8, zMin: -3.85, zMax: 4.85 },
    ],
    seals: [
      { id: 'c3-s1', x: -18.5, z: -21.0 },
      { id: 'c3-s2', x: 18.5, z: -21.0 },
    ],
    exit: { x: 0, z: -32.2, r: 2.3, style: 'arch' },
    playerStart: { x: 0, z: 14.5, yaw: 0 },
    guests: [
      { id: 'c3-g1', x: -11.5, z: 11.5, facing: 0.3, phaseOffset: 0.15, patrolRadius: 1.2 },
      { id: 'c3-g2', x: 11.5, z: 11.5, facing: -0.3, phaseOffset: 0.45, patrolRadius: 1.2 },
      { id: 'c3-g3', x: 0.0, z: -21.0, facing: Math.PI, phaseOffset: 0.7, patrolRadius: 1.3 },
    ],
    assassins: [
      {
        // Central Bridge Sentinel — clean line of sight straight across the central bridge!
        id: 'c3-a1',
        waypoints: [
          { x: 0, z: -5.8 },
          { x: 0, z: -14.5 },
        ],
        initialFacing: Math.PI,
        visionRange: 17.0,
        visionHalfAngle: (40 * Math.PI) / 180,
      },
      {
        // Far Piazza Patrol (wide clearance away from all pillars)
        id: 'c3-a2',
        waypoints: [
          { x: -17.5, z: -8.5 },
          { x: -17.5, z: -30.5 },
          { x: 17.5, z: -30.5 },
          { x: 17.5, z: -8.5 },
        ],
        initialFacing: 0,
        visionRange: ENEMY_VISION_RANGE,
        visionHalfAngle: ENEMY_VISION_HALF_ANGLE,
      },
    ],
    chandeliers: [
      { x: -6.5, y: 7.6, z: 12.0, hasLight: true },
      { x: 6.5, y: 7.6, z: 12.0, hasLight: false },
      { x: -6.5, y: 7.6, z: -15.5, hasLight: true },
      { x: 6.5, y: 7.6, z: -15.5, hasLight: false },
      { x: -16.5, y: 7.6, z: -21.0, hasLight: true },
      { x: 16.5, y: 7.6, z: -21.0, hasLight: true },
    ],
    sconces: [
      { x: -23.8, y: 3.4, z: 12.0, nx: 1, nz: 0, hasLight: false },
      { x: 23.8, y: 3.4, z: 12.0, nx: -1, nz: 0, hasLight: false },
      { x: -23.8, y: 3.4, z: -14.0, nx: 1, nz: 0, hasLight: false },
      { x: 23.8, y: 3.4, z: -14.0, nx: -1, nz: 0, hasLight: false },
    ],
    banners: [
      { x: -23.85, y: 5.4, z: 0.5, rotY: Math.PI / 2 },
      { x: 23.85, y: 5.4, z: 0.5, rotY: -Math.PI / 2 },
      { x: -10.5, y: 5.4, z: -35.85, rotY: 0 },
      { x: 10.5, y: 5.4, z: -35.85, rotY: 0 },
    ],
  },

  // ════════════════════════════════════════════════════════════════
  // CHAMBER IV — The Grand Doge's Masquerade (62m × 56m Open Piazza!)
  // ════════════════════════════════════════════════════════════════
  {
    id: 3,
    roman: 'IV',
    name: "The Grand Doge's Masquerade",
    subtitle: 'Eleven bells have rung. Avoid the golden lantern, seize the Sovereign Seal, and reach the balcony.',
    parTime: 58,
    bounds: { xMin: -31, xMax: 31, zMin: -28, zMax: 28 },
    stones: [
      { xMin: -31, xMax: -20.5, zMin: -28, zMax: 28 }, // Grand West Wing
      { xMin: -13.0, xMax: 13.0, zMin: -28, zMax: 28 }, // Monumental Center Sanctum
      { xMin: 20.5, xMax: 31, zMin: -28, zMax: 28 }, // Grand East Wing
    ],
    canals: [
      { xMin: -20.5, xMax: -13.0, zMin: -28, zMax: 28 }, // 7.5m West Lagoon
      { xMin: 13.0, xMax: 20.5, zMin: -28, zMax: 28 }, // 7.5m East Lagoon
    ],
    pillars: [
      { x: -25.8, z: -18.5, w: 1.6, d: 1.6 },
      { x: -25.8, z: 18.5, w: 1.6, d: 1.6 },
      { x: 25.8, z: -18.5, w: 1.6, d: 1.6 },
      { x: 25.8, z: 18.5, w: 1.6, d: 1.6 },
      { x: -9.5, z: -18.5, w: 1.6, d: 1.6 },
      { x: 9.5, z: -18.5, w: 1.6, d: 1.6 },
      { x: -9.5, z: 18.5, w: 1.6, d: 1.6 },
      { x: 9.5, z: 18.5, w: 1.6, d: 1.6 },
    ],
    bridges: [
      { id: 'c4-bw-n', xMin: -20.85, xMax: -12.65, zMin: -13.5, zMax: -7.5 },
      { id: 'c4-bw-s', xMin: -20.85, xMax: -12.65, zMin: 7.5, zMax: 13.5 },
      { id: 'c4-be-n', xMin: 12.65, xMax: 20.85, zMin: -13.5, zMax: -7.5 },
      { id: 'c4-be-s', xMin: 12.65, xMax: 20.85, zMin: 7.5, zMax: 13.5 },
    ],
    seals: [{ id: 'c4-sovereign', x: 0, z: -22.5, isSovereign: true }],
    exit: { x: 0, z: 23.0, r: 2.5, style: 'balcony' },
    playerStart: { x: -25.5, z: 0, yaw: -Math.PI / 2 },
    guests: [
      { id: 'c4-g1', x: -25.5, z: -10.5, facing: Math.PI / 2, phaseOffset: 0.15, patrolRadius: 1.1 },
      { id: 'c4-g2', x: 25.5, z: -10.5, facing: -Math.PI / 2, phaseOffset: 0.45, patrolRadius: 1.1 },
      { id: 'c4-g3', x: -25.5, z: 10.5, facing: Math.PI / 2, phaseOffset: 0.75, patrolRadius: 1.1 },
      { id: 'c4-g4', x: 25.5, z: 10.5, facing: -Math.PI / 2, phaseOffset: 0.9, patrolRadius: 1.1 },
    ],
    assassins: [
      {
        id: 'c4-a1',
        waypoints: [
          { x: -6.5, z: -11.5 },
          { x: -6.5, z: 12.0 },
        ],
        initialFacing: Math.PI / 2,
        visionRange: 14.5,
        visionHalfAngle: ENEMY_VISION_HALF_ANGLE,
        chaseStartIndex: 1,
      },
      {
        id: 'c4-a2',
        waypoints: [
          { x: 6.5, z: 12.0 },
          { x: 6.5, z: -11.5 },
        ],
        initialFacing: -Math.PI / 2,
        visionRange: 14.5,
        visionHalfAngle: ENEMY_VISION_HALF_ANGLE,
        chaseStartIndex: 0,
      },
    ],
    chandeliers: [
      { x: -7.0, y: 7.8, z: -16.0, hasLight: true },
      { x: 7.0, y: 7.8, z: -16.0, hasLight: false },
      { x: -7.0, y: 7.8, z: 16.0, hasLight: true },
      { x: 7.0, y: 7.8, z: 16.0, hasLight: false },
      { x: -25.8, y: 7.6, z: -4.5, hasLight: true },
      { x: 25.8, y: 7.6, z: 4.5, hasLight: true },
    ],
    plagueDoctor: {
      x: 0,
      z: 0,
      plinthRadius: 2.0,
      lanternSpeed: 0.5,
      initialAngle: 0.35,
      lanternRange: 22.0,
      lanternFovRad: (34 * Math.PI) / 180,
    },
    sconces: [
      { x: -30.8, y: 3.4, z: -12.0, nx: 1, nz: 0, hasLight: false },
      { x: -30.8, y: 3.4, z: 12.0, nx: 1, nz: 0, hasLight: false },
      { x: 30.8, y: 3.4, z: -12.0, nx: -1, nz: 0, hasLight: false },
      { x: 30.8, y: 3.4, z: 12.0, nx: -1, nz: 0, hasLight: false },
      { x: -6.0, y: 3.4, z: -27.8, nx: 0, nz: 1, hasLight: true },
      { x: 6.0, y: 3.4, z: -27.8, nx: 0, nz: 1, hasLight: true },
    ],
    banners: [
      { x: -30.85, y: 5.4, z: 0, rotY: Math.PI / 2 },
      { x: 30.85, y: 5.4, z: 0, rotY: -Math.PI / 2 },
      { x: -6.0, y: 5.4, z: -27.85, rotY: 0 },
      { x: 6.0, y: 5.4, z: -27.85, rotY: 0 },
      { x: -6.0, y: 5.4, z: 27.85, rotY: Math.PI },
      { x: 6.0, y: 5.4, z: 27.85, rotY: Math.PI },
    ],
  },
];
