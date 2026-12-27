import * as THREE from 'three';

/**
 * Shared GLSL 2D value + multi-octave fBm (fractional Brownian motion) noise.
 * Used across volumetric light beams, animated canal water, and atmospheric shaders.
 */
const GLSL_FBM_NOISE = /* glsl */ `
  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
  }

  float fbm(vec2 p) {
    float val = 0.0;
    float amp = 0.5;
    mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
    for (int i = 0; i < 4; i++) {
      val += amp * vnoise(p);
      p = rot * p * 2.02;
      amp *= 0.5;
    }
    return val;
  }

  float safePow(float base, float expVal) {
    return pow(max(base, 0.0001), expVal);
  }

  vec3 safeNorm(vec3 v) {
    return v / max(length(v), 0.0001);
  }
`;

export interface VolumetricBeamUniforms {
  uTime: { value: number };
  uColor: { value: THREE.Color };
  uOpacity: { value: number };
  uSpeed: { value: number };
  uNoiseScale: { value: number };
  uEdgePower: { value: number };
}

/**
 * Real GLSL volumetric light shaft / cone material with:
 * - Soft view-space Fresnel silhouette falloff (zero hard polygon edges from any angle)
 * - Smooth longitudinal distance fade
 * - Animated multi-octave fBm dust/fog turbulence scrolling through the beam
 */
