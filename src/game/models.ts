import * as THREE from 'three';
import { LootKind, OperatorGender, WeaponId } from './types';

export interface OperatorPalette {
  jacket: number;
  pants: number;
  vest: number;
  helmet: number;
  visor: number;
  skin: number;
  hair: number;
  hasHelmet: boolean;
}

export const PLAYER_PALETTE: OperatorPalette = {
  jacket: 0x243042,
  pants: 0x1a212d,
  vest: 0x121720,
  helmet: 0x2a3547,
  visor: 0xf59e0b,
  skin: 0xd59b73,
  hair: 0x1d1a18,
  hasHelmet: false,
};

export const PLAYER_FEMALE_PALETTE: OperatorPalette = {
  jacket: 0x3b2238,
  pants: 0x181c26,
  vest: 0x121620,
  helmet: 0x4b2944,
  visor: 0x22d3ee,
  skin: 0xdba47e,
  hair: 0x2b1814,
  hasHelmet: false,
};

export const BOT_PALETTES: OperatorPalette[] = [
  {
    jacket: 0x6f312c,
    pants: 0x262528,
    vest: 0x1c1b1f,
    helmet: 0x4f2321,
    visor: 0xef4444,
    skin: 0xc98c66,
    hair: 0x181512,
    hasHelmet: true,
  },
  {
    jacket: 0x3b4e38,
    pants: 0x252c24,
    vest: 0x1a1e1a,
    helmet: 0x2e3b2b,
    visor: 0x06b6d4,
    skin: 0xd9a782,
    hair: 0x3a2618,
    hasHelmet: false,
  },
  {
    jacket: 0x524634,
    pants: 0x2b261f,
    vest: 0x1d1914,
    helmet: 0x3c3426,
    visor: 0xf97316,
    skin: 0x9b6647,
    hair: 0x141210,
    hasHelmet: true,
  },
  {
    jacket: 0x354358,
    pants: 0x1e2633,
    vest: 0x141820,
    helmet: 0x263042,
    visor: 0x38bdf8,
    skin: 0xe0b28e,
    hair: 0x4a311c,
    hasHelmet: false,
  },
  {
    jacket: 0x43364f,
    pants: 0x221f28,
    vest: 0x17151c,
    helmet: 0x32283c,
    visor: 0xfbbf24,
    skin: 0xb67d59,
    hair: 0x1c1816,
    hasHelmet: true,
  },
];

export interface ArticulatedOperator {
  root: THREE.Group;
  hipsGroup: THREE.Group;
  upperBody: THREE.Group;
  headGroup: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftKnee: THREE.Group;
  rightKnee: THREE.Group;
  rightArm: THREE.Group;
  leftArm: THREE.Group;
  weaponMount: THREE.Group;
  muzzlePoint: THREE.Object3D;
  parachuteGroup: THREE.Group;
  hitMeshes: THREE.Mesh[];
  setWeapon: (weaponId: WeaponId | null) => void;
}

