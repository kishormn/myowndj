import type { ChordEvent, MidiNote, ProjectConfig } from '../../types/music';
import { SeededRandom } from '../prng';
import { SCALES, clampMidi, getScalePitches } from '../scales';
import { applyGrooveFeel } from './humanize';

interface MotifEvent {
  step: number;
  duration: number;
  /** Offset in scale index relative to current melodic anchor */
  stepDelta: number;
  accent: boolean;
}

/**
 * Generates motif-based call-and-response lead melodies.
 * For Indian Fusion / Raga scales, respects Vadi/Samvadi emphasis notes
 * and weaves subtle Kan-swar grace-note ornaments.
 */
export function generateMelody(
  config: ProjectConfig,
  chords: ChordEvent[],
  complexity: number,
  octaveShift: number,
  seed: number
): MidiNote[] {
  const rng = new SeededRandom(seed);
  const totalSteps = config.bars * 16;
  const density = complexity / 100;
  const isIndian = config.genre === 'indian' || SCALES[config.scale].category === 'Indian Raga';

  const lowMidi = 60 + octaveShift * 12;
  const highMidi = 84 + octaveShift * 12;
  const scalePitches = getScalePitches(config.rootKey, config.scale, lowMidi, highMidi);
  if (scalePitches.length === 0) return [];

  const scaleDef = SCALES[config.scale];
  const emphasisPitchClasses = new Set(
    scaleDef.emphasisDegrees.map(
      (deg) => (config.rootKey + scaleDef.intervals[deg % scaleDef.intervals.length]) % 12
    )
  );

  // Build a memorable 1-bar rhythmic + contour motif (Call), then vary it for Response
  const buildMotif = (): MotifEvent[] => {
    const rhythmicTemplates: number[][] = isIndian
      ? [
          [0, 3, 6, 8, 11, 14],
          [0, 2, 6, 10, 12, 14],
          [2, 4, 7, 10, 12],
          [0, 4, 6, 9, 12, 14],
        ]
      : config.genre === 'hiphop'
        ? [
            [0, 3, 6, 10],
            [0, 4, 7, 10, 14],
            [2, 6, 8, 12],
          ]
        : [
            [0, 2, 6, 8, 10, 14],
            [0, 3, 6, 8, 12],
            [0, 2, 4, 8, 10, 12, 14],
            [2, 4, 6, 10, 12],
          ];

    const baseSteps = rng.pick(rhythmicTemplates);
    const chosenSteps = baseSteps.filter((_s, idx) => {
      if (idx === 0) return true;
      return rng.chance(0.45 + density * 0.5);
    });

    const events: MotifEvent[] = [];
    for (let i = 0; i < chosenSteps.length; i++) {
      const step = chosenSteps[i];
      const nextStep = i + 1 < chosenSteps.length ? chosenSteps[i + 1] : 16;
      const maxDur = nextStep - step;
      const dur = Math.max(0.5, Math.min(maxDur * rng.range(0.65, 0.95), 4));
      const deltaChoices = isIndian ? [-2, -1, -1, 0, 1, 1, 2] : [-2, -1, 0, 1, 2, 3];
      events.push({
        step,
        duration: dur,
        stepDelta: i === 0 ? 0 : rng.pick(deltaChoices),
        accent: step % 4 === 0,
      });
    }
    return events;
  };

  const motifA = buildMotif();
  const motifB = buildMotif();

  const notes: MidiNote[] = [];
  let seq = 0;

  // Start near middle of scale range, preferably on a Vadi/root/chord tone
  let cursorIdx = Math.floor(scalePitches.length * 0.45);
  const snapToTarget = (idx: number, preferredPitchClasses: Set<number>): number => {
    let bestIdx = idx;
    let bestDist = Infinity;
    for (let i = 0; i < scalePitches.length; i++) {
      if (preferredPitchClasses.has(scalePitches[i] % 12)) {
        const d = Math.abs(i - idx);
        if (d < bestDist) {
          bestDist = d;
          bestIdx = i;
        }
      }
    }
    return bestIdx;
  };

  for (let bar = 0; bar < config.bars; bar++) {
    const chord = chords[bar];
    const barOff = bar * 16;
    const chordToneSet = new Set(chord.tones);
    const isPhraseEnd = (bar + 1) % 4 === 0;
    const phrasePos = bar % 4;

    // A - A' - B - A'' (with breathing room on phrase end!)
    const motif = phrasePos === 2 ? motifB : motifA;

    // Anchor start of each bar to a chord tone or raga emphasis note
    const preferredSet = isIndian && rng.chance(0.55) ? emphasisPitchClasses : chordToneSet;
    cursorIdx = snapToTarget(cursorIdx, preferredSet);

    for (let i = 0; i < motif.length; i++) {
      const ev = motif[i];
      // Leave tasteful space at the end of bar 4/8/16 so the melody breathes
      if (isPhraseEnd && ev.step >= 12 && rng.chance(0.6)) continue;

      // Apply contour step + slight variation on repeat bars
      let stepDelta = ev.stepDelta;
      if (phrasePos === 1 && i === motif.length - 1) stepDelta += rng.pick([-1, 1]);
      if (phrasePos === 3 && i === motif.length - 1) {
        // Resolve nicely toward root or chord tone on phrase resolution
        cursorIdx = snapToTarget(cursorIdx, preferredSet);
      } else {
        cursorIdx = Math.max(0, Math.min(scalePitches.length - 1, cursorIdx + stepDelta));
      }

      // Snap strong downbeats onto chord tones for musical polish
      if (ev.accent && rng.chance(0.75)) {
        cursorIdx = snapToTarget(cursorIdx, preferredSet);
      }

      const pitch = clampMidi(scalePitches[cursorIdx], 48, 96);
      const velocity = ev.accent ? 98 : 80 + rng.int(-6, 8);

      // Indian Fusion: authentic Kan-swar (grace-note ornament) before accented/long notes
      if (isIndian && density > 0.35 && ev.step > 0 && ev.duration >= 1.2 && rng.chance(0.38)) {
        const graceIdx = Math.max(
          0,
          Math.min(scalePitches.length - 1, cursorIdx + rng.pick([-1, 1]))
        );
        const gracePitch = clampMidi(scalePitches[graceIdx], 48, 96);
        if (gracePitch !== pitch) {
          notes.push({
            id: `mel-${seq++}`,
            pitch: gracePitch,
            startStep: Math.max(0, barOff + ev.step - 0.25),
            durationSteps: 0.24,
            velocity: Math.max(48, velocity - 22),
          });
        }
      }

      notes.push({
        id: `mel-${seq++}`,
        pitch,
        startStep: barOff + ev.step,
        durationSteps: ev.duration,
        velocity,
      });

      // Occasional fast raga taan / melodic pickup run at high complexity
      if (isIndian && density > 0.65 && i === motif.length - 1 && ev.step <= 12 && rng.chance(0.45)) {
        const dir = cursorIdx > scalePitches.length / 2 ? -1 : 1;
        for (let t = 1; t <= 3; t++) {
          const runIdx = Math.max(0, Math.min(scalePitches.length - 1, cursorIdx + dir * t));
          notes.push({
            id: `mel-${seq++}`,
            pitch: clampMidi(scalePitches[runIdx], 48, 96),
            startStep: barOff + ev.step + 1 + t * 0.5,
            durationSteps: 0.44,
            velocity: 74 + t * 4,
          });
        }
      }
    }
  }

  return applyGrooveFeel(notes, totalSteps, config.swing, config.humanize, false, rng);
}
