export type SkinId = 'desert' | 'jungle' | 'shadow' | 'crimson' | 'arctic' | 'gold';
export type WeaponId = 'ak47' | 'm416' | 'mp5' | 'awm';
export type GameMode = 'offline' | 'online' | 'wow';
export type BotDifficulty = 'easy' | 'normal' | 'hard';
export type ScreenState = 'login' | 'setup' | 'lobby' | 'playing' | 'results';
export type MapId = 'erangel' | 'miramar' | 'sanhok' | 'livik' | 'vikendi';
export type PromoRewardType = 'coins' | 'xp' | 'renameCard' | 'skin';

export interface PlayerProfile {
  uid: string;
  playerId: string; // unique PUBG-style numeric ID e.g. 5194827361
  callsign: string;
  skinId: SkinId;
  preferredWeapon: WeaponId;
  level: number;
  xp: number;
  kills: number;
  wins: number;
  matches: number;
  coins: number;
  renameCards: number; // starts at 1 ONCE per account
  renameUsed: boolean;
  unlockedSkins: SkinId[];
  isPublic: boolean;
  isGuest?: boolean;
  isAdmin?: boolean;
}

export interface MatchRecord {
  id?: string;
  ownerId: string;
  mode: GameMode;
  mapId?: string;
  placement: number;
  totalPlayers: number;
  kills: number;
  damage: number;
  survivedSec: number;
  xpEarned: number;
  createdAt?: unknown;
}

export interface MapThemeSpec {
  id: MapId;
  name: string;
  arabicName: string;
  subtitle: string;
  sizeLabel: string;
  playerLabel: string;
  worldRadius: number;
  seaLevel: number;
  hasOcean: boolean;
  skyTop: number;
  skyMid: number;
  skyHorizon: number;
  fogColor: number;
  fogDensity: number;
  sunColor: number;
  sunIntensity: number;
  hemiSky: number;
  hemiGround: number;
  terrainBase: string;
  terrainAlt1: string;
  terrainAlt2: string;
  groundLow: number;
  groundMid: number;
  groundHigh: number;
  groundCompound: number;
  foliageColors: number[];
  rockColors: number[];
  buildingTint: number;
  waterColor: number;
  accentHex: string;
}

export interface WowObstacleItem {
  x: number;
  z: number;
  w: number;
  h: number;
  d: number;
  kind: 'building' | 'container' | 'tower' | 'sandbag' | 'wall';
  color?: number;
}

export interface WowMapRecord {
  id: string;
  code: string;
  name: string;
  biome: MapId;
  creatorUid: string;
  creatorName: string;
  maxPlayers: number;
  plays: number;
  likes: number;
  obstacles: WowObstacleItem[];
  isPublic: boolean;
}

export interface PromoCodeRecord {
  code: string;
  title: string;
  rewardType: PromoRewardType;
  rewardAmount: number;
  rewardSkin?: SkinId;
  maxUses: number;
  usedCount: number;
  active: boolean;
  createdBy: string;
}

export interface WeaponSpec {
  id: WeaponId;
  name: string;
  arabicName: string;
  category: string;
  damage: number;
  headshotMult: number;
  fireRate: number;
  magSize: number;
  reserveAmmo: number;
  reloadTime: number;
  range: number;
  spread: number;
  recoil: number;
  adsFov: number;
  auto: boolean;
  bulletSpeed: number;
  accentColor: string;
}

export interface SkinSpec {
  id: SkinId;
  name: string;
  arabicName: string;
  primary: number;
  secondary: number;
  armor: number;
  accent: number;
  skin: number;
  visor: number;
  swatch: string;
  exclusive?: boolean;
}

export interface ObstacleBox {
  id: string;
  x: number;
  z: number;
  yBase: number;
  w: number;
  h: number;
  d: number;
  kind: 'building' | 'container' | 'tower' | 'sandbag' | 'wall';
  color?: number;
  rotY?: number;
}

export interface TreeSpec {
  x: number;
  z: number;
  scale: number;
  rotY: number;
  variant: number;
}

export interface RockSpec {
  x: number;
  z: number;
  scaleX: number;
  scaleY: number;
  scaleZ: number;
  rotY: number;
}

export interface LootItemState {
  id: string;
  x: number;
  z: number;
  kind: 'medkit' | 'armor' | 'ammo' | 'weapon';
  weaponId?: WeaponId;
  pickedUp: boolean;
  isAirdrop?: boolean;
}

export interface KillFeedEntry {
  id: string;
  killer: string;
  victim: string;
  weapon: string;
  headshot?: boolean;
  isPlayerInvolved?: boolean;
  time: number;
}

export interface ZoneState {
  centerX: number;
  centerZ: number;
  radius: number;
  targetCenterX: number;
  targetCenterZ: number;
  targetRadius: number;
  phase: number;
  timer: number;
  shrinking: boolean;
  damagePerSec: number;
}

export interface CombatantSnapshot {
  id: string;
  name: string;
  isBot: boolean;
  skinId: SkinId;
  weaponId: WeaponId;
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  hp: number;
  maxHp: number;
  armor: number;
  alive: boolean;
  crouching: boolean;
  firing: boolean;
  kills: number;
  speed: number;
}

export interface HudSnapshot {
  hp: number;
  maxHp: number;
  armor: number;
  maxArmor: number;
  weaponId: WeaponId;
  activeSlot: 1 | 2;
  slot1Weapon: WeaponId;
  slot2Weapon: WeaponId;
  ammo: number;
  magSize: number;
  reserve: number;
  reloading: boolean;
  reloadProgress: number;
  healing: boolean;
  healProgress: number;
  medkits: number;
  aliveCount: number;
  totalCount: number;
  kills: number;
  damage: number;
  yawDeg: number;
  outsideZone: boolean;
  zone: ZoneState;
  killFeed: KillFeedEntry[];
  hitMarker: 'none' | 'body' | 'head' | 'kill';
  damageDir: number | null;
  pointerLocked: boolean;
  ads: boolean;
  crouching: boolean;
  paused: boolean;
  promptText: string | null;
  mapId: MapId;
  mapDisplayName: string;
  minimapEntities: Array<{
    x: number;
    z: number;
    isPlayer: boolean;
    yaw?: number;
    firing?: boolean;
  }>;
  minimapLoot: Array<{ x: number; z: number; isAirdrop: boolean }>;
  playerX: number;
  playerZ: number;
  onlineRoomCode: string | null;
  onlineStatus: 'idle' | 'connecting' | 'waiting' | 'active' | 'error';
  onlinePlayersCount: number;
}

export interface MatchResultSummary {
  won: boolean;
  placement: number;
  totalPlayers: number;
  kills: number;
  damage: number;
  survivedSec: number;
  xpEarned: number;
  coinsEarned: number;
  mode: GameMode;
  mapId: string;
}

export interface OnlineRoomInfo {
  code: string;
  mapId: MapId;
  phase: 'waiting' | 'playing' | 'ended';
  humanCount: number;
  totalCount: number;
  hostName: string;
  players: Array<{ id: string; name: string; skinId: SkinId; isBot: boolean }>;
}
