import type { ChordEvent, MidiNote, ProjectConfig } from '../../types/music';
import { SeededRandom } from '../prng';
import { SCALES, clampMidi } from '../scales';
import { applyGrooveFeel } from './humanize';

/**
 * Generates lush harmonic pads / orchestral strings, or an authentic
 * Tanpura Drone (Sa - Pa/Ma - upper Sa) for Indian Fusion grooves.
 */
export function generatePad(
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

  const isIndian = config.genre === 'indian';

  if (isIndian) {
    // Tanpura Drone: Sa (root) + Pa (5th, or Ma if raga omits Pa like Malkauns) + Upper Sa
    const hasFifth = SCALES[config.scale].intervals.includes(7);
    const saLow = clampMidi(48 + config.rootKey + octaveShift * 12, 36, 72);
    const fifthOrFourth = clampMidi(saLow + (hasFifth ? 7 : 5), 40, 79);
    const saHigh = clampMidi(saLow + 12, 48, 84);

    // Sustained foundation every 2 bars so Logic Pro plays a continuous shimmering drone
    for (let bar = 0; bar < config.bars; bar += 2) {
      const off = bar * 16;
      const span = Math.min(31.6, totalSteps - off - 0.1);
      notes.push({
        id: `pad-${seq++}`,
        pitch: saLow,
        startStep: off,
        durationSteps: span,
        velocity: 74,
      });
      notes.push({
        id: `pad-${seq++}`,
        pitch: fifthOrFourth,
        startStep: off + 0.25,
        durationSteps: Math.max(1, span - 0.25),
        velocity: 66,
      });
      if (density > 0.35) {
        notes.push({
          id: `pad-${seq++}`,
          pitch: saHigh,
          startStep: off + 0.5,
          durationSteps: Math.max(1, span - 0.5),
          velocity: 58,
        });
      }
    }

    // Gentle string swell on chord color tones at higher complexity
    if (density > 0.55) {
      for (const chord of chords) {
        const colorPc = chord.tones[1] ?? chord.tones[0];
        const pitch = clampMidi(60 + colorPc + octaveShift * 12, 52, 84);
        notes.push({
          id: `pad-${seq++}`,
          pitch,
          startStep: chord.startStep,
          durationSteps: 15.2,
          velocity: 56,
        });
      }
    }
  } else {
    // Wide voiced sustained chord pads / strings
    const baseOct = 4 + octaveShift;
    for (const chord of chords) {
      const off = chord.startStep;
      const tones = chord.tones.slice(0, density > 0.5 ? 4 : 3);
      tones.forEach((pc, idx) => {
        const oct = idx === 0 ? baseOct : baseOct + (pc < chord.rootPitchClass ? 1 : 0);
        const pitch = clampMidi((oct + 1) * 12 + pc, 44, 86);
        notes.push({
          id: `pad-${seq++}`,
          pitch,
          startStep: off + idx * 0.06,
          durationSteps: 15.5,
          velocity: 66 - idx * 4,
        });
      });
    }
  }

  return applyGrooveFeel(notes, totalSteps, 0, config.humanize * 0.4, false, rng);
}
