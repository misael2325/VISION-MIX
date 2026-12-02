import React, { useRef, useState } from 'react';
import {
  Monitor,
  MonitorOff,
  FolderOpen,
  Save,
  FilePlus2,
  Download,
  Keyboard,
  LayoutGrid,
  Sliders,
  BookOpen,
  ChevronDown,
  Cpu,
  ExternalLink,
  Radio,
  Video,
} from 'lucide-react';
import { OutputContentMode, OutputScreenInfo } from '../types/studio';

interface TopToolbarProps {
  projectName: string;
  onRenameProject: (name: string) => void;
  onNewProject: () => void;
  onSaveProject: () => void;
  onExportProject: () => void;
  onImportProject: (file: File) => void;
  viewMode: 'studio' | 'multiview';
  onChangeViewMode: (mode: 'studio' | 'multiview') => void;
  outputActive: boolean;
  projectorConnected: boolean;
  hasElectronBridge: boolean;
  onActivateOutput: () => void;
  onStopOutput: () => void;
  onOpenScreenModal: () => void;
  onOpenShortcutsModal: () => void;
  onOpenGuideModal: () => void;
  onOpenHardwareModal: () => void;
  onOpenStreamModal: () => void;
  onOpenCameraBroadcastModal: () => void;
  streamDestinationsCount?: number;
  isLiveStreaming?: boolean;
  cameraOutputsCount?: number;
  selectedScreen: OutputScreenInfo | undefined;
  screensCount: number;
  outputContentMode: OutputContentMode;
  projectResolution: { width: number; height: number };
  outputResolution: string;
  lastSavedAt: string | null;
}

const MODE_LABELS_ES: Record<OutputContentMode, string> = {
  PROGRAM: 'PROGRAMA',
  PREVIEW: 'VISTA PREVIA',
  MULTIVIEW: 'MULTIVISTA',
  BLACK: 'NEGRO',
};

