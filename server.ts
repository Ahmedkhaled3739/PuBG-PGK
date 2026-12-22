import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocket, WebSocketServer } from 'ws';
import {
  BOT_NAMES,
  MAPS,
  PLAYER_EYE_HEIGHT,
  WEAPONS,
  buildWorldLayoutForMap,
  groundHeightAt,
  rayHitsObstacle,
  resolveWorldCollisions,
  type WorldLayout,
} from './src/game/config';
import type {
  CombatantSnapshot,
  KillFeedEntry,
  LootItemState,
  MapId,
  SkinId,
  WeaponId,
  ZoneState,
} from './src/game/types';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';
const VALID_MAPS: MapId[] = ['erangel', 'miramar', 'sanhok', 'livik', 'vikendi'];

interface ServerActor extends CombatantSnapshot {
  ws?: WebSocket;
  lastShotAt: number;
  damageDealt: number;
  aiThinkTimer?: number;
  aiFireCooldown?: number;
  aiMoveAngle?: number;
  aiStrafeDir?: number;
  aiBurstLeft?: number;
  aiHealTimer?: number;
}

interface Room {
  code: string;
  mapId: MapId;
  layout: WorldLayout;
  phase: 'waiting' | 'playing' | 'ended';
  hostId: string;
  actors: Map<string, ServerActor>;
  loot: LootItemState[];
  killFeed: KillFeedEntry[];
  zone: ZoneState;
  matchElapsed: number;
  endedAt: number;
}

const rooms = new Map<string, Room>();
const socketMeta = new WeakMap<WebSocket, { roomCode: string; playerId: string }>();

function makeRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 5; i++) code += chars[Math.floor(Math.random() * chars.length)];
  return code;
}

function createInitialZone(mapId: MapId): ZoneState {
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
    damagePerSec: 3,
  };
}

function createLootList(layout: WorldLayout): LootItemState[] {
  const weapons: WeaponId[] = ['ak47', 'm416', 'mp5', 'awm'];
  return layout.lootSpawns.map((sp, i) => {
    if (sp.isAirdrop) {
      return {
        id: `loot_${i}`,
        x: sp.x,
        z: sp.z,
        kind: 'weapon',
        weaponId: i % 2 === 0 ? 'awm' : 'ak47',
        pickedUp: false,
        isAirdrop: true,
      };
    }
    const r = i % 3;
    return {
      id: `loot_${i}`,
      x: sp.x,
      z: sp.z,
      kind: r === 0 ? 'medkit' : r === 1 ? 'armor' : 'ammo',
      weaponId: r === 2 ? weapons[i % weapons.length] : undefined,
      pickedUp: false,
      isAirdrop: false,
    };
  });
}

function createRoom(code: string, hostId: string, mapId: MapId): Room {
  const layout = buildWorldLayoutForMap(mapId);
  const room: Room = {
    code,
    mapId,
    layout,
    phase: 'waiting',
    hostId,
    actors: new Map(),
    loot: createLootList(layout),
    killFeed: [],
    zone: createInitialZone(mapId),
    matchElapsed: 0,
    endedAt: 0,
  };
  rooms.set(code, room);
  return room;
}

function broadcast(room: Room, payload: Record<string, unknown>) {
  const raw = JSON.stringify(payload);
  for (const actor of room.actors.values()) {
    if (actor.ws && actor.ws.readyState === WebSocket.OPEN) {
      actor.ws.send(raw);
    }
  }
}

function sendTo(ws: WebSocket, payload: Record<string, unknown>) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function serializeRoomInfo(room: Room) {
  const players = Array.from(room.actors.values()).map((a) => ({
    id: a.id,
    name: a.name,
    skinId: a.skinId,
    isBot: a.isBot,
  }));
  const host = room.actors.get(room.hostId);
  return {
    code: room.code,
    mapId: room.mapId,
    phase: room.phase,
    humanCount: players.filter((p) => !p.isBot).length,
    totalCount: players.length,
    hostName: host?.name ?? 'قائد الغرفة',
    players,
  };
}

