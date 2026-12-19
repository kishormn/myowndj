import type { ChordEvent, MidiNote, ProjectConfig } from '../../types/music';
import { SeededRandom } from '../prng';
import { clampMidi } from '../scales';
import { applyGrooveFeel } from './humanize';

/**
 * Voice-leads chord tones smoothly around a target center MIDI note,
 * optionally opening the top voice on B-section bars for harmonic lift.
 */
function voiceLeadChord(
  tones: number[],
  targetCenter: number,
  previousCenter: number | null,
  openLift = false
): number[] {
  const center =
    previousCenter !== null ? previousCenter * 0.68 + targetCenter * 0.32 : targetCenter;
  const voiced: number[] = [];

  for (const pc of tones) {
    let best = pc + 48;
    let bestDist = Infinity;
    for (let oct = 3; oct <= 6; oct++) {
      const candidate = oct * 12 + pc;
      const dist = Math.abs(candidate - center);
      if (dist < bestDist) {
        bestDist = dist;
        best = candidate;
      }
    }
    voiced.push(best);
  }

  voiced.sort((a, b) => a - b);
  const unique = Array.from(new Set(voiced)).map((n) => clampMidi(n, 45, 84));

  // Drop-2 / upper sparkle lift on second half of 8/16-bar loops
  if (openLift && unique.length >= 3) {
    unique[0] = clampMidi(unique[0] + 12, 48, 86);
    unique.sort((a, b) => a - b);
  }

  return Array.from(new Set(unique));
}

