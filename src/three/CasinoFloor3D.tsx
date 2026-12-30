import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { LOBBY_NPCS, SLOT_MACHINES, TABLE_GAMES } from '../data/casinoData';
import type {
  CasinoFloorDef,
  CharacterConfig,
  OccupiedSlotInfo,
  SlotMachineDef,
  TableGameDef,
} from '../types/casino';
import { animateCharacterRig, buildCharacterRig, type CharacterRig } from './buildCharacterMesh';

export interface FloorInteractTarget {
  kind: 'slot' | 'table' | 'npc' | 'elevator' | 'buffet' | 'side_bonus';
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
  currentFloorDef: CasinoFloorDef;
  occupiedSlots: Record<string, OccupiedSlotInfo>;
  playerEnergy: number;
  hotGameId: string | null;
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

function makeCarpetTexture(primary: string, accent: string, neonA: string, neonB: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  // Rich woven Bally's / Binion's Horseshoe Las Vegas damask carpet
  ctx.fillStyle = primary;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle woven fiber texture lines
  ctx.fillStyle = 'rgba(0,0,0,0.16)';
  for (let y = 0; y < 512; y += 4) {
    ctx.fillRect(0, y, 512, 1);
  }

  for (let y = 0; y < 512; y += 128) {
    for (let x = 0; x < 512; x += 128) {
      const cx = x + 64;
      const cy = y + 64;

      // Ornate gold & burgundy filigree medallion
      ctx.strokeStyle = '#c89b3c';
      ctx.globalAlpha = 0.42;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(cx, y + 8);
      ctx.lineTo(x + 120, cy);
      ctx.lineTo(cx, y + 120);
      ctx.lineTo(x + 8, cy);
      ctx.closePath();
      ctx.stroke();

      ctx.fillStyle = accent;
      ctx.globalAlpha = 0.45;
      ctx.beginPath();
      ctx.arc(cx, cy, 30, 0, Math.PI * 2);
      ctx.fill();

      // Golden starburst filigree petals
      ctx.strokeStyle = '#ffd700';
      ctx.globalAlpha = 0.55;
      ctx.lineWidth = 2;
      for (let p = 0; p < 8; p++) {
        const a = (p / 8) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * 10, cy + Math.sin(a) * 10);
        ctx.lineTo(cx + Math.cos(a) * 44, cy + Math.sin(a) * 44);
        ctx.stroke();
      }

      // Subtle floor theme accent jewel in center
      ctx.fillStyle = (x + y) % 256 === 0 ? neonA : neonB;
      ctx.globalAlpha = 0.35;
      ctx.beginPath();
      ctx.arc(cx, cy, 11, 0, Math.PI * 2);
      ctx.fill();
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
  grad.addColorStop(0, '#1f080d');
  grad.addColorStop(0.5, '#3b1024');
  grad.addColorStop(1, '#180614');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 192);

  // Brushed brass Vegas border frame
  ctx.strokeStyle = '#d4af37';
  ctx.lineWidth = 10;
  ctx.strokeRect(6, 6, 500, 180);

  ctx.strokeStyle = primary;
  ctx.lineWidth = 4;
  ctx.strokeRect(18, 18, 476, 156);

  // Warm incandescent marquee chase bulbs
  for (let i = 0; i < 16; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#fff2a6' : '#ffd700';
    ctx.beginPath();
    ctx.arc(28 + i * 30.4, 24, 4.2, 0, Math.PI * 2);
    ctx.arc(28 + i * 30.4, 168, 4.2, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = secondary;
  ctx.font = '900 35px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.shadowColor = primary;
  ctx.shadowBlur = 14;
  ctx.fillText(title, 256, 88);

  ctx.shadowBlur = 6;
  ctx.fillStyle = '#fff8dc';
  ctx.font = '700 20px system-ui, -apple-system, sans-serif';
  ctx.fillText(subtitle, 256, 138);

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

function makeBadgeSprite(text: string, bgColor: string, borderColor: string): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 72;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = bgColor;
  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.roundRect(6, 6, 244, 60, 26);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 23px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 128, 37);

  const tex = new THREE.CanvasTexture(canvas);
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(2.05, 0.56, 1);
  return sprite;
}

function makeReelScreenTexture(machine: SlotMachineDef): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 192;
  const ctx = canvas.getContext('2d')!;
  // Backlit ivory-cream Bally/IGT reel drum glass (NO flat emojis!)
  ctx.fillStyle = '#120816';
  ctx.fillRect(0, 0, 256, 192);

  // Brass payline strip header
  const hGrad = ctx.createLinearGradient(0, 0, 256, 36);
  hGrad.addColorStop(0, '#5c3c05');
  hGrad.addColorStop(0.5, '#ffd700');
  hGrad.addColorStop(1, '#5c3c05');
  ctx.fillStyle = hGrad;
  ctx.fillRect(0, 0, 256, 34);
  ctx.fillStyle = '#1a0808';
  ctx.font = '900 16px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${machine.maxLines} LINES • ${machine.era}`, 128, 22);

  const cols = machine.reels;
  const cellW = 232 / cols;
  for (let c = 0; c < cols; c++) {
    const rx = 12 + c * cellW + 2;
    const rw = cellW - 4;
    // Curved cylindrical cream backlit reel strip shading
    const rGrad = ctx.createLinearGradient(0, 44, 0, 180);
    rGrad.addColorStop(0, '#786c58');
    rGrad.addColorStop(0.22, '#fff9eb');
    rGrad.addColorStop(0.5, '#ffffff');
    rGrad.addColorStop(0.78, '#fff9eb');
    rGrad.addColorStop(1, '#6e624f');
    ctx.fillStyle = rGrad;
    ctx.fillRect(rx, 44, rw, 136);

    // Classic painted red 7, gold BAR, & blue diamond graphics on floor cabinet window
    const cx = rx + rw / 2;
    // Top row: Gold BAR
    ctx.fillStyle = '#1b140d';
    ctx.fillRect(rx + 4, 52, rw - 8, 24);
    ctx.strokeStyle = '#d4af37';
    ctx.lineWidth = 2;
    ctx.strokeRect(rx + 4, 52, rw - 8, 24);
    ctx.fillStyle = '#ffd700';
    ctx.font = '900 13px system-ui, sans-serif';
    ctx.fillText('BAR', cx, 69);

    // Center payline: Blazing Ruby 7
    ctx.fillStyle = '#c8102e';
    ctx.strokeStyle = '#ffd700';
    ctx.lineWidth = 2;
    ctx.font = '900 42px Georgia, serif';
    ctx.strokeText('7', cx, 126);
    ctx.fillText('7', cx, 126);

    // Bottom row: Emerald/Gold emblem
    ctx.fillStyle = c % 2 === 0 ? '#0d7a43' : '#b8860b';
    ctx.beginPath();
    ctx.arc(cx, 158, 12, 0, Math.PI * 2);
    ctx.fill();
  }

  // Red laser center payline across reels
  ctx.strokeStyle = 'rgba(255, 40, 80, 0.85)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(10, 112);
  ctx.lineTo(246, 112);
  ctx.stroke();

  return new THREE.CanvasTexture(canvas);
}

function buildSlotCabinet(machine: SlotMachineDef): {
  group: THREE.Group;
  occupantRig: CharacterRig;
  occupiedSprite: THREE.Sprite;
} {
  const group = new THREE.Group();
  // Authentic Bally S2000 / Binion's dark mahogany + polished chrome + brass hardware!
  const woodMat = new THREE.MeshStandardMaterial({
    color: '#2d1118',
    roughness: 0.32,
    metalness: 0.25,
  });
  const bodyMat = new THREE.MeshStandardMaterial({
    color: machine.cabinetColor,
    roughness: 0.28,
    metalness: 0.55,
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: '#e5e7eb',
    roughness: 0.14,
    metalness: 0.95,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: '#ffd700',
    roughness: 0.18,
    metalness: 0.9,
  });
  const neonMat = new THREE.MeshStandardMaterial({
    color: machine.neonPrimary,
    emissive: machine.neonPrimary,
    emissiveIntensity: 0.95,
  });

  // Heavy casino base stand with brass kickplate & recessed chrome coin hopper tray!
  const base = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.96, 1.18), woodMat);
  base.position.y = 0.48;
  base.castShadow = true;
  base.receiveShadow = true;
  group.add(base);

  const bellyGlass = new THREE.Mesh(
    new THREE.PlaneGeometry(1.28, 0.54),
    new THREE.MeshBasicMaterial({
      map: makeMarqueeTexture(machine.era, 'PLAY 1–' + machine.maxLines + ' LINES', '#ffd700', machine.neonPrimary),
    })
  );
  bellyGlass.position.set(0, 0.56, 0.6);
  group.add(bellyGlass);

  // Gleaming metallic coin catch tray at bottom front
  const coinTray = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.18, 0.34), chromeMat);
  coinTray.position.set(0, 0.14, 0.66);
  group.add(coinTray);

  // Upper Bally/IGT upright reel housing with chrome side trim
  const upper = new THREE.Mesh(new THREE.BoxGeometry(1.48, 1.38, 0.98), bodyMat);
  upper.position.set(0, 1.64, -0.06);
  upper.castShadow = true;
  group.add(upper);

  // Curved glass reel display window with brass bezel
  const bezel = new THREE.Mesh(new THREE.BoxGeometry(1.34, 1.02, 0.08), brassMat);
  bezel.position.set(0, 1.68, 0.41);
  group.add(bezel);

  const screenMat = new THREE.MeshBasicMaterial({ map: makeReelScreenTexture(machine) });
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(1.24, 0.92), screenMat);
  screen.position.set(0, 1.68, 0.455);
  group.add(screen);

  // Illuminated Top-Box Marquee Glass + Authentic Bally/Harrah's Top Slot Candle Beacon!
  const topTex = makeMarqueeTexture(
    machine.name.slice(0, 16).toUpperCase(),
    `${machine.maxLines} LINES • REAL BONUS`,
    machine.neonPrimary,
    '#ffd700'
  );
  const topper = new THREE.Mesh(
    new THREE.BoxGeometry(1.54, 0.6, 0.62),
    [brassMat, brassMat, brassMat, brassMat, new THREE.MeshBasicMaterial({ map: topTex }), woodMat]
  );
  topper.position.set(0, 2.62, -0.02);
  group.add(topper);

  // Classic two-tier illuminated slot machine candle beacon on very top!
  const candleBase = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.08, 12), chromeMat);
  candleBase.position.set(0, 2.96, -0.02);
  const candleTop = new THREE.Mesh(
    new THREE.CylinderGeometry(0.09, 0.09, 0.24, 12),
    new THREE.MeshStandardMaterial({
      color: '#fff4b8',
      emissive: machine.neonSecondary,
      emissiveIntensity: 1.2,
    })
  );
  candleTop.position.set(0, 3.12, -0.02);
  group.add(candleBase, candleTop);

  // Chrome & neon side light rails
  const leftTube = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.32, 10), neonMat);
  leftTube.position.set(-0.76, 1.28, 0.45);
  const rightTube = leftTube.clone();
  rightTube.position.x = 0.76;
  group.add(leftTube, rightTube);

  // Chrome mechanical pull arm
  const armBase = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.16, 10), chromeMat);
  armBase.rotation.z = Math.PI / 2;
  armBase.position.set(0.81, 1.32, 0.05);
  const armShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.68, 8), chromeMat);
  armShaft.position.set(0.88, 1.64, 0.08);
  armShaft.rotation.x = 0.15;
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.1, 14, 14), neonMat);
  knob.position.set(0.88, 1.98, 0.14);
  group.add(armBase, armShaft, knob);

  // Slanted upholstered button deck with glowing spin buttons
  const deck = new THREE.Mesh(new THREE.BoxGeometry(1.44, 0.14, 0.38), brassMat);
  deck.position.set(0, 1.03, 0.56);
  group.add(deck);

  // Swivel brass & burgundy leather casino stool
  const stoolLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.28, 0.68, 12), brassMat);
  stoolLeg.position.set(0, 0.34, 1.48);
  const cushion = new THREE.Mesh(
    new THREE.CylinderGeometry(0.38, 0.35, 0.16, 16),
    new THREE.MeshStandardMaterial({ color: '#7a0c26', roughness: 0.45 })
  );
  cushion.position.set(0, 0.72, 1.48);
  group.add(stoolLeg, cushion);

  const occupantRig = buildCharacterRig({
    name: 'Patron',
    build: 'classic',
    skinTone: '#d99b72',
    hairStyle: machine.reels === 3 ? 'big_perm' : 'pompadour',
    hairColor: '#2c1910',
    outfitStyle: machine.maxLines >= 40 ? 'neon_bomber' : 'miami_suit',
    primaryColor: machine.neonSecondary,
    accentColor: machine.neonPrimary,
    hat: 'none',
    eyewear: 'aviators',
    goldChain: true,
    aura: 'none',
  });
  occupantRig.root.position.set(0, 0, 1.48);
  occupantRig.root.rotation.y = Math.PI;
  occupantRig.root.visible = false;
  group.add(occupantRig.root);

  const occupiedSprite = makeBadgeSprite('⏳ OCCUPIED', 'rgba(120,25,10,0.92)', '#ff9e2c');
  occupiedSprite.position.set(0, 3.55, 0.2);
  occupiedSprite.visible = false;
  group.add(occupiedSprite);

  return { group, occupantRig, occupiedSprite };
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

    const dealerRig = buildCharacterRig({
      name: 'Dealer',
      build: 'classic',
      skinTone: table.type === 'baccarat' ? '#f5d0b5' : '#d99b72',
      hairStyle: table.type === 'roulette' || table.type === 'baccarat' ? 'sleek_bob' : 'pompadour',
      hairColor: '#1b1411',
      outfitStyle: 'velvet_tux',
      primaryColor: '#171326',
      accentColor: table.accentColor,
      hat: table.type === 'blackjack' || table.type === 'craps' ? 'visor' : 'none',
      eyewear: 'none',
      goldChain: false,
      aura: 'none',
    });
    dealerRig.root.position.set(0, 0, -1.35);
    group.add(dealerRig.root);

    const rack = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.1, 0.26), brassMat);
    rack.position.set(0, 1.1, -0.68);
    group.add(rack);
  }

  const signTex = makeMarqueeTexture(
    table.name.toUpperCase(),
    `${table.era} • 3D TABLE • MIN $${table.minBet}`,
    table.accentColor,
    '#ffd700'
  );
  const sign = new THREE.Mesh(
    new THREE.PlaneGeometry(2.7, 0.95),
    new THREE.MeshBasicMaterial({ map: signTex, side: THREE.DoubleSide })
  );
  sign.position.set(0, 3.1, 0);
  group.add(sign);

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