function spawnBotBackfill(room: Room, targetTotal = 14) {
  const skins: SkinId[] = ['desert', 'jungle', 'shadow', 'crimson', 'arctic', 'gold'];
  const weapons: WeaponId[] = ['m416', 'ak47', 'mp5', 'awm'];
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
      weaponId: idx % 5 === 0 ? 'awm' : weapons[idx % 3],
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
      aiHealTimer: 0,
    });
    idx++;
  }
}

function startRoomMatch(room: Room) {
  if (room.phase === 'playing') return;
  room.phase = 'playing';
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
    type: 'match:start',
    room: serializeRoomInfo(room),
    zone: room.zone,
    loot: room.loot,
    actors: Array.from(room.actors.values()).map(stripActor),
  });
}

function stripActor(a: ServerActor): CombatantSnapshot {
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
    speed: Number(a.speed.toFixed(2)),
  };
}

function eliminateActor(
  room: Room,
  victim: ServerActor,
  killer: ServerActor | null,
  weaponName: string,
  headshot: boolean
) {
  if (!victim.alive) return;
  victim.alive = false;
  victim.hp = 0;
  victim.firing = false;
  const aliveBefore = Array.from(room.actors.values()).filter((a) => a.alive).length + 1;
  if (killer && killer.id !== victim.id) killer.kills += 1;

  const entry: KillFeedEntry = {
    id: `kf_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    killer: killer ? killer.name : 'الزون',
    victim: victim.name,
    weapon: weaponName,
    headshot,
    time: Date.now(),
  };
  room.killFeed = [entry, ...room.killFeed].slice(0, 5);

  broadcast(room, {
    type: 'combat:kill',
    victimId: victim.id,
    killerId: killer?.id ?? null,
    entry,
    placement: aliveBefore,
  });

  const survivors = Array.from(room.actors.values()).filter((a) => a.alive);
  if (survivors.length <= 1 && room.phase === 'playing') {
    room.phase = 'ended';
    room.endedAt = Date.now();
    broadcast(room, {
      type: 'match:end',
      winnerId: survivors[0]?.id ?? null,
      winnerName: survivors[0]?.name ?? null,
      totalPlayers: room.actors.size,
      survivedSec: Math.round(room.matchElapsed),
    });
  }
}

function applyDamage(
  room: Room,
  victim: ServerActor,
  attacker: ServerActor | null,
  rawDamage: number,
  weaponName: string,
  headshot: boolean
) {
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
      type: 'combat:hurt',
      hp: Math.round(victim.hp),
      armor: Math.round(victim.armor),
      fromX: attacker?.x ?? null,
      fromZ: attacker?.z ?? null,
    });
  }
  if (attacker?.ws) {
    sendTo(attacker.ws, {
      type: 'combat:hit',
      victimId: victim.id,
      damage: Math.round(dmg),
      headshot,
      killed: victim.hp <= 0,
    });
  }
  if (victim.hp <= 0) {
    eliminateActor(room, victim, attacker, weaponName, headshot);
  }
}

// 20Hz authoritative simulation tick
const TICK_DT = 0.05;
setInterval(() => {
  const now = Date.now();

  for (const [code, room] of rooms.entries()) {
    const hasHumans = Array.from(room.actors.values()).some((a) => !a.isBot && a.ws);
    if (!hasHumans || (room.phase === 'ended' && now - room.endedAt > 25000)) {
      rooms.delete(code);
      continue;
    }
    if (room.phase !== 'playing') continue;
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
        applyDamage(room, actor, null, z.damagePerSec * TICK_DT, 'الزون', false);
        if (!actor.alive) continue;
      }
      if (!actor.isBot) continue;

      actor.firing = false;
      actor.crouching = false;
      actor.aiThinkTimer = (actor.aiThinkTimer ?? 0) - TICK_DT;
      actor.aiFireCooldown = (actor.aiFireCooldown ?? 0) - TICK_DT;

      // Smart tactical healing when low HP
      if (actor.hp < 42 && (actor.aiHealTimer ?? 0) <= 0) {
        actor.crouching = true;
        actor.aiHealTimer = 2.0;
      }
      if ((actor.aiHealTimer ?? 0) > 0) {
        actor.aiHealTimer = (actor.aiHealTimer ?? 0) - TICK_DT;
        actor.crouching = true;
        if (actor.aiHealTimer <= 0) {
          actor.hp = Math.min(actor.maxHp, actor.hp + 45);
        }
        continue;
      }

      let nearest: ServerActor | null = null;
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
        if (actor.aiThinkTimer! <= 0) {
          actor.aiThinkTimer = 1.0 + Math.random() * 1.4;
          actor.aiStrafeDir = Math.random() < 0.5 ? 1 : -1;
        }
        if (nearestDist > 34) {
          moveX = dx / len;
          moveZ = dz / len;
        } else {
          moveX = (-dz / len) * (actor.aiStrafeDir ?? 1);
          moveZ = (dx / len) * (actor.aiStrafeDir ?? 1);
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
        if (!blocked && actor.aiFireCooldown! <= 0) {
          actor.firing = true;
          actor.aiFireCooldown = 0.24 + (actor.aiBurstLeft! > 0 ? 0.08 : 0.72);
          actor.aiBurstLeft = (actor.aiBurstLeft ?? 0) > 0 ? actor.aiBurstLeft! - 1 : 2;
          const hitProb = Math.max(0.2, 0.62 - nearestDist * 0.0055);
          if (Math.random() < hitProb) {
            const spec = WEAPONS[actor.weaponId];
            applyDamage(room, nearest, actor, spec.damage * 0.45, spec.name, Math.random() < 0.16);
          }
        }
      } else {
        if (actor.aiThinkTimer! <= 0) {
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
      type: 'match:snapshot',
      zone: room.zone,
      actors: Array.from(room.actors.values()).map(stripActor),
    });
  }
}, 50);

async function bootstrap() {
  const app = express();
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, rooms: rooms.size });
  });

  app.get('/api/rooms', (_req, res) => {
    res.json({
      rooms: Array.from(rooms.values())
        .filter((r) => r.phase === 'waiting')
        .map(serializeRoomInfo),
    });
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({ server: { middlewareMode: true }, appType: 'spa' });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, '../dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => res.sendFile(path.join(distDir, 'index.html')));
  }

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws) => {
    ws.on('message', (raw) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(String(raw));
      } catch {
        return;
      }

      const type = String(msg.type || '');
      if (type === 'room:join' || type === 'room:create' || type === 'room:quick') {
        const playerId = String(msg.playerId || `p_${Math.random().toString(36).slice(2, 9)}`);
        const name = String(msg.name || 'مقاتل').slice(0, 20);
        const skinId = (['desert', 'jungle', 'shadow', 'crimson', 'arctic', 'gold'].includes(String(msg.skinId))
          ? String(msg.skinId)
          : 'desert') as SkinId;
        const weaponId = (['ak47', 'm416', 'mp5', 'awm'].includes(String(msg.weaponId))
          ? String(msg.weaponId)
          : 'm416') as WeaponId;
        const mapId = (VALID_MAPS.includes(String(msg.mapId) as MapId)
          ? String(msg.mapId)
          : 'erangel') as MapId;

        let room: Room | undefined;
        if (type === 'room:create') {
          room = createRoom(makeRoomCode(), playerId, mapId);
        } else if (type === 'room:join') {
          const code = String(msg.code || '').trim().toUpperCase();
          room = rooms.get(code);
          if (!room) {
            sendTo(ws, { type: 'room:error', message: 'الغرفة غير موجودة أو انتهت.' });
            return;
          }
          if (room.phase !== 'waiting') {
            sendTo(ws, { type: 'room:error', message: 'المباراة بدأت بالفعل.' });
            return;
          }
        } else {
          room = Array.from(rooms.values()).find(
            (r) => r.phase === 'waiting' && r.mapId === mapId && r.actors.size < 14
          );
          if (!room) room = createRoom(makeRoomCode(), playerId, mapId);
        }

        if (room.actors.has(playerId)) room.actors.delete(playerId);
        const sp = room.layout.spawnPoints[room.actors.size % room.layout.spawnPoints.length];
        room.actors.set(playerId, {
          id: playerId,
          name,
          isBot: false,
          skinId,
          weaponId,
          x: sp.x,
          y: groundHeightAt(sp.x, sp.z, room.mapId),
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
          damageDealt: 0,
        });
        socketMeta.set(ws, { roomCode: room.code, playerId });

        sendTo(ws, { type: 'room:joined', playerId, room: serializeRoomInfo(room) });
        broadcast(room, { type: 'room:state', room: serializeRoomInfo(room) });
        return;
      }

      const meta = socketMeta.get(ws);
      if (!meta) return;
      const room = rooms.get(meta.roomCode);
      if (!room) return;
      const actor = room.actors.get(meta.playerId);
      if (!actor) return;

      if (type === 'room:start') {
        startRoomMatch(room);
        return;
      }
      if (type === 'player:state' && room.phase === 'playing' && actor.alive) {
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
        if (['ak47', 'm416', 'mp5', 'awm'].includes(String(msg.weaponId))) {
          actor.weaponId = String(msg.weaponId) as WeaponId;
        }
        return;
      }
      if (type === 'player:shoot' && room.phase === 'playing' && actor.alive) {
        const spec = WEAPONS[actor.weaponId];
        const now = Date.now();
        if (now - actor.lastShotAt < (1000 / spec.fireRate) * 0.72) return;
        actor.lastShotAt = now;
        const targetId = String(msg.targetId || '');
        const headshot = Boolean(msg.headshot);
        if (targetId && room.actors.has(targetId)) {
          const victim = room.actors.get(targetId)!;
          if (victim.alive && victim.id !== actor.id) {
            const dist = Math.hypot(victim.x - actor.x, victim.z - actor.z);
            if (dist <= spec.range + 15) {
              applyDamage(room, victim, actor, spec.damage * (headshot ? spec.headshotMult : 1), spec.name, headshot);
            }
          }
        }
        return;
      }
      if (type === 'player:heal' && room.phase === 'playing' && actor.alive) {
        actor.hp = Math.min(actor.maxHp, actor.hp + 55);
        sendTo(ws, { type: 'combat:hurt', hp: Math.round(actor.hp), armor: Math.round(actor.armor), fromX: null, fromZ: null });
        return;
      }
      if (type === 'loot:pickup' && room.phase === 'playing' && actor.alive) {
        const lootId = String(msg.lootId || '');
        const item = room.loot.find((l) => l.id === lootId && !l.pickedUp);
        if (item && Math.hypot(item.x - actor.x, item.z - actor.z) < 5.5) {
          item.pickedUp = true;
          if (item.kind === 'armor') actor.armor = 100;
          broadcast(room, { type: 'loot:picked', lootId, actorId: actor.id });
        }
      }
    });

    ws.on('close', () => {
      const meta = socketMeta.get(ws);
      if (!meta) return;
      const room = rooms.get(meta.roomCode);
      if (!room) return;
      room.actors.delete(meta.playerId);
      if (room.hostId === meta.playerId) {
        const nextHuman = Array.from(room.actors.values()).find((a) => !a.isBot);
        if (nextHuman) room.hostId = nextHuman.id;
      }
      broadcast(room, { type: 'room:state', room: serializeRoomInfo(room) });
    });
  });

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`STORM DROP server listening on http://localhost:${PORT}`);
  });
}

bootstrap().catch((err) => {
  console.error('Server failed to start:', err);
  process.exit(1);
});
