import React, { useRef, useState } from 'react';
import { ArrowRight, Play, Power, Layers, Sparkles } from 'lucide-react';
import { TransitionType } from '../types/studio';

interface TransitionCenterProps {
  selectedTransition: TransitionType;
  onSelectTransition: (type: TransitionType) => void;
  durationMs: number;
  onChangeDurationMs: (ms: number) => void;
  fadeToBlackActive: boolean;
  onToggleFadeToBlack: () => void;
  onTakeCut: () => void;
  onAutoTransition: () => void;
  tBarValue: number; // 0..1
  onChangeTBar: (value: number) => void;
  transitionProgress: number; // 0..1 during auto
  isTransitioning: boolean;
  onOpenOverlayEffects: () => void;
  onOpenBannerModal: () => void;
}

const TRANSITION_BUTTONS: Array<{ type: TransitionType; label: string }> = [
  { type: 'CUT', label: 'Corte' },
  { type: 'FADE', label: 'Fade' },
  { type: 'WIPE', label: 'Barrido' },
  { type: 'SLIDE', label: 'Deslizar' },
  { type: 'ZOOM', label: 'Zoom' },
  { type: 'CROSS_ZOOM', label: 'Zoom+' },
  { type: 'STINGER', label: 'Cortinilla' },
];

