export type SourceType =
  | 'video'
  | 'image'
  | 'audio'
  | 'camera'
  | 'hdmi'
  | 'screen'
  | 'window'
  | 'browser'
  | 'presentation'
  | 'color'
  | 'loop_video'
  | 'playlist'
  | 'text'
  | 'clock'
  | 'remote_cam'
  | 'ip_stream';

export type SceneCategory =
  | 'General'
  | 'Bienvenida'
  | 'Alabanza'
  | 'Predicación'
  | 'Lectura bíblica'
  | 'Anuncios'
  | 'Videos'
  | 'Fondo de espera'
  | 'Despedida';

export type TransitionType =
  | 'CUT'
  | 'FADE'
  | 'WIPE'
  | 'SLIDE'
  | 'ZOOM'
  | 'CROSS_ZOOM'
  | 'FTB'
  | 'STINGER';

export type OutputContentMode = 'PROGRAM' | 'PREVIEW' | 'MULTIVIEW' | 'BLACK';

export type MultiviewPunchMode = 'program_cut' | 'program_auto' | 'preview';

export type StreamPlatformType =
  | 'youtube'
  | 'facebook'
  | 'twitch'
  | 'kick'
  | 'tiktok'
  | 'instagram'
  | 'custom_rtmp'
  | 'srt'
  | 'ndi'
  | 'vdo_ninja'
  | 'webrtc_whip'
  | 'webrtc_link'
  | 'rtsp'
  | 'udp_mpegts';

export interface StreamDestination {
  id: string;
  platform: StreamPlatformType;
  name: string;
  enabled: boolean;
  serverUrl: string;
  streamKey: string;
  useCustomBitrate?: boolean;
  customBitrateKbps?: number;
  connectionMode?: 'account' | 'stream_key';
  accountLabel?: string;
  accountHandle?: string;
  channelTitle?: string;
  youtubeBroadcastId?: string;
  youtubeStreamId?: string;
  youtubeWatchUrl?: string;
  privacyStatus?: 'public' | 'unlisted' | 'private';
}

export interface StreamSettingsConfig {
  mode: 'single' | 'multiplatform';
  encoder: 'nvenc_h264' | 'hevc_gpu' | 'x264_cpu';
  resolution: '1280x720' | '1920x1080' | '2560x1440' | '3840x2160' | '7680x4320';
  fps: 30 | 60;
  bitrateKbps: number;
  audioBitrateKbps: 128 | 192 | 256 | 320;
  rateControl: 'CBR' | 'VBR';
  keyframeIntervalSec: number;
  lowLatencyMode: boolean;
  destinations: StreamDestination[];
}

export type OverlayEffectType =
  | 'cut'
  | 'fade'
  | 'slide_left'
  | 'slide_right'
  | 'slide_up'
  | 'slide_down'
  | 'zoom'
  | 'wipe';

export interface OverlayChannelEffectConfig {
  inEffect: OverlayEffectType;
  outEffect: OverlayEffectType;
  inDurationMs: number;
  outDurationMs: number;
  autoHideSec: number; // 0 = manual
}

export type BannerStylePreset =
  | 'glass_modern'
  | 'broadcast_bar'
  | 'minimal_clean'
  | 'gradient_event'
  | 'neon_dark';

export type TextPresetKind =
  | 'title'
  | 'subtitle'
  | 'bible_verse'
  | 'preacher'
  | 'song'
  | 'announcement'
  | 'lower_third';

export interface TextSourceConfig {
  kind: TextPresetKind;
  title: string;
  subtitle: string;
  fontFamily: string;
  fontSize: number;
  color: string;
  subtitleColor: string;
  align: 'left' | 'center' | 'right';
  verticalAlign: 'top' | 'middle' | 'bottom';
  shadow: boolean;
  backgroundColor: string;
  backgroundOpacity: number; // 0..1
  paddingX: number;
  paddingY: number;
  // Modern customizable lower-third / banner options (with or without logo + entry/exit effects)
  stylePreset?: BannerStylePreset;
  accentColor?: string;
  cornerRadius?: number;
  showLogo?: boolean;
  logoDataUrl?: string;
  logoPosition?: 'left' | 'right';
  logoShape?: 'rounded' | 'circle' | 'square';
  badgeText?: string;
  inEffect?: OverlayEffectType;
  outEffect?: OverlayEffectType;
  inDurationMs?: number;
  outDurationMs?: number;
  autoHideSec?: number;
}

export interface ClockSourceConfig {
  mode: 'clock' | 'countdown' | 'target_time' | 'stopwatch';
  format24h: boolean;
  showSeconds: boolean;
  countdownSeconds: number;
  remainingSeconds: number;
  elapsedSeconds: number;
  targetTimeHHMM?: string;
  endMessage?: string;
  showProgressBar?: boolean;
  alertLastSeconds?: number;
  running: boolean;
  label: string;
  color: string;
  accentColor?: string;
  backgroundColor: string;
  backgroundOpacity: number;
  fontSize: number;
  fontFamily?: string;
}

export interface ColorSourceConfig {
  mode: 'solid' | 'gradient';
  colorA: string;
  colorB: string;
  angleDeg: number;
}

export interface PresentationSlide {
  id: string;
  name: string;
  imageUrl?: string;
  blobKey?: string;
  title?: string;
  body?: string;
  backgroundColor?: string;
  textColor?: string;
}

export interface PresentationSourceConfig {
  slides: PresentationSlide[];
  currentIndex: number;
}

export interface PlaylistItem {
  id: string;
  name: string;
  mediaType: 'video' | 'audio' | 'image';
  url?: string;
  blobKey?: string;
  durationSec: number;
  imageHoldSec: number;
}

