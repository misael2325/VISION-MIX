import React, { useEffect, useState } from 'react';
import {
  X,
  Monitor,
  RefreshCw,
  ExternalLink,
  Maximize2,
  MonitorOff,
  AlertTriangle,
  CheckCircle2,
} from 'lucide-react';
import { OutputContentMode, OutputScreenInfo } from '../types/studio';
import { parseResolutionString, RESOLUTION_PRESETS } from '../engine/resolutions';
import { hasExtendedDesktop } from '../engine/screenManager';

interface ScreenOutputModalProps {
  open: boolean;
  onClose: () => void;
  screens: OutputScreenInfo[];
  permissionState: 'granted' | 'prompt' | 'unsupported' | 'denied';
  selectedScreenId: string | null;
  onSelectScreen: (id: string) => void;
  onRefreshScreens: (requestPermission: boolean) => void;
  projectResolution: { width: number; height: number };
  onChangeProjectResolution: (res: { width: number; height: number }) => void;
  outputResolution: string;
  onChangeOutputResolution: (res: string) => void;
  outputContentMode: OutputContentMode;
  onChangeOutputContentMode: (mode: OutputContentMode) => void;
  outputActive: boolean;
  onActivateOutput: () => void;
  onStopOutput: () => void;
  disconnectAlert: string | null;
}

const CATEGORIES = ['8K / 6K / 5K', '4K / 2K', 'HD / SD', 'Vertical / Especial'] as const;

