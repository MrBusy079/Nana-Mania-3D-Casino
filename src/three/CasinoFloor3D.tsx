import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { SLOT_MACHINES, TABLE_GAMES } from '../data/casinoData';
import type { CharacterConfig, SlotMachineDef, TableGameDef } from '../types/casino';
import { animateCharacterRig, buildCharacterRig, type CharacterRig } from './buildCharacterMesh';

export interface FloorInteractTarget {
  kind: 'slot' | 'table';
  id: string;
  name: string;
  subtitle: string;
  unlockLevel: number;
  vipOnly?: boolean;
  seatPos: THREE.Vector3;
  lookTarget: THREE.Vector3;
}

interface CasinoFloor3DProps {
  character: CharacterConfig;
  playerLevel: number;
  hasVipPass: boolean;
  floorSpinCam: boolean;
  celebrateBurst: number;
  seatedTargetId: string | null;
  walkToTargetId: string | null;
  onWalkComplete: (target: FloorInteractTarget) => void;
  onSelectTarget: (target: FloorInteractTarget) => void;
  onNearbyChange: (target: FloorInteractTarget | null) => void;
}

function makeCarpetTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#1b0830';
  ctx.fillRect(0, 0, 512, 512);

  // Retro 1980s Vegas carpet diamonds & neon starbursts
  ctx.strokeStyle = '#4f147a';
  ctx.lineWidth = 4;
  for (let y = 0; y < 512; y += 64) {
    for (let x = 0; x < 512; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x + 32, y + 4);
      ctx.lineTo(x + 60, y + 32);
      ctx.lineTo(x + 32, y + 60);
      ctx.lineTo(x + 4, y + 32);
      ctx.closePath();
      ctx.stroke();

      // Gold & cyan retro flecks
      ctx.fillStyle = (x + y) % 128 === 0 ? '#ff2e93' : '#00e5ff';
      ctx.globalAlpha = 0.22;
      ctx.beginPath();
      ctx.arc(x + 32, y + 32, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffd700';
      ctx.globalAlpha = 0.28;
      ctx.fillRect(x + 12, y + 12, 5, 5);
      ctx.globalAlpha = 1;
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(9, 9);
  return tex;
}

function makeMarqueeTexture(title: string, subtitle: string, primary: string, secondary: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 192;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 512, 192);
  grad.addColorStop(0, '#140529');
  grad.addColorStop(0.5, '#2b0947');
  grad.addColorStop(1, '#120424');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 192);

  ctx.strokeStyle = primary;
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, 496, 176);

  ctx.strokeStyle = secondary;
  ctx.lineWidth = 3;
  ctx.strokeRect(18, 18, 476, 156);

  ctx.fillStyle = secondary;
  ctx.font = '900 44px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.shadowColor = primary;
  ctx.shadowBlur = 16;
  ctx.fillText(title, 256, 86);

  ctx.shadowBlur = 8;
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 24px system-ui, -apple-system, sans-serif';
  ctx.fillText(subtitle, 256, 142);

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