export function createVolumetricBeamMaterial(options: {
  color: number;
  opacity: number;
  speed?: number;
  noiseScale?: number;
  edgePower?: number;
  invertV?: boolean;
}): THREE.ShaderMaterial {
  const invertV = options.invertV ? '1.0 - vUv.y' : 'vUv.y';
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(options.color) },
      uOpacity: { value: options.opacity },
      uSpeed: { value: options.speed ?? 0.28 },
      uNoiseScale: { value: options.noiseScale ?? 4.2 },
      uEdgePower: { value: options.edgePower ?? 2.3 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mvPos.xyz;
        vNormalView = normalMatrix * normal;
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uColor;
      uniform float uOpacity;
      uniform float uSpeed;
      uniform float uNoiseScale;
      uniform float uEdgePower;
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      ${GLSL_FBM_NOISE}

      void main() {
        float t = ${invertV};
        // Smooth longitudinal attenuation at both ends (NaN-safe pow!)
        float tipFade = smoothstep(0.0, 0.28, t);
        float endFade = safePow(1.0 - smoothstep(0.28, 1.0, t), 1.55);

        // Soft Fresnel edge falloff eliminates hard cone edges from every angle
        vec3 n = safeNorm(vNormalView);
        vec3 v = safeNorm(vViewPos);
        float ndv = abs(dot(n, v));
        float edge = safePow(clamp(ndv, 0.0, 1.0), uEdgePower);

        // Scrolling procedural fBm dust turbulence inside the light shaft
        vec2 nUv = vec2(vUv.x * uNoiseScale, t * uNoiseScale * 0.7 - uTime * uSpeed);
        float dust = fbm(nUv);
        float swirl = fbm(nUv * 1.8 + vec2(uTime * 0.09, -uTime * uSpeed * 0.45));
        float density = mix(0.62, 1.38, dust * 0.65 + swirl * 0.35);

        float alpha = clamp(tipFade * endFade * edge * density * uOpacity, 0.0, 1.0);
        if (alpha < 0.002) discard;
        vec3 safeCol = clamp(uColor * (0.85 + 0.35 * dust), vec3(0.0), vec3(2.5));
        gl_FragColor = vec4(safeCol, alpha);
      }
    `,
  });
}

/**
 * Animated procedural fBm GLSL shader for the moonlit Venetian canal water surface.
 * Sits just above the real-time Planar Reflector so mirror reflections shine through
 * churning dark sapphire ripples and Fresnel moonlight specular glints.
 */
export function createCanalWaterMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uDeepColor: { value: new THREE.Color(0x0b2a38) },
      uShallowColor: { value: new THREE.Color(0x1f596d) },
      uGlintColor: { value: new THREE.Color(0xffdfa6) },
      uOpacity: { value: 0.94 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vWorldXZ;
      varying vec3 vWorldPos;
      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        vWorldXZ = worldPos.xz;
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uDeepColor;
      uniform vec3 uShallowColor;
      uniform vec3 uGlintColor;
      uniform float uOpacity;
      varying vec2 vWorldXZ;
      varying vec3 vWorldPos;
      ${GLSL_FBM_NOISE}

      void main() {
        vec2 p = vWorldXZ * 0.42;
        vec2 flow1 = vec2(uTime * 0.14, uTime * 0.09);
        vec2 flow2 = vec2(-uTime * 0.08, uTime * 0.16);

        float h = fbm(p + flow1);
        float hX = fbm(p + vec2(0.06, 0.0) + flow1);
        float hZ = fbm(p + vec2(0.0, 0.06) + flow1);
        float h2 = fbm(p * 1.9 + flow2);

        vec3 normal = safeNorm(vec3((h - hX) * 5.2, 1.0, (h - hZ) * 5.2));
        vec3 viewDir = safeNorm(cameraPosition - vWorldPos);
        vec3 moonDir = safeNorm(vec3(0.45, 0.85, 0.35));

        // NaN-safe Fresnel blend
        float fresnel = safePow(clamp(1.0 - dot(normal, viewDir), 0.0, 1.0), 3.0);

        // Specular moonlit ripple glints + subtle caustic webbing
        vec3 halfVec = safeNorm(moonDir + viewDir);
        float spec = safePow(clamp(dot(normal, halfVec), 0.0, 1.0), 42.0);
        float caustic = smoothstep(0.62, 0.88, h * 0.55 + h2 * 0.45);

        vec3 col = mix(uDeepColor, uShallowColor, clamp(h * 0.65 + h2 * 0.35, 0.0, 1.0));
        col += uGlintColor * (spec * 1.15 + caustic * 0.16 + fresnel * 0.18);
        col = clamp(col, vec3(0.0), vec3(2.5));

        float alpha = clamp(uOpacity - fresnel * 0.14 + spec * 0.1, 0.72, 0.98);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}

export interface SSSOptions {
  color: number;
  intensity?: number;
  power?: number;
  distortion?: number;
  ambient?: number;
}

/**
 * Injects physically inspired Subsurface Scattering (SSS) wrap + back-lit translucency
 * into Three.js MeshPhysicalMaterial / MeshStandardMaterial via onBeforeCompile.
 * Ideal for sculpted Venetian ivory porcelain masks, wax seals, velvet banners, & crystals.
 */
export function applySubsurfaceScattering(
  material: THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial,
  opts: SSSOptions
): void {
  const sssColor = new THREE.Color(opts.color);
  const intensity = opts.intensity ?? 0.58;
  const power = opts.power ?? 2.6;
  const distortion = opts.distortion ?? 0.35;
  const ambient = opts.ambient ?? 0.18;

  material.onBeforeCompile = (shader) => {
    shader.uniforms.uSSSColor = { value: sssColor };
    shader.uniforms.uSSSIntensity = { value: intensity };
    shader.uniforms.uSSSPower = { value: power };
    shader.uniforms.uSSSDistortion = { value: distortion };
    shader.uniforms.uSSSAmbient = { value: ambient };

    shader.fragmentShader =
      /* glsl */ `
      uniform vec3 uSSSColor;
      uniform float uSSSIntensity;
      uniform float uSSSPower;
      uniform float uSSSDistortion;
      uniform float uSSSAmbient;
    ` + shader.fragmentShader;

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <lights_fragment_end>',
      /* glsl */ `
      #include <lights_fragment_end>
      // NaN-safe view-dependent subsurface wrap + rim back-scatter approximation
      float sssViewLen = max(length(vViewPosition), 0.0001);
      vec3 sssView = vViewPosition / sssViewLen;
      float sssNormLen = max(length(normal), 0.0001);
      vec3 sssNorm = normal / sssNormLen;
      float sssNdv = clamp(1.0 - max(dot(sssNorm, sssView), 0.0), 0.0001, 1.0);
      float sssRim = pow(sssNdv, uSSSPower);
      vec3 sssRawLight = vec3(0.35, 0.72, 0.55) + sssNorm * uSSSDistortion;
      vec3 sssLightDir = sssRawLight / max(length(sssRawLight), 0.0001);
      float sssBack = pow(clamp(dot(sssView, -sssLightDir), 0.0001, 1.0), 1.8);
      vec3 sssContrib = uSSSColor * (sssRim * 0.7 + sssBack * 0.55 + uSSSAmbient) * uSSSIntensity;
      reflectedLight.directDiffuse += clamp(sssContrib, vec3(0.0), vec3(2.0));
      `
    );
  };
  material.customProgramCacheKey = () =>
    `maschera-sss-${sssColor.getHexString()}-${intensity.toFixed(2)}-${power.toFixed(1)}`;
}
