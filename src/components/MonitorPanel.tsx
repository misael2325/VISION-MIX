import React, { useRef, useState } from 'react';
import { Layers, Eye, Radio, ShieldAlert, SlidersHorizontal } from 'lucide-react';
import { Scene, SceneLayer } from '../types/studio';
import { getMonitorCanvasSize } from '../engine/resolutions';

interface PreviewMonitorProps {
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  scene: Scene | undefined;
  selectedLayerId: string | null;
  onSelectLayer: (layerId: string | null) => void;
  onUpdateLayerTransform: (layerId: string, patch: Partial<SceneLayer>) => void;
  resolution: { width: number; height: number };
  performanceMode?: 'gpu_max' | 'balanced' | 'low_ram';
}

export const PreviewMonitor: React.FC<PreviewMonitorProps> = ({
  canvasRef,
  scene,
  selectedLayerId,
  onSelectLayer,
  onUpdateLayerTransform,
  resolution,
  performanceMode = 'gpu_max',
}) => {
  const maxEdge = performanceMode === 'low_ram' ? 960 : performanceMode === 'balanced' ? 1280 : 1600;
  const monitorSize = getMonitorCanvasSize(resolution.width, resolution.height, maxEdge);
  const dragStateRef = useRef<{
    layerId: string;
    mode: 'move' | 'resize-br';
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    origW: number;
    origH: number;
  } | null>(null);
  const [dragging, setDragging] = useState(false);

  const getNormalizedCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      nx: (e.clientX - rect.left) / rect.width,
      ny: (e.clientY - rect.top) / rect.height,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!scene) return;
    const { nx, ny } = getNormalizedCoords(e);

    const sortedTopDown = [...scene.layers].sort((a, b) => b.zIndex - a.zIndex);
    for (const layer of sortedTopDown) {
      if (!layer.visible) continue;
      if (layer.id === selectedLayerId && !layer.locked) {
        const brX = layer.x + layer.width;
        const brY = layer.y + layer.height;
        if (Math.abs(nx - brX) < 0.035 && Math.abs(ny - brY) < 0.045) {
          dragStateRef.current = {
            layerId: layer.id,
            mode: 'resize-br',
            startX: nx,
            startY: ny,
            origX: layer.x,
            origY: layer.y,
            origW: layer.width,
            origH: layer.height,
          };
          setDragging(true);
          e.currentTarget.setPointerCapture(e.pointerId);
          return;
        }
      }

      if (
        nx >= layer.x &&
        nx <= layer.x + layer.width &&
        ny >= layer.y &&
        ny <= layer.y + layer.height
      ) {
        onSelectLayer(layer.id);
        if (!layer.locked) {
          dragStateRef.current = {
            layerId: layer.id,
            mode: 'move',
            startX: nx,
            startY: ny,
            origX: layer.x,
            origY: layer.y,
            origW: layer.width,
            origH: layer.height,
          };
          setDragging(true);
          e.currentTarget.setPointerCapture(e.pointerId);
        }
        return;
      }
    }
    onSelectLayer(null);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const state = dragStateRef.current;
    if (!state) return;
    const { nx, ny } = getNormalizedCoords(e);
    const dx = nx - state.startX;
    const dy = ny - state.startY;

    if (state.mode === 'move') {
      onUpdateLayerTransform(state.layerId, {
        x: Math.max(-0.5, Math.min(0.95, Number((state.origX + dx).toFixed(4)))),
        y: Math.max(-0.5, Math.min(0.95, Number((state.origY + dy).toFixed(4)))),
      });
    } else {
      onUpdateLayerTransform(state.layerId, {
        width: Math.max(0.08, Math.min(1.5, Number((state.origW + dx).toFixed(4)))),
        height: Math.max(0.08, Math.min(1.5, Number((state.origH + dy).toFixed(4)))),
      });
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (dragStateRef.current) {
      dragStateRef.current = null;
      setDragging(false);
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    }
  };

  return (
    <div className="flex flex-col h-full bg-[#15181E] border border-[#2C313C] rounded-xs overflow-hidden min-w-0">
      {/* Barra superior estilo vMix: Naranja PREVIEW */}
      <div className="h-7 bg-[#C2410C] px-2.5 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-[11px] font-extrabold tracking-wider text-white uppercase shrink-0">
            VISTA PREVIA
          </span>
          <span className="text-white/50 text-xs">|</span>
          <span className="text-xs font-semibold text-white truncate">
            {scene ? scene.name : 'Sin escena'}
          </span>
        </div>
        <div className="flex items-center gap-1.5 text-[11px] text-white/90 font-mono-tabular shrink-0">
          <Layers className="w-3 h-3" />
          <span>{scene?.layers.length ?? 0}</span>
        </div>
      </div>

      {/* Pozo de video */}
      <div className="flex-1 bg-[#08090C] p-1.5 flex items-center justify-center min-h-0 relative">
        <canvas
          ref={canvasRef}
          width={monitorSize.width}
          height={monitorSize.height}
          style={{ aspectRatio: `${resolution.width} / ${resolution.height}` }}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          className={`max-w-full max-h-full bg-black border-2 border-[#EA580C] ${
            dragging ? 'cursor-grabbing' : 'cursor-crosshair'
          }`}
        />
      </div>

      {/* Pie de monitor */}
      <div className="h-6 bg-[#181B22] border-t border-[#262B35] px-2.5 flex items-center justify-between text-[11px] text-[#9CA3AF] shrink-0">
        <span className="truncate flex items-center gap-1.5">
          <Eye className="w-3 h-3 text-[#F97316] shrink-0" />
          Arrastra capas en Vista Previa · Doble clic en entrada para cortar a Programa
        </span>
        <span className="font-mono-tabular text-[#CBD5E1] shrink-0">
          {resolution.width}×{resolution.height}
        </span>
      </div>
    </div>
  );
};