export function createWeaponMesh(weaponId: WeaponId): THREE.Group {
  const gun = new THREE.Group();

  const darkSteel = new THREE.MeshStandardMaterial({
    color: 0x20252d,
    roughness: 0.32,
    metalness: 0.85,
  });
  const gunmetal = new THREE.MeshStandardMaterial({
    color: 0x3b434f,
    roughness: 0.4,
    metalness: 0.72,
  });
  const polymer = new THREE.MeshStandardMaterial({
    color: 0x171a1f,
    roughness: 0.78,
    metalness: 0.12,
  });
  const accentWood = new THREE.MeshStandardMaterial({
    color: 0x7c4a26,
    roughness: 0.68,
    metalness: 0.08,
  });
  const tanPolymer = new THREE.MeshStandardMaterial({
    color: 0xb09060,
    roughness: 0.65,
    metalness: 0.15,
  });
  const sniperGreen = new THREE.MeshStandardMaterial({
    color: 0x3a4d39,
    roughness: 0.58,
    metalness: 0.25,
  });
  const lensMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    roughness: 0.1,
    metalness: 0.9,
    emissive: 0x0ea5e9,
    emissiveIntensity: 0.35,
  });

  // Forward direction of weapon is +Z
  if (weaponId === 'scar') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.105, 0.48), tanPolymer);
    body.position.set(0, 0, 0.08);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, 0.34, 8), darkSteel);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.02, 0.42);
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.09, 0.22), tanPolymer);
    stock.position.set(0, -0.01, -0.22);
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.18, 0.075), darkSteel);
    mag.position.set(0, -0.12, 0.14);
    mag.rotation.x = 0.2;
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.12, 0.055), polymer);
    grip.position.set(0, -0.1, -0.04);
    grip.rotation.x = -0.25;
    const optic = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.052, 0.12), darkSteel);
    optic.position.set(0, 0.078, 0.06);
    gun.add(body, barrel, stock, mag, grip, optic);
  } else if (weaponId === 'ak47') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.095, 0.44), darkSteel);
    body.position.set(0, 0, 0.08);
    const handguard = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.078, 0.24), accentWood);
    handguard.position.set(0, -0.005, 0.32);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.36, 8), darkSteel);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.02, 0.46);
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.09, 0.25), accentWood);
    stock.position.set(0, -0.02, -0.22);
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.21, 0.08), gunmetal);
    mag.position.set(0, -0.13, 0.15);
    mag.rotation.x = 0.32;
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.11, 0.055), accentWood);
    grip.position.set(0, -0.09, -0.04);
    grip.rotation.x = -0.25;
    gun.add(body, handguard, barrel, stock, mag, grip);
  } else if (weaponId === 'mp40') {
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.036, 0.42, 10), darkSteel);
    body.rotation.x = Math.PI / 2;
    body.position.set(0, 0.01, 0.1);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.22, 8), gunmetal);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.015, 0.38);
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.22, 0.05), darkSteel);
    mag.position.set(0, -0.13, 0.16);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.11, 0.05), polymer);
    grip.position.set(0, -0.08, -0.05);
    grip.rotation.x = -0.2;
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 0.18), gunmetal);
    stock.position.set(0, -0.01, -0.18);
    gun.add(body, barrel, mag, grip, stock);
  } else if (weaponId === 'm1887') {
    const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.095, 0.34), gunmetal);
    receiver.position.set(0, 0, 0.05);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.56, 10), darkSteel);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.03, 0.36);
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.019, 0.48, 8), darkSteel);
    tube.rotation.x = Math.PI / 2;
    tube.position.set(0, -0.015, 0.33);
    const pump = new THREE.Mesh(new THREE.BoxGeometry(0.066, 0.068, 0.2), accentWood);
    pump.position.set(0, -0.02, 0.32);
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.095, 0.24), accentWood);
    stock.position.set(0, -0.03, -0.19);
    stock.rotation.x = 0.15;
    gun.add(receiver, barrel, tube, pump, stock);
  } else if (weaponId === 'awm') {
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.092, 0.62), sniperGreen);
    chassis.position.set(0, -0.01, 0.12);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.66, 10), darkSteel);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.03, 0.56);
    const muzzle = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.045, 0.09), gunmetal);
    muzzle.position.set(0, 0.03, 0.88);
    const scopeTube = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.3, 10), darkSteel);
    scopeTube.rotation.x = Math.PI / 2;
    scopeTube.position.set(0, 0.085, 0.12);
    const scopeBell = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.028, 0.09, 10), darkSteel);
    scopeBell.rotation.x = Math.PI / 2;
    scopeBell.position.set(0, 0.085, 0.27);
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.03, 10), lensMat);
    lens.position.set(0, 0.085, 0.316);
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.13, 0.09), darkSteel);
    mag.position.set(0, -0.1, 0.14);
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.095, 0.26), sniperGreen);
    stock.position.set(0, -0.02, -0.24);
    gun.add(chassis, barrel, muzzle, scopeTube, scopeBell, lens, mag, stock);
  } else {
    // M249 LMG
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.125, 0.54), darkSteel);
    body.position.set(0, 0.01, 0.12);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.44, 8), gunmetal);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.03, 0.52);
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.082, 0.14, 12), sniperGreen);
    drum.rotation.z = Math.PI / 2;
    drum.position.set(-0.02, -0.11, 0.16);
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.11, 0.24), polymer);
    stock.position.set(0, -0.01, -0.22);
    const bipodL = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.22, 6), gunmetal);
    bipodL.position.set(-0.05, -0.1, 0.42);
    bipodL.rotation.z = 0.25;
    const bipodR = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.22, 6), gunmetal);
    bipodR.position.set(0.05, -0.1, 0.42);
    bipodR.rotation.z = -0.25;
    gun.add(body, barrel, drum, stock, bipodL, bipodR);
  }

  gun.traverse((child) => {
    if (child instanceof THREE.Mesh) {
      child.castShadow = true;
    }
  });
  return gun;
}

