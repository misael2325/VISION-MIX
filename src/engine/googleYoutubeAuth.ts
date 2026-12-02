import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

export const YOUTUBE_SCOPES = [
  'https://www.googleapis.com/auth/youtube',
  'https://www.googleapis.com/auth/youtube.force-ssl',
  'https://www.googleapis.com/auth/userinfo.profile',
  'https://www.googleapis.com/auth/userinfo.email',
] as const;

export interface GoogleAuthProfile {
  uid: string;
  displayName: string;
  email: string;
  photoURL: string;
}

export interface YoutubeChannelInfo {
  id: string;
  title: string;
  customUrl?: string;
  thumbnailUrl?: string;
  subscriberCount?: string;
}

export interface YoutubeBroadcastInfo {
  id: string;
  title: string;
  description: string;
  lifeCycleStatus: string;
  privacyStatus: 'public' | 'unlisted' | 'private';
  scheduledStartTime?: string;
  watchUrl: string;
  streamId?: string;
  rtmpUrl?: string;
  streamKey?: string;
}

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
const auth = getAuth(app);

// Strictly stored in memory only (never localStorage or sessionStorage)
let cachedAccessToken: string | null = null;
let tokenAcquiredAt = 0;

function toProfile(user: User | null): GoogleAuthProfile | null {
  if (!user) return null;
  return {
    uid: user.uid,
    displayName: user.displayName || user.email || 'Cuenta de Google',
    email: user.email || '',
    photoURL: user.photoURL || '',
  };
}

export function getGoogleAccessToken(): string | null {
  if (!cachedAccessToken) return null;
  // Google OAuth access tokens typically last ~3600s; warn/expire softly after 55m
  if (Date.now() - tokenAcquiredAt > 55 * 60 * 1000) {
    cachedAccessToken = null;
    return null;
  }
  return cachedAccessToken;
}

export function subscribeGoogleAuth(
  onChange: (profile: GoogleAuthProfile | null, token: string | null) => void
): () => void {
  return onAuthStateChanged(auth, (user) => {
    if (!user) {
      cachedAccessToken = null;
      tokenAcquiredAt = 0;
      onChange(null, null);
      return;
    }
    onChange(toProfile(user), getGoogleAccessToken());
  });
}

export async function signInWithGoogleYoutube(): Promise<{
  profile: GoogleAuthProfile;
  accessToken: string;
}> {
  const provider = new GoogleAuthProvider();
  for (const scope of YOUTUBE_SCOPES) {
    provider.addScope(scope);
  }
  provider.setCustomParameters({
    prompt: 'select_account',
  });

  const result = await signInWithPopup(auth, provider);
  const credential = GoogleAuthProvider.credentialFromResult(result);
  const accessToken = credential?.accessToken;
  if (!accessToken) {
    throw new Error(
      'Google inició sesión pero no entregó el token de acceso para YouTube. Vuelve a intentarlo aceptando los permisos.'
    );
  }

  cachedAccessToken = accessToken;
  tokenAcquiredAt = Date.now();

  const profile = toProfile(result.user);
  if (!profile) {
    throw new Error('No se pudo leer el perfil de la cuenta de Google.');
  }
  return { profile, accessToken };
}

export async function signOutGoogle(): Promise<void> {
  cachedAccessToken = null;
  tokenAcquiredAt = 0;
  await signOut(auth);
}

async function youtubeApiFetch<T>(
  url: string,
  token: string,
  options: RequestInit = {}
): Promise<T> {
  const res = await fetch(url, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });

  if (!res.ok) {
    let detail = `Error ${res.status}`;
    try {
      const errJson = (await res.json()) as {
        error?: { message?: string; errors?: Array<{ reason?: string; message?: string }> };
      };
      const reason = errJson?.error?.errors?.[0]?.reason;
      const msg = errJson?.error?.message;
      if (reason === 'liveStreamingNotEnabled') {
        detail =
          'Este canal aún no tiene habilitadas las transmisiones en vivo en YouTube Studio (YouTube requiere verificación telefónica y hasta 24h la primera vez).';
      } else if (res.status === 401) {
        cachedAccessToken = null;
        detail = 'Tu sesión de autorización expiró. Vuelve a conectar con Google para renovar permisos.';
      } else if (msg) {
        detail = msg;
      }
    } catch {
      // keep default detail
    }
    throw new Error(detail);
  }

  return (await res.json()) as T;
}

