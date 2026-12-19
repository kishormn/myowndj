import type { ChordEvent, MidiNote, ProjectConfig } from '../../types/music';
import { SeededRandom } from '../prng';
import { SCALES, clampMidi, getScalePitches } from '../scales';
import { applyGrooveFeel } from './humanize';

/**
 * Generates evolving harmonic pads / orchestral strings with slow upper counter-melody,
 * or an authentic Indian Tanpura Drone + 4-string shimmering pluck cycle (Pa -> Sa' -> Sa' -> Sa).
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
  const spice = Math.max(0, Math.min(100, config.spice)) / 100;
  const notes: MidiNote[] = [];
  let seq = 0;

  const isIndian = config.genre === 'indian';

  if (isIndian) {
    const hasFifth = SCALES[config.scale].intervals.includes(7);
    const saLow = clampMidi(48 + config.rootKey + octaveShift * 12, 36, 72);
    const fifthOrFourth = clampMidi(saLow + (hasFifth ? 7 : 5), 40, 79);
    const saHigh = clampMidi(saLow + 12, 48, 84);

    // Sustained foundation drone
    for (let bar = 0; bar < config.bars; bar += 2) {
      const off = bar * 16;
      const span = Math.min(31.6, totalSteps - off - 0.1);
      notes.push(
        {
          id: `pad-${seq++}`,
          pitch: saLow,
          startStep: off,
          durationSteps: span,
          velocity: 70,
        },
        {
          id: `pad-${seq++}`,
          pitch: fifthOrFourth,
          startStep: off + 0.25,
          durationSteps: Math.max(1, span - 0.25),
          velocity: 62,
        }
      );
    }

    // Authentic 4-string Tanpura shimmering cycle: Pa (or Ma) -> Upper Sa -> Upper Sa -> Lower Sa
    if (spice > 0.25 || density > 0.35) {
      const tanpuraStrings = [fifthOrFourth + 12, saHigh, saHigh, saLow + 12];
      for (let bar = 0; bar < config.bars; bar++) {
        const off = bar * 16;
        // Asymmetric traditional timing: beats 1, 2.5, 3.5, 4.25
        const cycleSteps = [0, 5, 9, 13];
        cycleSteps.forEach((s, idx) => {
          notes.push({
            id: `pad-${seq++}`,
            pitch: clampMidi(tanpuraStrings[idx], 48, 86),
            startStep: off + s,
            durationSteps: 3.4,
            velocity: idx === 0 ? 64 : 54,
          });
        });
      }
    }

    // Expressive raga string swell moving across chord color tones in 2nd half / high spice
    if (density > 0.4 || spice > 0.45) {
      for (const chord of chords) {
        const colorPc = chord.tones[1] ?? chord.tones[0];
        const lift = config.bars >= 8 && chord.bar >= config.bars / 2 ? 12 : 0;
        const pitch = clampMidi(60 + colorPc + octaveShift * 12 + lift, 52, 86);
        notes.push({
          id: `pad-${seq++}`,
          pitch,
          startStep: chord.startStep,
          durationSteps: Math.max(2, chord.durationSteps - 0.5),
          velocity: 58,
        });
      }
    }
  } else {
    // Evolving Western Pad / Orchestral Strings with rising upper voice line
    const baseOct = 4 + octaveShift;
    const upperScale = getScalePitches(config.rootKey, config.scale, 64 + octaveShift * 12, 84 + octaveShift * 12);

    for (let i = 0; i < chords.length; i++) {
      const chord = chords[i];
      const off = chord.startStep;
      const span = Math.max(2, chord.durationSteps - 0.4);
      const tones = chord.tones.slice(0, density > 0.45 ? 4 : 3);
      const inSecondHalf = config.bars >= 8 && chord.bar >= config.bars / 2;

      tones.forEach((pc, idx) => {
        const oct = idx === 0 ? baseOct : baseOct + (pc < chord.rootPitchClass ? 1 : 0);
        const pitch = clampMidi((oct + 1) * 12 + pc, 44, 86);
        notes.push({
          id: `pad-${seq++}`,
          pitch,
          startStep: off + idx * 0.08,
          durationSteps: span,
          velocity: (inSecondHalf ? 70 : 62) - idx * 4,
        });
      });

      // Slow soaring top counter-melody voice on strings/pad when spice > 0.35!
      if (spice > 0.35 && upperScale.length > 0) {
        const targetPos = Math.min(
          upperScale.length - 1,
          Math.floor((i / Math.max(1, chords.length)) * upperScale.length * 0.7) + (inSecondHalf ? 2 : 0)
        );
        const chordPcSet = new Set(chord.tones);
        let topPitch = upperScale[targetPos];
        for (let k = targetPos; k < upperScale.length; k++) {
          if (chordPcSet.has(upperScale[k] % 12)) {
            topPitch = upperScale[k];
            break;
          }
        }
        notes.push({
          id: `pad-${seq++}`,
          pitch: clampMidi(topPitch, 60, 88),
          startStep: off + 0.25,
          durationSteps: Math.max(2, span - 0.3),
          velocity: 64,
        });
      }
    }
  }

  return applyGrooveFeel(notes, totalSteps, 0, config.humanize * 0.4, false, rng);
}
