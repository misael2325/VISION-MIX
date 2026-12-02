import React, { useEffect, useRef, useState } from 'react';
import {
  X,
  Sparkles,
  Image as ImageIcon,
  Upload,
  Play,
  Trash2,
  Layers,
} from 'lucide-react';
import {
  BannerStylePreset,
  MediaSource,
  OverlayEffectType,
  TextSourceConfig,
} from '../types/studio';
import { renderSourceIntoRect } from '../engine/compositor';

interface BannerOverlayModalProps {
  open: boolean;
  onClose: () => void;
  editingSource?: MediaSource | null;
  onSaveBanner: (
    source: MediaSource,
    targetSlot: 'overlay_1' | 'overlay_2' | 'overlay_3' | 'overlay_4' | 'input_only',
    placement: { x: number; y: number; width: number; height: number }
  ) => void;
}

const STYLE_PRESETS: Array<{ id: BannerStylePreset; label: string }> = [
  { id: 'glass_modern', label: 'Cristal Moderno' },
  { id: 'broadcast_bar', label: 'Barra Broadcast' },
  { id: 'minimal_clean', label: 'Minimalista' },
  { id: 'gradient_event', label: 'Degradado' },
  { id: 'neon_dark', label: 'Marco Acento' },
];

const EFFECT_OPTIONS: Array<{ id: OverlayEffectType; label: string }> = [
  { id: 'slide_up', label: 'Subir desde abajo' },
  { id: 'slide_down', label: 'Bajar desde arriba' },
  { id: 'slide_left', label: 'Entrar desde izquierda' },
  { id: 'slide_right', label: 'Entrar desde derecha' },
  { id: 'fade', label: 'Desvanecer suave (Fade)' },
  { id: 'zoom', label: 'Zoom moderno' },
  { id: 'wipe', label: 'Barrido horizontal' },
  { id: 'cut', label: 'Corte directo' },
];

type PlacementPreset = 'bottom_left' | 'bottom_center' | 'bottom_full' | 'top_banner';

function getPlacementRect(p: PlacementPreset) {
  switch (p) {
    case 'bottom_left':
      return { x: 0.04, y: 0.74, width: 0.56, height: 0.18 };
    case 'bottom_center':
      return { x: 0.15, y: 0.75, width: 0.7, height: 0.18 };
    case 'bottom_full':
      return { x: 0.04, y: 0.76, width: 0.92, height: 0.17 };
    case 'top_banner':
      return { x: 0.05, y: 0.05, width: 0.9, height: 0.15 };
  }
}

