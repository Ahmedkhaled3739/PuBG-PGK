import type {
  MapId,
  MapThemeSpec,
  ObstacleBox,
  RockSpec,
  SkinId,
  SkinSpec,
  TreeSpec,
  WeaponId,
  WeaponSpec,
  WowObstacleItem,
} from './types';

export const ADMIN_EMAIL = 'ahmedff5262@gmail.com';
export const WORLD_RADIUS = 105;
export const SEA_LEVEL = -1.6;
export const WATER_RADIUS = 360;
export const PLAYER_EYE_HEIGHT = 1.64;
export const PLAYER_RADIUS = 0.55;
export const PLAYER_HEIGHT = 1.86;

export const MAPS: Record<MapId, MapThemeSpec> = {
  erangel: {
    id: 'erangel',
    name: 'ERANGEL',
    arabicName: 'إرانغل',
    subtitle: 'جزيرة الساحل والمجمع العسكري',
    sizeLabel: '8×8 كم',
    playerLabel: 'كلاسيكي',
    worldRadius: 105,
    seaLevel: -1.6,
    hasOcean: true,
    skyTop: 0x2c5c8a,
    skyMid: 0x7ea5c4,
    skyHorizon: 0xdccbb2,
    fogColor: 0xcabaa0,
    fogDensity: 0.0044,
    sunColor: 0xffe8bd,
    sunIntensity: 2.25,
    hemiSky: 0x8fb8de,
    hemiGround: 0x7d6b4e,
    terrainBase: '#636846',
    terrainAlt1: 'rgba(84, 92, 54, 0.30)',
    terrainAlt2: 'rgba(130, 114, 80, 0.25)',
    groundLow: 0xbda880,
    groundMid: 0x6f784c,
    groundHigh: 0x736c58,
    groundCompound: 0x8c8270,
    foliageColors: [0x3b522c, 0x496134, 0x314525, 0x526438],
    rockColors: [0x6e6a62, 0x5c5852, 0x7a7366],
    buildingTint: 0xb5aa98,
    waterColor: 0x19536b,
    accentHex: '#f5a623',
  },
  miramar: {
    id: 'miramar',
    name: 'MIRAMAR',
    arabicName: 'ميرامار',
    subtitle: 'صحراء الهضاب والمدن المهجورة',
    sizeLabel: '8×8 كم',
    playerLabel: 'قناصين',
    worldRadius: 105,
    seaLevel: -2.4,
    hasOcean: false,
    skyTop: 0x3f6e96,
    skyMid: 0xc9a97c,
    skyHorizon: 0xe6c79a,
    fogColor: 0xd9ba8d,
    fogDensity: 0.0052,
    sunColor: 0xffdeb0,
    sunIntensity: 2.55,
    hemiSky: 0xd4c3a3,
    hemiGround: 0x8c6742,
    terrainBase: '#a88455',
    terrainAlt1: 'rgba(186, 145, 92, 0.32)',
    terrainAlt2: 'rgba(135, 95, 55, 0.28)',
    groundLow: 0xc29f6d,
    groundMid: 0xb28a56,
    groundHigh: 0x8c6541,
    groundCompound: 0x997c57,
    foliageColors: [0x696843, 0x595736, 0x736c42, 0x505031],
    rockColors: [0x996d49, 0x82593b, 0xa87c55],
    buildingTint: 0xc2a178,
    waterColor: 0x475e66,
    accentHex: '#fb923c',
  },
  sanhok: {
    id: 'sanhok',
    name: 'SANHOK',
    arabicName: 'سانوك',
    subtitle: 'غابات استوائية واشتباكات سريعة',
    sizeLabel: '4×4 كم',
    playerLabel: 'مواجهة سريعة',
    worldRadius: 96,
    seaLevel: -1.4,
    hasOcean: true,
    skyTop: 0x2f545c,
    skyMid: 0x6f948e,
    skyHorizon: 0xb8c7b8,
    fogColor: 0xaabaa9,
    fogDensity: 0.0068,
    sunColor: 0xf7e8c6,
    sunIntensity: 1.9,
    hemiSky: 0x91b3a8,
    hemiGround: 0x3b4d32,
    terrainBase: '#3e5932',
    terrainAlt1: 'rgba(46, 79, 36, 0.35)',
    terrainAlt2: 'rgba(84, 72, 48, 0.28)',
    groundLow: 0x8f7d57,
    groundMid: 0x405c31,
    groundHigh: 0x495439,
    groundCompound: 0x6c6555,
    foliageColors: [0x214222, 0x2c5228, 0x1b381e, 0x365c2c],
    rockColors: [0x4c524a, 0x3d423b, 0x5c5e53],
    buildingTint: 0x8b8473,
    waterColor: 0x1a5c5e,
    accentHex: '#4ade80',
  },
  livik: {
    id: 'livik',
    name: 'LIVIK',
    arabicName: 'ليفيك',
    subtitle: 'وادي الشمال السريع والمرتفعات',
    sizeLabel: '2×2 كم',
    playerLabel: 'مباراة 5 دقائق',
    worldRadius: 88,
    seaLevel: -1.8,
    hasOcean: true,
    skyTop: 0x2b4d6e,
    skyMid: 0x7a9bb5,
    skyHorizon: 0xc9d4db,
    fogColor: 0xbcc7cf,
    fogDensity: 0.0052,
    sunColor: 0xfff0d9,
    sunIntensity: 2.05,
    hemiSky: 0xa6c1d9,
    hemiGround: 0x5e6152,
    terrainBase: '#5d6b52',
    terrainAlt1: 'rgba(115, 130, 100, 0.28)',
    terrainAlt2: 'rgba(148, 154, 150, 0.24)',
    groundLow: 0x8c8778,
    groundMid: 0x5b6b4d,
    groundHigh: 0xb6bec4,
    groundCompound: 0x7a7f7d,
    foliageColors: [0x2d4a34, 0x38573c, 0x263f2e, 0x456047],
    rockColors: [0x61676e, 0x50555c, 0x737980],
    buildingTint: 0x9ea5a8,
    waterColor: 0x234c66,
    accentHex: '#38bdf8',
  },
  vikendi: {
    id: 'vikendi',
    name: 'VIKENDI',
    arabicName: 'فيكندي',
    subtitle: 'سهول الجليد والغابات الشتوية',
    sizeLabel: '6×6 كم',
    playerLabel: 'جليدية',
    worldRadius: 105,
    seaLevel: -1.6,
    hasOcean: true,
    skyTop: 0x46627d,
    skyMid: 0x9bb0c2,
    skyHorizon: 0xdce4eb,
    fogColor: 0xcfd9e2,
    fogDensity: 0.0055,
    sunColor: 0xf0f6ff,
    sunIntensity: 1.95,
    hemiSky: 0xd0e0f0,
    hemiGround: 0x7d8a96,
    terrainBase: '#cdd6de',
    terrainAlt1: 'rgba(240, 245, 250, 0.35)',
    terrainAlt2: 'rgba(130, 145, 160, 0.25)',
    groundLow: 0x9faab5,
    groundMid: 0xd8e0e6,
    groundHigh: 0xe6ecf0,
    groundCompound: 0x9aa4ad,
    foliageColors: [0x354d47, 0x2c423d, 0x455e57, 0x5d706b],
    rockColors: [0x6c7782, 0x58626b, 0x808b96],
    buildingTint: 0x98a4b0,
    waterColor: 0x294a63,
    accentHex: '#7dd3fc',
  },
};

