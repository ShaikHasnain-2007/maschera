import * as THREE from 'three';
import { applySubsurfaceScattering, createVolumetricBeamMaterial } from './Shaders';

export interface NobleRig {
  root: THREE.Group;
  body: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  headGroup: THREE.Group;
  revealGroup: THREE.Group;
  coneMesh?: THREE.Mesh;
  revealMaterials: (THREE.MeshStandardMaterial | THREE.MeshBasicMaterial)[];
  eyeMat: THREE.MeshStandardMaterial;
  maskMat: THREE.MeshPhysicalMaterial;
  isAssassin: boolean;
}

export interface PlagueDoctorRig {
  root: THREE.Group;
  rotor: THREE.Group;
  lanternLight: THREE.SpotLight;
  lanternOrb: THREE.Mesh;
  coneMat: THREE.ShaderMaterial;
  floorConeMat: THREE.MeshBasicMaterial;
}

export interface RealityPrismRig {
  root: THREE.Group;
  crystal: THREE.Mesh;
  outerRing: THREE.Mesh;
  floorRing: THREE.Mesh;
  light: THREE.PointLight;
  crystalMat: THREE.MeshPhysicalMaterial;
  ringMat: THREE.MeshBasicMaterial;
}

export interface SealRig {
  root: THREE.Group;
  core: THREE.Group;
  beamMat: THREE.ShaderMaterial;
  light: THREE.PointLight;
  isSovereign: boolean;
}

export interface ExitPortalRig {
  root: THREE.Group;
  veilMat: THREE.MeshBasicMaterial;
  light: THREE.PointLight;
  ring: THREE.Mesh;
}

export interface ChandelierRig {
  group: THREE.Group;
  flames: THREE.Mesh[];
  light?: THREE.PointLight;
  baseIntensity: number;
}

const NOBLE_COAT_PALETTE = [
  0x591727, // Venetian burgundy velvet
  0x1d2e47, // Adriatic navy brocade
  0x1e4033, // Forest emerald damask
  0x3b2820, // Espresso walnut velvet
  0x472342, // Royal plum silk
];

/** Sculpted folded 18th-century Venetian felt tricorne hat geometry. */
function buildTricorneBrimGeometry(): THREE.BufferGeometry {
  const geo = new THREE.RingGeometry(0.115, 0.285, 28, 3);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const r = Math.hypot(x, y);
    const theta = Math.atan2(y, x);
    // Lift brim softly on 3 sides to form the classic triangular Venetian cocked fold!
    const t = Math.max(0, (r - 0.12) / 0.165);
    const fold = Math.pow(Math.max(0, Math.cos(theta * 3 - Math.PI * 0.5) * 0.55 + 0.45), 1.4);
    const zLift = t * t * (0.045 + fold * 0.115);
    pos.setZ(i, zLift);
  }
  geo.rotateX(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/** Anatomically contoured human torso profile using LatheGeometry. */
function buildHumanTorsoGeometry(): THREE.BufferGeometry {
  const pts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.14, 0.02),
    new THREE.Vector2(0.16, 0.1), // hips
    new THREE.Vector2(0.14, 0.24), // tapered waist
    new THREE.Vector2(0.175, 0.42), // ribcage
    new THREE.Vector2(0.205, 0.54), // broad shoulders
    new THREE.Vector2(0.14, 0.62), // collarbone slope
    new THREE.Vector2(0.068, 0.66), // neck base
  ];
  const geo = new THREE.LatheGeometry(pts, 20);
  // Subtle natural human oval depth compression (wider left-right than front-back)
  geo.scale(1.08, 1.0, 0.72);
  geo.computeVertexNormals();
  return geo;
}

/** Flowing tailored 18th-century velvet coat skirt open in front to reveal waistcoat. */
function buildTailoredCoatSkirtGeometry(): THREE.BufferGeometry {
  const geo = new THREE.CylinderGeometry(0.165, 0.29, 0.58, 20, 4, true, Math.PI * 0.22, Math.PI * 1.56);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const bottom = Math.max(0, (0.29 - y) / 0.58);
    // Gentle fabric pleat ripple
    const pleat = Math.sin(Math.atan2(x, z) * 7) * 0.014 * bottom;
    pos.setX(i, x * (1.06 + pleat));
    pos.setZ(i, z * (0.78 + pleat));
  }
  geo.computeVertexNormals();
  return geo;
}

let cachedTricorneGeo: THREE.BufferGeometry | null = null;
let cachedTorsoGeo: THREE.BufferGeometry | null = null;
let cachedCoatSkirtGeo: THREE.BufferGeometry | null = null;

/**
 * Builds a realistic, anatomically proportioned, articulated 1.82m-tall Venetian masquerade human.
 * Real legs/shoes, tailored frock coat + waistcoat + cravat, articulated arms & hands,
 * natural human head/skin/hair, sculpted SSS porcelain mask with ribbons, and felt tricorne hat!
 */