function buildGoldenElevator(): THREE.Group {
  const group = new THREE.Group();
  const brassMat = new THREE.MeshStandardMaterial({ color: '#ffd700', roughness: 0.2, metalness: 0.9 });
  const darkBrass = new THREE.MeshStandardMaterial({ color: '#5c3c05', roughness: 0.35, metalness: 0.75 });
  const frame = new THREE.Mesh(new THREE.BoxGeometry(3.4, 4.4, 1.4), darkBrass);
  frame.position.y = 2.2;
  group.add(frame);

  const doorL = new THREE.Mesh(new THREE.BoxGeometry(1.15, 3.4, 0.12), brassMat);
  doorL.position.set(-0.6, 1.75, 0.72);
  const doorR = doorL.clone();
  doorR.position.x = 0.6;
  group.add(doorL, doorR);

  const headerTex = makeMarqueeTexture(
    '🛗 GOLDEN ELEVATOR',
    'STEP INSIDE • 20 FLOORS',
    '#ffd700',
    '#00f5ff'
  );
  const sign = new THREE.Mesh(
    new THREE.PlaneGeometry(3.6, 1.15),
    new THREE.MeshBasicMaterial({ map: headerTex, side: THREE.DoubleSide })
  );
  sign.position.set(0, 4.85, 0.55);
  group.add(sign);

  const pad = new THREE.Mesh(
    new THREE.RingGeometry(0.9, 1.25, 32),
    new THREE.MeshBasicMaterial({ color: '#ffd700', side: THREE.DoubleSide })
  );
  pad.rotation.x = -Math.PI / 2;
  pad.position.set(0, 0.04, 2.0);
  group.add(pad);

  return group;
}

