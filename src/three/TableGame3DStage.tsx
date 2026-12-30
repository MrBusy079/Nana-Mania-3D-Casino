import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';

// =========================================================================
// SHARED PROCEDURAL TEXTURE & WEBGL CLEANUP UTILITIES
// 100% Offline CanvasTexture synthesis — Authentic 1980s/90s Vegas Pit Realism
// =========================================================================

function configureTexture(
  canvas: HTMLCanvasElement,
  anisotropy = 4,
  wrap = false
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  if (wrap) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
  }
  tex.needsUpdate = true;
  return tex;
}

function disposeMaterial(mat: THREE.Material): void {
  const record = mat as unknown as Record<string, unknown>;
  const mapKeys = [
    'map',
    'alphaMap',
    'aoMap',
    'bumpMap',
    'displacementMap',
    'emissiveMap',
    'envMap',
    'lightMap',
    'metalnessMap',
    'normalMap',
    'roughnessMap',
    'clearcoatMap',
    'clearcoatNormalMap',
    'clearcoatRoughnessMap',
  ];
  for (const key of mapKeys) {
    const val = record[key];
    if (val instanceof THREE.Texture) {
      val.dispose();
    }
  }
  mat.dispose();
}

function disposeScene(scene: THREE.Scene): void {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();

  scene.traverse((obj) => {
    const meshLike = obj as THREE.Mesh;
    if (meshLike.geometry) {
      geometries.add(meshLike.geometry);
    }
    if (meshLike.material) {
      if (Array.isArray(meshLike.material)) {
        for (const m of meshLike.material) {
          materials.add(m);
        }
      } else {
        materials.add(meshLike.material);
      }
    }
  });

  geometries.forEach((g) => g.dispose());
  materials.forEach((m) => disposeMaterial(m));
}

function setupRenderer(host: HTMLDivElement): THREE.WebGLRenderer {
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(host.clientWidth, Math.max(1, host.clientHeight));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  host.appendChild(renderer.domElement);
  return renderer;
}

/** Rich varnished Las Vegas mahogany wood-grain procedural CanvasTexture */
function makeMahoganyWoodTexture(anisotropy = 4, darkTone = false): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 512, 512);
  if (darkTone) {
    grad.addColorStop(0, '#3a1409');
    grad.addColorStop(0.5, '#521e0d');
    grad.addColorStop(1, '#2b0d06');
  } else {
    grad.addColorStop(0, '#4e1d0b');
    grad.addColorStop(0.45, '#6c2b12');
    grad.addColorStop(0.8, '#4a1a0a');
    grad.addColorStop(1, '#361106');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Flowing mahogany grain ribbons
  for (let i = 0; i < 160; i++) {
    const yBase = (i / 160) * 512;
    const isLight = i % 5 === 0;
    ctx.strokeStyle = isLight
      ? 'rgba(165, 86, 40, 0.20)'
      : i % 2 === 0
      ? 'rgba(26, 7, 2, 0.34)'
      : 'rgba(92, 34, 14, 0.24)';
    ctx.lineWidth = isLight ? 1.5 : 1 + (i % 3);
    ctx.beginPath();
    for (let x = 0; x <= 512; x += 16) {
      const wave =
        Math.sin(x * 0.015 + i * 0.28) * 7 +
        Math.cos(x * 0.032 - i * 0.14) * 3.5;
      const y = yBase + wave;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  // Fine wood pores & lacquer gloss sheen
  for (let p = 0; p < 900; p++) {
    const px = (p * 173) % 512;
    const py = (p * 97 + (p % 13) * 19) % 512;
    ctx.fillStyle = p % 4 === 0 ? 'rgba(255,190,120,0.05)' : 'rgba(12,3,1,0.22)';
    ctx.fillRect(px, py, 6 + (p % 10), 1.2);
  }

  return configureTexture(c, anisotropy, true);
}

/** Pebbled dark espresso/charcoal casino armrest leather texture */
function makeLeatherTexture(anisotropy = 4): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#1b1412';
  ctx.fillRect(0, 0, 256, 256);

  // Fine pebble grain
  for (let y = 0; y < 256; y += 6) {
    for (let x = 0; x < 256; x += 6) {
      const jitterX = ((x * 37 + y * 17) % 5) - 2;
      const jitterY = ((x * 23 + y * 41) % 5) - 2;
      const shade = 22 + ((x * 13 + y * 29) % 18);
      ctx.fillStyle = `rgb(${shade + 6}, ${shade + 1}, ${shade - 1})`;
      ctx.beginPath();
      ctx.arc(x + jitterX, y + jitterY, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Subtle leather crease highlights
  ctx.strokeStyle = 'rgba(255, 224, 195, 0.045)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 24; i++) {
    ctx.beginPath();
    ctx.moveTo(0, i * 11);
    ctx.bezierCurveTo(80, i * 11 + 4, 170, i * 11 - 4, 256, i * 11 + 2);
    ctx.stroke();
  }

  return configureTexture(c, anisotropy, true);
}

/** Woven wool casino baize felt grain + overhead pit lamp vignette */
function paintBaizeBase(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  centerHex: string,
  midHex: string,
  edgeHex: string
): void {
  const rad = ctx.createRadialGradient(w * 0.5, h * 0.48, w * 0.06, w * 0.5, h * 0.5, w * 0.64);
  rad.addColorStop(0, centerHex);
  rad.addColorStop(0.55, midHex);
  rad.addColorStop(1, edgeHex);
  ctx.fillStyle = rad;
  ctx.fillRect(0, 0, w, h);

  // Subtle diagonal woven baize texture
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.028)';
  ctx.lineWidth = 1;
  for (let i = -h; i < w + h; i += 6) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + h, h);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.06)';
  for (let i = -h; i < w + h; i += 8) {
    ctx.beginPath();
    ctx.moveTo(i + h, 0);
    ctx.lineTo(i, h);
    ctx.stroke();
  }

  // Deterministic micro wool fiber speckles
  for (let i = 0; i < 5500; i++) {
    const px = (i * 263 + (i % 31) * 17) % w;
    const py = (i * 149 + (i % 23) * 19) % h;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(255,255,240,0.032)' : 'rgba(0,0,0,0.055)';
    ctx.fillRect(px, py, 2, 1.5);
  }
  ctx.restore();
}

/** Crisp arched Las Vegas casino lettering along a circular arc */
function drawArchedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  cx: number,
  cy: number,
  radius: number,
  centerAngle: number,
  charSpreadRad: number,
  flipBottom = false
): void {
  const chars = Array.from(text);
  const totalSpan = charSpreadRad * Math.max(0, chars.length - 1);
  const startAngle = flipBottom ? centerAngle + totalSpan / 2 : centerAngle - totalSpan / 2;

  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  chars.forEach((ch, idx) => {
    const angle = flipBottom
      ? startAngle - idx * charSpreadRad
      : startAngle + idx * charSpreadRad;
    ctx.save();
    ctx.translate(cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius);
    ctx.rotate(flipBottom ? angle - Math.PI / 2 : angle + Math.PI / 2);
    ctx.fillText(ch, 0, 0);
    ctx.restore();
  });
  ctx.restore();
}

/** Paulson / Binion's Clay Edge-Spotted Vegas Casino Chip Textures (Top & Side) */
interface ChipColorSpec {
  body: string;
  spot1: string;
  spot2: string;
  denom: string;
  inlayAccent: string;
}

const VEGAS_CHIP_SPECS: Record<string, ChipColorSpec> = {
  white1: { body: '#ebe7dc', spot1: '#1d4ed8', spot2: '#d4af37', denom: '$1', inlayAccent: '#1d4ed8' },
  red5: { body: '#c41e3a', spot1: '#f8fafc', spot2: '#f5c542', denom: '$5', inlayAccent: '#b91c1c' },
  green25: { body: '#127a46', spot1: '#f8fafc', spot2: '#f5c542', denom: '$25', inlayAccent: '#0f6b3c' },
  black100: { body: '#17171d', spot1: '#f8fafc', spot2: '#e8b931', denom: '$100', inlayAccent: '#b8860b' },
  purple500: { body: '#5b21b6', spot1: '#f8fafc', spot2: '#fbbf24', denom: '$500', inlayAccent: '#6d28d9' },
  gold1000: { body: '#d97706', spot1: '#1f2937', spot2: '#fef3c7', denom: '$1000', inlayAccent: '#92400e' },
};

function makeClayChipTopTexture(spec: ChipColorSpec, anisotropy = 4): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  // Clay body
  ctx.fillStyle = spec.body;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle clay speckle
  for (let i = 0; i < 420; i++) {
    const px = (i * 89) % 256;
    const py = (i * 53 + (i % 7) * 11) % 256;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.08)';
    ctx.fillRect(px, py, 2, 2);
  }

  // 6 Authentic Vegas edge spots (white + gold stripe pairs)
  const spots = 6;
  for (let i = 0; i < spots; i++) {
    const a = (i / spots) * Math.PI * 2;
    ctx.save();
    ctx.translate(128, 128);
    ctx.rotate(a);
    // Main white edge spot
    ctx.fillStyle = spec.spot1;
    ctx.fillRect(-16, -128, 32, 34);
    // Flanking gold edge stripes
    ctx.fillStyle = spec.spot2;
    ctx.fillRect(-23, -128, 7, 30);
    ctx.fillRect(16, -128, 7, 30);
    ctx.restore();
  }

  // Outer clay hat-and-cane recessed ring
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 4;
  ctx.setLineDash([10, 8]);
  ctx.beginPath();
  ctx.arc(128, 128, 92, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Center ivory inlay medallion
  ctx.fillStyle = '#fbf6e8';
  ctx.beginPath();
  ctx.arc(128, 128, 68, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#d4af37';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(128, 128, 66, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = spec.inlayAccent;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(128, 128, 56, 0, Math.PI * 2);
  ctx.stroke();

  // Micro ring label
  ctx.fillStyle = '#3b2b18';
  ctx.font = '700 11px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('NANA MANIA', 128, 92);
  ctx.fillText('LAS VEGAS', 128, 165);

  // Denomination
  ctx.fillStyle = '#141418';
  ctx.font = spec.denom.length > 4 ? '900 30px Georgia, serif' : '900 38px Georgia, serif';
  ctx.fillText(spec.denom, 128, 130);

  return configureTexture(c, anisotropy);
}

function makeClayChipSideTexture(spec: ChipColorSpec, anisotropy = 4): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 64;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = spec.body;
  ctx.fillRect(0, 0, 512, 64);

  // Matching 6 edge spots wrapped around cylinder circumference
  const spots = 6;
  const step = 512 / spots;
  for (let i = 0; i < spots; i++) {
    const cx = i * step + step * 0.5;
    ctx.fillStyle = spec.spot2;
    ctx.fillRect(cx - 18, 0, 36, 64);
    ctx.fillStyle = spec.spot1;
    ctx.fillRect(cx - 11, 0, 22, 64);
  }

  // Subtle top/bottom bevel shading on chip rim
  const bevel = ctx.createLinearGradient(0, 0, 0, 64);
  bevel.addColorStop(0, 'rgba(255,255,255,0.22)');
  bevel.addColorStop(0.18, 'rgba(255,255,255,0)');
  bevel.addColorStop(0.82, 'rgba(0,0,0,0)');
  bevel.addColorStop(1, 'rgba(0,0,0,0.34)');
  ctx.fillStyle = bevel;
  ctx.fillRect(0, 0, 512, 64);

  return configureTexture(c, anisotropy, true);
}

function createChipMaterials(spec: ChipColorSpec, anisotropy = 4): THREE.MeshStandardMaterial[] {
  const sideMat = new THREE.MeshStandardMaterial({
    map: makeClayChipSideTexture(spec, anisotropy),
    roughness: 0.42,
    metalness: 0.08,
  });
  const topMat = new THREE.MeshStandardMaterial({
    map: makeClayChipTopTexture(spec, anisotropy),
    roughness: 0.36,
    metalness: 0.1,
  });
  // CylinderGeometry material groups: [side, top, bottom]
  return [sideMat, topMat, topMat];
}

// =========================================================================
// 1. REAL 3D CASINO DICE STAGE (1989 Binion's Horseshoe Craps Pit Table)
// =========================================================================

function makeRubyDieFaceTexture(pips: number, anisotropy = 4): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  // Deep translucent ruby precision acrylic gradient
  const grad = ctx.createRadialGradient(116, 110, 12, 128, 128, 185);
  grad.addColorStop(0, '#ff2644');
  grad.addColorStop(0.42, '#c80c28');
  grad.addColorStop(0.82, '#7d0418');
  grad.addColorStop(1, '#4a020d');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle internal crystal sheen
  const sheen = ctx.createLinearGradient(0, 0, 256, 256);
  sheen.addColorStop(0, 'rgba(255, 210, 215, 0.22)');
  sheen.addColorStop(0.45, 'rgba(255, 255, 255, 0.0)');
  sheen.addColorStop(1, 'rgba(30, 0, 8, 0.28)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, 256, 256);

  // Razor-sharp Vegas precision metallic-gold hairline edge frame
  ctx.strokeStyle = 'rgba(245, 208, 108, 0.82)';
  ctx.lineWidth = 6;
  ctx.strokeRect(5, 5, 246, 246);

  ctx.strokeStyle = 'rgba(255, 245, 200, 0.32)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(12, 12, 232, 232);

  // Casino monogram stamp on the 1-pip ace face
  if (pips === 1) {
    ctx.fillStyle = 'rgba(255, 218, 130, 0.55)';
    ctx.font = '700 15px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText("BINION'S • NANA", 128, 44);
    ctx.fillText('LAS VEGAS', 128, 224);
  }

  const coords: Record<number, [number, number][]> = {
    1: [[128, 128]],
    2: [[66, 66], [190, 190]],
    3: [[64, 64], [128, 128], [192, 192]],
    4: [[66, 66], [190, 66], [66, 190], [190, 190]],
    5: [[66, 66], [190, 66], [128, 128], [66, 190], [190, 190]],
    6: [[66, 58], [190, 58], [66, 128], [190, 128], [66, 198], [190, 198]],
  };

  const pipRadius = pips === 1 ? 28 : 23;
  (coords[pips] ?? coords[1]).forEach(([x, y]) => {
    // Recessed cavity outer shadow ring
    ctx.fillStyle = 'rgba(42, 0, 8, 0.72)';
    ctx.beginPath();
    ctx.arc(x, y, pipRadius + 3.5, 0, Math.PI * 2);
    ctx.fill();

    // Flush-painted bright white casino pip with subtle concave shading
    const pGrad = ctx.createRadialGradient(x - 4, y - 4, 2, x, y, pipRadius);
    pGrad.addColorStop(0, '#ffffff');
    pGrad.addColorStop(0.75, '#f4f1ea');
    pGrad.addColorStop(1, '#d8d0c4');
    ctx.fillStyle = pGrad;
    ctx.beginPath();
    ctx.arc(x, y, pipRadius, 0, Math.PI * 2);
    ctx.fill();

    // Crisp rim glint
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(x, y, pipRadius - 1, -Math.PI * 0.7, Math.PI * 0.2);
    ctx.stroke();
  });

  return configureTexture(c, anisotropy);
}

