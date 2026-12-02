import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Keyboard, Plus, Scissors, Sparkles, Moon } from 'lucide-react';
import {
  MediaSource,
  MultiviewPunchMode,
  Scene,
  SceneLayer,
  TransitionType,
} from '../types/studio';
import { renderSceneToCanvas, renderSourceIntoRect } from '../engine/compositor';
import { audioEngine } from '../engine/audioEngine';

interface MultiviewGridProps {
  previewCanvasRef: React.RefObject<HTMLCanvasElement | null>;
  programCanvasRef: React.RefObject<HTMLCanvasElement | null>;
  scenes: Scene[];
  sources: MediaSource[];
  overlays: SceneLayer[];
  activeOverlayIds: string[];
  previewSceneId: string;
  programSceneId: string;
  previewSourceIds: Set<string>;
  programSourceIds: Set<string>;
  previewSceneName: string;
  programSceneName: string;
  resolution: { width: number; height: number };
  punchMode: MultiviewPunchMode;
  onChangePunchMode: (mode: MultiviewPunchMode) => void;
  transitionType: TransitionType;
  transitionDurationMs: number;
  fadeToBlackActive: boolean;
  onPunchScene: (sceneId: string, overrideMode?: MultiviewPunchMode) => void;
  onAssignSceneHotkey: (sceneId: string, hotkey: string | undefined) => void;
  onAutoAssignHotkeys: (style: 'numbers' | 'letters') => void;
  onTakeCut: () => void;
  onAutoTransition: () => void;
  onToggleFadeToBlack: () => void;
  onCreateSceneQuick: () => void;
  onSendSourceToPreview: (sourceId: string) => void;
  onSendSourceToProgram: (sourceId: string) => void;
}

const MultiviewSceneTile: React.FC<{
  scene: Scene;
  sourcesMap: Map<string, MediaSource>;
  overlays: SceneLayer[];
  activeOverlayIds: string[];
  isPreview: boolean;
  isProgram: boolean;
  isCapturing: boolean;
  punchMode: MultiviewPunchMode;
  onPunch: () => void;
  onSendPreview: () => void;
  onSendProgramCut: () => void;
  onStartCaptureHotkey: () => void;
}> = ({
  scene,
  sourcesMap,
  overlays,
  activeOverlayIds,
  isPreview,
  isProgram,
  isCapturing,
  punchMode,
  onPunch,
  onSendPreview,
  onSendProgramCut,
  onStartCaptureHotkey,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    let active = true;
    let timer = 0;

    const draw = () => {
      if (!active) return;
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          renderSceneToCanvas(
            ctx,
            canvas.width,
            canvas.height,
            scene,
            sourcesMap,
            isProgram ? overlays : [],
            isProgram ? activeOverlayIds : []
          );
        }
      }
      timer = window.setTimeout(draw, 180);
    };

    draw();
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [scene, sourcesMap, overlays, activeOverlayIds, isProgram]);

  const actionHint =
    punchMode === 'program_cut'
      ? 'Clic o tecla para enviar con corte directo a Programa'
      : punchMode === 'program_auto'
      ? 'Clic o tecla para enviar con transición automática a Programa'
      : 'Clic o tecla para cargar en Vista Previa';

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onPunch}
      onKeyDown={(e) => {
        if (e.key === 'Enter') onPunch();
      }}
      title={actionHint}
      className={`group relative rounded overflow-hidden bg-[#0E1015] border-2 text-left transition-all cursor-pointer select-none ${
        isProgram
          ? 'border-[#16A34A] shadow-[0_0_0_1px_rgba(22,163,74,0.35)]'
          : isPreview
          ? 'border-[#EA580C] shadow-[0_0_0_1px_rgba(234,88,12,0.35)]'
          : 'border-[#2B303B] hover:border-[#64748B]'
      }`}
    >
      {/* Top Overlay: Hotkey Assignment Badge & Quick PVW/CUT Buttons */}
      <div className="absolute top-1.5 left-1.5 right-1.5 z-10 flex items-center justify-between gap-1 pointer-events-none">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onStartCaptureHotkey();
          }}
          title="Haz clic y presiona un número o letra para asignar acceso rápido"
          className={`pointer-events-auto px-2 py-0.5 rounded-xs font-mono-tabular text-xs font-bold border transition-colors ${
            isCapturing
              ? 'bg-[#EA580C] border-[#FDBA74] text-white'
              : scene.hotkey
              ? 'bg-[#111317]/90 border-[#475569] text-white hover:border-[#F97316]'
              : 'bg-[#111317]/80 border-dashed border-[#4B5563] text-[#9CA3AF] hover:text-white hover:border-[#9CA3AF]'
          }`}
        >
          {isCapturing
            ? 'Pulsa tecla...'
            : scene.hotkey
            ? scene.hotkey
            : '+ Tecla'}
        </button>

        <div className="flex items-center gap-1 pointer-events-auto opacity-90 group-hover:opacity-100">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onSendPreview();
            }}
            title="Enviar a Vista Previa"
            className={`px-1.5 py-0.5 rounded-xs text-[10px] font-bold border transition-colors ${
              isPreview
                ? 'bg-[#EA580C] border-[#F97316] text-white'
                : 'bg-[#14171E]/90 border-[#383F4E] text-[#CBD5E1] hover:bg-[#EA580C] hover:text-white'
            }`}
          >
            PREV
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onSendProgramCut();
            }}
            title="Corte directo a Programa"
            className={`px-1.5 py-0.5 rounded-xs text-[10px] font-bold border transition-colors ${
              isProgram
                ? 'bg-[#16A34A] border-[#22C55E] text-white'
                : 'bg-[#14171E]/90 border-[#383F4E] text-[#CBD5E1] hover:bg-[#16A34A] hover:text-white'
            }`}
          >
            PROG
          </button>
        </div>
      </div>

      {/* Live Scene Preview */}
      <canvas
        ref={canvasRef}
        width={320}
        height={180}
        className="w-full aspect-video block bg-black"
      />

      {/* Bottom Tally Footer */}
      <div
        className={`h-7 px-2 flex items-center justify-between gap-2 text-[11px] font-semibold ${
          isProgram
            ? 'bg-[#16A34A] text-white'
            : isPreview
            ? 'bg-[#EA580C] text-white'
            : 'bg-[#181B22] text-[#E5E7EB]'
        }`}
      >
        <span className="truncate">{scene.name}</span>
        <span className="text-[10px] font-mono-tabular uppercase shrink-0 opacity-95">
          {isProgram ? 'PROG' : isPreview ? 'PREV' : `${scene.layers.length} capas`}
        </span>
      </div>
    </div>
  );
};

