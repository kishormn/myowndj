import type { ChordEvent, ScaleId } from '../types/music';
import { SeededRandom } from './prng';

export const NOTE_NAMES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'] as const;

export interface ScaleDefinition {
  id: ScaleId;
  name: string;
  category: 'Western' | 'Indian Raga';
  intervals: number[];
  isMinorLike: boolean;
  /** Characteristic melodic resting/emphasis degrees (Vadi / Samvadi for ragas) */
  emphasisDegrees: number[];
  description: string;
}

export const SCALES: Record<ScaleId, ScaleDefinition> = {
  major: {
    id: 'major',
    name: 'Major (Ionian)',
    category: 'Western',
    intervals: [0, 2, 4, 5, 7, 9, 11],
    isMinorLike: false,
    emphasisDegrees: [0, 2, 4],
    description: 'Bright, uplifting diatonic scale',
  },
  minor: {
    id: 'minor',
    name: 'Natural Minor (Aeolian)',
    category: 'Western',
    intervals: [0, 2, 3, 5, 7, 8, 10],
    isMinorLike: true,
    emphasisDegrees: [0, 2, 4],
    description: 'Emotive, versatile minor scale',
  },
  harmonicMinor: {
    id: 'harmonicMinor',
    name: 'Harmonic Minor',
    category: 'Western',
    intervals: [0, 2, 3, 5, 7, 8, 11],
    isMinorLike: true,
    emphasisDegrees: [0, 4, 6],
    description: 'Dramatic raised 7th tension',
  },
  dorian: {
    id: 'dorian',
    name: 'Dorian',
    category: 'Western',
    intervals: [0, 2, 3, 5, 7, 9, 10],
    isMinorLike: true,
    emphasisDegrees: [0, 2, 5],
    description: 'Soulful minor with bright natural 6th',
  },
  phrygian: {
    id: 'phrygian',
    name: 'Phrygian',
    category: 'Western',
    intervals: [0, 1, 3, 5, 7, 8, 10],
    isMinorLike: true,
    emphasisDegrees: [0, 1, 4],
    description: 'Dark, hypnotic flat-2nd flavor',
  },
  mixolydian: {
    id: 'mixolydian',
    name: 'Mixolydian',
    category: 'Western',
    intervals: [0, 2, 4, 5, 7, 9, 10],
    isMinorLike: false,
    emphasisDegrees: [0, 4, 6],
    description: 'Groovy major with flat 7th',
  },
  lydian: {
    id: 'lydian',
    name: 'Lydian',
    category: 'Western',
    intervals: [0, 2, 4, 6, 7, 9, 11],
    isMinorLike: false,
    emphasisDegrees: [0, 3, 4],
    description: 'Dreamy, expansive raised 4th',
  },
  minorPentatonic: {
    id: 'minorPentatonic',
    name: 'Minor Pentatonic',
    category: 'Western',
    intervals: [0, 3, 5, 7, 10],
    isMinorLike: true,
    emphasisDegrees: [0, 2, 3],
    description: 'Hook-ready 5-note minor scale',
  },
  majorPentatonic: {
    id: 'majorPentatonic',
    name: 'Major Pentatonic',
    category: 'Western',
    intervals: [0, 2, 4, 7, 9],
    isMinorLike: false,
    emphasisDegrees: [0, 2, 3],
    description: 'Open, melodic 5-note major scale',
  },
  ragaYaman: {
    id: 'ragaYaman',
    name: 'Raga Yaman (Kalyan)',
    category: 'Indian Raga',
    intervals: [0, 2, 4, 6, 7, 9, 11],
    isMinorLike: false,
    emphasisDegrees: [2, 6, 4], // Ga (Vadi), Ni (Samvadi), Pa
    description: 'Evening raga with luminous Teevra Ma (#4)',
  },
  ragaBhairav: {
    id: 'ragaBhairav',
    name: 'Raga Bhairav',
    category: 'Indian Raga',
    intervals: [0, 1, 4, 5, 7, 8, 11],
    isMinorLike: false,
    emphasisDegrees: [5, 1, 0], // Komal Dha (Vadi), Komal Re (Samvadi)
    description: 'Majestic dawn raga (Double Harmonic Major)',
  },
  ragaBhairavi: {
    id: 'ragaBhairavi',
    name: 'Raga Bhairavi',
    category: 'Indian Raga',
    intervals: [0, 1, 3, 5, 7, 8, 10],
    isMinorLike: true,
    emphasisDegrees: [3, 0, 4], // Ma (Vadi), Sa (Samvadi)
    description: 'Deep, devotional all-komal raga',
  },
  ragaKafi: {
    id: 'ragaKafi',
    name: 'Raga Kafi',
    category: 'Indian Raga',
    intervals: [0, 2, 3, 5, 7, 9, 10],
    isMinorLike: true,
    emphasisDegrees: [4, 0, 2], // Pa (Vadi), Sa (Samvadi)
    description: 'Groovy folk-fusion raga (Dorian feel)',
  },
  ragaKhamaj: {
    id: 'ragaKhamaj',
    name: 'Raga Khamaj',
    category: 'Indian Raga',
    intervals: [0, 2, 4, 5, 7, 9, 10],
    isMinorLike: false,
    emphasisDegrees: [2, 6, 4], // Ga (Vadi), Ni (Samvadi)
    description: 'Playful semi-classical fusion raga',
  },
  ragaBhoopali: {
    id: 'ragaBhoopali',
    name: 'Raga Bhoopali',
    category: 'Indian Raga',
    intervals: [0, 2, 4, 7, 9],
    isMinorLike: false,
    emphasisDegrees: [2, 4, 0], // Ga (Vadi), Dha (Samvadi)
    description: 'Serene pentatonic raga (Sa Re Ga Pa Dha)',
  },
  ragaMalkauns: {
    id: 'ragaMalkauns',
    name: 'Raga Malkauns',
    category: 'Indian Raga',
    intervals: [0, 3, 5, 8, 10],
    isMinorLike: true,
    emphasisDegrees: [2, 0, 3], // Ma (Vadi), Sa (Samvadi)
    description: 'Hypnotic late-night pentatonic raga (no Re, no Pa)',
  },
  ragaCharukeshi: {
    id: 'ragaCharukeshi',
    name: 'Raga Charukeshi',
    category: 'Indian Raga',
    intervals: [0, 2, 4, 5, 7, 8, 10],
    isMinorLike: false,
    emphasisDegrees: [4, 0, 2],
    description: 'Bittersweet major lower / minor upper tetrachord',
  },
};

