import React, { useEffect, useState } from 'react';
import {
  X,
  Radio,
  Plus,
  Trash2,
  Copy,
  Check,
  ExternalLink,
  Wifi,
  Video,
  QrCode,
  Play,
  Square,
  Link2,
} from 'lucide-react';
import {
  CameraOutputProtocol,
  CameraOutputTarget,
  MediaSource,
} from '../types/studio';
import { QrCodeBox } from './QrCodeBox';
import { checkSystemCapabilities } from '../engine/webrtcEngine';

interface CameraBroadcastModalProps {
  open: boolean;
  onClose: () => void;
  sources: MediaSource[];
  outputs: CameraOutputTarget[];
  initialSourceId?: string | null;
  onChangeOutputs: (next: CameraOutputTarget[]) => void;
  onToggleOutputActive: (outputId: string) => void;
  activeViewerCounts: Record<string, number>;
  outputErrors: Record<string, string>;
}

const PROTOCOL_LIST: Array<{
  protocol: CameraOutputProtocol;
  label: string;
  desc: string;
  badgeColor: string;
}> = [
  {
    protocol: 'webrtc_link',
    label: 'Link WebRTC + QR',
    desc: 'Enlace directo en tiempo real para OBS, vMix o monitor remoto',
    badgeColor: '#16A34A',
  },
  {
    protocol: 'vdo_ninja',
    label: 'VDO.Ninja / OBS.Ninja',
    desc: 'Sala o enlace Push/View compatible con OBS.Ninja',
    badgeColor: '#EA580C',
  },
  {
    protocol: 'srt',
    label: 'SRT (Caller / Listener)',
    desc: 'Transporte seguro y baja latencia por Internet / LAN',
    badgeColor: '#0284C7',
  },
  {
    protocol: 'ndi',
    label: 'NDI / NDI|HX',
    desc: 'Detección en red local para vMix, OBS y switchers IP',
    badgeColor: '#2563EB',
  },
  {
    protocol: 'webrtc_whip',
    label: 'WebRTC WHIP',
    desc: 'Ingesta estándar WebRTC HTTP (MediaMTX, Cloudflare, etc.)',
    badgeColor: '#0D9488',
  },
  {
    protocol: 'rtsp',
    label: 'RTSP / Cámara IP',
    desc: 'Servidor RTSP para redes locales y grabadores',
    badgeColor: '#7C3AED',
  },
  {
    protocol: 'rtmp',
    label: 'RTMP / RTMPS',
    desc: 'Flujo RTMP hacia servidores o plataformas',
    badgeColor: '#DC2626',
  },
  {
    protocol: 'udp_mpegts',
    label: 'UDP / MPEG-TS',
    desc: 'Multicast o Unicast MPEG-TS en red local',
    badgeColor: '#4B5563',
  },
];

function buildSrtUri(t: CameraOutputTarget): string {
  const host = (t.srtHost || '0.0.0.0').trim();
  const port = t.srtPort || 9000;
  const params = new URLSearchParams();
  params.set('mode', t.srtMode || 'caller');
  params.set('latency', String(t.srtLatencyMs ?? 120));
  if (t.srtStreamId) params.set('streamid', t.srtStreamId);
  if (t.srtPassphrase) params.set('passphrase', t.srtPassphrase);
  return `srt://${host}:${port}?${params.toString()}`;
}