export const MAP_LIST: MapThemeSpec[] = [
  MAPS.erangel,
  MAPS.miramar,
  MAPS.sanhok,
  MAPS.livik,
  MAPS.vikendi,
];

export const WEAPONS: Record<WeaponId, WeaponSpec> = {
  m416: {
    id: 'm416',
    name: 'M416',
    arabicName: 'إم 416 تكتيكي',
    category: 'هجوم متوازن',
    damage: 24,
    headshotMult: 2.15,
    fireRate: 9.8,
    magSize: 30,
    reserveAmmo: 150,
    reloadTime: 1.85,
    range: 190,
    spread: 0.014,
    recoil: 0.012,
    adsFov: 42,
    auto: true,
    bulletSpeed: 240,
    accentColor: '#38bdf8',
  },
  ak47: {
    id: 'ak47',
    name: 'AKM',
    arabicName: 'إيه كيه إم',
    category: 'ضرر عالٍ',
    damage: 34,
    headshotMult: 2.25,
    fireRate: 7.0,
    magSize: 30,
    reserveAmmo: 120,
    reloadTime: 2.15,
    range: 180,
    spread: 0.022,
    recoil: 0.021,
    adsFov: 44,
    auto: true,
    bulletSpeed: 220,
    accentColor: '#f5a623',
  },
  mp5: {
    id: 'mp5',
    name: 'UMP45',
    arabicName: 'يو إم بي 45',
    category: 'رشاش قريب',
    damage: 20,
    headshotMult: 1.9,
    fireRate: 12.6,
    magSize: 35,
    reserveAmmo: 180,
    reloadTime: 1.45,
    range: 110,
    spread: 0.028,
    recoil: 0.0085,
    adsFov: 46,
    auto: true,
    bulletSpeed: 195,
    accentColor: '#34d399',
  },
  awm: {
    id: 'awm',
    name: 'AWM',
    arabicName: 'قناصة AWM',
    category: 'قناصة بعيدة',
    damage: 98,
    headshotMult: 2.5,
    fireRate: 0.85,
    magSize: 5,
    reserveAmmo: 25,
    reloadTime: 2.7,
    range: 270,
    spread: 0.002,
    recoil: 0.05,
    adsFov: 19,
    auto: false,
    bulletSpeed: 340,
    accentColor: '#f43f5e',
  },
};