/** Authentic 1989 Binion's Horseshoe Craps Felt Layout (1024x512) */
function makeCrapsFeltTexture(anisotropy = 4): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  paintBaizeBase(ctx, 1024, 512, '#117445', '#0a5a33', '#063920');

  const gold = '#e8c468';
  const ivory = '#f7f3e3';
  const crimson = '#c81e36';

  // Outer double gold-and-ivory border
  ctx.strokeStyle = gold;
  ctx.lineWidth = 5;
  ctx.strokeRect(20, 18, 984, 476);
  ctx.strokeStyle = ivory;
  ctx.lineWidth = 2;
  ctx.strokeRect(28, 26, 968, 460);

  // PASS LINE outer L-band (left & bottom)
  ctx.save();
  ctx.strokeStyle = ivory;
  ctx.lineWidth = 4;
  ctx.strokeRect(36, 34, 952, 444);

  // Pass line bottom strip divider
  ctx.beginPath();
  ctx.moveTo(126, 412);
  ctx.lineTo(988, 412);
  ctx.moveTo(126, 34);
  ctx.lineTo(126, 412);
  ctx.stroke();

  // PASS LINE lettering along bottom & left
  ctx.fillStyle = ivory;
  ctx.font = '900 32px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('P A S S   L I N E', 560, 446);

  ctx.save();
  ctx.translate(80, 232);
  ctx.rotate(-Math.PI / 2);
  ctx.font = '900 28px Georgia, serif';
  ctx.fillText('P A S S   L I N E', 0, 0);
  ctx.restore();

  // DON'T PASS BAR 12 inner strip
  ctx.strokeStyle = gold;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(188, 354);
  ctx.lineTo(988, 354);
  ctx.moveTo(188, 34);
  ctx.lineTo(188, 354);
  ctx.stroke();

  ctx.fillStyle = gold;
  ctx.font = '800 20px Georgia, serif';
  ctx.fillText("DON'T PASS BAR", 510, 383);

  // Mini [6][6] dice emblem next to BAR 12
  const drawMiniSix = (mx: number, my: number) => {
    ctx.fillStyle = ivory;
    ctx.fillRect(mx, my, 24, 24);
    ctx.strokeStyle = '#111';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(mx, my, 24, 24);
    ctx.fillStyle = '#111';
    const pts = [
      [6, 6], [18, 6],
      [6, 12], [18, 12],
      [6, 18], [18, 18],
    ];
    for (const [dx, dy] of pts) {
      ctx.beginPath();
      ctx.arc(mx + dx, my + dy, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  };
  drawMiniSix(646, 371);
  drawMiniSix(676, 371);
  ctx.fillStyle = ivory;
  ctx.font = '900 22px Georgia, serif';
  ctx.fillText('12', 724, 383);

  // BIG 6 & BIG 8 corner box (bottom-left inside Pass/Don't Pass elbow)
  ctx.fillStyle = 'rgba(180, 22, 44, 0.24)';
  ctx.fillRect(128, 356, 148, 54);
  ctx.strokeStyle = gold;
  ctx.lineWidth = 3;
  ctx.strokeRect(128, 356, 148, 54);
  ctx.beginPath();
  ctx.moveTo(202, 356);
  ctx.lineTo(202, 410);
  ctx.stroke();

  ctx.fillStyle = '#ffdf7e';
  ctx.font = '900 18px Georgia, serif';
  ctx.fillText('BIG 6', 165, 384);
  ctx.fillText('BIG 8', 239, 384);

  // TOP PLACE-BET NUMBER BOXES (4, 5, SIX, 8, NINE, 10)
  const boxes = ['4', '5', 'SIX', '8', 'NINE', '10'];
  const boxStartX = 204;
  const boxW = 128;
  const boxY = 44;
  const boxH = 104;

  boxes.forEach((label, idx) => {
    const bx = boxStartX + idx * boxW;
    ctx.fillStyle = idx % 2 === 0 ? 'rgba(0,0,0,0.14)' : 'rgba(255,215,0,0.06)';
    ctx.fillRect(bx, boxY, boxW, boxH);
    ctx.strokeStyle = ivory;
    ctx.lineWidth = 3;
    ctx.strokeRect(bx, boxY, boxW, boxH);

    // Top small BUY/PLACE header line
    ctx.strokeStyle = gold;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(bx, boxY + 26);
    ctx.lineTo(bx + boxW, boxY + 26);
    ctx.stroke();

    ctx.fillStyle = gold;
    ctx.font = '700 12px Georgia, serif';
    ctx.fillText('PLACE / BUY', bx + boxW / 2, boxY + 14);

    ctx.fillStyle = '#ffdf7e';
    ctx.font = label.length > 2 ? '900 32px Georgia, serif' : '900 44px Georgia, serif';
    ctx.fillText(label, bx + boxW / 2, boxY + 68);
  });

  // COME band
  ctx.fillStyle = 'rgba(0, 0, 0, 0.1)';
  ctx.fillRect(204, 156, 768, 92);
  ctx.strokeStyle = ivory;
  ctx.lineWidth = 3;
  ctx.strokeRect(204, 156, 768, 92);

  // Subtle Binion's Horseshoe watermark behind COME
  ctx.fillStyle = 'rgba(232, 196, 104, 0.18)';
  ctx.font = '700 15px Georgia, serif';
  ctx.fillText("1989 BINION'S HORSESHOE • LAS VEGAS PIT", 588, 174);

  ctx.fillStyle = crimson;
  ctx.strokeStyle = ivory;
  ctx.lineWidth = 4;
  ctx.font = '900 56px Georgia, serif';
  ctx.strokeText('C O M E', 588, 212);
  ctx.fillText('C O M E', 588, 212);

  // FIELD box (2 • 3 • 4 • 9 • 10 • 11 • 12)
  ctx.fillStyle = 'rgba(255, 224, 128, 0.08)';
  ctx.fillRect(204, 256, 768, 90);
  ctx.strokeStyle = gold;
  ctx.lineWidth = 3.5;
  ctx.strokeRect(204, 256, 768, 90);

  ctx.fillStyle = gold;
  ctx.font = '800 16px Georgia, serif';
  ctx.fillText('F I E L D   •   2 PAYS DOUBLE   •   12 PAYS TRIPLE', 588, 276);

  // Field numbers with circled 2 and 12
  const fieldNums = ['2', '3', '4', '9', '10', '11', '12'];
  fieldNums.forEach((num, idx) => {
    const fx = 266 + idx * 107;
    const fy = 315;
    if (num === '2' || num === '12') {
      ctx.strokeStyle = gold;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(fx, fy, 24, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = num === '2' || num === '12' ? '#ffdf7e' : ivory;
    ctx.font = '900 32px Georgia, serif';
    ctx.fillText(num, fx, fy + 1);
    if (idx < fieldNums.length - 1) {
      ctx.fillStyle = gold;
      ctx.beginPath();
      ctx.arc(fx + 53, fy, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  });

  ctx.restore();
  return configureTexture(c, anisotropy);
}

/** 3D Craps ON/OFF Dealer Puck Top Texture */
function makeCrapsPuckTexture(onSide: boolean, anisotropy = 4): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = onSide ? '#f7f4ea' : '#16161b';
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = onSide ? '#1a1a1f' : '#e5c158';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(128, 128, 112, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = onSide ? '#c81e36' : '#f7f4ea';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(128, 128, 96, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = onSide ? '#121216' : '#f7f4ea';
  ctx.font = '900 78px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(onSide ? 'ON' : 'OFF', 128, 130);

  return configureTexture(c, anisotropy);
}

// BoxGeometry material index order: [+x (0), -x (1), +y (2), -y (3), +z (4), -z (5)]
// Map faces: +x=3, -x=4, +y=1, -y=6, +z=2, -z=5  (opposite faces sum to 7!)
function rotationForTopFace(face: number): THREE.Euler {
  switch (face) {
    case 1:
      return new THREE.Euler(0, 0, 0);
    case 6:
      return new THREE.Euler(Math.PI, 0, 0);
    case 2:
      return new THREE.Euler(-Math.PI / 2, 0, 0);
    case 5:
      return new THREE.Euler(Math.PI / 2, 0, 0);
    case 3:
      return new THREE.Euler(0, 0, Math.PI / 2);
    case 4:
      return new THREE.Euler(0, 0, -Math.PI / 2);
    default:
      return new THREE.Euler(0, 0, 0);
  }
}

export const CrapsDice3DStage: React.FC<{
  dice: [number, number];
  shaking: boolean;
  rolling: boolean;
  rollNonce: number;
}> = ({ dice, shaking, rolling, rollNonce }) => {
  const hostRef = useRef<HTMLDivElement>(null);
  const stateRef = useRef({ dice, shaking, rolling, rollNonce });
  stateRef.current = { dice, shaking, rolling, rollNonce };

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#091b12');
    scene.fog = new THREE.Fog('#091b12', 11, 24);

    const camera = new THREE.PerspectiveCamera(40, host.clientWidth / Math.max(1, host.clientHeight), 0.1, 45);
    camera.position.set(0, 5.1, 5.5);
    camera.lookAt(0, 0.25, -0.15);

    const renderer = setupRenderer(host);
    const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());

    // Authentic warm Las Vegas Binion's overhead pit lighting
    scene.add(new THREE.AmbientLight('#f2ebd9', 0.65));

    const overheadSpot = new THREE.SpotLight('#fff1d0', 55, 22, Math.PI * 0.36, 0.45, 1.3);
    overheadSpot.position.set(0.6, 8.2, 2.4);
    overheadSpot.castShadow = true;
    overheadSpot.shadow.mapSize.width = 1024;
    overheadSpot.shadow.mapSize.height = 1024;
    overheadSpot.shadow.bias = -0.0005;
    scene.add(overheadSpot);

    const warmKey = new THREE.DirectionalLight('#ffe4b5', 1.15);
    warmKey.position.set(-4.5, 6.2, 4.5);
    scene.add(warmKey);

    const rimFill = new THREE.PointLight('#ffbb66', 10, 15);
    rimFill.position.set(4.5, 3.6, -2.2);
    scene.add(rimFill);

    // 1989 Binion's Horseshoe Craps Felt Surface
    const crapsFeltTex = makeCrapsFeltTexture(maxAniso);
    const feltBase = new THREE.Mesh(
      new THREE.PlaneGeometry(8.6, 4.8),
      new THREE.MeshStandardMaterial({
        map: crapsFeltTex,
        roughness: 0.92,
        metalness: 0.02,
      })
    );
    feltBase.rotation.x = -Math.PI / 2;
    feltBase.receiveShadow = true;
    scene.add(feltBase);

    // Under-table dark slate slab
    const tableSub = new THREE.Mesh(
      new THREE.BoxGeometry(9.4, 0.3, 5.6),
      new THREE.MeshStandardMaterial({ color: '#1b0d07', roughness: 0.6 })
    );
    tableSub.position.y = -0.16;
    scene.add(tableSub);

    // Polished Mahogany Craps Tub Walls + Brass Trim + Recessed Chip Grooves
    const woodTex = makeMahoganyWoodTexture(maxAniso);
    const mahoganyMat = new THREE.MeshPhysicalMaterial({
      map: woodTex,
      roughness: 0.24,
      metalness: 0.06,
      clearcoat: 0.85,
      clearcoatRoughness: 0.16,
    });
    const brassMat = new THREE.MeshStandardMaterial({
      color: '#e5be53',
      roughness: 0.22,
      metalness: 0.92,
    });
    const darkGrooveMat = new THREE.MeshStandardMaterial({
      color: '#1b0e08',
      roughness: 0.85,
    });

    // Back, Left, Right Mahogany Tub Walls
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(9.1, 1.28, 0.48), mahoganyMat);
    backWall.position.set(0, 0.62, -2.6);
    backWall.castShadow = true;
    backWall.receiveShadow = true;

    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.48, 1.28, 5.36), mahoganyMat);
    leftWall.position.set(-4.46, 0.62, -0.14);
    leftWall.castShadow = true;
    leftWall.receiveShadow = true;

    const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.48, 1.28, 5.36), mahoganyMat);
    rightWall.position.set(4.46, 0.62, -0.14);
    rightWall.castShadow = true;
    rightWall.receiveShadow = true;

    // Top Mahogany Rail Caps with Brass Trim Strips
    const backCap = new THREE.Mesh(new THREE.BoxGeometry(9.45, 0.18, 0.82), mahoganyMat);
    backCap.position.set(0, 1.31, -2.64);
    const leftCap = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.18, 5.65), mahoganyMat);
    leftCap.position.set(-4.5, 1.31, -0.12);
    const rightCap = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.18, 5.65), mahoganyMat);
    rightCap.position.set(4.5, 1.31, -0.12);

    const brassBackTrim = new THREE.Mesh(new THREE.BoxGeometry(8.62, 0.06, 0.06), brassMat);
    brassBackTrim.position.set(0, 1.26, -2.23);
    const brassLeftTrim = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 4.92), brassMat);
    brassLeftTrim.position.set(-4.1, 1.26, -0.02);
    const brassRightTrim = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 4.92), brassMat);
    brassRightTrim.position.set(4.1, 1.26, -0.02);

    // Chip groove recesses along top rails
    const backGroove = new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.04, 0.24), darkGrooveMat);
    backGroove.position.set(0, 1.4, -2.64);
    const leftGroove = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.04, 4.2), darkGrooveMat);
    leftGroove.position.set(-4.5, 1.4, -0.1);
    const rightGroove = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.04, 4.2), darkGrooveMat);
    rightGroove.position.set(4.5, 1.4, -0.1);

    scene.add(
      backWall,
      leftWall,
      rightWall,
      backCap,
      leftCap,
      rightCap,
      brassBackTrim,
      brassLeftTrim,
      brassRightTrim,
      backGroove,
      leftGroove,
      rightGroove
    );

    // Authentic Dark-Rubber Diamond-Pyramid Craps Bumper Walls (InstancedMesh for crisp 60fps!)
    const rubberBackplateMat = new THREE.MeshStandardMaterial({
      color: '#230b10',
      roughness: 0.72,
      metalness: 0.05,
    });
    const backRubberSheet = new THREE.Mesh(new THREE.BoxGeometry(8.4, 0.98, 0.05), rubberBackplateMat);
    backRubberSheet.position.set(0, 0.56, -2.34);
    const leftRubberSheet = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.98, 4.7), rubberBackplateMat);
    leftRubberSheet.position.set(-4.2, 0.56, -0.05);
    const rightRubberSheet = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.98, 4.7), rubberBackplateMat);
    rightRubberSheet.position.set(4.2, 0.56, -0.05);
    scene.add(backRubberSheet, leftRubberSheet, rightRubberSheet);

    const pyramidGeo = new THREE.ConeGeometry(0.14, 0.14, 4);
    const pyramidMat = new THREE.MeshStandardMaterial({
      color: '#340f17',
      roughness: 0.58,
      metalness: 0.08,
    });

    const pyramidMatrices: THREE.Matrix4[] = [];
    const dummy = new THREE.Object3D();

    // Back wall diamond pyramids (4 rows x 29 cols)
    for (let row = 0; row < 4; row++) {
      const y = 0.19 + row * 0.23;
      const offset = row % 2 === 0 ? 0 : 0.14;
      for (let col = 0; col < 29; col++) {
        const x = -3.96 + col * 0.28 + offset;
        if (x > 4.02) continue;
        dummy.position.set(x, y, -2.28);
        dummy.rotation.set(Math.PI / 2, 0, Math.PI / 4);
        dummy.updateMatrix();
        pyramidMatrices.push(dummy.matrix.clone());
      }
    }
    // Left & Right side wall diamond pyramids (4 rows x 16 cols each)
    for (const side of [-1, 1]) {
      for (let row = 0; row < 4; row++) {
        const y = 0.19 + row * 0.23;
        const offset = row % 2 === 0 ? 0 : 0.14;
        for (let col = 0; col < 16; col++) {
          const z = -2.08 + col * 0.28 + offset;
          if (z > 2.15) continue;
          dummy.position.set(side * 4.14, y, z);
          dummy.rotation.set(0, Math.PI / 4, side === -1 ? -Math.PI / 2 : Math.PI / 2);
          dummy.updateMatrix();
          pyramidMatrices.push(dummy.matrix.clone());
        }
      }
    }

    const pyramidMesh = new THREE.InstancedMesh(pyramidGeo, pyramidMat, pyramidMatrices.length);
    pyramidMatrices.forEach((m, i) => pyramidMesh.setMatrixAt(i, m));
    pyramidMesh.instanceMatrix.needsUpdate = true;
    pyramidMesh.receiveShadow = true;
    scene.add(pyramidMesh);

    // Clay Chips lined inside the Mahogany Rail Chip Grooves
    const railChipGeo = new THREE.CylinderGeometry(0.14, 0.14, 0.045, 16);
    const chipMatSets = [
      createChipMaterials(VEGAS_CHIP_SPECS.red5, maxAniso),
      createChipMaterials(VEGAS_CHIP_SPECS.green25, maxAniso),
      createChipMaterials(VEGAS_CHIP_SPECS.black100, maxAniso),
      createChipMaterials(VEGAS_CHIP_SPECS.purple500, maxAniso),
    ];

    // Chips seated vertically edge-on in back rail chip groove
    for (let i = 0; i < 30; i++) {
      const matSet = chipMatSets[Math.floor(i / 8) % chipMatSets.length];
      const chip = new THREE.Mesh(railChipGeo, matSet);
      chip.rotation.z = Math.PI / 2;
      chip.position.set(-2.9 + i * 0.065 + Math.floor(i / 8) * 0.65, 1.49, -2.64);
      scene.add(chip);
    }
    // Side rail chips
    for (let i = 0; i < 14; i++) {
      const chipL = new THREE.Mesh(railChipGeo, chipMatSets[i < 7 ? 0 : 1]);
      chipL.rotation.x = Math.PI / 2;
      chipL.position.set(-4.5, 1.49, -1.35 + i * 0.068 + (i >= 7 ? 0.35 : 0));
      scene.add(chipL);

      const chipR = new THREE.Mesh(railChipGeo, chipMatSets[i < 7 ? 2 : 3]);
      chipR.rotation.x = Math.PI / 2;
      chipR.position.set(4.5, 1.49, -1.35 + i * 0.068 + (i >= 7 ? 0.35 : 0));
      scene.add(chipR);
    }

    // 3D ON/OFF Craps Dealer Puck sitting on the felt
    const puckGroup = new THREE.Group();
    const puckOnTex = makeCrapsPuckTexture(true, maxAniso);
    const puckOffTex = makeCrapsPuckTexture(false, maxAniso);
    const puckBody = new THREE.Mesh(
      new THREE.CylinderGeometry(0.42, 0.43, 0.16, 28),
      [
        new THREE.MeshStandardMaterial({ color: '#d8d4c8', roughness: 0.28, metalness: 0.55 }),
        new THREE.MeshStandardMaterial({ map: puckOnTex, roughness: 0.24, metalness: 0.08 }),
        new THREE.MeshStandardMaterial({ map: puckOffTex, roughness: 0.24, metalness: 0.08 }),
      ]
    );
    puckBody.castShadow = true;
    puckBody.receiveShadow = true;
    puckGroup.add(puckBody);
    puckGroup.position.set(-2.95, 0.08, -1.25);
    scene.add(puckGroup);

    // TWO BIG 3D TRANSLUCENT RUBY CASINO DICE with internal ruby crystal core
    const faceOrder = [3, 4, 1, 6, 2, 5];
    const dieMats = faceOrder.map(
      (n) =>
        new THREE.MeshPhysicalMaterial({
          map: makeRubyDieFaceTexture(n, maxAniso),
          roughness: 0.08,
          metalness: 0.04,
          clearcoat: 1.0,
          clearcoatRoughness: 0.05,
          reflectivity: 0.98,
          transparent: true,
          opacity: 0.93,
        })
    );
    const dieOuterGeo = new THREE.BoxGeometry(1.26, 1.26, 1.26);
    const dieCoreGeo = new THREE.BoxGeometry(0.96, 0.96, 0.96);
    const dieCoreMat = new THREE.MeshStandardMaterial({
      color: '#ff173d',
      emissive: '#6e0215',
      emissiveIntensity: 0.65,
      roughness: 0.25,
    });

    const buildRubyDie = (): THREE.Group => {
      const g = new THREE.Group();
      const core = new THREE.Mesh(dieCoreGeo, dieCoreMat);
      const shell = new THREE.Mesh(dieOuterGeo, dieMats);
      shell.castShadow = true;
      shell.receiveShadow = true;
      g.add(core, shell);
      return g;
    };

    const dieHalf = 0.63;
    const die1 = buildRubyDie();
    die1.position.set(-1.12, dieHalf, 0.28);

    const die2 = buildRubyDie();
    die2.position.set(1.12, dieHalf, 0.04);
    scene.add(die1, die2);

    let lastNonce = -1;
    let rollProgress = 1;
    const restPos1 = new THREE.Vector3(-1.12, dieHalf, 0.28);
    const restPos2 = new THREE.Vector3(1.12, dieHalf, 0.04);
    const clock = new THREE.Clock();
    let raf = 0;

    const animate = () => {
      raf = requestAnimationFrame(animate);
      const dt = Math.min(0.05, clock.getDelta());
      const t = clock.getElapsedTime();
      const { dice: dVals, shaking: isShaking, rolling: isRolling, rollNonce: nonce } = stateRef.current;

      if (nonce !== lastNonce) {
        lastNonce = nonce;
        rollProgress = 0;
      }

      if (isShaking) {
        // Energetic mid-air Vegas cup / hand-shake rattle!
        die1.position.set(
          -0.95 + Math.sin(t * 42) * 0.44,
          1.78 + Math.abs(Math.cos(t * 36)) * 0.58,
          0.5 + Math.cos(t * 38) * 0.38
        );
        die2.position.set(
          0.95 + Math.cos(t * 44) * 0.44,
          1.84 + Math.abs(Math.sin(t * 39)) * 0.58,
          0.4 + Math.sin(t * 40) * 0.38
        );
        die1.rotation.set(t * 15, t * 12, t * 10);
        die2.rotation.set(t * 13, t * 16, t * 11);
      } else if (isRolling || rollProgress < 1) {
        rollProgress = Math.min(1, rollProgress + dt * 1.05);
        const p = rollProgress;

        // Two-phase trajectory: throw into back diamond-pyramid wall (0..0.32), then rebound & bounce onto felt (0.32..1)
        const wallImpact = 0.32;
        if (p < wallImpact) {
          const u = p / wallImpact;
          const arcY = Math.sin(u * Math.PI) * 1.35 + (1 - u) * 0.85;
          die1.position.set(
            THREE.MathUtils.lerp(-0.4, -1.65, u),
            dieHalf + arcY,
            THREE.MathUtils.lerp(1.9, -1.62, u)
          );
          die2.position.set(
            THREE.MathUtils.lerp(0.6, 1.55, u),
            dieHalf + arcY * 0.92,
            THREE.MathUtils.lerp(1.75, -1.58, u)
          );
          const spin = p * Math.PI * 14;
          die1.rotation.set(spin, spin * 0.72, spin * 0.45);
          die2.rotation.set(-spin * 0.9, spin * 1.1, spin * 0.6);
        } else {
          const u = (p - wallImpact) / (1 - wallImpact);
          const easeOut = 1 - Math.pow(1 - u, 3);
          const bounce1 = Math.abs(Math.sin(u * Math.PI * 3.0)) * Math.pow(1 - u, 1.45) * 1.65;
          const bounce2 = Math.abs(Math.sin(u * Math.PI * 3.5 + 0.45)) * Math.pow(1 - u, 1.5) * 1.42;

          die1.position.set(
            THREE.MathUtils.lerp(-1.65, restPos1.x, easeOut) - Math.sin(u * Math.PI) * 0.25,
            dieHalf + bounce1,
            THREE.MathUtils.lerp(-1.62, restPos1.z, easeOut)
          );
          die2.position.set(
            THREE.MathUtils.lerp(1.55, restPos2.x, easeOut) + Math.sin(u * Math.PI) * 0.22,
            dieHalf + bounce2,
            THREE.MathUtils.lerp(-1.58, restPos2.z, easeOut)
          );

          const target1 = rotationForTopFace(dVals[0]);
          const target2 = rotationForTopFace(dVals[1]);
          const rem = Math.pow(1 - u, 2.2) * Math.PI * 5;
          die1.rotation.set(target1.x + rem, target1.y + 0.16 + rem * 0.55, target1.z);
          die2.rotation.set(target2.x + rem * 1.05, target2.y - 0.22 - rem * 0.45, target2.z);
        }
      } else {
        const target1 = rotationForTopFace(dVals[0]);
        const target2 = rotationForTopFace(dVals[1]);
        die1.position.lerp(restPos1, 0.22);
        die2.position.lerp(restPos2, 0.22);
        die1.rotation.set(target1.x, target1.y + 0.16, target1.z);
        die2.rotation.set(target2.x, target2.y - 0.22, target2.z);
      }

      renderer.render(scene, camera);
    };
    animate();

    const onResize = () => {
      if (!host) return;
      camera.aspect = host.clientWidth / Math.max(1, host.clientHeight);
      camera.updateProjectionMatrix();
      renderer.setSize(host.clientWidth, Math.max(1, host.clientHeight));
    };
    window.addEventListener('resize', onResize);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', onResize);
      disposeScene(scene);
      renderer.dispose();
      if (renderer.domElement.parentNode === host) host.removeChild(renderer.domElement);
    };
  }, []);

  return <div ref={hostRef} className="stage-3d-viewport craps-3d" />;
};

