import React, { useEffect, useRef, useState } from 'react';
import {
  Plus,
  Play,
  Pause,
  Square,
  RotateCcw,
  Repeat,
  ChevronLeft,
  ChevronRight,
  Trash2,
  SlidersHorizontal,
  Edit3,
  SkipForward,
  SkipBack,
  Film,
  Image as ImageIcon,
  Music,
  Camera,
  Cable,
  Monitor,
  AppWindow,
  Globe,
  Presentation,
  Palette,
  ListMusic,
  Type,
  Clock,
  Timer,
  Volume2,
  VolumeX,
  Zap,
  Sparkles,
  Layers,
  Smartphone,
  Wifi,
} from 'lucide-react';
import { MediaSource, SceneLayer, SourceType } from '../types/studio';
import { renderSourceIntoRect } from '../engine/compositor';

interface InputsDockProps {
  sources: MediaSource[];
  selectedSourceId: string | null;
  previewSourceIds: Set<string>;
  programSourceIds: Set<string>;
  overlays: SceneLayer[];
  activeOverlayIds: string[];
  onToggleSourceOverlaySlot: (sourceId: string, slot: 1 | 2 | 3 | 4) => void;
  onSelectSource: (sourceId: string) => void;
  onOpenAddModal: (presetType?: SourceType) => void;
  onOpenQuickTimer: () => void;
  onOpenBannerModal: () => void;
  onOpenOverlayEffects: () => void;
  showScenesDrawer: boolean;
  onToggleScenesDrawer: () => void;
  onSendSourceToPreview: (sourceId: string) => void;
  onSendSourceToProgram: (sourceId: string) => void;
  onRenameSource: (sourceId: string, name: string) => void;
  onDeleteSource: (sourceId: string) => void;
  onTogglePlay: (sourceId: string) => void;
  onStopSource: (sourceId: string) => void;
  onRestartSource: (sourceId: string) => void;
  onSeekSource: (sourceId: string, time: number) => void;
  onUpdateSource: (sourceId: string, patch: Partial<MediaSource>) => void;
  onEditSourceSettings: (sourceId: string) => void;
}

