import React, { useEffect, useState } from 'react';
import { X, Cpu, HardDrive, Trash2, ShieldCheck } from 'lucide-react';
import {
  getLocalStorageInfo,
  purgeUnusedMediaBlobs,
  requestPersistentLocalStorage,
} from '../engine/mediaStorage';
import { MediaSource, StudioProject } from '../types/studio';

interface HardwareResourcesModalProps {
  open: boolean;
  onClose: () => void;
  performanceMode: StudioProject['performanceMode'];
  onChangePerformanceMode: (mode: StudioProject['performanceMode']) => void;
  sources: MediaSource[];
}

interface RealHardwareInfo {
  gpuRenderer: string;
  gpuVendor: string;
  cpuCores: number;
  deviceRamGb: number | null;
  jsHeapUsedMb: number | null;
  jsHeapLimitMb: number | null;
}

function detectLocalHardware(): RealHardwareInfo {
  let gpuRenderer = 'Aceleración WebGL2 / Canvas2D';
  let gpuVendor = 'Hardware Local';

  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (gl) {
      const dbg = gl.getExtension('WEBGL_debug_renderer_info');
      if (dbg) {
        gpuVendor = String(gl.getParameter(dbg.UNMASKED_VENDOR_WEBGL) || gpuVendor);
        gpuRenderer = String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || gpuRenderer);
      } else {
        gpuRenderer = String(gl.getParameter(gl.RENDERER) || gpuRenderer);
      }
    }
  } catch {
    // Ignore WebGL query failures
  }

  const nav = navigator as Navigator & { deviceMemory?: number };
  const perf = performance as Performance & {
    memory?: { usedJSHeapSize: number; jsHeapSizeLimit: number };
  };

  return {
    gpuRenderer,
    gpuVendor,
    cpuCores: navigator.hardwareConcurrency || 4,
    deviceRamGb: typeof nav.deviceMemory === 'number' ? nav.deviceMemory : null,
    jsHeapUsedMb: perf.memory ? Math.round(perf.memory.usedJSHeapSize / (1024 * 1024)) : null,
    jsHeapLimitMb: perf.memory ? Math.round(perf.memory.jsHeapSizeLimit / (1024 * 1024)) : null,
  };
}

function formatBytes(bytes: number): string {
  if (bytes <= 0) return '0 MB';
  const mb = bytes / (1024 * 1024);
  if (mb >= 1024) return `${(mb / 1024).toFixed(2)} GB`;
  return `${mb.toFixed(1)} MB`;
}

