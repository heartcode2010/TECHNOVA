import React, { useEffect, useRef, useState } from 'react';
import { Timer, Play, Pause, RotateCcw, Volume2, VolumeX, X, CheckCircle2 } from 'lucide-react';
import { logStudyXp } from '../utils/studyProgress';

type SoundMode = 'off' | 'rain' | 'brown' | 'drone';

const PRESETS = [
  { id: '25', label: '25 / 5', focusMin: 25, breakMin: 5 },
  { id: '50', label: '50 / 10', focusMin: 50, breakMin: 10 },
  { id: '15', label: '15 / 3', focusMin: 15, breakMin: 3 },
];

export const FocusTimerDock: React.FC = () => {
  const [open, setOpen] = useState(false);
  const [presetId, setPresetId] = useState('25');
  const [phase, setPhase] = useState<'focus' | 'break'>('focus');
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [running, setRunning] = useState(false);
  const [soundMode, setSoundMode] = useState<SoundMode>('off');
  const [volume, setVolume] = useState(0.3);
  const [completedBanner, setCompletedBanner] = useState(false);
  const [sessionsToday, setSessionsToday] = useState(0);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const gainRef = useRef<GainNode | null>(null);
  const sourceCleanupRef = useRef<(() => void) | null>(null);

  const activePreset = PRESETS.find((p) => p.id === presetId) || PRESETS[0];

  const stopAmbient = () => {
    if (sourceCleanupRef.current) {
      try {
        sourceCleanupRef.current();
      } catch {
        // ignore
      }
      sourceCleanupRef.current = null;
    }
  };

  const startAmbient = (mode: SoundMode, vol: number) => {
    stopAmbient();
    if (mode === 'off') return;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    if (!audioCtxRef.current) {
      audioCtxRef.current = new AudioCtx();
    }
    const ctx = audioCtxRef.current;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }

    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(Math.max(0.001, vol * 0.35), ctx.currentTime);
    masterGain.connect(ctx.destination);
    gainRef.current = masterGain;

    if (mode === 'brown' || mode === 'rain') {
      const bufferSize = ctx.sampleRate * 3;
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      let lastOut = 0.0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        if (mode === 'brown') {
          data[i] = (lastOut + 0.02 * white) / 1.02;
          lastOut = data[i];
          data[i] *= 2.4;
        } else {
          // Soft rain texture
          data[i] = (lastOut + 0.08 * white) / 1.08;
          lastOut = data[i];
          data[i] *= 1.3;
        }
      }
      const noise = ctx.createBufferSource();
      noise.buffer = buffer;
      noise.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = mode === 'rain' ? 'bandpass' : 'lowpass';
      filter.frequency.value = mode === 'rain' ? 1150 : 420;
      filter.Q.value = mode === 'rain' ? 0.65 : 0.7;

      noise.connect(filter);
      filter.connect(masterGain);
      noise.start();

      sourceCleanupRef.current = () => {
        noise.stop();
        noise.disconnect();
        filter.disconnect();
        masterGain.disconnect();
      };
    } else if (mode === 'drone') {
      const freqs = [110, 164.81, 220];
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 360;
      filter.connect(masterGain);

      const oscs = freqs.map((f, idx) => {
        const osc = ctx.createOscillator();
        const og = ctx.createGain();
        osc.type = idx === 0 ? 'sine' : 'triangle';
        osc.frequency.value = f;
        og.gain.value = idx === 0 ? 0.25 : 0.1;
        osc.connect(og);
        og.connect(filter);
        osc.start();
        return { osc, og };
      });

      sourceCleanupRef.current = () => {
        oscs.forEach(({ osc, og }) => {
          osc.stop();
          osc.disconnect();
          og.disconnect();
        });
        filter.disconnect();
        masterGain.disconnect();
      };
    }
  };

  useEffect(() => {
    if (soundMode === 'off') {
      stopAmbient();
    } else if (running || open) {
      startAmbient(soundMode, volume);
    }
  }, [soundMode]);

  useEffect(() => {
    if (gainRef.current && audioCtxRef.current) {
      gainRef.current.gain.setTargetAtTime(Math.max(0.001, volume * 0.35), audioCtxRef.current.currentTime, 0.08);
    }
  }, [volume]);

  useEffect(() => {
    return () => {
      stopAmbient();
    };
  }, []);

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          if (phase === 'focus') {
            logStudyXp(20, 'focus-timer');
            setSessionsToday((n) => n + 1);
            setCompletedBanner(true);
            window.setTimeout(() => setCompletedBanner(false), 5000);
            setPhase('break');
            return activePreset.breakMin * 60;
          } else {
            setPhase('focus');
            setRunning(false);
            return activePreset.focusMin * 60;
          }
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [running, phase, activePreset]);

  const selectPreset = (id: string) => {
    const p = PRESETS.find((x) => x.id === id) || PRESETS[0];
    setPresetId(p.id);
    setPhase('focus');
    setRunning(false);
    setSecondsLeft(p.focusMin * 60);
  };

  const resetTimer = () => {
    setRunning(false);
    setSecondsLeft((phase === 'focus' ? activePreset.focusMin : activePreset.breakMin) * 60);
  };

  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');
  const totalSec = (phase === 'focus' ? activePreset.focusMin : activePreset.breakMin) * 60;
  const pct = Math.min(100, Math.max(0, ((totalSec - secondsLeft) / totalSec) * 100));

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="Focus timer and ambient sound"
        className={`relative flex h-9 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium cursor-pointer transition-colors ${
          running
            ? 'border-[#059669] bg-[#ECFDF5] dark:bg-[#10B981]/15 text-[#059669] dark:text-[#34D399]'
            : 'border-[#E2E8F0] dark:border-[#1E252E] text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-white'
        }`}
      >
        <Timer size={14} />
        <span className="font-mono text-[11px] tabular-nums hidden xl:inline">
          {running ? `${mins}:${secs}` : 'Focus'}
        </span>
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-80 max-w-[92vw] rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] shadow-2xl p-4 space-y-4 z-50">
          <div className="flex items-center justify-between">
            <div>
              <div className="font-heading text-sm font-bold">
                {phase === 'focus' ? 'Focus Session' : 'Short Break'}
              </div>
              <div className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                {sessionsToday > 0 ? `${sessionsToday} completed today · +${sessionsToday * 20} XP` : 'Earn +20 streak XP per block'}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close timer"
              className="flex h-7 w-7 items-center justify-center rounded-lg text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-white cursor-pointer"
            >
              <X size={15} />
            </button>
          </div>

          {completedBanner && (
            <div className="rounded-xl bg-[#ECFDF5] dark:bg-[#10B981]/15 px-3 py-2 text-xs font-medium text-[#059669] dark:text-[#34D399] flex items-center gap-1.5">
              <CheckCircle2 size={14} /> Focus block done! +20 XP logged.
            </div>
          )}

          {/* Presets */}
          <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-[#F8FAFC] dark:bg-[#090B0E]">
            {PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => selectPreset(p.id)}
                className={`min-h-[32px] rounded-lg text-[11px] font-semibold cursor-pointer transition-colors ${
                  presetId === p.id
                    ? 'bg-[#FFFFFF] dark:bg-[#18202A] text-[#0F172A] dark:text-white shadow-sm'
                    : 'text-[#64748B] dark:text-[#94A3B8]'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          {/* Clock */}
          <div className="text-center space-y-2 py-1">
            <div className="font-mono text-4xl font-bold tracking-tight tabular-nums text-[#0F172A] dark:text-[#F8FAFC]">
              {mins}:{secs}
            </div>
            <div className="h-1.5 w-full rounded-full bg-[#E2E8F0] dark:bg-[#1E252E] overflow-hidden">
              <div
                className="h-full bg-[#059669] dark:bg-[#10B981] transition-all duration-500"
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>

          {/* Playback Controls */}
          <div className="flex items-center justify-center gap-2">
            <button
              type="button"
              onClick={() => {
                setRunning((r) => {
                  const next = !r;
                  if (next && soundMode !== 'off') startAmbient(soundMode, volume);
                  return next;
                });
              }}
              className="flex-1 inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl bg-[#059669] dark:bg-[#10B981] text-xs font-semibold text-white dark:text-[#06150E] cursor-pointer"
            >
              {running ? <Pause size={14} /> : <Play size={14} />}
              <span>{running ? 'Pause' : 'Start Focus'}</span>
            </button>
            <button
              type="button"
              onClick={resetTimer}
              aria-label="Reset timer"
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] text-[#64748B] dark:text-[#94A3B8] cursor-pointer"
            >
              <RotateCcw size={15} />
            </button>
          </div>

          {/* Ambient Web Audio Synthesis */}
          <div className="border-t border-[#E2E8F0] dark:border-[#1E252E] pt-3 space-y-2.5">
            <div className="flex items-center justify-between text-[11px] font-semibold text-[#475569] dark:text-[#CBD5E1]">
              <span className="inline-flex items-center gap-1.5">
                {soundMode === 'off' ? <VolumeX size={13} /> : <Volume2 size={13} className="text-[#059669] dark:text-[#10B981]" />}
                Ambient Sound
              </span>
              <span className="font-mono text-[#94A3B8]">Zero-data synth</span>
            </div>
            <div className="grid grid-cols-4 gap-1">
              {([
                { id: 'off', label: 'Off' },
                { id: 'rain', label: 'Rain' },
                { id: 'brown', label: 'Noise' },
                { id: 'drone', label: 'Calm' },
              ] as const).map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setSoundMode(s.id)}
                  className={`min-h-[30px] rounded-lg text-[11px] font-medium cursor-pointer border transition-colors ${
                    soundMode === s.id
                      ? 'border-[#059669] bg-[#ECFDF5] dark:bg-[#10B981]/15 text-[#059669] dark:text-[#34D399]'
                      : 'border-[#E2E8F0] dark:border-[#1E252E] text-[#64748B] dark:text-[#94A3B8]'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
            {soundMode !== 'off' && (
              <input
                type="range"
                min="0.05"
                max="1"
                step="0.05"
                value={volume}
                onChange={(e) => setVolume(Number(e.target.value))}
                aria-label="Ambient volume"
                className="w-full accent-[#059669]"
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default FocusTimerDock;
