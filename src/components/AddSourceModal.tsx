import React, { useEffect, useState } from 'react';
import {
  X,
  Film,
  Image as ImageIcon,
  Music,
  Camera,
  Monitor,
  AppWindow,
  Globe,
  Presentation,
  Palette,
  Repeat,
  ListMusic,
  Type,
  Clock,
  Cable,
  Upload,
  RefreshCw,
  Wifi,
  Smartphone,
  Copy,
  Check,
  ExternalLink,
} from 'lucide-react';
import {
  CameraCaptureMode,
  MediaSource,
  PlaylistItem,
  PresentationSlide,
  SourceType,
  TextPresetKind,
} from '../types/studio';
import { saveMediaBlob } from '../engine/mediaStorage';
import { mediaRegistry } from '../engine/mediaRegistry';
import { QrCodeBox } from './QrCodeBox';
import {
  captureExternalWindowStream,
  checkSystemCapabilities,
  connectWhepStream,
} from '../engine/webrtcEngine';

interface AddSourceModalProps {
  open: boolean;
  initialType?: SourceType;
  onClose: () => void;
  onAddSource: (source: MediaSource, addToPreviewScene: boolean) => void;
}

const SOURCE_TYPES: Array<{
  type: SourceType;
  label: string;
  desc: string;
  icon: React.FC<{ className?: string }>;
}> = [
  { type: 'video', label: 'Video local', desc: 'MP4, MOV, MKV, WebM, AVI', icon: Film },
  { type: 'image', label: 'Imagen', desc: 'PNG (alfa), JPG, JPEG, WEBP', icon: ImageIcon },
  { type: 'audio', label: 'Archivo de audio', desc: 'MP3, WAV, AAC, OGG', icon: Music },
  { type: 'camera', label: 'Cámara USB / Webcam', desc: 'Webcam, FPS, espejo y micrófono', icon: Camera },
  { type: 'hdmi', label: 'Capturadora HDMI / SDI', desc: 'Tarjeta de captura UVC/HDMI/PCIe', icon: Cable },
  { type: 'remote_cam', label: 'Cámara Remota / OBS.Ninja', desc: 'QR Móvil WebRTC o link VDO.Ninja', icon: Smartphone },
  { type: 'ip_stream', label: 'Cámara IP · NDI · SRT', desc: 'NDI, SRT, WHEP, RTSP, RTMP, MJPEG', icon: Wifi },
  { type: 'screen', label: 'Pantalla completa', desc: 'Captura de monitor completo', icon: Monitor },
  { type: 'window', label: 'Ventana específica', desc: 'Captura de aplicación o ventana', icon: AppWindow },
  { type: 'browser', label: 'Navegador web', desc: 'Página web o gráfico HTML', icon: Globe },
  { type: 'presentation', label: 'Presentación', desc: 'Diapositivas de imágenes o texto', icon: Presentation },
  { type: 'color', label: 'Fondo de color', desc: 'Color sólido o degradado', icon: Palette },
  { type: 'loop_video', label: 'Video en bucle', desc: 'Reproducción continua en loop', icon: Repeat },
  { type: 'playlist', label: 'Lista de reproducción', desc: 'Secuencia de videos/audios/imágenes', icon: ListMusic },
  { type: 'text', label: 'Fuente de texto', desc: 'Títulos, versículos, plecas', icon: Type },
  { type: 'clock', label: 'Reloj / Cronómetro', desc: 'Hora actual, cuenta regresiva', icon: Clock },
];

function createBaseAudioPlayback(type: SourceType) {
  const hasAudio =
    type === 'video' ||
    type === 'loop_video' ||
    type === 'audio' ||
    type === 'playlist' ||
    type === 'camera' ||
    type === 'hdmi' ||
    type === 'remote_cam' ||
    type === 'ip_stream' ||
    type === 'screen' ||
    type === 'window';

  return {
    audio: {
      enabled: hasAudio,
      volume: 1,
      gainDb: 0,
      pan: 0,
      muted: false,
      audioFollowVideo: type !== 'audio',
      outputDeviceId: 'default',
    },
    playback: {
      playing: type === 'loop_video',
      loop: type === 'loop_video',
      currentTime: 0,
      duration: 0,
      autoPlayOnProgram: type === 'video' || type === 'loop_video' || type === 'playlist',
      pauseOnExitProgram: type === 'video',
    },
  };
}