export const HardwareResourcesModal: React.FC<HardwareResourcesModalProps> = ({
  open,
  onClose,
  performanceMode,
  onChangePerformanceMode,
  sources,
}) => {
  const [hw, setHw] = useState<RealHardwareInfo | null>(null);
  const [storage, setStorage] = useState<{
    usedBytes: number;
    quotaBytes: number;
    persisted: boolean;
  }>({ usedBytes: 0, quotaBytes: 0, persisted: false });
  const [purgeMsg, setPurgeMsg] = useState<string | null>(null);

  const refreshStats = async () => {
    setHw(detectLocalHardware());
    const st = await getLocalStorageInfo();
    setStorage(st);
  };

  useEffect(() => {
    if (open) {
      setPurgeMsg(null);
      void refreshStats();
    }
  }, [open]);

  if (!open) return null;

  const handlePersistStorage = async () => {
    const granted = await requestPersistentLocalStorage();
    await refreshStats();
    setPurgeMsg(
      granted
        ? 'Almacenamiento local persistente activado para tus videos y proyectos.'
        : 'El navegador administra la persistencia automáticamente o requiere permisos de escritorio.'
    );
  };

  const handlePurgeUnused = async () => {
    const activeKeys = new Set<string>();
    for (const s of sources) {
      if (s.blobKey) activeKeys.add(s.blobKey);
      s.presentationConfig?.slides.forEach((sl) => {
        if (sl.blobKey) activeKeys.add(sl.blobKey);
      });
      s.playlistConfig?.items.forEach((it) => {
        if (it.blobKey) activeKeys.add(it.blobKey);
      });
    }
    const removed = await purgeUnusedMediaBlobs(activeKeys);
    await refreshStats();
    setPurgeMsg(
      removed > 0
        ? `Se liberaron ${removed} archivo(s) sin uso del almacenamiento local.`
        : 'El almacenamiento local ya está limpio; no hay archivos huérfanos.'
    );
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
      <div className="w-full max-w-2xl bg-[#181B22] border border-[#323743] rounded-md shadow-2xl flex flex-col max-h-[88vh] overflow-hidden">
        <div className="px-4 py-3 bg-[#1E212A] border-b border-[#2D323D] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Cpu className="w-4 h-4 text-[#22C55E]" />
            <div>
              <h2 className="text-sm font-bold text-white">
                Recursos Locales de la PC (GPU, RAM y Disco)
              </h2>
              <p className="text-xs text-[#9CA3AF]">
                Motor 100% local utilizando aceleración gráfica, memoria y almacenamiento de tu equipo
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded hover:bg-[#2B303D] text-[#9CA3AF] hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4 text-xs">
          {/* Detected Real PC Hardware */}
          {hw && (
            <div className="bg-[#121419] border border-[#2A2E37] rounded p-3 space-y-2">
              <div className="font-semibold text-white">Hardware Detectado en tu Equipo</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="bg-[#191C23] border border-[#2A2E37] rounded p-2.5">
                  <div className="text-[10px] text-[#8B93A3]">Tarjeta Gráfica (GPU)</div>
                  <div className="text-xs font-semibold text-white mt-0.5 break-words">
                    {hw.gpuRenderer}
                  </div>
                  <div className="text-[10px] text-[#9CA3AF] mt-0.5">{hw.gpuVendor}</div>
                </div>

                <div className="bg-[#191C23] border border-[#2A2E37] rounded p-2.5">
                  <div className="text-[10px] text-[#8B93A3]">Procesador y Memoria RAM</div>
                  <div className="text-xs font-semibold text-white mt-0.5 font-mono-tabular">
                    {hw.cpuCores} hilos CPU
                    {hw.deviceRamGb ? ` · ≥ ${hw.deviceRamGb} GB RAM` : ''}
                  </div>
                  {hw.jsHeapUsedMb !== null && (
                    <div className="text-[10px] text-[#9CA3AF] font-mono-tabular mt-0.5">
                      Heap motor: {hw.jsHeapUsedMb} MB / {hw.jsHeapLimitMb} MB máx.
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Performance / GPU Profile */}
          <div className="bg-[#121419] border border-[#2A2E37] rounded p-3 space-y-2">
            <div className="font-semibold text-white">Modo de Aceleración y Uso de Recursos</div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {(
                [
                  {
                    id: 'gpu_max',
                    title: 'GPU Máxima (60fps)',
                    desc: 'Prioriza composición GPU desincronizada de baja latencia para 4K/8K.',
                  },
                  {
                    id: 'balanced',
                    title: 'Equilibrado',
                    desc: 'Balance entre fluidez de monitoreo y carga de CPU/GPU.',
                  },
                  {
                    id: 'low_ram',
                    title: 'Ahorro de RAM',
                    desc: 'Reduce resolución interna de miniaturas y vistas previas.',
                  },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onChangePerformanceMode(m.id)}
                  className={`p-2.5 rounded border text-left transition-colors ${
                    performanceMode === m.id
                      ? 'bg-[#16A34A]/15 border-[#16A34A] text-white'
                      : 'bg-[#191C23] border-[#2B303B] text-[#D1D5DB] hover:border-[#3F4656]'
                  }`}
                >
                  <div className="font-semibold">{m.title}</div>
                  <div className="text-[10px] text-[#9CA3AF] mt-1">{m.desc}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Local PC Disk Storage (IndexedDB) */}
          <div className="bg-[#121419] border border-[#2A2E37] rounded p-3 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 font-semibold text-white">
                <HardDrive className="w-4 h-4 text-[#F97316]" />
                <span>Almacenamiento Local de Archivos (PC)</span>
              </div>
              <span className="font-mono-tabular text-[11px] text-[#9CA3AF]">
                Usado: {formatBytes(storage.usedBytes)} / Cuota: {formatBytes(storage.quotaBytes)}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void handlePersistStorage()}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#232732] hover:bg-[#2F3544] border border-[#353C4B] text-white"
              >
                <ShieldCheck className="w-3.5 h-3.5 text-[#22C55E]" />
                <span>
                  {storage.persisted
                    ? 'Almacenamiento Persistente Activo'
                    : 'Solicitar Persistencia en Disco Local'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => void handlePurgeUnused()}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#232732] hover:bg-[#DC2626] border border-[#353C4B] text-[#E5E7EB] hover:text-white transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Limpiar archivos en desuso de disco/RAM</span>
              </button>
            </div>

            {purgeMsg && (
              <div className="px-2.5 py-1.5 rounded bg-[#1E232D] border border-[#343B4A] text-[#E2E8F0]">
                {purgeMsg}
              </div>
            )}
          </div>
        </div>

        <div className="px-4 py-3 bg-[#1E212A] border-t border-[#2D323D] flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded bg-[#EA580C] hover:bg-[#DC2626] text-xs font-semibold text-white"
          >
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
};