// =========================================================================
// 2. REAL 3D BALLY'S / HARRAH'S PRECISION MAHOGANY & BRASS ROULETTE WHEEL
// =========================================================================

const ROULETTE_REDS = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);

// Authentic European / Las Vegas single-zero wheel sequence (clockwise from 0)
const ROULETTE_WHEEL_ORDER = [
  0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10,
  5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26,
];

const BONUS_WHEEL_LABELS = [
  '★50x', '2x', '5x', '0', '10x', '2x', '20x', '0',
  '25x', '3x', '5x', '0', '15x', '2x', '10x', '0',
];

function makeRouletteWheelRingTexture(bonusMode: boolean, anisotropy = 4): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 1024;
  const ctx = c.getContext('2d')!;
  const cx = 512;
  const cy = 512;

  ctx.fillStyle = '#140c08';
  ctx.fillRect(0, 0, 1024, 1024);

  const count = bonusMode ? BONUS_WHEEL_LABELS.length : ROULETTE_WHEEL_ORDER.length;
  const slice = (Math.PI * 2) / count;

  for (let i = 0; i < count; i++) {
    const startA = i * slice - slice * 0.5;
    const endA = startA + slice;
    const midA = i * slice;

    let outerColor: string;
    let pocketColor: string;
    let label: string;

    if (bonusMode) {
      label = BONUS_WHEEL_LABELS[i];
      if (i === 0) {
        outerColor = '#d4a017';
        pocketColor = '#9f7509';
      } else if (label === '0') {
        outerColor = '#14141d';
        pocketColor = '#0c0c12';
      } else if (i % 2 === 0) {
        outerColor = '#b91c48';
        pocketColor = '#841231';
      } else {
        outerColor = '#0f6d52';
        pocketColor = '#0a4d3a';
      }
    } else {
      const num = ROULETTE_WHEEL_ORDER[i];
      label = String(num);
      if (num === 0) {
        outerColor = '#0d8a43';
        pocketColor = '#08642f';
      } else if (ROULETTE_REDS.has(num)) {
        outerColor = '#c2182b';
        pocketColor = '#8d101f';
      } else {
        outerColor = '#15151a';
        pocketColor = '#0b0b0f';
      }
    }

    // Outer Numbered Ring Band (radius 355..500)
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, 502, startA, endA);
    ctx.closePath();
    ctx.fillStyle = outerColor;
    ctx.fill();

    // Inner Pocket Well Band (radius 210..355)
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, 354, startA, endA);
    ctx.closePath();
    ctx.fillStyle = pocketColor;
    ctx.fill();

    // Crisp gold radial divider lines
    ctx.strokeStyle = '#e8c468';
    ctx.lineWidth = bonusMode ? 3 : 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(startA) * 205, cy + Math.sin(startA) * 205);
    ctx.lineTo(cx + Math.cos(startA) * 502, cy + Math.sin(startA) * 502);
    ctx.stroke();

    // Crisp outward-facing Vegas serif number
    ctx.save();
    ctx.translate(cx + Math.cos(midA) * 428, cy + Math.sin(midA) * 428);
    ctx.rotate(midA + Math.PI / 2);
    ctx.fillStyle = '#fffdf2';
    ctx.font = bonusMode ? '900 40px Georgia, serif' : '900 35px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, 0, 0);
    ctx.restore();
  }

  // Concentric Gold Rings separating number band, pocket well, and center cone apron
  const rings: [number, number, string][] = [
    [502, 10, '#e5be53'],
    [356, 8, '#f0ce70'],
    [224, 9, '#d6ab42'],
  ];
  for (const [r, lw, col] of rings) {
    ctx.strokeStyle = col;
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Rich polished mahogany inner dish behind turret
  const innerGrad = ctx.createRadialGradient(cx, cy, 30, cx, cy, 220);
  innerGrad.addColorStop(0, '#723116');
  innerGrad.addColorStop(0.65, '#4c1c0b');
  innerGrad.addColorStop(1, '#2b0e05');
  ctx.fillStyle = innerGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, 220, 0, Math.PI * 2);
  ctx.fill();

  return configureTexture(c, anisotropy);
}

