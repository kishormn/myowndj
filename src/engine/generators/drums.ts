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
  const notes: MidiNote[] = [];
  const kickSteps: number[] = [];
  let noteSeq = 0;

  const addHit = (pitch: number, step: number, velocity: number, duration = 0.45) => {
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

  // Pick genre-consistent 1-bar or 2-bar rhythmic templates so the groove locks in
  const edmKickVar = rng.pick([
    [0, 4, 8, 12],
    [0, 4, 8, 12, 15],
  ]);
  const futureBassKick = rng.pick([
    [0, 6, 10],
    [0, 3, 10, 14],
  ]);
  const trapKickA = rng.pick([
    [0, 6, 10],
    [0, 7, 10],
    [0, 3, 10],
  ]);
  const trapKickB = rng.pick([
    [0, 6, 10, 14],
    [0, 3, 7, 10],
    [0, 10, 13],
  ]);
  const lofiKick = rng.pick([
    [0, 7, 10],
    [0, 6, 9, 10],
    [0, 3, 10],
  ]);
  const popKick = rng.pick([
    [0, 6, 10],
    [0, 4, 10, 14],
    [0, 3, 8, 10],
  ]);
  const rockKick = rng.pick([
    [0, 6, 8, 10],
    [0, 2, 8, 10],
    [0, 6, 10, 14],
  ]);
  const indianKick = rng.pick([
    [0, 6, 10],
    [0, 4, 10, 12],
    [0, 3, 8, 14],
  ]);

  for (let bar = 0; bar < config.bars; bar++) {
    const barOffset = bar * 16;
    const isPhraseEnd = (bar + 1) % 4 === 0;
    const isLoopEnd = bar === config.bars - 1;

    // Crash on Bar 1 (and Bar 9 for 16-bar loops)
    if (bar === 0 || (config.bars === 16 && bar === 8)) {
      if (config.genre !== 'hiphop' || rng.chance(0.4)) {
        addHit(GM_DRUMS.CRASH, barOffset, 88, 1.8);
      }
    }

    if (config.genre === 'edm') {
      const isFuture = config.subStyle === 'Future Bass';
      const isTechno = config.subStyle === 'Melodic Techno';

      // Kicks
      const kicks = isFuture ? futureBassKick : edmKickVar;
      for (const s of kicks) {
        if (s === 15 && (!isPhraseEnd || density < 0.55)) continue;
        addHit(GM_DRUMS.KICK, barOffset + s, s % 4 === 0 ? 116 : 92);
      }

      // Snare / Clap
      if (isFuture) {
        addHit(GM_DRUMS.SNARE, barOffset + 8, 112);
        addHit(GM_DRUMS.CLAP, barOffset + 8, 104);
      } else {
        addHit(GM_DRUMS.CLAP, barOffset + 4, 106);
        addHit(GM_DRUMS.CLAP, barOffset + 12, 108);
        if (isTechno && density > 0.45) {
          addHit(GM_DRUMS.SNARE, barOffset + 4, 72);
          addHit(GM_DRUMS.SNARE, barOffset + 12, 76);
        }
      }

      // Hi-hats
      for (let s = 0; s < 16; s++) {
        if (s % 4 === 2) {
          // Offbeat open hat drive
          addHit(GM_DRUMS.OPEN_HAT, barOffset + s, isTechno ? 90 : 84, 0.75);
        } else if (density > 0.3 && (s % 2 === 0 || density > 0.6)) {
          const vel = s % 4 === 0 ? 58 : 74;
          addHit(GM_DRUMS.CLOSED_HAT, barOffset + s, vel, 0.35);
        }
      }

      // Phrase-end build/fill
      if (isPhraseEnd && density > 0.4) {
        addHit(GM_DRUMS.SNARE, barOffset + 14, 86);
        addHit(GM_DRUMS.SNARE, barOffset + 15, 98);
        if (isLoopEnd && density > 0.65) {
          addHit(GM_DRUMS.CLAP, barOffset + 14.5, 82);
        }
      }
    } else if (config.genre === 'hiphop') {
      const isTrap = config.subStyle === 'Trap';

      if (isTrap) {
        // Half-time Trap groove
        const kicks = bar % 2 === 0 ? trapKickA : trapKickB;
        for (const s of kicks) {
          addHit(GM_DRUMS.KICK, barOffset + s, s === 0 ? 118 : 102);
        }
        // Main snare/clap on beat 3 (step 8)
        addHit(GM_DRUMS.SNARE, barOffset + 8, 114);
        addHit(GM_DRUMS.CLAP, barOffset + 8, 98);
        if (density > 0.55 && rng.chance(0.5)) {
          addHit(GM_DRUMS.RIMSHOT, barOffset + 14, 72);
        }

        // Trap 8th/16th hi-hats with 32nd rolls and triplets!
        for (let s = 0; s < 16; s++) {
          const isEven = s % 2 === 0;
          if (!isEven && density < 0.35) continue;

          // Roll burst on select steps
          if (density > 0.45 && (s === 6 || s === 12 || s === 14) && rng.chance(0.42 * density + 0.15)) {
            const subDiv = rng.chance(0.5) ? 3 : 2; // triplet or 32nd roll
            for (let r = 0; r < subDiv; r++) {
              addHit(
                GM_DRUMS.CLOSED_HAT,
                barOffset + s + r / subDiv,
                68 + r * 10,
                1 / subDiv - 0.05
              );
            }
          } else {
            addHit(GM_DRUMS.CLOSED_HAT, barOffset + s, isEven ? 86 : 64, 0.35);
          }
        }
        if (density > 0.4 && rng.chance(0.55)) {
          addHit(GM_DRUMS.OPEN_HAT, barOffset + 2, 78, 0.7);
        }
      } else {
        // Lo-Fi Boom Bap / Chill Hop
        for (const s of lofiKick) {
          addHit(GM_DRUMS.KICK, barOffset + s, s === 0 ? 108 : 90);
        }
        if (bar % 2 === 1 && density > 0.5) {
          addHit(GM_DRUMS.KICK, barOffset + 14, 78);
        }
        addHit(GM_DRUMS.SNARE, barOffset + 4, 102);
        addHit(GM_DRUMS.SNARE, barOffset + 12, 106);
        // Ghost snares
        if (density > 0.45) {
          if (rng.chance(0.6)) addHit(GM_DRUMS.SNARE, barOffset + 7, 46);
          if (rng.chance(0.55)) addHit(GM_DRUMS.SNARE, barOffset + 15, 50);
        }
        // Dusty 8th hats
        for (let s = 0; s < 16; s += 2) {
          addHit(GM_DRUMS.CLOSED_HAT, barOffset + s, s % 4 === 0 ? 80 : 62, 0.45);
        }
        if (density > 0.6) {
          addHit(GM_DRUMS.OPEN_HAT, barOffset + 14, 70, 0.65);
        }
      }
    } else if (config.genre === 'pop') {
      const isRnb = config.subStyle === 'Neo-Soul R&B';
      for (const s of popKick) {
        addHit(GM_DRUMS.KICK, barOffset + s, s === 0 ? 112 : 96);
      }
      addHit(GM_DRUMS.SNARE, barOffset + 4, 104);
      addHit(GM_DRUMS.SNARE, barOffset + 12, 108);
      if (!isRnb) {
        addHit(GM_DRUMS.CLAP, barOffset + 4, 82);
        addHit(GM_DRUMS.CLAP, barOffset + 12, 86);
      } else if (density > 0.4) {
        addHit(GM_DRUMS.RIMSHOT, barOffset + 7, 58);
        addHit(GM_DRUMS.RIMSHOT, barOffset + 15, 54);
      }

      const hatStep = density > 0.55 ? 1 : 2;
      for (let s = 0; s < 16; s += hatStep) {
        const vel = s % 4 === 0 ? 84 : s % 2 === 0 ? 72 : 52;
        addHit(GM_DRUMS.CLOSED_HAT, barOffset + s, vel, 0.38);
      }
      if (isPhraseEnd && density > 0.45) {
        addHit(GM_DRUMS.OPEN_HAT, barOffset + 14, 84, 0.75);
        addHit(GM_DRUMS.SNARE, barOffset + 15, 80);
      }
    } else if (config.genre === 'rock') {
      const isCinematic = config.subStyle === 'Cinematic Score';
      if (isCinematic) {
        // Driving cinematic low drums & toms
        for (const s of [0, 3, 6, 8, 12, 14]) {
          addHit(GM_DRUMS.KICK, barOffset + s, s % 4 === 0 ? 114 : 88);
        }
        addHit(GM_DRUMS.LOW_TOM, barOffset + 4, 96);
        addHit(GM_DRUMS.LOW_TOM, barOffset + 12, 102);
        if (density > 0.45) {
          for (let s = 0; s < 16; s += 2) {
            addHit(GM_DRUMS.MID_TOM, barOffset + s, s % 4 === 0 ? 76 : 58);
          }
        }
      } else {
        for (const s of rockKick) {
          addHit(GM_DRUMS.KICK, barOffset + s, s === 0 ? 115 : 98);
        }
        addHit(GM_DRUMS.SNARE, barOffset + 4, 112);
        addHit(GM_DRUMS.SNARE, barOffset + 12, 115);

        const cymbal = bar % 4 >= 2 && density > 0.6 ? GM_DRUMS.RIDE : GM_DRUMS.CLOSED_HAT;
        for (let s = 0; s < 16; s += 2) {
          addHit(cymbal, barOffset + s, s % 4 === 0 ? 92 : 76, 0.5);
        }
        // Acoustic drum fill on phrase end
        if (isPhraseEnd && density > 0.35) {
          addHit(GM_DRUMS.SNARE, barOffset + 12, 112);
          addHit(GM_DRUMS.HIGH_TOM, barOffset + 13, 94);
          addHit(GM_DRUMS.MID_TOM, barOffset + 14, 98);
          addHit(GM_DRUMS.LOW_TOM, barOffset + 15, 104);
        }
      }
    } else {
      // Indian Fusion: modern kick/snare/hat frame that complements Tabla/Dholak percussion
      const isElectronic = config.subStyle === 'Electronic Raga';
      const kicks = isElectronic ? [0, 4, 8, 12] : indianKick;
      for (const s of kicks) {
        addHit(GM_DRUMS.KICK, barOffset + s, s === 0 ? 112 : 94);
      }
      if (isElectronic) {
        addHit(GM_DRUMS.CLAP, barOffset + 4, 92);
        addHit(GM_DRUMS.CLAP, barOffset + 12, 96);
      } else {
        addHit(GM_DRUMS.RIMSHOT, barOffset + 4, 86);
        addHit(GM_DRUMS.SNARE, barOffset + 12, 96);
      }

      for (let s = 0; s < 16; s += 2) {
        if (s % 4 === 2 && isElectronic) {
          addHit(GM_DRUMS.OPEN_HAT, barOffset + s, 72, 0.6);
        } else if (density > 0.35) {
          addHit(GM_DRUMS.CLOSED_HAT, barOffset + s, s % 4 === 0 ? 70 : 54, 0.35);
        }
      }
      if (isLoopEnd && density > 0.5) {
        addHit(GM_DRUMS.RIMSHOT, barOffset + 14, 84);
        addHit(GM_DRUMS.SNARE, barOffset + 15, 92);
      }
    }
  }

  return {
    notes: applyGrooveFeel(notes, totalSteps, config.swing, config.humanize, true, rng),
    kickSteps,
  };
}
