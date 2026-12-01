import React, { useEffect, useRef, useState } from 'react';
import { OUTPUT_CHANNEL_NAME, OutputChannelMessage } from '../engine/screenManager';

/**
 * Página limpia de proyección sin bordes ni menús (`?output=projector`).
 * Pensada para moverla libremente a cualquier pantalla secundaria, TV o proyector.
 */
export const StandaloneProjectorWindow: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const channelRef = useRef<BroadcastChannel | null>(null);
  const reusableImgRef = useRef<HTMLImageElement | null>(null);
  const lastFrameAtRef = useRef<number>(0);
  const stoppedRef = useRef<boolean>(false);

  const [hasSignal, setHasSignal] = useState(false);
  const [explicitStopped, setExplicitStopped] = useState(false);

  useEffect(() => {
    document.title = 'SALIDA DE PROYECCIÓN — VISION MIX ESTUDIO';

    const connectChannel = () => {
      try {
        channelRef.current?.close();
      } catch {
        // Ignore close errors
      }

      const channel = new BroadcastChannel(OUTPUT_CHANNEL_NAME);
      channelRef.current = channel;

      channel.postMessage({
        type: 'control',
        action: 'hello',
      } satisfies OutputChannelMessage);
      channel.postMessage({
        type: 'control',
        action: 'request_frame',
      } satisfies OutputChannelMessage);

      channel.onmessage = (event: MessageEvent<OutputChannelMessage>) => {
        const msg = event.data;
        if (msg.type === 'frame' && canvasRef.current) {
          stoppedRef.current = false;
          setExplicitStopped(false);
          lastFrameAtRef.current = Date.now();

          const canvas = canvasRef.current;
          if (canvas.width !== msg.width || canvas.height !== msg.height) {
            canvas.width = msg.width;
            canvas.height = msg.height;
          }
          const ctx = canvas.getContext('2d', {
            alpha: false,
            desynchronized: true,
          });
          if (!ctx) return;

          if (msg.bitmap) {
            try {
              ctx.drawImage(msg.bitmap, 0, 0, canvas.width, canvas.height);
            } finally {
              msg.bitmap.close();
            }
            setHasSignal(true);
          } else if (msg.dataUrl) {
            if (!reusableImgRef.current) {
              reusableImgRef.current = new Image();
            }
            const img = reusableImgRef.current;
            img.onload = () => {
              ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
            };
            img.src = msg.dataUrl;
            setHasSignal(true);
          }
        } else if (msg.type === 'control') {
          if (msg.action === 'stop') {
            stoppedRef.current = true;
            setExplicitStopped(true);
            setHasSignal(false);
            const canvas = canvasRef.current;
            const ctx = canvas?.getContext('2d', {
              alpha: false,
              desynchronized: true,
            });
            if (canvas && ctx) {
              ctx.fillStyle = '#000000';
              ctx.fillRect(0, 0, canvas.width, canvas.height);
            }
          } else if (msg.action === 'start' || msg.action === 'ping') {
            if (msg.action === 'start') {
              stoppedRef.current = false;
              setExplicitStopped(false);
            }
            channel.postMessage({
              type: 'control',
              action: 'pong',
            } satisfies OutputChannelMessage);
            if (msg.action === 'start') {
              channel.postMessage({
                type: 'control',
                action: 'request_frame',
              } satisfies OutputChannelMessage);
            }
          }
        }
      };
    };

    connectChannel();

    // Latido constante + autorrecuperación automática si pasa >1.2s sin señal
    const heartbeatTimer = window.setInterval(() => {
      const ch = channelRef.current;
      if (!ch) {
        connectChannel();
        return;
      }
      try {
        ch.postMessage({
          type: 'control',
          action: 'pong',
        } satisfies OutputChannelMessage);

        if (!stoppedRef.current && Date.now() - lastFrameAtRef.current > 1200) {
          ch.postMessage({
            type: 'control',
            action: 'request_frame',
          } satisfies OutputChannelMessage);
        }
      } catch {
        connectChannel();
      }
    }, 1000);

    const requestImmediateSync = () => {
      try {
        channelRef.current?.postMessage({
          type: 'control',
          action: 'request_frame',
        } satisfies OutputChannelMessage);
      } catch {
        connectChannel();
      }
    };

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && document.fullscreenElement) {
        void document.exitFullscreen();
      } else if (e.key === 'f' || e.key === 'F') {
        if (!document.fullscreenElement) {
          void document.documentElement.requestFullscreen().catch(() => {});
        }
      }
    };

    window.addEventListener('keydown', handleKey);
    window.addEventListener('focus', requestImmediateSync);
    window.addEventListener('resize', requestImmediateSync);
    document.addEventListener('visibilitychange', requestImmediateSync);

    return () => {
      window.clearInterval(heartbeatTimer);
      window.removeEventListener('keydown', handleKey);
      window.removeEventListener('focus', requestImmediateSync);
      window.removeEventListener('resize', requestImmediateSync);
      document.removeEventListener('visibilitychange', requestImmediateSync);
      try {
        channelRef.current?.close();
      } catch {
        // Ignore
      }
      channelRef.current = null;
    };
  }, []);

  const enterFullscreen = () => {
    if (!document.fullscreenElement) {
      void document.documentElement.requestFullscreen().catch(() => {});
    }
  };

  return (
    <div
      onDoubleClick={enterFullscreen}
      className={`fixed inset-0 bg-black flex items-center justify-center overflow-hidden ${
        hasSignal ? 'cursor-none' : 'cursor-default'
      }`}
    >
      <canvas
        ref={canvasRef}
        width={1920}
        height={1080}
        className="w-full h-full object-contain bg-black"
      />
      {!hasSignal && (
        <div className="absolute bottom-6 left-1/2 -translate-x-1/2 bg-[#14161C]/90 border border-[#2D323F] rounded px-4 py-2 text-xs text-[#E5E7EB] text-center select-none">
          {explicitStopped
            ? 'Salida detenida desde el estudio · Esperando reactivación'
            : 'Conectando con el estudio local... · Arrastra esta página a tu pantalla secundaria y haz doble clic (o tecla F) para pantalla completa'}
        </div>
      )}
    </div>
  );
};