function makeReelScreenTexture(machine: SlotMachineDef): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 192;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#090314';
  ctx.fillRect(0, 0, 256, 192);

  // Header strip
  ctx.fillStyle = machine.neonPrimary;
  ctx.fillRect(0, 0, 256, 36);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 18px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${machine.maxLines} LINE${machine.maxLines > 1 ? 'S' : ''} • ${machine.era}`, 128, 24);

  // Draw glowing mini reel symbols
  const cols = machine.reels;
  const cellW = 232 / cols;
  for (let c = 0; c < cols; c++) {
    ctx.fillStyle = '#190b30';
    ctx.fillRect(12 + c * cellW + 2, 46, cellW - 4, 134);
    for (let r = 0; r < 3; r++) {
      const sym = machine.symbols[(c * 3 + r) % machine.symbols.length];
      ctx.font = '28px system-ui, sans-serif';
      ctx.fillText(sym.glyph, 12 + c * cellW + cellW / 2, 82 + r * 42);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  return tex;
}

function buildSlotCabinet(machine: SlotMachineDef): THREE.Group {
  const group = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({
    color: machine.cabinetColor,
    roughness: 0.35,
    metalness: 0.45,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: '#ffd700',
    roughness: 0.2,
    metalness: 0.85,
  });
  const neonMat = new THREE.MeshStandardMaterial({
    color: machine.neonPrimary,
    emissive: machine.neonPrimary,
    emissiveIntensity: 0.9,
  });

  // Base pedestal
  const base = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.0, 1.15), bodyMat);
  base.position.y = 0.5;
  base.castShadow = true;
  base.receiveShadow = true;
  group.add(base);

  // Upper cabinet
  const upper = new THREE.Mesh(new THREE.BoxGeometry(1.44, 1.35, 0.95), bodyMat);
  upper.position.set(0, 1.65, -0.08);
  upper.castShadow = true;
  group.add(upper);

  // Glowing Screen
  const screenMat = new THREE.MeshBasicMaterial({ map: makeReelScreenTexture(machine) });
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(1.22, 0.92), screenMat);
  screen.position.set(0, 1.68, 0.405);
  group.add(screen);

  // Top marquee topper
  const topTex = makeMarqueeTexture(
    machine.name.slice(0, 16).toUpperCase(),
    `${machine.maxLines} LINES • BONUS BOARD`,
    machine.neonPrimary,
    machine.neonSecondary
  );
  const topper = new THREE.Mesh(
    new THREE.BoxGeometry(1.52, 0.56, 0.55),
    [bodyMat, bodyMat, bodyMat, bodyMat, new THREE.MeshBasicMaterial({ map: topTex }), bodyMat]
  );
  topper.position.set(0, 2.58, -0.04);
  group.add(topper);

  // Neon side light tubes
  const leftTube = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 2.25, 8), neonMat);
  leftTube.position.set(-0.74, 1.25, 0.44);
  const rightTube = leftTube.clone();
  rightTube.position.x = 0.74;
  group.add(leftTube, rightTube);

  // Classic pull lever arm on right side!
  const armBase = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.14, 10), trimMat);
  armBase.rotation.z = Math.PI / 2;
  armBase.position.set(0.79, 1.32, 0.05);
  const armShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.65, 8), trimMat);
  armShaft.position.set(0.86, 1.62, 0.08);
  armShaft.rotation.x = 0.15;
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.095, 12, 12), neonMat);
  knob.position.set(0.86, 1.96, 0.13);
  group.add(armBase, armShaft, knob);

  // Glowing button deck
  const deck = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.12, 0.36), trimMat);
  deck.position.set(0, 1.04, 0.56);
  group.add(deck);

  // Cushioned casino stool in front (so character can sit!)
  const stoolLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.28, 0.68, 12), trimMat);
  stoolLeg.position.set(0, 0.34, 1.48);
  const cushion = new THREE.Mesh(
    new THREE.CylinderGeometry(0.36, 0.34, 0.14, 16),
    new THREE.MeshStandardMaterial({ color: '#991144', roughness: 0.55 })
  );
  cushion.position.set(0, 0.72, 1.48);
  group.add(stoolLeg, cushion);

  return group;
}

function buildTableMesh(table: TableGameDef): { group: THREE.Group; spinPart?: THREE.Object3D } {
  const group = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ color: '#3b1c0e', roughness: 0.4, metalness: 0.2 });
  const feltMat = new THREE.MeshStandardMaterial({ color: table.feltColor, roughness: 0.85 });
  const brassMat = new THREE.MeshStandardMaterial({ color: '#ffd700', roughness: 0.2, metalness: 0.85 });
  const neonMat = new THREE.MeshStandardMaterial({
    color: table.accentColor,
    emissive: table.accentColor,
    emissiveIntensity: 0.85,
  });

  let spinPart: THREE.Object3D | undefined;

  if (table.type === 'moneywheel') {
    // Giant upright Big Six Money Wheel!
    const stand = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.9, 1.3), woodMat);
    stand.position.y = 0.45;
    group.add(stand);

    const postL = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.8, 10), brassMat);
    postL.position.set(-1.05, 1.85, 0);
    const postR = postL.clone();
    postR.position.x = 1.05;
    group.add(postL, postR);

    const wheelGroup = new THREE.Group();
    wheelGroup.position.set(0, 2.25, 0.12);
    const wheelDisc = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, 0.16, 24), brassMat);
    wheelDisc.rotation.x = Math.PI / 2;
    wheelGroup.add(wheelDisc);

    const wedgeColors = ['#ff2e88', '#00f5ff', '#ffd700', '#35ff88', '#b545ff', '#ff7b00'];
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const spoke = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, 0.95, 0.2),
        new THREE.MeshStandardMaterial({
          color: wedgeColors[i % wedgeColors.length],
          emissive: wedgeColors[i % wedgeColors.length],
          emissiveIntensity: 0.35,
        })
      );
      spoke.position.set(Math.cos(a) * 0.55, Math.sin(a) * 0.55, 0.02);
      spoke.rotation.z = a - Math.PI / 2;
      wheelGroup.add(spoke);
    }
    group.add(wheelGroup);
    spinPart = wheelGroup;
  } else {
    // Classic Vegas table base + padded rim + felt surface
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.35, 0.85, 16), woodMat);
    ped.position.y = 0.425;
    ped.castShadow = true;
    group.add(ped);

    const topW = table.type === 'craps' ? 3.8 : 3.2;
    const topD = table.type === 'craps' ? 2.1 : 1.95;
    const rim = new THREE.Mesh(new THREE.BoxGeometry(topW + 0.22, 0.22, topD + 0.22), woodMat);
    rim.position.y = 0.92;
    rim.castShadow = true;
    group.add(rim);

    const felt = new THREE.Mesh(new THREE.BoxGeometry(topW, 0.08, topD), feltMat);
    felt.position.y = 1.02;
    felt.receiveShadow = true;
    group.add(felt);

    // Neon trim edge
    const edge = new THREE.Mesh(new THREE.BoxGeometry(topW + 0.28, 0.05, topD + 0.28), neonMat);
    edge.position.y = 0.83;
    group.add(edge);

    if (table.type === 'roulette') {
      const wheel = new THREE.Group();
      wheel.position.set(-0.95, 1.12, 0);
      const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.62, 0.16, 24), woodMat);
      const rotor = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.18, 18), brassMat);
      const turret = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.26, 8), brassMat);
      turret.position.y = 0.18;
      wheel.add(bowl, rotor, turret);
      group.add(wheel);
      spinPart = wheel;
    }

    if (table.type === 'videopoker') {
      // Bar-top glowing poker CRT monitor
      const crt = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.72, 0.55), woodMat);
      crt.position.set(0, 1.38, -0.3);
      crt.rotation.x = -0.35;
      const crtScreen = new THREE.Mesh(
        new THREE.PlaneGeometry(1.18, 0.55),
        new THREE.MeshBasicMaterial({
          map: makeMarqueeTexture('VIDEO POKER', 'ROYAL FLUSH 800x', '#00f5ff', '#ffd700'),
        })
      );
      crtScreen.position.set(0, 1.42, -0.01);
      crtScreen.rotation.x = -0.35;
      group.add(crt, crtScreen);
    }

    // Dealer chip rack + cards
    const rack = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.1, 0.26), brassMat);
    rack.position.set(0, 1.1, -0.68);
    group.add(rack);
  }

  // Overhead floating neon table sign
  const signTex = makeMarqueeTexture(
    table.name.toUpperCase(),
    `${table.era} • MIN $${table.minBet}`,
    table.accentColor,
    '#ffd700'
  );
  const sign = new THREE.Mesh(
    new THREE.PlaneGeometry(2.7, 0.95),
    new THREE.MeshBasicMaterial({ map: signTex, side: THREE.DoubleSide })
  );
  sign.position.set(0, 3.05, 0);
  group.add(sign);

  // Player chair/stool at front of table
  const stoolLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.28, 0.68, 12), brassMat);
  stoolLeg.position.set(0, 0.34, 1.85);
  const cushion = new THREE.Mesh(
    new THREE.CylinderGeometry(0.38, 0.35, 0.15, 16),
    new THREE.MeshStandardMaterial({ color: '#1b1033', roughness: 0.5 })
  );
  cushion.position.set(0, 0.72, 1.85);
  group.add(stoolLeg, cushion);

  return { group, spinPart };
}

export const CasinoFloor3D: React.FC<CasinoFloor3DProps> = ({
  character,
  floorSpinCam,
  celebrateBurst,
  seatedTargetId,
  walkToTargetId,
  onWalkComplete,
  onSelectTarget,
  onNearbyChange,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const joystickRef = useRef({ dx: 0, dy: 0 });
  const [joyKnob, setJoyKnob] = useState({ x: 0, y: 0 });
  const joyActiveRef = useRef<number | null>(null);
  const joyOriginRef = useRef({ x: 0, y: 0 });

  const propsRef = useRef({
    character,
    floorSpinCam,
    celebrateBurst,
    seatedTargetId,
    walkToTargetId,
    onWalkComplete,
    onSelectTarget,
    onNearbyChange,
  });
  propsRef.current = {
    character,
    floorSpinCam,
    celebrateBurst,
    seatedTargetId,
    walkToTargetId,
    onWalkComplete,
    onSelectTarget,
    onNearbyChange,
  };

  // Keep player rig reference so character customization updates live without rebuilding the scene!
  const playerContainerRef = useRef<THREE.Group | null>(null);
  const playerRigRef = useRef<CharacterRig | null>(null);
  const burstTimerRef = useRef(0);

  useEffect(() => {
    if (celebrateBurst > 0) {
      burstTimerRef.current = 4.5;
    }
  }, [celebrateBurst]);

  // Live update 3D player avatar whenever character customization changes
  useEffect(() => {
    const parent = playerContainerRef.current;
    if (!parent) return;
    if (playerRigRef.current) {
      parent.remove(playerRigRef.current.root);
    }
    const nextRig = buildCharacterRig(character);
    parent.add(nextRig.root);
    playerRigRef.current = nextRig;
  }, [character]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#0c041a');
    scene.fog = new THREE.FogExp2('#0c041a', 0.017);

    const camera = new THREE.PerspectiveCamera(
      54,
      container.clientWidth / Math.max(1, container.clientHeight),
      0.1,
      140
    );

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    container.appendChild(renderer.domElement);

    // Rich 1980s/90s Vegas Neon Lighting
    const ambient = new THREE.AmbientLight('#c299ff', 0.85);
    scene.add(ambient);

    const hemi = new THREE.HemisphereLight('#ff99df', '#220b3d', 0.7);
    scene.add(hemi);

    const centerLight = new THREE.PointLight('#ffd766', 42, 34, 1.3);
    centerLight.position.set(0, 8.5, 0);
    centerLight.castShadow = true;
    centerLight.shadow.mapSize.set(1024, 1024);
    scene.add(centerLight);

    const pinkLight = new THREE.PointLight('#ff2e93', 32, 32, 1.4);
    pinkLight.position.set(-12, 6, -4);
    scene.add(pinkLight);

    const cyanLight = new THREE.PointLight('#00f5ff', 32, 32, 1.4);
    cyanLight.position.set(12, 6, 4);
    scene.add(cyanLight);

    const vipLight = new THREE.PointLight('#ffbe33', 28, 24, 1.3);
    vipLight.position.set(0, 6.5, -14);
    scene.add(vipLight);

    // Carpeted Casino Floor (Circular-Octagonal Grand Hall)
    const carpetTex = makeCarpetTexture();
    const floorMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(24, 24, 0.2, 48),
      new THREE.MeshStandardMaterial({ map: carpetTex, roughness: 0.85 })
    );
    floorMesh.position.y = -0.1;
    floorMesh.receiveShadow = true;
    floorMesh.name = 'casino_floor';
    scene.add(floorMesh);

    // Glowing floor neon ring pathways
    const makeFloorRing = (r: number, color: string) => {
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(r, r + 0.16, 64),
        new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.015;
      scene.add(ring);
    };
    makeFloorRing(4.8, '#ffd700');
    makeFloorRing(11.5, '#ff2e93');
    makeFloorRing(18.5, '#00f5ff');

    // Outer Retro Casino Walls & Glowing Pillars
    const wallMat = new THREE.MeshStandardMaterial({ color: '#17072b', roughness: 0.7 });
    const brassMat = new THREE.MeshStandardMaterial({ color: '#ffd700', roughness: 0.2, metalness: 0.9 });
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const px = Math.cos(a) * 21.5;
      const pz = Math.sin(a) * 21.5;
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.55, 9.5, 12), wallMat);
      pillar.position.set(px, 4.75, pz);
      scene.add(pillar);

      const neonStrip = new THREE.Mesh(
        new THREE.CylinderGeometry(0.49, 0.49, 0.24, 12),
        new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? '#ff2e93' : '#00f5ff' })
      );
      neonStrip.position.set(px, 2.2, pz);
      scene.add(neonStrip);
      const neonStrip2 = neonStrip.clone();
      neonStrip2.position.y = 6.5;
      scene.add(neonStrip2);
    }

    // Overhead Giant NANA MANIA 1980s Neon Marquee & Spinning Crown Chandelier
    const chandelier = new THREE.Group();
    chandelier.position.set(0, 7.6, 0);
    const bigRing = new THREE.Mesh(new THREE.TorusGeometry(3.5, 0.14, 12, 48), brassMat);
    bigRing.rotation.x = Math.PI / 2;
    chandelier.add(bigRing);

    const marqueeTex = makeMarqueeTexture(
      '★ NANA MANIA ★',
      '80s & 90s VEGAS • 3:00 AM DRAWINGS',
      '#ff2e93',
      '#ffd700'
    );
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const panel = new THREE.Mesh(
        new THREE.PlaneGeometry(5.6, 1.85),
        new THREE.MeshBasicMaterial({ map: marqueeTex, side: THREE.DoubleSide })
      );
      panel.position.set(Math.sin(a) * 3.55, 0.2, Math.cos(a) * 3.55);
      panel.rotation.y = a;
      chandelier.add(panel);
    }
    scene.add(chandelier);

    // VIP High-Limit Velvet Lounge Backdrop & Stanchions (North side z = -14.5)
    const vipRug = new THREE.Mesh(
      new THREE.PlaneGeometry(11, 6.2),
      new THREE.MeshStandardMaterial({ color: '#4d0823', roughness: 0.9 })
    );
    vipRug.rotation.x = -Math.PI / 2;
    vipRug.position.set(0, 0.02, -14.5);
    scene.add(vipRug);

    const vipSignTex = makeMarqueeTexture(
      '👑 VIP HIGH-LIMIT LOUNGE',
      'STARDUST 75 • VELVET BACCARAT',
      '#ffd700',
      '#ff2e93'
    );
    const vipSign = new THREE.Mesh(
      new THREE.PlaneGeometry(6.8, 1.9),
      new THREE.MeshBasicMaterial({ map: vipSignTex, side: THREE.DoubleSide })
    );
    vipSign.position.set(0, 4.6, -17.6);
    scene.add(vipSign);

    // Neon 80s Palm Trees (4 corners)
    const palmSpots: [number, number][] = [
      [-15, -12],
      [15, -12],
      [-15, 12],
      [15, 12],
    ];
    palmSpots.forEach(([x, z]) => {
      const trunk = new THREE.Mesh(
        new THREE.CylinderGeometry(0.16, 0.26, 4.8, 8),
        new THREE.MeshStandardMaterial({ color: '#472814', roughness: 0.8 })
      );
      trunk.position.set(x, 2.4, z);
      scene.add(trunk);
      const frondMat = new THREE.MeshStandardMaterial({
        color: '#00ff9d',
        emissive: '#00cc7a',
        emissiveIntensity: 0.45,
      });
      for (let f = 0; f < 6; f++) {
        const a = (f / 6) * Math.PI * 2;
        const frond = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.08, 0.42), frondMat);
        frond.position.set(x + Math.cos(a) * 0.8, 4.85, z + Math.sin(a) * 0.8);
        frond.rotation.y = -a;
        frond.rotation.z = -0.35;
        scene.add(frond);
      }
    });

    // Motorized Spinning Central Slot Carousel Platform!
    const carouselGroup = new THREE.Group();
    const turntable = new THREE.Mesh(
      new THREE.CylinderGeometry(4.6, 4.8, 0.24, 40),
      new THREE.MeshStandardMaterial({ color: '#2b0d47', roughness: 0.3, metalness: 0.5 })
    );
    turntable.position.y = 0.12;
    turntable.receiveShadow = true;
    carouselGroup.add(turntable);

    const turntableRim = new THREE.Mesh(
      new THREE.TorusGeometry(4.72, 0.09, 10, 48),
      new THREE.MeshBasicMaterial({ color: '#ffd700' })
    );
    turntableRim.rotation.x = Math.PI / 2;
    turntableRim.position.y = 0.24;
    carouselGroup.add(turntableRim);

    const centerPillar = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.3, 4.4, 16), brassMat);
    centerPillar.position.y = 2.2;
    carouselGroup.add(centerPillar);
    scene.add(carouselGroup);

    // Interactive Clickables & Targets Registry
    const clickableMeshes: THREE.Object3D[] = [];
    const targetMap = new Map<string, { target: FloorInteractTarget; cabinetGroup: THREE.Group; onCarousel?: boolean }>();
    const spinningParts: { obj: THREE.Object3D; axis: 'y' | 'z'; speed: number }[] = [];

    // Place all 8 Slot Machines
    SLOT_MACHINES.forEach((machine) => {
      const cab = buildSlotCabinet(machine);
      cab.userData = { interactId: machine.id };
      cab.traverse((child) => {
        child.userData = { interactId: machine.id };
        clickableMeshes.push(child);
      });

      if (machine.onCarousel) {
        cab.position.set(machine.floorPos[0], 0.24, machine.floorPos[2]);
        cab.rotation.y = machine.rotationY;
        carouselGroup.add(cab);
      } else {
        cab.position.set(machine.floorPos[0], 0, machine.floorPos[2]);
        cab.rotation.y = machine.rotationY;
        scene.add(cab);
      }

      const target: FloorInteractTarget = {
        kind: 'slot',
        id: machine.id,
        name: machine.name,
        subtitle: `${machine.maxLines} Lines • ${machine.volatility} Volatility`,
        unlockLevel: machine.unlockLevel,
        vipOnly: machine.vipOnly,
        seatPos: new THREE.Vector3(),
        lookTarget: new THREE.Vector3(),
      };
      targetMap.set(machine.id, { target, cabinetGroup: cab, onCarousel: machine.onCarousel });
    });

    // Place all 6 Classic Table Games (Zero Sports Betting)
    TABLE_GAMES.forEach((table) => {
      const { group: tGroup, spinPart } = buildTableMesh(table);
      tGroup.position.set(table.floorPos[0], 0, table.floorPos[2]);
      tGroup.rotation.y = table.rotationY;
      tGroup.traverse((child) => {
        child.userData = { interactId: table.id };
        clickableMeshes.push(child);
      });
      scene.add(tGroup);
      if (spinPart) {
        spinningParts.push({
          obj: spinPart,
          axis: table.type === 'moneywheel' ? 'z' : 'y',
          speed: table.type === 'moneywheel' ? 0.85 : 1.7,
        });
      }

      const target: FloorInteractTarget = {
        kind: 'table',
        id: table.id,
        name: table.name,
        subtitle: table.subtitle,
        unlockLevel: table.unlockLevel,
        seatPos: new THREE.Vector3(),
        lookTarget: new THREE.Vector3(),
      };
      targetMap.set(table.id, { target, cabinetGroup: tGroup });
    });

    const refreshTargetWorldCoords = () => {
      targetMap.forEach(({ target, cabinetGroup }) => {
        const localSeat = new THREE.Vector3(0, 0, target.kind === 'slot' ? 1.48 : 1.85);
        const localLook = new THREE.Vector3(0, 1.2, 0);
        cabinetGroup.updateWorldMatrix(true, false);
        target.seatPos.copy(localSeat).applyMatrix4(cabinetGroup.matrixWorld);
        target.lookTarget.copy(localLook).applyMatrix4(cabinetGroup.matrixWorld);
      });
    };
    refreshTargetWorldCoords();

    // Player 3D Avatar Container
    const playerContainer = new THREE.Group();
    playerContainer.position.set(0, 0, 7.2);
    scene.add(playerContainer);
    playerContainerRef.current = playerContainer;
    const initialRig = buildCharacterRig(propsRef.current.character);
    playerContainer.add(initialRig.root);
    playerRigRef.current = initialRig;

    // Subtle glowing walk destination ring on the carpet
    const destRing = new THREE.Mesh(
      new THREE.RingGeometry(0.32, 0.48, 24),
      new THREE.MeshBasicMaterial({ color: '#00f5ff', side: THREE.DoubleSide, transparent: true, opacity: 0 })
    );
    destRing.rotation.x = -Math.PI / 2;
    destRing.position.y = 0.04;
    scene.add(destRing);

    // Input State: Keyboard + Pointer Orbit + Tap-to-Walk/Play
    const keys = new Set<string>();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      keys.add(e.key.toLowerCase());
    };
    const onKeyUp = (e: KeyboardEvent) => keys.delete(e.key.toLowerCase());
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    let camYaw = 0;
    let camPitch = 0.42;
    let camDist = 9.5;
    let isDragging = false;
    let dragMoved = 0;
    let lastPtr = { x: 0, y: 0 };

    let walkGoal: THREE.Vector3 | null = null;
    let pendingTargetId: string | null = null;
    let lastReportedNearbyId: string | null = null;

    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();

    const onPointerDown = (e: PointerEvent) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      isDragging = true;
      dragMoved = 0;
      lastPtr = { x: e.clientX, y: e.clientY };
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!isDragging) return;
      const dx = e.clientX - lastPtr.x;
      const dy = e.clientY - lastPtr.y;
      dragMoved += Math.hypot(dx, dy);
      lastPtr = { x: e.clientX, y: e.clientY };
      camYaw -= dx * 0.007;
      camPitch = Math.max(0.2, Math.min(1.05, camPitch + dy * 0.005));
    };

    const onPointerUp = (e: PointerEvent) => {
      if (!isDragging) return;
      isDragging = false;
      if (dragMoved < 10) {
        // Tap / Click raycast against machines, tables, or carpet!
        const rect = renderer.domElement.getBoundingClientRect();
        pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(pointerNdc, camera);

        const hits = raycaster.intersectObjects(clickableMeshes, false);
        if (hits.length > 0) {
          const hitId = hits[0].object.userData?.interactId as string | undefined;
          if (hitId && targetMap.has(hitId)) {
            refreshTargetWorldCoords();
            const entry = targetMap.get(hitId)!;
            pendingTargetId = hitId;
            walkGoal = entry.target.seatPos.clone();
            return;
          }
        }

        const floorHits = raycaster.intersectObject(floorMesh, false);
        if (floorHits.length > 0) {
          const pt = floorHits[0].point;
          const clamped = pt.clone();
          if (clamped.length() > 19.5) clamped.setLength(19.5);
          walkGoal = new THREE.Vector3(clamped.x, 0, clamped.z);
          pendingTargetId = null;
          destRing.position.set(clamped.x, 0.04, clamped.z);
          (destRing.material as THREE.MeshBasicMaterial).opacity = 0.9;
        }
      }
    };

    const onWheel = (e: WheelEvent) => {
      camDist = Math.max(5.5, Math.min(18, camDist + e.deltaY * 0.008));
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('wheel', onWheel, { passive: true });

    const onResize = () => {
      if (!container) return;
      camera.aspect = container.clientWidth / Math.max(1, container.clientHeight);
      camera.updateProjectionMatrix();
      renderer.setSize(container.clientWidth, container.clientHeight);
    };
    window.addEventListener('resize', onResize);

    // Watch external quick-walk requests (from floor directory bar)
    let handledExternalWalkId: string | null = null;

    // Animation Loop
    const clock = new THREE.Clock();
    let rafId = 0;

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(0.05, clock.getDelta());
      const elapsed = clock.getElapsedTime();

      // Gently spin the center slot carousel (pause when seated on a carousel machine!)
      const seatedEntry = propsRef.current.seatedTargetId
        ? targetMap.get(propsRef.current.seatedTargetId)
        : undefined;
      if (!seatedEntry?.onCarousel) {
        carouselGroup.rotation.y += dt * 0.14;
      }
      chandelier.rotation.y -= dt * 0.22;

      // Spin 3D Roulette wheel & Big Six Money Wheel
      spinningParts.forEach((p) => {
        p.obj.rotation[p.axis] += dt * p.speed;
      });

      // Strobe lights during jackpot / 3:00 AM drawing celebration!
      if (burstTimerRef.current > 0) {
        burstTimerRef.current -= dt;
        pinkLight.intensity = 45 + Math.sin(elapsed * 22) * 30;
        cyanLight.intensity = 45 + Math.cos(elapsed * 22) * 30;
        centerLight.intensity = 60 + Math.sin(elapsed * 16) * 28;
      } else {
        pinkLight.intensity = 32 + Math.sin(elapsed * 1.8) * 5;
        cyanLight.intensity = 32 + Math.cos(elapsed * 1.6) * 5;
        centerLight.intensity = 42;
      }

      refreshTargetWorldCoords();

      // Check if parent requested walking to a machine/table
      const extId = propsRef.current.walkToTargetId;
      if (extId && extId !== handledExternalWalkId && targetMap.has(extId)) {
        handledExternalWalkId = extId;
        const entry = targetMap.get(extId)!;
        pendingTargetId = extId;
        walkGoal = entry.target.seatPos.clone();
      } else if (!extId) {
        handledExternalWalkId = null;
      }

      // Compute movement vector
      let moveSpeed = 0;
      const isSeated = Boolean(propsRef.current.seatedTargetId && seatedEntry);

      if (isSeated && seatedEntry) {
        // Snap character neatly onto stool facing the machine/table!
        playerContainer.position.lerp(
          new THREE.Vector3(
            seatedEntry.target.seatPos.x,
            seatedEntry.onCarousel ? 0.24 : 0,
            seatedEntry.target.seatPos.z
          ),
          0.2
        );
        const lookDir = seatedEntry.target.lookTarget.clone().sub(playerContainer.position);
        playerContainer.rotation.y = Math.atan2(lookDir.x, lookDir.z);
        walkGoal = null;
        pendingTargetId = null;
      } else {
        // Manual joystick or WASD overrides tap-to-walk
        let inX = joystickRef.current.dx;
        let inY = joystickRef.current.dy;
        if (keys.has('w') || keys.has('arrowup')) inY -= 1;
        if (keys.has('s') || keys.has('arrowdown')) inY += 1;
        if (keys.has('a') || keys.has('arrowleft')) inX -= 1;
        if (keys.has('d') || keys.has('arrowright')) inX += 1;

        const manualMag = Math.hypot(inX, inY);
        if (manualMag > 0.08) {
          walkGoal = null;
          pendingTargetId = null;
          const clampedMag = Math.min(1, manualMag);
          const nx = inX / manualMag;
          const ny = inY / manualMag;
          // Move relative to camera yaw
          const sinY = Math.sin(camYaw);
          const cosY = Math.cos(camYaw);
          const wx = nx * cosY + ny * sinY;
          const wz = -nx * sinY + ny * cosY;
          const walkVel = 7.4 * clampedMag;
          playerContainer.position.x += wx * walkVel * dt;
          playerContainer.position.z += wz * walkVel * dt;
          playerContainer.rotation.y = Math.atan2(wx, wz);
          moveSpeed = walkVel;
        } else if (walkGoal) {
          if (pendingTargetId && targetMap.has(pendingTargetId)) {
            walkGoal.copy(targetMap.get(pendingTargetId)!.target.seatPos);
          }
          const delta = new THREE.Vector3(
            walkGoal.x - playerContainer.position.x,
            0,
            walkGoal.z - playerContainer.position.z
          );
          const dist = delta.length();
          if (dist < 0.45) {
            playerContainer.position.x = walkGoal.x;
            playerContainer.position.z = walkGoal.z;
            const reachedId = pendingTargetId;
            walkGoal = null;
            pendingTargetId = null;
            if (reachedId && targetMap.has(reachedId)) {
              const entry = targetMap.get(reachedId)!;
              propsRef.current.onWalkComplete(entry.target);
            }
          } else {
            delta.normalize();
            const step = Math.min(dist, 8.2 * dt);
            playerContainer.position.x += delta.x * step;
            playerContainer.position.z += delta.z * step;
            playerContainer.rotation.y = Math.atan2(delta.x, delta.z);
            moveSpeed = 8.2;
          }
        }

        // Keep inside circular casino floor & elevate smoothly when stepping onto center carousel
        const radial = Math.hypot(playerContainer.position.x, playerContainer.position.z);
        if (radial > 19.6) {
          playerContainer.position.x *= 19.6 / radial;
          playerContainer.position.z *= 19.6 / radial;
        }
        const targetY = radial < 4.7 ? 0.24 : 0;
        playerContainer.position.y += (targetY - playerContainer.position.y) * 0.2;
      }

      // Fade destination ring
      const dMat = destRing.material as THREE.MeshBasicMaterial;
      if (dMat.opacity > 0.01) {
        dMat.opacity = Math.max(0, dMat.opacity - dt * 1.1);
        destRing.rotation.z = elapsed * 2;
      }

      // Animate player 3D character rig
      if (playerRigRef.current) {
        animateCharacterRig(
          playerRigRef.current,
          elapsed,
          moveSpeed,
          isSeated,
          propsRef.current.character.aura === 'nana_rainbow'
        );
      }

      // Optional Living "Floor Spin Cam" gentle orbit
      if (propsRef.current.floorSpinCam && !isDragging) {
        camYaw += dt * 0.28;
      }

      // Smooth third-person camera follow
      const lookPos = new THREE.Vector3(
        playerContainer.position.x,
        playerContainer.position.y + 1.5,
        playerContainer.position.z
      );
      const desiredCam = new THREE.Vector3(
        lookPos.x + Math.sin(camYaw) * Math.cos(camPitch) * camDist,
        lookPos.y + Math.sin(camPitch) * camDist + 0.6,
        lookPos.z + Math.cos(camYaw) * Math.cos(camPitch) * camDist
      );
      camera.position.lerp(desiredCam, 0.12);
      camera.lookAt(lookPos);

      // Proximity detection for nearest interactive machine/table
      let nearest: FloorInteractTarget | null = null;
      let nearestDist = 3.2;
      targetMap.forEach(({ target }) => {
        const d = Math.hypot(
          playerContainer.position.x - target.seatPos.x,
          playerContainer.position.z - target.seatPos.z
        );
        if (d < nearestDist) {
          nearestDist = d;
          nearest = target;
        }
      });
      const nearId = nearest ? (nearest as FloorInteractTarget).id : null;
      if (nearId !== lastReportedNearbyId) {
        lastReportedNearbyId = nearId;
        propsRef.current.onNearbyChange(nearest);
      }

      renderer.render(scene, camera);
    };

    animate();

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('wheel', onWheel);
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  // Touch / Mouse Virtual Joystick for Android & Desktop
  const handleJoyStart = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    joyActiveRef.current = e.pointerId;
    const rect = e.currentTarget.getBoundingClientRect();
    joyOriginRef.current = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    updateJoy(e.clientX, e.clientY);
  };

  const updateJoy = (cx: number, cy: number) => {
    const maxR = 38;
    const dx = cx - joyOriginRef.current.x;
    const dy = cy - joyOriginRef.current.y;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(maxR, dist);
    const angle = Math.atan2(dy, dx);
    const kx = Math.cos(angle) * clamped;
    const ky = Math.sin(angle) * clamped;
    setJoyKnob({ x: kx, y: ky });
    joystickRef.current = { dx: kx / maxR, dy: ky / maxR };
  };

  const handleJoyMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyActiveRef.current !== e.pointerId) return;
    e.stopPropagation();
    updateJoy(e.clientX, e.clientY);
  };

  const handleJoyEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyActiveRef.current !== e.pointerId) return;
    e.stopPropagation();
    joyActiveRef.current = null;
    setJoyKnob({ x: 0, y: 0 });
    joystickRef.current = { dx: 0, dy: 0 };
  };

  return (
    <div className="floor3d-root">
      <div ref={containerRef} className="floor3d-canvas-host" />
      {!seatedTargetId && (
        <div
          className="virtual-joystick"
          role="application"
          aria-label="Walk around the 3D casino floor"
          onPointerDown={handleJoyStart}
          onPointerMove={handleJoyMove}
          onPointerUp={handleJoyEnd}
          onPointerCancel={handleJoyEnd}
        >
          <div className="joystick-ring">
            <span className="joy-label">WALK</span>
            <div
              className="joystick-knob"
              style={{ transform: `translate(${joyKnob.x}px, ${joyKnob.y}px)` }}
            />
          </div>
        </div>
      )}
    </div>
  );
};