export const WEAPON_LIST: WeaponSpec[] = [
  WEAPONS.m416,
  WEAPONS.ak47,
  WEAPONS.mp5,
  WEAPONS.awm,
];

export const SKINS: Record<SkinId, SkinSpec> = {
  desert: {
    id: 'desert',
    name: 'Desert Ops',
    arabicName: 'صحراوي',
    primary: 0x9b8662,
    secondary: 0x524634,
    armor: 0x33302b,
    accent: 0xb8964e,
    skin: 0xc2936f,
    visor: 0x16222c,
    swatch: '#9b8662',
  },
  jungle: {
    id: 'jungle',
    name: 'Ranger Camo',
    arabicName: 'غابة',
    primary: 0x3d4d34,
    secondary: 0x262e21,
    armor: 0x252924,
    accent: 0x6c8056,
    skin: 0xb88964,
    visor: 0x182621,
    swatch: '#3d4d34',
  },
  shadow: {
    id: 'shadow',
    name: 'Black Ops',
    arabicName: 'شبح',
    primary: 0x282d33,
    secondary: 0x181c20,
    armor: 0x13161a,
    accent: 0x4f6d82,
    skin: 0xc0916d,
    visor: 0x122230,
    swatch: '#2d353e',
  },
  crimson: {
    id: 'crimson',
    name: 'Redline Guard',
    arabicName: 'قرمزي',
    primary: 0x6b2828,
    secondary: 0x292020,
    armor: 0x211c1c,
    accent: 0xb89049,
    skin: 0xbc8c68,
    visor: 0x2b1717,
    swatch: '#7a2c2c',
  },
  arctic: {
    id: 'arctic',
    name: 'Frost Recon',
    arabicName: 'جليدي',
    primary: 0xb4bfc9,
    secondary: 0x5b6773,
    armor: 0x313942,
    accent: 0x64b0d9,
    skin: 0xc49a7a,
    visor: 0x1b3347,
    swatch: '#b4bfc9',
    exclusive: true,
  },
  gold: {
    id: 'gold',
    name: 'Conqueror Gold',
    arabicName: 'الكونكر الذهبي',
    primary: 0x262420,
    secondary: 0x171614,
    armor: 0xb88d35,
    accent: 0xf7d06b,
    skin: 0xc49470,
    visor: 0x2e2510,
    swatch: '#c99c38',
    exclusive: true,
  },
};