export function createNobleFigure(
  isAssassin: boolean,
  visionRange = 15.0,
  visionHalfAngle = (36 * Math.PI) / 180,
  contactAOTex?: THREE.Texture,
  colorVariant = 0
): NobleRig {
  if (!cachedTricorneGeo) cachedTricorneGeo = buildTricorneBrimGeometry();
  if (!cachedTorsoGeo) cachedTorsoGeo = buildHumanTorsoGeometry();
  if (!cachedCoatSkirtGeo) cachedCoatSkirtGeo = buildTailoredCoatSkirtGeometry();

  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  // Grounded radial contact AO pad
  if (contactAOTex) {
    const aoDisc = new THREE.Mesh(
      new THREE.PlaneGeometry(1.38, 1.38),
      new THREE.MeshBasicMaterial({
        map: contactAOTex,
        transparent: true,
        opacity: 0.65,
        depthWrite: false,
      })
    );
    aoDisc.rotation.x = -Math.PI / 2;
    aoDisc.position.y = 0.014;
    root.add(aoDisc);
  }

  const coatHex = NOBLE_COAT_PALETTE[colorVariant % NOBLE_COAT_PALETTE.length];
  const coatMat = new THREE.MeshPhysicalMaterial({
    color: coatHex,
    roughness: 0.72,
    metalness: 0.05,
    sheen: 0.45,
    sheenColor: new THREE.Color(coatHex).lerp(new THREE.Color(0xffffff), 0.35),
    side: THREE.DoubleSide,
  });
  const breechesMat = new THREE.MeshStandardMaterial({
    color: 0x262120,
    roughness: 0.82,
  });
  const waistcoatMat = new THREE.MeshStandardMaterial({
    color: 0x8f7448,
    roughness: 0.52,
    metalness: 0.25,
  });
  const laceMat = new THREE.MeshStandardMaterial({
    color: 0xf2ece1,
    roughness: 0.8,
  });
  const leatherMat = new THREE.MeshStandardMaterial({
    color: 0x1b1512,
    roughness: 0.45,
    metalness: 0.15,
  });
  const skinMat = new THREE.MeshPhysicalMaterial({
    color: 0xd9b396,
    roughness: 0.55,
    clearcoat: 0.08,
  });
  applySubsurfaceScattering(skinMat, {
    color: 0xe88f72,
    intensity: 0.28,
    power: 2.6,
    distortion: 0.3,
    ambient: 0.08,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: colorVariant % 2 === 0 ? 0x241914 : 0x3b2a1e,
    roughness: 0.75,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xd8ad58,
    roughness: 0.32,
    metalness: 0.82,
  });
  const maskMat = new THREE.MeshPhysicalMaterial({
    color: 0xf7f1e7,
    roughness: 0.22,
    metalness: 0.04,
    clearcoat: 0.72,
    clearcoatRoughness: 0.15,
    sheen: 0.25,
    sheenColor: new THREE.Color(0xffd0b0),
  });
  applySubsurfaceScattering(maskMat, {
    color: 0xffc79e,
    intensity: 0.55,
    power: 2.3,
    distortion: 0.4,
    ambient: 0.12,
  });
  const eyeMat = new THREE.MeshStandardMaterial({
    color: 0x0b0908,
    emissive: new THREE.Color(0x000000),
    emissiveIntensity: 0,
    roughness: 0.2,
  });

  // 1. Articulated Left & Right Legs + Venetian Buckled Shoes (hip at y = 0.90)
  const buildLeg = (side: -1 | 1): THREE.Group => {
    const leg = new THREE.Group();
    leg.position.set(side * 0.1, 0.9, 0);

    const thigh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.082, 0.068, 0.44, 12),
      breechesMat
    );
    thigh.position.y = -0.22;
    thigh.castShadow = true;
    leg.add(thigh);

    const calf = new THREE.Mesh(
      new THREE.CylinderGeometry(0.062, 0.045, 0.4, 12),
      laceMat
    );
    calf.position.y = -0.62;
    calf.castShadow = true;
    leg.add(calf);

    // Polished leather Venetian shoe with brass buckle
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.065, 0.22), leatherMat);
    shoe.position.set(0, -0.86, -0.05);
    shoe.castShadow = true;
    leg.add(shoe);

    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.032, 0.015), goldMat);
    buckle.position.set(0, -0.83, -0.1);
    leg.add(buckle);

    return leg;
  };

  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);
  body.add(leftLeg, rightLeg);

  // 2. Anatomical Torso (Waistcoat + Tailored Velvet Frock Coat + Lace Cravat)
  const torso = new THREE.Mesh(cachedTorsoGeo, coatMat);
  torso.position.y = 0.86;
  torso.castShadow = true;
  torso.receiveShadow = true;
  body.add(torso);

  // Brocade waistcoat panel visible at front chest
  const vest = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.44, 0.08), waistcoatMat);
  vest.position.set(0, 1.18, -0.115);
  body.add(vest);

  // Brass waistcoat buttons
  for (let i = 0; i < 4; i++) {
    const btn = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 6), goldMat);
    btn.position.set(0, 1.03 + i * 0.095, -0.158);
    body.add(btn);
  }

  // Flowing open-front coat tails
  const skirt = new THREE.Mesh(cachedCoatSkirtGeo, coatMat);
  skirt.position.set(0, 0.62, 0.0);
  skirt.castShadow = true;
  body.add(skirt);

  // Ruffled ivory lace cravat/ascot at throat
  const cravat = new THREE.Mesh(new THREE.SphereGeometry(0.058, 12, 10), laceMat);
  cravat.scale.set(1.1, 1.35, 0.65);
  cravat.position.set(0, 1.44, -0.1);
  body.add(cravat);

  // Shoulder gold epaulette trims
  const trimL = new THREE.Mesh(new THREE.TorusGeometry(0.088, 0.011, 8, 16, Math.PI), goldMat);
  trimL.position.set(-0.215, 1.4, 0);
  trimL.rotation.y = Math.PI / 2;
  body.add(trimL);
  const trimR = trimL.clone();
  trimR.position.x = 0.215;
  body.add(trimR);

  // 3. Articulated Left & Right Arms + Ivory Cuffs + Natural Hands (shoulder at y = 1.39)
  const buildArm = (side: -1 | 1): THREE.Group => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.235, 1.39, 0);

    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.052, 0.3, 10), coatMat);
    upper.position.y = -0.15;
    upper.castShadow = true;
    arm.add(upper);

    const elbow = new THREE.Mesh(new THREE.SphereGeometry(0.052, 10, 8), coatMat);
    elbow.position.y = -0.3;
    arm.add(elbow);

    const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.042, 0.28, 10), coatMat);
    forearm.position.set(0, -0.43, -0.04);
    forearm.rotation.x = 0.28;
    forearm.castShadow = true;
    arm.add(forearm);

    // Ivory ruffled shirt cuff
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.052, 0.05, 10), laceMat);
    cuff.position.set(0, -0.56, -0.078);
    cuff.rotation.x = 0.28;
    arm.add(cuff);

    // Sculpted skin-toned human hand
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.038, 10, 8), skinMat);
    hand.scale.set(0.85, 1.15, 0.68);
    hand.position.set(0, -0.62, -0.095);
    arm.add(hand);

    return arm;
  };

  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);
  body.add(leftArm, rightArm);

  // 4. Neck, Natural Human Head, Flowing Hair, Sculpted Porcelain Mask & Tricorne Hat
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.5, 0);
  body.add(headGroup);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.06, 0.14, 12), skinMat);
  neck.position.y = 0.04;
  headGroup.add(neck);

  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.118, 20, 18), skinMat);
  skull.scale.set(0.88, 1.08, 0.98);
  skull.position.y = 0.17;
  skull.castShadow = true;
  headGroup.add(skull);

  // Natural ears peeking beneath hair/mask strap
  const earGeo = new THREE.SphereGeometry(0.024, 8, 8);
  const earL = new THREE.Mesh(earGeo, skinMat);
  earL.scale.set(0.55, 1.1, 0.8);
  earL.position.set(-0.104, 0.165, 0.0);
  headGroup.add(earL);
  const earR = earL.clone();
  earR.position.x = 0.104;
  headGroup.add(earR);

  // Groomed dark Venetian hair covering back/sides of head
  const hairBack = new THREE.Mesh(
    new THREE.SphereGeometry(0.124, 16, 14, 0, Math.PI * 2, 0, Math.PI * 0.68),
    hairMat
  );
  hairBack.rotation.x = Math.PI * 0.35;
  hairBack.position.set(0, 0.18, 0.025);
  headGroup.add(hairBack);

  const hairTail = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.032, 0.18, 10), hairMat);
  hairTail.position.set(0, 0.06, 0.1);
  hairTail.rotation.x = 0.15;
  headGroup.add(hairTail);

  // Contoured Venetian ivory porcelain mask (Il Volto / La Bauta)
  const maskGroup = new THREE.Group();
  maskGroup.position.set(0, 0.168, -0.055);
  headGroup.add(maskGroup);

  const face = new THREE.Mesh(new THREE.SphereGeometry(0.108, 22, 18), maskMat);
  face.scale.set(0.86, 1.14, 0.56);
  face.position.z = -0.025;
  maskGroup.add(face);

  // Sculpted classical nose bridge
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.072, 6), maskMat);
  nose.rotation.x = -Math.PI * 0.44;
  nose.position.set(0, 0.0, -0.098);
  maskGroup.add(nose);

  // Subtle sculpted porcelain lips
  const lips = new THREE.Mesh(
    new THREE.TorusGeometry(0.022, 0.005, 6, 12, Math.PI),
    new THREE.MeshStandardMaterial({ color: 0xb97b74, roughness: 0.35 })
  );
  lips.rotation.x = Math.PI;
  lips.position.set(0, -0.048, -0.078);
  maskGroup.add(lips);

  // Delicate gold filigree eyebrow border
  const brow = new THREE.Mesh(
    new THREE.TorusGeometry(0.082, 0.006, 6, 16, Math.PI * 0.78),
    goldMat
  );
  brow.rotation.z = Math.PI * 0.11;
  brow.position.set(0, 0.026, -0.08);
  maskGroup.add(brow);

  // Dark satin mask ribbons wrapping back
  const ribbon = new THREE.Mesh(
    new THREE.TorusGeometry(0.108, 0.006, 6, 20, Math.PI * 1.1),
    leatherMat
  );
  ribbon.rotation.x = Math.PI / 2;
  ribbon.rotation.z = Math.PI * 0.95;
  ribbon.position.set(0, 0.015, 0.045);
  maskGroup.add(ribbon);

  // Recessed hollow eyeholes
  const leftEye = new THREE.Mesh(new THREE.SphereGeometry(0.018, 10, 8), eyeMat);
  leftEye.scale.set(1.28, 0.68, 0.45);
  leftEye.position.set(-0.036, 0.028, -0.082);
  maskGroup.add(leftEye);
  const rightEye = leftEye.clone();
  rightEye.position.x = 0.036;
  maskGroup.add(rightEye);

  // Realistic sculpted cocked felt Tricorne Hat!
  const hatCrown = new THREE.Mesh(
    new THREE.CylinderGeometry(0.108, 0.122, 0.1, 16),
    leatherMat
  );
  hatCrown.position.set(0, 0.28, 0.005);
  headGroup.add(hatCrown);

  const hatBrim = new THREE.Mesh(cachedTricorneGeo, leatherMat);
  hatBrim.position.set(0, 0.245, 0.005);
  headGroup.add(hatBrim);

  const cockade = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), goldMat);
  cockade.position.set(0.095, 0.295, -0.085);
  headGroup.add(cockade);

  // 5. Hidden Truth Glass Reveal Group (Crimson Dagger + Mask Cracks + Floor Sight Cone)
  const revealGroup = new THREE.Group();
  revealGroup.visible = false;
  const revealMaterials: (THREE.MeshStandardMaterial | THREE.MeshBasicMaterial)[] = [];
  let coneMesh: THREE.Mesh | undefined;

  if (isAssassin) {
    const crackMat = new THREE.MeshBasicMaterial({
      color: 0xff2e55,
      transparent: true,
      opacity: 0,
    });
    revealMaterials.push(crackMat);

    const crackL = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.095, 0.006), crackMat);
    crackL.position.set(-0.038, -0.022, -0.088);
    crackL.rotation.z = 0.28;
    maskGroup.add(crackL);

    const crackR = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.075, 0.006), crackMat);
    crackR.position.set(0.04, 0.055, -0.088);
    crackR.rotation.z = -0.35;
    maskGroup.add(crackR);

    // Gleaming crimson Venetian stiletto held realistically inside the right hand!
    const daggerGroup = new THREE.Group();
    daggerGroup.position.set(0, -0.62, -0.14);
    daggerGroup.rotation.x = Math.PI * 0.42;

    const bladeMat = new THREE.MeshStandardMaterial({
      color: 0xff2e55,
      emissive: new THREE.Color(0xff1e45),
      emissiveIntensity: 2.0,
      roughness: 0.14,
      metalness: 0.85,
      transparent: true,
      opacity: 0,
    });
    revealMaterials.push(bladeMat);

    const blade = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.44, 4), bladeMat);
    blade.position.y = -0.24;
    blade.rotation.x = Math.PI;
    daggerGroup.add(blade);

    const guardMat = new THREE.MeshStandardMaterial({
      color: 0xe5b869,
      metalness: 0.85,
      roughness: 0.25,
      transparent: true,
      opacity: 0,
    });
    revealMaterials.push(guardMat);

    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.02, 0.024), guardMat);
    daggerGroup.add(guard);

    rightArm.add(daggerGroup);

    // Projected crimson floor sight cone
    const shape = new THREE.Shape();
    shape.moveTo(0, 0);
    const segs = 24;
    for (let i = 0; i <= segs; i++) {
      const a = -visionHalfAngle + (i / segs) * visionHalfAngle * 2;
      shape.lineTo(Math.sin(a) * visionRange, Math.cos(a) * visionRange);
    }
    shape.closePath();

    const coneMat = new THREE.MeshBasicMaterial({
      color: 0xff2e55,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    revealMaterials.push(coneMat);

    coneMesh = new THREE.Mesh(new THREE.ShapeGeometry(shape), coneMat);
    coneMesh.rotation.x = -Math.PI / 2;
    coneMesh.position.y = 0.045;
    revealGroup.add(coneMesh);
  } else {
    const haloMat = new THREE.MeshBasicMaterial({
      color: 0x2ec4d6,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    revealMaterials.push(haloMat);
    const halo = new THREE.Mesh(new THREE.RingGeometry(0.46, 0.54, 28), haloMat);
    halo.rotation.x = -Math.PI / 2;
    halo.position.y = 0.04;
    revealGroup.add(halo);
  }

  root.add(revealGroup);

  return {
    root,
    body,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    headGroup,
    revealGroup,
    coneMesh,
    revealMaterials,
    eyeMat,
    maskMat,
    isAssassin,
  };
}

/**
 * Realistic tall Il Medico della Peste on a carved marble octagonal dais,
 * wearing oilskin leather greatcoat, sculpted curved beak mask, wide hat,
 * and holding a brass chain-hung lantern with Fresnel fBm volumetric amber beam.
 */
export function createPlagueDoctor(
  plinthRadius: number,
  lanternRange: number,
  lanternFovRad: number,
  contactAOTex?: THREE.Texture
): PlagueDoctorRig {
  const root = new THREE.Group();

  if (contactAOTex) {
    const ao = new THREE.Mesh(
      new THREE.PlaneGeometry(plinthRadius * 3.1, plinthRadius * 3.1),
      new THREE.MeshBasicMaterial({
        map: contactAOTex,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
      })
    );
    ao.rotation.x = -Math.PI / 2;
    ao.position.y = 0.014;
    root.add(ao);
  }

  const plinthMat = new THREE.MeshStandardMaterial({
    color: 0x8d8272,
    roughness: 0.52,
    metalness: 0.14,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xd9ad58,
    roughness: 0.3,
    metalness: 0.85,
  });

  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(plinthRadius, plinthRadius + 0.18, 0.38, 8),
    plinthMat
  );
  base.position.y = 0.19;
  base.receiveShadow = true;
  root.add(base);

  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(plinthRadius - 0.05, 0.04, 8, 32),
    goldMat
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.38;
  root.add(ring);

  const rotor = new THREE.Group();
  rotor.position.y = 0.38;
  root.add(rotor);

  const coatMat = new THREE.MeshPhysicalMaterial({
    color: 0x241e1b,
    roughness: 0.55,
    metalness: 0.1,
    clearcoat: 0.18,
  });
  const leatherMat = new THREE.MeshStandardMaterial({
    color: 0x171210,
    roughness: 0.42,
    metalness: 0.18,
  });
  const ivoryMat = new THREE.MeshPhysicalMaterial({
    color: 0xf0e8d8,
    roughness: 0.25,
    clearcoat: 0.6,
    clearcoatRoughness: 0.2,
  });
  applySubsurfaceScattering(ivoryMat, {
    color: 0xffc680,
    intensity: 0.6,
    power: 2.2,
    distortion: 0.42,
    ambient: 0.14,
  });

  if (!cachedTorsoGeo) cachedTorsoGeo = buildHumanTorsoGeometry();
  const torso = new THREE.Mesh(cachedTorsoGeo, coatMat);
  torso.scale.set(1.12, 1.15, 1.12);
  torso.position.y = 0.92;
  torso.castShadow = true;
  rotor.add(torso);

  // Layered oilskin greatcoat skirt + leather boots
  const coatSkirt = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.46, 0.96, 18), coatMat);
  coatSkirt.position.y = 0.48;
  coatSkirt.castShadow = true;
  rotor.add(coatSkirt);

  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.24, 0.08, 16), leatherMat);
  belt.position.y = 0.98;
  rotor.add(belt);
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.09, 0.04), goldMat);
  buckle.position.set(0, 0.98, -0.22);
  rotor.add(buckle);

  const shoulderCape = new THREE.Mesh(
    new THREE.ConeGeometry(0.42, 0.44, 16, 1, true),
    coatMat
  );
  shoulderCape.position.y = 1.48;
  rotor.add(shoulderCape);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.145, 16, 14), leatherMat);
  head.position.set(0, 1.84, 0);
  rotor.add(head);

  // Authentic curved ivory plague beak with strap
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.072, 0.36, 10), ivoryMat);
  beak.rotation.x = -Math.PI * 0.47;
  beak.position.set(0, 1.8, -0.24);
  rotor.add(beak);

  const goggleMat = new THREE.MeshBasicMaterial({ color: 0xffc045 });
  const gl = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 8), goggleMat);
  gl.position.set(-0.058, 1.86, -0.118);
  rotor.add(gl);
  const gr = gl.clone();
  gr.position.x = 0.058;
  rotor.add(gr);

  // Wide-brimmed leather hat
  const hatBrim = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.026, 24), leatherMat);
  hatBrim.position.y = 1.98;
  rotor.add(hatBrim);
  const hatTop = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.17, 0.2, 18), leatherMat);
  hatTop.position.y = 2.08;
  rotor.add(hatTop);

  // Extended right arm holding brass hanging lantern
  const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.05, 0.62, 10), coatMat);
  arm.rotation.x = Math.PI * 0.46;
  arm.position.set(0.28, 1.48, -0.34);
  rotor.add(arm);

  const hand = new THREE.Mesh(new THREE.SphereGeometry(0.048, 10, 8), leatherMat);
  hand.position.set(0.28, 1.5, -0.64);
  rotor.add(hand);

  const lanternOrb = new THREE.Mesh(
    new THREE.SphereGeometry(0.12, 14, 12),
    new THREE.MeshBasicMaterial({ color: 0xffcc66 })
  );
  lanternOrb.position.set(0.28, 1.32, -0.66);
  rotor.add(lanternOrb);

  const lanternCage = new THREE.Mesh(
    new THREE.CylinderGeometry(0.15, 0.12, 0.3, 6, 1, true),
    goldMat
  );
  lanternCage.position.copy(lanternOrb.position);
  rotor.add(lanternCage);

  const lanternLight = new THREE.SpotLight(0xffb020, 72, lanternRange + 6, lanternFovRad * 0.56, 0.5, 1.3);
  lanternLight.position.set(0, 1.36, -0.62);
  lanternLight.target.position.set(0, 0.2, -lanternRange);
  rotor.add(lanternLight);
  rotor.add(lanternLight.target);

  // Soft Fresnel + fBm GLSL volumetric amber cone beam
  const coneRadius = Math.tan(lanternFovRad / 2) * lanternRange;
  const volGeo = new THREE.ConeGeometry(coneRadius, lanternRange, 36, 1, true);
  volGeo.translate(0, -lanternRange / 2, 0);
  volGeo.rotateX(Math.PI / 2);
  const coneMat = createVolumetricBeamMaterial({
    color: 0xffb020,
    opacity: 0.46,
    speed: 0.36,
    noiseScale: 4.5,
    edgePower: 2.0,
    invertV: true,
  });
  const volCone = new THREE.Mesh(volGeo, coneMat);
  volCone.position.set(0, 1.32, -0.62);
  rotor.add(volCone);

  const half = lanternFovRad / 2;
  const arcPts: THREE.Vector3[] = [];
  for (let i = 0; i <= 24; i++) {
    const a = -half + (i / 24) * lanternFovRad;
    arcPts.push(new THREE.Vector3(Math.sin(a) * lanternRange, -0.34, -Math.cos(a) * lanternRange));
  }
  const floorConeMat = new THREE.MeshBasicMaterial({
    color: 0xffa820,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
  });
  const arcLine = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints(arcPts),
    new THREE.LineBasicMaterial({ color: 0xffb020, transparent: true, opacity: 0.38 })
  );
  rotor.add(arcLine);

  return { root, rotor, lanternLight, lanternOrb, coneMat, floorConeMat };
}

