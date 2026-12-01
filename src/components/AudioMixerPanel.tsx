import React, { useEffect, useState } from 'react';
import { Volume2, VolumeX, Play, Pause, Headphones } from 'lucide-react';
import { ChannelMeterLevels, MediaSource } from '../types/studio';
import { audioEngine } from '../engine/audioEngine';

interface AudioMixerPanelProps {
  sources: MediaSource[];
  activeProgramSourceIds: Set<string>;
  masterVolume: number;
  masterMuted: boolean;
  onChangeMasterVolume: (vol: number) => void;
  onToggleMasterMute: () => void;
  onUpdateSourceAudio: (sourceId: string, patch: Partial<MediaSource['audio']>) => void;
  onToggleSourcePlay: (sourceId: string) => void;
}

function dbToPercent(db: number): number {
  return Math.max(0, Math.min(100, ((db + 60) / 60) * 100));
}

const VuMeterBar: React.FC<{ levels: ChannelMeterLevels }> = ({ levels }) => {
  const leftPct = dbToPercent(levels.leftDb);
  const rightPct = dbToPercent(levels.rightDb);
  const peakPct = dbToPercent(levels.peakDb);

  return (
    <div className="flex gap-1 h-24 w-4 bg-[#0D0F12] border border-[#262B35] rounded-xs p-0.5 relative">
      {[leftPct, rightPct].map((pct, i) => (
        <div key={i} className="flex-1 bg-[#171A21] rounded-xs relative overflow-hidden flex flex-col justify-end">
          <div
            className="w-full transition-none"
            style={{
              height: `${pct}%`,
              background:
                pct > 85
                  ? '#EF4444'
                  : pct > 68
                  ? '#F59E0B'
                  : '#22C55E',
            }}
          />
        </div>
      ))}
      {peakPct > 2 && (
        <div
          className="absolute left-0 right-0 h-0.5 bg-white/80 pointer-events-none"
          style={{ bottom: `${peakPct}%` }}
        />
      )}
    </div>
  );
};