export const SKIN_LIST: SkinSpec[] = [
  SKINS.desert,
  SKINS.jungle,
  SKINS.shadow,
  SKINS.crimson,
  SKINS.arctic,
  SKINS.gold,
];

export const BOT_NAMES: string[] = [
  'صقر_الصحراء',
  'كوبرا_X',
  'نمر_الليل',
  'Ghost_KSA',
  'البرق_99',
  'Falcon_EG',
  'أسد_العاصفة',
  'Viper_77',
  'ذئب_الجبل',
  'Reaper_JO',
  'سفاح_الميدان',
  'Shadow_DZ',
  'عقاب_الفجر',
  'Titan_MA',
  'قناص_النخيل',
  'Blaze_IQ',
  'فرسان_الرمال',
  'Nova_KW',
];

export function getRankInfo(xp: number): { name: string; color: string; nextXp: number; tier: number } {
  if (xp < 300) return { name: 'برونز', color: '#cd7f32', nextXp: 300, tier: 1 };
  if (xp < 800) return { name: 'فضة', color: '#cbd5e1', nextXp: 800, tier: 2 };
  if (xp < 1600) return { name: 'ذهب', color: '#fbbf24', nextXp: 1600, tier: 3 };
  if (xp < 2800) return { name: 'بلاتينيوم', color: '#38bdf8', nextXp: 2800, tier: 4 };
  if (xp < 4500) return { name: 'ماسي', color: '#a78bfa', nextXp: 4500, tier: 5 };
  if (xp < 7000) return { name: 'التاج', color: '#f472b6', nextXp: 7000, tier: 6 };
  return { name: 'كونكر', color: '#f5a623', nextXp: Math.ceil((xp + 1) / 1000) * 1000, tier: 7 };
}

export function getLevelFromXp(xp: number): number {
  return Math.max(1, Math.min(200, Math.floor(xp / 250) + 1));
}

export function generateNumericPlayerId(): string {
  const prefix = '5';
  let rest = '';
  for (let i = 0; i < 9; i++) rest += Math.floor(Math.random() * 10);
  return prefix + rest;
}

