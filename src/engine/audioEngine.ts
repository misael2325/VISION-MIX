import { AudioConfig, ChannelMeterLevels } from '../types/studio';

interface ChannelNodes {
  sourceNode: MediaElementAudioSourceNode | MediaStreamAudioSourceNode;
  gainNode: GainNode;
  panNode: StereoPannerNode;
  splitter: ChannelSplitterNode;
  analyserL: AnalyserNode;
  analyserR: AnalyserNode;
  dataL: Float32Array<ArrayBuffer>;
  dataR: Float32Array<ArrayBuffer>;
  peakDb: number;
  lastPeakAt: number;
}

class StudioAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private masterStreamDest: MediaStreamAudioDestinationNode | null = null;
  private masterSplitter: ChannelSplitterNode | null = null;
  private masterAnalyserL: AnalyserNode | null = null;
  private masterAnalyserR: AnalyserNode | null = null;
  private masterDataL: Float32Array<ArrayBuffer> | null = null;
  private masterDataR: Float32Array<ArrayBuffer> | null = null;
  private masterPeakDb = -60;
  private masterPeakAt = 0;

  private channels = new Map<string, ChannelNodes>();
  private attachedElements = new WeakSet<HTMLMediaElement>();
  private attachedStreams = new WeakSet<MediaStream>();

  private masterVolume = 1;
  private masterMuted = false;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterStreamDest = this.ctx.createMediaStreamDestination();
      this.masterSplitter = this.ctx.createChannelSplitter(2);
      this.masterAnalyserL = this.ctx.createAnalyser();
      this.masterAnalyserR = this.ctx.createAnalyser();
      this.masterAnalyserL.fftSize = 256;
      this.masterAnalyserR.fftSize = 256;
      this.masterDataL = new Float32Array(new ArrayBuffer(this.masterAnalyserL.fftSize * 4));
      this.masterDataR = new Float32Array(new ArrayBuffer(this.masterAnalyserR.fftSize * 4));

      this.masterGain.connect(this.masterSplitter);
      this.masterSplitter.connect(this.masterAnalyserL, 0);
      this.masterSplitter.connect(this.masterAnalyserR, 1);
      this.masterGain.connect(this.masterStreamDest);
      this.masterGain.connect(this.ctx.destination);
      this.applyMasterGain();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public unlock(): void {
    this.ensureContext();
  }

  public getMasterAudioStream(): MediaStream | null {
    this.ensureContext();
    return this.masterStreamDest?.stream || null;
  }

  public setMaster(volume: number, muted: boolean): void {
    this.masterVolume = volume;
    this.masterMuted = muted;
    this.applyMasterGain();
  }

  private applyMasterGain(): void {
    if (!this.ctx || !this.masterGain) return;
    const target = this.masterMuted ? 0 : Math.max(0, Math.min(1.5, this.masterVolume));
    this.masterGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.015);
  }

  public async setOutputDevice(deviceId: string): Promise<boolean> {
    const ctx = this.ensureContext();
    if (!ctx) return false;
    const ctxWithSink = ctx as AudioContext & { setSinkId?: (id: string) => Promise<void> };
    if (typeof ctxWithSink.setSinkId === 'function') {
      try {
        await ctxWithSink.setSinkId(deviceId === 'default' ? '' : deviceId);
        return true;
      } catch (err) {
        console.warn('Error al cambiar dispositivo de salida de audio:', err);
        return false;
      }
    }
    return false;
  }

  public attachMediaElement(sourceId: string, element: HTMLMediaElement, config: AudioConfig): void {
    if (this.attachedElements.has(element)) {
      this.updateChannel(sourceId, config, true);
      return;
    }
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    try {
      const sourceNode = ctx.createMediaElementSource(element);
      this.wireChannel(sourceId, sourceNode, config);
      this.attachedElements.add(element);
    } catch (err) {
      console.warn(`No se pudo conectar elemento multimedia (${sourceId}) a Web Audio:`, err);
    }
  }

  public attachMediaStream(sourceId: string, stream: MediaStream, config: AudioConfig): void {
    if (stream.getAudioTracks().length === 0) return;
    if (this.attachedStreams.has(stream)) {
      this.updateChannel(sourceId, config, true);
      return;
    }
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    try {
      this.detachChannel(sourceId);
      const sourceNode = ctx.createMediaStreamSource(stream);
      this.wireChannel(sourceId, sourceNode, config);
      this.attachedStreams.add(stream);
    } catch (err) {
      console.warn(`No se pudo conectar MediaStream (${sourceId}) a Web Audio:`, err);
    }
  }

  private wireChannel(
    sourceId: string,
    sourceNode: MediaElementAudioSourceNode | MediaStreamAudioSourceNode,
    config: AudioConfig
  ): void {
    if (!this.ctx || !this.masterGain) return;
    const gainNode = this.ctx.createGain();
    const panNode = this.ctx.createStereoPanner();
    const splitter = this.ctx.createChannelSplitter(2);
    const analyserL = this.ctx.createAnalyser();
    const analyserR = this.ctx.createAnalyser();
    analyserL.fftSize = 256;
    analyserR.fftSize = 256;

    sourceNode.connect(gainNode);
    gainNode.connect(panNode);
    panNode.connect(splitter);
    splitter.connect(analyserL, 0);
    splitter.connect(analyserR, 1);
    panNode.connect(this.masterGain);

    this.channels.set(sourceId, {
      sourceNode,
      gainNode,
      panNode,
      splitter,
      analyserL,
      analyserR,
      dataL: new Float32Array(new ArrayBuffer(analyserL.fftSize * 4)),
      dataR: new Float32Array(new ArrayBuffer(analyserR.fftSize * 4)),
      peakDb: -60,
      lastPeakAt: 0,
    });

    this.updateChannel(sourceId, config, true);
  }

  public updateChannel(sourceId: string, config: AudioConfig, isActiveInProgram: boolean): void {
    const ch = this.channels.get(sourceId);
    if (!ch || !this.ctx) return;

    const shouldSilenceForFollow = config.audioFollowVideo && !isActiveInProgram;
    const gainMultiplier = Math.pow(10, config.gainDb / 20);
    const targetGain =
      !config.enabled || config.muted || shouldSilenceForFollow
        ? 0
        : Math.max(0, Math.min(4, config.volume * gainMultiplier));

    ch.gainNode.gain.setTargetAtTime(targetGain, this.ctx.currentTime, 0.02);
    ch.panNode.pan.setTargetAtTime(Math.max(-1, Math.min(1, config.pan)), this.ctx.currentTime, 0.02);
  }

  public detachChannel(sourceId: string): void {
    const ch = this.channels.get(sourceId);
    if (!ch) return;
    try {
      ch.sourceNode.disconnect();
      ch.gainNode.disconnect();
      ch.panNode.disconnect();
      ch.splitter.disconnect();
    } catch {
      // Ignore disconnect errors
    }
    this.channels.delete(sourceId);
  }

  private computeRmsDb(analyser: AnalyserNode, buffer: Float32Array<ArrayBuffer>): number {
    analyser.getFloatTimeDomainData(buffer);
    let sum = 0;
    for (let i = 0; i < buffer.length; i++) {
      const sample = buffer[i];
      sum += sample * sample;
    }
    const rms = Math.sqrt(sum / buffer.length);
    if (rms < 0.0001) return -60;
    const db = 20 * Math.log10(rms);
    return Math.max(-60, Math.min(0, db));
  }

  public getChannelMeters(sourceId: string): ChannelMeterLevels {
    const ch = this.channels.get(sourceId);
    if (!ch) return { leftDb: -60, rightDb: -60, peakDb: -60 };
    const leftDb = this.computeRmsDb(ch.analyserL, ch.dataL);
    const rightDb = this.computeRmsDb(ch.analyserR, ch.dataR);
    const currentMax = Math.max(leftDb, rightDb);
    const now = performance.now();
    if (currentMax >= ch.peakDb || now - ch.lastPeakAt > 1400) {
      ch.peakDb = currentMax;
      ch.lastPeakAt = now;
    }
    return { leftDb, rightDb, peakDb: ch.peakDb };
  }

  public getMasterMeters(): ChannelMeterLevels {
    if (!this.masterAnalyserL || !this.masterAnalyserR || !this.masterDataL || !this.masterDataR) {
      return { leftDb: -60, rightDb: -60, peakDb: -60 };
    }
    const leftDb = this.computeRmsDb(this.masterAnalyserL, this.masterDataL);
    const rightDb = this.computeRmsDb(this.masterAnalyserR, this.masterDataR);
    const currentMax = Math.max(leftDb, rightDb);
    const now = performance.now();
    if (currentMax >= this.masterPeakDb || now - this.masterPeakAt > 1400) {
      this.masterPeakDb = currentMax;
      this.masterPeakAt = now;
    }
    return { leftDb, rightDb, peakDb: this.masterPeakDb };
  }
}

export const audioEngine = new StudioAudioEngine();
