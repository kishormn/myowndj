import type { GeneratedGroove, TrackData } from '../types/music';
import { GENRES } from './genres';
import { getMidiKeySignature, NOTE_NAMES } from './scales';

/** Logic Pro standard tick resolution: 480 ticks per quarter note (120 ticks per 16th step) */
export const MIDI_PPQN = 480;
export const TICKS_PER_STEP = MIDI_PPQN / 4; // 120

interface TimedMidiEvent {
  tick: number;
  /** Sort tie-breaker: 0 = meta/program, 1 = noteOff, 2 = noteOn */
  order: number;
  bytes: number[];
}

/** Encodes a non-negative integer as a MIDI Variable-Length Quantity (VLQ) */
export function encodeVlq(value: number): number[] {
  let v = Math.max(0, Math.floor(value));
  const bytes: number[] = [v & 0x7f];
  while ((v >>= 7) > 0) {
    bytes.unshift((v & 0x7f) | 0x80);
  }
  return bytes;
}

function encodeAscii(str: string): number[] {
  const out: number[] = [];
  for (let i = 0; i < str.length; i++) {
    const code = str.charCodeAt(i);
    out.push(code >= 32 && code <= 126 ? code : 63); // safe printable ASCII
  }
  return out;
}

function uint16BE(val: number): number[] {
  return [(val >> 8) & 0xff, val & 0xff];
}

function uint32BE(val: number): number[] {
  return [(val >>> 24) & 0xff, (val >>> 16) & 0xff, (val >>> 8) & 0xff, val & 0xff];
}

function buildTrackChunk(events: TimedMidiEvent[], endTick: number): number[] {
  const sorted = [...events].sort((a, b) => a.tick - b.tick || a.order - b.order);
  const trackBytes: number[] = [];
  let lastTick = 0;

  for (const ev of sorted) {
    const safeTick = Math.max(lastTick, ev.tick);
    const delta = safeTick - lastTick;
    trackBytes.push(...encodeVlq(delta), ...ev.bytes);
    lastTick = safeTick;
  }

  // Pad End-of-Track meta event to exact loop end tick so Logic Pro imports exact 4/8/16-bar regions
  const finalDelta = Math.max(0, endTick - lastTick);
  trackBytes.push(...encodeVlq(finalDelta), 0xff, 0x2f, 0x00);

  return [
    0x4d, 0x54, 0x72, 0x6b, // "MTrk"
    ...uint32BE(trackBytes.length),
    ...trackBytes,
  ];
}

function buildConductorTrack(groove: GeneratedGroove, labelOverride?: string): number[] {
  const { config } = groove;
  const genreName = GENRES[config.genre].name;
  const keyName = NOTE_NAMES[config.rootKey];
  const title = labelOverride ?? `MyOwnDJ - ${genreName} ${keyName} ${config.bpm}BPM`;
  const titleBytes = encodeAscii(title);

  // Microseconds per quarter note
  const mpqn = Math.round(60_000_000 / Math.max(30, Math.min(300, config.bpm)));
  const { sf, mi } = getMidiKeySignature(config.rootKey, config.scale);
  const loopEndTick = config.bars * 16 * TICKS_PER_STEP;

  const events: TimedMidiEvent[] = [
    // Track Name (0xFF 0x03)
    { tick: 0, order: 0, bytes: [0xff, 0x03, ...encodeVlq(titleBytes.length), ...titleBytes] },
    // Time Signature 4/4 (0xFF 0x58 0x04 nn dd cc bb)
    { tick: 0, order: 0, bytes: [0xff, 0x58, 0x04, 0x04, 0x02, 0x18, 0x08] },
    // Key Signature (0xFF 0x59 0x02 sf mi)
    { tick: 0, order: 0, bytes: [0xff, 0x59, 0x02, sf & 0xff, mi & 0xff] },
    // Tempo (0xFF 0x51 0x03 t2 t1 t0)
    {
      tick: 0,
      order: 0,
      bytes: [0xff, 0x51, 0x03, (mpqn >> 16) & 0xff, (mpqn >> 8) & 0xff, mpqn & 0xff],
    },
  ];

  return buildTrackChunk(events, loopEndTick);
}

