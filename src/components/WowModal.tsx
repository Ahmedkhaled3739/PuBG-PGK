import {
  Eraser,
  Hammer,
  Heart,
  Play,
  PlusCircle,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import {
  deleteWowMap,
  fetchWowMapByCode,
  fetchWowMaps,
  incrementWowMapStat,
  publishWowMap,
} from '../firebase';
import { MAPS, MAP_LIST } from '../game/config';
import type { MapId, PlayerProfile, WowMapRecord, WowObstacleItem } from '../game/types';

interface WowModalProps {
  profile: PlayerProfile;
  onPlayWowMap: (map: WowMapRecord) => void;
  onClose: () => void;
}

type BuildTool = 'building' | 'container' | 'tower' | 'sandbag' | 'wall' | 'eraser';

const TOOL_SPECS: Record<
  Exclude<BuildTool, 'eraser'>,
  { label: string; w: number; h: number; d: number; color: string }
> = {
  building: { label: 'مبنى', w: 10, h: 4.6, d: 8, color: '#d6cbb8' },
  container: { label: 'حاوية', w: 6.2, h: 2.9, d: 2.8, color: '#9c4338' },
  tower: { label: 'برج مراقبة', w: 4.2, h: 9.2, d: 4.2, color: '#f5a623' },
  sandbag: { label: 'متراس رملي', w: 5.0, h: 1.35, d: 1.2, color: '#b59d76' },
  wall: { label: 'جدار ساتر', w: 5.2, h: 2.1, d: 1.1, color: '#6c7a89' },
};

const ARENA_PRESET: WowObstacleItem[] = [
  { x: 0, z: 0, w: 10, h: 4.8, d: 8, kind: 'building' },
  { x: -18, z: -12, w: 6.2, h: 2.9, d: 2.8, kind: 'container' },
  { x: 18, z: -12, w: 6.2, h: 2.9, d: 2.8, kind: 'container' },
  { x: -18, z: 14, w: 6.2, h: 2.9, d: 2.8, kind: 'container' },
  { x: 18, z: 14, w: 6.2, h: 2.9, d: 2.8, kind: 'container' },
  { x: -30, z: 0, w: 4.2, h: 9.2, d: 4.2, kind: 'tower' },
  { x: 30, z: 0, w: 4.2, h: 9.2, d: 4.2, kind: 'tower' },
  { x: 0, z: -22, w: 5.0, h: 1.35, d: 1.2, kind: 'sandbag' },
  { x: 0, z: 22, w: 5.0, h: 1.35, d: 1.2, kind: 'sandbag' },
];

const WORLD_SPAN = 56; // -56..+56 world meters mapped onto studio canvas

export function WowModal({ profile, onPlayWowMap, onClose }: WowModalProps) {
  const [tab, setTab] = useState<'browse' | 'studio'>('browse');

  // Browse state
  const [maps, setMaps] = useState<WowMapRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchCode, setSearchCode] = useState('');
  const [browseMsg, setBrowseMsg] = useState<string | null>(null);
  const [likedIds, setLikedIds] = useState<Record<string, boolean>>({});

  // Studio Creator state
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [mapName, setMapName] = useState('ساحة المستودع');
  const [biome, setBiome] = useState<MapId>('erangel');
  const [maxPlayers, setMaxPlayers] = useState(12);
  const [tool, setTool] = useState<BuildTool>('container');
  const [obstacles, setObstacles] = useState<WowObstacleItem[]>(ARENA_PRESET);
  const [publishing, setPublishing] = useState(false);
  const [studioStatus, setStudioStatus] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const loadMaps = async () => {
    if (profile.isGuest) {
      setMaps([]);
      setBrowseMsg('سجّل الدخول بحساب Google لتصفح خرائط اللاعبين المنشورة في WOW.');
      return;
    }
    setLoading(true);
    setBrowseMsg(null);
    try {
      const list = await fetchWowMaps();
      setMaps(list);
    } catch {
      setBrowseMsg('تعذر تحميل خرائط WOW الآن. يمكنك تجربة استوديو البناء محلياً.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (tab === 'browse') void loadMaps();
  }, [tab]);

  // Draw interactive top-down WOW Map Studio grid
  useEffect(() => {
    if (tab !== 'studio') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    const half = w / 2;
    const scale = (w * 0.48) / WORLD_SPAN;
    const theme = MAPS[biome];

    // Biome background
    ctx.fillStyle = theme.terrainBase;
    ctx.fillRect(0, 0, w, h);

    // Subtle tactical grid
    ctx.strokeStyle = 'rgba(255,255,255,0.14)';
    ctx.lineWidth = 1;
    for (let g = -WORLD_SPAN; g <= WORLD_SPAN; g += 14) {
      const px = half + g * scale;
      ctx.beginPath();
      ctx.moveTo(px, 0);
      ctx.lineTo(px, h);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, px);
      ctx.lineTo(w, px);
      ctx.stroke();
    }

    // Center cross axes
    ctx.strokeStyle = 'rgba(245,166,35,0.42)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(half, 0);
    ctx.lineTo(half, h);
    ctx.moveTo(0, half);
    ctx.lineTo(w, half);
    ctx.stroke();

    // Draw placed obstacles
    for (const o of obstacles) {
      const spec = TOOL_SPECS[o.kind];
      const rx = half + o.x * scale - (o.w * scale) / 2;
      const rz = half + o.z * scale - (o.d * scale) / 2;
      ctx.fillStyle = spec.color;
      ctx.fillRect(rx, rz, Math.max(4, o.w * scale), Math.max(4, o.d * scale));
      ctx.strokeStyle = '#0d1115';
      ctx.lineWidth = 1;
      ctx.strokeRect(rx, rz, Math.max(4, o.w * scale), Math.max(4, o.d * scale));
    }

    // Safe perimeter ring
    ctx.strokeStyle = theme.accentHex;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.arc(half, half, WORLD_SPAN * 0.9 * scale, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }, [tab, biome, obstacles]);

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const cx = ((e.clientX - rect.left) / rect.width) * canvas.width;
    const cy = ((e.clientY - rect.top) / rect.height) * canvas.height;
    const half = canvas.width / 2;
    const scale = (canvas.width * 0.48) / WORLD_SPAN;
    const wx = Math.round(((cx - half) / scale) / 2) * 2;
    const wz = Math.round(((cy - half) / scale) / 2) * 2;

    if (tool === 'eraser') {
      const idx = obstacles.findIndex(
        (o) => Math.abs(o.x - wx) <= o.w * 0.65 + 2 && Math.abs(o.z - wz) <= o.d * 0.65 + 2
      );
      if (idx >= 0) {
        setObstacles((prev) => prev.filter((_, i) => i !== idx));
      }
      return;
    }

    if (obstacles.length >= 60) {
      setStudioStatus({ type: 'err', text: 'الحد الأقصى 60 قطعة داخل خريطة WOW الواحدة.' });
      return;
    }

    const spec = TOOL_SPECS[tool];
    setObstacles((prev) => [
      ...prev,
      { x: wx, z: wz, w: spec.w, h: spec.h, d: spec.d, kind: tool },
    ]);
    setStudioStatus(null);
  };

  const handleSearchCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchCode.trim()) {
      void loadMaps();
      return;
    }
    setLoading(true);
    setBrowseMsg(null);
    try {
      const found = await fetchWowMapByCode(searchCode);
      if (found) {
        setMaps([found]);
      } else {
        setMaps([]);
        setBrowseMsg('لم يتم العثور على خريطة بهذا الكود.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handlePlayMap = (m: WowMapRecord) => {
    void incrementWowMapStat(m.id, 'plays');
    onPlayWowMap(m);
    onClose();
  };

  const handleLikeMap = async (m: WowMapRecord) => {
    if (likedIds[m.id] || profile.isGuest) return;
    setLikedIds((prev) => ({ ...prev, [m.id]: true }));
    setMaps((prev) =>
      prev.map((item) => (item.id === m.id ? { ...item, likes: item.likes + 1 } : item))
    );
    await incrementWowMapStat(m.id, 'likes');
  };

  const handleDeleteMap = async (m: WowMapRecord) => {
    try {
      await deleteWowMap(m.id);
      setMaps((prev) => prev.filter((item) => item.id !== m.id));
    } catch {
      setBrowseMsg('تعذر حذف الخريطة.');
    }
  };

  const handlePublish = async () => {
    if (obstacles.length < 3) {
      setStudioStatus({ type: 'err', text: 'أضف 3 عناصر على الأقل داخل الساحة قبل النشر.' });
      return;
    }
    setPublishing(true);
    setStudioStatus(null);
    try {
      const created = await publishWowMap(profile, {
        name: mapName,
        biome,
        maxPlayers,
        obstacles,
      });
      setStudioStatus({
        type: 'ok',
        text: `تم نشر خريطتك "${created.name}" بنجاح! كود المشاركة: ${created.code}`,
      });
    } catch (err) {
      setStudioStatus({
        type: 'err',
        text: err instanceof Error ? err.message : 'تعذر نشر الخريطة.',
      });
    } finally {
      setPublishing(false);
    }
  };

  const handleTestLocal = () => {
    const localMap: WowMapRecord = {
      id: `local_wow_${Date.now()}`,
      code: 'TEST',
      name: mapName.trim() || 'خريطتي التجريبية',
      biome,
      creatorUid: profile.uid,
      creatorName: profile.callsign,
      maxPlayers,
      plays: 0,
      likes: 0,
      obstacles,
      isPublic: false,
    };
    onPlayWowMap(localMap);
    onClose();
  };

  return (
    <div
      data-ui-interactive="true"
      className="fixed inset-0 z-50 bg-black/78 flex items-center justify-center p-3"
    >
      <div className="tac-clip w-full max-w-4xl max-h-[92vh] flex flex-col bg-[#10161d] border border-[#38bdf8]/70 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-2.5 bg-[#0b1015] border-b border-[#2c3742] shrink-0">
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-[#38bdf8]" />
            <div>
              <h2 className="font-black text-base text-[#f4efe4]">قسم WOW — خرائط اللاعبين</h2>
              <p className="text-[11px] text-[#94a3b8]">
                العب خرائط صممها لاعبون آخرون أو صمّم خريطتك الخاصة وانشرها بكود حقيقي
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center bg-[#1c242d] hover:bg-[#2a3542] text-[#cbd5e1] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-[#2c3742] shrink-0">
          <button
            type="button"
            onClick={() => setTab('browse')}
            className={`flex-1 py-2 text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer ${
              tab === 'browse'
                ? 'bg-[#38bdf8]/15 text-[#7dd3fc] border-b-2 border-[#38bdf8]'
                : 'text-[#94a3b8] hover:text-[#f4efe4]'
            }`}
          >
            <Search className="w-3.5 h-3.5" /> تصفح خرائط اللاعبين
          </button>
          <button
            type="button"
            onClick={() => setTab('studio')}
            className={`flex-1 py-2 text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer ${
              tab === 'studio'
                ? 'bg-[#f5a623]/15 text-[#ffd166] border-b-2 border-[#f5a623]'
                : 'text-[#94a3b8] hover:text-[#f4efe4]'
            }`}
          >
            <Hammer className="w-3.5 h-3.5" /> استوديو إنشاء خريطة
          </button>
        </div>

        {/* Body */}
        {tab === 'browse' ? (
          <div className="p-4 flex flex-col gap-3 overflow-y-auto flex-1">
            <form onSubmit={handleSearchCode} className="flex gap-2">
              <input
                type="text"
                value={searchCode}
                onChange={(e) => setSearchCode(e.target.value.toUpperCase())}
                placeholder="ابحث بكود الخريطة (مثال: K7P4M2)..."
                maxLength={10}
                className="flex-1 px-3 py-2 bg-[#0b1015] border border-[#2c3742] focus:border-[#38bdf8] outline-none text-xs font-tactical text-[#f4efe4]"
              />
              <button
                type="submit"
                className="tac-clip-sm px-4 py-2 bg-[#38bdf8] hover:bg-[#7dd3fc] text-[#0d1115] font-black text-xs cursor-pointer"
              >
                بحث
              </button>
              <button
                type="button"
                onClick={() => {
                  setSearchCode('');
                  void loadMaps();
                }}
                className="px-3 py-2 bg-[#1a2430] border border-[#324152] text-xs font-bold text-[#cbd5e1] cursor-pointer"
              >
                تحديث
              </button>
            </form>

            {browseMsg && (
              <div className="px-3 py-2 text-xs bg-[#17212b] border border-[#38bdf8]/45 text-[#7dd3fc]">
                {browseMsg}
              </div>
            )}

            {loading ? (
              <div className="py-10 text-center text-xs text-[#94a3b8]">جاري جلب الخرائط...</div>
            ) : maps.length === 0 ? (
              <div className="py-10 flex flex-col items-center gap-3 text-center">
                <p className="text-xs text-[#94a3b8]">
                  لا توجد خرائط منشورة حالياً. كن أول من يبني خريطة WOW وينشرها!
                </p>
                <button
                  type="button"
                  onClick={() => setTab('studio')}
                  className="tac-clip-sm flex items-center gap-1.5 px-4 py-2 bg-[#f5a623] text-[#0d1115] font-black text-xs cursor-pointer"
                >
                  <PlusCircle className="w-4 h-4" /> ابدأ إنشاء خريطة
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {maps.map((m) => {
                  const biomeSpec = MAPS[m.biome] ?? MAPS.erangel;
                  const canDelete = profile.isAdmin || m.creatorUid === profile.uid;
                  return (
                    <div
                      key={m.id}
                      className="tac-clip-sm bg-[#151d26] border border-[#2c3742] p-3 flex flex-col justify-between gap-2.5"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <div className="font-black text-sm text-[#f4efe4] truncate">{m.name}</div>
                          <span className="px-1.5 py-0.5 text-[10px] font-tactical font-bold bg-[#0c1117] border border-[#38bdf8]/55 text-[#7dd3fc] shrink-0">
                            #{m.code}
                          </span>
                        </div>
                        <div className="text-[11px] text-[#94a3b8] mt-0.5">
                          بواسطة: {m.creatorName} · {biomeSpec.arabicName}
                        </div>
                        <div className="flex items-center gap-3 mt-1.5 text-[10px] font-tactical text-[#cbd5e1]">
                          <span>{m.obstacles.length} عنصر</span>
                          <span>{m.plays} لعب</span>
                          <span>{m.likes} إعجاب</span>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handlePlayMap(m)}
                          className="tac-clip-sm flex-1 flex items-center justify-center gap-1 py-1.5 bg-[#f5a623] hover:bg-[#ffd166] text-[#0d1115] font-black text-xs cursor-pointer"
                        >
                          <Play className="w-3.5 h-3.5 fill-current" /> لعب الآن
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleLikeMap(m)}
                          className={`px-2 py-1.5 border cursor-pointer ${
                            likedIds[m.id]
                              ? 'bg-[#3b1c24] border-[#f43f5e] text-[#fda4af]'
                              : 'bg-[#0b1015] border-[#2c3742] text-[#cbd5e1]'
                          }`}
                          title="إعجاب"
                        >
                          <Heart className="w-3.5 h-3.5" />
                        </button>
                        {canDelete && (
                          <button
                            type="button"
                            onClick={() => void handleDeleteMap(m)}
                            className="px-2 py-1.5 bg-[#261414] border border-[#7f1d1d] text-[#fca5a5] cursor-pointer"
                            title="حذف الخريطة"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ) : (
          <div className="p-3.5 overflow-y-auto flex-1 grid grid-cols-1 md:grid-cols-[1fr_290px] gap-3">
            {/* Interactive Grid Canvas */}
            <div className="flex flex-col items-center gap-2">
              <div className="w-full flex items-center justify-between text-[11px] text-[#94a3b8]">
                <span>انقر على الخريطة لوضع أو مسح العنصر ({obstacles.length}/60)</span>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => setObstacles(ARENA_PRESET)}
                    className="px-2 py-0.5 bg-[#1a2430] border border-[#324152] text-[#cbd5e1] cursor-pointer"
                  >
                    نموذج جاهز
                  </button>
                  <button
                    type="button"
                    onClick={() => setObstacles([])}
                    className="px-2 py-0.5 bg-[#2a1616] border border-[#7f1d1d] text-[#fca5a5] cursor-pointer"
                  >
                    مسح الكل
                  </button>
                </div>
              </div>
              <canvas
                ref={canvasRef}
                width={380}
                height={260}
                onClick={handleCanvasClick}
                className="w-full max-w-[460px] h-auto border-2 border-[#f5a623]/60 cursor-crosshair bg-[#0b1015]"
              />
            </div>

            {/* Studio Controls */}
            <div className="flex flex-col gap-2.5">
              <div>
                <label className="block text-[11px] font-bold text-[#cbd5e1] mb-1">اسم الخريطة</label>
                <input
                  type="text"
                  value={mapName}
                  onChange={(e) => setMapName(e.target.value)}
                  maxLength={36}
                  className="w-full px-2.5 py-1.5 bg-[#0b1015] border border-[#2c3742] focus:border-[#f5a623] outline-none text-xs font-bold text-[#f4efe4]"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-bold text-[#cbd5e1] mb-1">البيئة</label>
                  <select
                    value={biome}
                    onChange={(e) => setBiome(e.target.value as MapId)}
                    className="w-full px-2 py-1.5 bg-[#0b1015] border border-[#2c3742] text-xs text-[#f4efe4]"
                  >
                    {MAP_LIST.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.arabicName}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-[#cbd5e1] mb-1">عدد المقاتلين</label>
                  <select
                    value={maxPlayers}
                    onChange={(e) => setMaxPlayers(Number(e.target.value))}
                    className="w-full px-2 py-1.5 bg-[#0b1015] border border-[#2c3742] text-xs font-tactical text-[#f4efe4]"
                  >
                    <option value={8}>8</option>
                    <option value={12}>12</option>
                    <option value={16}>16</option>
                    <option value={20}>20</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-[#cbd5e1] mb-1">أداة البناء</label>
                <div className="grid grid-cols-3 gap-1.5">
                  {(Object.keys(TOOL_SPECS) as Array<Exclude<BuildTool, 'eraser'>>).map((k) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => setTool(k)}
                      className={`px-1.5 py-1.5 text-[10px] font-bold border cursor-pointer flex items-center justify-center gap-1 ${
                        tool === k
                          ? 'bg-[#f5a623]/20 border-[#f5a623] text-[#ffd166]'
                          : 'bg-[#0b1015] border-[#2c3742] text-[#cbd5e1]'
                      }`}
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-xs shrink-0"
                        style={{ backgroundColor: TOOL_SPECS[k].color }}
                      />
                      <span>{TOOL_SPECS[k].label}</span>
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => setTool('eraser')}
                    className={`px-1.5 py-1.5 text-[10px] font-bold border cursor-pointer flex items-center justify-center gap-1 ${
                      tool === 'eraser'
                        ? 'bg-[#3b1c24] border-[#ef4444] text-[#fca5a5]'
                        : 'bg-[#0b1015] border-[#2c3742] text-[#cbd5e1]'
                    }`}
                  >
                    <Eraser className="w-3 h-3" /> ممحاة
                  </button>
                </div>
              </div>

              {studioStatus && (
                <div
                  className={`text-[11px] px-2.5 py-1.5 border ${
                    studioStatus.type === 'ok'
                      ? 'bg-[#122b1e] border-[#22c55e]/60 text-[#86efac]'
                      : 'bg-[#2a1616] border-[#ef4444]/60 text-[#fca5a5]'
                  }`}
                >
                  {studioStatus.text}
                </div>
              )}

              <div className="flex gap-2 mt-auto">
                <button
                  type="button"
                  onClick={handleTestLocal}
                  className="tac-clip-sm flex-1 py-2 bg-[#1c2a36] hover:bg-[#253746] border border-[#38bdf8]/60 text-[#7dd3fc] font-bold text-xs cursor-pointer"
                >
                  تجربة فورية
                </button>
                <button
                  type="button"
                  disabled={publishing}
                  onClick={() => void handlePublish()}
                  className="tac-clip-sm flex-1 py-2 bg-[#f5a623] hover:bg-[#ffd166] disabled:opacity-50 text-[#0d1115] font-black text-xs cursor-pointer"
                >
                  {publishing ? 'جاري النشر...' : 'نشر بكود'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