export function createOperatorMesh(
  palette: OperatorPalette,
  contactShadowTex: THREE.Texture,
  entityId: string,
  initialWeapon: WeaponId | null = 'scar',
  gender: OperatorGender = 'male',
): ArticulatedOperator {
  const root = new THREE.Group();
  const hitMeshes: THREE.Mesh[] = [];
  const isFemale = gender === 'female';

  const jacketMat = new THREE.MeshStandardMaterial({
    color: palette.jacket,
    roughness: 0.72,
    metalness: 0.06,
  });
  const pantsMat = new THREE.MeshStandardMaterial({
    color: palette.pants,
    roughness: 0.8,
    metalness: 0.04,
  });
  const vestMat = new THREE.MeshStandardMaterial({
    color: palette.vest,
    roughness: 0.48,
    metalness: 0.35,
  });
  const helmetMat = new THREE.MeshStandardMaterial({
    color: palette.helmet,
    roughness: 0.42,
    metalness: 0.45,
  });
  const visorMat = new THREE.MeshStandardMaterial({
    color: palette.visor,
    roughness: 0.15,
    metalness: 0.88,
    emissive: palette.visor,
    emissiveIntensity: 0.18,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: palette.skin,
    roughness: 0.56,
    metalness: 0.02,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: palette.hair,
    roughness: 0.82,
    metalness: 0.04,
  });
  const gloveMat = new THREE.MeshStandardMaterial({
    color: 0x16191f,
    roughness: 0.72,
    metalness: 0.15,
  });
  const bootMat = new THREE.MeshStandardMaterial({
    color: 0x15181e,
    roughness: 0.78,
    metalness: 0.14,
  });
  const eyeWhiteMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
  const pupilMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });

  // Ground contact shadow
  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(1.12, 1.12),
    new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.55,
    }),
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.03;
  root.add(shadowPlane);

  // Hips / Pelvis pivot (y = 0.90)
  const hipsGroup = new THREE.Group();
  hipsGroup.position.set(0, 0.9, 0);
  root.add(hipsGroup);

  const pelvis = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16, 0.14, 0.16, 12),
    pantsMat,
  );
  pelvis.scale.set(1.22, 1, 0.76);
  pelvis.position.y = 0.02;
  pelvis.castShadow = true;
  pelvis.userData = { entityId, hitPart: 'body' };
  hitMeshes.push(pelvis);

  const belt = new THREE.Mesh(
    new THREE.CylinderGeometry(0.172, 0.172, 0.06, 12),
    vestMat,
  );
  belt.scale.set(1.22, 1, 0.78);
  belt.position.y = 0.07;
  hipsGroup.add(pelvis, belt);

  // Articulated Human Legs with separate Thigh + Knee Joint + Calf + Sculpted Boot
  const makeLeg = (xOffset: number) => {
    const legGroup = new THREE.Group();
    legGroup.position.set(xOffset, 0.0, 0);

    const hipBall = new THREE.Mesh(new THREE.SphereGeometry(0.088, 10, 8), pantsMat);
    hipBall.castShadow = true;

    const thigh = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.082, 0.25, 6, 10),
      pantsMat,
    );
    thigh.position.y = -0.2;
    thigh.castShadow = true;
    thigh.userData = { entityId, hitPart: 'body' };
    hitMeshes.push(thigh);

    // Knee Pivot at y = -0.42
    const kneeGroup = new THREE.Group();
    kneeGroup.position.set(0, -0.42, 0);

    const kneePad = new THREE.Mesh(
      new THREE.SphereGeometry(0.078, 10, 8),
      vestMat,
    );
    kneePad.scale.set(0.95, 0.95, 1.05);

    const shin = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.068, 0.24, 6, 10),
      pantsMat,
    );
    shin.position.y = -0.21;
    shin.castShadow = true;
    shin.userData = { entityId, hitPart: 'body' };
    hitMeshes.push(shin);

    const bootUpper = new THREE.Mesh(
      new THREE.CylinderGeometry(0.068, 0.074, 0.12, 10),
      bootMat,
    );
    bootUpper.position.set(0, -0.37, 0);

    const bootFoot = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.058, 0.13, 5, 8),
      bootMat,
    );
    bootFoot.rotation.x = Math.PI / 2;
    bootFoot.scale.set(1.05, 1, 0.75);
    bootFoot.position.set(0, -0.43, 0.05);
    bootFoot.castShadow = true;

    kneeGroup.add(kneePad, shin, bootUpper, bootFoot);
    legGroup.add(hipBall, thigh, kneeGroup);
    return { legGroup, kneeGroup };
  };

  const left = makeLeg(-0.115);
  const right = makeLeg(0.115);
  const leftLeg = left.legGroup;
  const rightLeg = right.legGroup;
  const leftKnee = left.kneeGroup;
  const rightKnee = right.kneeGroup;
  hipsGroup.add(leftLeg, rightLeg);

  // Upper Body (gender-tailored torso + tactical vest + shoulders + backpack)
  const upperBody = new THREE.Group();
  upperBody.position.set(0, 0.08, 0);
  hipsGroup.add(upperBody);

  const torso = new THREE.Mesh(
    new THREE.CylinderGeometry(
      isFemale ? 0.175 : 0.205,
      isFemale ? 0.132 : 0.155,
      0.48,
      14,
    ),
    jacketMat,
  );
  torso.scale.set(isFemale ? 1.04 : 1.16, 1, isFemale ? 0.68 : 0.72);
  torso.position.y = 0.24;
  torso.castShadow = true;
  torso.userData = { entityId, hitPart: 'body' };
  hitMeshes.push(torso);

  // Sculpted shoulders
  const shoulders = new THREE.Mesh(
    new THREE.CapsuleGeometry(isFemale ? 0.072 : 0.085, isFemale ? 0.27 : 0.34, 6, 10),
    jacketMat,
  );
  shoulders.rotation.z = Math.PI / 2;
  shoulders.position.set(0, 0.44, 0);
  shoulders.castShadow = true;

  // Tactical Plate Carrier Vest
  const vest = new THREE.Mesh(
    new THREE.CylinderGeometry(
      isFemale ? 0.172 : 0.195,
      isFemale ? 0.148 : 0.175,
      isFemale ? 0.3 : 0.34,
      12,
    ),
    vestMat,
  );
  vest.scale.set(isFemale ? 1.06 : 1.18, 1, isFemale ? 0.78 : 0.82);
  vest.position.set(0, 0.28, 0.01);
  vest.castShadow = true;
  vest.userData = { entityId, hitPart: 'body' };
  hitMeshes.push(vest);

  // Tactical Backpack
  const pack = new THREE.Mesh(
    new THREE.CapsuleGeometry(isFemale ? 0.095 : 0.11, isFemale ? 0.14 : 0.16, 6, 10),
    vestMat,
  );
  pack.scale.set(1.1, 1, 0.62);
  pack.position.set(0, 0.28, -0.165);
  pack.castShadow = true;

  // Human Neck
  const neck = new THREE.Mesh(
    new THREE.CylinderGeometry(isFemale ? 0.048 : 0.058, isFemale ? 0.056 : 0.068, 0.11, 10),
    skinMat,
  );
  neck.position.set(0, 0.51, 0.01);
  upperBody.add(torso, shoulders, vest, pack, neck);

  // Realistic Sculpted Human Head Group (pivot at y = 0.55)
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.55, 0.01);
  upperBody.add(headGroup);

  // Human Cranium + Jaw
  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.118, 14, 12), skinMat);
  cranium.scale.set(0.92, 1.08, 0.98);
  cranium.position.set(0, 0.14, 0);
  cranium.castShadow = true;
  cranium.userData = { entityId, hitPart: 'head' };
  hitMeshes.push(cranium);

  const jaw = new THREE.Mesh(
    new THREE.CylinderGeometry(0.088, 0.062, 0.09, 10),
    skinMat,
  );
  jaw.scale.set(0.95, 1, 0.98);
  jaw.position.set(0, 0.065, 0.012);
  jaw.userData = { entityId, hitPart: 'head' };
  hitMeshes.push(jaw);

  // Nose & Ears
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.042, 6), skinMat);
  nose.rotation.x = Math.PI / 2.2;
  nose.position.set(0, 0.12, 0.118);

  const earL = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 6), skinMat);
  earL.scale.set(0.55, 1.15, 0.8);
  earL.position.set(-0.108, 0.13, 0);
  const earR = earL.clone();
  earR.position.x = 0.108;

  // Eyes & Eyebrows
  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 6), eyeWhiteMat);
  eyeL.position.set(-0.04, 0.148, 0.102);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.04;

  const pupilL = new THREE.Mesh(new THREE.SphereGeometry(0.009, 6, 6), pupilMat);
  pupilL.position.set(-0.04, 0.148, 0.114);
  const pupilR = pupilL.clone();
  pupilR.position.x = 0.04;

  const browL = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.01, 0.012), hairMat);
  browL.position.set(-0.04, 0.172, 0.108);
  browL.rotation.z = -0.08;
  const browR = browL.clone();
  browR.position.x = 0.04;
  browR.rotation.z = 0.08;

  headGroup.add(cranium, jaw, nose, earL, earR, eyeL, eyeR, pupilL, pupilR, browL, browR);

  if (palette.hasHelmet) {
    // Open-face Tactical Combat Helmet + Tinted Tactical Goggles
    const helmetShell = new THREE.Mesh(
      new THREE.SphereGeometry(0.134, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.56),
      helmetMat,
    );
    helmetShell.scale.set(0.95, 1.02, 1.04);
    helmetShell.position.set(0, 0.155, -0.01);
    helmetShell.castShadow = true;
    helmetShell.userData = { entityId, hitPart: 'head' };
    hitMeshes.push(helmetShell);

    const goggles = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.04, 0.04),
      visorMat,
    );
    goggles.position.set(0, 0.152, 0.104);
    headGroup.add(helmetShell, goggles);
  } else {
    // Sculpted Hair + Tactical Comms Headset + Sport Sunglasses
    const hairTop = new THREE.Mesh(
      new THREE.SphereGeometry(0.123, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.55),
      hairMat,
    );
    hairTop.scale.set(0.95, 1.02, 1.02);
    hairTop.position.set(0, 0.155, -0.012);
    hairTop.userData = { entityId, hitPart: 'head' };
    hitMeshes.push(hairTop);

    const shades = new THREE.Mesh(
      new THREE.BoxGeometry(0.145, 0.032, 0.028),
      visorMat,
    );
    shades.position.set(0, 0.148, 0.105);

    const headsetBand = new THREE.Mesh(
      new THREE.TorusGeometry(0.118, 0.011, 6, 14, Math.PI),
      vestMat,
    );
    headsetBand.rotation.y = Math.PI / 2;
    headsetBand.position.set(0, 0.16, 0);
    headGroup.add(hairTop, shades, headsetBand);

    if (isFemale) {
      // Sculpted combat ponytail + side bangs for Female operator
      const ponytail = new THREE.Mesh(
        new THREE.ConeGeometry(0.048, 0.24, 8),
        hairMat,
      );
      ponytail.position.set(0, 0.09, -0.145);
      ponytail.rotation.x = -2.65;
      const hairTie = new THREE.Mesh(
        new THREE.TorusGeometry(0.032, 0.008, 6, 10),
        visorMat,
      );
      hairTie.position.set(0, 0.16, -0.12);
      hairTie.rotation.x = 0.5;
      const bangL = new THREE.Mesh(
        new THREE.BoxGeometry(0.028, 0.08, 0.03),
        hairMat,
      );
      bangL.position.set(-0.082, 0.155, 0.072);
      bangL.rotation.z = 0.16;
      const bangR = bangL.clone();
      bangR.position.x = 0.082;
      bangR.rotation.z = -0.16;
      headGroup.add(ponytail, hairTie, bangL, bangR);
    }
  }

  // Sculpted Human Arms with Upper Arm + Forearm + Gloved Hand
  const makeArm = (xOffset: number, forwardAngle: number, inwardAngle: number) => {
    const armGroup = new THREE.Group();
    armGroup.position.set(xOffset, 0.44, 0.02);

    const shoulderBall = new THREE.Mesh(
      new THREE.SphereGeometry(isFemale ? 0.056 : 0.068, 10, 8),
      jacketMat,
    );
    const bicep = new THREE.Mesh(
      new THREE.CapsuleGeometry(isFemale ? 0.046 : 0.056, 0.17, 6, 8),
      jacketMat,
    );
    bicep.position.set(0, -0.11, 0.05);
    bicep.rotation.x = forwardAngle * 0.65;
    bicep.castShadow = true;

    const forearm = new THREE.Mesh(
      new THREE.CapsuleGeometry(isFemale ? 0.04 : 0.048, 0.17, 6, 8),
      skinMat,
    );
    forearm.position.set(inwardAngle * 0.1, -0.17, 0.2);
    forearm.rotation.x = forwardAngle * 1.15;
    forearm.rotation.z = inwardAngle * 0.45;
    forearm.castShadow = true;

    const glove = new THREE.Mesh(
      new THREE.SphereGeometry(isFemale ? 0.04 : 0.046, 8, 6),
      gloveMat,
    );
    glove.position.set(inwardAngle * 0.14, -0.15, 0.32);

    armGroup.add(shoulderBall, bicep, forearm, glove);
    return armGroup;
  };

  const armOffset = isFemale ? 0.205 : 0.24;
  const leftArm = makeArm(-armOffset, -Math.PI / 2.9, 0.65);
  const rightArm = makeArm(armOffset, -Math.PI / 2.6, -0.25);
  upperBody.add(leftArm, rightArm);

  // Weapon Mount attached to right hand forward position
  const weaponMount = new THREE.Group();
  weaponMount.position.set(-0.04, -0.15, 0.34);
  rightArm.add(weaponMount);

  const muzzlePoint = new THREE.Object3D();
  muzzlePoint.position.set(0, 0.03, 0.78);
  weaponMount.add(muzzlePoint);

  let currentWeaponMesh: THREE.Group | null = null;
  const setWeapon = (weaponId: WeaponId | null) => {
    if (currentWeaponMesh) {
      weaponMount.remove(currentWeaponMesh);
      currentWeaponMesh = null;
    }
    if (weaponId) {
      currentWeaponMesh = createWeaponMesh(weaponId);
      weaponMount.add(currentWeaponMesh);
    }
  };
  setWeapon(initialWeapon);

  // Parachute canopy (shown during aerial drop)
  const parachuteGroup = new THREE.Group();
  parachuteGroup.position.set(0, 2.35, 0);
  const canopy = new THREE.Mesh(
    new THREE.SphereGeometry(1.75, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.48),
    new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      roughness: 0.65,
      side: THREE.DoubleSide,
    }),
  );
  canopy.position.y = 0.6;
  const stripe = new THREE.Mesh(
    new THREE.SphereGeometry(1.77, 14, 6, 0, Math.PI * 0.5, 0, Math.PI * 0.47),
    new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.65,
      side: THREE.DoubleSide,
    }),
  );
  stripe.position.y = 0.6;
  parachuteGroup.add(canopy, stripe);
  const cordMat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0 });
  [
    [-1.1, -0.35],
    [1.1, -0.35],
    [-1.1, 0.35],
    [1.1, 0.35],
  ].forEach(([cx, cz]) => {
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 2.2, 4), cordMat);
    cord.position.set(cx * 0.55, -0.3, cz * 0.55);
    cord.rotation.z = cx > 0 ? 0.42 : -0.42;
    cord.rotation.x = cz > 0 ? -0.15 : 0.15;
    parachuteGroup.add(cord);
  });
  parachuteGroup.visible = false;
  root.add(parachuteGroup);

  return {
    root,
    hipsGroup,
    upperBody,
    headGroup,
    leftLeg,
    rightLeg,
    leftKnee,
    rightKnee,
    rightArm,
    leftArm,
    weaponMount,
    muzzlePoint,
    parachuteGroup,
    hitMeshes,
    setWeapon,
  };
}