export const ScreenOutputModal: React.FC<ScreenOutputModalProps> = ({
  open,
  onClose,
  screens,
  permissionState,
  selectedScreenId,
  onSelectScreen,
  onRefreshScreens,
  projectResolution,
  onChangeProjectResolution,
  outputResolution,
  onChangeOutputResolution,
  outputContentMode,
  onChangeOutputContentMode,
  outputActive,
  onActivateOutput,
  onStopOutput,
  disconnectAlert,
}) => {
  const parsedCurrent = parseResolutionString(outputResolution, projectResolution);
  const [customOutW, setCustomOutW] = useState(parsedCurrent.width);
  const [customOutH, setCustomOutH] = useState(parsedCurrent.height);

  useEffect(() => {
    if (open) {
      onRefreshScreens(false);
    }
  }, [open, onRefreshScreens]);

  if (!open) return null;

  const isExtended = hasExtendedDesktop();
  const projectorUrl = `${window.location.origin}${window.location.pathname}?output=projector`;
  const isPresetOrSpecial =
    outputResolution === 'project' ||
    outputResolution === 'native' ||
    RESOLUTION_PRESETS.some((p) => p.id === outputResolution);

  const projectResKey = `${projectResolution.width}x${projectResolution.height}`;
  const isProjectPreset = RESOLUTION_PRESETS.some((p) => p.id === projectResKey);

  return (
    <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
      <div className="w-full max-w-3xl bg-[#181B22] border border-[#323743] rounded-md shadow-2xl flex flex-col max-h-[90vh] overflow-hidden">
        {/* Header */}
        <div className="px-4 py-3 bg-[#1E212A] border-b border-[#2D323D] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Monitor className="w-4 h-4 text-[#22C55E]" />
            <div>
              <h2 className="text-sm font-bold text-white">
                Sistema de Pantallas Secundarias y Resoluciones (hasta 8K)
              </h2>
              <p className="text-xs text-[#9CA3AF]">
                Detección automática de monitores/televisores conectados y configuración de salida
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
          {disconnectAlert && (
            <div className="px-3 py-2.5 rounded bg-[#DC2626]/20 border border-[#EF4444]/60 text-[#FCA5A5] flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{disconnectAlert}</span>
            </div>
          )}

          {/* Monitor Detection */}
          <div className="bg-[#121419] border border-[#2A2E37] rounded p-3 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="font-semibold text-white">
                  Pantallas detectadas ({screens.length})
                </span>
                {permissionState === 'granted' ? (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-xs bg-[#16A34A]/15 border border-[#16A34A]/40 text-[10px] font-semibold text-[#4ADE80]">
                    <CheckCircle2 className="w-3 h-3" />
                    Detección automática activa
                  </span>
                ) : isExtended ? (
                  <span className="px-2 py-0.5 rounded-xs bg-[#EA580C]/20 border border-[#F97316]/50 text-[10px] font-semibold text-[#FDBA74]">
                    2.ª pantalla HDMI/DisplayPort detectada
                  </span>
                ) : null}
              </div>
              <button
                type="button"
                onClick={() => onRefreshScreens(true)}
                className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#232732] hover:bg-[#2E3442] text-white font-semibold border border-[#343B4A]"
              >
                <RefreshCw className="w-3.5 h-3.5 text-[#22C55E]" />
                <span>
                  {permissionState === 'granted'
                    ? 'Actualizar pantallas'
                    : 'Habilitar detección automática'}
                </span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {screens.map((scr) => {
                const selected = scr.id === selectedScreenId;
                return (
                  <button
                    key={scr.id}
                    type="button"
                    onClick={() => onSelectScreen(scr.id)}
                    className={`p-3 rounded border text-left transition-colors ${
                      selected
                        ? 'bg-[#16A34A]/15 border-[#16A34A] text-white'
                        : 'bg-[#191C23] border-[#2C313D] text-[#D1D5DB] hover:border-[#414859]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold truncate">{scr.label}</span>
                      <span
                        className={`text-[10px] font-semibold ${
                          scr.isActive ? 'text-[#22C55E]' : 'text-[#9CA3AF]'
                        }`}
                      >
                        {scr.isActive ? 'ACTIVA' : 'INACTIVA'}
                      </span>
                    </div>
                    <div className="text-[11px] font-mono-tabular text-[#9CA3AF] mt-1">
                      {scr.width}×{scr.height} ·{' '}
                      {scr.refreshRate ? `${scr.refreshRate} Hz` : `DPR ${scr.devicePixelRatio}x`}
                    </div>
                    <div className="text-[10px] text-[#7D8596] mt-0.5">
                      {scr.isPrimary
                        ? 'Monitor principal'
                        : 'Pantalla secundaria / Externa (detectada automáticamente)'}
                    </div>
                  </button>
                );
              })}
            </div>

            {permissionState !== 'granted' && (
              <div className="rounded bg-[#181D27] border border-[#2C3547] px-3 py-2 flex flex-wrap items-center justify-between gap-2">
                <p className="text-[11px] text-[#CBD5E1] flex-1 min-w-[220px]">
                  {isExtended
                    ? 'Tu equipo tiene un escritorio extendido conectado. Pulsa "Habilitar detección automática" una sola vez para listar todos los monitores y proyectores al instante.'
                    : permissionState === 'denied'
                    ? 'El permiso de gestión de pantallas fue bloqueado en el navegador. Actívalo en el icono del candado de la barra de direcciones o usa "Abrir Página de Proyección" y arrástrala a tu televisor.'
                    : 'Pulsa "Habilitar detección automática" para conceder acceso multi-monitor (el navegador recuerda este permiso automáticamente para futuras conexiones HDMI).'}
                </p>
                {permissionState !== 'denied' && (
                  <button
                    type="button"
                    onClick={() => onRefreshScreens(true)}
                    className="px-3 py-1.5 rounded bg-[#16A34A] hover:bg-[#15803D] text-white font-bold text-[11px] shrink-0"
                  >
                    Autorizar Monitores Ahora
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Master Canvas Resolution + Output Resolution */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* Project / Master Resolution */}
            <div className="bg-[#121419] border border-[#2A2E37] rounded p-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-white">Resolución del Proyecto (Lienzo)</span>
                <span className="font-mono-tabular text-[11px] text-[#F97316]">
                  {projectResolution.width}×{projectResolution.height}
                </span>
              </div>
              <select
                value={isProjectPreset ? projectResKey : 'custom'}
                onChange={(e) => {
                  if (e.target.value !== 'custom') {
                    onChangeProjectResolution(parseResolutionString(e.target.value));
                  }
                }}
                className="w-full px-2.5 py-1.5 bg-[#111317] border border-[#2F3542] rounded text-white font-mono-tabular"
              >
                {CATEGORIES.map((cat) => (
                  <optgroup key={cat} label={cat}>
                    {RESOLUTION_PRESETS.filter((p) => p.category === cat).map((preset) => (
                      <option key={preset.id} value={preset.id}>
                        {preset.label}
                      </option>
                    ))}
                  </optgroup>
                ))}
                {!isProjectPreset && (
                  <option value="custom">
                    Personalizada ({projectResolution.width}×{projectResolution.height})
                  </option>
                )}
              </select>
              <div className="grid grid-cols-2 gap-2 pt-1">
                <label className="flex flex-col gap-0.5 text-[10px] text-[#9CA3AF]">
                  Ancho (px)
                  <input
                    type="number"
                    min={320}
                    max={16384}
                    value={projectResolution.width}
                    onChange={(e) =>
                      onChangeProjectResolution({
                        width: Math.max(320, Math.min(16384, Number(e.target.value) || 1920)),
                        height: projectResolution.height,
                      })
                    }
                    className="px-2 py-1 bg-[#111317] border border-[#2F3542] rounded text-xs text-white font-mono-tabular"
                  />
                </label>
                <label className="flex flex-col gap-0.5 text-[10px] text-[#9CA3AF]">
                  Alto (px)
                  <input
                    type="number"
                    min={240}
                    max={16384}
                    value={projectResolution.height}
                    onChange={(e) =>
                      onChangeProjectResolution({
                        width: projectResolution.width,
                        height: Math.max(240, Math.min(16384, Number(e.target.value) || 1080)),
                      })
                    }
                    className="px-2 py-1 bg-[#111317] border border-[#2F3542] rounded text-xs text-white font-mono-tabular"
                  />
                </label>
              </div>
            </div>

            {/* Output Screen Resolution */}
            <div className="bg-[#121419] border border-[#2A2E37] rounded p-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-white">Resolución de Salida / Proyección</span>
                <span className="font-mono-tabular text-[11px] text-[#22C55E]">
                  {outputResolution === 'project'
                    ? `${projectResolution.width}×${projectResolution.height}`
                    : outputResolution === 'native'
                    ? 'Nativa'
                    : outputResolution}
                </span>
              </div>
              <select
                value={isPresetOrSpecial ? outputResolution : 'custom'}
                onChange={(e) => {
                  const val = e.target.value;
                  if (val === 'custom') {
                    onChangeOutputResolution(`${customOutW}x${customOutH}`);
                  } else {
                    onChangeOutputResolution(val);
                    const p = parseResolutionString(val, projectResolution);
                    setCustomOutW(p.width);
                    setCustomOutH(p.height);
                  }
                }}
                className="w-full px-2.5 py-1.5 bg-[#111317] border border-[#2F3542] rounded text-white font-mono-tabular"
              >
                <option value="project">Igual al proyecto ({projectResolution.width}×{projectResolution.height})</option>
                <option value="native">Nativa del monitor seleccionado</option>
                {CATEGORIES.map((cat) => (
                  <optgroup key={cat} label={cat}>
                    {RESOLUTION_PRESETS.filter((p) => p.category === cat).map((preset) => (
                      <option key={preset.id} value={preset.id}>
                        {preset.label}
                      </option>
                    ))}
                  </optgroup>
                ))}
                <option value="custom">Personalizada ({customOutW}×{customOutH})</option>
              </select>

              <div className="grid grid-cols-2 gap-2 pt-1">
                <label className="flex flex-col gap-0.5 text-[10px] text-[#9CA3AF]">
                  Salida Ancho (px)
                  <input
                    type="number"
                    min={320}
                    max={16384}
                    value={customOutW}
                    onChange={(e) => {
                      const w = Math.max(320, Math.min(16384, Number(e.target.value) || 1920));
                      setCustomOutW(w);
                      onChangeOutputResolution(`${w}x${customOutH}`);
                    }}
                    className="px-2 py-1 bg-[#111317] border border-[#2F3542] rounded text-xs text-white font-mono-tabular"
                  />
                </label>
                <label className="flex flex-col gap-0.5 text-[10px] text-[#9CA3AF]">
                  Salida Alto (px)
                  <input
                    type="number"
                    min={240}
                    max={16384}
                    value={customOutH}
                    onChange={(e) => {
                      const h = Math.max(240, Math.min(16384, Number(e.target.value) || 1080));
                      setCustomOutH(h);
                      onChangeOutputResolution(`${customOutW}x${h}`);
                    }}
                    className="px-2 py-1 bg-[#111317] border border-[#2F3542] rounded text-xs text-white font-mono-tabular"
                  />
                </label>
              </div>
            </div>
          </div>

          {/* Señal enviada a salida */}
          <div className="bg-[#121419] border border-[#2A2E37] rounded p-3 space-y-1.5">
            <span className="font-semibold text-white block">Señal enviada a salida</span>
            <div className="grid grid-cols-4 gap-1.5">
              {(
                [
                  { id: 'PROGRAM', label: 'PROGRAMA' },
                  { id: 'PREVIEW', label: 'VISTA PREVIA' },
                  { id: 'MULTIVIEW', label: 'MULTIVISTA' },
                  { id: 'BLACK', label: 'NEGRO' },
                ] as const
              ).map((mode) => (
                <button
                  key={mode.id}
                  type="button"
                  onClick={() => onChangeOutputContentMode(mode.id)}
                  className={`py-1.5 px-2 rounded text-[11px] font-bold border transition-colors ${
                    outputContentMode === mode.id
                      ? mode.id === 'PROGRAM'
                        ? 'bg-[#16A34A] border-[#22C55E] text-white'
                        : mode.id === 'PREVIEW'
                        ? 'bg-[#EA580C] border-[#F97316] text-white'
                        : 'bg-[#2563EB] border-[#3B82F6] text-white'
                      : 'bg-[#1B1E26] border-[#2D323E] text-[#CBD5E1] hover:bg-[#232732]'
                  }`}
                >
                  {mode.label}
                </button>
              ))}
            </div>
          </div>

          {/* Página independiente para proyector / TV */}
          <div className="bg-[#121419] border border-[#2A2E37] rounded p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="font-semibold text-white">
                Página independiente para proyector / TV (hasta 8K)
              </div>
              <div className="text-[11px] text-[#9CA3AF]">
                Abre la salida limpia sin controles en otra página del navegador para arrastrarla libremente a tu pantalla externa y activar F11 o doble clic.
              </div>
            </div>
            <a
              href={projectorUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => {
                if (!outputActive) onActivateOutput();
              }}
              className="flex items-center gap-1.5 px-3 py-2 rounded bg-[#232732] hover:bg-[#313746] border border-[#3B4252] text-white font-semibold whitespace-nowrap shrink-0"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Abrir Página de Proyección</span>
            </a>
          </div>
        </div>

        {/* Botones inferiores */}
        <div className="px-4 py-3 bg-[#1E212A] border-t border-[#2D323D] flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 rounded bg-[#262B35] hover:bg-[#313744] text-xs font-medium text-[#E5E7EB]"
          >
            Cerrar
          </button>

          <div className="flex items-center gap-2">
            {outputActive && (
              <button
                type="button"
                onClick={onStopOutput}
                className="flex items-center gap-1.5 px-4 py-1.5 rounded bg-[#DC2626] hover:bg-[#B91C1C] text-xs font-bold text-white"
              >
                <MonitorOff className="w-3.5 h-3.5" />
                <span>DETENER SALIDA</span>
              </button>
            )}
            <a
              href={projectorUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => {
                onActivateOutput();
                onClose();
              }}
              className="flex items-center gap-1.5 px-4 py-1.5 rounded bg-[#16A34A] hover:bg-[#15803D] text-xs font-bold text-white"
            >
              <Maximize2 className="w-3.5 h-3.5" />
              <span>ACTIVAR SALIDA DE PROYECCIÓN</span>
            </a>
          </div>
        </div>
      </div>
    </div>
  );
};