export interface PlaylistSourceConfig {
  items: PlaylistItem[];
  currentIndex: number;
  autoAdvance: boolean;
  repeatList: boolean;
}

export interface AudioConfig {
  enabled: boolean;
  volume: number; // 0..1.5
  gainDb: number; // -12..+12
  pan: number; // -1..+1
  muted: boolean;
  audioFollowVideo: boolean;
  outputDeviceId: string;
}

export interface MediaPlaybackState {
  playing: boolean;
  loop: boolean;
  currentTime: number;
  duration: number;
  autoPlayOnProgram: boolean;
  pauseOnExitProgram: boolean;
}

export type CameraCaptureMode =
  | 'usb'
  | 'hdmi'
  | 'vdo_ninja'
  | 'webrtc_qr'
  | 'ndi'
  | 'srt'
  | 'whep'
  | 'rtsp'
  | 'hls_mjpeg';

export interface CameraSourceConfig {
  mode: CameraCaptureMode;
  audioDeviceId?: string;
  fps?: number;
  mirrorX?: boolean;
  flipY?: boolean;
  brightness?: number; // 0.5..1.5 (1 = normal)
  contrast?: number; // 0.5..1.5 (1 = normal)
  vdoNinjaUrl?: string;
  roomId?: string;
  streamUrl?: string;
  ndiSourceName?: string;
  ndiGroup?: string;
  srtMode?: 'caller' | 'listener' | 'rendezvous';
  srtLatencyMs?: number;
  srtStreamId?: string;
  srtPassphrase?: string;
  whepToken?: string;
  useLocalFfmpegBridge?: boolean;
}

export type CameraOutputProtocol =
  | 'webrtc_link'
  | 'vdo_ninja'
  | 'webrtc_whip'
  | 'srt'
  | 'ndi'
  | 'rtsp'
  | 'rtmp'
  | 'udp_mpegts';

export interface CameraOutputTarget {
  id: string;
  name: string;
  protocol: CameraOutputProtocol;
  sourceId: string; // 'program' | 'preview' | MediaSource.id
  enabled: boolean;
  active: boolean;
  // Shared / Protocol-specific fields
  targetUrl: string;
  roomId?: string;
  vdoNinjaPushUrl?: string;
  vdoNinjaViewUrl?: string;
  bearerToken?: string;
  srtMode?: 'caller' | 'listener' | 'rendezvous';
  srtHost?: string;
  srtPort?: number;
  srtLatencyMs?: number;
  srtStreamId?: string;
  srtPassphrase?: string;
  ndiName?: string;
  ndiGroup?: string;
  ndiMode?: 'ndi_full' | 'ndi_hx';
  ndiAlpha?: boolean;
  bitrateKbps?: number;
  fps?: 30 | 60;
}

export interface MediaSource {
  id: string;
  name: string;
  type: SourceType;
  url?: string;
  blobKey?: string;
  deviceId?: string;
  deviceLabel?: string;
  browserUrl?: string;
  width?: number;
  height?: number;
  cameraConfig?: CameraSourceConfig;
  textConfig?: TextSourceConfig;
  clockConfig?: ClockSourceConfig;
  colorConfig?: ColorSourceConfig;
  presentationConfig?: PresentationSourceConfig;
  playlistConfig?: PlaylistSourceConfig;
  audio: AudioConfig;
  playback: MediaPlaybackState;
  status: 'ready' | 'live' | 'error' | 'offline';
  errorMessage?: string;
}

export interface LayerCrop {
  top: number; // 0..0.45
  right: number;
  bottom: number;
  left: number;
}

export interface SceneLayer {
  id: string;
  sourceId: string;
  name: string;
  x: number; // normalized 0..1 (center or top-left? top-left 0..1 relative to 1920x1080)
  y: number;
  width: number; // normalized 0..1
  height: number; // normalized 0..1
  rotation: number; // degrees -180..180
  opacity: number; // 0..1
  crop: LayerCrop;
  visible: boolean;
  locked: boolean;
  zIndex: number;
}

export interface Scene {
  id: string;
  name: string;
  category: SceneCategory;
  layers: SceneLayer[];
  hotkey?: string;
}

export interface OutputScreenInfo {
  id: string;
  label: string;
  width: number;
  height: number;
  refreshRate: number | null;
  devicePixelRatio: number;
  isPrimary: boolean;
  isInternal: boolean;
  isActive: boolean;
  availLeft: number;
  availTop: number;
}

export interface ShortcutBinding {
  action: 'CUT' | 'FADE' | 'FTB' | 'TOGGLE_OUTPUT' | 'PLAY_PAUSE' | 'EXIT_FULLSCREEN';
  label: string;
  key: string; // e.g., 'F1', 'F2', ' ', 'Escape'
}

export interface StudioProject {
  id: string;
  name: string;
  updatedAt: string;
  resolution: {
    width: number;
    height: number;
  };
  scenes: Scene[];
  sources: MediaSource[];
  overlays: SceneLayer[]; // Global graphic overlays / lower-thirds toggleable over Program
  activeOverlayIds: string[];
  previewSceneId: string;
  programSceneId: string;
  transitionType: TransitionType;
  transitionDurationMs: number;
  fadeToBlackActive: boolean;
  lastScreenId: string | null;
  outputResolution: string;
  outputContentMode: OutputContentMode;
  performanceMode: 'gpu_max' | 'balanced' | 'low_ram';
  masterVolume: number;
  masterMuted: boolean;
  shortcuts: ShortcutBinding[];
  streamConfig?: StreamSettingsConfig;
  overlayEffects?: Record<'1' | '2' | '3' | '4', OverlayChannelEffectConfig>;
  cameraOutputs?: CameraOutputTarget[];
}

export interface ChannelMeterLevels {
  leftDb: number; // -60..0
  rightDb: number;
  peakDb: number;
}
