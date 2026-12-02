import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { execFile, spawn } from 'child_process';
import { createServer as createViteServer } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

interface RoomPeer {
  peerId: string;
  role: 'studio' | 'camera' | 'viewer';
  res: express.Response;
  lastSeen: number;
}

interface SignalEnvelope {
  id: string;
  room: string;
  from: string;
  to?: string;
  type: 'offer' | 'answer' | 'ice' | 'tally' | 'join' | 'leave';
  payload: unknown;
  ts: number;
}

const rooms = new Map<string, Map<string, RoomPeer>>();
const pendingSignals = new Map<string, SignalEnvelope[]>();

function pushPendingSignal(room: string, env: SignalEnvelope) {
  const list = pendingSignals.get(room) || [];
  list.push(env);
  if (list.length > 60) {
    list.splice(0, list.length - 60);
  }
  pendingSignals.set(room, list);
}

function sendSseEvent(res: express.Response, eventName: string, data: unknown) {
  res.write(`event: ${eventName}\n`);
  res.write(`data: ${JSON.stringify(data)}\n\n`);
}

function broadcastToRoom(room: string, env: SignalEnvelope) {
  const peers = rooms.get(room);
  let delivered = false;
  if (peers) {
    for (const peer of peers.values()) {
      if (peer.peerId === env.from) continue;
      if (env.to && peer.peerId !== env.to) continue;
      sendSseEvent(peer.res, 'signal', env);
      delivered = true;
    }
  }
  if (!delivered || env.type === 'tally') {
    pushPendingSignal(room, env);
  }
}

function isAllowedHttpUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function isAllowedMediaPullUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    return ['rtsp:', 'rtsps:', 'srt:', 'rtmp:', 'rtmps:', 'udp:', 'http:', 'https:'].includes(
      parsed.protocol
    );
  } catch {
    return false;
  }
}