const MultiviewSourceTile: React.FC<{
  source: MediaSource;
  index: number;
  inPreview: boolean;
  inProgram: boolean;
  punchMode: MultiviewPunchMode;
  onPunchSource: () => void;
  onSendPreview: () => void;
  onSendProgram: () => void;
}> = ({
  source,
  index,
  inPreview,
  inProgram,
  punchMode,
  onPunchSource,
  onSendPreview,
  onSendProgram,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [dbPct, setDbPct] = useState(0);

  useEffect(() => {
    let active = true;
    let timer = 0;
    const draw = () => {
      if (!active) return;
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.fillStyle = '#0A0B0E';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          renderSourceIntoRect(ctx, source, canvas.width, canvas.height);
        }
      }
      if (source.audio.enabled) {
        const lvl = audioEngine.getChannelMeters(source.id);
        const maxDb = Math.max(lvl.leftDb, lvl.rightDb);
        const nextPct = Math.round(Math.max(0, Math.min(100, ((maxDb + 60) / 60) * 100)));
        setDbPct((prev) => (Math.abs(prev - nextPct) >= 2 ? nextPct : prev));
      }
      timer = window.setTimeout(draw, 180);
    };
    draw();
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [source]);

  const hint =
    punchMode === 'preview'
      ? 'Clic para cargar esta entrada en Vista Previa'
      : 'Clic para proyectar esta entrada directamente en Programa';

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onPunchSource}
      onKeyDown={(e) => {
        if (e.key === 'Enter') onPunchSource();
      }}
      title={hint}
      className={`group relative rounded overflow-hidden bg-[#0E1015] border-2 text-left transition-colors cursor-pointer select-none ${
        inProgram
          ? 'border-[#16A34A]'
          : inPreview
          ? 'border-[#EA580C]'
          : 'border-[#272B35] hover:border-[#64748B]'
      }`}
    >
      <div className="absolute top-1.5 right-1.5 z-10 flex items-center gap-1 opacity-90 group-hover:opacity-100">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onSendPreview();
          }}
          title="Enviar entrada a Vista Previa"
          className={`px-1.5 py-0.5 rounded-xs text-[10px] font-bold border transition-colors ${
            inPreview
              ? 'bg-[#EA580C] border-[#F97316] text-white'
              : 'bg-[#14171E]/90 border-[#383F4E] text-[#CBD5E1] hover:bg-[#EA580C] hover:text-white'
          }`}
        >
          PREV
        </button>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onSendProgram();
          }}
          title="Proyectar entrada directo a Programa"
          className={`px-1.5 py-0.5 rounded-xs text-[10px] font-bold border transition-colors ${
            inProgram
              ? 'bg-[#16A34A] border-[#22C55E] text-white'
              : 'bg-[#14171E]/90 border-[#383F4E] text-[#CBD5E1] hover:bg-[#16A34A] hover:text-white'
          }`}
        >
          PROG
        </button>
      </div>

      <canvas
        ref={canvasRef}
        width={320}
        height={180}
        className="w-full aspect-video block bg-black"
      />

      {source.audio.enabled && (
        <div className="absolute left-1.5 top-2 bottom-7 w-1.5 bg-black/70 rounded-xs overflow-hidden flex flex-col justify-end">
          <div
            className="w-full"
            style={{
              height: `${dbPct}%`,
              background: dbPct > 85 ? '#EF4444' : dbPct > 65 ? '#F59E0B' : '#22C55E',
            }}
          />
        </div>
      )}

      <div
        className={`h-6 px-2 flex items-center justify-between text-[11px] font-medium ${
          inProgram
            ? 'bg-[#16A34A] text-white'
            : inPreview
            ? 'bg-[#EA580C] text-white'
            : 'bg-[#181B22] text-[#E5E7EB]'
        }`}
      >
        <span className="truncate font-mono-tabular">
          ENT {index + 1} · {source.name}
        </span>
        <span className="text-[10px] uppercase opacity-90 shrink-0">
          {inProgram
            ? 'PROG'
            : inPreview
            ? 'PREV'
            : source.status === 'live'
            ? 'EN VIVO'
            : source.status === 'ready'
            ? 'LISTA'
            : source.status === 'error'
            ? 'ERROR'
            : 'INACTIVA'}
        </span>
      </div>
    </div>
  );
};