/** Grand suspended wrought-brass Venetian Palazzo Chandelier with 8 flickering candles. */
export function createChandelier(hasLight: boolean): ChandelierRig {
  const group = new THREE.Group();
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xc99c4a,
    metalness: 0.85,
    roughness: 0.28,
  });
  const waxMat = new THREE.MeshStandardMaterial({
    color: 0xf4ecdc,
    roughness: 0.65,
  });

  // Hanging chain rod up to 10.5m ceiling
  const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 3.2, 8), brassMat);
  chain.position.y = 1.6;
  group.add(chain);

  const wheel = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.055, 10, 32), brassMat);
  wheel.rotation.x = Math.PI / 2;
  group.add(wheel);

  const hub = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 1), brassMat);
  hub.position.y = -0.1;
  group.add(hub);

  const flames: THREE.Mesh[] = [];
  const candleCount = 8;
  for (let i = 0; i < candleCount; i++) {
    const a = (i / candleCount) * Math.PI * 2;
    const x = Math.cos(a) * 1.15;
    const z = Math.sin(a) * 1.15;

    const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1.15, 6), brassMat);
    spoke.position.set(x * 0.5, 0, z * 0.5);
    spoke.rotation.z = Math.PI / 2;
    spoke.rotation.y = -a;
    group.add(spoke);

    const candle = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.04, 0.24, 8), waxMat);
    candle.position.set(x, 0.14, z);
    group.add(candle);

    const flame = new THREE.Mesh(
      new THREE.SphereGeometry(0.06, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xffd584 })
    );
    flame.scale.set(0.75, 1.45, 0.75);
    flame.position.set(x, 0.31, z);
    group.add(flame);
    flames.push(flame);
  }

  const baseIntensity = 52;
  let light: THREE.PointLight | undefined;
  if (hasLight) {
    light = new THREE.PointLight(0xffcf8a, baseIntensity, 30, 1.4);
    light.position.y = -0.35;
    group.add(light);
  }

  return { group, flames, light, baseIntensity };
}

