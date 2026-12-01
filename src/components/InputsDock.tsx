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
} from 'lucide-react';
import { MediaSource, SourceType } from '../types/studio';
import { renderSourceIntoRect } from '../engine/compositor';

interface InputsDockProps {
  sources: MediaSource[];
  selectedSourceId: string | null;
  previewSourceIds: Set<string>;
  programSourceIds: Set<string>;
  onSelectSource: (sourceId: string) => void;
  onOpenAddModal: (presetType?: SourceType) => void;
  onOpenQuickTimer: () => void;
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
  const cls = 'w-3 h-3 text-[#9CA3AF] shrink-0';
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

const SourceThumbnailCanvas: React.FC<{ source: MediaSource }> = ({ source }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    let active = true;
    let timerId = 0;

    const draw = () => {
      if (!active) return;
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.clearRect(0, 0, canvas.width, canvas.height);
          ctx.fillStyle = '#0B0C10';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          renderSourceIntoRect(ctx, source, canvas.width, canvas.height);
        }
      }
      timerId = window.setTimeout(draw, 200); // 5fps for crisp thumbnails without burning CPU
    };
    draw();

    return () => {
      active = false;
      window.clearTimeout(timerId);
    };
  }, [source]);

  return (
    <canvas
      ref={canvasRef}
      width={224}
      height={126}
      className="w-full aspect-video bg-[#0B0C10] rounded-xs object-cover"
    />
  );
};

