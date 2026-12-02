import { StudioProject } from '../types/studio';

const DB_NAME = 'VisionMixMediaDB';
const DB_VERSION = 1;
const STORE_BLOBS = 'media_blobs';

const STORAGE_AUTO_SAVE_KEY = 'vision_mix_studio_autosave_v2';
const STORAGE_CRASH_FLAG_KEY = 'vision_mix_studio_session_active_v2';

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_BLOBS)) {
        db.createObjectStore(STORE_BLOBS);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function saveMediaBlob(key: string, blob: Blob): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_BLOBS, 'readwrite');
    tx.objectStore(STORE_BLOBS).put(blob, key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function loadMediaBlob(key: string): Promise<Blob | null> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_BLOBS, 'readonly');
    const req = tx.objectStore(STORE_BLOBS).get(key);
    req.onsuccess = () => resolve((req.result as Blob) || null);
    req.onerror = () => reject(req.error);
  });
}

export async function deleteMediaBlob(key: string): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_BLOBS, 'readwrite');
    tx.objectStore(STORE_BLOBS).delete(key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function purgeUnusedMediaBlobs(activeBlobKeys: Set<string>): Promise<number> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_BLOBS, 'readwrite');
    const store = tx.objectStore(STORE_BLOBS);
    const keysReq = store.getAllKeys();
    let removed = 0;
    keysReq.onsuccess = () => {
      const keys = keysReq.result as string[];
      for (const k of keys) {
        if (!activeBlobKeys.has(String(k))) {
          store.delete(k);
          removed++;
        }
      }
    };
    tx.oncomplete = () => resolve(removed);
    tx.onerror = () => reject(tx.error);
  });
}

export async function getLocalStorageInfo(): Promise<{
  usedBytes: number;
  quotaBytes: number;
  persisted: boolean;
}> {
  let usedBytes = 0;
  let quotaBytes = 0;
  let persisted = false;
  try {
    if (navigator.storage?.estimate) {
      const est = await navigator.storage.estimate();
      usedBytes = est.usage || 0;
      quotaBytes = est.quota || 0;
    }
    if (navigator.storage?.persisted) {
      persisted = await navigator.storage.persisted();
    }
  } catch {
    // Ignore unsupported storage estimate
  }
  return { usedBytes, quotaBytes, persisted };
}

export async function requestPersistentLocalStorage(): Promise<boolean> {
  try {
    if (navigator.storage?.persist) {
      return await navigator.storage.persist();
    }
  } catch {
    // Ignore
  }
  return false;
}

export function saveProjectAutosave(project: StudioProject): void {
  try {
    const serializable: StudioProject = {
      ...project,
      cameraOutputs: (project.cameraOutputs || []).map((o) => ({
        ...o,
        active: false,
      })),
      sources: project.sources.map((src) => ({
        ...src,
        url: src.blobKey ? undefined : src.url,
        status:
          src.type === 'camera' ||
          src.type === 'hdmi' ||
          src.type === 'screen' ||
          src.type === 'window'
            ? 'offline'
            : src.type === 'remote_cam' || src.type === 'ip_stream'
            ? 'ready'
            : src.status,
      })),
    };
    localStorage.setItem(STORAGE_AUTO_SAVE_KEY, JSON.stringify(serializable));
  } catch (err) {
    console.warn('No se pudo guardar la copia automática en localStorage:', err);
  }
}

export function loadProjectAutosave(): StudioProject | null {
  try {
    const raw = localStorage.getItem(STORAGE_AUTO_SAVE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StudioProject;
    if (!parsed.performanceMode) parsed.performanceMode = 'gpu_max';
    return parsed;
  } catch {
    return null;
  }
}

export function markSessionActive(active: boolean): void {
  try {
    if (active) {
      localStorage.setItem(STORAGE_CRASH_FLAG_KEY, String(Date.now()));
    } else {
      localStorage.removeItem(STORAGE_CRASH_FLAG_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

export function wasUncleanShutdown(): boolean {
  try {
    return (
      Boolean(localStorage.getItem(STORAGE_CRASH_FLAG_KEY)) &&
      Boolean(localStorage.getItem(STORAGE_AUTO_SAVE_KEY))
    );
  } catch {
    return false;
  }
}

export function exportProjectToJsonFile(project: StudioProject): void {
  const cleanName =
    project.name.toLowerCase().replace(/[^a-z0-9_-]+/g, '_') || 'proyecto_vision_mix';
  const payload = JSON.stringify(project, null, 2);
  const blob = new Blob([payload], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${cleanName}.vmsproj.json`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
