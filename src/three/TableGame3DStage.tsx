import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';

// =========================================================================
// 1. REAL 3D CASINO DICE STAGE (Craps — Big 3D Dice + Shake-to-Roll!)
// =========================================================================
function makeDieFaceTexture(pips: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  // Classic 1980s Vegas ruby casino die face
  const grad = ctx.createRadialGradient(128, 128, 20, 128, 128, 170);
  grad.addColorStop(0, '#e61c3d');
  grad.addColorStop(1, '#7a061b');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = 'rgba(255,215,0,0.65)';
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, 240, 240);

  const coords: Record<number, [number, number][]> = {
    1: [[128, 128]],
    2: [[68, 68], [188, 188]],
    3: [[68, 68], [128, 128], [188, 188]],
    4: [[68, 68], [188, 68], [68, 188], [188, 188]],
    5: [[68, 68], [188, 68], [128, 128], [68, 188], [188, 188]],
    6: [[68, 64], [188, 64], [68, 128], [188, 128], [68, 192], [188, 192]],
  };

  (coords[pips] ?? coords[1]).forEach(([x, y]) => {
    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = 'rgba(0,0,0,0.6)';
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.arc(x, y, 24, 0, Math.PI * 2);
    ctx.fill();
  });

  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

// BoxGeometry material index order: [+x (0), -x (1), +y (2), -y (3), +z (4), -z (5)]
// Map faces: +x=3, -x=4, +y=1, -y=6, +z=2, -z=5  (opposite faces sum to 7!)
function rotationForTopFace(face: number): THREE.Euler {
  switch (face) {
    case 1:
      return new THREE.Euler(0, 0, 0); // +y is up
    case 6:
      return new THREE.Euler(Math.PI, 0, 0); // -y is up
    case 2:
      return new THREE.Euler(-Math.PI / 2, 0, 0); // +z rotated to +y
    case 5:
      return new THREE.Euler(Math.PI / 2, 0, 0); // -z rotated to +y
    case 3:
      return new THREE.Euler(0, 0, Math.PI / 2); // +x rotated to +y
    case 4:
      return new THREE.Euler(0, 0, -Math.PI / 2); // -x rotated to +y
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
    scene.background = new THREE.Color('#062919');

    const camera = new THREE.PerspectiveCamera(42, host.clientWidth / Math.max(1, host.clientHeight), 0.1, 40);
    camera.position.set(0, 4.9, 5.2);
    camera.lookAt(0, 0.4, 0);

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(host.clientWidth, host.clientHeight);
    renderer.shadowMap.enabled = true;
    host.appendChild(renderer.domElement);

    scene.add(new THREE.AmbientLight('#d4ffe8', 0.9));
    const spot = new THREE.DirectionalLight('#fff4cc', 1.6);
    spot.position.set(3, 8, 4);
    spot.castShadow = true;
    scene.add(spot);
    scene.add(new THREE.PointLight('#ff2e93', 14, 16).translateX(-4).translateY(3));
    scene.add(new THREE.PointLight('#00f5ff', 14, 16).translateX(4).translateY(3));

    // 3D Green Craps Pit Felt & Mahogany Walls
    const felt = new THREE.Mesh(
      new THREE.BoxGeometry(8.5, 0.2, 5.2),
      new THREE.MeshStandardMaterial({ color: '#0c5c36', roughness: 0.88 })
    );
    felt.position.y = -0.1;
    felt.receiveShadow = true;
    scene.add(felt);

    const wallMat = new THREE.MeshStandardMaterial({ color: '#471f0e', roughness: 0.4, metalness: 0.2 });
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(8.8, 1.1, 0.35), wallMat);
    backWall.position.set(0, 0.45, -2.5);
    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.35, 1.1, 5.4), wallMat);
    leftWall.position.set(-4.2, 0.45, 0);
    const rightWall = leftWall.clone();
    rightWall.position.x = 4.2;
    scene.add(backWall, leftWall, rightWall);

    // Build two BIG 3D Casino Dice!
    const faceOrder = [3, 4, 1, 6, 2, 5];
    const dieMats = faceOrder.map(
      (n) =>
        new THREE.MeshStandardMaterial({
          map: makeDieFaceTexture(n),
          roughness: 0.18,
          metalness: 0.15,
        })
    );
    const dieGeo = new THREE.BoxGeometry(1.38, 1.38, 1.38);
    const die1 = new THREE.Mesh(dieGeo, dieMats);
    die1.castShadow = true;
    die1.position.set(-1.15, 0.69, 0.2);

    const die2 = new THREE.Mesh(dieGeo, dieMats);
    die2.castShadow = true;
    die2.position.set(1.15, 0.69, -0.1);
    scene.add(die1, die2);

    let lastNonce = -1;
    let rollProgress = 1;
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
        // Violent hand-shake / phone-shake rattle in mid-air!
        die1.position.set(
          -1.05 + Math.sin(t * 38) * 0.45,
          1.75 + Math.abs(Math.cos(t * 32)) * 0.65,
          Math.cos(t * 34) * 0.45
        );
        die2.position.set(
          1.05 + Math.cos(t * 40) * 0.45,
          1.85 + Math.abs(Math.sin(t * 35)) * 0.65,
          Math.sin(t * 36) * 0.45
        );
        die1.rotation.set(t * 14, t * 11, t * 9);
        die2.rotation.set(t * 12, t * 15, t * 10);
      } else if (isRolling || rollProgress < 1) {
        rollProgress = Math.min(1, rollProgress + dt * 1.15);
        const bounce = Math.abs(Math.sin(rollProgress * Math.PI * 3.5)) * (1 - rollProgress) * 2.1;
        die1.position.set(
          -1.15 - (1 - rollProgress) * 1.2 * Math.cos(rollProgress * 5),
          0.69 + bounce,
          0.18 + (1 - rollProgress) * 0.8
        );
        die2.position.set(
          1.15 + (1 - rollProgress) * 1.1 * Math.sin(rollProgress * 5),
          0.69 + bounce * 0.85,
          -0.12 - (1 - rollProgress) * 0.7
        );

        const target1 = rotationForTopFace(dVals[0]);
        const target2 = rotationForTopFace(dVals[1]);
        const spinRemain = (1 - rollProgress) * Math.PI * 6;
        die1.rotation.set(target1.x + spinRemain, target1.y + spinRemain * 0.6, target1.z);
        die2.rotation.set(target2.x + spinRemain * 1.1, target2.y - spinRemain * 0.5, target2.z);
      } else {
        // Resting cleanly on exact rolled numbers with gentle dramatic breathing
        const target1 = rotationForTopFace(dVals[0]);
        const target2 = rotationForTopFace(dVals[1]);
        die1.position.lerp(new THREE.Vector3(-1.15, 0.69, 0.15), 0.2);
        die2.position.lerp(new THREE.Vector3(1.15, 0.69, -0.1), 0.2);
        die1.rotation.set(target1.x, target1.y + 0.14, target1.z);
        die2.rotation.set(target2.x, target2.y - 0.18, target2.z);
      }

      renderer.render(scene, camera);
    };
    animate();

    const onResize = () => {
      if (!host) return;
      camera.aspect = host.clientWidth / Math.max(1, host.clientHeight);
      camera.updateProjectionMatrix();
      renderer.setSize(host.clientWidth, host.clientHeight);
    };
    window.addEventListener('resize', onResize);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', onResize);
      renderer.dispose();
      if (renderer.domElement.parentNode === host) host.removeChild(renderer.domElement);
    };
  }, []);

  return <div ref={hostRef} className="stage-3d-viewport craps-3d" />;
};