export function createTacticalShieldMesh(): THREE.Group {
  // Free Fire-style Gloo Wall Cover Barrier (3-panel faceted cryo-polymer shield)
  const group = new THREE.Group();

  const frameMat = new THREE.MeshStandardMaterial({
    color: 0x162231,
    roughness: 0.38,
    metalness: 0.78,
  });
  const glooMat = new THREE.MeshPhysicalMaterial({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 0.42,
    roughness: 0.22,
    metalness: 0.14,
    clearcoat: 0.8,
    transparent: true,
    opacity: 0.84,
  });
  const coreMat = new THREE.MeshStandardMaterial({
    color: 0xbae6fd,
    emissive: 0x38bdf8,
    emissiveIntensity: 0.65,
    roughness: 0.25,
    metalness: 0.2,
  });

  const baseAnchor = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.24, 0.42), frameMat);
  baseAnchor.position.y = 0.12;
  baseAnchor.castShadow = true;
  baseAnchor.receiveShadow = true;

  // Center main Gloo slab + angled side wing slabs for curved wrap-around cover
  const centerSlab = new THREE.Mesh(new THREE.BoxGeometry(1.72, 2.05, 0.24), glooMat);
  centerSlab.position.set(0, 1.12, 0);
  centerSlab.castShadow = true;
  centerSlab.receiveShadow = true;

  const leftWing = new THREE.Mesh(new THREE.BoxGeometry(1.05, 1.92, 0.22), glooMat);
  leftWing.position.set(-1.32, 1.06, 0.18);
  leftWing.rotation.y = 0.34;
  leftWing.castShadow = true;

  const rightWing = new THREE.Mesh(new THREE.BoxGeometry(1.05, 1.92, 0.22), glooMat);
  rightWing.position.set(1.32, 1.06, 0.18);
  rightWing.rotation.y = -0.34;
  rightWing.castShadow = true;

  const ribCenter = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.15, 0.3), coreMat);
  ribCenter.position.set(0, 1.14, 0);
  const topCrest = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.14, 0.28), coreMat);
  topCrest.position.set(0, 2.16, 0);

  group.add(baseAnchor, centerSlab, leftWing, rightWing, ribCenter, topCrest);
  return group;
}

