import {
  OverlayChannelEffectConfig,
  ShortcutBinding,
  StreamSettingsConfig,
  StudioProject,
} from '../types/studio';

export const DEFAULT_SHORTCUTS: ShortcutBinding[] = [
  { action: 'CUT', label: 'Corte directo', key: 'F1' },
  { action: 'FADE', label: 'Transición suave (Desvanecer)', key: 'F2' },
  { action: 'FTB', label: 'Fundido a negro', key: 'F3' },
  { action: 'TOGGLE_OUTPUT', label: 'Activar / Detener Salida', key: 'F4' },
  { action: 'PLAY_PAUSE', label: 'Reproducir / Pausar fuente activa', key: ' ' },
  { action: 'EXIT_FULLSCREEN', label: 'Salir de pantalla completa', key: 'Escape' },
];

export function createDefaultStreamConfig(): StreamSettingsConfig {
  return {
    mode: 'multiplatform',
    encoder: 'nvenc_h264',
    resolution: '1920x1080',
    fps: 60,
    bitrateKbps: 6000,
    audioBitrateKbps: 192,
    rateControl: 'CBR',
    keyframeIntervalSec: 2,
    lowLatencyMode: true,
    destinations: [],
  };
}

export function createDefaultOverlayEffects(): Record<
  '1' | '2' | '3' | '4',
  OverlayChannelEffectConfig
> {
  return {
    '1': {
      inEffect: 'slide_up',
      outEffect: 'slide_down',
      inDurationMs: 420,
      outDurationMs: 360,
      autoHideSec: 0,
    },
    '2': {
      inEffect: 'slide_right',
      outEffect: 'slide_right',
      inDurationMs: 400,
      outDurationMs: 350,
      autoHideSec: 0,
    },
    '3': {
      inEffect: 'fade',
      outEffect: 'fade',
      inDurationMs: 450,
      outDurationMs: 400,
      autoHideSec: 0,
    },
    '4': {
      inEffect: 'zoom',
      outEffect: 'fade',
      inDurationMs: 400,
      outDurationMs: 350,
      autoHideSec: 0,
    },
  };
}

export function createDefaultProject(): StudioProject {
  return {
    id: `proj_${Date.now()}`,
    name: 'Proyecto Local',
    updatedAt: new Date().toISOString(),
    resolution: { width: 1920, height: 1080 },
    sources: [],
    scenes: [
      {
        id: 'scene_main',
        name: 'Escena 1',
        category: 'General',
        layers: [],
        hotkey: '1',
      },
    ],
    overlays: [],
    activeOverlayIds: [],
    previewSceneId: 'scene_main',
    programSceneId: 'scene_main',
    transitionType: 'FADE',
    transitionDurationMs: 500,
    fadeToBlackActive: false,
    lastScreenId: null,
    outputResolution: 'project',
    outputContentMode: 'PROGRAM',
    performanceMode: 'gpu_max',
    masterVolume: 1,
    masterMuted: false,
    shortcuts: DEFAULT_SHORTCUTS,
    streamConfig: createDefaultStreamConfig(),
    overlayEffects: createDefaultOverlayEffects(),
    cameraOutputs: [],
  };
}