// =========================================================================
// 2. REAL 3D SPINNING ROULETTE WHEEL & IVORY BALL STAGE
// =========================================================================
const ROULETTE_REDS = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);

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
    scene.background = new THREE.Color(bonusMode ? '#1b0633' : '#092e1d');

    const camera = new THREE.PerspectiveCamera(42, host.clientWidth / Math.max(1, host.clientHeight), 0.1, 40);
    camera.position.set(0, 4.7, 4.2);
    camera.lookAt(0, 0.1, 0);

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(host.clientWidth, host.clientHeight);
    host.appendChild(renderer.domElement);

    scene.add(new THREE.AmbientLight('#ffe8ff', 0.95));
    const key = new THREE.DirectionalLight('#fff2cc', 1.6);
    key.position.set(4, 8, 4);
    scene.add(key);
    scene.add(new THREE.PointLight('#ff2e93', 18, 16).translateX(-3.5).translateY(3));
    scene.add(new THREE.PointLight('#00f5ff', 18, 16).translateX(3.5).translateY(3));

    const woodMat = new THREE.MeshStandardMaterial({ color: '#4d1e0a', roughness: 0.3, metalness: 0.25 });
    const brassMat = new THREE.MeshStandardMaterial({ color: '#ffd700', roughness: 0.2, metalness: 0.9 });

    // Outer Mahogany Bowl
    const outerBowl = new THREE.Mesh(new THREE.CylinderGeometry(2.45, 2.7, 0.55, 42), woodMat);
    outerBowl.position.y = -0.05;
    scene.add(outerBowl);

    const brassRim = new THREE.Mesh(new THREE.TorusGeometry(2.38, 0.09, 12, 48), brassMat);
    brassRim.rotation.x = Math.PI / 2;
    brassRim.position.y = 0.24;
    scene.add(brassRim);

    // Spinning Pocket Rotor
    const rotor = new THREE.Group();
    const rotorBase = new THREE.Mesh(new THREE.CylinderGeometry(1.88, 1.95, 0.32, 37), brassMat);
    rotorBase.position.y = 0.12;
    rotor.add(rotorBase);

    const pockets = bonusMode ? 16 : 37;
    for (let i = 0; i < pockets; i++) {
      const a = (i / pockets) * Math.PI * 2;
      const color = bonusMode
        ? i % 3 === 0
          ? '#141322'
          : i === 0
          ? '#ffd700'
          : i % 2 === 0
          ? '#ff2e93'
          : '#00d9ff'
        : i === 0
        ? '#0d8a47'
        : ROULETTE_REDS.has(i)
        ? '#c81d38'
        : '#141322';
      const wedge = new THREE.Mesh(
        new THREE.BoxGeometry(0.18, 0.08, 0.52),
        new THREE.MeshStandardMaterial({ color, roughness: 0.35 })
      );
      wedge.position.set(Math.sin(a) * 1.52, 0.31, Math.cos(a) * 1.52);
      wedge.rotation.y = a;
      rotor.add(wedge);
    }

    // Center Brass Turret & Finial
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.75, 0.65, 24), brassMat);
    cone.position.y = 0.52;
    const cross1 = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.08, 0.08), brassMat);
    cross1.position.y = 0.72;
    const cross2 = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 1.05), brassMat);
    cross2.position.y = 0.72;
    rotor.add(cone, cross1, cross2);
    scene.add(rotor);

    // 3D Ivory Roulette Ball
    const ball = new THREE.Mesh(
      new THREE.SphereGeometry(0.13, 16, 16),
      new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.1, metalness: 0.2 })
    );
    ball.position.set(1.52, 0.42, 0);
    scene.add(ball);

    let ballAngle = 0;
    let ballRadius = 1.52;
    let spinT = 1;
    let lastNonce = -1;
    const clock = new THREE.Clock();
    let raf = 0;

    const animate = () => {
      raf = requestAnimationFrame(animate);
      const dt = Math.min(0.05, clock.getDelta());
      const { spinning: isSpinning, spinNonce: nonce } = propsRef.current;

      if (nonce !== lastNonce) {
        lastNonce = nonce;
        spinT = 0;
      }

      if (isSpinning || spinT < 1) {
        spinT = Math.min(1, spinT + dt * 0.48);
        const wheelSpeed = 5.5 * (1 - spinT * 0.78) + 0.4;
        rotor.rotation.y += dt * wheelSpeed;
        const ballSpeed = -12.5 * (1 - spinT * 0.85);
        ballAngle += dt * ballSpeed;
        // Ball starts on outer rim (2.15) then drops inward into pocket (1.52) with bounce!
        const dropPhase = Math.max(0, (spinT - 0.52) / 0.48);
        ballRadius = 2.15 - dropPhase * 0.63;
        const bounce = dropPhase > 0 && dropPhase < 0.9 ? Math.abs(Math.sin(dropPhase * Math.PI * 4)) * 0.22 : 0;
        ball.position.set(Math.sin(ballAngle) * ballRadius, 0.42 + bounce, Math.cos(ballAngle) * ballRadius);
      } else {
        rotor.rotation.y += dt * 0.45;
        ballAngle += dt * 0.45;
        ball.position.set(Math.sin(ballAngle) * 1.52, 0.42, Math.cos(ballAngle) * 1.52);
      }

      renderer.render(scene, camera);
    };
    animate();

    const onResize = () => {
      if (!host) return;
      camera.aspect = host.clientWidth / Math.max(1, host.clientHeight);
      camera.updateProjectionMatrix();
      renderer.setSize(host.clientWidth, host.clientHeight);
    };
    window.addEventListener('resize', onResize);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', onResize);
      renderer.dispose();
      if (renderer.domElement.parentNode === host) host.removeChild(renderer.domElement);
    };
  }, [bonusMode]);

  return <div ref={hostRef} className="stage-3d-viewport roulette-3d" />;
};

