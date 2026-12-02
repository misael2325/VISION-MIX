import VDONinjaPkg from '@vdoninja/sdk';

// Resolve constructor safely across CJS/ESM bundling in Vite
const VDONinjaCtor =
  (VDONinjaPkg as unknown as { default?: typeof VDONinjaPkg; VDONinja?: typeof VDONinjaPkg })
    .default ||
  (VDONinjaPkg as unknown as { VDONinja?: typeof VDONinjaPkg }).VDONinja ||
  VDONinjaPkg;

export interface RtcSignalMessage {
  id?: string;
  room: string;
  from: string;
  to?: string;
  type: 'offer' | 'answer' | 'ice' | 'tally' | 'join' | 'leave';
  payload: unknown;
}

const RTC_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

async function postSignal(msg: RtcSignalMessage): Promise<void> {
  try {
    await fetch('/api/rtc/signal', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(msg),
    });
  } catch {
    // Fallback handled by BroadcastChannel if local
  }
}

export interface RemoteCameraReceiverHandle {
  sendTally: (state: 'program' | 'preview' | 'idle') => void;
  close: () => void;
}

/**
 * Studio side: receives live WebRTC video+audio from a remote phone/laptop (?cam=ROOM_ID)
 */
export function listenRemoteCameraRoom(
  roomId: string,
  onStream: (stream: MediaStream) => void,
  onStatus?: (status: 'waiting' | 'connected' | 'disconnected', detail?: string) => void
): RemoteCameraReceiverHandle {
  const studioPeerId = `studio_${Math.random().toString(36).slice(2, 7)}`;
  const peers = new Map<string, RTCPeerConnection>();
  const bc = new BroadcastChannel(`vm_rtc_${roomId}`);
  const es = new EventSource(
    `/api/rtc/events?room=${encodeURIComponent(roomId)}&peerId=${encodeURIComponent(studioPeerId)}&role=studio`
  );

  onStatus?.('waiting', 'Esperando conexión desde enlace o QR...');

  const dispatchSignal = (msg: RtcSignalMessage) => {
    bc.postMessage(msg);
    void postSignal(msg);
  };

  const handleSignal = async (msg: RtcSignalMessage) => {
    if (!msg || msg.from === studioPeerId) return;
    if (msg.to && msg.to !== studioPeerId) return;

    if (msg.type === 'leave') {
      const pc = peers.get(msg.from);
      if (pc) {
        pc.close();
        peers.delete(msg.from);
      }
      onStatus?.('waiting', 'Dispositivo remoto desconectado. Esperando reconexión...');
      return;
    }

    if (msg.type === 'offer') {
      const existing = peers.get(msg.from);
      if (existing) existing.close();

      const pc = new RTCPeerConnection(RTC_CONFIG);
      peers.set(msg.from, pc);

      pc.onicecandidate = (ev) => {
        if (ev.candidate) {
          dispatchSignal({
            room: roomId,
            from: studioPeerId,
            to: msg.from,
            type: 'ice',
            payload: ev.candidate.toJSON(),
          });
        }
      };

      const peerStream = new MediaStream();
      pc.ontrack = (ev) => {
        const incoming = ev.streams[0];
        if (incoming) {
          incoming.getTracks().forEach((t) => {
            if (!peerStream.getTracks().some((e) => e.id === t.id)) {
              peerStream.addTrack(t);
            }
          });
        } else if (!peerStream.getTracks().some((e) => e.id === ev.track.id)) {
          peerStream.addTrack(ev.track);
        }
        onStream(peerStream);
        onStatus?.('connected', 'Señal WebRTC recibida en vivo');
      };

      pc.onconnectionstatechange = () => {
        if (pc.connectionState === 'connected') {
          onStatus?.('connected', 'Cámara remota conectada en tiempo real');
        } else if (
          pc.connectionState === 'disconnected' ||
          pc.connectionState === 'failed' ||
          pc.connectionState === 'closed'
        ) {
          onStatus?.('waiting', 'Conexión cerrada. Esperando cámara remota...');
        }
      };

      await pc.setRemoteDescription(new RTCSessionDescription(msg.payload as RTCSessionDescriptionInit));
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);

      dispatchSignal({
        room: roomId,
        from: studioPeerId,
        to: msg.from,
        type: 'answer',
        payload: pc.localDescription?.toJSON(),
      });
    } else if (msg.type === 'ice') {
      const pc = peers.get(msg.from);
      if (pc && msg.payload) {
        try {
          await pc.addIceCandidate(new RTCIceCandidate(msg.payload as RTCIceCandidateInit));
        } catch {
          // Ignore transient ICE candidate ordering errors
        }
      }
    }
  };

  es.addEventListener('signal', (ev: MessageEvent) => {
    try {
      const data = JSON.parse(ev.data) as RtcSignalMessage;
      void handleSignal(data);
    } catch {
      // Ignore parse errors
    }
  });

  bc.onmessage = (ev: MessageEvent<RtcSignalMessage>) => {
    void handleSignal(ev.data);
  };

  return {
    sendTally: (state: 'program' | 'preview' | 'idle') => {
      dispatchSignal({
        room: roomId,
        from: studioPeerId,
        type: 'tally',
        payload: { state },
      });
    },
    close: () => {
      es.close();
      bc.close();
      peers.forEach((pc) => pc.close());
      peers.clear();
    },
  };
}

