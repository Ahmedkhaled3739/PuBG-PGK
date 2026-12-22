import {
  Crosshair,
  Heart,
  Pause,
  Play,
  RotateCcw,
  Shield,
  Skull,
  Users,
  Volume2,
  VolumeX,
  LogOut,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { gameAudio } from '../game/audio';
import { WEAPONS, type WorldLayout } from '../game/config';
import type { HudSnapshot } from '../game/types';
import { MinimapCanvas } from './MinimapCanvas';

interface GameHudProps {
  hud: HudSnapshot;
  layout?: WorldLayout;
  muted: boolean;
  onToggleMute: () => void;
  onResume: () => void;
  onRestart: () => void;
  onLeaveToLobby: () => void;
  onTouchMove: (dx: number, dy: number) => void;
  onTouchLook: (dx: number, dy: number) => void;
  onFireHeld: (held: boolean) => void;
  onToggleAds: () => void;
  onReload: () => void;
  onHeal: () => void;
  onJump: () => void;
  onToggleCrouch: () => void;
  onSwitchSlot: (slot: 1 | 2) => void;
}

const COMPASS_LABELS: Array<{ deg: number; label: string }> = [
  { deg: 0, label: 'N' },
  { deg: 45, label: 'NE' },
  { deg: 90, label: 'E' },
  { deg: 135, label: 'SE' },
  { deg: 180, label: 'S' },
  { deg: 225, label: 'SW' },
  { deg: 270, label: 'W' },
  { deg: 315, label: 'NW' },
];

export function GameHud({
  hud,
  layout,
  muted,
  onToggleMute,
  onResume,
  onRestart,
  onLeaveToLobby,
  onTouchMove,
  onTouchLook,
  onFireHeld,
  onToggleAds,
  onReload,
  onHeal,
  onJump,
  onToggleCrouch,
  onSwitchSlot,
}: GameHudProps) {
  const [isTouch, setIsTouch] = useState(false);

  useEffect(() => {
    setIsTouch('ontouchstart' in window || navigator.maxTouchPoints > 0);
  }, []);

  const activeWeapon = WEAPONS[hud.weaponId];
  const hpPct = Math.max(0, Math.min(100, (hud.hp / hud.maxHp) * 100));
  const armorPct = Math.max(0, Math.min(100, (hud.armor / hud.maxArmor) * 100));
  const sniperScope = hud.ads && hud.weaponId === 'awm';
  const compassHeading = Math.round(hud.yawDeg);

  return (
    <div className="fixed inset-0 pointer-events-none z-20 overflow-hidden">
      {/* Blue storm vignette edge when outside safe zone */}
      {hud.outsideZone && (
        <div
          className="fixed inset-0 pointer-events-none"
          style={{
            boxShadow: 'inset 0 0 90px 24px rgba(56, 189, 248, 0.45)',
          }}
        />
      )}

      {/* AWM Sniper Scope Overlay */}
      {sniperScope && !hud.paused && (
        <div className="fixed inset-0 flex items-center justify-center bg-black/55">
          <div className="relative w-[min(78vw,78vh)] h-[min(78vw,78vh)] rounded-full border-2 border-[#f4efe4]/80 shadow-[0_0_0_120vmax_rgba(0,0,0,0.92)]">
            <div className="absolute left-0 right-0 top-1/2 h-[1px] bg-[#f4efe4]/75" />
            <div className="absolute top-0 bottom-0 left-1/2 w-[1px] bg-[#f4efe4]/75" />
            <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-2 h-2 rounded-full bg-[#ef4444]" />
          </div>
        </div>
      )}

      {/* Dynamic Center Crosshair */}
      {!sniperScope && !hud.paused && (
        <div className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none">
          <div className="relative w-10 h-10 flex items-center justify-center">
            <span
              className="absolute w-[2px] h-2.5 bg-[#f4efe4] shadow-[0_0_3px_#000]"
              style={{ top: hud.ads ? 7 : 3 }}
            />
            <span
              className="absolute w-[2px] h-2.5 bg-[#f4efe4] shadow-[0_0_3px_#000]"
              style={{ bottom: hud.ads ? 7 : 3 }}
            />
            <span
              className="absolute h-[2px] w-2.5 bg-[#f4efe4] shadow-[0_0_3px_#000]"
              style={{ left: hud.ads ? 7 : 3 }}
            />
            <span
              className="absolute h-[2px] w-2.5 bg-[#f4efe4] shadow-[0_0_3px_#000]"
              style={{ right: hud.ads ? 7 : 3 }}
            />
            <span className="w-1 h-1 rounded-full bg-[#f5a623]" />

            {/* Hitmarker X */}
            {hud.hitMarker !== 'none' && (
              <svg
                viewBox="0 0 32 32"
                className="absolute w-7 h-7"
                style={{
                  stroke:
                    hud.hitMarker === 'kill'
                      ? '#ef4444'
                      : hud.hitMarker === 'head'
                      ? '#ffd166'
                      : '#ffffff',
                }}
              >
                <line x1="6" y1="6" x2="12" y2="12" strokeWidth="2.5" />
                <line x1="26" y1="6" x2="20" y2="12" strokeWidth="2.5" />
                <line x1="6" y1="26" x2="12" y2="20" strokeWidth="2.5" />
                <line x1="26" y1="26" x2="20" y2="20" strokeWidth="2.5" />
              </svg>
            )}
          </div>
        </div>
      )}

      {/* Damage Direction Arc */}
      {hud.damageDir !== null && (
        <div
          className="fixed left-1/2 top-1/2 w-40 h-40 -ml-20 -mt-20 pointer-events-none"
          style={{ transform: `rotate(${hud.damageDir}rad)` }}
        >
          <div className="mx-auto w-14 h-2 rounded-full bg-[#ef4444] shadow-[0_0_12px_#ef4444]" />
        </div>
      )}

      {/* Top Perimeter Cluster: Right = Minimap (RTL left), Center = Compass + Counters, Left = Actions & Killfeed */}
      <div className="fixed top-3 left-3 right-3 flex items-start justify-between gap-2">
        {/* Top-Right (in RTL): Minimap & Storm Timer */}
        <div className="flex flex-col gap-1 items-start">
          <MinimapCanvas hud={hud} layout={layout} />
          <div className="flex items-center gap-1.5">
            <div
              className={`px-2 py-0.5 text-[11px] font-tactical font-bold border ${
                hud.zone.shrinking
                  ? 'bg-[#0b2638]/90 border-[#38bdf8] text-[#7dd3fc]'
                  : 'bg-[#10151b]/88 border-[#2c3742] text-[#e2e8f0]'
              }`}
            >
              {hud.zone.shrinking ? 'الزون يتقلص' : `الزون ${hud.zone.phase}`} ·{' '}
              {Math.max(0, Math.ceil(hud.zone.timer))}s
            </div>
            <div className="px-2 py-0.5 text-[10px] font-bold bg-[#10151b]/88 border border-[#f5a623]/40 text-[#ffd166]">
              {hud.mapDisplayName}
            </div>
          </div>
        </div>

        {/* Top-Center: Tactical Compass + Alive/Kills Badges */}
        <div className="flex flex-col items-center gap-1.5">
          <div
            dir="ltr"
            className="hidden sm:flex items-center gap-3 px-4 py-1 bg-[#10151b]/82 border border-[#2c3742] text-[11px] font-tactical tracking-wider"
          >
            <span className="text-[#94a3b8]">
              {COMPASS_LABELS.reduce((prev, curr) =>
                Math.abs(((curr.deg - compassHeading + 540) % 360) - 180) <
                Math.abs(((prev.deg - compassHeading + 540) % 360) - 180)
                  ? curr
                  : prev
              ).label}
            </span>
            <span className="text-[#f5a623] font-bold text-xs">
              {String(compassHeading).padStart(3, '0')}°
            </span>
          </div>

          <div className="flex items-center gap-2">
            <div className="tac-clip-sm flex items-center gap-1.5 bg-[#10151b]/90 border border-[#f5a623]/55 px-3 py-1">
              <Users className="w-3.5 h-3.5 text-[#f5a623]" />
              <span className="text-[11px] text-[#cbd5e1] font-bold">الأحياء</span>
              <span className="font-tactical font-bold text-base text-[#f4efe4]">
                {hud.aliveCount}
              </span>
            </div>
            <div className="tac-clip-sm flex items-center gap-1.5 bg-[#10151b]/90 border border-[#ef4444]/55 px-3 py-1">
              <Skull className="w-3.5 h-3.5 text-[#ef4444]" />
              <span className="text-[11px] text-[#cbd5e1] font-bold">القتلى</span>
              <span className="font-tactical font-bold text-base text-[#f4efe4]">
                {hud.kills}
              </span>
            </div>
            {hud.onlineRoomCode && (
              <div className="hidden md:flex items-center gap-1.5 bg-[#10151b]/90 border border-[#38bdf8]/55 px-2.5 py-1 text-[11px] font-tactical text-[#7dd3fc]">
                غرفة {hud.onlineRoomCode}
              </div>
            )}
          </div>
        </div>

        {/* Top-Left (in RTL): Audio + Pause + Killfeed */}
        <div className="flex flex-col items-end gap-2">
          <div className="flex items-center gap-1.5 pointer-events-auto">
            <button
              data-ui-interactive="true"
              onClick={onToggleMute}
              title={muted ? 'تشغيل الصوت' : 'كتم الصوت'}
              className="w-9 h-9 flex items-center justify-center bg-[#10151b]/88 border border-[#2c3742] hover:border-[#f5a623] text-[#f4efe4] cursor-pointer"
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
            <button
              data-ui-interactive="true"
              onClick={() => {
                gameAudio.unlock();
                const evt = new KeyboardEvent('keydown', { code: 'Escape' });
                window.dispatchEvent(evt);
              }}
              title="إيقاف مؤقت"
              className="w-9 h-9 flex items-center justify-center bg-[#10151b]/88 border border-[#2c3742] hover:border-[#f5a623] text-[#f4efe4] cursor-pointer"
            >
              <Pause className="w-4 h-4" />
            </button>
          </div>

          <div className="flex flex-col gap-1 items-end max-w-[240px]">
            {hud.killFeed.map((kf) => (
              <div
                key={kf.id}
                className={`px-2 py-0.5 text-[11px] font-bold border-r-2 ${
                  kf.isPlayerInvolved
                    ? 'bg-[#2a1d12]/90 border-[#f5a623] text-[#ffd166]'
                    : 'bg-[#10151b]/82 border-[#64748b] text-[#e2e8f0]'
                }`}
              >
                <span>{kf.killer}</span>
                <span className="mx-1.5 text-[#94a3b8] font-tactical">[{kf.weapon}]</span>
                <span className="text-[#fca5a5]">{kf.victim}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Loot pickup prompt / Progress bars above bottom HUD */}
      <div className="fixed bottom-28 left-1/2 -translate-x-1/2 flex flex-col items-center gap-2">
        {hud.promptText && (
          <div className="tac-clip-sm bg-[#10151b]/92 border border-[#f5a623] px-4 py-1 text-xs font-extrabold text-[#ffd166]">
            {hud.promptText}
          </div>
        )}
        {hud.reloading && (
          <div className="w-44 bg-[#10151b]/90 border border-[#2c3742] p-1.5">
            <div className="flex justify-between text-[10px] font-bold text-[#ffd166] mb-1">
              <span>إعادة التلقيم...</span>
              <span className="font-tactical">{Math.round(hud.reloadProgress * 100)}%</span>
            </div>
            <div className="h-1.5 bg-[#1f2933] overflow-hidden">
              <div
                className="h-full bg-[#f5a623]"
                style={{ width: `${hud.reloadProgress * 100}%` }}
              />
            </div>
          </div>
        )}
        {hud.healing && (
          <div className="w-44 bg-[#10151b]/90 border border-[#22c55e]/60 p-1.5">
            <div className="flex justify-between text-[10px] font-bold text-[#4ade80] mb-1">
              <span>استخدام حقيبة الإسعاف...</span>
              <span className="font-tactical">{Math.round(hud.healProgress * 100)}%</span>
            </div>
            <div className="h-1.5 bg-[#1f2933] overflow-hidden">
              <div
                className="h-full bg-[#22c55e]"
                style={{ width: `${hud.healProgress * 100}%` }}
              />
            </div>
          </div>
        )}
      </div>

      {/* Bottom-Center Compact Status Cluster (HP / Armor / Weapon Slots / Ammo) */}
      <div className="fixed bottom-3 left-1/2 -translate-x-1/2 flex flex-col items-center gap-1.5 w-[min(94vw,460px)]">
        {/* Weapon Slots + Medkit */}
        <div className="flex items-center gap-1.5 pointer-events-auto">
          <button
            data-ui-interactive="true"
            onClick={() => onSwitchSlot(1)}
            className={`tac-clip-sm px-3 py-1 text-xs font-tactical font-bold border cursor-pointer ${
              hud.activeSlot === 1
                ? 'bg-[#f5a623]/22 border-[#f5a623] text-[#ffd166]'
                : 'bg-[#10151b]/88 border-[#2c3742] text-[#cbd5e1]'
            }`}
          >
            1 · {WEAPONS[hud.slot1Weapon].name}
          </button>
          <button
            data-ui-interactive="true"
            onClick={() => onSwitchSlot(2)}
            className={`tac-clip-sm px-3 py-1 text-xs font-tactical font-bold border cursor-pointer ${
              hud.activeSlot === 2
                ? 'bg-[#f5a623]/22 border-[#f5a623] text-[#ffd166]'
                : 'bg-[#10151b]/88 border-[#2c3742] text-[#cbd5e1]'
            }`}
          >
            2 · {WEAPONS[hud.slot2Weapon].name}
          </button>
          <button
            data-ui-interactive="true"
            onClick={onHeal}
            className="tac-clip-sm flex items-center gap-1 px-2.5 py-1 text-xs font-bold bg-[#10151b]/88 border border-[#22c55e]/55 text-[#86efac] cursor-pointer hover:bg-[#143020]"
          >
            <Heart className="w-3.5 h-3.5" />
            <span className="font-tactical">{hud.medkits}</span>
          </button>
        </div>

        {/* HP / Armor + Ammo Card */}
        <div className="w-full tac-clip-sm bg-[#10151b]/90 border border-[#2c3742] px-3.5 py-2 flex items-center gap-3">
          <div className="flex-1 flex flex-col gap-1">
            {/* Armor bar */}
            <div className="flex items-center gap-1.5">
              <Shield className="w-3.5 h-3.5 text-[#38bdf8] shrink-0" />
              <div className="flex-1 h-1.5 bg-[#1f2933]">
                <div
                  className="h-full bg-[#38bdf8] transition-[width] duration-100"
                  style={{ width: `${armorPct}%` }}
                />
              </div>
              <span className="font-tactical text-[11px] font-bold text-[#7dd3fc] w-7 text-left">
                {hud.armor}
              </span>
            </div>
            {/* Health bar */}
            <div className="flex items-center gap-1.5">
              <Heart className="w-3.5 h-3.5 text-[#ef4444] shrink-0" />
              <div className="flex-1 h-2.5 bg-[#1f2933]">
                <div
                  className="h-full transition-[width] duration-100"
                  style={{
                    width: `${hpPct}%`,
                    backgroundColor: hpPct > 55 ? '#f4efe4' : hpPct > 28 ? '#f5a623' : '#ef4444',
                  }}
                />
              </div>
              <span className="font-tactical text-xs font-bold text-[#f4efe4] w-7 text-left">
                {hud.hp}
              </span>
            </div>
          </div>

          <div className="h-8 w-[1px] bg-[#2c3742]" />

          {/* Ammo readout */}
          <div className="flex flex-col items-end min-w-[78px]" dir="ltr">
            <span className="text-[10px] font-tactical tracking-wider text-[#f5a623]">
              {activeWeapon.name}
            </span>
            <div className="font-tactical leading-none">
              <span className="text-xl font-bold text-[#f4efe4]">{hud.ammo}</span>
              <span className="text-xs text-[#94a3b8]"> / {hud.reserve}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Subtle Pointer Lock Hint when mouse unlocked on desktop */}
      {!isTouch && !hud.pointerLocked && !hud.paused && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 bg-[#10151b]/88 border border-[#f5a623]/45 px-3 py-1 text-[11px] text-[#ffd166] font-bold">
          انقر داخل الشاشة للتحكم بالماوس والتصويب · WASD حركة · Shift ركض · C انحناء · كليك يمين منظار · R تلقيم
        </div>
      )}

      {/* Touch Controls for Mobile / Tablet */}
      {isTouch && !hud.paused && (
        <div className="fixed inset-x-3 bottom-24 flex items-end justify-between pointer-events-none">
          <div className="grid grid-cols-3 gap-1.5 pointer-events-auto">
            <div />
            <button
              data-ui-interactive="true"
              onTouchStart={() => onTouchMove(0, -1)}
              onTouchEnd={() => onTouchMove(0, 0)}
              className="w-12 h-12 rounded-sm bg-[#10151b]/75 border border-[#f5a623]/45 text-white font-bold"
            >
              ▲
            </button>
            <div />
            <button
              data-ui-interactive="true"
              onTouchStart={() => onTouchMove(-1, 0)}
              onTouchEnd={() => onTouchMove(0, 0)}
              className="w-12 h-12 rounded-sm bg-[#10151b]/75 border border-[#f5a623]/45 text-white font-bold"
            >
              ◀
            </button>
            <button
              data-ui-interactive="true"
              onTouchStart={() => onTouchMove(0, 1)}
              onTouchEnd={() => onTouchMove(0, 0)}
              className="w-12 h-12 rounded-sm bg-[#10151b]/75 border border-[#f5a623]/45 text-white font-bold"
            >
              ▼
            </button>
            <button
              data-ui-interactive="true"
              onTouchStart={() => onTouchMove(1, 0)}
              onTouchEnd={() => onTouchMove(0, 0)}
              className="w-12 h-12 rounded-sm bg-[#10151b]/75 border border-[#f5a623]/45 text-white font-bold"
            >
              ▶
            </button>
          </div>

          <div
            className="flex flex-col items-end gap-2 pointer-events-auto"
            onTouchMove={(e) => {
              const t = e.touches[0];
              if (t) onTouchLook(1.2, 0);
            }}
          >
            <div className="flex gap-2">
              <button
                data-ui-interactive="true"
                onClick={onToggleAds}
                className="w-12 h-12 rounded-full bg-[#10151b]/82 border border-[#38bdf8]/65 flex items-center justify-center text-[#7dd3fc]"
              >
                <Crosshair className="w-5 h-5" />
              </button>
              <button
                data-ui-interactive="true"
                onClick={onJump}
                className="w-12 h-12 rounded-full bg-[#10151b]/82 border border-[#cbd5e1]/50 text-[11px] font-bold"
              >
                قفز
              </button>
            </div>
            <div className="flex gap-2">
              <button
                data-ui-interactive="true"
                onClick={onReload}
                className="w-12 h-12 rounded-full bg-[#10151b]/82 border border-[#cbd5e1]/50 text-[11px] font-bold"
              >
                تلقيم
              </button>
              <button
                data-ui-interactive="true"
                onClick={onToggleCrouch}
                className="w-12 h-12 rounded-full bg-[#10151b]/82 border border-[#cbd5e1]/50 text-[11px] font-bold"
              >
                انحناء
              </button>
              <button
                data-ui-interactive="true"
                onTouchStart={() => onFireHeld(true)}
                onTouchEnd={() => onFireHeld(false)}
                className="w-16 h-16 rounded-full bg-[#f5a623]/90 border-2 border-[#ffd166] text-[#0d1115] font-black text-sm"
              >
                إطلاق
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Pause Modal */}
      {hud.paused && (
        <div className="fixed inset-0 bg-black/72 flex items-center justify-center p-4 pointer-events-auto z-40">
          <div className="tac-clip w-full max-w-sm bg-[#121820] border border-[#f5a623]/70 p-6 shadow-2xl">
            <h2 className="text-2xl font-black text-[#f5a623] text-center mb-1">
              إيقاف مؤقت
            </h2>
            <p className="text-xs text-[#94a3b8] text-center mb-5">
              الأحياء: {hud.aliveCount} · القتلى: {hud.kills} · الضرر: {hud.damage}
            </p>
            <div className="flex flex-col gap-2.5">
              <button
                data-ui-interactive="true"
                onClick={onResume}
                className="tac-clip-sm flex items-center justify-center gap-2 py-2.5 bg-[#f5a623] hover:bg-[#ffd166] text-[#0d1115] font-extrabold text-sm cursor-pointer"
              >
                <Play className="w-4 h-4" /> متابعة المعركة
              </button>
              <button
                data-ui-interactive="true"
                onClick={onRestart}
                className="tac-clip-sm flex items-center justify-center gap-2 py-2.5 bg-[#1d2630] hover:bg-[#273340] border border-[#3a4958] text-[#f4efe4] font-bold text-sm cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" /> إعادة المباراة
              </button>
              <button
                data-ui-interactive="true"
                onClick={onLeaveToLobby}
                className="tac-clip-sm flex items-center justify-center gap-2 py-2.5 bg-[#2a1818] hover:bg-[#3a2020] border border-[#7f1d1d] text-[#fca5a5] font-bold text-sm cursor-pointer"
              >
                <LogOut className="w-4 h-4" /> العودة إلى اللوبي
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