/** Upgraded ornate handheld 3D Venetian Truth Glass monocle with engraved brass compass ring. */
export function createTruthGlassViewmodel(): THREE.Group {
  const glass = new THREE.Group();

  const bronzeMat = new THREE.MeshStandardMaterial({
    color: 0xa67c37,
    metalness: 0.62,
    roughness: 0.42,
  });
  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: 0x3b2d1c,
    metalness: 0.55,
    roughness: 0.5,
  });

  // Outer sculpted antique-brass bezel
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.285, 0.013, 14, 56), bronzeMat);
  glass.add(rim);

  // Secondary stepped dark-bronze inner bezel groove
  const innerBezel = new THREE.Mesh(new THREE.TorusGeometry(0.273, 0.0055, 10, 56), darkMetalMat);
  glass.add(innerBezel);

  // Optical cyan hairline glow ring
  const cyanRim = new THREE.Mesh(
    new THREE.TorusGeometry(0.264, 0.0032, 8, 56),
    new THREE.MeshBasicMaterial({ color: 0x38f2ff, transparent: true, opacity: 0.72 })
  );
  glass.add(cyanRim);

  // Engraved compass reticle ticks around the entire bezel (8 major + 4 filigree diamonds)
  const ticksGroup = new THREE.Group();
  ticksGroup.name = 'compassTicks';
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const isMajor = i % 3 === 0;
    const tick = new THREE.Mesh(
      isMajor ? new THREE.OctahedronGeometry(0.013, 0) : new THREE.BoxGeometry(0.004, 0.014, 0.004),
      isMajor ? bronzeMat : new THREE.MeshBasicMaterial({ color: 0x38f2ff, transparent: true, opacity: 0.65 })
    );
    const rad = isMajor ? 0.296 : 0.254;
    tick.position.set(Math.cos(a) * rad, Math.sin(a) * rad, 0.004);
    if (!isMajor) tick.rotation.z = a + Math.PI / 2;
    ticksGroup.add(tick);
  }
  glass.add(ticksGroup);

  // Subtle curved white optical specular glint arc (upper-left lens curvature)
  const specArc = new THREE.Mesh(
    new THREE.TorusGeometry(0.244, 0.0022, 6, 20, Math.PI * 0.28),
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.35 })
  );
  specArc.rotation.z = Math.PI * 0.56;
  glass.add(specArc);

  // Ultra-subtle optical cyan lens tint
  const lensDisc = new THREE.Mesh(
    new THREE.CircleGeometry(0.264, 42),
    new THREE.MeshBasicMaterial({
      color: 0x2ec4d6,
      transparent: true,
      opacity: 0.035,
      depthWrite: false,
    })
  );
  glass.add(lensDisc);

  // Flush turned ebony-and-brass handle attached cleanly to outer rim
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.02, 0.036, 10), bronzeMat);
  collar.position.set(0.228, -0.215, 0);
  collar.rotation.z = 0.8;
  glass.add(collar);

  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.018, 0.24, 10), darkMetalMat);
  handle.position.set(0.315, -0.305, 0);
  handle.rotation.z = 0.8;
  glass.add(handle);

  return glass;
}

