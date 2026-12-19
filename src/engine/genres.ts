import type { GenreId, GmPatchOption, InstrumentRole, ScaleId } from '../types/music';

export interface GenreTemplate {
  id: GenreId;
  name: string;
  tagline: string;
  subStyles: string[];
  defaultSubStyle: string;
  bpmRange: [number, number];
  defaultBpm: number;
  defaultRootKey: number;
  defaultScale: ScaleId;
  recommendedScales: ScaleId[];
  defaultSwing: number;
  defaultHumanize: number;
  defaultSpice: number;
  chordExtensions: 'triad' | 'seventh' | 'ninth' | 'power' | 'drone';
  /** 4-bar scale degree templates (0-based) */
  progressions: number[][];
  defaultEnabledTracks: InstrumentRole[];
  trackLabels: Partial<Record<InstrumentRole, string>>;
  defaultGmPrograms: Record<InstrumentRole, number>;
}

export const GM_PATCHES_BY_ROLE: Record<InstrumentRole, GmPatchOption[]> = {
  drums: [{ program: 0, label: 'Standard Drum Kit (Ch 10)' }],
  percussion: [{ program: 0, label: 'GM Percussion / Tabla Map (Ch 10)' }],
  bass: [
    { program: 38, label: 'Synth Bass 1 (Sub / 808)' },
    { program: 39, label: 'Synth Bass 2 (Acid / Reese)' },
    { program: 33, label: 'Electric Bass (Finger)' },
    { program: 34, label: 'Electric Bass (Pick)' },
    { program: 32, label: 'Acoustic Upright Bass' },
  ],
  chords: [
    { program: 0, label: 'Acoustic Grand Piano' },
    { program: 4, label: 'Electric Piano 1 (Rhodes)' },
    { program: 5, label: 'Electric Piano 2 (FM)' },
    { program: 24, label: 'Acoustic Guitar (Nylon)' },
    { program: 27, label: 'Electric Guitar (Jazz Clean)' },
    { program: 29, label: 'Overdriven Guitar' },
    { program: 81, label: 'Sawtooth Synth Chords' },
    { program: 18, label: 'Rock Organ' },
  ],
  melody: [
    { program: 80, label: 'Square Lead Synth' },
    { program: 81, label: 'Saw Lead Synth' },
    { program: 104, label: 'Sitar' },
    { program: 73, label: 'Bansuri / Concert Flute' },
    { program: 11, label: 'Vibraphone / Bell Lead' },
    { program: 25, label: 'Steel Acoustic Guitar' },
    { program: 40, label: 'Solo Violin' },
  ],
  arp: [
    { program: 80, label: 'Synth Pluck / Arp' },
    { program: 46, label: 'Orchestral Harp' },
    { program: 107, label: 'Koto / Plucked String' },
    { program: 105, label: 'Banjo / Folk Pluck' },
    { program: 6, label: 'Harpsichord / Bright Keys' },
    { program: 26, label: 'Clean Electric Pluck' },
  ],
  pad: [
    { program: 89, label: 'Warm Analog Pad' },
    { program: 48, label: 'String Ensemble 1' },
    { program: 91, label: 'Choir / Space Pad' },
    { program: 95, label: 'Sweep Pad' },
    { program: 104, label: 'Tanpura / Sitar Drone' },
    { program: 50, label: 'Synth Strings' },
  ],
};

