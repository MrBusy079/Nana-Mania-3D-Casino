import * as THREE from 'three';
import type { CharacterConfig } from '../types/casino';

export interface CharacterRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  headGroup: THREE.Group;
  auraMesh: THREE.Mesh | null;
}

export function buildCharacterRig(config: CharacterConfig): CharacterRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const widthScale = config.build === 'slim' ? 0.86 : config.build === 'bold' ? 1.18 : 1.0;
  const heightScale = config.build === 'slim' ? 1.02 : config.build === 'bold' ? 1.04 : 1.0;

  const skinMat = new THREE.MeshStandardMaterial({
    color: config.skinTone,
    roughness: 0.65,
    metalness: 0.05,
  });
  const primaryMat = new THREE.MeshStandardMaterial({
    color: config.primaryColor,
    roughness: 0.4,
    metalness: 0.25,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: config.accentColor,
    roughness: 0.3,
    metalness: 0.45,
    emissive: new THREE.Color(config.accentColor),
    emissiveIntensity: 0.18,
  });
  const pantsMat = new THREE.MeshStandardMaterial({
    color: config.outfitStyle === 'velvet_tux' ? '#161124' : '#1e1b2e',
    roughness: 0.7,
  });
  const shoeMat = new THREE.MeshStandardMaterial({
    color: '#121218',
    roughness: 0.35,
    metalness: 0.3,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: config.hairColor,
    roughness: 0.6,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: '#ffd700',
    roughness: 0.2,
    metalness: 0.9,
    emissive: '#7a5200',
    emissiveIntensity: 0.25,
  });

  // Legs (pivoted at hip y = 0.78)
  const makeLeg = (xOffset: number) => {
    const hip = new THREE.Group();
    hip.position.set(xOffset * widthScale, 0.78 * heightScale, 0);

    const legGeo = new THREE.CylinderGeometry(0.11 * widthScale, 0.095 * widthScale, 0.68 * heightScale, 12);
    const legMesh = new THREE.Mesh(legGeo, config.outfitStyle === 'miami_suit' ? primaryMat : pantsMat);
    legMesh.position.y = -0.34 * heightScale;
    legMesh.castShadow = true;
    hip.add(legMesh);

    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.17 * widthScale, 0.11, 0.28), shoeMat);
    shoe.position.set(0, -0.71 * heightScale, 0.05);
    shoe.castShadow = true;
    hip.add(shoe);

    return hip;
  };

  const leftLeg = makeLeg(-0.15);
  const rightLeg = makeLeg(0.15);
  bodyGroup.add(leftLeg, rightLeg);

  // Torso
  const torsoHeight = 0.7 * heightScale;
  const torso = new THREE.Mesh(
    new THREE.BoxGeometry(0.54 * widthScale, torsoHeight, 0.3 * widthScale),
    primaryMat
  );
  torso.position.y = 1.12 * heightScale;
  torso.castShadow = true;
  bodyGroup.add(torso);

  // Retro outfit details
  if (config.outfitStyle === 'sequin_dress') {
    const skirt = new THREE.Mesh(
      new THREE.ConeGeometry(0.38 * widthScale, 0.56 * heightScale, 16),
      primaryMat
    );
    skirt.position.y = 0.78 * heightScale;
    skirt.castShadow = true;
    bodyGroup.add(skirt);

    const belt = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28 * widthScale, 0.28 * widthScale, 0.07, 16),
      accentMat
    );
    belt.position.y = 0.96 * heightScale;
    bodyGroup.add(belt);
  } else {
    // Shirt V-neck / lapel stripe
    const shirt = new THREE.Mesh(
      new THREE.BoxGeometry(0.22 * widthScale, torsoHeight * 0.88, 0.32 * widthScale),
      accentMat
    );
    shirt.position.y = 1.13 * heightScale;
    bodyGroup.add(shirt);

    if (config.outfitStyle === 'velvet_tux' || config.outfitStyle === 'gold_blazer') {
      const bowtie = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.07, 0.06), goldMat);
      bowtie.position.set(0, 1.42 * heightScale, 0.16 * widthScale);
      bodyGroup.add(bowtie);
    }
    if (config.outfitStyle === 'neon_bomber') {
      const stripe = new THREE.Mesh(
        new THREE.BoxGeometry(0.58 * widthScale, 0.1, 0.33 * widthScale),
        accentMat
      );
      stripe.position.y = 0.85 * heightScale;
      bodyGroup.add(stripe);
    }
  }

  // Gold chain
  if (config.goldChain) {
    const chain = new THREE.Mesh(new THREE.TorusGeometry(0.14 * widthScale, 0.022, 8, 20), goldMat);
    chain.rotation.x = Math.PI / 2.2;
    chain.position.set(0, 1.38 * heightScale, 0.08 * widthScale);
    bodyGroup.add(chain);
  }

  // Arms (pivoted at shoulders)
  const makeArm = (xOffset: number) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(xOffset * widthScale, 1.4 * heightScale, 0);

    const sleeve = new THREE.Mesh(
      new THREE.CylinderGeometry(0.095 * widthScale, 0.08 * widthScale, 0.56 * heightScale, 10),
      primaryMat
    );
    sleeve.position.y = -0.25 * heightScale;
    sleeve.castShadow = true;
    shoulder.add(sleeve);

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 10), skinMat);
    hand.position.y = -0.56 * heightScale;
    shoulder.add(hand);

    return shoulder;
  };

  const leftArm = makeArm(-0.36);
  const rightArm = makeArm(0.36);
  bodyGroup.add(leftArm, rightArm);

  // Head
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.66 * heightScale, 0);
  bodyGroup.add(headGroup);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.23, 18, 16), skinMat);
  head.castShadow = true;
  headGroup.add(head);

  // Eyes (if no opaque shades, still subtle)
  const eyeMat = new THREE.MeshStandardMaterial({ color: '#111111', roughness: 0.2 });
  const leftEye = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 8), eyeMat);
  leftEye.position.set(-0.075, 0.03, 0.205);
  const rightEye = leftEye.clone();
  rightEye.position.x = 0.075;
  headGroup.add(leftEye, rightEye);

  // 80s / 90s Hairstyles
  if (config.hairStyle === 'pompadour') {
    const pomp = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.19, 0.42), hairMat);
    pomp.position.set(0, 0.21, 0.06);
    pomp.rotation.x = -0.18;
    headGroup.add(pomp);
    const back = new THREE.Mesh(new THREE.SphereGeometry(0.235, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), hairMat);
    back.position.y = 0.02;
    headGroup.add(back);
  } else if (config.hairStyle === 'big_perm') {
    const offsets = [
      [0, 0.18, -0.02, 0.22],
      [-0.2, 0.08, -0.04, 0.17],
      [0.2, 0.08, -0.04, 0.17],
      [-0.18, -0.06, -0.06, 0.15],
      [0.18, -0.06, -0.06, 0.15],
      [0, 0.06, -0.18, 0.18],
    ];
    offsets.forEach(([x, y, z, r]) => {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 12), hairMat);
      puff.position.set(x, y, z);
      headGroup.add(puff);
    });
  } else if (config.hairStyle === 'flat_top') {
    const flat = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.21, 0.22, 14), hairMat);
    flat.position.y = 0.22;
    headGroup.add(flat);
  } else if (config.hairStyle === 'sleek_bob') {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.255, 16, 14, 0, Math.PI * 2, 0, Math.PI * 0.65), hairMat);
    cap.position.y = 0.02;
    headGroup.add(cap);
    const leftSide = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.32, 0.26), hairMat);
    leftSide.position.set(-0.22, -0.04, -0.04);
    const rightSide = leftSide.clone();
    rightSide.position.x = 0.22;
    headGroup.add(leftSide, rightSide);
  } else if (config.hairStyle === 'mohawk') {
    for (let i = 0; i < 4; i++) {
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.24, 8), hairMat);
      spike.position.set(0, 0.26 - i * 0.03, 0.12 - i * 0.1);
      spike.rotation.x = -0.35 * i;
      headGroup.add(spike);
    }
  } else {
    const wave = new THREE.Mesh(new THREE.SphereGeometry(0.245, 16, 14, 0, Math.PI * 2, 0, Math.PI * 0.55), hairMat);
    wave.position.y = 0.04;
    headGroup.add(wave);
  }

  // Eyewear
  if (config.eyewear !== 'none') {
    const lensColor =
      config.eyewear === 'neon_shades'
        ? '#00f5ff'
        : config.eyewear === 'gold_frames'
        ? '#ffd700'
        : '#10101c';
    const lensMat = new THREE.MeshStandardMaterial({
      color: lensColor,
      roughness: 0.1,
      metalness: 0.85,
      emissive: config.eyewear === 'neon_shades' ? '#00f5ff' : '#000000',
      emissiveIntensity: config.eyewear === 'neon_shades' ? 0.5 : 0,
    });
    const leftLens = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.07, 0.04), lensMat);
    leftLens.position.set(-0.08, 0.03, 0.225);
    const rightLens = leftLens.clone();
    rightLens.position.x = 0.08;
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.02, 0.04), goldMat);
    bridge.position.set(0, 0.04, 0.23);
    headGroup.add(leftLens, rightLens, bridge);
  }

  // Hats
  if (config.hat === 'fedora') {
    const hatMat = new THREE.MeshStandardMaterial({ color: '#1b1629', roughness: 0.65 });
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.03, 20), hatMat);
    brim.position.y = 0.21;
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.23, 0.18, 16), hatMat);
    crown.position.y = 0.31;
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.232, 0.232, 0.04, 16), accentMat);
    band.position.y = 0.24;
    headGroup.add(brim, crown, band);
  } else if (config.hat === 'visor') {
    const visorMat = new THREE.MeshStandardMaterial({
      color: '#00ff9d',
      transparent: true,
      opacity: 0.78,
      emissive: '#00b36b',
      emissiveIntensity: 0.35,
    });
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.23, 0.025, 8, 20), accentMat);
    band.rotation.x = Math.PI / 2;
    band.position.y = 0.14;
    const bill = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.02, 16, 1, false, -0.8, 1.6), visorMat);
    bill.position.set(0, 0.13, 0.12);
    headGroup.add(band, bill);
  } else if (config.hat === 'cowboy') {
    const cowMat = new THREE.MeshStandardMaterial({ color: '#6b3a19', roughness: 0.7 });
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.39, 0.035, 18), cowMat);
    brim.position.y = 0.21;
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.22, 14), cowMat);
    top.position.y = 0.33;
    headGroup.add(brim, top);
  } else if (config.hat === 'vegas_crown') {
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.2, 0.12, 12), goldMat);
    ring.position.y = 0.27;
    headGroup.add(ring);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const point = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.14, 6), goldMat);
      point.position.set(Math.cos(a) * 0.19, 0.37, Math.sin(a) * 0.19);
      headGroup.add(point);
    }
  }

  // VIP Aura floor ring
  let auraMesh: THREE.Mesh | null = null;
  if (config.aura !== 'none') {
    const auraColor =
      config.aura === 'cyan_pulse'
        ? '#00f5ff'
        : config.aura === 'magenta_glam'
        ? '#ff2ef5'
        : config.aura === 'gold_vip'
        ? '#ffd700'
        : '#ff66ff';
    const auraGeo = new THREE.RingGeometry(0.48, 0.64, 32);
    const auraMat = new THREE.MeshBasicMaterial({
      color: auraColor,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.75,
    });
    auraMesh = new THREE.Mesh(auraGeo, auraMat);
    auraMesh.rotation.x = -Math.PI / 2;
    auraMesh.position.y = 0.03;
    root.add(auraMesh);
  }

  return {
    root,
    bodyGroup,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    headGroup,
    auraMesh,
  };
}