export const TopToolbar: React.FC<TopToolbarProps> = ({
  projectName,
  onRenameProject,
  onNewProject,
  onSaveProject,
  onExportProject,
  onImportProject,
  viewMode,
  onChangeViewMode,
  outputActive,
  projectorConnected,
  hasElectronBridge,
  onActivateOutput,
  onStopOutput,
  onOpenScreenModal,
  onOpenShortcutsModal,
  onOpenGuideModal,
  onOpenHardwareModal,
  onOpenStreamModal,
  onOpenCameraBroadcastModal,
  streamDestinationsCount = 0,
  isLiveStreaming = false,
  cameraOutputsCount = 0,
  selectedScreen,
  screensCount,
  outputContentMode,
  projectResolution,
  outputResolution,
  lastSavedAt,
}) => {
  const [projectMenuOpen, setProjectMenuOpen] = useState(false);
  const [editingName, setEditingName] = useState(false);
  const [draftName, setDraftName] = useState(projectName);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const projectorUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname}?output=projector`
      : '?output=projector';

  const commitName = () => {
    setEditingName(false);
    const trimmed = draftName.trim();
    if (trimmed) onRenameProject(trimmed);
    else setDraftName(projectName);
  };

  return (
    <header className="h-10 bg-[#181B22] border-b border-[#2A2F3A] px-2.5 flex items-center justify-between gap-3 select-none shrink-0 z-30">
      {/* Izquierda: Marca de estudio y menú Archivo estilo OBS/vMix */}
      <div className="flex items-center gap-2 min-w-0">
        <div className="flex items-center gap-1.5 shrink-0">
          <div className="w-5 h-5 rounded-xs bg-[#242934] border border-[#3B4252] flex items-center justify-center">
            <div className="w-2.5 h-2.5 rounded-xs bg-gradient-to-br from-[#F97316] to-[#16A34A]" />
          </div>
          <span className="text-xs font-extrabold tracking-wide text-[#F3F4F6] whitespace-nowrap shrink-0">
            VISION MIX ESTUDIO
          </span>
        </div>

        <div className="h-4 w-px bg-[#2D323E] shrink-0" />

        <div className="relative shrink-0">
          <button
            type="button"
            onClick={() => setProjectMenuOpen((v) => !v)}
            className="flex items-center gap-1 px-2 py-1 rounded-xs bg-[#21252F] hover:bg-[#2B303D] border border-[#323846] text-[11px] font-medium text-[#E5E7EB] transition-colors whitespace-nowrap"
          >
            <FolderOpen className="w-3 h-3 text-[#9CA3AF]" />
            <span>Archivo</span>
            <ChevronDown className="w-3 h-3 text-[#9CA3AF]" />
          </button>

          {projectMenuOpen && (
            <>
              <div
                className="fixed inset-0 z-40"
                onClick={() => setProjectMenuOpen(false)}
              />
              <div className="absolute left-0 mt-1 w-60 bg-[#1C1F26] border border-[#323743] rounded-xs shadow-xl py-1 z-50">
                <button
                  type="button"
                  onClick={() => {
                    setProjectMenuOpen(false);
                    onNewProject();
                  }}
                  className="w-full px-3 py-1.5 text-left text-xs text-[#E5E7EB] hover:bg-[#272B34] flex items-center gap-2"
                >
                  <FilePlus2 className="w-3.5 h-3.5 text-[#9CA3AF]" />
                  <span>Nuevo proyecto limpio</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setProjectMenuOpen(false);
                    fileInputRef.current?.click();
                  }}
                  className="w-full px-3 py-1.5 text-left text-xs text-[#E5E7EB] hover:bg-[#272B34] flex items-center gap-2"
                >
                  <FolderOpen className="w-3.5 h-3.5 text-[#9CA3AF]" />
                  <span>Abrir proyecto (.vmsproj.json)</span>
                </button>
                <div className="my-1 border-t border-[#2A2E37]" />
                <button
                  type="button"
                  onClick={() => {
                    setProjectMenuOpen(false);
                    onSaveProject();
                  }}
                  className="w-full px-3 py-1.5 text-left text-xs text-[#E5E7EB] hover:bg-[#272B34] flex items-center gap-2"
                >
                  <Save className="w-3.5 h-3.5 text-[#9CA3AF]" />
                  <span>Guardar proyecto localmente</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setProjectMenuOpen(false);
                    onExportProject();
                  }}
                  className="w-full px-3 py-1.5 text-left text-xs text-[#E5E7EB] hover:bg-[#272B34] flex items-center gap-2"
                >
                  <Download className="w-3.5 h-3.5 text-[#9CA3AF]" />
                  <span>Exportar archivo de proyecto...</span>
                </button>
              </div>
            </>
          )}
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,.vmsproj.json"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) onImportProject(file);
              e.target.value = '';
            }}
          />
        </div>

        {editingName ? (
          <input
            type="text"
            value={draftName}
            autoFocus
            onChange={(e) => setDraftName(e.target.value)}
            onBlur={commitName}
            onKeyDown={(e) => {
              if (e.key === 'Enter') commitName();
              if (e.key === 'Escape') {
                setDraftName(projectName);
                setEditingName(false);
              }
            }}
            className="px-2 py-0.5 text-[11px] bg-[#101217] border border-[#F97316] rounded-xs text-white outline-none w-36"
          />
        ) : (
          <button
            type="button"
            title="Haz clic para renombrar el proyecto"
            onClick={() => {
              setDraftName(projectName);
              setEditingName(true);
            }}
            className="text-[11px] text-[#CBD5E1] hover:text-white truncate max-w-[140px] px-1.5 py-0.5 rounded-xs hover:bg-[#242833]"
          >
            {projectName}
          </button>
        )}

        {lastSavedAt && (
          <span className="hidden 2xl:inline text-[10px] text-[#7D8596] font-mono-tabular whitespace-nowrap">
            · {lastSavedAt}
          </span>
        )}
      </div>

      {/* Centro: Selector Estudio (vMix/OBS) | Multivista */}
      <div className="flex items-center gap-0.5 bg-[#101217] p-0.5 rounded-xs border border-[#2B303C] shrink-0">
        <button
          type="button"
          onClick={() => onChangeViewMode('studio')}
          className={`flex items-center gap-1.5 px-2.5 py-1 rounded-xs text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
            viewMode === 'studio'
              ? 'bg-[#2A303D] text-white'
              : 'text-[#9CA3AF] hover:text-white'
          }`}
        >
          <Sliders className="w-3 h-3" />
          <span>Estudio</span>
        </button>
        <button
          type="button"
          onClick={() => onChangeViewMode('multiview')}
          className={`flex items-center gap-1.5 px-2.5 py-1 rounded-xs text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
            viewMode === 'multiview'
              ? 'bg-[#2A303D] text-white'
              : 'text-[#9CA3AF] hover:text-white'
          }`}
        >
          <LayoutGrid className="w-3 h-3" />
          <span>Multivista / Ponchador</span>
        </button>
      </div>

      {/* Derecha: Configuración técnica y Salida Externa */}
      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={onOpenShortcutsModal}
          className="hidden sm:flex items-center gap-1 px-2 py-1 rounded-xs bg-[#21252F] hover:bg-[#2B303D] border border-[#323846] text-[11px] font-medium text-[#D1D5DB] whitespace-nowrap"
          title="Atajos de teclado"
        >
          <Keyboard className="w-3 h-3 text-[#9CA3AF]" />
          <span>Atajos</span>
        </button>

        <button
          type="button"
          onClick={onOpenHardwareModal}
          className="hidden md:flex items-center gap-1 px-2 py-1 rounded-xs bg-[#21252F] hover:bg-[#2B303D] border border-[#323846] text-[11px] font-medium text-[#D1D5DB] whitespace-nowrap"
          title="Recursos locales (GPU, RAM y Almacenamiento)"
        >
          <Cpu className="w-3 h-3 text-[#22C55E]" />
          <span>Recursos PC</span>
        </button>

        <button
          type="button"
          onClick={onOpenStreamModal}
          className={`hidden sm:flex items-center gap-1 px-2 py-1 rounded-xs border text-[11px] font-medium whitespace-nowrap ${
            isLiveStreaming
              ? 'bg-[#DC2626] hover:bg-[#B91C1C] border-[#EF4444] text-white font-bold'
              : 'bg-[#21252F] hover:bg-[#2B303D] border-[#323846] text-[#D1D5DB]'
          }`}
          title="Configurar transmisión en vivo (Google/YouTube, Facebook, Twitch, Multiplataforma)"
        >
          <Radio className={`w-3 h-3 ${isLiveStreaming ? 'text-white animate-pulse' : 'text-[#F97316]'}`} />
          <span>{isLiveStreaming ? 'EN VIVO' : 'Transmisión'}</span>
          {streamDestinationsCount > 0 && !isLiveStreaming && (
            <span className="text-[10px] font-mono-tabular font-bold text-[#4ADE80]">
              ({streamDestinationsCount})
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={onOpenCameraBroadcastModal}
          className="hidden sm:flex items-center gap-1 px-2 py-1 rounded-xs bg-[#21252F] hover:bg-[#2B303D] border border-[#323846] text-[11px] font-medium text-[#D1D5DB] whitespace-nowrap"
          title="Transmitir cámara o salida por SRT, NDI, VDO.Ninja / OBS.Ninja o Link WebRTC"
        >
          <Video className="w-3 h-3 text-[#22C55E]" />
          <span>Salidas IP / SRT</span>
          {cameraOutputsCount > 0 && (
            <span className="text-[10px] font-mono-tabular font-bold text-[#4ADE80]">
              ({cameraOutputsCount})
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={onOpenGuideModal}
          className="hidden xl:flex items-center gap-1 px-2 py-1 rounded-xs bg-[#21252F] hover:bg-[#2B303D] border border-[#323846] text-[11px] font-medium text-[#D1D5DB] whitespace-nowrap"
          title="Guía de escritorio para Windows"
        >
          <BookOpen className="w-3 h-3 text-[#9CA3AF]" />
          <span>Windows</span>
        </button>

        <button
          type="button"
          onClick={onOpenScreenModal}
          className="flex items-center gap-1.5 px-2 py-1 rounded-xs bg-[#21252F] hover:bg-[#2B303D] border border-[#323846] text-[11px] text-[#E5E7EB] whitespace-nowrap"
          title="Configurar pantalla secundaria y resolución hasta 8K"
        >
          <Monitor className="w-3 h-3 text-[#9CA3AF]" />
          <span className="max-w-[95px] truncate">
            {selectedScreen ? selectedScreen.label : `Pantallas (${screensCount})`}
          </span>
          <span className="font-mono-tabular text-[#F97316]">
            {outputResolution === 'project'
              ? `${projectResolution.width}×${projectResolution.height}`
              : outputResolution === 'native'
              ? 'Nativa'
              : outputResolution}
          </span>
          <span className="text-[#9CA3AF] hidden lg:inline">
            · {MODE_LABELS_ES[outputContentMode]}
          </span>
        </button>

        {outputActive ? (
          <div className="flex items-center gap-1 shrink-0">
            {!hasElectronBridge && (
              <a
                href={projectorUrl}
                target="_blank"
                rel="noopener noreferrer"
                title={
                  projectorConnected
                    ? 'Página de proyección conectada'
                    : 'Abrir página de proyección para moverla a otra pantalla'
                }
                className={`flex items-center gap-1 px-2 py-1 rounded-xs text-[11px] font-bold border whitespace-nowrap ${
                  projectorConnected
                    ? 'bg-[#16A34A]/20 border-[#22C55E] text-[#4ADE80]'
                    : 'bg-[#EA580C]/20 border-[#F97316] text-[#FDBA74]'
                }`}
              >
                <ExternalLink className="w-3 h-3" />
                <span>{projectorConnected ? 'Página Activa' : 'Abrir Página'}</span>
              </a>
            )}
            <button
              type="button"
              onClick={onStopOutput}
              className="flex items-center gap-1 px-2.5 py-1 rounded-xs text-[11px] font-bold bg-[#DC2626] hover:bg-[#B91C1C] text-white border border-[#EF4444] whitespace-nowrap"
            >
              <MonitorOff className="w-3 h-3" />
              <span>DETENER SALIDA</span>
            </button>
          </div>
        ) : hasElectronBridge ? (
          <button
            type="button"
            onClick={onActivateOutput}
            className="flex items-center gap-1 px-2.5 py-1 rounded-xs text-[11px] font-bold bg-[#16A34A] hover:bg-[#15803D] text-white border border-[#22C55E]/60 whitespace-nowrap"
          >
            <Monitor className="w-3 h-3" />
            <span>EXTERNA / PROYECTAR</span>
          </button>
        ) : (
          <a
            href={projectorUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={onActivateOutput}
            className="flex items-center gap-1 px-2.5 py-1 rounded-xs text-[11px] font-bold bg-[#16A34A] hover:bg-[#15803D] text-white border border-[#22C55E]/60 whitespace-nowrap"
          >
            <Monitor className="w-3 h-3" />
            <span>EXTERNA / PROYECTAR</span>
          </a>
        )}
      </div>
    </header>
  );
};