export async function fetchMyYoutubeChannels(token: string): Promise<YoutubeChannelInfo[]> {
  const data = await youtubeApiFetch<{
    items?: Array<{
      id: string;
      snippet?: {
        title?: string;
        customUrl?: string;
        thumbnails?: { default?: { url?: string }; medium?: { url?: string } };
      };
      statistics?: { subscriberCount?: string };
    }>;
  }>(
    'https://www.googleapis.com/youtube/v3/channels?part=snippet,statistics&mine=true',
    token
  );

  return (data.items || []).map((ch) => ({
    id: ch.id,
    title: ch.snippet?.title || 'Canal de YouTube',
    customUrl: ch.snippet?.customUrl,
    thumbnailUrl: ch.snippet?.thumbnails?.medium?.url || ch.snippet?.thumbnails?.default?.url,
    subscriberCount: ch.statistics?.subscriberCount,
  }));
}

export async function fetchMyYoutubeBroadcasts(token: string): Promise<YoutubeBroadcastInfo[]> {
  const data = await youtubeApiFetch<{
    items?: Array<{
      id: string;
      snippet?: {
        title?: string;
        description?: string;
        scheduledStartTime?: string;
      };
      contentDetails?: {
        boundStreamId?: string;
      };
      status?: {
        lifeCycleStatus?: string;
        privacyStatus?: 'public' | 'unlisted' | 'private';
      };
    }>;
  }>(
    'https://www.googleapis.com/youtube/v3/liveBroadcasts?part=snippet,contentDetails,status&broadcastStatus=all&maxResults=15',
    token
  );

  const items = data.items || [];
  const streamIds = Array.from(
    new Set(
      items
        .map((it) => it.contentDetails?.boundStreamId)
        .filter((id): id is string => Boolean(id))
    )
  );

  const streamsById = new Map<string, { rtmpUrl: string; streamKey: string }>();
  if (streamIds.length > 0) {
    const streamRes = await youtubeApiFetch<{
      items?: Array<{
        id: string;
        cdn?: {
          ingestionInfo?: {
            ingestionAddress?: string;
            streamName?: string;
          };
        };
      }>;
    }>(
      `https://www.googleapis.com/youtube/v3/liveStreams?part=cdn,status&id=${encodeURIComponent(
        streamIds.join(',')
      )}`,
      token
    );

    for (const st of streamRes.items || []) {
      const addr = st.cdn?.ingestionInfo?.ingestionAddress;
      const key = st.cdn?.ingestionInfo?.streamName;
      if (addr && key) {
        streamsById.set(st.id, { rtmpUrl: addr, streamKey: key });
      }
    }
  }

  return items.map((it) => {
    const boundId = it.contentDetails?.boundStreamId;
    const ingestion = boundId ? streamsById.get(boundId) : undefined;
    return {
      id: it.id,
      title: it.snippet?.title || 'Transmisión en Vivo',
      description: it.snippet?.description || '',
      lifeCycleStatus: it.status?.lifeCycleStatus || 'ready',
      privacyStatus: it.status?.privacyStatus || 'unlisted',
      scheduledStartTime: it.snippet?.scheduledStartTime,
      watchUrl: `https://www.youtube.com/watch?v=${it.id}`,
      streamId: boundId,
      rtmpUrl: ingestion?.rtmpUrl,
      streamKey: ingestion?.streamKey,
    };
  });
}