function formatDuration(sec: number): string {
  if (!Number.isFinite(sec) || sec <= 0) return '00:00';
  const s = Math.floor(sec);
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

function SourceTypeIcon({ type }: { type: SourceType }) {
  const cls = 'w-3 h-3 opacity-85 shrink-0';
  switch (type) {
    case 'video':
      return <Film className={cls} />;
    case 'loop_video':
      return <Repeat className={cls} />;
    case 'image':
      return <ImageIcon className={cls} />;
    case 'audio':
      return <Music className={cls} />;
    case 'camera':
      return <Camera className={cls} />;
    case 'hdmi':
      return <Cable className={cls} />;
    case 'remote_cam':
      return <Smartphone className={cls} />;
    case 'ip_stream':
      return <Wifi className={cls} />;
    case 'screen':
      return <Monitor className={cls} />;
    case 'window':
      return <AppWindow className={cls} />;
    case 'browser':
      return <Globe className={cls} />;
    case 'presentation':
      return <Presentation className={cls} />;
    case 'color':
      return <Palette className={cls} />;
    case 'playlist':
      return <ListMusic className={cls} />;
    case 'text':
      return <Type className={cls} />;
    case 'clock':
      return <Clock className={cls} />;
  }
}

const SourceThumbnailCanvas: React.FC<{ source: MediaSource }> = React.memo(({ source }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sourceRef = useRef(source);
  sourceRef.current = source;
  const visibleRef = useRef(true);
  const drawNowRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    const el = canvasRef.current;
    if (!el) return;

    let active = true;
    let timerId = 0;

    const paint = () => {
      if (!active || !visibleRef.current) return;
      const canvas = canvasRef.current;
      const curr = sourceRef.current;
      if (canvas && curr) {
        const ctx = canvas.getContext('2d', { alpha: false });
        if (ctx) {
          ctx.fillStyle = '#090B0E';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          renderSourceIntoRect(ctx, curr, canvas.width, canvas.height);
        }
      }
    };

    const scheduleNext = () => {
      if (!active) return;
      const curr = sourceRef.current;
      const isLiveVideo =
        curr.type === 'camera' ||
        curr.type === 'hdmi' ||
        curr.type === 'remote_cam' ||
        curr.type === 'ip_stream' ||
        curr.type === 'screen' ||
        curr.type === 'window' ||
        ((curr.type === 'video' || curr.type === 'loop_video' || curr.type === 'playlist') &&
          curr.playback.playing) ||
        (curr.type === 'clock' && (curr.clockConfig?.running || curr.clockConfig?.mode === 'clock'));

      const delay = isLiveVideo ? 160 : 900;
      timerId = window.setTimeout(() => {
        paint();
        scheduleNext();
      }, delay);
    };

    drawNowRef.current = paint;

    let observer: IntersectionObserver | null = null;
    if (typeof IntersectionObserver === 'function') {
      observer = new IntersectionObserver(
        (entries) => {
          visibleRef.current = Boolean(entries[0]?.isIntersecting);
          if (visibleRef.current) paint();
        },
        { threshold: 0.05 }
      );
      observer.observe(el);
    }

    paint();
    scheduleNext();

    return () => {
      active = false;
      drawNowRef.current = null;
      window.clearTimeout(timerId);
      observer?.disconnect();
    };
  }, [source.id]);

  // Repaint immediately on static edits (text/color/slide/status changes) without recreating timers
  useEffect(() => {
    drawNowRef.current?.();
  }, [
    source.name,
    source.status,
    source.textConfig,
    source.colorConfig,
    source.clockConfig?.remainingSeconds,
    source.clockConfig?.elapsedSeconds,
    source.presentationConfig?.currentIndex,
    source.playlistConfig?.currentIndex,
    source.cameraConfig?.mirrorX,
    source.cameraConfig?.flipY,
  ]);

  return (
    <canvas
      ref={canvasRef}
      width={224}
      height={126}
      className="w-full aspect-video bg-[#090B0E] block"
    />
  );
});