/** First-person Venetian Glass Stiletto / Mirror-Shard Defense viewmodel (slashes on E!). */
export function createStilettoViewmodel(): THREE.Group {
  const group = new THREE.Group();

  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xd9ad58,
    metalness: 0.88,
    roughness: 0.22,
  });
  const gripMat = new THREE.MeshStandardMaterial({
    color: 0x2a1820,
    roughness: 0.65,
  });
  const bladeMat = new THREE.MeshPhysicalMaterial({
    color: 0x8ef9ff,
    emissive: new THREE.Color(0x1cc8dc),
    emissiveIntensity: 0.85,
    metalness: 0.35,
    roughness: 0.1,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.9,
  });

  // Slender faceted crystalline Venetian stiletto blade
  const blade = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.38, 4), bladeMat);
  blade.scale.set(0.6, 1.0, 1.25);
  blade.position.y = 0.22;
  group.add(blade);

  // Ornate brass crossguard
  const guard = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.016, 0.022), goldMat);
  guard.position.y = 0.03;
  group.add(guard);

  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.016, 0.14, 10), gripMat);
  grip.position.y = -0.05;
  group.add(grip);

  const pommel = new THREE.Mesh(new THREE.OctahedronGeometry(0.018, 0), goldMat);
  pommel.position.y = -0.13;
  group.add(pommel);

  return group;
}

