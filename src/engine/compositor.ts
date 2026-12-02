import {
  MediaSource,
  OverlayEffectType,
  Scene,
  SceneLayer,
  TransitionType,
} from '../types/studio';
import { mediaRegistry } from './mediaRegistry';

export interface AnimatedOverlayEntry {
  layer: SceneLayer;
  effect: OverlayEffectType;
  phase: 'in' | 'active' | 'out';
  progress: number; // 0..1
}

const logoImageCache = new Map<string, HTMLImageElement>();

function getCachedLogoImage(dataUrl: string): HTMLImageElement | null {
  if (!dataUrl) return null;
  let img = logoImageCache.get(dataUrl);
  if (!img) {
    img = new Image();
    img.src = dataUrl;
    logoImageCache.set(dataUrl, img);
  }
  return img.complete && img.naturalWidth > 0 ? img : null;
}

function easeOutCubic(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return 1 - Math.pow(1 - c, 3);
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  if (!text) return [];
  const paragraphs = text.split('\n');
  const lines: string[] = [];
  for (const paragraph of paragraphs) {
    const words = paragraph.split(/\s+/);
    let current = '';
    for (const word of words) {
      const test = current ? `${current} ${word}` : word;
      if (ctx.measureText(test).width > maxWidth && current) {
        lines.push(current);
        current = word;
      } else {
        current = test;
      }
    }
    if (current) lines.push(current);
  }
  return lines;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function formatClockTime(secondsTotal: number): string {
  const s = Math.max(0, Math.floor(secondsTotal));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  if (hrs > 0) {
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function renderSourceIntoRect(
  ctx: CanvasRenderingContext2D,
  source: MediaSource,
  w: number,
  h: number,
  crop: { top: number; right: number; bottom: number; left: number } = { top: 0, right: 0, bottom: 0, left: 0 }
): void {
  const asset = mediaRegistry.getAsset(source.id);

  const cam = source.cameraConfig;
  const hasCamTransform = Boolean(
    cam &&
      (cam.mirrorX ||
        cam.flipY ||
        (cam.brightness !== undefined && cam.brightness !== 1) ||
        (cam.contrast !== undefined && cam.contrast !== 1))
  );

  // 1. Video / Live Stream / Playlist video
  if (
    asset &&
    (asset.kind === 'video' || asset.kind === 'stream') &&
    asset.videoEl &&
    asset.videoEl.readyState >= 2 &&
    asset.videoEl.videoWidth > 0
  ) {
    const vw = asset.videoEl.videoWidth;
    const vh = asset.videoEl.videoHeight;
    const sx = vw * crop.left;
    const sy = vh * crop.top;
    const sw = Math.max(1, vw * (1 - crop.left - crop.right));
    const sh = Math.max(1, vh * (1 - crop.top - crop.bottom));
    if (hasCamTransform && cam) {
      ctx.save();
      const b = cam.brightness ?? 1;
      const c = cam.contrast ?? 1;
      if (b !== 1 || c !== 1) {
        ctx.filter = `brightness(${b}) contrast(${c})`;
      }
      ctx.translate(cam.mirrorX ? w : 0, cam.flipY ? h : 0);
      ctx.scale(cam.mirrorX ? -1 : 1, cam.flipY ? -1 : 1);
      ctx.drawImage(asset.videoEl, sx, sy, sw, sh, 0, 0, w, h);
      ctx.restore();
    } else {
      ctx.drawImage(asset.videoEl, sx, sy, sw, sh, 0, 0, w, h);
    }
    return;
  }

  // 2. Image / Playlist image / MJPEG camera stream
  if (asset && asset.kind === 'image' && asset.imageEl && asset.imageEl.complete && asset.imageEl.naturalWidth > 0) {
    const iw = asset.imageEl.naturalWidth;
    const ih = asset.imageEl.naturalHeight;
    const sx = iw * crop.left;
    const sy = ih * crop.top;
    const sw = Math.max(1, iw * (1 - crop.left - crop.right));
    const sh = Math.max(1, ih * (1 - crop.top - crop.bottom));
    if (hasCamTransform && cam) {
      ctx.save();
      const b = cam.brightness ?? 1;
      const c = cam.contrast ?? 1;
      if (b !== 1 || c !== 1) {
        ctx.filter = `brightness(${b}) contrast(${c})`;
      }
      ctx.translate(cam.mirrorX ? w : 0, cam.flipY ? h : 0);
      ctx.scale(cam.mirrorX ? -1 : 1, cam.flipY ? -1 : 1);
      ctx.drawImage(asset.imageEl, sx, sy, sw, sh, 0, 0, w, h);
      ctx.restore();
    } else {
      ctx.drawImage(asset.imageEl, sx, sy, sw, sh, 0, 0, w, h);
    }
    return;
  }

  // 3. Color / Gradient
  if (source.type === 'color' && source.colorConfig) {
    const cfg = source.colorConfig;
    if (cfg.mode === 'solid') {
      ctx.fillStyle = cfg.colorA;
      ctx.fillRect(0, 0, w, h);
    } else {
      const rad = (cfg.angleDeg * Math.PI) / 180;
      const dx = Math.cos(rad) * w * 0.5;
      const dy = Math.sin(rad) * h * 0.5;
      const grad = ctx.createLinearGradient(w * 0.5 - dx, h * 0.5 - dy, w * 0.5 + dx, h * 0.5 + dy);
      grad.addColorStop(0, cfg.colorA);
      grad.addColorStop(1, cfg.colorB);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
    }
    return;
  }

  // 4. Text & Modern Customizable Banner / Lower-Third (with or without Logo)
  if (source.type === 'text' && source.textConfig) {
    const t = source.textConfig;
    const scale = w / 1200;

    if (t.stylePreset) {
      const radius = (t.cornerRadius ?? 14) * scale;
      const accent = t.accentColor || '#F97316';
      const style = t.stylePreset;
      const hasLogo = Boolean(t.showLogo);
      const logoRight = t.logoPosition === 'right';

      ctx.save();
      if (t.shadow) {
        ctx.shadowColor = 'rgba(0, 0, 0, 0.65)';
        ctx.shadowBlur = 22 * scale;
        ctx.shadowOffsetX = 0;
        ctx.shadowOffsetY = 8 * scale;
      }

      // Container Background
      drawRoundedRect(ctx, 0, 0, w, h, radius);
      if (style === 'gradient_event') {
        const grad = ctx.createLinearGradient(0, 0, w, h);
        grad.addColorStop(0, t.backgroundColor || '#0F172A');
        grad.addColorStop(1, accent);
        ctx.globalAlpha *= Math.max(0.15, t.backgroundOpacity);
        ctx.fillStyle = grad;
        ctx.fill();
      } else {
        ctx.globalAlpha *= t.backgroundOpacity;
        ctx.fillStyle = t.backgroundColor || '#11151E';
        ctx.fill();
      }
      ctx.restore();

      // Subtle border / accent bar depending on modern stylePreset
      ctx.save();
      if (style === 'glass_modern') {
        drawRoundedRect(ctx, 1, 1, w - 2, h - 2, Math.max(0, radius - 1));
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
        ctx.lineWidth = Math.max(1.5, 2.5 * scale);
        ctx.stroke();

        // Sleek accent stripe along left or bottom
        ctx.fillStyle = accent;
        const barW = Math.max(4, 10 * scale);
        drawRoundedRect(
          ctx,
          logoRight ? w - barW : 0,
          h * 0.14,
          barW,
          h * 0.72,
          barW / 2
        );
        ctx.fill();
      } else if (style === 'broadcast_bar') {
        ctx.fillStyle = accent;
        const stripW = Math.max(6, 14 * scale);
        ctx.fillRect(logoRight ? w - stripW : 0, 0, stripW, h);
        ctx.fillRect(0, h - Math.max(3, 5 * scale), w, Math.max(3, 5 * scale));
      } else if (style === 'minimal_clean') {
        ctx.fillStyle = accent;
        ctx.fillRect(w * 0.04, h - Math.max(3, 5 * scale), w * 0.92, Math.max(3, 5 * scale));
      } else if (style === 'neon_dark') {
        drawRoundedRect(ctx, 2 * scale, 2 * scale, w - 4 * scale, h - 4 * scale, radius);
        ctx.strokeStyle = accent;
        ctx.lineWidth = Math.max(2, 4 * scale);
        ctx.stroke();
      }
      ctx.restore();

      // Logo slot (if showLogo === true)
      const outerPadX = Math.max(12, (t.paddingX || 26) * scale);
      const outerPadY = Math.max(8, (t.paddingY || 14) * scale);
      const logoBoxSize = hasLogo ? Math.min(h - outerPadY * 2, w * 0.22) : 0;
      const logoGap = hasLogo ? Math.max(10, 20 * scale) : 0;

      if (hasLogo && logoBoxSize > 8) {
        const lx = logoRight ? w - outerPadX - logoBoxSize : outerPadX + 8 * scale;
        const ly = (h - logoBoxSize) * 0.5;
        const img = t.logoDataUrl ? getCachedLogoImage(t.logoDataUrl) : null;

        ctx.save();
        if (t.logoShape === 'circle') {
          ctx.beginPath();
          ctx.arc(lx + logoBoxSize * 0.5, ly + logoBoxSize * 0.5, logoBoxSize * 0.5, 0, Math.PI * 2);
          ctx.clip();
        } else if (t.logoShape !== 'square') {
          drawRoundedRect(ctx, lx, ly, logoBoxSize, logoBoxSize, 12 * scale);
          ctx.clip();
        }

        if (img) {
          ctx.drawImage(img, lx, ly, logoBoxSize, logoBoxSize);
        } else {
          // Clean geometric broadcast mark when logo toggle is ON and custom file not selected yet
          ctx.fillStyle = accent;
          ctx.fillRect(lx, ly, logoBoxSize, logoBoxSize);
          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath();
          ctx.moveTo(lx + logoBoxSize * 0.36, ly + logoBoxSize * 0.28);
          ctx.lineTo(lx + logoBoxSize * 0.74, ly + logoBoxSize * 0.5);
          ctx.lineTo(lx + logoBoxSize * 0.36, ly + logoBoxSize * 0.72);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      }

      // Text region
      const textStartX = logoRight
        ? outerPadX
        : outerPadX + (hasLogo ? logoBoxSize + logoGap + 8 * scale : 8 * scale);
      const textMaxW = Math.max(
        40,
        w - outerPadX * 2 - (hasLogo ? logoBoxSize + logoGap + 8 * scale : 8 * scale)
      );

      ctx.save();
      if (t.shadow) {
        ctx.shadowColor = 'rgba(0,0,0,0.65)';
        ctx.shadowBlur = 8 * scale;
      }

      const hasBadge = Boolean(t.badgeText && t.badgeText.trim());
      const badgeSize = Math.max(9, Math.min(20, t.fontSize * (h / 450) * 0.38));
      const titleSize = Math.max(12, t.fontSize * (h / 450));
      const subSize = Math.max(10, titleSize * 0.54);

      ctx.font = `700 ${titleSize}px "${t.fontFamily || 'Segoe UI'}", sans-serif`;
      const titleLines = wrapText(ctx, t.title, textMaxW);
      ctx.font = `500 ${subSize}px "${t.fontFamily || 'Segoe UI'}", sans-serif`;
      const subLines = wrapText(ctx, t.subtitle, textMaxW);

      const badgeH = hasBadge ? badgeSize * 1.45 + 4 * scale : 0;
      const titleLH = titleSize * 1.15;
      const subLH = subSize * 1.25;
      const gap = titleLines.length > 0 && subLines.length > 0 ? 5 * scale : 0;
      const totalH = badgeH + titleLines.length * titleLH + subLines.length * subLH + gap;

      let yCursor = (h - totalH) * 0.5;
      if (t.verticalAlign === 'top') yCursor = outerPadY;
      else if (t.verticalAlign === 'bottom') yCursor = h - totalH - outerPadY;

      const anchorX =
        t.align === 'left'
          ? textStartX
          : t.align === 'right'
          ? textStartX + textMaxW
          : textStartX + textMaxW * 0.5;

      ctx.textAlign = t.align;
      ctx.textBaseline = 'top';

      if (hasBadge) {
        ctx.font = `700 ${badgeSize}px "${t.fontFamily || 'Segoe UI'}", sans-serif`;
        ctx.fillStyle = accent;
        ctx.fillText(t.badgeText!.trim().toUpperCase(), anchorX, yCursor);
        yCursor += badgeH;
      }

      ctx.font = `700 ${titleSize}px "${t.fontFamily || 'Segoe UI'}", sans-serif`;
      ctx.fillStyle = t.color;
      for (const line of titleLines) {
        ctx.fillText(line, anchorX, yCursor);
        yCursor += titleLH;
      }

      yCursor += gap;
      ctx.font = `500 ${subSize}px "${t.fontFamily || 'Segoe UI'}", sans-serif`;
      ctx.fillStyle = t.subtitleColor;
      for (const line of subLines) {
        ctx.fillText(line, anchorX, yCursor);
        yCursor += subLH;
      }

      ctx.restore();
      return;
    }

    const padX = t.paddingX * scale;
    const padY = t.paddingY * scale;

    if (t.backgroundOpacity > 0) {
      ctx.save();
      ctx.globalAlpha *= t.backgroundOpacity;
      ctx.fillStyle = t.backgroundColor;
      drawRoundedRect(ctx, 0, 0, w, h, 10 * scale);
      ctx.fill();
      ctx.restore();
    }

    ctx.save();
    if (t.shadow) {
      ctx.shadowColor = 'rgba(0, 0, 0, 0.78)';
      ctx.shadowBlur = 12 * scale;
      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = 3 * scale;
    }

    const titleSize = Math.max(12, t.fontSize * (h / 450));
    const subSize = Math.max(10, titleSize * 0.52);

    ctx.font = `700 ${titleSize}px "${t.fontFamily}", sans-serif`;
    ctx.textAlign = t.align;
    ctx.textBaseline = 'top';

    const maxTextW = Math.max(40, w - padX * 2);
    const titleLines = wrapText(ctx, t.title, maxTextW);

    ctx.font = `500 ${subSize}px "${t.fontFamily}", sans-serif`;
    const subLines = wrapText(ctx, t.subtitle, maxTextW);

    const titleLH = titleSize * 1.18;
    const subLH = subSize * 1.32;
    const gap = titleLines.length > 0 && subLines.length > 0 ? 10 * scale : 0;
    const totalH = titleLines.length * titleLH + subLines.length * subLH + gap;

    let startY = padY;
    if (t.verticalAlign === 'middle') {
      startY = (h - totalH) * 0.5;
    } else if (t.verticalAlign === 'bottom') {
      startY = h - totalH - padY;
    }

    const anchorX =
      t.align === 'left' ? padX : t.align === 'right' ? w - padX : w * 0.5;

    ctx.font = `700 ${titleSize}px "${t.fontFamily}", sans-serif`;
    ctx.fillStyle = t.color;
    let yCursor = startY;
    for (const line of titleLines) {
      ctx.fillText(line, anchorX, yCursor);
      yCursor += titleLH;
    }

    yCursor += gap;
    ctx.font = `500 ${subSize}px "${t.fontFamily}", sans-serif`;
    ctx.fillStyle = t.subtitleColor;
    for (const line of subLines) {
      ctx.fillText(line, anchorX, yCursor);
      yCursor += subLH;
    }
    ctx.restore();
    return;
  }

  // 5. Clock / Countdown / Target Hour / Stopwatch
  if (source.type === 'clock' && source.clockConfig) {
    const c = source.clockConfig;
    const scale = Math.min(w / 700, h / 350);

    if (c.backgroundOpacity > 0) {
      ctx.save();
      ctx.globalAlpha *= c.backgroundOpacity;
      ctx.fillStyle = c.backgroundColor;
      drawRoundedRect(ctx, 0, 0, w, h, 14 * scale);
      ctx.fill();
      ctx.restore();
    }

    let displayTime = '';
    let activeSecondsLeft = c.remainingSeconds;
    let totalCountdown = Math.max(1, c.countdownSeconds);

    if (c.mode === 'clock') {
      const now = new Date();
      let hrs = now.getHours();
      const suffix = !c.format24h ? (hrs >= 12 ? ' PM' : ' AM') : '';
      if (!c.format24h) hrs = hrs % 12 || 12;
      const mins = String(now.getMinutes()).padStart(2, '0');
      const secs = String(now.getSeconds()).padStart(2, '0');
      displayTime = c.showSeconds
        ? `${String(hrs).padStart(2, '0')}:${mins}:${secs}${suffix}`
        : `${String(hrs).padStart(2, '0')}:${mins}${suffix}`;
    } else if (c.mode === 'target_time' && c.targetTimeHHMM) {
      const [th, tm] = c.targetTimeHHMM.split(':').map((n) => parseInt(n, 10) || 0);
      const now = new Date();
      const target = new Date(now);
      target.setHours(th, tm, 0, 0);
      if (target.getTime() <= now.getTime()) {
        // If already passed, count to 0 (or if >12h ago assume tomorrow)
        if (now.getTime() - target.getTime() > 12 * 3600 * 1000) {
          target.setDate(target.getDate() + 1);
        }
      }
      activeSecondsLeft = Math.max(0, Math.ceil((target.getTime() - now.getTime()) / 1000));
      totalCountdown = Math.max(totalCountdown, activeSecondsLeft || 1);
      displayTime =
        activeSecondsLeft === 0 && c.endMessage
          ? c.endMessage
          : formatClockTime(activeSecondsLeft);
    } else if (c.mode === 'countdown') {
      activeSecondsLeft = c.remainingSeconds;
      displayTime =
        c.remainingSeconds === 0 && c.endMessage
          ? c.endMessage
          : formatClockTime(c.remainingSeconds);
    } else {
      displayTime = formatClockTime(c.elapsedSeconds);
    }

    let digitColor = c.color;
    if (
      (c.mode === 'countdown' || c.mode === 'target_time') &&
      c.alertLastSeconds &&
      c.alertLastSeconds > 0 &&
      activeSecondsLeft <= c.alertLastSeconds
    ) {
      digitColor = activeSecondsLeft <= 10 ? '#EF4444' : '#F59E0B';
    }

    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#CBD5E1';
    const labelSize = Math.max(11, 22 * scale);
    ctx.font = `600 ${labelSize}px "Segoe UI", system-ui, sans-serif`;
    if (c.label) {
      ctx.fillText(c.label.toUpperCase(), w * 0.5, h * 0.26);
    }

    const isEndText =
      (c.mode === 'countdown' || c.mode === 'target_time') &&
      activeSecondsLeft === 0 &&
      Boolean(c.endMessage);
    const timeSize = Math.max(18, (isEndText ? c.fontSize * 0.55 : c.fontSize) * scale);
    ctx.font = isEndText
      ? `700 ${timeSize}px "${c.fontFamily || 'Segoe UI'}", system-ui, sans-serif`
      : `700 ${timeSize}px "Cascadia Mono", "Consolas", monospace`;
    ctx.fillStyle = digitColor;
    ctx.shadowColor = 'rgba(0,0,0,0.65)';
    ctx.shadowBlur = 10 * scale;
    ctx.fillText(
      displayTime,
      w * 0.5,
      c.label ? (c.showProgressBar ? h * 0.54 : h * 0.6) : h * 0.5
    );

    // Optional progress bar for countdowns
    if (c.showProgressBar && (c.mode === 'countdown' || c.mode === 'target_time')) {
      const barW = w * 0.72;
      const barH = Math.max(4, 10 * scale);
      const barX = (w - barW) * 0.5;
      const barY = h * 0.8;
      const ratio = Math.max(0, Math.min(1, activeSecondsLeft / totalCountdown));
      ctx.shadowBlur = 0;
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      drawRoundedRect(ctx, barX, barY, barW, barH, barH / 2);
      ctx.fill();
      ctx.fillStyle = c.accentColor || digitColor;
      if (ratio > 0) {
        drawRoundedRect(ctx, barX, barY, barW * ratio, barH, barH / 2);
        ctx.fill();
      }
    }
    ctx.restore();
    return;
  }

  // 6. Presentation slide
  if (source.type === 'presentation' && source.presentationConfig) {
    const slides = source.presentationConfig.slides;
    const slide = slides[source.presentationConfig.currentIndex];
    if (slide) {
      if (slide.imageUrl || slide.blobKey) {
        const img = mediaRegistry.getSlideImage(slide.imageUrl || '', slide.blobKey);
        if (img && img.complete && img.naturalWidth > 0) {
          ctx.drawImage(img, 0, 0, w, h);
          return;
        }
      }
      // Text-based slide
      ctx.fillStyle = slide.backgroundColor || '#151821';
      ctx.fillRect(0, 0, w, h);
      const scale = w / 1280;
      ctx.save();
      ctx.fillStyle = slide.textColor || '#F8FAFC';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      const titleSize = Math.max(16, 56 * scale);
      ctx.font = `700 ${titleSize}px "Segoe UI", system-ui, sans-serif`;
      if (slide.title) {
        ctx.fillText(slide.title, w * 0.5, h * 0.24);
      }
      if (slide.body) {
        const bodySize = Math.max(12, 30 * scale);
        ctx.font = `400 ${bodySize}px "Segoe UI", system-ui, sans-serif`;
        const lines = wrapText(ctx, slide.body, w * 0.78);
        let y = h * 0.42;
        for (const line of lines) {
          ctx.fillText(line, w * 0.5, y);
          y += bodySize * 1.45;
        }
      }
      ctx.restore();
      return;
    }
  }

  // 7. Browser source / Offline Camera / Audio-only fallback plate
  ctx.fillStyle = '#181B22';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = '#2A2F3A';
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, w - 2, h - 2);

  ctx.fillStyle = '#94A3B8';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const labelFont = Math.max(12, Math.min(26, w * 0.024));
  ctx.font = `600 ${labelFont}px "Segoe UI", system-ui, sans-serif`;

  if (source.type === 'remote_cam') {
    const modeLabel =
      source.cameraConfig?.mode === 'vdo_ninja'
        ? 'VDO.Ninja / OBS.Ninja'
        : 'Cámara Móvil / WebRTC Link';
    ctx.fillText(`${source.name} — ${modeLabel}`, w * 0.5, h * 0.45);
    ctx.font = `400 ${labelFont * 0.72}px "Segoe UI", system-ui, sans-serif`;
    ctx.fillStyle = '#64748B';
    ctx.fillText(
      source.cameraConfig?.mode === 'vdo_ninja'
        ? source.cameraConfig?.vdoNinjaUrl
          ? 'Conectando directamente con OBS.Ninja / VDO.Ninja...'
          : 'Configura el link ?view=... de OBS.Ninja / VDO.Ninja en ajustes'
        : 'Esperando conexión desde el enlace QR / WebRTC en dispositivo remoto',
      w * 0.5,
      h * 0.56
    );
  } else if (source.type === 'ip_stream') {
    const proto = (source.cameraConfig?.mode || 'ndi').toUpperCase();
    ctx.fillText(`${source.name} (${proto}) — Esperando señal de red`, w * 0.5, h * 0.45);
    ctx.font = `400 ${labelFont * 0.72}px "Cascadia Mono", "Consolas", monospace`;
    ctx.fillStyle = '#64748B';
    ctx.fillText(
      source.cameraConfig?.ndiSourceName ||
        source.cameraConfig?.streamUrl ||
        'Configura la dirección SRT / NDI / WHEP / RTSP en ajustes',
      w * 0.5,
      h * 0.56
    );
  } else if (source.type === 'browser') {
    ctx.fillText(`Navegador Web: ${source.browserUrl || source.name}`, w * 0.5, h * 0.46);
    ctx.font = `400 ${labelFont * 0.72}px "Cascadia Mono", "Consolas", monospace`;
    ctx.fillStyle = '#64748B';
    ctx.fillText('Captura de ventana recomendada para contenido externo protegido', w * 0.5, h * 0.56);
  } else if (source.type === 'camera' || source.type === 'hdmi' || source.type === 'screen' || source.type === 'window') {
    ctx.fillText(`${source.name} — Esperando señal de dispositivo`, w * 0.5, h * 0.48);
    ctx.font = `400 ${labelFont * 0.72}px "Segoe UI", system-ui, sans-serif`;
    ctx.fillStyle = '#64748B';
    ctx.fillText('Active o reconecte la cámara desde sus ajustes', w * 0.5, h * 0.58);
  } else if (source.type === 'audio') {
    ctx.fillText(`Pista de Audio: ${source.name}`, w * 0.5, h * 0.5);
  } else {
    ctx.fillText(source.name, w * 0.5, h * 0.5);
  }
}

export function renderSceneToCanvas(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  scene: Scene | undefined,
  sourcesMap: Map<string, MediaSource>,
  overlays: SceneLayer[] = [],
  activeOverlayIds: string[] = [],
  selectedLayerId?: string | null,
  animatedOverlays?: AnimatedOverlayEntry[]
): void {
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = '#090A0D';
  ctx.fillRect(0, 0, width, height);

  if (scene) {
    const sorted = [...scene.layers].sort((a, b) => a.zIndex - b.zIndex);
    for (const layer of sorted) {
      if (!layer.visible) continue;
      const source = sourcesMap.get(layer.sourceId);
      if (!source) continue;

      const lx = layer.x * width;
      const ly = layer.y * height;
      const lw = layer.width * width;
      const lh = layer.height * height;

      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, layer.opacity));
      ctx.translate(lx + lw * 0.5, ly + lh * 0.5);
      if (layer.rotation !== 0) {
        ctx.rotate((layer.rotation * Math.PI) / 180);
      }
      ctx.translate(-lw * 0.5, -lh * 0.5);
      renderSourceIntoRect(ctx, source, lw, lh, layer.crop);
      ctx.restore();

      // Interactive transform outline in Preview mode
      if (selectedLayerId && layer.id === selectedLayerId) {
        ctx.save();
        ctx.translate(lx + lw * 0.5, ly + lh * 0.5);
        if (layer.rotation !== 0) {
          ctx.rotate((layer.rotation * Math.PI) / 180);
        }
        ctx.translate(-lw * 0.5, -lh * 0.5);

        ctx.strokeStyle = layer.locked ? '#94A3B8' : '#F97316';
        ctx.lineWidth = Math.max(2, width * 0.0025);
        ctx.setLineDash(layer.locked ? [8, 6] : []);
        ctx.strokeRect(0, 0, lw, lh);
        ctx.setLineDash([]);

        if (!layer.locked) {
          const handleSize = Math.max(10, width * 0.011);
          const handles = [
            [0, 0],
            [lw, 0],
            [0, lh],
            [lw, lh],
          ];
          ctx.fillStyle = '#FFFFFF';
          ctx.strokeStyle = '#EA580C';
          ctx.lineWidth = 2;
          for (const [hx, hy] of handles) {
            ctx.fillRect(hx - handleSize * 0.5, hy - handleSize * 0.5, handleSize, handleSize);
            ctx.strokeRect(hx - handleSize * 0.5, hy - handleSize * 0.5, handleSize, handleSize);
          }
        }
        ctx.restore();
      }
    }
  }

  // Render active & animated global overlays (with real Entry / Exit animations!)
  const entriesToDraw: AnimatedOverlayEntry[] =
    animatedOverlays && animatedOverlays.length > 0
      ? [...animatedOverlays].sort((a, b) => a.layer.zIndex - b.layer.zIndex)
      : overlays
          .filter((o) => activeOverlayIds.includes(o.id) && o.visible)
          .sort((a, b) => a.zIndex - b.zIndex)
          .map((layer) => ({
            layer,
            effect: 'cut' as OverlayEffectType,
            phase: 'active' as const,
            progress: 1,
          }));

  for (const entry of entriesToDraw) {
    const { layer, effect, phase, progress } = entry;
    if (!layer.visible) continue;
    const source = sourcesMap.get(layer.sourceId);
    if (!source) continue;

    // Visibility factor v: 0 = hidden, 1 = fully shown
    const rawT =
      phase === 'active'
        ? 1
        : phase === 'in'
        ? easeOutCubic(progress)
        : 1 - easeOutCubic(progress);
    const v = effect === 'cut' ? (phase === 'out' ? 0 : 1) : rawT;
    if (v <= 0.002) continue;

    let lx = layer.x * width;
    let ly = layer.y * height;
    const lw = layer.width * width;
    const lh = layer.height * height;
    let alpha = Math.max(0, Math.min(1, layer.opacity));
    let scaleFactor = 1;
    let wipeRatio = 1;

    if (phase !== 'active' && effect !== 'cut') {
      switch (effect) {
        case 'fade':
          alpha *= v;
          break;
        case 'slide_left':
          lx = lx - (1 - v) * (lx + lw + width * 0.05);
          alpha *= Math.min(1, v * 1.3);
          break;
        case 'slide_right':
          lx = lx + (1 - v) * (width - lx + width * 0.05);
          alpha *= Math.min(1, v * 1.3);
          break;
        case 'slide_up':
          ly = ly + (1 - v) * (height - ly + height * 0.05);
          alpha *= Math.min(1, v * 1.3);
          break;
        case 'slide_down':
          ly = ly - (1 - v) * (ly + lh + height * 0.05);
          alpha *= Math.min(1, v * 1.3);
          break;
        case 'zoom':
          scaleFactor = 0.65 + 0.35 * v;
          alpha *= v;
          break;
        case 'wipe':
          wipeRatio = v;
          break;
      }
    }

    ctx.save();
    ctx.globalAlpha = alpha;
    if (wipeRatio < 1) {
      ctx.beginPath();
      ctx.rect(lx, ly, lw * wipeRatio, lh);
      ctx.clip();
    }
    ctx.translate(lx + lw * 0.5, ly + lh * 0.5);
    if (layer.rotation !== 0) {
      ctx.rotate((layer.rotation * Math.PI) / 180);
    }
    if (scaleFactor !== 1) {
      ctx.scale(scaleFactor, scaleFactor);
    }
    ctx.translate(-lw * 0.5, -lh * 0.5);
    renderSourceIntoRect(ctx, source, lw, lh, layer.crop);
    ctx.restore();
  }
}

export function compositeTransition(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  fromCanvas: HTMLCanvasElement,
  toCanvas: HTMLCanvasElement,
  type: TransitionType,
  progress: number
): void {
  const t = Math.max(0, Math.min(1, progress));
  ctx.clearRect(0, 0, width, height);

  switch (type) {
    case 'CUT':
      ctx.drawImage(toCanvas, 0, 0, width, height);
      break;

    case 'FADE': {
      ctx.drawImage(fromCanvas, 0, 0, width, height);
      ctx.save();
      ctx.globalAlpha = t;
      ctx.drawImage(toCanvas, 0, 0, width, height);
      ctx.restore();
      break;
    }

    case 'WIPE': {
      ctx.drawImage(fromCanvas, 0, 0, width, height);
      const splitX = width * t;
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, splitX, height);
      ctx.clip();
      ctx.drawImage(toCanvas, 0, 0, width, height);
      ctx.restore();
      break;
    }

    case 'SLIDE': {
      const offset = width * t;
      ctx.drawImage(fromCanvas, -offset, 0, width, height);
      ctx.drawImage(toCanvas, width - offset, 0, width, height);
      break;
    }

    case 'ZOOM': {
      ctx.drawImage(fromCanvas, 0, 0, width, height);
      ctx.save();
      const scale = 0.25 + 0.75 * t;
      ctx.globalAlpha = Math.min(1, t * 1.4);
      const zw = width * scale;
      const zh = height * scale;
      ctx.drawImage(toCanvas, (width - zw) * 0.5, (height - zh) * 0.5, zw, zh);
      ctx.restore();
      break;
    }

    case 'CROSS_ZOOM': {
      ctx.save();
      const outScale = 1 + 0.45 * t;
      const ow = width * outScale;
      const oh = height * outScale;
      ctx.globalAlpha = 1 - t;
      ctx.drawImage(fromCanvas, (width - ow) * 0.5, (height - oh) * 0.5, ow, oh);
      ctx.restore();

      ctx.save();
      const inScale = 0.65 + 0.35 * t;
      const iw = width * inScale;
      const ih = height * inScale;
      ctx.globalAlpha = t;
      ctx.drawImage(toCanvas, (width - iw) * 0.5, (height - ih) * 0.5, iw, ih);
      ctx.restore();
      break;
    }

    case 'FTB': {
      if (t < 0.5) {
        ctx.drawImage(fromCanvas, 0, 0, width, height);
        ctx.fillStyle = `rgba(0, 0, 0, ${t * 2})`;
        ctx.fillRect(0, 0, width, height);
      } else {
        ctx.drawImage(toCanvas, 0, 0, width, height);
        ctx.fillStyle = `rgba(0, 0, 0, ${(1 - t) * 2})`;
        ctx.fillRect(0, 0, width, height);
      }
      break;
    }

    case 'STINGER': {
      // Halfway sweep using high-contrast diagonal studio stinger bar
      if (t < 0.5) {
        ctx.drawImage(fromCanvas, 0, 0, width, height);
      } else {
        ctx.drawImage(toCanvas, 0, 0, width, height);
      }
      const barCenter = -width * 0.3 + width * 1.6 * t;
      const barWidth = width * 0.42;
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(barCenter - barWidth * 0.5, 0);
      ctx.lineTo(barCenter + barWidth * 0.5, 0);
      ctx.lineTo(barCenter + barWidth * 0.25, height);
      ctx.lineTo(barCenter - barWidth * 0.75, height);
      ctx.closePath();
      const grad = ctx.createLinearGradient(barCenter - barWidth, 0, barCenter + barWidth, height);
      grad.addColorStop(0, '#EA580C');
      grad.addColorStop(0.5, '#181B22');
      grad.addColorStop(1, '#16A34A');
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.restore();
      break;
    }
  }
}