// =========================================================================
// 3. REAL 3D PLAYING CARDS & CHIP STACK STAGE (Blackjack / Baccarat / Poker)
// =========================================================================
function makeCardTexture(rank: string, suit: string, faceDown: boolean): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 160;
  c.height = 224;
  const ctx = c.getContext('2d')!;

  if (faceDown) {
    ctx.fillStyle = '#5a0c3d';
    ctx.fillRect(0, 0, 160, 224);
    ctx.strokeStyle = '#ffd700';
    ctx.lineWidth = 10;
    ctx.strokeRect(8, 8, 144, 208);
    ctx.fillStyle = '#ffd700';
    ctx.font = '900 68px system-ui';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('★', 80, 112);
  } else {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, 160, 224);
    ctx.strokeStyle = '#d4d4e6';
    ctx.lineWidth = 6;
    ctx.strokeRect(4, 4, 152, 216);
    const isRed = suit === '♥' || suit === '♦';
    ctx.fillStyle = isRed ? '#d91c3c' : '#141422';
    ctx.font = '900 44px system-ui';
    ctx.textAlign = 'left';
    ctx.fillText(rank, 16, 48);
    ctx.font = '900 72px system-ui';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(suit, 80, 128);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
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

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#071d14');

    const camera = new THREE.PerspectiveCamera(42, host.clientWidth / Math.max(1, host.clientHeight), 0.1, 40);
    camera.position.set(0, 4.3, 4.4);
    camera.lookAt(0, 0, 0);

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(host.clientWidth, host.clientHeight);
    host.appendChild(renderer.domElement);

    scene.add(new THREE.AmbientLight('#ffffff', 0.95));
    const key = new THREE.DirectionalLight('#fff2cc', 1.4);
    key.position.set(3, 7, 5);
    scene.add(key);

    // 3D Felt Table Surface
    const felt = new THREE.Mesh(
      new THREE.BoxGeometry(9.5, 0.2, 5.4),
      new THREE.MeshStandardMaterial({ color: feltColor, roughness: 0.85 })
    );
    felt.position.y = -0.12;
    scene.add(felt);

    // 3D Acrylic Card Shoe on top-right
    const shoe = new THREE.Mesh(
      new THREE.BoxGeometry(1.1, 0.72, 1.4),
      new THREE.MeshStandardMaterial({ color: '#1b102e', roughness: 0.2, metalness: 0.5 })
    );
    shoe.position.set(3.4, 0.35, -1.5);
    shoe.rotation.y = -0.35;
    scene.add(shoe);

    // 3D Stacked Casino Chips!
    const chips = Math.min(10, Math.max(1, chipCount));
    for (let i = 0; i < chips; i++) {
      const chip = new THREE.Mesh(
        new THREE.CylinderGeometry(0.32, 0.32, 0.09, 20),
        new THREE.MeshStandardMaterial({
          color: i % 2 === 0 ? '#ff2e93' : '#ffd700',
          roughness: 0.3,
          metalness: 0.4,
        })
      );
      chip.position.set(-3.1, 0.05 + i * 0.095, 1.15);
      scene.add(chip);
    }

    // 3D Textured Playing Cards with Deal-In Slide & Flip animation!
    const cardMeshes: { mesh: THREE.Mesh; targetPos: THREE.Vector3; delay: number }[] = [];
    const buildRow = (arr: Card3DItem[], z: number) => {
      const spacing = 1.08;
      const startX = -((arr.length - 1) * spacing) / 2;
      arr.forEach((c, idx) => {
        const frontMat = new THREE.MeshStandardMaterial({
          map: makeCardTexture(c.rank, c.suit, Boolean(c.hidden)),
          roughness: 0.35,
        });
        const backMat = new THREE.MeshStandardMaterial({
          map: makeCardTexture('', '', true),
          roughness: 0.4,
        });
        const edgeMat = new THREE.MeshStandardMaterial({ color: '#f3f4f6' });
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.03, 1.32), [
          edgeMat,
          edgeMat,
          frontMat,
          backMat,
          edgeMat,
          edgeMat,
        ]);
        mesh.position.set(3.2, 0.65, -1.4);
        mesh.rotation.z = Math.PI; // start flipped face down
        scene.add(mesh);
        cardMeshes.push({
          mesh,
          targetPos: new THREE.Vector3(startX + idx * spacing, 0.04 + idx * 0.015, z),
          delay: idx * 0.08,
        });
      });
    };

    buildRow(topCards, -1.05);
    buildRow(bottomCards, 0.95);

    const clock = new THREE.Clock();
    let raf = 0;

    const animate = () => {
      raf = requestAnimationFrame(animate);
      const elapsed = clock.getElapsedTime();
      cardMeshes.forEach(({ mesh, targetPos, delay }) => {
        const p = Math.min(1, Math.max(0, (elapsed - delay) * 3.4));
        const eased = 1 - Math.pow(1 - p, 3);
        mesh.position.lerpVectors(new THREE.Vector3(3.2, 0.65, -1.4), targetPos, eased);
        mesh.rotation.z = Math.PI * (1 - eased);
        mesh.rotation.x = 0.08 * (1 - eased);
      });
      renderer.render(scene, camera);
    };
    animate();

    const onResize = () => {
      if (!host) return;
      camera.aspect = host.clientWidth / Math.max(1, host.clientHeight);
      camera.updateProjectionMatrix();
      renderer.setSize(host.clientWidth, host.clientHeight);
    };
    window.addEventListener('resize', onResize);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', onResize);
      renderer.dispose();
      if (renderer.domElement.parentNode === host) host.removeChild(renderer.domElement);
    };
  }, [topCards, bottomCards, feltColor, chipCount]);

  return <div ref={hostRef} className="stage-3d-viewport cards-3d" />;
};

