import type { ChordEvent, MidiNote, ProjectConfig } from '../../types/music';
import { SeededRandom } from '../prng';
import { SCALES, clampMidi, getScalePitches } from '../scales';
import { applyGrooveFeel } from './humanize';

interface MotifEvent {
  step: number;
  duration: number;
  stepDelta: number;
  accent: boolean;
}

/**
 * Generates expressive, evolving 4/8/16-bar lead melodies using a
 * Call -> Answer -> Climax/Lift -> Resolve phrasing arc.
 * Supports Indian Raga Vadi/Samvadi phrasing, Kan-swar grace notes,
 * Murki 3-note turns, and accelerating Taan runs.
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
  const spice = Math.max(0, Math.min(100, config.spice)) / 100;
  const isIndian = config.genre === 'indian' || SCALES[config.scale].category === 'Indian Raga';

  const lowMidi = 58 + octaveShift * 12;
  const highMidi = 88 + octaveShift * 12;
  const scalePitches = getScalePitches(config.rootKey, config.scale, lowMidi, highMidi);
  if (scalePitches.length === 0) return [];

  const scaleDef = SCALES[config.scale];
  const emphasisPitchClasses = new Set(
    scaleDef.emphasisDegrees.map(
      (deg) => (config.rootKey + scaleDef.intervals[deg % scaleDef.intervals.length]) % 12
    )
  );

  /** Finds the active chord at any step position (handles split-bar turnarounds cleanly) */
  const chordAtStep = (step: number): ChordEvent => {
    for (let i = chords.length - 1; i >= 0; i--) {
      if (step >= chords[i].startStep) return chords[i];
    }
    return chords[0];
  };

  const buildMotif = (energy: 'call' | 'answer' | 'climax'): MotifEvent[] => {
    const pools: Record<'call' | 'answer' | 'climax', number[][]> = {
      call: isIndian
        ? [
            [0, 3, 6, 10, 12],
            [0, 2, 6, 8, 12],
            [2, 4, 7, 10],
          ]
        : [
            [0, 3, 6, 10, 12],
            [0, 2, 6, 8, 14],
            [2, 5, 8, 11],
          ],
      answer: [
        [2, 4, 8, 10, 14],
        [0, 4, 7, 10, 13],
        [3, 6, 9, 12],
      ],
      climax: [
        [0, 2, 4, 6, 9, 11, 13, 14.5],
        [0, 3, 5, 6, 8, 10, 12, 14],
        [1, 3, 6, 8, 10, 11, 13],
      ],
    };

    const baseSteps = rng.pick(pools[energy]);
    const keepChance =
      energy === 'climax' ? 0.6 + density * 0.38 : 0.45 + density * 0.48;
    const chosenSteps = baseSteps.filter((_s, idx) => idx === 0 || rng.chance(keepChance));

    const events: MotifEvent[] = [];
    for (let i = 0; i < chosenSteps.length; i++) {
      const step = chosenSteps[i];
      const nextStep = i + 1 < chosenSteps.length ? chosenSteps[i + 1] : 16;
      const gap = nextStep - step;
      // Mix punchy short notes with lyrical singing sustained notes!
      const isSustained = gap >= 3 && rng.chance(0.55);
      const dur = isSustained
        ? Math.min(gap * 0.92, 4.5)
        : Math.max(0.45, Math.min(gap * rng.range(0.55, 0.85), 2.5));

      const leapPool =
        energy === 'climax'
          ? [-2, -1, 1, 1, 2, 3]
          : isIndian
            ? [-2, -1, -1, 0, 1, 1, 2]
            : [-3, -2, -1, 1, 2, 3];

      events.push({
        step,
        duration: dur,
        stepDelta: i === 0 ? 0 : rng.pick(leapPool),
        accent: step % 4 === 0 || isSustained,
      });
    }
    return events;
  };

  const motifCall = buildMotif('call');
  const motifAnswer = buildMotif('answer');
  const motifClimax = buildMotif('climax');

  const notes: MidiNote[] = [];
  let seq = 0;

  let cursorIdx = Math.floor(scalePitches.length * 0.42);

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
    const barOff = bar * 16;
    const phrasePos = bar % 4; // 0: Call, 1: Answer, 2: Climax/Lift, 3: Resolve + Pickup
    const isPhraseEnd = phrasePos === 3;
    const inSecondHalf = config.bars >= 8 && bar >= config.bars / 2;

    // Register arc: lift melody up a few scale steps on Bar 3 (Climax) and in 2nd half of 8/16-bar loops!
    const registerBias =
      (phrasePos === 2 ? Math.round(2 + spice * 2) : 0) +
      (inSecondHalf && spice > 0.4 ? 3 : 0);

    const motif =
      phrasePos === 0 ? motifCall : phrasePos === 1 ? motifAnswer : phrasePos === 2 ? motifClimax : motifCall;

    // Anchor bar start cleanly on a chord or Vadi tone near current register
    const barStartChord = chordAtStep(barOff);
    const barPreferred =
      isIndian && rng.chance(0.5) ? emphasisPitchClasses : new Set(barStartChord.tones);
    const targetAnchor = Math.max(
      2,
      Math.min(scalePitches.length - 3, Math.floor(scalePitches.length * 0.42) + registerBias)
    );
    cursorIdx = snapToTarget(Math.round((cursorIdx + targetAnchor) / 2), barPreferred);

    for (let i = 0; i < motif.length; i++) {
      const ev = motif[i];
      const absStep = barOff + ev.step;
      const activeChord = chordAtStep(absStep);
      const chordToneSet = new Set(activeChord.tones);
      const preferredSet = isIndian && rng.chance(0.45) ? emphasisPitchClasses : chordToneSet;

      // Breathing space on phrase resolution bar before turnaround pickup
      if (isPhraseEnd && ev.step >= 10 && ev.step < 14 && rng.chance(0.65)) {
        continue;
      }

      // Apply contour + tasteful variations
      let delta = ev.stepDelta;
      if (phrasePos === 1 && i === 0) delta += rng.pick([-2, 2]); // contrasting entry on Answer bar
      if (phrasePos === 2 && spice > 0.45 && i === 1) delta += 2; // soaring climax leap!

      cursorIdx = Math.max(0, Math.min(scalePitches.length - 1, cursorIdx + delta));

      if (ev.accent && rng.chance(0.78)) {
        cursorIdx = snapToTarget(cursorIdx, preferredSet);
      }

      const pitch = clampMidi(scalePitches[cursorIdx], 48, 96);
      const climaxBoost = phrasePos === 2 ? 10 : inSecondHalf ? 6 : 0;
      const velocity = Math.min(124, (ev.accent ? 98 : 78 + rng.int(-6, 10)) + climaxBoost);

      // Indian Fusion / High-spice ornaments: Murki (3-note fast classical turn) or Kan-swar grace slide!
      if (isIndian && ev.step > 0.5 && ev.duration >= 1.2 && rng.chance(0.25 + spice * 0.42)) {
        if (spice > 0.5 && ev.duration >= 2.0 && rng.chance(0.45)) {
          // Murki: quick 3-note ornamental turn (above -> target -> below -> target)
          const hiIdx = Math.min(scalePitches.length - 1, cursorIdx + 1);
          const loIdx = Math.max(0, cursorIdx - 1);
          notes.push(
            {
              id: `mel-${seq++}`,
              pitch: clampMidi(scalePitches[hiIdx], 48, 96),
              startStep: Math.max(0, absStep - 0.5),
              durationSteps: 0.24,
              velocity: Math.max(52, velocity - 18),
            },
            {
              id: `mel-${seq++}`,
              pitch: clampMidi(scalePitches[loIdx], 48, 96),
              startStep: Math.max(0, absStep - 0.25),
              durationSteps: 0.24,
              velocity: Math.max(54, velocity - 14),
            }
          );
        } else {
          // Kan-swar single grace note
          const graceIdx = Math.max(
            0,
            Math.min(scalePitches.length - 1, cursorIdx + rng.pick([-1, 1]))
          );
          const gracePitch = clampMidi(scalePitches[graceIdx], 48, 96);
          if (gracePitch !== pitch) {
            notes.push({
              id: `mel-${seq++}`,
              pitch: gracePitch,
              startStep: Math.max(0, absStep - 0.25),
              durationSteps: 0.24,
              velocity: Math.max(48, velocity - 22),
            });
          }
        }
      } else if (!isIndian && spice > 0.5 && ev.accent && ev.step >= 2 && rng.chance(0.22 * spice)) {
        // Western grace/pickup 16th lead-in note
        const pickupIdx = Math.max(0, Math.min(scalePitches.length - 1, cursorIdx - 1));
        notes.push({
          id: `mel-${seq++}`,
          pitch: clampMidi(scalePitches[pickupIdx], 48, 96),
          startStep: Math.max(0, absStep - 0.5),
          durationSteps: 0.45,
          velocity: Math.max(54, velocity - 20),
        });
      }

      notes.push({
        id: `mel-${seq++}`,
        pitch,
        startStep: absStep,
        durationSteps: ev.duration,
        velocity,
      });
    }

    // Phrase-end expressive run / Taan pickup leading straight into Bar 1!
    if (isPhraseEnd && spice > 0.35 && (density > 0.35 || spice > 0.55)) {
      const runLen = isIndian ? 4 : 3;
      const runStepSize = isIndian ? 0.5 : 0.66; // Crisp 32nd-style Taan or triplet pickup!
      const runStart = barOff + 16 - runLen * runStepSize - 0.2;
      const dir = cursorIdx > scalePitches.length * 0.55 ? -1 : 1;

      for (let t = 0; t < runLen; t++) {
        const runIdx = Math.max(0, Math.min(scalePitches.length - 1, cursorIdx + dir * (t + 1)));
        notes.push({
          id: `mel-${seq++}`,
          pitch: clampMidi(scalePitches[runIdx], 48, 96),
          startStep: runStart + t * runStepSize,
          durationSteps: runStepSize - 0.05,
          velocity: 74 + t * 8,
        });
      }
    }
  }

  return applyGrooveFeel(notes, totalSteps, config.swing, config.humanize, false, rng);
}
