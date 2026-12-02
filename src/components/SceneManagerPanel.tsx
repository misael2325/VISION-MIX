import React, { useState } from 'react';
import {
  Plus,
  Copy,
  Trash2,
  ArrowUp,
  ArrowDown,
  Eye,
  EyeOff,
  Lock,
  Unlock,
  Edit3,
  Layers,
  PictureInPicture2,
  Send,
} from 'lucide-react';
import { MediaSource, Scene, SceneCategory, SceneLayer } from '../types/studio';

const CATEGORIES: Array<'Todas' | SceneCategory> = [
  'Todas',
  'General',
  'Bienvenida',
  'Alabanza',
  'Predicación',
  'Lectura bíblica',
  'Anuncios',
  'Videos',
  'Fondo de espera',
  'Despedida',
];

interface SceneManagerPanelProps {
  scenes: Scene[];
  sources: MediaSource[];
  previewSceneId: string;
  programSceneId: string;
  selectedLayerId: string | null;
  onSelectPreviewScene: (sceneId: string) => void;
  onSendSceneDirectProgram: (sceneId: string) => void;
  onCreateScene: (name: string, category: SceneCategory) => void;
  onDuplicateScene: (sceneId: string) => void;
  onRenameScene: (sceneId: string, name: string) => void;
  onDeleteScene: (sceneId: string) => void;
  onMoveScene: (sceneId: string, dir: -1 | 1) => void;
  onSelectLayer: (layerId: string | null) => void;
  onAddSourceToScene: (sceneId: string, sourceId: string) => void;
  onUpdateLayer: (sceneId: string, layerId: string, patch: Partial<SceneLayer>) => void;
  onDeleteLayer: (sceneId: string, layerId: string) => void;
  onMoveLayerOrder: (sceneId: string, layerId: string, dir: -1 | 1) => void;
}

