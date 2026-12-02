import { MediaSource } from '../types/studio';
import { audioEngine } from './audioEngine';
import { loadMediaBlob } from './mediaStorage';

export interface ActiveMediaAsset {
  sourceId: string;
  kind: 'video' | 'image' | 'audio' | 'stream';
  videoEl?: HTMLVideoElement;
  audioEl?: HTMLAudioElement;
  imageEl?: HTMLImageElement;
  stream?: MediaStream;
  loadedUrl?: string;
}

class MediaRegistry {
  private assets = new Map<string, ActiveMediaAsset>();
  private slideImages = new Map<string, HTMLImageElement>();
  private loadingKeys = new Set<string>();

  public getAsset(sourceId: string): ActiveMediaAsset | undefined {
    return this.assets.get(sourceId);
  }

  public getStream(sourceId: string): MediaStream | null {
    const asset = this.assets.get(sourceId);
    if (!asset) return null;
    if (asset.stream) return asset.stream;
    const vid = asset.videoEl as (HTMLVideoElement & { captureStream?: () => MediaStream }) | undefined;
    if (vid && typeof vid.captureStream === 'function') {
      try {
        return vid.captureStream();
      } catch {
        return null;
      }
    }
    return null;
  }

  public getSlideImage(urlOrKey: string, blobKey?: string): HTMLImageElement | null {
    const cacheKey = blobKey || urlOrKey;
    const existing = this.slideImages.get(cacheKey);
    if (existing) return existing;

    if (urlOrKey && !urlOrKey.startsWith('blob_pending:')) {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.src = urlOrKey;
      this.slideImages.set(cacheKey, img);
      return img;
    }

    if (blobKey && !this.loadingKeys.has(cacheKey)) {
      this.loadingKeys.add(cacheKey);
      void loadMediaBlob(blobKey).then((blob) => {
        if (!blob) return;
        const url = URL.createObjectURL(blob);
        const img = new Image();
        img.src = url;
        this.slideImages.set(cacheKey, img);
        this.loadingKeys.delete(cacheKey);
      });
    }
    return null;
  }