/**
 * Studio side: broadcasts a Camera MediaStream or Program Canvas stream to any remote viewer (?watch=CHANNEL_ID)
 */
export interface WebRtcBroadcastHandle {
  close: () => void;
}

export function startWebRtcOutputBroadcast(
  channelId: string,
  stream: MediaStream,
  onViewerCountChange?: (count: number) => void
): WebRtcBroadcastHandle {
  const hostId = `host_${Math.random().toString(36).slice(2, 7)}`;
  const viewers = new Map<string, RTCPeerConnection>();
  const bc = new BroadcastChannel(`vm_watch_${channelId}`);
  const es = new EventSource(
    `/api/rtc/events?room=${encodeURIComponent(`watch_${channelId}`)}&peerId=${encodeURIComponent(hostId)}&role=studio`
  );

  const reportCount = () => {
    let active = 0;
    viewers.forEach((pc) => {
      if (pc.connectionState === 'connected' || pc.connectionState === 'connecting') {
        active++;
      }
    });
    onViewerCountChange?.(active);
  };

  const dispatch = (msg: RtcSignalMessage) => {
    bc.postMessage(msg);
    void postSignal(msg);
  };

  const createOfferForViewer = async (viewerId: string) => {
    const old = viewers.get(viewerId);
    if (old) old.close();

    const pc = new RTCPeerConnection(RTC_CONFIG);
    viewers.set(viewerId, pc);
    stream.getTracks().forEach((track) => {
      pc.addTrack(track, stream);
    });

    pc.onicecandidate = (ev) => {
      if (ev.candidate) {
        dispatch({
          room: `watch_${channelId}`,
          from: hostId,
          to: viewerId,
          type: 'ice',
          payload: ev.candidate.toJSON(),
        });
      }
    };

    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'failed' || pc.connectionState === 'closed') {
        viewers.delete(viewerId);
      }
      reportCount();
    };

    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    dispatch({
      room: `watch_${channelId}`,
      from: hostId,
      to: viewerId,
      type: 'offer',
      payload: pc.localDescription?.toJSON(),
    });
    reportCount();
  };

  const handleMsg = async (msg: RtcSignalMessage) => {
    if (!msg || msg.from === hostId) return;
    if (msg.to && msg.to !== hostId) return;

    if (msg.type === 'join') {
      const p = msg.payload as { peerId?: string; role?: string } | null;
      if (p?.role === 'viewer' && p.peerId) {
        await createOfferForViewer(p.peerId);
      }
    } else if (msg.type === 'answer') {
      const pc = viewers.get(msg.from);
      if (pc && msg.payload) {
        await pc.setRemoteDescription(new RTCSessionDescription(msg.payload as RTCSessionDescriptionInit));
        reportCount();
      }
    } else if (msg.type === 'ice') {
      const pc = viewers.get(msg.from);
      if (pc && msg.payload) {
        try {
          await pc.addIceCandidate(new RTCIceCandidate(msg.payload as RTCIceCandidateInit));
        } catch {
          // Ignore
        }
      }
    } else if (msg.type === 'leave') {
      const pc = viewers.get(msg.from);
      if (pc) {
        pc.close();
        viewers.delete(msg.from);
        reportCount();
      }
    }
  };

  es.addEventListener('signal', (ev: MessageEvent) => {
    try {
      void handleMsg(JSON.parse(ev.data) as RtcSignalMessage);
    } catch {
      // Ignore
    }
  });

  es.addEventListener('connected', (ev: MessageEvent) => {
    try {
      const info = JSON.parse(ev.data) as {
        peers?: Array<{ peerId: string; role: string }>;
      };
      info.peers?.forEach((p) => {
        if (p.role === 'viewer') {
          void createOfferForViewer(p.peerId);
        }
      });
    } catch {
      // Ignore
    }
  });

  bc.onmessage = (ev: MessageEvent<RtcSignalMessage>) => {
    void handleMsg(ev.data);
  };

  return {
    close: () => {
      es.close();
      bc.close();
      viewers.forEach((pc) => pc.close());
      viewers.clear();
      onViewerCountChange?.(0);
    },
  };
}