function buildBuffetLounge(): THREE.Group {
  const group = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ color: '#4d1f14', roughness: 0.4 });
  const marbleMat = new THREE.MeshStandardMaterial({ color: '#f5e6cc', roughness: 0.25, metalness: 0.15 });
  const brassMat = new THREE.MeshStandardMaterial({ color: '#ffd700', roughness: 0.2, metalness: 0.9 });
  const greenNeon = new THREE.MeshStandardMaterial({
    color: '#38ff8c',
    emissive: '#38ff8c',
    emissiveIntensity: 0.75,
  });

  // Main Buffet Counter & Steam Table
  const counter = new THREE.Mesh(new THREE.BoxGeometry(4.6, 1.1, 1.4), woodMat);
  counter.position.y = 0.55;
  group.add(counter);

  const top = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.14, 1.55), marbleMat);
  top.position.y = 1.15;
  group.add(top);

  // Brass sneeze guard & glowing warm chafing dishes
  for (let i = -1; i <= 1; i++) {
    const tray = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.24, 0.75), brassMat);
    tray.position.set(i * 1.4, 1.32, 0);
    group.add(tray);
  }
  const neonEdge = new THREE.Mesh(new THREE.BoxGeometry(4.85, 0.07, 1.6), greenNeon);
  neonEdge.position.y = 0.98;
  group.add(neonEdge);

  // Friendly 3D Buffet Chef behind counter!
  const chef = buildCharacterRig({
    name: 'Chef',
    build: 'bold',
    skinTone: '#e4b28d',
    hairStyle: 'flat_top',
    hairColor: '#ffffff',
    outfitStyle: 'gold_blazer',
    primaryColor: '#ffffff',
    accentColor: '#ff2e93',
    hat: 'none',
    eyewear: 'none',
    goldChain: false,
    aura: 'none',
  });
  chef.root.position.set(0, 0, -1.2);
  group.add(chef.root);

  const signTex = makeMarqueeTexture(
    "🍽️ NANA'S 1988 BUFFET",
    'FOOD & DRINKS • RESTORE ⚡ ENERGY!',
    '#38ff8c',
    '#ffd700'
  );
  const sign = new THREE.Mesh(
    new THREE.PlaneGeometry(4.6, 1.35),
    new THREE.MeshBasicMaterial({ map: signTex, side: THREE.DoubleSide })
  );
  sign.position.set(0, 3.6, 0);
  group.add(sign);

  const pad = new THREE.Mesh(
    new THREE.RingGeometry(0.95, 1.3, 32),
    new THREE.MeshBasicMaterial({ color: '#38ff8c', side: THREE.DoubleSide })
  );
  pad.rotation.x = -Math.PI / 2;
  pad.position.set(0, 0.04, 1.9);
  group.add(pad);

  return group;
}

