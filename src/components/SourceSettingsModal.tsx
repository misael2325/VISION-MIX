import React, { useState } from 'react';
import {
  X,
  ArrowUp,
  ArrowDown,
  Trash2,
  Plus,
  RefreshCw,
  Wifi,
  Copy,
  Check,
  ExternalLink,
  MonitorUp,
} from 'lucide-react';
import { MediaSource, PlaylistItem } from '../types/studio';
import { saveMediaBlob } from '../engine/mediaStorage';
import { mediaRegistry } from '../engine/mediaRegistry';
import { captureExternalWindowStream, connectWhepStream } from '../engine/webrtcEngine';
import { QrCodeBox } from './QrCodeBox';

interface SourceSettingsModalProps {
  source: MediaSource | null;
  onClose: () => void;
  onUpdateSource: (sourceId: string, patch: Partial<MediaSource>) => void;
  onOpenCameraBroadcast?: (sourceId: string) => void;
  onReconnectVdoNinja?: (sourceId: string) => void;
}

export const SourceSettingsModal: React.FC<SourceSettingsModalProps> = ({
  source,
  onClose,
  onUpdateSource,
  onOpenCameraBroadcast,
  onReconnectVdoNinja,
}) => {
  const [busyAction, setBusyAction] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  if (!source) return null;

  const handleAddPlaylistFiles = async (files: FileList | null) => {
    if (!files || !source.playlistConfig) return;
    const newItems: PlaylistItem[] = [];
    for (let i = 0; i < files.length; i++) {
      const f = files[i];
      const bKey = `blob_${source.id}_${Date.now()}_${i}`;
      await saveMediaBlob(bKey, f);
      const url = URL.createObjectURL(f);
      const mediaType: PlaylistItem['mediaType'] = f.type.startsWith('image/')
        ? 'image'
        : f.type.startsWith('audio/')
        ? 'audio'
        : 'video';
      newItems.push({
        id: `pli_${Date.now()}_${i}`,
        name: f.name,
        mediaType,
        url,
        blobKey: bKey,
        durationSec: 0,
        imageHoldSec: 6,
      });
    }
    onUpdateSource(source.id, {
      playlistConfig: {
        ...source.playlistConfig,
        items: [...source.playlistConfig.items, ...newItems],
      },
    });
  };

  const movePlaylistItem = (index: number, dir: -1 | 1) => {
    if (!source.playlistConfig) return;
    const items = [...source.playlistConfig.items];
    const target = index + dir;
    if (target < 0 || target >= items.length) return;
    [items[index], items[target]] = [items[target], items[index]];
    onUpdateSource(source.id, {
      playlistConfig: { ...source.playlistConfig, items },
    });
  };

  const removePlaylistItem = (index: number) => {
    if (!source.playlistConfig) return;
    const items = source.playlistConfig.items.filter((_, i) => i !== index);
    onUpdateSource(source.id, {
      playlistConfig: {
        ...source.playlistConfig,
        items,
        currentIndex: Math.min(source.playlistConfig.currentIndex, Math.max(0, items.length - 1)),
      },
    });
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
      <div className="w-full max-w-xl bg-[#181B22] border border-[#323743] rounded-md shadow-2xl flex flex-col max-h-[86vh] overflow-hidden">
        <div className="px-4 py-3 bg-[#1E212A] border-b border-[#2D323D] flex items-center justify-between">
          <div>
            <h2 className="text-sm font-bold text-white">Configuración de Fuente</h2>
            <p className="text-xs text-[#9CA3AF] truncate">{source.name}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded hover:bg-[#2B303D] text-[#9CA3AF] hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4 text-xs">
          {/* Ajustes avanzados de Cámara (USB, HDMI, Remota, OBS.Ninja, IP/SRT/NDI) */}
          {(source.type === 'camera' ||
            source.type === 'hdmi' ||
            source.type === 'remote_cam' ||
            source.type === 'ip_stream') && (
            <div className="bg-[#121419] border border-[#2A2E37] rounded p-3 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-white">
                  Ajustes de Cámara y Captura
                </span>
                {onOpenCameraBroadcast && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenCameraBroadcast(source.id);
                    }}
                    className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#16A34A] hover:bg-[#15803D] text-[11px] font-bold text-white"
                  >
                    <Wifi className="w-3.5 h-3.5" />
                    <span>Transmitir cámara (SRT / NDI / Link)</span>
                  </button>
                )}
              </div>

              {/* Espejo, Volteo, Brillo y Contraste en tiempo real */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 items-center">
                <label className="flex items-center gap-1.5 text-[#D1D5DB] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(source.cameraConfig?.mirrorX)}
                    onChange={(e) =>
                      onUpdateSource(source.id, {
                        cameraConfig: {
                          ...(source.cameraConfig || { mode: 'usb' }),
                          mirrorX: e.target.checked,
                        },
                      })
                    }
                    className="accent-[#EA580C]"
                  />
                  <span>Espejo H</span>
                </label>

                <label className="flex items-center gap-1.5 text-[#D1D5DB] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(source.cameraConfig?.flipY)}
                    onChange={(e) =>
                      onUpdateSource(source.id, {
                        cameraConfig: {
                          ...(source.cameraConfig || { mode: 'usb' }),
                          flipY: e.target.checked,
                        },
                      })
                    }
                    className="accent-[#EA580C]"
                  />
                  <span>Voltear V</span>
                </label>

                <label className="flex flex-col gap-1 text-[11px] text-[#9CA3AF]">
                  Brillo ({Math.round((source.cameraConfig?.brightness ?? 1) * 100)}%)
                  <input
                    type="range"
                    min={0.5}
                    max={1.6}
                    step={0.05}
                    value={source.cameraConfig?.brightness ?? 1}
                    onChange={(e) =>
                      onUpdateSource(source.id, {
                        cameraConfig: {
                          ...(source.cameraConfig || { mode: 'usb' }),
                          brightness: parseFloat(e.target.value),
                        },
                      })
                    }
                    className="studio-slider"
                  />
                </label>

                <label className="flex flex-col gap-1 text-[11px] text-[#9CA3AF]">
                  Contraste ({Math.round((source.cameraConfig?.contrast ?? 1) * 100)}%)
                  <input
                    type="range"
                    min={0.5}
                    max={1.6}
                    step={0.05}
                    value={source.cameraConfig?.contrast ?? 1}
                    onChange={(e) =>
                      onUpdateSource(source.id, {
                        cameraConfig: {
                          ...(source.cameraConfig || { mode: 'usb' }),
                          contrast: parseFloat(e.target.value),
                        },
                      })
                    }
                    className="studio-slider"
                  />
                </label>
              </div>

              {/* Cámara Remota WebRTC QR */}
              {source.type === 'remote_cam' &&
                source.cameraConfig?.mode !== 'vdo_ninja' &&
                source.cameraConfig?.roomId && (() => {
                  const link =
                    typeof window !== 'undefined'
                      ? `${window.location.origin}${window.location.pathname}?cam=${source.cameraConfig!.roomId}`
                      : `?cam=${source.cameraConfig!.roomId}`;
                  return (
                    <div className="bg-[#0D0F14] border border-[#262B36] rounded p-2.5 flex flex-wrap items-center gap-3">
                      <QrCodeBox value={link} size={96} />
                      <div className="flex-1 min-w-[200px] space-y-1.5">
                        <div className="text-[11px] text-[#9CA3AF]">
                          Enlace de cámara móvil / remota (WebRTC directo):
                        </div>
                        <div className="flex items-center gap-1">
                          <input
                            type="text"
                            readOnly
                            value={link}
                            className="flex-1 px-2 py-1 bg-[#161922] border border-[#2E3440] rounded text-[11px] font-mono-tabular text-[#4ADE80]"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              void navigator.clipboard?.writeText(link);
                              setCopiedLink(true);
                              setTimeout(() => setCopiedLink(false), 1800);
                            }}
                            className="px-2 py-1 rounded bg-[#242834] text-white flex items-center gap-1"
                          >
                            {copiedLink ? <Check className="w-3 h-3 text-[#4ADE80]" /> : <Copy className="w-3 h-3" />}
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })()}

              {/* VDO.Ninja / OBS.Ninja Link + Reconexión Directa + Captura */}
              {source.type === 'remote_cam' && source.cameraConfig?.mode === 'vdo_ninja' && (
                <div className="bg-[#0D0F14] border border-[#262B36] rounded p-2.5 space-y-2">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-[#9CA3AF]">Estado WebRTC directo:</span>
                    <span
                      className={`font-semibold ${
                        source.status === 'live' ? 'text-[#4ADE80]' : 'text-[#FBBF24]'
                      }`}
                    >
                      {source.status === 'live'
                        ? 'Conectado en vivo'
                        : 'Esperando señal de OBS.Ninja / VDO.Ninja...'}
                    </span>
                  </div>
                  <label className="flex flex-col gap-1 text-[11px] text-[#9CA3AF]">
                    Enlace VDO.Ninja / OBS.Ninja
                    <div className="flex items-center gap-1.5">
                      <input
                        type="url"
                        value={source.cameraConfig.vdoNinjaUrl || ''}
                        onChange={(e) =>
                          onUpdateSource(source.id, {
                            status: 'ready',
                            cameraConfig: {
                              ...source.cameraConfig!,
                              vdoNinjaUrl: e.target.value,
                            },
                          })
                        }
                        className="flex-1 px-2 py-1 bg-[#161922] border border-[#2E3440] rounded text-white font-mono-tabular"
                      />
                      {source.cameraConfig.vdoNinjaUrl && (
                        <a
                          href={source.cameraConfig.vdoNinjaUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-2.5 py-1 rounded bg-[#242834] hover:bg-[#313746] text-white flex items-center gap-1"
                        >
                          <ExternalLink className="w-3 h-3" />
                          <span>Abrir</span>
                        </a>
                      )}
                    </div>
                  </label>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        if (onReconnectVdoNinja) {
                          onReconnectVdoNinja(source.id);
                        } else {
                          onUpdateSource(source.id, {
                            status: 'ready',
                            cameraConfig: {
                              ...source.cameraConfig!,
                              vdoNinjaUrl: `${(source.cameraConfig?.vdoNinjaUrl || '').trim()}`,
                            },
                          });
                        }
                      }}
                      className="flex-1 py-1.5 px-2.5 rounded bg-[#16A34A] hover:bg-[#15803D] text-white font-bold flex items-center justify-center gap-1.5"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>Reconectar enlace directo</span>
                    </button>
                    <button
                      type="button"
                      disabled={busyAction}
                      onClick={async () => {
                        setBusyAction(true);
                        setActionError(null);
                        try {
                          const stream = await captureExternalWindowStream(true);
                          mediaRegistry.attachLiveStream(source, stream);
                          onUpdateSource(source.id, { status: 'live' });
                        } catch (err) {
                          setActionError(
                            err instanceof Error ? err.message : 'Captura cancelada'
                          );
                        } finally {
                          setBusyAction(false);
                        }
                      }}
                      className="py-1.5 px-2.5 rounded bg-[#242834] hover:bg-[#313746] text-white font-semibold flex items-center justify-center gap-1.5"
                    >
                      <MonitorUp className="w-3.5 h-3.5 text-[#F97316]" />
                      <span>Capturar pestaña/ventana</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Reconexión para USB / HDMI / IP */}
              {(source.type === 'camera' || source.type === 'hdmi') && (
                <button
                  type="button"
                  disabled={busyAction}
                  onClick={async () => {
                    setBusyAction(true);
                    setActionError(null);
                    try {
                      const stream = await navigator.mediaDevices.getUserMedia({
                        video: source.deviceId
                          ? {
                              deviceId: { exact: source.deviceId },
                              width: { ideal: source.width || 1920 },
                              height: { ideal: source.height || 1080 },
                              frameRate: { ideal: source.cameraConfig?.fps || 60 },
                            }
                          : { width: { ideal: 1920 }, height: { ideal: 1080 } },
                        audio: source.cameraConfig?.audioDeviceId !== 'none',
                      });
                      mediaRegistry.attachLiveStream(source, stream);
                      onUpdateSource(source.id, { status: 'live' });
                    } catch (err) {
                      setActionError(
                        err instanceof Error ? err.message : 'No se pudo reconectar la cámara'
                      );
                    } finally {
                      setBusyAction(false);
                    }
                  }}
                  className="px-3 py-1.5 rounded bg-[#232732] hover:bg-[#313746] text-white font-semibold flex items-center gap-1.5"
                >
                  <RefreshCw className="w-3.5 h-3.5 text-[#F97316]" />
                  <span>Reconectar dispositivo de video</span>
                </button>
              )}

              {source.type === 'ip_stream' && source.cameraConfig && (
                <div className="bg-[#0D0F14] border border-[#262B36] rounded p-2.5 space-y-2">
                  <label className="flex flex-col gap-1 text-[11px] text-[#9CA3AF]">
                    URL / Dirección IP ({source.cameraConfig.mode.toUpperCase()})
                    <input
                      type="text"
                      value={source.cameraConfig.streamUrl || ''}
                      onChange={(e) =>
                        onUpdateSource(source.id, {
                          cameraConfig: {
                            ...source.cameraConfig!,
                            streamUrl: e.target.value,
                          },
                        })
                      }
                      className="px-2 py-1 bg-[#161922] border border-[#2E3440] rounded text-white font-mono-tabular"
                    />
                  </label>
                  <div className="flex items-center gap-2">
                    {source.cameraConfig.mode === 'whep' && (
                      <button
                        type="button"
                        disabled={busyAction}
                        onClick={async () => {
                          setBusyAction(true);
                          setActionError(null);
                          try {
                            const conn = await connectWhepStream(
                              source.cameraConfig!.streamUrl || '',
                              source.cameraConfig!.whepToken
                            );
                            mediaRegistry.attachLiveStream(source, conn.stream);
                            onUpdateSource(source.id, { status: 'live' });
                          } catch (err) {
                            setActionError(
                              err instanceof Error ? err.message : 'Error al conectar WHEP'
                            );
                          } finally {
                            setBusyAction(false);
                          }
                        }}
                        className="px-3 py-1.5 rounded bg-[#0D9488] hover:bg-[#0F766E] text-white font-bold flex items-center gap-1.5"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        <span>Reconectar WHEP WebRTC</span>
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={busyAction}
                      onClick={async () => {
                        setBusyAction(true);
                        setActionError(null);
                        try {
                          const stream = await captureExternalWindowStream(true);
                          mediaRegistry.attachLiveStream(source, stream);
                          onUpdateSource(source.id, { status: 'live' });
                        } catch (err) {
                          setActionError(
                            err instanceof Error ? err.message : 'Captura cancelada'
                          );
                        } finally {
                          setBusyAction(false);
                        }
                      }}
                      className="px-3 py-1.5 rounded bg-[#232732] hover:bg-[#313746] text-white font-semibold flex items-center gap-1.5"
                    >
                      <MonitorUp className="w-3.5 h-3.5 text-[#60A5FA]" />
                      <span>Capturar ventana NDI/SRT Studio Monitor</span>
                    </button>
                  </div>
                </div>
              )}

              {actionError && (
                <div className="text-[11px] text-[#FCA5A5] bg-[#DC2626]/20 border border-[#EF4444]/40 rounded px-2 py-1">
                  {actionError}
                </div>
              )}
            </div>
          )}

          {/* Playback Automation for Video / Audio / Playlist */}
          {(source.type === 'video' ||
            source.type === 'loop_video' ||
            source.type === 'audio' ||
            source.type === 'playlist') && (
            <div className="bg-[#121419] border border-[#2A2E37] rounded p-3 space-y-2">
              <div className="font-semibold text-white">Comportamiento en Transiciones</div>
              <label className="flex items-center gap-2 text-[#D1D5DB] cursor-pointer">
                <input
                  type="checkbox"
                  checked={source.playback.autoPlayOnProgram}
                  onChange={(e) =>
                    onUpdateSource(source.id, {
                      playback: { ...source.playback, autoPlayOnProgram: e.target.checked },
                    })
                  }
                  className="accent-[#16A34A]"
                />
                <span>Reproducir automáticamente al entrar en PROGRAMA</span>
              </label>
              <label className="flex items-center gap-2 text-[#D1D5DB] cursor-pointer">
                <input
                  type="checkbox"
                  checked={source.playback.pauseOnExitProgram}
                  onChange={(e) =>
                    onUpdateSource(source.id, {
                      playback: { ...source.playback, pauseOnExitProgram: e.target.checked },
                    })
                  }
                  className="accent-[#EA580C]"
                />
                <span>Pausar automáticamente al salir de PROGRAMA</span>
              </label>
            </div>
          )}

          {/* Text Source Editor */}
          {source.type === 'text' && source.textConfig && (
            <div className="bg-[#121419] border border-[#2A2E37] rounded p-3 space-y-3">
              <label className="flex flex-col gap-1 text-[#D1D5DB]">
                Título / Encabezado
                <input
                  type="text"
                  value={source.textConfig.title}
                  onChange={(e) =>
                    onUpdateSource(source.id, {
                      textConfig: { ...source.textConfig!, title: e.target.value },
                    })
                  }
                  className="px-2.5 py-1.5 bg-[#111317] border border-[#2F3542] rounded text-white"
                />
              </label>
              <label className="flex flex-col gap-1 text-[#D1D5DB]">
                Texto / Versículo / Subtítulo
                <textarea
                  rows={3}
                  value={source.textConfig.subtitle}
                  onChange={(e) =>
                    onUpdateSource(source.id, {
                      textConfig: { ...source.textConfig!, subtitle: e.target.value },
                    })
                  }
                  className="px-2.5 py-1.5 bg-[#111317] border border-[#2F3542] rounded text-white"
                />
              </label>

              <div className="grid grid-cols-3 gap-2">
                <label className="flex flex-col gap-1 text-[#9CA3AF]">
                  Color título
                  <input
                    type="color"
                    value={source.textConfig.color}
                    onChange={(e) =>
                      onUpdateSource(source.id, {
                        textConfig: { ...source.textConfig!, color: e.target.value },
                      })
                    }
                    className="w-full h-8 bg-transparent border border-[#2F3542] rounded"
                  />
                </label>
                <label className="flex flex-col gap-1 text-[#9CA3AF]">
                  Color texto
                  <input
                    type="color"
                    value={source.textConfig.subtitleColor}
                    onChange={(e) =>
                      onUpdateSource(source.id, {
                        textConfig: { ...source.textConfig!, subtitleColor: e.target.value },
                      })
                    }
                    className="w-full h-8 bg-transparent border border-[#2F3542] rounded"
                  />
                </label>
                <label className="flex flex-col gap-1 text-[#9CA3AF]">
                  Fondo caja
                  <input
                    type="color"
                    value={source.textConfig.backgroundColor}
                    onChange={(e) =>
                      onUpdateSource(source.id, {
                        textConfig: { ...source.textConfig!, backgroundColor: e.target.value },
                      })
                    }
                    className="w-full h-8 bg-transparent border border-[#2F3542] rounded"
                  />
                </label>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <label className="flex flex-col gap-1 text-[#9CA3AF]">
                  Tamaño ({source.textConfig.fontSize}px)
                  <input
                    type="range"
                    min={18}
                    max={120}
                    value={source.textConfig.fontSize}
                    onChange={(e) =>
                      onUpdateSource(source.id, {
                        textConfig: { ...source.textConfig!, fontSize: Number(e.target.value) },
                      })
                    }
                    className="studio-slider"
                  />
                </label>
                <label className="flex flex-col gap-1 text-[#9CA3AF]">
                  Opacidad fondo ({Math.round(source.textConfig.backgroundOpacity * 100)}%)
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={source.textConfig.backgroundOpacity}
                    onChange={(e) =>
                      onUpdateSource(source.id, {
                        textConfig: {
                          ...source.textConfig!,
                          backgroundOpacity: parseFloat(e.target.value),
                        },
                      })
                    }
                    className="studio-slider"
                  />
                </label>
              </div>
            </div>
          )}

          {/* Playlist Editor */}
          {source.type === 'playlist' && source.playlistConfig && (
            <div className="bg-[#121419] border border-[#2A2E37] rounded p-3 space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-white">
                  Elementos de la Lista ({source.playlistConfig.items.length})
                </span>
                <label className="flex items-center gap-1 px-2.5 py-1 rounded bg-[#EA580C] hover:bg-[#DC2626] text-white cursor-pointer">
                  <Plus className="w-3.5 h-3.5" />
                  <span>Agregar archivos</span>
                  <input
                    type="file"
                    multiple
                    accept="video/*,audio/*,image/*"
                    className="hidden"
                    onChange={(e) => void handleAddPlaylistFiles(e.target.files)}
                  />
                </label>
              </div>

              <div className="flex items-center gap-4">
                <label className="flex items-center gap-2 text-[#D1D5DB]">
                  <input
                    type="checkbox"
                    checked={source.playlistConfig.autoAdvance}
                    onChange={(e) =>
                      onUpdateSource(source.id, {
                        playlistConfig: {
                          ...source.playlistConfig!,
                          autoAdvance: e.target.checked,
                        },
                      })
                    }
                    className="accent-[#EA580C]"
                  />
                  <span>Reproducción automática siguiente</span>
                </label>
                <label className="flex items-center gap-2 text-[#D1D5DB]">
                  <input
                    type="checkbox"
                    checked={source.playlistConfig.repeatList}
                    onChange={(e) =>
                      onUpdateSource(source.id, {
                        playlistConfig: {
                          ...source.playlistConfig!,
                          repeatList: e.target.checked,
                        },
                      })
                    }
                    className="accent-[#EA580C]"
                  />
                  <span>Repetir lista</span>
                </label>
              </div>

              <div className="space-y-1 max-h-52 overflow-y-auto">
                {source.playlistConfig.items.map((item, idx) => {
                  const active = idx === source.playlistConfig!.currentIndex;
                  return (
                    <div
                      key={item.id}
                      onClick={() =>
                        onUpdateSource(source.id, {
                          playlistConfig: { ...source.playlistConfig!, currentIndex: idx },
                        })
                      }
                      className={`px-2.5 py-1.5 rounded border flex items-center justify-between gap-2 cursor-pointer ${
                        active
                          ? 'bg-[#EA580C]/20 border-[#EA580C] text-white'
                          : 'bg-[#1A1D24] border-[#292E39] text-[#D1D5DB]'
                      }`}
                    >
                      <span className="truncate flex-1 font-mono-tabular">
                        {idx + 1}. {item.name} ({item.mediaType})
                      </span>
                      <div
                        className="flex items-center gap-1 shrink-0"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={() => movePlaylistItem(idx, -1)}
                          className="p-1 rounded hover:bg-[#2A2F3B]"
                        >
                          <ArrowUp className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => movePlaylistItem(idx, 1)}
                          className="p-1 rounded hover:bg-[#2A2F3B]"
                        >
                          <ArrowDown className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => removePlaylistItem(idx)}
                          className="p-1 rounded hover:bg-[#DC2626]"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Clock / Countdown Settings */}
          {source.type === 'clock' && source.clockConfig && (
            <div className="bg-[#121419] border border-[#2A2E37] rounded p-3 space-y-3">
              <label className="flex flex-col gap-1 text-[#D1D5DB]">
                Etiqueta superior
                <input
                  type="text"
                  value={source.clockConfig.label}
                  onChange={(e) =>
                    onUpdateSource(source.id, {
                      clockConfig: { ...source.clockConfig!, label: e.target.value },
                    })
                  }
                  className="px-2.5 py-1.5 bg-[#111317] border border-[#2F3542] rounded text-white"
                />
              </label>
              {source.clockConfig.mode === 'countdown' && (
                <label className="flex flex-col gap-1 text-[#D1D5DB]">
                  Duración cuenta regresiva (segundos)
                  <input
                    type="number"
                    min={5}
                    value={source.clockConfig.countdownSeconds}
                    onChange={(e) => {
                      const secs = Math.max(5, Number(e.target.value));
                      onUpdateSource(source.id, {
                        clockConfig: {
                          ...source.clockConfig!,
                          countdownSeconds: secs,
                          remainingSeconds: secs,
                        },
                      });
                    }}
                    className="px-2.5 py-1.5 bg-[#111317] border border-[#2F3542] rounded text-white font-mono-tabular"
                  />
                </label>
              )}
            </div>
          )}

          {/* Color Settings */}
          {source.type === 'color' && source.colorConfig && (
            <div className="bg-[#121419] border border-[#2A2E37] rounded p-3 grid grid-cols-2 gap-3">
              <label className="flex flex-col gap-1 text-[#D1D5DB]">
                Color primario
                <input
                  type="color"
                  value={source.colorConfig.colorA}
                  onChange={(e) =>
                    onUpdateSource(source.id, {
                      colorConfig: { ...source.colorConfig!, colorA: e.target.value },
                    })
                  }
                  className="w-full h-9 bg-transparent border border-[#2F3542] rounded"
                />
              </label>
              {source.colorConfig.mode === 'gradient' && (
                <label className="flex flex-col gap-1 text-[#D1D5DB]">
                  Color secundario
                  <input
                    type="color"
                    value={source.colorConfig.colorB}
                    onChange={(e) =>
                      onUpdateSource(source.id, {
                        colorConfig: { ...source.colorConfig!, colorB: e.target.value },
                      })
                    }
                    className="w-full h-9 bg-transparent border border-[#2F3542] rounded"
                  />
                </label>
              )}
            </div>
          )}
        </div>

        <div className="px-4 py-3 bg-[#1E212A] border-t border-[#2D323D] flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded bg-[#EA580C] hover:bg-[#DC2626] text-xs font-semibold text-white"
          >
            Listo
          </button>
        </div>
      </div>
    </div>
  );
};
