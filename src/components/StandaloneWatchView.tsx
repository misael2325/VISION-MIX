import React, { useEffect, useRef, useState } from 'react';
import { Maximize2, Volume2, VolumeX, Radio } from 'lucide-react';
import { RtcSignalMessage } from '../engine/webrtcEngine';

const RTC_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

interface StandaloneWatchViewProps {
  channelId: string;
}

export const StandaloneWatchView: React.FC<StandaloneWatchViewProps> = ({ channelId }) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const viewerIdRef = useRef(`viewer_${Math.random().toString(36).slice(2, 7)}`);
  const [connected, setConnected] = useState(false);
  const [muted, setMuted] = useState(true);
  const [status, setStatus] = useState('Conectando con señal WebRTC de Vision Mix...');

  useEffect(() => {
    const room = `watch_${channelId}`;
    const bc = new BroadcastChannel(`vm_${room}`);
    const es = new EventSource(
      `/api/rtc/events?room=${encodeURIComponent(room)}&peerId=${encodeURIComponent(
        viewerIdRef.current
      )}&role=viewer`
    );

    const dispatch = (msg: RtcSignalMessage) => {
      bc.postMessage(msg);
      void fetch('/api/rtc/signal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(msg),
      }).catch(() => {});
    };

    const handleSignal = async (msg: RtcSignalMessage) => {
      if (!msg || msg.from === viewerIdRef.current) return;
      if (msg.to && msg.to !== viewerIdRef.current) return;

      if (msg.type === 'offer' && msg.payload) {
        pcRef.current?.close();
        const pc = new RTCPeerConnection(RTC_CONFIG);
        pcRef.current = pc;

        pc.onicecandidate = (ev) => {
          if (ev.candidate) {
            dispatch({
              room,
              from: viewerIdRef.current,
              to: msg.from,
              type: 'ice',
              payload: ev.candidate.toJSON(),
            });
          }
        };

        pc.ontrack = (ev) => {
          const stream = ev.streams[0] || new MediaStream([ev.track]);
          if (videoRef.current) {
            videoRef.current.srcObject = stream;
            void videoRef.current.play().catch(() => {});
          }
          setConnected(true);
          setStatus('Señal en vivo');
        };

        pc.onconnectionstatechange = () => {
          if (pc.connectionState === 'disconnected' || pc.connectionState === 'failed') {
            setConnected(false);
            setStatus('Esperando señal del estudio...');
          }
        };

        await pc.setRemoteDescription(
          new RTCSessionDescription(msg.payload as RTCSessionDescriptionInit)
        );
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        dispatch({
          room,
          from: viewerIdRef.current,
          to: msg.from,
          type: 'answer',
          payload: pc.localDescription?.toJSON(),
        });
      } else if (msg.type === 'ice' && msg.payload && pcRef.current) {
        try {
          await pcRef.current.addIceCandidate(
            new RTCIceCandidate(msg.payload as RTCIceCandidateInit)
          );
        } catch {
          // Ignore
        }
      }
    };

    es.addEventListener('signal', (ev: MessageEvent) => {
      try {
        void handleSignal(JSON.parse(ev.data) as RtcSignalMessage);
      } catch {
        // Ignore
      }
    });

    bc.onmessage = (ev: MessageEvent<RtcSignalMessage>) => {
      void handleSignal(ev.data);
    };

    dispatch({
      room,
      from: viewerIdRef.current,
      type: 'join',
      payload: { peerId: viewerIdRef.current, role: 'viewer' },
    });

    return () => {
      es.close();
      bc.close();
      pcRef.current?.close();
    };
  }, [channelId]);

  const toggleFullscreen = async () => {
    if (!document.fullscreenElement) {
      await document.documentElement.requestFullscreen().catch(() => {});
    } else {
      await document.exitFullscreen().catch(() => {});
    }
  };

  return (
    <div className="h-screen w-screen bg-black text-white relative flex items-center justify-center overflow-hidden group">
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted={muted}
        className="w-full h-full object-contain"
      />

      {!connected && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-[#0B0D12]/90">
          <Radio className="w-8 h-8 text-[#F97316]" />
          <div className="text-sm font-bold">{status}</div>
          <div className="text-xs text-[#9CA3AF] font-mono-tabular">Canal: {channelId}</div>
        </div>
      )}

      <div className="absolute bottom-4 right-4 flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
        <button
          type="button"
          onClick={() => setMuted((m) => !m)}
          className="px-3 py-1.5 rounded-xs bg-[#181B22]/90 border border-[#323744] text-xs font-semibold flex items-center gap-1.5"
        >
          {muted ? <VolumeX className="w-3.5 h-3.5 text-[#EF4444]" /> : <Volume2 className="w-3.5 h-3.5 text-[#22C55E]" />}
          <span>{muted ? 'Activar Audio' : 'Audio ON'}</span>
        </button>
        <button
          type="button"
          onClick={() => void toggleFullscreen()}
          className="px-3 py-1.5 rounded-xs bg-[#181B22]/90 border border-[#323744] text-xs font-semibold flex items-center gap-1.5"
        >
          <Maximize2 className="w-3.5 h-3.5" />
          <span>Pantalla Completa</span>
        </button>
      </div>
    </div>
  );
};