export const CameraBroadcastModal: React.FC<CameraBroadcastModalProps> = ({
  open,
  onClose,
  sources,
  outputs,
  initialSourceId,
  onChangeOutputs,
  onToggleOutputActive,
  activeViewerCounts,
  outputErrors,
}) => {
  const [defaultSourceId, setDefaultSourceId] = useState<string>('program');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [qrOpenId, setQrOpenId] = useState<string | null>(null);
  const [hasFfmpeg, setHasFfmpeg] = useState<boolean>(false);

  useEffect(() => {
    if (!open) return;
    if (initialSourceId) {
      setDefaultSourceId(initialSourceId);
    }
    void checkSystemCapabilities().then((cap) => setHasFfmpeg(cap.hasFfmpeg));
  }, [open, initialSourceId]);

  if (!open) return null;

  const origin =
    typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname}`
      : '';

  const copyText = (id: string, text: string) => {
    void navigator.clipboard?.writeText(text);
    setCopiedId(id);
    window.setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1800);
  };

  const addOutput = (protocol: CameraOutputProtocol) => {
    const uid = Math.random().toString(36).slice(2, 8).toUpperCase();
    const protoMeta = PROTOCOL_LIST.find((p) => p.protocol === protocol)!;
    const srcLabel =
      defaultSourceId === 'program'
        ? 'Programa'
        : defaultSourceId === 'preview'
        ? 'Vista Previa'
        : sources.find((s) => s.id === defaultSourceId)?.name || 'Cámara';

    const roomId = `vm_${uid.toLowerCase()}`;
    const item: CameraOutputTarget = {
      id: `cam_out_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      name: `${protoMeta.label} · ${srcLabel}`,
      protocol,
      sourceId: defaultSourceId,
      enabled: true,
      active: false,
      targetUrl:
        protocol === 'webrtc_link'
          ? `${origin}?watch=${roomId}`
          : protocol === 'webrtc_whip'
          ? 'http://localhost:8889/cam1/whip'
          : protocol === 'rtsp'
          ? 'rtsp://127.0.0.1:8554/visionmix'
          : protocol === 'rtmp'
          ? 'rtmp://127.0.0.1:1935/live/cam1'
          : protocol === 'udp_mpegts'
          ? 'udp://239.0.0.1:5000?pkt_size=1316'
          : '',
      roomId,
      vdoNinjaPushUrl:
        protocol === 'vdo_ninja'
          ? `https://vdo.ninja/?push=VISIONMIX_${uid}&webcam&autostart`
          : undefined,
      vdoNinjaViewUrl:
        protocol === 'vdo_ninja'
          ? `https://vdo.ninja/?view=VISIONMIX_${uid}`
          : undefined,
      srtMode: 'caller',
      srtHost: '127.0.0.1',
      srtPort: 9000,
      srtLatencyMs: 120,
      srtStreamId: `visionmix_${uid.toLowerCase()}`,
      srtPassphrase: '',
      ndiName: `VISIONMIX - ${srcLabel.toUpperCase()}`,
      ndiGroup: 'PUBLIC',
      ndiMode: 'ndi_full',
      ndiAlpha: false,
      bitrateKbps: 6000,
      fps: 60,
    };

    onChangeOutputs([...outputs, item]);
  };

  const updateOutput = (id: string, patch: Partial<CameraOutputTarget>) => {
    onChangeOutputs(outputs.map((o) => (o.id === id ? { ...o, ...patch } : o)));
  };

  const removeOutput = (id: string) => {
    const target = outputs.find((o) => o.id === id);
    if (target?.active) {
      onToggleOutputActive(id);
    }
    onChangeOutputs(outputs.filter((o) => o.id !== id));
  };

  const cameraAndVideoSources = sources.filter((s) =>
    ['camera', 'hdmi', 'remote_cam', 'ip_stream', 'screen', 'window', 'video'].includes(
      s.type
    )
  );

  return (
    <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
      <div className="w-full max-w-5xl bg-[#161920] border border-[#323744] rounded-xs shadow-2xl flex flex-col max-h-[90vh] overflow-hidden">
        {/* Encabezado */}
        <div className="px-4 py-3 bg-[#1D2129] border-b border-[#2D323D] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Wifi className="w-4 h-4 text-[#F97316]" />
            <div>
              <h2 className="text-sm font-bold text-white">
                Transmisión de Cámara y Salidas IP (SRT · NDI · OBS.Ninja · WebRTC)
              </h2>
              <p className="text-xs text-[#9CA3AF]">
                Envía cualquier cámara individual o el Programa completo en múltiples protocolos al mismo tiempo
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

        <div className="flex-1 overflow-y-auto p-4 space-y-4 text-xs">
          {/* Selector de origen + botones rápidos de protocolo */}
          <div className="bg-[#12141A] border border-[#2A2F3B] rounded-xs p-3 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Video className="w-4 h-4 text-[#22C55E]" />
                <span className="font-semibold text-white">Señal a transmitir por defecto:</span>
                <select
                  value={defaultSourceId}
                  onChange={(e) => setDefaultSourceId(e.target.value)}
                  className="px-2.5 py-1 bg-[#0E1015] border border-[#2E3440] rounded-xs text-white text-xs"
                >
                  <option value="program">PROGRAMA (Mezcla Completa)</option>
                  <option value="preview">VISTA PREVIA</option>
                  {cameraAndVideoSources.map((s) => (
                    <option key={s.id} value={s.id}>
                      Entrada: {s.name}
                    </option>
                  ))}
                </select>
              </div>

              <span className="text-[11px] font-mono-tabular text-[#9CA3AF]">
                Motor local FFmpeg:{' '}
                <strong className={hasFfmpeg ? 'text-[#4ADE80]' : 'text-[#FDBA74]'}>
                  {hasFfmpeg ? 'Disponible' : 'WebRTC / VDO.Ninja activo en navegador'}
                </strong>
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
              {PROTOCOL_LIST.map((p) => (
                <button
                  key={p.protocol}
                  type="button"
                  onClick={() => addOutput(p.protocol)}
                  className="p-2 rounded-xs bg-[#191D25] hover:bg-[#232834] border border-[#2E3442] text-left transition-colors flex flex-col gap-0.5"
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-bold text-white flex items-center gap-1">
                      <Plus className="w-3 h-3 text-[#F97316]" />
                      {p.label}
                    </span>
                  </div>
                  <span className="text-[10px] text-[#9CA3AF] truncate">{p.desc}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Lista de salidas configuradas */}
          {outputs.length === 0 ? (
            <div className="rounded-xs border border-dashed border-[#2C313E] bg-[#12141A] p-8 text-center text-xs text-[#8B93A3]">
              Agrega arriba uno o varios modos de transmisión (Link WebRTC + QR, VDO.Ninja / OBS.Ninja, SRT, NDI, WHIP, RTSP...) para enviar tu cámara o programa.
            </div>
          ) : (
            <div className="space-y-3">
              {outputs.map((out) => {
                const meta = PROTOCOL_LIST.find((p) => p.protocol === out.protocol)!;
                const viewers = activeViewerCounts[out.id] || 0;
                const errText = outputErrors[out.id];
                const watchLink =
                  out.protocol === 'webrtc_link'
                    ? `${origin}?watch=${out.roomId || out.id}`
                    : out.targetUrl;

                return (
                  <div
                    key={out.id}
                    className={`rounded-xs border p-3 space-y-3 ${
                      out.active
                        ? 'bg-[#151D19] border-[#16A34A]'
                        : 'bg-[#12141A] border-[#2A2F3B]'
                    }`}
                  >
                    {/* Cabecera de salida */}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 flex-1 min-w-0">
                        <span
                          className="px-2 py-0.5 rounded-xs text-[10px] font-extrabold text-white shrink-0"
                          style={{ backgroundColor: meta.badgeColor }}
                        >
                          {meta.label}
                        </span>
                        <input
                          type="text"
                          value={out.name}
                          onChange={(e) => updateOutput(out.id, { name: e.target.value })}
                          className="px-2 py-1 bg-[#0E1015] border border-[#2E3440] rounded-xs text-white font-semibold flex-1 min-w-[140px]"
                        />

                        <select
                          value={out.sourceId}
                          onChange={(e) => updateOutput(out.id, { sourceId: e.target.value })}
                          className="px-2 py-1 bg-[#0E1015] border border-[#2E3440] rounded-xs text-[#E5E7EB] text-[11px]"
                        >
                          <option value="program">Fuente: PROGRAMA</option>
                          <option value="preview">Fuente: VISTA PREVIA</option>
                          {cameraAndVideoSources.map((s) => (
                            <option key={s.id} value={s.id}>
                              Cámara: {s.name}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {out.protocol === 'webrtc_link' && out.active && (
                          <span className="px-2 py-1 rounded-xs bg-[#16A34A]/20 border border-[#16A34A] text-[#4ADE80] font-mono-tabular text-[11px]">
                            {viewers} conectado(s)
                          </span>
                        )}

                        {(out.protocol === 'webrtc_link' ||
                          out.protocol === 'webrtc_whip' ||
                          out.protocol === 'srt' ||
                          out.protocol === 'ndi' ||
                          out.protocol === 'rtsp' ||
                          out.protocol === 'rtmp' ||
                          out.protocol === 'udp_mpegts') && (
                          <button
                            type="button"
                            onClick={() => onToggleOutputActive(out.id)}
                            className={`flex items-center gap-1 px-3 py-1 rounded-xs text-[11px] font-bold transition-colors ${
                              out.active
                                ? 'bg-[#DC2626] hover:bg-[#B91C1C] text-white'
                                : 'bg-[#16A34A] hover:bg-[#15803D] text-white'
                            }`}
                          >
                            {out.active ? (
                              <>
                                <Square className="w-3 h-3 fill-current" />
                                <span>Detener</span>
                              </>
                            ) : (
                              <>
                                <Play className="w-3 h-3 fill-current" />
                                <span>Transmitir</span>
                              </>
                            )}
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => removeOutput(out.id)}
                          title="Eliminar salida"
                          className="p-1.5 rounded-xs bg-[#222631] hover:bg-[#DC2626] text-[#9CA3AF] hover:text-white"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Campos específicos por protocolo */}
                    {out.protocol === 'webrtc_link' && (
                      <div className="bg-[#0D0F14] border border-[#252A36] rounded-xs p-2.5 flex flex-wrap items-center justify-between gap-3">
                        <div className="flex-1 min-w-[240px] space-y-1.5">
                          <div className="text-[11px] text-[#9CA3AF] flex items-center gap-1.5">
                            <Link2 className="w-3.5 h-3.5 text-[#22C55E]" />
                            <span>
                              Enlace WebRTC Directo (ábrelo en OBS Browser, otro vMix o monitor remoto):
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <input
                              type="text"
                              readOnly
                              value={watchLink}
                              className="flex-1 px-2.5 py-1.5 bg-[#151820] border border-[#2E3440] rounded-xs text-[11px] font-mono-tabular text-[#4ADE80]"
                            />
                            <button
                              type="button"
                              onClick={() => copyText(out.id, watchLink)}
                              className="px-2.5 py-1.5 rounded-xs bg-[#242834] hover:bg-[#313746] text-white text-[11px] font-semibold flex items-center gap-1"
                            >
                              {copiedId === out.id ? (
                                <Check className="w-3.5 h-3.5 text-[#4ADE80]" />
                              ) : (
                                <Copy className="w-3.5 h-3.5" />
                              )}
                              <span>Copiar</span>
                            </button>
                            <a
                              href={watchLink}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="px-2.5 py-1.5 rounded-xs bg-[#242834] hover:bg-[#313746] text-white text-[11px] font-semibold flex items-center gap-1"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                              <span>Abrir</span>
                            </a>
                            <button
                              type="button"
                              onClick={() =>
                                setQrOpenId((prev) => (prev === out.id ? null : out.id))
                              }
                              className="px-2 py-1.5 rounded-xs bg-[#242834] hover:bg-[#313746] text-white text-[11px] flex items-center gap-1"
                            >
                              <QrCode className="w-3.5 h-3.5 text-[#F97316]" />
                              <span>QR</span>
                            </button>
                          </div>
                        </div>
                        {qrOpenId === out.id && <QrCodeBox value={watchLink} size={110} />}
                      </div>
                    )}

                    {out.protocol === 'vdo_ninja' && (
                      <div className="bg-[#0D0F14] border border-[#252A36] rounded-xs p-2.5 space-y-2">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          <label className="flex flex-col gap-1 text-[11px] text-[#9CA3AF]">
                            Enlace de Emisión VDO.Ninja (Push / Cámara)
                            <div className="flex items-center gap-1">
                              <input
                                type="text"
                                value={out.vdoNinjaPushUrl || ''}
                                onChange={(e) =>
                                  updateOutput(out.id, { vdoNinjaPushUrl: e.target.value })
                                }
                                className="flex-1 px-2 py-1 bg-[#151820] border border-[#2E3440] rounded-xs text-white font-mono-tabular text-[11px]"
                              />
                              <button
                                type="button"
                                onClick={() =>
                                  copyText(`${out.id}_p`, out.vdoNinjaPushUrl || '')
                                }
                                className="p-1.5 rounded-xs bg-[#242834] hover:bg-[#313746] text-white"
                                title="Copiar link Push"
                              >
                                <Copy className="w-3.5 h-3.5" />
                              </button>
                              {out.vdoNinjaPushUrl && (
                                <a
                                  href={out.vdoNinjaPushUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="p-1.5 rounded-xs bg-[#EA580C] hover:bg-[#DC2626] text-white"
                                  title="Abrir emisor VDO.Ninja"
                                >
                                  <ExternalLink className="w-3.5 h-3.5" />
                                </a>
                              )}
                            </div>
                          </label>

                          <label className="flex flex-col gap-1 text-[11px] text-[#9CA3AF]">
                            Enlace para Ver / Capturar en OBS o vMix (View Link)
                            <div className="flex items-center gap-1">
                              <input
                                type="text"
                                value={out.vdoNinjaViewUrl || ''}
                                onChange={(e) =>
                                  updateOutput(out.id, { vdoNinjaViewUrl: e.target.value })
                                }
                                className="flex-1 px-2 py-1 bg-[#151820] border border-[#2E3440] rounded-xs text-[#4ADE80] font-mono-tabular text-[11px]"
                              />
                              <button
                                type="button"
                                onClick={() =>
                                  copyText(`${out.id}_v`, out.vdoNinjaViewUrl || '')
                                }
                                className="p-1.5 rounded-xs bg-[#242834] hover:bg-[#313746] text-white"
                                title="Copiar link View"
                              >
                                <Copy className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </label>
                        </div>
                      </div>
                    )}

                    {out.protocol === 'srt' && (
                      <div className="bg-[#0D0F14] border border-[#252A36] rounded-xs p-2.5 space-y-2">
                        <div className="grid grid-cols-2 sm:grid-cols-6 gap-2">
                          <label className="flex flex-col gap-1 text-[11px] text-[#9CA3AF]">
                            Modo SRT
                            <select
                              value={out.srtMode || 'caller'}
                              onChange={(e) =>
                                updateOutput(out.id, {
                                  srtMode: e.target.value as 'caller' | 'listener' | 'rendezvous',
                                })
                              }
                              className="px-2 py-1 bg-[#151820] border border-[#2E3440] rounded-xs text-white"
                            >
                              <option value="caller">Caller (Enviar a IP)</option>
                              <option value="listener">Listener (Puerto local)</option>
                              <option value="rendezvous">Rendezvous</option>
                            </select>
                          </label>
                          <label className="flex flex-col gap-1 text-[11px] text-[#9CA3AF] sm:col-span-2">
                            IP / Host Destino
                            <input
                              type="text"
                              value={out.srtHost || ''}
                              onChange={(e) => updateOutput(out.id, { srtHost: e.target.value })}
                              placeholder="192.168.1.100"
                              className="px-2 py-1 bg-[#151820] border border-[#2E3440] rounded-xs text-white font-mono-tabular"
                            />
                          </label>
                          <label className="flex flex-col gap-1 text-[11px] text-[#9CA3AF]">
                            Puerto
                            <input
                              type="number"
                              value={out.srtPort ?? 9000}
                              onChange={(e) =>
                                updateOutput(out.id, { srtPort: Number(e.target.value) || 9000 })
                              }
                              className="px-2 py-1 bg-[#151820] border border-[#2E3440] rounded-xs text-white font-mono-tabular"
                            />
                          </label>
                          <label className="flex flex-col gap-1 text-[11px] text-[#9CA3AF]">
                            Latencia (ms)
                            <input
                              type="number"
                              min={20}
                              max={4000}
                              value={out.srtLatencyMs ?? 120}
                              onChange={(e) =>
                                updateOutput(out.id, {
                                  srtLatencyMs: Number(e.target.value) || 120,
                                })
                              }
                              className="px-2 py-1 bg-[#151820] border border-[#2E3440] rounded-xs text-white font-mono-tabular"
                            />
                          </label>
                          <label className="flex flex-col gap-1 text-[11px] text-[#9CA3AF]">
                            Bitrate (kbps)
                            <input
                              type="number"
                              min={500}
                              max={50000}
                              step={500}
                              value={out.bitrateKbps ?? 6000}
                              onChange={(e) =>
                                updateOutput(out.id, {
                                  bitrateKbps: Number(e.target.value) || 6000,
                                })
                              }
                              className="px-2 py-1 bg-[#151820] border border-[#2E3440] rounded-xs text-white font-mono-tabular"
                            />
                          </label>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 items-end">
                          <label className="flex flex-col gap-1 text-[11px] text-[#9CA3AF]">
                            Stream ID (Opcional)
                            <input
                              type="text"
                              value={out.srtStreamId || ''}
                              onChange={(e) =>
                                updateOutput(out.id, { srtStreamId: e.target.value })
                              }
                              className="px-2 py-1 bg-[#151820] border border-[#2E3440] rounded-xs text-white font-mono-tabular"
                            />
                          </label>
                          <label className="flex flex-col gap-1 text-[11px] text-[#9CA3AF]">
                            Passphrase AES (Opcional, mín. 10 car.)
                            <input
                              type="password"
                              value={out.srtPassphrase || ''}
                              onChange={(e) =>
                                updateOutput(out.id, { srtPassphrase: e.target.value })
                              }
                              placeholder="Sin cifrado"
                              className="px-2 py-1 bg-[#151820] border border-[#2E3440] rounded-xs text-white font-mono-tabular"
                            />
                          </label>
                          <div className="flex items-center gap-1 bg-[#151820] border border-[#2E3440] rounded-xs px-2 py-1">
                            <span className="text-[10px] font-mono-tabular text-[#60A5FA] truncate flex-1">
                              {buildSrtUri(out)}
                            </span>
                            <button
                              type="button"
                              onClick={() => copyText(`${out.id}_srt`, buildSrtUri(out))}
                              className="text-[#CBD5E1] hover:text-white"
                              title="Copiar dirección SRT"
                            >
                              <Copy className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      </div>
                    )}

                    {out.protocol === 'ndi' && (
                      <div className="bg-[#0D0F14] border border-[#252A36] rounded-xs p-2.5 grid grid-cols-1 sm:grid-cols-4 gap-2.5 items-center">
                        <label className="flex flex-col gap-1 text-[11px] text-[#9CA3AF] sm:col-span-2">
                          Nombre de Salida NDI en Red Local
                          <input
                            type="text"
                            value={out.ndiName || ''}
                            onChange={(e) => updateOutput(out.id, { ndiName: e.target.value })}
                            className="px-2 py-1 bg-[#151820] border border-[#2E3440] rounded-xs text-white font-mono-tabular"
                          />
                        </label>
                        <label className="flex flex-col gap-1 text-[11px] text-[#9CA3AF]">
                          Grupo NDI
                          <input
                            type="text"
                            value={out.ndiGroup || 'PUBLIC'}
                            onChange={(e) => updateOutput(out.id, { ndiGroup: e.target.value })}
                            className="px-2 py-1 bg-[#151820] border border-[#2E3440] rounded-xs text-white font-mono-tabular"
                          />
                        </label>
                        <label className="flex flex-col gap-1 text-[11px] text-[#9CA3AF]">
                          Formato NDI
                          <select
                            value={out.ndiMode || 'ndi_full'}
                            onChange={(e) =>
                              updateOutput(out.id, {
                                ndiMode: e.target.value as 'ndi_full' | 'ndi_hx',
                              })
                            }
                            className="px-2 py-1 bg-[#151820] border border-[#2E3440] rounded-xs text-white"
                          >
                            <option value="ndi_full">NDI Full Bandwidth (LAN)</option>
                            <option value="ndi_hx">NDI|HX (H.264/HEVC ligero)</option>
                          </select>
                        </label>
                      </div>
                    )}

                    {(out.protocol === 'webrtc_whip' ||
                      out.protocol === 'rtsp' ||
                      out.protocol === 'rtmp' ||
                      out.protocol === 'udp_mpegts') && (
                      <div className="bg-[#0D0F14] border border-[#252A36] rounded-xs p-2.5 grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        <label className="flex flex-col gap-1 text-[11px] text-[#9CA3AF] sm:col-span-2">
                          URL de Destino ({meta.label})
                          <input
                            type="text"
                            value={out.targetUrl}
                            onChange={(e) => updateOutput(out.id, { targetUrl: e.target.value })}
                            className="px-2.5 py-1 bg-[#151820] border border-[#2E3440] rounded-xs text-white font-mono-tabular"
                          />
                        </label>
                        <label className="flex flex-col gap-1 text-[11px] text-[#9CA3AF]">
                          {out.protocol === 'webrtc_whip'
                            ? 'Token Bearer (Opcional)'
                            : 'Bitrate (kbps)'}
                          {out.protocol === 'webrtc_whip' ? (
                            <input
                              type="password"
                              value={out.bearerToken || ''}
                              onChange={(e) =>
                                updateOutput(out.id, { bearerToken: e.target.value })
                              }
                              placeholder="Opcional"
                              className="px-2.5 py-1 bg-[#151820] border border-[#2E3440] rounded-xs text-white font-mono-tabular"
                            />
                          ) : (
                            <input
                              type="number"
                              min={500}
                              max={50000}
                              step={500}
                              value={out.bitrateKbps ?? 6000}
                              onChange={(e) =>
                                updateOutput(out.id, {
                                  bitrateKbps: Number(e.target.value) || 6000,
                                })
                              }
                              className="px-2.5 py-1 bg-[#151820] border border-[#2E3440] rounded-xs text-white font-mono-tabular"
                            />
                          )}
                        </label>
                      </div>
                    )}

                    {errText && (
                      <div className="text-[11px] text-[#FCA5A5] bg-[#DC2626]/20 border border-[#EF4444]/40 rounded-xs px-2.5 py-1.5">
                        {errText}
                      </div>
                    )}

                    {out.active &&
                      (out.protocol === 'srt' ||
                        out.protocol === 'ndi' ||
                        out.protocol === 'rtsp' ||
                        out.protocol === 'rtmp' ||
                        out.protocol === 'udp_mpegts') && (
                        <div className="text-[11px] text-[#93C5FD] bg-[#1E3A8A]/25 border border-[#3B82F6]/40 rounded-xs px-2.5 py-1.5 flex items-center justify-between gap-2">
                          <span>
                            Salida {meta.label} activa en perfil de transmisión. Para puentes nativos NDI/SRT desde navegador usa Electron Windows o MediaMTX/OBS puente local con el link WebRTC/WHIP.
                          </span>
                          <Radio className="w-3.5 h-3.5 text-[#4ADE80] shrink-0" />
                        </div>
                      )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Pie */}
        <div className="px-4 py-3 bg-[#1D2129] border-t border-[#2D323D] flex items-center justify-between">
          <span className="text-[11px] text-[#9CA3AF]">
            Las salidas Link WebRTC (?watch=...) y WHIP transmiten en vivo al instante desde tu PC.
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-xs bg-[#EA580C] hover:bg-[#DC2626] text-xs font-bold text-white"
          >
            Listo
          </button>
        </div>
      </div>
    </div>
  );
};
