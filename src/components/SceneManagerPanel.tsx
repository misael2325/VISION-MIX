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
    <aside className="w-[290px] shrink-0 bg-[#16181D] border-r border-[#2A2E37] flex flex-col h-full min-h-0 select-none">
      {/* Upper Section: Escenas */}
      <div className="flex flex-col flex-1 min-h-0 border-b border-[#2A2E37]">
        <div className="h-9 px-3 bg-[#1C1F26] border-b border-[#2A2E37] flex items-center justify-between gap-2 shrink-0">
          <span className="text-xs font-semibold text-[#F3F4F6] tracking-wide">
            Escenas
          </span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setCreatingScene((v) => !v)}
              title="Nueva escena"
              className="p-1 rounded bg-[#252933] hover:bg-[#303542] text-[#E5E7EB] transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Category Filter */}
        <div className="px-2 py-1.5 border-b border-[#242832] bg-[#14161B] shrink-0">
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as 'Todas' | SceneCategory)}
            className="w-full bg-[#1C1F26] border border-[#2E3340] rounded px-2 py-1 text-xs text-[#E5E7EB] outline-none"
          >
            {CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                Categoría: {cat}
              </option>
            ))}
          </select>
        </div>

        {/* New Scene Quick Form */}
        {creatingScene && (
          <div className="p-2 bg-[#1A1D24] border-b border-[#2A2E37] flex flex-col gap-1.5 shrink-0">
            <input
              type="text"
              placeholder="Nombre de escena..."
              value={newSceneName}
              autoFocus
              onChange={(e) => setNewSceneName(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleCreate()}
              className="w-full px-2 py-1 text-xs bg-[#111317] border border-[#343946] rounded text-white outline-none focus:border-[#F97316]"
            />
            <div className="flex items-center gap-1.5">
              <select
                value={newSceneCategory}
                onChange={(e) => setNewSceneCategory(e.target.value as SceneCategory)}
                className="flex-1 px-2 py-1 text-[11px] bg-[#111317] border border-[#343946] rounded text-[#E5E7EB] outline-none"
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
                className="px-2.5 py-1 rounded bg-[#EA580C] hover:bg-[#DC2626] text-white text-[11px] font-semibold"
              >
                Crear
              </button>
            </div>
          </div>
        )}

        {/* Scene List */}
        <div className="flex-1 overflow-y-auto p-1.5 space-y-1 min-h-0">
          {filteredScenes.map((scene) => {
            const isPreview = scene.id === previewSceneId;
            const isProgram = scene.id === programSceneId;

            return (
              <div
                key={scene.id}
                onClick={() => onSelectPreviewScene(scene.id)}
                className={`group rounded px-2 py-1.5 border cursor-pointer transition-colors flex items-center justify-between gap-1.5 ${
                  isProgram
                    ? 'bg-[#16A34A]/15 border-[#16A34A]/70'
                    : isPreview
                    ? 'bg-[#EA580C]/15 border-[#EA580C]/70'
                    : 'bg-[#1B1E25] border-[#262A34] hover:bg-[#222630]'
                }`}
              >
                <div className="min-w-0 flex-1">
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
                      className="w-full px-1.5 py-0.5 text-xs bg-[#111317] border border-[#F97316] rounded text-white outline-none"
                    />
                  ) : (
                    <>
                      <div className="flex items-center gap-1.5">
                        {scene.hotkey && (
                          <span className="px-1.5 py-0.2 rounded-xs bg-[#262B36] border border-[#3B4252] text-[10px] font-mono-tabular font-bold text-[#F3F4F6] shrink-0">
                            {scene.hotkey}
                          </span>
                        )}
                        {isProgram && (
                          <span className="text-[10px] font-bold text-[#22C55E] shrink-0">
                            PROG
                          </span>
                        )}
                        {isPreview && (
                          <span className="text-[10px] font-bold text-[#F97316] shrink-0">
                            PREV
                          </span>
                        )}
                        <span className="text-xs font-medium text-[#E5E7EB] truncate">
                          {scene.name}
                        </span>
                      </div>
                      <div className="text-[10px] text-[#8B93A3] truncate">
                        {scene.category} · {scene.layers.length} capas
                      </div>
                    </>
                  )}
                </div>

                {/* Scene Quick Actions */}
                <div
                  className="flex items-center gap-0.5 opacity-80 group-hover:opacity-100 shrink-0"
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    type="button"
                    title="Enviar directo a Programa"
                    onClick={() => onSendSceneDirectProgram(scene.id)}
                    className="p-1 rounded hover:bg-[#16A34A] text-[#9CA3AF] hover:text-white transition-colors"
                  >
                    <Send className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    title="Renombrar"
                    onClick={() => {
                      setRenamingId(scene.id);
                      setRenameDraft(scene.name);
                    }}
                    className="p-1 rounded hover:bg-[#2F3542] text-[#9CA3AF] hover:text-white"
                  >
                    <Edit3 className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    title="Duplicar escena"
                    onClick={() => onDuplicateScene(scene.id)}
                    className="p-1 rounded hover:bg-[#2F3542] text-[#9CA3AF] hover:text-white"
                  >
                    <Copy className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    title="Subir"
                    onClick={() => onMoveScene(scene.id, -1)}
                    className="p-1 rounded hover:bg-[#2F3542] text-[#9CA3AF] hover:text-white"
                  >
                    <ArrowUp className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    title="Bajar"
                    onClick={() => onMoveScene(scene.id, 1)}
                    className="p-1 rounded hover:bg-[#2F3542] text-[#9CA3AF] hover:text-white"
                  >
                    <ArrowDown className="w-3 h-3" />
                  </button>
                  {scenes.length > 1 && (
                    <button
                      type="button"
                      title="Eliminar escena"
                      onClick={() => onDeleteScene(scene.id)}
                      className="p-1 rounded hover:bg-[#DC2626] text-[#9CA3AF] hover:text-white"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Lower Section: Capas & Composición de la Escena en PREVIEW */}
      <div className="flex flex-col h-[52%] min-h-0">
        <div className="h-8 px-2 bg-[#1C1F26] border-b border-[#2A2E37] flex items-center justify-between gap-1 shrink-0">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setActiveSubTab('layers')}
              className={`px-2 py-1 rounded text-[11px] font-semibold flex items-center gap-1 transition-colors ${
                activeSubTab === 'layers'
                  ? 'bg-[#282D38] text-white'
                  : 'text-[#9CA3AF] hover:text-white'
              }`}
            >
              <Layers className="w-3 h-3 text-[#F97316]" />
              <span>Capas (Vista Previa)</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveSubTab('inspector')}
              className={`px-2 py-1 rounded text-[11px] font-semibold flex items-center gap-1 transition-colors ${
                activeSubTab === 'inspector'
                  ? 'bg-[#282D38] text-white'
                  : 'text-[#9CA3AF] hover:text-white'
              }`}
            >
              <PictureInPicture2 className="w-3 h-3 text-[#F97316]" />
              <span>Transformar</span>
            </button>
          </div>
        </div>

        {activeSubTab === 'layers' ? (
          <>
            {/* Add source to current Preview scene */}
            <div className="p-1.5 bg-[#14161B] border-b border-[#242832] flex items-center gap-1 shrink-0">
              <select
                value={sourceToAdd}
                onChange={(e) => setSourceToAdd(e.target.value)}
                className="flex-1 min-w-0 bg-[#1C1F26] border border-[#2E3340] rounded px-2 py-1 text-[11px] text-[#E5E7EB] outline-none"
              >
                <option value="">+ Agregar fuente a escena...</option>
                {sources.map((src) => (
                  <option key={src.id} value={src.id}>
                    {src.name} ({src.type})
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
                className="px-2 py-1 rounded bg-[#EA580C] disabled:opacity-40 text-white text-[11px] font-semibold shrink-0"
              >
                Añadir
              </button>
            </div>

            {/* Layer List */}
            <div className="flex-1 overflow-y-auto p-1.5 space-y-1 min-h-0">
              {sortedLayers.length === 0 ? (
                <div className="text-center py-6 px-3 text-xs text-[#6B7280]">
                  Esta escena no tiene capas aún. Agrega una fuente arriba.
                </div>
              ) : (
                sortedLayers.map((layer) => {
                  const selected = layer.id === selectedLayerId;
                  return (
                    <div
                      key={layer.id}
                      onClick={() => onSelectLayer(layer.id)}
                      className={`rounded px-2 py-1.5 border cursor-pointer flex items-center justify-between gap-1 text-xs transition-colors ${
                        selected
                          ? 'bg-[#EA580C]/15 border-[#EA580C]/80 text-white'
                          : 'bg-[#1B1E25] border-[#262A34] text-[#D1D5DB] hover:bg-[#222630]'
                      }`}
                    >
                      <span className="truncate flex-1 text-[11px] font-medium">
                        {layer.name}
                      </span>
                      <div
                        className="flex items-center gap-0.5 shrink-0"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          title={layer.visible ? 'Ocultar capa' : 'Mostrar capa'}
                          onClick={() =>
                            previewScene &&
                            onUpdateLayer(previewScene.id, layer.id, { visible: !layer.visible })
                          }
                          className={`p-1 rounded hover:bg-[#2F3542] ${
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
                          className={`p-1 rounded hover:bg-[#2F3542] ${
                            layer.locked ? 'text-[#F59E0B]' : 'text-[#9CA3AF]'
                          }`}
                        >
                          {layer.locked ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
                        </button>
                        <button
                          type="button"
                          title="Subir capa"
                          onClick={() =>
                            previewScene && onMoveLayerOrder(previewScene.id, layer.id, 1)
                          }
                          className="p-1 rounded hover:bg-[#2F3542] text-[#9CA3AF] hover:text-white"
                        >
                          <ArrowUp className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          title="Bajar capa"
                          onClick={() =>
                            previewScene && onMoveLayerOrder(previewScene.id, layer.id, -1)
                          }
                          className="p-1 rounded hover:bg-[#2F3542] text-[#9CA3AF] hover:text-white"
                        >
                          <ArrowDown className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          title="Quitar capa"
                          onClick={() =>
                            previewScene && onDeleteLayer(previewScene.id, layer.id)
                          }
                          className="p-1 rounded hover:bg-[#DC2626] text-[#9CA3AF] hover:text-white"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </>
        ) : (
          /* Inspector: Position, Size, Rotation, Opacity, Crop, PiP Presets */
          <div className="flex-1 overflow-y-auto p-2.5 space-y-2.5 text-xs">
            {!selectedLayer || !previewScene ? (
              <div className="text-center py-6 text-[#6B7280]">
                Selecciona una capa en Vista Previa o en la pestaña Capas para editar su geometría y recuadro.
              </div>
            ) : (
              <>
                <div className="font-semibold text-[#F3F4F6] truncate">
                  {selectedLayer.name}
                </div>

                {/* Ajustes rápidos de recuadro */}
                <div>
                  <div className="text-[11px] text-[#9CA3AF] mb-1">
                    Ajustes rápidos de pantalla y recuadro
                  </div>
                  <div className="grid grid-cols-3 gap-1">
                    <button
                      type="button"
                      onClick={() => applyPipPreset('full')}
                      className="px-1.5 py-1 rounded bg-[#222630] hover:bg-[#2E3442] border border-[#323743] text-[10px]"
                    >
                      100% Completo
                    </button>
                    <button
                      type="button"
                      onClick={() => applyPipPreset('pip-tr')}
                      className="px-1.5 py-1 rounded bg-[#222630] hover:bg-[#2E3442] border border-[#323743] text-[10px]"
                    >
                      Recuadro Sup-Der
                    </button>
                    <button
                      type="button"
                      onClick={() => applyPipPreset('pip-br')}
                      className="px-1.5 py-1 rounded bg-[#222630] hover:bg-[#2E3442] border border-[#323743] text-[10px]"
                    >
                      Recuadro Inf-Der
                    </button>
                    <button
                      type="button"
                      onClick={() => applyPipPreset('pip-tl')}
                      className="px-1.5 py-1 rounded bg-[#222630] hover:bg-[#2E3442] border border-[#323743] text-[10px]"
                    >
                      Recuadro Sup-Izq
                    </button>
                    <button
                      type="button"
                      onClick={() => applyPipPreset('split-l')}
                      className="px-1.5 py-1 rounded bg-[#222630] hover:bg-[#2E3442] border border-[#323743] text-[10px]"
                    >
                      Mitad Izq
                    </button>
                  </div>
                </div>

                {/* Geometry X, Y, W, H */}
                <div className="grid grid-cols-2 gap-1.5 font-mono-tabular">
                  <label className="flex flex-col gap-0.5 text-[10px] text-[#9CA3AF]">
                    Pos X (%)
                    <input
                      type="number"
                      value={Math.round(selectedLayer.x * 100)}
                      onChange={(e) =>
                        onUpdateLayer(previewScene.id, selectedLayer.id, {
                          x: Number(e.target.value) / 100,
                        })
                      }
                      className="bg-[#111317] border border-[#2E3340] rounded px-1.5 py-1 text-xs text-white"
                    />
                  </label>
                  <label className="flex flex-col gap-0.5 text-[10px] text-[#9CA3AF]">
                    Pos Y (%)
                    <input
                      type="number"
                      value={Math.round(selectedLayer.y * 100)}
                      onChange={(e) =>
                        onUpdateLayer(previewScene.id, selectedLayer.id, {
                          y: Number(e.target.value) / 100,
                        })
                      }
                      className="bg-[#111317] border border-[#2E3340] rounded px-1.5 py-1 text-xs text-white"
                    />
                  </label>
                  <label className="flex flex-col gap-0.5 text-[10px] text-[#9CA3AF]">
                    Ancho (%)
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
                      className="bg-[#111317] border border-[#2E3340] rounded px-1.5 py-1 text-xs text-white"
                    />
                  </label>
                  <label className="flex flex-col gap-0.5 text-[10px] text-[#9CA3AF]">
                    Alto (%)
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
                      className="bg-[#111317] border border-[#2E3340] rounded px-1.5 py-1 text-xs text-white"
                    />
                  </label>
                </div>

                {/* Rotation & Opacity */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-[#9CA3AF]">Opacidad</span>
                    <span className="font-mono-tabular">{Math.round(selectedLayer.opacity * 100)}%</span>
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

                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-[#9CA3AF]">Rotación</span>
                    <span className="font-mono-tabular">{selectedLayer.rotation}°</span>
                  </div>
                  <input
                    type="range"
                    min={-180}
                    max={180}
                    step={1}
                    value={selectedLayer.rotation}
                    onChange={(e) =>
                      onUpdateLayer(previewScene.id, selectedLayer.id, {
                        rotation: parseInt(e.target.value, 10),
                      })
                    }
                    className="studio-slider w-full"
                  />
                </div>

                {/* Crop */}
                <div>
                  <div className="text-[11px] text-[#9CA3AF] mb-1">Recorte (%)</div>
                  <div className="grid grid-cols-2 gap-1.5 font-mono-tabular">
                    {(['top', 'bottom', 'left', 'right'] as const).map((edge) => (
                      <label key={edge} className="flex items-center justify-between gap-1 bg-[#111317] border border-[#2E3340] rounded px-1.5 py-1 text-[10px] text-[#9CA3AF]">
                        <span className="capitalize">{edge === 'top' ? 'Sup' : edge === 'bottom' ? 'Inf' : edge === 'left' ? 'Izq' : 'Der'}</span>
                        <input
                          type="number"
                          min={0}
                          max={45}
                          value={Math.round(selectedLayer.crop[edge] * 100)}
                          onChange={(e) =>
                            onUpdateLayer(previewScene.id, selectedLayer.id, {
                              crop: {
                                ...selectedLayer.crop,
                                [edge]: Math.max(0, Math.min(0.45, Number(e.target.value) / 100)),
                              },
                            })
                          }
                          className="w-10 bg-transparent text-right text-white outline-none"
                        />
                      </label>
                    ))}
                  </div>
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </aside>
  );
};
