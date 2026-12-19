import type { MidiNote } from '../../types/music';
import { SeededRandom } from '../prng';

/**
 * Applies swing and subtle timing/velocity humanization to a track's notes,
 * then enforces clean non-overlapping note boundaries for Logic Pro & DAWs.
 */
export function applyGrooveFeel(
  notes: MidiNote[],
  totalSteps: number,
  swingPercent: number,
  humanizePercent: number,
  isPercussive: boolean,
  rng: SeededRandom
): MidiNote[] {
  const swingAmount = (Math.max(0, Math.min(65, swingPercent)) / 100) * 0.42;
  const humanizeRatio = Math.max(0, Math.min(100, humanizePercent)) / 100;

  const processed = notes.map((note) => {
    let start = note.startStep;

    // Swing offbeat 16th positions (odd grid steps near integer positions)
    const nearestInt = Math.round(start);
    if (Math.abs(start - nearestInt) < 0.08 && nearestInt % 2 === 1) {
      start += swingAmount;
    }

    // Subtle micro-timing jitter (keep bar-1 beat-1 anchored and kicks tighter)
    if (humanizeRatio > 0 && start > 0.01) {
      const maxJitter = isPercussive ? 0.055 * humanizeRatio : 0.085 * humanizeRatio;
      const isKickOrDownbeat = isPercussive && note.pitch === 36 && nearestInt % 4 === 0;
      const jitterScale = isKickOrDownbeat ? 0.25 : 1;
      start += rng.range(-maxJitter, maxJitter) * jitterScale;
    }

    // Clamp to valid loop range
    start = Math.max(0, Math.min(totalSteps - 0.1, start));

    // Velocity humanization
    let velocity = note.velocity;
    if (humanizeRatio > 0) {
      const velJitter = Math.round(rng.range(-12, 12) * humanizeRatio);
      velocity = Math.max(24, Math.min(127, velocity + velJitter));
    }

    // Ensure duration never exceeds loop end
    const maxDur = Math.max(0.15, totalSteps - start - 0.02);
    const durationSteps = Math.max(0.15, Math.min(note.durationSteps, maxDur));

    return {
      ...note,
      startStep: Number(start.toFixed(4)),
      durationSteps: Number(durationSteps.toFixed(4)),
      velocity,
    };
  });

  // Sort chronologically, then by pitch
  processed.sort((a, b) => a.startStep - b.startStep || a.pitch - b.pitch);

  // Prevent same-pitch note overlap (clean Note-Off before next Note-On)
  const lastByPitch = new Map<number, MidiNote>();
  for (const note of processed) {
    const prev = lastByPitch.get(note.pitch);
    if (prev && prev.startStep + prev.durationSteps > note.startStep - 0.03) {
      prev.durationSteps = Math.max(0.12, Number((note.startStep - prev.startStep - 0.03).toFixed(4)));
    }
    lastByPitch.set(note.pitch, note);
  }

  return processed;
}