export function generateChords(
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

  const targetCenter = 60 + octaveShift * 12;
  let prevCenter: number | null = null;

  const addVoicing = (
    pitches: number[],
    startStep: number,
    durationSteps: number,
    velocity: number,
    strumSpread = 0,
    reverseStrum = false
  ) => {
    if (startStep < 0 || startStep >= totalSteps - 0.05) return;
    const ordered = reverseStrum ? [...pitches].reverse() : pitches;
    ordered.forEach((pitch, idx) => {
      const strumOffset = strumSpread > 0 ? idx * strumSpread : 0;
      const adjDur = Math.max(0.25, durationSteps - strumOffset);
      notes.push({
        id: `chd-${seq++}`,
        pitch: clampMidi(pitch, 40, 88),
        startStep: startStep + strumOffset,
        durationSteps: adjDur,
        velocity: Math.max(36, Math.min(122, Math.round(velocity - idx * 2))),
      });
    });
  };

  // A/B rhythmic comping pairs for EDM & Pop so bars groove instead of looping statically
  const edmRhythmA = rng.pick([
    [
      { s: 0, d: 2.2, v: 92 },
      { s: 3, d: 2.0, v: 82 },
      { s: 6, d: 2.5, v: 88 },
      { s: 10, d: 2.0, v: 86 },
      { s: 12, d: 3.0, v: 90 },
    ],
    [
      { s: 0, d: 3.2, v: 90 },
      { s: 6, d: 2.5, v: 82 },
      { s: 12, d: 3.2, v: 88 },
    ],
  ]);

  const edmRhythmB = [
    { s: 0, d: 1.8, v: 94 },
    { s: 3, d: 1.6, v: 84 },
    { s: 6, d: 2.0, v: 88 },
    { s: 9, d: 1.5, v: 78 },
    { s: 11, d: 1.8, v: 90 },
    { s: 14, d: 1.8, v: 96 },
  ];

  const popRhythmA = [
    { s: 0, d: 5.5, v: 88 },
    { s: 6, d: 4.5, v: 82 },
    { s: 11, d: 4.5, v: 84 },
  ];

  const popRhythmB = [
    { s: 0, d: 3.5, v: 88 },
    { s: 4, d: 2.0, v: 76 },
    { s: 6, d: 3.2, v: 84 },
    { s: 10, d: 2.0, v: 80 },
    { s: 12, d: 2.0, v: 84 },
    { s: 14.5, d: 1.3, v: 90 },
  ];

  for (let cIdx = 0; cIdx < chords.length; cIdx++) {
    const chord = chords[cIdx];
    const nextChord = chords[(cIdx + 1) % chords.length];
    const off = chord.startStep;
    const span = chord.durationSteps; // 16 or 8 (split turnaround)
    const isBBar = chord.bar % 2 === 1;
    const inSecondHalf = config.bars >= 8 && chord.bar >= config.bars / 2;
    const openLift = inSecondHalf && spice > 0.45;

    const voiced = voiceLeadChord(chord.tones, targetCenter, prevCenter, openLift);
    prevCenter = voiced.reduce((sum, n) => sum + n, 0) / voiced.length;

    // Anticipated push into next chord on the last 1-2 steps of B bars!
    const doPushAnticipation =
      span >= 16 && isBBar && spice > 0.45 && cIdx < chords.length - 1 && rng.chance(0.55);
    const nextVoiced = doPushAnticipation
      ? voiceLeadChord(nextChord.tones, targetCenter, prevCenter, openLift)
      : null;

    if (span < 16) {
      // Split-bar turnaround chord (8 steps)
      const strum = config.genre === 'hiphop' || config.genre === 'indian' ? 0.1 : 0.04;
      addVoicing(voiced, off, 5.2, 90, strum);
      if (density > 0.4 || spice > 0.5) {
        addVoicing(voiced.slice(1), off + 6, 1.8, 78, strum * 0.7, true);
      }
      continue;
    }

    if (config.genre === 'edm') {
      if (config.subStyle === 'Future Bass') {
        addVoicing(voiced, off, 6.2, 94, 0.04);
        addVoicing(voiced, off + 7, 4.4, 88, 0.04);
        if (isBBar && spice > 0.4) {
          // Classic Future Bass pumping syncopated triplets / stabs
          addVoicing(voiced, off + 12, 1.6, 94, 0.02);
          addVoicing(voiced, off + 14, 1.7, 98, 0.02);
        } else {
          addVoicing(voiced, off + 12, 3.6, 86, 0.04);
        }
      } else {
        const rhythm = isBBar && spice > 0.45 ? edmRhythmB : edmRhythmA;
        for (const hit of rhythm) {
          if (density < 0.35 && hit.s === 10) continue;
          if (doPushAnticipation && hit.s >= 14) continue;
          addVoicing(voiced, off + hit.s, hit.d, hit.v, 0.025);
        }
      }
    } else if (config.genre === 'hiphop') {
      // Warm rolled Rhodes/Keys with Neo-Soul grace-note upper pickups!
      const strum = config.subStyle === 'Trap' ? 0.06 : 0.13;
      addVoicing(voiced, off, isBBar ? 9.5 : 11.2, 84, strum);

      if (isBBar && spice > 0.4 && voiced.length >= 3) {
        // Broken Rhodes ear-candy flourish on beats 3.5 -> 4
        const topNotes = voiced.slice(-3);
        topNotes.forEach((p, idx) => {
          notes.push({
            id: `chd-${seq++}`,
            pitch: clampMidi(p + (idx === 2 && spice > 0.65 ? 12 : 0), 48, 90),
            startStep: off + 10 + idx * 1.0,
            durationSteps: 1.8,
            velocity: 66 + idx * 6,
          });
        });
      } else if (density > 0.4) {
        addVoicing(voiced, off + 12, doPushAnticipation ? 2.2 : 3.6, 74, strum, isBBar);
      }
    } else if (config.genre === 'pop') {
      const strum = config.subStyle === 'Neo-Soul R&B' ? 0.11 : 0.04;
      const rhythm = isBBar && spice > 0.4 ? popRhythmB : popRhythmA;
      for (const hit of rhythm) {
        if (doPushAnticipation && hit.s >= 14) continue;
        addVoicing(voiced, off + hit.s, hit.d, hit.v, strum, hit.s >= 12);
      }
    } else if (config.genre === 'rock') {
      if (config.subStyle === 'Cinematic Score') {
        addVoicing(voiced, off, 11.5, 82, 0.08);
        if (isBBar && spice > 0.4) {
          addVoicing(voiced.slice(1), off + 12, 3.6, 78, 0.06, true);
        }
      } else {
        const steps = isBBar && spice > 0.4 ? [0, 3, 6, 8, 10, 12, 14.5] : [0, 3, 6, 8, 11, 14];
        for (let i = 0; i < steps.length; i++) {
          const s = steps[i];
          if (doPushAnticipation && s >= 14) continue;
          const next = i + 1 < steps.length ? steps[i + 1] : 16;
          addVoicing(voiced, off + s, next - s - 0.15, s % 8 === 0 ? 94 : 78, 0.03, i % 2 === 1);
        }
      }
    } else {
      // Indian Fusion: expressive Harmonium / Rhodes open voicings with delicate arpeggiated reply
      const openVoicing = voiced.length > 3 ? [voiced[0], voiced[2], voiced[3]] : voiced;
      addVoicing(openVoicing, off, 7.2, 78, 0.11);
      if (isBBar && spice > 0.45) {
        // Gentle arpeggiated harmonium answer on beat 3
        openVoicing.forEach((p, idx) => {
          notes.push({
            id: `chd-${seq++}`,
            pitch: p,
            startStep: off + 8 + idx * 1.5,
            durationSteps: 3.0,
            velocity: 68 + idx * 4,
          });
        });
      } else if (density > 0.35) {
        addVoicing(openVoicing, off + 8, doPushAnticipation ? 6.0 : 7.4, 72, 0.1, true);
      }
    }

    if (doPushAnticipation && nextVoiced) {
      addVoicing(nextVoiced, off + 14.5, 1.4, 88, 0.03);
    }
  }

  return applyGrooveFeel(notes, totalSteps, config.swing, config.humanize, false, rng);
}