export const RouletteWheel3DStage: React.FC<{
  spinning: boolean;
  winningNumber: number | null;
  spinNonce: number;
  bonusMode?: boolean;
}> = ({ spinning, winningNumber, spinNonce, bonusMode = false }) => {
  const hostRef = useRef<HTMLDivElement>(null);
  const propsRef = useRef({ spinning, winningNumber, spinNonce });
  propsRef.current = { spinning, winningNumber, spinNonce };

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(bonusMode ? '#140624' : '#061c12');
    scene.fog = new THREE.Fog(bonusMode ? '#140624' : '#061c12', 10, 22);

    const camera = new THREE.PerspectiveCamera(40, host.clientWidth / Math.max(1, host.clientHeight), 0.1, 45);
    camera.position.set(0, 4.75, 4.35);
    camera.lookAt(0, 0.18, 0);

    const renderer = setupRenderer(host);
    const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());

    // Warm Bally's / Harrah's Overhead Chandelier Casino Downlights
    scene.add(new THREE.AmbientLight('#f7ebd4', 0.65));

    const overhead = new THREE.SpotLight('#fff0cc', 62, 20, Math.PI * 0.38, 0.48, 1.3);
    overhead.position.set(0.8, 7.8, 2.2);
    overhead.castShadow = true;
    overhead.shadow.mapSize.width = 1024;
    overhead.shadow.mapSize.height = 1024;
    scene.add(overhead);

    const specularKey = new THREE.DirectionalLight('#ffe8b6', 1.25);
    specularKey.position.set(-4, 6, 4);
    scene.add(specularKey);

    const warmRim = new THREE.PointLight(bonusMode ? '#ff8ad6' : '#ffcf70', 14, 15);
    warmRim.position.set(3.5, 3.2, -2.5);
    scene.add(warmRim);

    const sideRim = new THREE.PointLight(bonusMode ? '#93c5fd' : '#ffe2a8', 10, 14);
    sideRim.position.set(-3.6, 2.8, -1.8);
    scene.add(sideRim);

    // Casino Baize Table Base Surrounding the Wheel Well
    const tableCanvas = document.createElement('canvas');
    tableCanvas.width = 512;
    tableCanvas.height = 512;
    const tCtx = tableCanvas.getContext('2d')!;
    if (bonusMode) {
      paintBaizeBase(tCtx, 512, 512, '#2d1254', '#1c0a38', '#0e041e');
    } else {
      paintBaizeBase(tCtx, 512, 512, '#106c40', '#0a4d2c', '#052d19');
    }
    const tableFelt = new THREE.Mesh(
      new THREE.PlaneGeometry(14, 14),
      new THREE.MeshStandardMaterial({
        map: configureTexture(tableCanvas, maxAniso),
        roughness: 0.92,
      })
    );
    tableFelt.rotation.x = -Math.PI / 2;
    tableFelt.position.y = -0.18;
    tableFelt.receiveShadow = true;
    scene.add(tableFelt);

    // Rich Wood-Grain Mahogany Outer Bowl sculpted with LatheGeometry
    const mahoganyTex = makeMahoganyWoodTexture(maxAniso);
    const mahoganyMat = new THREE.MeshPhysicalMaterial({
      map: mahoganyTex,
      roughness: 0.18,
      metalness: 0.06,
      clearcoat: 1.0,
      clearcoatRoughness: 0.1,
    });
    const brassMat = new THREE.MeshStandardMaterial({
      color: '#ecc65c',
      roughness: 0.16,
      metalness: 0.95,
    });
    const chromeMat = new THREE.MeshStandardMaterial({
      color: '#eef2f6',
      roughness: 0.14,
      metalness: 0.96,
    });

    // Authentic curved mahogany roulette bowl cross-section
    const bowlProfile = [
      new THREE.Vector2(1.82, 0.06),
      new THREE.Vector2(1.94, 0.24), // inner lower apron
      new THREE.Vector2(2.14, 0.44), // sloped deflector apron
      new THREE.Vector2(2.36, 0.56), // upper ball track lip
      new THREE.Vector2(2.58, 0.62), // rounded outer rim top
      new THREE.Vector2(2.74, 0.52), // outer mahogany swell
      new THREE.Vector2(2.82, 0.18), // outer base skirt
      new THREE.Vector2(2.78, -0.18),
    ];
    const outerBowl = new THREE.Mesh(new THREE.LatheGeometry(bowlProfile, 64), mahoganyMat);
    outerBowl.castShadow = true;
    outerBowl.receiveShadow = true;
    scene.add(outerBowl);

    // Outer & Inner Polished Brass Trim Rings on the Mahogany Bowl
    const outerBrassRing = new THREE.Mesh(new THREE.TorusGeometry(2.57, 0.045, 14, 64), brassMat);
    outerBrassRing.rotation.x = Math.PI / 2;
    outerBrassRing.position.y = 0.61;
    const trackBrassRing = new THREE.Mesh(new THREE.TorusGeometry(2.32, 0.024, 12, 64), brassMat);
    trackBrassRing.rotation.x = Math.PI / 2;
    trackBrassRing.position.y = 0.54;
    const apronBrassRing = new THREE.Mesh(new THREE.TorusGeometry(1.92, 0.028, 12, 64), brassMat);
    apronBrassRing.rotation.x = Math.PI / 2;
    apronBrassRing.position.y = 0.23;
    scene.add(outerBrassRing, trackBrassRing, apronBrassRing);

    // 8 Gleaming Metallic Brass Diamond Ball Deflectors (Canoes) on the Sloped Track
    const deflectorCount = 8;
    const deflectorGeo = new THREE.OctahedronGeometry(0.11, 0);
    for (let i = 0; i < deflectorCount; i++) {
      const angle = (i / deflectorCount) * Math.PI * 2;
      const deflector = new THREE.Mesh(deflectorGeo, brassMat);
      const isHorizontal = i % 2 === 0;
      deflector.scale.set(isHorizontal ? 1.85 : 0.72, 0.48, isHorizontal ? 0.65 : 1.55);
      deflector.position.set(Math.cos(angle) * 2.13, 0.44, Math.sin(angle) * 2.13);
      deflector.rotation.y = -angle;
      // Tilt inward to follow mahogany apron slope
      deflector.rotation.z = -0.35;
      deflector.castShadow = true;
      scene.add(deflector);
    }

    // Spinning Precision Rotor Group
    const rotor = new THREE.Group();
    const pockets = bonusMode ? BONUS_WHEEL_LABELS.length : ROULETTE_WHEEL_ORDER.length;

    // High-res 1024x1024 Canvas-Textured Numbered Wheel Ring
    const ringTex = makeRouletteWheelRingTexture(bonusMode, maxAniso);
    const wheelDisc = new THREE.Mesh(
      new THREE.CircleGeometry(1.86, 72),
      new THREE.MeshStandardMaterial({
        map: ringTex,
        roughness: 0.3,
        metalness: 0.14,
      })
    );
    wheelDisc.rotation.x = -Math.PI / 2;
    wheelDisc.position.y = 0.21;
    wheelDisc.receiveShadow = true;
    rotor.add(wheelDisc);

    // Subtle sloped bevel under-cylinder for depth
    const rotorDrum = new THREE.Mesh(
      new THREE.CylinderGeometry(1.86, 1.88, 0.22, 64),
      brassMat
    );
    rotorDrum.position.y = 0.095;
    rotor.add(rotorDrum);

    // Metallic Chrome Pocket Frets between every single pocket
    const fretGeo = new THREE.BoxGeometry(0.49, 0.085, 0.024);
    const slice = (Math.PI * 2) / pockets;
    for (let i = 0; i < pockets; i++) {
      const fretPhi = i * slice - slice * 0.5;
      const fret = new THREE.Mesh(fretGeo, chromeMat);
      fret.position.set(Math.cos(fretPhi) * 1.07, 0.255, Math.sin(fretPhi) * 1.07);
      fret.rotation.y = -fretPhi;
      fret.castShadow = true;
      rotor.add(fret);
    }

    // Inner Brass Pocket Cushion Ring & Outer Number Ring Divider
    const innerPocketCollar = new THREE.Mesh(new THREE.TorusGeometry(0.82, 0.032, 12, 64), brassMat);
    innerPocketCollar.rotation.x = Math.PI / 2;
    innerPocketCollar.position.y = 0.24;
    const outerPocketCollar = new THREE.Mesh(new THREE.TorusGeometry(1.31, 0.028, 12, 64), chromeMat);
    outerPocketCollar.rotation.x = Math.PI / 2;
    outerPocketCollar.position.y = 0.24;
    rotor.add(innerPocketCollar, outerPocketCollar);

    // Ornate Sculpted Brass Center Turret (LatheGeometry) + 4 Turned Handles
    const turretProfile = [
      new THREE.Vector2(0.0, 1.08),
      new THREE.Vector2(0.11, 1.04),
      new THREE.Vector2(0.13, 0.94),
      new THREE.Vector2(0.09, 0.86),
      new THREE.Vector2(0.18, 0.78), // cross-handle collar
      new THREE.Vector2(0.16, 0.68),
      new THREE.Vector2(0.28, 0.52),
      new THREE.Vector2(0.56, 0.34),
      new THREE.Vector2(0.76, 0.24),
      new THREE.Vector2(0.82, 0.21),
    ];
    const turret = new THREE.Mesh(new THREE.LatheGeometry(turretProfile, 36), brassMat);
    turret.castShadow = true;
    rotor.add(turret);

    // 4 Turned Brass Cross-Handles with Spherical End Knobs & Collars
    const armGeo = new THREE.CylinderGeometry(0.03, 0.042, 0.62, 14);
    const knobGeo = new THREE.SphereGeometry(0.072, 16, 16);
    const collarGeo = new THREE.TorusGeometry(0.046, 0.015, 10, 16);
    for (let h = 0; h < 4; h++) {
      const ha = (h / 4) * Math.PI * 2;
      const armGroup = new THREE.Group();
      armGroup.rotation.y = ha;

      const arm = new THREE.Mesh(armGeo, brassMat);
      arm.rotation.z = Math.PI / 2;
      arm.position.set(0.36, 0.74, 0);
      arm.castShadow = true;

      const collar = new THREE.Mesh(collarGeo, brassMat);
      collar.rotation.y = Math.PI / 2;
      collar.position.set(0.56, 0.74, 0);

      const knob = new THREE.Mesh(knobGeo, brassMat);
      knob.position.set(0.69, 0.74, 0);
      knob.castShadow = true;

      armGroup.add(arm, collar, knob);
      rotor.add(armGroup);
    }

    scene.add(rotor);

    // Glowing 3D Ivory Roulette Ball
    const ball = new THREE.Mesh(
      new THREE.SphereGeometry(0.095, 22, 22),
      new THREE.MeshPhysicalMaterial({
        color: '#fffdf2',
        emissive: '#3a3322',
        emissiveIntensity: 0.22,
        roughness: 0.07,
        metalness: 0.02,
        clearcoat: 1.0,
        clearcoatRoughness: 0.05,
      })
    );
    ball.castShadow = true;
    scene.add(ball);

    const pocketRadius = 1.07;
    const trackRadius = 2.27;
    let ballWorldAngle = 0;
    let landedPocketIndex = 0;
    let spinT = 1;
    let lastNonce = -1;
    const clock = new THREE.Clock();
    let raf = 0;

    const resolveTargetPocket = (winNum: number | null): number => {
      if (!bonusMode && winNum !== null) {
        const idx = ROULETTE_WHEEL_ORDER.indexOf(winNum);
        if (idx >= 0) return idx;
      }
      return landedPocketIndex % pockets;
    };

    const animate = () => {
      raf = requestAnimationFrame(animate);
      const dt = Math.min(0.05, clock.getDelta());
      const { spinning: isSpinning, winningNumber: winNum, spinNonce: nonce } = propsRef.current;

      if (nonce !== lastNonce) {
        lastNonce = nonce;
        spinT = 0;
        if (!bonusMode && winNum !== null) {
          const found = ROULETTE_WHEEL_ORDER.indexOf(winNum);
          landedPocketIndex = found >= 0 ? found : (nonce * 7) % pockets;
        } else {
          landedPocketIndex = (nonce * 5 + 3) % pockets;
        }
      }

      const targetPocketIdx = resolveTargetPocket(winNum);
      const targetLocalPhi = targetPocketIdx * slice;

      if (isSpinning || spinT < 1) {
        spinT = Math.min(1, spinT + dt * 0.36);

        // Smooth decelerating rotor rotation (clockwise visually)
        const wheelSpeed = 4.6 * Math.pow(1 - spinT, 1.35) + 0.55;
        rotor.rotation.y += dt * wheelSpeed;

        // Ball orbits counter to rotor high on the mahogany track, rattles past deflectors, and drops into pocket
        if (spinT < 0.52) {
          const u = spinT / 0.52;
          const ballSpeed = -(12.5 * (1 - u * 0.48));
          ballWorldAngle += dt * ballSpeed;
          const r = trackRadius - u * 0.08;
          const y = 0.57 - u * 0.05;
          ball.position.set(Math.cos(ballWorldAngle) * r, y, Math.sin(ballWorldAngle) * r);
        } else if (spinT < 0.84) {
          // Dropping down sloped apron & rattling off brass diamond deflectors!
          const u = (spinT - 0.52) / 0.32;
          const ballSpeed = -(6.4 * (1 - u * 0.72));
          ballWorldAngle += dt * ballSpeed;
          // Deflector rattle kicks whenever passing one of the 8 diamond deflectors
          const deflectorHit = Math.abs(Math.sin(ballWorldAngle * 4)) > 0.92 ? 0.09 * (1 - u) : 0;
          const r = THREE.MathUtils.lerp(2.19, pocketRadius + 0.14, u) + deflectorHit;
          const fretBounce = Math.abs(Math.sin(u * Math.PI * 5.5)) * (1 - u) * 0.19;
          const y = THREE.MathUtils.lerp(0.52, 0.31, u) + fretBounce;
          ball.position.set(Math.cos(ballWorldAngle) * r, y, Math.sin(ballWorldAngle) * r);
        } else {
          // Final pocket capture: smoothly lock onto target pocket center & settle with gentle hop
          const u = (spinT - 0.84) / 0.16;
          const targetWorldAngle = targetLocalPhi - rotor.rotation.y;
          // Shortest angular interpolation toward winning pocket
          let diff = ((targetWorldAngle - ballWorldAngle + Math.PI) % (Math.PI * 2)) - Math.PI;
          if (diff < -Math.PI) diff += Math.PI * 2;
          ballWorldAngle += diff * Math.min(1, u * 0.45 + 0.18);

          const r = THREE.MathUtils.lerp(pocketRadius + 0.14, pocketRadius, u);
          const settleHop = Math.abs(Math.sin(u * Math.PI * 2)) * (1 - u) * 0.07;
          ball.position.set(
            Math.cos(ballWorldAngle) * r,
            0.305 + settleHop,
            Math.sin(ballWorldAngle) * r
          );
        }
      } else {
        // Gentle authentic pit idle rotation with ball nestled inside the winning pocket
        rotor.rotation.y += dt * 0.48;
        const pocketWorldAngle = targetLocalPhi - rotor.rotation.y;
        ballWorldAngle = pocketWorldAngle;
        ball.position.set(
          Math.cos(pocketWorldAngle) * pocketRadius,
          0.305,
          Math.sin(pocketWorldAngle) * pocketRadius
        );
      }

      renderer.render(scene, camera);
    };
    animate();

    const onResize = () => {
      if (!host) return;
      camera.aspect = host.clientWidth / Math.max(1, host.clientHeight);
      camera.updateProjectionMatrix();
      renderer.setSize(host.clientWidth, Math.max(1, host.clientHeight));
    };
    window.addEventListener('resize', onResize);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', onResize);
      disposeScene(scene);
      renderer.dispose();
      if (renderer.domElement.parentNode === host) host.removeChild(renderer.domElement);
    };
  }, [bonusMode]);

  return <div ref={hostRef} className="stage-3d-viewport roulette-3d" />;
};

