import type { ChordEvent, MidiNote, ProjectConfig } from '../../types/music';
import { SeededRandom } from '../prng';
import { clampMidi, getScalePitches } from '../scales';
import { applyGrooveFeel } from './humanize';

export function generateBass(
  config: ProjectConfig,
  chords: ChordEvent[],
  kickSteps: number[],
  complexity: number,
  octaveShift: number,
  seed: number
): MidiNote[] {
  const rng = new SeededRandom(seed);
  const totalSteps = config.bars * 16;
  const density = complexity / 100;
  const notes: MidiNote[] = [];
  let seq = 0;

  // Base bass range around MIDI 36..55 (C2..G3)
  const baseMax = 55 + octaveShift * 12;
  const scalePitches = getScalePitches(config.rootKey, config.scale, 28, 67);

  const rootForChord = (chord: ChordEvent): number => {
    let pitch = 36 + chord.rootPitchClass + octaveShift * 12;
    if (pitch > baseMax - 3) pitch -= 12;
    if (pitch < 28) pitch += 12;
    return clampMidi(pitch, 28, 64);
  };

  const fifthAbove = (rootMidi: number): number => {
    const candidate = rootMidi + 7;
    return scalePitches.includes(candidate) ? candidate : rootMidi + 5;
  };

  const add = (pitch: number, startStep: number, durationSteps: number, velocity: number) => {
    notes.push({
      id: `bas-${seq++}`,
      pitch: clampMidi(pitch, 28, 68),
      startStep,
      durationSteps,
      velocity: Math.max(40, Math.min(127, Math.round(velocity))),
    });
  };

  const edmStyle = rng.pick(['offbeat', 'rolling16', 'syncopated']);

  for (const chord of chords) {
    const barOff = chord.startStep;
    const root = rootForChord(chord);
    const fifth = fifthAbove(root);
    const oct = root + 12 <= baseMax + 4 ? root + 12 : root;

    if (config.genre === 'edm') {
      if (edmStyle === 'offbeat') {
        // Sidechain-friendly offbeat pump (classic House/Trance)
        for (let beat = 0; beat < 4; beat++) {
          const offStep = barOff + beat * 4 + 2;
          const p = beat === 3 && density > 0.5 && rng.chance(0.5) ? fifth : root;
          add(p, offStep, 1.8, 108);
          if (density > 0.65 && beat % 2 === 1) {
            add(oct, barOff + beat * 4 + 3, 0.85, 86);
          }
        }
      } else if (edmStyle === 'rolling16') {
        // Rolling Techno/Progressive 16th bass (ducked on kick downbeat)
        for (let s = 0; s < 16; s++) {
          if (s % 4 === 0) continue; // space for 4-on-floor kick
          const p = s % 4 === 3 && density > 0.55 ? oct : s === 15 && density > 0.4 ? fifth : root;
          add(p, barOff + s, 0.82, s % 4 === 2 ? 106 : 84);
        }
      } else {
        // Syncopated club bassline
        const pattern = [
          { s: 0, d: 2.5, p: root, v: 110 },
          { s: 3, d: 1.8, p: root, v: 96 },
          { s: 6, d: 2.0, p: fifth, v: 100 },
          { s: 10, d: 2.2, p: root, v: 104 },
          { s: 14, d: 1.6, p: density > 0.5 ? oct : fifth, v: 92 },
        ];
        for (const item of pattern) {
          add(item.p, barOff + item.s, item.d, item.v);
        }
      }
    } else if (config.genre === 'hiphop') {
      // Lock 808 sub bass to kick hits in this bar!
      const barKicks = kickSteps
        .filter((k) => k >= barOff && k < barOff + 16)
        .map((k) => k - barOff);
      const hits = barKicks.length > 0 ? barKicks : [0, 6, 10];

      for (let i = 0; i < hits.length; i++) {
        const s = hits[i];
        const nextHit = i + 1 < hits.length ? hits[i + 1] : 16;
        const dur = Math.max(0.8, Math.min(nextHit - s - 0.15, config.subStyle === 'Trap' ? 5.5 : 3.2));
        let p = root;
        if (i === hits.length - 1 && density > 0.5 && rng.chance(0.45)) {
          p = rng.chance(0.55) ? oct : fifth;
        }
        add(p, barOff + s, dur, i === 0 ? 116 : 102);
      }
      // Subtle 808 slide-step anticipation into next chord
      if (density > 0.6 && rng.chance(0.45)) {
        add(fifth, barOff + 15, 0.9, 90);
      }
    } else if (config.genre === 'pop') {
      // Pocket syncopated groove bass
      const hits = [
        { s: 0, d: 2.5, p: root, v: 106 },
        { s: 3, d: 1.0, p: root, v: 84 },
        { s: 6, d: 2.0, p: density > 0.4 ? fifth : root, v: 96 },
        { s: 10, d: 2.0, p: root, v: 100 },
        { s: 13, d: 1.2, p: oct, v: 88 },
        { s: 15, d: 0.9, p: fifth, v: 84 },
      ];
      for (const item of hits) {
        if (item.s === 13 && density < 0.4) continue;
        if (item.s === 15 && density < 0.55) continue;
        add(item.p, barOff + item.s, item.d, item.v);
      }
    } else if (config.genre === 'rock') {
      if (config.subStyle === 'Cinematic Score') {
        // Deep sustained cinematic low bass + rhythmic swells
        add(root, barOff, 7.8, 106);
        add(root, barOff + 8, 5.8, 100);
        add(fifth, barOff + 14, 1.9, 94);
      } else {
        // Driving 8th-note picked bass
        for (let s = 0; s < 16; s += 2) {
          let p = root;
          if (s === 14 && density > 0.4) p = fifth;
          if (s === 12 && density > 0.65 && rng.chance(0.5)) p = oct;
          add(p, barOff + s, 1.7, s % 4 === 0 ? 106 : 86);
        }
      }
    } else {
      // Indian Fusion: Deep Sa-anchored sub bass following chord movement with tabla-friendly space
      add(root, barOff, 3.6, 108);
      if (density > 0.3) {
        add(root, barOff + 6, 2.2, 94);
      }
      add(density > 0.5 && rng.chance(0.45) ? fifth : root, barOff + 10, 3.2, 98);
      if (density > 0.55) {
        add(fifth, barOff + 14, 1.6, 86);
      }
    }
  }

  return applyGrooveFeel(notes, totalSteps, config.swing, config.humanize * 0.7, false, rng);
}
