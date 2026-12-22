import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  increment,
  limit,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import { ADMIN_EMAIL, generateNumericPlayerId, getLevelFromXp } from './game/config';
import type {
  MapId,
  MatchRecord,
  PlayerProfile,
  PromoCodeRecord,
  PromoRewardType,
  SkinId,
  WeaponId,
  WowMapRecord,
  WowObstacleItem,
} from './game/types';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
void testConnection();

const GUEST_STORAGE_KEY = 'storm_drop_guest_profile_v2';
const DEFAULT_SKINS: SkinId[] = ['desert', 'jungle', 'shadow', 'crimson'];

export function isCurrentUserAdmin(): boolean {
  return (
    Boolean(auth.currentUser?.emailVerified) &&
    auth.currentUser?.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase()
  );
}

export function sanitizeCallsign(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_\-\u0600-\u06FF ]/g, '').trim().slice(0, 20);
  return cleaned.length >= 2 ? cleaned : 'مقاتل_01';
}

export function sanitizePromoCode(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9_\-]/g, '').slice(0, 24);
}

export function loadGuestProfile(): PlayerProfile | null {
  try {
    const raw = localStorage.getItem(GUEST_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PlayerProfile;
    if (!parsed?.uid || !parsed?.callsign) return null;
    return {
      ...parsed,
      playerId: parsed.playerId || generateNumericPlayerId(),
      renameCards: typeof parsed.renameCards === 'number' ? parsed.renameCards : 1,
      renameUsed: Boolean(parsed.renameUsed),
      unlockedSkins: Array.isArray(parsed.unlockedSkins) ? parsed.unlockedSkins : DEFAULT_SKINS,
      isGuest: true,
      isAdmin: false,
    };
  } catch {
    return null;
  }
}

export function saveGuestProfile(profile: PlayerProfile): void {
  try {
    localStorage.setItem(GUEST_STORAGE_KEY, JSON.stringify({ ...profile, isGuest: true }));
  } catch {
    // ignore storage errors
  }
}

export function createGuestProfile(
  callsign: string,
  skinId: SkinId,
  preferredWeapon: WeaponId
): PlayerProfile {
  const profile: PlayerProfile = {
    uid: `guest_${Math.random().toString(36).slice(2, 10)}`,
    playerId: generateNumericPlayerId(),
    callsign: sanitizeCallsign(callsign),
    skinId,
    preferredWeapon,
    level: 1,
    xp: 0,
    kills: 0,
    wins: 0,
    matches: 0,
    coins: 500,
    renameCards: 1, // One-time ID rename card
    renameUsed: false,
    unlockedSkins: [...DEFAULT_SKINS],
    isPublic: false,
    isGuest: true,
    isAdmin: false,
  };
  saveGuestProfile(profile);
  return profile;
}

export function subscribeAuth(cb: (user: User | null) => void): () => void {
  return onAuthStateChanged(auth, cb);
}

export async function signInWithGoogle(): Promise<User> {
  const cred = await signInWithPopup(auth, googleProvider);
  return cred.user;
}

export async function signOutAccount(): Promise<void> {
  await signOut(auth);
}

export async function ensurePrivateUserDoc(user: User): Promise<void> {
  if (!user.email) return;
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        uid: user.uid,
        email: user.email,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else if (snap.data().email !== user.email) {
      await updateDoc(ref, {
        email: user.email,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchPlayerProfile(uid: string): Promise<PlayerProfile | null> {
  const path = `profiles/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'profiles', uid));
    if (!snap.exists()) return null;
    const d = snap.data();
    let playerId = d.playerId ? String(d.playerId) : '';
    let renameCards = typeof d.renameCards === 'number' ? Number(d.renameCards) : 1;
    let renameUsed = Boolean(d.renameUsed ?? false);
    let unlockedSkins: SkinId[] = Array.isArray(d.unlockedSkins)
      ? (d.unlockedSkins as SkinId[])
      : [...DEFAULT_SKINS];

    // One-time backfill for profiles created before numeric playerId & rename card existed
    if (!playerId) {
      playerId = generateNumericPlayerId();
      try {
        await updateDoc(doc(db, 'profiles', uid), {
          playerId,
          renameCards: 1,
          renameUsed: false,
          unlockedSkins,
          updatedAt: serverTimestamp(),
        });
      } catch (backfillErr) {
        console.warn('Profile backfill skipped:', backfillErr);
      }
    }

    return {
      uid: String(d.uid),
      playerId,
      callsign: String(d.callsign),
      skinId: (d.skinId as SkinId) ?? 'desert',
      preferredWeapon: (d.preferredWeapon as WeaponId) ?? 'm416',
      level: Number(d.level ?? 1),
      xp: Number(d.xp ?? 0),
      kills: Number(d.kills ?? 0),
      wins: Number(d.wins ?? 0),
      matches: Number(d.matches ?? 0),
      coins: Number(d.coins ?? 500),
      renameCards,
      renameUsed,
      unlockedSkins,
      isPublic: Boolean(d.isPublic ?? true),
      isAdmin: isCurrentUserAdmin(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function createPlayerProfile(
  uid: string,
  callsign: string,
  skinId: SkinId,
  preferredWeapon: WeaponId
): Promise<PlayerProfile> {
  const safeName = sanitizeCallsign(callsign);
  const playerId = generateNumericPlayerId();
  const path = `profiles/${uid}`;
  const payload = {
    uid,
    playerId,
    callsign: safeName,
    skinId,
    preferredWeapon,
    level: 1,
    xp: 0,
    kills: 0,
    wins: 0,
    matches: 0,
    coins: 500,
    renameCards: 1, // Given ONCE per account!
    renameUsed: false,
    unlockedSkins: [...DEFAULT_SKINS],
    isPublic: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'profiles', uid), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
  return {
    uid,
    playerId,
    callsign: safeName,
    skinId,
    preferredWeapon,
    level: 1,
    xp: 0,
    kills: 0,
    wins: 0,
    matches: 0,
    coins: 500,
    renameCards: 1,
    renameUsed: false,
    unlockedSkins: [...DEFAULT_SKINS],
    isPublic: true,
    isAdmin: isCurrentUserAdmin(),
  };
}

export async function updatePlayerCustomization(
  profile: PlayerProfile,
  updates: { skinId?: SkinId; preferredWeapon?: WeaponId }
): Promise<PlayerProfile> {
  const next: PlayerProfile = {
    ...profile,
    skinId: updates.skinId ?? profile.skinId,
    preferredWeapon: updates.preferredWeapon ?? profile.preferredWeapon,
  };
  if (profile.isGuest) {
    saveGuestProfile(next);
    return next;
  }
  const path = `profiles/${profile.uid}`;
  try {
    await updateDoc(doc(db, 'profiles', profile.uid), {
      skinId: next.skinId,
      preferredWeapon: next.preferredWeapon,
      isPublic: next.isPublic,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
  return next;
}

/**
 * Spend ONE ID Rename Card to change callsign permanently (strictly enforced in Firestore rules too!).
 */
export async function renamePlayerWithIdCard(
  profile: PlayerProfile,
  newCallsign: string
): Promise<PlayerProfile> {
  const safeName = sanitizeCallsign(newCallsign);
  if (profile.renameCards < 1) {
    throw new Error('لا تملك بطاقة تغيير الاسم (ID Card). تُمنح مرة واحدة فقط لكل حساب.');
  }
  if (safeName === profile.callsign) {
    throw new Error('الاسم الجديد مطابق للاسم الحالي.');
  }

  const next: PlayerProfile = {
    ...profile,
    callsign: safeName,
    renameCards: profile.renameCards - 1,
    renameUsed: true,
  };

  if (profile.isGuest) {
    saveGuestProfile(next);
    return next;
  }

  const path = `profiles/${profile.uid}`;
  try {
    await updateDoc(doc(db, 'profiles', profile.uid), {
      callsign: safeName,
      renameCards: next.renameCards,
      renameUsed: true,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
  return next;
}

export async function recordMatchResult(
  profile: PlayerProfile,
  result: {
    mode: 'online' | 'offline' | 'wow';
    mapId: string;
    placement: number;
    totalPlayers: number;
    kills: number;
    damage: number;
    survivedSec: number;
    xpEarned: number;
    coinsEarned: number;
    won: boolean;
  }
): Promise<PlayerProfile> {
  const boundedKills = Math.max(0, Math.min(50, Math.floor(result.kills)));
  const boundedXp = Math.max(0, Math.min(5000, Math.floor(result.xpEarned)));
  const boundedCoins = Math.max(0, Math.min(2000, Math.floor(result.coinsEarned)));
  const nextXp = profile.xp + boundedXp;
  const next: PlayerProfile = {
    ...profile,
    xp: nextXp,
    level: getLevelFromXp(nextXp),
    kills: profile.kills + boundedKills,
    wins: profile.wins + (result.won ? 1 : 0),
    matches: profile.matches + 1,
    coins: profile.coins + boundedCoins,
  };

  if (profile.isGuest) {
    saveGuestProfile(next);
    return next;
  }

  const profilePath = `profiles/${profile.uid}`;
  try {
    await updateDoc(doc(db, 'profiles', profile.uid), {
      level: next.level,
      xp: next.xp,
      kills: next.kills,
      wins: next.wins,
      matches: next.matches,
      coins: next.coins,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, profilePath);
  }

  const matchPath = 'matches';
  try {
    await addDoc(collection(db, matchPath), {
      ownerId: profile.uid,
      mode: result.mode,
      mapId: result.mapId.slice(0, 64),
      placement: Math.max(1, Math.min(100, Math.floor(result.placement))),
      totalPlayers: Math.max(1, Math.min(100, Math.floor(result.totalPlayers))),
      kills: boundedKills,
      damage: Math.max(0, Math.min(50000, Math.floor(result.damage))),
      survivedSec: Math.max(0, Math.min(7200, Math.floor(result.survivedSec))),
      xpEarned: boundedXp,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, matchPath);
  }

  return next;
}

export async function fetchLeaderboard(): Promise<PlayerProfile[]> {
  if (!auth.currentUser) return [];
  const path = 'profiles';
  try {
    const q = query(
      collection(db, path),
      where('isPublic', '==', true),
      orderBy('xp', 'desc'),
      limit(20)
    );
    const snap = await getDocs(q);
    return snap.docs.map((docSnap) => {
      const d = docSnap.data();
      return {
        uid: String(d.uid),
        playerId: String(d.playerId ?? '5000000000'),
        callsign: String(d.callsign),
        skinId: (d.skinId as SkinId) ?? 'desert',
        preferredWeapon: (d.preferredWeapon as WeaponId) ?? 'm416',
        level: Number(d.level ?? 1),
        xp: Number(d.xp ?? 0),
        kills: Number(d.kills ?? 0),
        wins: Number(d.wins ?? 0),
        matches: Number(d.matches ?? 0),
        coins: Number(d.coins ?? 500),
        renameCards: Number(d.renameCards ?? 0),
        renameUsed: Boolean(d.renameUsed ?? false),
        unlockedSkins: Array.isArray(d.unlockedSkins) ? (d.unlockedSkins as SkinId[]) : [...DEFAULT_SKINS],
        isPublic: true,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchRecentMatches(uid: string): Promise<MatchRecord[]> {
  if (!auth.currentUser) return [];
  const path = 'matches';
  try {
    const q = query(
      collection(db, path),
      where('ownerId', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(10)
    );
    const snap = await getDocs(q);
    return snap.docs.map((docSnap) => {
      const d = docSnap.data();
      return {
        id: docSnap.id,
        ownerId: String(d.ownerId),
        mode: d.mode as 'online' | 'offline' | 'wow',
        mapId: d.mapId ? String(d.mapId) : 'erangel',
        placement: Number(d.placement ?? 1),
        totalPlayers: Number(d.totalPlayers ?? 16),
        kills: Number(d.kills ?? 0),
        damage: Number(d.damage ?? 0),
        survivedSec: Number(d.survivedSec ?? 0),
        xpEarned: Number(d.xpEarned ?? 0),
        createdAt: d.createdAt,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

// === WOW MODE: COMMUNITY-CREATED MAPS ===

function makeWowCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let c = '';
  for (let i = 0; i < 6; i++) c += chars[Math.floor(Math.random() * chars.length)];
  return c;
}

export async function publishWowMap(
  profile: PlayerProfile,
  payload: {
    name: string;
    biome: MapId;
    maxPlayers: number;
    obstacles: WowObstacleItem[];
  }
): Promise<WowMapRecord> {
  if (!auth.currentUser || profile.isGuest) {
    throw new Error('سجّل الدخول بحساب Google لنشر خريطة في قسم WOW ومشاركتها مع اللاعبين.');
  }
  const code = makeWowCode();
  const cleanName = payload.name.trim().slice(0, 36) || 'ساحة قتال';
  const cleanObs = payload.obstacles.slice(0, 60);
  const obstaclesJson = JSON.stringify(cleanObs);
  const docId = `wow_${code}`;
  const path = `wowMaps/${docId}`;

  try {
    await setDoc(doc(db, 'wowMaps', docId), {
      code,
      name: cleanName,
      biome: payload.biome,
      creatorUid: profile.uid,
      creatorName: profile.callsign,
      maxPlayers: Math.max(4, Math.min(20, payload.maxPlayers)),
      plays: 0,
      likes: 0,
      obstaclesJson,
      isPublic: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }

  return {
    id: docId,
    code,
    name: cleanName,
    biome: payload.biome,
    creatorUid: profile.uid,
    creatorName: profile.callsign,
    maxPlayers: payload.maxPlayers,
    plays: 0,
    likes: 0,
    obstacles: cleanObs,
    isPublic: true,
  };
}

export async function fetchWowMaps(): Promise<WowMapRecord[]> {
  if (!auth.currentUser) return [];
  const path = 'wowMaps';
  try {
    const q = query(
      collection(db, path),
      where('isPublic', '==', true),
      orderBy('plays', 'desc'),
      limit(24)
    );
    const snap = await getDocs(q);
    return snap.docs.map((docSnap) => {
      const d = docSnap.data();
      let obstacles: WowObstacleItem[] = [];
      try {
        obstacles = JSON.parse(String(d.obstaclesJson || '[]')) as WowObstacleItem[];
      } catch {
        obstacles = [];
      }
      return {
        id: docSnap.id,
        code: String(d.code),
        name: String(d.name),
        biome: (d.biome as MapId) ?? 'erangel',
        creatorUid: String(d.creatorUid),
        creatorName: String(d.creatorName),
        maxPlayers: Number(d.maxPlayers ?? 12),
        plays: Number(d.plays ?? 0),
        likes: Number(d.likes ?? 0),
        obstacles,
        isPublic: true,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchWowMapByCode(codeRaw: string): Promise<WowMapRecord | null> {
  if (!auth.currentUser) return null;
  const code = codeRaw.toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (code.length < 4) return null;
  const docId = `wow_${code}`;
  try {
    const snap = await getDoc(doc(db, 'wowMaps', docId));
    if (!snap.exists()) return null;
    const d = snap.data();
    return {
      id: snap.id,
      code: String(d.code),
      name: String(d.name),
      biome: (d.biome as MapId) ?? 'erangel',
      creatorUid: String(d.creatorUid),
      creatorName: String(d.creatorName),
      maxPlayers: Number(d.maxPlayers ?? 12),
      plays: Number(d.plays ?? 0),
      likes: Number(d.likes ?? 0),
      obstacles: JSON.parse(String(d.obstaclesJson || '[]')) as WowObstacleItem[],
      isPublic: Boolean(d.isPublic),
    };
  } catch {
    return null;
  }
}

export async function incrementWowMapStat(mapId: string, field: 'plays' | 'likes'): Promise<void> {
  if (!auth.currentUser) return;
  try {
    await updateDoc(doc(db, 'wowMaps', mapId), {
      [field]: increment(1),
      updatedAt: serverTimestamp(),
    });
  } catch {
    // non-fatal
  }
}

export async function deleteWowMap(mapId: string): Promise<void> {
  if (!auth.currentUser) return;
  await deleteDoc(doc(db, 'wowMaps', mapId));
}

// === REAL PROMO CODE SYSTEM ===

export async function createPromoCodeAdmin(payload: {
  code: string;
  title: string;
  rewardType: PromoRewardType;
  rewardAmount: number;
  rewardSkin?: SkinId;
  maxUses: number;
}): Promise<PromoCodeRecord> {
  if (!auth.currentUser || !isCurrentUserAdmin()) {
    throw new Error('إنشاء الأكواد الترويجية متاح لمالك اللعبة فقط.');
  }
  const code = sanitizePromoCode(payload.code);
  if (code.length < 3) throw new Error('الكود يجب أن يكون 3 أحرف إنجليزية/أرقام على الأقل.');
  const path = `promoCodes/${code}`;
  const docData: Record<string, unknown> = {
    code,
    title: payload.title.trim().slice(0, 40) || code,
    rewardType: payload.rewardType,
    rewardAmount: Math.max(0, Math.min(50000, Math.floor(payload.rewardAmount))),
    maxUses: Math.max(1, Math.min(100000, Math.floor(payload.maxUses))),
    usedCount: 0,
    active: true,
    createdBy: auth.currentUser.uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (payload.rewardType === 'skin' && payload.rewardSkin) {
    docData.rewardSkin = payload.rewardSkin;
  }
  try {
    await setDoc(doc(db, 'promoCodes', code), docData);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
  return {
    code,
    title: String(docData.title),
    rewardType: payload.rewardType,
    rewardAmount: Number(docData.rewardAmount),
    rewardSkin: payload.rewardSkin,
    maxUses: Number(docData.maxUses),
    usedCount: 0,
    active: true,
    createdBy: auth.currentUser.uid,
  };
}

export async function fetchAllPromoCodesAdmin(): Promise<PromoCodeRecord[]> {
  if (!auth.currentUser || !isCurrentUserAdmin()) return [];
  const snap = await getDocs(query(collection(db, 'promoCodes'), limit(50)));
  return snap.docs.map((docSnap) => {
    const d = docSnap.data();
    return {
      code: String(d.code),
      title: String(d.title),
      rewardType: d.rewardType as PromoRewardType,
      rewardAmount: Number(d.rewardAmount ?? 0),
      rewardSkin: d.rewardSkin as SkinId | undefined,
      maxUses: Number(d.maxUses ?? 1),
      usedCount: Number(d.usedCount ?? 0),
      active: Boolean(d.active),
      createdBy: String(d.createdBy),
    };
  });
}

export async function togglePromoActiveAdmin(code: string, active: boolean): Promise<void> {
  if (!auth.currentUser || !isCurrentUserAdmin()) return;
  await updateDoc(doc(db, 'promoCodes', code), {
    active,
    updatedAt: serverTimestamp(),
  });
}

export async function deletePromoCodeAdmin(code: string): Promise<void> {
  if (!auth.currentUser || !isCurrentUserAdmin()) return;
  await deleteDoc(doc(db, 'promoCodes', code));
}

export async function redeemPromoCode(
  profile: PlayerProfile,
  rawCode: string
): Promise<{ profile: PlayerProfile; message: string }> {
  if (!auth.currentUser || profile.isGuest) {
    throw new Error('سجّل الدخول بحساب Google أولاً لاسترداد الأكواد الترويجية.');
  }
  const code = sanitizePromoCode(rawCode);
  if (code.length < 3) {
    throw new Error('أدخل كود ترويجي صالح (أحرف إنجليزية وأرقام).');
  }

  const uid = auth.currentUser.uid;
  const promoRef = doc(db, 'promoCodes', code);
  const receiptRef = doc(db, 'users', uid, 'redemptions', code);
  const profileRef = doc(db, 'profiles', uid);

  try {
    const outcome = await runTransaction(db, async (tx) => {
      const promoSnap = await tx.get(promoRef);
      if (!promoSnap.exists()) {
        throw new Error('هذا الكود غير موجود أو تم حذفه.');
      }
      const pData = promoSnap.data();
      if (!pData.active) {
        throw new Error('هذا الكود متوقف حالياً.');
      }
      const usedCount = Number(pData.usedCount ?? 0);
      const maxUses = Number(pData.maxUses ?? 1);
      if (usedCount >= maxUses) {
        throw new Error('وصل الكود للحد الأقصى من الاستخدامات.');
      }

      const receiptSnap = await tx.get(receiptRef);
      if (receiptSnap.exists()) {
        throw new Error('لقد قمت باسترداد هذا الكود بالفعل على حسابك!');
      }

      const profSnap = await tx.get(profileRef);
      if (!profSnap.exists()) {
        throw new Error('ملف اللاعب غير موجود.');
      }
      const cur = profSnap.data();

      const rewardType = pData.rewardType as PromoRewardType;
      const rewardAmount = Number(pData.rewardAmount ?? 0);
      const rewardSkin = pData.rewardSkin as SkinId | undefined;

      let nextCoins = Number(cur.coins ?? 0);
      let nextXp = Number(cur.xp ?? 0);
      let nextLevel = Number(cur.level ?? 1);
      let nextCards = Number(cur.renameCards ?? 0);
      let nextSkins: SkinId[] = Array.isArray(cur.unlockedSkins)
        ? [...(cur.unlockedSkins as SkinId[])]
        : [...DEFAULT_SKINS];
      let msg = '';

      if (rewardType === 'coins') {
        nextCoins += rewardAmount;
        msg = `مبروك! حصلت على ${rewardAmount} عملة ذهبية.`;
      } else if (rewardType === 'xp') {
        nextXp += rewardAmount;
        nextLevel = getLevelFromXp(nextXp);
        msg = `مبروك! حصلت على ${rewardAmount} XP.`;
      } else if (rewardType === 'renameCard') {
        nextCards += Math.max(1, rewardAmount);
        msg = `مبروك! حصلت على ${Math.max(1, rewardAmount)} بطاقة تغيير الاسم (ID Card).`;
      } else if (rewardType === 'skin' && rewardSkin) {
        if (!nextSkins.includes(rewardSkin)) nextSkins.push(rewardSkin);
        msg = `مبروك! تم فتح زي حصري جديد في خزنتك.`;
      }

      // Atomic writes: receipt + increment promo count + grant reward to profile
      tx.set(receiptRef, {
        uid,
        code,
        rewardType,
        rewardAmount,
        redeemedAt: serverTimestamp(),
      });
      tx.update(promoRef, {
        usedCount: usedCount + 1,
        updatedAt: serverTimestamp(),
      });
      tx.update(profileRef, {
        coins: nextCoins,
        xp: nextXp,
        level: nextLevel,
        renameCards: nextCards,
        unlockedSkins: nextSkins,
        updatedAt: serverTimestamp(),
      });

      return {
        nextProfile: {
          ...profile,
          coins: nextCoins,
          xp: nextXp,
          level: nextLevel,
          renameCards: nextCards,
          unlockedSkins: nextSkins,
        },
        msg,
      };
    });

    return { profile: outcome.nextProfile, message: outcome.msg };
  } catch (error) {
    if (error instanceof Error && /[\u0600-\u06FF]/.test(error.message)) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, `promoCodes/${code}`);
  }
}
