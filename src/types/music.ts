export type GenreId = 'edm' | 'hiphop' | 'pop' | 'rock' | 'indian';

export type ScaleId =
  | 'major'
  | 'minor'
  | 'harmonicMinor'
  | 'dorian'
  | 'phrygian'
  | 'mixolydian'
  | 'lydian'
  | 'minorPentatonic'
  | 'majorPentatonic'
  | 'ragaYaman'
  | 'ragaBhairav'
  | 'ragaBhairavi'
  | 'ragaKafi'
  | 'ragaKhamaj'
  | 'ragaBhoopali'
  | 'ragaMalkauns'
  | 'ragaCharukeshi';

export type InstrumentRole =
  | 'drums'
  | 'percussion'
  | 'bass'
  | 'chords'
  | 'melody'
  | 'arp'
  | 'pad';

export interface MidiNote {
  id: string;
  /** Standard MIDI pitch 0..127 */
  pitch: number;
  /** Position in 16th-note steps (0 = bar 1 beat 1; fractional values represent swing/humanize/triplets) */
  startStep: number;
  /** Duration in 16th-note steps */
  durationSteps: number;
  /** Velocity 1..127 */
  velocity: number;
}

export interface ChordEvent {
  bar: number;
  startStep: number;
  durationSteps: number;
  /** Pitch class 0..11 */
  rootPitchClass: number;
  /** Scale degree index (0-based) */
  degree: number;
  roman: string;
  symbol: string;
  /** Pitch classes 0..11 in the chord */
  tones: number[];
}

export interface GmPatchOption {
  program: number;
  label: string;
}

export interface TrackData {
  id: InstrumentRole;
  name: string;
  shortName: string;
  enabled: boolean;
  muted: boolean;
  solo: boolean;
  locked: boolean;
  /** 0..1 preview gain */
  volume: number;
  /** 1..100 density and rhythmic intricacy */
  complexity: number;
  /** -2..2 octave offset for pitched tracks */
  octaveShift: number;
  /** General MIDI Program number 0..127 */
  gmProgram: number;
  /** 0-indexed MIDI channel (9 = GM Channel 10 Percussion) */
  midiChannel: number;
  /** Studio lane accent hex */
  color: string;
  /** Per-track seed so regenerating one track leaves others untouched */
  seed: number;
  notes: MidiNote[];
}

export interface ProjectConfig {
  genre: GenreId;
  subStyle: string;
  bpm: number;
  /** 0 = C, 1 = C#, ..., 11 = B */
  rootKey: number;
  scale: ScaleId;
  bars: 4 | 8 | 16;
  /** 0..65 percent */
  swing: number;
  /** 0..100 percent */
  humanize: number;
  /** 0..100 percent — controls fills, turnarounds, syncopations, passing tones & phrasing arcs */
  spice: number;
  masterSeed: number;
}

export interface GeneratedGroove {
  config: ProjectConfig;
  chords: ChordEvent[];
  tracks: TrackData[];
}

/** Standard General MIDI Drum Map (Channel 10) for Logic Pro Drum Machine Designer / Drummer compatibility */
export const GM_DRUMS = {
  KICK: 36,
  RIMSHOT: 37,
  SNARE: 38,
  CLAP: 39,
  ELECTRIC_SNARE: 40,
  LOW_TOM: 45,
  CLOSED_HAT: 42,
  MID_TOM: 47,
  PEDAL_HAT: 44,
  OPEN_HAT: 46,
  HIGH_TOM: 50,
  CRASH: 49,
  RIDE: 51,
  TAMBOURINE: 54,
  HIGH_BONGO: 60, // Tabla Na / Tun high accent
  LOW_BONGO: 61, // Tabla Ge / Bass bayan
  MUTE_HIGH_CONGA: 62, // Tabla Tin / damped stroke
  OPEN_HIGH_CONGA: 63, // Tabla Ta / open resonant stroke
  LOW_CONGA: 64, // Dholak / Bayan deep hit
  SHAKER: 70, // Maracas / Shaker
  WOODBLOCK_HI: 76,
  WOODBLOCK_LO: 77,
} as const;

export const GM_DRUM_LABELS: Record<number, string> = {
  [GM_DRUMS.KICK]: 'Kick (C1)',
  [GM_DRUMS.RIMSHOT]: 'Rimshot (C#1)',
  [GM_DRUMS.SNARE]: 'Snare (D1)',
  [GM_DRUMS.CLAP]: 'Clap (D#1)',
  [GM_DRUMS.CLOSED_HAT]: 'Closed Hat (F#1)',
  [GM_DRUMS.PEDAL_HAT]: 'Pedal Hat (G#1)',
  [GM_DRUMS.LOW_TOM]: 'Low Tom (A1)',
  [GM_DRUMS.OPEN_HAT]: 'Open Hat (A#1)',
  [GM_DRUMS.MID_TOM]: 'Mid Tom (B1)',
  [GM_DRUMS.CRASH]: 'Crash (C#2)',
  [GM_DRUMS.HIGH_TOM]: 'High Tom (D2)',
  [GM_DRUMS.RIDE]: 'Ride (D#2)',
  [GM_DRUMS.TAMBOURINE]: 'Tambourine (F#2)',
  [GM_DRUMS.HIGH_BONGO]: 'Tabla Na (C3)',
  [GM_DRUMS.LOW_BONGO]: 'Tabla Ge (C#3)',
  [GM_DRUMS.MUTE_HIGH_CONGA]: 'Tabla Tin (D3)',
  [GM_DRUMS.OPEN_HIGH_CONGA]: 'Tabla Ta (D#3)',
  [GM_DRUMS.LOW_CONGA]: 'Bayan Low (E3)',
  [GM_DRUMS.SHAKER]: 'Shaker (A#3)',
  [GM_DRUMS.WOODBLOCK_HI]: 'Hi Block (E4)',
  [GM_DRUMS.WOODBLOCK_LO]: 'Lo Block (F4)',
};