export const SCALE_LIST: ScaleDefinition[] = Object.values(SCALES);

/** Converts MIDI note number (0..127) to human-readable name e.g. 60 -> "C4" */
export function midiToNoteName(midi: number): string {
  const pitchClass = ((midi % 12) + 12) % 12;
  const octave = Math.floor(midi / 12) - 1;
  return `${NOTE_NAMES[pitchClass]}${octave}`;
}

/** Clamps a MIDI note to valid range */
export function clampMidi(note: number, min = 24, max = 108): number {
  let n = Math.round(note);
  while (n < min) n += 12;
  while (n > max) n -= 12;
  return Math.max(0, Math.min(127, n));
}

/** Returns all MIDI pitches belonging to the scale within [minMidi, maxMidi] */
export function getScalePitches(
  rootKey: number,
  scaleId: ScaleId,
  minMidi: number,
  maxMidi: number
): number[] {
  const intervals = SCALES[scaleId].intervals;
  const pitchClasses = new Set(intervals.map((i) => (rootKey + i) % 12));
  const result: number[] = [];
  for (let m = minMidi; m <= maxMidi; m++) {
    if (pitchClasses.has(m % 12)) {
      result.push(m);
    }
  }
  return result;
}

/** Gets MIDI pitch for a given scale degree and base octave (octave 4 => middle C = 60) */
export function degreeToMidi(
  rootKey: number,
  scaleId: ScaleId,
  degree: number,
  baseOctave: number
): number {
  const intervals = SCALES[scaleId].intervals;
  const len = intervals.length;
  const octaveOffset = Math.floor(degree / len);
  const wrappedDegree = ((degree % len) + len) % len;
  return (baseOctave + 1 + octaveOffset) * 12 + rootKey + intervals[wrappedDegree];
}

