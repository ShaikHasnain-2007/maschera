import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';

export interface PBRMapSet {
  map: THREE.Texture;
  normalMap: THREE.Texture;
  roughnessMap: THREE.Texture;
  aoMap: THREE.Texture;
}

export interface LoadedCharacterAsset {
  scene: THREE.Group;
  animations: THREE.AnimationClip[];
  baseScale: number;
  yOffset: number;
}

export interface LoadedPropAsset {
  scene: THREE.Group;
  baseScale: number;
  yOffset: number;
}

export interface DressedCharacterResult {
  root: THREE.Group;
  mixer: THREE.AnimationMixer | null;
  actions: Record<string, THREE.AnimationAction>;
  daggerMount: THREE.Group;
  capeMat: THREE.MeshPhysicalMaterial;
}

export interface AssetLibrary {
  envMap: THREE.Texture;
  skyTexture: THREE.Texture;
  floorPBR: PBRMapSet;
  wallPBR: PBRMapSet;
  soldier: LoadedCharacterAsset;
  lantern: LoadedPropAsset;
  horseStatue: LoadedPropAsset;
  veniceMask: LoadedPropAsset;
  cloneMasqueradeHuman: (tintHex: number, isAssassin: boolean) => DressedCharacterResult;
  cloneProp: (asset: LoadedPropAsset) => THREE.Group;
  dispose: () => void;
}

function configureTexture(tex: THREE.Texture, isColor: boolean): THREE.Texture {
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4; // crisp & fast on integrated GPUs too
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  return tex;
}

function normalizeModel(root: THREE.Group, targetHeight: number, alignBottomToZero = true): {
  baseScale: number;
  yOffset: number;
} {
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root);
  const size = new THREE.Vector3();
  box.getSize(size);
  const h = Math.max(0.001, size.y);
  const baseScale = targetHeight / h;
  const yOffset = alignBottomToZero ? -box.min.y * baseScale : 0;
  return { baseScale, yOffset };
}

function setupShadowsAndPBR(obj: THREE.Object3D, castShadow = true): void {
  obj.traverse((child) => {
    if (child instanceof THREE.Mesh) {
      child.castShadow = castShadow;
      child.receiveShadow = true;
      if (child.material instanceof THREE.MeshStandardMaterial) {
        child.material.envMapIntensity = 1.1;
      }
    }
  });
}

// Shared cape & gold trim geometries (zero per-character GPU duplication!)
let sharedMantleGeo: THREE.BufferGeometry | null = null;
let sharedCloakGeo: THREE.BufferGeometry | null = null;
let sharedGoldTrimGeo: THREE.BufferGeometry | null = null;

function ensureCapeGeometries() {
  if (!sharedMantleGeo) {
    // Draped aristocratic Venetian shoulder cape wrapping back/shoulders
    sharedMantleGeo = new THREE.ConeGeometry(0.38, 0.44, 14, 1, true, Math.PI * 0.25, Math.PI * 1.5);
  }
  if (!sharedCloakGeo) {
    // Flowing pleated velvet back cloak
    sharedCloakGeo = new THREE.CylinderGeometry(0.24, 0.42, 1.05, 14, 1, true, Math.PI * 0.35, Math.PI * 1.3);
  }
  if (!sharedGoldTrimGeo) {
    sharedGoldTrimGeo = new THREE.TorusGeometry(0.18, 0.015, 8, 20);
  }
}

