import * as THREE from 'three';
import {
  MAPS,
  SKINS,
  WATER_RADIUS,
  groundHeightAt,
  type WorldLayout,
} from './config';
import type { ProceduralTextureSet } from './textures';
import type { MapId, ObstacleBox, SkinId, WeaponId } from './types';

export interface WeaponRig {
  group: THREE.Group;
  muzzleTip: THREE.Object3D;
  flashSprite: THREE.Sprite;
}

export interface OperatorRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  headGroup: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  rightArm: THREE.Group;
  leftArm: THREE.Group;
  weaponMount: THREE.Group;
  hitMeshes: THREE.Mesh[];
  headMeshes: THREE.Mesh[];
  shadowMesh: THREE.Mesh;
  weaponRig: WeaponRig;
  currentWeapon: WeaponId;
  currentSkin: SkinId;
  baseColors: Map<THREE.MeshStandardMaterial, number>;
  setWeapon: (weaponId: WeaponId) => void;
  setSkin: (skinId: SkinId) => void;
  setHitFlash: (amount: number) => void;
  animate: (time: number, speed: number, crouching: boolean, recoil: number) => void;
}

/**
 * Detailed realistic composite weapon model (receiver, Picatinny rail, optic/scope, suppressor/muzzle brake, curved mag).
 */
