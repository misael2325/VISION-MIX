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
  isExtended?: boolean;
}

interface ScreenDetailsLike extends EventTarget {
  screens: ScreenDetailedLike[];
  currentScreen: ScreenDetailedLike;
}

export interface ScreenDetectionResult {
  screens: OutputScreenInfo[];
  permissionState: 'granted' | 'prompt' | 'unsupported' | 'denied';
  supportsMultiScreenApi: boolean;
  isExtended: boolean;
}

let cachedScreenDetails: ScreenDetailsLike | null = null;
let attachedDetailsTarget: ScreenDetailsLike | null = null;
const screenChangeSubscribers = new Set<() => void>();
let rawScreenObjects = new Map<string, ScreenDetailedLike>();

function notifyScreenSubscribers() {
  screenChangeSubscribers.forEach((cb) => {
    try {
      cb();
    } catch {
      // ignore callback error
    }
  });
}

function ensureDetailsListenerAttached(details: ScreenDetailsLike) {
  if (attachedDetailsTarget === details) return;
  if (attachedDetailsTarget) {
    attachedDetailsTarget.removeEventListener('screenschange', notifyScreenSubscribers);
    attachedDetailsTarget.removeEventListener('currentscreenchange', notifyScreenSubscribers);
  }
  attachedDetailsTarget = details;
  details.addEventListener('screenschange', notifyScreenSubscribers);
  details.addEventListener('currentscreenchange', notifyScreenSubscribers);
}

export function hasExtendedDesktop(): boolean {
  if (typeof window === 'undefined') return false;
  const scr = window.screen as ScreenDetailedLike;
  return Boolean(scr?.isExtended);
}

export function getRawScreenById(id: string): ScreenDetailedLike | undefined {
  return rawScreenObjects.get(id);
}

export async function detectScreens(requestPermission = false): Promise<ScreenDetectionResult> {
  rawScreenObjects.clear();
  const isExtended = hasExtendedDesktop();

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
      isExtended: displays.length > 1 || isExtended,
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
      // Always re-query or read live ScreenDetails.screens array
      const details = cachedScreenDetails || (await winWithScreens.getScreenDetails!());
      cachedScreenDetails = details;
      ensureDetailsListenerAttached(details);
      permissionState = 'granted';

      const screens: OutputScreenInfo[] = details.screens.map((scr, idx) => {
        const id = `screen_${idx}_${scr.width}x${scr.height}_${scr.availLeft ?? 0}_${scr.availTop ?? 0}`;
        rawScreenObjects.set(id, scr);
        const isPrimary = Boolean(scr.isPrimary ?? idx === 0);
        const label =
          scr.label?.trim() ||
          (isPrimary ? `Monitor Principal (${idx + 1})` : `Pantalla Externa ${idx + 1}`);
        return {
          id,
          label,
          width: scr.width,
          height: scr.height,
          refreshRate: null,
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
        isExtended: screens.length > 1 || isExtended,
      };
    } catch {
      permissionState = 'denied';
    }
  }

  // 3. Fallback: real current screen from window.screen
  const scr = window.screen as ScreenDetailedLike;
  const fallbackId = `screen_primary_${scr.width}x${scr.height}`;
  rawScreenObjects.set(fallbackId, scr);

  return {
    screens: [
      {
        id: fallbackId,
        label: isExtended
          ? 'Monitor Actual (2.ª Pantalla Detectada — Pendiente de permiso)'
          : 'Monitor Principal',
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
    isExtended,
  };
}

export function subscribeScreenChanges(onChanged: () => void): () => void {
  const cleanups: Array<() => void> = [];
  screenChangeSubscribers.add(onChanged);
  cleanups.push(() => screenChangeSubscribers.delete(onChanged));

  if (cachedScreenDetails) {
    ensureDetailsListenerAttached(cachedScreenDetails);
  }

  const handleTrigger = () => onChanged();

  window.addEventListener('resize', handleTrigger);
  window.addEventListener('focus', handleTrigger);
  document.addEventListener('visibilitychange', handleTrigger);
  cleanups.push(() => {
    window.removeEventListener('resize', handleTrigger);
    window.removeEventListener('focus', handleTrigger);
    document.removeEventListener('visibilitychange', handleTrigger);
  });

  const screenTarget = window.screen as unknown as Partial<EventTarget> | undefined;
  if (screenTarget && typeof screenTarget.addEventListener === 'function') {
    screenTarget.addEventListener('change', handleTrigger);
    cleanups.push(() => screenTarget.removeEventListener?.('change', handleTrigger));
  }

  // Watch window-management permission state changes automatically
  if (navigator.permissions?.query) {
    void navigator.permissions
      .query({ name: 'window-management' as PermissionName })
      .then((perm) => {
        const onPermChange = () => handleTrigger();
        perm.addEventListener?.('change', onPermChange);
        cleanups.push(() => perm.removeEventListener?.('change', onPermChange));
      })
      .catch(() => {});
  }

  // Light 2-second hotplug watcher for HDMI/DP plug-in & isExtended changes
  let lastExtended = hasExtendedDesktop();
  let lastCount = cachedScreenDetails?.screens.length ?? 1;
  let lastGeom = `${window.screen.width}x${window.screen.height}_${(window.screen as ScreenDetailedLike).availLeft ?? 0}`;

  const pollId = window.setInterval(() => {
    const nextExtended = hasExtendedDesktop();
    const nextCount = cachedScreenDetails?.screens.length ?? 1;
    const nextGeom = `${window.screen.width}x${window.screen.height}_${(window.screen as ScreenDetailedLike).availLeft ?? 0}`;
    if (nextExtended !== lastExtended || nextCount !== lastCount || nextGeom !== lastGeom) {
      lastExtended = nextExtended;
      lastCount = nextCount;
      lastGeom = nextGeom;
      handleTrigger();
    }
  }, 2000);
  cleanups.push(() => window.clearInterval(pollId));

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