  public async ensureSourceLoaded(
    source: MediaSource,
    onDurationReady?: (sourceId: string, duration: number, width?: number, height?: number) => void,
    onTimeUpdate?: (sourceId: string, currentTime: number) => void,
    onEnded?: (sourceId: string) => void
  ): Promise<void> {
    const existing = this.assets.get(source.id);

    // Handle active playlist item dynamically
    if (source.type === 'playlist' && source.playlistConfig) {
      const item = source.playlistConfig.items[source.playlistConfig.currentIndex];
      if (!item) return;
      const targetKey = item.blobKey || item.url || '';
      if (existing && existing.loadedUrl === targetKey) {
        this.syncPlaybackElement(existing, source);
        return;
      }
      this.disposeSource(source.id);
      let resolvedUrl = item.url;
      if (!resolvedUrl && item.blobKey) {
        const blob = await loadMediaBlob(item.blobKey);
        if (blob) resolvedUrl = URL.createObjectURL(blob);
      }
      if (!resolvedUrl) return;

      if (item.mediaType === 'image') {
        const img = new Image();
        img.src = resolvedUrl;
        this.assets.set(source.id, {
          sourceId: source.id,
          kind: 'image',
          imageEl: img,
          loadedUrl: targetKey,
        });
      } else if (item.mediaType === 'audio') {
        const audioEl = this.createAudioElement(source, resolvedUrl, onDurationReady, onTimeUpdate, onEnded);
        this.assets.set(source.id, {
          sourceId: source.id,
          kind: 'audio',
          audioEl,
          loadedUrl: targetKey,
        });
      } else {
        const videoEl = this.createVideoElement(source, resolvedUrl, onDurationReady, onTimeUpdate, onEnded);
        this.assets.set(source.id, {
          sourceId: source.id,
          kind: 'video',
          videoEl,
          loadedUrl: targetKey,
        });
      }
      return;
    }

    // Standard media sources
    if (source.type === 'image') {
      const targetKey = source.blobKey || source.url || '';
      if (existing && existing.loadedUrl === targetKey) return;
      let resolvedUrl = source.url;
      if (!resolvedUrl && source.blobKey) {
        const blob = await loadMediaBlob(source.blobKey);
        if (blob) resolvedUrl = URL.createObjectURL(blob);
      }
      if (!resolvedUrl) return;
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.src = resolvedUrl;
      this.assets.set(source.id, {
        sourceId: source.id,
        kind: 'image',
        imageEl: img,
        loadedUrl: targetKey,
      });
      return;
    }

    if (source.type === 'video' || source.type === 'loop_video') {
      const targetKey = source.blobKey || source.url || '';
      if (existing && existing.loadedUrl === targetKey) {
        this.syncPlaybackElement(existing, source);
        return;
      }
      let resolvedUrl = source.url;
      if (!resolvedUrl && source.blobKey) {
        const blob = await loadMediaBlob(source.blobKey);
        if (blob) resolvedUrl = URL.createObjectURL(blob);
      }
      if (!resolvedUrl) return;
      const videoEl = this.createVideoElement(source, resolvedUrl, onDurationReady, onTimeUpdate, onEnded);
      this.assets.set(source.id, {
        sourceId: source.id,
        kind: 'video',
        videoEl,
        loadedUrl: targetKey,
      });
      return;
    }

    if (source.type === 'ip_stream' && source.cameraConfig) {
      const cfg = source.cameraConfig;
      const rawUrl = (cfg.streamUrl || '').trim();
      if (!rawUrl) return;
      const isMjpeg =
        cfg.mode === 'hls_mjpeg' &&
        (rawUrl.toLowerCase().includes('mjpeg') ||
          rawUrl.toLowerCase().includes('mjpg') ||
          rawUrl.endsWith('/video'));

      if (isMjpeg) {
        if (existing && existing.loadedUrl === rawUrl) return;
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.src = rawUrl;
        this.assets.set(source.id, {
          sourceId: source.id,
          kind: 'image',
          imageEl: img,
          loadedUrl: rawUrl,
        });
        return;
      }

      const targetPlayUrl =
        cfg.useLocalFfmpegBridge &&
        (rawUrl.startsWith('rtsp://') ||
          rawUrl.startsWith('srt://') ||
          rawUrl.startsWith('rtmp://') ||
          rawUrl.startsWith('udp://'))
          ? `/api/ffmpeg-pull?url=${encodeURIComponent(rawUrl)}`
          : rawUrl;

      if (targetPlayUrl.startsWith('http://') || targetPlayUrl.startsWith('https://') || targetPlayUrl.startsWith('/api/')) {
        if (existing && existing.loadedUrl === targetPlayUrl) return;
        const videoEl = document.createElement('video');
        videoEl.src = targetPlayUrl;
        videoEl.crossOrigin = 'anonymous';
        videoEl.playsInline = true;
        videoEl.autoplay = true;
        videoEl.muted = false;
        videoEl.onloadedmetadata = () => {
          audioEngine.attachMediaElement(source.id, videoEl, source.audio);
          onDurationReady?.(source.id, 0, videoEl.videoWidth, videoEl.videoHeight);
        };
        void videoEl.play().catch(() => {});
        this.assets.set(source.id, {
          sourceId: source.id,
          kind: 'video',
          videoEl,
          loadedUrl: targetPlayUrl,
        });
      }
      return;
    }

    if (source.type === 'audio') {
      const targetKey = source.blobKey || source.url || '';
      if (existing && existing.loadedUrl === targetKey) {
        this.syncPlaybackElement(existing, source);
        return;
      }
      let resolvedUrl = source.url;
      if (!resolvedUrl && source.blobKey) {
        const blob = await loadMediaBlob(source.blobKey);
        if (blob) resolvedUrl = URL.createObjectURL(blob);
      }
      if (!resolvedUrl) return;
      const audioEl = this.createAudioElement(source, resolvedUrl, onDurationReady, onTimeUpdate, onEnded);
      this.assets.set(source.id, {
        sourceId: source.id,
        kind: 'audio',
        audioEl,
        loadedUrl: targetKey,
      });
    }
  }

  public attachLiveStream(source: MediaSource, stream: MediaStream): HTMLVideoElement {
    const existing = this.assets.get(source.id);
    if (existing && existing.kind === 'stream' && existing.stream === stream && existing.videoEl) {
      if (existing.videoEl.paused) {
        void existing.videoEl.play().catch(() => {});
      }
      if (stream.getAudioTracks().length > 0) {
        audioEngine.attachMediaStream(source.id, stream, source.audio);
      }
      return existing.videoEl;
    }

    this.disposeSource(source.id);
    const videoEl = document.createElement('video');
    videoEl.srcObject = stream;
    videoEl.muted = true; // Audio routed through Web Audio API to prevent feedback/doubling
    videoEl.playsInline = true;
    videoEl.autoplay = true;
    videoEl.onloadedmetadata = () => {
      void videoEl.play().catch(() => {});
    };
    void videoEl.play().catch(() => {});

    const onAddTrack = () => {
      void videoEl.play().catch(() => {});
      if (stream.getAudioTracks().length > 0) {
        audioEngine.attachMediaStream(source.id, stream, source.audio);
      }
    };
    stream.addEventListener('addtrack', onAddTrack);

    if (stream.getAudioTracks().length > 0) {
      audioEngine.attachMediaStream(source.id, stream, source.audio);
    }

    this.assets.set(source.id, {
      sourceId: source.id,
      kind: 'stream',
      videoEl,
      stream,
    });
    return videoEl;
  }

