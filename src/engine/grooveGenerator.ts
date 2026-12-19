import {
  type ChordEvent,
  type GeneratedGroove,
  type GenreId,
  type InstrumentRole,
  type ProjectConfig,
  type TrackData,
} from '../types/music';
import { GENRES, TRACK_COLORS, TRACK_ORDER, TRACK_SHORT_NAMES } from './genres';
import { SeededRandom, createRandomSeed } from './prng';
import { generateChordProgression } from './scales';
import { generateDrums } from './generators/drums';
import { generatePercussion } from './generators/percussion';
import { generateBass } from './generators/bass';
import { generateChords } from './generators/chords';
import { generateMelody } from './generators/melody';
import { generateArp } from './generators/arp';
import { generatePad } from './generators/pad';

export function createDefaultConfig(genreId: GenreId = 'indian', seed = createRandomSeed()): ProjectConfig {
  const tpl = GENRES[genreId];
  return {
    genre: genreId,
    subStyle: tpl.defaultSubStyle,
    bpm: tpl.defaultBpm,
    rootKey: tpl.defaultRootKey,
    scale: tpl.defaultScale,
    bars: 4,
    swing: tpl.defaultSwing,
    humanize: tpl.defaultHumanize,
    spice: tpl.defaultSpice,
    masterSeed: seed,
  };
}

function getMidiChannelForRole(role: InstrumentRole): number {
  switch (role) {
    case 'drums':
    case 'percussion':
      return 9; // GM Channel 10 (0-indexed = 9)
    case 'bass':
      return 0;
    case 'chords':
      return 1;
    case 'melody':
      return 2;
    case 'arp':
      return 3;
    case 'pad':
      return 4;
  }
}

function defaultVolumeForRole(role: InstrumentRole): number {
  switch (role) {
    case 'drums':
      return 0.88;
    case 'percussion':
      return 0.78;
    case 'bass':
      return 0.86;
    case 'chords':
      return 0.72;
    case 'melody':
      return 0.8;
    case 'arp':
      return 0.68;
    case 'pad':
      return 0.62;
  }
}

function defaultComplexityForRole(role: InstrumentRole): number {
  switch (role) {
    case 'drums':
      return 62;
    case 'percussion':
      return 58;
    case 'bass':
      return 55;
    case 'chords':
      return 55;
    case 'melody':
      return 60;
    case 'arp':
      return 58;
    case 'pad':
      return 50;
  }
}

export function createInitialTracks(genreId: GenreId, masterSeed: number): TrackData[] {
  const tpl = GENRES[genreId];
  const rng = new SeededRandom(masterSeed + 991);

  return TRACK_ORDER.map((role) => ({
    id: role,
    name: tpl.trackLabels[role] ?? role,
    shortName: TRACK_SHORT_NAMES[role],
    enabled: tpl.defaultEnabledTracks.includes(role),
    muted: false,
    solo: false,
    locked: false,
    volume: defaultVolumeForRole(role),
    complexity: defaultComplexityForRole(role),
    octaveShift: 0,
    gmProgram: tpl.defaultGmPrograms[role],
    midiChannel: getMidiChannelForRole(role),
    color: TRACK_COLORS[role],
    seed: rng.int(1, 1_999_999_999),
    notes: [],
  }));
}

/**
 * Generates notes for a single track using its own seed & parameters,
 * staying locked to the shared harmonic chord progression and kick steps.
 */
export function generateNotesForTrack(
  track: TrackData,
  config: ProjectConfig,
  chords: ChordEvent[],
  kickSteps: number[]
): { notes: TrackData['notes']; kickSteps?: number[] } {
  switch (track.id) {
    case 'drums': {
      const res = generateDrums(config, track.complexity, track.seed);
      return { notes: res.notes, kickSteps: res.kickSteps };
    }
    case 'percussion':
      return { notes: generatePercussion(config, track.complexity, track.seed) };
    case 'bass':
      return {
        notes: generateBass(config, chords, kickSteps, track.complexity, track.octaveShift, track.seed),
      };
    case 'chords':
      return {
        notes: generateChords(config, chords, track.complexity, track.octaveShift, track.seed),
      };
    case 'melody':
      return {
        notes: generateMelody(config, chords, track.complexity, track.octaveShift, track.seed),
      };
    case 'arp':
      return {
        notes: generateArp(config, chords, track.complexity, track.octaveShift, track.seed),
      };
    case 'pad':
      return {
        notes: generatePad(config, chords, track.complexity, track.octaveShift, track.seed),
      };
  }
}

/**
 * Generates (or regenerates) a full multi-track groove.
 * Preserves locked tracks' notes & settings if existingTracks are supplied!
 */
export function generateGroove(
  config: ProjectConfig,
  existingTracks?: TrackData[],
  existingChords?: ChordEvent[],
  rerollChords = true
): GeneratedGroove {
  const tpl = GENRES[config.genre];
  const chordRng = new SeededRandom(config.masterSeed);

  const existingCoversBars =
    existingChords &&
    existingChords.length > 0 &&
    existingChords[existingChords.length - 1].bar === config.bars - 1;

  const chords =
    !rerollChords && existingCoversBars
      ? existingChords
      : generateChordProgression(
          config.rootKey,
          config.scale,
          config.bars,
          tpl.progressions,
          tpl.chordExtensions,
          chordRng,
          config.spice
        );

  const baseTracks = existingTracks ?? createInitialTracks(config.genre, config.masterSeed);

  // Always compute drums first so bass knows kick positions
  const drumTrack = baseTracks.find((t) => t.id === 'drums')!;
  let kickSteps: number[] = [];

  if (drumTrack.locked && existingTracks && drumTrack.notes.length > 0) {
    kickSteps = drumTrack.notes.filter((n) => n.pitch === 36).map((n) => Math.round(n.startStep));
  } else {
    const drumRes = generateDrums(config, drumTrack.complexity, drumTrack.seed);
    kickSteps = drumRes.kickSteps;
  }

  const tracks: TrackData[] = baseTracks.map((track) => {
    if (track.locked && existingTracks && track.notes.length > 0) {
      return track;
    }
    const generated = generateNotesForTrack(track, config, chords, kickSteps);
    return {
      ...track,
      notes: generated.notes,
    };
  });

  return { config, chords, tracks };
}

/**
 * Regenerates a single track with a fresh seed while keeping all other tracks
 * and the shared chord progression untouched.
 */
export function regenerateSingleTrack(
  groove: GeneratedGroove,
  trackId: InstrumentRole,
  newSeed = createRandomSeed()
): GeneratedGroove {
  const drumTrack = groove.tracks.find((t) => t.id === 'drums');
  const kickSteps =
    drumTrack?.notes.filter((n) => n.pitch === 36).map((n) => Math.round(n.startStep)) ?? [0, 4, 8, 12];

  const tracks = groove.tracks.map((track) => {
    if (track.id !== trackId) return track;
    const updated: TrackData = { ...track, seed: newSeed };
    const res = generateNotesForTrack(updated, groove.config, groove.chords, kickSteps);
    return { ...updated, notes: res.notes };
  });

  return {
    ...groove,
    tracks,
  };
}
