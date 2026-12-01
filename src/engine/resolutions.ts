export interface ResolutionPreset {
  id: string;
  label: string;
  shortLabel: string;
  width: number;
  height: number;
  category: '8K / 6K / 5K' | '4K / 2K' | 'HD / SD' | 'Vertical / Especial';
}

export const RESOLUTION_PRESETS: ResolutionPreset[] = [
  // 8K / 6K / 5K
  {
    id: '7680x4320',
    label: '8K UHD (7680×4320 · 16:9)',
    shortLabel: '8K UHD',
    width: 7680,
    height: 4320,
    category: '8K / 6K / 5K',
  },
  {
    id: '8192x4320',
    label: '8K DCI Cinema (8192×4320)',
    shortLabel: '8K DCI',
    width: 8192,
    height: 4320,
    category: '8K / 6K / 5K',
  },
  {
    id: '6144x3456',
    label: '6K UHD (6144×3456 · 16:9)',
    shortLabel: '6K',
    width: 6144,
    height: 3456,
    category: '8K / 6K / 5K',
  },
  {
    id: '5120x2880',
    label: '5K Retina (5120×2880 · 16:9)',
    shortLabel: '5K',
    width: 5120,
    height: 2880,
    category: '8K / 6K / 5K',
  },

  // 4K / 2K
  {
    id: '3840x2160',
    label: '4K UHD (3840×2160 · 16:9)',
    shortLabel: '4K UHD',
    width: 3840,
    height: 2160,
    category: '4K / 2K',
  },
  {
    id: '4096x2160',
    label: '4K DCI Cinema (4096×2160)',
    shortLabel: '4K DCI',
    width: 4096,
    height: 2160,
    category: '4K / 2K',
  },
  {
    id: '2560x1440',
    label: '2K QHD (2560×1440 · 16:9)',
    shortLabel: '2K QHD',
    width: 2560,
    height: 1440,
    category: '4K / 2K',
  },

  // HD / SD
  {
    id: '1920x1080',
    label: 'Full HD (1920×1080 · 16:9)',
    shortLabel: '1080p',
    width: 1920,
    height: 1080,
    category: 'HD / SD',
  },
  {
    id: '1280x720',
    label: 'HD (1280×720 · 16:9)',
    shortLabel: '720p',
    width: 1280,
    height: 720,
    category: 'HD / SD',
  },
  {
    id: '854x480',
    label: 'SD Wide (854×480 · 16:9)',
    shortLabel: '480p',
    width: 854,
    height: 480,
    category: 'HD / SD',
  },
  {
    id: '640x480',
    label: 'VGA / SD (640×480 · 4:3)',
    shortLabel: '4:3 SD',
    width: 640,
    height: 480,
    category: 'HD / SD',
  },

  // Vertical / Ultrawide / Square
  {
    id: '1080x1920',
    label: 'Vertical Full HD (1080×1920 · 9:16)',
    shortLabel: '9:16 FHD',
    width: 1080,
    height: 1920,
    category: 'Vertical / Especial',
  },
  {
    id: '2160x3840',
    label: 'Vertical 4K (2160×3840 · 9:16)',
    shortLabel: '9:16 4K',
    width: 2160,
    height: 3840,
    category: 'Vertical / Especial',
  },
  {
    id: '3440x1440',
    label: 'Ultrawide WQHD (3440×1440 · 21:9)',
    shortLabel: '21:9 UW',
    width: 3440,
    height: 1440,
    category: 'Vertical / Especial',
  },
  {
    id: '5120x2160',
    label: 'Ultrawide 5K2K (5120×2160 · 21:9)',
    shortLabel: '5K2K',
    width: 5120,
    height: 2160,
    category: 'Vertical / Especial',
  },
  {
    id: '1080x1080',
    label: 'Cuadrado 1:1 (1080×1080)',
    shortLabel: '1:1',
    width: 1080,
    height: 1080,
    category: 'Vertical / Especial',
  },
];

export function parseResolutionString(
  res: string,
  fallback: { width: number; height: number } = { width: 1920, height: 1080 }
): { width: number; height: number } {
  const match = /^(\d{3,5})x(\d{3,5})$/i.exec(res.trim());
  if (!match) return fallback;
  const w = Math.max(160, Math.min(16384, parseInt(match[1], 10)));
  const h = Math.max(120, Math.min(16384, parseInt(match[2], 10)));
  return { width: w, height: h };
}

/**
 * Computes an efficient monitor canvas size preserving the exact project aspect ratio
 * while keeping UI monitoring silky-smooth at 60fps even when outputting 4K/8K.
 */
export function getMonitorCanvasSize(
  projectWidth: number,
  projectHeight: number,
  maxEdge = 1920
): { width: number; height: number } {
  if (projectWidth <= maxEdge && projectHeight <= maxEdge) {
    return { width: projectWidth, height: projectHeight };
  }
  const scale = maxEdge / Math.max(projectWidth, projectHeight);
  return {
    width: Math.max(2, Math.round(projectWidth * scale)),
    height: Math.max(2, Math.round(projectHeight * scale)),
  };
}