export function buildWeaponModel(
  weaponId: WeaponId,
  muzzleTex: THREE.CanvasTexture
): WeaponRig {
  const group = new THREE.Group();
  const muzzleTip = new THREE.Object3D();

  const gunMetal = new THREE.MeshStandardMaterial({
    color: weaponId === 'awm' ? 0x3b4536 : weaponId === 'm416' ? 0x262a2e : 0x1f2226,
    metalness: 0.86,
    roughness: 0.26,
  });
  const polymer = new THREE.MeshStandardMaterial({
    color: weaponId === 'ak47' ? 0x5c3820 : weaponId === 'awm' ? 0x45523e : 0x191c20,
    metalness: 0.06,
    roughness: 0.72,
  });
  const steel = new THREE.MeshStandardMaterial({
    color: 0x586069,
    metalness: 0.94,
    roughness: 0.2,
  });

  // Upper & lower receiver
  const receiverLen = weaponId === 'mp5' ? 0.34 : weaponId === 'awm' ? 0.56 : 0.44;
  const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.088, receiverLen), gunMetal);
  receiver.position.set(0, 0, 0.08);
  receiver.castShadow = true;
  group.add(receiver);

  // Tapered fluted handguard
  const handguardLen = weaponId === 'mp5' ? 0.16 : weaponId === 'awm' ? 0.36 : 0.25;
  const handguard = new THREE.Mesh(
    new THREE.CylinderGeometry(0.028, 0.032, handguardLen, 8),
    polymer
  );
  handguard.rotation.x = Math.PI / 2;
  handguard.position.set(0, 0.008, 0.08 + receiverLen * 0.5 + handguardLen * 0.45);
  group.add(handguard);

  // Precision steel barrel + muzzle brake / suppressor
  const barrelLen = weaponId === 'awm' ? 0.62 : weaponId === 'mp5' ? 0.2 : 0.34;
  const barrelZ = 0.08 + receiverLen * 0.5 + handguardLen * 0.72 + barrelLen * 0.38;
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.014, barrelLen, 10), steel);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, 0.016, barrelZ);
  group.add(barrel);

  const brake = new THREE.Mesh(
    new THREE.CylinderGeometry(weaponId === 'mp5' ? 0.02 : 0.017, 0.017, weaponId === 'mp5' ? 0.12 : 0.055, 10),
    gunMetal
  );
  brake.rotation.x = Math.PI / 2;
  brake.position.set(0, 0.016, barrelZ + barrelLen * 0.52);
  group.add(brake);

  // Ergonomic stock + rubber buttpad
  const stockLen = weaponId === 'mp5' ? 0.2 : 0.29;
  const stock = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.082, stockLen), polymer);
  stock.position.set(0, -0.018, 0.08 - receiverLen * 0.5 - stockLen * 0.46);
  group.add(stock);

  // Pistol grip & angled foregrip
  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.12, 0.05), polymer);
  grip.position.set(0, -0.09, -0.02);
  grip.rotation.x = 0.28;
  group.add(grip);

  if (weaponId !== 'awm') {
    const fgrip = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.017, 0.085, 8), polymer);
    fgrip.position.set(0, -0.048, 0.38);
    fgrip.rotation.x = 0.2;
    group.add(fgrip);
  }

  // Magazine
  const magH = weaponId === 'awm' ? 0.085 : weaponId === 'mp5' ? 0.16 : 0.19;
  const mag = new THREE.Mesh(
    new THREE.BoxGeometry(0.033, magH, 0.062),
    weaponId === 'ak47' ? steel : gunMetal
  );
  mag.position.set(0, -0.092, 0.16);
  mag.rotation.x = weaponId === 'ak47' ? -0.34 : weaponId === 'mp5' ? -0.22 : -0.1;
  group.add(mag);

  // Optics (8x sniper scope for AWM, Holo sight for AR/SMG)
  if (weaponId === 'awm') {
    const scope = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.021, 0.3, 14), gunMetal);
    scope.rotation.x = Math.PI / 2;
    scope.position.set(0, 0.086, 0.11);
    group.add(scope);
    const lens = new THREE.Mesh(
      new THREE.CircleGeometry(0.021, 14),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, metalness: 0.95, roughness: 0.04 })
    );
    lens.position.set(0, 0.086, 0.262);
    group.add(lens);
  } else {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.018, 0.18), steel);
    rail.position.set(0, 0.052, 0.1);
    group.add(rail);
    const holo = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.038, 0.058), gunMetal);
    holo.position.set(0, 0.075, 0.08);
    group.add(holo);
  }

  const muzzleZ = barrelZ + barrelLen * 0.56;
  muzzleTip.position.set(0, 0.016, muzzleZ);
  group.add(muzzleTip);

  const flashMat = new THREE.SpriteMaterial({
    map: muzzleTex,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const flashSprite = new THREE.Sprite(flashMat);
  flashSprite.scale.set(0.56, 0.56, 0.56);
  flashSprite.position.set(0, 0.016, muzzleZ + 0.12);
  group.add(flashSprite);

  return { group, muzzleTip, flashSprite };
}

/**
 * Realistic human-proportioned tactical operator (anatomical tapered cylinders, curved Spetsnaz Level-3 helmet, comms headset, ballistic vest, pouches, backpack).
 * Pivoted at bottom-center (y = 0) so boots sit flush on terrain.
 */
export function buildOperatorModel(
  skinId: SkinId,
  weaponId: WeaponId,
  textures: ProceduralTextureSet,
  ownerId?: string
): OperatorRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const baseColors = new Map<THREE.MeshStandardMaterial, number>();
  const registerMat = (
    color: number,
    roughness: number,
    metalness: number,
    useFabric = false
  ) => {
    const mat = new THREE.MeshStandardMaterial({
      color,
      roughness,
      metalness,
      bumpMap: useFabric ? textures.fabricBump : null,
      bumpScale: useFabric ? 0.015 : 0,
    });
    baseColors.set(mat, color);
    return mat;
  };

  const spec = SKINS[skinId];
  const primaryMat = registerMat(spec.primary, 0.84, 0.04, true);
  const secondaryMat = registerMat(spec.secondary, 0.88, 0.05, true);
  const armorMat = registerMat(spec.armor, 0.44, 0.52, false);
  const accentMat = registerMat(spec.accent, 0.36, 0.48, false);
  const skinMat = registerMat(spec.skin, 0.72, 0.02, false);
  const visorMat = registerMat(spec.visor, 0.1, 0.94, false);
  const maskMat = registerMat(0x1f2226, 0.88, 0.04, true);

  const hitMeshes: THREE.Mesh[] = [];
  const headMeshes: THREE.Mesh[] = [];
  const tagMesh = (m: THREE.Mesh, isHead = false) => {
    m.castShadow = true;
    m.receiveShadow = true;
    if (ownerId) {
      m.userData.actorId = ownerId;
      m.userData.isHead = isHead;
    }
    hitMeshes.push(m);
    if (isHead) headMeshes.push(m);
    return m;
  };

  // Contact shadow grounding disc
  const shadowMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(1.5, 1.5),
    new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      depthWrite: false,
      opacity: 0.72,
    })
  );
  shadowMesh.rotation.x = -Math.PI / 2;
  shadowMesh.position.y = 0.03;
  root.add(shadowMesh);

  // Realistic tapered Legs & Tactical Boots
  const buildLeg = (side: -1 | 1) => {
    const leg = new THREE.Group();
    leg.position.set(side * 0.128, 0.88, 0);

    const thigh = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.092, 0.074, 0.44, 12), primaryMat));
    thigh.position.y = -0.22;
    leg.add(thigh);

    // Holster / thigh strap
    if (side === 1) {
      const holster = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.16, 0.1), armorMat));
      holster.position.set(0.088, -0.24, 0.01);
      leg.add(holster);
    }

    const kneePad = tagMesh(new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 8), armorMat));
    kneePad.position.set(0, -0.43, 0.055);
    kneePad.scale.set(0.95, 0.9, 0.55);
    leg.add(kneePad);

    const shin = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.058, 0.36, 12), secondaryMat));
    shin.position.y = -0.6;
    leg.add(shin);

    const bootAnkle = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.066, 0.12, 10), armorMat));
    bootAnkle.position.set(0, -0.78, 0);
    leg.add(bootAnkle);

    const bootFoot = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.125, 0.095, 0.27), armorMat));
    bootFoot.position.set(0, -0.835, 0.055);
    leg.add(bootFoot);

    return leg;
  };
  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);
  bodyGroup.add(leftLeg, rightLeg);

  // Pelvis + Tactical Rig Belt
  const pelvis = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.19, 0.19, 12), secondaryMat));
  pelvis.scale.set(1.08, 1, 0.72);
  pelvis.position.set(0, 0.91, 0);
  bodyGroup.add(pelvis);

  const belt = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.228, 0.228, 0.065, 14), armorMat));
  belt.scale.set(1.08, 1, 0.76);
  belt.position.set(0, 0.985, 0);
  bodyGroup.add(belt);

  // Athletic Tapered Torso (broad shoulders, trimmed waist)
  const torso = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.245, 0.198, 0.54, 14), primaryMat));
  torso.scale.set(1.12, 1, 0.68);
  torso.position.set(0, 1.26, 0);
  bodyGroup.add(torso);

  // Curved Ballistic Plate Carrier Vest (Level 3 armor feel)
  const vest = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.235, 0.21, 0.41, 14), armorMat));
  vest.scale.set(1.08, 1, 0.79);
  vest.position.set(0, 1.255, 0.015);
  bodyGroup.add(vest);

  // Front magazine pouches + radio + accent trim
  for (let i = -1; i <= 1; i++) {
    const pouch = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.125, 0.055), secondaryMat));
    pouch.position.set(i * 0.095, 1.15, 0.175);
    bodyGroup.add(pouch);
  }
  const chestBadge = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.032, 0.025), accentMat));
  chestBadge.position.set(0, 1.385, 0.178);
  bodyGroup.add(chestBadge);

  // Neck Collar / Tactical Scarf
  const collar = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.115, 0.1, 10), maskMat));
  collar.position.set(0, 1.54, 0);
  bodyGroup.add(collar);

  // Military Backpack (Level 3 pack with bedroll & straps)
  const pack = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.42, 0.18), secondaryMat));
  pack.position.set(0, 1.26, -0.22);
  bodyGroup.add(pack);
  const packRoll = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.34, 10), armorMat));
  packRoll.rotation.z = Math.PI / 2;
  packRoll.position.set(0, 1.49, -0.21);
  bodyGroup.add(packRoll);

  // Realistic Head + Balaclava + Iconic Curved Level-3 Spetsnaz Helmet + NVG mount
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.56, 0);

  const head = tagMesh(new THREE.Mesh(new THREE.SphereGeometry(0.128, 14, 12), skinMat), true);
  head.scale.set(0.92, 1.08, 1.0);
  head.position.y = 0.135;
  headGroup.add(head);

  // Lower face balaclava mask
  const mask = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.118, 0.105, 0.12, 12), maskMat), true);
  mask.position.set(0, 0.088, 0.015);
  headGroup.add(mask);

  // Rounded ballistic helmet dome
  const helmet = tagMesh(
    new THREE.Mesh(new THREE.SphereGeometry(0.155, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.62), armorMat),
    true
  );
  helmet.scale.set(1.02, 1.02, 1.12);
  helmet.position.set(0, 0.175, -0.008);
  headGroup.add(helmet);

  // Helmet rail accent + NVG mount bracket
  const nvgMount = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.055, 0.045), accentMat), true);
  nvgMount.position.set(0, 0.23, 0.16);
  headGroup.add(nvgMount);

  // Sleek dark ballistic visor
  const visor = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.072, 0.06), visorMat), true);
  visor.position.set(0, 0.158, 0.115);
  headGroup.add(visor);

  // Comms ear cups
  for (const s of [-1, 1]) {
    const ear = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.04, 10), maskMat), true);
    ear.rotation.z = Math.PI / 2;
    ear.position.set(s * 0.142, 0.15, 0.0);
    headGroup.add(ear);
  }
  bodyGroup.add(headGroup);

  // Realistic Tapered Articulated Arms
  const buildArm = (side: -1 | 1) => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.305, 1.44, 0);

    const shoulder = tagMesh(new THREE.Mesh(new THREE.SphereGeometry(0.088, 12, 10), primaryMat));
    arm.add(shoulder);

    const pauldron = tagMesh(new THREE.Mesh(new THREE.SphereGeometry(0.092, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), armorMat));
    pauldron.position.set(side * 0.015, 0.015, 0);
    pauldron.rotation.z = side * -0.45;
    arm.add(pauldron);

    const bicep = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.054, 0.28, 10), primaryMat));
    bicep.position.set(0, -0.15, 0);
    arm.add(bicep);

    const forearm = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.044, 0.27, 10), secondaryMat));
    forearm.position.set(0, -0.26, 0.16);
    forearm.rotation.x = -Math.PI * 0.44;
    arm.add(forearm);

    const glove = tagMesh(new THREE.Mesh(new THREE.SphereGeometry(0.048, 8, 8), maskMat));
    glove.position.set(0, -0.28, 0.31);
    arm.add(glove);

    return arm;
  };
  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);
  leftArm.rotation.x = -0.58;
  leftArm.rotation.y = 0.42;
  rightArm.rotation.x = -0.68;
  rightArm.rotation.y = -0.12;
  bodyGroup.add(leftArm, rightArm);

  const weaponMount = new THREE.Group();
  weaponMount.position.set(-0.04, -0.27, 0.32);
  weaponMount.rotation.x = 0.68;
  weaponMount.rotation.y = 0.12;
  rightArm.add(weaponMount);

  let weaponRig = buildWeaponModel(weaponId, textures.muzzleFlash);
  weaponMount.add(weaponRig.group);

  return {
    root,
    bodyGroup,
    headGroup,
    leftLeg,
    rightLeg,
    rightArm,
    leftArm,
    weaponMount,
    hitMeshes,
    headMeshes,
    shadowMesh,
    weaponRig,
    currentWeapon: weaponId,
    currentSkin: skinId,
    baseColors,
    setWeapon(nextId: WeaponId) {
      if (this.currentWeapon === nextId) return;
      this.weaponMount.remove(this.weaponRig.group);
      this.weaponRig = buildWeaponModel(nextId, textures.muzzleFlash);
      this.weaponMount.add(this.weaponRig.group);
      this.currentWeapon = nextId;
    },
    setSkin(nextSkin: SkinId) {
      if (this.currentSkin === nextSkin) return;
      this.currentSkin = nextSkin;
      const s = SKINS[nextSkin];
      primaryMat.color.setHex(s.primary);
      baseColors.set(primaryMat, s.primary);
      secondaryMat.color.setHex(s.secondary);
      baseColors.set(secondaryMat, s.secondary);
      armorMat.color.setHex(s.armor);
      baseColors.set(armorMat, s.armor);
      accentMat.color.setHex(s.accent);
      baseColors.set(accentMat, s.accent);
      skinMat.color.setHex(s.skin);
      baseColors.set(skinMat, s.skin);
      visorMat.color.setHex(s.visor);
      baseColors.set(visorMat, s.visor);
    },
    setHitFlash(amount: number) {
      const emissiveHex = amount > 0.05 ? 0xff4422 : 0x000000;
      for (const mat of baseColors.keys()) {
        mat.emissive.setHex(emissiveHex);
        mat.emissiveIntensity = amount * 0.72;
      }
    },
    animate(time: number, speed: number, crouching: boolean, recoil: number) {
      const moving = Math.min(1, speed / 5.5);
      const stride = time * (6.2 + moving * 6.4);
      leftLeg.rotation.x = Math.sin(stride) * 0.56 * moving;
      rightLeg.rotation.x = -Math.sin(stride) * 0.56 * moving;

      const crouchDrop = crouching ? -0.36 : 0;
      const bob = moving > 0.05 ? Math.abs(Math.sin(stride)) * 0.048 * moving : Math.sin(time * 2.0) * 0.012;
      bodyGroup.position.y = crouchDrop + bob;

      rightArm.rotation.x = -0.68 - recoil * 0.28;
      weaponMount.position.z = 0.32 - recoil * 0.065;
      headGroup.rotation.x = Math.sin(time * 1.4) * 0.018;
    },
  };
}