// =========================================================================
// 4. REAL 3D UPRIGHT BIG SIX MONEY WHEEL STAGE
// =========================================================================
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
    scene.background = new THREE.Color('#1d0636');

    const camera = new THREE.PerspectiveCamera(44, host.clientWidth / Math.max(1, host.clientHeight), 0.1, 40);
    camera.position.set(0, 0.3, 5.4);
    camera.lookAt(0, 0, 0);

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(host.clientWidth, host.clientHeight);
    host.appendChild(renderer.domElement);

    scene.add(new THREE.AmbientLight('#ffe8ff', 1.0));
    const key = new THREE.DirectionalLight('#fff2cc', 1.6);
    key.position.set(3, 5, 6);
    scene.add(key);

    const brassMat = new THREE.MeshStandardMaterial({ color: '#ffd700', roughness: 0.2, metalness: 0.9 });
    const wheelGroup = new THREE.Group();
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(2.05, 2.05, 0.22, 32), brassMat);
    disc.rotation.x = Math.PI / 2;
    wheelGroup.add(disc);

    const colors = ['#0ea5e9', '#10b981', '#f59e0b', '#ec4899', '#8b5cf6', '#ef4444', '#ffd700', '#00f5ff'];
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const spoke = new THREE.Mesh(
        new THREE.BoxGeometry(0.24, 1.75, 0.26),
        new THREE.MeshStandardMaterial({ color: colors[i % colors.length], roughness: 0.35 })
      );
      spoke.position.set(Math.cos(a) * 0.92, Math.sin(a) * 0.92, 0.02);
      spoke.rotation.z = a - Math.PI / 2;
      wheelGroup.add(spoke);

      const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.36, 8), brassMat);
      pin.rotation.x = Math.PI / 2;
      pin.position.set(Math.cos(a) * 1.92, Math.sin(a) * 1.92, 0.14);
      wheelGroup.add(pin);
    }

    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.36, 20), brassMat);
    hub.rotation.x = Math.PI / 2;
    wheelGroup.add(hub);
    scene.add(wheelGroup);

    // Top Flapper Pointer
    const flapper = new THREE.Mesh(
      new THREE.ConeGeometry(0.18, 0.52, 6),
      new THREE.MeshStandardMaterial({ color: '#ff2e93', emissive: '#ff2e93', emissiveIntensity: 0.4 })
    );
    flapper.position.set(0, 2.18, 0.24);
    flapper.rotation.z = Math.PI;
    scene.add(flapper);

    let spinT = 1;
    let lastNonce = -1;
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

      if (isSpin || spinT < 1) {
        spinT = Math.min(1, spinT + dt * 0.42);
        const vel = 12 * (1 - spinT * 0.9) + 0.2;
        wheelGroup.rotation.z -= dt * vel;
        flapper.rotation.z = Math.PI + Math.sin(t * 40) * 0.35 * (1 - spinT);
      } else {
        wheelGroup.rotation.z -= dt * 0.25;
        flapper.rotation.z = Math.PI;
      }

      renderer.render(scene, camera);
    };
    animate();

    const onResize = () => {
      if (!host) return;
      camera.aspect = host.clientWidth / Math.max(1, host.clientHeight);
      camera.updateProjectionMatrix();
      renderer.setSize(host.clientWidth, host.clientHeight);
    };
    window.addEventListener('resize', onResize);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', onResize);
      renderer.dispose();
      if (renderer.domElement.parentNode === host) host.removeChild(renderer.domElement);
    };
  }, []);

  return <div ref={hostRef} className="stage-3d-viewport wheel-3d" />;
};