export const InputsDock: React.FC<InputsDockProps> = ({
  sources,
  selectedSourceId,
  previewSourceIds,
  programSourceIds,
  onSelectSource,
  onOpenAddModal,
  onOpenQuickTimer,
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
      return ['camera', 'hdmi', 'screen', 'window', 'browser'].includes(s.type);
    return ['text', 'clock', 'color'].includes(s.type);
  });

  return (
    <section className="h-[250px] shrink-0 bg-[#14161B] border-t border-[#2A2E37] flex flex-col select-none">
      {/* Header Bar */}
      <div className="h-9 px-3 bg-[#1A1D24] border-b border-[#2A2E37] flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3">
          <span className="text-xs font-semibold text-[#F3F4F6] tracking-wide">
            Fuentes y Entradas ({sources.length})
          </span>

          <div className="flex items-center gap-1 bg-[#111317] p-0.5 rounded border border-[#2A2E37]">
            {(
              [
                { id: 'all', label: 'Todas' },
                { id: 'media', label: 'Multimedia' },
                { id: 'live', label: 'Cámaras / Captura' },
                { id: 'graphics', label: 'Textos / Gráficos' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilterType(tab.id)}
                className={`px-2 py-0.5 rounded text-[11px] font-medium transition-colors whitespace-nowrap ${
                  filterType === tab.id
                    ? 'bg-[#262A34] text-white'
                    : 'text-[#9CA3AF] hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenQuickTimer}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#232732] hover:bg-[#2F3544] border border-[#353B4A] text-white text-xs font-medium transition-colors whitespace-nowrap shrink-0"
          >
            <Timer className="w-3.5 h-3.5 text-[#F97316]" />
            <span>Cuenta Regresiva / Reloj</span>
          </button>

          <button
            type="button"
            onClick={() => onOpenAddModal()}
            className="flex items-center gap-1.5 px-3 py-1 rounded bg-[#EA580C] hover:bg-[#DC2626] text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Agregar Fuente</span>
          </button>
        </div>
      </div>

      {/* Horizontal Inputs Grid / Strip */}
      <div className="flex-1 overflow-x-auto overflow-y-hidden p-2 flex gap-2 items-stretch">
        {filtered.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center text-xs text-[#8B93A3] gap-2.5">
            <span>
              {sources.length === 0
                ? 'Espacio limpio y local. Agrega tus propios videos, imágenes, cámaras o cuentas regresivas:'
                : 'No hay fuentes en esta categoría.'}
            </span>
            <div className="flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => onOpenAddModal('video')}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#232732] hover:bg-[#2F3544] border border-[#353B4A] text-white text-xs"
              >
                <Film className="w-3.5 h-3.5 text-[#F97316]" />
                <span>Video local</span>
              </button>
              <button
                type="button"
                onClick={() => onOpenAddModal('image')}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#232732] hover:bg-[#2F3544] border border-[#353B4A] text-white text-xs"
              >
                <ImageIcon className="w-3.5 h-3.5 text-[#F97316]" />
                <span>Imagen</span>
              </button>
              <button
                type="button"
                onClick={() => onOpenAddModal('camera')}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#232732] hover:bg-[#2F3544] border border-[#353B4A] text-white text-xs"
              >
                <Camera className="w-3.5 h-3.5 text-[#22C55E]" />
                <span>Cámara / HDMI</span>
              </button>
              <button
                type="button"
                onClick={onOpenQuickTimer}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#232732] hover:bg-[#2F3544] border border-[#353B4A] text-white text-xs"
              >
                <Timer className="w-3.5 h-3.5 text-[#F97316]" />
                <span>Cuenta Regresiva</span>
              </button>
              <button
                type="button"
                onClick={() => onOpenAddModal('text')}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#232732] hover:bg-[#2F3544] border border-[#353B4A] text-white text-xs"
              >
                <Type className="w-3.5 h-3.5 text-[#93C5FD]" />
                <span>Texto</span>
              </button>
            </div>
          </div>
        ) : (
          filtered.map((src) => {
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
                onClick={() => onSelectSource(src.id)}
                className={`w-[216px] shrink-0 rounded bg-[#1A1D24] border flex flex-col justify-between overflow-hidden transition-colors cursor-pointer ${
                  inProgram
                    ? 'border-[#16A34A]'
                    : inPreview
                    ? 'border-[#EA580C]'
                    : isSelected
                    ? 'border-[#64748B]'
                    : 'border-[#2A2E37] hover:border-[#3B4252]'
                }`}
              >
                {/* Card Top Header */}
                <div
                  className={`h-6 px-2 flex items-center justify-between gap-1 text-[11px] ${
                    inProgram
                      ? 'bg-[#16A34A]/25 text-white'
                      : inPreview
                      ? 'bg-[#EA580C]/25 text-white'
                      : 'bg-[#20242D] text-[#E5E7EB]'
                  }`}
                >
                  <div className="flex items-center gap-1.5 min-w-0 flex-1">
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
                        className="w-full px-1 bg-[#111317] border border-[#F97316] rounded text-[11px] text-white outline-none"
                      />
                    ) : (
                      <span className="truncate font-medium" title={src.name}>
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
                      title="Renombrar fuente"
                      onClick={() => {
                        setEditingId(src.id);
                        setDraftName(src.name);
                      }}
                      className="p-0.5 rounded hover:bg-black/30 text-[#9CA3AF] hover:text-white"
                    >
                      <Edit3 className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      title="Configurar fuente"
                      onClick={() => onEditSourceSettings(src.id)}
                      className="p-0.5 rounded hover:bg-black/30 text-[#9CA3AF] hover:text-white"
                    >
                      <SlidersHorizontal className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      title="Eliminar fuente"
                      onClick={() => onDeleteSource(src.id)}
                      className="p-0.5 rounded hover:bg-[#DC2626] text-[#9CA3AF] hover:text-white"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </div>

                {/* Live Thumbnail */}
                <div className="px-1.5 pt-1.5 relative">
                  <SourceThumbnailCanvas source={src} />
                  {(inProgram || inPreview) && (
                    <span
                      className={`absolute top-2.5 left-2.5 px-1.5 py-0.5 rounded-xs text-[9px] font-bold tracking-wider ${
                        inProgram ? 'bg-[#16A34A] text-white' : 'bg-[#EA580C] text-white'
                      }`}
                    >
                      {inProgram ? 'PROG' : 'PREV'}
                    </span>
                  )}
                </div>

                {/* Source-specific inline controls */}
                <div
                  className="px-1.5 py-1 flex flex-col gap-1"
                  onClick={(e) => e.stopPropagation()}
                >
                  {isPlayable && (
                    <>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="range"
                          min={0}
                          max={Math.max(1, src.playback.duration || 1)}
                          step={0.1}
                          value={src.playback.currentTime}
                          onChange={(e) => onSeekSource(src.id, parseFloat(e.target.value))}
                          className="studio-slider flex-1"
                        />
                        <span className="text-[10px] font-mono-tabular text-[#9CA3AF] shrink-0">
                          {formatDuration(src.playback.currentTime)}/{formatDuration(src.playback.duration)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-1">
                        <div className="flex items-center gap-0.5">
                          <button
                            type="button"
                            title={src.playback.playing ? 'Pausar' : 'Reproducir'}
                            onClick={() => onTogglePlay(src.id)}
                            className="p-1 rounded bg-[#232732] hover:bg-[#313746] text-white"
                          >
                            {src.playback.playing ? (
                              <Pause className="w-3 h-3" />
                            ) : (
                              <Play className="w-3 h-3" />
                            )}
                          </button>
                          <button
                            type="button"
                            title="Detener"
                            onClick={() => onStopSource(src.id)}
                            className="p-1 rounded bg-[#232732] hover:bg-[#313746] text-[#D1D5DB]"
                          >
                            <Square className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            title="Reiniciar"
                            onClick={() => onRestartSource(src.id)}
                            className="p-1 rounded bg-[#232732] hover:bg-[#313746] text-[#D1D5DB]"
                          >
                            <RotateCcw className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            title="Bucle continuo"
                            onClick={() =>
                              onUpdateSource(src.id, {
                                playback: { ...src.playback, loop: !src.playback.loop },
                              })
                            }
                            className={`p-1 rounded ${
                              src.playback.loop
                                ? 'bg-[#EA580C]/30 text-[#FDBA74]'
                                : 'bg-[#232732] text-[#8B93A3]'
                            }`}
                          >
                            <Repeat className="w-3 h-3" />
                          </button>
                        </div>

                        {src.type === 'playlist' && src.playlistConfig && (
                          <div className="flex items-center gap-0.5">
                            <button
                              type="button"
                              title="Anterior en lista"
                              onClick={() => {
                                const len = src.playlistConfig!.items.length;
                                if (!len) return;
                                const prev =
                                  (src.playlistConfig!.currentIndex - 1 + len) % len;
                                onUpdateSource(src.id, {
                                  playlistConfig: {
                                    ...src.playlistConfig!,
                                    currentIndex: prev,
                                  },
                                });
                              }}
                              className="p-1 rounded bg-[#232732] hover:bg-[#313746] text-[#D1D5DB]"
                            >
                              <SkipBack className="w-3 h-3" />
                            </button>
                            <span className="text-[10px] font-mono-tabular text-[#9CA3AF] px-0.5">
                              {src.playlistConfig.currentIndex + 1}/{src.playlistConfig.items.length}
                            </span>
                            <button
                              type="button"
                              title="Siguiente en lista"
                              onClick={() => {
                                const len = src.playlistConfig!.items.length;
                                if (!len) return;
                                const next = (src.playlistConfig!.currentIndex + 1) % len;
                                onUpdateSource(src.id, {
                                  playlistConfig: {
                                    ...src.playlistConfig!,
                                    currentIndex: next,
                                  },
                                });
                              }}
                              className="p-1 rounded bg-[#232732] hover:bg-[#313746] text-[#D1D5DB]"
                            >
                              <SkipForward className="w-3 h-3" />
                            </button>
                          </div>
                        )}
                      </div>
                    </>
                  )}

                  {src.type === 'presentation' && src.presentationConfig && (
                    <div className="flex items-center justify-between gap-1 bg-[#14161B] rounded px-1.5 py-1">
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
                        className="p-1 rounded bg-[#232732] hover:bg-[#313746] text-white"
                      >
                        <ChevronLeft className="w-3 h-3" />
                      </button>
                      <span className="text-[11px] font-mono-tabular text-[#D1D5DB]">
                        Diap. {src.presentationConfig.currentIndex + 1} /{' '}
                        {src.presentationConfig.slides.length}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          const len = src.presentationConfig!.slides.length;
                          if (!len) return;
                          onUpdateSource(src.id, {
                            presentationConfig: {
                              ...src.presentationConfig!,
                              currentIndex: Math.min(
                                len - 1,
                                src.presentationConfig!.currentIndex + 1
                              ),
                            },
                          });
                        }}
                        className="p-1 rounded bg-[#232732] hover:bg-[#313746] text-white"
                      >
                        <ChevronRight className="w-3 h-3" />
                      </button>
                    </div>
                  )}

                  {src.type === 'clock' && src.clockConfig && src.clockConfig.mode !== 'clock' && src.clockConfig.mode !== 'target_time' && (
                    <div className="flex items-center justify-between gap-1 bg-[#14161B] rounded px-1 py-1">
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
                        className="px-1.5 py-0.5 rounded bg-[#232732] hover:bg-[#313746] text-[10px] text-white flex items-center gap-1"
                      >
                        {src.clockConfig.running ? (
                          <>
                            <Pause className="w-3 h-3" /> Pausar
                          </>
                        ) : (
                          <>
                            <Play className="w-3 h-3" /> Iniciar
                          </>
                        )}
                      </button>
                      {src.clockConfig.mode === 'countdown' && (
                        <div className="flex items-center gap-0.5">
                          <button
                            type="button"
                            title="Restar 1 minuto"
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
                            className="px-1.5 py-0.5 rounded bg-[#232732] hover:bg-[#313746] text-[10px] font-mono-tabular text-[#D1D5DB]"
                          >
                            -1m
                          </button>
                          <button
                            type="button"
                            title="Sumar 1 minuto"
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
                            className="px-1.5 py-0.5 rounded bg-[#232732] hover:bg-[#313746] text-[10px] font-mono-tabular text-[#D1D5DB]"
                          >
                            +1m
                          </button>
                        </div>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateSource(src.id, {
                            clockConfig: {
                              ...src.clockConfig!,
                              running: false,
                              remainingSeconds: src.clockConfig!.countdownSeconds,
                              elapsedSeconds: 0,
                            },
                          })
                        }
                        className="px-1.5 py-0.5 rounded bg-[#232732] hover:bg-[#313746] text-[10px] text-[#D1D5DB]"
                      >
                        Reiniciar
                      </button>
                    </div>
                  )}

                  {/* Botones rápidos de envío: Vista Previa / Programa */}
                  <div className="grid grid-cols-2 gap-1 pt-0.5">
                    <button
                      type="button"
                      onClick={() => onSendSourceToPreview(src.id)}
                      className="py-1 rounded bg-[#242833] hover:bg-[#EA580C] text-[#E5E7EB] hover:text-white text-[10px] font-bold tracking-wide transition-colors"
                    >
                      VISTA PREVIA
                    </button>
                    <button
                      type="button"
                      onClick={() => onSendSourceToProgram(src.id)}
                      className="py-1 rounded bg-[#242833] hover:bg-[#16A34A] text-[#E5E7EB] hover:text-white text-[10px] font-bold tracking-wide transition-colors"
                    >
                      PROGRAMA
                    </button>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </section>
  );
};