function seededRandom(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export function groundHeightAt(x: number, z: number, mapId: MapId = 'erangel'): number {
  const dist = Math.hypot(x, z);
  const seedOffset =
    mapId === 'miramar' ? 1.4 : mapId === 'sanhok' ? 2.8 : mapId === 'livik' ? 4.1 : mapId === 'vikendi' ? 5.5 : 0;
  const hillAmp = mapId === 'miramar' ? 2.9 : mapId === 'livik' ? 2.6 : mapId === 'vikendi' ? 2.0 : 2.1;

  const hill1 = Math.sin(x * 0.032 + 0.5 + seedOffset) * Math.cos(z * 0.029 - 0.3 + seedOffset) * hillAmp;
  const hill2 = Math.sin((x + z) * 0.055 + seedOffset) * 0.85;
  const ridge = Math.cos(x * 0.018 - 1.1) * Math.sin(z * 0.022 + 0.8) * 1.8;

  const flatFactor = Math.min(1, Math.max(0, (dist - 16) / 36));
  let h = (hill1 + hill2 + ridge) * (0.16 + 0.84 * flatFactor) + 1.15;

  const spec = MAPS[mapId];
  if (spec.hasOcean && dist > spec.worldRadius - 22) {
    const t = Math.min(1, (dist - (spec.worldRadius - 22)) / 36);
    const smooth = t * t * (3 - 2 * t);
    h = h * (1 - smooth) + -4.5 * smooth;
  } else if (!spec.hasOcean && dist > spec.worldRadius - 14) {
    // Natural canyon cliff wall rise around Miramar desert basin
    const t = Math.min(1, (dist - (spec.worldRadius - 14)) / 26);
    h += t * t * 14;
  }

  return h;
}

export interface WorldLayout {
  obstacles: ObstacleBox[];
  trees: TreeSpec[];
  rocks: RockSpec[];
  spawnPoints: Array<{ x: number; z: number }>;
  lootSpawns: Array<{ x: number; z: number; isAirdrop?: boolean }>;
}

const layoutCache = new Map<string, WorldLayout>();

export function buildWorldLayoutForMap(
  mapId: MapId = 'erangel',
  customObstacles?: WowObstacleItem[]
): WorldLayout {
  const cacheKey = customObstacles ? `wow_${mapId}_${customObstacles.length}` : mapId;
  if (!customObstacles && layoutCache.has(cacheKey)) {
    return layoutCache.get(cacheKey)!;
  }

  const seedNum =
    mapId === 'erangel'
      ? 202607
      : mapId === 'miramar'
      ? 304519
      : mapId === 'sanhok'
      ? 409211
      : mapId === 'livik'
      ? 518823
      : 629107;
  const rand = seededRandom(seedNum);
  const theme = MAPS[mapId];
  const obstacles: ObstacleBox[] = [];

  const addObs = (
    id: string,
    x: number,
    z: number,
    w: number,
    h: number,
    d: number,
    kind: ObstacleBox['kind'],
    color?: number
  ) => {
    const yBase = groundHeightAt(x, z, mapId) - 0.38;
    obstacles.push({ id, x, z, yBase, w, h, d, kind, color });
  };

  if (customObstacles && customObstacles.length > 0) {
    customObstacles.forEach((o, i) => {
      addObs(`wow_${i}`, o.x, o.z, o.w, o.h, o.d, o.kind, o.color ?? theme.buildingTint);
    });
  } else {
    // Rich military compound layout tuned per map theme
    const bColor = theme.buildingTint;
    const scale = mapId === 'livik' ? 0.85 : 1.0;

    addObs('hq_main', 0, -4, 14, 5.4, 9.5, 'building', bColor);
    addObs('hq_annex', -16 * scale, 8 * scale, 9.5, 4.5, 7.5, 'building', bColor);
    addObs('hq_east', 18 * scale, 10 * scale, 10.5, 4.7, 8, 'building', bColor);
    addObs('hq_north_w', -22 * scale, -26 * scale, 10, 4.6, 7, 'building', bColor);
    addObs('hq_north_e', 24 * scale, -28 * scale, 11, 5.1, 8.5, 'building', bColor);
    addObs('outpost_sw', -44 * scale, 34 * scale, 9.5, 4.3, 7.5, 'building', bColor);
    addObs('outpost_se', 46 * scale, 30 * scale, 10, 4.5, 8, 'building', bColor);
    addObs('outpost_n', 2, -52 * scale, 12, 4.8, 8.5, 'building', bColor);
    addObs('outpost_s', -4, 50 * scale, 11.5, 4.5, 8, 'building', bColor);
    addObs('outpost_w', -52 * scale, -8, 9.5, 4.2, 8.5, 'building', bColor);
    addObs('outpost_e', 52 * scale, -12, 10, 4.5, 8.5, 'building', bColor);

    addObs('tower_1', 34 * scale, -40 * scale, 4.2, 9.6, 4.2, 'tower', 0x5d5a52);
    addObs('tower_2', -36 * scale, -42 * scale, 4.2, 9.6, 4.2, 'tower', 0x5d5a52);
    addObs('tower_3', 28 * scale, 42 * scale, 4.2, 9.6, 4.2, 'tower', 0x5d5a52);
    addObs('tower_4', -30 * scale, 40 * scale, 4.2, 9.6, 4.2, 'tower', 0x5d5a52);

    const containerColors = [0x7d3228, 0x2a485e, 0x3f5439, 0x8f6626, 0x454c54];
    const containerCoords: Array<[number, number, number, number]> = [
      [-6, 16, 6.2, 2.7],
      [7, 17, 2.7, 6.2],
      [13, -15, 6.2, 2.7],
      [-12, -16, 6.2, 2.7],
      [30, 6, 2.7, 6.2],
      [-32, 4, 2.7, 6.2],
      [38, -24, 6.2, 2.7],
      [-40, -24, 6.2, 2.7],
      [14, 32, 6.2, 2.7],
      [-14, 30, 6.2, 2.7],
      [18, -42, 6.2, 2.7],
      [-16, -40, 2.7, 6.2],
      [58, 14, 2.7, 6.2],
      [-58, 16, 2.7, 6.2],
    ];
    containerCoords.forEach(([x, z, w, d], i) => {
      addObs(`cont_${i}`, x * scale, z * scale, w, 2.95, d, 'container', containerColors[i % containerColors.length]);
    });

    const coverCoords: Array<[number, number, number, number]> = [
      [0, 11, 5.2, 1.0],
      [-10, 1, 1.0, 4.8],
      [11, 2, 1.0, 4.8],
      [22, -6, 5.0, 1.0],
      [-24, -5, 5.0, 1.0],
      [0, -22, 5.6, 1.0],
      [0, 28, 5.6, 1.0],
      [28, 22, 4.8, 1.0],
      [-30, 20, 4.8, 1.0],
      [44, 8, 1.0, 5.0],
      [-46, 10, 1.0, 5.0],
    ];
    coverCoords.forEach(([x, z, w, d], i) => {
      addObs(`cover_${i}`, x * scale, z * scale, w, 1.38, d, i % 2 === 0 ? 'sandbag' : 'wall', 0x9c8c72);
    });
  }

  const isClear = (x: number, z: number, pad: number) => {
    for (const o of obstacles) {
      if (Math.abs(x - o.x) < o.w * 0.5 + pad && Math.abs(z - o.z) < o.d * 0.5 + pad) return false;
    }
    return true;
  };

  const treeCount =
    mapId === 'sanhok' ? 165 : mapId === 'miramar' ? 36 : customObstacles ? 42 : 112;
  const trees: TreeSpec[] = [];
  for (let i = 0; i < treeCount; i++) {
    const a = rand() * Math.PI * 2;
    const dist = 16 + Math.pow(rand(), 0.72) * (theme.worldRadius - 24);
    const x = Math.cos(a) * dist;
    const z = Math.sin(a) * dist;
    if (!isClear(x, z, 3.2)) continue;
    trees.push({
      x,
      z,
      scale: mapId === 'sanhok' ? 0.95 + rand() * 0.7 : 0.8 + rand() * 0.55,
      rotY: rand() * Math.PI * 2,
      variant: i % 2,
    });
  }

  const rocks: RockSpec[] = [];
  const rockCount = mapId === 'miramar' ? 98 : 74;
  for (let i = 0; i < rockCount; i++) {
    const a = rand() * Math.PI * 2;
    const coastal = i < 30;
    const dist = coastal ? theme.worldRadius - 22 + rand() * 12 : 18 + rand() * (theme.worldRadius - 32);
    const x = Math.cos(a) * dist;
    const z = Math.sin(a) * dist;
    if (!coastal && !isClear(x, z, 2.8)) continue;
    const base = coastal ? 2.5 + rand() * 2.9 : 0.9 + rand() * 1.45;
    rocks.push({
      x,
      z,
      scaleX: base * (0.9 + rand() * 0.55),
      scaleY: base * (0.5 + rand() * 0.55),
      scaleZ: base * (0.9 + rand() * 0.55),
      rotY: rand() * Math.PI * 2,
    });
  }

  const spawnPoints: Array<{ x: number; z: number }> = [];
  const spRing = Math.max(38, theme.worldRadius - 34);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 + 0.15;
    const d = i % 2 === 0 ? spRing * 0.8 : spRing;
    let x = Math.cos(a) * d;
    let z = Math.sin(a) * d;
    if (!isClear(x, z, 2.4)) {
      x += 6;
      z += 6;
    }
    spawnPoints.push({ x, z });
  }

  const lootSpawns: Array<{ x: number; z: number; isAirdrop?: boolean }> = [
    { x: 0, z: 4, isAirdrop: true },
    { x: -10, z: -10 },
    { x: 10, z: 8 },
    { x: -24, z: 14 },
    { x: 26, z: -12 },
    { x: 34, z: 18 },
    { x: -34, z: -20 },
    { x: 0, z: -32, isAirdrop: true },
    { x: 0, z: 34, isAirdrop: true },
    { x: -42, z: 24 },
    { x: 42, z: 20 },
    { x: -44, z: -18 },
    { x: 44, z: -20 },
    { x: 18, z: 40 },
    { x: -18, z: 40 },
    { x: 18, z: -42 },
    { x: -18, z: -42 },
  ];

  const layout: WorldLayout = { obstacles, trees, rocks, spawnPoints, lootSpawns };
  if (!customObstacles) {
    layoutCache.set(cacheKey, layout);
  }
  return layout;
}