export function createLootCrateMesh(isAirdrop = false): THREE.Group {
  const group = new THREE.Group();
  const baseMat = new THREE.MeshStandardMaterial({
    color: isAirdrop ? 0xb91c1c : 0x334155,
    roughness: 0.48,
    metalness: 0.45,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: isAirdrop ? 0xf59e0b : 0x06b6d4,
    emissive: isAirdrop ? 0xd97706 : 0x0891b2,
    emissiveIntensity: 0.55,
    roughness: 0.3,
    metalness: 0.7,
  });

  const size = isAirdrop ? 1.35 : 0.82;
  const box = new THREE.Mesh(new THREE.BoxGeometry(size, size * 0.7, size), baseMat);
  box.position.y = size * 0.35;
  box.castShadow = true;
  box.receiveShadow = true;

  const lid = new THREE.Mesh(new THREE.BoxGeometry(size * 1.05, size * 0.14, size * 1.05), trimMat);
  lid.position.y = size * 0.72;

  const beacon = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.14, isAirdrop ? 14 : 2.8, 8),
    new THREE.MeshBasicMaterial({
      color: isAirdrop ? 0xf59e0b : 0x22d3ee,
      transparent: true,
      opacity: isAirdrop ? 0.26 : 0.22,
      depthWrite: false,
    }),
  );
  beacon.position.y = isAirdrop ? 7.5 : 1.7;

  group.add(box, lid, beacon);
  return group;
}