interface ProgramMonitorProps {
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  scene: Scene | undefined;
  fadeToBlackActive: boolean;
  outputActive: boolean;
  overlays: SceneLayer[];
  activeOverlayIds: string[];
  onToggleOverlay: (overlayId: string) => void;
  onOpenOverlayEffects?: () => void;
  resolution: { width: number; height: number };
  outputResolutionLabel: string;
  performanceMode?: 'gpu_max' | 'balanced' | 'low_ram';
}

export const ProgramMonitor: React.FC<ProgramMonitorProps> = ({
  canvasRef,
  scene,
  fadeToBlackActive,
  outputActive,
  overlays,
  activeOverlayIds,
  onToggleOverlay,
  onOpenOverlayEffects,
  resolution,
  outputResolutionLabel,
  performanceMode = 'gpu_max',
}) => {
  const maxEdge = performanceMode === 'low_ram' ? 960 : performanceMode === 'balanced' ? 1280 : 1600;
  const monitorSize = getMonitorCanvasSize(resolution.width, resolution.height, maxEdge);

  const slotIds = ['ov_slot_1', 'ov_slot_2', 'ov_slot_3', 'ov_slot_4'];
  const extraOverlays = overlays.filter((o) => !slotIds.includes(o.id));

  return (
    <div className="flex flex-col h-full bg-[#15181E] border border-[#2C313C] rounded-xs overflow-hidden min-w-0">
      {/* Barra superior estilo vMix: Verde PROGRAMA */}
      <div
        className={`h-7 px-2.5 flex items-center justify-between gap-2 shrink-0 ${
          fadeToBlackActive ? 'bg-[#B91C1C]' : 'bg-[#15803D]'
        }`}
      >
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-[11px] font-extrabold tracking-wider text-white uppercase shrink-0">
            PROGRAMA
          </span>
          <span className="text-white/50 text-xs">|</span>
          <span className="text-xs font-semibold text-white truncate">
            {fadeToBlackActive ? 'NEGRO (FUNDIDO ACTIVO)' : scene ? scene.name : 'Sin salida'}
          </span>
        </div>
        <div className="flex items-center gap-1.5 text-[11px] shrink-0 font-semibold text-white">
          {outputActive ? (
            <span className="flex items-center gap-1">
              <Radio className="w-3.5 h-3.5" />
              AL AIRE
            </span>
          ) : (
            <span className="text-white/80 font-normal">En espera</span>
          )}
        </div>
      </div>

      {/* Pozo de video */}
      <div className="flex-1 bg-[#08090C] p-1.5 flex items-center justify-center min-h-0 relative">
        <div className="w-full h-full flex items-center justify-center relative">
          <canvas
            ref={canvasRef}
            width={monitorSize.width}
            height={monitorSize.height}
            style={{ aspectRatio: `${resolution.width} / ${resolution.height}` }}
            className={`max-w-full max-h-full bg-black border-2 ${
              fadeToBlackActive ? 'border-[#EF4444]' : 'border-[#16A34A]'
            }`}
          />
          {fadeToBlackActive && (
            <div className="absolute bottom-3 left-1/2 -translate-x-1/2 bg-[#DC2626]/95 text-white px-2.5 py-1 rounded-xs text-[11px] font-bold flex items-center gap-1.5 pointer-events-none">
              <ShieldAlert className="w-3.5 h-3.5" />
              FUNDIDO A NEGRO ACTIVO
            </div>
          )}
        </div>
      </div>

      {/* Barra de canales Superposición 1-2-3-4 estilo vMix */}
      <div className="h-6 bg-[#181B22] border-t border-[#262B35] px-2.5 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-1 overflow-x-auto">
          <span className="text-[10px] font-semibold text-[#9CA3AF] uppercase mr-1 shrink-0">
            Superposición:
          </span>
          {([1, 2, 3, 4] as const).map((slotNum) => {
            const slotId = `ov_slot_${slotNum}`;
            const ov = overlays.find((o) => o.id === slotId);
            const active = Boolean(ov && activeOverlayIds.includes(slotId));
            return (
              <button
                key={slotId}
                type="button"
                disabled={!ov}
                onClick={() => ov && onToggleOverlay(slotId)}
                title={
                  ov
                    ? `Canal ${slotNum}: ${ov.name} (clic para activar/desactivar)`
                    : `Canal de superposición ${slotNum} vacío (asigna desde cualquier entrada abajo)`
                }
                className={`h-4 px-1.5 rounded-xs text-[10px] font-mono-tabular font-bold border transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#16A34A] border-[#22C55E] text-white'
                    : ov
                    ? 'bg-[#252A35] border-[#3B4252] text-[#E5E7EB] hover:bg-[#323947]'
                    : 'bg-[#14171D] border-[#262B36] text-[#6B7280] cursor-default'
                }`}
              >
                {slotNum}
                {ov ? `: ${ov.name.slice(0, 10)}` : ''}
              </button>
            );
          })}

          {extraOverlays.map((ov, idx) => {
            const active = activeOverlayIds.includes(ov.id);
            return (
              <button
                key={ov.id}
                type="button"
                onClick={() => onToggleOverlay(ov.id)}
                className={`h-4 px-1.5 rounded-xs text-[10px] font-medium transition-colors whitespace-nowrap shrink-0 border ${
                  active
                    ? 'bg-[#16A34A] text-white border-[#22C55E]'
                    : 'bg-[#22252E] text-[#CBD5E1] border-[#323743] hover:bg-[#2C303B]'
                }`}
              >
                +{idx + 5}: {ov.name.replace(/^Overlay:\s*/i, '').slice(0, 12)}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {onOpenOverlayEffects && (
            <button
              type="button"
              onClick={onOpenOverlayEffects}
              title="Configurar efectos de entrada y salida de los canales Overlay 1-4"
              className="h-4 px-1.5 rounded-xs bg-[#242834] hover:bg-[#323847] border border-[#363D4D] text-[10px] font-semibold text-[#FDBA74] flex items-center gap-1"
            >
              <SlidersHorizontal className="w-2.5 h-2.5" />
              <span>Efectos</span>
            </button>
          )}
          <span className="text-[11px] text-[#9CA3AF] font-mono-tabular">
            {outputResolutionLabel} · 60fps
          </span>
        </div>
      </div>
    </div>
  );
};
