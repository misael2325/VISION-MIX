import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, RotateCcw, X } from 'lucide-react';
import {
  MediaSource,
  MultiviewPunchMode,
  OutputContentMode,
  OutputScreenInfo,
  OverlayEffectType,
  Scene,
  SceneCategory,
  SceneLayer,
  ShortcutBinding,
  SourceType,
  StudioProject,
  TransitionType,
} from './types/studio';
import {
  createDefaultOverlayEffects,
  createDefaultProject,
  createDefaultStreamConfig,
} from './engine/defaultProject';
import {
  exportProjectToJsonFile,
  loadProjectAutosave,
  markSessionActive,
  saveProjectAutosave,
  wasUncleanShutdown,
} from './engine/mediaStorage';
import { audioEngine } from './engine/audioEngine';
import { mediaRegistry } from './engine/mediaRegistry';
import {
  AnimatedOverlayEntry,
  compositeTransition,
  renderSceneToCanvas,
} from './engine/compositor';
import {
  detectScreens,
  hasExtendedDesktop,
  OUTPUT_CHANNEL_NAME,
  OutputChannelMessage,
  parseOutputResolution,
  subscribeScreenChanges,
} from './engine/screenManager';
import { startBackgroundFrameClock } from './engine/frameClock';
import { getMonitorCanvasSize } from './engine/resolutions';

import { TopToolbar } from './components/TopToolbar';
import { PreviewMonitor, ProgramMonitor } from './components/MonitorPanel';
import { TransitionCenter } from './components/TransitionCenter';
import { SceneManagerPanel } from './components/SceneManagerPanel';
import { AudioMixerPanel } from './components/AudioMixerPanel';
import { InputsDock } from './components/InputsDock';
import { AddSourceModal } from './components/AddSourceModal';
import { SourceSettingsModal } from './components/SourceSettingsModal';
import { ScreenOutputModal } from './components/ScreenOutputModal';
import { StandaloneProjectorWindow } from './components/ProjectorOutputView';
import { MultiviewGrid } from './components/MultiviewGrid';
import { ShortcutsModal } from './components/ShortcutsModal';
import { DesktopGuideModal } from './components/DesktopGuideModal';
import { QuickTimerModal } from './components/QuickTimerModal';
import { HardwareResourcesModal } from './components/HardwareResourcesModal';
import { StreamConfigModal } from './components/StreamConfigModal';
import { BannerOverlayModal } from './components/BannerOverlayModal';
import { OverlayEffectsModal } from './components/OverlayEffectsModal';
import { CameraBroadcastModal } from './components/CameraBroadcastModal';
import { StandaloneMobileCamView } from './components/StandaloneMobileCamView';
import { StandaloneWatchView } from './components/StandaloneWatchView';
import {
  connectVdoNinjaStream,
  listenRemoteCameraRoom,
  parseVdoNinjaLink,
  RemoteCameraReceiverHandle,
  startVdoNinjaOutputBroadcast,
  startWebRtcOutputBroadcast,
  startWhipBroadcast,
  VdoNinjaReceiverHandle,
  WebRtcBroadcastHandle,
} from './engine/webrtcEngine';

export default function App() {
  const urlView = useMemo(() => {
    if (typeof window === 'undefined') return { mode: 'studio' as const };
    const params = new URLSearchParams(window.location.search);
    if (params.get('output') === 'projector') {
      return { mode: 'projector' as const };
    }
    const camRoom = params.get('cam');
    if (camRoom) {
      return { mode: 'cam' as const, id: camRoom };
    }
    const watchChannel = params.get('watch');
    if (watchChannel) {
      return { mode: 'watch' as const, id: watchChannel };
    }
    return { mode: 'studio' as const };
  }, []);

  if (urlView.mode === 'projector') {
    return <StandaloneProjectorWindow />;
  }
  if (urlView.mode === 'cam') {
    return <StandaloneMobileCamView roomId={urlView.id} />;
  }
  if (urlView.mode === 'watch') {
    return <StandaloneWatchView channelId={urlView.id} />;
  }

  return <StudioWorkspace />;
}

