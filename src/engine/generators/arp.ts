import type { ChordEvent, MidiNote, ProjectConfig } from '../../types/music';
import { SeededRandom } from '../prng';
import { clampMidi, getScalePitches } from '../scales';
import { applyGrooveFeel } from './humanize';

/**
 * Generates dynamic, syncopated arpeggios / Santoor plucks / ostinatos
 * with dotted-8th Euclidean accents, octave sparkles, and phrase-end sweeps.
 */
export function generateArp(
  config: ProjectConfig,
  chords: ChordEvent[],
  complexity: number,
  octaveShift: number,
  seed: number
): MidiNote[] {
  const rng = new SeededRandom(seed);
  const totalSteps = config.bars * 16;
  const density = complexity / 100;
  const spice = Math.max(0, Math.min(100, config.spice)) / 100;
  const notes: MidiNote[] = [];
  let seq = 0;

  const minMidi = 57 + octaveShift * 12;
  const maxMidi = 88 + octaveShift * 12;
  const scalePitches = getScalePitches(config.rootKey, config.scale, minMidi, maxMidi);

  const mode = rng.pick(['up', 'down', 'upDown', 'broken', 'polyrhythm'] as const);
  const stepStride = config.genre === 'edm' || density > 0.58 ? 1 : 2;

  // Syncopated rhythmic gates so arps breathe and bounce instead of playing a flat stream
  const gatePatternA = [true, false, true, true, false, true, true, false, true, false, true, true, false, true, true, false];
  const gatePatternB = [true, true, false, true, true, false, true, true, false, true, true, false, true, true, true, true];

  for (const chord of chords) {
    const off = chord.startStep;
    const span = chord.durationSteps;
    const isBBar = chord.bar % 2 === 1;
    const isPhraseEnd = (chord.bar + 1) % 4 === 0 && off + span === (chord.bar + 1) * 16;
    const inSecondHalf = config.bars >= 8 && chord.bar >= config.bars / 2;

    const toneSet = new Set(chord.tones);
    const pool = scalePitches.filter((p) => toneSet.has(p % 12));
    const arpPool = pool.length >= 3 ? pool : scalePitches.slice(0, 6);
    if (arpPool.length === 0) continue;

    // Expand pool upward in B-section / high spice for sparkle
    const sliceStart = inSecondHalf && spice > 0.45 && arpPool.length > 5 ? 1 : 0;
    const activePool = arpPool.slice(
      sliceStart,
      Math.min(arpPool.length, sliceStart + (density > 0.45 ? 6 : 4))
    );

    let order: number[];
    if (mode === 'up') {
      order = activePool;
    } else if (mode === 'down') {
      order = [...activePool].reverse();
    } else if (mode === 'upDown') {
      order = [...activePool, ...activePool.slice(1, -1).reverse()];
    } else if (mode === 'polyrhythm') {
      // 3-note grouping rolling against 4/4 for hypnotic cross-rhythm!
      order = activePool.slice(0, 3);
    } else {
      order = activePool.map((_, i) => activePool[(i * 2) % activePool.length]);
    }

    let idx = 0;
    for (let s = 0; s < span; s += stepStride) {
      // Sweeping ascending crescendo on last 4 steps of Bar 4 / 8 / 16!
      if (isPhraseEnd && spice > 0.45 && s >= span - 4) {
        const sweepStep = s - (span - 4);
        const sweepPool = arpPool.slice(0, Math.min(arpPool.length, 6));
        const pitch = clampMidi(sweepPool[sweepStep % sweepPool.length] + (sweepStep >= 3 ? 12 : 0), 48, 96);
        notes.push({
          id: `arp-${seq++}`,
          pitch,
          startStep: off + s,
          durationSteps: 0.72,
          velocity: 78 + sweepStep * 9,
        });
        continue;
      }

      const gate = isBBar ? gatePatternB[s % 16] : gatePatternA[s % 16];
      if (spice > 0.3 && !gate && density < 0.85 && rng.chance(0.65 - density * 0.35)) {
        idx++;
        continue;
      }

      let pitch = order[idx % order.length];
      // Occasional top-octave sparkle on dotted-8th accent steps (0, 3, 6, 9, 12)
      const isDottedAccent = s % 3 === 0;
      if (isDottedAccent && isBBar && spice > 0.5 && rng.chance(0.4)) {
        pitch += 12;
      }

      notes.push({
        id: `arp-${seq++}`,
        pitch: clampMidi(pitch, 48, 96),
        startStep: off + s,
        durationSteps: stepStride === 1 ? (isDottedAccent ? 0.85 : 0.58) : 1.15,
        velocity: isDottedAccent ? 96 : 66 + rng.int(-6, 10),
      });
      idx++;
    }
  }

  return applyGrooveFeel(notes, totalSteps, config.swing, config.humanize * 0.8, false, rng);
}
