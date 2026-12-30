import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import type { WinningLineResult } from '../engine/slotEngine';
import type { SlotMachineDef, SlotSymbolDef } from '../types/casino';
import {
  buildSymbolTileCache,
  makeReelDrumStripTexture,
  REEL_STRIP_SLOTS,
  stampReelStripSlots,
} from './vegasSymbolArt';

export interface SlotCabinet3DProps {
  machine: SlotMachineDef;
  targetGrid: SlotSymbolDef[][]; // [reel][row]
  spinning: boolean;
  stoppedReels: number; // 0..machine.reels
  winningLines: WinningLineResult[];
  winAmount: number;
  turbo: boolean;
  pullLeverNonce: number;
  onPullLever: () => void;
}

const DRUM_RADIUS = 1.35;

const PAYLINE_HEX_COLORS = [
  '#ffd700',
  '#ff2e93',
  '#00f5ff',
  '#38ff8c',
  '#ff8a00',
  '#c850ff',
  '#ff4d6d',
  '#66e3ff',
];

// =========================================================================
// PROCEDURAL PBR TEXTURES & STUDIO ENVIRONMENT (100% OFFLINE CANVAS)
// =========================================================================

function createCasinoEnvMap(renderer: THREE.WebGLRenderer): THREE.WebGLRenderTarget {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  // Warm 1989 Las Vegas casino chandelier ceiling -> deep mahogany floor
  const bg = ctx.createLinearGradient(0, 0, 0, 256);
  bg.addColorStop(0, '#2b1810');
  bg.addColorStop(0.28, '#4a2a14');
  bg.addColorStop(0.48, '#1a0e1a');
  bg.addColorStop(0.55, '#0e0712');
  bg.addColorStop(1, '#120806');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 256);

  // Overhead warm Vegas studio softboxes & neon reflection bands for crisp chrome gleam
  const strips: [number, number, number, number, string][] = [
    [30, 18, 170, 28, 'rgba(255, 240, 200, 0.92)'],
    [260, 14, 210, 32, 'rgba(255, 224, 150, 0.88)'],
    [70, 72, 130, 14, 'rgba(255, 60, 155, 0.65)'],
    [310, 68, 140, 14, 'rgba(0, 240, 255, 0.62)'],
    [160, 108, 220, 18, 'rgba(255, 248, 225, 0.85)'],
    [20, 148, 472, 10, 'rgba(255, 198, 90, 0.35)'],
  ];
  for (const [x, y, w, h, col] of strips) {
    ctx.fillStyle = col;
    ctx.fillRect(x, y, w, h);
  }

  const eqTex = new THREE.CanvasTexture(c);
  eqTex.mapping = THREE.EquirectangularReflectionMapping;
  eqTex.colorSpace = THREE.SRGBColorSpace;

  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const envRT = pmrem.fromEquirectangular(eqTex);
  eqTex.dispose();
  pmrem.dispose();
  return envRT;
}

function createMahoganyTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  const base = ctx.createLinearGradient(0, 0, 512, 0);
  base.addColorStop(0, '#361309');
  base.addColorStop(0.35, '#541e0e');
  base.addColorStop(0.65, '#3f1509');
  base.addColorStop(1, '#2b0e06');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle walnut/mahogany woodgrain fibers
  for (let i = 0; i < 190; i++) {
    const x = (i / 190) * 512 + Math.sin(i * 1.7) * 4;
    ctx.strokeStyle =
      i % 3 === 0 ? 'rgba(18, 5, 2, 0.32)' : 'rgba(128, 54, 24, 0.16)';
    ctx.lineWidth = 1 + (i % 4) * 0.7;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.bezierCurveTo(
      x + Math.sin(i * 0.5) * 14,
      170,
      x - Math.cos(i * 0.4) * 14,
      340,
      x + Math.sin(i * 0.9) * 8,
      512
    );
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

function createBrushedChromeTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, '#cfd8e3');
  g.addColorStop(0.3, '#f7fbff');
  g.addColorStop(0.6, '#b8c4d4');
  g.addColorStop(1, '#e8f0f8');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);

  for (let y = 0; y < 256; y += 2) {
    const alpha = 0.03 + ((y * 37) % 10) * 0.008;
    ctx.fillStyle = y % 4 === 0 ? `rgba(255,255,255,${alpha})` : `rgba(25,35,50,${alpha})`;
    ctx.fillRect(0, y, 256, 1);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

function createMarqueeGlassTexture(machine: SlotMachineDef): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 224;
  const ctx = c.getContext('2d')!;

  // Rich backlit curved marquee glass
  const bg = ctx.createLinearGradient(0, 0, 0, 224);
  bg.addColorStop(0, '#14051a');
  bg.addColorStop(0.5, machine.cabinetColor || '#5e0d2a');
  bg.addColorStop(1, '#120414');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1024, 224);

  // Warm backlit center bloom
  const glow = ctx.createRadialGradient(512, 112, 20, 512, 112, 460);
  glow.addColorStop(0, 'rgba(255, 240, 180, 0.34)');
  glow.addColorStop(0.55, 'rgba(255, 190, 70, 0.12)');
  glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 1024, 224);

  // Ornate Art-Deco neon & brass double border
  ctx.strokeStyle = machine.neonPrimary || '#ffd700';
  ctx.lineWidth = 6;
  ctx.strokeRect(14, 14, 996, 196);
  ctx.strokeStyle = '#ffe680';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(24, 24, 976, 176);

  // Era eyebrow badge
  ctx.font = '900 26px "Arial Black", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = machine.neonSecondary || '#00f5ff';
  ctx.shadowColor = machine.neonSecondary || '#00f5ff';
  ctx.shadowBlur = 12;
  ctx.fillText(`★  ${machine.era}  •  ${machine.maxLines}-LINE VEGAS DELUXE  ★`, 512, 56);

  // Main machine title in classic illuminated Vegas gold marquee lettering
  ctx.shadowColor = machine.neonPrimary || '#ff2e93';
  ctx.shadowBlur = 22;
  ctx.font = '900 72px "Arial Black", "Impact", sans-serif';
  ctx.lineWidth = 10;
  ctx.strokeStyle = '#1b040c';
  ctx.strokeText(machine.name.toUpperCase(), 512, 134, 920);

  const tg = ctx.createLinearGradient(512, 86, 512, 176);
  tg.addColorStop(0, '#ffffff');
  tg.addColorStop(0.38, '#fff29c');
  tg.addColorStop(0.7, '#ffbe0b');
  tg.addColorStop(1, '#d97b00');
  ctx.fillStyle = tg;
  ctx.fillText(machine.name.toUpperCase(), 512, 134, 920);

  // Top glossy curved-glass reflection streak
  ctx.shadowBlur = 0;
  const sheen = ctx.createLinearGradient(0, 14, 0, 88);
  sheen.addColorStop(0, 'rgba(255,255,255,0.24)');
  sheen.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(18, 18, 988, 70);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createGoldCoinTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;

  const g = ctx.createRadialGradient(50, 46, 8, 64, 64, 64);
  g.addColorStop(0, '#fff9c4');
  g.addColorStop(0.45, '#ffd038');
  g.addColorStop(0.85, '#c47f00');
  g.addColorStop(1, '#7a4700');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);

  // Ridged coin rim
  ctx.strokeStyle = '#6e3d00';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(64, 64, 56, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = '#fff5b8';
  ctx.lineWidth = 2.5;
  ctx.setLineDash([5, 5]);
  ctx.beginPath();
  ctx.arc(64, 64, 48, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Embossed "$" Vegas token emblem
  ctx.font = '900 62px "Georgia", serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#754200';
  ctx.fillText('$', 66, 68);
  ctx.fillStyle = '#fff4ad';
  ctx.fillText('$', 64, 65);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

// =========================================================================
// REEL GEOMETRY & ANGLE HELPERS
// =========================================================================

/**
 * Builds a cylindrical reel drum rotated horizontally along X so it rolls forward
 * toward the player (+Z) as rotation.x increases, with UVs remapped so a vertical
 * 512x2048 strip texture wraps seamlessly right-side-up around the circumference.
 */
function createReelDrumGeometry(drumWidth: number): THREE.CylinderGeometry {
  const geo = new THREE.CylinderGeometry(DRUM_RADIUS, DRUM_RADIUS, drumWidth, 36, 1, true);
  geo.rotateZ(-Math.PI / 2);

  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) {
    const origU = uv.getX(i);
    const origV = uv.getY(i);
    // origV runs 0..1 from left (-X) to right (+X) -> maps to canvas X (newU)
    // origU runs 0..1 downward around front face -> maps to canvas Y via newV = 1 - origU
    uv.setXY(i, origV, 1 - origU);
  }
  uv.needsUpdate = true;
  return geo;
}

/**
 * Exact drum rotation.x placing panels 0..(rows-1) symmetrically front-and-center.
 * Derivation: panel k center sits at theta_k = ((k + 0.5) / 12) * 2*PI.
 * Under rotation.x = alpha, front-facing height is y = -R * sin(theta_k + alpha).
 * - For 3 rows (panels 0, 1, 2): center panel 1 => alpha = -theta_1 = -PI/4.
 * - For 4 rows (panels 0, 1, 2, 3): center between 1 & 2 => alpha = -PI/3.
 */
function getLandingAngleForRows(rows: 3 | 4): number {
  const centerSlotOffset = rows === 4 ? 2.0 : 1.5;
  return -(centerSlotOffset / REEL_STRIP_SLOTS) * Math.PI * 2;
}

function getRowSurfacePoint(
  rowIdx: number,
  rows: 3 | 4,
  drumCenterY: number,
  drumCenterZ: number
): { y: number; z: number } {
  const stepAngle = (Math.PI * 2) / REEL_STRIP_SLOTS; // 30 degrees per panel
  const centerIndex = rows === 4 ? 1.5 : 1.0;
  const phi = (rowIdx - centerIndex) * stepAngle;
  return {
    y: drumCenterY - DRUM_RADIUS * Math.sin(phi),
    z: drumCenterZ + DRUM_RADIUS * Math.cos(phi),
  };
}

interface ReelRuntime {
  mesh: THREE.Mesh;
  canvas: HTMLCanvasElement;
  texture: THREE.CanvasTexture;
  phase: 'idle' | 'spinning' | 'slamming';
  slamTime: number;
  spinJitter: number;
  lastStampedKey: string;
}

interface CoinRuntime {
  mesh: THREE.Mesh;
  active: boolean;
  delay: number;
  age: number;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  rotVel: THREE.Vector3;
}

// =========================================================================
// MAIN 3D SLOT CABINET COMPONENT
// =========================================================================

export const SlotCabinet3D: React.FC<SlotCabinet3DProps> = ({
  machine,
  targetGrid,
  spinning,
  stoppedReels,
  winningLines,
  winAmount,
  turbo,
  pullLeverNonce,
  onPullLever,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);

  const propsRef = useRef<SlotCabinet3DProps>({
    machine,
    targetGrid,
    spinning,
    stoppedReels,
    winningLines,
    winAmount,
    turbo,
    pullLeverNonce,
    onPullLever,
  });
  propsRef.current = {
    machine,
    targetGrid,
    spinning,
    stoppedReels,
    winningLines,
    winAmount,
    turbo,
    pullLeverNonce,
    onPullLever,
  };

  useEffect(() => {
    const host = containerRef.current;
    if (!host) return;

    const currentMachine = propsRef.current.machine;
    const reelCount = currentMachine.reels;
    const rowCount = currentMachine.rows;

    // Track disposable GPU resources cleanly for leak-free unmount
    const geometries: THREE.BufferGeometry[] = [];
    const materials: THREE.Material[] = [];
    const textures: THREE.Texture[] = [];

    const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
      geometries.push(g);
      return g;
    };
    const trackMat = <T extends THREE.Material>(m: T): T => {
      materials.push(m);
      return m;
    };
    const trackTex = <T extends THREE.Texture>(t: T): T => {
      textures.push(t);
      return t;
    };

    // --- SCENE, CAMERA, RENDERER ---
    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#0c0514');

    const camera = new THREE.PerspectiveCamera(
      36,
      Math.max(1, host.clientWidth) / Math.max(1, host.clientHeight),
      0.1,
      50
    );

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(Math.max(1, host.clientWidth), Math.max(1, host.clientHeight));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    host.appendChild(renderer.domElement);

    const envRT = createCasinoEnvMap(renderer);
    scene.environment = envRT.texture;

    // --- LAYOUT DIMENSIONS ---
    const drumWidth = reelCount === 3 ? 1.3 : 0.94;
    const drumGap = reelCount === 3 ? 0.14 : 0.085;
    const drumStep = drumWidth + drumGap;
    const bankWidth = reelCount * drumWidth + (reelCount - 1) * drumGap;
    const windowHalfW = bankWidth * 0.5 + 0.16;
    const windowHalfH = rowCount === 4 ? 1.14 : 0.97;
    const drumCenterY = 0.06;
    const drumCenterZ = -0.05;
    const bezelFrontZ = drumCenterZ + DRUM_RADIUS + 0.14;

    const reelXPositions: number[] = Array.from({ length: reelCount }, (_, c) => {
      return (c - (reelCount - 1) * 0.5) * drumStep;
    });

    const outerBezelHalfW = windowHalfW + 0.34;
    const cabinetHalfW = outerBezelHalfW + 0.32;
    const marqueeBottomY = drumCenterY + windowHalfH + 0.12;
    const marqueeHeight = 0.64;
    const trayFloorY = drumCenterY - windowHalfH - 0.56;

    // Responsive camera framing so full cabinet + pull lever + coin tray always fit cleanly
    const updateCameraFraming = () => {
      const w = Math.max(1, host.clientWidth);
      const h = Math.max(1, host.clientHeight);
      const aspect = w / h;
      camera.aspect = aspect;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);

      const fovRad = (camera.fov * Math.PI) / 180;
      const tanHalfFov = Math.tan(fovRad * 0.5);
      const worldHeight = rowCount === 4 ? 4.45 : 4.15;
      const worldWidth = cabinetHalfW * 2 + 1.38; // includes right chrome pull handle clearance
      const frontRefZ = bezelFrontZ + 0.2;

      const distV = frontRefZ + (worldHeight * 0.5) / tanHalfFov;
      const distH = frontRefZ + (worldWidth * 0.5) / (tanHalfFov * aspect);
      const zDist = Math.max(distV, distH);

      camera.position.set(0.22, 0.12, zDist);
      camera.lookAt(0.22, -0.03, 0.25);
    };
    updateCameraFraming();

    // --- LIGHTING (Warm Casino Chandeliers + Backlit Reel Cavity + Neon Rim) ---
    const ambient = new THREE.AmbientLight('#fff4e0', 0.62);
    scene.add(ambient);

    const keyLight = new THREE.DirectionalLight('#fff5db', 1.65);
    keyLight.position.set(2.4, 5.2, 6.8);
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight('#d6ecff', 0.65);
    fillLight.position.set(-4.2, 2.5, 4.5);
    scene.add(fillLight);

    // Internal warm fluorescent drum backlight so silk-screened reel strips glow evenly
    const reelLightL = new THREE.PointLight('#fff9e8', 4.6, 8.5, 1.3);
    reelLightL.position.set(-bankWidth * 0.28, drumCenterY + 0.15, bezelFrontZ + 0.85);
    scene.add(reelLightL);

    const reelLightR = new THREE.PointLight('#fff9e8', 4.6, 8.5, 1.3);
    reelLightR.position.set(bankWidth * 0.28, drumCenterY + 0.15, bezelFrontZ + 0.85);
    scene.add(reelLightR);

    // Machine-themed Vegas neon accent wash
    const neonLightL = new THREE.PointLight(currentMachine.neonPrimary || '#ff2e93', 4.2, 9.0, 1.6);
    neonLightL.position.set(-cabinetHalfW - 0.8, 0.8, 2.4);
    scene.add(neonLightL);

    const neonLightR = new THREE.PointLight(currentMachine.neonSecondary || '#00f5ff', 3.8, 9.0, 1.6);
    neonLightR.position.set(cabinetHalfW + 1.0, 0.6, 2.4);
    scene.add(neonLightR);

    // --- SHARED PBR MATERIALS ---
    const mahoganyTex = trackTex(createMahoganyTexture());
    const chromeTex = trackTex(createBrushedChromeTexture());
    const marqueeTex = trackTex(createMarqueeGlassTexture(currentMachine));
    const coinTex = trackTex(createGoldCoinTexture());

    const mahoganyMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: mahoganyTex,
        color: '#8a462b',
        roughness: 0.34,
        metalness: 0.1,
      })
    );
    const chromeMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: chromeTex,
        color: '#edf3fa',
        metalness: 0.94,
        roughness: 0.15,
      })
    );
    const darkChromeMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#252a33',
        metalness: 0.82,
        roughness: 0.32,
      })
    );
    const brassMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#f2be35',
        metalness: 0.92,
        roughness: 0.22,
      })
    );
    const cavityMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#09060c',
        roughness: 0.9,
        metalness: 0.1,
      })
    );

    // --- 1. 3D CYLINDRICAL ROTATING REEL DRUMS ---
    const tileCache = buildSymbolTileCache(currentMachine.symbols);
    const drumGeo = trackGeo(createReelDrumGeometry(drumWidth));
    const hubGeo = trackGeo(new THREE.CylinderGeometry(DRUM_RADIUS * 0.985, DRUM_RADIUS * 0.985, 0.04, 32));
    hubGeo.rotateZ(-Math.PI / 2);

    const landingAngle = getLandingAngleForRows(rowCount);
    const reelsRuntime: ReelRuntime[] = [];

    const buildInitialStrip = (c: number): SlotSymbolDef[] => {
      const col = propsRef.current.targetGrid[c] ?? [];
      const strip: SlotSymbolDef[] = [];
      for (let i = 0; i < REEL_STRIP_SLOTS; i++) {
        if (i < rowCount && col[i]) {
          strip.push(col[i]);
        } else {
          strip.push(
            currentMachine.symbols[(c * 3 + i * 2) % Math.max(1, currentMachine.symbols.length)]
          );
        }
      }
      return strip;
    };

    for (let c = 0; c < reelCount; c++) {
      const initialStrip = buildInitialStrip(c);
      const tex = trackTex(makeReelDrumStripTexture(currentMachine.symbols, initialStrip));
      const drumMat = trackMat(
        new THREE.MeshStandardMaterial({
          map: tex,
          roughness: 0.28,
          metalness: 0.08,
          emissive: new THREE.Color('#fff5e0'),
          emissiveMap: tex,
          emissiveIntensity: 0.22,
        })
      );

      const drumMesh = new THREE.Mesh(drumGeo, drumMat);
      drumMesh.position.set(reelXPositions[c], drumCenterY, drumCenterZ);
      drumMesh.rotation.x = landingAngle;

      // Left & right brushed steel end-caps on each drum
      const leftCap = new THREE.Mesh(hubGeo, darkChromeMat);
      leftCap.position.x = -drumWidth * 0.5 + 0.015;
      const rightCap = new THREE.Mesh(hubGeo, darkChromeMat);
      rightCap.position.x = drumWidth * 0.5 - 0.015;
      drumMesh.add(leftCap, rightCap);

      scene.add(drumMesh);

      const initKey = (propsRef.current.targetGrid[c] ?? []).map((s) => s.id).join('|');
      reelsRuntime.push({
        mesh: drumMesh,
        canvas: tex.image as HTMLCanvasElement,
        texture: tex,
        phase: 'idle',
        slamTime: 0,
        spinJitter: 0.94 + ((c * 17) % 10) * 0.014,
        lastStampedKey: initKey,
      });
    }

    // Steel central axle running horizontally through all drums
    const axle = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.12, 0.12, bankWidth + 0.8, 16)),
      darkChromeMat
    );
    axle.rotation.z = Math.PI / 2;
    axle.position.set(0, drumCenterY, drumCenterZ);
    scene.add(axle);

    // Thin black mechanical separator blades between adjacent drums
    if (reelCount > 1) {
      const dividerGeo = trackGeo(new THREE.BoxGeometry(0.032, windowHalfH * 2.02, 0.45));
      for (let c = 0; c < reelCount - 1; c++) {
        const divX = (reelXPositions[c] + reelXPositions[c + 1]) * 0.5;
        const div = new THREE.Mesh(dividerGeo, darkChromeMat);
        div.position.set(divX, drumCenterY, bezelFrontZ - 0.24);
        scene.add(div);
      }
    }

    // Dark recessed interior backing behind drums so gaps look deep & mechanical
    const backBox = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(cabinetHalfW * 2.0, windowHalfH * 2 + 1.8, 0.25)),
      cavityMat
    );
    backBox.position.set(0, drumCenterY, drumCenterZ - DRUM_RADIUS - 0.15);
    scene.add(backBox);

    // --- 2. 1989 BALLY'S / BINION'S CHROME & MAHOGANY CABINET FRAME ---
    const frameDepth = 1.95;
    const frameMidZ = bezelFrontZ - frameDepth * 0.5;

    // Outer mahogany side cheeks
    const cheekH = windowHalfH * 2 + marqueeHeight + 1.1;
    const cheekCenterY = (marqueeBottomY + marqueeHeight + trayFloorY) * 0.5;
    const cheekGeo = trackGeo(new THREE.BoxGeometry(0.36, cheekH, frameDepth + 0.12));
    const leftCheek = new THREE.Mesh(cheekGeo, mahoganyMat);
    leftCheek.position.set(-cabinetHalfW + 0.14, cheekCenterY, frameMidZ);
    const rightCheek = new THREE.Mesh(cheekGeo, mahoganyMat);
    rightCheek.position.set(cabinetHalfW - 0.14, cheekCenterY, frameMidZ);
    scene.add(leftCheek, rightCheek);

    // Top mahogany crown cap
    const crownCap = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(cabinetHalfW * 2 + 0.16, 0.24, frameDepth + 0.2)),
      mahoganyMat
    );
    crownCap.position.set(0, marqueeBottomY + marqueeHeight + 0.12, frameMidZ + 0.04);
    scene.add(crownCap);

    // Brushed-chrome inner reel window bezel (left, right, top, bottom rails)
    const sideBezelW = outerBezelHalfW - windowHalfW;
    const sideBezelH = windowHalfH * 2 + 0.28;
    const sideBezelGeo = trackGeo(new THREE.BoxGeometry(sideBezelW, sideBezelH, 0.36));
    const leftBezel = new THREE.Mesh(sideBezelGeo, chromeMat);
    leftBezel.position.set(-(windowHalfW + sideBezelW * 0.5), drumCenterY, bezelFrontZ - 0.06);
    const rightBezel = new THREE.Mesh(sideBezelGeo, chromeMat);
    rightBezel.position.set(windowHalfW + sideBezelW * 0.5, drumCenterY, bezelFrontZ - 0.06);
    scene.add(leftBezel, rightBezel);

    // Brass pinstripe inlay bars along left & right chrome bezels
    const pinGeo = trackGeo(new THREE.BoxGeometry(0.045, sideBezelH - 0.06, 0.05));
    const leftPin = new THREE.Mesh(pinGeo, brassMat);
    leftPin.position.set(-(windowHalfW + sideBezelW * 0.5), drumCenterY, bezelFrontZ + 0.13);
    const rightPin = new THREE.Mesh(pinGeo, brassMat);
    rightPin.position.set(windowHalfW + sideBezelW * 0.5, drumCenterY, bezelFrontZ + 0.13);
    scene.add(leftPin, rightPin);

    // Top & bottom brushed-chrome horizontal window rails
    const horizRailW = outerBezelHalfW * 2;
    const topRail = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(horizRailW, 0.18, 0.42)),
      chromeMat
    );
    topRail.position.set(0, drumCenterY + windowHalfH + 0.07, bezelFrontZ - 0.04);

    const botRail = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(horizRailW, 0.22, 0.46)),
      chromeMat
    );
    botRail.position.set(0, drumCenterY - windowHalfH - 0.09, bezelFrontZ - 0.02);
    scene.add(topRail, botRail);

    // --- 3. WARM GLOWING CURVED-GLASS TOP MARQUEE & CHASING INCANDESCENT BULBS ---
    const marqueeW = outerBezelHalfW * 2 - 0.08;
    const marqueeGlass = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(marqueeW, marqueeHeight)),
      trackMat(
        new THREE.MeshStandardMaterial({
          map: marqueeTex,
          emissive: new THREE.Color('#ffffff'),
          emissiveMap: marqueeTex,
          emissiveIntensity: 0.72,
          roughness: 0.14,
          metalness: 0.1,
        })
      )
    );
    marqueeGlass.position.set(0, marqueeBottomY + marqueeHeight * 0.5, bezelFrontZ + 0.04);
    marqueeGlass.rotation.x = 0.08; // slight authentic forward Bally marquee tilt
    scene.add(marqueeGlass);

    // Chrome top brow molding above marquee
    const browBar = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(outerBezelHalfW * 2 + 0.14, 0.12, 0.34)),
      chromeMat
    );
    browBar.position.set(0, marqueeBottomY + marqueeHeight + 0.02, bezelFrontZ + 0.05);
    scene.add(browBar);

    // Chasing Incandescent Vegas Marquee Bulbs (top arch + flanking pillar bulbs)
    const bulbGeo = trackGeo(new THREE.SphereGeometry(0.054, 12, 12));
    const socketGeo = trackGeo(new THREE.CylinderGeometry(0.06, 0.065, 0.04, 12));
    socketGeo.rotateX(Math.PI / 2);

    const bulbMaterials: THREE.MeshStandardMaterial[] = [];
    const bulbCountTop = reelCount === 5 ? 13 : 11;
    for (let i = 0; i < bulbCountTop; i++) {
      const t = i / (bulbCountTop - 1);
      const bx = -outerBezelHalfW + 0.12 + t * (outerBezelHalfW * 2 - 0.24);
      const by = marqueeBottomY + marqueeHeight + 0.02 + Math.sin(t * Math.PI) * 0.04;
      const bz = bezelFrontZ + 0.22;

      const sock = new THREE.Mesh(socketGeo, brassMat);
      sock.position.set(bx, by, bz - 0.03);
      scene.add(sock);

      const bMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: '#fff4cc',
          emissive: new THREE.Color('#ffbe3b'),
          emissiveIntensity: 1.4,
          roughness: 0.18,
          metalness: 0.05,
        })
      );
      bulbMaterials.push(bMat);
      const bulb = new THREE.Mesh(bulbGeo, bMat);
      bulb.position.set(bx, by, bz);
      scene.add(bulb);
    }

    // Flanking pillar bulbs (3 on left bezel, 3 on right bezel)
    for (const side of [-1, 1]) {
      for (let k = 0; k < 3; k++) {
        const bx = side * (windowHalfW + sideBezelW * 0.5);
        const by = drumCenterY + (1 - k) * (windowHalfH * 0.64);
        const bz = bezelFrontZ + 0.16;

        const sock = new THREE.Mesh(socketGeo, brassMat);
        sock.position.set(bx, by, bz - 0.03);
        scene.add(sock);

        const bMat = trackMat(
          new THREE.MeshStandardMaterial({
            color: '#fff2d6',
            emissive: new THREE.Color(currentMachine.neonPrimary || '#ff2e93'),
            emissiveIntensity: 1.2,
            roughness: 0.18,
          })
        );
        bulbMaterials.push(bMat);
        const bulb = new THREE.Mesh(bulbGeo, bMat);
        bulb.position.set(bx, by, bz);
        scene.add(bulb);
      }
    }

    // --- 4. SUBTLE ANGLED CURVED ACRYLIC GLASS PANE OVER REELS ---
    const glassArc = rowCount === 4 ? Math.PI * 0.58 : Math.PI * 0.48;
    const glassGeo = trackGeo(
      new THREE.CylinderGeometry(
        DRUM_RADIUS + 0.14,
        DRUM_RADIUS + 0.14,
        windowHalfW * 2 - 0.04,
        24,
        1,
        true,
        -glassArc * 0.5,
        glassArc
      )
    );
    glassGeo.rotateZ(-Math.PI / 2);
    const glassMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: '#e8f6ff',
        transparent: true,
        opacity: 0.13,
        roughness: 0.05,
        metalness: 0.1,
        clearcoat: 1.0,
        clearcoatRoughness: 0.04,
        depthWrite: false,
      })
    );
    const curvedGlass = new THREE.Mesh(glassGeo, glassMat);
    curvedGlass.position.set(0, drumCenterY, drumCenterZ);
    scene.add(curvedGlass);

    // Subtle frosted-chrome horizontal center-line reference ticks on left & right glass borders
    const tickMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#ffd700',
        emissive: new THREE.Color('#ffaa00'),
        emissiveIntensity: 0.7,
        metalness: 0.8,
        roughness: 0.2,
      })
    );
    const tickGeo = trackGeo(new THREE.BoxGeometry(0.14, 0.032, 0.03));
    for (const side of [-1, 1]) {
      const tick = new THREE.Mesh(tickGeo, tickMat);
      tick.position.set(side * (windowHalfW - 0.02), drumCenterY, bezelFrontZ + 0.03);
      scene.add(tick);
    }

    // --- 5. 3D CHROME SIDE PULL HANDLE (INTERACTIVE RAYCASTER + SPRING RECOIL) ---
    const handleBaseX = cabinetHalfW + 0.02;
    const handlePivotY = drumCenterY - 0.22;
    const handlePivotZ = bezelFrontZ - 0.58;

    // Chrome slotted mounting housing bolted to right mahogany cheek
    const mountPlate = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.28, 0.32, 0.16, 20)),
      chromeMat
    );
    mountPlate.rotation.z = Math.PI / 2;
    mountPlate.position.set(handleBaseX + 0.06, handlePivotY, handlePivotZ);
    scene.add(mountPlate);

    const handlePivot = new THREE.Group();
    handlePivot.position.set(handleBaseX + 0.14, handlePivotY, handlePivotZ);
    scene.add(handlePivot);

    const pullHandleMeshes: THREE.Object3D[] = [];
    const registerHandleMesh = (m: THREE.Mesh) => {
      m.userData.isPullHandle = true;
      pullHandleMeshes.push(m);
      return m;
    };

    // Horizontal chrome shoulder axle
    const shoulder = registerHandleMesh(
      new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.085, 0.095, 0.34, 16)), chromeMat)
    );
    shoulder.rotation.z = Math.PI / 2;
    shoulder.position.set(0.15, 0, 0);
    handlePivot.add(shoulder);

    // Chrome elbow ball
    const elbow = registerHandleMesh(
      new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.115, 16, 16)), chromeMat)
    );
    elbow.position.set(0.32, 0, 0);
    handlePivot.add(elbow);

    // Tapered chrome vertical lever shaft
    const shaftLen = 1.48;
    const shaft = registerHandleMesh(
      new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.062, 0.088, shaftLen, 18)), chromeMat)
    );
    shaft.position.set(0.34, shaftLen * 0.5, 0.04);
    shaft.rotation.x = 0.06;
    handlePivot.add(shaft);

    // Brass decorative collar right beneath the ruby pull knob
    const collar = registerHandleMesh(
      new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.11, 0.08, 0.11, 18)), brassMat)
    );
    collar.position.set(0.34, shaftLen - 0.01, 0.08);
    handlePivot.add(collar);

    // Iconic glossy Ruby-Red Vegas Spherical Pull Knob
    const knobMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: '#d90429',
        emissive: new THREE.Color('#660010'),
        emissiveIntensity: 0.35,
        roughness: 0.08,
        metalness: 0.12,
        clearcoat: 1.0,
        clearcoatRoughness: 0.04,
      })
    );
    const knob = registerHandleMesh(
      new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.24, 24, 24)), knobMat)
    );
    knob.position.set(0.34, shaftLen + 0.19, 0.09);
    handlePivot.add(knob);

    // Larger invisible hit capsule around knob & shaft so tapping on mobile is effortless
    const hitProxy = registerHandleMesh(
      new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.34, 0.28, shaftLen + 0.6, 12)),
        trackMat(new THREE.MeshBasicMaterial({ visible: false }))
      )
    );
    hitProxy.position.set(0.34, shaftLen * 0.55, 0.07);
    handlePivot.add(hitProxy);

    // --- 6. GLOWING CHROME COIN HOPPER TRAY AT BOTTOM ---
    const trayW = outerBezelHalfW * 1.92;
    const trayDepth = 1.05;
    const trayFrontZ = bezelFrontZ + 0.58;
    const trayCenterZ = trayFrontZ - trayDepth * 0.5;

    // Angled brushed-chrome hopper floor basin
    const trayFloor = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(trayW, 0.09, trayDepth)),
      chromeMat
    );
    trayFloor.position.set(0, trayFloorY, trayCenterZ);
    trayFloor.rotation.x = 0.06;
    scene.add(trayFloor);

    // Curved-feel gleaming chrome front lip catching coins
    const trayLip = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(trayW + 0.06, 0.24, 0.1)),
      chromeMat
    );
    trayLip.position.set(0, trayFloorY + 0.08, trayFrontZ);
    trayLip.rotation.x = -0.22;
    scene.add(trayLip);

    // Brass accent bar along top of chrome coin tray lip
    const trayBrassTrim = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(trayW + 0.08, 0.055, 0.12)),
      brassMat
    );
    trayBrassTrim.position.set(0, trayFloorY + 0.2, trayFrontZ + 0.02);
    scene.add(trayBrassTrim);

    // Left & right chrome tray side walls
    const trayWallGeo = trackGeo(new THREE.BoxGeometry(0.1, 0.34, trayDepth));
    const trayWallL = new THREE.Mesh(trayWallGeo, chromeMat);
    trayWallL.position.set(-trayW * 0.5, trayFloorY + 0.14, trayCenterZ);
    const trayWallR = new THREE.Mesh(trayWallGeo, chromeMat);
    trayWallR.position.set(trayW * 0.5, trayFloorY + 0.14, trayCenterZ);
    scene.add(trayWallL, trayWallR);

    // Dark recessed coin chute mouth underneath lower reel rail
    const chuteMouth = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(1.15, 0.22, 0.12)),
      cavityMat
    );
    chuteMouth.position.set(0, trayFloorY + 0.33, bezelFrontZ - 0.08);
    scene.add(chuteMouth);

    const trayGlowLight = new THREE.PointLight('#ffcf54', 0, 4.5, 1.5);
    trayGlowLight.position.set(0, trayFloorY + 0.45, trayCenterZ + 0.2);
    scene.add(trayGlowLight);

    // --- 7. 3D GOLD COIN HOPPER CASCADE POOL (45 REUSABLE 3D COINS) ---
    const coinGeo = trackGeo(new THREE.CylinderGeometry(0.135, 0.135, 0.03, 18));
    const coinEdgeMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#f5b800',
        metalness: 0.94,
        roughness: 0.18,
      })
    );
    const coinFaceMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: coinTex,
        color: '#ffe885',
        metalness: 0.9,
        roughness: 0.2,
      })
    );
    const coinMats = [coinEdgeMat, coinFaceMat, coinFaceMat];

    const MAX_COINS = 45;
    const coins: CoinRuntime[] = [];
    for (let i = 0; i < MAX_COINS; i++) {
      const m = new THREE.Mesh(coinGeo, coinMats);
      m.visible = false;
      scene.add(m);
      coins.push({
        mesh: m,
        active: false,
        delay: 0,
        age: 0,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        rotVel: new THREE.Vector3(),
      });
    }

    const triggerCoinCascade = (amount: number) => {
      const count = Math.min(
        MAX_COINS,
        Math.max(25, Math.round(24 + Math.log10(Math.max(10, amount)) * 5.5))
      );
      for (let i = 0; i < MAX_COINS; i++) {
        const coin = coins[i];
        if (i >= count) {
          coin.active = false;
          coin.mesh.visible = false;
          continue;
        }
        coin.active = true;
        coin.delay = (i / count) * 0.62 + Math.random() * 0.08;
        coin.age = 0;
        coin.pos.set(
          (Math.random() - 0.5) * 0.9,
          trayFloorY + 0.34,
          bezelFrontZ - 0.05
        );
        coin.vel.set(
          (Math.random() - 0.5) * 3.1,
          1.3 + Math.random() * 2.2,
          1.45 + Math.random() * 1.4
        );
        coin.rotVel.set(
          (Math.random() - 0.5) * 20,
          (Math.random() - 0.5) * 18,
          (Math.random() - 0.5) * 22
        );
        coin.mesh.position.copy(coin.pos);
        coin.mesh.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
        coin.mesh.visible = false;
      }
    };

    const clearCoins = () => {
      for (const coin of coins) {
        coin.active = false;
        coin.mesh.visible = false;
      }
    };

    // --- 8. GLOWING 3D PAYLINE LASER BEAMS GROUP ---
    const paylineGroup = new THREE.Group();
    scene.add(paylineGroup);

    let paylineGeos: THREE.BufferGeometry[] = [];
    let paylineMats: THREE.MeshStandardMaterial[] = [];
    let lastPaylineSignature = '';

    const clearPaylines = () => {
      while (paylineGroup.children.length > 0) {
        paylineGroup.remove(paylineGroup.children[0]);
      }
      paylineGeos.forEach((g) => g.dispose());
      paylineMats.forEach((m) => m.dispose());
      paylineGeos = [];
      paylineMats = [];
    };

    const rebuildPaylines = (lines: WinningLineResult[]) => {
      clearPaylines();
      if (lines.length === 0) return;

      const shownLines = lines.slice(0, 8);
      const nodeGeo = new THREE.SphereGeometry(0.056, 12, 12);
      paylineGeos.push(nodeGeo);
      const upVec = new THREE.Vector3(0, 1, 0);

      shownLines.forEach((line, idx) => {
        const hex = PAYLINE_HEX_COLORS[idx % PAYLINE_HEX_COLORS.length];
        const beamMat = new THREE.MeshStandardMaterial({
          color: hex,
          emissive: new THREE.Color(hex),
          emissiveIntensity: 2.2,
          roughness: 0.15,
          metalness: 0.1,
        });
        paylineMats.push(beamMat);

        const zLayerOffset = 0.065 + idx * 0.006;
        const pts: THREE.Vector3[] = [];
        const maxReel = Math.min(reelCount, line.path.length);

        for (let c = 0; c < maxReel; c++) {
          const rowIdx = Math.max(0, Math.min(rowCount - 1, line.path[c]));
          const surf = getRowSurfacePoint(rowIdx, rowCount, drumCenterY, drumCenterZ);
          pts.push(new THREE.Vector3(reelXPositions[c], surf.y, surf.z + zLayerOffset));
        }

        // Extend laser leads slightly to left & right bezel edges for authentic Vegas look
        if (pts.length >= 2) {
          const leftPt = new THREE.Vector3(-windowHalfW + 0.04, pts[0].y, pts[0].z);
          const rightPt = new THREE.Vector3(
            windowHalfW - 0.04,
            pts[pts.length - 1].y,
            pts[pts.length - 1].z
          );
          const fullPts = [leftPt, ...pts, rightPt];

          for (let i = 0; i < fullPts.length - 1; i++) {
            const a = fullPts[i];
            const b = fullPts[i + 1];
            const diff = new THREE.Vector3().subVectors(b, a);
            const len = diff.length();
            if (len < 0.001) continue;

            const segGeo = new THREE.CylinderGeometry(0.022, 0.022, len, 8);
            paylineGeos.push(segGeo);
            const seg = new THREE.Mesh(segGeo, beamMat);
            seg.position.copy(a).addScaledVector(diff, 0.5);
            seg.quaternion.setFromUnitVectors(upVec, diff.clone().normalize());
            paylineGroup.add(seg);
          }

          // Glowing jewel nodes on the matching symbols along the winning line
          const winCount = Math.min(pts.length, line.count);
          for (let c = 0; c < winCount; c++) {
            const node = new THREE.Mesh(nodeGeo, beamMat);
            node.position.copy(pts[c]);
            paylineGroup.add(node);
          }
        }
      });
    };

    // --- RAYCASTER INTERACTION FOR CLICKING/TAPPING THE 3D CHROME PULL HANDLE ---
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    let isHoveringHandle = false;

    const hitTestHandle = (clientX: number, clientY: number): boolean => {
      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return false;
      pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(pullHandleMeshes, false);
      return hits.length > 0;
    };

    const onPointerMove = (ev: PointerEvent) => {
      const hit = hitTestHandle(ev.clientX, ev.clientY);
      if (hit !== isHoveringHandle) {
        isHoveringHandle = hit;
        renderer.domElement.style.cursor = hit ? 'pointer' : 'default';
      }
    };

    const onPointerDown = (ev: PointerEvent) => {
      if (hitTestHandle(ev.clientX, ev.clientY)) {
        ev.preventDefault();
        propsRef.current.onPullLever();
      }
    };

    const onPointerLeave = () => {
      isHoveringHandle = false;
      renderer.domElement.style.cursor = 'default';
    };

    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerleave', onPointerLeave);

    // ResizeObserver for crisp responsive sizing
    const resizeObserver = new ResizeObserver(() => {
      updateCameraFraming();
    });
    resizeObserver.observe(host);

    // --- ANIMATION LOOP STATE ---
    let lastPullNonce = propsRef.current.pullLeverNonce;
    let leverAnimTime = -1;
    let prevWasSpinning = propsRef.current.spinning;
    let prevWinAmount = propsRef.current.winAmount;
    let winFlashTimer = 0;

    let rafId = 0;
    let lastTimestamp = performance.now();
    let elapsed = 0;

    const animate = (now: number) => {
      rafId = window.requestAnimationFrame(animate);
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTimestamp) / 1000));
      lastTimestamp = now;
      elapsed += dt;

      const cur = propsRef.current;

      // 1. Detect Pull Lever Trigger
      if (cur.pullLeverNonce !== lastPullNonce) {
        lastPullNonce = cur.pullLeverNonce;
        leverAnimTime = 0;
      }

      if (leverAnimTime >= 0) {
        leverAnimTime += dt;
        if (leverAnimTime < 0.16) {
          // Crisp downward pull toward player
          const p = leverAnimTime / 0.16;
          const eased = 1 - Math.pow(1 - p, 3);
          handlePivot.rotation.x = eased * 1.18;
        } else if (leverAnimTime < 0.56) {
          // Mechanical spring recoil back upright
          const t = leverAnimTime - 0.16;
          const recoil = Math.exp(-9.5 * t) * Math.cos(15.5 * t);
          handlePivot.rotation.x = 1.18 * recoil;
        } else {
          handlePivot.rotation.x = 0;
          leverAnimTime = -1;
        }
      }

      // Subtle hover highlight on ruby pull knob
      knobMat.emissiveIntensity = isHoveringHandle ? 0.95 : 0.35;

      // 2. Detect Spin Start / Win Transition for Coin Cascade & Paylines
      if (cur.spinning && !prevWasSpinning) {
        clearCoins();
        winFlashTimer = 0;
      }

      const justFinishedWinning =
        !cur.spinning &&
        cur.winAmount > 0 &&
        (prevWasSpinning || cur.winAmount !== prevWinAmount);

      if (justFinishedWinning) {
        triggerCoinCascade(cur.winAmount);
        winFlashTimer = 4.6;
      }

      prevWasSpinning = cur.spinning;
      prevWinAmount = cur.winAmount;

      if (winFlashTimer > 0) {
        winFlashTimer = Math.max(0, winFlashTimer - dt);
      }

      // 3. Update 3D Cylindrical Reel Drums (Fast Spin -> Exact Target Slam + Bounce!)
      const spinSpeed = cur.turbo ? 24.0 : 17.0;
      for (let c = 0; c < reelsRuntime.length; c++) {
        const rr = reelsRuntime[c];
        const colSymbols = cur.targetGrid[c] ?? [];
        const colKey = colSymbols.map((s) => s.id).join('|');
        const shouldSpin = cur.spinning && c >= cur.stoppedReels;

        if (shouldSpin) {
          rr.phase = 'spinning';
          rr.mesh.rotation.x += dt * spinSpeed * rr.spinJitter;
          // Slight tactile mechanical vibration while roaring at full RPM
          rr.mesh.position.y = drumCenterY + Math.sin(elapsed * 55 + c * 2.1) * 0.004;
        } else {
          rr.mesh.position.y = drumCenterY;

          if (rr.phase === 'spinning') {
            // Stamp exact targetGrid[c] onto slots 0..(rows-1) right as mechanical brake engages!
            if (colSymbols.length > 0) {
              stampReelStripSlots(rr.canvas, colSymbols, 0, tileCache);
              rr.texture.needsUpdate = true;
              rr.lastStampedKey = colKey;
            }
            rr.phase = 'slamming';
            rr.slamTime = 0;
          } else if (rr.phase === 'idle' && colSymbols.length > 0 && colKey !== rr.lastStampedKey) {
            stampReelStripSlots(rr.canvas, colSymbols, 0, tileCache);
            rr.texture.needsUpdate = true;
            rr.lastStampedKey = colKey;
          }

          if (rr.phase === 'slamming') {
            rr.slamTime += dt;
            const t = rr.slamTime;
            if (t >= 0.36) {
              rr.phase = 'idle';
              rr.mesh.rotation.x = landingAngle;
            } else {
              // Authentic Bally mechanical stepper overshoot & spring detent lock
              const zeta = 0.48;
              const omega = 24.0;
              const wd = omega * Math.sqrt(1 - zeta * zeta);
              const A = -0.48;
              const B = (9.5 + zeta * omega * A) / wd;
              const offset =
                Math.exp(-zeta * omega * t) * (A * Math.cos(wd * t) + B * Math.sin(wd * t));
              rr.mesh.rotation.x = landingAngle + offset;
            }
          } else {
            rr.mesh.rotation.x = landingAngle;
          }
        }
      }

      // 4. Update Glowing 3D Payline Laser Beams
      const activePaylines = !cur.spinning ? cur.winningLines : [];
      const sig = activePaylines
        .slice(0, 8)
        .map((w) => `${w.lineIndex}:${w.count}:${w.path.join(',')}`)
        .join(';');
      if (sig !== lastPaylineSignature) {
        lastPaylineSignature = sig;
        rebuildPaylines(activePaylines);
      }

      if (paylineMats.length > 0) {
        const pulse = 1.65 + Math.sin(elapsed * 10.5) * 0.85;
        paylineMats.forEach((m, idx) => {
          const phaseBoost = Math.sin(elapsed * 7.5 - idx * 0.9) > 0.25 ? 0.8 : 0;
          m.emissiveIntensity = pulse + phaseBoost;
        });
      }

      // 5. Chasing Incandescent Marquee Bulbs
      const isWinGlow = !cur.spinning && (cur.winAmount > 0 || cur.winningLines.length > 0);
      const chaseSpeed = isWinGlow ? 16.0 : cur.spinning ? (cur.turbo ? 14.0 : 10.5) : 3.4;
      const chasePhase = Math.floor(elapsed * chaseSpeed) % 3;

      for (let i = 0; i < bulbMaterials.length; i++) {
        const bm = bulbMaterials[i];
        const isLit = i % 3 === chasePhase || (isWinGlow && Math.floor(elapsed * 12) % 2 === 0);
        bm.emissiveIntensity = isLit ? (isWinGlow ? 2.6 : 1.95) : 0.28;
      }

      // 6. Simulate 3D Gold Coin Hopper Cascade
      let anyCoinActive = false;
      const trayHalfW = trayW * 0.45;
      const coinSettleY = trayFloorY + 0.085;

      for (let i = 0; i < coins.length; i++) {
        const coin = coins[i];
        if (!coin.active) continue;

        if (coin.delay > 0) {
          coin.delay -= dt;
          anyCoinActive = true;
          continue;
        }

        coin.mesh.visible = true;
        coin.age += dt;
        anyCoinActive = true;

        if (coin.age > 4.8) {
          coin.active = false;
          coin.mesh.visible = false;
          continue;
        }

        // Gravity & integration
        coin.vel.y -= 15.2 * dt;
        coin.pos.addScaledVector(coin.vel, dt);

        // Bounce inside the angled chrome coin tray
        if (coin.pos.y < coinSettleY) {
          coin.pos.y = coinSettleY;
          if (Math.abs(coin.vel.y) > 0.55) {
            coin.vel.y = -coin.vel.y * 0.4;
            coin.vel.x *= 0.78;
            coin.vel.z *= 0.75;
            coin.rotVel.multiplyScalar(0.76);
          } else {
            coin.vel.y = 0;
            coin.vel.x *= 0.84;
            coin.vel.z *= 0.84;
            coin.rotVel.multiplyScalar(0.82);
          }
        }

        // Contain coins cleanly inside chrome hopper tray walls & front lip
        if (coin.pos.x < -trayHalfW) {
          coin.pos.x = -trayHalfW;
          coin.vel.x = Math.abs(coin.vel.x) * 0.45;
        } else if (coin.pos.x > trayHalfW) {
          coin.pos.x = trayHalfW;
          coin.vel.x = -Math.abs(coin.vel.x) * 0.45;
        }
        if (coin.pos.z > trayFrontZ - 0.14) {
          coin.pos.z = trayFrontZ - 0.14;
          coin.vel.z = -Math.abs(coin.vel.z) * 0.35;
        }

        coin.mesh.position.copy(coin.pos);
        coin.mesh.rotation.x += coin.rotVel.x * dt;
        coin.mesh.rotation.y += coin.rotVel.y * dt;
        coin.mesh.rotation.z += coin.rotVel.z * dt;
      }

      trayGlowLight.intensity = anyCoinActive
        ? 3.8 + Math.sin(elapsed * 14) * 1.1
        : winFlashTimer > 0
        ? 2.0
        : 0.45;

      renderer.render(scene, camera);
    };

    rafId = window.requestAnimationFrame(animate);

    // --- CLEANUP & FULL WEBGL DISPOSAL ---
    return () => {
      window.cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerleave', onPointerLeave);

      clearPaylines();
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
      envRT.dispose();

      renderer.dispose();
      if (renderer.domElement.parentNode === host) {
        host.removeChild(renderer.domElement);
      }
    };
  }, [machine.id]);

  return (
    <div
      ref={containerRef}
      style={{
        width: '100%',
        height: 'clamp(290px, 38vh, 340px)',
        position: 'relative',
        borderRadius: '14px',
        overflow: 'hidden',
        border: '2px solid rgba(255, 215, 0, 0.42)',
        boxShadow:
          'inset 0 0 28px rgba(0, 0, 0, 0.78), 0 10px 30px rgba(0, 0, 0, 0.65), 0 0 22px rgba(255, 190, 40, 0.16)',
        background: 'radial-gradient(circle at 50% 35%, #200d2e 0%, #090410 100%)',
        touchAction: 'manipulation',
        userSelect: 'none',
      }}
      aria-label={`${machine.name} 3D Mechanical Slot Machine Cabinet`}
    />
  );
};

export default SlotCabinet3D;
