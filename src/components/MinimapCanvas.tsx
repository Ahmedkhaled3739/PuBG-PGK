import { useEffect, useRef } from 'react';
import { MAPS, WORLD_LAYOUT, type WorldLayout } from '../game/config';
import type { HudSnapshot } from '../game/types';

export function MinimapCanvas({
  hud,
  layout,
}: {
  hud: HudSnapshot;
  layout?: WorldLayout;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const theme = MAPS[hud.mapId] ?? MAPS.erangel;
    const mapRadius = theme.worldRadius;
    const obstacles = layout?.obstacles ?? WORLD_LAYOUT.obstacles;

    const size = canvas.width;
    const half = size / 2;
    const scale = (size * 0.46) / mapRadius;

    ctx.clearRect(0, 0, size, size);

    // Background (ocean or surrounding desert canyon)
    ctx.fillStyle = theme.hasOcean ? `#${theme.waterColor.toString(16).padStart(6, '0')}` : '#6e5234';
    ctx.fillRect(0, 0, size, size);

    // Island / playable landmass disc
    ctx.fillStyle = theme.terrainBase;
    ctx.beginPath();
    ctx.arc(half, half, mapRadius * 0.94 * scale, 0, Math.PI * 2);
    ctx.fill();

    // Inner compound tint
    ctx.fillStyle = `#${theme.groundCompound.toString(16).padStart(6, '0')}`;
    ctx.beginPath();
    ctx.arc(half, half, 26 * scale, 0, Math.PI * 2);
    ctx.fill();

    // Cross asphalt roads for realistic PUBG map feel
    ctx.strokeStyle = 'rgba(42, 46, 52, 0.55)';
    ctx.lineWidth = Math.max(1.5, 4.5 * scale);
    ctx.beginPath();
    ctx.moveTo(half - mapRadius * 0.72 * scale, half);
    ctx.lineTo(half + mapRadius * 0.72 * scale, half);
    ctx.moveTo(half, half - mapRadius * 0.72 * scale);
    ctx.lineTo(half, half + mapRadius * 0.72 * scale);
    ctx.stroke();

    // Buildings, towers & containers
    for (const o of obstacles) {
      if (o.kind === 'sandbag' || o.kind === 'wall') continue;
      ctx.fillStyle =
        o.kind === 'building'
          ? '#e2d7c3'
          : o.kind === 'tower'
          ? '#f5a623'
          : '#5c6670';
      const rx = half + o.x * scale - (o.w * scale) / 2;
      const rz = half + o.z * scale - (o.d * scale) / 2;
      ctx.fillRect(rx, rz, Math.max(2, o.w * scale), Math.max(2, o.d * scale));
    }

    // Airdrops
    for (const l of hud.minimapLoot) {
      if (!l.isAirdrop) continue;
      const lx = half + l.x * scale;
      const lz = half + l.z * scale;
      ctx.fillStyle = '#ff5a36';
      ctx.fillRect(lx - 3, lz - 3, 6, 6);
    }

    // Next safe zone circle (white dashed)
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,0.82)';
    ctx.lineWidth = 1.2;
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.arc(
      half + hud.zone.targetCenterX * scale,
      half + hud.zone.targetCenterZ * scale,
      Math.max(2, hud.zone.targetRadius * scale),
      0,
      Math.PI * 2
    );
    ctx.stroke();
    ctx.restore();

    // Active storm zone circle (electric blue)
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(
      half + hud.zone.centerX * scale,
      half + hud.zone.centerZ * scale,
      Math.max(2, hud.zone.radius * scale),
      0,
      Math.PI * 2
    );
    ctx.stroke();

    // Entities
    for (const e of hud.minimapEntities) {
      const ex = half + e.x * scale;
      const ez = half + e.z * scale;
      if (e.isPlayer) {
        ctx.save();
        ctx.translate(ex, ez);
        ctx.rotate(-(e.yaw ?? 0) + Math.PI);
        ctx.fillStyle = '#ffd166';
        ctx.beginPath();
        ctx.moveTo(0, -6);
        ctx.lineTo(4.5, 5);
        ctx.lineTo(0, 2.5);
        ctx.lineTo(-4.5, 5);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      } else if (e.firing) {
        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.arc(ex, ez, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Crisp tactical frame
    ctx.strokeStyle = `${theme.accentHex}80`;
    ctx.lineWidth = 1;
    ctx.strokeRect(1, 1, size - 2, size - 2);
  }, [hud, layout]);

  return (
    <canvas
      ref={canvasRef}
      width={126}
      height={126}
      className="block rounded-sm border border-[#f5a623]/45 shadow-lg sm:w-[140px] sm:h-[140px]"
    />
  );
}
