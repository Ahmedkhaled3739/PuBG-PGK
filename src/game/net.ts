import type {
  CombatantSnapshot,
  KillFeedEntry,
  LootItemState,
  MapId,
  OnlineRoomInfo,
  SkinId,
  WeaponId,
  ZoneState,
} from './types';

export interface OnlineCallbacks {
  onJoined?: (playerId: string, room: OnlineRoomInfo) => void;
  onRoomState?: (room: OnlineRoomInfo) => void;
  onRoomError?: (message: string) => void;
  onMatchStart?: (payload: {
    room: OnlineRoomInfo;
    zone: ZoneState;
    loot: LootItemState[];
    actors: CombatantSnapshot[];
  }) => void;
  onSnapshot?: (zone: ZoneState, actors: CombatantSnapshot[]) => void;
  onHit?: (data: { victimId: string; damage: number; headshot: boolean; killed: boolean }) => void;
  onHurt?: (data: { hp: number; armor: number; fromX: number | null; fromZ: number | null }) => void;
  onKill?: (data: { victimId: string; killerId: string | null; entry: KillFeedEntry; placement: number }) => void;
  onLootPicked?: (lootId: string, actorId: string) => void;
  onMatchEnd?: (data: { winnerId: string | null; winnerName: string | null; totalPlayers: number; survivedSec: number }) => void;
  onClose?: () => void;
}

export class OnlineClient {
  private ws: WebSocket | null = null;
  private callbacks: OnlineCallbacks = {};
  public connected = false;

  public connect(callbacks: OnlineCallbacks): Promise<void> {
    this.callbacks = callbacks;
    this.disconnect();

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = `${protocol}//${window.location.host}/ws`;

    return new Promise((resolve, reject) => {
      try {
        const ws = new WebSocket(url);
        this.ws = ws;

        ws.onopen = () => {
          this.connected = true;
          resolve();
        };
        ws.onerror = () => {
          this.connected = false;
          reject(new Error('تعذر الاتصال بخادم اللعب الجماعي'));
        };
        ws.onclose = () => {
          this.connected = false;
          this.callbacks.onClose?.();
        };
        ws.onmessage = (ev) => {
          let msg: Record<string, unknown>;
          try {
            msg = JSON.parse(String(ev.data));
          } catch {
            return;
          }
          const t = String(msg.type || '');
          if (t === 'room:joined') {
            this.callbacks.onJoined?.(String(msg.playerId), msg.room as OnlineRoomInfo);
          } else if (t === 'room:state') {
            this.callbacks.onRoomState?.(msg.room as OnlineRoomInfo);
          } else if (t === 'room:error') {
            this.callbacks.onRoomError?.(String(msg.message || 'خطأ في الغرفة'));
          } else if (t === 'match:start') {
            this.callbacks.onMatchStart?.({
              room: msg.room as OnlineRoomInfo,
              zone: msg.zone as ZoneState,
              loot: msg.loot as LootItemState[],
              actors: msg.actors as CombatantSnapshot[],
            });
          } else if (t === 'match:snapshot') {
            this.callbacks.onSnapshot?.(
              msg.zone as ZoneState,
              msg.actors as CombatantSnapshot[]
            );
          } else if (t === 'combat:hit') {
            this.callbacks.onHit?.({
              victimId: String(msg.victimId),
              damage: Number(msg.damage),
              headshot: Boolean(msg.headshot),
              killed: Boolean(msg.killed),
            });
          } else if (t === 'combat:hurt') {
            this.callbacks.onHurt?.({
              hp: Number(msg.hp),
              armor: Number(msg.armor),
              fromX: msg.fromX === null ? null : Number(msg.fromX),
              fromZ: msg.fromZ === null ? null : Number(msg.fromZ),
            });
          } else if (t === 'combat:kill') {
            this.callbacks.onKill?.({
              victimId: String(msg.victimId),
              killerId: msg.killerId ? String(msg.killerId) : null,
              entry: msg.entry as KillFeedEntry,
              placement: Number(msg.placement),
            });
          } else if (t === 'loot:picked') {
            this.callbacks.onLootPicked?.(String(msg.lootId), String(msg.actorId));
          } else if (t === 'match:end') {
            this.callbacks.onMatchEnd?.({
              winnerId: msg.winnerId ? String(msg.winnerId) : null,
              winnerName: msg.winnerName ? String(msg.winnerName) : null,
              totalPlayers: Number(msg.totalPlayers),
              survivedSec: Number(msg.survivedSec),
            });
          }
        };
      } catch (err) {
        reject(err);
      }
    });
  }

  public send(payload: Record<string, unknown>): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(payload));
    }
  }

  public joinOrCreate(
    action: 'room:quick' | 'room:create' | 'room:join',
    player: { playerId: string; name: string; skinId: SkinId; weaponId: WeaponId; mapId: MapId },
    code?: string
  ): void {
    this.send({
      type: action,
      ...player,
      code: code?.trim().toUpperCase(),
    });
  }

  public startRoom(): void {
    this.send({ type: 'room:start' });
  }

  public disconnect(): void {
    if (this.ws) {
      try {
        this.ws.close();
      } catch {
        // ignore
      }
      this.ws = null;
    }
    this.connected = false;
  }
}
