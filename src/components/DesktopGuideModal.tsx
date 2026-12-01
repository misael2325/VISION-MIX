import React from 'react';
import { X, Monitor, Cpu, HardDrive } from 'lucide-react';

interface DesktopGuideModalProps {
  open: boolean;
  onClose: () => void;
}

export const DesktopGuideModal: React.FC<DesktopGuideModalProps> = ({ open, onClose }) => {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
      <div className="w-full max-w-2xl bg-[#181B22] border border-[#323743] rounded-md shadow-2xl flex flex-col max-h-[86vh] overflow-hidden">
        <div className="px-4 py-3 bg-[#1E212A] border-b border-[#2D323D] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Cpu className="w-4 h-4 text-[#22C55E]" />
            <h2 className="text-sm font-bold text-white">
              Arquitectura Desktop Windows & Instalador (.exe)
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded hover:bg-[#2B303D] text-[#9CA3AF] hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs text-[#D1D5DB] leading-relaxed">
          <div className="bg-[#121419] border border-[#2A2E37] rounded p-3.5 space-y-1.5">
            <div className="flex items-center gap-2 font-semibold text-white">
              <Monitor className="w-4 h-4 text-[#F97316]" />
              <span>Motor Multimedia Local y Salida a Pantalla Secundaria</span>
            </div>
            <p className="text-[#9CA3AF]">
              VISION MIX STUDIO separa la interfaz de control, el compositor Canvas2D acelerado por GPU a 60fps, el motor de audio Web Audio API (Gain, Pan, VU estéreo, enrutamiento de dispositivo) y el sistema de proyección a pantalla secundaria mediante Multi-Screen API, BroadcastChannel y ventana Electron sin bordes.
            </p>
          </div>

          <div className="bg-[#121419] border border-[#2A2E37] rounded p-3.5 space-y-2">
            <div className="flex items-center gap-2 font-semibold text-white">
              <HardDrive className="w-4 h-4 text-[#22C55E]" />
              <span>Generar Instalador para Windows (.exe) con Electron</span>
            </div>
            <p className="text-[#9CA3AF]">
              El repositorio incluye los archivos nativos <code className="text-white">electron/main.cjs</code>, <code className="text-white">electron/preload.cjs</code> y la guía completa en <code className="text-white">README.md</code> para compilar el instalador NSIS de Windows:
            </p>
            <pre className="bg-[#0B0C10] border border-[#262B35] rounded p-3 font-mono-tabular text-[11px] text-[#E2E8F0] overflow-x-auto">
{`npm install
npm install -D electron electron-builder
npm run build
npx electron-builder --win --x64`}
            </pre>
            <p className="text-[#9CA3AF]">
              Al ejecutarse como aplicación de escritorio Electron, el sistema detecta automáticamente todos los monitores mediante <code className="text-white">screen.getAllDisplays()</code> y abre la ventana de proyección sin bordes directamente en las coordenadas exactas de la pantalla secundaria seleccionada.
            </p>
          </div>
        </div>

        <div className="px-4 py-3 bg-[#1E212A] border-t border-[#2D323D] flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded bg-[#EA580C] hover:bg-[#DC2626] text-xs font-semibold text-white"
          >
            Entendido
          </button>
        </div>
      </div>
    </div>
  );
};
