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
  LogOut,
  RefreshCw,
  ExternalLink,
  Play,
  Square,
  AlertTriangle,
  Download,
  ShieldCheck,
  ArrowLeft,
  Youtube,
} from 'lucide-react';
import {
  StreamDestination,
  StreamPlatformType,
  StreamSettingsConfig,
} from '../types/studio';
import {
  CreateYoutubeBroadcastInput,
  createYoutubeLiveBroadcast,
  fetchMyYoutubeBroadcasts,
  fetchMyYoutubeChannels,
  getGoogleAccessToken,
  GoogleAuthProfile,
  signInWithGoogleYoutube,
  signOutGoogle,
  subscribeGoogleAuth,
  transitionYoutubeBroadcast,
  YoutubeBroadcastInfo,
  YoutubeChannelInfo,
} from '../engine/googleYoutubeAuth';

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

interface PlatformPreset {
  platform: StreamPlatformType;
  label: string;
  defaultUrl: string;
  badgeColor: string;
  accountHint: string;
  creatorStudioUrl?: string;
  creatorStudioLabel?: string;
  supportsDirectGoogleApi?: boolean;
  serverChoices?: Array<{ label: string; url: string }>;
}

const PLATFORM_PRESETS: PlatformPreset[] = [
  {
    platform: 'youtube',
    label: 'YouTube Live',
    defaultUrl: 'rtmp://a.rtmp.youtube.com/live2',
    badgeColor: '#DC2626',
    accountHint: 'Conecta tu cuenta de Google para elegir canales y crear transmisiones reales en YouTube',
    creatorStudioUrl: 'https://studio.youtube.com/',
    creatorStudioLabel: 'Abrir YouTube Studio',
    supportsDirectGoogleApi: true,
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
    accountHint: 'Vincula tu Página o Perfil de Facebook y abre Live Producer',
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
    accountHint: 'Vincula tu canal de Twitch para gestionar tu emisión',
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
    accountHint: 'Vincula tu canal de Kick y obtén tu clave desde tu panel de creador',
    creatorStudioUrl: 'https://kick.com/dashboard/settings/stream',
    creatorStudioLabel: 'Abrir Panel de Kick',
  },
  {
    platform: 'tiktok',
    label: 'TikTok Live',
    defaultUrl: 'rtmp://push.tiktokv.com/live/',
    badgeColor: '#0F172A',
    accountHint: 'Vincula tu cuenta de TikTok Live Studio / Stream',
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
    accountHint: 'Conexión directa a servidor Nginx-RTMP, Restream, Vimeo o propio',
  },
  {
    platform: 'srt',
    label: 'SRT Baja Latencia',
    defaultUrl: 'srt://',
    badgeColor: '#0284C7',
    accountHint: 'Protocolo SRT punto a punto o contribución broadcast de baja latencia',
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

const GoogleLogoSvg: React.FC = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" className="shrink-0">
    <path
      fill="#4285F4"
      d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
    />
    <path
      fill="#34A853"
      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
    />
    <path
      fill="#FBBC05"
      d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
    />
    <path
      fill="#EA4335"
      d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
    />
  </svg>
);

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

  // Google / YouTube real OAuth state (tokens remain strictly in memory)
  const [googleProfile, setGoogleProfile] = useState<GoogleAuthProfile | null>(null);
  const [hasActiveToken, setHasActiveToken] = useState<boolean>(Boolean(getGoogleAccessToken()));
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [ytChannels, setYtChannels] = useState<YoutubeChannelInfo[]>([]);
  const [ytBroadcasts, setYtBroadcasts] = useState<YoutubeBroadcastInfo[]>([]);
  const [ytLoadingData, setYtLoadingData] = useState(false);

  // Two-mode Platform Setup Wizard state (opened whenever clicking a platform)
  const [wizardPlatform, setWizardPlatform] = useState<StreamPlatformType | null>(null);
  const [wizardStep, setWizardStep] = useState<'choose_mode' | 'account' | 'stream_key'>('choose_mode');

  // Stream Key form state
  const [keyLabel, setKeyLabel] = useState('');
  const [keyServerUrl, setKeyServerUrl] = useState('');
  const [keySecret, setKeySecret] = useState('');
  const [keyCustomBitrateOn, setKeyCustomBitrateOn] = useState(false);
  const [keyCustomBitrate, setKeyCustomBitrate] = useState(config.bitrateKbps);
  const [keyRevealDraft, setKeyRevealDraft] = useState(false);

  // YouTube Account Mode: create new broadcast form + explicit confirmation step
  const [ytSubMode, setYtSubMode] = useState<'create' | 'existing'>('create');
  const [ytTitle, setYtTitle] = useState('Transmisión en Vivo');
  const [ytDescription, setYtDescription] = useState('');
  const [ytPrivacy, setYtPrivacy] = useState<'public' | 'unlisted' | 'private'>('unlisted');
  const [ytLatency, setYtLatency] = useState<'normal' | 'low' | 'ultraLow'>('low');
  const [ytAutoStart, setYtAutoStart] = useState(true);
  const [ytPendingConfirm, setYtPendingConfirm] = useState(false);
  const [ytCreating, setYtCreating] = useState(false);

  // Non-Google Platform Account Mode form
  const [socialHandle, setSocialHandle] = useState('');
  const [socialServerUrl, setSocialServerUrl] = useState('');
  const [socialKey, setSocialKey] = useState('');

  // Confirmations for YouTube Live broadcast transition (testing/live/complete)
  const [confirmTransition, setConfirmTransition] = useState<{
    broadcastId: string;
    title: string;
    nextStatus: 'live' | 'complete';
  } | null>(null);
  const [transitionBusyId, setTransitionBusyId] = useState<string | null>(null);

  useEffect(() => {
    const unsub = subscribeGoogleAuth((profile, token) => {
      setGoogleProfile(profile);
      setHasActiveToken(Boolean(token));
      if (!token) {
        setYtChannels([]);
        setYtBroadcasts([]);
      }
    });
    return unsub;
  }, []);

  const loadYoutubeWorkspace = async (token: string) => {
    setYtLoadingData(true);
    setAuthError(null);
    try {
      const [channels, broadcasts] = await Promise.all([
        fetchMyYoutubeChannels(token),
        fetchMyYoutubeBroadcasts(token),
      ]);
      setYtChannels(channels);
      setYtBroadcasts(broadcasts);
    } catch (err) {
      setAuthError(
        err instanceof Error
          ? err.message
          : 'No se pudieron consultar los canales y transmisiones de YouTube.'
      );
    } finally {
      setYtLoadingData(false);
    }
  };

  useEffect(() => {
    if (open) {
      const tok = getGoogleAccessToken();
      setHasActiveToken(Boolean(tok));
      if (tok && ytChannels.length === 0) {
        void loadYoutubeWorkspace(tok);
      }
    }
  }, [open]);

  if (!open) return null;

  const handleGoogleSignIn = async () => {
    setAuthLoading(true);
    setAuthError(null);
    try {
      const { profile, accessToken } = await signInWithGoogleYoutube();
      setGoogleProfile(profile);
      setHasActiveToken(true);
      await loadYoutubeWorkspace(accessToken);
    } catch (err) {
      setAuthError(
        err instanceof Error
          ? err.message
          : 'No se pudo iniciar sesión con Google / YouTube.'
      );
    } finally {
      setAuthLoading(false);
    }
  };

  const handleGoogleSignOut = async () => {
    setAuthLoading(true);
    try {
      await signOutGoogle();
      setGoogleProfile(null);
      setHasActiveToken(false);
      setYtChannels([]);
      setYtBroadcasts([]);
    } finally {
      setAuthLoading(false);
    }
  };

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

    setSocialHandle('');
    setSocialServerUrl(preset.defaultUrl);
    setSocialKey('');
    setYtPendingConfirm(false);
    setYtTitle(`Transmisión en Vivo${ytChannels[0] ? ` — ${ytChannels[0].title}` : ''}`);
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

  const handleConfirmCreateYoutubeBroadcast = async () => {
    const token = getGoogleAccessToken();
    if (!token) {
      setAuthError('Conecta primero tu cuenta de Google con permisos de YouTube.');
      return;
    }
    setYtCreating(true);
    setAuthError(null);
    try {
      const resMap: Record<
        StreamSettingsConfig['resolution'],
        CreateYoutubeBroadcastInput['resolution']
      > = {
        '1280x720': '720p',
        '1920x1080': '1080p',
        '2560x1440': '1440p',
        '3840x2160': '2160p',
        '7680x4320': '2160p',
      };
      const created = await createYoutubeLiveBroadcast(token, {
        title: ytTitle,
        description: ytDescription,
        privacyStatus: ytPrivacy,
        latencyPreference: ytLatency,
        resolution: resMap[config.resolution] || '1080p',
        frameRate: config.fps === 60 ? '60fps' : '30fps',
        enableAutoStart: ytAutoStart,
        enableAutoStop: false,
      });

      setYtBroadcasts((prev) => [created, ...prev]);
      appendDestination({
        id: `stream_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        platform: 'youtube',
        name: created.title,
        enabled: true,
        serverUrl: created.rtmpUrl || 'rtmp://a.rtmp.youtube.com/live2',
        streamKey: created.streamKey || '',
        connectionMode: 'account',
        accountLabel: googleProfile?.email || googleProfile?.displayName,
        channelTitle: ytChannels[0]?.title,
        youtubeBroadcastId: created.id,
        youtubeStreamId: created.streamId,
        youtubeWatchUrl: created.watchUrl,
        privacyStatus: created.privacyStatus,
      });
      setYtPendingConfirm(false);
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : 'Error al crear transmisión en YouTube.'
      );
    } finally {
      setYtCreating(false);
    }
  };

  const handleLinkExistingYoutubeBroadcast = (bc: YoutubeBroadcastInfo) => {
    appendDestination({
      id: `stream_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      platform: 'youtube',
      name: bc.title,
      enabled: true,
      serverUrl: bc.rtmpUrl || 'rtmp://a.rtmp.youtube.com/live2',
      streamKey: bc.streamKey || '',
      connectionMode: 'account',
      accountLabel: googleProfile?.email || googleProfile?.displayName,
      channelTitle: ytChannels[0]?.title,
      youtubeBroadcastId: bc.id,
      youtubeStreamId: bc.streamId,
      youtubeWatchUrl: bc.watchUrl,
      privacyStatus: bc.privacyStatus,
    });
  };

  const handleExecuteYoutubeTransition = async () => {
    if (!confirmTransition) return;
    const token = getGoogleAccessToken();
    if (!token) {
      setAuthError('Tu sesión de Google expiró. Vuelve a conectar para controlar YouTube Live.');
      setConfirmTransition(null);
      return;
    }
    setTransitionBusyId(confirmTransition.broadcastId);
    setAuthError(null);
    try {
      const nextLife = await transitionYoutubeBroadcast(
        token,
        confirmTransition.broadcastId,
        confirmTransition.nextStatus
      );
      setYtBroadcasts((prev) =>
        prev.map((b) =>
          b.id === confirmTransition.broadcastId ? { ...b, lifeCycleStatus: nextLife } : b
        )
      );
      setConfirmTransition(null);
    } catch (err) {
      setAuthError(
        err instanceof Error
          ? err.message
          : 'YouTube aún no recibe señal de video estable o rechazó el cambio de estado.'
      );
    } finally {
      setTransitionBusyId(null);
    }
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
                Centro de Transmisiones en Vivo y Cuentas (Multiplataforma)
              </h2>
              <p className="text-xs text-[#9CA3AF] truncate">
                Conecta tu cuenta de Google / YouTube, crea eventos en vivo o configura destinos RTMP / SRT por clave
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
          {/* 1. Panel de Control de Emisión en Vivo (Programa + Audio Maestro) */}
          <div
            className={`rounded border p-3 flex flex-col gap-2.5 ${
              isLiveStreaming
                ? 'bg-[#2A1417] border-[#DC2626]'
                : 'bg-[#12161E] border-[#2A3242]'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-0.5">
                <div className="font-bold text-white flex items-center gap-2">
                  <span>Control Maestro de Emisión (Señal de Programa + Audio Mix)</span>
                  {ffmpegAvailable === true && (
                    <span className="px-1.5 py-0.5 rounded-xs bg-[#16A34A]/20 border border-[#22C55E]/40 text-[10px] text-[#4ADE80]">
                      Puente RTMP/SRT FFmpeg Listo
                    </span>
                  )}
                  {ffmpegAvailable === false && (
                    <span className="px-1.5 py-0.5 rounded-xs bg-[#EA580C]/20 border border-[#F97316]/40 text-[10px] text-[#FDBA74]">
                      Sin FFmpeg local (Modo Grabación WebM)
                    </span>
                  )}
                </div>
                <div className="text-[11px] text-[#9CA3AF]">
                  {isLiveStreaming
                    ? liveMode === 'rtmp_ffmpeg'
                      ? `Transmitiendo en directo hacia ${enabledCount} destino(s) · Datos enviados: ${formatBytes(
                          liveBytesSent
                        )}`
                      : `Codificando emisión local en tiempo real (${formatBytes(
                          liveBytesSent
                        )}) lista para descargar o retransmitir`
                    : `${enabledCount} destino(s) habilitado(s) · ${
                        config.resolution
                      } a ${config.fps} fps · ${config.bitrateKbps} kbps`}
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

          {/* 2. Cuenta Conectada de Google & YouTube */}
          <div className="bg-[#121419] border border-[#2A2E37] rounded p-3 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Youtube className="w-5 h-5 text-[#EF4444] shrink-0" />
                <div>
                  <div className="font-bold text-white">
                    Cuenta de Google y YouTube Studio
                  </div>
                  <div className="text-[11px] text-[#9CA3AF]">
                    Inicia sesión para consultar tus canales, cargar claves reales o crear nuevas transmisiones de YouTube
                  </div>
                </div>
              </div>

              {googleProfile && hasActiveToken ? (
                <div className="flex flex-wrap items-center gap-2">
                  <div className="flex items-center gap-2 bg-[#1A1E26] border border-[#2D3442] rounded px-2.5 py-1">
                    {googleProfile.photoURL && (
                      <img
                        src={googleProfile.photoURL}
                        alt={googleProfile.displayName}
                        className="w-6 h-6 rounded-full object-cover"
                      />
                    )}
                    <div className="leading-tight">
                      <div className="text-[11px] font-semibold text-white">
                        {googleProfile.displayName}
                      </div>
                      <div className="text-[10px] text-[#9CA3AF]">
                        {ytChannels[0]
                          ? `Canal: ${ytChannels[0].title}${
                              ytChannels[0].subscriberCount
                                ? ` · ${ytChannels[0].subscriberCount} suscriptores`
                                : ''
                            }`
                          : googleProfile.email}
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={ytLoadingData}
                    onClick={() => {
                      const tok = getGoogleAccessToken();
                      if (tok) void loadYoutubeWorkspace(tok);
                    }}
                    className="flex items-center gap-1 px-2.5 py-1.5 rounded bg-[#232732] hover:bg-[#313746] text-white text-[11px]"
                    title="Actualizar canales y eventos de YouTube"
                  >
                    <RefreshCw
                      className={`w-3.5 h-3.5 ${ytLoadingData ? 'animate-spin' : ''}`}
                    />
                    <span>Actualizar</span>
                  </button>

                  <button
                    type="button"
                    disabled={authLoading}
                    onClick={() => void handleGoogleSignOut()}
                    className="flex items-center gap-1 px-2.5 py-1.5 rounded bg-[#2A1B1E] hover:bg-[#3F2025] border border-[#7F1D1D]/50 text-[#FCA5A5] text-[11px]"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Cerrar sesión</span>
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={authLoading}
                  onClick={() => void handleGoogleSignIn()}
                  className="inline-flex items-center gap-2.5 px-3.5 py-2 rounded bg-white hover:bg-[#F3F4F6] text-[#1F2937] font-semibold text-xs shadow-sm border border-[#D1D5DB] transition-colors disabled:opacity-60"
                >
                  <GoogleLogoSvg />
                  <span>
                    {authLoading
                      ? 'Conectando con Google...'
                      : googleProfile && !hasActiveToken
                      ? 'Renovar acceso con Google / YouTube'
                      : 'Iniciar sesión con Google'}
                  </span>
                </button>
              )}
            </div>

            {authError && (
              <div className="rounded bg-[#DC2626]/15 border border-[#EF4444]/50 px-3 py-2 text-[11px] text-[#FCA5A5] flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{authError}</span>
              </div>
            )}
          </div>

          {/* 3. Selector de Plataforma + Asistente de 2 Modos (Cuenta vs Clave) */}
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

            {/* Asistente interactivo de 2 Modos para la plataforma elegida */}
            {wizardPlatform && activePreset && (
              <div className="mt-2 rounded border border-[#384152] bg-[#161A22] p-3.5 space-y-3">
                <div className="flex items-center justify-between gap-2 border-b border-[#282F3D] pb-2">
                  <div className="flex items-center gap-2">
                    {wizardStep !== 'choose_mode' && (
                      <button
                        type="button"
                        onClick={() => {
                          setWizardStep('choose_mode');
                          setYtPendingConfirm(false);
                        }}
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
                        ? `Conectar ${activePreset.label} con tu Cuenta`
                        : `Conectar ${activePreset.label} por Clave de Transmisión`}
                    </span>
                  </div>
                </div>

                {/* Paso 1: Elegir entre Loguearme con mi Cuenta vs Por Clave */}
                {wizardStep === 'choose_mode' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => setWizardStep('account')}
                      className="p-3.5 rounded border border-[#2F3746] hover:border-[#22C55E] bg-[#1B202B] hover:bg-[#192622] text-left transition-colors flex flex-col gap-1.5"
                    >
                      <div className="flex items-center gap-2 font-bold text-white text-xs">
                        <UserCheck className="w-4 h-4 text-[#22C55E]" />
                        <span>Modo 1: Loguearme / Conectar con mi Cuenta</span>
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
                        Ingresa manualmente la URL del servidor RTMP/RTMPS/SRT y la clave secreta de transmisión.
                      </p>
                    </button>
                  </div>
                )}

                {/* Paso 2A: Modo Cuenta */}
                {wizardStep === 'account' && activePreset.supportsDirectGoogleApi && (
                  <div className="space-y-3">
                    {!googleProfile || !hasActiveToken ? (
                      <div className="rounded border border-[#2D3544] bg-[#12151C] p-4 flex flex-col items-center text-center gap-3">
                        <p className="text-xs text-[#CBD5E1] max-w-md">
                          Inicia sesión con tu cuenta de Google para acceder a tu canal de YouTube, listar tus eventos programados o crear una nueva transmisión en vivo directamente desde aquí.
                        </p>
                        <button
                          type="button"
                          disabled={authLoading}
                          onClick={() => void handleGoogleSignIn()}
                          className="inline-flex items-center gap-2.5 px-4 py-2 rounded bg-white hover:bg-[#F3F4F6] text-[#1F2937] font-semibold text-xs shadow border border-[#D1D5DB]"
                        >
                          <GoogleLogoSvg />
                          <span>
                            {authLoading ? 'Conectando...' : 'Iniciar sesión con Google'}
                          </span>
                        </button>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        <div className="flex items-center gap-2 border-b border-[#282F3D] pb-2">
                          <button
                            type="button"
                            onClick={() => {
                              setYtSubMode('create');
                              setYtPendingConfirm(false);
                            }}
                            className={`px-3 py-1 rounded text-[11px] font-semibold ${
                              ytSubMode === 'create'
                                ? 'bg-[#DC2626] text-white'
                                : 'bg-[#222733] text-[#CBD5E1] hover:text-white'
                            }`}
                          >
                            + Crear Nueva Transmisión en YouTube
                          </button>
                          <button
                            type="button"
                            onClick={() => setYtSubMode('existing')}
                            className={`px-3 py-1 rounded text-[11px] font-semibold ${
                              ytSubMode === 'existing'
                                ? 'bg-[#2563EB] text-white'
                                : 'bg-[#222733] text-[#CBD5E1] hover:text-white'
                            }`}
                          >
                            Mis Transmisiones Existentes ({ytBroadcasts.length})
                          </button>
                        </div>

                        {ytSubMode === 'create' ? (
                          <div className="space-y-2.5">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                              <label className="flex flex-col gap-1 text-[11px] text-[#9CA3AF]">
                                Título de la transmisión en YouTube
                                <input
                                  type="text"
                                  value={ytTitle}
                                  onChange={(e) => setYtTitle(e.target.value)}
                                  placeholder="Ej. Servicio Dominical en Vivo"
                                  className="px-2.5 py-1.5 bg-[#111317] border border-[#2F3542] rounded text-xs text-white"
                                />
                              </label>

                              <div className="grid grid-cols-2 gap-2">
                                <label className="flex flex-col gap-1 text-[11px] text-[#9CA3AF]">
                                  Privacidad
                                  <select
                                    value={ytPrivacy}
                                    onChange={(e) =>
                                      setYtPrivacy(
                                        e.target.value as 'public' | 'unlisted' | 'private'
                                      )
                                    }
                                    className="px-2 py-1.5 bg-[#111317] border border-[#2F3542] rounded text-xs text-white"
                                  >
                                    <option value="unlisted">No listado</option>
                                    <option value="public">Público</option>
                                    <option value="private">Privado</option>
                                  </select>
                                </label>
                                <label className="flex flex-col gap-1 text-[11px] text-[#9CA3AF]">
                                  Latencia YouTube
                                  <select
                                    value={ytLatency}
                                    onChange={(e) =>
                                      setYtLatency(
                                        e.target.value as 'normal' | 'low' | 'ultraLow'
                                      )
                                    }
                                    className="px-2 py-1.5 bg-[#111317] border border-[#2F3542] rounded text-xs text-white"
                                  >
                                    <option value="low">Baja latencia</option>
                                    <option value="ultraLow">Ultra baja</option>
                                    <option value="normal">Normal (4K)</option>
                                  </select>
                                </label>
                              </div>
                            </div>

                            <label className="flex flex-col gap-1 text-[11px] text-[#9CA3AF]">
                              Descripción (opcional)
                              <textarea
                                rows={2}
                                value={ytDescription}
                                onChange={(e) => setYtDescription(e.target.value)}
                                placeholder="Detalles o enlaces que verán tus espectadores..."
                                className="px-2.5 py-1.5 bg-[#111317] border border-[#2F3542] rounded text-xs text-white resize-none"
                              />
                            </label>

                            <label className="flex items-center gap-2 text-[11px] text-[#CBD5E1] cursor-pointer">
                              <input
                                type="checkbox"
                                checked={ytAutoStart}
                                onChange={(e) => setYtAutoStart(e.target.checked)}
                                className="accent-[#16A34A]"
                              />
                              <span>
                                Iniciar transmisión automáticamente en YouTube al recibir señal RTMP
                              </span>
                            </label>

                            {!ytPendingConfirm ? (
                              <div className="flex justify-end">
                                <button
                                  type="button"
                                  onClick={() => setYtPendingConfirm(true)}
                                  className="px-4 py-1.5 rounded bg-[#DC2626] hover:bg-[#B91C1C] text-white font-bold text-xs"
                                >
                                  Revisar y Crear en YouTube
                                </button>
                              </div>
                            ) : (
                              <div className="rounded border border-[#F59E0B]/60 bg-[#251E14] p-3 space-y-2">
                                <div className="flex items-center gap-2 text-[#FDE68A] font-bold text-xs">
                                  <ShieldCheck className="w-4 h-4 shrink-0" />
                                  <span>Confirmar creación de evento en tu cuenta de YouTube</span>
                                </div>
                                <p className="text-[11px] text-[#E5E7EB]">
                                  Se creará la transmisión <strong>"{ytTitle}"</strong> en tu canal{' '}
                                  <strong>{ytChannels[0]?.title || googleProfile.email}</strong> con privacidad{' '}
                                  <strong>
                                    {ytPrivacy === 'public'
                                      ? 'Pública'
                                      : ytPrivacy === 'unlisted'
                                      ? 'No listada'
                                      : 'Privada'}
                                  </strong>{' '}
                                  y se generará automáticamente su clave RTMP.
                                </p>
                                <div className="flex items-center justify-end gap-2">
                                  <button
                                    type="button"
                                    onClick={() => setYtPendingConfirm(false)}
                                    className="px-3 py-1 rounded bg-[#262B35] hover:bg-[#313744] text-[#E5E7EB]"
                                  >
                                    Cancelar
                                  </button>
                                  <button
                                    type="button"
                                    disabled={ytCreating}
                                    onClick={() => void handleConfirmCreateYoutubeBroadcast()}
                                    className="px-4 py-1.5 rounded bg-[#16A34A] hover:bg-[#15803D] text-white font-bold disabled:opacity-60"
                                  >
                                    {ytCreating
                                      ? 'Creando evento en YouTube...'
                                      : 'Confirmar y Crear Transmisión'}
                                  </button>
                                </div>
                              </div>
                            )}
                          </div>
                        ) : (
                          <div className="space-y-2 max-h-52 overflow-y-auto">
                            {ytLoadingData ? (
                              <div className="py-6 text-center text-[#9CA3AF]">
                                Cargando eventos de tu canal...
                              </div>
                            ) : ytBroadcasts.length === 0 ? (
                              <div className="py-5 text-center text-[#9CA3AF]">
                                No se encontraron transmisiones recientes en este canal. Usa "+ Crear Nueva Transmisión en YouTube".
                              </div>
                            ) : (
                              ytBroadcasts.map((bc) => (
                                <div
                                  key={bc.id}
                                  className="p-2.5 rounded bg-[#12151C] border border-[#2C3342] flex flex-wrap items-center justify-between gap-2"
                                >
                                  <div className="min-w-0 flex-1">
                                    <div className="font-semibold text-white truncate">
                                      {bc.title}
                                    </div>
                                    <div className="text-[10px] text-[#9CA3AF] flex flex-wrap gap-2 mt-0.5">
                                      <span>Estado: {bc.lifeCycleStatus}</span>
                                      <span>·</span>
                                      <span>
                                        {bc.privacyStatus === 'public'
                                          ? 'Público'
                                          : bc.privacyStatus === 'unlisted'
                                          ? 'No listado'
                                          : 'Privado'}
                                      </span>
                                      {bc.streamKey && <span>· Clave RTMP lista</span>}
                                    </div>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => handleLinkExistingYoutubeBroadcast(bc)}
                                    className="px-3 py-1 rounded bg-[#16A34A] hover:bg-[#15803D] text-white font-bold text-[11px] shrink-0"
                                  >
                                    Usar esta Transmisión
                                  </button>
                                </div>
                              ))
                            )}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {/* Paso 2A para otras redes (Facebook / Twitch / Kick / TikTok / Instagram / RTMP / SRT) */}
                {wizardStep === 'account' && !activePreset.supportsDirectGoogleApi && (
                  <div className="space-y-3">
                    <div className="rounded bg-[#12151C] border border-[#2C3342] p-3 flex flex-wrap items-center justify-between gap-2">
                      <p className="text-[11px] text-[#CBD5E1] flex-1 min-w-[220px]">
                        Identifica tu cuenta o página de <strong>{activePreset.label}</strong> y abre su panel oficial para autorizar y copiar tu clave de emisión si deseas emitir en directo desde aquí.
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

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <label className="flex flex-col gap-1 text-[11px] text-[#9CA3AF]">
                        Nombre de cuenta / Página / Canal
                        <input
                          type="text"
                          value={socialHandle}
                          onChange={(e) => setSocialHandle(e.target.value)}
                          placeholder={`Ej. @mi_canal (${activePreset.label})`}
                          className="px-2.5 py-1.5 bg-[#111317] border border-[#2F3542] rounded text-xs text-white"
                        />
                      </label>

                      <label className="flex flex-col gap-1 text-[11px] text-[#9CA3AF]">
                        Servidor de entrada
                        {activePreset.serverChoices ? (
                          <select
                            value={socialServerUrl}
                            onChange={(e) => setSocialServerUrl(e.target.value)}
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
                            value={socialServerUrl}
                            onChange={(e) => setSocialServerUrl(e.target.value)}
                            className="px-2.5 py-1.5 bg-[#111317] border border-[#2F3542] rounded text-xs text-white font-mono-tabular"
                          />
                        )}
                      </label>

                      <label className="flex flex-col gap-1 text-[11px] text-[#9CA3AF]">
                        Clave de transmisión (opcional ahora)
                        <input
                          type="password"
                          value={socialKey}
                          onChange={(e) => setSocialKey(e.target.value)}
                          placeholder="Pega la clave de tu cuenta..."
                          className="px-2.5 py-1.5 bg-[#111317] border border-[#2F3542] rounded text-xs text-white font-mono-tabular"
                        />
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
                        onClick={() => {
                          const handle = socialHandle.trim();
                          appendDestination({
                            id: `stream_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
                            platform: wizardPlatform,
                            name: handle ? `${activePreset.label} (${handle})` : activePreset.label,
                            enabled: true,
                            serverUrl: socialServerUrl || activePreset.defaultUrl,
                            streamKey: socialKey.trim(),
                            connectionMode: 'account',
                            accountHandle: handle || undefined,
                          });
                        }}
                        className="px-4 py-1.5 rounded bg-[#16A34A] hover:bg-[#15803D] text-white font-bold"
                      >
                        Vincular Cuenta a Transmisión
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
                Destinos de Transmisión Activos ({config.destinations.length})
              </span>
              <span className="text-[11px] text-[#9CA3AF]">
                {config.mode === 'single' ? 'Modo: Destino Único' : 'Modo: Multiplataforma Simultánea'}
              </span>
            </div>

            {config.destinations.length === 0 ? (
              <div className="rounded border border-dashed border-[#2C313E] bg-[#161920] p-5 text-center text-xs text-[#8B93A3]">
                No hay destinos configurados todavía. Selecciona arriba cualquier plataforma para conectarla por Cuenta o por Clave.
              </div>
            ) : (
              <div className="space-y-2.5">
                {config.destinations.map((dest) => {
                  const preset = PLATFORM_PRESETS.find((p) => p.platform === dest.platform);
                  const revealed = Boolean(revealedKeys[dest.id]);
                  const matchedBc = dest.youtubeBroadcastId
                    ? ytBroadcasts.find((b) => b.id === dest.youtubeBroadcastId)
                    : undefined;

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
                            {dest.connectionMode === 'account' ? 'Por Cuenta' : 'Por Clave'}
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
                              <span>Ver en YouTube</span>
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
                          {matchedBc && (
                            <span className="px-1.5 py-0.5 rounded bg-[#1E293B] text-[#93C5FD] text-[10px]">
                              Estado YouTube: {matchedBc.lifeCycleStatus}
                            </span>
                          )}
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

                      {/* Controles en vivo de YouTube Broadcast + Bitrate individual */}
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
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

                        {dest.youtubeBroadcastId && hasActiveToken && (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={transitionBusyId === dest.youtubeBroadcastId}
                              onClick={() =>
                                setConfirmTransition({
                                  broadcastId: dest.youtubeBroadcastId!,
                                  title: dest.name,
                                  nextStatus: 'live',
                                })
                              }
                              className="px-2.5 py-1 rounded bg-[#16A34A] hover:bg-[#15803D] text-white font-bold text-[10px]"
                            >
                              Pasar a EN VIVO (YouTube)
                            </button>
                            <button
                              type="button"
                              disabled={transitionBusyId === dest.youtubeBroadcastId}
                              onClick={() =>
                                setConfirmTransition({
                                  broadcastId: dest.youtubeBroadcastId!,
                                  title: dest.name,
                                  nextStatus: 'complete',
                                })
                              }
                              className="px-2.5 py-1 rounded bg-[#7F1D1D] hover:bg-[#991B1B] text-white font-semibold text-[10px]"
                            >
                              Finalizar Evento
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Confirmación explícita antes de cambiar estado público de un evento en YouTube */}
            {confirmTransition && (
              <div className="rounded border border-[#F59E0B]/70 bg-[#251E14] p-3 flex flex-wrap items-center justify-between gap-2">
                <div className="text-[11px] text-[#FDE68A] flex-1 min-w-[220px]">
                  {confirmTransition.nextStatus === 'live'
                    ? `¿Confirmas pasar "${confirmTransition.title}" a EN VIVO público/visible en YouTube? Asegúrate de haber iniciado la señal RTMP primero.`
                    : `¿Confirmas finalizar definitivamente el evento "${confirmTransition.title}" en YouTube? No podrá reabrirse después.`}
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setConfirmTransition(null)}
                    className="px-3 py-1 rounded bg-[#262B35] text-white text-[11px]"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    disabled={Boolean(transitionBusyId)}
                    onClick={() => void handleExecuteYoutubeTransition()}
                    className="px-3 py-1 rounded bg-[#DC2626] hover:bg-[#B91C1C] text-white font-bold text-[11px]"
                  >
                    {transitionBusyId ? 'Aplicando...' : 'Confirmar en YouTube'}
                  </button>
                </div>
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
            Las claves RTMP se guardan localmente en tu proyecto; tu sesión de Google nunca guarda tokens en caché persistente.
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded bg-[#EA580C] hover:bg-[#DC2626] text-xs font-semibold text-white"
          >
            Cerrar y Volver al Estudio
          </button>
        </div>
      </div>
    </div>
  );
};