export interface BuiltWorldHandle {
  group: THREE.Group;
  stormWall: THREE.Mesh;
  oceanMesh: THREE.Mesh | null;
  updateEnvironment: (time: number, zoneX: number, zoneZ: number, zoneR: number) => void;
  dispose: () => void;
}

/**
 * Rebuilds the full realistic biome battlefield for any selected map (Erangel/Miramar/Sanhok/Livik/Vikendi) or WOW custom map.
 */
export function buildBiomeEnvironment(
  scene: THREE.Scene,
  mapId: MapId,
  layout: WorldLayout,
  textures: ProceduralTextureSet,
  sunLight: THREE.DirectionalLight,
  hemiLight: THREE.HemisphereLight
): BuiltWorldHandle {
  const theme = MAPS[mapId];
  textures.applyTheme(theme);

  scene.background = new THREE.Color(theme.fogColor);
  scene.fog = new THREE.FogExp2(theme.fogColor, theme.fogDensity);
  sunLight.color.setHex(theme.sunColor);
  sunLight.intensity = theme.sunIntensity;
  hemiLight.color.setHex(theme.hemiSky);
  hemiLight.groundColor.setHex(theme.hemiGround);

  const group = new THREE.Group();
  scene.add(group);

  // 1. Atmospheric Sky Gradient Dome
  const skyGeo = new THREE.SphereGeometry(440, 32, 20);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      topColor: { value: new THREE.Color(theme.skyTop) },
      midColor: { value: new THREE.Color(theme.skyMid) },
      horizonColor: { value: new THREE.Color(theme.skyHorizon) },
    },
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 topColor;
      uniform vec3 midColor;
      uniform vec3 horizonColor;
      varying vec3 vWorldPos;
      void main() {
        float h = normalize(vWorldPos).y;
        vec3 col = mix(horizonColor, midColor, smoothstep(-0.04, 0.28, h));
        col = mix(col, topColor, smoothstep(0.24, 0.85, h));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  group.add(new THREE.Mesh(skyGeo, skyMat));

  // Sun disc
  const sunDisc = new THREE.Mesh(
    new THREE.SphereGeometry(14, 16, 16),
    new THREE.MeshBasicMaterial({ color: theme.sunColor })
  );
  sunDisc.position.set(160, 118, -145);
  group.add(sunDisc);

  // 2. Ocean / Coastal water (skip for inland Miramar canyon desert)
  let oceanMesh: THREE.Mesh | null = null;
  if (theme.hasOcean) {
    oceanMesh = new THREE.Mesh(
      new THREE.CircleGeometry(WATER_RADIUS, 48),
      new THREE.MeshStandardMaterial({
        color: theme.waterColor,
        roughness: 0.2,
        metalness: 0.38,
      })
    );
    oceanMesh.rotation.x = -Math.PI / 2;
    oceanMesh.position.y = theme.seaLevel;
    oceanMesh.receiveShadow = true;
    group.add(oceanMesh);
  }

  // 3. Undulating Realistic Heightfield Terrain
  const terrSize = 270;
  const terrSeg = 84;
  const terrGeo = new THREE.PlaneGeometry(terrSize, terrSize, terrSeg, terrSeg);
  terrGeo.rotateX(-Math.PI / 2);
  const posAttr = terrGeo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(posAttr.count * 3);
  const cTmp = new THREE.Color();

  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    const h = groundHeightAt(x, z, mapId);
    posAttr.setY(i, h);

    const dist = Math.hypot(x, z);
    if (theme.hasOcean && h < theme.seaLevel + 1.15) {
      cTmp.setHex(theme.groundLow);
    } else if (dist < 28) {
      cTmp.setHex(theme.groundCompound);
    } else if (h > 3.0) {
      cTmp.setHex(theme.groundHigh);
    } else {
      cTmp.setHex(theme.groundMid);
    }
    colors[i * 3] = cTmp.r;
    colors[i * 3 + 1] = cTmp.g;
    colors[i * 3 + 2] = cTmp.b;
  }
  terrGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  terrGeo.computeVertexNormals();

  const terrain = new THREE.Mesh(
    terrGeo,
    new THREE.MeshStandardMaterial({
      map: textures.terrainAlbedo,
      roughnessMap: textures.terrainRoughness,
      vertexColors: true,
      roughness: mapId === 'vikendi' ? 0.72 : 0.94,
      metalness: 0.02,
    })
  );
  terrain.receiveShadow = true;
  group.add(terrain);

  // Subtle Asphalt Cross-Roads through the compound
  const roadMat = new THREE.MeshStandardMaterial({
    color: mapId === 'miramar' ? 0x695a46 : 0x3b3e42,
    roughness: 0.9,
    metalness: 0.04,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const roadNS = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 130), roadMat);
  roadNS.rotation.x = -Math.PI / 2;
  roadNS.position.set(0, 1.24, 0);
  roadNS.receiveShadow = true;
  const roadEW = new THREE.Mesh(new THREE.PlaneGeometry(130, 5.6), roadMat);
  roadEW.rotation.x = -Math.PI / 2;
  roadEW.position.set(0, 1.24, 13);
  roadEW.receiveShadow = true;
  group.add(roadNS, roadEW);

  // 4. Gritty Military Outposts, Watchtowers, Rusted Containers, Sandbags
  const buildObs = (o: ObstacleBox) => {
    const g = new THREE.Group();
    g.position.set(o.x, o.yBase, o.z);
    if (o.kind === 'building') {
      const wallMat = new THREE.MeshStandardMaterial({
        map: textures.concreteAlbedo,
        bumpMap: textures.concreteBump,
        bumpScale: 0.06,
        color: o.color ?? theme.buildingTint,
        roughness: 0.9,
        metalness: 0.04,
      });
      const trimMat = new THREE.MeshStandardMaterial({
        color: 0x474542,
        roughness: 0.75,
        metalness: 0.35,
      });
      const glassMat = new THREE.MeshStandardMaterial({
        color: 0x162430,
        roughness: 0.12,
        metalness: 0.85,
      });

      const body = new THREE.Mesh(new THREE.BoxGeometry(o.w, o.h, o.d), wallMat);
      body.position.y = o.h * 0.5;
      body.castShadow = true;
      body.receiveShadow = true;
      g.add(body);

      // Concrete roof slab & perimeter parapet lip
      const roof = new THREE.Mesh(new THREE.BoxGeometry(o.w + 0.5, 0.36, o.d + 0.5), trimMat);
      roof.position.y = o.h + 0.1;
      roof.castShadow = true;
      roof.receiveShadow = true;
      g.add(roof);

      const door = new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.35, 0.18), glassMat);
      door.position.set(0, 1.38, o.d * 0.5 + 0.02);
      g.add(door);

      for (const sx of [-1, 1]) {
        const winF = new THREE.Mesh(new THREE.BoxGeometry(1.65, 1.0, 0.15), glassMat);
        winF.position.set(sx * (o.w * 0.28), o.h * 0.62, o.d * 0.5 + 0.03);
        const winB = winF.clone();
        winB.position.z = -o.d * 0.5 - 0.03;
        g.add(winF, winB);
      }
      const ac = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.85, 1.25), trimMat);
      ac.position.set(o.w * 0.22, o.h + 0.65, -o.d * 0.2);
      ac.castShadow = true;
      g.add(ac);
    } else if (o.kind === 'tower') {
      const steelMat = new THREE.MeshStandardMaterial({
        color: 0x454742,
        roughness: 0.48,
        metalness: 0.65,
      });
      const deckMat = new THREE.MeshStandardMaterial({
        color: 0x7a6c56,
        roughness: 0.88,
        metalness: 0.08,
      });
      for (const lx of [-1, 1]) {
        for (const lz of [-1, 1]) {
          const leg = new THREE.Mesh(new THREE.BoxGeometry(0.4, o.h - 2.2, 0.4), steelMat);
          leg.position.set(lx * (o.w * 0.36), (o.h - 2.2) * 0.5, lz * (o.d * 0.36));
          leg.castShadow = true;
          g.add(leg);
        }
      }
      const deck = new THREE.Mesh(new THREE.BoxGeometry(o.w, 0.45, o.d), deckMat);
      deck.position.y = o.h - 2.2;
      deck.castShadow = true;
      deck.receiveShadow = true;
      g.add(deck);
      const canopy = new THREE.Mesh(new THREE.BoxGeometry(o.w + 0.65, 0.28, o.d + 0.65), steelMat);
      canopy.position.y = o.h;
      canopy.castShadow = true;
      g.add(canopy);
    } else if (o.kind === 'container') {
      const mat = new THREE.MeshStandardMaterial({
        color: o.color ?? 0x7d3228,
        bumpMap: textures.containerBump,
        bumpScale: 0.09,
        roughness: 0.58,
        metalness: 0.48,
      });
      const frameMat = new THREE.MeshStandardMaterial({
        color: 0x26292e,
        roughness: 0.42,
        metalness: 0.78,
      });
      const body = new THREE.Mesh(new THREE.BoxGeometry(o.w, o.h, o.d), mat);
      body.position.y = o.h * 0.5;
      body.castShadow = true;
      body.receiveShadow = true;
      g.add(body);
      const trim = new THREE.Mesh(new THREE.BoxGeometry(o.w + 0.1, 0.16, o.d + 0.1), frameMat);
      trim.position.y = o.h;
      g.add(trim);
    } else {
      const mat = new THREE.MeshStandardMaterial({
        map: o.kind === 'sandbag' ? textures.sandbagAlbedo : textures.concreteAlbedo,
        bumpMap: textures.concreteBump,
        bumpScale: 0.04,
        color: o.kind === 'sandbag' ? 0xa39172 : 0x8d867a,
        roughness: 0.94,
        metalness: 0.04,
      });
      const wall = new THREE.Mesh(new THREE.BoxGeometry(o.w, o.h, o.d), mat);
      wall.position.y = o.h * 0.5;
      wall.castShadow = true;
      wall.receiveShadow = true;
      g.add(wall);
    }
    group.add(g);
  };
  layout.obstacles.forEach(buildObs);

  // 5. Biome-Tuned Instanced Trees
  if (layout.trees.length > 0) {
    const tCount = layout.trees.length;
    const trunkGeo = new THREE.CylinderGeometry(0.2, 0.34, 3.3, 8);
    trunkGeo.translate(0, 1.65, 0);
    const trunkInst = new THREE.InstancedMesh(
      trunkGeo,
      new THREE.MeshStandardMaterial({ color: 0x4d3a29, roughness: 0.94, metalness: 0.02 }),
      tCount
    );
    const c1Geo = new THREE.ConeGeometry(2.15, 4.3, 8);
    c1Geo.translate(0, 4.2, 0);
    const c2Geo = new THREE.ConeGeometry(1.55, 3.3, 8);
    c2Geo.translate(0, 6.2, 0);
    const folMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.88, metalness: 0.02 });
    const c1Inst = new THREE.InstancedMesh(c1Geo, folMat, tCount);
    const c2Inst = new THREE.InstancedMesh(c2Geo, folMat, tCount);
    trunkInst.castShadow = true;
    c1Inst.castShadow = true;
    c2Inst.castShadow = true;

    const dummy = new THREE.Object3D();
    layout.trees.forEach((t, i) => {
      const y = groundHeightAt(t.x, t.z, mapId) - 0.15;
      dummy.position.set(t.x, y, t.z);
      dummy.rotation.set(0, t.rotY, 0);
      dummy.scale.setScalar(t.scale);
      dummy.updateMatrix();
      trunkInst.setMatrixAt(i, dummy.matrix);
      c1Inst.setMatrixAt(i, dummy.matrix);
      c2Inst.setMatrixAt(i, dummy.matrix);
      cTmp.setHex(theme.foliageColors[i % theme.foliageColors.length]);
      c1Inst.setColorAt(i, cTmp);
      c2Inst.setColorAt(i, cTmp);
    });
    trunkInst.computeBoundingSphere();
    c1Inst.computeBoundingSphere();
    c2Inst.computeBoundingSphere();
    group.add(trunkInst, c1Inst, c2Inst);
  }

  // 6. Biome-Tuned Instanced Rocks & Boulders
  if (layout.rocks.length > 0) {
    const rockInst = new THREE.InstancedMesh(
      new THREE.DodecahedronGeometry(1.0, 1),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92, metalness: 0.04, flatShading: true }),
      layout.rocks.length
    );
    rockInst.castShadow = true;
    rockInst.receiveShadow = true;
    const dummy = new THREE.Object3D();
    layout.rocks.forEach((r, i) => {
      const y = groundHeightAt(r.x, r.z, mapId) + r.scaleY * 0.14;
      dummy.position.set(r.x, y, r.z);
      dummy.rotation.set(0.15, r.rotY, 0.1);
      dummy.scale.set(r.scaleX, r.scaleY, r.scaleZ);
      dummy.updateMatrix();
      rockInst.setMatrixAt(i, dummy.matrix);
      cTmp.setHex(theme.rockColors[i % theme.rockColors.length]);
      rockInst.setColorAt(i, cTmp);
    });
    rockInst.computeBoundingSphere();
    group.add(rockInst);
  }

  // 7. Helipad Showcase Stage
  const padY = groundHeightAt(0, 6, mapId);
  const padGroup = new THREE.Group();
  padGroup.position.set(0, padY + 0.08, 6);
  const padDisc = new THREE.Mesh(
    new THREE.CylinderGeometry(3.4, 3.85, 0.25, 28),
    new THREE.MeshStandardMaterial({ color: 0x33383e, roughness: 0.72, metalness: 0.42 })
  );
  padDisc.receiveShadow = true;
  padGroup.add(padDisc);
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(2.65, 2.95, 28),
    new THREE.MeshBasicMaterial({ color: theme.accentHex, side: THREE.DoubleSide })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.14;
  padGroup.add(ring);
  group.add(padGroup);

  // 8. Electric Blue Storm Zone Wall
  const stormMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.22,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const stormWall = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 95, 64, 1, true), stormMat);
  stormWall.position.set(0, 40, 0);
  stormWall.scale.set(theme.worldRadius, 1, theme.worldRadius);
  group.add(stormWall);

  return {
    group,
    stormWall,
    oceanMesh,
    updateEnvironment(time: number, zx: number, zz: number, zr: number) {
      stormWall.position.set(zx, 40, zz);
      stormWall.scale.set(Math.max(1, zr), 1, Math.max(1, zr));
      stormMat.opacity = 0.16 + Math.sin(time * 2.5) * 0.04;
      if (oceanMesh) {
        oceanMesh.position.y = theme.seaLevel + Math.sin(time * 0.85) * 0.08;
      }
    },
    dispose() {
      scene.remove(group);
      group.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry?.dispose();
          if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
          else obj.material?.dispose();
        }
      });
    },
  };
}