export const WORLD_LAYOUT: WorldLayout = buildWorldLayoutForMap('erangel');

export function resolveWorldCollisions(
  x: number,
  z: number,
  radius: number,
  layout: WorldLayout = WORLD_LAYOUT,
  maxRadius: number = WORLD_RADIUS
): { x: number; z: number } {
  let rx = x;
  let rz = z;

  for (const o of layout.obstacles) {
    const halfW = o.w * 0.5;
    const halfD = o.d * 0.5;
    const closestX = Math.max(o.x - halfW, Math.min(rx, o.x + halfW));
    const closestZ = Math.max(o.z - halfD, Math.min(rz, o.z + halfD));
    const dx = rx - closestX;
    const dz = rz - closestZ;
    const distSq = dx * dx + dz * dz;

    if (distSq < radius * radius) {
      if (distSq > 0.00001) {
        const dist = Math.sqrt(distSq);
        const push = radius - dist;
        rx += (dx / dist) * push;
        rz += (dz / dist) * push;
      } else {
        const penX = halfW + radius - Math.abs(rx - o.x);
        const penZ = halfD + radius - Math.abs(rz - o.z);
        if (penX < penZ) rx += rx >= o.x ? penX : -penX;
        else rz += rz >= o.z ? penZ : -penZ;
      }
    }
  }

  const d = Math.hypot(rx, rz);
  const bound = maxRadius - 2;
  if (d > bound) {
    rx = (rx / d) * bound;
    rz = (rz / d) * bound;
  }

  return { x: rx, z: rz };
}

