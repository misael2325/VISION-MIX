import React from 'react';
import { ArrowRight, Play, Power } from 'lucide-react';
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
}

const TRANSITION_BUTTONS: Array<{ type: TransitionType; label: string }> = [
  { type: 'CUT', label: 'CORTE DIRECTO' },
  { type: 'FADE', label: 'DESVANECER' },
  { type: 'WIPE', label: 'BARRIDO' },
  { type: 'SLIDE', label: 'DESLIZAR' },
  { type: 'ZOOM', label: 'ACERCAMIENTO' },
  { type: 'CROSS_ZOOM', label: 'ZOOM CRUZADO' },
  { type: 'STINGER', label: 'CORTINILLA' },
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
}) => {
  return (
    <div className="w-[176px] shrink-0 bg-[#16181D] border border-[#2A2E37] rounded flex flex-col justify-between p-2 gap-2 select-none">
      {/* Primary Action Buttons: TAKE & AUTO */}
      <div className="grid grid-cols-2 gap-1.5">
        <button
          type="button"
          onClick={onTakeCut}
          title="Enviar Vista Previa a Programa por corte directo (F1)"
          className="py-2 px-2 rounded bg-[#262B36] hover:bg-[#323846] border border-[#3E4554] text-white text-xs font-bold tracking-wide flex items-center justify-center gap-1 transition-colors"
        >
          <span>CORTE</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          onClick={onAutoTransition}
          title="Ejecutar transición automática configurada (F2)"
          className={`py-2 px-2 rounded text-xs font-bold tracking-wide flex items-center justify-center gap-1 transition-colors border ${
            isTransitioning
              ? 'bg-[#EA580C] border-[#F97316] text-white'
              : 'bg-[#1D4ED8] hover:bg-[#2563EB] border-[#3B82F6]/60 text-white'
          }`}
        >
          <Play className="w-3 h-3 fill-current" />
          <span>AUTO</span>
        </button>
      </div>

      {/* Transition progress bar when AUTO is running */}
      <div className="h-1.5 bg-[#111317] rounded overflow-hidden border border-[#262A34]">
        <div
          className="h-full bg-[#F97316] transition-none"
          style={{ width: `${Math.round((isTransitioning ? transitionProgress : tBarValue) * 100)}%` }}
        />
      </div>

      {/* Duration MS */}
      <div className="flex items-center justify-between gap-1 bg-[#111317] border border-[#2A2E37] rounded px-2 py-1">
        <span className="text-[11px] text-[#9CA3AF]">Duración</span>
        <div className="flex items-center gap-1">
          <input
            type="number"
            min={50}
            max={5000}
            step={50}
            value={durationMs}
            onChange={(e) => onChangeDurationMs(Math.max(50, Math.min(5000, Number(e.target.value) || 500)))}
            className="w-12 bg-transparent text-right text-xs font-mono-tabular text-white outline-none"
          />
          <span className="text-[10px] text-[#7D8596] font-mono-tabular">ms</span>
        </div>
      </div>

      {/* Transition Type Grid */}
      <div className="grid grid-cols-1 gap-1 flex-1 overflow-y-auto pr-0.5">
        {TRANSITION_BUTTONS.map((btn) => {
          const active = selectedTransition === btn.type;
          return (
            <button
              key={btn.type}
              type="button"
              onClick={() => onSelectTransition(btn.type)}
              className={`px-2 py-1.5 rounded text-[11px] font-semibold tracking-wide text-left transition-colors border whitespace-nowrap ${
                active
                  ? 'bg-[#EA580C]/20 border-[#EA580C] text-[#FDBA74]'
                  : 'bg-[#1D2027] border-[#2B303B] text-[#CBD5E1] hover:bg-[#252933] hover:text-white'
              }`}
            >
              {btn.label}
            </button>
          );
        })}

        <button
          type="button"
          onClick={onToggleFadeToBlack}
          title="Fundido a negro en Programa (F3)"
          className={`px-2 py-1.5 rounded text-[11px] font-bold tracking-wide flex items-center justify-between transition-colors border whitespace-nowrap ${
            fadeToBlackActive
              ? 'bg-[#DC2626] border-[#EF4444] text-white'
              : 'bg-[#1D2027] border-[#2B303B] text-[#FCA5A5] hover:bg-[#2C1F24]'
          }`}
        >
          <span>FUNDIDO A NEGRO</span>
          <Power className="w-3 h-3" />
        </button>
      </div>

      {/* Palanca Manual */}
      <div className="bg-[#111317] border border-[#2A2E37] rounded p-1.5 flex flex-col gap-1">
        <div className="flex items-center justify-between text-[10px] text-[#8B93A3]">
          <span>PALANCA MANUAL</span>
          <span className="font-mono-tabular">{Math.round(tBarValue * 100)}%</span>
        </div>
        <input
          type="range"
          min={0}
          max={1}
          step={0.01}
          value={tBarValue}
          onChange={(e) => onChangeTBar(parseFloat(e.target.value))}
          className="studio-slider w-full"
        />
      </div>
    </div>
  );
};
