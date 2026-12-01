/**
 * Reloj de fotogramas en segundo plano mediante Web Worker.
 * Evita que el navegador suspenda o reduzca a 1fps el compositor cuando
 * la pestaña del estudio queda en segundo plano al abrir/mover la página de proyección.
 */
export function startBackgroundFrameClock(
  fps: number,
  onTick: () => void
): () => void {
  const intervalMs = Math.max(16, Math.round(1000 / Math.max(1, fps)));

  if (typeof Worker !== 'undefined' && typeof Blob !== 'undefined') {
    try {
      const workerCode = `
        let timerId = null;
        self.onmessage = function(e) {
          if (e.data && e.data.type === 'start') {
            if (timerId !== null) clearInterval(timerId);
            timerId = setInterval(function() {
              self.postMessage('tick');
            }, e.data.intervalMs || 33);
          } else if (e.data && e.data.type === 'stop') {
            if (timerId !== null) clearInterval(timerId);
            timerId = null;
          }
        };
      `;
      const blob = new Blob([workerCode], { type: 'application/javascript' });
      const blobUrl = URL.createObjectURL(blob);
      const worker = new Worker(blobUrl);

      worker.onmessage = () => {
        onTick();
      };
      worker.postMessage({ type: 'start', intervalMs });

      return () => {
        try {
          worker.postMessage({ type: 'stop' });
          worker.terminate();
        } catch {
          // Ignore cleanup errors
        }
        URL.revokeObjectURL(blobUrl);
      };
    } catch {
      // Fallback below if Worker creation is blocked
    }
  }

  const fallbackId = window.setInterval(onTick, intervalMs);
  return () => window.clearInterval(fallbackId);
}
