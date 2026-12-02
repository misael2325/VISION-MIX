import React, { useEffect, useRef, useState } from 'react';
import { Camera, Mic, MicOff, RefreshCw, Radio, SwitchCamera } from 'lucide-react';
import { RtcSignalMessage } from '../engine/webrtcEngine';

const RTC_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

interface StandaloneMobileCamViewProps {
  roomId: string;
}

export const StandaloneMobileCamView: React.FC<StandaloneMobileCamViewProps> = ({ roomId }) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const peerIdRef = useRef(`cam_${Math.random().toString(36).slice(2, 7)}`);
  const bcRef = useRef<BroadcastChannel | null>(null);

  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [resolution, setResolution] = useState<'1280x720' | '1920x1080' | '3840x2160'>('1920x1080');
  const [micEnabled, setMicEnabled] = useState(true);
  const [streaming, setStreaming] = useState(false);
  const [statusText, setStatusText] = useState('Listo para conectar cámara al estudio');
  const [tally, setTally] = useState<'idle' | 'preview' | 'program'>('idle');

  const sendSignal = (msg: RtcSignalMessage) => {
    bcRef.current?.postMessage(msg);
    void fetch('/api/rtc/signal', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(msg),
    }).catch(() => {});
  };

  const stopCamera = () => {
    pcRef.current?.close();
    pcRef.current = null;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setStreaming(false);
    setStatusText('Cámara detenida');
  };

  const startAndConnect = async (overrideFacing?: 'environment' | 'user', overrideRes?: string) => {
    stopCamera();
    const useFacing = overrideFacing || facingMode;
    const [w, h] = (overrideRes || resolution).split('x').map(Number);

    try {
      setStatusText('Iniciando cámara del dispositivo...');
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: useFacing },
          width: { ideal: w },
          height: { ideal: h },
          frameRate: { ideal: 60 },
        },
        audio: true,
      });

      stream.getAudioTracks().forEach((t) => {
        t.enabled = micEnabled;
      });

      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }

      setStreaming(true);
      setStatusText('Enviando señal WebRTC al estudio...');

      const pc = new RTCPeerConnection(RTC_CONFIG);
      pcRef.current = pc;

      stream.getTracks().forEach((track) => {
        pc.addTrack(track, stream);
      });

      pc.onicecandidate = (ev) => {
        if (ev.candidate) {
          sendSignal({
            room: roomId,
            from: peerIdRef.current,
            type: 'ice',
            payload: ev.candidate.toJSON(),
          });
        }
      };

      pc.onconnectionstatechange = () => {
        if (pc.connectionState === 'connected') {
          setStatusText('Conectado en vivo con Vision Mix Estudio');
        } else if (pc.connectionState === 'disconnected' || pc.connectionState === 'failed') {
          setStatusText('Reconectando señal con el estudio...');
        }
      };

      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);

      sendSignal({
        room: roomId,
        from: peerIdRef.current,
        type: 'offer',
        payload: pc.localDescription?.toJSON(),
      });
    } catch (err) {
      setStatusText(
        err instanceof Error
          ? `No se pudo abrir la cámara: ${err.message}`
          : 'Permiso de cámara denegado.'
      );
      setStreaming(false);
    }
  };

  useEffect(() => {
    const bc = new BroadcastChannel(`vm_rtc_${roomId}`);
    bcRef.current = bc;

    const es = new EventSource(
      `/api/rtc/events?room=${encodeURIComponent(roomId)}&peerId=${encodeURIComponent(
        peerIdRef.current
      )}&role=camera`
    );

    const handleIncoming = async (msg: RtcSignalMessage) => {
      if (!msg || msg.from === peerIdRef.current) return;
      if (msg.to && msg.to !== peerIdRef.current) return;

      if (msg.type === 'tally') {
        const p = msg.payload as { state?: 'idle' | 'preview' | 'program' } | null;
        if (p?.state) setTally(p.state);
        return;
      }

      if (msg.type === 'join') {
        const p = msg.payload as { role?: string } | null;
        if (p?.role === 'studio' && streamRef.current) {
          void startAndConnect();
        }
        return;
      }

      const pc = pcRef.current;
      if (!pc) return;

      if (msg.type === 'answer' && msg.payload) {
        await pc.setRemoteDescription(
          new RTCSessionDescription(msg.payload as RTCSessionDescriptionInit)
        );
      } else if (msg.type === 'ice' && msg.payload) {
        try {
          await pc.addIceCandidate(new RTCIceCandidate(msg.payload as RTCIceCandidateInit));
        } catch {
          // Ignore transient ICE order
        }
      }
    };

    es.addEventListener('signal', (ev: MessageEvent) => {
      try {
        void handleIncoming(JSON.parse(ev.data) as RtcSignalMessage);
      } catch {
        // Ignore
      }
    });

    bc.onmessage = (ev: MessageEvent<RtcSignalMessage>) => {
      void handleIncoming(ev.data);
    };

    return () => {
      es.close();
      bc.close();
      stopCamera();
    };
  }, [roomId]);

  const toggleMic = () => {
    const next = !micEnabled;
    setMicEnabled(next);
    streamRef.current?.getAudioTracks().forEach((t) => {
      t.enabled = next;
    });
  };

  const borderClass =
    tally === 'program'
      ? 'border-[#16A34A]'
      : tally === 'preview'
      ? 'border-[#EA580C]'
      : 'border-[#2B303C]';

  return (
    <div className={`h-screen w-screen bg-[#0B0D12] text-white flex flex-col border-4 ${borderClass}`}>
      {/* Barra superior con luz Tally */}
      <header className="px-3 py-2.5 bg-[#15181E] border-b border-[#2A2F3A] flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Camera className="w-4 h-4 text-[#F97316] shrink-0" />
          <div className="min-w-0">
            <div className="text-xs font-extrabold truncate">CÁMARA REMOTA VISION MIX</div>
            <div className="text-[10px] text-[#9CA3AF] font-mono-tabular truncate">
              Sala: {roomId} · {statusText}
            </div>
          </div>
        </div>

        <span
          className={`px-2.5 py-1 rounded-xs text-[11px] font-extrabold tracking-wider shrink-0 ${
            tally === 'program'
              ? 'bg-[#16A34A] text-white'
              : tally === 'preview'
              ? 'bg-[#EA580C] text-white'
              : 'bg-[#242834] text-[#9CA3AF]'
          }`}
        >
          {tally === 'program' ? 'AL AIRE' : tally === 'preview' ? 'VISTA PREVIA' : 'EN ESPERA'}
        </span>
      </header>

      {/* Video en vivo */}
      <div className="flex-1 bg-black relative flex items-center justify-center overflow-hidden">
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          className="w-full h-full object-contain"
        />
        {!streaming && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-black/75 p-6 text-center">
            <Radio className="w-10 h-10 text-[#F97316]" />
            <p className="text-sm font-semibold max-w-sm">
              Pulsa el botón para transmitir la cámara y el micrófono de este dispositivo a Vision Mix Estudio
            </p>
            <button
              type="button"
              onClick={() => void startAndConnect()}
              className="px-5 py-2.5 rounded-xs bg-[#16A34A] hover:bg-[#15803D] text-sm font-bold text-white"
            >
              Iniciar Cámara en Vivo
            </button>
          </div>
        )}
      </div>

      {/* Controles inferiores */}
      <footer className="p-3 bg-[#15181E] border-t border-[#2A2F3A] flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              const next = facingMode === 'environment' ? 'user' : 'environment';
              setFacingMode(next);
              if (streaming) void startAndConnect(next);
            }}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xs bg-[#242834] hover:bg-[#313746] text-xs font-semibold"
          >
            <SwitchCamera className="w-4 h-4 text-[#F97316]" />
            <span>{facingMode === 'environment' ? 'Trasera' : 'Frontal'}</span>
          </button>

          <button
            type="button"
            onClick={toggleMic}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xs text-xs font-semibold ${
              micEnabled ? 'bg-[#242834] text-white' : 'bg-[#DC2626] text-white'
            }`}
          >
            {micEnabled ? <Mic className="w-4 h-4 text-[#22C55E]" /> : <MicOff className="w-4 h-4" />}
            <span>{micEnabled ? 'Micrófono ON' : 'Silenciado'}</span>
          </button>

          <select
            value={resolution}
            onChange={(e) => {
              const val = e.target.value as '1280x720' | '1920x1080' | '3840x2160';
              setResolution(val);
              if (streaming) void startAndConnect(facingMode, val);
            }}
            className="px-2.5 py-1.5 bg-[#0E1015] border border-[#2F3542] rounded-xs text-xs font-mono-tabular text-white"
          >
            <option value="1280x720">HD 720p</option>
            <option value="1920x1080">Full HD 1080p</option>
            <option value="3840x2160">4K UHD</option>
          </select>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void startAndConnect()}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xs bg-[#EA580C] hover:bg-[#DC2626] text-xs font-bold text-white"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>{streaming ? 'Reconectar' : 'Conectar'}</span>
          </button>
        </div>
      </footer>
    </div>
  );
};