export function rayHitsObstacle(
  ox: number,
  oy: number,
  oz: number,
  dx: number,
  dy: number,
  dz: number,
  maxDist: number,
  layout: WorldLayout = WORLD_LAYOUT
): number | null {
  let closest: number | null = null;

  for (const o of layout.obstacles) {
    const minX = o.x - o.w * 0.5;
    const maxX = o.x + o.w * 0.5;
    const minY = o.yBase;
    const maxY = o.yBase + o.h;
    const minZ = o.z - o.d * 0.5;
    const maxZ = o.z + o.d * 0.5;

    let tmin = 0;
    let tmax = maxDist;

    if (Math.abs(dx) < 1e-6) {
      if (ox < minX || ox > maxX) continue;
    } else {
      let t1 = (minX - ox) / dx;
      let t2 = (maxX - ox) / dx;
      if (t1 > t2) [t1, t2] = [t2, t1];
      tmin = Math.max(tmin, t1);
      tmax = Math.min(tmax, t2);
      if (tmin > tmax) continue;
    }

    if (Math.abs(dy) < 1e-6) {
      if (oy < minY || oy > maxY) continue;
    } else {
      let t1 = (minY - oy) / dy;
      let t2 = (maxY - oy) / dy;
      if (t1 > t2) [t1, t2] = [t2, t1];
      tmin = Math.max(tmin, t1);
      tmax = Math.min(tmax, t2);
      if (tmin > tmax) continue;
    }

    if (Math.abs(dz) < 1e-6) {
      if (oz < minZ || oz > maxZ) continue;
    } else {
      let t1 = (minZ - oz) / dz;
      let t2 = (maxZ - oz) / dz;
      if (t1 > t2) [t1, t2] = [t2, t1];
      tmin = Math.max(tmin, t1);
      tmax = Math.min(tmax, t2);
      if (tmin > tmax) continue;
    }

    if (tmin > 0 && tmin < maxDist && (closest === null || tmin < closest)) {
      closest = tmin;
    }
  }

  return closest;
}