// =========================================================================
// 3. REAL 3D PLAYING CARDS & CASINO TABLE STAGE (Blackjack / Baccarat / Poker)
// =========================================================================

type CardTableTheme = 'blackjack' | 'baccarat' | 'poker';

function detectCardTableTheme(feltColor: string): CardTableTheme {
  const c = new THREE.Color(feltColor);
  if (c.r > c.g * 1.35 && c.r > c.b * 1.15) return 'baccarat';
  if (c.b > c.g * 1.25 && c.b > c.r * 1.35) return 'poker';
  return 'blackjack';
}

/** High-Res 1024x576 Painted Las Vegas Casino Felt Texture for Blackjack, Baccarat & Poker */
function makeCardsTableFeltTexture(theme: CardTableTheme, anisotropy = 4): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 576;
  const ctx = c.getContext('2d')!;

  const gold = '#e8c468';
  const brightGold = '#ffe28a';
  const ivory = '#f7f2e2';

  if (theme === 'baccarat') {
    paintBaizeBase(ctx, 1024, 576, '#7a1232', '#560b22', '#2e0411');

    // Outer ornate double gold border
    ctx.strokeStyle = gold;
    ctx.lineWidth = 4;
    ctx.strokeRect(26, 22, 972, 532);
    ctx.strokeStyle = 'rgba(255, 226, 138, 0.45)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(36, 32, 952, 512);

    // Arched Velvet Baccarat Salon header
    ctx.fillStyle = brightGold;
    ctx.font = '900 22px Georgia, serif';
    drawArchedText(
      ctx,
      'VELVET BACCARAT SALON • TIE PAYS 8 TO 1',
      512,
      -210,
      465,
      Math.PI / 2,
      0.036,
      true
    );

    // Arched gold ribbon lines
    ctx.strokeStyle = 'rgba(232, 196, 104, 0.65)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(512, -210, 444, Math.PI * 0.28, Math.PI * 0.72);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(512, -210, 486, Math.PI * 0.28, Math.PI * 0.72);
    ctx.stroke();

    // BANKER box (top center)
    ctx.strokeStyle = gold;
    ctx.lineWidth = 3;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.16)';
    ctx.fillRect(286, 112, 452, 118);
    ctx.strokeRect(286, 112, 452, 118);
    ctx.fillStyle = brightGold;
    ctx.font = '800 18px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('B A N K E R', 512, 134);

    // PLAYER box (bottom center)
    ctx.fillStyle = 'rgba(255, 220, 140, 0.06)';
    ctx.fillRect(286, 314, 452, 126);
    ctx.strokeRect(286, 314, 452, 126);
    ctx.fillStyle = ivory;
    ctx.font = '800 18px Georgia, serif';
    ctx.fillText('P L A Y E R', 512, 336);

    // Golden betting medallion on left-player zone
    ctx.strokeStyle = brightGold;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(178, 396, 52, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(178, 396, 42, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = gold;
    ctx.font = '800 13px Georgia, serif';
    ctx.fillText('WAGER', 178, 400);
  } else if (theme === 'poker') {
    paintBaizeBase(ctx, 1024, 576, '#1a3d91', '#10286b', '#08143b');

    // Outer double gold-and-silver trim
    ctx.strokeStyle = gold;
    ctx.lineWidth = 4;
    ctx.strokeRect(26, 22, 972, 532);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(36, 32, 952, 512);

    // Arched 1983 Bar-Top Poker banner
    ctx.fillStyle = brightGold;
    ctx.font = '900 24px Georgia, serif';
    drawArchedText(
      ctx,
      '1983 BAR-TOP POKER • ROYAL FLUSH 800x',
      512,
      -210,
      462,
      Math.PI / 2,
      0.036,
      true
    );

    ctx.strokeStyle = 'rgba(232, 196, 104, 0.65)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(512, -210, 440, Math.PI * 0.27, Math.PI * 0.73);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(512, -210, 484, Math.PI * 0.27, Math.PI * 0.73);
    ctx.stroke();

    ctx.fillStyle = ivory;
    ctx.font = '700 15px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('NANA MANIA LOUNGE • JACKS OR BETTER • DEUCES WILD', 512, 165);

    // 5 crisp card placement frames across lower half
    const slotW = 104;
    const slotH = 148;
    const gap = 16;
    const totalW = 5 * slotW + 4 * gap;
    const sx = (1024 - totalW) / 2;
    for (let i = 0; i < 5; i++) {
      const bx = sx + i * (slotW + gap);
      ctx.strokeStyle = 'rgba(232, 196, 104, 0.72)';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(bx, 304, slotW, slotH);
      ctx.fillStyle = 'rgba(255, 226, 138, 0.38)';
      ctx.font = '700 12px Georgia, serif';
      ctx.fillText(`CARD ${i + 1}`, bx + slotW / 2, 382);
    }

    // Golden betting circle on left
    ctx.strokeStyle = brightGold;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(146, 400, 48, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = gold;
    ctx.font = '800 12px Georgia, serif';
    ctx.fillText('BET', 146, 404);
  } else {
    // Classic Binion's Horseshoe & Bally's Emerald Green Blackjack Pit Felt
    paintBaizeBase(ctx, 1024, 576, '#127a48', '#0c5c36', '#06371f');

    // Arched Vegas Pit Rail Guide Curves
    ctx.strokeStyle = 'rgba(232, 196, 104, 0.75)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(512, -235, 510, Math.PI * 0.24, Math.PI * 0.76);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(247, 242, 226, 0.65)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(512, -235, 548, Math.PI * 0.24, Math.PI * 0.76);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(232, 196, 104, 0.78)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(512, -235, 608, Math.PI * 0.26, Math.PI * 0.74);
    ctx.stroke();

    // Main Arched Gold & Ivory Las Vegas Blackjack Typography
    ctx.fillStyle = brightGold;
    ctx.font = '900 22px Georgia, serif';
    drawArchedText(
      ctx,
      "BINION'S & NANA MANIA • BLACKJACK PAYS 3 TO 2",
      512,
      -235,
      482,
      Math.PI / 2,
      0.032,
      true
    );

    ctx.fillStyle = ivory;
    ctx.font = '800 17px Georgia, serif';
    drawArchedText(
      ctx,
      'DEALER MUST STAND ON ALL 17s',
      512,
      -235,
      528,
      Math.PI / 2,
      0.030,
      true
    );

    ctx.fillStyle = brightGold;
    ctx.font = '900 20px Georgia, serif';
    drawArchedText(
      ctx,
      'INSURANCE PAYS 2 TO 1',
      512,
      -235,
      578,
      Math.PI / 2,
      0.038,
      true
    );

    // Dealer Card Placement Boxes (top center)
    ctx.strokeStyle = 'rgba(232, 196, 104, 0.58)';
    ctx.lineWidth = 2.5;
    for (let i = 0; i < 2; i++) {
      ctx.strokeRect(398 + i * 124, 114, 104, 124);
    }
    ctx.fillStyle = 'rgba(255, 226, 138, 0.52)';
    ctx.font = '700 12px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('DEALER', 512, 104);

    // Painted Golden Betting Circle with Ornate Horseshoe Ring (player left-center)
    const bx = 216;
    const by = 418;
    ctx.fillStyle = 'rgba(232, 196, 104, 0.1)';
    ctx.beginPath();
    ctx.arc(bx, by, 56, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = brightGold;
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.arc(bx, by, 56, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = ivory;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(bx, by, 46, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = brightGold;
    ctx.font = '900 14px Georgia, serif';
    ctx.fillText('BET', bx, by - 4);
    ctx.font = '700 11px Georgia, serif';
    ctx.fillText('$5 - $5K', bx, by + 14);
  }

  return configureTexture(c, anisotropy);
}

/** High-Res 256x356 Vegas Playing Card Texture (Crisp Corner Pips & Ornate Lattice Back) */
function makeCardTexture(
  rank: string,
  suit: string,
  faceDown: boolean,
  anisotropy = 4
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 356;
  const ctx = c.getContext('2d')!;

  if (faceDown) {
    // Classic Vegas Crimson & Gold Diamond Lattice Back
    ctx.fillStyle = '#faf7ef';
    ctx.fillRect(0, 0, 256, 356);

    ctx.fillStyle = '#6c0d28';
    ctx.fillRect(14, 14, 228, 328);

    // Ornate diamond crosshatch pattern
    ctx.save();
    ctx.beginPath();
    ctx.rect(20, 20, 216, 316);
    ctx.clip();
    ctx.strokeStyle = 'rgba(235, 198, 102, 0.42)';
    ctx.lineWidth = 1.6;
    for (let i = -360; i < 420; i += 18) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + 356, 356);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(i + 356, 0);
      ctx.lineTo(i, 356);
      ctx.stroke();
    }
    ctx.restore();

    // Double gold inner frame
    ctx.strokeStyle = '#e8c468';
    ctx.lineWidth = 5;
    ctx.strokeRect(18, 18, 220, 320);
    ctx.strokeStyle = '#fff3c4';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(26, 26, 204, 304);

    // Center vintage Vegas medallion
    ctx.fillStyle = '#4c071b';
    ctx.beginPath();
    ctx.ellipse(128, 178, 56, 76, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#e8c468';
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.fillStyle = '#ffe28a';
    ctx.font = '900 54px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('★', 128, 172);
    ctx.font = '800 13px Georgia, serif';
    ctx.fillText('NANA MANIA', 128, 214);
    ctx.fillText('LAS VEGAS', 128, 134);
  } else {
    // Ivory linen card stock
    const paperGrad = ctx.createLinearGradient(0, 0, 256, 356);
    paperGrad.addColorStop(0, '#ffffff');
    paperGrad.addColorStop(1, '#f4efe3');
    ctx.fillStyle = paperGrad;
    ctx.fillRect(0, 0, 256, 356);

    // Crisp outer card edge & fine inner border
    ctx.strokeStyle = '#cfc8b8';
    ctx.lineWidth = 5;
    ctx.strokeRect(3, 3, 250, 350);

    const isRed = suit === '♥' || suit === '♦';
    const ink = isRed ? '#c8142c' : '#14151c';

    // Top-left corner index (rank + small suit)
    ctx.fillStyle = ink;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.font = rank === '10' ? '900 38px Georgia, serif' : '900 44px Georgia, serif';
    ctx.fillText(rank, 34, 16);
    ctx.font = '900 32px Georgia, serif';
    ctx.fillText(suit, 34, 60);

    // Inverted bottom-right corner index
    ctx.save();
    ctx.translate(256, 356);
    ctx.rotate(Math.PI);
    ctx.font = rank === '10' ? '900 38px Georgia, serif' : '900 44px Georgia, serif';
    ctx.fillText(rank, 34, 16);
    ctx.font = '900 32px Georgia, serif';
    ctx.fillText(suit, 34, 60);
    ctx.restore();

    // Inner casino card frame for court cards & Aces
    const isCourt = rank === 'J' || rank === 'Q' || rank === 'K';
    if (isCourt) {
      ctx.fillStyle = isRed ? 'rgba(200, 20, 44, 0.06)' : 'rgba(20, 21, 28, 0.05)';
      ctx.fillRect(58, 56, 140, 244);
      ctx.strokeStyle = '#d4af37';
      ctx.lineWidth = 3;
      ctx.strokeRect(58, 56, 140, 244);

      ctx.fillStyle = '#d4af37';
      ctx.font = '900 36px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('♛', 128, 108);

      ctx.fillStyle = ink;
      ctx.font = '900 78px Georgia, serif';
      ctx.fillText(rank, 128, 184);

      ctx.font = '900 42px Georgia, serif';
      ctx.fillText(suit, 128, 250);
    } else if (rank === 'A') {
      ctx.fillStyle = ink;
      ctx.font = '900 124px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(suit, 128, 178);
      if (suit === '♠') {
        ctx.fillStyle = '#d4af37';
        ctx.font = '700 13px Georgia, serif';
        ctx.fillText('BINION • LAS VEGAS', 128, 266);
      }
    } else {
      // Classic center pip cluster for 2–10
      const num = Number.parseInt(rank, 10);
      const pipMap: Record<number, [number, number][]> = {
        2: [[128, 100], [128, 256]],
        3: [[128, 92], [128, 178], [128, 264]],
        4: [[92, 100], [164, 100], [92, 256], [164, 256]],
        5: [[92, 98], [164, 98], [128, 178], [92, 258], [164, 258]],
        6: [[92, 94], [164, 94], [92, 178], [164, 178], [92, 262], [164, 262]],
        7: [[92, 92], [164, 92], [128, 134], [92, 178], [164, 178], [92, 264], [164, 264]],
        8: [[92, 90], [164, 90], [128, 134], [92, 178], [164, 178], [128, 222], [92, 266], [164, 266]],
        9: [[92, 86], [164, 86], [92, 146], [164, 146], [128, 178], [92, 210], [164, 210], [92, 270], [164, 270]],
        10: [[92, 84], [164, 84], [128, 118], [92, 150], [164, 150], [92, 206], [164, 206], [128, 238], [92, 272], [164, 272]],
      };
      const pts = pipMap[num];
      ctx.fillStyle = ink;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      if (pts) {
        ctx.font = num >= 9 ? '900 42px Georgia, serif' : '900 48px Georgia, serif';
        for (const [px, py] of pts) {
          ctx.fillText(suit, px, py);
        }
      } else {
        ctx.font = '900 96px Georgia, serif';
        ctx.fillText(suit, 128, 178);
      }
    }
  }

  return configureTexture(c, anisotropy);
}

export interface Card3DItem {
  rank: string;
  suit: string;
  hidden?: boolean;
}

export const CardsTable3DStage: React.FC<{
  topCards: Card3DItem[];
  bottomCards: Card3DItem[];
  feltColor?: string;
  chipCount?: number;
}> = ({ topCards, bottomCards, feltColor = '#0c5c36', chipCount = 4 }) => {
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const theme = detectCardTableTheme(feltColor);
    const scene = new THREE.Scene();
    const bgHex = theme === 'baccarat' ? '#1c050c' : theme === 'poker' ? '#06102b' : '#061a11';
    scene.background = new THREE.Color(bgHex);
    scene.fog = new THREE.Fog(bgHex, 11, 24);

    const camera = new THREE.PerspectiveCamera(40, host.clientWidth / Math.max(1, host.clientHeight), 0.1, 45);
    camera.position.set(0, 4.7, 4.85);
    camera.lookAt(0, -0.05, 0.1);

    const renderer = setupRenderer(host);
    const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());

    // Warm Vegas Pit Chandelier Lighting with Crisp Card & Chip Shadows
    scene.add(new THREE.AmbientLight('#f7efe0', 0.72));

    const pitLight = new THREE.SpotLight('#fff0cf', 54, 22, Math.PI * 0.42, 0.45, 1.25);
    pitLight.position.set(0.5, 8.2, 2.8);
    pitLight.castShadow = true;
    pitLight.shadow.mapSize.width = 1024;
    pitLight.shadow.mapSize.height = 1024;
    pitLight.shadow.bias = -0.0004;
    scene.add(pitLight);

    const keyLight = new THREE.DirectionalLight('#ffe6b8', 1.0);
    keyLight.position.set(-4.5, 6.0, 4.5);
    scene.add(keyLight);

    const rimLight = new THREE.PointLight('#ffd28a', 8, 16);
    rimLight.position.set(4.4, 3.2, -2.6);
    scene.add(rimLight);

    // 1. High-Res Woven Painted Casino Baize Felt Surface
    const feltTex = makeCardsTableFeltTexture(theme, maxAniso);
    const feltSurface = new THREE.Mesh(
      new THREE.PlaneGeometry(9.6, 5.4),
      new THREE.MeshStandardMaterial({
        map: feltTex,
        roughness: 0.91,
        metalness: 0.02,
      })
    );
    feltSurface.rotation.x = -Math.PI / 2;
    feltSurface.receiveShadow = true;
    scene.add(feltSurface);

    const tableBase = new THREE.Mesh(
      new THREE.BoxGeometry(10.6, 0.35, 6.4),
      new THREE.MeshStandardMaterial({ color: '#1b0d07', roughness: 0.65 })
    );
    tableBase.position.y = -0.19;
    scene.add(tableBase);

    // 2. Curved Padded Dark-Leather Armrest Bumper Rail + Mahogany Apron
    const leatherTex = makeLeatherTexture(maxAniso);
    leatherTex.repeat.set(8, 2);
    const leatherMat = new THREE.MeshPhysicalMaterial({
      map: leatherTex,
      color: '#291f1d',
      roughness: 0.42,
      metalness: 0.05,
      clearcoat: 0.25,
      clearcoatRoughness: 0.45,
    });
    const mahoganyTex = makeMahoganyWoodTexture(maxAniso, true);
    const mahoganyMat = new THREE.MeshPhysicalMaterial({
      map: mahoganyTex,
      roughness: 0.24,
      clearcoat: 0.85,
      clearcoatRoughness: 0.16,
    });
    const brassMat = new THREE.MeshStandardMaterial({
      color: '#e6be53',
      roughness: 0.18,
      metalness: 0.94,
    });

    // Smooth curved bumper rail along left, front player edge, and right wing
    const railCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-4.95, 0.24, -2.55),
      new THREE.Vector3(-4.92, 0.24, -0.45),
      new THREE.Vector3(-4.62, 0.24, 1.55),
      new THREE.Vector3(-3.1, 0.24, 2.58),
      new THREE.Vector3(0.0, 0.24, 2.84),
      new THREE.Vector3(3.1, 0.24, 2.58),
      new THREE.Vector3(4.62, 0.24, 1.55),
      new THREE.Vector3(4.92, 0.24, -0.45),
      new THREE.Vector3(4.95, 0.24, -2.55),
    ]);
    const armrestRail = new THREE.Mesh(
      new THREE.TubeGeometry(railCurve, 64, 0.34, 16, false),
      leatherMat
    );
    armrestRail.scale.set(1, 0.72, 1);
    armrestRail.castShadow = true;
    armrestRail.receiveShadow = true;
    scene.add(armrestRail);

    // Subtle brass piping trim running along inner edge of leather armrest
    const brassPiping = new THREE.Mesh(
      new THREE.TubeGeometry(railCurve, 64, 0.032, 10, false),
      brassMat
    );
    brassPiping.scale.set(0.94, 1, 0.94);
    brassPiping.position.y = 0.05;
    scene.add(brassPiping);

    // Dealer-side mahogany rail bar across far back edge
    const dealerRail = new THREE.Mesh(new THREE.BoxGeometry(10.1, 0.34, 0.45), mahoganyMat);
    dealerRail.position.set(0, 0.14, -2.76);
    scene.add(dealerRail);

    // 3. Gleaming Recessed Brass Drink Cupholders (Left & Right Wings)
    const darkWellMat = new THREE.MeshStandardMaterial({ color: '#0a0808', roughness: 0.75 });
    const cupPositions: [number, number][] = [
      [-3.82, 2.15],
      [3.82, 2.15],
    ];
    for (const [cx, cz] of cupPositions) {
      const cupGroup = new THREE.Group();
      const flange = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.052, 12, 28), brassMat);
      flange.rotation.x = Math.PI / 2;
      flange.position.y = 0.34;
      const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.19, 0.14, 24), darkWellMat);
      sleeve.position.y = 0.28;
      const innerRim = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.015, 8, 24), brassMat);
      innerRim.rotation.x = Math.PI / 2;
      innerRim.position.y = 0.33;
      cupGroup.add(flange, sleeve, innerRim);
      cupGroup.position.set(cx, 0, cz);
      scene.add(cupGroup);
    }

    // 4. Detailed 3D Smoked-Acrylic 6-Deck Dealing Shoe with Visible Card Stack Inside
    const shoeGroup = new THREE.Group();
    const smokedAcrylicMat = new THREE.MeshPhysicalMaterial({
      color: '#1b1721',
      roughness: 0.1,
      metalness: 0.08,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      transparent: true,
      opacity: 0.56,
    });
    const darkBaseMat = new THREE.MeshStandardMaterial({
      color: '#151218',
      roughness: 0.28,
      metalness: 0.35,
    });

    // Base plate & sloped outer walls
    const shoeBase = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.08, 1.82), darkBaseMat);
    shoeBase.position.y = 0.04;
    const shoeLeftWall = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.72, 1.76), smokedAcrylicMat);
    shoeLeftWall.position.set(-0.46, 0.4, 0);
    const shoeRightWall = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.72, 1.76), smokedAcrylicMat);
    shoeRightWall.position.set(0.46, 0.4, 0);
    const shoeTopCover = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.05, 1.46), smokedAcrylicMat);
    shoeTopCover.position.set(0, 0.74, -0.14);
    const shoeBackWall = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.72, 0.06), smokedAcrylicMat);
    shoeBackWall.position.set(0, 0.4, -0.86);

    // Visible 6-deck playing card stack inside the shoe!
    const stackEdgeCanvas = document.createElement('canvas');
    stackEdgeCanvas.width = 128;
    stackEdgeCanvas.height = 128;
    const sCtx = stackEdgeCanvas.getContext('2d')!;
    sCtx.fillStyle = '#f5f1e6';
    sCtx.fillRect(0, 0, 128, 128);
    sCtx.fillStyle = 'rgba(130, 120, 105, 0.35)';
    for (let y = 0; y < 128; y += 3) {
      sCtx.fillRect(0, y, 128, 1);
    }
    const stackEdgeMat = new THREE.MeshStandardMaterial({
      map: configureTexture(stackEdgeCanvas, maxAniso),
      roughness: 0.5,
    });
    const shoeCardBackMat = new THREE.MeshStandardMaterial({
      map: makeCardTexture('', '', true, maxAniso),
      roughness: 0.32,
    });
    const cardDeckBlock = new THREE.Mesh(
      new THREE.BoxGeometry(0.82, 0.58, 1.18),
      [stackEdgeMat, stackEdgeMat, stackEdgeMat, stackEdgeMat, shoeCardBackMat, stackEdgeMat]
    );
    cardDeckBlock.position.set(0, 0.38, 0.14);
    cardDeckBlock.rotation.x = 0.24;

    // Weighted brass roller pusher behind the 6-deck stack + front brass dealing lip
    const pusherRoller = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.8, 16), brassMat);
    pusherRoller.rotation.z = Math.PI / 2;
    pusherRoller.position.set(0, 0.26, -0.58);

    const dealingLip = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.08, 0.14), brassMat);
    dealingLip.position.set(0, 0.11, 0.88);
    dealingLip.rotation.x = 0.35;

    shoeGroup.add(
      shoeBase,
      shoeLeftWall,
      shoeRightWall,
      shoeTopCover,
      shoeBackWall,
      cardDeckBlock,
      pusherRoller,
      dealingLip
    );
    shoeGroup.position.set(3.45, 0.01, -1.55);
    shoeGroup.rotation.y = -0.42;
    scene.add(shoeGroup);

    // 5. Dealer's 3D Chip Bank Tray filled with Colorful Racks of Clay Chips
    const bankGroup = new THREE.Group();
    const trayFrame = new THREE.Mesh(new THREE.BoxGeometry(2.75, 0.12, 0.92), darkBaseMat);
    trayFrame.position.y = 0.06;
    const trayBrassBorder = new THREE.Mesh(new THREE.BoxGeometry(2.82, 0.05, 0.98), brassMat);
    trayBrassBorder.position.y = 0.025;
    bankGroup.add(trayFrame, trayBrassBorder);

    const bankSpecs: ChipColorSpec[] = [
      VEGAS_CHIP_SPECS.white1,
      VEGAS_CHIP_SPECS.red5,
      VEGAS_CHIP_SPECS.green25,
      VEGAS_CHIP_SPECS.black100,
      VEGAS_CHIP_SPECS.purple500,
      VEGAS_CHIP_SPECS.gold1000,
    ];
    const bankChipGeo = new THREE.CylinderGeometry(0.16, 0.16, 0.044, 18);
    bankSpecs.forEach((spec, rackIdx) => {
      const mats = createChipMaterials(spec, maxAniso);
      const rx = -1.04 + rackIdx * 0.415;
      // 11 clay chips nested upright in each rack tube
      for (let c = 0; c < 11; c++) {
        const chip = new THREE.Mesh(bankChipGeo, mats);
        chip.rotation.x = Math.PI / 2;
        chip.rotation.z = (c * 0.27) % Math.PI;
        chip.position.set(rx, 0.18, -0.3 + c * 0.056);
        chip.castShadow = true;
        bankGroup.add(chip);
      }
      // Brass rack divider bar
      if (rackIdx < bankSpecs.length - 1) {
        const div = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.14, 0.84), brassMat);
        div.position.set(rx + 0.208, 0.11, 0);
        bankGroup.add(div);
      }
    });
    bankGroup.position.set(-2.55, 0, -2.02);
    bankGroup.rotation.y = 0.12;
    scene.add(bankGroup);

    // 6. Realistic Clay Edge-Spotted Vegas Chips Stacked in the Player's Betting Circle
    const mainChipMats = createChipMaterials(VEGAS_CHIP_SPECS.black100, maxAniso);
    const accentChipMats = createChipMaterials(VEGAS_CHIP_SPECS.green25, maxAniso);
    const highChipMats = createChipMaterials(VEGAS_CHIP_SPECS.purple500, maxAniso);
    const playerChipGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.072, 26);

    const chips = Math.min(10, Math.max(1, chipCount));
    // Place directly inside the painted golden betting circle!
    const betCircleX = theme === 'poker' ? -3.42 : theme === 'baccarat' ? -3.14 : -2.78;
    const betCircleZ = theme === 'poker' ? 1.05 : theme === 'baccarat' ? 1.02 : 1.24;

    for (let i = 0; i < chips; i++) {
      const mats = i === chips - 1 && chips >= 6 ? highChipMats : i % 3 === 0 ? accentChipMats : mainChipMats;
      const chip = new THREE.Mesh(playerChipGeo, mats);
      const jitterX = Math.sin(i * 2.7) * 0.014;
      const jitterZ = Math.cos(i * 3.1) * 0.014;
      chip.position.set(betCircleX + jitterX, 0.038 + i * 0.074, betCircleZ + jitterZ);
      chip.rotation.y = i * 0.55;
      chip.castShadow = true;
      chip.receiveShadow = true;
      scene.add(chip);
    }

    // Companion reserve chip stack right beside betting circle
    if (chips >= 4) {
      const sideStack = Math.min(5, Math.floor(chips / 2) + 1);
      for (let i = 0; i < sideStack; i++) {
        const chip = new THREE.Mesh(playerChipGeo, i % 2 === 0 ? mainChipMats : highChipMats);
        chip.position.set(
          betCircleX - 0.72 + Math.cos(i * 1.9) * 0.01,
          0.038 + i * 0.074,
          betCircleZ + 0.16 + Math.sin(i * 2.3) * 0.01
        );
        chip.rotation.y = i * 0.68 + 0.3;
        chip.castShadow = true;
        chip.receiveShadow = true;
        scene.add(chip);
      }
    }

    // 7. Upgraded 3D Playing Cards with Crisp Corner Pips, Sheen, Shadows & Snappy Deal-In Flip Arcs
    const sharedBackTex = makeCardTexture('', '', true, maxAniso);
    const sharedBackMat = new THREE.MeshPhysicalMaterial({
      map: sharedBackTex,
      roughness: 0.28,
      metalness: 0.04,
      clearcoat: 0.38,
      clearcoatRoughness: 0.24,
    });
    const edgeMat = new THREE.MeshStandardMaterial({ color: '#ede7d8', roughness: 0.55 });
    const cardGeo = new THREE.BoxGeometry(0.96, 0.026, 1.36);
    const shoeOrigin = new THREE.Vector3(3.05, 0.42, -1.25);

    interface AnimatedCard {
      mesh: THREE.Mesh;
      targetPos: THREE.Vector3;
      targetYaw: number;
      delay: number;
      arcHeight: number;
      flipOnDeal: boolean;
    }

    const cardMeshes: AnimatedCard[] = [];
    const buildRow = (arr: Card3DItem[], z: number, baseDelay: number) => {
      const spacing = arr.length > 4 ? 1.06 : 1.14;
      const startX = -((arr.length - 1) * spacing) / 2;
      arr.forEach((c, idx) => {
        const isHidden = Boolean(c.hidden);
        const frontMat = new THREE.MeshPhysicalMaterial({
          map: makeCardTexture(c.rank, c.suit, isHidden, maxAniso),
          roughness: 0.26,
          metalness: 0.03,
          clearcoat: 0.42,
          clearcoatRoughness: 0.22,
        });
        const mesh = new THREE.Mesh(cardGeo, [
          edgeMat,
          edgeMat,
          frontMat,
          sharedBackMat,
          edgeMat,
          edgeMat,
        ]);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.position.copy(shoeOrigin);
        mesh.rotation.z = Math.PI;
        scene.add(mesh);

        cardMeshes.push({
          mesh,
          targetPos: new THREE.Vector3(startX + idx * spacing, 0.02 + idx * 0.008, z),
          targetYaw: ((idx - (arr.length - 1) / 2) * 0.028),
          delay: baseDelay + idx * 0.075,
          arcHeight: 0.68 + (idx % 2) * 0.12,
          flipOnDeal: !isHidden,
        });
      });
    };

    buildRow(topCards, -1.04, 0);
    buildRow(bottomCards, 0.96, topCards.length > 0 ? 0.12 : 0);

    const clock = new THREE.Clock();
    let raf = 0;

    const animate = () => {
      raf = requestAnimationFrame(animate);
      const elapsed = clock.getElapsedTime();

      for (const item of cardMeshes) {
        const p = Math.min(1, Math.max(0, (elapsed - item.delay) * 2.85));
        const eased = 1 - Math.pow(1 - p, 3);

        // Smooth curved deal-in arc from the smoked acrylic shoe onto the felt
        const curX = THREE.MathUtils.lerp(shoeOrigin.x, item.targetPos.x, eased);
        const curZ = THREE.MathUtils.lerp(shoeOrigin.z, item.targetPos.z, eased) + Math.sin(eased * Math.PI) * 0.35;
        const curY =
          THREE.MathUtils.lerp(shoeOrigin.y, item.targetPos.y, eased) +
          Math.sin(eased * Math.PI) * item.arcHeight;

        item.mesh.position.set(curX, curY, curZ);

        if (item.flipOnDeal) {
          item.mesh.rotation.z = Math.PI * (1 - eased);
        } else {
          item.mesh.rotation.z = 0;
        }
        item.mesh.rotation.x = Math.sin(eased * Math.PI) * 0.24;
        item.mesh.rotation.y = THREE.MathUtils.lerp(-0.42, item.targetYaw, eased);
      }

      renderer.render(scene, camera);
    };
    animate();

    const onResize = () => {
      if (!host) return;
      camera.aspect = host.clientWidth / Math.max(1, host.clientHeight);
      camera.updateProjectionMatrix();
      renderer.setSize(host.clientWidth, Math.max(1, host.clientHeight));
    };
    window.addEventListener('resize', onResize);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', onResize);
      disposeScene(scene);
      renderer.dispose();
      if (renderer.domElement.parentNode === host) host.removeChild(renderer.domElement);
    };
  }, [topCards, bottomCards, feltColor, chipCount]);

  return <div ref={hostRef} className="stage-3d-viewport cards-3d" />;
};