/**
 * Real WHEP (WebRTC-HTTP Egress Protocol) receiver for MediaMTX / OBS / Cloudflare / SRT-to-WebRTC gateways
 */
export async function connectWhepStream(
  whepUrl: string,
  bearerToken?: string
): Promise<{ stream: MediaStream; close: () => void }> {
  const pc = new RTCPeerConnection(RTC_CONFIG);
  pc.addTransceiver('video', { direction: 'recvonly' });
  pc.addTransceiver('audio', { direction: 'recvonly' });

  const remoteStream = new MediaStream();
  pc.ontrack = (ev) => {
    if (ev.streams[0]) {
      ev.streams[0].getTracks().forEach((t) => remoteStream.addTrack(t));
    } else {
      remoteStream.addTrack(ev.track);
    }
  };

  const offer = await pc.createOffer();
  await pc.setLocalDescription(offer);

  await new Promise<void>((resolve) => {
    if (pc.iceGatheringState === 'complete') {
      resolve();
      return;
    }
    const timer = window.setTimeout(resolve, 1200);
    pc.onicegatheringstatechange = () => {
      if (pc.iceGatheringState === 'complete') {
        window.clearTimeout(timer);
        resolve();
      }
    };
  });

  const sdpBody = pc.localDescription?.sdp || '';
  const headers: Record<string, string> = { 'Content-Type': 'application/sdp' };
  if (bearerToken) headers.Authorization = `Bearer ${bearerToken}`;

  let answerSdp = '';
  try {
    const direct = await fetch(whepUrl, { method: 'POST', headers, body: sdpBody });
    if (!direct.ok) throw new Error(`HTTP ${direct.status}`);
    answerSdp = await direct.text();
  } catch {
    const proxied = await fetch(
      `/api/webrtc-proxy?target=${encodeURIComponent(whepUrl)}`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/sdp',
          ...(bearerToken ? { 'x-whip-auth': `Bearer ${bearerToken}` } : {}),
        },
        body: sdpBody,
      }
    );
    if (!proxied.ok) {
      pc.close();
      throw new Error(`No se pudo conectar al servidor WHEP (${proxied.status})`);
    }
    answerSdp = await proxied.text();
  }

  await pc.setRemoteDescription({ type: 'answer', sdp: answerSdp });
  return {
    stream: remoteStream,
    close: () => pc.close(),
  };
}

/**
 * Real WHIP (WebRTC-HTTP Ingestion Protocol) publisher for streaming cameras or Program out
 */