export const AddSourceModal: React.FC<AddSourceModalProps> = ({
  open,
  initialType,
  onClose,
  onAddSource,
}) => {
  const [selectedType, setSelectedType] = useState<SourceType>(initialType || 'video');
  const [name, setName] = useState('');
  const [addToPreview, setAddToPreview] = useState(true);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      if (initialType) {
        setSelectedType(initialType);
      }
      setSelectedFiles([]);
      setErrorMsg(null);
      setRemoteRoomId(`cam_${Math.random().toString(36).slice(2, 7)}`);
      void checkSystemCapabilities().then((caps) => {
        setHasFfmpeg(caps.hasFfmpeg);
      });
    }
  }, [open, initialType]);

  // Devices state (real enumerateDevices)
  const [videoDevices, setVideoDevices] = useState<MediaDeviceInfo[]>([]);
  const [audioDevices, setAudioDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState('');
  const [selectedAudioDeviceId, setSelectedAudioDeviceId] = useState('default');
  const [captureResolution, setCaptureResolution] = useState<string>('1920x1080');
  const [captureFps, setCaptureFps] = useState<number>(60);
  const [mirrorX, setMirrorX] = useState(false);
  const [flipY, setFlipY] = useState(false);
  const [captureAudioWithScreen, setCaptureAudioWithScreen] = useState(true);

  // Remote camera / OBS.Ninja / VDO.Ninja state
  const [remoteSubMode, setRemoteSubMode] = useState<'webrtc_qr' | 'vdo_ninja'>('webrtc_qr');
  const [remoteRoomId, setRemoteRoomId] = useState(() => `cam_${Math.random().toString(36).slice(2, 7)}`);
  const [vdoNinjaUrl, setVdoNinjaUrl] = useState('');
  const [vdoCaptureNow, setVdoCaptureNow] = useState(false);
  const [copiedRemote, setCopiedRemote] = useState(false);

  // IP / NDI / SRT / WHEP / RTSP state
  const [ipProto, setIpProto] = useState<'srt' | 'ndi' | 'whep' | 'rtsp' | 'hls_mjpeg'>('srt');
  const [ipStreamUrl, setIpStreamUrl] = useState('srt://192.168.1.50:9000?mode=caller&latency=120');
  const [ndiSourceName, setNdiSourceName] = useState('');
  const [ndiGroup, setNdiGroup] = useState('PUBLIC');
  const [srtMode, setSrtMode] = useState<'caller' | 'listener' | 'rendezvous'>('caller');
  const [srtLatencyMs, setSrtLatencyMs] = useState(120);
  const [srtStreamId, setSrtStreamId] = useState('');
  const [srtPassphrase, setSrtPassphrase] = useState('');
  const [whepToken, setWhepToken] = useState('');
  const [useLocalFfmpeg, setUseLocalFfmpeg] = useState(true);
  const [hasFfmpeg, setHasFfmpeg] = useState(false);

  // Browser URL
  const [browserUrl, setBrowserUrl] = useState('http://localhost');

  // Color state
  const [colorMode, setColorMode] = useState<'solid' | 'gradient'>('gradient');
  const [colorA, setColorA] = useState('#141824');
  const [colorB, setColorB] = useState('#27324A');
  const [angleDeg, setAngleDeg] = useState(135);

  // Text state
  const [textKind, setTextKind] = useState<TextPresetKind>('title');
  const [textTitle, setTextTitle] = useState('');
  const [textSubtitle, setTextSubtitle] = useState('');
  const [textFont, setTextFont] = useState('Segoe UI');
  const [textSize, setTextSize] = useState(64);
  const [textColor, setTextColor] = useState('#FFFFFF');
  const [subtitleColor, setSubtitleColor] = useState('#CBD5E1');
  const [textAlign, setTextAlign] = useState<'left' | 'center' | 'right'>('center');
  const [textBgColor, setTextBgColor] = useState('#0B0D12');
  const [textBgOpacity, setTextBgOpacity] = useState(0.55);
  const [textShadow, setTextShadow] = useState(true);

  // Clock state
  const [clockMode, setClockMode] = useState<'clock' | 'countdown' | 'stopwatch'>('countdown');
  const [clockLabel, setClockLabel] = useState('');
  const [countdownMins, setCountdownMins] = useState(5);
  const [clock24h, setClock24h] = useState(true);
  const [clockColor, setClockColor] = useState('#FFFFFF');

  // File upload state
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [slideTextInput, setSlideTextInput] = useState('');

  const refreshCameraDevices = async (requestPerm = false) => {
    setErrorMsg(null);
    if (!navigator.mediaDevices?.enumerateDevices) {
      setErrorMsg('Este navegador no soporta la detección de dispositivos multimedia.');
      return;
    }
    try {
      if (requestPerm && navigator.mediaDevices.getUserMedia) {
        const tempStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true }).catch(
          () => navigator.mediaDevices.getUserMedia({ video: true, audio: false })
        );
        tempStream.getTracks().forEach((t) => t.stop());
      }
      const devices = await navigator.mediaDevices.enumerateDevices();
      const vids = devices.filter((d) => d.kind === 'videoinput');
      const auds = devices.filter((d) => d.kind === 'audioinput');
      setVideoDevices(vids);
      setAudioDevices(auds);
      if (vids.length > 0 && !selectedDeviceId) {
        setSelectedDeviceId(vids[0].deviceId);
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? `Permiso o acceso a cámara denegado: ${err.message}`
          : 'No se pudieron detectar cámaras conectadas.'
      );
    }
  };

  useEffect(() => {
    if (open && (selectedType === 'camera' || selectedType === 'hdmi')) {
      void refreshCameraDevices(false);
    }
  }, [open, selectedType]);

  if (!open) return null;

  const handleConfirm = async () => {
    setErrorMsg(null);
    setBusy(true);
    const id = `src_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const base = createBaseAudioPlayback(selectedType);
    const defaultLabel =
      SOURCE_TYPES.find((s) => s.type === selectedType)?.label || 'Fuente';
    const finalName = name.trim() || defaultLabel;

    try {
      if (
        selectedType === 'video' ||
        selectedType === 'loop_video' ||
        selectedType === 'image' ||
        selectedType === 'audio'
      ) {
        const file = selectedFiles[0];
        if (!file) {
          setErrorMsg('Selecciona un archivo multimedia local antes de continuar.');
          setBusy(false);
          return;
        }
        const blobKey = `blob_${id}`;
        await saveMediaBlob(blobKey, file);
        const url = URL.createObjectURL(file);
        const src: MediaSource = {
          id,
          name: name.trim() || file.name,
          type: selectedType,
          url,
          blobKey,
          ...base,
          status: 'ready',
        };
        onAddSource(src, addToPreview);
        onClose();
        return;
      }

      if (selectedType === 'playlist') {
        if (selectedFiles.length === 0) {
          setErrorMsg('Agrega al menos un archivo de video, audio o imagen para la lista.');
          setBusy(false);
          return;
        }
        const items: PlaylistItem[] = [];
        for (let i = 0; i < selectedFiles.length; i++) {
          const f = selectedFiles[i];
          const bKey = `blob_${id}_${i}`;
          await saveMediaBlob(bKey, f);
          const url = URL.createObjectURL(f);
          const mediaType: PlaylistItem['mediaType'] = f.type.startsWith('image/')
            ? 'image'
            : f.type.startsWith('audio/')
            ? 'audio'
            : 'video';
          items.push({
            id: `pli_${Date.now()}_${i}`,
            name: f.name,
            mediaType,
            url,
            blobKey: bKey,
            durationSec: 0,
            imageHoldSec: 6,
          });
        }
        const src: MediaSource = {
          id,
          name: finalName,
          type: 'playlist',
          playlistConfig: {
            items,
            currentIndex: 0,
            autoAdvance: true,
            repeatList: true,
          },
          ...base,
          status: 'ready',
        };
        onAddSource(src, addToPreview);
        onClose();
        return;
      }

      if (selectedType === 'presentation') {
        const slides: PresentationSlide[] = [];
        if (selectedFiles.length > 0) {
          for (let i = 0; i < selectedFiles.length; i++) {
            const f = selectedFiles[i];
            const bKey = `blob_${id}_slide_${i}`;
            await saveMediaBlob(bKey, f);
            const url = URL.createObjectURL(f);
            slides.push({
              id: `slide_${i}_${Date.now()}`,
              name: f.name,
              imageUrl: url,
              blobKey: bKey,
            });
          }
        } else {
          const rows = slideTextInput
            .split('\n')
            .map((r) => r.trim())
            .filter(Boolean);
          rows.forEach((row, i) => {
            const [t, b] = row.split('|').map((p) => p.trim());
            slides.push({
              id: `slide_${i}_${Date.now()}`,
              name: t || `Diapositiva ${i + 1}`,
              title: t || `Diapositiva ${i + 1}`,
              body: b || '',
              backgroundColor: '#131722',
              textColor: '#F8FAFC',
            });
          });
        }
        if (slides.length === 0) {
          setErrorMsg('Agrega imágenes de diapositivas o escribe al menos una diapositiva de texto.');
          setBusy(false);
          return;
        }
        const src: MediaSource = {
          id,
          name: finalName,
          type: 'presentation',
          presentationConfig: { slides, currentIndex: 0 },
          ...base,
          status: 'ready',
        };
        onAddSource(src, addToPreview);
        onClose();
        return;
      }

      if (selectedType === 'camera' || selectedType === 'hdmi') {
        const [w, h] = captureResolution.split('x').map(Number);
        const wantAudio = selectedAudioDeviceId !== 'none';
        const stream = await navigator.mediaDevices.getUserMedia({
          video: selectedDeviceId
            ? {
                deviceId: { exact: selectedDeviceId },
                width: { ideal: w },
                height: { ideal: h },
                frameRate: { ideal: captureFps },
              }
            : { width: { ideal: w }, height: { ideal: h }, frameRate: { ideal: captureFps } },
          audio: wantAudio
            ? selectedAudioDeviceId !== 'default'
              ? { deviceId: { exact: selectedAudioDeviceId } }
              : true
            : false,
        });
        const dev = videoDevices.find((d) => d.deviceId === selectedDeviceId);
        const src: MediaSource = {
          id,
          name: name.trim() || dev?.label || finalName,
          type: selectedType,
          deviceId: selectedDeviceId,
          deviceLabel: dev?.label || 'Dispositivo de video',
          width: w,
          height: h,
          cameraConfig: {
            mode: selectedType === 'hdmi' ? 'hdmi' : 'usb',
            audioDeviceId: selectedAudioDeviceId,
            fps: captureFps,
            mirrorX,
            flipY,
            brightness: 1,
            contrast: 1,
          },
          ...base,
          audio: {
            ...base.audio,
            enabled: wantAudio,
            muted: !wantAudio,
          },
          status: 'live',
        };
        mediaRegistry.attachLiveStream(src, stream);
        onAddSource(src, addToPreview);
        onClose();
        return;
      }

      if (selectedType === 'remote_cam') {
        const src: MediaSource = {
          id,
          name:
            name.trim() ||
            (remoteSubMode === 'vdo_ninja' ? 'Cámara VDO.Ninja' : `Cámara Móvil (${remoteRoomId})`),
          type: 'remote_cam',
          width: 1920,
          height: 1080,
          cameraConfig: {
            mode: remoteSubMode,
            roomId: remoteRoomId,
            vdoNinjaUrl:
              vdoNinjaUrl.trim() || `https://vdo.ninja/?view=${remoteRoomId}`,
            mirrorX,
            flipY,
            brightness: 1,
            contrast: 1,
          },
          ...base,
          status: remoteSubMode === 'vdo_ninja' && vdoCaptureNow ? 'live' : 'ready',
        };

        if (remoteSubMode === 'vdo_ninja' && vdoCaptureNow) {
          const stream = await captureExternalWindowStream(true);
          mediaRegistry.attachLiveStream(src, stream);
        }

        onAddSource(src, addToPreview);
        onClose();
        return;
      }

      if (selectedType === 'ip_stream') {
        const cleanedUrl = ipStreamUrl.trim();
        const mode: CameraCaptureMode = ipProto;
        const src: MediaSource = {
          id,
          name:
            name.trim() ||
            (ipProto === 'ndi' && ndiSourceName.trim()
              ? `NDI: ${ndiSourceName.trim()}`
              : `Cámara ${ipProto.toUpperCase()}`),
          type: 'ip_stream',
          width: 1920,
          height: 1080,
          cameraConfig: {
            mode,
            streamUrl: cleanedUrl,
            ndiSourceName: ndiSourceName.trim() || undefined,
            ndiGroup: ndiGroup.trim() || 'PUBLIC',
            srtMode,
            srtLatencyMs,
            srtStreamId: srtStreamId.trim() || undefined,
            srtPassphrase: srtPassphrase || undefined,
            whepToken: whepToken.trim() || undefined,
            useLocalFfmpegBridge: useLocalFfmpeg && hasFfmpeg,
            mirrorX,
            flipY,
            brightness: 1,
            contrast: 1,
          },
          ...base,
          status: 'ready',
        };

        if (ipProto === 'whep') {
          if (!cleanedUrl) {
            setErrorMsg('Ingresa la URL del servidor WHEP (ej. http://localhost:8889/cam1/whep).');
            setBusy(false);
            return;
          }
          const conn = await connectWhepStream(cleanedUrl, whepToken.trim() || undefined);
          mediaRegistry.attachLiveStream(src, conn.stream);
          src.status = 'live';
        }

        onAddSource(src, addToPreview);
        onClose();
        return;
      }

      if (selectedType === 'screen' || selectedType === 'window') {
        const stream = await navigator.mediaDevices.getDisplayMedia({
          video: {
            displaySurface: selectedType === 'window' ? 'window' : 'monitor',
          } as MediaTrackConstraints,
          audio: captureAudioWithScreen,
        });
        const track = stream.getVideoTracks()[0];
        const settings = track?.getSettings();
        const src: MediaSource = {
          id,
          name: name.trim() || track?.label || finalName,
          type: selectedType,
          width: settings?.width || 1920,
          height: settings?.height || 1080,
          ...base,
          status: 'live',
        };
        mediaRegistry.attachLiveStream(src, stream);
        track?.addEventListener('ended', () => {
          mediaRegistry.disposeSource(src.id);
        });
        onAddSource(src, addToPreview);
        onClose();
        return;
      }

      if (selectedType === 'browser') {
        const src: MediaSource = {
          id,
          name: finalName,
          type: 'browser',
          browserUrl: browserUrl.trim() || 'about:blank',
          ...base,
          status: 'ready',
        };
        onAddSource(src, addToPreview);
        onClose();
        return;
      }

      if (selectedType === 'color') {
        const src: MediaSource = {
          id,
          name: finalName,
          type: 'color',
          colorConfig: { mode: colorMode, colorA, colorB, angleDeg },
          ...base,
          status: 'ready',
        };
        onAddSource(src, addToPreview);
        onClose();
        return;
      }

      if (selectedType === 'text') {
        const src: MediaSource = {
          id,
          name: finalName,
          type: 'text',
          textConfig: {
            kind: textKind,
            title: textTitle,
            subtitle: textSubtitle,
            fontFamily: textFont,
            fontSize: textSize,
            color: textColor,
            subtitleColor,
            align: textAlign,
            verticalAlign: textKind === 'lower_third' || textKind === 'preacher' ? 'bottom' : 'middle',
            shadow: textShadow,
            backgroundColor: textBgColor,
            backgroundOpacity: textBgOpacity,
            paddingX: 40,
            paddingY: 24,
          },
          ...base,
          status: 'ready',
        };
        onAddSource(src, addToPreview);
        onClose();
        return;
      }

      if (selectedType === 'clock') {
        const secs = Math.max(10, countdownMins * 60);
        const src: MediaSource = {
          id,
          name: finalName,
          type: 'clock',
          clockConfig: {
            mode: clockMode,
            format24h: clock24h,
            showSeconds: true,
            countdownSeconds: secs,
            remainingSeconds: secs,
            elapsedSeconds: 0,
            running: clockMode === 'clock',
            label: clockLabel,
            color: clockColor,
            backgroundColor: '#0B0D12',
            backgroundOpacity: 0.65,
            fontSize: 84,
          },
          ...base,
          status: 'ready',
        };
        onAddSource(src, addToPreview);
        onClose();
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'No se pudo inicializar la fuente seleccionada.'
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
      <div className="w-full max-w-4xl bg-[#181B22] border border-[#323743] rounded-md shadow-2xl flex flex-col max-h-[88vh] overflow-hidden">
        {/* Header */}
        <div className="px-4 py-3 bg-[#1E212A] border-b border-[#2D323D] flex items-center justify-between">
          <div>
            <h2 className="text-sm font-bold text-white">Agregar Fuente / Entrada</h2>
            <p className="text-xs text-[#9CA3AF]">
              Selecciona el tipo de entrada multimedia o dispositivo real para tu producción local
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded hover:bg-[#2B303D] text-[#9CA3AF] hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 flex min-h-0 overflow-hidden">
          {/* Left: 14 Source Types */}
          <div className="w-64 border-r border-[#2A2E37] bg-[#14161B] overflow-y-auto p-2 space-y-1 shrink-0">
            {SOURCE_TYPES.map((item) => {
              const Icon = item.icon;
              const active = selectedType === item.type;
              return (
                <button
                  key={item.type}
                  type="button"
                  onClick={() => {
                    setSelectedType(item.type);
                    setSelectedFiles([]);
                    setErrorMsg(null);
                  }}
                  className={`w-full px-2.5 py-2 rounded text-left flex items-start gap-2.5 transition-colors border ${
                    active
                      ? 'bg-[#EA580C]/20 border-[#EA580C] text-white'
                      : 'bg-transparent border-transparent hover:bg-[#1E222A] text-[#D1D5DB]'
                  }`}
                >
                  <Icon className={`w-4 h-4 mt-0.5 shrink-0 ${active ? 'text-[#F97316]' : 'text-[#8B93A3]'}`} />
                  <div className="min-w-0">
                    <div className="text-xs font-semibold truncate">{item.label}</div>
                    <div className="text-[10px] text-[#8B93A3] truncate">{item.desc}</div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Right: Configuration Form */}
          <div className="flex-1 overflow-y-auto p-5 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="flex flex-col gap-1 text-xs text-[#D1D5DB]">
                Nombre de la fuente
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ej. Cámara Principal, Video Bienvenida..."
                  className="px-3 py-2 bg-[#111317] border border-[#2F3542] rounded text-xs text-white outline-none focus:border-[#F97316]"
                />
              </label>

              <label className="flex items-center gap-2 text-xs text-[#D1D5DB] pt-5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={addToPreview}
                  onChange={(e) => setAddToPreview(e.target.checked)}
                  className="accent-[#EA580C] w-4 h-4"
                />
                <span>Añadir automáticamente a la escena en Vista Previa</span>
              </label>
            </div>

            {/* Dynamic fields by source type */}
            {(selectedType === 'video' ||
              selectedType === 'loop_video' ||
              selectedType === 'image' ||
              selectedType === 'audio' ||
              selectedType === 'playlist') && (
              <div className="bg-[#121419] border border-[#2A2E37] rounded p-4 space-y-3">
                <div className="text-xs font-semibold text-white">
                  {selectedType === 'playlist'
                    ? 'Seleccionar múltiples archivos para la lista'
                    : 'Seleccionar archivo local'}
                </div>
                <label className="flex flex-col items-center justify-center gap-2 border border-dashed border-[#3B4252] hover:border-[#F97316] rounded p-6 cursor-pointer bg-[#161920] transition-colors">
                  <Upload className="w-6 h-6 text-[#9CA3AF]" />
                  <span className="text-xs text-[#D1D5DB]">
                    {selectedFiles.length > 0
                      ? `${selectedFiles.length} archivo(s) seleccionado(s)`
                      : 'Haz clic para examinar archivos del equipo'}
                  </span>
                  <input
                    type="file"
                    multiple={selectedType === 'playlist'}
                    accept={
                      selectedType === 'image'
                        ? '.png,.jpg,.jpeg,.webp,image/*'
                        : selectedType === 'audio'
                        ? '.mp3,.wav,.ogg,.aac,audio/*'
                        : selectedType === 'playlist'
                        ? 'video/*,audio/*,image/*'
                        : '.mp4,.mov,.mkv,.avi,.webm,video/*'
                    }
                    className="hidden"
                    onChange={(e) => {
                      const files = Array.from(e.target.files || []);
                      setSelectedFiles(files);
                    }}
                  />
                </label>
                {selectedFiles.length > 0 && (
                  <ul className="text-xs text-[#9CA3AF] space-y-1 max-h-28 overflow-y-auto font-mono-tabular">
                    {selectedFiles.map((f, idx) => (
                      <li key={idx} className="truncate">
                        {idx + 1}. {f.name} ({(f.size / (1024 * 1024)).toFixed(2)} MB)
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            {(selectedType === 'camera' || selectedType === 'hdmi') && (
              <div className="bg-[#121419] border border-[#2A2E37] rounded p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-white">
                    {selectedType === 'hdmi'
                      ? 'Tarjetas Capturadoras HDMI / SDI / UVC'
                      : 'Cámaras USB / Webcam y Micrófono'}
                  </span>
                  <button
                    type="button"
                    onClick={() => void refreshCameraDevices(true)}
                    className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#232732] hover:bg-[#2E3442] text-xs text-white"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Escanear dispositivos</span>
                  </button>
                </div>

                {videoDevices.length === 0 ? (
                  <p className="text-xs text-[#9CA3AF]">
                    No hay dispositivos visibles aún o falta permiso del navegador. Pulsa "Escanear dispositivos" para detectar cámaras USB y capturadoras HDMI conectadas.
                  </p>
                ) : (
                  <div className="space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <label className="flex flex-col gap-1 text-xs text-[#D1D5DB]">
                        Dispositivo de video
                        <select
                          value={selectedDeviceId}
                          onChange={(e) => setSelectedDeviceId(e.target.value)}
                          className="px-2.5 py-2 bg-[#111317] border border-[#2F3542] rounded text-xs text-white"
                        >
                          {videoDevices.map((d, i) => (
                            <option key={d.deviceId || i} value={d.deviceId}>
                              {d.label || `Dispositivo de video ${i + 1}`}
                            </option>
                          ))}
                        </select>
                      </label>

                      <label className="flex flex-col gap-1 text-xs text-[#D1D5DB]">
                        Entrada de audio / Micrófono
                        <select
                          value={selectedAudioDeviceId}
                          onChange={(e) => setSelectedAudioDeviceId(e.target.value)}
                          className="px-2.5 py-2 bg-[#111317] border border-[#2F3542] rounded text-xs text-white"
                        >
                          <option value="default">Audio predeterminado del sistema</option>
                          <option value="none">Sin audio (solo video)</option>
                          {audioDevices.map((a, i) => (
                            <option key={a.deviceId || i} value={a.deviceId}>
                              {a.label || `Micrófono / Línea ${i + 1}`}
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 items-end">
                      <label className="flex flex-col gap-1 text-xs text-[#D1D5DB] sm:col-span-2">
                        Resolución solicitada
                        <select
                          value={captureResolution}
                          onChange={(e) => setCaptureResolution(e.target.value)}
                          className="px-2.5 py-2 bg-[#111317] border border-[#2F3542] rounded text-xs text-white font-mono-tabular"
                        >
                          <option value="854x480">SD 854×480</option>
                          <option value="1280x720">HD 1280×720</option>
                          <option value="1920x1080">Full HD 1920×1080</option>
                          <option value="2560x1440">2K QHD 2560×1440</option>
                          <option value="3840x2160">4K UHD 3840×2160</option>
                          <option value="4096x2160">4K DCI 4096×2160</option>
                          <option value="5120x2880">5K 5120×2880</option>
                          <option value="6144x3456">6K 6144×3456</option>
                          <option value="7680x4320">8K UHD 7680×4320</option>
                          <option value="1080x1920">Vertical Full HD 1080×1920</option>
                          <option value="2160x3840">Vertical 4K 2160×3840</option>
                        </select>
                      </label>

                      <label className="flex flex-col gap-1 text-xs text-[#D1D5DB]">
                        FPS (Cuadros)
                        <select
                          value={captureFps}
                          onChange={(e) => setCaptureFps(Number(e.target.value))}
                          className="px-2.5 py-2 bg-[#111317] border border-[#2F3542] rounded text-xs text-white font-mono-tabular"
                        >
                          <option value={24}>24 fps</option>
                          <option value={30}>30 fps</option>
                          <option value={60}>60 fps</option>
                          <option value={120}>120 fps</option>
                        </select>
                      </label>

                      <div className="flex flex-col gap-1.5 text-[11px] text-[#D1D5DB]">
                        <label className="flex items-center gap-1.5 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={mirrorX}
                            onChange={(e) => setMirrorX(e.target.checked)}
                            className="accent-[#EA580C]"
                          />
                          <span>Espejo Horizontal</span>
                        </label>
                        <label className="flex items-center gap-1.5 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={flipY}
                            onChange={(e) => setFlipY(e.target.checked)}
                            className="accent-[#EA580C]"
                          />
                          <span>Voltear Vertical</span>
                        </label>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {selectedType === 'remote_cam' && (() => {
              const mobileLink =
                typeof window !== 'undefined'
                  ? `${window.location.origin}${window.location.pathname}?cam=${remoteRoomId}`
                  : `?cam=${remoteRoomId}`;
              const vdoPushDefault = `https://vdo.ninja/?push=${remoteRoomId}&webcam&autostart`;
              const vdoViewDefault = `https://vdo.ninja/?view=${remoteRoomId}`;

              return (
                <div className="bg-[#121419] border border-[#2A2E37] rounded p-4 space-y-3">
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setRemoteSubMode('webrtc_qr')}
                      className={`p-2.5 rounded border text-left transition-colors ${
                        remoteSubMode === 'webrtc_qr'
                          ? 'bg-[#16A34A]/15 border-[#16A34A] text-white'
                          : 'bg-[#181B22] border-[#2C313D] text-[#CBD5E1]'
                      }`}
                    >
                      <div className="text-xs font-bold">Cámara Móvil / QR Directo (WebRTC)</div>
                      <div className="text-[10px] text-[#9CA3AF] mt-0.5">
                        Escanea el QR con cualquier celular o laptop y recibe video+audio directo al estudio
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => setRemoteSubMode('vdo_ninja')}
                      className={`p-2.5 rounded border text-left transition-colors ${
                        remoteSubMode === 'vdo_ninja'
                          ? 'bg-[#EA580C]/15 border-[#EA580C] text-white'
                          : 'bg-[#181B22] border-[#2C313D] text-[#CBD5E1]'
                      }`}
                    >
                      <div className="text-xs font-bold">OBS.Ninja / VDO.Ninja por Link</div>
                      <div className="text-[10px] text-[#9CA3AF] mt-0.5">
                        Conecta cualquier enlace de sala o vista VDO.Ninja / OBS.Ninja
                      </div>
                    </button>
                  </div>

                  {remoteSubMode === 'webrtc_qr' ? (
                    <div className="bg-[#0D0F14] border border-[#262B36] rounded p-3 flex flex-wrap items-center gap-4">
                      <QrCodeBox value={mobileLink} size={126} />
                      <div className="flex-1 min-w-[220px] space-y-2">
                        <div className="text-xs font-semibold text-white">
                          Abre este enlace en el celular o cámara remota:
                        </div>
                        <div className="flex items-center gap-1.5">
                          <input
                            type="text"
                            readOnly
                            value={mobileLink}
                            className="flex-1 px-2.5 py-1.5 bg-[#161922] border border-[#2E3440] rounded text-[11px] font-mono-tabular text-[#4ADE80]"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              void navigator.clipboard?.writeText(mobileLink);
                              setCopiedRemote(true);
                              setTimeout(() => setCopiedRemote(false), 1800);
                            }}
                            className="px-2.5 py-1.5 rounded bg-[#242834] hover:bg-[#313746] text-xs text-white flex items-center gap-1"
                          >
                            {copiedRemote ? (
                              <Check className="w-3.5 h-3.5 text-[#4ADE80]" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                            <span>Copiar</span>
                          </button>
                        </div>
                        <p className="text-[11px] text-[#9CA3AF]">
                          Al pulsar "Agregar Fuente", Vision Mix quedará escuchando esta sala en tiempo real con luz Tally automática para el camarógrafo.
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div className="bg-[#0D0F14] border border-[#262B36] rounded p-3 space-y-3">
                      <label className="flex flex-col gap-1 text-xs text-[#D1D5DB]">
                        Link de recepción VDO.Ninja / OBS.Ninja (ej. https://vdo.ninja/?view=...)
                        <input
                          type="url"
                          value={vdoNinjaUrl}
                          onChange={(e) => setVdoNinjaUrl(e.target.value)}
                          placeholder={vdoViewDefault}
                          className="px-3 py-2 bg-[#151820] border border-[#2F3542] rounded text-xs text-white font-mono-tabular"
                        />
                      </label>

                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] bg-[#14171F] border border-[#262C38] rounded p-2.5">
                        <div className="text-[#CBD5E1] min-w-0 flex-1">
                          <div className="font-semibold text-white">¿No tienes link todavía?</div>
                          <div className="text-[#9CA3AF] truncate font-mono-tabular">
                            Link para enviar desde celular: {vdoPushDefault}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              setVdoNinjaUrl(vdoViewDefault);
                              void navigator.clipboard?.writeText(vdoPushDefault);
                              setCopiedRemote(true);
                              setTimeout(() => setCopiedRemote(false), 1800);
                            }}
                            className="px-2.5 py-1 rounded bg-[#242834] hover:bg-[#313746] text-white font-semibold"
                          >
                            Usar sala y copiar Push
                          </button>
                          <a
                            href={vdoNinjaUrl.trim() || vdoViewDefault}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-2.5 py-1 rounded bg-[#EA580C] hover:bg-[#DC2626] text-white font-semibold flex items-center gap-1"
                          >
                            <ExternalLink className="w-3 h-3" />
                            <span>Abrir Link</span>
                          </a>
                        </div>
                      </div>

                      <div className="text-[11px] text-[#4ADE80] bg-[#16A34A]/10 border border-[#16A34A]/30 rounded px-2.5 py-2">
                        Conexión directa automática: al pulsar "Agregar Fuente", Vision Mix se conectará directamente por WebRTC al stream de OBS.Ninja / VDO.Ninja sin abrir pestañas extra.
                      </div>

                      <label className="flex items-center gap-2 text-xs text-[#9CA3AF] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={vdoCaptureNow}
                          onChange={(e) => setVdoCaptureNow(e.target.checked)}
                          className="accent-[#EA580C]"
                        />
                        <span>
                          Modo alternativo: capturar ventana o pestaña manualmente en lugar de enlace directo
                        </span>
                      </label>
                    </div>
                  )}
                </div>
              );
            })()}

            {selectedType === 'ip_stream' && (
              <div className="bg-[#121419] border border-[#2A2E37] rounded p-4 space-y-3">
                <div className="grid grid-cols-5 gap-1.5">
                  {(
                    [
                      { id: 'srt', label: 'SRT' },
                      { id: 'ndi', label: 'NDI / NDI|HX' },
                      { id: 'whep', label: 'WHEP WebRTC' },
                      { id: 'rtsp', label: 'RTSP / RTMP' },
                      { id: 'hls_mjpeg', label: 'HTTP / MJPEG' },
                    ] as const
                  ).map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        setIpProto(p.id);
                        if (p.id === 'srt') {
                          setIpStreamUrl('srt://192.168.1.50:9000?mode=caller&latency=120');
                        } else if (p.id === 'whep') {
                          setIpStreamUrl('http://localhost:8889/cam1/whep');
                        } else if (p.id === 'rtsp') {
                          setIpStreamUrl('rtsp://192.168.1.50:554/stream1');
                        } else if (p.id === 'hls_mjpeg') {
                          setIpStreamUrl('http://192.168.1.50:8080/video');
                        } else {
                          setIpStreamUrl('');
                        }
                      }}
                      className={`px-2 py-1.5 rounded text-[11px] font-bold border transition-colors ${
                        ipProto === p.id
                          ? 'bg-[#EA580C] border-[#F97316] text-white'
                          : 'bg-[#1A1D25] border-[#2E3442] text-[#CBD5E1] hover:bg-[#232834]'
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>

                {ipProto === 'ndi' ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label className="flex flex-col gap-1 text-xs text-[#D1D5DB]">
                      Nombre de la Fuente NDI (Equipo / Canal)
                      <input
                        type="text"
                        value={ndiSourceName}
                        onChange={(e) => setNdiSourceName(e.target.value)}
                        placeholder="Ej. CAMARA-PC (NDI Output)"
                        className="px-2.5 py-2 bg-[#111317] border border-[#2F3542] rounded text-xs text-white font-mono-tabular"
                      />
                    </label>
                    <label className="flex flex-col gap-1 text-xs text-[#D1D5DB]">
                      Grupo NDI
                      <input
                        type="text"
                        value={ndiGroup}
                        onChange={(e) => setNdiGroup(e.target.value)}
                        placeholder="PUBLIC"
                        className="px-2.5 py-2 bg-[#111317] border border-[#2F3542] rounded text-xs text-white font-mono-tabular"
                      />
                    </label>
                    <label className="flex flex-col gap-1 text-xs text-[#D1D5DB] sm:col-span-2">
                      Puente WebRTC / HTTP NDI local (Opcional)
                      <input
                        type="text"
                        value={ipStreamUrl}
                        onChange={(e) => setIpStreamUrl(e.target.value)}
                        placeholder="http://localhost:8889/ndi1/whep o dejar vacío para puente NDI nativo"
                        className="px-2.5 py-2 bg-[#111317] border border-[#2F3542] rounded text-xs text-white font-mono-tabular"
                      />
                    </label>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <label className="flex flex-col gap-1 text-xs text-[#D1D5DB]">
                      URL de Entrada ({ipProto.toUpperCase()})
                      <input
                        type="text"
                        value={ipStreamUrl}
                        onChange={(e) => setIpStreamUrl(e.target.value)}
                        className="px-2.5 py-2 bg-[#111317] border border-[#2F3542] rounded text-xs text-white font-mono-tabular"
                      />
                    </label>

                    {ipProto === 'srt' && (
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        <label className="flex flex-col gap-1 text-[11px] text-[#9CA3AF]">
                          Modo SRT
                          <select
                            value={srtMode}
                            onChange={(e) =>
                              setSrtMode(e.target.value as 'caller' | 'listener' | 'rendezvous')
                            }
                            className="px-2 py-1.5 bg-[#111317] border border-[#2F3542] rounded text-white"
                          >
                            <option value="caller">Caller</option>
                            <option value="listener">Listener</option>
                            <option value="rendezvous">Rendezvous</option>
                          </select>
                        </label>
                        <label className="flex flex-col gap-1 text-[11px] text-[#9CA3AF]">
                          Latencia (ms)
                          <input
                            type="number"
                            value={srtLatencyMs}
                            onChange={(e) => setSrtLatencyMs(Number(e.target.value) || 120)}
                            className="px-2 py-1.5 bg-[#111317] border border-[#2F3542] rounded text-white font-mono-tabular"
                          />
                        </label>
                        <label className="flex flex-col gap-1 text-[11px] text-[#9CA3AF]">
                          StreamID
                          <input
                            type="text"
                            value={srtStreamId}
                            onChange={(e) => setSrtStreamId(e.target.value)}
                            className="px-2 py-1.5 bg-[#111317] border border-[#2F3542] rounded text-white font-mono-tabular"
                          />
                        </label>
                        <label className="flex flex-col gap-1 text-[11px] text-[#9CA3AF]">
                          Passphrase
                          <input
                            type="password"
                            value={srtPassphrase}
                            onChange={(e) => setSrtPassphrase(e.target.value)}
                            className="px-2 py-1.5 bg-[#111317] border border-[#2F3542] rounded text-white font-mono-tabular"
                          />
                        </label>
                      </div>
                    )}

                    {ipProto === 'whep' && (
                      <label className="flex flex-col gap-1 text-[11px] text-[#9CA3AF]">
                        Token Bearer (Opcional)
                        <input
                          type="password"
                          value={whepToken}
                          onChange={(e) => setWhepToken(e.target.value)}
                          placeholder="Opcional"
                          className="px-2.5 py-1.5 bg-[#111317] border border-[#2F3542] rounded text-white font-mono-tabular"
                        />
                      </label>
                    )}

                    {(ipProto === 'srt' || ipProto === 'rtsp') && (
                      <label className="flex items-center gap-2 text-xs text-[#D1D5DB] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={useLocalFfmpeg && hasFfmpeg}
                          disabled={!hasFfmpeg}
                          onChange={(e) => setUseLocalFfmpeg(e.target.checked)}
                          className="accent-[#EA580C]"
                        />
                        <span>
                          {hasFfmpeg
                            ? 'Decodificar en tiempo real con el puente local FFmpeg de este equipo'
                            : 'Puente FFmpeg no detectado aquí (usa WHEP/WebRTC o captura directa de ventana NDI/SRT)'}
                        </span>
                      </label>
                    )}
                  </div>
                )}
              </div>
            )}

            {(selectedType === 'screen' || selectedType === 'window') && (
              <div className="bg-[#121419] border border-[#2A2E37] rounded p-4 space-y-3">
                <p className="text-xs text-[#D1D5DB]">
                  Al pulsar "Agregar Fuente", el sistema abrirá el selector nativo de captura para elegir{' '}
                  {selectedType === 'window' ? 'una ventana de aplicación específica' : 'la pantalla completa del escritorio'}.
                </p>
                <label className="flex items-center gap-2 text-xs text-[#D1D5DB] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={captureAudioWithScreen}
                    onChange={(e) => setCaptureAudioWithScreen(e.target.checked)}
                    className="accent-[#EA580C]"
                  />
                  <span>Incluir audio del sistema/pestaña cuando esté disponible</span>
                </label>
              </div>
            )}

            {selectedType === 'browser' && (
              <div className="bg-[#121419] border border-[#2A2E37] rounded p-4 space-y-2">
                <label className="flex flex-col gap-1 text-xs text-[#D1D5DB]">
                  URL del navegador web
                  <input
                    type="url"
                    value={browserUrl}
                    onChange={(e) => setBrowserUrl(e.target.value)}
                    placeholder="https://..."
                    className="px-3 py-2 bg-[#111317] border border-[#2F3542] rounded text-xs text-white"
                  />
                </label>
                {(browserUrl.toLowerCase().includes('vdo.ninja') ||
                  browserUrl.toLowerCase().includes('obs.ninja')) && (
                  <div className="bg-[#EA580C]/15 border border-[#EA580C]/50 rounded p-2.5 flex items-center justify-between gap-2 text-xs">
                    <span className="text-[#FDBA74]">
                      Detectamos un link de OBS.Ninja / VDO.Ninja. Úsalo como Cámara Remota para recibir la imagen WebRTC en vivo.
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setVdoNinjaUrl(browserUrl);
                        setRemoteSubMode('vdo_ninja');
                        setSelectedType('remote_cam');
                      }}
                      className="px-2.5 py-1 rounded bg-[#EA580C] hover:bg-[#DC2626] text-white font-bold shrink-0"
                    >
                      Usar como Cámara OBS.Ninja
                    </button>
                  </div>
                )}
                <p className="text-[11px] text-[#8B93A3]">
                  Nota: En entornos web, sitios externos con cabecera X-Frame-Options pueden requerir captura de ventana o ejecutarse dentro de Electron Desktop.
                </p>
              </div>
            )}

            {selectedType === 'presentation' && (
              <div className="bg-[#121419] border border-[#2A2E37] rounded p-4 space-y-3">
                <div className="text-xs font-semibold text-white">
                  Opción A: Importar diapositivas como imágenes (PNG/JPG/WEBP)
                </div>
                <input
                  type="file"
                  multiple
                  accept="image/*"
                  onChange={(e) => setSelectedFiles(Array.from(e.target.files || []))}
                  className="text-xs text-[#D1D5DB]"
                />
                <div className="text-xs font-semibold text-white pt-2">
                  Opción B: Crear diapositivas de texto (una por línea: Título | Contenido)
                </div>
                <textarea
                  rows={4}
                  value={slideTextInput}
                  onChange={(e) => setSlideTextInput(e.target.value)}
                  className="w-full p-2.5 bg-[#111317] border border-[#2F3542] rounded text-xs text-white font-mono-tabular"
                />
              </div>
            )}

            {selectedType === 'color' && (
              <div className="bg-[#121419] border border-[#2A2E37] rounded p-4 space-y-3">
                <div className="flex items-center gap-3">
                  <label className="flex items-center gap-1.5 text-xs text-[#D1D5DB]">
                    <input
                      type="radio"
                      checked={colorMode === 'solid'}
                      onChange={() => setColorMode('solid')}
                    />
                    <span>Color sólido</span>
                  </label>
                  <label className="flex items-center gap-1.5 text-xs text-[#D1D5DB]">
                    <input
                      type="radio"
                      checked={colorMode === 'gradient'}
                      onChange={() => setColorMode('gradient')}
                    />
                    <span>Degradado</span>
                  </label>
                </div>
                <div className="grid grid-cols-3 gap-3">
                  <label className="flex flex-col gap-1 text-xs text-[#D1D5DB]">
                    Color 1
                    <input
                      type="color"
                      value={colorA}
                      onChange={(e) => setColorA(e.target.value)}
                      className="w-full h-9 bg-transparent border border-[#2F3542] rounded cursor-pointer"
                    />
                  </label>
                  {colorMode === 'gradient' && (
                    <>
                      <label className="flex flex-col gap-1 text-xs text-[#D1D5DB]">
                        Color 2
                        <input
                          type="color"
                          value={colorB}
                          onChange={(e) => setColorB(e.target.value)}
                          className="w-full h-9 bg-transparent border border-[#2F3542] rounded cursor-pointer"
                        />
                      </label>
                      <label className="flex flex-col gap-1 text-xs text-[#D1D5DB]">
                        Ángulo ({angleDeg}°)
                        <input
                          type="range"
                          min={0}
                          max={360}
                          value={angleDeg}
                          onChange={(e) => setAngleDeg(Number(e.target.value))}
                          className="studio-slider mt-3"
                        />
                      </label>
                    </>
                  )}
                </div>
              </div>
            )}

            {selectedType === 'text' && (
              <div className="bg-[#121419] border border-[#2A2E37] rounded p-4 space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <label className="flex flex-col gap-1 text-xs text-[#D1D5DB]">
                    Plantilla de texto
                    <select
                      value={textKind}
                      onChange={(e) => setTextKind(e.target.value as TextPresetKind)}
                      className="px-2.5 py-1.5 bg-[#111317] border border-[#2F3542] rounded text-xs text-white"
                    >
                      <option value="title">Título central</option>
                      <option value="subtitle">Subtítulo</option>
                      <option value="bible_verse">Versículo bíblico</option>
                      <option value="preacher">Nombre de predicador / orador</option>
                      <option value="song">Nombre de canción / letra</option>
                      <option value="announcement">Anuncio</option>
                      <option value="lower_third">Texto inferior (Pleca)</option>
                    </select>
                  </label>
                  <label className="flex flex-col gap-1 text-xs text-[#D1D5DB]">
                    Tipografía
                    <select
                      value={textFont}
                      onChange={(e) => setTextFont(e.target.value)}
                      className="px-2.5 py-1.5 bg-[#111317] border border-[#2F3542] rounded text-xs text-white"
                    >
                      <option value="Segoe UI">Sans Moderna (Sistema)</option>
                      <option value="Georgia">Georgia (Editorial)</option>
                      <option value="Consolas">Monoespaciada (Consolas)</option>
                      <option value="Arial">Arial</option>
                    </select>
                  </label>
                </div>

                <label className="flex flex-col gap-1 text-xs text-[#D1D5DB]">
                  Texto principal / Título
                  <input
                    type="text"
                    value={textTitle}
                    onChange={(e) => setTextTitle(e.target.value)}
                    className="px-3 py-1.5 bg-[#111317] border border-[#2F3542] rounded text-xs text-white"
                  />
                </label>

                <label className="flex flex-col gap-1 text-xs text-[#D1D5DB]">
                  Subtítulo / Cuerpo / Cita
                  <textarea
                    rows={2}
                    value={textSubtitle}
                    onChange={(e) => setTextSubtitle(e.target.value)}
                    className="px-3 py-1.5 bg-[#111317] border border-[#2F3542] rounded text-xs text-white"
                  />
                </label>

                <div className="grid grid-cols-4 gap-2">
                  <label className="flex flex-col gap-1 text-[11px] text-[#9CA3AF]">
                    Color texto
                    <input
                      type="color"
                      value={textColor}
                      onChange={(e) => setTextColor(e.target.value)}
                      className="w-full h-8 bg-transparent border border-[#2F3542] rounded"
                    />
                  </label>
                  <label className="flex flex-col gap-1 text-[11px] text-[#9CA3AF]">
                    Color subtítulo
                    <input
                      type="color"
                      value={subtitleColor}
                      onChange={(e) => setSubtitleColor(e.target.value)}
                      className="w-full h-8 bg-transparent border border-[#2F3542] rounded"
                    />
                  </label>
                  <label className="flex flex-col gap-1 text-[11px] text-[#9CA3AF]">
                    Fondo caja
                    <input
                      type="color"
                      value={textBgColor}
                      onChange={(e) => setTextBgColor(e.target.value)}
                      className="w-full h-8 bg-transparent border border-[#2F3542] rounded"
                    />
                  </label>
                  <label className="flex flex-col gap-1 text-[11px] text-[#9CA3AF]">
                    Alineación
                    <select
                      value={textAlign}
                      onChange={(e) => setTextAlign(e.target.value as 'left' | 'center' | 'right')}
                      className="h-8 bg-[#111317] border border-[#2F3542] rounded px-1.5 text-xs text-white"
                    >
                      <option value="left">Izquierda</option>
                      <option value="center">Centro</option>
                      <option value="right">Derecha</option>
                    </select>
                  </label>
                </div>

                <div className="grid grid-cols-3 gap-3 items-center">
                  <label className="flex flex-col gap-1 text-[11px] text-[#9CA3AF]">
                    Tamaño ({textSize}px)
                    <input
                      type="range"
                      min={20}
                      max={120}
                      value={textSize}
                      onChange={(e) => setTextSize(Number(e.target.value))}
                      className="studio-slider"
                    />
                  </label>
                  <label className="flex flex-col gap-1 text-[11px] text-[#9CA3AF]">
                    Opacidad fondo ({Math.round(textBgOpacity * 100)}%)
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      value={textBgOpacity}
                      onChange={(e) => setTextBgOpacity(parseFloat(e.target.value))}
                      className="studio-slider"
                    />
                  </label>
                  <label className="flex items-center gap-2 text-xs text-[#D1D5DB] pt-3">
                    <input
                      type="checkbox"
                      checked={textShadow}
                      onChange={(e) => setTextShadow(e.target.checked)}
                      className="accent-[#EA580C]"
                    />
                    <span>Sombra de texto</span>
                  </label>
                </div>
              </div>
            )}

            {selectedType === 'clock' && (
              <div className="bg-[#121419] border border-[#2A2E37] rounded p-4 space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <label className="flex flex-col gap-1 text-xs text-[#D1D5DB]">
                    Modo
                    <select
                      value={clockMode}
                      onChange={(e) =>
                        setClockMode(e.target.value as 'clock' | 'countdown' | 'stopwatch')
                      }
                      className="px-2.5 py-1.5 bg-[#111317] border border-[#2F3542] rounded text-xs text-white"
                    >
                      <option value="countdown">Cuenta regresiva</option>
                      <option value="clock">Reloj en tiempo real</option>
                      <option value="stopwatch">Cronómetro ascendente</option>
                    </select>
                  </label>
                  <label className="flex flex-col gap-1 text-xs text-[#D1D5DB]">
                    Etiqueta superior
                    <input
                      type="text"
                      value={clockLabel}
                      onChange={(e) => setClockLabel(e.target.value)}
                      className="px-2.5 py-1.5 bg-[#111317] border border-[#2F3542] rounded text-xs text-white"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  {clockMode === 'countdown' && (
                    <label className="flex flex-col gap-1 text-xs text-[#D1D5DB]">
                      Minutos
                      <input
                        type="number"
                        min={1}
                        max={180}
                        value={countdownMins}
                        onChange={(e) => setCountdownMins(Math.max(1, Number(e.target.value)))}
                        className="px-2.5 py-1.5 bg-[#111317] border border-[#2F3542] rounded text-xs text-white font-mono-tabular"
                      />
                    </label>
                  )}
                  <label className="flex flex-col gap-1 text-xs text-[#D1D5DB]">
                    Color de dígitos
                    <input
                      type="color"
                      value={clockColor}
                      onChange={(e) => setClockColor(e.target.value)}
                      className="w-full h-8 bg-transparent border border-[#2F3542] rounded"
                    />
                  </label>
                  {clockMode === 'clock' && (
                    <label className="flex items-center gap-2 text-xs text-[#D1D5DB] pt-5">
                      <input
                        type="checkbox"
                        checked={clock24h}
                        onChange={(e) => setClock24h(e.target.checked)}
                        className="accent-[#EA580C]"
                      />
                      <span>Formato 24 horas</span>
                    </label>
                  )}
                </div>
              </div>
            )}

            {errorMsg && (
              <div className="px-3 py-2 rounded bg-[#DC2626]/20 border border-[#EF4444]/60 text-xs text-[#FCA5A5]">
                {errorMsg}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-4 py-3 bg-[#1E212A] border-t border-[#2D323D] flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded bg-[#262B35] hover:bg-[#313744] text-xs font-medium text-[#E5E7EB]"
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleConfirm()}
            className="px-4 py-1.5 rounded bg-[#EA580C] hover:bg-[#DC2626] disabled:opacity-50 text-xs font-semibold text-white"
          >
            {busy ? 'Cargando fuente...' : 'Agregar Fuente'}
          </button>
        </div>
      </div>
    </div>
  );
};
