import React from 'react';
import { X, Layers, Sparkles } from 'lucide-react';
import { OverlayChannelEffectConfig, OverlayEffectType } from '../types/studio';

interface OverlayEffectsModalProps {
  open: boolean;
  onClose: () => void;
  overlayEffects: Record<'1' | '2' | '3' | '4', OverlayChannelEffectConfig>;
  onChangeOverlayEffects: (
    next: Record<'1' | '2' | '3' | '4', OverlayChannelEffectConfig>
  ) => void;
  onOpenBannerCreator: () => void;
}

const EFFECT_LABELS: Array<{ id: OverlayEffectType; label: string }> = [
  { id: 'slide_up', label: 'Subir desde abajo' },
  { id: 'slide_down', label: 'Bajar desde arriba' },
  { id: 'slide_left', label: 'Deslizar desde izquierda' },
  { id: 'slide_right', label: 'Deslizar desde derecha' },
  { id: 'fade', label: 'Desvanecer suave (Fade)' },
  { id: 'zoom', label: 'Zoom moderno' },
  { id: 'wipe', label: 'Barrido horizontal' },
  { id: 'cut', label: 'Corte directo (sin animación)' },
];

export const OverlayEffectsModal: React.FC<OverlayEffectsModalProps> = ({
  open,
  onClose,
  overlayEffects,
  onChangeOverlayEffects,
  onOpenBannerCreator,
}) => {
  if (!open) return null;

  const updateChannel = (
    channel: '1' | '2' | '3' | '4',
    patch: Partial<OverlayChannelEffectConfig>
  ) => {
    onChangeOverlayEffects({
      ...overlayEffects,
      [channel]: { ...overlayEffects[channel], ...patch },
    });
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
      <div className="w-full max-w-3xl bg-[#161920] border border-[#323744] rounded-xs shadow-2xl flex flex-col max-h-[88vh] overflow-hidden">
        <div className="px-4 py-3 bg-[#1D2129] border-b border-[#2D323D] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-[#F97316]" />
            <div>
              <h2 className="text-sm font-bold text-white">
                Configuración de Efectos Overlay (Canales 1, 2, 3 y 4)
              </h2>
              <p className="text-xs text-[#9CA3AF]">
                Define el efecto de entrada, salida, duración y temporizador automático para cada canal de superposición
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xs hover:bg-[#2B303D] text-[#9CA3AF] hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3 text-xs">
          {(['1', '2', '3', '4'] as const).map((ch) => {
            const cfg = overlayEffects[ch];
            return (
              <div
                key={ch}
                className="bg-[#12141A] border border-[#2A2F3B] rounded-xs p-3 space-y-2.5"
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-white flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded-xs bg-[#16A34A] text-white font-mono-tabular text-[11px]">
                      CANAL {ch}
                    </span>
                    <span>Superposición {ch}</span>
                  </span>
                  <span className="text-[11px] text-[#9CA3AF] font-mono-tabular">
                    {cfg.autoHideSec > 0
                      ? `Se oculta en ${cfg.autoHideSec}s`
                      : 'Cierre manual'}
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                  <label className="flex flex-col gap-1 text-[11px] text-[#9CA3AF] sm:col-span-2">
                    Efecto de Entrada
                    <select
                      value={cfg.inEffect}
                      onChange={(e) =>
                        updateChannel(ch, {
                          inEffect: e.target.value as OverlayEffectType,
                        })
                      }
                      className="px-2 py-1.5 bg-[#0E1015] border border-[#2E3440] rounded-xs text-white"
                    >
                      {EFFECT_LABELS.map((ef) => (
                        <option key={ef.id} value={ef.id}>
                          {ef.label}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="flex flex-col gap-1 text-[11px] text-[#9CA3AF] sm:col-span-2">
                    Efecto de Salida
                    <select
                      value={cfg.outEffect}
                      onChange={(e) =>
                        updateChannel(ch, {
                          outEffect: e.target.value as OverlayEffectType,
                        })
                      }
                      className="px-2 py-1.5 bg-[#0E1015] border border-[#2E3440] rounded-xs text-white"
                    >
                      {EFFECT_LABELS.map((ef) => (
                        <option key={ef.id} value={ef.id}>
                          {ef.label}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="flex flex-col gap-1 text-[11px] text-[#9CA3AF]">
                    Auto-Ocultar (seg)
                    <input
                      type="number"
                      min={0}
                      max={300}
                      value={cfg.autoHideSec}
                      onChange={(e) =>
                        updateChannel(ch, {
                          autoHideSec: Math.max(0, Number(e.target.value) || 0),
                        })
                      }
                      className="px-2 py-1.5 bg-[#0E1015] border border-[#2E3440] rounded-xs text-white font-mono-tabular"
                    />
                  </label>

                  <label className="flex flex-col gap-1 text-[11px] text-[#9CA3AF]">
                    Duración Entrada (ms)
                    <input
                      type="number"
                      min={50}
                      max={3000}
                      step={50}
                      value={cfg.inDurationMs}
                      onChange={(e) =>
                        updateChannel(ch, {
                          inDurationMs: Math.max(50, Math.min(3000, Number(e.target.value) || 400)),
                        })
                      }
                      className="px-2 py-1.5 bg-[#0E1015] border border-[#2E3440] rounded-xs text-white font-mono-tabular"
                    />
                  </label>

                  <label className="flex flex-col gap-1 text-[11px] text-[#9CA3AF]">
                    Duración Salida (ms)
                    <input
                      type="number"
                      min={50}
                      max={3000}
                      step={50}
                      value={cfg.outDurationMs}
                      onChange={(e) =>
                        updateChannel(ch, {
                          outDurationMs: Math.max(50, Math.min(3000, Number(e.target.value) || 350)),
                        })
                      }
                      className="px-2 py-1.5 bg-[#0E1015] border border-[#2E3440] rounded-xs text-white font-mono-tabular"
                    />
                  </label>
                </div>
              </div>
            );
          })}
        </div>

        <div className="px-4 py-3 bg-[#1D2129] border-t border-[#2D323D] flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenBannerCreator();
            }}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xs bg-[#242834] hover:bg-[#313746] border border-[#3B4252] text-xs font-semibold text-white"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#F97316]" />
            <span>Crear Cinta / Anuncio con o sin Logo</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-xs bg-[#EA580C] hover:bg-[#DC2626] text-xs font-bold text-white"
          >
            Guardar Efectos
          </button>
        </div>
      </div>
    </div>
  );
};