export interface TransportPlaneModel {
  root: THREE.Group;
  propellers: THREE.Group[];
}

export function createTransportPlaneMesh(): TransportPlaneModel {
  const root = new THREE.Group();
  const propellers: THREE.Group[] = [];

  const fuselageMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.42,
    metalness: 0.58,
  });
  const bellyMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.55,
    metalness: 0.48,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    roughness: 0.36,
    metalness: 0.35,
  });
  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: 0x111827,
    roughness: 0.35,
    metalness: 0.85,
  });
  const canopyMat = new THREE.MeshPhysicalMaterial({
    color: 0x38bdf8,
    emissive: 0x0369a1,
    emissiveIntensity: 0.25,
    roughness: 0.12,
    metalness: 0.2,
    clearcoat: 1,
  });

  // Main cargo fuselage (oriented with nose pointing +Z)
  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(1.55, 1.65, 11.2, 14),
    fuselageMat,
  );
  body.rotation.x = Math.PI / 2;
  body.scale.set(1.06, 1, 0.96);
  body.castShadow = true;

  // Nose cone & cockpit canopy
  const nose = new THREE.Mesh(
    new THREE.ConeGeometry(1.52, 3.1, 14),
    fuselageMat,
  );
  nose.rotation.x = Math.PI / 2;
  nose.position.set(0, -0.08, 7.1);

  const cockpitGlass = new THREE.Mesh(
    new THREE.BoxGeometry(1.45, 0.72, 1.9),
    canopyMat,
  );
  cockpitGlass.position.set(0, 0.82, 5.4);
  cockpitGlass.rotation.x = 0.32;

  // Dorsal spine stripe
  const stripe = new THREE.Mesh(
    new THREE.BoxGeometry(0.55, 0.12, 9.6),
    accentMat,
  );
  stripe.position.set(0, 1.54, 0.2);

  // Rear cargo ramp taper & open jump bay
  const tailCone = new THREE.Mesh(
    new THREE.CylinderGeometry(0.62, 1.58, 3.8, 12),
    bellyMat,
  );
  tailCone.rotation.x = Math.PI / 2;
  tailCone.position.set(0, 0.22, -7.4);

  const rampDoor = new THREE.Mesh(
    new THREE.BoxGeometry(1.7, 0.14, 2.3),
    darkMetalMat,
  );
  rampDoor.position.set(0, -0.92, -6.5);
  rampDoor.rotation.x = 0.28;

  const rampGlow = new THREE.Mesh(
    new THREE.BoxGeometry(1.3, 0.55, 0.4),
    new THREE.MeshBasicMaterial({ color: 0x22c55e }),
  );
  rampGlow.position.set(0, -0.35, -5.6);

  // High-mounted swept main wings
  const wingGeo = new THREE.BoxGeometry(17.8, 0.24, 2.75);
  const mainWing = new THREE.Mesh(wingGeo, fuselageMat);
  mainWing.position.set(0, 1.15, 0.7);
  mainWing.castShadow = true;

  const wingAccentL = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.26, 2.8), accentMat);
  wingAccentL.position.set(-7.6, 1.16, 0.7);
  const wingAccentR = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.26, 2.8), accentMat);
  wingAccentR.position.set(7.6, 1.16, 0.7);

  // Wingtip nav beacons (red port, green starboard)
  const navRed = new THREE.Mesh(
    new THREE.SphereGeometry(0.22, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xef4444 }),
  );
  navRed.position.set(-9.0, 1.18, 0.7);
  const navGreen = new THREE.Mesh(
    new THREE.SphereGeometry(0.22, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0x22c55e }),
  );
  navGreen.position.set(9.0, 1.18, 0.7);

  // Tail Fin & Horizontal Stabilizers
  const tailFin = new THREE.Mesh(new THREE.BoxGeometry(0.26, 3.3, 2.4), accentMat);
  tailFin.position.set(0, 2.35, -7.8);
  tailFin.rotation.x = -0.22;

  const hStab = new THREE.Mesh(new THREE.BoxGeometry(6.6, 0.18, 1.45), fuselageMat);
  hStab.position.set(0, 0.85, -8.2);

  // Twin Wing Turboprop Engines + Spinning Propellers
  [-4.1, 4.1].forEach((ex) => {
    const nacelle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.46, 0.38, 2.6, 10),
      bellyMat,
    );
    nacelle.rotation.x = Math.PI / 2;
    nacelle.position.set(ex, 0.75, 1.55);

    const intakeRing = new THREE.Mesh(
      new THREE.CylinderGeometry(0.48, 0.48, 0.24, 10),
      accentMat,
    );
    intakeRing.rotation.x = Math.PI / 2;
    intakeRing.position.set(ex, 0.75, 2.82);

    const propGroup = new THREE.Group();
    propGroup.position.set(ex, 0.75, 2.98);
    const hub = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.45, 8), darkMetalMat);
    hub.rotation.x = Math.PI / 2;
    const blade1 = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.16, 0.05), darkMetalMat);
    const blade2 = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.3, 0.05), darkMetalMat);
    propGroup.add(hub, blade1, blade2);
    propellers.push(propGroup);

    root.add(nacelle, intakeRing, propGroup);
  });

  root.add(
    body,
    nose,
    cockpitGlass,
    stripe,
    tailCone,
    rampDoor,
    rampGlow,
    mainWing,
    wingAccentL,
    wingAccentR,
    navRed,
    navGreen,
    tailFin,
    hStab,
  );

  return { root, propellers };
}

