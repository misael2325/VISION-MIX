import React, { useState } from 'react';
import { X, Timer, Clock, Play, Layers } from 'lucide-react';
import { MediaSource } from '../types/studio';

interface QuickTimerModalProps {
  open: boolean;
  onClose: () => void;
  onCreateTimer: (source: MediaSource, target: 'preview' | 'overlay' | 'program') => void;
}

const PRESET_MINUTES = [1, 3, 5, 10, 15, 20, 30, 45, 60];

export const QuickTimerModal: React.FC<QuickTimerModalProps> = ({
  open,
  onClose,
  onCreateTimer,
}) => {
  const [mode, setMode] = useState<'countdown' | 'target_time' | 'clock' | 'stopwatch'>('countdown');
  const [minutes, setMinutes] = useState(5);
  const [seconds, setSeconds] = useState(0);
  const [targetTimeHHMM, setTargetTimeHHMM] = useState('19:00');
  const [label, setLabel] = useState('INICIAMOS EN');
  const [endMessage, setEndMessage] = useState('');
  const [showProgressBar, setShowProgressBar] = useState(true);
  const [alertLastSeconds, setAlertLastSeconds] = useState(60);
  const [color, setColor] = useState('#FFFFFF');
  const [accentColor, setAccentColor] = useState('#F97316');
  const [bgOpacity, setBgOpacity] = useState(0.55);
  const [autoStart, setAutoStart] = useState(true);

  if (!open) return null;

  const buildAndSubmit = (target: 'preview' | 'overlay' | 'program') => {
    const totalSecs = Math.max(1, minutes * 60 + seconds);
    const id = `src_timer_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`;

    const defaultName =
      mode === 'clock'
        ? 'Reloj en Vivo'
        : mode === 'stopwatch'
        ? 'Cronómetro'
        : mode === 'target_time'
        ? `Cuenta hasta ${targetTimeHHMM}`
        : `Cuenta Regresiva ${minutes}m`;

    const source: MediaSource = {
      id,
      name: label.trim() ? `${defaultName} · ${label.trim()}` : defaultName,
      type: 'clock',
      clockConfig: {
        mode,
        format24h: true,
        showSeconds: true,
        countdownSeconds: totalSecs,
        remainingSeconds: totalSecs,
        elapsedSeconds: 0,
        targetTimeHHMM: mode === 'target_time' ? targetTimeHHMM : undefined,
        endMessage: endMessage.trim() || undefined,
        showProgressBar,
        alertLastSeconds,
        running: mode === 'clock' || mode === 'target_time' ? true : autoStart,
        label: label.trim(),
        color,
        accentColor,
        backgroundColor: '#0B0D12',
        backgroundOpacity: bgOpacity,
        fontSize: 96,
      },
      audio: {
        enabled: false,
        volume: 1,
        gainDb: 0,
        pan: 0,
        muted: false,
        audioFollowVideo: true,
        outputDeviceId: 'default',
      },
      playback: {
        playing: false,
        loop: false,
        currentTime: 0,
        duration: 0,
        autoPlayOnProgram: false,
        pauseOnExitProgram: false,
      },
      status: 'ready',
    };

    onCreateTimer(source, target);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
      <div className="w-full max-w-2xl bg-[#181B22] border border-[#323743] rounded-md shadow-2xl flex flex-col max-h-[90vh] overflow-hidden">
        <div className="px-4 py-3 bg-[#1E212A] border-b border-[#2D323D] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Timer className="w-4 h-4 text-[#F97316]" />
            <div>
              <h2 className="text-sm font-bold text-white">
                Creador Rápido de Cuentas Regresivas y Relojes
              </h2>
              <p className="text-xs text-[#9CA3AF]">
                Crea temporizadores inteligentes en un clic y envíalos a Vista Previa, Programa o como Superposición
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded hover:bg-[#2B303D] text-[#9CA3AF] hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4 text-xs">
          {/* Mode Tabs */}
          <div className="grid grid-cols-4 gap-1.5 bg-[#111317] p-1 rounded border border-[#2A2E37]">
            {[
              { id: 'countdown', label: 'Por Duración' },
              { id: 'target_time', label: 'Hasta Hora Exacta' },
              { id: 'clock', label: 'Reloj Local PC' },
              { id: 'stopwatch', label: 'Cronómetro' },
            ].map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setMode(m.id as typeof mode)}
                className={`py-2 px-2 rounded text-xs font-semibold transition-colors ${
                  mode === m.id
                    ? 'bg-[#EA580C] text-white'
                    : 'text-[#9CA3AF] hover:text-white hover:bg-[#1D2028]'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          {/* Mode specific quick picker */}
          {mode === 'countdown' && (
            <div className="bg-[#121419] border border-[#2A2E37] rounded p-3 space-y-3">
              <div className="font-semibold text-white">Duración rápida (1 clic)</div>
              <div className="flex flex-wrap gap-1.5">
                {PRESET_MINUTES.map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => {
                      setMinutes(m);
                      setSeconds(0);
                    }}
                    className={`px-3 py-1.5 rounded font-mono-tabular font-semibold border transition-colors ${
                      minutes === m && seconds === 0
                        ? 'bg-[#EA580C]/25 border-[#EA580C] text-[#FDBA74]'
                        : 'bg-[#1B1E26] border-[#2E3440] text-[#D1D5DB] hover:bg-[#242833]'
                    }`}
                  >
                    {m} min
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-3 pt-1">
                <label className="flex flex-col gap-1 text-[#9CA3AF]">
                  Minutos personalizados
                  <input
                    type="number"
                    min={0}
                    max={999}
                    value={minutes}
                    onChange={(e) => setMinutes(Math.max(0, Number(e.target.value)))}
                    className="px-2.5 py-1.5 bg-[#111317] border border-[#2F3542] rounded text-white font-mono-tabular"
                  />
                </label>
                <label className="flex flex-col gap-1 text-[#9CA3AF]">
                  Segundos
                  <input
                    type="number"
                    min={0}
                    max={59}
                    value={seconds}
                    onChange={(e) => setSeconds(Math.max(0, Math.min(59, Number(e.target.value))))}
                    className="px-2.5 py-1.5 bg-[#111317] border border-[#2F3542] rounded text-white font-mono-tabular"
                  />
                </label>
              </div>
            </div>
          )}

          {mode === 'target_time' && (
            <div className="bg-[#121419] border border-[#2A2E37] rounded p-3 space-y-2">
              <div className="flex items-center gap-2 font-semibold text-white">
                <Clock className="w-4 h-4 text-[#F97316]" />
                <span>Contar automáticamente hasta la hora exacta de la PC</span>
              </div>
              <input
                type="time"
                value={targetTimeHHMM}
                onChange={(e) => setTargetTimeHHMM(e.target.value)}
                className="px-3 py-2 bg-[#111317] border border-[#2F3542] rounded text-sm text-white font-mono-tabular"
              />
            </div>
          )}

          {/* Label, End Message & Styling */}
          <div className="bg-[#121419] border border-[#2A2E37] rounded p-3 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="flex flex-col gap-1 text-[#D1D5DB]">
                Título superior (opcional)
                <input
                  type="text"
                  value={label}
                  onChange={(e) => setLabel(e.target.value)}
                  placeholder="Ej. INICIAMOS EN, PAUSA..."
                  className="px-2.5 py-1.5 bg-[#111317] border border-[#2F3542] rounded text-white"
                />
              </label>
              {(mode === 'countdown' || mode === 'target_time') && (
                <label className="flex flex-col gap-1 text-[#D1D5DB]">
                  Texto al llegar a 00:00 (opcional)
                  <input
                    type="text"
                    value={endMessage}
                    onChange={(e) => setEndMessage(e.target.value)}
                    placeholder="Ej. ¡Comenzamos!"
                    className="px-2.5 py-1.5 bg-[#111317] border border-[#2F3542] rounded text-white"
                  />
                </label>
              )}
            </div>

            <div className="grid grid-cols-3 gap-3">
              <label className="flex flex-col gap-1 text-[#9CA3AF]">
                Color dígitos
                <input
                  type="color"
                  value={color}
                  onChange={(e) => setColor(e.target.value)}
                  className="w-full h-8 bg-transparent border border-[#2F3542] rounded"
                />
              </label>
              <label className="flex flex-col gap-1 text-[#9CA3AF]">
                Color barra
                <input
                  type="color"
                  value={accentColor}
                  onChange={(e) => setAccentColor(e.target.value)}
                  className="w-full h-8 bg-transparent border border-[#2F3542] rounded"
                />
              </label>
              <label className="flex flex-col gap-1 text-[#9CA3AF]">
                Fondo ({Math.round(bgOpacity * 100)}%)
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={bgOpacity}
                  onChange={(e) => setBgOpacity(parseFloat(e.target.value))}
                  className="studio-slider mt-2"
                />
              </label>
            </div>

            <div className="flex flex-wrap gap-4 pt-1">
              {(mode === 'countdown' || mode === 'target_time') && (
                <>
                  <label className="flex items-center gap-2 text-[#D1D5DB] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={showProgressBar}
                      onChange={(e) => setShowProgressBar(e.target.checked)}
                      className="accent-[#EA580C]"
                    />
                    <span>Barra de progreso</span>
                  </label>
                  <label className="flex items-center gap-2 text-[#D1D5DB] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={alertLastSeconds > 0}
                      onChange={(e) => setAlertLastSeconds(e.target.checked ? 60 : 0)}
                      className="accent-[#EA580C]"
                    />
                    <span>Alerta visual últimos 60s</span>
                  </label>
                </>
              )}
              {(mode === 'countdown' || mode === 'stopwatch') && (
                <label className="flex items-center gap-2 text-[#D1D5DB] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={autoStart}
                    onChange={(e) => setAutoStart(e.target.checked)}
                    className="accent-[#16A34A]"
                  />
                  <span>Iniciar conteo inmediatamente</span>
                </label>
              )}
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="px-4 py-3 bg-[#1E212A] border-t border-[#2D323D] flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 rounded bg-[#262B35] hover:bg-[#313744] text-xs font-medium text-[#E5E7EB]"
          >
            Cancelar
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => buildAndSubmit('overlay')}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#2563EB] hover:bg-[#1D4ED8] text-xs font-semibold text-white"
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Activar como Superposición</span>
            </button>
            <button
              type="button"
              onClick={() => buildAndSubmit('preview')}
              className="px-3 py-1.5 rounded bg-[#EA580C] hover:bg-[#DC2626] text-xs font-semibold text-white"
            >
              Enviar a Vista Previa
            </button>
            <button
              type="button"
              onClick={() => buildAndSubmit('program')}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#16A34A] hover:bg-[#15803D] text-xs font-bold text-white"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>Lanzar a Programa</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