function buildSideBonusKiosk(): { group: THREE.Group; spinPart: THREE.Object3D } {
  const group = new THREE.Group();
  const baseMat = new THREE.MeshStandardMaterial({ color: '#450a4d', roughness: 0.3, metalness: 0.5 });
  const brassMat = new THREE.MeshStandardMaterial({ color: '#ffd700', roughness: 0.2, metalness: 0.9 });

  const ped = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.35, 1.2, 20), baseMat);
  ped.position.y = 0.6;
  group.add(ped);

  const miniWheel = new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.16, 12, 24), brassMat);
  miniWheel.position.y = 1.95;
  group.add(miniWheel);

  const signTex = makeMarqueeTexture(
    '🎡 BONUS ROULETTE & VAULT',
    'HIGH-RISK SIDE GAMES • WIN BIG OR $0!',
    '#ff2e93',
    '#ffd700'
  );
  const sign = new THREE.Mesh(
    new THREE.PlaneGeometry(3.7, 1.15),
    new THREE.MeshBasicMaterial({ map: signTex, side: THREE.DoubleSide })
  );
  sign.position.set(0, 3.6, 0);
  group.add(sign);

  const pad = new THREE.Mesh(
    new THREE.RingGeometry(0.85, 1.18, 32),
    new THREE.MeshBasicMaterial({ color: '#ff2e93', side: THREE.DoubleSide })
  );
  pad.rotation.x = -Math.PI / 2;
  pad.position.set(0, 0.04, 1.85);
  group.add(pad);

  return { group, spinPart: miniWheel };
}