export interface CreateYoutubeBroadcastInput {
  title: string;
  description: string;
  privacyStatus: 'public' | 'unlisted' | 'private';
  latencyPreference: 'normal' | 'low' | 'ultraLow';
  resolution: '720p' | '1080p' | '1440p' | '2160p';
  frameRate: '30fps' | '60fps';
  enableAutoStart?: boolean;
  enableAutoStop?: boolean;
}

export async function createYoutubeLiveBroadcast(
  token: string,
  input: CreateYoutubeBroadcastInput
): Promise<YoutubeBroadcastInfo> {
  const scheduledStartTime = new Date(Date.now() + 15000).toISOString();

  // 1. Create LiveBroadcast
  const broadcast = await youtubeApiFetch<{
    id: string;
    snippet?: { title?: string; description?: string; scheduledStartTime?: string };
    status?: { lifeCycleStatus?: string; privacyStatus?: 'public' | 'unlisted' | 'private' };
  }>(
    'https://www.googleapis.com/youtube/v3/liveBroadcasts?part=snippet,contentDetails,status',
    token,
    {
      method: 'POST',
      body: JSON.stringify({
        snippet: {
          title: input.title.trim() || 'Transmisión en Vivo — Vision Mix Estudio',
          description: input.description.trim(),
          scheduledStartTime,
        },
        status: {
          privacyStatus: input.privacyStatus,
          selfDeclaredMadeForKids: false,
        },
        contentDetails: {
          enableAutoStart: input.enableAutoStart ?? true,
          enableAutoStop: input.enableAutoStop ?? false,
          latencyPreference: input.latencyPreference,
        },
      }),
    }
  );

  // 2. Create LiveStream ingestion key
  const stream = await youtubeApiFetch<{
    id: string;
    cdn?: {
      ingestionInfo?: {
        ingestionAddress?: string;
        streamName?: string;
      };
    };
  }>(
    'https://www.googleapis.com/youtube/v3/liveStreams?part=snippet,cdn,contentDetails',
    token,
    {
      method: 'POST',
      body: JSON.stringify({
        snippet: {
          title: `Clave Vision Mix — ${input.title.trim().slice(0, 50) || 'Directo'}`,
        },
        cdn: {
          frameRate: input.frameRate,
          ingestionType: 'rtmp',
          resolution: input.resolution,
        },
      }),
    }
  );

  // 3. Bind Broadcast & Stream
  await youtubeApiFetch(
    `https://www.googleapis.com/youtube/v3/liveBroadcasts/bind?part=id,contentDetails&id=${encodeURIComponent(
      broadcast.id
    )}&streamId=${encodeURIComponent(stream.id)}`,
    token,
    { method: 'POST' }
  );

  return {
    id: broadcast.id,
    title: broadcast.snippet?.title || input.title,
    description: broadcast.snippet?.description || input.description,
    lifeCycleStatus: broadcast.status?.lifeCycleStatus || 'ready',
    privacyStatus: broadcast.status?.privacyStatus || input.privacyStatus,
    scheduledStartTime: broadcast.snippet?.scheduledStartTime || scheduledStartTime,
    watchUrl: `https://www.youtube.com/watch?v=${broadcast.id}`,
    streamId: stream.id,
    rtmpUrl: stream.cdn?.ingestionInfo?.ingestionAddress || 'rtmp://a.rtmp.youtube.com/live2',
    streamKey: stream.cdn?.ingestionInfo?.streamName || '',
  };
}

export async function transitionYoutubeBroadcast(
  token: string,
  broadcastId: string,
  broadcastStatus: 'testing' | 'live' | 'complete'
): Promise<string> {
  const res = await youtubeApiFetch<{
    status?: { lifeCycleStatus?: string };
  }>(
    `https://www.googleapis.com/youtube/v3/liveBroadcasts/transition?broadcastStatus=${encodeURIComponent(
      broadcastStatus
    )}&id=${encodeURIComponent(broadcastId)}&part=status`,
    token,
    { method: 'POST' }
  );
  return res.status?.lifeCycleStatus || broadcastStatus;
}
