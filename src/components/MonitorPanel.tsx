import React, { useRef, useState } from 'react';
import { Layers, Eye, Radio, ShieldAlert } from 'lucide-react';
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
  const maxEdge = performanceMode === 'low_ram' ? 854 : performanceMode === 'balanced' ? 1024 : 1280;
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

    // Check top-most visible unlocked layer hit
    const sortedTopDown = [...scene.layers].sort((a, b) => b.zIndex - a.zIndex);
    for (const layer of sortedTopDown) {
      if (!layer.visible) continue;
      // Check bottom-right resize corner first if already selected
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
    <div className="flex flex-col h-full bg-[#16181D] border border-[#2A2E37] rounded overflow-hidden min-w-0">
      {/* Header Bar: Orange PREVIEW tally */}
      <div className="h-8 bg-[#1E2128] border-b border-[#2A2E37] px-3 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <span className="px-2 py-0.5 rounded-xs bg-[#EA580C] text-white text-[11px] font-bold tracking-wider">
            VISTA PREVIA
          </span>
          <span className="text-xs font-medium text-[#E5E7EB] truncate">
            {scene ? scene.name : 'Sin escena'}
          </span>
        </div>
        <div className="flex items-center gap-2 text-[11px] text-[#9CA3AF] font-mono-tabular shrink-0">
          <Layers className="w-3.5 h-3.5 text-[#F97316]" />
          <span>{scene?.layers.length ?? 0} capas</span>
        </div>
      </div>

      {/* Canvas Container */}
      <div className="flex-1 bg-[#0A0B0E] p-2 flex items-center justify-center min-h-0 relative">
        <div className="w-full h-full flex items-center justify-center">
          <canvas
            ref={canvasRef}
            width={monitorSize.width}
            height={monitorSize.height}
            style={{ aspectRatio: `${resolution.width} / ${resolution.height}` }}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            className={`max-w-full max-h-full bg-black border-2 border-[#EA580C]/80 shadow-inner ${
              dragging ? 'cursor-grabbing' : 'cursor-crosshair'
            }`}
          />
        </div>
      </div>

      {/* Footer helper */}
      <div className="h-6 bg-[#181A20] border-t border-[#252932] px-3 flex items-center justify-between text-[11px] text-[#8B93A3] shrink-0">
        <span className="truncate flex items-center gap-1.5">
          <Eye className="w-3 h-3 text-[#F97316]" />
          Arrastra o redimensiona capas directamente en Vista Previa
        </span>
        <span className="font-mono-tabular shrink-0">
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
  resolution,
  outputResolutionLabel,
  performanceMode = 'gpu_max',
}) => {
  const maxEdge = performanceMode === 'low_ram' ? 854 : performanceMode === 'balanced' ? 1024 : 1280;
  const monitorSize = getMonitorCanvasSize(resolution.width, resolution.height, maxEdge);

  return (
    <div className="flex flex-col h-full bg-[#16181D] border border-[#2A2E37] rounded overflow-hidden min-w-0">
      {/* Header Bar: Green PROGRAM tally */}
      <div className="h-8 bg-[#1E2128] border-b border-[#2A2E37] px-3 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <span className="px-2 py-0.5 rounded-xs bg-[#16A34A] text-white text-[11px] font-bold tracking-wider">
            PROGRAMA
          </span>
          <span className="text-xs font-medium text-[#E5E7EB] truncate">
            {fadeToBlackActive ? 'NEGRO (FUNDIDO ACTIVO)' : scene ? scene.name : 'Sin salida'}
          </span>
        </div>
        <div className="flex items-center gap-2 text-[11px] shrink-0">
          {outputActive ? (
            <span className="flex items-center gap-1 text-[#22C55E] font-semibold">
              <Radio className="w-3.5 h-3.5" />
              PROYECTANDO
            </span>
          ) : (
            <span className="text-[#9CA3AF]">Salida en espera</span>
          )}
        </div>
      </div>

      {/* Canvas Container */}
      <div className="flex-1 bg-[#0A0B0E] p-2 flex items-center justify-center min-h-0 relative">
        <div className="w-full h-full flex items-center justify-center relative">
          <canvas
            ref={canvasRef}
            width={monitorSize.width}
            height={monitorSize.height}
            style={{ aspectRatio: `${resolution.width} / ${resolution.height}` }}
            className="max-w-full max-h-full bg-black border-2 border-[#16A34A]/90 shadow-inner"
          />
          {fadeToBlackActive && (
            <div className="absolute bottom-3 left-1/2 -translate-x-1/2 bg-[#DC2626]/90 text-white px-2.5 py-1 rounded text-[11px] font-semibold flex items-center gap-1.5 pointer-events-none">
              <ShieldAlert className="w-3.5 h-3.5" />
              FUNDIDO A NEGRO ACTIVO
            </div>
          )}
        </div>
      </div>

      {/* Barra de superposiciones */}
      <div className="h-7 bg-[#181A20] border-t border-[#252932] px-3 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-1.5 overflow-x-auto">
          <span className="text-[11px] text-[#8B93A3] shrink-0">Superposiciones:</span>
          {overlays.length === 0 ? (
            <span className="text-[11px] text-[#6B7280]">Ninguna</span>
          ) : (
            overlays.map((ov, idx) => {
              const active = activeOverlayIds.includes(ov.id);
              return (
                <button
                  key={ov.id}
                  type="button"
                  onClick={() => onToggleOverlay(ov.id)}
                  className={`px-2 py-0.5 rounded-xs text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 border ${
                    active
                      ? 'bg-[#16A34A] text-white border-[#22C55E]'
                      : 'bg-[#22252E] text-[#CBD5E1] border-[#323743] hover:bg-[#2C303B]'
                  }`}
                >
                  SUP {idx + 1}: {ov.name.replace(/^Overlay:\s*/i, '')}
                </button>
              );
            })
          )}
        </div>
        <span className="text-[11px] text-[#8B93A3] font-mono-tabular shrink-0">
          Salida: {outputResolutionLabel} · 60fps
        </span>
      </div>
    </div>
  );
};