export function createGroundPickupMesh(
  kind: LootKind,
  weaponId?: WeaponId,
): THREE.Group {
  if (kind === 'crate') {
    return createLootCrateMesh(true);
  }

  const group = new THREE.Group();
  const ringColor =
    kind === 'gun'
      ? 0xf59e0b
      : kind === 'ammo'
        ? 0x22c55e
        : kind === 'medkit'
          ? 0x10b981
          : kind === 'mushroom'
            ? 0xf97316
            : kind === 'wall'
              ? 0x06b6d4
              : 0x38bdf8;

  const padRing = new THREE.Mesh(
    new THREE.RingGeometry(0.5, 0.68, 24),
    new THREE.MeshBasicMaterial({
      color: ringColor,
      transparent: true,
      opacity: 0.78,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  padRing.rotation.x = -Math.PI / 2;
  padRing.position.y = 0.04;
  group.add(padRing);

  const itemPivot = new THREE.Group();
  itemPivot.position.y = kind === 'mushroom' ? 0.06 : 0.56;

  if (kind === 'gun' && weaponId) {
    const gunMesh = createWeaponMesh(weaponId);
    gunMesh.scale.setScalar(1.45);
    gunMesh.rotation.y = Math.PI * 0.25;
    gunMesh.rotation.z = 0.12;
    itemPivot.add(gunMesh);

    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.14, 2.4, 8),
      new THREE.MeshBasicMaterial({
        color: 0xf59e0b,
        transparent: true,
        opacity: 0.2,
        depthWrite: false,
      }),
    );
    beam.position.y = 1.2;
    group.add(beam);
  } else if (kind === 'ammo') {
    const ammoCase = new THREE.Mesh(
      new THREE.BoxGeometry(0.58, 0.34, 0.36),
      new THREE.MeshStandardMaterial({
        color: 0x365314,
        roughness: 0.65,
        metalness: 0.25,
      }),
    );
    const brassBand = new THREE.Mesh(
      new THREE.BoxGeometry(0.6, 0.09, 0.38),
      new THREE.MeshStandardMaterial({
        color: 0xfbbf24,
        roughness: 0.32,
        metalness: 0.78,
      }),
    );
    brassBand.position.y = 0.08;
    const tip1 = new THREE.Mesh(
      new THREE.CylinderGeometry(0.035, 0.045, 0.16, 6),
      new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.3, metalness: 0.85 }),
    );
    tip1.position.set(-0.1, 0.24, 0);
    const tip2 = tip1.clone();
    tip2.position.set(0, 0.24, 0);
    const tip3 = tip1.clone();
    tip3.position.set(0.1, 0.24, 0);
    itemPivot.add(ammoCase, brassBand, tip1, tip2, tip3);
  } else if (kind === 'medkit') {
    const medBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.56, 0.36, 0.42),
      new THREE.MeshStandardMaterial({
        color: 0xf1f5f9,
        roughness: 0.45,
        metalness: 0.1,
      }),
    );
    const crossMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
    const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.08, 0.45), crossMat);
    const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.24, 0.45), crossMat);
    itemPivot.add(medBox, crossH, crossV);
  } else if (kind === 'mushroom') {
    // Glowing Energy Mushroom (Kalan) for EP restoration
    const stemMat = new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      roughness: 0.72,
      metalness: 0.04,
    });
    const capMat = new THREE.MeshStandardMaterial({
      color: 0xf97316,
      emissive: 0xea580c,
      emissiveIntensity: 0.38,
      roughness: 0.45,
      metalness: 0.08,
    });
    const spotMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });

    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.15, 0.42, 10), stemMat);
    stem.position.y = 0.21;
    const cap = new THREE.Mesh(
      new THREE.SphereGeometry(0.36, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.54),
      capMat,
    );
    cap.position.y = 0.38;
    const spot1 = new THREE.Mesh(new THREE.SphereGeometry(0.055, 6, 6), spotMat);
    spot1.position.set(0.16, 0.56, 0.14);
    const spot2 = spot1.clone();
    spot2.position.set(-0.18, 0.53, 0.08);
    const spot3 = spot1.clone();
    spot3.position.set(0.04, 0.62, -0.18);
    itemPivot.add(stem, cap, spot1, spot2, spot3);
  } else if (kind === 'wall') {
    // Gloo Wall Canister Grenade
    const shell = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.2, 0.48, 12),
      new THREE.MeshStandardMaterial({
        color: 0x0f172a,
        roughness: 0.35,
        metalness: 0.72,
      }),
    );
    const cryoCore = new THREE.Mesh(
      new THREE.CylinderGeometry(0.195, 0.195, 0.2, 12),
      new THREE.MeshStandardMaterial({
        color: 0x22d3ee,
        emissive: 0x06b6d4,
        emissiveIntensity: 0.65,
        roughness: 0.2,
        metalness: 0.25,
      }),
    );
    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.14, 0.12, 10),
      new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.3, metalness: 0.8 }),
    );
    cap.position.y = 0.28;
    itemPivot.add(shell, cryoCore, cap);
  } else {
    // Tactical Armor Vest
    const vestBody = new THREE.Mesh(
      new THREE.BoxGeometry(0.48, 0.56, 0.26),
      new THREE.MeshStandardMaterial({
        color: 0x0f172a,
        roughness: 0.48,
        metalness: 0.45,
      }),
    );
    const plate = new THREE.Mesh(
      new THREE.BoxGeometry(0.36, 0.38, 0.3),
      new THREE.MeshStandardMaterial({
        color: 0x0ea5e9,
        roughness: 0.3,
        metalness: 0.65,
      }),
    );
    itemPivot.add(vestBody, plate);
  }

  group.add(itemPivot);
  group.userData.itemPivot = itemPivot;
  return group;
}
