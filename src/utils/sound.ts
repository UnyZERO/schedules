import {AlarmToneId} from '../types/schedule';

export const BUILTIN_ALARM_TONES: Array<{id: AlarmToneId; label: string}> = [
  {id: 'bell', label: '🔔 Soft Bell'},
  {id: 'chime', label: '✨ Gentle Chime'},
  {id: 'beep', label: '📟 Digital Beep'},
  {id: 'pulse', label: '⏰ Focus Alarm'},
  {id: 'off', label: '🔇 Silent (Off)'},
];

let sharedCtx: AudioContext | null = null;
let activeCustomAudio: HTMLAudioElement | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as {webkitAudioContext?: typeof AudioContext})
      .webkitAudioContext;
  if (!Ctx) return null;
  if (!sharedCtx) {
    sharedCtx = new Ctx();
  }
  if (sharedCtx.state === 'suspended') {
    void sharedCtx.resume().catch(() => {});
  }
  return sharedCtx;
}

function playSynthTone(
  ctx: AudioContext,
  freq: number,
  startOffset: number,
  duration: number,
  type: OscillatorType = 'sine',
  peakGain = 0.24,
) {
  const t0 = ctx.currentTime + startOffset;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);

  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.exponentialRampToValueAtTime(peakGain, t0 + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(t0);
  osc.stop(t0 + duration + 0.04);
}

export function stopAlarmPreview() {
  try {
    if (activeCustomAudio) {
      activeCustomAudio.pause();
      activeCustomAudio.currentTime = 0;
      activeCustomAudio = null;
    }
  } catch {
    // ignore
  }
}

export function playAlarmTone(
  tone: AlarmToneId = 'bell',
  customAudioDataUrl?: string,
): void {
  if (tone === 'off') return;
  stopAlarmPreview();

  if (tone === 'custom' && customAudioDataUrl) {
    try {
      const audio = new Audio(customAudioDataUrl);
      activeCustomAudio = audio;
      audio.volume = 0.85;
      void audio.play().catch(() => {
        // Fallback to synth bell if browser blocks custom audio or format fails
        const ctx = getAudioContext();
        if (ctx) {
          playSynthTone(ctx, 880, 0, 0.45, 'sine', 0.22);
          playSynthTone(ctx, 1318.5, 0.18, 0.6, 'sine', 0.2);
        }
      });
      return;
    } catch {
      // Fallback below
    }
  }

  const ctx = getAudioContext();
  if (!ctx) return;

  switch (tone) {
    case 'chime':
      playSynthTone(ctx, 523.25, 0, 0.45, 'triangle', 0.22);
      playSynthTone(ctx, 659.25, 0.16, 0.45, 'triangle', 0.22);
      playSynthTone(ctx, 783.99, 0.32, 0.65, 'triangle', 0.24);
      playSynthTone(ctx, 1046.5, 0.48, 0.9, 'sine', 0.2);
      break;
    case 'beep':
      playSynthTone(ctx, 1200, 0, 0.14, 'square', 0.12);
      playSynthTone(ctx, 1200, 0.22, 0.14, 'square', 0.12);
      playSynthTone(ctx, 1500, 0.44, 0.24, 'square', 0.14);
      break;
    case 'pulse':
      playSynthTone(ctx, 740, 0, 0.22, 'sawtooth', 0.12);
      playSynthTone(ctx, 987.77, 0.25, 0.22, 'sawtooth', 0.12);
      playSynthTone(ctx, 740, 0.55, 0.22, 'sawtooth', 0.12);
      playSynthTone(ctx, 987.77, 0.8, 0.35, 'sawtooth', 0.14);
      break;
    case 'bell':
    default:
      playSynthTone(ctx, 880, 0, 0.6, 'sine', 0.26);
      playSynthTone(ctx, 1318.5, 0.2, 0.85, 'sine', 0.2);
      playSynthTone(ctx, 1760, 0.42, 0.9, 'sine', 0.14);
      break;
  }
}
