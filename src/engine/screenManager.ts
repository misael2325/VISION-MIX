import { OutputContentMode, OutputScreenInfo } from '../types/studio';
import { parseResolutionString } from './resolutions';

export const OUTPUT_CHANNEL_NAME = 'vision-mix-studio-output-v1';

export interface OutputFrameMessage {
  type: 'frame';
  bitmap?: ImageBitmap;
  dataUrl?: string;
  mode: OutputContentMode;
  width: number;
  height: number;
  timestamp: number;
}

export interface OutputControlMessage {
  type: 'control';
  action: 'stop' | 'start' | 'hello' | 'ping' | 'pong' | 'request_frame' | 'mode';
  mode?: OutputContentMode;
}

export type OutputChannelMessage = OutputFrameMessage | OutputControlMessage;

interface ScreenDetailedLike extends Screen {
  label?: string;
  isPrimary?: boolean;
  isInternal?: boolean;
  availLeft?: number;
  availTop?: number;
  devicePixelRatio?: number;
}

interface ScreenDetailsLike extends EventTarget {
  screens: ScreenDetailedLike[];
  currentScreen: ScreenDetailedLike;
}

export interface ScreenDetectionResult {
  screens: OutputScreenInfo[];
  permissionState: 'granted' | 'prompt' | 'unsupported' | 'denied';
  supportsMultiScreenApi: boolean;
}

let cachedScreenDetails: ScreenDetailsLike | null = null;
let rawScreenObjects = new Map<string, ScreenDetailedLike>();

export function getRawScreenById(id: string): ScreenDetailedLike | undefined {
  return rawScreenObjects.get(id);
}

export async function detectScreens(requestPermission = false): Promise<ScreenDetectionResult> {
  rawScreenObjects.clear();

  // 1. Electron bridge if running as Windows Desktop App
  const electronBridge = (window as unknown as {
    visionMixElectron?: {
      getDisplays: () => Promise<OutputScreenInfo[]>;
    };
  }).visionMixElectron;

  if (electronBridge?.getDisplays) {
    const displays = await electronBridge.getDisplays();
    return {
      screens: displays,
      permissionState: 'granted',
      supportsMultiScreenApi: true,
    };
  }

  // 2. Web Multi-Screen Window Placement API (Chrome / Edge)
  const winWithScreens = window as unknown as {
    getScreenDetails?: () => Promise<ScreenDetailsLike>;
  };
  const supportsMultiScreenApi = typeof winWithScreens.getScreenDetails === 'function';

  let permissionState: ScreenDetectionResult['permissionState'] = supportsMultiScreenApi
    ? 'prompt'
    : 'unsupported';

  if (supportsMultiScreenApi && navigator.permissions?.query) {
    try {
      const perm = await navigator.permissions.query({
        name: 'window-management' as PermissionName,
      });
      if (perm.state === 'granted') permissionState = 'granted';
      else if (perm.state === 'denied') permissionState = 'denied';
    } catch {
      // Ignore if permission name is unrecognized
    }
  }

  if (supportsMultiScreenApi && (requestPermission || permissionState === 'granted' || cachedScreenDetails)) {
    try {
      const details = cachedScreenDetails || (await winWithScreens.getScreenDetails!());
      cachedScreenDetails = details;
      permissionState = 'granted';

      const screens: OutputScreenInfo[] = details.screens.map((scr, idx) => {
        const id = `screen_${idx}_${scr.width}x${scr.height}_${scr.availLeft ?? 0}_${scr.availTop ?? 0}`;
        rawScreenObjects.set(id, scr);
        const isPrimary = Boolean(scr.isPrimary ?? idx === 0);
        const label = scr.label?.trim() || (isPrimary ? `Monitor Principal (${idx + 1})` : `Pantalla Externa ${idx + 1}`);
        return {
          id,
          label,
          width: scr.width,
          height: scr.height,
          refreshRate: null, // Browser Window Placement API omits Hz for fingerprinting unless exposed
          devicePixelRatio: scr.devicePixelRatio || window.devicePixelRatio || 1,
          isPrimary,
          isInternal: Boolean(scr.isInternal),
          isActive: true,
          availLeft: scr.availLeft ?? 0,
          availTop: scr.availTop ?? 0,
        };
      });

      return {
        screens,
        permissionState,
        supportsMultiScreenApi,
      };
    } catch {
      permissionState = 'denied';
    }
  }

  // 3. Fallback: real current screen from window.screen (never fabricate fake secondary monitors)
  const scr = window.screen as ScreenDetailedLike;
  const fallbackId = `screen_primary_${scr.width}x${scr.height}`;
  rawScreenObjects.set(fallbackId, scr);
  const isExtended = Boolean((scr as Screen & { isExtended?: boolean }).isExtended);

  return {
    screens: [
      {
        id: fallbackId,
        label: isExtended ? 'Pantalla Actual (Escritorio Extendido Detectado)' : 'Monitor Principal',
        width: scr.width,
        height: scr.height,
        refreshRate: null,
        devicePixelRatio: window.devicePixelRatio || 1,
        isPrimary: true,
        isInternal: false,
        isActive: true,
        availLeft: scr.availLeft ?? 0,
        availTop: scr.availTop ?? 0,
      },
    ],
    permissionState,
    supportsMultiScreenApi,
  };
}

export function subscribeScreenChanges(onChanged: () => void): () => void {
  const cleanups: Array<() => void> = [];

  if (cachedScreenDetails) {
    cachedScreenDetails.addEventListener('screenschange', onChanged);
    cachedScreenDetails.addEventListener('currentscreenchange', onChanged);
    cleanups.push(() => {
      cachedScreenDetails?.removeEventListener('screenschange', onChanged);
      cachedScreenDetails?.removeEventListener('currentscreenchange', onChanged);
    });
  }

  window.addEventListener('resize', onChanged);
  cleanups.push(() => window.removeEventListener('resize', onChanged));

  const screenTarget = window.screen as unknown as Partial<EventTarget> | undefined;
  if (screenTarget && typeof screenTarget.addEventListener === 'function') {
    screenTarget.addEventListener('change', onChanged);
    cleanups.push(() => screenTarget.removeEventListener?.('change', onChanged));
  }

  return () => {
    cleanups.forEach((fn) => fn());
  };
}

export function parseOutputResolution(
  preset: string,
  screen?: OutputScreenInfo,
  projectResolution: { width: number; height: number } = { width: 1920, height: 1080 }
): { width: number; height: number } {
  if (preset === 'project') {
    return { ...projectResolution };
  }
  if (preset === 'native' && screen) {
    return {
      width: Math.round(screen.width * (screen.devicePixelRatio || 1)),
      height: Math.round(screen.height * (screen.devicePixelRatio || 1)),
    };
  }
  return parseResolutionString(preset, projectResolution);
}
