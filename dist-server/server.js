// server.ts
import express from "express";
import http from "http";
import path from "path";
import { fileURLToPath } from "url";
import { WebSocket, WebSocketServer } from "ws";

// src/game/config.ts
var WORLD_RADIUS = 105;
var PLAYER_EYE_HEIGHT = 1.64;
var MAPS = {
  erangel: {
    id: "erangel",
    name: "ERANGEL",
    arabicName: "\u0625\u0631\u0627\u0646\u063A\u0644",
    subtitle: "\u062C\u0632\u064A\u0631\u0629 \u0627\u0644\u0633\u0627\u062D\u0644 \u0648\u0627\u0644\u0645\u062C\u0645\u0639 \u0627\u0644\u0639\u0633\u0643\u0631\u064A",
    sizeLabel: "8\xD78 \u0643\u0645",
    playerLabel: "\u0643\u0644\u0627\u0633\u064A\u0643\u064A",
    worldRadius: 105,
    seaLevel: -1.6,
    hasOcean: true,
    skyTop: 2907274,
    skyMid: 8299972,
    skyHorizon: 14470066,
    fogColor: 13286048,
    fogDensity: 44e-4,
    sunColor: 16771261,
    sunIntensity: 2.25,
    hemiSky: 9418974,
    hemiGround: 8219470,
    terrainBase: "#636846",
    terrainAlt1: "rgba(84, 92, 54, 0.30)",
    terrainAlt2: "rgba(130, 114, 80, 0.25)",
    groundLow: 12429440,
    groundMid: 7305292,
    groundHigh: 7564376,
    groundCompound: 9208432,
    foliageColors: [3887660, 4809012, 3228965, 5399608],
    rockColors: [7236194, 6051922, 8024934],
    buildingTint: 11905688,
    waterColor: 1659755,
    accentHex: "#f5a623"
  },
  miramar: {
    id: "miramar",
    name: "MIRAMAR",
    arabicName: "\u0645\u064A\u0631\u0627\u0645\u0627\u0631",
    subtitle: "\u0635\u062D\u0631\u0627\u0621 \u0627\u0644\u0647\u0636\u0627\u0628 \u0648\u0627\u0644\u0645\u062F\u0646 \u0627\u0644\u0645\u0647\u062C\u0648\u0631\u0629",
    sizeLabel: "8\xD78 \u0643\u0645",
    playerLabel: "\u0642\u0646\u0627\u0635\u064A\u0646",
    worldRadius: 105,
    seaLevel: -2.4,
    hasOcean: false,
    skyTop: 4157078,
    skyMid: 13216124,
    skyHorizon: 15124378,
    fogColor: 14269069,
    fogDensity: 52e-4,
    sunColor: 16768688,
    sunIntensity: 2.55,
    hemiSky: 13943715,
    hemiGround: 9201474,
    terrainBase: "#a88455",
    terrainAlt1: "rgba(186, 145, 92, 0.32)",
    terrainAlt2: "rgba(135, 95, 55, 0.28)",
    groundLow: 12754797,
    groundMid: 11700822,
    groundHigh: 9200961,
    groundCompound: 10058839,
    foliageColors: [6907971, 5855030, 7564354, 5263409],
    rockColors: [10054985, 8542523, 11041877],
    buildingTint: 12755320,
    waterColor: 4677222,
    accentHex: "#fb923c"
  },
  sanhok: {
    id: "sanhok",
    name: "SANHOK",
    arabicName: "\u0633\u0627\u0646\u0648\u0643",
    subtitle: "\u063A\u0627\u0628\u0627\u062A \u0627\u0633\u062A\u0648\u0627\u0626\u064A\u0629 \u0648\u0627\u0634\u062A\u0628\u0627\u0643\u0627\u062A \u0633\u0631\u064A\u0639\u0629",
    sizeLabel: "4\xD74 \u0643\u0645",
    playerLabel: "\u0645\u0648\u0627\u062C\u0647\u0629 \u0633\u0631\u064A\u0639\u0629",
    worldRadius: 96,
    seaLevel: -1.4,
    hasOcean: true,
    skyTop: 3101788,
    skyMid: 7312526,
    skyHorizon: 12109752,
    fogColor: 11188905,
    fogDensity: 68e-4,
    sunColor: 16246982,
    sunIntensity: 1.9,
    hemiSky: 9548712,
    hemiGround: 3886386,
    terrainBase: "#3e5932",
    terrainAlt1: "rgba(46, 79, 36, 0.35)",
    terrainAlt2: "rgba(84, 72, 48, 0.28)",
    groundLow: 9403735,
    groundMid: 4217905,
    groundHigh: 4805689,
    groundCompound: 7103829,
    foliageColors: [2179618, 2904616, 1783838, 3562540],
    rockColors: [5001802, 4014651, 6053459],
    buildingTint: 9143411,
    waterColor: 1727582,
    accentHex: "#4ade80"
  },
  livik: {
    id: "livik",
    name: "LIVIK",
    arabicName: "\u0644\u064A\u0641\u064A\u0643",
    subtitle: "\u0648\u0627\u062F\u064A \u0627\u0644\u0634\u0645\u0627\u0644 \u0627\u0644\u0633\u0631\u064A\u0639 \u0648\u0627\u0644\u0645\u0631\u062A\u0641\u0639\u0627\u062A",
    sizeLabel: "2\xD72 \u0643\u0645",
    playerLabel: "\u0645\u0628\u0627\u0631\u0627\u0629 5 \u062F\u0642\u0627\u0626\u0642",
    worldRadius: 88,
    seaLevel: -1.8,
    hasOcean: true,
    skyTop: 2837870,
    skyMid: 8035253,
    skyHorizon: 13227227,
    fogColor: 12371919,
    fogDensity: 52e-4,
    sunColor: 16773337,
    sunIntensity: 2.05,
    hemiSky: 10928601,
    hemiGround: 6185298,
    terrainBase: "#5d6b52",
    terrainAlt1: "rgba(115, 130, 100, 0.28)",
    terrainAlt2: "rgba(148, 154, 150, 0.24)",
    groundLow: 9209720,
    groundMid: 5991245,
    groundHigh: 11976388,
    groundCompound: 8028029,
    foliageColors: [2968116, 3692348, 2506542, 4546631],
    rockColors: [6383470, 5264732, 7567744],
    buildingTint: 10397096,
    waterColor: 2313318,
    accentHex: "#38bdf8"
  },
  vikendi: {
    id: "vikendi",
    name: "VIKENDI",
    arabicName: "\u0641\u064A\u0643\u0646\u062F\u064A",
    subtitle: "\u0633\u0647\u0648\u0644 \u0627\u0644\u062C\u0644\u064A\u062F \u0648\u0627\u0644\u063A\u0627\u0628\u0627\u062A \u0627\u0644\u0634\u062A\u0648\u064A\u0629",
    sizeLabel: "6\xD76 \u0643\u0645",
    playerLabel: "\u062C\u0644\u064A\u062F\u064A\u0629",
    worldRadius: 105,
    seaLevel: -1.6,
    hasOcean: true,
    skyTop: 4612733,
    skyMid: 10203330,
    skyHorizon: 14476523,
    fogColor: 13621730,
    fogDensity: 55e-4,
    sunColor: 15791871,
    sunIntensity: 1.95,
    hemiSky: 13689072,
    hemiGround: 8227478,
    terrainBase: "#cdd6de",
    terrainAlt1: "rgba(240, 245, 250, 0.35)",
    terrainAlt2: "rgba(130, 145, 160, 0.25)",
    groundLow: 10463925,
    groundMid: 14213350,
    groundHigh: 15133936,
    groundCompound: 10134701,
    foliageColors: [3493191, 2900541, 4546135, 6123627],
    rockColors: [7108482, 5792363, 8424342],
    buildingTint: 10003632,
    waterColor: 2706019,
    accentHex: "#7dd3fc"
  }
};
var MAP_LIST = [
  MAPS.erangel,
  MAPS.miramar,
  MAPS.sanhok,
  MAPS.livik,
  MAPS.vikendi
];
var WEAPONS = {
  m416: {
    id: "m416",
    name: "M416",
    arabicName: "\u0625\u0645 416 \u062A\u0643\u062A\u064A\u0643\u064A",
    category: "\u0647\u062C\u0648\u0645 \u0645\u062A\u0648\u0627\u0632\u0646",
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
    accentColor: "#38bdf8"
  },
  ak47: {
    id: "ak47",
    name: "AKM",
    arabicName: "\u0625\u064A\u0647 \u0643\u064A\u0647 \u0625\u0645",
    category: "\u0636\u0631\u0631 \u0639\u0627\u0644\u064D",
    damage: 34,
    headshotMult: 2.25,
    fireRate: 7,
    magSize: 30,
    reserveAmmo: 120,
    reloadTime: 2.15,
    range: 180,
    spread: 0.022,
    recoil: 0.021,
    adsFov: 44,
    auto: true,
    bulletSpeed: 220,
    accentColor: "#f5a623"
  },
  mp5: {
    id: "mp5",
    name: "UMP45",
    arabicName: "\u064A\u0648 \u0625\u0645 \u0628\u064A 45",
    category: "\u0631\u0634\u0627\u0634 \u0642\u0631\u064A\u0628",
    damage: 20,
    headshotMult: 1.9,
    fireRate: 12.6,
    magSize: 35,
    reserveAmmo: 180,
    reloadTime: 1.45,
    range: 110,
    spread: 0.028,
    recoil: 85e-4,
    adsFov: 46,
    auto: true,
    bulletSpeed: 195,
    accentColor: "#34d399"
  },
  awm: {
    id: "awm",
    name: "AWM",
    arabicName: "\u0642\u0646\u0627\u0635\u0629 AWM",
    category: "\u0642\u0646\u0627\u0635\u0629 \u0628\u0639\u064A\u062F\u0629",
    damage: 98,
    headshotMult: 2.5,
    fireRate: 0.85,
    magSize: 5,
    reserveAmmo: 25,
    reloadTime: 2.7,
    range: 270,
    spread: 2e-3,
    recoil: 0.05,
    adsFov: 19,
    auto: false,
    bulletSpeed: 340,
    accentColor: "#f43f5e"
  }
};
var WEAPON_LIST = [
  WEAPONS.m416,
  WEAPONS.ak47,
  WEAPONS.mp5,
  WEAPONS.awm
];
var SKINS = {
  desert: {
    id: "desert",
    name: "Desert Ops",
    arabicName: "\u0635\u062D\u0631\u0627\u0648\u064A",
    primary: 10192482,
    secondary: 5391924,
    armor: 3354667,
    accent: 12097102,
    skin: 12751727,
    visor: 1450540,
    swatch: "#9b8662"
  },
  jungle: {
    id: "jungle",
    name: "Ranger Camo",
    arabicName: "\u063A\u0627\u0628\u0629",
    primary: 4017460,
    secondary: 2502177,
    armor: 2435364,
    accent: 7110742,
    skin: 12093796,
    visor: 1582625,
    swatch: "#3d4d34"
  },
  shadow: {
    id: "shadow",
    name: "Black Ops",
    arabicName: "\u0634\u0628\u062D",
    primary: 2633011,
    secondary: 1580064,
    armor: 1250842,
    accent: 5205378,
    skin: 12620141,
    visor: 1188400,
    swatch: "#2d353e"
  },
  crimson: {
    id: "crimson",
    name: "Redline Guard",
    arabicName: "\u0642\u0631\u0645\u0632\u064A",
    primary: 7022632,
    secondary: 2695200,
    armor: 2169884,
    accent: 12095561,
    skin: 12356712,
    visor: 2823959,
    swatch: "#7a2c2c"
  },
  arctic: {
    id: "arctic",
    name: "Frost Recon",
    arabicName: "\u062C\u0644\u064A\u062F\u064A",
    primary: 11845577,
    secondary: 5990259,
    armor: 3225922,
    accent: 6598873,
    skin: 12884602,
    visor: 1782599,
    swatch: "#b4bfc9",
    exclusive: true
  },
  gold: {
    id: "gold",
    name: "Conqueror Gold",
    arabicName: "\u0627\u0644\u0643\u0648\u0646\u0643\u0631 \u0627\u0644\u0630\u0647\u0628\u064A",
    primary: 2499616,
    secondary: 1512980,
    armor: 12094773,
    accent: 16240747,
    skin: 12883056,
    visor: 3024144,
    swatch: "#c99c38",
    exclusive: true
  }
};
var SKIN_LIST = [
  SKINS.desert,
  SKINS.jungle,
  SKINS.shadow,
  SKINS.crimson,
  SKINS.arctic,
  SKINS.gold
];
var BOT_NAMES = [
  "\u0635\u0642\u0631_\u0627\u0644\u0635\u062D\u0631\u0627\u0621",
  "\u0643\u0648\u0628\u0631\u0627_X",
  "\u0646\u0645\u0631_\u0627\u0644\u0644\u064A\u0644",
  "Ghost_KSA",
  "\u0627\u0644\u0628\u0631\u0642_99",
  "Falcon_EG",
  "\u0623\u0633\u062F_\u0627\u0644\u0639\u0627\u0635\u0641\u0629",
  "Viper_77",
  "\u0630\u0626\u0628_\u0627\u0644\u062C\u0628\u0644",
  "Reaper_JO",
  "\u0633\u0641\u0627\u062D_\u0627\u0644\u0645\u064A\u062F\u0627\u0646",
  "Shadow_DZ",
  "\u0639\u0642\u0627\u0628_\u0627\u0644\u0641\u062C\u0631",
  "Titan_MA",
  "\u0642\u0646\u0627\u0635_\u0627\u0644\u0646\u062E\u064A\u0644",
  "Blaze_IQ",
  "\u0641\u0631\u0633\u0627\u0646_\u0627\u0644\u0631\u0645\u0627\u0644",
  "Nova_KW"
];
function seededRandom(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = s * 16807 % 2147483647;
    return (s - 1) / 2147483646;
  };
}
function groundHeightAt(x, z, mapId = "erangel") {
  const dist = Math.hypot(x, z);
  const seedOffset = mapId === "miramar" ? 1.4 : mapId === "sanhok" ? 2.8 : mapId === "livik" ? 4.1 : mapId === "vikendi" ? 5.5 : 0;
  const hillAmp = mapId === "miramar" ? 2.9 : mapId === "livik" ? 2.6 : mapId === "vikendi" ? 2 : 2.1;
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
    const t = Math.min(1, (dist - (spec.worldRadius - 14)) / 26);
    h += t * t * 14;
  }
  return h;
}
var layoutCache = /* @__PURE__ */ new Map();
function buildWorldLayoutForMap(mapId = "erangel", customObstacles) {
  const cacheKey = customObstacles ? `wow_${mapId}_${customObstacles.length}` : mapId;
  if (!customObstacles && layoutCache.has(cacheKey)) {
    return layoutCache.get(cacheKey);
  }
  const seedNum = mapId === "erangel" ? 202607 : mapId === "miramar" ? 304519 : mapId === "sanhok" ? 409211 : mapId === "livik" ? 518823 : 629107;
  const rand = seededRandom(seedNum);
  const theme = MAPS[mapId];
  const obstacles = [];
  const addObs = (id, x, z, w, h, d, kind, color) => {
    const yBase = groundHeightAt(x, z, mapId) - 0.38;
    obstacles.push({ id, x, z, yBase, w, h, d, kind, color });
  };
  if (customObstacles && customObstacles.length > 0) {
    customObstacles.forEach((o, i) => {
      addObs(`wow_${i}`, o.x, o.z, o.w, o.h, o.d, o.kind, o.color ?? theme.buildingTint);
    });
  } else {
    const bColor = theme.buildingTint;
    const scale = mapId === "livik" ? 0.85 : 1;
    addObs("hq_main", 0, -4, 14, 5.4, 9.5, "building", bColor);
    addObs("hq_annex", -16 * scale, 8 * scale, 9.5, 4.5, 7.5, "building", bColor);
    addObs("hq_east", 18 * scale, 10 * scale, 10.5, 4.7, 8, "building", bColor);
    addObs("hq_north_w", -22 * scale, -26 * scale, 10, 4.6, 7, "building", bColor);
    addObs("hq_north_e", 24 * scale, -28 * scale, 11, 5.1, 8.5, "building", bColor);
    addObs("outpost_sw", -44 * scale, 34 * scale, 9.5, 4.3, 7.5, "building", bColor);
    addObs("outpost_se", 46 * scale, 30 * scale, 10, 4.5, 8, "building", bColor);
    addObs("outpost_n", 2, -52 * scale, 12, 4.8, 8.5, "building", bColor);
    addObs("outpost_s", -4, 50 * scale, 11.5, 4.5, 8, "building", bColor);
    addObs("outpost_w", -52 * scale, -8, 9.5, 4.2, 8.5, "building", bColor);
    addObs("outpost_e", 52 * scale, -12, 10, 4.5, 8.5, "building", bColor);
    addObs("tower_1", 34 * scale, -40 * scale, 4.2, 9.6, 4.2, "tower", 6117970);
    addObs("tower_2", -36 * scale, -42 * scale, 4.2, 9.6, 4.2, "tower", 6117970);
    addObs("tower_3", 28 * scale, 42 * scale, 4.2, 9.6, 4.2, "tower", 6117970);
    addObs("tower_4", -30 * scale, 40 * scale, 4.2, 9.6, 4.2, "tower", 6117970);
    const containerColors = [8204840, 2771038, 4150329, 9397798, 4541524];
    const containerCoords = [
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
      [-58, 16, 2.7, 6.2]
    ];
    containerCoords.forEach(([x, z, w, d], i) => {
      addObs(`cont_${i}`, x * scale, z * scale, w, 2.95, d, "container", containerColors[i % containerColors.length]);
    });
    const coverCoords = [
      [0, 11, 5.2, 1],
      [-10, 1, 1, 4.8],
      [11, 2, 1, 4.8],
      [22, -6, 5, 1],
      [-24, -5, 5, 1],
      [0, -22, 5.6, 1],
      [0, 28, 5.6, 1],
      [28, 22, 4.8, 1],
      [-30, 20, 4.8, 1],
      [44, 8, 1, 5],
      [-46, 10, 1, 5]
    ];
    coverCoords.forEach(([x, z, w, d], i) => {
      addObs(`cover_${i}`, x * scale, z * scale, w, 1.38, d, i % 2 === 0 ? "sandbag" : "wall", 10259570);
    });
  }
  const isClear = (x, z, pad) => {
    for (const o of obstacles) {
      if (Math.abs(x - o.x) < o.w * 0.5 + pad && Math.abs(z - o.z) < o.d * 0.5 + pad) return false;
    }
    return true;
  };
  const treeCount = mapId === "sanhok" ? 165 : mapId === "miramar" ? 36 : customObstacles ? 42 : 112;
  const trees = [];
  for (let i = 0; i < treeCount; i++) {
    const a = rand() * Math.PI * 2;
    const dist = 16 + Math.pow(rand(), 0.72) * (theme.worldRadius - 24);
    const x = Math.cos(a) * dist;
    const z = Math.sin(a) * dist;
    if (!isClear(x, z, 3.2)) continue;
    trees.push({
      x,
      z,
      scale: mapId === "sanhok" ? 0.95 + rand() * 0.7 : 0.8 + rand() * 0.55,
      rotY: rand() * Math.PI * 2,
      variant: i % 2
    });
  }
  const rocks = [];
  const rockCount = mapId === "miramar" ? 98 : 74;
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
      rotY: rand() * Math.PI * 2
    });
  }
  const spawnPoints = [];
  const spRing = Math.max(38, theme.worldRadius - 34);
  for (let i = 0; i < 16; i++) {
    const a = i / 16 * Math.PI * 2 + 0.15;
    const d = i % 2 === 0 ? spRing * 0.8 : spRing;
    let x = Math.cos(a) * d;
    let z = Math.sin(a) * d;
    if (!isClear(x, z, 2.4)) {
      x += 6;
      z += 6;
    }
    spawnPoints.push({ x, z });
  }
  const lootSpawns = [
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
    { x: -18, z: -42 }
  ];
  const layout = { obstacles, trees, rocks, spawnPoints, lootSpawns };
  if (!customObstacles) {
    layoutCache.set(cacheKey, layout);
  }
  return layout;
}
var WORLD_LAYOUT = buildWorldLayoutForMap("erangel");
function resolveWorldCollisions(x, z, radius, layout = WORLD_LAYOUT, maxRadius = WORLD_RADIUS) {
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
      if (distSq > 1e-5) {
        const dist = Math.sqrt(distSq);
        const push = radius - dist;
        rx += dx / dist * push;
        rz += dz / dist * push;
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
    rx = rx / d * bound;
    rz = rz / d * bound;
  }
  return { x: rx, z: rz };
}
function rayHitsObstacle(ox, oy, oz, dx, dy, dz, maxDist, layout = WORLD_LAYOUT) {
  let closest = null;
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

// server.ts
var __filename = fileURLToPath(import.meta.url);
var __dirname = path.dirname(__filename);
var PORT = Number(process.env.PORT || 3e3);
var IS_PROD = process.env.NODE_ENV === "production";
var VALID_MAPS = ["erangel", "miramar", "sanhok", "livik", "vikendi"];
var rooms = /* @__PURE__ */ new Map();
var socketMeta = /* @__PURE__ */ new WeakMap();
function makeRoomCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 5; i++) code += chars[Math.floor(Math.random() * chars.length)];
  return code;
}
function createInitialZone(mapId) {
  const r = MAPS[mapId].worldRadius;
  const angle = Math.random() * Math.PI * 2;
  const dist = 10 + Math.random() * 18;
  return {
    centerX: 0,
    centerZ: 0,
    radius: r,
    targetCenterX: Math.cos(angle) * dist,
    targetCenterZ: Math.sin(angle) * dist,
    targetRadius: r * 0.56,
    phase: 1,
    timer: 22,
    shrinking: false,
    damagePerSec: 3
  };
}
function createLootList(layout) {
  const weapons = ["ak47", "m416", "mp5", "awm"];
  return layout.lootSpawns.map((sp, i) => {
    if (sp.isAirdrop) {
      return {
        id: `loot_${i}`,
        x: sp.x,
        z: sp.z,
        kind: "weapon",
        weaponId: i % 2 === 0 ? "awm" : "ak47",
        pickedUp: false,
        isAirdrop: true
      };
    }
    const r = i % 3;
    return {
      id: `loot_${i}`,
      x: sp.x,
      z: sp.z,
      kind: r === 0 ? "medkit" : r === 1 ? "armor" : "ammo",
      weaponId: r === 2 ? weapons[i % weapons.length] : void 0,
      pickedUp: false,
      isAirdrop: false
    };
  });
}
function createRoom(code, hostId, mapId) {
  const layout = buildWorldLayoutForMap(mapId);
  const room = {
    code,
    mapId,
    layout,
    phase: "waiting",
    hostId,
    actors: /* @__PURE__ */ new Map(),
    loot: createLootList(layout),
    killFeed: [],
    zone: createInitialZone(mapId),
    matchElapsed: 0,
    endedAt: 0
  };
  rooms.set(code, room);
  return room;
}
function broadcast(room, payload) {
  const raw = JSON.stringify(payload);
  for (const actor of room.actors.values()) {
    if (actor.ws && actor.ws.readyState === WebSocket.OPEN) {
      actor.ws.send(raw);
    }
  }
}
function sendTo(ws, payload) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}
function serializeRoomInfo(room) {
  const players = Array.from(room.actors.values()).map((a) => ({
    id: a.id,
    name: a.name,
    skinId: a.skinId,
    isBot: a.isBot
  }));
  const host = room.actors.get(room.hostId);
  return {
    code: room.code,
    mapId: room.mapId,
    phase: room.phase,
    humanCount: players.filter((p) => !p.isBot).length,
    totalCount: players.length,
    hostName: host?.name ?? "\u0642\u0627\u0626\u062F \u0627\u0644\u063A\u0631\u0641\u0629",
    players
  };
}
function spawnBotBackfill(room, targetTotal = 14) {
  const skins = ["desert", "jungle", "shadow", "crimson", "arctic", "gold"];
  const weapons = ["m416", "ak47", "mp5", "awm"];
  let idx = 0;
  while (room.actors.size < targetTotal && idx < BOT_NAMES.length) {
    const id = `bot_${idx}_${Math.floor(Math.random() * 999)}`;
    const sp = room.layout.spawnPoints[room.actors.size % room.layout.spawnPoints.length];
    const y = groundHeightAt(sp.x, sp.z, room.mapId);
    room.actors.set(id, {
      id,
      name: BOT_NAMES[idx % BOT_NAMES.length],
      isBot: true,
      skinId: skins[idx % skins.length],
      weaponId: idx % 5 === 0 ? "awm" : weapons[idx % 3],
      x: sp.x,
      y,
      z: sp.z,
      yaw: Math.atan2(-sp.x, -sp.z),
      pitch: 0,
      hp: 100,
      maxHp: 100,
      armor: 35,
      alive: true,
      crouching: false,
      firing: false,
      kills: 0,
      speed: 0,
      lastShotAt: 0,
      damageDealt: 0,
      aiMoveAngle: Math.random() * Math.PI * 2,
      aiThinkTimer: 0.5 + Math.random() * 1.4,
      aiFireCooldown: 0.5 + Math.random(),
      aiStrafeDir: Math.random() < 0.5 ? 1 : -1,
      aiBurstLeft: 0,
      aiHealTimer: 0
    });
    idx++;
  }
}
function startRoomMatch(room) {
  if (room.phase === "playing") return;
  room.phase = "playing";
  room.matchElapsed = 0;
  room.endedAt = 0;
  room.killFeed = [];
  room.zone = createInitialZone(room.mapId);
  room.loot = createLootList(room.layout);
  let spIdx = 0;
  for (const actor of room.actors.values()) {
    const sp = room.layout.spawnPoints[spIdx % room.layout.spawnPoints.length];
    actor.x = sp.x;
    actor.z = sp.z;
    actor.y = groundHeightAt(sp.x, sp.z, room.mapId);
    actor.hp = 100;
    actor.maxHp = 100;
    actor.armor = 40;
    actor.alive = true;
    actor.kills = 0;
    actor.damageDealt = 0;
    actor.firing = false;
    spIdx++;
  }
  spawnBotBackfill(room, 14);
  broadcast(room, {
    type: "match:start",
    room: serializeRoomInfo(room),
    zone: room.zone,
    loot: room.loot,
    actors: Array.from(room.actors.values()).map(stripActor)
  });
}
function stripActor(a) {
  return {
    id: a.id,
    name: a.name,
    isBot: a.isBot,
    skinId: a.skinId,
    weaponId: a.weaponId,
    x: Number(a.x.toFixed(2)),
    y: Number(a.y.toFixed(2)),
    z: Number(a.z.toFixed(2)),
    yaw: Number(a.yaw.toFixed(3)),
    pitch: Number(a.pitch.toFixed(3)),
    hp: Math.round(a.hp),
    maxHp: a.maxHp,
    armor: Math.round(a.armor),
    alive: a.alive,
    crouching: a.crouching,
    firing: a.firing,
    kills: a.kills,
    speed: Number(a.speed.toFixed(2))
  };
}
function eliminateActor(room, victim, killer, weaponName, headshot) {
  if (!victim.alive) return;
  victim.alive = false;
  victim.hp = 0;
  victim.firing = false;
  const aliveBefore = Array.from(room.actors.values()).filter((a) => a.alive).length + 1;
  if (killer && killer.id !== victim.id) killer.kills += 1;
  const entry = {
    id: `kf_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    killer: killer ? killer.name : "\u0627\u0644\u0632\u0648\u0646",
    victim: victim.name,
    weapon: weaponName,
    headshot,
    time: Date.now()
  };
  room.killFeed = [entry, ...room.killFeed].slice(0, 5);
  broadcast(room, {
    type: "combat:kill",
    victimId: victim.id,
    killerId: killer?.id ?? null,
    entry,
    placement: aliveBefore
  });
  const survivors = Array.from(room.actors.values()).filter((a) => a.alive);
  if (survivors.length <= 1 && room.phase === "playing") {
    room.phase = "ended";
    room.endedAt = Date.now();
    broadcast(room, {
      type: "match:end",
      winnerId: survivors[0]?.id ?? null,
      winnerName: survivors[0]?.name ?? null,
      totalPlayers: room.actors.size,
      survivedSec: Math.round(room.matchElapsed)
    });
  }
}
function applyDamage(room, victim, attacker, rawDamage, weaponName, headshot) {
  if (!victim.alive) return;
  let dmg = rawDamage;
  if (victim.armor > 0) {
    const absorbed = Math.min(victim.armor, dmg * 0.45);
    victim.armor = Math.max(0, victim.armor - absorbed);
    dmg -= absorbed * 0.65;
  }
  victim.hp = Math.max(0, victim.hp - dmg);
  if (attacker) attacker.damageDealt += Math.round(dmg);
  if (victim.ws) {
    sendTo(victim.ws, {
      type: "combat:hurt",
      hp: Math.round(victim.hp),
      armor: Math.round(victim.armor),
      fromX: attacker?.x ?? null,
      fromZ: attacker?.z ?? null
    });
  }
  if (attacker?.ws) {
    sendTo(attacker.ws, {
      type: "combat:hit",
      victimId: victim.id,
      damage: Math.round(dmg),
      headshot,
      killed: victim.hp <= 0
    });
  }
  if (victim.hp <= 0) {
    eliminateActor(room, victim, attacker, weaponName, headshot);
  }
}
var TICK_DT = 0.05;
setInterval(() => {
  const now = Date.now();
  for (const [code, room] of rooms.entries()) {
    const hasHumans = Array.from(room.actors.values()).some((a) => !a.isBot && a.ws);
    if (!hasHumans || room.phase === "ended" && now - room.endedAt > 25e3) {
      rooms.delete(code);
      continue;
    }
    if (room.phase !== "playing") continue;
    room.matchElapsed += TICK_DT;
    const z = room.zone;
    if (!z.shrinking) {
      z.timer -= TICK_DT;
      if (z.timer <= 0) {
        z.shrinking = true;
        z.timer = 18;
      }
    } else {
      const diffR = z.radius - z.targetRadius;
      if (diffR > 0.1) {
        const step = Math.min(diffR, 2.8 * TICK_DT);
        const ratio = step / diffR;
        z.radius -= step;
        z.centerX += (z.targetCenterX - z.centerX) * ratio;
        z.centerZ += (z.targetCenterZ - z.centerZ) * ratio;
      } else {
        z.shrinking = false;
        z.phase += 1;
        z.timer = Math.max(9, 18 - z.phase * 2);
        z.damagePerSec = Math.min(18, 3 + z.phase * 2.6);
        z.targetRadius = Math.max(8, z.radius * 0.54);
        const a = Math.random() * Math.PI * 2;
        const shift = Math.random() * (z.radius - z.targetRadius) * 0.5;
        z.targetCenterX = z.centerX + Math.cos(a) * shift;
        z.targetCenterZ = z.centerZ + Math.sin(a) * shift;
      }
    }
    const maxR = MAPS[room.mapId].worldRadius;
    const aliveList = Array.from(room.actors.values()).filter((a) => a.alive);
    for (const actor of aliveList) {
      const distCenter = Math.hypot(actor.x - z.centerX, actor.z - z.centerZ);
      if (distCenter > z.radius) {
        applyDamage(room, actor, null, z.damagePerSec * TICK_DT, "\u0627\u0644\u0632\u0648\u0646", false);
        if (!actor.alive) continue;
      }
      if (!actor.isBot) continue;
      actor.firing = false;
      actor.crouching = false;
      actor.aiThinkTimer = (actor.aiThinkTimer ?? 0) - TICK_DT;
      actor.aiFireCooldown = (actor.aiFireCooldown ?? 0) - TICK_DT;
      if (actor.hp < 42 && (actor.aiHealTimer ?? 0) <= 0) {
        actor.crouching = true;
        actor.aiHealTimer = 2;
      }
      if ((actor.aiHealTimer ?? 0) > 0) {
        actor.aiHealTimer = (actor.aiHealTimer ?? 0) - TICK_DT;
        actor.crouching = true;
        if (actor.aiHealTimer <= 0) {
          actor.hp = Math.min(actor.maxHp, actor.hp + 45);
        }
        continue;
      }
      let nearest = null;
      let nearestDist = 78;
      for (const other of aliveList) {
        if (other.id === actor.id || !other.alive) continue;
        const d = Math.hypot(other.x - actor.x, other.z - actor.z);
        if (d < nearestDist) {
          nearestDist = d;
          nearest = other;
        }
      }
      let moveX = 0;
      let moveZ = 0;
      let speed = 5.6;
      if (distCenter > z.radius * 0.84) {
        const dx = z.centerX - actor.x;
        const dz = z.centerZ - actor.z;
        const len = Math.max(0.01, Math.hypot(dx, dz));
        moveX = dx / len;
        moveZ = dz / len;
        actor.yaw = Math.atan2(dx, dz);
        speed = 6.5;
      } else if (nearest) {
        const dx = nearest.x - actor.x;
        const dz = nearest.z - actor.z;
        const len = Math.max(0.01, Math.hypot(dx, dz));
        actor.yaw = Math.atan2(dx, dz);
        if (actor.aiThinkTimer <= 0) {
          actor.aiThinkTimer = 1 + Math.random() * 1.4;
          actor.aiStrafeDir = Math.random() < 0.5 ? 1 : -1;
        }
        if (nearestDist > 34) {
          moveX = dx / len;
          moveZ = dz / len;
        } else {
          moveX = -dz / len * (actor.aiStrafeDir ?? 1);
          moveZ = dx / len * (actor.aiStrafeDir ?? 1);
          speed = 4.6;
          if (Math.random() < 0.12) actor.crouching = true;
        }
        const eyeY = actor.y + PLAYER_EYE_HEIGHT;
        const targetEyeY = nearest.y + 1.2;
        const d3 = Math.max(0.1, Math.hypot(dx, targetEyeY - eyeY, dz));
        const blocked = rayHitsObstacle(
          actor.x,
          eyeY,
          actor.z,
          dx / d3,
          (targetEyeY - eyeY) / d3,
          dz / d3,
          d3 - 0.5,
          room.layout
        );
        if (!blocked && actor.aiFireCooldown <= 0) {
          actor.firing = true;
          actor.aiFireCooldown = 0.24 + (actor.aiBurstLeft > 0 ? 0.08 : 0.72);
          actor.aiBurstLeft = (actor.aiBurstLeft ?? 0) > 0 ? actor.aiBurstLeft - 1 : 2;
          const hitProb = Math.max(0.2, 0.62 - nearestDist * 55e-4);
          if (Math.random() < hitProb) {
            const spec = WEAPONS[actor.weaponId];
            applyDamage(room, nearest, actor, spec.damage * 0.45, spec.name, Math.random() < 0.16);
          }
        }
      } else {
        if (actor.aiThinkTimer <= 0) {
          actor.aiThinkTimer = 2.2 + Math.random() * 2.8;
          actor.aiMoveAngle = Math.atan2(z.centerX - actor.x, z.centerZ - actor.z) + (Math.random() - 0.5) * 1.6;
        }
        moveX = Math.sin(actor.aiMoveAngle ?? 0);
        moveZ = Math.cos(actor.aiMoveAngle ?? 0);
        actor.yaw = actor.aiMoveAngle ?? 0;
        speed = 4.8;
      }
      const nextPos = resolveWorldCollisions(
        actor.x + moveX * speed * TICK_DT,
        actor.z + moveZ * speed * TICK_DT,
        0.58,
        room.layout,
        maxR
      );
      actor.speed = Math.hypot(nextPos.x - actor.x, nextPos.z - actor.z) / TICK_DT;
      actor.x = nextPos.x;
      actor.z = nextPos.z;
      actor.y = groundHeightAt(actor.x, actor.z, room.mapId);
    }
    broadcast(room, {
      type: "match:snapshot",
      zone: room.zone,
      actors: Array.from(room.actors.values()).map(stripActor)
    });
  }
}, 50);
async function bootstrap() {
  const app = express();
  app.use(express.json());
  app.get("/api/health", (_req, res) => {
    res.json({ ok: true, rooms: rooms.size });
  });
  app.get("/api/rooms", (_req, res) => {
    res.json({
      rooms: Array.from(rooms.values()).filter((r) => r.phase === "waiting").map(serializeRoomInfo)
    });
  });
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({ server: { middlewareMode: true }, appType: "spa" });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, "../dist");
    app.use(express.static(distDir));
    app.get("*", (_req, res) => res.sendFile(path.join(distDir, "index.html")));
  }
  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: "/ws" });
  wss.on("connection", (ws) => {
    ws.on("message", (raw) => {
      let msg;
      try {
        msg = JSON.parse(String(raw));
      } catch {
        return;
      }
      const type = String(msg.type || "");
      if (type === "room:join" || type === "room:create" || type === "room:quick") {
        const playerId = String(msg.playerId || `p_${Math.random().toString(36).slice(2, 9)}`);
        const name = String(msg.name || "\u0645\u0642\u0627\u062A\u0644").slice(0, 20);
        const skinId = ["desert", "jungle", "shadow", "crimson", "arctic", "gold"].includes(String(msg.skinId)) ? String(msg.skinId) : "desert";
        const weaponId = ["ak47", "m416", "mp5", "awm"].includes(String(msg.weaponId)) ? String(msg.weaponId) : "m416";
        const mapId = VALID_MAPS.includes(String(msg.mapId)) ? String(msg.mapId) : "erangel";
        let room2;
        if (type === "room:create") {
          room2 = createRoom(makeRoomCode(), playerId, mapId);
        } else if (type === "room:join") {
          const code = String(msg.code || "").trim().toUpperCase();
          room2 = rooms.get(code);
          if (!room2) {
            sendTo(ws, { type: "room:error", message: "\u0627\u0644\u063A\u0631\u0641\u0629 \u063A\u064A\u0631 \u0645\u0648\u062C\u0648\u062F\u0629 \u0623\u0648 \u0627\u0646\u062A\u0647\u062A." });
            return;
          }
          if (room2.phase !== "waiting") {
            sendTo(ws, { type: "room:error", message: "\u0627\u0644\u0645\u0628\u0627\u0631\u0627\u0629 \u0628\u062F\u0623\u062A \u0628\u0627\u0644\u0641\u0639\u0644." });
            return;
          }
        } else {
          room2 = Array.from(rooms.values()).find(
            (r) => r.phase === "waiting" && r.mapId === mapId && r.actors.size < 14
          );
          if (!room2) room2 = createRoom(makeRoomCode(), playerId, mapId);
        }
        if (room2.actors.has(playerId)) room2.actors.delete(playerId);
        const sp = room2.layout.spawnPoints[room2.actors.size % room2.layout.spawnPoints.length];
        room2.actors.set(playerId, {
          id: playerId,
          name,
          isBot: false,
          skinId,
          weaponId,
          x: sp.x,
          y: groundHeightAt(sp.x, sp.z, room2.mapId),
          z: sp.z,
          yaw: 0,
          pitch: 0,
          hp: 100,
          maxHp: 100,
          armor: 40,
          alive: true,
          crouching: false,
          firing: false,
          kills: 0,
          speed: 0,
          ws,
          lastShotAt: 0,
          damageDealt: 0
        });
        socketMeta.set(ws, { roomCode: room2.code, playerId });
        sendTo(ws, { type: "room:joined", playerId, room: serializeRoomInfo(room2) });
        broadcast(room2, { type: "room:state", room: serializeRoomInfo(room2) });
        return;
      }
      const meta = socketMeta.get(ws);
      if (!meta) return;
      const room = rooms.get(meta.roomCode);
      if (!room) return;
      const actor = room.actors.get(meta.playerId);
      if (!actor) return;
      if (type === "room:start") {
        startRoomMatch(room);
        return;
      }
      if (type === "player:state" && room.phase === "playing" && actor.alive) {
        const nx = Number(msg.x);
        const nz = Number(msg.z);
        if (Number.isFinite(nx) && Number.isFinite(nz)) {
          const safe = resolveWorldCollisions(nx, nz, 0.55, room.layout, MAPS[room.mapId].worldRadius);
          actor.x = safe.x;
          actor.z = safe.z;
          actor.y = groundHeightAt(safe.x, safe.z, room.mapId);
        }
        if (Number.isFinite(Number(msg.yaw))) actor.yaw = Number(msg.yaw);
        if (Number.isFinite(Number(msg.pitch))) actor.pitch = Number(msg.pitch);
        if (Number.isFinite(Number(msg.speed))) actor.speed = Number(msg.speed);
        actor.crouching = Boolean(msg.crouching);
        actor.firing = Boolean(msg.firing);
        if (["ak47", "m416", "mp5", "awm"].includes(String(msg.weaponId))) {
          actor.weaponId = String(msg.weaponId);
        }
        return;
      }
      if (type === "player:shoot" && room.phase === "playing" && actor.alive) {
        const spec = WEAPONS[actor.weaponId];
        const now = Date.now();
        if (now - actor.lastShotAt < 1e3 / spec.fireRate * 0.72) return;
        actor.lastShotAt = now;
        const targetId = String(msg.targetId || "");
        const headshot = Boolean(msg.headshot);
        if (targetId && room.actors.has(targetId)) {
          const victim = room.actors.get(targetId);
          if (victim.alive && victim.id !== actor.id) {
            const dist = Math.hypot(victim.x - actor.x, victim.z - actor.z);
            if (dist <= spec.range + 15) {
              applyDamage(room, victim, actor, spec.damage * (headshot ? spec.headshotMult : 1), spec.name, headshot);
            }
          }
        }
        return;
      }
      if (type === "player:heal" && room.phase === "playing" && actor.alive) {
        actor.hp = Math.min(actor.maxHp, actor.hp + 55);
        sendTo(ws, { type: "combat:hurt", hp: Math.round(actor.hp), armor: Math.round(actor.armor), fromX: null, fromZ: null });
        return;
      }
      if (type === "loot:pickup" && room.phase === "playing" && actor.alive) {
        const lootId = String(msg.lootId || "");
        const item = room.loot.find((l) => l.id === lootId && !l.pickedUp);
        if (item && Math.hypot(item.x - actor.x, item.z - actor.z) < 5.5) {
          item.pickedUp = true;
          if (item.kind === "armor") actor.armor = 100;
          broadcast(room, { type: "loot:picked", lootId, actorId: actor.id });
        }
      }
    });
    ws.on("close", () => {
      const meta = socketMeta.get(ws);
      if (!meta) return;
      const room = rooms.get(meta.roomCode);
      if (!room) return;
      room.actors.delete(meta.playerId);
      if (room.hostId === meta.playerId) {
        const nextHuman = Array.from(room.actors.values()).find((a) => !a.isBot);
        if (nextHuman) room.hostId = nextHuman.id;
      }
      broadcast(room, { type: "room:state", room: serializeRoomInfo(room) });
    });
  });
  server.listen(PORT, "0.0.0.0", () => {
    console.log(`STORM DROP server listening on http://localhost:${PORT}`);
  });
}
bootstrap().catch((err) => {
  console.error("Server failed to start:", err);
  process.exit(1);
});
