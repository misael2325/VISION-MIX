import React, { useState } from 'react';
import {
  X,
  Radio,
  Plus,
  Trash2,
  Eye,
  EyeOff,
  CheckCircle2,
  Layers,
  Sliders,
  Sparkles,
} from 'lucide-react';
import {
  StreamDestination,
  StreamPlatformType,
  StreamSettingsConfig,
} from '../types/studio';

interface StreamConfigModalProps {
  open: boolean;
  onClose: () => void;
  config: StreamSettingsConfig;
  onChangeConfig: (next: StreamSettingsConfig) => void;
  onOpenOverlayEffects?: () => void;
  onOpenBannerModal?: () => void;
}

const PLATFORM_PRESETS: Array<{
  platform: StreamPlatformType;
  label: string;
  defaultUrl: string;
  badgeColor: string;
}> = [
  {
    platform: 'youtube',
    label: 'YouTube Live',
    defaultUrl: 'rtmp://a.rtmp.youtube.com/live2',
    badgeColor: '#DC2626',
  },
  {
    platform: 'facebook',
    label: 'Facebook Live',
    defaultUrl: 'rtmps://live-api-s.facebook.com:443/rtmp/',
    badgeColor: '#2563EB',
  },
  {
    platform: 'twitch',
    label: 'Twitch',
    defaultUrl: 'rtmp://live.twitch.tv/app/',
    badgeColor: '#7C3AED',
  },
  {
    platform: 'kick',
    label: 'Kick',
    defaultUrl: 'rtmps://fa723fc1b171.global-contribute.live-video.net/app/',
    badgeColor: '#16A34A',
  },
  {
    platform: 'tiktok',
    label: 'TikTok Live',
    defaultUrl: 'rtmp://push.tiktokv.com/live/',
    badgeColor: '#0F172A',
  },
  {
    platform: 'instagram',
    label: 'Instagram Live',
    defaultUrl: 'rtmps://live-upload.instagram.com:443/rtmp/',
    badgeColor: '#DB2777',
  },
  {
    platform: 'custom_rtmp',
    label: 'RTMP / RTMPS',
    defaultUrl: 'rtmp://',
    badgeColor: '#EA580C',
  },
  {
    platform: 'srt',
    label: 'SRT Baja Latencia',
    defaultUrl: 'srt://',
    badgeColor: '#0284C7',
  },
];