/** Spinning glowing 3D Venetian Reality Prism placed on an anchored bridge. */
export function createRealityPrism(): RealityPrismRig {
  const root = new THREE.Group();

  const crystalMat = new THREE.MeshPhysicalMaterial({
    color: 0x38f2ff,
    emissive: new THREE.Color(0x1ac8dc),
    emissiveIntensity: 1.35,
    roughness: 0.08,
    metalness: 0.15,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    transparent: true,
    opacity: 0.9,
  });
  applySubsurfaceScattering(crystalMat, {
    color: 0x7efbff,
    intensity: 0.9,
    power: 1.9,
    distortion: 0.5,
    ambient: 0.2,
  });

  const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), crystalMat);
  crystal.position.y = 1.45;
  root.add(crystal);

  const ringMat = new THREE.MeshBasicMaterial({
    color: 0xe5b869,
    transparent: true,
    opacity: 0.85,
  });
  const outerRing = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.025, 8, 32), ringMat);
  outerRing.position.y = 1.45;
  root.add(outerRing);

  const floorRing = new THREE.Mesh(
    new THREE.RingGeometry(0.88, 1.08, 36),
    new THREE.MeshBasicMaterial({
      color: 0x38f2ff,
      transparent: true,
      opacity: 0.78,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  floorRing.rotation.x = -Math.PI / 2;
  floorRing.position.y = 0.06;
  root.add(floorRing);

  const light = new THREE.PointLight(0x38f2ff, 20, 16, 1.4);
  light.position.y = 1.5;
  root.add(light);

  return { root, crystal, outerRing, floorRing, light, crystalMat, ringMat };
}

/** Levitating Golden Seal (Ovo Odorifero) or Chamber IV Sovereign Seal. */
export function createGoldenSeal(isSovereign: boolean): SealRig {
  const root = new THREE.Group();
  const core = new THREE.Group();
  core.position.y = isSovereign ? 1.85 : 1.5;
  root.add(core);

  const goldMat = new THREE.MeshPhysicalMaterial({
    color: 0xf0c774,
    emissive: new THREE.Color(0xe5b869),
    emissiveIntensity: isSovereign ? 1.5 : 1.15,
    metalness: 0.78,
    roughness: 0.16,
    clearcoat: 0.85,
  });
  applySubsurfaceScattering(goldMat, {
    color: 0xffd27a,
    intensity: 0.75,
    power: 2.0,
    distortion: 0.45,
    ambient: 0.2,
  });

  const scale = isSovereign ? 1.65 : 1.2;
  const egg = new THREE.Mesh(new THREE.OctahedronGeometry(0.28 * scale, 1), goldMat);
  egg.scale.set(0.85, 1.22, 0.85);
  core.add(egg);

  const ring1 = new THREE.Mesh(new THREE.TorusGeometry(0.45 * scale, 0.022, 8, 28), goldMat);
  ring1.rotation.x = Math.PI * 0.35;
  core.add(ring1);

  if (isSovereign) {
    const ring2 = new THREE.Mesh(
      new THREE.TorusGeometry(0.62 * scale, 0.022, 8, 32),
      new THREE.MeshBasicMaterial({ color: 0xff2e55 })
    );
    ring2.rotation.y = Math.PI * 0.5;
    core.add(ring2);
  }

  const beamMat = createVolumetricBeamMaterial({
    color: isSovereign ? 0xffc857 : 0xe5b869,
    opacity: isSovereign ? 0.34 : 0.18,
    speed: 0.22,
    noiseScale: 3.4,
    edgePower: 2.0,
    invertV: false,
  });
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.88, 9.8, 24, 1, true), beamMat);
  beam.position.y = 4.9;
  root.add(beam);

  const light = new THREE.PointLight(0xe5b869, isSovereign ? 30 : 18, isSovereign ? 20 : 14, 1.45);
  light.position.y = 1.8;
  root.add(light);

  return { root, core, beamMat, light, isSovereign };
}