function buildInstrumentTrack(track: TrackData, bars: number): number[] {
  const channel = track.midiChannel & 0x0f;
  const nameBytes = encodeAscii(track.name);
  const loopEndTick = bars * 16 * TICKS_PER_STEP;

  const events: TimedMidiEvent[] = [
    // Track Name (Logic Pro uses this as the channel strip / track header name)
    { tick: 0, order: 0, bytes: [0xff, 0x03, ...encodeVlq(nameBytes.length), ...nameBytes] },
    // Instrument Name meta event
    { tick: 0, order: 0, bytes: [0xff, 0x04, ...encodeVlq(nameBytes.length), ...nameBytes] },
  ];

  // Program Change for pitched GM instruments (skip on Channel 10 / index 9 drums)
  if (channel !== 9) {
    events.push({
      tick: 0,
      order: 0,
      bytes: [0xc0 | channel, track.gmProgram & 0x7f],
    });
  }

  // Initial Channel Volume CC7 so tracks arrive with sensible relative headroom
  const ccVol = Math.max(20, Math.min(127, Math.round(track.volume * 112)));
  events.push({
    tick: 0,
    order: 0,
    bytes: [0xb0 | channel, 0x07, ccVol],
  });

  // Note On & Note Off events
  for (const note of track.notes) {
    const pitch = Math.max(0, Math.min(127, Math.round(note.pitch)));
    const velocity = Math.max(1, Math.min(127, Math.round(note.velocity)));
    const startTick = Math.max(0, Math.min(loopEndTick - 12, Math.round(note.startStep * TICKS_PER_STEP)));
    const rawEnd = Math.round((note.startStep + note.durationSteps) * TICKS_PER_STEP);
    const endTick = Math.max(startTick + 12, Math.min(loopEndTick, rawEnd));

    events.push({
      tick: startTick,
      order: 2, // Note On AFTER Note Off at identical tick
      bytes: [0x90 | channel, pitch, velocity],
    });
    events.push({
      tick: endTick,
      order: 1, // Note Off BEFORE Note On at identical tick
      bytes: [0x80 | channel, pitch, 0x00],
    });
  }

  return buildTrackChunk(events, loopEndTick);
}

/**
 * Encodes a multi-track Standard MIDI File (SMF Format 1) ready for Logic Pro,
 * Ableton Live, FL Studio, GarageBand, and Studio One.
 */
export function encodeMultiTrackMidi(groove: GeneratedGroove, tracksOverride?: TrackData[]): Uint8Array {
  const anySolo = groove.tracks.some((t) => t.enabled && t.solo);
  const activeTracks =
    tracksOverride ??
    groove.tracks.filter((t) => {
      if (!t.enabled || t.notes.length === 0) return false;
      if (anySolo) return t.solo;
      return !t.muted;
    });

  const tracksToWrite =
    activeTracks.length > 0
      ? activeTracks
      : groove.tracks.filter((t) => t.enabled && t.notes.length > 0);

  const chunks: number[][] = [
    buildConductorTrack(groove),
    ...tracksToWrite.map((track) => buildInstrumentTrack(track, groove.config.bars)),
  ];

  const header: number[] = [
    0x4d, 0x54, 0x68, 0x64, // "MThd"
    0x00, 0x00, 0x00, 0x06, // Header length = 6
    0x00, 0x01, // Format 1 (multi-track)
    ...uint16BE(chunks.length),
    ...uint16BE(MIDI_PPQN),
  ];

  const totalLength = header.length + chunks.reduce((sum, c) => sum + c.length, 0);
  const output = new Uint8Array(totalLength);
  let offset = 0;
  output.set(header, offset);
  offset += header.length;
  for (const chunk of chunks) {
    output.set(chunk, offset);
    offset += chunk.length;
  }

  return output;
}

/**
 * Encodes a single-instrument stem `.mid` file (still includes Conductor Track with exact BPM/Key/4-bar length).
 */
export function encodeSingleTrackMidi(groove: GeneratedGroove, track: TrackData): Uint8Array {
  return encodeMultiTrackMidi(groove, [track]);
}

export function buildMidiFilename(groove: GeneratedGroove, trackName?: string): string {
  const key = NOTE_NAMES[groove.config.rootKey].replace('#', 's');
  const genre = groove.config.genre;
  const sub = groove.config.subStyle.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  const stemPart = trackName
    ? `_${trackName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`
    : '_full-arrangement';
  return `myowndj_${genre}-${sub}_${key}_${groove.config.bpm}bpm_${groove.config.bars}bars${stemPart}.mid`;
}