export const MultiviewGrid: React.FC<MultiviewGridProps> = ({
  previewCanvasRef,
  programCanvasRef,
  scenes,
  sources,
  overlays,
  activeOverlayIds,
  previewSceneId,
  programSceneId,
  previewSourceIds,
  programSourceIds,
  previewSceneName,
  programSceneName,
  resolution,
  punchMode,
  onChangePunchMode,
  transitionType,
  transitionDurationMs,
  fadeToBlackActive,
  onPunchScene,
  onAssignSceneHotkey,
  onAutoAssignHotkeys,
  onTakeCut,
  onAutoTransition,
  onToggleFadeToBlack,
  onCreateSceneQuick,
  onSendSourceToPreview,
  onSendSourceToProgram,
}) => {
  const mvPreviewRef = useRef<HTMLCanvasElement>(null);
  const mvProgramRef = useRef<HTMLCanvasElement>(null);
  const [capturingSceneId, setCapturingSceneId] = useState<string | null>(null);

  const sourcesMap = useMemo(
    () => new Map(sources.map((s) => [s.id, s])),
    [sources]
  );

  // Capture alphanumeric hotkey when a scene's key badge is clicked
  useEffect(() => {
    if (!capturingSceneId) return;

    const onCaptureKey = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();

      if (e.key === 'Escape') {
        setCapturingSceneId(null);
        return;
      }
      if (e.key === 'Backspace' || e.key === 'Delete') {
        onAssignSceneHotkey(capturingSceneId, undefined);
        setCapturingSceneId(null);
        return;
      }
      if (e.key.length === 1 && /^[a-zA-Z0-9]$/.test(e.key)) {
        onAssignSceneHotkey(capturingSceneId, e.key.toUpperCase());
        setCapturingSceneId(null);
      }
    };

    window.addEventListener('keydown', onCaptureKey, { capture: true });
    return () => {
      window.removeEventListener('keydown', onCaptureKey, { capture: true });
    };
  }, [capturingSceneId, onAssignSceneHotkey]);

  // Mirror main Preview & Program monitors smoothly
  useEffect(() => {
    let raf = 0;
    const mirror = () => {
      if (previewCanvasRef.current && mvPreviewRef.current) {
        const ctx = mvPreviewRef.current.getContext('2d');
        ctx?.drawImage(
          previewCanvasRef.current,
          0,
          0,
          mvPreviewRef.current.width,
          mvPreviewRef.current.height
        );
      }
      if (programCanvasRef.current && mvProgramRef.current) {
        const ctx = mvProgramRef.current.getContext('2d');
        ctx?.drawImage(
          programCanvasRef.current,
          0,
          0,
          mvProgramRef.current.width,
          mvProgramRef.current.height
        );
      }
      raf = requestAnimationFrame(mirror);
    };
    raf = requestAnimationFrame(mirror);
    return () => cancelAnimationFrame(raf);
  }, [previewCanvasRef, programCanvasRef]);

  return (
    <div className="flex-1 bg-[#0C0E12] p-3 overflow-y-auto flex flex-col gap-3 min-h-0">
      {/* Top Row: Large Preview & Program */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 shrink-0">
        <div className="rounded overflow-hidden border-2 border-[#EA580C] bg-black">
          <div className="h-7 px-3 bg-[#EA580C] text-white flex items-center justify-between text-xs font-bold">
            <span className="truncate">VISTA PREVIA — {previewSceneName}</span>
            <span className="font-mono-tabular text-[11px] shrink-0">EN ESPERA</span>
          </div>
          <div className="bg-black flex items-center justify-center max-h-[290px]">
            <canvas
              ref={mvPreviewRef}
              width={960}
              height={Math.max(240, Math.round(960 * (resolution.height / resolution.width)))}
              style={{ aspectRatio: `${resolution.width} / ${resolution.height}` }}
              className="max-w-full max-h-[290px] w-auto h-auto block bg-black"
            />
          </div>
        </div>

        <div className="rounded overflow-hidden border-2 border-[#16A34A] bg-black">
          <div className="h-7 px-3 bg-[#16A34A] text-white flex items-center justify-between text-xs font-bold">
            <span className="truncate">
              PROGRAMA — {fadeToBlackActive ? 'NEGRO (FUNDIDO)' : programSceneName}
            </span>
            <span className="font-mono-tabular text-[11px] shrink-0">EN VIVO</span>
          </div>
          <div className="bg-black flex items-center justify-center max-h-[290px]">
            <canvas
              ref={mvProgramRef}
              width={960}
              height={Math.max(240, Math.round(960 * (resolution.height / resolution.width)))}
              style={{ aspectRatio: `${resolution.width} / ${resolution.height}` }}
              className="max-w-full max-h-[290px] w-auto h-auto block bg-black"
            />
          </div>
        </div>
      </div>

      {/* Barra de Control del Ponchador de Escenas */}
      <div className="bg-[#151820] border border-[#2A2F3A] rounded px-3 py-2 flex flex-wrap items-center justify-between gap-2.5 shrink-0">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold text-white flex items-center gap-1.5">
            <Keyboard className="w-4 h-4 text-[#F97316]" />
            Ponchador:
          </span>

          <div className="flex items-center bg-[#0D0F14] border border-[#2B303C] rounded p-0.5 text-[11px]">
            <button
              type="button"
              onClick={() => onChangePunchMode('program_cut')}
              className={`px-2.5 py-1 rounded-xs font-semibold transition-colors ${
                punchMode === 'program_cut'
                  ? 'bg-[#16A34A] text-white'
                  : 'text-[#9CA3AF] hover:text-white'
              }`}
            >
              Corte directo a Programa
            </button>
            <button
              type="button"
              onClick={() => onChangePunchMode('program_auto')}
              className={`px-2.5 py-1 rounded-xs font-semibold transition-colors ${
                punchMode === 'program_auto'
                  ? 'bg-[#2563EB] text-white'
                  : 'text-[#9CA3AF] hover:text-white'
              }`}
            >
              Transición suave a Programa
            </button>
            <button
              type="button"
              onClick={() => onChangePunchMode('preview')}
              className={`px-2.5 py-1 rounded-xs font-semibold transition-colors ${
                punchMode === 'preview'
                  ? 'bg-[#EA580C] text-white'
                  : 'text-[#9CA3AF] hover:text-white'
              }`}
            >
              Cargar en Vista Previa
            </button>
          </div>
        </div>

        {/* Botones de corte / transición */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onTakeCut}
            className="flex items-center gap-1 px-3 py-1 rounded bg-[#EA580C] hover:bg-[#DC2626] text-white text-xs font-bold transition-colors"
          >
            <Scissors className="w-3.5 h-3.5" />
            <span>CORTE DIRECTO</span>
          </button>
          <button
            type="button"
            onClick={onAutoTransition}
            className="flex items-center gap-1 px-3 py-1 rounded bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-bold transition-colors font-mono-tabular"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>
              TRANSICIÓN ({transitionDurationMs}ms)
            </span>
          </button>
          <button
            type="button"
            onClick={onToggleFadeToBlack}
            className={`flex items-center gap-1 px-2.5 py-1 rounded text-xs font-bold border transition-colors ${
              fadeToBlackActive
                ? 'bg-[#DC2626] border-[#F87171] text-white'
                : 'bg-[#1D212B] border-[#323846] text-[#CBD5E1] hover:bg-[#272C39]'
            }`}
          >
            <Moon className="w-3.5 h-3.5" />
            <span>NEGRO</span>
          </button>
        </div>

        {/* Herramientas rápidas de teclas */}
        <div className="flex items-center gap-1.5 text-[11px]">
          <button
            type="button"
            onClick={() => onAutoAssignHotkeys('numbers')}
            title="Asignar teclas 1, 2, 3... en orden a todas las escenas"
            className="px-2 py-1 rounded bg-[#212530] hover:bg-[#2D3342] border border-[#323846] text-[#E5E7EB] font-mono-tabular"
          >
            Números 1-9
          </button>
          <button
            type="button"
            onClick={() => onAutoAssignHotkeys('letters')}
            title="Asignar letras A, B, C... en orden a todas las escenas"
            className="px-2 py-1 rounded bg-[#212530] hover:bg-[#2D3342] border border-[#323846] text-[#E5E7EB] font-mono-tabular"
          >
            Letras A-Z
          </button>
          <button
            type="button"
            onClick={onCreateSceneQuick}
            className="flex items-center gap-1 px-2.5 py-1 rounded bg-[#212530] hover:bg-[#2D3342] border border-[#323846] text-white font-semibold"
          >
            <Plus className="w-3.5 h-3.5 text-[#F97316]" />
            <span>Nueva Escena</span>
          </button>
        </div>
      </div>

      {/* Ponchador de Escenas */}
      <div>
        <div className="flex items-center justify-between gap-2 mb-2">
          <div className="text-xs font-semibold text-[#E5E7EB]">
            Ponchador de Escenas ({scenes.length}) — Haz clic en <span className="text-[#F97316]">+ Tecla</span> o en el número/letra de una escena para cambiar su tecla (0-9 o A-Z) y presiona esa tecla en tu teclado para cambiar al instante
          </div>
          {capturingSceneId && (
            <span className="text-[11px] font-semibold text-[#FDBA74] bg-[#EA580C]/20 border border-[#EA580C] px-2 py-0.5 rounded">
              Presiona cualquier número (0-9) o letra (A-Z), Suprimir para borrar o ESC para cancelar
            </span>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-2.5">
          {scenes.map((scene) => (
            <MultiviewSceneTile
              key={scene.id}
              scene={scene}
              sourcesMap={sourcesMap}
              overlays={overlays}
              activeOverlayIds={activeOverlayIds}
              isPreview={scene.id === previewSceneId}
              isProgram={scene.id === programSceneId}
              isCapturing={capturingSceneId === scene.id}
              punchMode={punchMode}
              onPunch={() => onPunchScene(scene.id)}
              onSendPreview={() => onPunchScene(scene.id, 'preview')}
              onSendProgramCut={() => onPunchScene(scene.id, 'program_cut')}
              onStartCaptureHotkey={() =>
                setCapturingSceneId((prev) => (prev === scene.id ? null : scene.id))
              }
            />
          ))}
        </div>
      </div>

      {/* Entradas Directas */}
      <div>
        <div className="text-xs font-semibold text-[#9CA3AF] mb-2">
          Entradas Directas ({sources.length}) — Haz clic según el modo del Ponchador o usa los botones PREV / PROG
        </div>
        {sources.length === 0 ? (
          <div className="rounded border border-dashed border-[#2A2F3B] bg-[#12141A] px-4 py-5 text-center text-xs text-[#8B93A3]">
            Aún no has agregado fuentes multimedia. Cambia a vista Estudio o agrega cámaras, videos, imágenes o contadores abajo para verlos aquí en Multivista.
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-2.5">
            {sources.map((src, idx) => (
              <MultiviewSourceTile
                key={src.id}
                source={src}
                index={idx}
                inPreview={previewSourceIds.has(src.id)}
                inProgram={programSourceIds.has(src.id)}
                punchMode={punchMode}
                onPunchSource={() =>
                  punchMode === 'preview'
                    ? onSendSourceToPreview(src.id)
                    : onSendSourceToProgram(src.id)
                }
                onSendPreview={() => onSendSourceToPreview(src.id)}
                onSendProgram={() => onSendSourceToProgram(src.id)}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
