import * as THREE from 'three';

export interface MarblePBR {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  aoMap: THREE.CanvasTexture;
}

export interface StonePBR {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  aoMap: THREE.CanvasTexture;
}

export interface ProceduralTextureSet {
  marble: MarblePBR;
  stone: StonePBR;
  ceiling: THREE.CanvasTexture;
  ceilingAO: THREE.CanvasTexture;
  water: THREE.CanvasTexture;
  banner: THREE.CanvasTexture;
  crystalBridge: THREE.CanvasTexture;
  dustSprite: THREE.CanvasTexture;
  lanternBeam: THREE.CanvasTexture;
  contactAO: THREE.CanvasTexture;
  edgeAO: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function configureRepeat(tex: THREE.CanvasTexture, rx: number, ry: number, srgb = true): THREE.CanvasTexture {
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(rx, ry);
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function seededRand(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

// ── Tileable 2D Value + Multi-Octave fBm Procedural Noise ──
function tileHash(ix: number, iy: number, period: number, seed: number): number {
  const x = ((ix % period) + period) % period;
  const y = ((iy % period) + period) % period;
  let n = x * 374761393 + y * 668265263 + seed * 1442695041;
  n = (n ^ (n >> 13)) * 1274126177;
  return ((n ^ (n >> 16)) >>> 0) / 4294967295;
}

function smoothstep(t: number): number {
  return t * t * (3 - 2 * t);
}

function tileValueNoise(x: number, y: number, period: number, seed: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = smoothstep(x - xi);
  const yf = smoothstep(y - yi);

  const a = tileHash(xi, yi, period, seed);
  const b = tileHash(xi + 1, yi, period, seed);
  const c = tileHash(xi, yi + 1, period, seed);
  const d = tileHash(xi + 1, yi + 1, period, seed);

  const ab = a + (b - a) * xf;
  const cd = c + (d - c) * xf;
  return ab + (cd - ab) * yf;
}

/** Seamless tileable multi-octave fractional Brownian motion (fBm) noise in [0, 1]. */
function tileFbm(u: number, v: number, baseFreq: number, octaves: number, seed: number): number {
  let val = 0;
  let amp = 0.5;
  let norm = 0;
  let freq = baseFreq;
  for (let i = 0; i < octaves; i++) {
    val += amp * tileValueNoise(u * freq, v * freq, freq, seed + i * 31);
    norm += amp;
    freq *= 2;
    amp *= 0.5;
  }
  return val / norm;
}

export function createProceduralTextures(): ProceduralTextureSet {
  const created: THREE.Texture[] = [];

  // 1. Venetian Black & Gold Veined Marble (fBm Domain-Warped Albedo + Roughness + Bump + AO)
  const [mAlbedoC, mA] = makeCanvas(512, 512);
  const [mRoughC, mR] = makeCanvas(512, 512);
  const [mBumpC, mB] = makeCanvas(512, 512);
  const [mAOC, mAO] = makeCanvas(512, 512);

  // Per-pixel seamless fBm base marble & domain-warped organic veining
  const mImg = mA.createImageData(512, 512);
  const rImg = mR.createImageData(512, 512);
  const bImg = mB.createImageData(512, 512);
  const aoImg = mAO.createImageData(512, 512);

  for (let y = 0; y < 512; y++) {
    const v = y / 512;
    for (let x = 0; x < 512; x++) {
      const u = x / 512;
      const idx = (y * 512 + x) * 4;

      // Domain-warped fBm for genuine glossy marble mineral veins
      const warpX = tileFbm(u, v, 4, 3, 17);
      const warpY = tileFbm(u + 0.37, v + 0.19, 4, 3, 53);
      const n = tileFbm(u + warpX * 0.28, v + warpY * 0.28, 6, 4, 101);
      const vein = Math.pow(1 - Math.abs(Math.sin((u * 3 + v * 2 + n * 2.6) * Math.PI)), 10);
      const goldVein = Math.pow(1 - Math.abs(Math.sin((u * 2 - v * 3 + warpX * 2.4) * Math.PI)), 18);

      // Diamond tile pattern
      const dx = Math.abs(((u * 2) % 1) - 0.5);
      const dy = Math.abs(((v * 2) % 1) - 0.5);
      const diamond = dx + dy;
      const isAlt = diamond < 0.5;
      const groutDist = Math.abs(diamond - 0.5);
      const isGrout = groutDist < 0.012;

      // Real-world Venetian Carrara ivory-cream & Verona deep forest-slate marble diamond checkerboard!
      const baseR = (isAlt ? 186 : 58) + n * 28;
      const baseG = (isAlt ? 176 : 64) + n * 26;
      const baseB = (isAlt ? 158 : 72) + n * 24;

      let R = baseR + vein * (isAlt ? -38 : 38) + goldVein * 92;
      let G = baseG + vein * (isAlt ? -36 : 34) + goldVein * 68;
      let B = baseB + vein * (isAlt ? -34 : 28) + goldVein * 28;

      let rough = (isAlt ? 48 : 38) + (1 - n) * 28;
      let bump = 132 + n * 42 - vein * 16;
      let ao = 235 + n * 20;

      if (isGrout) {
        // Brushed antique-brass & warm mortar seam
        R = 178;
        G = 144;
        B = 82;
        rough = 135;
        bump = 46;
        ao = 140;
      } else if (groutDist < 0.045) {
        const f = groutDist / 0.045;
        ao *= 0.78 + f * 0.22;
      }

      mImg.data[idx] = Math.min(255, R);
      mImg.data[idx + 1] = Math.min(255, G);
      mImg.data[idx + 2] = Math.min(255, B);
      mImg.data[idx + 3] = 255;

      rImg.data[idx] = rImg.data[idx + 1] = rImg.data[idx + 2] = Math.min(255, rough);
      rImg.data[idx + 3] = 255;

      bImg.data[idx] = bImg.data[idx + 1] = bImg.data[idx + 2] = Math.max(0, Math.min(255, bump));
      bImg.data[idx + 3] = 255;

      aoImg.data[idx] = aoImg.data[idx + 1] = aoImg.data[idx + 2] = Math.max(0, Math.min(255, ao));
      aoImg.data[idx + 3] = 255;
    }
  }
  mA.putImageData(mImg, 0, 0);
  mR.putImageData(rImg, 0, 0);
  mB.putImageData(bImg, 0, 0);
  mAO.putImageData(aoImg, 0, 0);

  // Small gold corner medallions on marble diamonds
  for (const [cx, cy] of [
    [256, 0], [256, 512], [0, 256], [512, 256], [256, 256],
  ]) {
    mA.fillStyle = '#c89b4b';
    mA.beginPath();
    mA.moveTo(cx, cy - 8);
    mA.lineTo(cx + 8, cy);
    mA.lineTo(cx, cy + 8);
    mA.lineTo(cx - 8, cy);
    mA.closePath();
    mA.fill();
  }

  const marble: MarblePBR = {
    map: configureRepeat(new THREE.CanvasTexture(mAlbedoC), 1, 1, true),
    roughnessMap: configureRepeat(new THREE.CanvasTexture(mRoughC), 1, 1, false),
    bumpMap: configureRepeat(new THREE.CanvasTexture(mBumpC), 1, 1, false),
    aoMap: configureRepeat(new THREE.CanvasTexture(mAOC), 1, 1, false),
  };
  created.push(marble.map, marble.roughnessMap, marble.bumpMap, marble.aoMap);

  // 2. Aged Palazzo Stone Walls (fBm Weathered Limestone + Mortar Crevice Bump & AO)
  const [sAlbedoC, sA] = makeCanvas(512, 512);
  const [sBumpC, sB] = makeCanvas(512, 512);
  const [sAOC, sAO] = makeCanvas(512, 512);
  const randS = seededRand(9913);

  const sImg = sA.createImageData(512, 512);
  const sbImg = sB.createImageData(512, 512);
  const saImg = sAO.createImageData(512, 512);

  const rows = 8;
  const cols = 4;

  for (let y = 0; y < 512; y++) {
    const v = y / 512;
    const row = Math.floor(v * rows);
    const rv = (v * rows) % 1;
    const offset = (row % 2) * 0.5;
    for (let x = 0; x < 512; x++) {
      const u = x / 512;
      const idx = (y * 512 + x) * 4;
      const colCoord = u * cols + offset;
      const col = Math.floor(colCoord);
      const cu = colCoord % 1;

      const blockHash = tileHash(col, row, 16, 777);
      const fbmVal = tileFbm(u, v, 8, 4, 211);
      const micro = tileFbm(u, v, 16, 2, 409);

      const mortarY = Math.min(rv, 1 - rv);
      const mortarX = Math.min(cu, 1 - cu) * (rows / cols);
      const mortarDist = Math.min(mortarX, mortarY);
      const isMortar = mortarDist < 0.036;

      // Subtle vertical weathering gradient (warm aged Venetian travertine/ochre-limestone!)
      const damp = 0.86 + 0.14 * Math.sin(v * Math.PI);

      let R = (146 + blockHash * 28 + fbmVal * 26 + micro * 10) * damp;
      let G = (128 + blockHash * 24 + fbmVal * 22 + micro * 9) * damp;
      let B = (104 + blockHash * 18 + fbmVal * 18 + micro * 8) * damp;
      let bump = 115 + fbmVal * 70 + micro * 35;
      let ao = 222 + fbmVal * 32;

      if (isMortar) {
        R *= 0.56;
        G *= 0.54;
        B *= 0.52;
        bump = 28 + fbmVal * 24;
        ao = 110;
      } else if (mortarDist < 0.14) {
        const f = mortarDist / 0.14;
        ao *= 0.72 + f * 0.28;
        R *= 0.84 + f * 0.16;
        G *= 0.84 + f * 0.16;
        B *= 0.84 + f * 0.16;
      }

      // Gentle baseboard & crown ambient occlusion
      if (v > 0.88) {
        const bf = (1 - v) / 0.12;
        ao *= 0.62 + bf * 0.38;
      }
      if (v < 0.08) {
        const tf = v / 0.08;
        ao *= 0.68 + tf * 0.32;
      }

      sImg.data[idx] = Math.min(255, R);
      sImg.data[idx + 1] = Math.min(255, G);
      sImg.data[idx + 2] = Math.min(255, B);
      sImg.data[idx + 3] = 255;

      sbImg.data[idx] = sbImg.data[idx + 1] = sbImg.data[idx + 2] = Math.min(255, bump);
      sbImg.data[idx + 3] = 255;

      saImg.data[idx] = saImg.data[idx + 1] = saImg.data[idx + 2] = Math.min(255, ao);
      saImg.data[idx + 3] = 255;
    }
  }
  sA.putImageData(sImg, 0, 0);
  sB.putImageData(sbImg, 0, 0);
  sAO.putImageData(saImg, 0, 0);

  // Antique-gold wainscot line
  sA.fillStyle = `rgba(229, 184, 105, ${0.22 + randS() * 0.04})`;
  sA.fillRect(0, 490, 512, 5);

  const stone: StonePBR = {
    map: configureRepeat(new THREE.CanvasTexture(sAlbedoC), 1, 1, true),
    bumpMap: configureRepeat(new THREE.CanvasTexture(sBumpC), 1, 1, false),
    aoMap: configureRepeat(new THREE.CanvasTexture(sAOC), 1, 1, false),
  };
  created.push(stone.map, stone.bumpMap, stone.aoMap);

  // 3. Warm Walnut-Timber & Gilded Plaster Coffered Ceiling
  const [ceilC, cCtx] = makeCanvas(512, 512);
  const [ceilAOC, cAO] = makeCanvas(512, 512);
  cCtx.fillStyle = '#3d2c20';
  cCtx.fillRect(0, 0, 512, 512);
  cAO.fillStyle = '#d4d4d4';
  cAO.fillRect(0, 0, 512, 512);

  for (let gx = 0; gx < 2; gx++) {
    for (let gy = 0; gy < 2; gy++) {
      const x = gx * 256;
      const y = gy * 256;
      const g = cAO.createRadialGradient(x + 128, y + 128, 32, x + 128, y + 128, 128);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.7, '#b5b5b5');
      g.addColorStop(1, '#585858');
      cAO.fillStyle = g;
      cAO.fillRect(x + 18, y + 18, 220, 220);

      // Warm frescoed cream-ochre inner panel
      cCtx.fillStyle = '#5c4632';
      cCtx.fillRect(x + 34, y + 34, 188, 188);

      cCtx.strokeStyle = 'rgba(229, 184, 105, 0.72)';
      cCtx.lineWidth = 6;
      cCtx.strokeRect(x + 16, y + 16, 224, 224);
      cCtx.strokeStyle = 'rgba(240, 208, 140, 0.48)';
      cCtx.lineWidth = 2;
      cCtx.strokeRect(x + 36, y + 36, 184, 184);
      cCtx.fillStyle = '#d9ad5b';
      cCtx.beginPath();
      cCtx.arc(x + 128, y + 128, 16, 0, Math.PI * 2);
      cCtx.fill();
    }
  }
  const ceiling = configureRepeat(new THREE.CanvasTexture(ceilC), 1, 1, true);
  const ceilingAO = configureRepeat(new THREE.CanvasTexture(ceilAOC), 1, 1, false);
  created.push(ceiling, ceilingAO);

  // 4. Emerald-Sapphire Venetian Lagoon Water Texture
  const [watC, wCtx] = makeCanvas(256, 256);
  const wImg = wCtx.createImageData(256, 256);
  for (let y = 0; y < 256; y++) {
    for (let x = 0; x < 256; x++) {
      const idx = (y * 256 + x) * 4;
      const n = tileFbm(x / 256, y / 256, 6, 4, 314);
      wImg.data[idx] = 18 + n * 28;
      wImg.data[idx + 1] = 54 + n * 48;
      wImg.data[idx + 2] = 74 + n * 58;
      wImg.data[idx + 3] = 255;
    }
  }
  wCtx.putImageData(wImg, 0, 0);
  const water = configureRepeat(new THREE.CanvasTexture(watC), 3, 6, true);
  created.push(water);

  // 5. Crimson Velvet Venetian Banner (with subtle fBm fabric weave)
  const [banC, bCtx] = makeCanvas(256, 512);
  const bg = bCtx.createLinearGradient(0, 0, 256, 0);
  bg.addColorStop(0, '#360711');
  bg.addColorStop(0.5, '#721328');
  bg.addColorStop(1, '#360711');
  bCtx.fillStyle = bg;
  bCtx.fillRect(0, 0, 256, 512);

  bCtx.strokeStyle = '#e5b869';
  bCtx.lineWidth = 8;
  bCtx.strokeRect(18, 18, 220, 460);
  bCtx.lineWidth = 2;
  bCtx.strokeRect(32, 32, 192, 432);

  bCtx.save();
  bCtx.translate(128, 210);
  bCtx.strokeStyle = '#e5b869';
  bCtx.fillStyle = 'rgba(229, 184, 105, 0.32)';
  bCtx.lineWidth = 3;
  bCtx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const r = i % 2 === 0 ? 58 : 26;
    if (i === 0) bCtx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else bCtx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  bCtx.closePath();
  bCtx.fill();
  bCtx.stroke();
  bCtx.beginPath();
  bCtx.arc(0, 0, 14, 0, Math.PI * 2);
  bCtx.fillStyle = '#e5b869';
  bCtx.fill();
  bCtx.restore();

  const banner = new THREE.CanvasTexture(banC);
  banner.colorSpace = THREE.SRGBColorSpace;
  banner.anisotropy = 4;
  created.push(banner);

  // 6. Crystal Spectral Bridge Texture
  const [brC, brCtx] = makeCanvas(256, 512);
  brCtx.fillStyle = '#072a3e';
  brCtx.fillRect(0, 0, 256, 512);
  brCtx.strokeStyle = '#38f2ff';
  brCtx.lineWidth = 5;
  brCtx.strokeRect(6, 6, 244, 500);
  brCtx.strokeStyle = 'rgba(229, 184, 105, 0.85)';
  brCtx.lineWidth = 3;
  for (let y = 32; y < 512; y += 64) {
    brCtx.beginPath();
    brCtx.moveTo(12, y);
    brCtx.lineTo(244, y);
    brCtx.stroke();
  }
  brCtx.strokeStyle = 'rgba(56, 242, 255, 0.5)';
  brCtx.lineWidth = 2;
  for (let i = 0; i < 4; i++) {
    const cy = 64 + i * 128;
    brCtx.beginPath();
    brCtx.moveTo(128, cy - 36);
    brCtx.lineTo(188, cy);
    brCtx.lineTo(128, cy + 36);
    brCtx.lineTo(68, cy);
    brCtx.closePath();
    brCtx.stroke();
  }
  const crystalBridge = new THREE.CanvasTexture(brC);
  crystalBridge.colorSpace = THREE.SRGBColorSpace;
  crystalBridge.anisotropy = 4;
  created.push(crystalBridge);

  // 7. Soft circular glowing gold dust mote sprite
  const [dustC, dCtx] = makeCanvas(64, 64);
  const dGrad = dCtx.createRadialGradient(32, 32, 0, 32, 32, 32);
  dGrad.addColorStop(0, 'rgba(255, 232, 178, 1)');
  dGrad.addColorStop(0.35, 'rgba(229, 184, 105, 0.72)');
  dGrad.addColorStop(0.7, 'rgba(229, 184, 105, 0.16)');
  dGrad.addColorStop(1, 'rgba(229, 184, 105, 0)');
  dCtx.fillStyle = dGrad;
  dCtx.fillRect(0, 0, 64, 64);
  const dustSprite = new THREE.CanvasTexture(dustC);
  created.push(dustSprite);

  // 8. Soft falloff gradient texture for volumetric beams
  const [beamC, bmCtx] = makeCanvas(64, 256);
  const bmGrad = bmCtx.createLinearGradient(0, 0, 0, 256);
  bmGrad.addColorStop(0, 'rgba(255, 200, 96, 0.95)');
  bmGrad.addColorStop(0.25, 'rgba(255, 176, 32, 0.45)');
  bmGrad.addColorStop(0.7, 'rgba(255, 148, 22, 0.14)');
  bmGrad.addColorStop(1, 'rgba(255, 140, 18, 0)');
  bmCtx.fillStyle = bmGrad;
  bmCtx.fillRect(0, 0, 64, 256);
  const lanternBeam = new THREE.CanvasTexture(beamC);
  created.push(lanternBeam);

  // 9. Radial Contact Ambient Occlusion Decal (for pillars, dais, and nobles)
  const [caoC, caoCtx] = makeCanvas(128, 128);
  const caoG = caoCtx.createRadialGradient(64, 64, 10, 64, 64, 64);
  caoG.addColorStop(0, 'rgba(0, 0, 0, 0.72)');
  caoG.addColorStop(0.55, 'rgba(0, 0, 0, 0.34)');
  caoG.addColorStop(1, 'rgba(0, 0, 0, 0)');
  caoCtx.fillStyle = caoG;
  caoCtx.fillRect(0, 0, 128, 128);
  const contactAO = new THREE.CanvasTexture(caoC);
  created.push(contactAO);

  // 10. Linear Edge Ambient Occlusion Strip (for wall-floor & canal-edge seams)
  const [eaoC, eaoCtx] = makeCanvas(64, 64);
  const eaoG = eaoCtx.createLinearGradient(0, 0, 0, 64);
  eaoG.addColorStop(0, 'rgba(0, 0, 0, 0.62)');
  eaoG.addColorStop(0.45, 'rgba(0, 0, 0, 0.22)');
  eaoG.addColorStop(1, 'rgba(0, 0, 0, 0)');
  eaoCtx.fillStyle = eaoG;
  eaoCtx.fillRect(0, 0, 64, 64);
  const edgeAO = new THREE.CanvasTexture(eaoC);
  created.push(edgeAO);

  return {
    marble,
    stone,
    ceiling,
    ceilingAO,
    water,
    banner,
    crystalBridge,
    dustSprite,
    lanternBeam,
    contactAO,
    edgeAO,
    dispose: () => {
      created.forEach((t) => t.dispose());
    },
  };
}