/** Ornate Venetian Exit Portal Arch / South Grand Balcony. */
export function createExitPortal(r: number, style: 'arch' | 'balcony'): ExitPortalRig {
  const root = new THREE.Group();
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xd9ad58,
    metalness: 0.85,
    roughness: 0.28,
  });

  const archRadius = style === 'balcony' ? r : r * 0.92;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(archRadius, 0.16, 12, 36, Math.PI), goldMat);
  ring.position.y = 2.6;
  root.add(ring);

  const pillarGeo = new THREE.BoxGeometry(0.38, 2.7, 0.42);
  const leftP = new THREE.Mesh(pillarGeo, goldMat);
  leftP.position.set(-archRadius, 1.35, 0);
  root.add(leftP);
  const rightP = new THREE.Mesh(pillarGeo, goldMat);
  rightP.position.set(archRadius, 1.35, 0);
  root.add(rightP);

  const veilMat = new THREE.MeshBasicMaterial({
    color: 0x5c7296,
    transparent: true,
    opacity: 0.26,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const veil = new THREE.Mesh(
    new THREE.PlaneGeometry(archRadius * 1.9, 2.8 + archRadius * 0.8),
    veilMat
  );
  veil.position.y = 1.85;
  root.add(veil);

  const floorDisk = new THREE.Mesh(
    new THREE.RingGeometry(r - 0.16, r, 36),
    new THREE.MeshBasicMaterial({
      color: 0xe5b869,
      transparent: true,
      opacity: 0.65,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  floorDisk.rotation.x = -Math.PI / 2;
  floorDisk.position.y = 0.04;
  root.add(floorDisk);

  const light = new THREE.PointLight(0xe5b869, 10, 16, 1.45);
  light.position.y = 2.6;
  root.add(light);

  return { root, veilMat, light, ring };
}

/** Wrought-iron Venetian wall torch sconce with flickering flame mesh. */
export function createWallSconce(hasLight: boolean): {
  group: THREE.Group;
  flame: THREE.Mesh;
  light?: THREE.PointLight;
  baseIntensity: number;
} {
  const group = new THREE.Group();
  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x262220,
    metalness: 0.8,
    roughness: 0.45,
  });
  const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.4, 0.3), ironMat);
  group.add(bracket);

  const cup = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.24, 8), ironMat);
  cup.rotation.x = Math.PI;
  cup.position.set(0, 0.16, 0.22);
  group.add(cup);

  const flame = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.11, 1),
    new THREE.MeshBasicMaterial({ color: 0xffd27a })
  );
  flame.scale.set(0.8, 1.5, 0.8);
  flame.position.set(0, 0.38, 0.22);
  group.add(flame);

  const baseIntensity = 36;
  let light: THREE.PointLight | undefined;
  if (hasLight) {
    light = new THREE.PointLight(0xffb85e, baseIntensity, 24, 1.4);
    light.position.set(0, 0.46, 0.5);
    group.add(light);
  }

  return { group, flame, light, baseIntensity };
}