export const InputsDock: React.FC<InputsDockProps> = React.memo(({
  sources,
  selectedSourceId,
  previewSourceIds,
  programSourceIds,
  overlays,
  activeOverlayIds,
  onToggleSourceOverlaySlot,
  onSelectSource,
  onOpenAddModal,
  onOpenQuickTimer,
  onOpenBannerModal,
  onOpenOverlayEffects,
  showScenesDrawer,
  onToggleScenesDrawer,
  onSendSourceToPreview,
  onSendSourceToProgram,
  onRenameSource,
  onDeleteSource,
  onTogglePlay,
  onStopSource,
  onRestartSource,
  onSeekSource,
  onUpdateSource,
  onEditSourceSettings,
}) => {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState('');
  const [filterType, setFilterType] = useState<'all' | 'media' | 'live' | 'graphics'>('all');

  const filtered = sources.filter((s) => {
    if (filterType === 'all') return true;
    if (filterType === 'media')
      return ['video', 'loop_video', 'audio', 'image', 'playlist', 'presentation'].includes(s.type);
    if (filterType === 'live')
      return ['camera', 'hdmi', 'remote_cam', 'ip_stream', 'screen', 'window', 'browser'].includes(s.type);
    return ['text', 'clock', 'color'].includes(s.type);
  });

  return (
    <section className="flex-1 min-w-0 bg-[#14171D] flex flex-col h-full min-h-0 select-none">
      {/* Barra de Entradas vMix */}
      <div className="h-8 px-2.5 bg-[#1D2129] border-b border-[#2A2F3A] flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-[11px] font-bold text-[#F3F4F6] tracking-wide uppercase whitespace-nowrap">
            Entradas ({sources.length})
          </span>

          <div className="flex items-center gap-0.5 bg-[#111318] p-0.5 rounded-xs border border-[#2B303C]">
            {(
              [
                { id: 'all', label: 'Todas' },
                { id: 'media', label: 'Multimedia' },
                { id: 'live', label: 'Cámaras' },
                { id: 'graphics', label: 'Gráficos' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilterType(tab.id)}
                className={`px-2 py-0.5 rounded-xs text-[10px] font-medium transition-colors whitespace-nowrap ${
                  filterType === tab.id
                    ? 'bg-[#2B313E] text-white'
                    : 'text-[#9CA3AF] hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0 overflow-x-auto">
          <button
            type="button"
            onClick={onToggleScenesDrawer}
            title="Mostrar u ocultar panel lateral de Escenas y Capas"
            className={`flex items-center gap-1 px-2 py-1 rounded-xs border text-[11px] font-medium whitespace-nowrap ${
              showScenesDrawer
                ? 'bg-[#2B3345] border-[#3B82F6] text-white'
                : 'bg-[#242833] hover:bg-[#303645] border-[#363C4B] text-[#CBD5E1]'
            }`}
          >
            <Layers className="w-3 h-3 text-[#60A5FA]" />
            <span>Escenas / Capas</span>
          </button>

          <button
            type="button"
            onClick={onOpenOverlayEffects}
            title="Configurar efectos de entrada y salida de Overlays 1-4"
            className="flex items-center gap-1 px-2 py-1 rounded-xs bg-[#242833] hover:bg-[#303645] border border-[#363C4B] text-white text-[11px] font-medium whitespace-nowrap"
          >
            <SlidersHorizontal className="w-3 h-3 text-[#F97316]" />
            <span>Efectos Overlay</span>
          </button>

          <button
            type="button"
            onClick={onOpenBannerModal}
            className="flex items-center gap-1 px-2 py-1 rounded-xs bg-[#16A34A] hover:bg-[#15803D] text-white text-[11px] font-bold whitespace-nowrap"
          >
            <Sparkles className="w-3 h-3" />
            <span>+ Cinta / Anuncio</span>
          </button>

          <button
            type="button"
            onClick={onOpenQuickTimer}
            className="flex items-center gap-1 px-2 py-1 rounded-xs bg-[#242833] hover:bg-[#303645] border border-[#363C4B] text-white text-[11px] font-medium whitespace-nowrap"
          >
            <Timer className="w-3 h-3 text-[#F97316]" />
            <span>Reloj / Regresiva</span>
          </button>

          <button
            type="button"
            onClick={() => onOpenAddModal()}
            className="flex items-center gap-1 px-2.5 py-1 rounded-xs bg-[#EA580C] hover:bg-[#DC2626] text-white text-[11px] font-bold whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Agregar Entrada</span>
          </button>
        </div>
      </div>

      {/* Carril horizontal / rejilla compacta estilo vMix */}
      <div className="flex-1 overflow-x-auto overflow-y-auto p-2 flex flex-wrap content-start gap-2 min-h-0">
        {filtered.length === 0 ? (
          <div className="w-full h-full flex flex-col items-center justify-center text-xs text-[#8B93A3] gap-2.5 py-6">
            <span>
              {sources.length === 0
                ? 'Agrega entradas de video, cámara, imagen, audio o cuenta regresiva (100% local):'
                : 'No hay entradas en esta categoría.'}
            </span>
            <div className="flex flex-wrap items-center justify-center gap-1.5">
              <button
                type="button"
                onClick={() => onOpenAddModal('video')}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xs bg-[#222630] hover:bg-[#2F3544] border border-[#343B4A] text-white text-xs"
              >
                <Film className="w-3.5 h-3.5 text-[#F97316]" />
                <span>Video</span>
              </button>
              <button
                type="button"
                onClick={() => onOpenAddModal('image')}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xs bg-[#222630] hover:bg-[#2F3544] border border-[#343B4A] text-white text-xs"
              >
                <ImageIcon className="w-3.5 h-3.5 text-[#F97316]" />
                <span>Imagen</span>
              </button>
              <button
                type="button"
                onClick={() => onOpenAddModal('camera')}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xs bg-[#222630] hover:bg-[#2F3544] border border-[#343B4A] text-white text-xs"
              >
                <Camera className="w-3.5 h-3.5 text-[#22C55E]" />
                <span>Cámara / HDMI</span>
              </button>
              <button
                type="button"
                onClick={onOpenQuickTimer}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xs bg-[#222630] hover:bg-[#2F3544] border border-[#343B4A] text-white text-xs"
              >
                <Timer className="w-3.5 h-3.5 text-[#F97316]" />
                <span>Cuenta Regresiva</span>
              </button>
              <button
                type="button"
                onClick={onOpenBannerModal}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xs bg-[#16A34A]/20 hover:bg-[#16A34A]/35 border border-[#16A34A]/60 text-white text-xs font-semibold"
              >
                <Sparkles className="w-3.5 h-3.5 text-[#4ADE80]" />
                <span>Cinta / Anuncio Overlay</span>
              </button>
              <button
                type="button"
                onClick={() => onOpenAddModal('text')}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xs bg-[#222630] hover:bg-[#2F3544] border border-[#343B4A] text-white text-xs"
              >
                <Type className="w-3.5 h-3.5 text-[#93C5FD]" />
                <span>Título / Texto</span>
              </button>
            </div>
          </div>
        ) : (
          filtered.map((src, idx) => {
            const inputNumber = sources.findIndex((s) => s.id === src.id) + 1 || idx + 1;
            const inProgram = programSourceIds.has(src.id);
            const inPreview = previewSourceIds.has(src.id);
            const isSelected = selectedSourceId === src.id;
            const isPlayable =
              src.type === 'video' ||
              src.type === 'loop_video' ||
              src.type === 'audio' ||
              src.type === 'playlist';

            return (
              <div
                key={src.id}
                onClick={() => {
                  onSelectSource(src.id);
                  onSendSourceToPreview(src.id);
                }}
                onDoubleClick={() => onSendSourceToProgram(src.id)}
                title="Clic: cargar en Vista Previa · Doble clic: corte directo a Programa"
                className={`w-[202px] shrink-0 rounded-xs bg-[#1A1D24] border flex flex-col justify-between overflow-hidden transition-colors cursor-pointer ${
                  inProgram
                    ? 'border-[#16A34A]'
                    : inPreview
                    ? 'border-[#EA580C]'
                    : isSelected
                    ? 'border-[#64748B]'
                    : 'border-[#2A2F3A] hover:border-[#475569]'
                }`}
              >
                {/* Barra superior estilo vMix: Número + Nombre + Ajustes */}
                <div
                  className={`h-6 px-1.5 flex items-center justify-between gap-1 text-[11px] font-semibold ${
                    inProgram
                      ? 'bg-[#15803D] text-white'
                      : inPreview
                      ? 'bg-[#C2410C] text-white'
                      : 'bg-[#232732] text-[#E5E7EB]'
                  }`}
                >
                  <div className="flex items-center gap-1 min-w-0 flex-1">
                    <span className="px-1 rounded-xs bg-black/30 font-mono-tabular text-[10px] shrink-0">
                      {inputNumber}
                    </span>
                    <SourceTypeIcon type={src.type} />
                    {editingId === src.id ? (
                      <input
                        type="text"
                        value={draftName}
                        autoFocus
                        onClick={(e) => e.stopPropagation()}
                        onChange={(e) => setDraftName(e.target.value)}
                        onBlur={() => {
                          if (draftName.trim()) onRenameSource(src.id, draftName.trim());
                          setEditingId(null);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            if (draftName.trim()) onRenameSource(src.id, draftName.trim());
                            setEditingId(null);
                          }
                          if (e.key === 'Escape') setEditingId(null);
                        }}
                        className="w-full px-1 bg-[#0E1015] border border-[#F97316] rounded-xs text-[10px] text-white outline-none"
                      />
                    ) : (
                      <span className="truncate" title={src.name}>
                        {src.name}
                      </span>
                    )}
                  </div>

                  <div
                    className="flex items-center gap-0.5 shrink-0"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      title="Renombrar entrada"
                      onClick={() => {
                        setEditingId(src.id);
                        setDraftName(src.name);
                      }}
                      className="p-0.5 rounded-xs hover:bg-black/30 text-current opacity-80 hover:opacity-100"
                    >
                      <Edit3 className="w-2.5 h-2.5" />
                    </button>
                    <button
                      type="button"
                      title="Configuración de entrada"
                      onClick={() => onEditSourceSettings(src.id)}
                      className="p-0.5 rounded-xs hover:bg-black/30 text-current opacity-80 hover:opacity-100"
                    >
                      <SlidersHorizontal className="w-2.5 h-2.5" />
                    </button>
                    <button
                      type="button"
                      title="Eliminar entrada"
                      onClick={() => onDeleteSource(src.id)}
                      className="p-0.5 rounded-xs hover:bg-[#DC2626] text-current opacity-80 hover:opacity-100"
                    >
                      <Trash2 className="w-2.5 h-2.5" />
                    </button>
                  </div>
                </div>

                {/* Monitor miniatura 16:9 */}
                <div className="relative bg-black">
                  <SourceThumbnailCanvas source={src} />
                </div>

                {/* Controles vMix debajo de la miniatura */}
                <div
                  className="p-1.5 flex flex-col gap-1 bg-[#161920]"
                  onClick={(e) => e.stopPropagation()}
                >
                  {isPlayable && (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        title={src.playback.playing ? 'Pausar' : 'Reproducir'}
                        onClick={() => onTogglePlay(src.id)}
                        className="p-1 rounded-xs bg-[#242834] hover:bg-[#313746] text-white"
                      >
                        {src.playback.playing ? (
                          <Pause className="w-2.5 h-2.5" />
                        ) : (
                          <Play className="w-2.5 h-2.5" />
                        )}
                      </button>
                      <button
                        type="button"
                        title="Detener"
                        onClick={() => onStopSource(src.id)}
                        className="p-1 rounded-xs bg-[#242834] hover:bg-[#313746] text-[#D1D5DB]"
                      >
                        <Square className="w-2.5 h-2.5" />
                      </button>
                      <button
                        type="button"
                        title="Reiniciar"
                        onClick={() => onRestartSource(src.id)}
                        className="p-1 rounded-xs bg-[#242834] hover:bg-[#313746] text-[#D1D5DB]"
                      >
                        <RotateCcw className="w-2.5 h-2.5" />
                      </button>
                      <input
                        type="range"
                        min={0}
                        max={Math.max(1, src.playback.duration || 1)}
                        step={0.1}
                        value={src.playback.currentTime}
                        onChange={(e) => onSeekSource(src.id, parseFloat(e.target.value))}
                        className="studio-slider flex-1 min-w-0"
                      />
                      <span className="text-[9px] font-mono-tabular text-[#9CA3AF] shrink-0">
                        {formatDuration(src.playback.currentTime)}
                      </span>
                      <button
                        type="button"
                        title="Bucle"
                        onClick={() =>
                          onUpdateSource(src.id, {
                            playback: { ...src.playback, loop: !src.playback.loop },
                          })
                        }
                        className={`p-1 rounded-xs ${
                          src.playback.loop
                            ? 'bg-[#EA580C]/30 text-[#FDBA74]'
                            : 'bg-[#242834] text-[#8B93A3]'
                        }`}
                      >
                        <Repeat className="w-2.5 h-2.5" />
                      </button>
                    </div>
                  )}

                  {src.type === 'playlist' && src.playlistConfig && (
                    <div className="flex items-center justify-between bg-[#111318] rounded-xs px-1 py-0.5 text-[10px]">
                      <button
                        type="button"
                        onClick={() => {
                          const len = src.playlistConfig!.items.length;
                          if (!len) return;
                          const prev = (src.playlistConfig!.currentIndex - 1 + len) % len;
                          onUpdateSource(src.id, {
                            playlistConfig: { ...src.playlistConfig!, currentIndex: prev },
                          });
                        }}
                        className="p-0.5 hover:text-white text-[#CBD5E1]"
                      >
                        <SkipBack className="w-3 h-3" />
                      </button>
                      <span className="font-mono-tabular text-[#9CA3AF]">
                        Lista {src.playlistConfig.currentIndex + 1}/{src.playlistConfig.items.length}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          const len = src.playlistConfig!.items.length;
                          if (!len) return;
                          const next = (src.playlistConfig!.currentIndex + 1) % len;
                          onUpdateSource(src.id, {
                            playlistConfig: { ...src.playlistConfig!, currentIndex: next },
                          });
                        }}
                        className="p-0.5 hover:text-white text-[#CBD5E1]"
                      >
                        <SkipForward className="w-3 h-3" />
                      </button>
                    </div>
                  )}

                  {src.type === 'presentation' && src.presentationConfig && (
                    <div className="flex items-center justify-between bg-[#111318] rounded-xs px-1 py-0.5 text-[10px]">
                      <button
                        type="button"
                        onClick={() => {
                          const len = src.presentationConfig!.slides.length;
                          if (!len) return;
                          onUpdateSource(src.id, {
                            presentationConfig: {
                              ...src.presentationConfig!,
                              currentIndex: Math.max(0, src.presentationConfig!.currentIndex - 1),
                            },
                          });
                        }}
                        className="p-0.5 rounded-xs bg-[#242834] text-white"
                      >
                        <ChevronLeft className="w-3 h-3" />
                      </button>
                      <span className="font-mono-tabular text-[#D1D5DB]">
                        {src.presentationConfig.currentIndex + 1}/{src.presentationConfig.slides.length}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          const len = src.presentationConfig!.slides.length;
                          if (!len) return;
                          onUpdateSource(src.id, {
                            presentationConfig: {
                              ...src.presentationConfig!,
                              currentIndex: Math.min(len - 1, src.presentationConfig!.currentIndex + 1),
                            },
                          });
                        }}
                        className="p-0.5 rounded-xs bg-[#242834] text-white"
                      >
                        <ChevronRight className="w-3 h-3" />
                      </button>
                    </div>
                  )}

                  {src.type === 'clock' &&
                    src.clockConfig &&
                    src.clockConfig.mode !== 'clock' &&
                    src.clockConfig.mode !== 'target_time' && (
                      <div className="flex items-center justify-between gap-1 bg-[#111318] rounded-xs px-1 py-0.5">
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateSource(src.id, {
                              clockConfig: {
                                ...src.clockConfig!,
                                running: !src.clockConfig!.running,
                              },
                            })
                          }
                          className="px-1.5 py-0.5 rounded-xs bg-[#242834] hover:bg-[#313746] text-[10px] text-white flex items-center gap-1"
                        >
                          {src.clockConfig.running ? (
                            <>
                              <Pause className="w-2.5 h-2.5" /> Pausa
                            </>
                          ) : (
                            <>
                              <Play className="w-2.5 h-2.5" /> Iniciar
                            </>
                          )}
                        </button>
                        {src.clockConfig.mode === 'countdown' && (
                          <div className="flex items-center gap-0.5">
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateSource(src.id, {
                                  clockConfig: {
                                    ...src.clockConfig!,
                                    remainingSeconds: Math.max(
                                      0,
                                      src.clockConfig!.remainingSeconds - 60
                                    ),
                                  },
                                })
                              }
                              className="px-1 py-0.5 rounded-xs bg-[#242834] text-[9px] font-mono-tabular text-[#D1D5DB]"
                            >
                              -1m
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateSource(src.id, {
                                  clockConfig: {
                                    ...src.clockConfig!,
                                    remainingSeconds: src.clockConfig!.remainingSeconds + 60,
                                    countdownSeconds: Math.max(
                                      src.clockConfig!.countdownSeconds,
                                      src.clockConfig!.remainingSeconds + 60
                                    ),
                                  },
                                })
                              }
                              className="px-1 py-0.5 rounded-xs bg-[#242834] text-[9px] font-mono-tabular text-[#D1D5DB]"
                            >
                              +1m
                            </button>
                          </div>
                        )}
                      </div>
                    )}

                  {/* Fila de acción rápida estilo vMix: Corte, Prev, Overlays 1-2-3-4 y Audio */}
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => onSendSourceToProgram(src.id)}
                      title="Corte directo a Programa"
                      className={`px-1.5 py-0.5 rounded-xs text-[10px] font-bold flex items-center gap-0.5 border transition-colors ${
                        inProgram
                          ? 'bg-[#16A34A] border-[#22C55E] text-white'
                          : 'bg-[#242834] hover:bg-[#16A34A] border-[#343B4A] text-[#E5E7EB] hover:text-white'
                      }`}
                    >
                      <Zap className="w-2.5 h-2.5" />
                      <span>PGM</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onSendSourceToPreview(src.id)}
                      title="Enviar a Vista Previa"
                      className={`px-1.5 py-0.5 rounded-xs text-[10px] font-bold border transition-colors ${
                        inPreview
                          ? 'bg-[#EA580C] border-[#F97316] text-white'
                          : 'bg-[#242834] hover:bg-[#EA580C] border-[#343B4A] text-[#E5E7EB] hover:text-white'
                      }`}
                    >
                      PVW
                    </button>

                    {/* Botones de Superposición 1 2 3 4 estilo vMix */}
                    <div className="flex items-center gap-0.5 flex-1 justify-end">
                      {([1, 2, 3, 4] as const).map((slot) => {
                        const slotId = `ov_slot_${slot}`;
                        const assigned = overlays.find((o) => o.id === slotId);
                        const isThisActive =
                          assigned?.sourceId === src.id &&
                          activeOverlayIds.includes(slotId);
                        return (
                          <button
                            key={slot}
                            type="button"
                            onClick={() => onToggleSourceOverlaySlot(src.id, slot)}
                            title={`Superponer esta entrada en Canal ${slot} sobre Programa`}
                            className={`w-4 h-5 rounded-xs text-[9px] font-mono-tabular font-bold border transition-colors ${
                              isThisActive
                                ? 'bg-[#16A34A] border-[#22C55E] text-white'
                                : 'bg-[#1E222C] hover:bg-[#313847] border-[#323846] text-[#9CA3AF] hover:text-white'
                            }`}
                          >
                            {slot}
                          </button>
                        );
                      })}

                      <button
                        type="button"
                        onClick={() =>
                          onUpdateSource(src.id, {
                            audio: { ...src.audio, muted: !src.audio.muted },
                          })
                        }
                        title={src.audio.muted ? 'Activar audio' : 'Silenciar audio'}
                        className={`p-0.5 rounded-xs border ${
                          src.audio.muted
                            ? 'bg-[#DC2626] border-[#EF4444] text-white'
                            : 'bg-[#1E222C] border-[#323846] text-[#9CA3AF] hover:text-white'
                        }`}
                      >
                        {src.audio.muted ? (
                          <VolumeX className="w-3 h-3" />
                        ) : (
                          <Volume2 className="w-3 h-3" />
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </section>
  );
});