export async function loadAssetLibrary(
  renderer: THREE.WebGLRenderer,
  onProgress?: (label: string, ratio: number) => void
): Promise<AssetLibrary> {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const hdrLoader = new HDRLoader();
  const texLoader = new THREE.TextureLoader();
  const dracoLoader = new DRACOLoader();
  dracoLoader.setDecoderPath('/draco/');
  const gltfLoader = new GLTFLoader();
  gltfLoader.setDRACOLoader(dracoLoader);

  const totalSteps = 13;
  let done = 0;
  let settled = false;
  const tick = (label: string) => {
    if (settled) return;
    done++;
    onProgress?.(label, Math.min(0.95, done / totalSteps));
  };

  const loadTex = (url: string, isColor: boolean, label: string) =>
    texLoader.loadAsync(url).then((t) => {
      tick(label);
      return configureTexture(t, isColor);
    });

  const loadGltf = (url: string, label: string) =>
    gltfLoader.loadAsync(url).then((g) => {
      tick(label);
      return g;
    });

  onProgress?.('Loading Venice Sunset HDRI…', 0.05);

  const [
    hdrTex,
    fDiff, fNorm, fRough, fAO,
    wDiff, wNorm, wRough, wAO,
    soldierGltf,
    lanternGltf,
    horseGltf,
    maskGltf,
  ] = await Promise.all([
    hdrLoader.loadAsync('/assets/hdri/venice_sunset_1k.hdr').then((t) => {
      tick('Venice sunset sky ready');
      return t;
    }),
    loadTex('/assets/textures/floor/diffuse.jpg', true, 'Marble tiles…'),
    loadTex('/assets/textures/floor/nor_gl.jpg', false, 'Marble normals…'),
    loadTex('/assets/textures/floor/rough.jpg', false, 'Marble sheen…'),
    loadTex('/assets/textures/floor/ao.jpg', false, 'Marble AO…'),
    loadTex('/assets/textures/wall/diffuse.jpg', true, 'Byzantine limestone…'),
    loadTex('/assets/textures/wall/nor_gl.jpg', false, 'Limestone normals…'),
    loadTex('/assets/textures/wall/rough.jpg', false, 'Limestone roughness…'),
    loadTex('/assets/textures/wall/ao.jpg', false, 'Limestone AO…'),
    loadGltf('/assets/models/Soldier.glb', 'Rigged masquerade actors…'),
    loadGltf('/assets/models/Lantern_01/Lantern_01_1k.gltf', 'Antique brass lantern…'),
    loadGltf('/assets/models/horse_statue_01/horse_statue_01_1k.gltf', 'St. Mark horses…'),
    loadGltf('/assets/models/venice_mask.glb', 'Museum Carnival mask…'),
  ]).finally(() => {
    settled = true;
    dracoLoader.dispose();
  });

  hdrTex.mapping = THREE.EquirectangularReflectionMapping;
  const envMap = pmrem.fromEquirectangular(hdrTex).texture;
  pmrem.dispose();

  const makeCharAsset = (g: GLTF, height: number): LoadedCharacterAsset => {
    const { baseScale, yOffset } = normalizeModel(g.scene, height, true);
    setupShadowsAndPBR(g.scene, true);
    return { scene: g.scene, animations: g.animations, baseScale, yOffset };
  };

  const makePropAsset = (g: GLTF, height: number, alignBottom = true): LoadedPropAsset => {
    const { baseScale, yOffset } = normalizeModel(g.scene, height, alignBottom);
    setupShadowsAndPBR(g.scene, true);
    return { scene: g.scene, baseScale, yOffset };
  };

  const soldier = makeCharAsset(soldierGltf, 1.82);
  const lantern = makePropAsset(lanternGltf, 0.56, true);
  const horseStatue = makePropAsset(horseGltf, 2.55, true);
  const veniceMask = makePropAsset(maskGltf, 1.25, false);

  /**
   * Builds a cohesive, realistic rigged Venetian masquerade noble:
   * - Real animated human skeleton (Idle / Walk / Run blending)
   * - Sci-fi visor hidden; authentic museum 3D feathered venice_mask.glb attached to mixamorig:Head bone!
   * - Draped velvet Renaissance cape + gold collar clasp attached to mixamorig:Spine2 bone!
   * - Dedicated right-hand bone mount (mixamorig:RightHand) for La Bauta's Truth-Glass stiletto!
   * Guests and killers share identical visual wardrobe outside the Truth Glass!
   */
  const cloneMasqueradeHuman = (tintHex: number, _isAssassin: boolean): DressedCharacterResult => {
    ensureCapeGeometries();
    const wrapper = new THREE.Group();
    const cloned = SkeletonUtils.clone(soldier.scene) as THREE.Group;
    cloned.scale.setScalar(soldier.baseScale);
    cloned.position.y = soldier.yOffset;
    wrapper.add(cloned);

    const tint = new THREE.Color(tintHex);
    cloned.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        // Hide the modern tactical visor completely so the real Venice mask sits cleanly on the face!
        if (child.name.toLowerCase().includes('visor')) {
          child.visible = false;
          return;
        }
        const mats = Array.isArray(child.material) ? child.material : [child.material];
        const nextMats = mats.map((m) => {
          if (m instanceof THREE.MeshStandardMaterial) {
            const cm = m.clone();
            cm.color.copy(tint);
            cm.roughness = 0.68;
            cm.metalness = 0.14;
            cm.envMapIntensity = 0.95;
            return cm;
          }
          return m;
        });
        child.material = Array.isArray(child.material) ? nextMats : nextMats[0];
      }
    });

    // Shared velvet cloak material (subtle sheen for rich Renaissance cloth!)
    const capeMat = new THREE.MeshPhysicalMaterial({
      color: tintHex,
      roughness: 0.72,
      metalness: 0.06,
      sheen: 0.65,
      sheenColor: new THREE.Color(tintHex).lerp(new THREE.Color(0xf0d2a0), 0.35),
      side: THREE.DoubleSide,
    });
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xd6aa55,
      metalness: 0.85,
      roughness: 0.28,
    });

    wrapper.updateMatrixWorld(true);
    const tmpScale = new THREE.Vector3();

    // Helper: Three.js GLTFLoader sanitizes colons out of Mixamo bone names ('mixamorig:Head' -> 'mixamorigHead')
    const findBone = (name: string) =>
      cloned.getObjectByName(name) || cloned.getObjectByName(name.replace(':', ''));

    // 1. Attach draped velvet Venetian cape & brass collar clasp cleanly on the body (plus spine-tracked cloak!)
    const spineBone = findBone('mixamorig:Spine2');
    const capeGroup = new THREE.Group();
    const mantle = new THREE.Mesh(sharedMantleGeo!, capeMat);
    mantle.scale.set(1.22, 1.15, 1.18);
    mantle.position.set(0, 1.38, 0.04);
    mantle.rotation.y = Math.PI;
    mantle.castShadow = true;
    capeGroup.add(mantle);

    const cloak = new THREE.Mesh(sharedCloakGeo!, capeMat);
    cloak.scale.set(1.25, 1.2, 1.15);
    cloak.position.set(0, 0.78, 0.08);
    cloak.rotation.y = Math.PI;
    cloak.rotation.x = 0.08;
    cloak.castShadow = true;
    capeGroup.add(cloak);

    const collar = new THREE.Mesh(sharedGoldTrimGeo!, goldMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.set(0, 1.54, 0.0);
    capeGroup.add(collar);

    // Attach cape directly to wrapper so it always drapes gracefully upright regardless of Mixamo bone axes!
    wrapper.add(capeGroup);
    void spineBone;

    // 2. Attach real museum-quality feathered 3D Venetian Carnival mask to Head bone!
    const headBone = findBone('mixamorig:Head');
    if (headBone) {
      headBone.getWorldScale(tmpScale);
      const inv = 1 / Math.max(0.001, tmpScale.y);
      const maskMount = new THREE.Group();
      maskMount.scale.setScalar(inv);
      const maskMesh = veniceMask.scene.clone(true);
      // Scale museum feathered mask cleanly to human head size (~0.48m including ornate plumes!)
      maskMesh.scale.setScalar(veniceMask.baseScale * 0.42);
      maskMesh.position.set(0, 0.12, 0.16);
      maskMount.add(maskMesh);
      headBone.add(maskMount);
    } else {
      // Fallback anchored cleanly to head height
      const maskMesh = veniceMask.scene.clone(true);
      maskMesh.scale.setScalar(veniceMask.baseScale * 0.42);
      maskMesh.position.set(0, 1.66, -0.16);
      maskMesh.rotation.y = Math.PI;
      wrapper.add(maskMesh);
    }

    // 3. Dedicated mount on Right Hand bone for La Bauta's Truth-Glass stiletto dagger
    const daggerMount = new THREE.Group();
    const handBone = findBone('mixamorig:RightHand');
    if (handBone) {
      handBone.getWorldScale(tmpScale);
      const inv = 1 / Math.max(0.001, tmpScale.y);
      daggerMount.scale.setScalar(inv);
      handBone.add(daggerMount);
    } else {
      daggerMount.position.set(0.32, 1.08, -0.3);
      wrapper.add(daggerMount);
    }

    let mixer: THREE.AnimationMixer | null = null;
    const actions: Record<string, THREE.AnimationAction> = {};
    if (soldier.animations.length > 0) {
      mixer = new THREE.AnimationMixer(cloned);
      for (const clip of soldier.animations) {
        actions[clip.name.toLowerCase()] = mixer.clipAction(clip);
      }
      actions['default'] = mixer.clipAction(soldier.animations[0]);
    }

    return { root: wrapper, mixer, actions, daggerMount, capeMat };
  };

  const cloneProp = (asset: LoadedPropAsset): THREE.Group => {
    const wrapper = new THREE.Group();
    const cloned = asset.scene.clone(true);
    cloned.scale.setScalar(asset.baseScale);
    cloned.position.y = asset.yOffset;
    wrapper.add(cloned);
    return wrapper;
  };

  return {
    envMap,
    skyTexture: hdrTex,
    floorPBR: { map: fDiff, normalMap: fNorm, roughnessMap: fRough, aoMap: fAO },
    wallPBR: { map: wDiff, normalMap: wNorm, roughnessMap: wRough, aoMap: wAO },
    soldier,
    lantern,
    horseStatue,
    veniceMask,
    cloneMasqueradeHuman,
    cloneProp,
    dispose: () => {
      envMap.dispose();
      hdrTex.dispose();
      [fDiff, fNorm, fRough, fAO, wDiff, wNorm, wRough, wAO].forEach((t) => t.dispose());
    },
  };
}
