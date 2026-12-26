export type SoundEffect =
  | 'taskDone'
  | 'taskUndo'
  | 'taskAdd'
  | 'habitCheck'
  | 'pop'
  | 'delete'
  | 'chime'
  | 'milestone';

let sharedCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedCtx) {
    sharedCtx = new AudioCtx();
  }
  if (sharedCtx.state === 'suspended') {
    sharedCtx.resume().catch(() => {});
  }
  return sharedCtx;
}

function playTone(
  ctx: AudioContext,
  freq: number,
  startOffset: number,
  duration: number,
  volume = 0.08,
  type: OscillatorType = 'sine',
  endFreq?: number
) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  const start = ctx.currentTime + startOffset;
  osc.frequency.setValueAtTime(freq, start);
  if (endFreq !== undefined) {
    osc.frequency.exponentialRampToValueAtTime(endFreq, start + duration);
  }
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.linearRampToValueAtTime(volume, start + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(start);
  osc.stop(start + duration + 0.02);
}

/**
 * Plays crisp, subtle Web Audio UI feedback sounds without external audio files.
 */
export function playSound(effect: SoundEffect, enabled = true): void {
  if (!enabled) return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    switch (effect) {
      case 'taskDone':
        // Pleasant ascending two-note chime (C6 -> E6)
        playTone(ctx, 587.33, 0, 0.14, 0.075, 'triangle');
        playTone(ctx, 880, 0.065, 0.22, 0.07, 'sine');
        break;
      case 'taskUndo':
        // Gentle descending soft click
        playTone(ctx, 440, 0, 0.11, 0.045, 'sine', 330);
        break;
      case 'taskAdd':
        // Light crisp pop
        playTone(ctx, 520, 0, 0.09, 0.055, 'triangle', 680);
        break;
      case 'habitCheck':
        // Warm rising sparkle
        playTone(ctx, 523.25, 0, 0.12, 0.065, 'sine');
        playTone(ctx, 659.25, 0.055, 0.18, 0.06, 'sine');
        playTone(ctx, 783.99, 0.11, 0.24, 0.05, 'sine');
        break;
      case 'milestone':
        // Celebratory triad chord
        playTone(ctx, 523.25, 0, 0.24, 0.06, 'triangle');
        playTone(ctx, 659.25, 0.07, 0.28, 0.06, 'triangle');
        playTone(ctx, 1046.5, 0.14, 0.36, 0.065, 'sine');
        break;
      case 'pop':
        // Subtle tactile tap (water, mood, bill)
        playTone(ctx, 620, 0, 0.06, 0.045, 'sine', 490);
        break;
      case 'delete':
        // Soft low thud
        playTone(ctx, 240, 0, 0.11, 0.05, 'sine', 150);
        break;
      case 'chime':
        // Calm focus timer completion bell
        playTone(ctx, 528, 0, 0.9, 0.08, 'sine');
        playTone(ctx, 792, 0.08, 0.85, 0.045, 'sine');
        break;
    }
  } catch {
    // Ignore audio context restrictions gracefully
  }
}