export const CasinoFloor3D: React.FC<CasinoFloor3DProps> = ({
  character,
  currentFloorDef,
  occupiedSlots,
  playerEnergy,
  hotGameId,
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
    currentFloorDef,
    occupiedSlots,
    playerEnergy,
    hotGameId,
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
    currentFloorDef,
    occupiedSlots,
    playerEnergy,
    hotGameId,
    floorSpinCam,
    celebrateBurst,
    seatedTargetId,
    walkToTargetId,
    onWalkComplete,
    onSelectTarget,
    onNearbyChange,
  };

  const playerContainerRef = useRef<THREE.Group | null>(null);
  const playerRigRef = useRef<CharacterRig | null>(null);
  const burstTimerRef = useRef(0);

  const floorThemeRefs = useRef<{
    floorMat: THREE.MeshStandardMaterial | null;
    ambient: THREE.AmbientLight | null;
    pinkLight: THREE.PointLight | null;
    cyanLight: THREE.PointLight | null;
    marqueeMats: THREE.MeshBasicMaterial[];
  }>({ floorMat: null, ambient: null, pinkLight: null, cyanLight: null, marqueeMats: [] });

  const slotOccupantMapRef = useRef(
    new Map<string, { rig: CharacterRig; sprite: THREE.Sprite }>()
  );
  const hotBeaconRef = useRef<THREE.Sprite | null>(null);

  useEffect(() => {
    if (celebrateBurst > 0) burstTimerRef.current = 4.5;
  }, [celebrateBurst]);

  useEffect(() => {
    const parent = playerContainerRef.current;
    if (!parent) return;
    if (playerRigRef.current) parent.remove(playerRigRef.current.root);
    const nextRig = buildCharacterRig(character);
    parent.add(nextRig.root);
    playerRigRef.current = nextRig;
  }, [character]);

  // Toggle visible seated 3D NPCs on occupied slot machines in real time!
  useEffect(() => {
    slotOccupantMapRef.current.forEach(({ rig, sprite }, mId) => {
      const isOccupied = Boolean(occupiedSlots[mId]);
      rig.root.visible = isOccupied;
      sprite.visible = isOccupied;
    });
  }, [occupiedSlots]);

  useEffect(() => {
    const refs = floorThemeRefs.current;
    if (refs.floorMat) {
      const nextTex = makeCarpetTexture(
        currentFloorDef.carpetPrimary,
        currentFloorDef.carpetAccent,
        currentFloorDef.neonPrimary,
        currentFloorDef.neonSecondary
      );
      refs.floorMat.map?.dispose();
      refs.floorMat.map = nextTex;
      refs.floorMat.needsUpdate = true;
    }
    if (refs.ambient) refs.ambient.color.set(currentFloorDef.ambientHex);
    if (refs.pinkLight) refs.pinkLight.color.set(currentFloorDef.neonPrimary);
    if (refs.cyanLight) refs.cyanLight.color.set(currentFloorDef.neonSecondary);
    if (refs.marqueeMats.length > 0) {
      const nextMarquee = makeMarqueeTexture(
        `★ FLOOR ${currentFloorDef.floor}: NANA MANIA ★`,
        `${currentFloorDef.name.toUpperCase()} • ${currentFloorDef.payoutMultiplier}x PAYOUTS`,
        currentFloorDef.neonPrimary,
        '#ffd700'
      );
      refs.marqueeMats.forEach((m) => {
        m.map?.dispose();
        m.map = nextMarquee;
        m.needsUpdate = true;
      });
    }
  }, [currentFloorDef]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const initFloor = propsRef.current.currentFloorDef;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#0c041a');
    scene.fog = new THREE.FogExp2('#0c041a', 0.0155);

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
    renderer.toneMappingExposure = 1.18;
    container.appendChild(renderer.domElement);

    const ambient = new THREE.AmbientLight(initFloor.ambientHex, 0.9);
    scene.add(ambient);
    scene.add(new THREE.HemisphereLight('#ff99df', '#220b3d', 0.72));

    const centerLight = new THREE.PointLight('#ffd766', 44, 36, 1.3);
    centerLight.position.set(0, 8.5, 0);
    centerLight.castShadow = true;
    centerLight.shadow.mapSize.set(1024, 1024);
    scene.add(centerLight);

    const pinkLight = new THREE.PointLight(initFloor.neonPrimary, 36, 34, 1.35);
    pinkLight.position.set(-12, 6, -4);
    scene.add(pinkLight);

    const cyanLight = new THREE.PointLight(initFloor.neonSecondary, 36, 34, 1.35);
    cyanLight.position.set(12, 6, 4);
    scene.add(cyanLight);

    const vipLight = new THREE.PointLight('#ffbe33', 30, 26, 1.3);
    vipLight.position.set(0, 6.5, -14);
    scene.add(vipLight);

    // Sweeping Volumetric Spotlight Cones
    const spotCones: { mesh: THREE.Mesh; speed: number; offset: number }[] = [];
    const coneSpecs: [number, number, string, number][] = [
      [-8, -6, '#ff2e93', 0.7],
      [8, -5, '#00f5ff', -0.6],
      [0, 6, '#ffd700', 0.5],
    ];
    coneSpecs.forEach(([x, z, col, spd], idx) => {
      const coneGeo = new THREE.ConeGeometry(3.2, 10.5, 20, 1, true);
      coneGeo.translate(0, -5.25, 0);
      const coneMat = new THREE.MeshBasicMaterial({
        color: col,
        transparent: true,
        opacity: 0.085,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const cone = new THREE.Mesh(coneGeo, coneMat);
      cone.position.set(x, 9.8, z);
      scene.add(cone);
      spotCones.push({ mesh: cone, speed: spd, offset: idx * 2.1 });
    });

    const carpetTex = makeCarpetTexture(
      initFloor.carpetPrimary,
      initFloor.carpetAccent,
      initFloor.neonPrimary,
      initFloor.neonSecondary
    );
    const floorMat = new THREE.MeshStandardMaterial({ map: carpetTex, roughness: 0.85 });
    const floorMesh = new THREE.Mesh(new THREE.CylinderGeometry(24, 24, 0.2, 48), floorMat);
    floorMesh.position.y = -0.1;
    floorMesh.receiveShadow = true;
    scene.add(floorMesh);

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

    const mahoganyMat = new THREE.MeshStandardMaterial({ color: '#3b1512', roughness: 0.35, metalness: 0.2 });
    const brassMat = new THREE.MeshStandardMaterial({ color: '#ffd700', roughness: 0.18, metalness: 0.92 });
    const crystalMat = new THREE.MeshStandardMaterial({
      color: '#fff6d6',
      emissive: '#ffe082',
      emissiveIntensity: 0.95,
      roughness: 0.1,
      metalness: 0.3,
    });
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const px = Math.cos(a) * 21.5;
      const pz = Math.sin(a) * 21.5;
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.58, 9.6, 16), mahoganyMat);
      pillar.position.set(px, 4.8, pz);
      scene.add(pillar);

      // Polished brass base & capital rings
      const baseCap = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.78, 0.55, 16), brassMat);
      baseCap.position.set(px, 0.28, pz);
      const topCap = new THREE.Mesh(new THREE.CylinderGeometry(0.78, 0.62, 0.55, 16), brassMat);
      topCap.position.set(px, 9.3, pz);
      scene.add(baseCap, topCap);

      // Warm glowing crystal Vegas sconces facing inward
      const sconce = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), crystalMat);
      sconce.position.set(Math.cos(a) * 20.85, 3.8, Math.sin(a) * 20.85);
      scene.add(sconce);

      const neonStrip = new THREE.Mesh(
        new THREE.CylinderGeometry(0.54, 0.54, 0.22, 16),
        new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? '#ffd700' : '#ff2e93' })
      );
      neonStrip.position.set(px, 1.9, pz);
      scene.add(neonStrip);
    }

    // Overhead Grand Bally's / Binion's Multi-Tier Crystal Chandelier & Marquee
    const chandelier = new THREE.Group();
    chandelier.position.set(0, 7.6, 0);
    const bigRing = new THREE.Mesh(new THREE.TorusGeometry(3.5, 0.16, 14, 48), brassMat);
    bigRing.rotation.x = Math.PI / 2;
    chandelier.add(bigRing);

    // Sparkling 3-tier crystal prisms hanging below the marquee ring
    const tierRadii = [2.6, 1.8, 1.0];
    tierRadii.forEach((rad, tIdx) => {
      const y = -0.85 - tIdx * 0.62;
      const tRing = new THREE.Mesh(new THREE.TorusGeometry(rad, 0.07, 10, 36), brassMat);
      tRing.rotation.x = Math.PI / 2;
      tRing.position.y = y;
      chandelier.add(tRing);
      const count = 16 - tIdx * 4;
      for (let c = 0; c < count; c++) {
        const ca = (c / count) * Math.PI * 2;
        const drop = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), crystalMat);
        drop.position.set(Math.cos(ca) * rad, y - 0.22, Math.sin(ca) * rad);
        chandelier.add(drop);
      }
    });

    const marqueeTex = makeMarqueeTexture(
      `★ FLOOR ${initFloor.floor}: NANA MANIA ★`,
      `${initFloor.name.toUpperCase()} • ${initFloor.payoutMultiplier}x PAYOUTS`,
      initFloor.neonPrimary,
      '#ffd700'
    );
    const marqueeMats: THREE.MeshBasicMaterial[] = [];
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const mat = new THREE.MeshBasicMaterial({ map: marqueeTex, side: THREE.DoubleSide });
      marqueeMats.push(mat);
      const panel = new THREE.Mesh(new THREE.PlaneGeometry(5.8, 1.9), mat);
      panel.position.set(Math.sin(a) * 3.55, 0.2, Math.cos(a) * 3.55);
      panel.rotation.y = a;
      chandelier.add(panel);
    }
    scene.add(chandelier);
    floorThemeRefs.current = { floorMat, ambient, pinkLight, cyanLight, marqueeMats };

    // VIP High-Limit Velvet Lounge Backdrop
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

    // Motorized Spinning Central Slot Carousel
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
    const targetMap = new Map<
      string,
      { target: FloorInteractTarget; cabinetGroup: THREE.Object3D; onCarousel?: boolean }
    >();
    const spinningParts: { obj: THREE.Object3D; axis: 'y' | 'z'; speed: number }[] = [];
    slotOccupantMapRef.current.clear();

    // 1. Place all 8 Slot Machines (with seated 3D NPCs when occupied!)
    SLOT_MACHINES.forEach((machine) => {
      const { group: cab, occupantRig, occupiedSprite } = buildSlotCabinet(machine);
      const isOcc = Boolean(propsRef.current.occupiedSlots[machine.id]);
      occupantRig.root.visible = isOcc;
      occupiedSprite.visible = isOcc;
      slotOccupantMapRef.current.set(machine.id, { rig: occupantRig, sprite: occupiedSprite });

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

    // 2. Place all 6 Classic Table Games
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

    // 3. Place the 3D Golden Elevator
    const elevatorObj = buildGoldenElevator();
    elevatorObj.position.set(-12.2, 0, 12.2);
    elevatorObj.rotation.y = Math.PI * 0.78;
    elevatorObj.traverse((child) => {
      child.userData = { interactId: 'golden_elevator' };
      clickableMeshes.push(child);
    });
    scene.add(elevatorObj);
    targetMap.set('golden_elevator', {
      target: {
        kind: 'elevator',
        id: 'golden_elevator',
        name: 'Golden Tower Elevator',
        subtitle: 'Step inside & push your floor button (20 Floors!)',
        unlockLevel: 1,
        seatPos: new THREE.Vector3(),
        lookTarget: new THREE.Vector3(),
      },
      cabinetGroup: elevatorObj,
    });

    // 4. Place 3D Nana's 1988 Vegas Buffet & Beverage Lounge!
    const buffetObj = buildBuffetLounge();
    buffetObj.position.set(-13.2, 0, -11.2);
    buffetObj.rotation.y = Math.PI / 4;
    buffetObj.traverse((child) => {
      child.userData = { interactId: 'nana_buffet' };
      clickableMeshes.push(child);
    });
    scene.add(buffetObj);
    targetMap.set('nana_buffet', {
      target: {
        kind: 'buffet',
        id: 'nana_buffet',
        name: "Nana's 1988 Buffet & Bar",
        subtitle: 'Food & drinks to restore ⚡ Energy & clear cold-streak tilt!',
        unlockLevel: 1,
        seatPos: new THREE.Vector3(),
        lookTarget: new THREE.Vector3(),
      },
      cabinetGroup: buffetObj,
    });

    // 5. Place 3D Side Bonus Games Kiosk (Bonus Roulette & 5-Tier Vault!)
    const { group: sideObj, spinPart: sideSpin } = buildSideBonusKiosk();
    sideObj.position.set(12.2, 0, 12.2);
    sideObj.rotation.y = -Math.PI * 0.78;
    sideObj.traverse((child) => {
      child.userData = { interactId: 'side_bonus_kiosk' };
      clickableMeshes.push(child);
    });
    scene.add(sideObj);
    spinningParts.push({ obj: sideSpin, axis: 'y', speed: 1.5 });
    targetMap.set('side_bonus_kiosk', {
      target: {
        kind: 'side_bonus',
        id: 'side_bonus_kiosk',
        name: 'High-Risk Side Bonus Games',
        subtitle: '3D Bonus Roulette & 5-Tier Vault Climb (Win Huge or $0!)',
        unlockLevel: 1,
        seatPos: new THREE.Vector3(),
        lookTarget: new THREE.Vector3(),
      },
      cabinetGroup: sideObj,
    });

    // 6. Named Interactive 3D Lobby Strangers (5)
    const npcActors: {
      rig: CharacterRig;
      homeX: number;
      homeZ: number;
      phase: number;
      radius: number;
      speed: number;
    }[] = [];

    LOBBY_NPCS.forEach((npc, idx) => {
      const rig = buildCharacterRig({
        name: npc.name,
        build: idx % 2 === 0 ? 'classic' : 'slim',
        skinTone: npc.skinTone,
        hairStyle: idx === 0 ? 'big_perm' : idx === 1 ? 'pompadour' : idx === 2 ? 'sleek_bob' : 'flat_top',
        hairColor: npc.hairColor,
        outfitStyle: idx % 2 === 0 ? 'sequin_dress' : 'miami_suit',
        primaryColor: npc.outfitColor,
        accentColor: npc.accentColor,
        hat: idx === 1 ? 'fedora' : idx === 2 ? 'vegas_crown' : 'none',
        eyewear: idx % 2 === 1 ? 'aviators' : 'neon_shades',
        goldChain: true,
        aura: 'none',
      });
      rig.root.position.set(npc.homePos[0], 0, npc.homePos[1]);
      const badge = makeBadgeSprite(`💬 ${npc.name.split(' ')[0]}`, 'rgba(20,6,42,0.88)', '#00f5ff');
      badge.position.set(0, 2.38, 0);
      rig.root.add(badge);

      rig.root.traverse((child) => {
        child.userData = { interactId: npc.id };
        clickableMeshes.push(child);
      });
      scene.add(rig.root);

      npcActors.push({
        rig,
        homeX: npc.homePos[0],
        homeZ: npc.homePos[1],
        phase: idx * 1.4,
        radius: 1.5,
        speed: 0.4,
      });

      targetMap.set(npc.id, {
        target: {
          kind: 'npc',
          id: npc.id,
          name: `${npc.avatarEmoji} ${npc.name}`,
          subtitle: `${npc.role} — Tap to chat for hot tips & bonus comps!`,
          unlockLevel: 1,
          seatPos: new THREE.Vector3(),
          lookTarget: new THREE.Vector3(),
        },
        cabinetGroup: rig.root,
      });
    });

    // 7. Crowded Vegas Floor! 10 Additional Bustling 3D Guests Walking Around the Aisles!
    const crowdColors = ['#e11d48', '#2563eb', '#d97706', '#9333ea', '#059669', '#ec4899', '#0891b2', '#f59e0b'];
    const crowdSpots: [number, number][] = [
      [-6.8, -1.8],
      [-5.5, 1.8],
      [-8.5, 3.2],
      [5.8, -2.5],
      [6.5, 1.5],
      [0.8, 5.8],
      [-2.5, 6.2],
      [3.5, -6.8],
      [-4.2, -6.5],
      [8.2, 8.2],
    ];
    crowdSpots.forEach(([cx, cz], i) => {
      const rig = buildCharacterRig({
        name: `Guest${i}`,
        build: i % 3 === 0 ? 'bold' : i % 3 === 1 ? 'slim' : 'classic',
        skinTone: i % 2 === 0 ? '#e4b28d' : '#a66b47',
        hairStyle: i % 3 === 0 ? 'big_perm' : i % 3 === 1 ? 'flat_top' : 'classic_wave',
        hairColor: i % 2 === 0 ? '#1b1411' : '#854d27',
        outfitStyle: i % 2 === 0 ? 'neon_bomber' : 'miami_suit',
        primaryColor: crowdColors[i % crowdColors.length],
        accentColor: '#ffd700',
        hat: i % 4 === 0 ? 'fedora' : 'none',
        eyewear: i % 2 === 0 ? 'aviators' : 'none',
        goldChain: i % 2 === 0,
        aura: 'none',
      });
      rig.root.position.set(cx, 0, cz);
      scene.add(rig.root);
      npcActors.push({
        rig,
        homeX: cx,
        homeZ: cz,
        phase: i * 0.9,
        radius: 2.1,
        speed: 0.55 + (i % 3) * 0.14,
      });
    });

    // 8. Patrolling 3D Pit Boss
    const pitBossRig = buildCharacterRig({
      name: 'Pit Boss Sal',
      build: 'bold',
      skinTone: '#d99b72',
      hairStyle: 'classic_wave',
      hairColor: '#1b1411',
      outfitStyle: 'velvet_tux',
      primaryColor: '#141020',
      accentColor: '#ff2e63',
      hat: 'fedora',
      eyewear: 'aviators',
      goldChain: true,
      aura: 'none',
    });
    const pbBadge = makeBadgeSprite('🕵️ PIT BOSS', 'rgba(80,6,24,0.9)', '#ff2e63');
    pbBadge.position.set(0, 2.45, 0);
    pitBossRig.root.add(pbBadge);
    pitBossRig.root.position.set(8.8, 0, 0);
    scene.add(pitBossRig.root);

    const hotBeacon = makeBadgeSprite('🔥 HOT MACHINE!', 'rgba(130,22,0,0.92)', '#ffd700');
    hotBeacon.visible = false;
    scene.add(hotBeacon);
    hotBeaconRef.current = hotBeacon;

    const refreshTargetWorldCoords = () => {
      targetMap.forEach(({ target, cabinetGroup }) => {
        const zOff =
          target.kind === 'slot'
            ? 1.48
            : target.kind === 'table'
            ? 1.85
            : target.kind === 'elevator' || target.kind === 'buffet' || target.kind === 'side_bonus'
            ? 2.1
            : 1.5;
        const localSeat = new THREE.Vector3(0, 0, zOff);
        const localLook = new THREE.Vector3(0, 1.2, 0);
        cabinetGroup.updateWorldMatrix(true, false);
        target.seatPos.copy(localSeat).applyMatrix4(cabinetGroup.matrixWorld);
        target.lookTarget.copy(localLook).applyMatrix4(cabinetGroup.matrixWorld);
      });
    };
    refreshTargetWorldCoords();

    // Player 3D Avatar
    const playerContainer = new THREE.Group();
    playerContainer.position.set(0, 0, 7.8);
    scene.add(playerContainer);
    playerContainerRef.current = playerContainer;
    const initialRig = buildCharacterRig(propsRef.current.character);
    playerContainer.add(initialRig.root);
    playerRigRef.current = initialRig;

    const destRing = new THREE.Mesh(
      new THREE.RingGeometry(0.32, 0.48, 24),
      new THREE.MeshBasicMaterial({ color: '#00f5ff', side: THREE.DoubleSide, transparent: true, opacity: 0 })
    );
    destRing.rotation.x = -Math.PI / 2;
    destRing.position.y = 0.04;
    scene.add(destRing);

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

    let handledExternalWalkId: string | null = null;
    const clock = new THREE.Clock();
    let rafId = 0;

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(0.05, clock.getDelta());
      const elapsed = clock.getElapsedTime();

      const seatedEntry = propsRef.current.seatedTargetId
        ? targetMap.get(propsRef.current.seatedTargetId)
        : undefined;
      if (!seatedEntry?.onCarousel) {
        carouselGroup.rotation.y += dt * 0.14;
      }
      chandelier.rotation.y -= dt * 0.22;

      spinningParts.forEach((p) => {
        p.obj.rotation[p.axis] += dt * p.speed;
      });

      spotCones.forEach((c) => {
        c.mesh.rotation.z = Math.sin(elapsed * c.speed + c.offset) * 0.42;
        c.mesh.rotation.x = Math.cos(elapsed * c.speed * 0.8 + c.offset) * 0.35;
      });

      // Animate seated NPC gamblers actively playing occupied slot machines!
      slotOccupantMapRef.current.forEach(({ rig }) => {
        if (rig.root.visible) {
          animateCharacterRig(rig, elapsed, 0, true, false);
        }
      });

      // Animate bustling lobby crowd & named strangers!
      npcActors.forEach((actor) => {
        const angle = elapsed * actor.speed + actor.phase;
        const nx = actor.homeX + Math.cos(angle) * actor.radius;
        const nz = actor.homeZ + Math.sin(angle * 0.85) * actor.radius;
        const dx = nx - actor.rig.root.position.x;
        const dz = nz - actor.rig.root.position.z;
        actor.rig.root.position.x = nx;
        actor.rig.root.position.z = nz;
        if (Math.hypot(dx, dz) > 0.001) {
          actor.rig.root.rotation.y = Math.atan2(dx, dz);
        }
        animateCharacterRig(actor.rig, elapsed + actor.phase, 1.9, false, false);
      });

      // Patrol 3D Pit Boss
      const pbZ = Math.sin(elapsed * 0.45) * 6.5;
      const pbX = 8.4 + Math.cos(elapsed * 0.45) * 1.1;
      const pbDz = pbZ - pitBossRig.root.position.z;
      const pbDx = pbX - pitBossRig.root.position.x;
      pitBossRig.root.position.set(pbX, 0, pbZ);
      pitBossRig.root.rotation.y = Math.atan2(pbDx, pbDz);
      animateCharacterRig(pitBossRig, elapsed, 2.2, false, false);

      const hotId = propsRef.current.hotGameId;
      if (hotId && targetMap.has(hotId) && hotBeaconRef.current) {
        const entry = targetMap.get(hotId)!;
        const worldPos = new THREE.Vector3();
        entry.cabinetGroup.getWorldPosition(worldPos);
        hotBeaconRef.current.position.set(worldPos.x, 3.85 + Math.sin(elapsed * 4) * 0.18, worldPos.z);
        hotBeaconRef.current.visible = true;
      } else if (hotBeaconRef.current) {
        hotBeaconRef.current.visible = false;
      }

      if (burstTimerRef.current > 0) {
        burstTimerRef.current -= dt;
        pinkLight.intensity = 52 + Math.sin(elapsed * 22) * 32;
        cyanLight.intensity = 52 + Math.cos(elapsed * 22) * 32;
        centerLight.intensity = 65 + Math.sin(elapsed * 16) * 28;
      } else {
        pinkLight.intensity = 36 + Math.sin(elapsed * 1.8) * 6;
        cyanLight.intensity = 36 + Math.cos(elapsed * 1.6) * 6;
        centerLight.intensity = 44;
      }

      refreshTargetWorldCoords();

      const extId = propsRef.current.walkToTargetId;
      if (extId && extId !== handledExternalWalkId && targetMap.has(extId)) {
        handledExternalWalkId = extId;
        const entry = targetMap.get(extId)!;
        pendingTargetId = extId;
        walkGoal = entry.target.seatPos.clone();
      } else if (!extId) {
        handledExternalWalkId = null;
      }

      let moveSpeed = 0;
      const isSeated = Boolean(
        propsRef.current.seatedTargetId &&
          seatedEntry &&
          (seatedEntry.target.kind === 'slot' || seatedEntry.target.kind === 'table')
      );

      // Tired players walk noticeably slower until they eat at Nana's Buffet!
      const staminaFactor = propsRef.current.playerEnergy < 15 ? 0.56 : 1.0;

      if (isSeated && seatedEntry) {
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
          const sinY = Math.sin(camYaw);
          const cosY = Math.cos(camYaw);
          const wx = nx * cosY + ny * sinY;
          const wz = -nx * sinY + ny * cosY;
          const walkVel = 7.4 * staminaFactor * clampedMag;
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
          if (dist < 0.72) {
            playerContainer.position.x = walkGoal.x;
            playerContainer.position.z = walkGoal.z;
            const reachedId = pendingTargetId;
            walkGoal = null;
            pendingTargetId = null;
            if (reachedId && targetMap.has(reachedId)) {
              propsRef.current.onWalkComplete(targetMap.get(reachedId)!.target);
            }
          } else {
            delta.normalize();
            const walkSpd = 8.2 * staminaFactor;
            const step = Math.min(dist, walkSpd * dt);
            playerContainer.position.x += delta.x * step;
            playerContainer.position.z += delta.z * step;
            playerContainer.rotation.y = Math.atan2(delta.x, delta.z);
            moveSpeed = walkSpd;
          }
        }

        // Gentle crowd jostle pushback so weaving through the busy floor feels alive!
        for (const actor of npcActors) {
          const dx = playerContainer.position.x - actor.rig.root.position.x;
          const dz = playerContainer.position.z - actor.rig.root.position.z;
          const d = Math.hypot(dx, dz);
          if (d > 0.01 && d < 0.95) {
            const push = (0.95 - d) * 0.45;
            playerContainer.position.x += (dx / d) * push;
            playerContainer.position.z += (dz / d) * push;
          }
        }

        const radial = Math.hypot(playerContainer.position.x, playerContainer.position.z);
        if (radial > 19.6) {
          playerContainer.position.x *= 19.6 / radial;
          playerContainer.position.z *= 19.6 / radial;
        }
        const targetY = radial < 4.7 ? 0.24 : 0;
        playerContainer.position.y += (targetY - playerContainer.position.y) * 0.2;
      }

      const dMat = destRing.material as THREE.MeshBasicMaterial;
      if (dMat.opacity > 0.01) {
        dMat.opacity = Math.max(0, dMat.opacity - dt * 1.1);
        destRing.rotation.z = elapsed * 2;
      }

      if (playerRigRef.current) {
        animateCharacterRig(
          playerRigRef.current,
          elapsed,
          moveSpeed,
          isSeated,
          propsRef.current.character.aura === 'nana_rainbow'
        );
      }

      if (propsRef.current.floorSpinCam && !isDragging) {
        camYaw += dt * 0.28;
      }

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

      let nearest: FloorInteractTarget | null = null;
      let nearestDist = 3.3;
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