// =========================================================================
// 4. REAL 3D 1980s BALLY'S / HARRAH'S ILLUMINATED BIG SIX MONEY WHEEL STAGE
// =========================================================================

interface BigSixSegment {
  label: string;
  sub: string;
  bg: string;
  accent: string;
  text: string;
}

const BIG_SIX_SEGMENTS: BigSixSegment[] = [
  { label: '👑 NANA', sub: '50x JACKPOT', bg: '#d49a16', accent: '#fff4b8', text: '#240c02' },
  { label: '$1', sub: 'ONE DOLLAR', bg: '#166534', accent: '#86efac', text: '#f7fee7' },
  { label: '$2', sub: 'TWO DOLLARS', bg: '#1e40af', accent: '#93c5fd', text: '#eff6ff' },
  { label: '$1', sub: 'ONE DOLLAR', bg: '#166534', accent: '#86efac', text: '#f7fee7' },
  { label: '$5', sub: 'FIVE DOLLARS', bg: '#b91c1c', accent: '#fca5a5', text: '#fef2f2' },
  { label: '$1', sub: 'ONE DOLLAR', bg: '#166534', accent: '#86efac', text: '#f7fee7' },
  { label: '$10', sub: 'TEN DOLLARS', bg: '#6d28d9', accent: '#ddd6fe', text: '#f5f3ff' },
  { label: '$2', sub: 'TWO DOLLARS', bg: '#1e40af', accent: '#93c5fd', text: '#eff6ff' },
  { label: '$1', sub: 'ONE DOLLAR', bg: '#166534', accent: '#86efac', text: '#f7fee7' },
  { label: '$5', sub: 'FIVE DOLLARS', bg: '#b91c1c', accent: '#fca5a5', text: '#fef2f2' },
  { label: '$20', sub: 'TWENTY', bg: '#c2410c', accent: '#fed7aa', text: '#fff7ed' },
  { label: '$1', sub: 'ONE DOLLAR', bg: '#166534', accent: '#86efac', text: '#f7fee7' },
  { label: 'JOKER', sub: '40x BONUS', bg: '#a21caf', accent: '#f5d0fe', text: '#fdf4ff' },
  { label: '$1', sub: 'ONE DOLLAR', bg: '#166534', accent: '#86efac', text: '#f7fee7' },
  { label: '$2', sub: 'TWO DOLLARS', bg: '#1e40af', accent: '#93c5fd', text: '#eff6ff' },
  { label: '$5', sub: 'FIVE DOLLARS', bg: '#b91c1c', accent: '#fca5a5', text: '#fef2f2' },
  { label: '$1', sub: 'ONE DOLLAR', bg: '#166534', accent: '#86efac', text: '#f7fee7' },
  { label: '$10', sub: 'TEN DOLLARS', bg: '#6d28d9', accent: '#ddd6fe', text: '#f5f3ff' },
  { label: '$2', sub: 'TWO DOLLARS', bg: '#1e40af', accent: '#93c5fd', text: '#eff6ff' },
  { label: '$1', sub: 'ONE DOLLAR', bg: '#166534', accent: '#86efac', text: '#f7fee7' },
  { label: '$20', sub: 'TWENTY', bg: '#c2410c', accent: '#fed7aa', text: '#fff7ed' },
  { label: '$1', sub: 'ONE DOLLAR', bg: '#166534', accent: '#86efac', text: '#f7fee7' },
  { label: '$5', sub: 'FIVE DOLLARS', bg: '#b91c1c', accent: '#fca5a5', text: '#fef2f2' },
  { label: '$2', sub: 'TWO DOLLARS', bg: '#1e40af', accent: '#93c5fd', text: '#eff6ff' },
];

