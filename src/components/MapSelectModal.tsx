import { Check, Compass, Layers, Sparkles, X } from 'lucide-react';
import { MAP_LIST } from '../game/config';
import type { MapId } from '../game/types';

interface MapSelectModalProps {
  selectedMapId: MapId;
  onSelectMap: (mapId: MapId) => void;
  onOpenWow: () => void;
  onClose: () => void;
}

export function MapSelectModal({
  selectedMapId,
  onSelectMap,
  onOpenWow,
  onClose,
}: MapSelectModalProps) {
  return (
    <div
      data-ui-interactive="true"
      className="fixed inset-0 z-50 bg-black/78 flex items-center justify-center p-3"
    >
      <div className="tac-clip w-full max-w-4xl max-h-[92vh] flex flex-col bg-[#10161d] border border-[#f5a623]/70 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-2.5 bg-[#0b1015] border-b border-[#2c3742] shrink-0">
          <div className="flex items-center gap-2">
            <Compass className="w-5 h-5 text-[#f5a623]" />
            <div>
              <h2 className="font-black text-base text-[#f4efe4]">اختيار خريطة المعركة</h2>
              <p className="text-[11px] text-[#94a3b8]">
                تتغير بيئة اللوبي ثلاثية الأبعاد فوراً حسب الخريطة المختارة
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenWow();
              }}
              className="tac-clip-sm flex items-center gap-1.5 px-3 py-1.5 bg-[#1b2d3b] hover:bg-[#233b4d] border border-[#38bdf8]/70 text-xs font-extrabold text-[#7dd3fc] cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" /> خرائط WOW (صنع اللاعبين)
            </button>
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 flex items-center justify-center bg-[#1c242d] hover:bg-[#2a3542] text-[#cbd5e1] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Landscape Map Cards Grid */}
        <div className="p-4 overflow-y-auto grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {MAP_LIST.map((m) => {
            const active = m.id === selectedMapId;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  onSelectMap(m.id);
                  onClose();
                }}
                className={`tac-clip-sm group relative flex flex-col text-right border-2 overflow-hidden cursor-pointer transition-colors ${
                  active
                    ? 'border-[#f5a623] bg-[#1b222a]'
                    : 'border-[#2b3744] bg-[#141b22] hover:border-[#64748b]'
                }`}
              >
                {/* Atmospheric Terrain Preview Swatch */}
                <div
                  className="h-24 w-full relative overflow-hidden"
                  style={{
                    background: `linear-gradient(180deg, #${m.skyTop.toString(16).padStart(6, '0')} 0%, #${m.skyHorizon.toString(16).padStart(6, '0')} 46%, ${m.terrainBase} 47%, #${m.groundHigh.toString(16).padStart(6, '0')} 100%)`,
                  }}
                >
                  {/* Stylized terrain silhouette ridge */}
                  <svg
                    viewBox="0 0 120 40"
                    className="absolute bottom-0 inset-x-0 w-full h-10 opacity-75"
                    preserveAspectRatio="none"
                  >
                    <path
                      d="M0,40 L0,22 L22,14 L44,24 L68,10 L92,20 L120,12 L120,40 Z"
                      fill={`#${m.groundHigh.toString(16).padStart(6, '0')}`}
                    />
                    <path
                      d="M0,40 L0,28 L35,20 L62,28 L88,18 L120,26 L120,40 Z"
                      fill={m.terrainBase}
                    />
                  </svg>

                  {/* Top badge */}
                  <span
                    className="absolute top-1.5 right-1.5 px-1.5 py-0.5 text-[10px] font-tactical font-bold bg-[#0c1117]/88 border text-[#f4efe4]"
                    style={{ borderColor: m.accentHex }}
                  >
                    {m.sizeLabel}
                  </span>

                  {active && (
                    <span className="absolute top-1.5 left-1.5 w-6 h-6 flex items-center justify-center bg-[#f5a623] text-[#0d1115]">
                      <Check className="w-4 h-4 stroke-[3]" />
                    </span>
                  )}

                  <span
                    className="absolute bottom-1 right-1.5 font-tactical font-black text-xs tracking-widest text-white"
                    style={{ textShadow: '0 1px 4px rgba(0,0,0,0.9)' }}
                  >
                    {m.name}
                  </span>
                </div>

                {/* Details */}
                <div className="p-2.5 flex flex-col gap-1 flex-1 justify-between">
                  <div>
                    <div className="font-black text-sm text-[#f4efe4]">{m.arabicName}</div>
                    <div className="text-[10px] text-[#94a3b8] leading-snug mt-0.5">
                      {m.subtitle}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 pt-1.5 text-[10px] font-bold text-[#cbd5e1]">
                    <Layers className="w-3 h-3" style={{ color: m.accentHex }} />
                    <span>{m.playerLabel}</span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
