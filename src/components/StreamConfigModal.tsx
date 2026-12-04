import React, { useEffect, useState } from 'react';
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
  UserCheck,
  KeyRound,
  ExternalLink,
  Play,
  Square,
  AlertTriangle,
  Download,
  ArrowLeft,
  HardDrive,
  BookmarkCheck,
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
  isLiveStreaming: boolean;
  liveMode: 'rtmp_ffmpeg' | 'local_webm' | null;
  liveElapsedSec: number;
  liveBytesSent: number;
  liveError: string | null;
  liveNotice: string | null;
  ffmpegAvailable: boolean | null;
  hasLocalRecordingBlob: boolean;
  onStartLiveStream: () => void;
  onStopLiveStream: () => void;
  onDownloadLocalRecording: () => void;
}

interface LocalAccountProfile {
  id: string;
  platform: StreamPlatformType;
  channelTitle: string;
  accountHandle: string;
  serverUrl: string;
  streamKey: string;
  watchUrl?: string;
}

const LOCAL_ACCOUNTS_STORAGE_KEY = 'visionmix_local_stream_accounts_v1';

function loadLocalAccountProfiles(): LocalAccountProfile[] {
  try {
    const raw = localStorage.getItem(LOCAL_ACCOUNTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveLocalAccountProfiles(list: LocalAccountProfile[]): void {
  try {
    localStorage.setItem(LOCAL_ACCOUNTS_STORAGE_KEY, JSON.stringify(list));
  } catch {
    // ignore storage quota errors
  }
}

interface PlatformPreset {
  platform: StreamPlatformType;
  label: string;
  defaultUrl: string;
  badgeColor: string;
  accountHint: string;
  creatorStudioUrl?: string;
  creatorStudioLabel?: string;
  serverChoices?: Array<{ label: string; url: string }>;
}

const PLATFORM_PRESETS: PlatformPreset[] = [
  {
    platform: 'youtube',
    label: 'YouTube Live',
    defaultUrl: 'rtmp://a.rtmp.youtube.com/live2',
    badgeColor: '#DC2626',
    accountHint:
      'Abre YouTube Studio en tu navegador sin usar Cloud de pago, vincula tu canal y guarda tu perfil localmente en tu PC',
    creatorStudioUrl: 'https://studio.youtube.com/channel/UC/livestreaming/manage',
    creatorStudioLabel: 'Abrir Sala de Control de YouTube',
    serverChoices: [
      { label: 'Servidor Principal YouTube (RTMP)', url: 'rtmp://a.rtmp.youtube.com/live2' },
      { label: 'Servidor Respaldo YouTube (RTMP)', url: 'rtmp://b.rtmp.youtube.com/live2?backup=1' },
      { label: 'YouTube Seguro (RTMPS)', url: 'rtmps://a.rtmps.youtube.com/live2' },
    ],
  },
  {
    platform: 'facebook',
    label: 'Facebook Live',
    defaultUrl: 'rtmps://live-api-s.facebook.com:443/rtmp/',
    badgeColor: '#2563EB',
    accountHint:
      'Vincula tu Página o Perfil de Facebook desde Live Producer y guárdalo en este equipo',
    creatorStudioUrl: 'https://www.facebook.com/live/producer',
    creatorStudioLabel: 'Abrir Facebook Live Producer',
    serverChoices: [
      { label: 'Facebook Live RTMPS (Recomendado)', url: 'rtmps://live-api-s.facebook.com:443/rtmp/' },
      { label: 'Facebook Live RTMP Estándar', url: 'rtmp://live-api-s.facebook.com:80/rtmp/' },
    ],
  },
  {
    platform: 'twitch',
    label: 'Twitch',
    defaultUrl: 'rtmp://live.twitch.tv/app/',
    badgeColor: '#7C3AED',
    accountHint: 'Vincula tu canal de Twitch y guarda tu servidor más cercano localmente',
    creatorStudioUrl: 'https://dashboard.twitch.tv/settings/stream',
    creatorStudioLabel: 'Abrir Panel de Twitch',
    serverChoices: [
      { label: 'Twitch Global (Auto)', url: 'rtmp://live.twitch.tv/app/' },
      { label: 'Twitch EE.UU. Este (Miami)', url: 'rtmp://mia.contribute.live-video.net/app/' },
      { label: 'Twitch México / Latam', url: 'rtmp://qro.contribute.live-video.net/app/' },
      { label: 'Twitch Europa (Madrid)', url: 'rtmp://mad.contribute.live-video.net/app/' },
    ],
  },
  {
    platform: 'kick',
    label: 'Kick',
    defaultUrl: 'rtmps://fa723fc1b171.global-contribute.live-video.net/app/',
    badgeColor: '#16A34A',
    accountHint: 'Vincula tu canal de Kick desde su panel de transmisión oficial',
    creatorStudioUrl: 'https://kick.com/dashboard/settings/stream',
    creatorStudioLabel: 'Abrir Panel de Kick',
  },
  {
    platform: 'tiktok',
    label: 'TikTok Live',
    defaultUrl: 'rtmp://push.tiktokv.com/live/',
    badgeColor: '#0F172A',
    accountHint: 'Vincula tu cuenta de TikTok Live Studio y guárdala en tu PC',
    creatorStudioUrl: 'https://www.tiktok.com/studio/live',
    creatorStudioLabel: 'Abrir TikTok Live',
  },
  {
    platform: 'instagram',
    label: 'Instagram Live',
    defaultUrl: 'rtmps://live-upload.instagram.com:443/rtmp/',
    badgeColor: '#DB2777',
    accountHint: 'Vincula tu cuenta profesional de Instagram Live Producer',
    creatorStudioUrl: 'https://www.instagram.com/',
    creatorStudioLabel: 'Abrir Instagram',
  },
  {
    platform: 'custom_rtmp',
    label: 'RTMP / RTMPS',
    defaultUrl: 'rtmp://',
    badgeColor: '#EA580C',
    accountHint: 'Conexión directa a servidor Nginx-RTMP local, Restream, Vimeo o propio',
  },
  {
    platform: 'srt',
    label: 'SRT Baja Latencia',
    defaultUrl: 'srt://',
    badgeColor: '#0284C7',
    accountHint: 'Protocolo SRT punto a punto en red local o internet sin intermediarios',
  },
];

function formatElapsed(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const StreamConfigModal: React.FC<StreamConfigModalProps> = ({
  open,
  onClose,
  config,
  onChangeConfig,
  isLiveStreaming,
  liveMode,
  liveElapsedSec,
  liveBytesSent,
  liveError,
  liveNotice,
  ffmpegAvailable,
  hasLocalRecordingBlob,
  onStartLiveStream,
  onStopLiveStream,
  onDownloadLocalRecording,
}) => {
  const [revealedKeys, setRevealedKeys] = useState<Record<string, boolean>>({});
  const [savedAccounts, setSavedAccounts] = useState<LocalAccountProfile[]>(() =>
    loadLocalAccountProfiles()
  );

  // Asistente de 2 modos por plataforma (Sin nube)
  const [wizardPlatform, setWizardPlatform] = useState<StreamPlatformType | null>(null);
  const [wizardStep, setWizardStep] = useState<'choose_mode' | 'account' | 'stream_key'>('choose_mode');

  // Formulario Modo Clave
  const [keyLabel, setKeyLabel] = useState('');
  const [keyServerUrl, setKeyServerUrl] = useState('');
  const [keySecret, setKeySecret] = useState('');
  const [keyCustomBitrateOn, setKeyCustomBitrateOn] = useState(false);
  const [keyCustomBitrate, setKeyCustomBitrate] = useState(config.bitrateKbps);
  const [keyRevealDraft, setKeyRevealDraft] = useState(false);

  // Formulario Modo Cuenta / Canal Local
  const [acctChannelTitle, setAcctChannelTitle] = useState('');
  const [acctHandle, setAcctHandle] = useState('');
  const [acctServerUrl, setAcctServerUrl] = useState('');
  const [acctKey, setAcctKey] = useState('');
  const [acctWatchUrl, setAcctWatchUrl] = useState('');
  const [acctSaveProfile, setAcctSaveProfile] = useState(true);
  const [acctRevealKey, setAcctRevealKey] = useState(false);

  useEffect(() => {
    if (open) {
      setSavedAccounts(loadLocalAccountProfiles());
    }
  }, [open]);

  if (!open) return null;

  const openPlatformWizard = (platform: StreamPlatformType) => {
    const preset = PLATFORM_PRESETS.find((p) => p.platform === platform)!;
    const countSame = config.destinations.filter((d) => d.platform === platform).length;
    setWizardPlatform(platform);
    setWizardStep('choose_mode');

    setKeyLabel(countSame > 0 ? `${preset.label} #${countSame + 1}` : preset.label);
    setKeyServerUrl(preset.defaultUrl);
    setKeySecret('');
    setKeyCustomBitrateOn(false);
    setKeyCustomBitrate(config.bitrateKbps);
    setKeyRevealDraft(false);

    setAcctChannelTitle('');
    setAcctHandle('');
    setAcctServerUrl(preset.defaultUrl);
    setAcctKey('');
    setAcctWatchUrl('');
    setAcctSaveProfile(true);
    setAcctRevealKey(false);
  };

  const appendDestination = (dest: StreamDestination) => {
    const nextDestinations =
      config.mode === 'single'
        ? [
            ...config.destinations.map((d) => ({ ...d, enabled: false })),
            { ...dest, enabled: true },
          ]
        : [...config.destinations, dest];

    onChangeConfig({
      ...config,
      destinations: nextDestinations,
    });
    setWizardPlatform(null);
  };

  const handleSaveAndUseLocalAccount = () => {
    if (!wizardPlatform) return;
    const preset = PLATFORM_PRESETS.find((p) => p.platform === wizardPlatform)!;
    const channelTitle = acctChannelTitle.trim() || preset.label;
    const accountHandle = acctHandle.trim();
    const serverUrl = acctServerUrl.trim() || preset.defaultUrl;
    const streamKey = acctKey.trim();
    const watchUrl = acctWatchUrl.trim();

    if (acctSaveProfile) {
      const newProfile: LocalAccountProfile = {
        id: `acct_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        platform: wizardPlatform,
        channelTitle,
        accountHandle,
        serverUrl,
        streamKey,
        watchUrl: watchUrl || undefined,
      };
      const updated = [newProfile, ...savedAccounts];
      setSavedAccounts(updated);
      saveLocalAccountProfiles(updated);
    }

    appendDestination({
      id: `stream_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      platform: wizardPlatform,
      name: accountHandle ? `${channelTitle} (${accountHandle})` : channelTitle,
      enabled: true,
      serverUrl,
      streamKey,
      connectionMode: 'account',
      channelTitle,
      accountHandle: accountHandle || undefined,
      youtubeWatchUrl: watchUrl || undefined,
    });
  };

  const handleUseSavedProfile = (profile: LocalAccountProfile) => {
    appendDestination({
      id: `stream_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      platform: profile.platform,
      name: profile.accountHandle
        ? `${profile.channelTitle} (${profile.accountHandle})`
        : profile.channelTitle,
      enabled: true,
      serverUrl: profile.serverUrl,
      streamKey: profile.streamKey,
      connectionMode: 'account',
      channelTitle: profile.channelTitle,
      accountHandle: profile.accountHandle || undefined,
      youtubeWatchUrl: profile.watchUrl,
    });
  };

  const handleDeleteSavedProfile = (profileId: string) => {
    const updated = savedAccounts.filter((p) => p.id !== profileId);
    setSavedAccounts(updated);
    saveLocalAccountProfiles(updated);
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
  const activePreset = wizardPlatform
    ? PLATFORM_PRESETS.find((p) => p.platform === wizardPlatform) || null
    : null;
  const profilesForWizard = wizardPlatform
    ? savedAccounts.filter((p) => p.platform === wizardPlatform)
    : [];

  return (
    <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-3 sm:p-4">
      <div className="w-full max-w-5xl bg-[#181B22] border border-[#323743] rounded-md shadow-2xl flex flex-col max-h-[92vh] overflow-hidden">
        {/* Encabezado */}
        <div className="px-4 py-3 bg-[#1E212A] border-b border-[#2D323D] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <Radio
              className={`w-4 h-4 shrink-0 ${
                isLiveStreaming ? 'text-[#EF4444] animate-pulse' : 'text-[#F97316]'
              }`}
            />
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-white truncate">
                Configuración de Transmisión en Vivo — 100% Local (Sin Nube)
              </h2>
              <p className="text-xs text-[#9CA3AF] truncate">
                Guarda tus cuentas y claves directo en tu PC y emite por RTMP / SRT o grabación local sin servidores externos de pago
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {isLiveStreaming && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#DC2626] text-white text-[11px] font-bold font-mono-tabular">
                <span className="w-2 h-2 rounded-full bg-white animate-pulse" />
                EN VIVO · {formatElapsed(liveElapsedSec)}
              </span>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded hover:bg-[#2B303D] text-[#9CA3AF] hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4 text-xs">
          {/* 1. Control Maestro de Emisión Local */}
          <div
            className={`rounded border p-3 flex flex-col gap-2.5 ${
              isLiveStreaming
                ? 'bg-[#2A1417] border-[#DC2626]'
                : 'bg-[#12161E] border-[#2A3242]'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-0.5">
                <div className="font-bold text-white flex flex-wrap items-center gap-2">
                  <span>Control de Emisión Local (Programa + Audio Maestro)</span>
                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-xs bg-[#16A34A]/15 border border-[#22C55E]/40 text-[10px] text-[#4ADE80]">
                    <HardDrive className="w-3 h-3" />
                    100% Local en tu PC
                  </span>
                  {ffmpegAvailable === true && (
                    <span className="px-1.5 py-0.5 rounded-xs bg-[#2563EB]/20 border border-[#3B82F6]/40 text-[10px] text-[#93C5FD]">
                      Puente RTMP/SRT FFmpeg Listo
                    </span>
                  )}
                  {ffmpegAvailable === false && (
                    <span className="px-1.5 py-0.5 rounded-xs bg-[#EA580C]/20 border border-[#F97316]/40 text-[10px] text-[#FDBA74]">
                      Grabación Local WebM Activa
                    </span>
                  )}
                </div>
                <div className="text-[11px] text-[#9CA3AF]">
                  {isLiveStreaming
                    ? liveMode === 'rtmp_ffmpeg'
                      ? `Transmitiendo directo hacia ${enabledCount} destino(s) · Datos procesados: ${formatBytes(
                          liveBytesSent
                        )}`
                      : `Codificando video y audio localmente en tiempo real (${formatBytes(
                          liveBytesSent
                        )})`
                    : `${enabledCount} destino(s) habilitado(s) · ${config.resolution} a ${config.fps} fps · ${config.bitrateKbps} kbps`}
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {hasLocalRecordingBlob && !isLiveStreaming && (
                  <button
                    type="button"
                    onClick={onDownloadLocalRecording}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#232732] hover:bg-[#313746] border border-[#3B4252] text-white font-semibold"
                  >
                    <Download className="w-3.5 h-3.5 text-[#60A5FA]" />
                    <span>Descargar Última Emisión (.webm)</span>
                  </button>
                )}

                {isLiveStreaming ? (
                  <button
                    type="button"
                    onClick={onStopLiveStream}
                    className="flex items-center gap-1.5 px-4 py-2 rounded bg-[#DC2626] hover:bg-[#B91C1C] text-white font-bold shadow"
                  >
                    <Square className="w-3.5 h-3.5 fill-current" />
                    <span>DETENER TRANSMISIÓN</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onStartLiveStream}
                    className="flex items-center gap-1.5 px-4 py-2 rounded bg-[#16A34A] hover:bg-[#15803D] text-white font-bold shadow"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    <span>INICIAR TRANSMISIÓN</span>
                  </button>
                )}
              </div>
            </div>

            {liveError && (
              <div className="rounded bg-[#DC2626]/20 border border-[#EF4444]/60 px-3 py-2 text-[11px] text-[#FCA5A5] flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{liveError}</span>
              </div>
            )}
            {liveNotice && (
              <div className="rounded bg-[#1E293B] border border-[#3B82F6]/40 px-3 py-2 text-[11px] text-[#BFDBFE]">
                {liveNotice}
              </div>
            )}
          </div>

          {/* 2. Perfiles Guardados Localmente en el Equipo */}
          {savedAccounts.length > 0 && (
            <div className="bg-[#121419] border border-[#2A2E37] rounded p-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-white flex items-center gap-2">
                  <BookmarkCheck className="w-4 h-4 text-[#22C55E]" />
                  <span>Cuentas y Canales Guardados Localmente ({savedAccounts.length})</span>
                </span>
                <span className="text-[10px] text-[#9CA3AF]">
                  Guardado en este navegador/PC (sin nube)
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                {savedAccounts.map((acct) => {
                  const preset = PLATFORM_PRESETS.find((p) => p.platform === acct.platform);
                  return (
                    <div
                      key={acct.id}
                      className="flex items-center gap-1.5 px-2.5 py-1.5 rounded bg-[#1A1E26] border border-[#2D3442]"
                    >
                      <span
                        className="px-1.5 py-0.5 rounded-xs text-[9px] font-bold text-white"
                        style={{ backgroundColor: preset?.badgeColor || '#334155' }}
                      >
                        {preset?.label || acct.platform}
                      </span>
                      <span className="text-[11px] font-semibold text-white">
                        {acct.channelTitle}
                        {acct.accountHandle ? ` (${acct.accountHandle})` : ''}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleUseSavedProfile(acct)}
                        className="ml-1 px-2 py-0.5 rounded bg-[#16A34A] hover:bg-[#15803D] text-[10px] font-bold text-white"
                      >
                        + Usar
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteSavedProfile(acct.id)}
                        title="Eliminar perfil guardado"
                        className="p-0.5 text-[#9CA3AF] hover:text-[#EF4444]"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 3. Selector de Plataforma + Asistente de 2 Modos (Cuenta Local vs Por Clave) */}
          <div className="bg-[#121419] border border-[#2A2E37] rounded p-3 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-semibold text-white">
                Agregar Plataforma de Transmisión (elige plataforma para conectar por Cuenta o por Clave)
              </span>
              {wizardPlatform && (
                <button
                  type="button"
                  onClick={() => setWizardPlatform(null)}
                  className="text-[11px] text-[#9CA3AF] hover:text-white flex items-center gap-1"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Cerrar asistente</span>
                </button>
              )}
            </div>

            <div className="flex flex-wrap gap-1.5">
              {PLATFORM_PRESETS.map((p) => {
                const isSelected = wizardPlatform === p.platform;
                return (
                  <button
                    key={p.platform}
                    type="button"
                    onClick={() => openPlatformWizard(p.platform)}
                    className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded border text-[11px] font-semibold transition-colors ${
                      isSelected
                        ? 'bg-[#EA580C]/20 border-[#F97316] text-white'
                        : 'bg-[#1E222B] hover:bg-[#2A303D] border-[#323846] text-white'
                    }`}
                  >
                    <Plus className="w-3 h-3 text-[#F97316]" />
                    <span>{p.label}</span>
                  </button>
                );
              })}
            </div>

            {wizardPlatform && activePreset && (
              <div className="mt-2 rounded border border-[#384152] bg-[#161A22] p-3.5 space-y-3">
                <div className="flex items-center justify-between gap-2 border-b border-[#282F3D] pb-2">
                  <div className="flex items-center gap-2">
                    {wizardStep !== 'choose_mode' && (
                      <button
                        type="button"
                        onClick={() => setWizardStep('choose_mode')}
                        className="p-1 rounded bg-[#232834] hover:bg-[#303747] text-[#CBD5E1]"
                        title="Volver a elegir modo"
                      >
                        <ArrowLeft className="w-3.5 h-3.5" />
                      </button>
                    )}
                    <span
                      className="px-2 py-0.5 rounded-xs text-[10px] font-bold text-white"
                      style={{ backgroundColor: activePreset.badgeColor }}
                    >
                      {activePreset.label}
                    </span>
                    <span className="font-bold text-white">
                      {wizardStep === 'choose_mode'
                        ? `¿Cómo deseas conectar ${activePreset.label}?`
                        : wizardStep === 'account'
                        ? `Conectar ${activePreset.label} con tu Cuenta / Canal (Local)`
                        : `Conectar ${activePreset.label} por Clave de Transmisión`}
                    </span>
                  </div>
                </div>

                {/* Paso 1: Elegir Modo 1 (Cuenta) vs Modo 2 (Clave) */}
                {wizardStep === 'choose_mode' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => setWizardStep('account')}
                      className="p-3.5 rounded border border-[#2F3746] hover:border-[#22C55E] bg-[#1B202B] hover:bg-[#192622] text-left transition-colors flex flex-col gap-1.5"
                    >
                      <div className="flex items-center gap-2 font-bold text-white text-xs">
                        <UserCheck className="w-4 h-4 text-[#22C55E]" />
                        <span>Modo 1: Loguearme / Vincular Mi Cuenta</span>
                      </div>
                      <p className="text-[11px] text-[#9CA3AF]">
                        {activePreset.accountHint}.
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() => setWizardStep('stream_key')}
                      className="p-3.5 rounded border border-[#2F3746] hover:border-[#F97316] bg-[#1B202B] hover:bg-[#261E19] text-left transition-colors flex flex-col gap-1.5"
                    >
                      <div className="flex items-center gap-2 font-bold text-white text-xs">
                        <KeyRound className="w-4 h-4 text-[#F97316]" />
                        <span>Modo 2: Por Clave de Transmisión (RTMP / SRT)</span>
                      </div>
                      <p className="text-[11px] text-[#9CA3AF]">
                        Ingresa directamente la URL del servidor RTMP/RTMPS/SRT y la clave secreta de emisión.
                      </p>
                    </button>
                  </div>
                )}

                {/* Paso 2A: Modo Cuenta Local */}
                {wizardStep === 'account' && (
                  <div className="space-y-3">
                    {profilesForWizard.length > 0 && (
                      <div className="rounded bg-[#12161E] border border-[#2A3342] p-2.5 space-y-1.5">
                        <div className="text-[11px] font-semibold text-[#4ADE80]">
                          Perfiles guardados de {activePreset.label}:
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {profilesForWizard.map((prof) => (
                            <button
                              key={prof.id}
                              type="button"
                              onClick={() => handleUseSavedProfile(prof)}
                              className="px-2.5 py-1 rounded bg-[#1E293B] hover:bg-[#16A34A] border border-[#334155] text-white text-[11px] font-semibold transition-colors"
                            >
                              {prof.channelTitle}
                              {prof.accountHandle ? ` (${prof.accountHandle})` : ''}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="rounded bg-[#12151C] border border-[#2C3342] p-3 flex flex-wrap items-center justify-between gap-2">
                      <p className="text-[11px] text-[#CBD5E1] flex-1 min-w-[220px]">
                        Inicia sesión en tu cuenta oficial de <strong>{activePreset.label}</strong> en una pestaña directa del navegador (sin usar servidores en la nube ni cuotas de pago) para crear tu evento y copiar tu clave de transmisión si la necesitas.
                      </p>
                      {activePreset.creatorStudioUrl && (
                        <a
                          href={activePreset.creatorStudioUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#232834] hover:bg-[#313847] border border-[#3B4252] text-white font-semibold text-[11px] shrink-0"
                        >
                          <ExternalLink className="w-3.5 h-3.5 text-[#60A5FA]" />
                          <span>{activePreset.creatorStudioLabel || 'Abrir Panel Oficial'}</span>
                        </a>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <label className="flex flex-col gap-1 text-[11px] text-[#9CA3AF]">
                        Nombre del Canal / Página / Ministerio
                        <input
                          type="text"
                          value={acctChannelTitle}
                          onChange={(e) => setAcctChannelTitle(e.target.value)}
                          placeholder={`Ej. Canal Principal (${activePreset.label})`}
                          className="px-2.5 py-1.5 bg-[#111317] border border-[#2F3542] rounded text-xs text-white"
                        />
                      </label>

                      <label className="flex flex-col gap-1 text-[11px] text-[#9CA3AF]">
                        Usuario / Correo / Handle (referencia local)
                        <input
                          type="text"
                          value={acctHandle}
                          onChange={(e) => setAcctHandle(e.target.value)}
                          placeholder="Ej. @mi_canal o correo"
                          className="px-2.5 py-1.5 bg-[#111317] border border-[#2F3542] rounded text-xs text-white"
                        />
                      </label>

                      <label className="flex flex-col gap-1 text-[11px] text-[#9CA3AF]">
                        Servidor de Emisión
                        {activePreset.serverChoices ? (
                          <select
                            value={acctServerUrl}
                            onChange={(e) => setAcctServerUrl(e.target.value)}
                            className="px-2 py-1.5 bg-[#111317] border border-[#2F3542] rounded text-xs text-white"
                          >
                            {activePreset.serverChoices.map((ch) => (
                              <option key={ch.url} value={ch.url}>
                                {ch.label}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <input
                            type="text"
                            value={acctServerUrl}
                            onChange={(e) => setAcctServerUrl(e.target.value)}
                            className="px-2.5 py-1.5 bg-[#111317] border border-[#2F3542] rounded text-xs text-white font-mono-tabular"
                          />
                        )}
                      </label>

                      <label className="flex flex-col gap-1 text-[11px] text-[#9CA3AF]">
                        Clave de Transmisión de tu cuenta (opcional ahora)
                        <div className="flex items-center gap-1">
                          <input
                            type={acctRevealKey ? 'text' : 'password'}
                            value={acctKey}
                            onChange={(e) => setAcctKey(e.target.value)}
                            placeholder="Pega la clave copiada desde tu cuenta..."
                            className="flex-1 px-2.5 py-1.5 bg-[#111317] border border-[#2F3542] rounded text-xs text-white font-mono-tabular"
                          />
                          <button
                            type="button"
                            onClick={() => setAcctRevealKey((v) => !v)}
                            className="p-1.5 rounded bg-[#232732] hover:bg-[#313746] text-[#D1D5DB]"
                          >
                            {acctRevealKey ? (
                              <EyeOff className="w-3.5 h-3.5" />
                            ) : (
                              <Eye className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                      </label>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 items-center">
                      <label className="flex flex-col gap-1 text-[11px] text-[#9CA3AF]">
                        Enlace público del canal o evento (opcional)
                        <input
                          type="url"
                          value={acctWatchUrl}
                          onChange={(e) => setAcctWatchUrl(e.target.value)}
                          placeholder="https://..."
                          className="px-2.5 py-1.5 bg-[#111317] border border-[#2F3542] rounded text-xs text-white font-mono-tabular"
                        />
                      </label>

                      <label className="flex items-center gap-2 text-[11px] text-[#CBD5E1] pt-4 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={acctSaveProfile}
                          onChange={(e) => setAcctSaveProfile(e.target.checked)}
                          className="accent-[#16A34A]"
                        />
                        <span>Guardar esta cuenta localmente en mi PC para reutilizarla</span>
                      </label>
                    </div>

                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setWizardStep('stream_key')}
                        className="px-3 py-1.5 rounded bg-[#232732] hover:bg-[#2F3542] text-[#CBD5E1]"
                      >
                        Cambiar a Modo Clave
                      </button>
                      <button
                        type="button"
                        onClick={handleSaveAndUseLocalAccount}
                        className="px-4 py-1.5 rounded bg-[#16A34A] hover:bg-[#15803D] text-white font-bold"
                      >
                        Vincular Cuenta Localmente
                      </button>
                    </div>
                  </div>
                )}

                {/* Paso 2B: Modo Por Clave de Transmisión */}
                {wizardStep === 'stream_key' && (
                  <div className="space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <label className="flex flex-col gap-1 text-[11px] text-[#9CA3AF]">
                        Nombre identificativo del destino
                        <input
                          type="text"
                          value={keyLabel}
                          onChange={(e) => setKeyLabel(e.target.value)}
                          placeholder={activePreset.label}
                          className="px-2.5 py-1.5 bg-[#111317] border border-[#2F3542] rounded text-xs text-white"
                        />
                      </label>

                      <label className="flex flex-col gap-1 text-[11px] text-[#9CA3AF]">
                        Servidor RTMP / RTMPS / SRT
                        {activePreset.serverChoices ? (
                          <div className="flex flex-col gap-1">
                            <select
                              value={
                                activePreset.serverChoices.some((c) => c.url === keyServerUrl)
                                  ? keyServerUrl
                                  : '__custom__'
                              }
                              onChange={(e) => {
                                if (e.target.value !== '__custom__') {
                                  setKeyServerUrl(e.target.value);
                                }
                              }}
                              className="px-2 py-1.5 bg-[#111317] border border-[#2F3542] rounded text-xs text-white"
                            >
                              {activePreset.serverChoices.map((ch) => (
                                <option key={ch.url} value={ch.url}>
                                  {ch.label}
                                </option>
                              ))}
                              <option value="__custom__">URL personalizada...</option>
                            </select>
                            <input
                              type="text"
                              value={keyServerUrl}
                              onChange={(e) => setKeyServerUrl(e.target.value)}
                              className="px-2.5 py-1 bg-[#111317] border border-[#2F3542] rounded text-[11px] text-white font-mono-tabular"
                            />
                          </div>
                        ) : (
                          <input
                            type="text"
                            value={keyServerUrl}
                            onChange={(e) => setKeyServerUrl(e.target.value)}
                            placeholder="rtmp://... o srt://..."
                            className="px-2.5 py-1.5 bg-[#111317] border border-[#2F3542] rounded text-xs text-white font-mono-tabular"
                          />
                        )}
                      </label>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 items-end">
                      <label className="flex flex-col gap-1 text-[11px] text-[#9CA3AF]">
                        Clave de Transmisión (Stream Key)
                        <div className="flex items-center gap-1">
                          <input
                            type={keyRevealDraft ? 'text' : 'password'}
                            value={keySecret}
                            onChange={(e) => setKeySecret(e.target.value)}
                            placeholder="Pega aquí la clave secreta..."
                            className="flex-1 px-2.5 py-1.5 bg-[#111317] border border-[#2F3542] rounded text-xs text-white font-mono-tabular"
                          />
                          <button
                            type="button"
                            onClick={() => setKeyRevealDraft((v) => !v)}
                            className="p-1.5 rounded bg-[#232732] hover:bg-[#313746] text-[#D1D5DB]"
                          >
                            {keyRevealDraft ? (
                              <EyeOff className="w-3.5 h-3.5" />
                            ) : (
                              <Eye className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                      </label>

                      <div className="flex items-center gap-2">
                        <label className="flex items-center gap-1.5 text-[11px] text-[#9CA3AF] cursor-pointer">
                          <input
                            type="checkbox"
                            checked={keyCustomBitrateOn}
                            onChange={(e) => setKeyCustomBitrateOn(e.target.checked)}
                            className="accent-[#EA580C]"
                          />
                          <span>Bitrate propio (kbps)</span>
                        </label>
                        {keyCustomBitrateOn && (
                          <input
                            type="number"
                            min={1000}
                            max={50000}
                            step={500}
                            value={keyCustomBitrate}
                            onChange={(e) =>
                              setKeyCustomBitrate(
                                Math.max(1000, Number(e.target.value) || config.bitrateKbps)
                              )
                            }
                            className="w-24 px-2 py-1 bg-[#111317] border border-[#2F3542] rounded text-xs text-white font-mono-tabular"
                          />
                        )}
                      </div>
                    </div>

                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={() =>
                          appendDestination({
                            id: `stream_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
                            platform: wizardPlatform,
                            name: keyLabel.trim() || activePreset.label,
                            enabled: true,
                            serverUrl: keyServerUrl.trim() || activePreset.defaultUrl,
                            streamKey: keySecret.trim(),
                            useCustomBitrate: keyCustomBitrateOn,
                            customBitrateKbps: keyCustomBitrate,
                            connectionMode: 'stream_key',
                          })
                        }
                        className="px-4 py-1.5 rounded bg-[#EA580C] hover:bg-[#DC2626] text-white font-bold"
                      >
                        Agregar Destino por Clave
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* 4. Destinos Configurados */}
          <div className="bg-[#121419] border border-[#2A2E37] rounded p-3 space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-white">
                Destinos de Transmisión Configurados ({config.destinations.length})
              </span>
              <span className="text-[11px] text-[#9CA3AF]">
                {config.mode === 'single' ? 'Modo: Destino Único' : 'Modo: Multiplataforma Simultánea'}
              </span>
            </div>

            {config.destinations.length === 0 ? (
              <div className="rounded border border-dashed border-[#2C313E] bg-[#161920] p-5 text-center text-xs text-[#8B93A3]">
                No hay destinos configurados todavía. Elige arriba cualquier plataforma para vincularla por Cuenta o por Clave.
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
                          <span className="px-1.5 py-0.5 rounded-xs bg-[#232834] text-[10px] text-[#CBD5E1] shrink-0">
                            {dest.connectionMode === 'account' ? 'Cuenta Local' : 'Por Clave'}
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

                        <div className="flex items-center gap-1.5 shrink-0">
                          {dest.youtubeWatchUrl && (
                            <a
                              href={dest.youtubeWatchUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="flex items-center gap-1 px-2 py-1 rounded bg-[#232732] hover:bg-[#313746] text-[10px] text-[#93C5FD]"
                            >
                              <ExternalLink className="w-3 h-3" />
                              <span>Abrir Enlace</span>
                            </a>
                          )}

                          <button
                            type="button"
                            onClick={() => removeDestination(dest.id)}
                            title="Eliminar destino"
                            className="p-1.5 rounded bg-[#232732] hover:bg-[#DC2626] text-[#9CA3AF] hover:text-white transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {(dest.channelTitle || dest.accountLabel || dest.accountHandle) && (
                        <div className="text-[11px] text-[#9CA3AF] flex flex-wrap items-center gap-2">
                          <CheckCircle2 className="w-3.5 h-3.5 text-[#22C55E]" />
                          <span>
                            Cuenta vinculada:{' '}
                            <strong className="text-white">
                              {dest.channelTitle || dest.accountHandle || dest.accountLabel}
                            </strong>
                          </span>
                        </div>
                      )}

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

                      <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#9CA3AF] pt-0.5">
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
                          <span>Usar tasa de bits propia</span>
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

          {/* 5. Modo de Transmisión & Parámetros de Codificación */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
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
                    Emite a una sola plataforma principal a la vez.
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
                  <div className="font-semibold">Multiplataforma (Simulcast)</div>
                  <div className="text-[11px] text-[#9CA3AF] mt-0.5">
                    Emite simultáneamente a YouTube, Facebook, Twitch y más.
                  </div>
                </button>
              </div>
            </div>

            <div className="bg-[#121419] border border-[#2A2E37] rounded p-3 space-y-2.5">
              <div className="font-semibold text-white flex items-center gap-2">
                <Sliders className="w-4 h-4 text-[#22C55E]" />
                <span>Parámetros de Codificación</span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <label className="flex flex-col gap-1 text-[10px] text-[#9CA3AF]">
                  Codificador
                  <select
                    value={config.encoder}
                    onChange={(e) =>
                      onChangeConfig({
                        ...config,
                        encoder: e.target.value as StreamSettingsConfig['encoder'],
                      })
                    }
                    className="px-2 py-1.5 bg-[#111317] border border-[#2F3542] rounded text-[11px] text-white"
                  >
                    <option value="nvenc_h264">H.264 GPU</option>
                    <option value="hevc_gpu">H.265 / HEVC</option>
                    <option value="x264_cpu">x264 CPU</option>
                  </select>
                </label>

                <label className="flex flex-col gap-1 text-[10px] text-[#9CA3AF]">
                  Resolución
                  <select
                    value={config.resolution}
                    onChange={(e) =>
                      onChangeConfig({
                        ...config,
                        resolution: e.target.value as StreamSettingsConfig['resolution'],
                      })
                    }
                    className="px-2 py-1.5 bg-[#111317] border border-[#2F3542] rounded text-[11px] text-white font-mono-tabular"
                  >
                    <option value="1280x720">HD 720p</option>
                    <option value="1920x1080">FHD 1080p</option>
                    <option value="2560x1440">2K 1440p</option>
                    <option value="3840x2160">4K 2160p</option>
                    <option value="7680x4320">8K 4320p</option>
                  </select>
                </label>

                <label className="flex flex-col gap-1 text-[10px] text-[#9CA3AF]">
                  FPS
                  <select
                    value={config.fps}
                    onChange={(e) =>
                      onChangeConfig({
                        ...config,
                        fps: Number(e.target.value) as 30 | 60,
                      })
                    }
                    className="px-2 py-1.5 bg-[#111317] border border-[#2F3542] rounded text-[11px] text-white font-mono-tabular"
                  >
                    <option value={30}>30 fps</option>
                    <option value={60}>60 fps</option>
                  </select>
                </label>

                <label className="flex flex-col gap-1 text-[10px] text-[#9CA3AF]">
                  Bitrate (kbps)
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
                    className="px-2 py-1.5 bg-[#111317] border border-[#2F3542] rounded text-[11px] text-white font-mono-tabular"
                  />
                </label>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <label className="flex flex-col gap-1 text-[10px] text-[#9CA3AF]">
                  Tasa
                  <select
                    value={config.rateControl}
                    onChange={(e) =>
                      onChangeConfig({
                        ...config,
                        rateControl: e.target.value as 'CBR' | 'VBR',
                      })
                    }
                    className="px-2 py-1 bg-[#111317] border border-[#2F3542] rounded text-[11px] text-white"
                  >
                    <option value="CBR">CBR</option>
                    <option value="VBR">VBR</option>
                  </select>
                </label>

                <label className="flex flex-col gap-1 text-[10px] text-[#9CA3AF]">
                  Keyframe (s)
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
                    className="px-2 py-1 bg-[#111317] border border-[#2F3542] rounded text-[11px] text-white font-mono-tabular"
                  />
                </label>

                <label className="flex flex-col gap-1 text-[10px] text-[#9CA3AF]">
                  Audio AAC
                  <select
                    value={config.audioBitrateKbps}
                    onChange={(e) =>
                      onChangeConfig({
                        ...config,
                        audioBitrateKbps: Number(e.target.value) as 128 | 192 | 256 | 320,
                      })
                    }
                    className="px-2 py-1 bg-[#111317] border border-[#2F3542] rounded text-[11px] text-white font-mono-tabular"
                  >
                    <option value={128}>128k</option>
                    <option value={192}>192k</option>
                    <option value={256}>256k</option>
                    <option value={320}>320k</option>
                  </select>
                </label>
              </div>
            </div>
          </div>
        </div>

        {/* Pie */}
        <div className="px-4 py-3 bg-[#1E212A] border-t border-[#2D323D] flex items-center justify-between gap-2">
          <span className="text-[11px] text-[#9CA3AF]">
            Todo se almacena 100% de forma local en tu equipo (sin servicios en la nube ni costos).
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