/** Builds a diatonic/modal chord from a scale degree (supports 5-note pentatonic scales gracefully) */
export function buildChordFromDegree(
  rootKey: number,
  scaleId: ScaleId,
  degree: number,
  extensions: 'triad' | 'seventh' | 'ninth' | 'power' | 'drone'
): { rootPitchClass: number; tones: number[]; symbol: string; roman: string } {
  const scale = SCALES[scaleId];
  const intervals = scale.intervals;
  const len = intervals.length;
  const normDeg = ((degree % len) + len) % len;

  const rootSemi = intervals[normDeg];
  const rootPitchClass = (rootKey + rootSemi) % 12;
  const rootName = NOTE_NAMES[rootPitchClass];

  if (extensions === 'drone') {
    const fifthPc = (rootPitchClass + 7) % 12;
    const tones = scale.intervals.includes(7)
      ? [rootPitchClass, fifthPc]
      : [rootPitchClass, (rootPitchClass + 5) % 12]; // Malkauns uses Ma (5) instead of Pa (7)
    const suffix = scale.intervals.includes(7) ? '5 (Sa-Pa)' : '4 (Sa-Ma)';
    return {
      rootPitchClass,
      tones,
      symbol: `${rootName}${suffix}`,
      roman: 'Sa',
    };
  }

  if (extensions === 'power') {
    const fifthPc = (rootPitchClass + 7) % 12;
    return {
      rootPitchClass,
      tones: [rootPitchClass, fifthPc],
      symbol: `${rootName}5`,
      roman: romanNumeral(normDeg, false),
    };
  }

  // For 5-note pentatonic/raga scales, build open sus/triad/7th voicings from available notes
  if (len < 7) {
    const t1 = (rootKey + intervals[normDeg]) % 12;
    const t2 = (rootKey + intervals[(normDeg + 1) % len]) % 12;
    const t3 = (rootKey + intervals[(normDeg + 2) % len]) % 12;
    const t4 = (rootKey + intervals[(normDeg + 3) % len]) % 12;
    const tones = extensions === 'triad' ? [t1, t3, t4] : [t1, t2, t3, t4];
    const thirdInterval = (t3 - t1 + 12) % 12;
    const isMinor = thirdInterval === 3;
    return {
      rootPitchClass,
      tones: Array.from(new Set(tones)),
      symbol: `${rootName}${isMinor ? 'm' : ''}${extensions === 'triad' ? '' : 'add'}`,
      roman: romanNumeral(normDeg, isMinor),
    };
  }

  // 7-note scale tertian stacking
  const dRoot = intervals[normDeg];
  const dThird = intervals[(normDeg + 2) % 7] + (normDeg + 2 >= 7 ? 12 : 0);
  const dFifth = intervals[(normDeg + 4) % 7] + (normDeg + 4 >= 7 ? 12 : 0);
  const dSeventh = intervals[(normDeg + 6) % 7] + (normDeg + 6 >= 7 ? 12 : 0);
  const dNinth = intervals[(normDeg + 1) % 7] + (normDeg + 1 >= 7 ? 12 : 0) + 12;

  const thirdInt = dThird - dRoot;
  const fifthInt = dFifth - dRoot;
  const seventhInt = dSeventh - dRoot;

  const tones = [
    (rootKey + dRoot) % 12,
    (rootKey + dThird) % 12,
    (rootKey + dFifth) % 12,
  ];
  if (extensions === 'seventh' || extensions === 'ninth') {
    tones.push((rootKey + dSeventh) % 12);
  }
  if (extensions === 'ninth') {
    tones.push((rootKey + dNinth) % 12);
  }

  const isMinor = thirdInt === 3;
  const isDim = thirdInt === 3 && fifthInt === 6;
  const isAug = thirdInt === 4 && fifthInt === 8;

  let quality = '';
  if (isDim) quality = 'dim';
  else if (isAug) quality = 'aug';
  else if (isMinor) quality = 'm';

  if (extensions === 'seventh') {
    if (isDim) quality = seventhInt === 9 ? 'dim7' : 'm7b5';
    else if (isMinor) quality = seventhInt === 11 ? 'm(maj7)' : 'm7';
    else quality = seventhInt === 11 ? 'maj7' : '7';
  } else if (extensions === 'ninth') {
    if (isDim) quality = 'm7b5';
    else if (isMinor) quality = 'm9';
    else quality = seventhInt === 11 ? 'maj9' : '9';
  }

  return {
    rootPitchClass,
    tones: Array.from(new Set(tones)),
    symbol: `${rootName}${quality}`,
    roman: romanNumeral(normDeg, isMinor || isDim) + (isDim ? '°' : ''),
  };
}

function romanNumeral(degree: number, lower: boolean): string {
  const romans = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];
  const base = romans[degree % romans.length];
  return lower ? base.toLowerCase() : base;
}

/**
 * Generates an evolving chord progression for 4, 8, or 16 bars.
 * At higher spice levels, adds B-section harmonic contrast on bars 5-8 / 9-16
 * and split-bar turnarounds (two chords in the turnaround bar) so loops pull back into Bar 1.
 */