export const GENRES: Record<GenreId, GenreTemplate> = {
  edm: {
    id: 'edm',
    name: 'EDM / House / Techno',
    tagline: 'Four-on-the-floor drive, rolling bass, euphoric stabs & arps',
    subStyles: ['House', 'Melodic Techno', 'Future Bass'],
    defaultSubStyle: 'House',
    bpmRange: [118, 140],
    defaultBpm: 126,
    defaultRootKey: 9, // A
    defaultScale: 'minor',
    recommendedScales: ['minor', 'dorian', 'phrygian', 'harmonicMinor', 'major'],
    defaultSwing: 12,
    defaultHumanize: 18,
    defaultSpice: 68,
    chordExtensions: 'seventh',
    progressions: [
      [0, 5, 2, 6], // i - VI - III - VII
      [0, 5, 3, 4], // i - VI - iv - v
      [5, 6, 0, 2], // VI - VII - i - III
      [0, 2, 5, 6], // i - III - VI - VII
      [3, 5, 0, 6], // iv - VI - i - VII
    ],
    defaultEnabledTracks: ['drums', 'bass', 'chords', 'arp', 'melody'],
    trackLabels: {
      drums: 'House Drums',
      percussion: 'Tops & Shakers',
      bass: 'Synth Bass',
      chords: 'Chord Stabs',
      melody: 'Synth Lead',
      arp: '16th Arp',
      pad: 'Warm Pad',
    },
    defaultGmPrograms: {
      drums: 0,
      percussion: 0,
      bass: 38,
      chords: 81,
      melody: 81,
      arp: 80,
      pad: 89,
    },
  },
  hiphop: {
    id: 'hiphop',
    name: 'Hip-Hop / Trap / Lo-Fi',
    tagline: 'Half-time knock, 808 glides, hi-hat rolls & dusty 9th keys',
    subStyles: ['Trap', 'Lo-Fi Boom Bap', 'Chill Hop'],
    defaultSubStyle: 'Trap',
    bpmRange: [72, 148],
    defaultBpm: 136,
    defaultRootKey: 2, // D
    defaultScale: 'minor',
    recommendedScales: ['minor', 'dorian', 'harmonicMinor', 'phrygian', 'minorPentatonic'],
    defaultSwing: 24,
    defaultHumanize: 42,
    defaultSpice: 70,
    chordExtensions: 'ninth',
    progressions: [
      [0, 5, 3, 4], // i - VI - iv - v
      [0, 2, 5, 6], // i - III - VI - VII
      [1, 4, 0, 5], // ii - v - i - VI (lo-fi jazz)
      [0, 3, 5, 4], // i - iv - VI - v
      [5, 4, 0, 3], // VI - v - i - iv
    ],
    defaultEnabledTracks: ['drums', 'bass', 'chords', 'melody'],
    trackLabels: {
      drums: 'Trap / Boom-Bap',
      percussion: 'Rim & Shakers',
      bass: '808 Sub Bass',
      chords: 'Rhodes Keys',
      melody: 'Bell / Hook',
      arp: 'Pluck Arp',
      pad: 'Tape Pad',
    },
    defaultGmPrograms: {
      drums: 0,
      percussion: 0,
      bass: 38,
      chords: 4,
      melody: 11,
      arp: 46,
      pad: 89,
    },
  },
  pop: {
    id: 'pop',
    name: 'Pop / R&B',
    tagline: 'Hook-ready chords, pocket grooves & vocal-style lead motifs',
    subStyles: ['Modern Pop', 'Neo-Soul R&B', 'Synth Pop'],
    defaultSubStyle: 'Modern Pop',
    bpmRange: [88, 126],
    defaultBpm: 108,
    defaultRootKey: 0, // C
    defaultScale: 'major',
    recommendedScales: ['major', 'minor', 'dorian', 'mixolydian', 'majorPentatonic'],
    defaultSwing: 16,
    defaultHumanize: 30,
    defaultSpice: 65,
    chordExtensions: 'seventh',
    progressions: [
      [0, 4, 5, 3], // I - V - vi - IV
      [5, 3, 0, 4], // vi - IV - I - V
      [1, 4, 0, 5], // ii7 - V7 - Imaj7 - vi7
      [3, 4, 2, 5], // IV - V - iii - vi
      [0, 2, 3, 4], // I - iii - IV - V
    ],
    defaultEnabledTracks: ['drums', 'bass', 'chords', 'melody', 'pad'],
    trackLabels: {
      drums: 'Pop Drums',
      percussion: 'Tambourine',
      bass: 'Groove Bass',
      chords: 'Electric Piano',
      melody: 'Vocal Lead',
      arp: 'Pluck Rhythm',
      pad: 'Warm Pad',
    },
    defaultGmPrograms: {
      drums: 0,
      percussion: 0,
      bass: 33,
      chords: 4,
      melody: 80,
      arp: 26,
      pad: 89,
    },
  },
  rock: {
    id: 'rock',
    name: 'Rock / Indie / Cinematic',
    tagline: 'Driving rhythms, acoustic kit fills, guitars & orchestral beds',
    subStyles: ['Indie Rock', 'Cinematic Score', 'Alt Rock'],
    defaultSubStyle: 'Indie Rock',
    bpmRange: [82, 144],
    defaultBpm: 116,
    defaultRootKey: 4, // E
    defaultScale: 'minor',
    recommendedScales: ['minor', 'major', 'dorian', 'lydian', 'mixolydian'],
    defaultSwing: 6,
    defaultHumanize: 38,
    defaultSpice: 68,
    chordExtensions: 'triad',
    progressions: [
      [0, 5, 2, 6], // i - VI - III - VII
      [0, 3, 5, 4], // i - iv - VI - v
      [0, 6, 3, 4], // i - VII - iv - v
      [0, 2, 3, 5], // i - III - iv - VI
      [5, 6, 3, 4], // VI - VII - iv - v
    ],
    defaultEnabledTracks: ['drums', 'bass', 'chords', 'melody', 'pad'],
    trackLabels: {
      drums: 'Acoustic Kit',
      percussion: 'Toms & Perc',
      bass: 'Picked Bass',
      chords: 'Guitar / Piano',
      melody: 'Lead / Violin',
      arp: 'Ostinato Pluck',
      pad: 'String Ensemble',
    },
    defaultGmPrograms: {
      drums: 0,
      percussion: 0,
      bass: 34,
      chords: 0,
      melody: 40,
      arp: 46,
      pad: 48,
    },
  },
  indian: {
    id: 'indian',
    name: 'Indian Fusion',
    tagline: 'Raga scales, Tabla-inspired grooves, Tanpura drone & Sitar hooks',
    subStyles: ['Electronic Raga', 'Lo-Fi Tabla Groove', 'Cinematic Sitar'],
    defaultSubStyle: 'Electronic Raga',
    bpmRange: [84, 130],
    defaultBpm: 102,
    defaultRootKey: 2, // D (popular Sa for Sitar/Bansuri)
    defaultScale: 'ragaYaman',
    recommendedScales: [
      'ragaYaman',
      'ragaBhairav',
      'ragaKafi',
      'ragaBhairavi',
      'ragaKhamaj',
      'ragaBhoopali',
      'ragaMalkauns',
      'ragaCharukeshi',
    ],
    defaultSwing: 14,
    defaultHumanize: 45,
    defaultSpice: 74,
    chordExtensions: 'triad',
    progressions: [
      [0, 2, 4, 5], // Sa -> Ga -> Pa -> Dha
      [0, 5, 4, 1], // Sa -> Dha -> Pa -> Re
      [0, 1, 4, 0], // Sa -> Re -> Pa -> Sa
      [0, 4, 5, 2], // Sa -> Pa -> Dha -> Ga
    ],
    defaultEnabledTracks: ['drums', 'percussion', 'bass', 'melody', 'pad'],
    trackLabels: {
      drums: 'Fusion Kit',
      percussion: 'Tabla / Dholak',
      bass: 'Sub Bass',
      chords: 'Harmonium Keys',
      melody: 'Sitar / Bansuri',
      arp: 'Santoor Arp',
      pad: 'Tanpura Drone',
    },
    defaultGmPrograms: {
      drums: 0,
      percussion: 0,
      bass: 38,
      chords: 4,
      melody: 104, // GM Sitar
      arp: 107, // GM Koto/Pluck (closest to Santoor)
      pad: 104, // Tanpura / Sitar Drone
    },
  },
};

export const GENRE_LIST: GenreTemplate[] = Object.values(GENRES);

/** Studio track lane palette (high contrast, hardware DAW feel — zero purple clichés) */
export const TRACK_COLORS: Record<InstrumentRole, string> = {
  drums: '#f59e0b', // Studio Amber
  percussion: '#fb7185', // Warm Coral
  bass: '#10b981', // Emerald Sub
  chords: '#38bdf8', // Crisp Sky Blue
  melody: '#f97316', // Signal Orange
  arp: '#2dd4bf', // Cyan Teal
  pad: '#eab308', // Golden Ochre
};

export const TRACK_SHORT_NAMES: Record<InstrumentRole, string> = {
  drums: 'DRM',
  percussion: 'PRC',
  bass: 'BAS',
  chords: 'CHD',
  melody: 'MEL',
  arp: 'ARP',
  pad: 'PAD',
};

export const TRACK_ORDER: InstrumentRole[] = [
  'drums',
  'percussion',
  'bass',
  'chords',
  'melody',
  'arp',
  'pad',
];