  private createVideoElement(
    source: MediaSource,
    url: string,
    onDurationReady?: (sourceId: string, duration: number, width?: number, height?: number) => void,
    onTimeUpdate?: (sourceId: string, currentTime: number) => void,
    onEnded?: (sourceId: string) => void
  ): HTMLVideoElement {
    const videoEl = document.createElement('video');
    videoEl.src = url;
    videoEl.crossOrigin = 'anonymous';
    videoEl.playsInline = true;
    videoEl.preload = 'auto';
    videoEl.loop = source.playback.loop || source.type === 'loop_video';
    // Route audio through Web Audio API so volume, gain, pan, VU meters, and Follow Video work reliably
    videoEl.muted = false;

    let lastTimeEmit = 0;
    videoEl.onloadedmetadata = () => {
      audioEngine.attachMediaElement(source.id, videoEl, source.audio);
      onDurationReady?.(source.id, videoEl.duration || 0, videoEl.videoWidth, videoEl.videoHeight);
    };
    videoEl.ontimeupdate = () => {
      const now = performance.now();
      if (now - lastTimeEmit >= 950 || videoEl.paused || videoEl.ended) {
        lastTimeEmit = now;
        onTimeUpdate?.(source.id, videoEl.currentTime);
      }
    };
    videoEl.onended = () => {
      onEnded?.(source.id);
    };

    if (source.playback.playing) {
      audioEngine.unlock();
      void videoEl.play().catch(() => {});
    }
    return videoEl;
  }

  private createAudioElement(
    source: MediaSource,
    url: string,
    onDurationReady?: (sourceId: string, duration: number) => void,
    onTimeUpdate?: (sourceId: string, currentTime: number) => void,
    onEnded?: (sourceId: string) => void
  ): HTMLAudioElement {
    const audioEl = document.createElement('audio');
    audioEl.src = url;
    audioEl.crossOrigin = 'anonymous';
    audioEl.preload = 'auto';
    audioEl.loop = source.playback.loop;

    let lastTimeEmit = 0;
    audioEl.onloadedmetadata = () => {
      audioEngine.attachMediaElement(source.id, audioEl, source.audio);
      onDurationReady?.(source.id, audioEl.duration || 0);
    };
    audioEl.ontimeupdate = () => {
      const now = performance.now();
      if (now - lastTimeEmit >= 950 || audioEl.paused || audioEl.ended) {
        lastTimeEmit = now;
        onTimeUpdate?.(source.id, audioEl.currentTime);
      }
    };
    audioEl.onended = () => {
      onEnded?.(source.id);
    };

    if (source.playback.playing) {
      audioEngine.unlock();
      void audioEl.play().catch(() => {});
    }
    return audioEl;
  }

  private syncPlaybackElement(asset: ActiveMediaAsset, source: MediaSource): void {
    const el = asset.videoEl || asset.audioEl;
    if (!el) return;
    el.loop = source.playback.loop || source.type === 'loop_video';
    if (source.playback.playing && el.paused) {
      audioEngine.unlock();
      audioEngine.attachMediaElement(source.id, el, source.audio);
      void el.play().catch(() => {});
    } else if (!source.playback.playing && !el.paused) {
      el.pause();
    }
  }

  public seekSource(sourceId: string, timeSeconds: number): void {
    const asset = this.assets.get(sourceId);
    const el = asset?.videoEl || asset?.audioEl;
    if (!el || !Number.isFinite(timeSeconds)) return;
    el.currentTime = Math.max(0, Math.min(el.duration || timeSeconds, timeSeconds));
  }

  public setPlaying(sourceId: string, playing: boolean, audioConfig?: MediaSource['audio']): void {
    const asset = this.assets.get(sourceId);
    const el = asset?.videoEl || asset?.audioEl;
    if (!el) return;
    if (playing) {
      audioEngine.unlock();
      if (audioConfig) {
        audioEngine.attachMediaElement(sourceId, el, audioConfig);
      }
      void el.play().catch(() => {});
    } else {
      el.pause();
    }
  }

  public disposeSource(sourceId: string): void {
    const existing = this.assets.get(sourceId);
    if (!existing) return;

    if (existing.stream) {
      existing.stream.getTracks().forEach((track) => track.stop());
    }
    if (existing.videoEl) {
      existing.videoEl.pause();
      existing.videoEl.srcObject = null;
      if (existing.videoEl.src.startsWith('blob:')) {
        URL.revokeObjectURL(existing.videoEl.src);
      }
      existing.videoEl.removeAttribute('src');
      existing.videoEl.load();
    }
    if (existing.audioEl) {
      existing.audioEl.pause();
      if (existing.audioEl.src.startsWith('blob:')) {
        URL.revokeObjectURL(existing.audioEl.src);
      }
      existing.audioEl.removeAttribute('src');
      existing.audioEl.load();
    }
    if (existing.imageEl && existing.imageEl.src.startsWith('blob:')) {
      URL.revokeObjectURL(existing.imageEl.src);
    }

    audioEngine.detachChannel(sourceId);
    this.assets.delete(sourceId);
  }
}

export const mediaRegistry = new MediaRegistry();
