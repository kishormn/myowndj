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
  const spice = Math.max(0, Math.min(100, config.spice)) / 100;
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

  /** Picks a musical scale or chromatic approach note leading smoothly into nextRoot */
  const approachPitch = (currentRoot: number, nextRoot: number): number => {
    if (nextRoot === currentRoot) {
      return fifthAbove(currentRoot);
    }
    const dir = nextRoot > currentRoot ? -1 : 1;
    // Prefer diatonic step just before nextRoot, or chromatic leading tone at high spice
    const diatonicCandidate = scalePitches.find(
      (p) => Math.abs(p - nextRoot) <= 2 && Math.sign(p - nextRoot) === dir
    );
    if (diatonicCandidate !== undefined && rng.chance(0.7)) {
      return diatonicCandidate;
    }
    return clampMidi(nextRoot + dir, 28, 64);
  };

  const add = (pitch: number, startStep: number, durationSteps: number, velocity: number) => {
    if (startStep < 0 || startStep >= totalSteps - 0.05) return;
    notes.push({
      id: `bas-${seq++}`,
      pitch: clampMidi(pitch, 28, 68),
      startStep,
      durationSteps: Math.max(0.25, durationSteps),
      velocity: Math.max(40, Math.min(127, Math.round(velocity))),
    });
  };

  const edmStyle = rng.pick(['offbeat', 'rolling16', 'syncopated']);

  for (let cIdx = 0; cIdx < chords.length; cIdx++) {
    const chord = chords[cIdx];
    const nextChord = chords[(cIdx + 1) % chords.length];
    const off = chord.startStep;
    const span = chord.durationSteps; // 16 for full bar, 8 for split-bar turnaround
    const isBBar = chord.bar % 2 === 1;
    const isPhraseEnd = (chord.bar + 1) % 4 === 0 && off + span === (chord.bar + 1) * 16;

    const root = rootForChord(chord);
    const nextRoot = rootForChord(nextChord);
    const fifth = fifthAbove(root);
    const oct = root + 12 <= baseMax + 6 ? root + 12 : root;
    const leadIn = approachPitch(root, nextRoot);

    if (config.genre === 'edm') {
      if (edmStyle === 'offbeat') {
        const beats = Math.floor(span / 4);
        for (let beat = 0; beat < beats; beat++) {
          const offStep = off + beat * 4 + 2;
          const isLastBeat = beat === beats - 1;
          const p = isLastBeat && spice > 0.35 ? leadIn : beat === 1 && isBBar && spice > 0.45 ? oct : root;
          add(p, offStep, 1.75, 108);
          if ((density > 0.55 || spice > 0.55) && beat % 2 === 1) {
            add(isLastBeat ? fifth : oct, off + beat * 4 + 3, 0.8, 86);
          }
        }
      } else if (edmStyle === 'rolling16') {
        for (let s = 0; s < span; s++) {
          if (s % 4 === 0) continue; // sidechain pocket on kick
          // Rest occasionally on B bars so it pumps
          if (isBBar && spice > 0.5 && s === 9) continue;
          let p = root;
          if (s === span - 1 && spice > 0.35) p = leadIn;
          else if (s === span - 2 && spice > 0.55) p = fifth;
          else if (s % 4 === 3 && (density > 0.5 || isBBar)) p = oct;
          add(p, off + s, 0.78, s % 4 === 2 ? 108 : 84);
        }
      } else {
        const pattern =
          span >= 16
            ? isBBar && spice > 0.4
              ? [
                  { s: 0, d: 2.2, p: root, v: 112 },
                  { s: 3, d: 1.5, p: oct, v: 94 },
                  { s: 6, d: 1.8, p: fifth, v: 100 },
                  { s: 9, d: 1.4, p: root, v: 92 },
                  { s: 11, d: 1.6, p: oct, v: 96 },
                  { s: 14, d: 0.9, p: fifth, v: 94 },
                  { s: 15, d: 0.85, p: leadIn, v: 100 },
                ]
              : [
                  { s: 0, d: 2.5, p: root, v: 110 },
                  { s: 3, d: 1.8, p: root, v: 96 },
                  { s: 6, d: 2.0, p: fifth, v: 100 },
                  { s: 10, d: 2.2, p: root, v: 104 },
                  { s: 14, d: 1.6, p: spice > 0.4 ? leadIn : fifth, v: 94 },
                ]
            : [
                { s: 0, d: 2.4, p: root, v: 110 },
                { s: 3, d: 1.8, p: fifth, v: 96 },
                { s: 6, d: 1.6, p: leadIn, v: 102 },
              ];
        for (const item of pattern) {
          add(item.p, off + item.s, item.d, item.v);
        }
      }
    } else if (config.genre === 'hiphop') {
      // Lock 808 sub bass to kicks + add 808 octave slides & bounce fills!
      const chordKicks = kickSteps
        .filter((k) => k >= off && k < off + span)
        .map((k) => k - off);
      const hits =
        chordKicks.length > 0 ? chordKicks : span >= 16 ? [0, 6, 10] : [0, 4];

      for (let i = 0; i < hits.length; i++) {
        const s = hits[i];
        const nextHit = i + 1 < hits.length ? hits[i + 1] : span;
        const dur = Math.max(
          0.75,
          Math.min(nextHit - s - 0.15, config.subStyle === 'Trap' ? 5.2 : 3.0)
        );
        let p = root;
        if (i === hits.length - 1 && (isBBar || spice > 0.5) && rng.chance(0.55)) {
          p = rng.chance(0.55) ? oct : fifth;
        }
        add(p, off + s, dur, i === 0 ? 118 : 102);

        // 808 glide-style octave pop right before phrase turnarounds!
        if (isPhraseEnd && i === hits.length - 1 && spice > 0.45 && s + 1.5 < span) {
          add(oct, off + span - 2, 0.85, 98);
          add(leadIn, off + span - 1, 0.85, 104);
        }
      }
      if (!isPhraseEnd && spice > 0.45 && span >= 16 && rng.chance(0.5)) {
        add(leadIn, off + span - 1, 0.85, 92);
      }
    } else if (config.genre === 'pop') {
      const hits =
        span >= 16
          ? isBBar && spice > 0.4
            ? [
                { s: 0, d: 2.2, p: root, v: 108 },
                { s: 3, d: 0.9, p: oct, v: 88 },
                { s: 6, d: 1.8, p: fifth, v: 98 },
                { s: 9, d: 1.0, p: root, v: 86 },
                { s: 10, d: 2.0, p: root, v: 102 },
                { s: 13, d: 1.1, p: oct, v: 92 },
                { s: 14.5, d: 0.7, p: fifth, v: 88 },
                { s: 15.25, d: 0.7, p: leadIn, v: 96 },
              ]
            : [
                { s: 0, d: 2.5, p: root, v: 106 },
                { s: 3, d: 1.0, p: root, v: 84 },
                { s: 6, d: 2.0, p: density > 0.35 ? fifth : root, v: 96 },
                { s: 10, d: 2.0, p: root, v: 100 },
                { s: 14, d: 1.6, p: spice > 0.35 ? leadIn : fifth, v: 90 },
              ]
          : [
              { s: 0, d: 2.5, p: root, v: 106 },
              { s: 4, d: 1.8, p: fifth, v: 96 },
              { s: 6.5, d: 1.2, p: leadIn, v: 96 },
            ];
      for (const item of hits) {
        add(item.p, off + item.s, item.d, item.v);
      }
    } else if (config.genre === 'rock') {
      if (config.subStyle === 'Cinematic Score') {
        add(root, off, Math.max(2, span * 0.5 - 0.2), 108);
        if (span >= 12) {
          add(root, off + 8, 5.5, 100);
          add(leadIn, off + 14, 1.8, 96);
        } else {
          add(leadIn, off + span - 2, 1.8, 98);
        }
      } else {
        for (let s = 0; s < span; s += 2) {
          let p = root;
          if (s === span - 2 && spice > 0.35) p = leadIn;
          else if (s === span - 4 && isBBar && spice > 0.5) p = fifth;
          else if (s === 6 && isBBar && spice > 0.55) p = oct;
          add(p, off + s, 1.65, s % 4 === 0 ? 108 : 86);
        }
      }
    } else {
      // Indian Fusion: Deep sub-bass locking with Bayan + walking turnarounds
      add(root, off, Math.min(3.5, span - 0.5), 110);
      if (span >= 16) {
        if (density > 0.3) {
          add(isBBar && spice > 0.5 ? fifth : root, off + 6, 2.1, 94);
        }
        add(isBBar && spice > 0.45 ? oct : root, off + 10, 2.8, 98);
        if (spice > 0.35) {
          add(fifth, off + 13.5, 1.2, 88);
          add(leadIn, off + 15, 0.9, 96);
        }
      } else {
        add(fifth, off + 4, 2.0, 96);
        add(leadIn, off + 6.5, 1.3, 98);
      }
    }
  }

  return applyGrooveFeel(notes, totalSteps, config.swing, config.humanize * 0.7, false, rng);
}