export function animateCharacterRig(
  rig: CharacterRig,
  time: number,
  speed: number,
  isSeated: boolean,
  isRainbowAura: boolean
) {
  if (isSeated) {
    // Seated pose at slot stool or casino table chair
    rig.bodyGroup.position.y = -0.22;
    rig.leftLeg.rotation.x = -Math.PI / 2.2;
    rig.rightLeg.rotation.x = -Math.PI / 2.2;
    rig.leftArm.rotation.x = -0.75 + Math.sin(time * 2.5) * 0.06;
    rig.rightArm.rotation.x = -0.82 + Math.cos(time * 2.2) * 0.08;
    rig.headGroup.rotation.y = Math.sin(time * 1.1) * 0.12;
  } else if (speed > 0.05) {
    // Stride walk animation
    const cycle = time * 10.5;
    const amp = Math.min(0.75, speed * 0.2);
    rig.bodyGroup.position.y = Math.abs(Math.sin(cycle)) * 0.065;
    rig.leftLeg.rotation.x = Math.sin(cycle) * amp;
    rig.rightLeg.rotation.x = -Math.sin(cycle) * amp;
    rig.leftArm.rotation.x = -Math.sin(cycle) * amp * 0.85;
    rig.rightArm.rotation.x = Math.sin(cycle) * amp * 0.85;
    rig.headGroup.rotation.y = 0;
  } else {
    // Idle breathing bounce
    rig.bodyGroup.position.y = Math.sin(time * 2.2) * 0.02;
    rig.leftLeg.rotation.x *= 0.85;
    rig.rightLeg.rotation.x *= 0.85;
    rig.leftArm.rotation.x *= 0.85;
    rig.rightArm.rotation.x *= 0.85;
    rig.headGroup.rotation.y = Math.sin(time * 0.9) * 0.14;
  }

  if (rig.auraMesh) {
    rig.auraMesh.rotation.z = time * 1.1;
    const pulse = 1 + Math.sin(time * 3.5) * 0.08;
    rig.auraMesh.scale.set(pulse, pulse, 1);
    if (isRainbowAura) {
      const mat = rig.auraMesh.material as THREE.MeshBasicMaterial;
      mat.color.setHSL((time * 0.25) % 1, 1, 0.58);
    }
  }
}