export const BannerOverlayModal: React.FC<BannerOverlayModalProps> = ({
  open,
  onClose,
  editingSource,
  onSaveBanner,
}) => {
  const [name, setName] = useState('Cinta de Anuncio');
  const [badgeText, setBadgeText] = useState('');
  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [stylePreset, setStylePreset] = useState<BannerStylePreset>('glass_modern');
  const [backgroundColor, setBackgroundColor] = useState('#0F172A');
  const [accentColor, setAccentColor] = useState('#F97316');
  const [color, setColor] = useState('#FFFFFF');
  const [subtitleColor, setSubtitleColor] = useState('#CBD5E1');
  const [backgroundOpacity, setBackgroundOpacity] = useState(0.92);
  const [cornerRadius, setCornerRadius] = useState(14);
  const [fontSize, setFontSize] = useState(52);
  const [align, setAlign] = useState<'left' | 'center' | 'right'>('left');

  const [showLogo, setShowLogo] = useState(true);
  const [logoDataUrl, setLogoDataUrl] = useState<string>('');
  const [logoPosition, setLogoPosition] = useState<'left' | 'right'>('left');
  const [logoShape, setLogoShape] = useState<'rounded' | 'circle' | 'square'>('rounded');

  const [inEffect, setInEffect] = useState<OverlayEffectType>('slide_up');
  const [outEffect, setOutEffect] = useState<OverlayEffectType>('slide_down');
  const [inDurationMs, setInDurationMs] = useState(450);
  const [outDurationMs, setOutDurationMs] = useState(380);
  const [autoHideSec, setAutoHideSec] = useState(0);

  const [placement, setPlacement] = useState<PlacementPreset>('bottom_left');
  const [targetSlot, setTargetSlot] = useState<
    'overlay_1' | 'overlay_2' | 'overlay_3' | 'overlay_4' | 'input_only'
  >('overlay_1');

  const previewCanvasRef = useRef<HTMLCanvasElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const animPreviewRef = useRef<{ phase: 'in' | 'out'; start: number } | null>(null);

  useEffect(() => {
    if (!open) return;
    if (editingSource?.textConfig) {
      const t = editingSource.textConfig;
      setName(editingSource.name);
      setBadgeText(t.badgeText || '');
      setTitle(t.title || '');
      setSubtitle(t.subtitle || '');
      setStylePreset(t.stylePreset || 'glass_modern');
      setBackgroundColor(t.backgroundColor || '#0F172A');
      setAccentColor(t.accentColor || '#F97316');
      setColor(t.color || '#FFFFFF');
      setSubtitleColor(t.subtitleColor || '#CBD5E1');
      setBackgroundOpacity(t.backgroundOpacity ?? 0.92);
      setCornerRadius(t.cornerRadius ?? 14);
      setFontSize(t.fontSize || 52);
      setAlign(t.align || 'left');
      setShowLogo(t.showLogo ?? true);
      setLogoDataUrl(t.logoDataUrl || '');
      setLogoPosition(t.logoPosition || 'left');
      setLogoShape(t.logoShape || 'rounded');
      setInEffect(t.inEffect || 'slide_up');
      setOutEffect(t.outEffect || 'slide_down');
      setInDurationMs(t.inDurationMs || 450);
      setOutDurationMs(t.outDurationMs || 380);
      setAutoHideSec(t.autoHideSec || 0);
    } else {
      setName('Cinta de Anuncio');
      setBadgeText('');
      setTitle('');
      setSubtitle('');
      setStylePreset('glass_modern');
      setBackgroundColor('#0F172A');
      setAccentColor('#F97316');
      setColor('#FFFFFF');
      setSubtitleColor('#CBD5E1');
      setBackgroundOpacity(0.92);
      setCornerRadius(14);
      setFontSize(52);
      setAlign('left');
      setShowLogo(true);
      setLogoDataUrl('');
      setLogoPosition('left');
      setLogoShape('rounded');
      setInEffect('slide_up');
      setOutEffect('slide_down');
      setInDurationMs(450);
      setOutDurationMs(380);
      setAutoHideSec(0);
      setPlacement('bottom_left');
      setTargetSlot('overlay_1');
    }
  }, [open, editingSource]);

  const previewTextConfig: TextSourceConfig = {
    kind: 'lower_third',
    title: title || 'Título del Anuncio',
    subtitle: subtitle || 'Subtítulo o mensaje informativo',
    fontFamily: 'Segoe UI',
    fontSize,
    color,
    subtitleColor,
    align,
    verticalAlign: 'middle',
    shadow: true,
    backgroundColor,
    backgroundOpacity,
    paddingX: 28,
    paddingY: 16,
    stylePreset,
    accentColor,
    cornerRadius,
    showLogo,
    logoDataUrl: logoDataUrl || undefined,
    logoPosition,
    logoShape,
    badgeText,
    inEffect,
    outEffect,
    inDurationMs,
    outDurationMs,
    autoHideSec,
  };

  useEffect(() => {
    if (!open) return;
    let raf = 0;
    const draw = (now: number) => {
      const canvas = previewCanvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.fillStyle = '#0B0E14';
          ctx.fillRect(0, 0, canvas.width, canvas.height);

          // Subtle broadcast grid backdrop in preview
          ctx.strokeStyle = 'rgba(255,255,255,0.04)';
          ctx.lineWidth = 1;
          for (let gx = 40; gx < canvas.width; gx += 40) {
            ctx.beginPath();
            ctx.moveTo(gx, 0);
            ctx.lineTo(gx, canvas.height);
            ctx.stroke();
          }

          const rect = getPlacementRect(placement);
          const w = canvas.width * rect.width;
          const h = canvas.height * rect.height;
          let x = canvas.width * rect.x;
          let y = canvas.height * rect.y;
          let alpha = 1;
          let scale = 1;
          let wipe = 1;

          const anim = animPreviewRef.current;
          if (anim) {
            const dur = anim.phase === 'in' ? inDurationMs : outDurationMs;
            const raw = Math.min(1, (now - anim.start) / Math.max(80, dur));
            const eased = 1 - Math.pow(1 - raw, 3);
            const v = anim.phase === 'in' ? eased : 1 - eased;
            const eff = anim.phase === 'in' ? inEffect : outEffect;

            if (eff === 'fade') alpha = v;
            else if (eff === 'slide_up') y += (1 - v) * (canvas.height - y + 20);
            else if (eff === 'slide_down') y -= (1 - v) * (y + h + 20);
            else if (eff === 'slide_left') x -= (1 - v) * (x + w + 20);
            else if (eff === 'slide_right') x += (1 - v) * (canvas.width - x + 20);
            else if (eff === 'zoom') {
              scale = 0.65 + 0.35 * v;
              alpha = v;
            } else if (eff === 'wipe') {
              wipe = v;
            }

            if (raw >= 1) {
              animPreviewRef.current =
                anim.phase === 'in' ? { phase: 'out', start: now + 350 } : null;
            }
          }

          const fakeSource: MediaSource = {
            id: 'preview_banner',
            name,
            type: 'text',
            textConfig: previewTextConfig,
            audio: {
              enabled: false,
              volume: 1,
              gainDb: 0,
              pan: 0,
              muted: true,
              audioFollowVideo: true,
              outputDeviceId: 'default',
            },
            playback: {
              playing: false,
              loop: false,
              currentTime: 0,
              duration: 0,
              autoPlayOnProgram: false,
              pauseOnExitProgram: false,
            },
            status: 'ready',
          };

          ctx.save();
          ctx.globalAlpha = alpha;
          if (wipe < 1) {
            ctx.beginPath();
            ctx.rect(x, y, w * wipe, h);
            ctx.clip();
          }
          ctx.translate(x + w * 0.5, y + h * 0.5);
          ctx.scale(scale, scale);
          ctx.translate(-w * 0.5, -h * 0.5);
          renderSourceIntoRect(ctx, fakeSource, w, h);
          ctx.restore();
        }
      }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  });

  if (!open) return null;

  const handleUploadLogo = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setLogoDataUrl(reader.result);
        setShowLogo(true);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSave = () => {
    const finalName = name.trim() || title.trim() || 'Cinta / Anuncio';
    const src: MediaSource = {
      id: editingSource?.id || `src_banner_${Date.now()}`,
      name: finalName,
      type: 'text',
      textConfig: {
        ...previewTextConfig,
        title: title.trim() || 'Título del Anuncio',
        subtitle: subtitle.trim(),
      },
      audio: editingSource?.audio || {
        enabled: false,
        volume: 1,
        gainDb: 0,
        pan: 0,
        muted: true,
        audioFollowVideo: true,
        outputDeviceId: 'default',
      },
      playback: editingSource?.playback || {
        playing: false,
        loop: false,
        currentTime: 0,
        duration: 0,
        autoPlayOnProgram: false,
        pauseOnExitProgram: false,
      },
      status: 'ready',
    };
    onSaveBanner(src, targetSlot, getPlacementRect(placement));
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
      <div className="w-full max-w-4xl bg-[#161920] border border-[#323744] rounded-xs shadow-2xl flex flex-col max-h-[92vh] overflow-hidden">
        {/* Encabezado */}
        <div className="px-4 py-3 bg-[#1D2129] border-b border-[#2D323D] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#F97316]" />
            <div>
              <h2 className="text-sm font-bold text-white">
                Creador Moderno de Cintas y Anuncios Overlay
              </h2>
              <p className="text-xs text-[#9CA3AF]">
                Personaliza cintillos con logo o sin logo, estilos modernos y efectos de entrada y salida
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xs hover:bg-[#2B303D] text-[#9CA3AF] hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 grid grid-cols-1 lg:grid-cols-12 gap-4 text-xs">
          {/* Columna izquierda: Vista previa en tiempo real + Logo */}
          <div className="lg:col-span-5 space-y-3">
            <div className="bg-[#0E1015] border border-[#2C313D] rounded-xs overflow-hidden">
              <div className="px-2.5 py-1.5 bg-[#1B1F27] border-b border-[#2C313D] flex items-center justify-between">
                <span className="text-[11px] font-bold text-[#E5E7EB]">
                  Vista Previa 16:9
                </span>
                <button
                  type="button"
                  onClick={() => {
                    animPreviewRef.current = {
                      phase: 'in',
                      start: performance.now(),
                    };
                  }}
                  className="flex items-center gap-1 px-2 py-0.5 rounded-xs bg-[#EA580C] hover:bg-[#DC2626] text-white text-[10px] font-bold"
                >
                  <Play className="w-3 h-3 fill-current" />
                  <span>Probar Entrada / Salida</span>
                </button>
              </div>
              <canvas
                ref={previewCanvasRef}
                width={640}
                height={360}
                className="w-full aspect-video block bg-[#0B0E14]"
              />
            </div>

            {/* Opción Con Logo / Sin Logo */}
            <div className="bg-[#12141A] border border-[#2A2F3B] rounded-xs p-3 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-white flex items-center gap-1.5">
                  <ImageIcon className="w-3.5 h-3.5 text-[#F97316]" />
                  Logotipo en la Cinta
                </span>
                <div className="flex items-center bg-[#0B0D12] border border-[#2C313D] rounded-xs p-0.5 text-[11px]">
                  <button
                    type="button"
                    onClick={() => setShowLogo(true)}
                    className={`px-2 py-0.5 rounded-xs font-semibold ${
                      showLogo ? 'bg-[#16A34A] text-white' : 'text-[#9CA3AF]'
                    }`}
                  >
                    Con Logo
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowLogo(false)}
                    className={`px-2 py-0.5 rounded-xs font-semibold ${
                      !showLogo ? 'bg-[#EA580C] text-white' : 'text-[#9CA3AF]'
                    }`}
                  >
                    Sin Logo
                  </button>
                </div>
              </div>

              {showLogo && (
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) handleUploadLogo(file);
                        e.target.value = '';
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="flex-1 flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-xs bg-[#222631] hover:bg-[#2D3342] border border-[#353C4C] text-white font-semibold"
                    >
                      <Upload className="w-3.5 h-3.5 text-[#F97316]" />
                      <span>{logoDataUrl ? 'Cambiar Logo Local' : 'Subir Logo (PNG / JPG / SVG)'}</span>
                    </button>
                    {logoDataUrl && (
                      <button
                        type="button"
                        onClick={() => setLogoDataUrl('')}
                        title="Quitar imagen de logo"
                        className="p-1.5 rounded-xs bg-[#262A35] hover:bg-[#DC2626] text-[#CBD5E1] hover:text-white"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <label className="flex flex-col gap-1 text-[11px] text-[#9CA3AF]">
                      Posición del Logo
                      <select
                        value={logoPosition}
                        onChange={(e) => setLogoPosition(e.target.value as 'left' | 'right')}
                        className="px-2 py-1 bg-[#0E1015] border border-[#2E3440] rounded-xs text-white"
                      >
                        <option value="left">Izquierda</option>
                        <option value="right">Derecha</option>
                      </select>
                    </label>
                    <label className="flex flex-col gap-1 text-[11px] text-[#9CA3AF]">
                      Forma del Logo
                      <select
                        value={logoShape}
                        onChange={(e) =>
                          setLogoShape(e.target.value as 'rounded' | 'circle' | 'square')
                        }
                        className="px-2 py-1 bg-[#0E1015] border border-[#2E3440] rounded-xs text-white"
                      >
                        <option value="rounded">Esquinas redondeadas</option>
                        <option value="circle">Circular</option>
                        <option value="square">Cuadrado</option>
                      </select>
                    </label>
                  </div>
                </div>
              )}
            </div>

            {/* Efectos de Entrada y Salida */}
            <div className="bg-[#12141A] border border-[#2A2F3B] rounded-xs p-3 space-y-2">
              <div className="font-semibold text-white">
                Animación de Entrada y Salida (Overlay)
              </div>
              <div className="grid grid-cols-2 gap-2">
                <label className="flex flex-col gap-1 text-[11px] text-[#9CA3AF]">
                  Efecto de Entrada
                  <select
                    value={inEffect}
                    onChange={(e) => setInEffect(e.target.value as OverlayEffectType)}
                    className="px-2 py-1 bg-[#0E1015] border border-[#2E3440] rounded-xs text-white"
                  >
                    {EFFECT_OPTIONS.map((ef) => (
                      <option key={ef.id} value={ef.id}>
                        {ef.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="flex flex-col gap-1 text-[11px] text-[#9CA3AF]">
                  Duración Entrada (ms)
                  <input
                    type="number"
                    min={80}
                    max={3000}
                    step={50}
                    value={inDurationMs}
                    onChange={(e) =>
                      setInDurationMs(Math.max(80, Math.min(3000, Number(e.target.value) || 400)))
                    }
                    className="px-2 py-1 bg-[#0E1015] border border-[#2E3440] rounded-xs text-white font-mono-tabular"
                  />
                </label>

                <label className="flex flex-col gap-1 text-[11px] text-[#9CA3AF]">
                  Efecto de Salida
                  <select
                    value={outEffect}
                    onChange={(e) => setOutEffect(e.target.value as OverlayEffectType)}
                    className="px-2 py-1 bg-[#0E1015] border border-[#2E3440] rounded-xs text-white"
                  >
                    {EFFECT_OPTIONS.map((ef) => (
                      <option key={ef.id} value={ef.id}>
                        {ef.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="flex flex-col gap-1 text-[11px] text-[#9CA3AF]">
                  Duración Salida (ms)
                  <input
                    type="number"
                    min={80}
                    max={3000}
                    step={50}
                    value={outDurationMs}
                    onChange={(e) =>
                      setOutDurationMs(Math.max(80, Math.min(3000, Number(e.target.value) || 350)))
                    }
                    className="px-2 py-1 bg-[#0E1015] border border-[#2E3440] rounded-xs text-white font-mono-tabular"
                  />
                </label>
              </div>

              <label className="flex items-center justify-between gap-2 text-[11px] text-[#9CA3AF] pt-1">
                <span>Auto-ocultar después de (seg, 0 = manual):</span>
                <input
                  type="number"
                  min={0}
                  max={300}
                  value={autoHideSec}
                  onChange={(e) => setAutoHideSec(Math.max(0, Number(e.target.value) || 0))}
                  className="w-20 px-2 py-1 bg-[#0E1015] border border-[#2E3440] rounded-xs text-white font-mono-tabular text-right"
                />
              </label>
            </div>
          </div>

          {/* Columna derecha: Contenido y Estilo */}
          <div className="lg:col-span-7 space-y-3">
            <div className="bg-[#12141A] border border-[#2A2F3B] rounded-xs p-3 space-y-2.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <label className="flex flex-col gap-1 text-[11px] text-[#9CA3AF]">
                  Nombre de la Entrada
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Ej. Cinta Principal"
                    className="px-2.5 py-1.5 bg-[#0E1015] border border-[#2E3440] rounded-xs text-white"
                  />
                </label>

                <label className="flex flex-col gap-1 text-[11px] text-[#9CA3AF]">
                  Etiqueta Superior (Opcional)
                  <input
                    type="text"
                    value={badgeText}
                    onChange={(e) => setBadgeText(e.target.value)}
                    placeholder="Ej. AVISO, EN VIVO (o dejar vacío)"
                    className="px-2.5 py-1.5 bg-[#0E1015] border border-[#2E3440] rounded-xs text-white"
                  />
                </label>
              </div>

              <label className="flex flex-col gap-1 text-[11px] text-[#9CA3AF]">
                Título Principal del Anuncio
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Escribe el texto principal..."
                  className="px-2.5 py-1.5 bg-[#0E1015] border border-[#2E3440] rounded-xs text-white"
                />
              </label>

              <label className="flex flex-col gap-1 text-[11px] text-[#9CA3AF]">
                Subtítulo / Información secundaria
                <input
                  type="text"
                  value={subtitle}
                  onChange={(e) => setSubtitle(e.target.value)}
                  placeholder="Escribe un subtítulo opcional..."
                  className="px-2.5 py-1.5 bg-[#0E1015] border border-[#2E3440] rounded-xs text-white"
                />
              </label>
            </div>

            {/* Estilo Moderno Personalizable */}
            <div className="bg-[#12141A] border border-[#2A2F3B] rounded-xs p-3 space-y-2.5">
              <div className="font-semibold text-white">Diseño y Colores Modernos</div>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
                {STYLE_PRESETS.map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => setStylePreset(st.id)}
                    className={`px-2 py-1.5 rounded-xs border text-[11px] font-semibold transition-colors ${
                      stylePreset === st.id
                        ? 'bg-[#EA580C] border-[#F97316] text-white'
                        : 'bg-[#191D25] border-[#2C313D] text-[#CBD5E1] hover:bg-[#232834]'
                    }`}
                  >
                    {st.label}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
                <label className="flex flex-col gap-1 text-[11px] text-[#9CA3AF]">
                  Fondo
                  <input
                    type="color"
                    value={backgroundColor}
                    onChange={(e) => setBackgroundColor(e.target.value)}
                    className="h-8 w-full bg-[#0E1015] border border-[#2E3440] rounded-xs cursor-pointer"
                  />
                </label>
                <label className="flex flex-col gap-1 text-[11px] text-[#9CA3AF]">
                  Color Acento
                  <input
                    type="color"
                    value={accentColor}
                    onChange={(e) => setAccentColor(e.target.value)}
                    className="h-8 w-full bg-[#0E1015] border border-[#2E3440] rounded-xs cursor-pointer"
                  />
                </label>
                <label className="flex flex-col gap-1 text-[11px] text-[#9CA3AF]">
                  Texto Título
                  <input
                    type="color"
                    value={color}
                    onChange={(e) => setColor(e.target.value)}
                    className="h-8 w-full bg-[#0E1015] border border-[#2E3440] rounded-xs cursor-pointer"
                  />
                </label>
                <label className="flex flex-col gap-1 text-[11px] text-[#9CA3AF]">
                  Texto Subtítulo
                  <input
                    type="color"
                    value={subtitleColor}
                    onChange={(e) => setSubtitleColor(e.target.value)}
                    className="h-8 w-full bg-[#0E1015] border border-[#2E3440] rounded-xs cursor-pointer"
                  />
                </label>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
                <label className="flex flex-col gap-1 text-[11px] text-[#9CA3AF]">
                  Opacidad ({Math.round(backgroundOpacity * 100)}%)
                  <input
                    type="range"
                    min={0.1}
                    max={1}
                    step={0.05}
                    value={backgroundOpacity}
                    onChange={(e) => setBackgroundOpacity(parseFloat(e.target.value))}
                    className="studio-slider"
                  />
                </label>
                <label className="flex flex-col gap-1 text-[11px] text-[#9CA3AF]">
                  Redondeado ({cornerRadius}px)
                  <input
                    type="range"
                    min={0}
                    max={30}
                    step={1}
                    value={cornerRadius}
                    onChange={(e) => setCornerRadius(parseInt(e.target.value, 10))}
                    className="studio-slider"
                  />
                </label>
                <label className="flex flex-col gap-1 text-[11px] text-[#9CA3AF]">
                  Tamaño Texto ({fontSize})
                  <input
                    type="range"
                    min={28}
                    max={88}
                    step={2}
                    value={fontSize}
                    onChange={(e) => setFontSize(parseInt(e.target.value, 10))}
                    className="studio-slider"
                  />
                </label>
                <label className="flex flex-col gap-1 text-[11px] text-[#9CA3AF]">
                  Alineación Texto
                  <select
                    value={align}
                    onChange={(e) => setAlign(e.target.value as 'left' | 'center' | 'right')}
                    className="px-2 py-1 bg-[#0E1015] border border-[#2E3440] rounded-xs text-white"
                  >
                    <option value="left">Izquierda</option>
                    <option value="center">Centro</option>
                    <option value="right">Derecha</option>
                  </select>
                </label>
              </div>
            </div>

            {/* Ubicación y Canal Overlay */}
            <div className="bg-[#12141A] border border-[#2A2F3B] rounded-xs p-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="flex flex-col gap-1 text-[11px] text-[#9CA3AF]">
                Ubicación en Pantalla
                <select
                  value={placement}
                  onChange={(e) => setPlacement(e.target.value as PlacementPreset)}
                  className="px-2 py-1.5 bg-[#0E1015] border border-[#2E3440] rounded-xs text-white"
                >
                  <option value="bottom_left">Cinta Inferior Izquierda</option>
                  <option value="bottom_center">Cinta Inferior Centrada</option>
                  <option value="bottom_full">Cinta Ancha Inferior</option>
                  <option value="top_banner">Anuncio Superior</option>
                </select>
              </label>

              <label className="flex flex-col gap-1 text-[11px] text-[#9CA3AF]">
                Al guardar, asignar a:
                <select
                  value={targetSlot}
                  onChange={(e) =>
                    setTargetSlot(
                      e.target.value as
                        | 'overlay_1'
                        | 'overlay_2'
                        | 'overlay_3'
                        | 'overlay_4'
                        | 'input_only'
                    )
                  }
                  className="px-2 py-1.5 bg-[#0E1015] border border-[#2E3440] rounded-xs text-white"
                >
                  <option value="overlay_1">Canal Overlay 1 (y mostrar ahora)</option>
                  <option value="overlay_2">Canal Overlay 2 (y mostrar ahora)</option>
                  <option value="overlay_3">Canal Overlay 3 (y mostrar ahora)</option>
                  <option value="overlay_4">Canal Overlay 4 (y mostrar ahora)</option>
                  <option value="input_only">Solo guardar en Entradas</option>
                </select>
              </label>
            </div>
          </div>
        </div>

        {/* Pie */}
        <div className="px-4 py-3 bg-[#1D2129] border-t border-[#2D323D] flex items-center justify-between gap-2">
          <span className="text-[11px] text-[#9CA3AF] flex items-center gap-1.5">
            <Layers className="w-3.5 h-3.5 text-[#22C55E]" />
            Puedes activar o quitar la cinta en vivo usando los botones 1, 2, 3 o 4 en cada entrada.
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 rounded-xs bg-[#262B36] hover:bg-[#323846] text-xs font-semibold text-[#E5E7EB]"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="px-4 py-1.5 rounded-xs bg-[#16A34A] hover:bg-[#15803D] text-xs font-bold text-white"
            >
              {editingSource ? 'Actualizar Cinta' : 'Crear Cinta Overlay'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
