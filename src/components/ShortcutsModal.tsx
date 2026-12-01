import React, { useState } from 'react';
import { X, Keyboard, RotateCcw } from 'lucide-react';
import { ShortcutBinding } from '../types/studio';
import { DEFAULT_SHORTCUTS } from '../engine/defaultProject';

interface ShortcutsModalProps {
  open: boolean;
  onClose: () => void;
  shortcuts: ShortcutBinding[];
  onSaveShortcuts: (shortcuts: ShortcutBinding[]) => void;
}

function formatKeyLabel(key: string): string {
  if (key === ' ') return 'Espacio';
  if (key === 'Escape') return 'ESC';
  return key.toUpperCase();
}

export const ShortcutsModal: React.FC<ShortcutsModalProps> = ({
  open,
  onClose,
  shortcuts,
  onSaveShortcuts,
}) => {
  const [capturingAction, setCapturingAction] = useState<string | null>(null);

  if (!open) return null;

  const handleKeyCapture = (e: React.KeyboardEvent, action: ShortcutBinding['action']) => {
    e.preventDefault();
    e.stopPropagation();
    const updated = shortcuts.map((s) =>
      s.action === action ? { ...s, key: e.key } : s
    );
    onSaveShortcuts(updated);
    setCapturingAction(null);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
      <div className="w-full max-w-lg bg-[#181B22] border border-[#323743] rounded-md shadow-2xl overflow-hidden">
        <div className="px-4 py-3 bg-[#1E212A] border-b border-[#2D323D] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Keyboard className="w-4 h-4 text-[#F97316]" />
            <h2 className="text-sm font-bold text-white">Atajos de Teclado</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded hover:bg-[#2B303D] text-[#9CA3AF] hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-2 text-xs">
          <p className="text-[#9CA3AF] mb-2">
            Haz clic en el botón de tecla y presiona la nueva tecla que deseas asignar.
          </p>

          {shortcuts.map((item) => {
            const isCapturing = capturingAction === item.action;
            return (
              <div
                key={item.action}
                className="flex items-center justify-between gap-3 bg-[#121419] border border-[#2A2E37] rounded px-3 py-2"
              >
                <span className="text-[#E5E7EB] font-medium">{item.label}</span>
                <button
                  type="button"
                  onClick={() => setCapturingAction(item.action)}
                  onKeyDown={(e) => {
                    if (isCapturing) handleKeyCapture(e, item.action);
                  }}
                  className={`min-w-[100px] px-3 py-1 rounded font-mono-tabular text-xs font-semibold border transition-colors ${
                    isCapturing
                      ? 'bg-[#EA580C] border-[#F97316] text-white'
                      : 'bg-[#1F232C] border-[#343B48] text-[#F3F4F6] hover:bg-[#2A2F3B]'
                  }`}
                >
                  {isCapturing ? 'Pulsa tecla...' : formatKeyLabel(item.key)}
                </button>
              </div>
            );
          })}
        </div>

        <div className="px-4 py-3 bg-[#1E212A] border-t border-[#2D323D] flex items-center justify-between">
          <button
            type="button"
            onClick={() => onSaveShortcuts(DEFAULT_SHORTCUTS)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#262B35] hover:bg-[#313744] text-xs text-[#D1D5DB]"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Restaurar valores por defecto</span>
          </button>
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