export const TransitionCenter: React.FC<TransitionCenterProps> = ({
  selectedTransition,
  onSelectTransition,
  durationMs,
  onChangeDurationMs,
  fadeToBlackActive,
  onToggleFadeToBlack,
  onTakeCut,
  onAutoTransition,
  tBarValue,
  onChangeTBar,
  transitionProgress,
  isTransitioning,
  onOpenOverlayEffects,
  onOpenBannerModal,
}) => {
  const trackRef = useRef<HTMLDivElement>(null);
  const [draggingTBar, setDraggingTBar] = useState(false);

  const updateTBarFromClientY = (clientY: number) => {
    const el = trackRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    // 0% abajo -> 100% arriba (palanca de mezclador físico)
    const raw = (rect.bottom - clientY) / Math.max(1, rect.height);
    const clamped = Math.max(0, Math.min(1, Number(raw.toFixed(2))));
    onChangeTBar(clamped);
  };

  const activeProgress = isTransitioning ? transitionProgress : tBarValue;

  return (
    <div className="w-[168px] shrink-0 bg-[#15181E] border border-[#2C313C] rounded-xs flex flex-col justify-between p-1.5 gap-1.5 select-none">
      {/* Botones principales estilo vMix/OBS: CORTE + AUTO */}
      <div className="grid grid-cols-1 gap-1">
        <button
          type="button"
          onClick={onTakeCut}
          title="Enviar Vista Previa a Programa al instante (F1)"
          className="h-9 px-2 rounded-xs bg-[#2A303C] hover:bg-[#373F4F] active:bg-[#434D60] border border-[#454D5E] text-white text-xs font-extrabold tracking-wider flex items-center justify-center gap-1.5 transition-colors"
        >
          <span>CORTE</span>
          <ArrowRight className="w-3.5 h-3.5 text-[#F97316]" />
        </button>

        <button
          type="button"
          onClick={onAutoTransition}
          title="Ejecutar transición suave automática (F2)"
          className={`h-9 px-2 rounded-xs text-xs font-extrabold tracking-wider flex items-center justify-center gap-1.5 transition-colors border ${
            isTransitioning
              ? 'bg-[#EA580C] border-[#FDBA74] text-white'
              : 'bg-[#1D4ED8] hover:bg-[#2563EB] border-[#3B82F6]/70 text-white'
          }`}
        >
          <Play className="w-3.5 h-3.5 fill-current" />
          <span>AUTO</span>
        </button>
      </div>

      {/* Palanca Vertical T-Bar estilo mezclador de video profesional */}
      <div className="flex-1 min-h-[118px] bg-[#0D0F14] border border-[#282D38] rounded-xs p-1.5 flex items-center justify-center gap-2.5">
        {/* Escala izquierda */}
        <div className="h-full flex flex-col justify-between text-[9px] font-mono-tabular text-[#6B7280] py-1">
          <span>100</span>
          <span>75</span>
          <span>50</span>
          <span>25</span>
          <span>0</span>
        </div>

        {/* Riel vertical interactivo */}
        <div
          ref={trackRef}
          role="slider"
          aria-label="Palanca T-Bar de transición"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(activeProgress * 100)}
          tabIndex={0}
          onPointerDown={(e) => {
            setDraggingTBar(true);
            e.currentTarget.setPointerCapture(e.pointerId);
            updateTBarFromClientY(e.clientY);
          }}
          onPointerMove={(e) => {
            if (!draggingTBar) return;
            updateTBarFromClientY(e.clientY);
          }}
          onPointerUp={(e) => {
            if (draggingTBar) {
              setDraggingTBar(false);
              if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                e.currentTarget.releasePointerCapture(e.pointerId);
              }
            }
          }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowUp') {
              e.preventDefault();
              onChangeTBar(Math.min(1, Number((tBarValue + 0.05).toFixed(2))));
            } else if (e.key === 'ArrowDown') {
              e.preventDefault();
              onChangeTBar(Math.max(0, Number((tBarValue - 0.05).toFixed(2))));
            }
          }}
          title="Arrastra arriba o abajo como la palanca T-Bar de vMix"
          className="relative w-12 h-full flex items-center justify-center cursor-ns-resize touch-none"
        >
          {/* Ranura central */}
          <div className="w-2 h-[calc(100%-16px)] bg-[#060709] border border-[#272C36] rounded-xs relative overflow-hidden">
            <div
              className="absolute bottom-0 left-0 right-0 bg-[#EA580C]"
              style={{ height: `${Math.round(activeProgress * 100)}%` }}
            />
          </div>

          {/* Cabezal metálico T-Bar */}
          <div
            className={`absolute left-0 right-0 h-5 rounded-xs border shadow-md flex flex-col items-center justify-center gap-0.5 pointer-events-none ${
              draggingTBar
                ? 'bg-[#E5E7EB] border-white'
                : 'bg-gradient-to-b from-[#6B7280] via-[#4B5563] to-[#374151] border-[#9CA3AF]'
            }`}
            style={{
              bottom: `calc(${Math.round(activeProgress * 100)}% * 0.84)`,
            }}
          >
            <div className="w-7 h-px bg-black/50" />
            <div className="w-7 h-px bg-white/30" />
            <div className="w-7 h-px bg-black/50" />
          </div>
        </div>

        {/* Porcentaje */}
        <div className="w-7 text-center font-mono-tabular text-[10px] text-[#CBD5E1]">
          {Math.round(activeProgress * 100)}%
        </div>
      </div>

      {/* Selector compacto de transiciones + duración */}
      <div className="grid grid-cols-2 gap-1">
        {TRANSITION_BUTTONS.map((btn) => {
          const active = selectedTransition === btn.type;
          return (
            <button
              key={btn.type}
              type="button"
              onClick={() => onSelectTransition(btn.type)}
              className={`px-1.5 py-1 rounded-xs text-[10px] font-semibold text-center transition-colors border truncate ${
                active
                  ? 'bg-[#EA580C] border-[#F97316] text-white'
                  : 'bg-[#1D2129] border-[#2C313D] text-[#CBD5E1] hover:bg-[#272C36] hover:text-white'
              }`}
            >
              {btn.label}
            </button>
          );
        })}

        <div className="flex items-center justify-between bg-[#0E1015] border border-[#2C313D] rounded-xs px-1.5">
          <input
            type="number"
            min={50}
            max={5000}
            step={50}
            value={durationMs}
            onChange={(e) =>
              onChangeDurationMs(Math.max(50, Math.min(5000, Number(e.target.value) || 500)))
            }
            title="Duración de transición en milisegundos"
            className="w-10 bg-transparent text-[10px] font-mono-tabular text-white outline-none"
          />
          <span className="text-[9px] text-[#7D8596] font-mono-tabular">ms</span>
        </div>
      </div>

      {/* Botones de Overlay y Cintas estilo vMix */}
      <div className="grid grid-cols-1 gap-1">
        <button
          type="button"
          onClick={onOpenOverlayEffects}
          title="Configurar efectos de entrada y salida de Superposición (Overlay 1-4)"
          className="h-7 px-2 rounded-xs bg-[#1E232D] hover:bg-[#2A3140] border border-[#353D4F] text-[10px] font-semibold text-[#E5E7EB] flex items-center justify-between transition-colors"
        >
          <span>Efectos Overlay</span>
          <Layers className="w-3 h-3 text-[#F97316]" />
        </button>

        <button
          type="button"
          onClick={onOpenBannerModal}
          title="Crear cinta / anuncio moderno con logo o sin logo"
          className="h-7 px-2 rounded-xs bg-[#1E232D] hover:bg-[#2A3140] border border-[#353D4F] text-[10px] font-semibold text-[#FDBA74] flex items-center justify-between transition-colors"
        >
          <span>Cinta / Anuncio</span>
          <Sparkles className="w-3 h-3 text-[#F97316]" />
        </button>
      </div>

      {/* Fundido a Negro (FTB) */}
      <button
        type="button"
        onClick={onToggleFadeToBlack}
        title="Fundido a negro en Programa (F3)"
        className={`h-7 px-2 rounded-xs text-[10px] font-bold tracking-wide flex items-center justify-between transition-colors border ${
          fadeToBlackActive
            ? 'bg-[#DC2626] border-[#F87171] text-white'
            : 'bg-[#1D2129] border-[#2C313D] text-[#FCA5A5] hover:bg-[#2F1F24]'
        }`}
      >
        <span>FTB · NEGRO</span>
        <Power className="w-3 h-3" />
      </button>
    </div>
  );
};
