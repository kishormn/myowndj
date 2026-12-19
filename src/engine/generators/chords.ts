import type { ChordEvent, MidiNote, ProjectConfig } from '../../types/music';
import { SeededRandom } from '../prng';
import { clampMidi } from '../scales';
import { applyGrooveFeel } from './humanize';

/**
 * Voice-leads chord tones smoothly around a target center MIDI note
 * so consecutive chords move naturally with minimal large leaps.
 */
function voiceLeadChord(
  tones: number[],
  targetCenter: number,
  previousCenter: number | null
): number[] {
  const center = previousCenter !== null ? (previousCenter * 0.7 + targetCenter * 0.3) : targetCenter;
  const voiced: number[] = [];

  for (const pc of tones) {
    // Pick the octave of this pitch class closest to center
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
  // Deduplicate and avoid overly tight minor-second crushes at the bottom
  return Array.from(new Set(voiced)).map((n) => clampMidi(n, 45, 84));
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
  const notes: MidiNote[] = [];
  let seq = 0;

  const targetCenter = 60 + octaveShift * 12;
  let prevCenter: number | null = null;

  const addVoicing = (
    pitches: number[],
    startStep: number,
    durationSteps: number,
    velocity: number,
    strumSpread = 0
  ) => {
    pitches.forEach((pitch, idx) => {
      const strumOffset = strumSpread > 0 ? idx * strumSpread : 0;
      const adjDur = Math.max(0.25, durationSteps - strumOffset);
      notes.push({
        id: `chd-${seq++}`,
        pitch: clampMidi(pitch, 40, 88),
        startStep: startStep + strumOffset,
        durationSteps: adjDur,
        velocity: Math.max(36, Math.min(120, Math.round(velocity - idx * 2))),
      });
    });
  };

  // Pick a consistent rhythmic comping pattern across the loop
  const edmRhythm = rng.pick([
    [
      { s: 0, d: 2.2, v: 92 },
      { s: 3, d: 2.0, v: 84 },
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

  const popRhythm = rng.pick([
    [
      { s: 0, d: 3.8, v: 86 },
      { s: 4, d: 3.8, v: 78 },
      { s: 8, d: 3.8, v: 84 },
      { s: 12, d: 3.8, v: 80 },
    ],
    [
      { s: 0, d: 5.5, v: 88 },
      { s: 6, d: 4.5, v: 82 },
      { s: 11, d: 4.5, v: 84 },
    ],
  ]);

  for (const chord of chords) {
    const off = chord.startStep;
    const voiced = voiceLeadChord(chord.tones, targetCenter, prevCenter);
    prevCenter = voiced.reduce((sum, n) => sum + n, 0) / voiced.length;

    if (config.genre === 'edm') {
      if (config.subStyle === 'Future Bass') {
        addVoicing(voiced, off, 7.5, 92, 0.04);
        addVoicing(voiced, off + 8, 5.5, 88, 0.04);
        if (density > 0.5) {
          addVoicing(voiced, off + 14, 1.8, 94, 0.03);
        }
      } else {
        for (const hit of edmRhythm) {
          if (density < 0.35 && hit.s === 10) continue;
          addVoicing(voiced, off + hit.s, hit.d, hit.v, 0.03);
        }
      }
    } else if (config.genre === 'hiphop') {
      // Warm rolled Rhodes/Keys chords (strumming spread for lo-fi soul feel)
      const strum = config.subStyle === 'Trap' ? 0.06 : 0.12;
      addVoicing(voiced, off, 11.2, 82, strum);
      if (density > 0.45 && rng.chance(0.7)) {
        addVoicing(voiced, off + 12, 3.6, 72, strum);
      } else if (density > 0.3) {
        // Gentle upper-voicing ghost hit on beat 3.5
        addVoicing(voiced.slice(1), off + 10, 2.5, 64, 0.08);
      }
    } else if (config.genre === 'pop') {
      const strum = config.subStyle === 'Neo-Soul R&B' ? 0.11 : 0.04;
      for (const hit of popRhythm) {
        addVoicing(voiced, off + hit.s, hit.d, hit.v, strum);
      }
    } else if (config.genre === 'rock') {
      if (config.subStyle === 'Cinematic Score') {
        addVoicing(voiced, off, 15.5, 80, 0.08);
      } else {
        // Driving rhythmic strums
        const steps = density > 0.5 ? [0, 3, 6, 8, 11, 14] : [0, 4, 8, 12];
        for (let i = 0; i < steps.length; i++) {
          const s = steps[i];
          const next = i + 1 < steps.length ? steps[i + 1] : 16;
          addVoicing(voiced, off + s, next - s - 0.15, s % 8 === 0 ? 92 : 78, 0.03);
        }
      }
    } else {
      // Indian Fusion: open harmonium/Rhodes harmonic support that leaves room for Sitar/Bansuri
      const openVoicing = voiced.length > 3 ? [voiced[0], voiced[2], voiced[3]] : voiced;
      addVoicing(openVoicing, off, 7.6, 76, 0.1);
      if (density > 0.4) {
        addVoicing(openVoicing, off + 8, 7.4, 70, 0.1);
      }
    }
  }

  return applyGrooveFeel(notes, totalSteps, config.swing, config.humanize, false, rng);
}