export const AudioMixerPanel: React.FC<AudioMixerPanelProps> = ({
  sources,
  activeProgramSourceIds,
  masterVolume,
  masterMuted,
  onChangeMasterVolume,
  onToggleMasterMute,
  onUpdateSourceAudio,
  onToggleSourcePlay,
}) => {
  const [meters, setMeters] = useState<Record<string, ChannelMeterLevels>>({});
  const [masterMeter, setMasterMeter] = useState<ChannelMeterLevels>({
    leftDb: -60,
    rightDb: -60,
    peakDb: -60,
  });
  const [outputDevices, setOutputDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedOutputId, setSelectedOutputId] = useState<string>('default');

  const audioSources = sources.filter(
    (s) =>
      s.type === 'audio' ||
      s.type === 'video' ||
      s.type === 'loop_video' ||
      s.type === 'playlist' ||
      s.type === 'camera' ||
      s.type === 'hdmi' ||
      s.type === 'screen' ||
      s.type === 'window'
  );

  useEffect(() => {
    const refreshDevices = async () => {
      if (!navigator.mediaDevices?.enumerateDevices) return;
      try {
        const list = await navigator.mediaDevices.enumerateDevices();
        setOutputDevices(list.filter((d) => d.kind === 'audiooutput'));
      } catch {
        // Ignore device enumeration errors if permission not granted yet
      }
    };
    void refreshDevices();
    navigator.mediaDevices?.addEventListener?.('devicechange', refreshDevices);
    return () => {
      navigator.mediaDevices?.removeEventListener?.('devicechange', refreshDevices);
    };
  }, []);

  useEffect(() => {
    let rafId = 0;
    const tick = () => {
      const next: Record<string, ChannelMeterLevels> = {};
      for (const s of audioSources) {
        next[s.id] = audioEngine.getChannelMeters(s.id);
      }
      setMeters(next);
      setMasterMeter(audioEngine.getMasterMeters());
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [audioSources]);

  const handleOutputDeviceChange = async (deviceId: string) => {
    setSelectedOutputId(deviceId);
    await audioEngine.setOutputDevice(deviceId);
  };

  return (
    <div className="w-[340px] shrink-0 bg-[#16181D] border-l border-[#2A2E37] flex flex-col h-full min-h-0 select-none">
      {/* Header + Output Device Selector */}
      <div className="h-9 px-3 bg-[#1C1F26] border-b border-[#2A2E37] flex items-center justify-between gap-2 shrink-0">
        <span className="text-xs font-semibold text-[#F3F4F6] tracking-wide whitespace-nowrap">
          Mezclador de Audio
        </span>
        <div className="flex items-center gap-1 min-w-0">
          <Headphones className="w-3.5 h-3.5 text-[#9CA3AF] shrink-0" />
          <select
            value={selectedOutputId}
            onChange={(e) => void handleOutputDeviceChange(e.target.value)}
            title="Dispositivo de salida de audio"
            className="max-w-[155px] bg-[#111317] border border-[#2E3340] rounded px-1.5 py-0.5 text-[11px] text-[#E5E7EB] outline-none truncate"
          >
            <option value="default">Salida predeterminada</option>
            {outputDevices.map((d, idx) => (
              <option key={d.deviceId || idx} value={d.deviceId}>
                {d.label || `Salida de audio ${idx + 1}`}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Channels Strip Area */}
      <div className="flex-1 overflow-x-auto overflow-y-hidden p-2 flex gap-2 min-h-0">
        {/* Master Bus Strip */}
        <div className="w-[96px] shrink-0 bg-[#1B1E26] border border-[#343B48] rounded p-2 flex flex-col justify-between gap-1.5">
          <div className="text-center">
            <div className="text-[11px] font-bold text-[#22C55E] tracking-wide">
              MAESTRO
            </div>
            <div className="text-[10px] text-[#8B93A3] font-mono-tabular">
              {Math.round(masterVolume * 100)}%
            </div>
          </div>

          <div className="flex items-center justify-center gap-2 flex-1 min-h-0">
            <VuMeterBar levels={masterMeter} />
            <div className="flex flex-col items-center h-24 justify-center">
              <input
                type="range"
                min={0}
                max={1.5}
                step={0.01}
                value={masterVolume}
                onChange={(e) => onChangeMasterVolume(parseFloat(e.target.value))}
                style={{ writingMode: 'vertical-lr', direction: 'rtl' }}
                className="h-24 w-4 accent-[#22C55E] cursor-pointer"
                title="Volumen Maestro"
              />
            </div>
          </div>

          <div className="text-[10px] text-center font-mono-tabular text-[#9CA3AF]">
            {masterMeter.peakDb <= -59 ? '-∞ dB' : `${masterMeter.peakDb.toFixed(1)} dB`}
          </div>

          <button
            type="button"
            onClick={onToggleMasterMute}
            className={`w-full py-1 rounded text-[11px] font-bold flex items-center justify-center gap-1 transition-colors border ${
              masterMuted
                ? 'bg-[#DC2626] border-[#EF4444] text-white'
                : 'bg-[#252A34] border-[#353C4A] text-[#D1D5DB] hover:bg-[#2F3542]'
            }`}
          >
            {masterMuted ? <VolumeX className="w-3 h-3" /> : <Volume2 className="w-3 h-3" />}
            <span>{masterMuted ? 'SILENCIADO' : 'SILENCIAR'}</span>
          </button>
        </div>

        {/* Individual Source Channels */}
        {audioSources.length === 0 ? (
          <div className="flex-1 flex items-center justify-center text-center px-3 text-xs text-[#6B7280]">
            Agrega videos, archivos MP3/WAV o cámaras para controlar su audio aquí.
          </div>
        ) : (
          audioSources.map((src) => {
            const level = meters[src.id] || { leftDb: -60, rightDb: -60, peakDb: -60 };
            const isInProgram = activeProgramSourceIds.has(src.id);
            const hasPlayable =
              src.type === 'audio' || src.type === 'video' || src.type === 'loop_video' || src.type === 'playlist';

            return (
              <div
                key={src.id}
                className="w-[104px] shrink-0 bg-[#191C22] border border-[#2B303B] rounded p-1.5 flex flex-col justify-between gap-1"
              >
                <div className="flex items-center justify-between gap-1">
                  <span
                    className="text-[11px] font-medium text-[#E5E7EB] truncate"
                    title={src.name}
                  >
                    {src.name}
                  </span>
                </div>

                {/* VU + Fader */}
                <div className="flex items-center justify-center gap-2">
                  <VuMeterBar levels={level} />
                  <input
                    type="range"
                    min={0}
                    max={1.5}
                    step={0.01}
                    value={src.audio.volume}
                    onChange={(e) =>
                      onUpdateSourceAudio(src.id, { volume: parseFloat(e.target.value) })
                    }
                    style={{ writingMode: 'vertical-lr', direction: 'rtl' }}
                    className="h-24 w-4 accent-[#F97316] cursor-pointer"
                    title={`Volumen: ${Math.round(src.audio.volume * 100)}%`}
                  />
                </div>

                {/* Gain & Balance */}
                <div className="space-y-1 text-[10px] text-[#9CA3AF]">
                  <div className="flex items-center justify-between">
                    <span>Ganancia</span>
                    <span className="font-mono-tabular">
                      {src.audio.gainDb > 0 ? `+${src.audio.gainDb}` : src.audio.gainDb}dB
                    </span>
                  </div>
                  <input
                    type="range"
                    min={-12}
                    max={12}
                    step={1}
                    value={src.audio.gainDb}
                    onChange={(e) =>
                      onUpdateSourceAudio(src.id, { gainDb: parseInt(e.target.value, 10) })
                    }
                    className="studio-slider w-full"
                  />

                  <div className="flex items-center justify-between">
                    <span>Balance</span>
                    <span className="font-mono-tabular">
                      {src.audio.pan === 0
                        ? 'C'
                        : src.audio.pan < 0
                        ? `I${Math.abs(Math.round(src.audio.pan * 100))}`
                        : `D${Math.round(src.audio.pan * 100)}`}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={-1}
                    max={1}
                    step={0.05}
                    value={src.audio.pan}
                    onChange={(e) =>
                      onUpdateSourceAudio(src.id, { pan: parseFloat(e.target.value) })
                    }
                    className="studio-slider w-full"
                  />
                </div>

                {/* Controls Row: MUTE, AFV, Play/Pause */}
                <div className="grid grid-cols-3 gap-1 pt-0.5">
                  <button
                    type="button"
                    title="Silenciar canal"
                    onClick={() =>
                      onUpdateSourceAudio(src.id, { muted: !src.audio.muted })
                    }
                    className={`py-1 rounded text-[10px] font-bold border ${
                      src.audio.muted
                        ? 'bg-[#DC2626] border-[#EF4444] text-white'
                        : 'bg-[#232730] border-[#323846] text-[#D1D5DB]'
                    }`}
                  >
                    M
                  </button>

                  <button
                    type="button"
                    title={
                      src.audio.audioFollowVideo
                        ? 'Audio sigue al Programa (activo)'
                        : 'Audio siempre activo (independiente de Programa)'
                    }
                    onClick={() =>
                      onUpdateSourceAudio(src.id, {
                        audioFollowVideo: !src.audio.audioFollowVideo,
                      })
                    }
                    className={`py-1 rounded text-[10px] font-bold border ${
                      !src.audio.audioFollowVideo || isInProgram
                        ? 'bg-[#16A34A]/25 border-[#16A34A] text-[#4ADE80]'
                        : 'bg-[#232730] border-[#323846] text-[#9CA3AF]'
                    }`}
                  >
                    {src.audio.audioFollowVideo ? 'SEG' : 'FIJO'}
                  </button>

                  {hasPlayable ? (
                    <button
                      type="button"
                      title={src.playback.playing ? 'Pausar' : 'Reproducir'}
                      onClick={() => onToggleSourcePlay(src.id)}
                      className="py-1 rounded text-[10px] bg-[#232730] hover:bg-[#2F3542] border border-[#323846] text-white flex items-center justify-center"
                    >
                      {src.playback.playing ? (
                        <Pause className="w-3 h-3" />
                      ) : (
                        <Play className="w-3 h-3" />
                      )}
                    </button>
                  ) : (
                    <button
                      type="button"
                      title="Activar/Desactivar audio de fuente"
                      onClick={() =>
                        onUpdateSourceAudio(src.id, { enabled: !src.audio.enabled })
                      }
                      className={`py-1 rounded text-[10px] font-bold border ${
                        src.audio.enabled
                          ? 'bg-[#1D4ED8]/30 border-[#3B82F6] text-[#93C5FD]'
                          : 'bg-[#232730] border-[#323846] text-[#6B7280]'
                      }`}
                    >
                      AUD
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