export const StreamConfigModal: React.FC<StreamConfigModalProps> = ({
  open,
  onClose,
  config,
  onChangeConfig,
  onOpenOverlayEffects,
  onOpenBannerModal,
}) => {
  const [revealedKeys, setRevealedKeys] = useState<Record<string, boolean>>({});

  if (!open) return null;

  const addDestination = (platform: StreamPlatformType) => {
    const preset = PLATFORM_PRESETS.find((p) => p.platform === platform)!;
    const countSame = config.destinations.filter((d) => d.platform === platform).length;
    const dest: StreamDestination = {
      id: `stream_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      platform,
      name: countSame > 0 ? `${preset.label} #${countSame + 1}` : preset.label,
      enabled:
        config.mode === 'multiplatform' ||
        config.destinations.every((d) => !d.enabled),
      serverUrl: preset.defaultUrl,
      streamKey: '',
      useCustomBitrate: false,
      customBitrateKbps: config.bitrateKbps,
    };

    onChangeConfig({
      ...config,
      destinations: [...config.destinations, dest],
    });
  };

  const updateDestination = (id: string, patch: Partial<StreamDestination>) => {
    onChangeConfig({
      ...config,
      destinations: config.destinations.map((d) => {
        if (d.id === id) return { ...d, ...patch };
        if (config.mode === 'single' && patch.enabled === true) {
          return { ...d, enabled: false };
        }
        return d;
      }),
    });
  };

  const removeDestination = (id: string) => {
    onChangeConfig({
      ...config,
      destinations: config.destinations.filter((d) => d.id !== id),
    });
  };

  const enabledCount = config.destinations.filter((d) => d.enabled).length;

  return (
    <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
      <div className="w-full max-w-4xl bg-[#181B22] border border-[#323743] rounded-md shadow-2xl flex flex-col max-h-[90vh] overflow-hidden">
        {/* Encabezado */}
        <div className="px-4 py-3 bg-[#1E212A] border-b border-[#2D323D] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Radio className="w-4 h-4 text-[#F97316]" />
            <div>
              <h2 className="text-sm font-bold text-white">
                Configuración de Transmisión en Vivo (Multiplataforma)
              </h2>
              <p className="text-xs text-[#9CA3AF]">
                Prepara perfiles y destinos para emitir en el futuro a YouTube, Facebook, Twitch, RTMP o varios a la vez
              </p>
            </div>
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
          {/* Aviso de modo local actual + acceso a efectos Overlay */}
          <div className="bg-[#12161E] border border-[#2A3242] rounded px-3 py-2 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-[#CBD5E1]">
              <CheckCircle2 className="w-4 h-4 text-[#22C55E] shrink-0" />
              <span>
                Modo actual: <strong>Producción Local sin conexión</strong>. Tus servidores y ajustes quedan guardados en el proyecto ({enabledCount} destino(s) listo(s)).
              </span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {onOpenOverlayEffects && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenOverlayEffects();
                  }}
                  className="flex items-center gap-1 px-2.5 py-1 rounded bg-[#242834] hover:bg-[#313746] border border-[#3B4252] text-[11px] font-semibold text-white"
                >
                  <Layers className="w-3.5 h-3.5 text-[#F97316]" />
                  <span>Efectos Overlay</span>
                </button>
              )}
              {onOpenBannerModal && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenBannerModal();
                  }}
                  className="flex items-center gap-1 px-2.5 py-1 rounded bg-[#16A34A] hover:bg-[#15803D] text-[11px] font-bold text-white"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Cinta / Anuncio</span>
                </button>
              )}
            </div>
          </div>

          {/* Selector de Modo de Transmisión */}
          <div className="bg-[#121419] border border-[#2A2E37] rounded p-3 space-y-2">
            <div className="font-semibold text-white flex items-center gap-2">
              <Layers className="w-4 h-4 text-[#F97316]" />
              <span>Modo de Transmisión</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  let keptOne = false;
                  onChangeConfig({
                    ...config,
                    mode: 'single',
                    destinations: config.destinations.map((d) => {
                      if (d.enabled && !keptOne) {
                        keptOne = true;
                        return d;
                      }
                      return { ...d, enabled: false };
                    }),
                  });
                }}
                className={`p-2.5 rounded border text-left transition-colors ${
                  config.mode === 'single'
                    ? 'bg-[#EA580C]/15 border-[#EA580C] text-white'
                    : 'bg-[#191C23] border-[#2B303B] text-[#D1D5DB] hover:border-[#3E4554]'
                }`}
              >
                <div className="font-semibold">Destino Único</div>
                <div className="text-[11px] text-[#9CA3AF] mt-0.5">
                  Emite a una sola plataforma principal a la vez (YouTube, Facebook, Twitch o RTMP).
                </div>
              </button>

              <button
                type="button"
                onClick={() => onChangeConfig({ ...config, mode: 'multiplatform' })}
                className={`p-2.5 rounded border text-left transition-colors ${
                  config.mode === 'multiplatform'
                    ? 'bg-[#16A34A]/15 border-[#16A34A] text-white'
                    : 'bg-[#191C23] border-[#2B303B] text-[#D1D5DB] hover:border-[#3E4554]'
                }`}
              >
                <div className="font-semibold">Multiplataforma Simultánea (Simulcast)</div>
                <div className="text-[11px] text-[#9CA3AF] mt-0.5">
                  Envía la misma señal de Programa a YouTube, Facebook, Twitch y más al mismo tiempo.
                </div>
              </button>
            </div>
          </div>

          {/* Perfil de Codificación de Video y Audio */}
          <div className="bg-[#121419] border border-[#2A2E37] rounded p-3 space-y-3">
            <div className="font-semibold text-white flex items-center gap-2">
              <Sliders className="w-4 h-4 text-[#22C55E]" />
              <span>Parámetros de Codificación (Calidad de Emisión)</span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <label className="flex flex-col gap-1 text-[11px] text-[#9CA3AF]">
                Codificador de Video
                <select
                  value={config.encoder}
                  onChange={(e) =>
                    onChangeConfig({
                      ...config,
                      encoder: e.target.value as StreamSettingsConfig['encoder'],
                    })
                  }
                  className="px-2 py-1.5 bg-[#111317] border border-[#2F3542] rounded text-xs text-white"
                >
                  <option value="nvenc_h264">H.264 GPU (Hardware)</option>
                  <option value="hevc_gpu">H.265 / HEVC (4K/8K GPU)</option>
                  <option value="x264_cpu">x264 (Procesador CPU)</option>
                </select>
              </label>

              <label className="flex flex-col gap-1 text-[11px] text-[#9CA3AF]">
                Resolución de Salida
                <select
                  value={config.resolution}
                  onChange={(e) =>
                    onChangeConfig({
                      ...config,
                      resolution: e.target.value as StreamSettingsConfig['resolution'],
                    })
                  }
                  className="px-2 py-1.5 bg-[#111317] border border-[#2F3542] rounded text-xs text-white font-mono-tabular"
                >
                  <option value="1280x720">HD 1280×720</option>
                  <option value="1920x1080">Full HD 1920×1080</option>
                  <option value="2560x1440">2K QHD 2560×1440</option>
                  <option value="3840x2160">4K UHD 3840×2160</option>
                  <option value="7680x4320">8K UHD 7680×4320</option>
                </select>
              </label>

              <label className="flex flex-col gap-1 text-[11px] text-[#9CA3AF]">
                Cuadros por segundo
                <select
                  value={config.fps}
                  onChange={(e) =>
                    onChangeConfig({
                      ...config,
                      fps: Number(e.target.value) as 30 | 60,
                    })
                  }
                  className="px-2 py-1.5 bg-[#111317] border border-[#2F3542] rounded text-xs text-white font-mono-tabular"
                >
                  <option value={30}>30 fps</option>
                  <option value={60}>60 fps</option>
                </select>
              </label>

              <label className="flex flex-col gap-1 text-[11px] text-[#9CA3AF]">
                Tasa de Bits Video (kbps)
                <input
                  type="number"
                  min={1000}
                  max={80000}
                  step={500}
                  value={config.bitrateKbps}
                  onChange={(e) =>
                    onChangeConfig({
                      ...config,
                      bitrateKbps: Math.max(1000, Math.min(80000, Number(e.target.value) || 6000)),
                    })
                  }
                  className="px-2 py-1.5 bg-[#111317] border border-[#2F3542] rounded text-xs text-white font-mono-tabular"
                />
              </label>

              <label className="flex flex-col gap-1 text-[11px] text-[#9CA3AF]">
                Control de Tasa
                <select
                  value={config.rateControl}
                  onChange={(e) =>
                    onChangeConfig({
                      ...config,
                      rateControl: e.target.value as 'CBR' | 'VBR',
                    })
                  }
                  className="px-2 py-1.5 bg-[#111317] border border-[#2F3542] rounded text-xs text-white"
                >
                  <option value="CBR">CBR (Constante recomendado)</option>
                  <option value="VBR">VBR (Variable)</option>
                </select>
              </label>

              <label className="flex flex-col gap-1 text-[11px] text-[#9CA3AF]">
                Intervalo Keyframe (seg)
                <input
                  type="number"
                  min={1}
                  max={10}
                  value={config.keyframeIntervalSec}
                  onChange={(e) =>
                    onChangeConfig({
                      ...config,
                      keyframeIntervalSec: Math.max(1, Math.min(10, Number(e.target.value) || 2)),
                    })
                  }
                  className="px-2 py-1.5 bg-[#111317] border border-[#2F3542] rounded text-xs text-white font-mono-tabular"
                />
              </label>

              <label className="flex flex-col gap-1 text-[11px] text-[#9CA3AF]">
                Audio AAC (kbps)
                <select
                  value={config.audioBitrateKbps}
                  onChange={(e) =>
                    onChangeConfig({
                      ...config,
                      audioBitrateKbps: Number(e.target.value) as 128 | 192 | 256 | 320,
                    })
                  }
                  className="px-2 py-1.5 bg-[#111317] border border-[#2F3542] rounded text-xs text-white font-mono-tabular"
                >
                  <option value={128}>128 kbps</option>
                  <option value={192}>192 kbps (Estándar)</option>
                  <option value={256}>256 kbps</option>
                  <option value={320}>320 kbps (Alta calidad)</option>
                </select>
              </label>

              <label className="flex items-center gap-2 text-xs text-[#D1D5DB] pt-4 cursor-pointer">
                <input
                  type="checkbox"
                  checked={config.lowLatencyMode}
                  onChange={(e) =>
                    onChangeConfig({ ...config, lowLatencyMode: e.target.checked })
                  }
                  className="accent-[#EA580C]"
                />
                <span>Modo baja latencia</span>
              </label>
            </div>
          </div>

          {/* Agregar Plataformas / Destinos */}
          <div className="bg-[#121419] border border-[#2A2E37] rounded p-3 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-semibold text-white">
                Plataformas y Destinos Configurados ({config.destinations.length})
              </span>
              <div className="flex flex-wrap gap-1.5">
                {PLATFORM_PRESETS.map((p) => (
                  <button
                    key={p.platform}
                    type="button"
                    onClick={() => addDestination(p.platform)}
                    className="flex items-center gap-1 px-2 py-1 rounded bg-[#1E222B] hover:bg-[#2A303D] border border-[#323846] text-[11px] text-white transition-colors"
                  >
                    <Plus className="w-3 h-3 text-[#F97316]" />
                    <span>{p.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {config.destinations.length === 0 ? (
              <div className="rounded border border-dashed border-[#2C313E] bg-[#161920] p-5 text-center text-xs text-[#8B93A3]">
                No hay destinos configurados todavía. Usa los botones de arriba (+ YouTube Live, + Facebook Live, + Twitch, + RTMP...) para preparar uno o varios destinos simultáneos.
              </div>
            ) : (
              <div className="space-y-2.5">
                {config.destinations.map((dest) => {
                  const preset = PLATFORM_PRESETS.find((p) => p.platform === dest.platform);
                  const revealed = Boolean(revealedKeys[dest.id]);
                  return (
                    <div
                      key={dest.id}
                      className={`rounded border p-3 space-y-2.5 ${
                        dest.enabled
                          ? 'bg-[#171B23] border-[#16A34A]/60'
                          : 'bg-[#14171D] border-[#292E39] opacity-80'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0 flex-1">
                          <input
                            type="checkbox"
                            checked={dest.enabled}
                            onChange={(e) =>
                              updateDestination(dest.id, { enabled: e.target.checked })
                            }
                            className="accent-[#16A34A] w-4 h-4 shrink-0"
                            title="Habilitar este destino"
                          />
                          <span
                            className="px-2 py-0.5 rounded-xs text-[10px] font-bold text-white shrink-0"
                            style={{ backgroundColor: preset?.badgeColor || '#334155' }}
                          >
                            {preset?.label || dest.platform}
                          </span>
                          <input
                            type="text"
                            value={dest.name}
                            onChange={(e) =>
                              updateDestination(dest.id, { name: e.target.value })
                            }
                            className="px-2 py-1 bg-[#111317] border border-[#2E3440] rounded text-xs text-white font-medium flex-1 min-w-[140px]"
                            placeholder="Nombre del canal o perfil"
                          />
                        </div>

                        <button
                          type="button"
                          onClick={() => removeDestination(dest.id)}
                          title="Eliminar destino"
                          className="p-1.5 rounded bg-[#232732] hover:bg-[#DC2626] text-[#9CA3AF] hover:text-white transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <label className="flex flex-col gap-1 text-[11px] text-[#9CA3AF]">
                          Servidor RTMP / RTMPS / SRT
                          <input
                            type="text"
                            value={dest.serverUrl}
                            onChange={(e) =>
                              updateDestination(dest.id, { serverUrl: e.target.value })
                            }
                            placeholder="rtmp://..."
                            className="px-2.5 py-1.5 bg-[#111317] border border-[#2F3542] rounded text-xs text-white font-mono-tabular"
                          />
                        </label>

                        <label className="flex flex-col gap-1 text-[11px] text-[#9CA3AF]">
                          Clave de transmisión (Stream Key)
                          <div className="flex items-center gap-1">
                            <input
                              type={revealed ? 'text' : 'password'}
                              value={dest.streamKey}
                              onChange={(e) =>
                                updateDestination(dest.id, { streamKey: e.target.value })
                              }
                              placeholder="Pega aquí tu clave de emisión..."
                              className="flex-1 px-2.5 py-1.5 bg-[#111317] border border-[#2F3542] rounded text-xs text-white font-mono-tabular"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                setRevealedKeys((prev) => ({
                                  ...prev,
                                  [dest.id]: !prev[dest.id],
                                }))
                              }
                              title={revealed ? 'Ocultar clave' : 'Mostrar clave'}
                              className="p-1.5 rounded bg-[#232732] hover:bg-[#313746] text-[#D1D5DB]"
                            >
                              {revealed ? (
                                <EyeOff className="w-3.5 h-3.5" />
                              ) : (
                                <Eye className="w-3.5 h-3.5" />
                              )}
                            </button>
                          </div>
                        </label>
                      </div>

                      {/* Bitrate individual opcional para multiplataforma */}
                      <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#9CA3AF]">
                        <label className="flex items-center gap-1.5 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={Boolean(dest.useCustomBitrate)}
                            onChange={(e) =>
                              updateDestination(dest.id, {
                                useCustomBitrate: e.target.checked,
                              })
                            }
                            className="accent-[#EA580C]"
                          />
                          <span>Usar tasa de bits propia para esta plataforma</span>
                        </label>
                        {dest.useCustomBitrate && (
                          <input
                            type="number"
                            min={1000}
                            max={50000}
                            step={500}
                            value={dest.customBitrateKbps ?? config.bitrateKbps}
                            onChange={(e) =>
                              updateDestination(dest.id, {
                                customBitrateKbps: Math.max(
                                  1000,
                                  Number(e.target.value) || config.bitrateKbps
                                ),
                              })
                            }
                            className="w-24 px-2 py-1 bg-[#111317] border border-[#2F3542] rounded text-xs text-white font-mono-tabular"
                          />
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Pie */}
        <div className="px-4 py-3 bg-[#1E212A] border-t border-[#2D323D] flex items-center justify-between gap-2">
          <span className="text-[11px] text-[#9CA3AF]">
            La configuración se guarda automáticamente de forma local en tu proyecto.
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded bg-[#EA580C] hover:bg-[#DC2626] text-xs font-semibold text-white"
          >
            Guardar y Cerrar
          </button>
        </div>
      </div>
    </div>
  );
};