export async function startWhipBroadcast(
  whipUrl: string,
  stream: MediaStream,
  bearerToken?: string
): Promise<{ close: () => void }> {
  const pc = new RTCPeerConnection(RTC_CONFIG);
  stream.getTracks().forEach((t) => pc.addTrack(t, stream));

  const offer = await pc.createOffer();
  await pc.setLocalDescription(offer);

  await new Promise<void>((resolve) => {
    if (pc.iceGatheringState === 'complete') {
      resolve();
      return;
    }
    const timer = window.setTimeout(resolve, 1200);
    pc.onicegatheringstatechange = () => {
      if (pc.iceGatheringState === 'complete') {
        window.clearTimeout(timer);
        resolve();
      }
    };
  });

  const sdpBody = pc.localDescription?.sdp || '';
  const headers: Record<string, string> = { 'Content-Type': 'application/sdp' };
  if (bearerToken) headers.Authorization = `Bearer ${bearerToken}`;

  let answerSdp = '';
  try {
    const direct = await fetch(whipUrl, { method: 'POST', headers, body: sdpBody });
    if (!direct.ok) throw new Error(`HTTP ${direct.status}`);
    answerSdp = await direct.text();
  } catch {
    const proxied = await fetch(
      `/api/webrtc-proxy?target=${encodeURIComponent(whipUrl)}`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/sdp',
          ...(bearerToken ? { 'x-whip-auth': `Bearer ${bearerToken}` } : {}),
        },
        body: sdpBody,
      }
    );
    if (!proxied.ok) {
      pc.close();
      throw new Error(`Error WHIP HTTP ${proxied.status}`);
    }
    answerSdp = await proxied.text();
  }

  await pc.setRemoteDescription({ type: 'answer', sdp: answerSdp });
  return {
    close: () => pc.close(),
  };
}

export async function checkSystemCapabilities(): Promise<{
  hasFfmpeg: boolean;
  platform: string;
}> {
  try {
    const res = await fetch('/api/system/capabilities');
    if (!res.ok) return { hasFfmpeg: false, platform: 'browser' };
    return (await res.json()) as { hasFfmpeg: boolean; platform: string };
  } catch {
    return { hasFfmpeg: false, platform: 'browser' };
  }
}

export async function captureExternalWindowStream(includeAudio = true): Promise<MediaStream> {
  return navigator.mediaDevices.getDisplayMedia({
    video: { frameRate: { ideal: 60 } },
    audio: includeAudio,
  });
}

export interface ParsedVdoNinjaLink {
  streamID?: string;
  room?: string;
  password?: string | false;
  salt: string;
  host: string;
}

export function parseVdoNinjaLink(rawInput: string): ParsedVdoNinjaLink {
  const trimmed = rawInput.trim();
  const base: ParsedVdoNinjaLink = {
    salt: 'vdo.ninja',
    host: 'wss://wss.vdo.ninja',
  };
  if (!trimmed) return base;

  // Raw stream ID without URL structure
  if (!trimmed.includes('/') && !trimmed.includes('?') && !trimmed.includes('.')) {
    return { ...base, streamID: trimmed };
  }

  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`);
  } catch {
    return { ...base, streamID: trimmed };
  }

  const params = url.searchParams;
  const viewRaw =
    params.get('view') ||
    params.get('v') ||
    params.get('streamid') ||
    params.get('push') ||
    '';
  const firstId = viewRaw
    .split(',')
    .map((s) => s.trim())
    .find(Boolean);

  const room = (params.get('room') || params.get('r') || '').trim() || undefined;

  const rawPass = params.get('password') ?? params.get('pass') ?? params.get('p');
  let password: string | false | undefined;
  if (rawPass === 'false' || rawPass === '0') {
    password = false;
  } else if (rawPass !== null && rawPass !== '') {
    try {
      password = decodeURIComponent(rawPass);
    } catch {
      password = rawPass;
    }
  }

  const salt = (params.get('salt') || '').trim() || 'vdo.ninja';
  const wssParam = (params.get('wss') || params.get('wss2') || '').trim();
  const host = wssParam
    ? /^wss?:\/\//i.test(wssParam)
      ? wssParam
      : `wss://${wssParam}`
    : 'wss://wss.vdo.ninja';

  return {
    streamID: firstId,
    room,
    password,
    salt,
    host,
  };
}

export interface VdoNinjaReceiverHandle {
  close: () => void;
}

/**
 * Connects directly to a VDO.Ninja / OBS.Ninja link (?view=..., ?push=..., ?room=...) via WebRTC
 * and streams live video + audio tracks directly into the Studio canvas without extra tabs.
 */
