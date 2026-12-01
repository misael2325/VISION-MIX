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
    <header className="h-12 bg-[#16181D] border-b border-[#2A2E37] px-3 flex items-center justify-between gap-4 select-none shrink-0 z-30">
      {/* Izquierda: Marca + Menú de Proyecto */}
      <div className="flex items-center gap-3 min-w-0">
        <div className="flex items-center gap-2 shrink-0">
          <div className="w-6 h-6 rounded bg-[#22262F] border border-[#363B47] flex items-center justify-center">
            <div className="w-3 h-3 rounded-xs bg-gradient-to-br from-[#F97316] to-[#16A34A]" />
          </div>
          <span className="text-sm font-bold tracking-wide text-[#F3F4F6] whitespace-nowrap shrink-0">
            VISION MIX ESTUDIO
          </span>
        </div>

        <div className="h-5 w-px bg-[#2A2E37] shrink-0" />

        {/* Menú desplegable de proyecto */}
        <div className="relative shrink-0">
          <button
            type="button"
            onClick={() => setProjectMenuOpen((v) => !v)}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded bg-[#1E2128] hover:bg-[#262A33] border border-[#2F3440] text-xs font-medium text-[#E5E7EB] transition-colors whitespace-nowrap shrink-0"
          >
            <FolderOpen className="w-3.5 h-3.5 text-[#9CA3AF]" />
            <span>Proyecto</span>
            <ChevronDown className="w-3 h-3 text-[#9CA3AF]" />
          </button>

          {projectMenuOpen && (
            <>
              <div
                className="fixed inset-0 z-40"
                onClick={() => setProjectMenuOpen(false)}
              />
              <div className="absolute left-0 mt-1.5 w-60 bg-[#1C1F26] border border-[#323743] rounded shadow-xl py-1 z-50">
                <button
                  type="button"
                  onClick={() => {
                    setProjectMenuOpen(false);
                    onNewProject();
                  }}
                  className="w-full px-3 py-2 text-left text-xs text-[#E5E7EB] hover:bg-[#272B34] flex items-center gap-2"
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
                  className="w-full px-3 py-2 text-left text-xs text-[#E5E7EB] hover:bg-[#272B34] flex items-center gap-2"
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
                  className="w-full px-3 py-2 text-left text-xs text-[#E5E7EB] hover:bg-[#272B34] flex items-center gap-2"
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
                  className="w-full px-3 py-2 text-left text-xs text-[#E5E7EB] hover:bg-[#272B34] flex items-center gap-2"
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

        {/* Nombre editable del proyecto */}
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
            className="px-2 py-1 text-xs bg-[#111317] border border-[#F97316] rounded text-white outline-none w-44"
          />
        ) : (
          <button
            type="button"
            title="Haz clic para renombrar el proyecto"
            onClick={() => {
              setDraftName(projectName);
              setEditingName(true);
            }}
            className="text-xs text-[#D1D5DB] hover:text-white truncate max-w-[160px] px-1.5 py-1 rounded hover:bg-[#22252D] transition-colors"
          >
            {projectName}
          </button>
        )}

        {lastSavedAt && (
          <span className="hidden 2xl:inline text-[11px] text-[#7D8596] font-mono-tabular whitespace-nowrap">
            Guardado {lastSavedAt}
          </span>
        )}
      </div>

      {/* Centro: Selector Estudio / Multivista */}
      <div className="flex items-center gap-1 bg-[#111317] p-0.5 rounded border border-[#2A2E37] shrink-0">
        <button
          type="button"
          onClick={() => onChangeViewMode('studio')}
          className={`flex items-center gap-1.5 px-3 py-1 rounded text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
            viewMode === 'studio'
              ? 'bg-[#262A34] text-white'
              : 'text-[#9CA3AF] hover:text-white'
          }`}
        >
          <Sliders className="w-3.5 h-3.5" />
          <span>Estudio</span>
        </button>
        <button
          type="button"
          onClick={() => onChangeViewMode('multiview')}
          className={`flex items-center gap-1.5 px-3 py-1 rounded text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
            viewMode === 'multiview'
              ? 'bg-[#262A34] text-white'
              : 'text-[#9CA3AF] hover:text-white'
          }`}
        >
          <LayoutGrid className="w-3.5 h-3.5" />
          <span>Multivista / Ponchador</span>
        </button>
      </div>

      {/* Derecha: Atajos, Hardware Local, Pantallas y Salida */}
      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={onOpenShortcutsModal}
          className="hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 rounded bg-[#1E2128] hover:bg-[#262A33] border border-[#2F3440] text-xs font-medium text-[#D1D5DB] transition-colors whitespace-nowrap shrink-0"
          title="Configurar atajos de teclado"
        >
          <Keyboard className="w-3.5 h-3.5 text-[#9CA3AF]" />
          <span>Atajos</span>
        </button>

        <button
          type="button"
          onClick={onOpenHardwareModal}
          className="hidden md:flex items-center gap-1.5 px-2.5 py-1.5 rounded bg-[#1E2128] hover:bg-[#262A33] border border-[#2F3440] text-xs font-medium text-[#D1D5DB] transition-colors whitespace-nowrap shrink-0"
          title="Recursos locales de la PC (GPU, RAM y Disco)"
        >
          <Cpu className="w-3.5 h-3.5 text-[#22C55E]" />
          <span>Recursos PC</span>
        </button>

        <button
          type="button"
          onClick={onOpenGuideModal}
          className="hidden xl:flex items-center gap-1.5 px-2.5 py-1.5 rounded bg-[#1E2128] hover:bg-[#262A33] border border-[#2F3440] text-xs font-medium text-[#D1D5DB] transition-colors whitespace-nowrap shrink-0"
          title="Arquitectura e instalador para Windows"
        >
          <BookOpen className="w-3.5 h-3.5 text-[#9CA3AF]" />
          <span>Guía Windows</span>
        </button>

        <button
          type="button"
          onClick={onOpenScreenModal}
          className="flex items-center gap-2 px-2.5 py-1.5 rounded bg-[#1E2128] hover:bg-[#262A33] border border-[#2F3440] text-xs text-[#E5E7EB] transition-colors whitespace-nowrap shrink-0"
          title="Configurar pantallas secundarias y resolución (hasta 8K)"
        >
          <Monitor className="w-3.5 h-3.5 text-[#9CA3AF]" />
          <span className="max-w-[115px] truncate">
            {selectedScreen ? selectedScreen.label : `Pantallas (${screensCount})`}
          </span>
          <span className="text-[11px] font-mono-tabular text-[#F97316]">
            {outputResolution === 'project'
              ? `${projectResolution.width}×${projectResolution.height}`
              : outputResolution === 'native'
              ? 'Nativa'
              : outputResolution}
          </span>
          <span className="text-[11px] font-mono-tabular text-[#9CA3AF]">
            · {MODE_LABELS_ES[outputContentMode]}
          </span>
        </button>

        {/* Botón Activar Salida: abre una PÁGINA aparte (?output=projector) para moverla a otra pantalla */}
        {outputActive ? (
          <div className="flex items-center gap-1.5 shrink-0">
            {!hasElectronBridge && (
              <a
                href={projectorUrl}
                target="_blank"
                rel="noopener noreferrer"
                title={
                  projectorConnected
                    ? 'Página de proyección conectada (clic para abrir otra copia si la cerraste)'
                    : 'Abrir página de proyección en una nueva pestaña para moverla a tu pantalla'
                }
                className={`flex items-center gap-1 px-2.5 py-1.5 rounded text-xs font-semibold border transition-colors whitespace-nowrap ${
                  projectorConnected
                    ? 'bg-[#16A34A]/20 border-[#22C55E] text-[#4ADE80] hover:bg-[#16A34A]/30'
                    : 'bg-[#EA580C]/20 border-[#F97316] text-[#FDBA74] hover:bg-[#EA580C]/30'
                }`}
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>{projectorConnected ? 'Página Activa' : 'Abrir Página'}</span>
              </a>
            )}
            <button
              type="button"
              onClick={onStopOutput}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-semibold tracking-wide transition-colors whitespace-nowrap shrink-0 bg-[#DC2626] hover:bg-[#B91C1C] text-white border border-[#EF4444]"
            >
              <MonitorOff className="w-3.5 h-3.5" />
              <span>DETENER SALIDA</span>
            </button>
          </div>
        ) : hasElectronBridge ? (
          <button
            type="button"
            onClick={onActivateOutput}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-semibold tracking-wide transition-colors whitespace-nowrap shrink-0 bg-[#16A34A] hover:bg-[#15803D] text-white border border-[#22C55E]/50"
          >
            <Monitor className="w-3.5 h-3.5" />
            <span>ACTIVAR SALIDA DE PROYECCIÓN</span>
          </button>
        ) : (
          <a
            href={projectorUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={onActivateOutput}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-semibold tracking-wide transition-colors whitespace-nowrap shrink-0 bg-[#16A34A] hover:bg-[#15803D] text-white border border-[#22C55E]/50"
          >
            <Monitor className="w-3.5 h-3.5" />
            <span>ACTIVAR SALIDA DE PROYECCIÓN</span>
          </a>
        )}
      </div>
    </header>
  );
};