export const SceneManagerPanel: React.FC<SceneManagerPanelProps> = ({
  scenes,
  sources,
  previewSceneId,
  programSceneId,
  selectedLayerId,
  onSelectPreviewScene,
  onSendSceneDirectProgram,
  onCreateScene,
  onDuplicateScene,
  onRenameScene,
  onDeleteScene,
  onMoveScene,
  onSelectLayer,
  onAddSourceToScene,
  onUpdateLayer,
  onDeleteLayer,
  onMoveLayerOrder,
}) => {
  const [categoryFilter, setCategoryFilter] = useState<'Todas' | SceneCategory>('Todas');
  const [creatingScene, setCreatingScene] = useState(false);
  const [newSceneName, setNewSceneName] = useState('');
  const [newSceneCategory, setNewSceneCategory] = useState<SceneCategory>('General');
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [sourceToAdd, setSourceToAdd] = useState<string>('');
  const [activeSubTab, setActiveSubTab] = useState<'layers' | 'inspector'>('layers');

  const filteredScenes =
    categoryFilter === 'Todas'
      ? scenes
      : scenes.filter((s) => s.category === categoryFilter);

  const previewScene = scenes.find((s) => s.id === previewSceneId);
  const sortedLayers = previewScene
    ? [...previewScene.layers].sort((a, b) => b.zIndex - a.zIndex)
    : [];
  const selectedLayer = previewScene?.layers.find((l) => l.id === selectedLayerId);

  const handleCreate = () => {
    const trimmed = newSceneName.trim();
    if (!trimmed) return;
    onCreateScene(trimmed, newSceneCategory);
    setNewSceneName('');
    setCreatingScene(false);
  };

  const applyPipPreset = (preset: 'full' | 'pip-tr' | 'pip-br' | 'pip-tl' | 'split-l') => {
    if (!previewScene || !selectedLayer) return;
    const map: Record<typeof preset, Partial<SceneLayer>> = {
      full: { x: 0, y: 0, width: 1, height: 1, rotation: 0 },
      'pip-tr': { x: 0.68, y: 0.05, width: 0.28, height: 0.28, rotation: 0 },
      'pip-br': { x: 0.68, y: 0.67, width: 0.28, height: 0.28, rotation: 0 },
      'pip-tl': { x: 0.04, y: 0.05, width: 0.28, height: 0.28, rotation: 0 },
      'split-l': { x: 0, y: 0, width: 0.5, height: 1, rotation: 0 },
    };
    onUpdateLayer(previewScene.id, selectedLayer.id, map[preset]);
  };

  return (
    <aside className="w-[376px] shrink-0 bg-[#15181E] border-r border-[#2C313C] grid grid-cols-2 h-full min-h-0 select-none">
      {/* Dock izquierdo OBS: Escenas */}
      <div className="flex flex-col min-h-0 border-r border-[#2A2F3A]">
        <div className="h-8 px-2 bg-[#1D2129] border-b border-[#2A2F3A] flex items-center justify-between gap-1 shrink-0">
          <span className="text-[11px] font-bold text-[#F3F4F6] tracking-wide uppercase">
            Escenas ({scenes.length})
          </span>
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as 'Todas' | SceneCategory)}
            title="Filtrar escenas por categoría"
            className="max-w-[78px] bg-[#12151B] border border-[#2F3542] rounded-xs px-1 py-0.5 text-[10px] text-[#CBD5E1] outline-none"
          >
            {CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>

        {creatingScene && (
          <div className="p-1.5 bg-[#191D25] border-b border-[#2A2F3A] flex flex-col gap-1 shrink-0">
            <input
              type="text"
              placeholder="Nombre..."
              value={newSceneName}
              autoFocus
              onChange={(e) => setNewSceneName(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleCreate()}
              className="w-full px-1.5 py-1 text-[11px] bg-[#0F1116] border border-[#343A48] rounded-xs text-white outline-none focus:border-[#F97316]"
            />
            <div className="flex items-center gap-1">
              <select
                value={newSceneCategory}
                onChange={(e) => setNewSceneCategory(e.target.value as SceneCategory)}
                className="flex-1 min-w-0 px-1 py-0.5 text-[10px] bg-[#0F1116] border border-[#343A48] rounded-xs text-[#E5E7EB]"
              >
                {CATEGORIES.filter((c) => c !== 'Todas').map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={handleCreate}
                className="px-2 py-0.5 rounded-xs bg-[#EA580C] hover:bg-[#DC2626] text-white text-[10px] font-bold"
              >
                OK
              </button>
            </div>
          </div>
        )}

        <div className="flex-1 overflow-y-auto p-1 space-y-0.5 min-h-0">
          {filteredScenes.map((scene) => {
            const isPreview = scene.id === previewSceneId;
            const isProgram = scene.id === programSceneId;

            return (
              <div
                key={scene.id}
                onClick={() => onSelectPreviewScene(scene.id)}
                onDoubleClick={() => onSendSceneDirectProgram(scene.id)}
                title="Clic: Vista Previa · Doble clic: Programa"
                className={`group rounded-xs px-1.5 py-1 border cursor-pointer transition-colors flex items-center justify-between gap-1 ${
                  isProgram
                    ? 'bg-[#16A34A]/20 border-[#16A34A] text-white'
                    : isPreview
                    ? 'bg-[#EA580C]/20 border-[#EA580C] text-white'
                    : 'bg-[#1A1D24] border-[#252A34] text-[#D1D5DB] hover:bg-[#232732]'
                }`}
              >
                <div className="min-w-0 flex-1 flex items-center gap-1">
                  {scene.hotkey && (
                    <span className="px-1 rounded-xs bg-[#111318] border border-[#384050] text-[9px] font-mono-tabular font-bold text-[#F3F4F6] shrink-0">
                      {scene.hotkey}
                    </span>
                  )}
                  {renamingId === scene.id ? (
                    <input
                      type="text"
                      value={renameDraft}
                      autoFocus
                      onClick={(e) => e.stopPropagation()}
                      onChange={(e) => setRenameDraft(e.target.value)}
                      onBlur={() => {
                        if (renameDraft.trim()) onRenameScene(scene.id, renameDraft.trim());
                        setRenamingId(null);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          if (renameDraft.trim()) onRenameScene(scene.id, renameDraft.trim());
                          setRenamingId(null);
                        }
                        if (e.key === 'Escape') setRenamingId(null);
                      }}
                      className="w-full px-1 text-[11px] bg-[#0F1116] border border-[#F97316] rounded-xs text-white outline-none"
                    />
                  ) : (
                    <span className="text-[11px] font-medium truncate">{scene.name}</span>
                  )}
                </div>

                <div className="flex items-center gap-0.5 shrink-0" onClick={(e) => e.stopPropagation()}>
                  {isProgram && (
                    <span className="text-[9px] font-bold text-[#4ADE80] mr-0.5">PGM</span>
                  )}
                  {isPreview && (
                    <span className="text-[9px] font-bold text-[#FB923C] mr-0.5">PVW</span>
                  )}
                  <button
                    type="button"
                    title="Enviar a Programa"
                    onClick={() => onSendSceneDirectProgram(scene.id)}
                    className="p-0.5 rounded-xs hover:bg-[#16A34A] text-[#9CA3AF] hover:text-white opacity-70 group-hover:opacity-100"
                  >
                    <Send className="w-2.5 h-2.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Barra inferior estilo OBS (+ - copiar subir bajar) */}
        <div className="h-7 px-1.5 bg-[#1A1D24] border-t border-[#2A2F3A] flex items-center justify-between gap-0.5 shrink-0">
          <div className="flex items-center gap-0.5">
            <button
              type="button"
              onClick={() => setCreatingScene((v) => !v)}
              title="Nueva escena"
              className="p-1 rounded-xs hover:bg-[#2B303C] text-[#E5E7EB]"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              disabled={scenes.length <= 1}
              onClick={() => previewScene && scenes.length > 1 && onDeleteScene(previewScene.id)}
              title="Eliminar escena en Vista Previa"
              className="p-1 rounded-xs hover:bg-[#DC2626] disabled:opacity-35 text-[#D1D5DB] hover:text-white"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => previewScene && onDuplicateScene(previewScene.id)}
              title="Duplicar escena"
              className="p-1 rounded-xs hover:bg-[#2B303C] text-[#D1D5DB]"
            >
              <Copy className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                if (previewScene) {
                  setRenamingId(previewScene.id);
                  setRenameDraft(previewScene.name);
                }
              }}
              title="Renombrar escena"
              className="p-1 rounded-xs hover:bg-[#2B303C] text-[#D1D5DB]"
            >
              <Edit3 className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="flex items-center gap-0.5">
            <button
              type="button"
              onClick={() => previewScene && onMoveScene(previewScene.id, -1)}
              title="Subir escena"
              className="p-1 rounded-xs hover:bg-[#2B303C] text-[#D1D5DB]"
            >
              <ArrowUp className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => previewScene && onMoveScene(previewScene.id, 1)}
              title="Bajar escena"
              className="p-1 rounded-xs hover:bg-[#2B303C] text-[#D1D5DB]"
            >
              <ArrowDown className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Dock derecho OBS: Fuentes / Capas de la escena en Vista Previa */}
      <div className="flex flex-col min-h-0">
        <div className="h-8 px-1.5 bg-[#1D2129] border-b border-[#2A2F3A] flex items-center justify-between gap-1 shrink-0">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setActiveSubTab('layers')}
              className={`px-1.5 py-0.5 rounded-xs text-[10px] font-bold uppercase flex items-center gap-1 ${
                activeSubTab === 'layers'
                  ? 'bg-[#2C323E] text-white'
                  : 'text-[#9CA3AF] hover:text-white'
              }`}
            >
              <Layers className="w-3 h-3 text-[#F97316]" />
              <span>Capas</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveSubTab('inspector')}
              className={`px-1.5 py-0.5 rounded-xs text-[10px] font-bold uppercase flex items-center gap-1 ${
                activeSubTab === 'inspector'
                  ? 'bg-[#2C323E] text-white'
                  : 'text-[#9CA3AF] hover:text-white'
              }`}
            >
              <PictureInPicture2 className="w-3 h-3 text-[#F97316]" />
              <span>Posición</span>
            </button>
          </div>
        </div>

        {activeSubTab === 'layers' ? (
          <>
            <div className="p-1 bg-[#13151B] border-b border-[#252A34] flex items-center gap-1 shrink-0">
              <select
                value={sourceToAdd}
                onChange={(e) => setSourceToAdd(e.target.value)}
                className="flex-1 min-w-0 bg-[#1B1F27] border border-[#2F3542] rounded-xs px-1.5 py-0.5 text-[10px] text-[#E5E7EB] outline-none"
              >
                <option value="">+ Añadir capa...</option>
                {sources.map((src) => (
                  <option key={src.id} value={src.id}>
                    {src.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={!sourceToAdd || !previewScene}
                onClick={() => {
                  if (previewScene && sourceToAdd) {
                    onAddSourceToScene(previewScene.id, sourceToAdd);
                    setSourceToAdd('');
                  }
                }}
                className="px-1.5 py-0.5 rounded-xs bg-[#EA580C] disabled:opacity-35 text-white text-[10px] font-bold shrink-0"
              >
                +
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-1 space-y-0.5 min-h-0">
              {sortedLayers.length === 0 ? (
                <div className="text-center py-5 px-2 text-[11px] text-[#6B7280]">
                  Escena vacía. Añade una entrada arriba o desde el dock derecho.
                </div>
              ) : (
                sortedLayers.map((layer) => {
                  const selected = layer.id === selectedLayerId;
                  return (
                    <div
                      key={layer.id}
                      onClick={() => onSelectLayer(layer.id)}
                      className={`rounded-xs px-1.5 py-1 border cursor-pointer flex items-center justify-between gap-1 text-[11px] ${
                        selected
                          ? 'bg-[#EA580C]/20 border-[#EA580C] text-white'
                          : 'bg-[#1A1D24] border-[#252A34] text-[#D1D5DB] hover:bg-[#232732]'
                      }`}
                    >
                      <span className="truncate flex-1 font-medium">{layer.name}</span>
                      <div
                        className="flex items-center gap-0.5 shrink-0"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          title={layer.visible ? 'Ocultar' : 'Mostrar'}
                          onClick={() =>
                            previewScene &&
                            onUpdateLayer(previewScene.id, layer.id, { visible: !layer.visible })
                          }
                          className={`p-0.5 rounded-xs hover:bg-[#2F3542] ${
                            layer.visible ? 'text-[#E5E7EB]' : 'text-[#6B7280]'
                          }`}
                        >
                          {layer.visible ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                        </button>
                        <button
                          type="button"
                          title={layer.locked ? 'Desbloquear' : 'Bloquear'}
                          onClick={() =>
                            previewScene &&
                            onUpdateLayer(previewScene.id, layer.id, { locked: !layer.locked })
                          }
                          className={`p-0.5 rounded-xs hover:bg-[#2F3542] ${
                            layer.locked ? 'text-[#F59E0B]' : 'text-[#9CA3AF]'
                          }`}
                        >
                          {layer.locked ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            <div className="h-7 px-1.5 bg-[#1A1D24] border-t border-[#2A2F3A] flex items-center justify-between gap-0.5 shrink-0">
              <button
                type="button"
                disabled={!selectedLayer || !previewScene}
                onClick={() =>
                  previewScene &&
                  selectedLayer &&
                  onDeleteLayer(previewScene.id, selectedLayer.id)
                }
                title="Quitar capa seleccionada"
                className="p-1 rounded-xs hover:bg-[#DC2626] disabled:opacity-35 text-[#D1D5DB] hover:text-white"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
              <div className="flex items-center gap-0.5">
                <button
                  type="button"
                  disabled={!selectedLayer || !previewScene}
                  onClick={() =>
                    previewScene &&
                    selectedLayer &&
                    onMoveLayerOrder(previewScene.id, selectedLayer.id, 1)
                  }
                  title="Subir capa"
                  className="p-1 rounded-xs hover:bg-[#2B303C] disabled:opacity-35 text-[#D1D5DB]"
                >
                  <ArrowUp className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={!selectedLayer || !previewScene}
                  onClick={() =>
                    previewScene &&
                    selectedLayer &&
                    onMoveLayerOrder(previewScene.id, selectedLayer.id, -1)
                  }
                  title="Bajar capa"
                  className="p-1 rounded-xs hover:bg-[#2B303C] disabled:opacity-35 text-[#D1D5DB]"
                >
                  <ArrowDown className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </>
        ) : (
          <div className="flex-1 overflow-y-auto p-1.5 space-y-2 text-[11px]">
            {!selectedLayer || !previewScene ? (
              <div className="text-center py-5 text-[#6B7280]">
                Selecciona una capa para ajustar su recuadro y opacidad.
              </div>
            ) : (
              <>
                <div className="font-semibold text-white truncate">{selectedLayer.name}</div>
                <div className="grid grid-cols-2 gap-1">
                  <button
                    type="button"
                    onClick={() => applyPipPreset('full')}
                    className="px-1.5 py-1 rounded-xs bg-[#222630] hover:bg-[#2E3442] border border-[#323743] text-[10px]"
                  >
                    100% Pantalla
                  </button>
                  <button
                    type="button"
                    onClick={() => applyPipPreset('pip-br')}
                    className="px-1.5 py-1 rounded-xs bg-[#222630] hover:bg-[#2E3442] border border-[#323743] text-[10px]"
                  >
                    PiP Inf-Der
                  </button>
                  <button
                    type="button"
                    onClick={() => applyPipPreset('pip-tr')}
                    className="px-1.5 py-1 rounded-xs bg-[#222630] hover:bg-[#2E3442] border border-[#323743] text-[10px]"
                  >
                    PiP Sup-Der
                  </button>
                  <button
                    type="button"
                    onClick={() => applyPipPreset('split-l')}
                    className="px-1.5 py-1 rounded-xs bg-[#222630] hover:bg-[#2E3442] border border-[#323743] text-[10px]"
                  >
                    Mitad Izq
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-1 font-mono-tabular">
                  <label className="flex items-center justify-between bg-[#0F1116] border border-[#2E3340] rounded-xs px-1.5 py-0.5 text-[10px] text-[#9CA3AF]">
                    X%
                    <input
                      type="number"
                      value={Math.round(selectedLayer.x * 100)}
                      onChange={(e) =>
                        onUpdateLayer(previewScene.id, selectedLayer.id, {
                          x: Number(e.target.value) / 100,
                        })
                      }
                      className="w-10 bg-transparent text-right text-white outline-none"
                    />
                  </label>
                  <label className="flex items-center justify-between bg-[#0F1116] border border-[#2E3340] rounded-xs px-1.5 py-0.5 text-[10px] text-[#9CA3AF]">
                    Y%
                    <input
                      type="number"
                      value={Math.round(selectedLayer.y * 100)}
                      onChange={(e) =>
                        onUpdateLayer(previewScene.id, selectedLayer.id, {
                          y: Number(e.target.value) / 100,
                        })
                      }
                      className="w-10 bg-transparent text-right text-white outline-none"
                    />
                  </label>
                  <label className="flex items-center justify-between bg-[#0F1116] border border-[#2E3340] rounded-xs px-1.5 py-0.5 text-[10px] text-[#9CA3AF]">
                    An%
                    <input
                      type="number"
                      min={5}
                      max={200}
                      value={Math.round(selectedLayer.width * 100)}
                      onChange={(e) =>
                        onUpdateLayer(previewScene.id, selectedLayer.id, {
                          width: Math.max(0.05, Number(e.target.value) / 100),
                        })
                      }
                      className="w-10 bg-transparent text-right text-white outline-none"
                    />
                  </label>
                  <label className="flex items-center justify-between bg-[#0F1116] border border-[#2E3340] rounded-xs px-1.5 py-0.5 text-[10px] text-[#9CA3AF]">
                    Al%
                    <input
                      type="number"
                      min={5}
                      max={200}
                      value={Math.round(selectedLayer.height * 100)}
                      onChange={(e) =>
                        onUpdateLayer(previewScene.id, selectedLayer.id, {
                          height: Math.max(0.05, Number(e.target.value) / 100),
                        })
                      }
                      className="w-10 bg-transparent text-right text-white outline-none"
                    />
                  </label>
                </div>

                <div>
                  <div className="flex justify-between text-[10px] text-[#9CA3AF]">
                    <span>Opacidad</span>
                    <span className="font-mono-tabular">
                      {Math.round(selectedLayer.opacity * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.01}
                    value={selectedLayer.opacity}
                    onChange={(e) =>
                      onUpdateLayer(previewScene.id, selectedLayer.id, {
                        opacity: parseFloat(e.target.value),
                      })
                    }
                    className="studio-slider w-full"
                  />
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </aside>
  );
};