export function generateChordProgression(
  rootKey: number,
  scaleId: ScaleId,
  bars: 4 | 8 | 16,
  progressions: readonly (readonly number[])[],
  extensions: 'triad' | 'seventh' | 'ninth' | 'power' | 'drone',
  rng: SeededRandom,
  spice = 65
): ChordEvent[] {
  const basePattern = rng.pick(progressions);
  const altPattern = progressions.length > 1 ? rng.pick(progressions) : basePattern;
  const spiceRatio = Math.max(0, Math.min(100, spice)) / 100;
  const scaleLen = SCALES[scaleId].intervals.length;
  const events: ChordEvent[] = [];

  for (let bar = 0; bar < bars; bar++) {
    // Use contrasting B-section progression on the second half of 8/16-bar loops when spice > 35
    const inBSection = bars >= 8 && bar >= bars / 2 && spiceRatio > 0.35;
    const activePattern = inBSection ? altPattern : basePattern;
    let degree = activePattern[bar % activePattern.length];

    const isPhraseEnd = (bar + 1) % 4 === 0;
    const isLoopEnd = bar === bars - 1;

    // Split-bar turnaround (two 8-step chords in the final bar of a phrase) for real forward pull!
    const doSplitTurnaround =
      extensions !== 'drone' &&
      ((isLoopEnd && spiceRatio >= 0.35 && rng.chance(0.45 + spiceRatio * 0.45)) ||
        (isPhraseEnd && bars >= 8 && spiceRatio >= 0.6 && rng.chance(0.45)));

    if (doSplitTurnaround) {
      const firstDeg = degree;
      const turnaroundDeg =
        scaleLen >= 7
          ? firstDeg === 4
            ? 6
            : 4 // Dominant V or VII pull back to I
          : (firstDeg + 2) % scaleLen;

      // Enrich turnaround chord extension slightly if spice is high
      const turnaroundExt =
        extensions === 'triad' && spiceRatio > 0.65 && scaleLen >= 7 ? 'seventh' : extensions;

      const c1 = buildChordFromDegree(rootKey, scaleId, firstDeg, extensions);
      const c2 = buildChordFromDegree(rootKey, scaleId, turnaroundDeg, turnaroundExt);

      events.push({
        bar,
        startStep: bar * 16,
        durationSteps: 8,
        rootPitchClass: c1.rootPitchClass,
        degree: firstDeg,
        roman: c1.roman,
        symbol: c1.symbol,
        tones: c1.tones,
      });
      events.push({
        bar,
        startStep: bar * 16 + 8,
        durationSteps: 8,
        rootPitchClass: c2.rootPitchClass,
        degree: turnaroundDeg,
        roman: c2.roman,
        symbol: c2.symbol,
        tones: c2.tones,
      });
      continue;
    }

    // Subtle passing substitution on Bar 4/8/16
    if (isLoopEnd && extensions !== 'drone' && spiceRatio > 0.25 && rng.chance(0.55)) {
      degree = scaleLen >= 7 ? 4 : Math.min(3, scaleLen - 1);
    }

    // Add lush 7th/9th color on accented phrase bars at high spice
    const barExt =
      extensions === 'triad' && spiceRatio > 0.7 && bar % 2 === 1 && scaleLen >= 7
        ? 'seventh'
        : extensions;

    const built = buildChordFromDegree(rootKey, scaleId, degree, barExt);
    events.push({
      bar,
      startStep: bar * 16,
      durationSteps: 16,
      rootPitchClass: built.rootPitchClass,
      degree,
      roman: built.roman,
      symbol: built.symbol,
      tones: built.tones,
    });
  }

  return events;
}

/**
 * Computes MIDI key signature sharps/flats (-7..+7) for SMF Meta Event 0xFF 0x59
 */
export function getMidiKeySignature(rootKey: number, scaleId: ScaleId): { sf: number; mi: number } {
  const isMinor = SCALES[scaleId].isMinorLike;
  // Circle of fifths map for Major keys (C=0, G=1, D=2, A=3, E=4, B=5, F#=6, Db=-5, Ab=-4, Eb=-3, Bb=-2, F=-1)
  const majorSf = [0, -5, 2, -3, 4, -1, 6, 1, -4, 3, -2, 5];
  // Relative major for minor keys is +3 semitones
  const effectiveMajorRoot = isMinor ? (rootKey + 3) % 12 : rootKey;
  return {
    sf: majorSf[effectiveMajorRoot],
    mi: isMinor ? 1 : 0,
  };
}
