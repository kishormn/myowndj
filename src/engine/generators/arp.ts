import type { ChordEvent, MidiNote, ProjectConfig } from '../../types/music';
import { SeededRandom } from '../prng';
import { clampMidi, getScalePitches } from '../scales';
import { applyGrooveFeel } from './humanize';

/**
 * Generates rhythmic arpeggios / Santoor plucks / ostinatos locked to each bar's chord tones.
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
  const notes: MidiNote[] = [];
  let seq = 0;

  const minMidi = 57 + octaveShift * 12;
  const maxMidi = 84 + octaveShift * 12;
  const scalePitches = getScalePitches(config.rootKey, config.scale, minMidi, maxMidi);

  const mode = rng.pick(['up', 'down', 'upDown', 'broken'] as const);
  // Step stride: EDM & high complexity gets 16th-note pulse; lower gets 8th-note or syncopated plucks
  const stepStride = config.genre === 'edm' || density > 0.6 ? 1 : 2;

  for (const chord of chords) {
    const off = chord.startStep;
    const toneSet = new Set(chord.tones);
    const pool = scalePitches.filter((p) => toneSet.has(p % 12));
    const arpPool = pool.length >= 3 ? pool : scalePitches.slice(0, 6);
    if (arpPool.length === 0) continue;

    // Limit to a crisp 4-6 note range across ~1.5 octaves
    const activePool = arpPool.slice(0, Math.min(arpPool.length, density > 0.5 ? 6 : 4));

    let order: number[];
    if (mode === 'up') {
      order = activePool;
    } else if (mode === 'down') {
      order = [...activePool].reverse();
    } else if (mode === 'upDown') {
      order = [...activePool, ...activePool.slice(1, -1).reverse()];
    } else {
      // Broken rhythmic order: 0, 2, 1, 3...
      order = activePool.map((_, i) => activePool[(i * 2) % activePool.length]);
    }

    let idx = 0;
    for (let s = 0; s < 16; s += stepStride) {
      // Add tasteful rhythmic rests when density < 0.85 so it grooves instead of sounding robotic
      if (s > 0 && density < 0.85 && rng.chance((1 - density) * 0.35)) {
        idx++;
        continue;
      }

      const pitch = clampMidi(order[idx % order.length], 48, 96);
      const isDownbeat = s % 4 === 0;
      notes.push({
        id: `arp-${seq++}`,
        pitch,
        startStep: off + s,
        durationSteps: stepStride === 1 ? 0.65 : 1.15,
        velocity: isDownbeat ? 92 : 68 + rng.int(-6, 10),
      });
      idx++;
    }
  }

  return applyGrooveFeel(notes, totalSteps, config.swing, config.humanize * 0.8, false, rng);
}