export function connectVdoNinjaStream(
  vdoUrl: string,
  onStream: (stream: MediaStream) => void,
  onStatus?: (status: 'connecting' | 'connected' | 'error' | 'waiting', detail?: string) => void
): VdoNinjaReceiverHandle {
  const parsed = parseVdoNinjaLink(vdoUrl);
  let disposed = false;
  const remoteStream = new MediaStream();

  if (!parsed.streamID && !parsed.room) {
    onStatus?.('error', 'Enlace VDO.Ninja / OBS.Ninja inválido: falta ?view=... o ?room=...');
    return { close: () => {} };
  }

  const vdo = new VDONinjaCtor({
    host: parsed.host,
    salt: parsed.salt,
    password: parsed.password,
    autoRecover: true,
    autoRelay: true,
  });

  vdo.addEventListener('track', (ev) => {
    if (disposed) return;
    const { track } = (ev as CustomEvent<{ track: MediaStreamTrack }>).detail;
    if (!remoteStream.getTracks().some((t) => t.id === track.id)) {
      remoteStream.addTrack(track);
    }
    onStream(remoteStream);
    onStatus?.('connected', 'VDO.Ninja / OBS.Ninja conectado en vivo');
  });

  vdo.addEventListener('peerDisconnected', () => {
    if (!disposed) {
      onStatus?.('waiting', 'Emisor VDO.Ninja desconectado. Esperando reconexión...');
    }
  });

  vdo.addEventListener('error', (ev) => {
    if (!disposed) {
      const detail = (ev as CustomEvent<{ error?: Error }>).detail;
      onStatus?.('error', detail?.error?.message || 'Error de conexión VDO.Ninja');
    }
  });

  onStatus?.('connecting', 'Conectando directamente con VDO.Ninja / OBS.Ninja...');

  void (async () => {
    try {
      await vdo.connect();
      if (disposed) {
        await vdo.disconnect();
        return;
      }
      if (parsed.room) {
        await vdo.joinRoom({ room: parsed.room, password: parsed.password });
      }
      if (disposed) {
        await vdo.disconnect();
        return;
      }
      if (parsed.streamID) {
        await vdo.view(parsed.streamID, { audio: true, video: true });
      } else if (parsed.room) {
        await vdo.autoConnect({
          room: parsed.room,
          mode: 'full',
          view: { audio: true, video: true },
        });
      }
    } catch (err) {
      if (!disposed) {
        onStatus?.(
          'error',
          err instanceof Error ? err.message : 'No se pudo conectar al enlace VDO.Ninja'
        );
      }
    }
  })();

  return {
    close: () => {
      disposed = true;
      void vdo.disconnect().catch(() => {});
    },
  };
}

/**
 * Publishes a Camera or Program MediaStream directly to VDO.Ninja / OBS.Ninja
 */
export async function startVdoNinjaOutputBroadcast(
  streamID: string,
  stream: MediaStream,
  room?: string,
  password?: string
): Promise<{ close: () => void; viewerUrl: string }> {
  const cleanStreamId = streamID.replace(/[^a-zA-Z0-9_]/g, '_') || `vm_${Date.now()}`;
  const cleanRoom = room ? room.replace(/[^a-zA-Z0-9_]/g, '_') : undefined;

  const vdo = new VDONinjaCtor({
    host: 'wss://wss.vdo.ninja',
    salt: 'vdo.ninja',
    password: password || undefined,
    autoRecover: true,
    autoRelay: true,
  });

  await vdo.connect();
  if (cleanRoom) {
    await vdo.joinRoom({ room: cleanRoom, password: password || undefined });
  }
  await vdo.publish(stream, {
    streamID: cleanStreamId,
    room: cleanRoom,
    label: 'Vision Mix Estudio',
  });

  const url = new URL('https://vdo.ninja/');
  url.searchParams.set('view', cleanStreamId);
  if (cleanRoom) url.searchParams.set('room', cleanRoom);
  if (password) url.searchParams.set('password', encodeURIComponent(password));

  return {
    viewerUrl: url.href,
    close: () => {
      try {
        vdo.stopPublishing();
      } catch {
        // Ignore
      }
      void vdo.disconnect().catch(() => {});
    },
  };
}

