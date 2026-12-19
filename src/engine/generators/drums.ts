import { GM_DRUMS, type MidiNote, type ProjectConfig } from '../../types/music';
import { SeededRandom } from '../prng';
import { applyGrooveFeel } from './humanize';

export interface DrumGeneratorResult {
  notes: MidiNote[];
  /** Step indices of kicks so Bass can lock tightly to the kick drum */
  kickSteps: number[];
}

export function generateDrums(
  config: ProjectConfig,
  complexity: number,
  seed: number
): DrumGeneratorResult {
  const rng = new SeededRandom(seed);
  const totalSteps = config.bars * 16;
  const density = complexity / 100;
  const spice = Math.max(0, Math.min(100, config.spice)) / 100;
  const notes: MidiNote[] = [];
  const kickSteps: number[] = [];
  let noteSeq = 0;

  const addHit = (pitch: number, step: number, velocity: number, duration = 0.45) => {
    if (step < 0 || step >= totalSteps - 0.02) return;
    notes.push({
      id: `drm-${noteSeq++}`,
      pitch,
      startStep: step,
      durationSteps: duration,
      velocity: Math.max(20, Math.min(127, Math.round(velocity))),
    });
    if (pitch === GM_DRUMS.KICK) {
      kickSteps.push(step);
    }
  };

  // Paired A/B kick pockets so odd & even bars converse instead of repeating identically
  const edmKickA = [0, 4, 8, 12];
  const edmKickB = rng.pick([
    [0, 4, 8, 12, 15],
    [0, 4, 8, 10, 12],
    [0, 4, 7, 8, 12, 14],
  ]);
  const futureBassKickA = rng.pick([
    [0, 6, 10],
    [0, 3, 10],
  ]);
  const futureBassKickB = rng.pick([
    [0, 6, 10, 14],
    [0, 3, 7, 10, 15],
  ]);
  const trapKickA = rng.pick([
    [0, 6, 10],
    [0, 7, 10],
    [0, 3, 10],
  ]);
  const trapKickB = rng.pick([
    [0, 6, 10, 14],
    [0, 3, 7, 10, 13],
    [0, 5, 10, 14],
  ]);
  const lofiKickA = rng.pick([
    [0, 7, 10],
    [0, 6, 10],
    [0, 3, 10],
  ]);
  const lofiKickB = rng.pick([
    [0, 6, 9, 10, 14],
    [0, 3, 7, 10, 15],
    [0, 7, 10, 13],
  ]);
  const popKickA = rng.pick([
    [0, 6, 10],
    [0, 4, 10],
    [0, 3, 8, 10],
  ]);
  const popKickB = rng.pick([
    [0, 6, 10, 14],
    [0, 3, 6, 10, 15],
    [0, 4, 9, 10, 14],
  ]);
  const rockKickA = rng.pick([
    [0, 6, 8, 10],
    [0, 2, 8, 10],
  ]);
  const rockKickB = rng.pick([
    [0, 2, 6, 8, 10, 14],
    [0, 6, 8, 10, 15],
  ]);
  const indianKickA = rng.pick([
    [0, 6, 10],
    [0, 4, 10, 12],
    [0, 3, 8, 14],
  ]);
  const indianKickB = rng.pick([
    [0, 6, 10, 14],
    [0, 3, 6, 10, 15],
    [0, 4, 8, 11, 14],
  ]);

  const fillStyle = rng.pick(['snareRoll', 'tomCascade', 'syncopatedBreak', 'flamPickup'] as const);

  const addPhraseFill = (barOffset: number, isLoopEnd: boolean) => {
    const startFill = isLoopEnd && spice > 0.55 ? 11 : 12;
    if (fillStyle === 'snareRoll') {
      // Accelerating snare/clap build with crescendo velocity
      const steps = isLoopEnd
        ? [12, 13, 14, 14.5, 15, 15.33, 15.66]
        : [12, 13.5, 14.5, 15, 15.5];
      steps.forEach((s, idx) => {
        const vel = 68 + Math.round((idx / Math.max(1, steps.length - 1)) * 48);
        addHit(GM_DRUMS.SNARE, barOffset + s, vel, 0.25);
        if (idx === steps.length - 1 && config.genre === 'edm') {
          addHit(GM_DRUMS.CLAP, barOffset + s, 108, 0.25);
        }
      });
    } else if (fillStyle === 'tomCascade') {
      // Punchy High -> Mid -> Low tom roll with kick anchor
      addHit(GM_DRUMS.SNARE, barOffset + 12, 108, 0.35);
      addHit(GM_DRUMS.HIGH_TOM, barOffset + 13, 94, 0.35);
      addHit(GM_DRUMS.HIGH_TOM, barOffset + 13.5, 84, 0.3);
      addHit(GM_DRUMS.MID_TOM, barOffset + 14, 100, 0.35);
      addHit(GM_DRUMS.LOW_TOM, barOffset + 15, 108, 0.4);
      if (isLoopEnd) {
        addHit(GM_DRUMS.KICK, barOffset + 15.5, 98, 0.35);
      }
    } else if (fillStyle === 'syncopatedBreak') {
      // Breath / micro-dropout then crisp syncopated double-hit pickup
      if (startFill === 11) {
        addHit(GM_DRUMS.OPEN_HAT, barOffset + 11, 90, 0.65);
      }
      addHit(GM_DRUMS.KICK, barOffset + 13, 104, 0.4);
      addHit(GM_DRUMS.SNARE, barOffset + 14, 96, 0.35);
      addHit(GM_DRUMS.RIMSHOT, barOffset + 14.5, 76, 0.25);
      addHit(GM_DRUMS.SNARE, barOffset + 15, 114, 0.35);
      addHit(GM_DRUMS.CLAP, barOffset + 15.5, 94, 0.25);
    } else {
      // Ghosted flam & double-kick turnaround
      addHit(GM_DRUMS.RIMSHOT, barOffset + 12, 84, 0.3);
      addHit(GM_DRUMS.KICK, barOffset + 13.5, 98, 0.35);
      addHit(GM_DRUMS.SNARE, barOffset + 14.75, 62, 0.2); // flam grace note
      addHit(GM_DRUMS.SNARE, barOffset + 15, 116, 0.38);
      addHit(GM_DRUMS.OPEN_HAT, barOffset + 15.5, 82, 0.4);
    }
  };

  for (let bar = 0; bar < config.bars; bar++) {
    const barOffset = bar * 16;
    const isBBar = bar % 2 === 1;
    const isPhraseEnd = (bar + 1) % 4 === 0;
    const isLoopEnd = bar === config.bars - 1;
    const inSecondHalf = config.bars >= 8 && bar >= config.bars / 2;
    const doFillBreak = isPhraseEnd && spice > 0.25 && (density > 0.3 || spice > 0.5);
    // Clear regular beat on final 4 steps when doing a dramatic loop-end fill so the fill breathes!
    const fillCutStep = doFillBreak ? (isLoopEnd && spice > 0.5 ? 12 : 13) : 16;

    // Crash / section lift accent on Bar 1 and midpoint (Bar 5 of 8, Bar 9 of 16)
    if (bar === 0 || (config.bars >= 8 && bar === config.bars / 2)) {
      if (config.genre !== 'hiphop' || inSecondHalf || rng.chance(0.45)) {
        addHit(GM_DRUMS.CRASH, barOffset, bar === 0 ? 90 : 82, 1.8);
      }
    }

    if (config.genre === 'edm') {
      const isFuture = config.subStyle === 'Future Bass';
      const isTechno = config.subStyle === 'Melodic Techno';

      const kicks = isFuture
        ? isBBar && spice > 0.3
          ? futureBassKickB
          : futureBassKickA
        : isBBar && spice > 0.35
          ? edmKickB
          : edmKickA;

      for (const s of kicks) {
        if (s >= fillCutStep) continue;
        // Subtle kick dropout on step 12 of bar 4 for club tension
        if (isPhraseEnd && s === 12 && spice > 0.65 && rng.chance(0.5)) continue;
        addHit(GM_DRUMS.KICK, barOffset + s, s % 4 === 0 ? 118 : 90);
      }

      if (isFuture) {
        addHit(GM_DRUMS.SNARE, barOffset + 8, 114);
        addHit(GM_DRUMS.CLAP, barOffset + 8, 104);
        if (isBBar && spice > 0.45) {
          addHit(GM_DRUMS.RIMSHOT, barOffset + 3, 66);
          addHit(GM_DRUMS.SNARE, barOffset + 14, 72);
        }
      } else {
        addHit(GM_DRUMS.CLAP, barOffset + 4, 106);
        if (12 < fillCutStep) addHit(GM_DRUMS.CLAP, barOffset + 12, 110);
        // Pre-clap ghost hit on B bars for extra bounce
        if (isBBar && spice > 0.45) {
          addHit(GM_DRUMS.CLAP, barOffset + 3.5, 58, 0.25);
          addHit(GM_DRUMS.RIMSHOT, barOffset + 11, 68, 0.3);
        }
        if ((isTechno || inSecondHalf) && density > 0.4) {
          addHit(GM_DRUMS.SNARE, barOffset + 4, 74);
          if (12 < fillCutStep) addHit(GM_DRUMS.SNARE, barOffset + 12, 78);
        }
      }

      // Dynamic sculpting hi-hats + B-section ride lift
      for (let s = 0; s < fillCutStep; s++) {
        if (s % 4 === 2) {
          addHit(GM_DRUMS.OPEN_HAT, barOffset + s, isTechno || inSecondHalf ? 94 : 84, 0.72);
        } else if (density > 0.25 && (s % 2 === 0 || density > 0.55 || inSecondHalf)) {
          // Pumping accent curve (soft on beat, crisp on off-16th)
          const vel = s % 4 === 0 ? 48 : s % 4 === 1 ? 66 : 80;
          addHit(GM_DRUMS.CLOSED_HAT, barOffset + s, vel, 0.32);
          // Occasional 32nd-note hat shimmer on B bars
          if (isBBar && spice > 0.55 && (s === 6 || s === 10) && rng.chance(0.45)) {
            addHit(GM_DRUMS.CLOSED_HAT, barOffset + s + 0.5, 62, 0.2);
          }
        }
        if (inSecondHalf && spice > 0.4 && s % 4 === 2) {
          addHit(GM_DRUMS.RIDE, barOffset + s, 68, 0.5);
        }
      }
    } else if (config.genre === 'hiphop') {
      const isTrap = config.subStyle === 'Trap';

      if (isTrap) {
        const kicks = isBBar ? trapKickB : trapKickA;
        for (const s of kicks) {
          if (s >= fillCutStep) continue;
          addHit(GM_DRUMS.KICK, barOffset + s, s === 0 ? 120 : 102);
        }
        addHit(GM_DRUMS.SNARE, barOffset + 8, 116);
        addHit(GM_DRUMS.CLAP, barOffset + 8, 100);
        // Syncopated trap counter-snares / rims
        if (spice > 0.35 && (isBBar || inSecondHalf)) {
          addHit(GM_DRUMS.RIMSHOT, barOffset + 5, 68);
          if (14 < fillCutStep && rng.chance(0.65)) {
            addHit(GM_DRUMS.SNARE, barOffset + 14, 76);
          }
        }

        // Expressive Trap hi-hats: rests, pitch-feeling pedal/closed mix, triplet & 32nd rolls!
        for (let s = 0; s < fillCutStep; s++) {
          const isEven = s % 2 === 0;
          if (!isEven && density < 0.35 && !inSecondHalf) continue;
          // Intentional micro-gaps for bounce
          if (spice > 0.4 && s === 9 && rng.chance(0.45)) continue;

          const rollSpot =
            (s === 6 || s === 10 || s === 12 || s === 14) &&
            (isBBar || spice > 0.55) &&
            rng.chance(0.28 + spice * 0.42);

          if (rollSpot) {
            const subDiv = rng.chance(0.5) ? 3 : 4; // triplets or 64th/32nd ratchet!
            for (let r = 0; r < subDiv; r++) {
              addHit(
                r % 2 === 1 && spice > 0.6 ? GM_DRUMS.PEDAL_HAT : GM_DRUMS.CLOSED_HAT,
                barOffset + s + r / subDiv,
                62 + r * 11,
                1 / subDiv - 0.04
              );
            }
          } else {
            addHit(GM_DRUMS.CLOSED_HAT, barOffset + s, isEven ? 88 : 58, 0.32);
          }
        }
        if (density > 0.35 && (bar % 2 === 0 || inSecondHalf)) {
          addHit(GM_DRUMS.OPEN_HAT, barOffset + (isBBar ? 10 : 2), 80, 0.7);
        }
      } else {
        // Dusty Lo-Fi Boom Bap / Chill Hop with J-Dilla-inspired ghost notes
        const kicks = isBBar && spice > 0.3 ? lofiKickB : lofiKickA;
        for (const s of kicks) {
          if (s >= fillCutStep) continue;
          addHit(GM_DRUMS.KICK, barOffset + s, s === 0 ? 110 : 88);
        }
        addHit(GM_DRUMS.SNARE, barOffset + 4, 102);
        if (12 < fillCutStep) addHit(GM_DRUMS.SNARE, barOffset + 12, 108);

        // Ghost snares & rim clicks for dusty pocket
        if (density > 0.35 || spice > 0.4) {
          if (rng.chance(0.55 + spice * 0.3)) addHit(GM_DRUMS.SNARE, barOffset + 7, 44);
          if (isBBar && rng.chance(0.65)) addHit(GM_DRUMS.RIMSHOT, barOffset + 9, 52);
          if (15 < fillCutStep && rng.chance(0.6)) addHit(GM_DRUMS.SNARE, barOffset + 15, 48);
        }
        for (let s = 0; s < fillCutStep; s += 2) {
          const vel = s % 4 === 0 ? 82 : 56;
          addHit(GM_DRUMS.CLOSED_HAT, barOffset + s, vel, 0.42);
          if (inSecondHalf && spice > 0.5 && s % 4 === 2 && rng.chance(0.45)) {
            addHit(GM_DRUMS.CLOSED_HAT, barOffset + s + 1, 44, 0.25);
          }
        }
        if ((isBBar || inSecondHalf) && density > 0.45 && 14 < fillCutStep) {
          addHit(GM_DRUMS.OPEN_HAT, barOffset + 14, 72, 0.6);
        }
      }
    } else if (config.genre === 'pop') {
      const isRnb = config.subStyle === 'Neo-Soul R&B';
      const kicks = isBBar && spice > 0.3 ? popKickB : popKickA;
      for (const s of kicks) {
        if (s >= fillCutStep) continue;
        addHit(GM_DRUMS.KICK, barOffset + s, s === 0 ? 114 : 96);
      }
      addHit(GM_DRUMS.SNARE, barOffset + 4, 104);
      if (12 < fillCutStep) addHit(GM_DRUMS.SNARE, barOffset + 12, 108);
      if (!isRnb) {
        addHit(GM_DRUMS.CLAP, barOffset + 4, 82);
        if (12 < fillCutStep) addHit(GM_DRUMS.CLAP, barOffset + 12, 88);
      }
      // Pocket ghost notes
      if (spice > 0.4 && (isRnb || isBBar)) {
        addHit(GM_DRUMS.RIMSHOT, barOffset + 7, 56);
        addHit(GM_DRUMS.SNARE, barOffset + 9, 44);
      }
      const hatStep = density > 0.5 || inSecondHalf ? 1 : 2;
      for (let s = 0; s < fillCutStep; s += hatStep) {
        if (spice > 0.45 && s === 11 && isBBar) {
          addHit(GM_DRUMS.OPEN_HAT, barOffset + s, 82, 0.65);
          continue;
        }
        const vel = s % 4 === 0 ? 84 : s % 2 === 0 ? 68 : 48;
        addHit(GM_DRUMS.CLOSED_HAT, barOffset + s, vel, 0.35);
      }
    } else if (config.genre === 'rock') {
      const isCinematic = config.subStyle === 'Cinematic Score';
      if (isCinematic) {
        const pattern = isBBar ? [0, 3, 6, 8, 10, 12, 14] : [0, 3, 6, 8, 12];
        for (const s of pattern) {
          if (s >= fillCutStep) continue;
          addHit(GM_DRUMS.KICK, barOffset + s, s % 4 === 0 ? 116 : 88);
        }
        addHit(GM_DRUMS.LOW_TOM, barOffset + 4, 98);
        if (12 < fillCutStep) addHit(GM_DRUMS.LOW_TOM, barOffset + 12, 106);
        if (density > 0.4 || inSecondHalf) {
          for (let s = 0; s < fillCutStep; s += 2) {
            addHit(GM_DRUMS.MID_TOM, barOffset + s, s % 4 === 0 ? 78 : 56);
          }
        }
      } else {
        const kicks = isBBar && spice > 0.35 ? rockKickB : rockKickA;
        for (const s of kicks) {
          if (s >= fillCutStep) continue;
          addHit(GM_DRUMS.KICK, barOffset + s, s === 0 ? 116 : 98);
        }
        addHit(GM_DRUMS.SNARE, barOffset + 4, 112);
        if (12 < fillCutStep) addHit(GM_DRUMS.SNARE, barOffset + 12, 116);
        if (spice > 0.45 && isBBar) {
          addHit(GM_DRUMS.SNARE, barOffset + 7, 52);
          addHit(GM_DRUMS.SNARE, barOffset + 9, 48);
        }

        const cymbal = inSecondHalf || (bar % 4 >= 2 && density > 0.55) ? GM_DRUMS.RIDE : GM_DRUMS.CLOSED_HAT;
        for (let s = 0; s < fillCutStep; s += 2) {
          addHit(cymbal, barOffset + s, s % 4 === 0 ? 94 : 74, 0.48);
        }
      }
    } else {
      // Indian Fusion: modern electronic/acoustic frame breathing with Tabla
      const isElectronic = config.subStyle === 'Electronic Raga';
      const kicks = isElectronic
        ? isBBar && spice > 0.4
          ? [0, 4, 8, 12, 15]
          : [0, 4, 8, 12]
        : isBBar && spice > 0.35
          ? indianKickB
          : indianKickA;

      for (const s of kicks) {
        if (s >= fillCutStep) continue;
        addHit(GM_DRUMS.KICK, barOffset + s, s === 0 ? 114 : 94);
      }
      if (isElectronic) {
        addHit(GM_DRUMS.CLAP, barOffset + 4, 92);
        if (12 < fillCutStep) addHit(GM_DRUMS.CLAP, barOffset + 12, 98);
        if (isBBar && spice > 0.5) addHit(GM_DRUMS.RIMSHOT, barOffset + 10, 72);
      } else {
        addHit(GM_DRUMS.RIMSHOT, barOffset + 4, 88);
        if (12 < fillCutStep) addHit(GM_DRUMS.SNARE, barOffset + 12, 98);
        if (isBBar && spice > 0.45) addHit(GM_DRUMS.RIMSHOT, barOffset + 7, 58);
      }

      for (let s = 0; s < fillCutStep; s += 2) {
        if (s % 4 === 2 && (isElectronic || inSecondHalf)) {
          addHit(GM_DRUMS.OPEN_HAT, barOffset + s, 74, 0.58);
        } else if (density > 0.3) {
          addHit(GM_DRUMS.CLOSED_HAT, barOffset + s, s % 4 === 0 ? 72 : 52, 0.34);
        }
      }
    }

    // Apply musical phrase turnaround fills on Bar 4, 8, 12, 16!
    if (doFillBreak) {
      addPhraseFill(barOffset, isLoopEnd);
    }
  }

  return {
    notes: applyGrooveFeel(notes, totalSteps, config.swing, config.humanize, true, rng),
    kickSteps,
  };
}