/** High-Res 1024x1024 Painted 1980s Bally's / Harrah's Big Six Money Wheel Face */
function makeBigSixWheelTexture(anisotropy = 4): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 1024;
  const ctx = c.getContext('2d')!;
  const cx = 512;
  const cy = 512;

  ctx.fillStyle = '#1e0b05';
  ctx.fillRect(0, 0, 1024, 1024);

  const count = BIG_SIX_SEGMENTS.length;
  const slice = (Math.PI * 2) / count;

  for (let i = 0; i < count; i++) {
    const seg = BIG_SIX_SEGMENTS[i];
    const startA = i * slice - Math.PI / 2 - slice / 2;
    const endA = startA + slice;
    const midA = startA + slice / 2;

    // Rich wedge fill
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, 492, startA, endA);
    ctx.closePath();
    ctx.fillStyle = seg.bg;
    ctx.fill();

    // Subtle starburst gradient inner shading
    const wedgeGrad = ctx.createRadialGradient(cx, cy, 110, cx, cy, 492);
    wedgeGrad.addColorStop(0, 'rgba(0,0,0,0.38)');
    wedgeGrad.addColorStop(0.65, 'rgba(255,255,255,0.06)');
    wedgeGrad.addColorStop(1, 'rgba(0,0,0,0.22)');
    ctx.fillStyle = wedgeGrad;
    ctx.fill();

    // Crisp gold radial divider
    ctx.strokeStyle = '#f2cf70';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(startA) * 492, cy + Math.sin(startA) * 492);
    ctx.stroke();

    // Vintage Dollar Bill / Prize Plaque painted radially inside each wedge
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(midA);

    // Ornate vintage bill rectangular frame
    ctx.fillStyle = 'rgba(252, 248, 232, 0.14)';
    ctx.fillRect(218, -36, 224, 72);
    ctx.strokeStyle = seg.accent;
    ctx.lineWidth = 3;
    ctx.strokeRect(218, -36, 224, 72);
    ctx.strokeStyle = 'rgba(255, 226, 138, 0.55)';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(225, -29, 210, 58);

    // Denomination label (crisp & large)
    ctx.fillStyle = seg.text;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const isSpecial = seg.label.length > 3;
    ctx.font = isSpecial ? '900 32px Georgia, serif' : '900 44px Georgia, serif';
    ctx.fillText(seg.label, 330, -5);

    ctx.fillStyle = seg.accent;
    ctx.font = '800 13px Georgia, serif';
    ctx.fillText(seg.sub, 330, 21);

    // Small decorative currency badge closer to hub
    ctx.fillStyle = '#ffe594';
    ctx.font = '900 16px Georgia, serif';
    ctx.fillText('★', 175, 0);

    ctx.restore();
  }

  // Concentric Gold & Mahogany Trim Rings
  ctx.strokeStyle = '#f2cf70';
  ctx.lineWidth = 16;
  ctx.beginPath();
  ctx.arc(cx, cy, 488, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = '#4a1b0a';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(cx, cy, 464, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = '#e5be53';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(cx, cy, 138, 0, Math.PI * 2);
  ctx.stroke();

  // Center sunburst medallion behind brass hub
  const hubGrad = ctx.createRadialGradient(cx, cy, 10, cx, cy, 134);
  hubGrad.addColorStop(0, '#ffe48c');
  hubGrad.addColorStop(0.55, '#b88218');
  hubGrad.addColorStop(1, '#4a1b0a');
  ctx.fillStyle = hubGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, 134, 0, Math.PI * 2);
  ctx.fill();

  return configureTexture(c, anisotropy);
}