const StudioWorkspace: React.FC = () => {
  const [project, setProject] = useState<StudioProject>(() => {
    const saved = loadProjectAutosave();
    return saved || createDefaultProject();
  });

  const [showRecoveryBanner, setShowRecoveryBanner] = useState<boolean>(() =>
    wasUncleanShutdown()
  );
  const [viewMode, setViewMode] = useState<'studio' | 'multiview'>('studio');
  const [multiviewPunchMode, setMultiviewPunchMode] =
    useState<MultiviewPunchMode>('program_cut');
  const [selectedLayerId, setSelectedLayerId] = useState<string | null>(null);
  const [selectedSourceId, setSelectedSourceId] = useState<string | null>(
    () => project.sources[0]?.id || null
  );

  // Modals
  const [addSourceOpen, setAddSourceOpen] = useState(false);
  const [addSourceInitialType, setAddSourceInitialType] = useState<SourceType | undefined>(undefined);
  const [quickTimerOpen, setQuickTimerOpen] = useState(false);
  const [hardwareModalOpen, setHardwareModalOpen] = useState(false);
  const [streamModalOpen, setStreamModalOpen] = useState(false);
  const [bannerModalOpen, setBannerModalOpen] = useState(false);
  const [editingBannerSourceId, setEditingBannerSourceId] = useState<string | null>(null);
  const [overlayEffectsModalOpen, setOverlayEffectsModalOpen] = useState(false);
  const [showScenesDrawer, setShowScenesDrawer] = useState(false);
  const [settingsSourceId, setSettingsSourceId] = useState<string | null>(null);
  const [cameraBroadcastOpen, setCameraBroadcastOpen] = useState(false);
  const [cameraBroadcastSourceId, setCameraBroadcastSourceId] = useState<string | null>(null);
  const [activeViewerCounts, setActiveViewerCounts] = useState<Record<string, number>>({});
  const [cameraOutputErrors, setCameraOutputErrors] = useState<Record<string, string>>({});
  const [screenModalOpen, setScreenModalOpen] = useState(false);
  const [shortcutsModalOpen, setShortcutsModalOpen] = useState(false);
  const [guideModalOpen, setGuideModalOpen] = useState(false);

  // Screens & Output
  const [screens, setScreens] = useState<OutputScreenInfo[]>([]);
  const [screenPermState, setScreenPermState] = useState<
    'granted' | 'prompt' | 'unsupported' | 'denied'
  >('prompt');
  const [extendedDesktopDetected, setExtendedDesktopDetected] = useState<boolean>(() =>
    hasExtendedDesktop()
  );
  const [dismissedMonitorHint, setDismissedMonitorHint] = useState(false);
  const [selectedScreenId, setSelectedScreenId] = useState<string | null>(
    project.lastScreenId
  );
  const [outputActive, setOutputActive] = useState(false);
  const [projectorConnected, setProjectorConnected] = useState(false);
  const [disconnectAlert, setDisconnectAlert] = useState<string | null>(null);
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);

  // Real Live Streaming State (Master Program + Mixed Audio -> FFmpeg RTMP/SRT or WebM)
  const [isLiveStreaming, setIsLiveStreaming] = useState(false);
  const [liveMode, setLiveMode] = useState<'rtmp_ffmpeg' | 'local_webm' | null>(null);
  const [liveElapsedSec, setLiveElapsedSec] = useState(0);
  const [liveBytesSent, setLiveBytesSent] = useState(0);
  const [liveError, setLiveError] = useState<string | null>(null);
  const [liveNotice, setLiveNotice] = useState<string | null>(null);
  const [ffmpegAvailable, setFfmpegAvailable] = useState<boolean | null>(null);
  const [localRecordingUrl, setLocalRecordingUrl] = useState<string | null>(null);

  // Transition engine state
  const [tBarValue, setTBarValue] = useState(0);
  const [isTransitioning, setIsTransitioning] = useState(false);
  const [transitionProgress, setTransitionProgress] = useState(0);

  // Refs for 60fps canvas rendering without stale closures
  const previewCanvasRef = useRef<HTMLCanvasElement>(null);
  const programCanvasRef = useRef<HTMLCanvasElement>(null);
  const masterPreviewRef = useRef<HTMLCanvasElement | null>(null);
  const masterProgramRef = useRef<HTMLCanvasElement | null>(null);

  const offscreenFromRef = useRef<HTMLCanvasElement | null>(null);
  const offscreenToRef = useRef<HTMLCanvasElement | null>(null);
  const offscreenOutputRef = useRef<HTMLCanvasElement | null>(null);
  const pendingBitmapRef = useRef(false);
  const outputChannelRef = useRef<BroadcastChannel | null>(null);
  const lastProjectorSeenAtRef = useRef<number>(0);
  const forceFrameSyncRef = useRef<boolean>(false);
  const overlayAnimMapRef = useRef<
    Map<
      string,
      {
        phase: 'in' | 'out';
        startTime: number;
        activatedAt: number;
        inEffect: OverlayEffectType;
        outEffect: OverlayEffectType;
        inDurationMs: number;
        outDurationMs: number;
        autoHideSec: number;
      }
    >
  >(new Map());

  const transitionRef = useRef<{
    active: boolean;
    fromSceneId: string;
    toSceneId: string;
    type: TransitionType;
    startTime: number;
    durationMs: number;
  } | null>(null);

  const tBarTransitionRef = useRef<{
    fromSceneId: string;
    toSceneId: string;
    value: number;
  } | null>(null);

  const remoteCamReceiversRef = useRef<
    Map<string, { roomId: string; handle: RemoteCameraReceiverHandle }>
  >(new Map());
  const vdoNinjaReceiversRef = useRef<
    Map<string, { url: string; handle: VdoNinjaReceiverHandle }>
  >(new Map());
  const cameraBroadcastHandlesRef = useRef<
    Map<string, WebRtcBroadcastHandle | { close: () => void }>
  >(new Map());

  const projectRef = useRef(project);
  projectRef.current = project;
  const selectedLayerRef = useRef(selectedLayerId);
  selectedLayerRef.current = selectedLayerId;
  const outputActiveRef = useRef(outputActive);
  outputActiveRef.current = outputActive;
  const punchModeRef = useRef(multiviewPunchMode);
  punchModeRef.current = multiviewPunchMode;
  const isLiveStreamingRef = useRef(isLiveStreaming);
  isLiveStreamingRef.current = isLiveStreaming;

  const liveSessionIdRef = useRef<string | null>(null);
  const liveRecorderRef = useRef<MediaRecorder | null>(null);
  const liveChunksRef = useRef<Blob[]>([]);
  const liveChunkQueueRef = useRef<Promise<void>>(Promise.resolve());

  // Derived lookups
  const sourcesMap = useMemo(
    () => new Map(project.sources.map((s) => [s.id, s])),
    [project.sources]
  );
  const sourcesMapRef = useRef(sourcesMap);
  sourcesMapRef.current = sourcesMap;
  const previewScene = useMemo(
    () => project.scenes.find((s) => s.id === project.previewSceneId),
    [project.scenes, project.previewSceneId]
  );
  const programScene = useMemo(
    () => project.scenes.find((s) => s.id === project.programSceneId),
    [project.scenes, project.programSceneId]
  );
  const previewSourceIds = useMemo(
    () => new Set(previewScene?.layers.map((l) => l.sourceId) || []),
    [previewScene]
  );
  const programSourceIds = useMemo(() => {
    const ids = new Set(programScene?.layers.map((l) => l.sourceId) || []);
    for (const ov of project.overlays) {
      if (project.activeOverlayIds.includes(ov.id)) {
        ids.add(ov.sourceId);
      }
    }
    return ids;
  }, [programScene, project.overlays, project.activeOverlayIds]);

  const selectedScreen = useMemo(
    () => screens.find((s) => s.id === selectedScreenId) || screens[0],
    [screens, selectedScreenId]
  );
  const selectedScreenRef = useRef(selectedScreen);
  selectedScreenRef.current = selectedScreen;

  const resolvedOutputSize = useMemo(
    () => parseOutputResolution(project.outputResolution, selectedScreen, project.resolution),
    [project.outputResolution, selectedScreen, project.resolution]
  );

  // Mark session active for crash recovery detection
  useEffect(() => {
    markSessionActive(true);
    const onBeforeUnload = () => {
      saveProjectAutosave(projectRef.current);
      markSessionActive(false);
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => {
      window.removeEventListener('beforeunload', onBeforeUnload);
    };
  }, []);

  // Periodic Autosave
  useEffect(() => {
    const timer = window.setTimeout(() => {
      saveProjectAutosave(project);
      setLastSavedAt(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
    }, 1500);
    return () => window.clearTimeout(timer);
  }, [project]);

  // Trigger immediate compositor refresh whenever project structure/layer/source state changes
  useEffect(() => {
    forceFrameSyncRef.current = true;
  }, [
    project.scenes,
    project.sources,
    project.overlays,
    project.activeOverlayIds,
    project.previewSceneId,
    project.programSceneId,
    project.fadeToBlackActive,
    project.resolution,
    project.outputResolution,
    project.outputContentMode,
    project.performanceMode,
    selectedLayerId,
  ]);

  // Check local server FFmpeg capability once for streaming & SRT/RTSP bridge
  useEffect(() => {
    let active = true;
    void fetch('/api/system/capabilities')
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { hasFfmpeg?: boolean } | null) => {
        if (active && data && typeof data.hasFfmpeg === 'boolean') {
          setFfmpegAvailable(data.hasFfmpeg);
        }
      })
      .catch(() => {
        if (active) setFfmpegAvailable(false);
      });
    return () => {
      active = false;
    };
  }, []);

  // Live streaming elapsed clock
  useEffect(() => {
    if (!isLiveStreaming) return;
    const started = Date.now();
    setLiveElapsedSec(0);
    const id = window.setInterval(() => {
      setLiveElapsedSec(Math.floor((Date.now() - started) / 1000));
    }, 1000);
    return () => window.clearInterval(id);
  }, [isLiveStreaming]);

  const stopLiveStream = useCallback(async () => {
    const rec = liveRecorderRef.current;
    if (rec && rec.state !== 'inactive') {
      try {
        rec.stop();
      } catch {
        // ignore
      }
    }
    liveRecorderRef.current = null;

    const sessionId = liveSessionIdRef.current;
    liveSessionIdRef.current = null;
    if (sessionId) {
      await liveChunkQueueRef.current.catch(() => {});
      void fetch(`/api/stream/stop?sessionId=${encodeURIComponent(sessionId)}`, {
        method: 'POST',
      }).catch(() => {});
    }
    setIsLiveStreaming(false);
  }, []);

  const startLiveStream = useCallback(async () => {
    setLiveError(null);
    setLiveNotice(null);
    setLiveBytesSent(0);

    const curr = projectRef.current;
    const cfg = curr.streamConfig || createDefaultStreamConfig();
    const enabledDests = cfg.destinations.filter((d) => d.enabled);

    if (enabledDests.length === 0) {
      setLiveError(
        'Habilita al menos un destino de transmisión (YouTube, Facebook, Twitch o RTMP) antes de iniciar.'
      );
      return;
    }

    const pgmCanvas = masterProgramRef.current as
      | (HTMLCanvasElement & { captureStream?: (fps?: number) => MediaStream })
      | null;
    if (!pgmCanvas || typeof pgmCanvas.captureStream !== 'function') {
      setLiveError('El lienzo de Programa no está listo para capturar video en este navegador.');
      return;
    }

    audioEngine.unlock();
    const videoStream = pgmCanvas.captureStream(cfg.fps);
    const audioStream = audioEngine.getMasterAudioStream();
    const combinedTracks: MediaStreamTrack[] = [...videoStream.getVideoTracks()];
    if (audioStream) {
      combinedTracks.push(...audioStream.getAudioTracks());
    }
    const combinedStream = new MediaStream(combinedTracks);

    const pushTargets = enabledDests
      .filter((d) => d.serverUrl.trim())
      .map((d) => {
        const base = d.serverUrl.trim();
        const key = d.streamKey.trim();
        const fullUrl = key
          ? `${base.endsWith('/') ? base : `${base}/`}${key}`
          : base;
        return {
          url: fullUrl,
          bitrateKbps: d.useCustomBitrate ? d.customBitrateKbps : cfg.bitrateKbps,
        };
      });

    let activeSessionId: string | null = null;
    let modeToUse: 'rtmp_ffmpeg' | 'local_webm' = 'local_webm';

    const canAttemptFfmpeg = pushTargets.some(
      (t) =>
        t.url.startsWith('rtmp://') ||
        t.url.startsWith('rtmps://') ||
        t.url.startsWith('srt://') ||
        t.url.startsWith('udp://')
    );

    if (canAttemptFfmpeg) {
      try {
        const startRes = await fetch('/api/stream/start', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            targets: pushTargets,
            videoBitrateKbps: cfg.bitrateKbps,
            audioBitrateKbps: cfg.audioBitrateKbps,
            fps: cfg.fps,
            keyframeIntervalSec: cfg.keyframeIntervalSec,
          }),
        });
        if (startRes.ok) {
          const data = (await startRes.json()) as { sessionId?: string };
          if (data.sessionId) {
            activeSessionId = data.sessionId;
            modeToUse = 'rtmp_ffmpeg';
            setFfmpegAvailable(true);
          }
        } else if (startRes.status === 501) {
          setFfmpegAvailable(false);
          setLiveNotice(
            'FFmpeg no está instalado en el servidor actual: se inició la codificación local WebM en tiempo real. Instala FFmpeg en tu PC (ver Guía Windows) para emitir directo por RTMP/SRT.'
          );
        } else {
          const errData = (await startRes.json().catch(() => null)) as { error?: string } | null;
          setLiveNotice(
            errData?.error ||
              'No se pudo abrir el puente RTMP; iniciando codificación local WebM de respaldo.'
          );
        }
      } catch {
        setLiveNotice(
          'Sin conexión con puente RTMP local; codificando señal en formato WebM local.'
        );
      }
    }

    const preferredMime = MediaRecorder.isTypeSupported('video/webm;codecs=vp8,opus')
      ? 'video/webm;codecs=vp8,opus'
      : MediaRecorder.isTypeSupported('video/webm')
      ? 'video/webm'
      : '';

    try {
      const recorder = preferredMime
        ? new MediaRecorder(combinedStream, {
            mimeType: preferredMime,
            videoBitsPerSecond: cfg.bitrateKbps * 1000,
            audioBitsPerSecond: cfg.audioBitrateKbps * 1000,
          })
        : new MediaRecorder(combinedStream);

      liveChunksRef.current = [];
      if (localRecordingUrl) {
        URL.revokeObjectURL(localRecordingUrl);
        setLocalRecordingUrl(null);
      }

      liveSessionIdRef.current = activeSessionId;
      liveRecorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (!ev.data || ev.data.size === 0) return;
        const blob = ev.data;
        setLiveBytesSent((prev) => prev + blob.size);

        if (activeSessionId) {
          const sid = activeSessionId;
          liveChunkQueueRef.current = liveChunkQueueRef.current.then(async () => {
            if (liveSessionIdRef.current !== sid) return;
            try {
              const buf = await blob.arrayBuffer();
              const res = await fetch(`/api/stream/chunk?sessionId=${encodeURIComponent(sid)}`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/octet-stream' },
                body: buf,
              });
              if (res.ok) {
                const status = (await res.json()) as { lastError?: string | null };
                if (status.lastError) {
                  setLiveError(`FFmpeg RTMP: ${status.lastError}`);
                }
              }
            } catch {
              // ignore transient network chunk errors
            }
          });
        } else {
          liveChunksRef.current.push(blob);
        }
      };

      recorder.onstop = () => {
        combinedStream.getTracks().forEach((t) => t.stop());
        if (!activeSessionId && liveChunksRef.current.length > 0) {
          const finalBlob = new Blob(liveChunksRef.current, {
            type: preferredMime || 'video/webm',
          });
          const url = URL.createObjectURL(finalBlob);
          setLocalRecordingUrl(url);
        }
      };

      recorder.start(1000);
      setLiveMode(modeToUse);
      setIsLiveStreaming(true);
      forceFrameSyncRef.current = true;
    } catch (err) {
      if (activeSessionId) {
        void fetch(`/api/stream/stop?sessionId=${encodeURIComponent(activeSessionId)}`, {
          method: 'POST',
        }).catch(() => {});
        liveSessionIdRef.current = null;
      }
      setLiveError(
        err instanceof Error
          ? err.message
          : 'No se pudo iniciar la captura de video/audio del estudio.'
      );
    }
  }, [localRecordingUrl]);

  const downloadLocalRecording = useCallback(() => {
    if (!localRecordingUrl) return;
    const a = document.createElement('a');
    a.href = localRecordingUrl;
    a.download = `vision-mix-emision-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.webm`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }, [localRecordingUrl]);

  // Screen detection & hotplug monitoring
  const refreshScreens = useCallback(async (requestPermission = false) => {
    const res = await detectScreens(requestPermission);
    setScreens(res.screens);
    setScreenPermState(res.permissionState);
    setExtendedDesktopDetected(res.isExtended);

    setSelectedScreenId((prevId) => {
      if (prevId && res.screens.some((s) => s.id === prevId)) {
        setDisconnectAlert(null);
        return prevId;
      }
      if (prevId && res.screens.length > 0 && !res.screens.some((s) => s.id === prevId)) {
        setDisconnectAlert(
          'La pantalla de salida seleccionada se ha desconectado. Selecciona otra pantalla disponible.'
        );
      }
      const secondary = res.screens.find((s) => !s.isPrimary);
      return secondary?.id || res.screens[0]?.id || null;
    });
  }, []);

  useEffect(() => {
    void refreshScreens(false);
    const unsubWeb = subscribeScreenChanges(() => {
      void refreshScreens(false);
    });
    const electronBridge = (window as unknown as {
      visionMixElectron?: {
        onDisplaysChanged: (cb: (displays: OutputScreenInfo[]) => void) => () => void;
      };
    }).visionMixElectron;
    const unsubElectron = electronBridge?.onDisplaysChanged
      ? electronBridge.onDisplaysChanged((displays) => {
          setScreens(displays);
          setSelectedScreenId((prevId) => {
            if (prevId && !displays.some((d) => d.id === prevId)) {
              setDisconnectAlert(
                'La pantalla secundaria se desconectó. Elige otro monitor sin perder tus escenas.'
              );
              return displays.find((d) => !d.isPrimary)?.id || displays[0]?.id || null;
            }
            return prevId || displays.find((d) => !d.isPrimary)?.id || displays[0]?.id || null;
          });
        })
      : undefined;

    return () => {
      unsubWeb();
      unsubElectron?.();
    };
  }, [refreshScreens]);

  // Sync MediaRegistry & Web Audio whenever sources or Program state change
  useEffect(() => {
    audioEngine.setMaster(project.masterVolume, project.masterMuted);

    for (const src of project.sources) {
      void mediaRegistry.ensureSourceLoaded(
        src,
        (sourceId, duration, width, height) => {
          setProject((prev) => ({
            ...prev,
            sources: prev.sources.map((s) =>
              s.id === sourceId
                ? {
                    ...s,
                    width: width || s.width,
                    height: height || s.height,
                    playback: { ...s.playback, duration },
                  }
                : s
            ),
          }));
        },
        (sourceId, currentTime) => {
          setProject((prev) => ({
            ...prev,
            sources: prev.sources.map((s) =>
              s.id === sourceId
                ? { ...s, playback: { ...s.playback, currentTime } }
                : s
            ),
          }));
        },
        (sourceId) => {
          // Handle end of playback / playlist autoAdvance
          setProject((prev) => ({
            ...prev,
            sources: prev.sources.map((s) => {
              if (s.id !== sourceId) return s;
              if (s.type === 'playlist' && s.playlistConfig && s.playlistConfig.autoAdvance) {
                const len = s.playlistConfig.items.length;
                if (len > 0) {
                  const nextIdx = s.playlistConfig.currentIndex + 1;
                  if (nextIdx < len || s.playlistConfig.repeatList) {
                    return {
                      ...s,
                      playlistConfig: {
                        ...s.playlistConfig,
                        currentIndex: nextIdx % len,
                      },
                      playback: { ...s.playback, currentTime: 0, playing: true },
                    };
                  }
                }
              }
              return {
                ...s,
                playback: {
                  ...s.playback,
                  playing: s.playback.loop || s.type === 'loop_video',
                },
              };
            }),
          }));
        }
      );

      audioEngine.updateChannel(
        src.id,
        src.audio,
        programSourceIds.has(src.id) && !project.fadeToBlackActive
      );
    }
  }, [project.sources, project.masterVolume, project.masterMuted, project.fadeToBlackActive, programSourceIds]);

  // Escucha automática de cámaras remotas WebRTC (?cam=ROOM_ID) y VDO.Ninja / OBS.Ninja (?view=...)
  useEffect(() => {
    const activeReceivers = remoteCamReceiversRef.current;
    const expected = new Map<string, MediaSource>();

    const activeVdo = vdoNinjaReceiversRef.current;
    const expectedVdo = new Map<string, MediaSource>();

    for (const src of project.sources) {
      if (src.type === 'remote_cam' && src.cameraConfig) {
        if (src.cameraConfig.mode === 'vdo_ninja' && src.cameraConfig.vdoNinjaUrl?.trim()) {
          expectedVdo.set(src.id, src);
        } else if (src.cameraConfig.mode !== 'vdo_ninja' && src.cameraConfig.roomId) {
          expected.set(src.id, src);
        }
      }
    }

    // Cerrar receptores WebRTC locales que ya no existan o cambiaron de sala
    for (const [srcId, entry] of activeReceivers.entries()) {
      const match = expected.get(srcId);
      if (!match || match.cameraConfig?.roomId !== entry.roomId) {
        entry.handle.close();
        activeReceivers.delete(srcId);
      }
    }

    // Abrir escucha WebRTC local para cada cámara móvil QR
    for (const [srcId, src] of expected.entries()) {
      const roomId = src.cameraConfig!.roomId!;
      if (!activeReceivers.has(srcId)) {
        const handle = listenRemoteCameraRoom(
          roomId,
          (stream) => {
            const liveSrc =
              projectRef.current.sources.find((s) => s.id === srcId) || src;
            mediaRegistry.attachLiveStream(liveSrc, stream);
            forceFrameSyncRef.current = true;
            setProject((prev) => ({
              ...prev,
              sources: prev.sources.map((s) =>
                s.id === srcId ? { ...s, status: 'live' } : s
              ),
            }));
          },
          (status) => {
            if (status === 'waiting' || status === 'disconnected') {
              setProject((prev) => ({
                ...prev,
                sources: prev.sources.map((s) =>
                  s.id === srcId && s.status === 'live'
                    ? { ...s, status: 'ready' }
                    : s
                ),
              }));
            }
          }
        );
        activeReceivers.set(srcId, { roomId, handle });
      }
    }

    // Cerrar receptores VDO.Ninja / OBS.Ninja que cambiaron de enlace o fueron eliminados
    for (const [srcId, entry] of activeVdo.entries()) {
      const match = expectedVdo.get(srcId);
      if (!match || match.cameraConfig?.vdoNinjaUrl?.trim() !== entry.url) {
        entry.handle.close();
        activeVdo.delete(srcId);
      }
    }

    // Conectar automáticamente enlaces VDO.Ninja / OBS.Ninja directamente por WebRTC SDK
    for (const [srcId, src] of expectedVdo.entries()) {
      const vdoUrl = src.cameraConfig!.vdoNinjaUrl!.trim();
      if (!activeVdo.has(srcId) && src.status !== 'live') {
        const handle = connectVdoNinjaStream(
          vdoUrl,
          (stream) => {
            const liveSrc =
              projectRef.current.sources.find((s) => s.id === srcId) || src;
            mediaRegistry.attachLiveStream(liveSrc, stream);
            forceFrameSyncRef.current = true;
            setProject((prev) => ({
              ...prev,
              sources: prev.sources.map((s) =>
                s.id === srcId ? { ...s, status: 'live' } : s
              ),
            }));
          },
          (status) => {
            if (status === 'waiting' || status === 'error') {
              setProject((prev) => ({
                ...prev,
                sources: prev.sources.map((s) =>
                  s.id === srcId && s.status === 'live'
                    ? { ...s, status: 'ready' }
                    : s
                ),
              }));
            }
          }
        );
        activeVdo.set(srcId, { url: vdoUrl, handle });
      }
    }
  }, [project.sources]);

  // Enviar señal Tally en tiempo real a cámaras remotas (Programa / Vista Previa / Espera)
  useEffect(() => {
    for (const [srcId, entry] of remoteCamReceiversRef.current.entries()) {
      const tallyState = programSourceIds.has(srcId)
        ? 'program'
        : previewSourceIds.has(srcId)
        ? 'preview'
        : 'idle';
      entry.handle.sendTally(tallyState);
    }
  }, [previewSourceIds, programSourceIds]);

  // Limpiar receptores y transmisiones de cámara al desmontar el estudio
  useEffect(() => {
    return () => {
      remoteCamReceiversRef.current.forEach((entry) => entry.handle.close());
      remoteCamReceiversRef.current.clear();
      vdoNinjaReceiversRef.current.forEach((entry) => entry.handle.close());
      vdoNinjaReceiversRef.current.clear();
      cameraBroadcastHandlesRef.current.forEach((handle) => handle.close());
      cameraBroadcastHandlesRef.current.clear();
    };
  }, []);

  // Clock & Countdown 1-second ticker
  useEffect(() => {
    const interval = window.setInterval(() => {
      setProject((prev) => {
        const hasRunningTimer = prev.sources.some(
          (s) => s.type === 'clock' && s.clockConfig?.running && s.clockConfig.mode !== 'clock'
        );
        if (!hasRunningTimer) return prev;
        return {
          ...prev,
          sources: prev.sources.map((s) => {
            if (s.type !== 'clock' || !s.clockConfig?.running || s.clockConfig.mode === 'clock') {
              return s;
            }
            if (s.clockConfig.mode === 'countdown') {
              const nextRem = Math.max(0, s.clockConfig.remainingSeconds - 1);
              return {
                ...s,
                clockConfig: {
                  ...s.clockConfig,
                  remainingSeconds: nextRem,
                  running: nextRem > 0,
                },
              };
            }
            return {
              ...s,
              clockConfig: {
                ...s.clockConfig,
                elapsedSeconds: s.clockConfig.elapsedSeconds + 1,
              },
            };
          }),
        };
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, []);

  // Apply Auto-Play on Program / Pause on Exit Program
  const applyProgramPlaybackHooks = useCallback(
    (prevProgramId: string, nextProgramId: string) => {
      setProject((prev) => {
        const prevScene = prev.scenes.find((s) => s.id === prevProgramId);
        const nextScene = prev.scenes.find((s) => s.id === nextProgramId);
        const prevSrcIds = new Set(prevScene?.layers.map((l) => l.sourceId) || []);
        const nextSrcIds = new Set(nextScene?.layers.map((l) => l.sourceId) || []);

        const updatedSources = prev.sources.map((src) => {
          const entering = nextSrcIds.has(src.id) && !prevSrcIds.has(src.id);
          const leaving = prevSrcIds.has(src.id) && !nextSrcIds.has(src.id);
          if (entering && src.playback.autoPlayOnProgram) {
            mediaRegistry.setPlaying(src.id, true, src.audio);
            return { ...src, playback: { ...src.playback, playing: true } };
          }
          if (leaving && src.playback.pauseOnExitProgram) {
            mediaRegistry.setPlaying(src.id, false, src.audio);
            return { ...src, playback: { ...src.playback, playing: false } };
          }
          return src;
        });

        return { ...prev, sources: updatedSources };
      });
    },
    []
  );

  // Execute CUT / AUTO Transition
  const executeCut = useCallback(
    (targetSceneId?: string) => {
      const curr = projectRef.current;
      const incomingId = targetSceneId || curr.previewSceneId;
      const outgoingId = curr.programSceneId;
      if (!incomingId) return;

      transitionRef.current = null;
      tBarTransitionRef.current = null;
      forceFrameSyncRef.current = true;
      setIsTransitioning(false);
      setTransitionProgress(0);
      setTBarValue(0);

      applyProgramPlaybackHooks(outgoingId, incomingId);

      setProject((prev) => ({
        ...prev,
        programSceneId: incomingId,
        previewSceneId: targetSceneId ? prev.previewSceneId : outgoingId,
        fadeToBlackActive: false,
      }));
    },
    [applyProgramPlaybackHooks]
  );

  const executeAutoTransition = useCallback(
    (overrideType?: TransitionType, targetSceneId?: string) => {
      const curr = projectRef.current;
      const type = overrideType || curr.transitionType;
      if (type === 'CUT') {
        executeCut(targetSceneId);
        return;
      }
      if (type === 'FTB') {
        forceFrameSyncRef.current = true;
        setProject((prev) => ({ ...prev, fadeToBlackActive: !prev.fadeToBlackActive }));
        return;
      }

      const incomingId = targetSceneId || curr.previewSceneId;
      const outgoingId = curr.programSceneId;
      if (!incomingId || incomingId === outgoingId) return;

      applyProgramPlaybackHooks(outgoingId, incomingId);
      forceFrameSyncRef.current = true;

      transitionRef.current = {
        active: true,
        fromSceneId: outgoingId,
        toSceneId: incomingId,
        type,
        startTime: performance.now(),
        durationMs: Math.max(50, curr.transitionDurationMs),
      };
      setIsTransitioning(true);
      setTransitionProgress(0);
    },
    [applyProgramPlaybackHooks, executeCut]
  );

  const handlePunchScene = useCallback(
    (sceneId: string, overrideMode?: MultiviewPunchMode) => {
      const mode = overrideMode || punchModeRef.current;
      if (mode === 'preview') {
        setProject((prev) => ({ ...prev, previewSceneId: sceneId }));
        setSelectedLayerId(null);
        return;
      }
      if (mode === 'program_auto') {
        const curr = projectRef.current;
        if (curr.programSceneId === sceneId && curr.fadeToBlackActive) {
          forceFrameSyncRef.current = true;
          setProject((prev) => ({ ...prev, fadeToBlackActive: false }));
          return;
        }
        const effectiveType = curr.transitionType === 'CUT' ? 'FADE' : curr.transitionType;
        executeAutoTransition(effectiveType, sceneId);
        return;
      }
      executeCut(sceneId);
    },
    [executeAutoTransition, executeCut]
  );

  const handleAssignSceneHotkey = useCallback(
    (sceneId: string, hotkey: string | undefined) => {
      const normalized = hotkey ? hotkey.trim().toUpperCase().slice(0, 1) : undefined;
      setProject((prev) => ({
        ...prev,
        scenes: prev.scenes.map((sc) => {
          if (sc.id === sceneId) {
            return { ...sc, hotkey: normalized };
          }
          if (normalized && sc.hotkey?.toUpperCase() === normalized) {
            return { ...sc, hotkey: undefined };
          }
          return sc;
        }),
      }));
    },
    []
  );

  const handleAutoAssignHotkeys = useCallback((style: 'numbers' | 'letters') => {
    const numKeys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'];
    const letterKeys = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
    const pool = style === 'numbers' ? numKeys : letterKeys;
    setProject((prev) => ({
      ...prev,
      scenes: prev.scenes.map((sc, idx) => ({
        ...sc,
        hotkey: pool[idx] || undefined,
      })),
    }));
  }, []);

  const handleTBarChange = useCallback(
    (value: number) => {
      const curr = projectRef.current;
      if (!tBarTransitionRef.current) {
        tBarTransitionRef.current = {
          fromSceneId: curr.programSceneId,
          toSceneId: curr.previewSceneId,
          value,
        };
      } else {
        tBarTransitionRef.current.value = value;
      }
      setTBarValue(value);
      forceFrameSyncRef.current = true;

      if (value >= 0.99) {
        const { fromSceneId, toSceneId } = tBarTransitionRef.current;
        tBarTransitionRef.current = null;
        setTBarValue(0);
        applyProgramPlaybackHooks(fromSceneId, toSceneId);
        setProject((prev) => ({
          ...prev,
          programSceneId: toSceneId,
          previewSceneId: fromSceneId,
          fadeToBlackActive: false,
        }));
      } else if (value <= 0.01) {
        tBarTransitionRef.current = null;
        setTBarValue(0);
      }
    },
    [applyProgramPlaybackHooks]
  );

  // Activación y detención de salida de proyección (abre página independiente en navegador o ventana en Electron)
  const hasElectronBridge = Boolean(
    typeof window !== 'undefined' &&
      (window as unknown as { visionMixElectron?: { openOutputWindow?: unknown } })
        .visionMixElectron?.openOutputWindow
  );

  const activateOutput = useCallback(async () => {
    setOutputActive(true);
    forceFrameSyncRef.current = true;
    setProject((prev) => ({ ...prev, lastScreenId: selectedScreenId }));

    try {
      outputChannelRef.current?.postMessage({
        type: 'control',
        action: 'start',
      } satisfies OutputChannelMessage);
    } catch {
      // Ignore channel transient errors
    }

    const electronBridge = (window as unknown as {
      visionMixElectron?: { openOutputWindow: (id: string | null) => Promise<boolean> };
    }).visionMixElectron;

    if (electronBridge?.openOutputWindow) {
      await electronBridge.openOutputWindow(selectedScreenId);
    }
  }, [selectedScreenId]);

  const stopOutput = useCallback(async () => {
    setOutputActive(false);
    try {
      outputChannelRef.current?.postMessage({
        type: 'control',
        action: 'stop',
      } satisfies OutputChannelMessage);
    } catch {
      // Ignore
    }

    if (document.fullscreenElement) {
      await document.exitFullscreen().catch(() => {});
    }

    const electronBridge = (window as unknown as {
      visionMixElectron?: { closeOutputWindow: () => Promise<boolean> };
    }).visionMixElectron;
    if (electronBridge?.closeOutputWindow) {
      await electronBridge.closeOutputWindow();
    }
  }, []);

  // BroadcastChannel bidireccional con reconexión automática y latido de página externa
  useEffect(() => {
    const channel = new BroadcastChannel(OUTPUT_CHANNEL_NAME);
    outputChannelRef.current = channel;

    channel.onmessage = (event: MessageEvent<OutputChannelMessage>) => {
      const msg = event.data;
      if (msg.type !== 'control') return;

      if (msg.action === 'hello' || msg.action === 'pong' || msg.action === 'request_frame') {
        lastProjectorSeenAtRef.current = Date.now();
        setProjectorConnected(true);
      }

      if (msg.action === 'hello') {
        setOutputActive(true);
        forceFrameSyncRef.current = true;
      } else if (msg.action === 'request_frame') {
        forceFrameSyncRef.current = true;
      }
    };

    const watchdog = window.setInterval(() => {
      const alive = Date.now() - lastProjectorSeenAtRef.current < 3200;
      setProjectorConnected(alive);
      if (outputActiveRef.current) {
        try {
          channel.postMessage({
            type: 'control',
            action: 'ping',
          } satisfies OutputChannelMessage);
        } catch {
          // Ignore
        }
      }
    }, 1500);

    return () => {
      window.clearInterval(watchdog);
      channel.close();
      outputChannelRef.current = null;
    };
  }, []);

  // Bucle principal del compositor (RAF en primer plano + Web Worker sin suspensión en segundo plano)
  useEffect(() => {
    if (!masterPreviewRef.current) {
      masterPreviewRef.current = document.createElement('canvas');
    }
    if (!masterProgramRef.current) {
      masterProgramRef.current = document.createElement('canvas');
    }
    if (!offscreenFromRef.current) {
      offscreenFromRef.current = document.createElement('canvas');
    }
    if (!offscreenToRef.current) {
      offscreenToRef.current = document.createElement('canvas');
    }
    if (!offscreenOutputRef.current) {
      offscreenOutputRef.current = document.createElement('canvas');
    }

    let rafId = 0;
    let lastRenderedAt = 0;
    let lastPvwRenderedAt = 0;
    let lastPgmRenderedAt = 0;
    let lastTransitionUiAt = 0;
    let lastOutputSentAt = 0;
    let disposed = false;

    const sceneHasDynamicContent = (
      scene: Scene | undefined,
      map: Map<string, MediaSource>
    ): boolean => {
      if (!scene) return false;
      for (const layer of scene.layers) {
        if (!layer.visible) continue;
        const src = map.get(layer.sourceId);
        if (!src) continue;
        if (
          src.type === 'camera' ||
          src.type === 'hdmi' ||
          src.type === 'remote_cam' ||
          src.type === 'ip_stream' ||
          src.type === 'screen' ||
          src.type === 'window' ||
          ((src.type === 'video' || src.type === 'loop_video' || src.type === 'playlist') &&
            src.playback.playing) ||
          (src.type === 'clock' &&
            (src.clockConfig?.running ||
              src.clockConfig?.mode === 'clock' ||
              src.clockConfig?.mode === 'target_time'))
        ) {
          return true;
        }
      }
      return false;
    };

    const renderFrame = (now: number) => {
      if (disposed) return;
      const forceSync = forceFrameSyncRef.current;
      if (!forceSync && now - lastRenderedAt < 15) return;
      lastRenderedAt = now;

      const curr = projectRef.current;
      const srcMap = sourcesMapRef.current;
      const maxEdge =
        curr.performanceMode === 'low_ram'
          ? 960
          : curr.performanceMode === 'balanced'
          ? 1440
          : 1920;
      const masterSize = getMonitorCanvasSize(
        curr.resolution.width,
        curr.resolution.height,
        maxEdge
      );

      const masterPvw = masterPreviewRef.current!;
      const masterPgm = masterProgramRef.current!;
      if (masterPvw.width !== masterSize.width || masterPvw.height !== masterSize.height) {
        masterPvw.width = masterSize.width;
        masterPvw.height = masterSize.height;
      }
      if (masterPgm.width !== masterSize.width || masterPgm.height !== masterSize.height) {
        masterPgm.width = masterSize.width;
        masterPgm.height = masterSize.height;
      }

      // 1. Render Preview with smart idle cadence (~8fps when static vs 60fps when live/active)
      const pvwScene = curr.scenes.find((s) => s.id === curr.previewSceneId);
      const pvwDynamic = sceneHasDynamicContent(pvwScene, srcMap);
      const shouldDrawPvw =
        forceSync || pvwDynamic || now - lastPvwRenderedAt >= 125;

      if (shouldDrawPvw) {
        lastPvwRenderedAt = now;
        const masterPvwCtx = masterPvw.getContext('2d', {
          alpha: false,
          desynchronized: curr.performanceMode === 'gpu_max',
        });
        if (masterPvwCtx) {
          renderSceneToCanvas(
            masterPvwCtx,
            masterPvw.width,
            masterPvw.height,
            pvwScene,
            srcMap,
            [],
            [],
            selectedLayerRef.current
          );
        }

        const pvwCanvas = previewCanvasRef.current;
        if (pvwCanvas) {
          const pvwCtx = pvwCanvas.getContext('2d');
          pvwCtx?.drawImage(masterPvw, 0, 0, pvwCanvas.width, pvwCanvas.height);
        }
      }

      // 2. Calcular animaciones de entrada/salida activas para Overlays 1-4
      const animatedOverlays: AnimatedOverlayEntry[] = [];
      const activeOvSet = new Set(curr.activeOverlayIds);
      const animMap = overlayAnimMapRef.current;
      let hasActiveOvAnim = false;
      const autoExpiredIds: string[] = [];

      for (const ov of curr.overlays) {
        if (!ov.visible) continue;
        const isActive = activeOvSet.has(ov.id);
        const anim = animMap.get(ov.id);

        if (isActive) {
          if (anim && anim.phase === 'in') {
            const elapsed = now - anim.startTime;
            const dur = Math.max(1, anim.inDurationMs);
            const progress = Math.min(1, elapsed / dur);
            animatedOverlays.push({
              layer: ov,
              effect: anim.inEffect,
              phase: progress >= 1 ? 'active' : 'in',
              progress,
            });
            if (progress < 1) {
              hasActiveOvAnim = true;
            } else if (
              anim.autoHideSec > 0 &&
              now - anim.activatedAt >= anim.autoHideSec * 1000
            ) {
              autoExpiredIds.push(ov.id);
              animMap.set(ov.id, { ...anim, phase: 'out', startTime: now });
              hasActiveOvAnim = true;
            }
          } else {
            animatedOverlays.push({
              layer: ov,
              effect: 'cut',
              phase: 'active',
              progress: 1,
            });
          }
        } else if (anim && anim.phase === 'out') {
          const elapsed = now - anim.startTime;
          const dur = Math.max(1, anim.outDurationMs);
          const progress = Math.min(1, elapsed / dur);
          if (progress < 1 && anim.outEffect !== 'cut') {
            animatedOverlays.push({
              layer: ov,
              effect: anim.outEffect,
              phase: 'out',
              progress,
            });
            hasActiveOvAnim = true;
          } else {
            animMap.delete(ov.id);
            forceFrameSyncRef.current = true;
          }
        }
      }

      if (autoExpiredIds.length > 0) {
        forceFrameSyncRef.current = true;
        setProject((prev) => ({
          ...prev,
          activeOverlayIds: prev.activeOverlayIds.filter(
            (id) => !autoExpiredIds.includes(id)
          ),
        }));
      }
      if (hasActiveOvAnim) {
        forceFrameSyncRef.current = true;
      }

      // 3. Renderizar Programa maestro con cadencia adaptativa (60fps si hay transición/video/cámara/emisión, ~10fps si está estático)
      const activeAuto = transitionRef.current;
      const activeTBar = tBarTransitionRef.current;
      const pgmScene = curr.scenes.find((s) => s.id === curr.programSceneId);
      const hasLiveOverlaySource = curr.overlays.some(
        (ov) => ov.visible && activeOvSet.has(ov.id) && (() => {
          const s = srcMap.get(ov.sourceId);
          return Boolean(
            s &&
              (s.type === 'camera' ||
                s.type === 'remote_cam' ||
                s.type === 'ip_stream' ||
                s.type === 'clock' ||
                ((s.type === 'video' || s.type === 'loop_video') && s.playback.playing))
          );
        })()
      );
      const pgmDynamic =
        Boolean(activeAuto?.active) ||
        Boolean(activeTBar && activeTBar.value > 0) ||
        hasActiveOvAnim ||
        hasLiveOverlaySource ||
        isLiveStreamingRef.current ||
        sceneHasDynamicContent(pgmScene, srcMap);

      const shouldDrawPgm =
        forceSync || pgmDynamic || now - lastPgmRenderedAt >= 100;

      if (shouldDrawPgm) {
        lastPgmRenderedAt = now;
        const masterPgmCtx = masterPgm.getContext('2d', {
          alpha: false,
          desynchronized: curr.performanceMode === 'gpu_max',
        });
        if (masterPgmCtx) {
          if (
            offscreenFromRef.current!.width !== masterPgm.width ||
            offscreenFromRef.current!.height !== masterPgm.height
          ) {
            offscreenFromRef.current!.width = masterPgm.width;
            offscreenFromRef.current!.height = masterPgm.height;
            offscreenToRef.current!.width = masterPgm.width;
            offscreenToRef.current!.height = masterPgm.height;
          }

          if (activeAuto && activeAuto.active) {
            const elapsed = now - activeAuto.startTime;
            const progress = Math.min(1, elapsed / activeAuto.durationMs);
            if (now - lastTransitionUiAt >= 50 || progress >= 1) {
              lastTransitionUiAt = now;
              setTransitionProgress(progress);
            }

            const fromScene = curr.scenes.find((s) => s.id === activeAuto.fromSceneId);
            const toScene = curr.scenes.find((s) => s.id === activeAuto.toSceneId);

            const fromCtx = offscreenFromRef.current!.getContext('2d')!;
            const toCtx = offscreenToRef.current!.getContext('2d')!;

            renderSceneToCanvas(fromCtx, masterPgm.width, masterPgm.height, fromScene, srcMap);
            renderSceneToCanvas(
              toCtx,
              masterPgm.width,
              masterPgm.height,
              toScene,
              srcMap,
              curr.overlays,
              curr.activeOverlayIds,
              null,
              animatedOverlays
            );

            compositeTransition(
              masterPgmCtx,
              masterPgm.width,
              masterPgm.height,
              offscreenFromRef.current!,
              offscreenToRef.current!,
              activeAuto.type,
              progress
            );

            if (progress >= 1) {
              const completedFrom = activeAuto.fromSceneId;
              const completedTo = activeAuto.toSceneId;
              transitionRef.current = null;
              forceFrameSyncRef.current = true;
              setIsTransitioning(false);
              setTransitionProgress(0);
              setProject((prev) => ({
                ...prev,
                programSceneId: completedTo,
                previewSceneId: completedFrom,
                fadeToBlackActive: false,
              }));
            }
          } else if (activeTBar && activeTBar.value > 0) {
            const fromScene = curr.scenes.find((s) => s.id === activeTBar.fromSceneId);
            const toScene = curr.scenes.find((s) => s.id === activeTBar.toSceneId);
            const fromCtx = offscreenFromRef.current!.getContext('2d')!;
            const toCtx = offscreenToRef.current!.getContext('2d')!;
            renderSceneToCanvas(fromCtx, masterPgm.width, masterPgm.height, fromScene, srcMap);
            renderSceneToCanvas(
              toCtx,
              masterPgm.width,
              masterPgm.height,
              toScene,
              srcMap,
              curr.overlays,
              curr.activeOverlayIds,
              null,
              animatedOverlays
            );
            compositeTransition(
              masterPgmCtx,
              masterPgm.width,
              masterPgm.height,
              offscreenFromRef.current!,
              offscreenToRef.current!,
              curr.transitionType === 'CUT' ? 'FADE' : curr.transitionType,
              activeTBar.value
            );
          } else {
            renderSceneToCanvas(
              masterPgmCtx,
              masterPgm.width,
              masterPgm.height,
              pgmScene,
              srcMap,
              curr.overlays,
              curr.activeOverlayIds,
              null,
              animatedOverlays
            );
            if (curr.fadeToBlackActive) {
              masterPgmCtx.fillStyle = '#000000';
              masterPgmCtx.fillRect(0, 0, masterPgm.width, masterPgm.height);
            }
          }
        }

        const pgmCanvas = programCanvasRef.current;
        if (pgmCanvas) {
          const pgmCtx = pgmCanvas.getContext('2d');
          pgmCtx?.drawImage(masterPgm, 0, 0, pgmCanvas.width, pgmCanvas.height);
        }
      }

      // 3. Render & Stream Full-Resolution Output (up to 8K UHD/DCI & Custom) in BOTH Estudio & Multivista
      if (outputActiveRef.current) {
        const mode: OutputContentMode = curr.fadeToBlackActive
          ? 'BLACK'
          : curr.outputContentMode;

        const outRes = parseOutputResolution(
          curr.outputResolution,
          selectedScreenRef.current,
          curr.resolution
        );
        const outCanvas = offscreenOutputRef.current!;
        if (outCanvas.width !== outRes.width || outCanvas.height !== outRes.height) {
          outCanvas.width = outRes.width;
          outCanvas.height = outRes.height;
        }
        const outCtx = outCanvas.getContext('2d', {
          alpha: false,
          desynchronized: curr.performanceMode === 'gpu_max',
        });
        const activeAuto = transitionRef.current;
        const activeTBar = tBarTransitionRef.current;

        if (outCtx) {
          if (mode === 'BLACK') {
            outCtx.fillStyle = '#000000';
            outCtx.fillRect(0, 0, outRes.width, outRes.height);
          } else if (mode === 'PREVIEW') {
            renderSceneToCanvas(outCtx, outRes.width, outRes.height, pvwScene, srcMap);
          } else if (mode === 'MULTIVIEW') {
            outCtx.fillStyle = '#0B0D12';
            outCtx.fillRect(0, 0, outRes.width, outRes.height);
            const pad = Math.round(outRes.width * 0.012);
            const topW = Math.round((outRes.width - pad * 3) / 2);
            const topH = Math.round(topW * (curr.resolution.height / curr.resolution.width));
            outCtx.drawImage(masterPvw, pad, pad, topW, topH);
            outCtx.strokeStyle = '#EA580C';
            outCtx.lineWidth = Math.max(3, Math.round(outRes.width * 0.003));
            outCtx.strokeRect(pad, pad, topW, topH);

            outCtx.drawImage(masterPgm, pad * 2 + topW, pad, topW, topH);
            outCtx.strokeStyle = '#16A34A';
            outCtx.strokeRect(pad * 2 + topW, pad, topW, topH);

            const cols = 4;
            const thumbW = Math.round((outRes.width - pad * (cols + 1)) / cols);
            const thumbH = Math.round(thumbW * (curr.resolution.height / curr.resolution.width));
            const rowY = pad * 2 + topH;
            curr.scenes.slice(0, cols).forEach((sc, idx) => {
              const tx = pad + idx * (thumbW + pad);
              outCtx.save();
              outCtx.translate(tx, rowY);
              renderSceneToCanvas(outCtx, thumbW, thumbH, sc, srcMap);
              outCtx.strokeStyle =
                sc.id === curr.programSceneId
                  ? '#16A34A'
                  : sc.id === curr.previewSceneId
                  ? '#EA580C'
                  : '#2F3542';
              outCtx.lineWidth = Math.max(2, Math.round(outRes.width * 0.002));
              outCtx.strokeRect(0, 0, thumbW, thumbH);
              outCtx.restore();
            });
          } else if ((activeAuto && activeAuto.active) || (activeTBar && activeTBar.value > 0)) {
            outCtx.drawImage(masterPgm, 0, 0, outRes.width, outRes.height);
          } else {
            const pgmScene = curr.scenes.find((s) => s.id === curr.programSceneId);
            renderSceneToCanvas(
              outCtx,
              outRes.width,
              outRes.height,
              pgmScene,
              srcMap,
              curr.overlays,
              curr.activeOverlayIds,
              null,
              animatedOverlays
            );
          }
        }

        // Envío estable en tiempo real por BroadcastChannel (con respaldo si createImageBitmap falla)
        const pixelCount = outRes.width * outRes.height;
        const minIntervalMs =
          pixelCount > 16_000_000 ? 66 : pixelCount > 8_000_000 ? 45 : 33;
        const shouldForceSync = forceFrameSyncRef.current;
        if (
          (shouldForceSync || now - lastOutputSentAt >= minIntervalMs) &&
          outputChannelRef.current &&
          !pendingBitmapRef.current
        ) {
          forceFrameSyncRef.current = false;
          lastOutputSentAt = now;

          if (typeof createImageBitmap === 'function') {
            pendingBitmapRef.current = true;
            void createImageBitmap(outCanvas)
              .then((bitmap) => {
                try {
                  outputChannelRef.current?.postMessage({
                    type: 'frame',
                    bitmap,
                    mode,
                    width: outRes.width,
                    height: outRes.height,
                    timestamp: now,
                  } satisfies OutputChannelMessage);
                } finally {
                  bitmap.close();
                }
              })
              .catch(() => {
                try {
                  const dataUrl = outCanvas.toDataURL('image/webp', 0.9);
                  outputChannelRef.current?.postMessage({
                    type: 'frame',
                    dataUrl,
                    mode,
                    width: outRes.width,
                    height: outRes.height,
                    timestamp: now,
                  } satisfies OutputChannelMessage);
                } catch {
                  // Ignore fallback encode failures
                }
              })
              .finally(() => {
                pendingBitmapRef.current = false;
              });
          } else {
            try {
              const dataUrl = outCanvas.toDataURL('image/webp', 0.9);
              outputChannelRef.current.postMessage({
                type: 'frame',
                dataUrl,
                mode,
                width: outRes.width,
                height: outRes.height,
                timestamp: now,
              } satisfies OutputChannelMessage);
            } catch {
              // Ignore
            }
          }
        }
      }

      // Clear force sync at end of frame cycle so next static idle frame throttles cleanly
      forceFrameSyncRef.current = false;
    };

    const rafLoop = (now: number) => {
      if (disposed) return;
      renderFrame(now);
      rafId = requestAnimationFrame(rafLoop);
    };

    rafId = requestAnimationFrame(rafLoop);

    // Reloj Web Worker para mantener 30-60fps reales incluso si esta pestaña queda en segundo plano
    const stopWorkerClock = startBackgroundFrameClock(30, () => {
      if (disposed) return;
      const now = performance.now();
      if (
        (outputActiveRef.current || isLiveStreamingRef.current) &&
        (document.hidden || now - lastRenderedAt >= 45)
      ) {
        renderFrame(now);
      }
    });

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      stopWorkerClock();
    };
  }, []);

  // Keyboard Shortcuts + SW Ponchador Hotkeys Handler
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      if (e.ctrlKey || e.metaKey || e.altKey) {
        return;
      }

      const binding = projectRef.current.shortcuts.find(
        (s) => s.key.toLowerCase() === e.key.toLowerCase()
      );
      if (binding) {
        e.preventDefault();
        switch (binding.action) {
          case 'CUT':
            executeCut();
            break;
          case 'FADE':
            executeAutoTransition('FADE');
            break;
          case 'FTB':
            setProject((prev) => ({
              ...prev,
              fadeToBlackActive: !prev.fadeToBlackActive,
            }));
            break;
          case 'TOGGLE_OUTPUT':
            if (outputActiveRef.current) void stopOutput();
            else void activateOutput();
            break;
          case 'PLAY_PAUSE':
            if (selectedSourceId) {
              setProject((prev) => ({
                ...prev,
                sources: prev.sources.map((s) => {
                  if (s.id !== selectedSourceId) return s;
                  const nextPlaying = !s.playback.playing;
                  mediaRegistry.setPlaying(s.id, nextPlaying, s.audio);
                  return { ...s, playback: { ...s.playback, playing: nextPlaying } };
                }),
              }));
            }
            break;
          case 'EXIT_FULLSCREEN':
            if (document.fullscreenElement) {
              void document.exitFullscreen();
            }
            break;
        }
        return;
      }

      if (e.key.length === 1 && /^[a-zA-Z0-9]$/.test(e.key)) {
        const keyUpper = e.key.toUpperCase();
        const matchedScene = projectRef.current.scenes.find(
          (sc) => sc.hotkey?.toUpperCase() === keyUpper
        );
        if (matchedScene) {
          e.preventDefault();
          handlePunchScene(matchedScene.id);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    activateOutput,
    executeAutoTransition,
    executeCut,
    handlePunchScene,
    selectedSourceId,
    stopOutput,
  ]);

  // Project Operations
  const handleNewProject = () => {
    project.sources.forEach((s) => mediaRegistry.disposeSource(s.id));
    const fresh = createDefaultProject();
    setProject(fresh);
    setSelectedLayerId(null);
    setSelectedSourceId(fresh.sources[0]?.id || null);
  };

  const handleImportProject = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as StudioProject;
      if (!parsed.scenes || !parsed.sources) return;
      project.sources.forEach((s) => mediaRegistry.disposeSource(s.id));
      setProject(parsed);
      setSelectedLayerId(null);
      setSelectedSourceId(parsed.sources[0]?.id || null);
    } catch (err) {
      console.error('Error al importar proyecto:', err);
    }
  };

  // Scene Operations
  const handleCreateScene = (name: string, category: SceneCategory) => {
    setProject((prev) => {
      const usedKeys = new Set(
        prev.scenes.map((s) => s.hotkey?.toUpperCase()).filter(Boolean)
      );
      const nextFreeNum = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'].find(
        (k) => !usedKeys.has(k)
      );
      const newScene: Scene = {
        id: `scene_${Date.now()}`,
        name,
        category,
        layers: [],
        hotkey: nextFreeNum,
      };
      return {
        ...prev,
        scenes: [...prev.scenes, newScene],
        previewSceneId: newScene.id,
      };
    });
    setSelectedLayerId(null);
  };

  const handleDuplicateScene = (sceneId: string) => {
    setProject((prev) => {
      const target = prev.scenes.find((s) => s.id === sceneId);
      if (!target) return prev;
      const usedKeys = new Set(
        prev.scenes.map((s) => s.hotkey?.toUpperCase()).filter(Boolean)
      );
      const nextFreeNum = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'].find(
        (k) => !usedKeys.has(k)
      );
      const copy: Scene = {
        ...target,
        id: `scene_${Date.now()}`,
        name: `${target.name} (Copia)`,
        hotkey: nextFreeNum,
        layers: target.layers.map((l, idx) => ({
          ...l,
          id: `lyr_${Date.now()}_${idx}`,
        })),
      };
      return {
        ...prev,
        scenes: [...prev.scenes, copy],
        previewSceneId: copy.id,
      };
    });
  };

  const handleMoveScene = (sceneId: string, dir: -1 | 1) => {
    setProject((prev) => {
      const idx = prev.scenes.findIndex((s) => s.id === sceneId);
      const target = idx + dir;
      if (idx < 0 || target < 0 || target >= prev.scenes.length) return prev;
      const next = [...prev.scenes];
      [next[idx], next[target]] = [next[target], next[idx]];
      return { ...prev, scenes: next };
    });
  };

  const handleDeleteScene = (sceneId: string) => {
    setProject((prev) => {
      if (prev.scenes.length <= 1) return prev;
      const remaining = prev.scenes.filter((s) => s.id !== sceneId);
      return {
        ...prev,
        scenes: remaining,
        previewSceneId:
          prev.previewSceneId === sceneId ? remaining[0].id : prev.previewSceneId,
        programSceneId:
          prev.programSceneId === sceneId ? remaining[0].id : prev.programSceneId,
      };
    });
  };

  const handleAddSourceToScene = (sceneId: string, sourceId: string) => {
    const src = sourcesMap.get(sourceId);
    if (!src) return;
    setProject((prev) => ({
      ...prev,
      scenes: prev.scenes.map((scene) => {
        if (scene.id !== sceneId) return scene;
        const maxZ = scene.layers.reduce((m, l) => Math.max(m, l.zIndex), -1);
        const isLower =
          src.type === 'text' &&
          (src.textConfig?.kind === 'lower_third' || src.textConfig?.kind === 'preacher');
        const newLayer: SceneLayer = {
          id: `lyr_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
          sourceId: src.id,
          name: src.name,
          x: isLower ? 0.05 : src.type === 'text' ? 0.1 : 0,
          y: isLower ? 0.74 : src.type === 'text' ? 0.25 : 0,
          width: isLower ? 0.6 : src.type === 'text' ? 0.8 : 1,
          height: isLower ? 0.18 : src.type === 'text' ? 0.5 : 1,
          rotation: 0,
          opacity: 1,
          crop: { top: 0, right: 0, bottom: 0, left: 0 },
          visible: true,
          locked: false,
          zIndex: maxZ + 1,
        };
        setSelectedLayerId(newLayer.id);
        return { ...scene, layers: [...scene.layers, newLayer] };
      }),
    }));
  };

  const handleUpdateLayer = (sceneId: string, layerId: string, patch: Partial<SceneLayer>) => {
    setProject((prev) => ({
      ...prev,
      scenes: prev.scenes.map((scene) =>
        scene.id === sceneId
          ? {
              ...scene,
              layers: scene.layers.map((l) => (l.id === layerId ? { ...l, ...patch } : l)),
            }
          : scene
      ),
    }));
  };

  const handleMoveLayerOrder = (sceneId: string, layerId: string, dir: 1 | -1) => {
    setProject((prev) => ({
      ...prev,
      scenes: prev.scenes.map((scene) => {
        if (scene.id !== sceneId) return scene;
        const sorted = [...scene.layers].sort((a, b) => a.zIndex - b.zIndex);
        const idx = sorted.findIndex((l) => l.id === layerId);
        const swapIdx = idx + dir;
        if (idx < 0 || swapIdx < 0 || swapIdx >= sorted.length) return scene;
        [sorted[idx], sorted[swapIdx]] = [sorted[swapIdx], sorted[idx]];
        return {
          ...scene,
          layers: sorted.map((l, i) => ({ ...l, zIndex: i })),
        };
      }),
    }));
  };

  // Source Routing from Inputs Dock / Multiview
  const handleSendSourceToPreview = (sourceId: string) => {
    const src = sourcesMap.get(sourceId);
    if (!src) return;
    // Find existing scene containing this source, or create/assign a quick scene or add layer to current preview
    const existingScene = project.scenes.find(
      (sc) => sc.layers.length === 1 && sc.layers[0].sourceId === sourceId
    );
    if (existingScene) {
      setProject((prev) => ({ ...prev, previewSceneId: existingScene.id }));
      setSelectedLayerId(existingScene.layers[0].id);
      return;
    }
    const newScene: Scene = {
      id: `scene_src_${Date.now()}`,
      name: src.name,
      category: 'General',
      layers: [
        {
          id: `lyr_${Date.now()}`,
          sourceId: src.id,
          name: src.name,
          x: 0,
          y: 0,
          width: 1,
          height: 1,
          rotation: 0,
          opacity: 1,
          crop: { top: 0, right: 0, bottom: 0, left: 0 },
          visible: true,
          locked: false,
          zIndex: 0,
        },
      ],
    };
    setProject((prev) => ({
      ...prev,
      scenes: [...prev.scenes, newScene],
      previewSceneId: newScene.id,
    }));
    setSelectedLayerId(newScene.layers[0].id);
  };

  const handleSendSourceToProgram = (sourceId: string) => {
    const src = sourcesMap.get(sourceId);
    if (!src) return;
    const curr = projectRef.current;
    const existingScene = curr.scenes.find(
      (sc) => sc.layers.length === 1 && sc.layers[0].sourceId === sourceId
    );
    if (existingScene) {
      executeCut(existingScene.id);
      return;
    }
    const newScene: Scene = {
      id: `scene_src_${Date.now()}`,
      name: src.name,
      category: 'General',
      layers: [
        {
          id: `lyr_${Date.now()}`,
          sourceId: src.id,
          name: src.name,
          x: 0,
          y: 0,
          width: 1,
          height: 1,
          rotation: 0,
          opacity: 1,
          crop: { top: 0, right: 0, bottom: 0, left: 0 },
          visible: true,
          locked: false,
          zIndex: 0,
        },
      ],
    };
    forceFrameSyncRef.current = true;
    applyProgramPlaybackHooks(curr.programSceneId, newScene.id);
    setProject((prev) => ({
      ...prev,
      scenes: [...prev.scenes, newScene],
      programSceneId: newScene.id,
      fadeToBlackActive: false,
    }));
  };

  const getResolvedOverlayEffects = useCallback(
    (proj: StudioProject, ovId: string, overrideSrc?: MediaSource) => {
      const ov = proj.overlays.find((o) => o.id === ovId);
      const src =
        overrideSrc || (ov ? proj.sources.find((s) => s.id === ov.sourceId) : undefined);
      const slotKey = ovId.startsWith('ov_slot_')
        ? (ovId.slice(-1) as '1' | '2' | '3' | '4')
        : '1';
      const chCfg = (proj.overlayEffects || createDefaultOverlayEffects())[slotKey];
      return {
        inEffect: src?.textConfig?.inEffect ?? chCfg.inEffect,
        outEffect: src?.textConfig?.outEffect ?? chCfg.outEffect,
        inDurationMs: src?.textConfig?.inDurationMs ?? chCfg.inDurationMs,
        outDurationMs: src?.textConfig?.outDurationMs ?? chCfg.outDurationMs,
        autoHideSec: src?.textConfig?.autoHideSec ?? chCfg.autoHideSec,
      };
    },
    []
  );

  const triggerOverlayToggle = useCallback(
    (ovId: string, forceActive?: boolean) => {
      const curr = projectRef.current;
      const isCurrentlyActive = curr.activeOverlayIds.includes(ovId);
      const nextActive = forceActive !== undefined ? forceActive : !isCurrentlyActive;
      const eff = getResolvedOverlayEffects(curr, ovId);
      const now = performance.now();

      overlayAnimMapRef.current.set(ovId, {
        phase: nextActive ? 'in' : 'out',
        startTime: now,
        activatedAt: now,
        ...eff,
      });
      forceFrameSyncRef.current = true;

      setProject((prev) => ({
        ...prev,
        activeOverlayIds: nextActive
          ? prev.activeOverlayIds.includes(ovId)
            ? prev.activeOverlayIds
            : [...prev.activeOverlayIds, ovId]
          : prev.activeOverlayIds.filter((id) => id !== ovId),
      }));
    },
    [getResolvedOverlayEffects]
  );

  const handleToggleSourceOverlaySlot = (sourceId: string, slot: 1 | 2 | 3 | 4) => {
    const src = sourcesMap.get(sourceId);
    if (!src) return;
    const slotId = `ov_slot_${slot}`;
    const curr = projectRef.current;
    const existing = curr.overlays.find((o) => o.id === slotId);

    if (existing && existing.sourceId === sourceId) {
      triggerOverlayToggle(slotId);
      return;
    }

    const eff = getResolvedOverlayEffects(curr, slotId, src);
    const now = performance.now();
    overlayAnimMapRef.current.set(slotId, {
      phase: 'in',
      startTime: now,
      activatedAt: now,
      ...eff,
    });
    forceFrameSyncRef.current = true;

    setProject((prev) => {
      const isBanner = Boolean(src.type === 'text' && src.textConfig?.stylePreset);
      const isLower =
        src.type === 'text' &&
        (src.textConfig?.kind === 'lower_third' ||
          src.textConfig?.kind === 'preacher' ||
          src.textConfig?.kind === 'song');
      const isClock = src.type === 'clock';

      const rect = isBanner
        ? { x: 0.04, y: 0.74, width: 0.6, height: 0.18 }
        : isLower
        ? { x: 0.05, y: 0.74, width: 0.9, height: 0.2 }
        : isClock
        ? { x: 0.68, y: 0.04, width: 0.28, height: 0.2 }
        : src.type === 'text'
        ? { x: 0.1, y: 0.12, width: 0.8, height: 0.45 }
        : slot === 1
        ? { x: 0, y: 0, width: 1, height: 1 }
        : {
            x: 0.68,
            y: slot === 2 ? 0.05 : slot === 3 ? 0.36 : 0.67,
            width: 0.28,
            height: 0.28,
          };

      const nextOverlay: SceneLayer = {
        id: slotId,
        sourceId: src.id,
        name: src.name,
        x: rect.x,
        y: rect.y,
        width: rect.width,
        height: rect.height,
        rotation: 0,
        opacity: 1,
        crop: { top: 0, right: 0, bottom: 0, left: 0 },
        visible: true,
        locked: false,
        zIndex: 100 + slot,
      };

      const filteredOverlays = prev.overlays.filter((o) => o.id !== slotId);
      const nextActiveIds = prev.activeOverlayIds.includes(slotId)
        ? prev.activeOverlayIds
        : [...prev.activeOverlayIds, slotId];

      return {
        ...prev,
        overlays: [...filteredOverlays, nextOverlay],
        activeOverlayIds: nextActiveIds,
      };
    });
  };

  const handleSaveBanner = (
    source: MediaSource,
    targetSlot: 'overlay_1' | 'overlay_2' | 'overlay_3' | 'overlay_4' | 'input_only',
    placement: { x: number; y: number; width: number; height: number }
  ) => {
    const slotMap = {
      overlay_1: 1,
      overlay_2: 2,
      overlay_3: 3,
      overlay_4: 4,
    } as const;

    setProject((prev) => {
      const exists = prev.sources.some((s) => s.id === source.id);
      const nextSources = exists
        ? prev.sources.map((s) => (s.id === source.id ? source : s))
        : [...prev.sources, source];

      let nextOverlays = prev.overlays.map((ov) =>
        ov.sourceId === source.id ? { ...ov, name: source.name, ...placement } : ov
      );
      const nextActiveIds = [...prev.activeOverlayIds];

      if (targetSlot !== 'input_only') {
        const slotNum = slotMap[targetSlot];
        const slotId = `ov_slot_${slotNum}`;
        const newOv: SceneLayer = {
          id: slotId,
          sourceId: source.id,
          name: source.name,
          x: placement.x,
          y: placement.y,
          width: placement.width,
          height: placement.height,
          rotation: 0,
          opacity: 1,
          crop: { top: 0, right: 0, bottom: 0, left: 0 },
          visible: true,
          locked: false,
          zIndex: 100 + slotNum,
        };
        nextOverlays = [...nextOverlays.filter((o) => o.id !== slotId), newOv];
        if (!nextActiveIds.includes(slotId)) {
          nextActiveIds.push(slotId);
        }

        const chCfg = (prev.overlayEffects || createDefaultOverlayEffects())[
          String(slotNum) as '1' | '2' | '3' | '4'
        ];
        const now = performance.now();
        overlayAnimMapRef.current.set(slotId, {
          phase: 'in',
          startTime: now,
          activatedAt: now,
          inEffect: source.textConfig?.inEffect ?? chCfg.inEffect,
          outEffect: source.textConfig?.outEffect ?? chCfg.outEffect,
          inDurationMs: source.textConfig?.inDurationMs ?? chCfg.inDurationMs,
          outDurationMs: source.textConfig?.outDurationMs ?? chCfg.outDurationMs,
          autoHideSec: source.textConfig?.autoHideSec ?? chCfg.autoHideSec,
        });
        forceFrameSyncRef.current = true;
      }

      return {
        ...prev,
        sources: nextSources,
        overlays: nextOverlays,
        activeOverlayIds: nextActiveIds,
      };
    });

    setSelectedSourceId(source.id);
  };

  const handleAddSource = (source: MediaSource, addToPreview: boolean) => {
    setProject((prev) => {
      const nextSources = [...prev.sources, source];
      let nextScenes = prev.scenes;
      if (addToPreview) {
        nextScenes = prev.scenes.map((sc) => {
          if (sc.id !== prev.previewSceneId) return sc;
          const maxZ = sc.layers.reduce((m, l) => Math.max(m, l.zIndex), -1);
          const isFloating = source.type === 'text' || source.type === 'clock';
          const layer: SceneLayer = {
            id: `lyr_${Date.now()}`,
            sourceId: source.id,
            name: source.name,
            x: isFloating ? 0.15 : 0,
            y: isFloating ? 0.25 : 0,
            width: isFloating ? 0.7 : 1,
            height: isFloating ? 0.5 : 1,
            rotation: 0,
            opacity: 1,
            crop: { top: 0, right: 0, bottom: 0, left: 0 },
            visible: true,
            locked: false,
            zIndex: maxZ + 1,
          };
          setSelectedLayerId(layer.id);
          return { ...sc, layers: [...sc.layers, layer] };
        });
      }
      return { ...prev, sources: nextSources, scenes: nextScenes };
    });
    setSelectedSourceId(source.id);
  };

  const handleCreateQuickTimer = (
    source: MediaSource,
    target: 'preview' | 'overlay' | 'program'
  ) => {
    if (target === 'overlay') {
      const ovId = `ov_timer_${Date.now()}`;
      const newOverlay: SceneLayer = {
        id: ovId,
        sourceId: source.id,
        name: source.name,
        x: 0.68,
        y: 0.04,
        width: 0.28,
        height: 0.22,
        rotation: 0,
        opacity: 1,
        crop: { top: 0, right: 0, bottom: 0, left: 0 },
        visible: true,
        locked: false,
        zIndex: 100 + project.overlays.length,
      };
      setProject((prev) => ({
        ...prev,
        sources: [...prev.sources, source],
        overlays: [...prev.overlays, newOverlay],
        activeOverlayIds: [...prev.activeOverlayIds, ovId],
      }));
      setSelectedSourceId(source.id);
      return;
    }

    if (target === 'program') {
      const newScene: Scene = {
        id: `scene_timer_${Date.now()}`,
        name: source.name,
        category: 'General',
        layers: [
          {
            id: `lyr_${Date.now()}`,
            sourceId: source.id,
            name: source.name,
            x: 0.15,
            y: 0.22,
            width: 0.7,
            height: 0.56,
            rotation: 0,
            opacity: 1,
            crop: { top: 0, right: 0, bottom: 0, left: 0 },
            visible: true,
            locked: false,
            zIndex: 0,
          },
        ],
      };
      setProject((prev) => ({
        ...prev,
        sources: [...prev.sources, source],
        scenes: [...prev.scenes, newScene],
        programSceneId: newScene.id,
        fadeToBlackActive: false,
      }));
      setSelectedSourceId(source.id);
      return;
    }

    handleAddSource(source, true);
  };

  const handleDeleteSource = (sourceId: string) => {
    const camEntry = remoteCamReceiversRef.current.get(sourceId);
    if (camEntry) {
      camEntry.handle.close();
      remoteCamReceiversRef.current.delete(sourceId);
    }
    const vdoEntry = vdoNinjaReceiversRef.current.get(sourceId);
    if (vdoEntry) {
      vdoEntry.handle.close();
      vdoNinjaReceiversRef.current.delete(sourceId);
    }
    mediaRegistry.disposeSource(sourceId);
    setProject((prev) => ({
      ...prev,
      sources: prev.sources.filter((s) => s.id !== sourceId),
      scenes: prev.scenes.map((sc) => ({
        ...sc,
        layers: sc.layers.filter((l) => l.sourceId !== sourceId),
      })),
      overlays: prev.overlays.filter((o) => o.sourceId !== sourceId),
    }));
  };

  const settingsSource = useMemo(
    () => project.sources.find((s) => s.id === settingsSourceId) || null,
    [project.sources, settingsSourceId]
  );

  return (
    <div className="h-screen w-screen flex flex-col bg-[#111317] text-[#E6E8EC] overflow-hidden">
      {/* Top Bar */}
      <TopToolbar
        projectName={project.name}
        onRenameProject={(name) => setProject((prev) => ({ ...prev, name }))}
        onNewProject={handleNewProject}
        onSaveProject={() => {
          saveProjectAutosave(project);
          setLastSavedAt(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
        }}
        onExportProject={() => exportProjectToJsonFile(project)}
        onImportProject={(file) => void handleImportProject(file)}
        viewMode={viewMode}
        onChangeViewMode={setViewMode}
        outputActive={outputActive}
        projectorConnected={projectorConnected}
        hasElectronBridge={hasElectronBridge}
        onActivateOutput={() => void activateOutput()}
        onStopOutput={() => void stopOutput()}
        onOpenScreenModal={() => setScreenModalOpen(true)}
        onOpenShortcutsModal={() => setShortcutsModalOpen(true)}
        onOpenGuideModal={() => setGuideModalOpen(true)}
        onOpenHardwareModal={() => setHardwareModalOpen(true)}
        onOpenStreamModal={() => setStreamModalOpen(true)}
        onOpenCameraBroadcastModal={() => {
          setCameraBroadcastSourceId(selectedSourceId || 'program');
          setCameraBroadcastOpen(true);
        }}
        streamDestinationsCount={
          project.streamConfig?.destinations.filter((d) => d.enabled).length || 0
        }
        isLiveStreaming={isLiveStreaming}
        cameraOutputsCount={
          (project.cameraOutputs || []).filter((o) => o.active).length
        }
        selectedScreen={selectedScreen}
        screensCount={screens.length}
        outputContentMode={project.outputContentMode}
        projectResolution={project.resolution}
        outputResolution={project.outputResolution}
        lastSavedAt={lastSavedAt}
      />

      {/* Automatic External Monitor Detection Prompt Banner */}
      {extendedDesktopDetected &&
        screens.length <= 1 &&
        screenPermState === 'prompt' &&
        !dismissedMonitorHint && (
          <div className="bg-[#122620] border-b border-[#16A34A]/60 px-4 py-1.5 flex flex-wrap items-center justify-between gap-2 text-xs shrink-0">
            <div className="flex items-center gap-2 text-[#BBF7D0]">
              <span>
                Se detectó un monitor o televisor externo conectado. Autoriza una sola vez la detección automática para seleccionarlo al instante.
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void refreshScreens(true)}
                className="px-3 py-0.5 rounded bg-[#16A34A] hover:bg-[#15803D] text-white font-bold"
              >
                Detectar Monitor Automáticamente
              </button>
              <button
                type="button"
                onClick={() => setDismissedMonitorHint(true)}
                className="p-1 text-[#86EFAC] hover:text-white"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

      {/* Recovery / Screen Disconnect Banners */}
      {showRecoveryBanner && (
        <div className="bg-[#1F2430] border-b border-[#F59E0B]/50 px-4 py-1.5 flex items-center justify-between text-xs shrink-0">
          <div className="flex items-center gap-2 text-[#FDE68A]">
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Se ha restaurado automáticamente tu última sesión tras un cierre previo.</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowRecoveryBanner(false)}
              className="px-2 py-0.5 rounded bg-[#2D3342] hover:bg-[#3A4254] text-white"
            >
              Continuar con sesión restaurada
            </button>
            <button
              type="button"
              onClick={() => {
                handleNewProject();
                setShowRecoveryBanner(false);
              }}
              className="px-2 py-0.5 rounded bg-[#151820] hover:bg-[#222734] text-[#9CA3AF]"
            >
              Iniciar proyecto limpio
            </button>
          </div>
        </div>
      )}

      {disconnectAlert && (
        <div className="bg-[#451A1A] border-b border-[#EF4444]/60 px-4 py-1.5 flex items-center justify-between text-xs shrink-0">
          <div className="flex items-center gap-2 text-[#FCA5A5]">
            <AlertTriangle className="w-3.5 h-3.5" />
            <span>{disconnectAlert}</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setScreenModalOpen(true)}
              className="px-2.5 py-0.5 rounded bg-[#DC2626] text-white font-semibold"
            >
              Elegir otra pantalla
            </button>
            <button
              type="button"
              onClick={() => setDisconnectAlert(null)}
              className="p-1 text-[#FCA5A5] hover:text-white"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      {viewMode === 'multiview' ? (
        <MultiviewGrid
          previewCanvasRef={masterPreviewRef}
          programCanvasRef={masterProgramRef}
          scenes={project.scenes}
          sources={project.sources}
          overlays={project.overlays}
          activeOverlayIds={project.activeOverlayIds}
          previewSceneId={project.previewSceneId}
          programSceneId={project.programSceneId}
          previewSourceIds={previewSourceIds}
          programSourceIds={programSourceIds}
          previewSceneName={previewScene?.name || 'Vista Previa'}
          programSceneName={programScene?.name || 'Programa'}
          resolution={project.resolution}
          punchMode={multiviewPunchMode}
          onChangePunchMode={setMultiviewPunchMode}
          transitionType={project.transitionType}
          transitionDurationMs={project.transitionDurationMs}
          fadeToBlackActive={project.fadeToBlackActive}
          onPunchScene={handlePunchScene}
          onAssignSceneHotkey={handleAssignSceneHotkey}
          onAutoAssignHotkeys={handleAutoAssignHotkeys}
          onTakeCut={() => executeCut()}
          onAutoTransition={() => executeAutoTransition()}
          onToggleFadeToBlack={() => {
            forceFrameSyncRef.current = true;
            setProject((prev) => ({
              ...prev,
              fadeToBlackActive: !prev.fadeToBlackActive,
            }));
          }}
          onCreateSceneQuick={() =>
            handleCreateScene(`Escena ${project.scenes.length + 1}`, 'General')
          }
          onSendSourceToPreview={handleSendSourceToPreview}
          onSendSourceToProgram={handleSendSourceToProgram}
        />
      ) : (
        <div className="flex-1 flex flex-col min-h-0 bg-[#0E1015]">
          {/* Mitad Superior estilo vMix / OBS Modo Estudio: Vista Previa | T-Bar | Programa */}
          <main className="flex-1 min-h-[240px] p-1.5 flex items-stretch gap-1.5 overflow-hidden">
            <div className="flex-1 min-w-0">
              <PreviewMonitor
                canvasRef={previewCanvasRef}
                scene={previewScene}
                selectedLayerId={selectedLayerId}
                onSelectLayer={setSelectedLayerId}
                onUpdateLayerTransform={(layerId, patch) => {
                  if (previewScene) handleUpdateLayer(previewScene.id, layerId, patch);
                }}
                resolution={project.resolution}
                performanceMode={project.performanceMode}
              />
            </div>

            <TransitionCenter
              selectedTransition={project.transitionType}
              onSelectTransition={(transitionType) =>
                setProject((prev) => ({ ...prev, transitionType }))
              }
              durationMs={project.transitionDurationMs}
              onChangeDurationMs={(transitionDurationMs) =>
                setProject((prev) => ({ ...prev, transitionDurationMs }))
              }
              fadeToBlackActive={project.fadeToBlackActive}
              onToggleFadeToBlack={() => {
                forceFrameSyncRef.current = true;
                setProject((prev) => ({
                  ...prev,
                  fadeToBlackActive: !prev.fadeToBlackActive,
                }));
              }}
              onTakeCut={() => executeCut()}
              onAutoTransition={() => executeAutoTransition()}
              tBarValue={tBarValue}
              onChangeTBar={handleTBarChange}
              transitionProgress={transitionProgress}
              isTransitioning={isTransitioning}
              onOpenOverlayEffects={() => setOverlayEffectsModalOpen(true)}
              onOpenBannerModal={() => {
                setEditingBannerSourceId(null);
                setBannerModalOpen(true);
              }}
            />

            <div className="flex-1 min-w-0">
              <ProgramMonitor
                canvasRef={programCanvasRef}
                scene={programScene}
                fadeToBlackActive={project.fadeToBlackActive}
                outputActive={outputActive}
                overlays={project.overlays}
                activeOverlayIds={project.activeOverlayIds}
                onToggleOverlay={(ovId) => triggerOverlayToggle(ovId)}
                onOpenOverlayEffects={() => setOverlayEffectsModalOpen(true)}
                resolution={project.resolution}
                outputResolutionLabel={`${resolvedOutputSize.width}×${resolvedOutputSize.height}`}
                performanceMode={project.performanceMode}
              />
            </div>
          </main>

          {/* Mitad Inferior estilo vMix: Entradas ancho completo + Mezclador de Audio (Escenas opcional) */}
          <div className="h-[300px] lg:h-[322px] shrink-0 border-t border-[#2A2F3A] flex min-h-0 overflow-hidden">
            {showScenesDrawer && (
              <SceneManagerPanel
                scenes={project.scenes}
                sources={project.sources}
                previewSceneId={project.previewSceneId}
                programSceneId={project.programSceneId}
                selectedLayerId={selectedLayerId}
                onSelectPreviewScene={(sceneId) => {
                  setProject((prev) => ({ ...prev, previewSceneId: sceneId }));
                  setSelectedLayerId(null);
                }}
                onSendSceneDirectProgram={(sceneId) => executeCut(sceneId)}
                onCreateScene={handleCreateScene}
                onDuplicateScene={handleDuplicateScene}
                onRenameScene={(sceneId, name) =>
                  setProject((prev) => ({
                    ...prev,
                    scenes: prev.scenes.map((s) => (s.id === sceneId ? { ...s, name } : s)),
                  }))
                }
                onDeleteScene={handleDeleteScene}
                onMoveScene={handleMoveScene}
                onSelectLayer={setSelectedLayerId}
                onAddSourceToScene={handleAddSourceToScene}
                onUpdateLayer={handleUpdateLayer}
                onDeleteLayer={(sceneId, layerId) => {
                  setProject((prev) => ({
                    ...prev,
                    scenes: prev.scenes.map((sc) =>
                      sc.id === sceneId
                        ? { ...sc, layers: sc.layers.filter((l) => l.id !== layerId) }
                        : sc
                    ),
                  }));
                  if (selectedLayerId === layerId) setSelectedLayerId(null);
                }}
                onMoveLayerOrder={handleMoveLayerOrder}
              />
            )}

            <InputsDock
              sources={project.sources}
              selectedSourceId={selectedSourceId}
              previewSourceIds={previewSourceIds}
              programSourceIds={programSourceIds}
              overlays={project.overlays}
              activeOverlayIds={project.activeOverlayIds}
              onToggleSourceOverlaySlot={handleToggleSourceOverlaySlot}
              onSelectSource={setSelectedSourceId}
              onOpenAddModal={(presetType) => {
                setAddSourceInitialType(presetType);
                setAddSourceOpen(true);
              }}
              onOpenQuickTimer={() => setQuickTimerOpen(true)}
              onOpenBannerModal={() => {
                setEditingBannerSourceId(null);
                setBannerModalOpen(true);
              }}
              onOpenOverlayEffects={() => setOverlayEffectsModalOpen(true)}
              showScenesDrawer={showScenesDrawer}
              onToggleScenesDrawer={() => setShowScenesDrawer((v) => !v)}
              onSendSourceToPreview={handleSendSourceToPreview}
              onSendSourceToProgram={handleSendSourceToProgram}
              onRenameSource={(sourceId, name) =>
                setProject((prev) => ({
                  ...prev,
                  sources: prev.sources.map((s) => (s.id === sourceId ? { ...s, name } : s)),
                }))
              }
              onDeleteSource={handleDeleteSource}
              onTogglePlay={(sourceId) =>
                setProject((prev) => ({
                  ...prev,
                  sources: prev.sources.map((s) => {
                    if (s.id !== sourceId) return s;
                    const nextPlaying = !s.playback.playing;
                    mediaRegistry.setPlaying(s.id, nextPlaying, s.audio);
                    return { ...s, playback: { ...s.playback, playing: nextPlaying } };
                  }),
                }))
              }
              onStopSource={(sourceId) => {
                mediaRegistry.setPlaying(sourceId, false);
                mediaRegistry.seekSource(sourceId, 0);
                setProject((prev) => ({
                  ...prev,
                  sources: prev.sources.map((s) =>
                    s.id === sourceId
                      ? { ...s, playback: { ...s.playback, playing: false, currentTime: 0 } }
                      : s
                  ),
                }));
              }}
              onRestartSource={(sourceId) => {
                mediaRegistry.seekSource(sourceId, 0);
                const src = sourcesMap.get(sourceId);
                mediaRegistry.setPlaying(sourceId, true, src?.audio);
                setProject((prev) => ({
                  ...prev,
                  sources: prev.sources.map((s) =>
                    s.id === sourceId
                      ? { ...s, playback: { ...s.playback, playing: true, currentTime: 0 } }
                      : s
                  ),
                }));
              }}
              onSeekSource={(sourceId, time) => {
                mediaRegistry.seekSource(sourceId, time);
                setProject((prev) => ({
                  ...prev,
                  sources: prev.sources.map((s) =>
                    s.id === sourceId
                      ? { ...s, playback: { ...s.playback, currentTime: time } }
                      : s
                  ),
                }));
              }}
              onUpdateSource={(sourceId, patch) =>
                setProject((prev) => ({
                  ...prev,
                  sources: prev.sources.map((s) => (s.id === sourceId ? { ...s, ...patch } : s)),
                }))
              }
              onEditSourceSettings={(sourceId) => {
                const src = sourcesMap.get(sourceId);
                if (src?.type === 'text' && src.textConfig?.stylePreset) {
                  setEditingBannerSourceId(sourceId);
                  setBannerModalOpen(true);
                } else {
                  setSettingsSourceId(sourceId);
                }
              }}
            />

            <AudioMixerPanel
              sources={project.sources}
              activeProgramSourceIds={programSourceIds}
              masterVolume={project.masterVolume}
              masterMuted={project.masterMuted}
              onChangeMasterVolume={(masterVolume) =>
                setProject((prev) => ({ ...prev, masterVolume }))
              }
              onToggleMasterMute={() =>
                setProject((prev) => ({ ...prev, masterMuted: !prev.masterMuted }))
              }
              onUpdateSourceAudio={(sourceId, patch) =>
                setProject((prev) => ({
                  ...prev,
                  sources: prev.sources.map((s) =>
                    s.id === sourceId ? { ...s, audio: { ...s.audio, ...patch } } : s
                  ),
                }))
              }
              onToggleSourcePlay={(sourceId) =>
                setProject((prev) => ({
                  ...prev,
                  sources: prev.sources.map((s) => {
                    if (s.id !== sourceId) return s;
                    const nextPlaying = !s.playback.playing;
                    mediaRegistry.setPlaying(s.id, nextPlaying, s.audio);
                    return { ...s, playback: { ...s.playback, playing: nextPlaying } };
                  }),
                }))
              }
            />
          </div>

          {/* Barra inferior limpia de estado real del estudio */}
          <footer className="h-6 bg-[#181B22] border-t border-[#2A2F3A] px-3 flex items-center justify-between text-[11px] text-[#9CA3AF] shrink-0">
            <div className="flex items-center gap-2 truncate">
              <span>Modo Estudio</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-tabular">{project.scenes.length} escenas</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-tabular">{project.sources.length} entradas</span>
              <span aria-hidden="true">·</span>
              <span>Producción local</span>
            </div>
            <div className="flex items-center gap-2 font-mono-tabular shrink-0">
              <span>
                Lienzo {project.resolution.width}×{project.resolution.height}
              </span>
              <span aria-hidden="true">·</span>
              <span className={outputActive ? 'text-[#4ADE80]' : 'text-[#9CA3AF]'}>
                {outputActive
                  ? projectorConnected
                    ? `Proyector activo (${resolvedOutputSize.width}×${resolvedOutputSize.height})`
                    : 'Salida preparada (abre la pestaña de proyección)'
                  : 'Salida externa en espera'}
              </span>
            </div>
          </footer>
        </div>
      )}

      {/* Modals */}
      <AddSourceModal
        open={addSourceOpen}
        initialType={addSourceInitialType}
        onClose={() => setAddSourceOpen(false)}
        onAddSource={handleAddSource}
      />

      <QuickTimerModal
        open={quickTimerOpen}
        onClose={() => setQuickTimerOpen(false)}
        onCreateTimer={handleCreateQuickTimer}
      />

      <HardwareResourcesModal
        open={hardwareModalOpen}
        onClose={() => setHardwareModalOpen(false)}
        performanceMode={project.performanceMode}
        onChangePerformanceMode={(performanceMode) =>
          setProject((prev) => ({ ...prev, performanceMode }))
        }
        sources={project.sources}
      />

      <SourceSettingsModal
        source={settingsSource}
        onClose={() => setSettingsSourceId(null)}
        onUpdateSource={(sourceId, patch) =>
          setProject((prev) => ({
            ...prev,
            sources: prev.sources.map((s) => (s.id === sourceId ? { ...s, ...patch } : s)),
          }))
        }
        onOpenCameraBroadcast={(sourceId) => {
          setSettingsSourceId(null);
          setCameraBroadcastSourceId(sourceId);
          setCameraBroadcastOpen(true);
        }}
        onReconnectVdoNinja={(sourceId) => {
          const existing = vdoNinjaReceiversRef.current.get(sourceId);
          if (existing) {
            existing.handle.close();
            vdoNinjaReceiversRef.current.delete(sourceId);
          }
          setProject((prev) => ({
            ...prev,
            sources: prev.sources.map((s) =>
              s.id === sourceId ? { ...s, status: 'ready' } : s
            ),
          }));
        }}
      />

      <CameraBroadcastModal
        open={cameraBroadcastOpen}
        onClose={() => setCameraBroadcastOpen(false)}
        sources={project.sources}
        outputs={project.cameraOutputs || []}
        initialSourceId={cameraBroadcastSourceId}
        onChangeOutputs={(cameraOutputs) => {
          setProject((prev) => ({ ...prev, cameraOutputs }));
        }}
        activeViewerCounts={activeViewerCounts}
        outputErrors={cameraOutputErrors}
        onToggleOutputActive={(outputId) => {
          void (async () => {
            const curr = projectRef.current;
            const out = (curr.cameraOutputs || []).find((o) => o.id === outputId);
            if (!out) return;

            setCameraOutputErrors((prev) => {
              const next = { ...prev };
              delete next[outputId];
              return next;
            });

            if (out.active) {
              const existingHandle = cameraBroadcastHandlesRef.current.get(outputId);
              if (existingHandle) {
                existingHandle.close();
                cameraBroadcastHandlesRef.current.delete(outputId);
              }
              setActiveViewerCounts((prev) => ({ ...prev, [outputId]: 0 }));
              setProject((prev) => ({
                ...prev,
                cameraOutputs: (prev.cameraOutputs || []).map((o) =>
                  o.id === outputId ? { ...o, active: false } : o
                ),
              }));
              return;
            }

            let stream: MediaStream | null = null;
            if (out.sourceId === 'program') {
              const pgm = masterProgramRef.current as
                | (HTMLCanvasElement & { captureStream?: (fps?: number) => MediaStream })
                | null;
              stream = pgm?.captureStream ? pgm.captureStream(out.fps || 60) : null;
            } else if (out.sourceId === 'preview') {
              const pvw = masterPreviewRef.current as
                | (HTMLCanvasElement & { captureStream?: (fps?: number) => MediaStream })
                | null;
              stream = pvw?.captureStream ? pvw.captureStream(out.fps || 60) : null;
            } else {
              stream = mediaRegistry.getStream(out.sourceId);
            }

            if (out.protocol === 'webrtc_link') {
              if (!stream) {
                setCameraOutputErrors((prev) => ({
                  ...prev,
                  [outputId]:
                    'La cámara o señal seleccionada aún no tiene video activo. Actívala primero o elige Salida de Programa.',
                }));
                return;
              }
              const channelId = out.roomId || out.id;
              const handle = startWebRtcOutputBroadcast(channelId, stream, (count) => {
                setActiveViewerCounts((prev) => ({ ...prev, [outputId]: count }));
              });
              cameraBroadcastHandlesRef.current.set(outputId, handle);
            } else if (out.protocol === 'webrtc_whip') {
              if (!stream) {
                setCameraOutputErrors((prev) => ({
                  ...prev,
                  [outputId]:
                    'La cámara o señal seleccionada no tiene video activo todavía.',
                }));
                return;
              }
              if (!out.targetUrl.trim()) {
                setCameraOutputErrors((prev) => ({
                  ...prev,
                  [outputId]: 'Ingresa la URL WHIP de destino antes de iniciar.',
                }));
                return;
              }
              try {
                const handle = await startWhipBroadcast(
                  out.targetUrl.trim(),
                  stream,
                  out.bearerToken
                );
                cameraBroadcastHandlesRef.current.set(outputId, handle);
              } catch (err) {
                setCameraOutputErrors((prev) => ({
                  ...prev,
                  [outputId]:
                    err instanceof Error
                      ? err.message
                      : 'No se pudo conectar al servidor WHIP.',
                }));
                return;
              }
            } else if (out.protocol === 'vdo_ninja') {
              if (!stream) {
                setCameraOutputErrors((prev) => ({
                  ...prev,
                  [outputId]:
                    'La cámara o señal seleccionada aún no tiene video activo. Actívala primero o elige Salida de Programa.',
                }));
                return;
              }
              try {
                const parsed = parseVdoNinjaLink(out.vdoNinjaViewUrl || out.vdoNinjaPushUrl || '');
                const desiredId =
                  parsed.streamID || out.roomId || `VISIONMIX_${outputId.slice(-5)}`;
                const handle = await startVdoNinjaOutputBroadcast(
                  desiredId,
                  stream,
                  parsed.room,
                  typeof parsed.password === 'string' ? parsed.password : undefined
                );
                cameraBroadcastHandlesRef.current.set(outputId, handle);
                setProject((prev) => ({
                  ...prev,
                  cameraOutputs: (prev.cameraOutputs || []).map((o) =>
                    o.id === outputId
                      ? { ...o, active: true, vdoNinjaViewUrl: handle.viewerUrl }
                      : o
                  ),
                }));
                return;
              } catch (err) {
                setCameraOutputErrors((prev) => ({
                  ...prev,
                  [outputId]:
                    err instanceof Error
                      ? err.message
                      : 'No se pudo publicar en VDO.Ninja.',
                }));
                return;
              }
            }

            setProject((prev) => ({
              ...prev,
              cameraOutputs: (prev.cameraOutputs || []).map((o) =>
                o.id === outputId ? { ...o, active: true } : o
              ),
            }));
          })();
        }}
      />

      <ScreenOutputModal
        open={screenModalOpen}
        onClose={() => setScreenModalOpen(false)}
        screens={screens}
        permissionState={screenPermState}
        selectedScreenId={selectedScreenId}
        onSelectScreen={(id) => {
          setSelectedScreenId(id);
          setDisconnectAlert(null);
          setProject((prev) => ({ ...prev, lastScreenId: id }));
        }}
        onRefreshScreens={(reqPerm) => void refreshScreens(reqPerm)}
        projectResolution={project.resolution}
        onChangeProjectResolution={(resolution) =>
          setProject((prev) => ({ ...prev, resolution }))
        }
        outputResolution={project.outputResolution}
        onChangeOutputResolution={(outputResolution) =>
          setProject((prev) => ({ ...prev, outputResolution }))
        }
        outputContentMode={project.outputContentMode}
        onChangeOutputContentMode={(outputContentMode) =>
          setProject((prev) => ({ ...prev, outputContentMode }))
        }
        outputActive={outputActive}
        onActivateOutput={() => void activateOutput()}
        onStopOutput={() => void stopOutput()}
        disconnectAlert={disconnectAlert}
      />

      <ShortcutsModal
        open={shortcutsModalOpen}
        onClose={() => setShortcutsModalOpen(false)}
        shortcuts={project.shortcuts}
        onSaveShortcuts={(shortcuts: ShortcutBinding[]) =>
          setProject((prev) => ({ ...prev, shortcuts }))
        }
      />

      <DesktopGuideModal
        open={guideModalOpen}
        onClose={() => setGuideModalOpen(false)}
      />

      <StreamConfigModal
        open={streamModalOpen}
        onClose={() => setStreamModalOpen(false)}
        config={project.streamConfig || createDefaultStreamConfig()}
        onChangeConfig={(streamConfig) =>
          setProject((prev) => ({ ...prev, streamConfig }))
        }
        isLiveStreaming={isLiveStreaming}
        liveMode={liveMode}
        liveElapsedSec={liveElapsedSec}
        liveBytesSent={liveBytesSent}
        liveError={liveError}
        liveNotice={liveNotice}
        ffmpegAvailable={ffmpegAvailable}
        hasLocalRecordingBlob={Boolean(localRecordingUrl)}
        onStartLiveStream={() => void startLiveStream()}
        onStopLiveStream={() => void stopLiveStream()}
        onDownloadLocalRecording={downloadLocalRecording}
      />

      <OverlayEffectsModal
        open={overlayEffectsModalOpen}
        onClose={() => setOverlayEffectsModalOpen(false)}
        overlayEffects={project.overlayEffects || createDefaultOverlayEffects()}
        onChangeOverlayEffects={(overlayEffects) =>
          setProject((prev) => ({ ...prev, overlayEffects }))
        }
        onOpenBannerCreator={() => {
          setEditingBannerSourceId(null);
          setBannerModalOpen(true);
        }}
      />

      <BannerOverlayModal
        open={bannerModalOpen}
        onClose={() => {
          setBannerModalOpen(false);
          setEditingBannerSourceId(null);
        }}
        editingSource={
          editingBannerSourceId
            ? project.sources.find((s) => s.id === editingBannerSourceId) || null
            : null
        }
        onSaveBanner={handleSaveBanner}
      />
    </div>
  );
};
