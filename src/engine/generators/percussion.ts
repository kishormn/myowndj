import { GM_DRUMS, type MidiNote, type ProjectConfig } from '../../types/music';
import { SeededRandom } from '../prng';
import { applyGrooveFeel } from './humanize';

/**
 * Generates top percussion & Indian Tabla/Dholak-inspired grooves
 * mapped cleanly to General MIDI Channel 10 percussion notes.
 */
export function generatePercussion(
  config: ProjectConfig,
  complexity: number,
  seed: number
): MidiNote[] {
  const rng = new SeededRandom(seed);
  const totalSteps = config.bars * 16;
  const density = complexity / 100;
  const notes: MidiNote[] = [];
  let seq = 0;

  const add = (pitch: number, step: number, velocity: number, dur = 0.4) => {
    notes.push({
      id: `prc-${seq++}`,
      pitch,
      startStep: step,
      durationSteps: dur,
      velocity: Math.max(24, Math.min(127, Math.round(velocity))),
    });
  };

  if (config.genre === 'indian') {
    // Authentic Tintal (16-matra) & Keherwa (8-beat) inspired Tabla/Dholak patterns
    // Mapped to GM hand percussion so Logic Pro plays distinct resonant/muted strokes:
    //   64 (Low Conga) = Bayan (deep bass Ge/Dha)
    //   63 (Open Hi Conga) = Dayan Na/Dha (resonant treble)
    //   62 (Mute Hi Conga) = Tin/Te (damped stroke)
    //   60 (Hi Bongo) = Tun/Ti (bright crisp accent)
    //   61 (Lo Bongo) = Dhin/Ge articulation
    const patternType = rng.pick(['tintal', 'keherwa', 'fusionSync']);

    for (let bar = 0; bar < config.bars; bar++) {
      const off = bar * 16;
      const isLastBar = bar === config.bars - 1;

      if (patternType === 'tintal') {
        // Dha Dhin Dhin Dha | Dha Dhin Dhin Dha | Dha Tin Tin Ta | Ta Dhin Dhin Dha
        const bayanSteps = [0, 2, 4, 6, 8, 14];
        for (const s of bayanSteps) {
          add(GM_DRUMS.LOW_CONGA, off + s, s === 0 ? 110 : 88, 0.55);
        }
        // Dayan accents (Na / Tin / Ta)
        add(GM_DRUMS.OPEN_HIGH_CONGA, off + 0, 102);
        add(GM_DRUMS.HIGH_BONGO, off + 3, 76);
        add(GM_DRUMS.OPEN_HIGH_CONGA, off + 4, 96);
        add(GM_DRUMS.MUTE_HIGH_CONGA, off + 8, 86); // Khali (wave) — no heavy bass
        add(GM_DRUMS.MUTE_HIGH_CONGA, off + 10, 82);
        add(GM_DRUMS.HIGH_BONGO, off + 11, 74);
        add(GM_DRUMS.OPEN_HIGH_CONGA, off + 12, 98);
        add(GM_DRUMS.LOW_BONGO, off + 14, 88);

        if (density > 0.45) {
          // Tirakita / fast ghost articulations
          for (const s of [1, 5, 9, 13, 15]) {
            if (rng.chance(0.55 * density + 0.15)) {
              add(GM_DRUMS.MUTE_HIGH_CONGA, off + s, 56 + rng.int(0, 14), 0.25);
            }
          }
        }
      } else if (patternType === 'keherwa') {
        // Keherwa 8-beat cycle repeated twice per 4/4 bar: Dha Ge Na Ti | Na Ka Dhin Na
        for (const half of [0, 8]) {
          add(GM_DRUMS.LOW_CONGA, off + half + 0, 108, 0.5);
          add(GM_DRUMS.OPEN_HIGH_CONGA, off + half + 0, 96);
          add(GM_DRUMS.LOW_BONGO, off + half + 2, 84);
          add(GM_DRUMS.HIGH_BONGO, off + half + 3, 74);
          add(GM_DRUMS.MUTE_HIGH_CONGA, off + half + 4, 86);
          if (density > 0.35) {
            add(GM_DRUMS.MUTE_HIGH_CONGA, off + half + 5, 62);
          }
          add(GM_DRUMS.LOW_CONGA, off + half + 6, 94);
          add(GM_DRUMS.OPEN_HIGH_CONGA, off + half + 6, 90);
          add(GM_DRUMS.HIGH_BONGO, off + half + 7, 72);
        }
      } else {
        // Modern syncopated Dholak / Electronic Raga groove
        for (const s of [0, 3, 6, 10, 12]) {
          add(GM_DRUMS.LOW_CONGA, off + s, s === 0 ? 108 : 88);
        }
        for (const s of [2, 4, 7, 8, 11, 14]) {
          add(
            s % 4 === 0 ? GM_DRUMS.OPEN_HIGH_CONGA : GM_DRUMS.HIGH_BONGO,
            off + s,
            78 + (s % 4 === 0 ? 14 : 0)
          );
        }
      }

      // Subtle ghungroo / shaker pulse
      if (density > 0.4) {
        for (let s = 0; s < 16; s += 2) {
          add(GM_DRUMS.SHAKER, off + s, s % 4 === 0 ? 64 : 46, 0.3);
        }
      }

      // Classic Tihai-inspired rhythmic turnaround on final bar
      if (isLastBar && density > 0.45) {
        for (const step of [12, 13, 13.5, 14, 15, 15.5]) {
          add(
            step >= 14 ? GM_DRUMS.OPEN_HIGH_CONGA : GM_DRUMS.HIGH_BONGO,
            off + step,
            78 + Math.round((step - 12) * 8),
            0.22
          );
        }
      }
    }
  } else {
    // Non-Indian genres: rhythmic shakers, tambourines, congas & rim accents
    for (let bar = 0; bar < config.bars; bar++) {
      const off = bar * 16;
      if (config.genre === 'edm') {
        for (let s = 0; s < 16; s++) {
          if (s % 2 === 1 || density > 0.55) {
            add(GM_DRUMS.SHAKER, off + s, s % 4 === 2 ? 78 : 52, 0.28);
          }
        }
        if (density > 0.45) {
          add(GM_DRUMS.OPEN_HIGH_CONGA, off + 6, 74);
          add(GM_DRUMS.LOW_CONGA, off + 14, 80);
        }
      } else if (config.genre === 'hiphop') {
        add(GM_DRUMS.SHAKER, off + 2, 58);
        add(GM_DRUMS.SHAKER, off + 6, 66);
        add(GM_DRUMS.SHAKER, off + 10, 58);
        add(GM_DRUMS.SHAKER, off + 14, 68);
        if (density > 0.5) {
          add(GM_DRUMS.WOODBLOCK_HI, off + 3, 64);
          add(GM_DRUMS.WOODBLOCK_LO, off + 11, 60);
        }
      } else if (config.genre === 'pop') {
        for (let s = 0; s < 16; s += 2) {
          add(GM_DRUMS.TAMBOURINE, off + s, s % 4 === 2 ? 82 : 58, 0.35);
        }
        if (density > 0.5) {
          add(GM_DRUMS.HIGH_BONGO, off + 7, 68);
          add(GM_DRUMS.LOW_BONGO, off + 15, 72);
        }
      } else {
        // Rock / Cinematic percussion
        for (const s of [0, 4, 8, 12]) {
          add(GM_DRUMS.TAMBOURINE, off + s, s % 8 === 4 ? 80 : 62);
        }
        if (density > 0.45) {
          add(GM_DRUMS.LOW_CONGA, off + 6, 78);
          add(GM_DRUMS.LOW_CONGA, off + 14, 82);
        }
      }
    }
  }

  return applyGrooveFeel(notes, totalSteps, config.swing, config.humanize, true, rng);
}