export const BigSixWheel3DStage: React.FC<{
  spinning: boolean;
  spinNonce: number;
}> = ({ spinning, spinNonce }) => {
  const hostRef = useRef<HTMLDivElement>(null);
  const propsRef = useRef({ spinning, spinNonce });
  propsRef.current = { spinning, spinNonce };

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#16081a');
    scene.fog = new THREE.Fog('#16081a', 11, 24);

    const camera = new THREE.PerspectiveCamera(42, host.clientWidth / Math.max(1, host.clientHeight), 0.1, 45);
    camera.position.set(0, 0.18, 5.75);
    camera.lookAt(0, 0.08, 0);

    const renderer = setupRenderer(host);
    const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());

    // Warm Bally's / Harrah's Illuminated Marquee Stage Lights
    scene.add(new THREE.AmbientLight('#f7e8d8', 0.72));

    const frontSpot = new THREE.SpotLight('#fff0cc', 56, 22, Math.PI * 0.44, 0.5, 1.2);
    frontSpot.position.set(1.2, 3.8, 6.8);
    frontSpot.castShadow = true;
    frontSpot.shadow.mapSize.width = 1024;
    frontSpot.shadow.mapSize.height = 1024;
    scene.add(frontSpot);

    const warmFill = new THREE.PointLight('#ffcc66', 14, 15);
    warmFill.position.set(-3.4, 2.2, 3.4);
    scene.add(warmFill);

    const rubyGlow = new THREE.PointLight('#ff5e8a', 8, 14);
    rubyGlow.position.set(3.4, -1.6, 2.6);
    scene.add(rubyGlow);

    const mahoganyTex = makeMahoganyWoodTexture(maxAniso);
    const mahoganyMat = new THREE.MeshPhysicalMaterial({
      map: mahoganyTex,
      roughness: 0.22,
      metalness: 0.06,
      clearcoat: 0.9,
      clearcoatRoughness: 0.12,
    });
    const brassMat = new THREE.MeshStandardMaterial({
      color: '#ecc65c',
      roughness: 0.18,
      metalness: 0.94,
    });
    const chromeMat = new THREE.MeshStandardMaterial({
      color: '#f3f4f6',
      roughness: 0.14,
      metalness: 0.96,
    });

    // 1. Mahogany Stand Posts, Base Pedestal & Crown Arch
    const postGeo = new THREE.CylinderGeometry(0.18, 0.24, 5.4, 20);
    const leftPost = new THREE.Mesh(postGeo, mahoganyMat);
    leftPost.position.set(-2.58, -0.35, -0.42);
    leftPost.castShadow = true;
    const rightPost = new THREE.Mesh(postGeo, mahoganyMat);
    rightPost.position.set(2.58, -0.35, -0.42);
    rightPost.castShadow = true;

    // Brass decorative post collars
    for (const px of [-2.58, 2.58]) {
      for (const py of [-1.6, 0.0, 1.75]) {
        const collar = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.045, 10, 22), brassMat);
        collar.rotation.x = Math.PI / 2;
        collar.position.set(px, py, -0.42);
        scene.add(collar);
      }
      const finial = new THREE.Mesh(new THREE.SphereGeometry(0.24, 18, 18), brassMat);
      finial.position.set(px, 2.42, -0.42);
      scene.add(finial);
    }

    // Top Mahogany Crossbar & Curved Crown Arch framing the wheel
    const topBar = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.34, 0.42), mahoganyMat);
    topBar.position.set(0, 2.38, -0.42);
    const crownTrim = new THREE.Mesh(new THREE.BoxGeometry(5.68, 0.07, 0.48), brassMat);
    crownTrim.position.set(0, 2.56, -0.42);

    const outerBezelRing = new THREE.Mesh(new THREE.TorusGeometry(2.26, 0.14, 16, 64), mahoganyMat);
    outerBezelRing.position.z = -0.14;
    const outerBrassRing = new THREE.Mesh(new THREE.TorusGeometry(2.38, 0.045, 12, 64), brassMat);
    outerBrassRing.position.z = -0.06;

    scene.add(leftPost, rightPost, topBar, crownTrim, outerBezelRing, outerBrassRing);

    // 2. Chasing Warm Rim Bulbs around the Illuminated Bezel
    const bulbCount = 32;
    const bulbGeo = new THREE.SphereGeometry(0.068, 12, 12);
    const bulbMats: THREE.MeshStandardMaterial[] = [];
    for (let i = 0; i < bulbCount; i++) {
      const a = (i / bulbCount) * Math.PI * 2;
      const mat = new THREE.MeshStandardMaterial({
        color: '#fff6d6',
        emissive: '#ffbe3d',
        emissiveIntensity: 1.0,
        roughness: 0.15,
      });
      bulbMats.push(mat);
      const bulb = new THREE.Mesh(bulbGeo, mat);
      bulb.position.set(Math.cos(a) * 2.26, Math.sin(a) * 2.26, 0.01);
      scene.add(bulb);
    }

    // 3. Spinning 1024x1024 Painted Big Six Prize Wheel Group
    const wheelGroup = new THREE.Group();
    const wheelTex = makeBigSixWheelTexture(maxAniso);

    const wheelBody = new THREE.Mesh(
      new THREE.CylinderGeometry(2.08, 2.08, 0.24, 64),
      [
        brassMat,
        new THREE.MeshStandardMaterial({ color: '#3b1508', roughness: 0.5 }),
        new THREE.MeshStandardMaterial({ color: '#3b1508', roughness: 0.5 }),
      ]
    );
    wheelBody.rotation.x = Math.PI / 2;
    wheelBody.receiveShadow = true;
    wheelGroup.add(wheelBody);

    const wheelFace = new THREE.Mesh(
      new THREE.CircleGeometry(2.05, 64),
      new THREE.MeshPhysicalMaterial({
        map: wheelTex,
        roughness: 0.24,
        metalness: 0.08,
        clearcoat: 0.65,
        clearcoatRoughness: 0.15,
      })
    );
    wheelFace.position.z = 0.125;
    wheelFace.receiveShadow = true;
    wheelGroup.add(wheelFace);

    // 24 Gleaming Chrome Brass Pegs around Perimeter Separating Every Segment
    const pegCount = BIG_SIX_SEGMENTS.length;
    const pegGeo = new THREE.CylinderGeometry(0.036, 0.044, 0.34, 12);
    const pegCapGeo = new THREE.SphereGeometry(0.048, 12, 12);
    for (let i = 0; i < pegCount; i++) {
      const a = (i / pegCount) * Math.PI * 2 + Math.PI / pegCount;
      const peg = new THREE.Mesh(pegGeo, chromeMat);
      peg.rotation.x = Math.PI / 2;
      peg.position.set(Math.cos(a) * 1.93, Math.sin(a) * 1.93, 0.26);
      peg.castShadow = true;

      const cap = new THREE.Mesh(pegCapGeo, brassMat);
      cap.position.set(Math.cos(a) * 1.93, Math.sin(a) * 1.93, 0.43);
      wheelGroup.add(peg, cap);
    }

    // Ornate Sculpted Brass Center Hub with Ruby Gem Cap
    const hubRing = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.52, 0.22, 32), brassMat);
    hubRing.rotation.x = Math.PI / 2;
    hubRing.position.z = 0.18;
    const hubDome = new THREE.Mesh(
      new THREE.SphereGeometry(0.28, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2),
      new THREE.MeshPhysicalMaterial({
        color: '#b91c34',
        roughness: 0.1,
        metalness: 0.15,
        clearcoat: 1.0,
      })
    );
    hubDome.rotation.x = Math.PI / 2;
    hubDome.position.z = 0.26;
    wheelGroup.add(hubRing, hubDome);

    scene.add(wheelGroup);

    // 4. Physical Stitched Leather Clapper Assembly Mounted at 12 O'Clock
    const clapperBracket = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.24, 0.44), brassMat);
    clapperBracket.position.set(0, 2.38, 0.22);
    const clapperBolt = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.48, 14), chromeMat);
    clapperBolt.rotation.x = Math.PI / 2;
    clapperBolt.position.set(0, 2.35, 0.24);
    scene.add(clapperBracket, clapperBolt);

    const clapperPivot = new THREE.Group();
    clapperPivot.position.set(0, 2.35, 0.34);

    const leatherMat = new THREE.MeshStandardMaterial({
      color: '#4a1c11',
      roughness: 0.62,
      metalness: 0.06,
    });
    const clapperStrap = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.62, 0.045), leatherMat);
    clapperStrap.position.set(0, -0.28, 0);
    clapperStrap.castShadow = true;

    const clapperTip = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.2, 4), leatherMat);
    clapperTip.rotation.z = Math.PI;
    clapperTip.rotation.y = Math.PI / 4;
    clapperTip.position.set(0, -0.66, 0);

    const clapperGoldPlate = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.16, 0.06), brassMat);
    clapperGoldPlate.position.set(0, -0.06, 0);

    clapperPivot.add(clapperStrap, clapperTip, clapperGoldPlate);
    scene.add(clapperPivot);

    let spinT = 1;
    let lastNonce = -1;
    let clapperAngle = 0;
    let clapperVel = 0;
    let lastPegBucket = 0;
    const clock = new THREE.Clock();
    let raf = 0;

    const animate = () => {
      raf = requestAnimationFrame(animate);
      const dt = Math.min(0.05, clock.getDelta());
      const t = clock.getElapsedTime();
      const { spinning: isSpin, spinNonce: nonce } = propsRef.current;

      if (nonce !== lastNonce) {
        lastNonce = nonce;
        spinT = 0;
      }

      let angularVel = 0.26;
      if (isSpin || spinT < 1) {
        spinT = Math.min(1, spinT + dt * 0.35);
        angularVel = 12.8 * Math.pow(1 - spinT, 1.55) + 0.18;
      }
      wheelGroup.rotation.z -= dt * angularVel;

      // Exact physical peg-strike impulse & damped spring flex on the leather clapper!
      const pegStep = (Math.PI * 2) / pegCount;
      const continuousPegs = (-wheelGroup.rotation.z + Math.PI / 2 - pegStep * 0.5) / pegStep;
      const currentBucket = Math.floor(continuousPegs);
      if (currentBucket !== lastPegBucket) {
        lastPegBucket = currentBucket;
        // Kick the leather clapper backward as each brass peg sweeps past 12 o'clock
        const impulse = Math.min(0.72, 0.26 + angularVel * 0.055);
        clapperAngle = Math.max(clapperAngle, impulse);
        clapperVel = -impulse * 5.2;
      }
      // Spring-damper return physics
      const stiffness = 170;
      const damping = 13;
      const acc = -stiffness * clapperAngle - damping * clapperVel;
      clapperVel += acc * dt;
      clapperAngle += clapperVel * dt;
      clapperPivot.rotation.z = THREE.MathUtils.clamp(clapperAngle, -0.22, 0.78);

      // Chasing warm incandescent Vegas marquee rim bulbs
      const chaseSpeed = isSpin || spinT < 1 ? 18 : 5;
      const chaseOffset = Math.floor(t * chaseSpeed);
      for (let i = 0; i < bulbMats.length; i++) {
        const phase = (i + chaseOffset) % 4;
        const lit = phase === 0 || phase === 1;
        bulbMats[i].emissiveIntensity = lit ? 1.85 : 0.22;
      }

      renderer.render(scene, camera);
    };
    animate();

    const onResize = () => {
      if (!host) return;
      camera.aspect = host.clientWidth / Math.max(1, host.clientHeight);
      camera.updateProjectionMatrix();
      renderer.setSize(host.clientWidth, Math.max(1, host.clientHeight));
    };
    window.addEventListener('resize', onResize);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', onResize);
      disposeScene(scene);
      renderer.dispose();
      if (renderer.domElement.parentNode === host) host.removeChild(renderer.domElement);
    };
  }, []);

  return <div ref={hostRef} className="stage-3d-viewport wheel-3d" />;
};