async function checkFfmpegInstalled(): Promise<boolean> {
  return new Promise((resolve) => {
    execFile('ffmpeg', ['-version'], { timeout: 2000 }, (err) => {
      resolve(!err);
    });
  });
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));
  app.use(express.text({ type: 'application/sdp', limit: '1mb' }));

  // 1. Real WebRTC Signaling SSE stream (Camera Mobile <-> Vision Mix <-> Remote Viewers)
  app.get('/api/rtc/events', (req, res) => {
    const room = String(req.query.room || '').trim().slice(0, 64);
    const peerId = String(req.query.peerId || '').trim().slice(0, 64);
    const roleRaw = String(req.query.role || 'viewer');
    const role: RoomPeer['role'] =
      roleRaw === 'studio' || roleRaw === 'camera' ? roleRaw : 'viewer';

    if (!room || !peerId) {
      res.status(400).json({ error: 'room y peerId son obligatorios' });
      return;
    }

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    let roomMap = rooms.get(room);
    if (!roomMap) {
      roomMap = new Map();
      rooms.set(room, roomMap);
    }

    roomMap.set(peerId, { peerId, role, res, lastSeen: Date.now() });
    sendSseEvent(res, 'connected', {
      room,
      peerId,
      peers: Array.from(roomMap.values()).map((p) => ({ peerId: p.peerId, role: p.role })),
    });

    // Deliver recent signals (offers/tallies) if peer connected slightly after sender
    const recent = pendingSignals.get(room) || [];
    const now = Date.now();
    for (const env of recent) {
      if (now - env.ts < 15000 && env.from !== peerId && (!env.to || env.to === peerId)) {
        sendSseEvent(res, 'signal', env);
      }
    }

    // Notify existing peers in room
    broadcastToRoom(room, {
      id: `sig_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      room,
      from: peerId,
      type: 'join',
      payload: { peerId, role },
      ts: Date.now(),
    });

    const keepAlive = setInterval(() => {
      res.write(': keepalive\n\n');
    }, 15000);

    req.on('close', () => {
      clearInterval(keepAlive);
      const currentRoom = rooms.get(room);
      if (currentRoom) {
        currentRoom.delete(peerId);
        broadcastToRoom(room, {
          id: `sig_${Date.now()}`,
          room,
          from: peerId,
          type: 'leave',
          payload: { peerId, role },
          ts: Date.now(),
        });
        if (currentRoom.size === 0) {
          rooms.delete(room);
        }
      }
    });
  });

  // 2. Post WebRTC SDP Offer / Answer / ICE / Tally
  app.post('/api/rtc/signal', (req, res) => {
    const body = (req.body || {}) as Partial<SignalEnvelope>;
    const room = String(body.room || '').trim().slice(0, 64);
    const from = String(body.from || '').trim().slice(0, 64);
    const to = body.to ? String(body.to).trim().slice(0, 64) : undefined;
    const type = body.type;

    if (!room || !from || !type) {
      res.status(400).json({ error: 'Señal inválida' });
      return;
    }

    const env: SignalEnvelope = {
      id: `sig_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      room,
      from,
      to,
      type,
      payload: body.payload ?? null,
      ts: Date.now(),
    };

    broadcastToRoom(room, env);
    res.json({ ok: true });
  });

  // 3. System Capabilities (check real local FFmpeg availability for RTSP/SRT bridge)
  app.get('/api/system/capabilities', async (_req, res) => {
    const hasFfmpeg = await checkFfmpegInstalled();
    res.json({
      hasFfmpeg,
      platform: process.platform,
    });
  });

  // 4. WHIP / WHEP SDP Proxy (avoids browser CORS issues with MediaMTX / local WebRTC servers)
  app.post('/api/webrtc-proxy', async (req, res) => {
    const targetUrl = String(req.query.target || '').trim();
    if (!isAllowedHttpUrl(targetUrl)) {
      res.status(400).json({ error: 'URL WHIP/WHEP inválida (debe ser http:// o https://)' });
      return;
    }
    const sdp = typeof req.body === 'string' ? req.body : String(req.body?.sdp || '');
    const authHeader = req.headers['x-whip-auth'] ? String(req.headers['x-whip-auth']) : '';
    try {
      const upstream = await fetch(targetUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/sdp',
          ...(authHeader ? { Authorization: authHeader } : {}),
        },
        body: sdp,
      });
      const text = await upstream.text();
      res.status(upstream.status);
      const contentType = upstream.headers.get('content-type');
      if (contentType) res.setHeader('Content-Type', contentType);
      res.send(text);
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : 'No se pudo conectar al servidor WHIP/WHEP',
      });
    }
  });

  // 5. Real Local FFmpeg Bridge for SRT / RTSP / RTMP / UDP pull -> WebM stream
  app.get('/api/ffmpeg-pull', async (req, res) => {
    const sourceUrl = String(req.query.url || '').trim();
    if (!isAllowedMediaPullUrl(sourceUrl)) {
      res.status(400).json({ error: 'URL de flujo SRT/RTSP/RTMP no válida' });
      return;
    }

    const hasFfmpeg = await checkFfmpegInstalled();
    if (!hasFfmpeg) {
      res.status(501).json({
        error: 'ffmpeg_not_installed',
        message: 'FFmpeg no está instalado en el sistema anfitrión para decodificar SRT/RTSP directo.',
      });
      return;
    }

    res.setHeader('Content-Type', 'video/webm');
    res.setHeader('Cache-Control', 'no-cache');

    const args = [
      '-fflags',
      'nobuffer',
      '-flags',
      'low_delay',
      '-i',
      sourceUrl,
      '-c:v',
      'libvpx',
      '-deadline',
      'realtime',
      '-cpu-used',
      '8',
      '-b:v',
      '3000k',
      '-c:a',
      'libopus',
      '-f',
      'webm',
      'pipe:1',
    ];

    const child = spawn('ffmpeg', args, { stdio: ['ignore', 'pipe', 'ignore'] });
    child.stdout.pipe(res);

    req.on('close', () => {
      if (!child.killed) {
        child.kill('SIGTERM');
      }
    });
  });

  // 6. Real Local FFmpeg Live Streaming Relay (Program WebM -> Single or Multiplatform RTMP / SRT)
  interface ActiveLiveRelay {
    id: string;
    child: ReturnType<typeof spawn>;
    startedAt: number;
    targetsCount: number;
    bytesWritten: number;
    lastError: string | null;
  }
  const activeLiveRelays = new Map<string, ActiveLiveRelay>();

  function isAllowedPushTarget(raw: string): boolean {
    try {
      const parsed = new URL(raw);
      return ['rtmp:', 'rtmps:', 'srt:', 'udp:'].includes(parsed.protocol);
    } catch {
      return false;
    }
  }

  app.post('/api/stream/start', async (req, res) => {
    const body = (req.body || {}) as {
      targets?: Array<{ url: string; bitrateKbps?: number }>;
      videoBitrateKbps?: number;
      audioBitrateKbps?: number;
      fps?: number;
      keyframeIntervalSec?: number;
    };

    const rawTargets = Array.isArray(body.targets) ? body.targets : [];
    const validTargets = rawTargets
      .map((t) => ({
        url: String(t.url || '').trim(),
        bitrateKbps: Number(t.bitrateKbps) || Number(body.videoBitrateKbps) || 4500,
      }))
      .filter((t) => isAllowedPushTarget(t.url));

    if (validTargets.length === 0) {
      res.status(400).json({ error: 'Agrega al menos un destino RTMP/RTMPS/SRT válido con servidor y clave.' });
      return;
    }

    const hasFfmpeg = await checkFfmpegInstalled();
    if (!hasFfmpeg) {
      res.status(501).json({
        error: 'ffmpeg_not_installed',
        message: 'FFmpeg no está instalado en este equipo para empujar RTMP/SRT directo.',
      });
      return;
    }

    const sessionId = `live_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const vBitrate = Math.max(800, Math.min(40000, Number(body.videoBitrateKbps) || 4500));
    const aBitrate = Math.max(96, Math.min(320, Number(body.audioBitrateKbps) || 192));
    const fps = Number(body.fps) === 60 ? 60 : 30;
    const gop = fps * Math.max(1, Math.min(4, Number(body.keyframeIntervalSec) || 2));

    const args: string[] = [
      '-y',
      '-fflags',
      '+genpts',
      '-i',
      'pipe:0',
      '-c:v',
      'libx264',
      '-preset',
      'veryfast',
      '-tune',
      'zerolatency',
      '-pix_fmt',
      'yuv420p',
      '-g',
      String(gop),
      '-b:v',
      `${vBitrate}k`,
      '-maxrate',
      `${vBitrate}k`,
      '-bufsize',
      `${vBitrate * 2}k`,
      '-c:a',
      'aac',
      '-b:a',
      `${aBitrate}k`,
      '-ar',
      '44100',
    ];

    if (validTargets.length === 1) {
      const target = validTargets[0];
      const isSrt = target.url.startsWith('srt://');
      args.push('-f', isSrt ? 'mpegts' : 'flv', target.url);
    } else {
      const teeTargets = validTargets
        .map((t) => `[f=${t.url.startsWith('srt://') ? 'mpegts' : 'flv'}:onfail=ignore]${t.url}`)
        .join('|');
      args.push('-f', 'tee', '-map', '0:v', '-map', '0:a?', teeTargets);
    }

    const child = spawn('ffmpeg', args, { stdio: ['pipe', 'ignore', 'pipe'] });
    const relay: ActiveLiveRelay = {
      id: sessionId,
      child,
      startedAt: Date.now(),
      targetsCount: validTargets.length,
      bytesWritten: 0,
      lastError: null,
    };
    activeLiveRelays.set(sessionId, relay);

    child.stderr?.on('data', (chunk: Buffer) => {
      const text = chunk.toString('utf8').trim();
      if (text.toLowerCase().includes('error') || text.toLowerCase().includes('failed')) {
        relay.lastError = text.slice(-240);
      }
    });

    child.on('exit', () => {
      activeLiveRelays.delete(sessionId);
    });

    res.json({ ok: true, sessionId, targetsCount: validTargets.length });
  });

  app.post(
    '/api/stream/chunk',
    express.raw({ type: 'application/octet-stream', limit: '16mb' }),
    (req, res) => {
      const sessionId = String(req.query.sessionId || '').trim();
      const relay = activeLiveRelays.get(sessionId);
      if (!relay || !relay.child.stdin || relay.child.stdin.destroyed) {
        res.status(404).json({ error: 'Sesión de transmisión cerrada o inexistente' });
        return;
      }
      const buf = Buffer.isBuffer(req.body) ? req.body : Buffer.from(req.body || '');
      if (buf.length > 0) {
        relay.bytesWritten += buf.length;
        relay.child.stdin.write(buf);
      }
      res.json({ ok: true, bytesWritten: relay.bytesWritten, lastError: relay.lastError });
    }
  );

  app.post('/api/stream/stop', (req, res) => {
    const sessionId = String(req.query.sessionId || req.body?.sessionId || '').trim();
    const relay = activeLiveRelays.get(sessionId);
    if (relay) {
      try {
        relay.child.stdin?.end();
      } catch {
        // ignore
      }
      if (!relay.child.killed) {
        relay.child.kill('SIGTERM');
      }
      activeLiveRelays.delete(sessionId);
    }
    res.json({ ok: true });
  });

  // Vite dev middleware or static production build
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Vision Mix Studio server running on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
