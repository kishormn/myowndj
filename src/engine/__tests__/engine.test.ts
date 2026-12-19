import { describe, expect, it } from 'vitest';
import { GENRE_LIST } from '../genres';
import {
  createDefaultConfig,
  generateGroove,
  regenerateSingleTrack,
} from '../grooveGenerator';
import {
  MIDI_PPQN,
  encodeMultiTrackMidi,
  encodeSingleTrackMidi,
  encodeVlq,
} from '../midiWriter';
import { SCALES, getScalePitches } from '../scales';

describe('MIDI VLQ & SMF Type 1 binary encoder', () => {
  it('encodes standard VLQ edge values accurately', () => {
    expect(encodeVlq(0)).toEqual([0x00]);
    expect(encodeVlq(127)).toEqual([0x7f]);
    expect(encodeVlq(128)).toEqual([0x81, 0x00]);
    expect(encodeVlq(480)).toEqual([0x83, 0x60]);
    expect(encodeVlq(16383)).toEqual([0xff, 0x7f]);
    expect(encodeVlq(16384)).toEqual([0x81, 0x80, 0x00]);
  });

  it('produces valid SMF Format 1 header, 480 PPQN, exact BPM tempo meta, and balanced track chunks', () => {
    const config = createDefaultConfig('indian', 4242);
    config.bpm = 120; // exact 500,000 us/quarter note = 0x07A120
    const groove = generateGroove(config);
    const bytes = encodeMultiTrackMidi(groove);

    // MThd magic
    expect(String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3])).toBe('MThd');
    // Header length = 6
    expect((bytes[4] << 24) | (bytes[5] << 16) | (bytes[6] << 8) | bytes[7]).toBe(6);
    // Format = 1 (multi-track)
    expect((bytes[8] << 8) | bytes[9]).toBe(1);
    // Track count = 1 conductor + active enabled tracks
    const enabledCount = groove.tracks.filter((t) => t.enabled && t.notes.length > 0).length;
    const trackCount = (bytes[10] << 8) | bytes[11];
    expect(trackCount).toBe(enabledCount + 1);
    // Division = 480 PPQN
    expect((bytes[12] << 8) | bytes[13]).toBe(MIDI_PPQN);

    // Walk every MTrk chunk and verify lengths & End-of-Track markers (FF 2F 00)
    let offset = 14;
    let foundTempo = false;
    let parsedChunks = 0;

    while (offset < bytes.length) {
      expect(String.fromCharCode(bytes[offset], bytes[offset + 1], bytes[offset + 2], bytes[offset + 3])).toBe(
        'MTrk'
      );
      const chunkLen =
        ((bytes[offset + 4] << 24) >>> 0) +
        (bytes[offset + 5] << 16) +
        (bytes[offset + 6] << 8) +
        bytes[offset + 7];
      const chunkStart = offset + 8;
      const chunkEnd = chunkStart + chunkLen;
      expect(chunkEnd).toBeLessThanOrEqual(bytes.length);

      // Verify ends with End-of-Track (FF 2F 00)
      expect(bytes[chunkEnd - 3]).toBe(0xff);
      expect(bytes[chunkEnd - 2]).toBe(0x2f);
      expect(bytes[chunkEnd - 1]).toBe(0x00);

      // Conductor track (chunk 0) must contain Set Tempo FF 51 03 07 A1 20 for 120 BPM
      if (parsedChunks === 0) {
        for (let i = chunkStart; i < chunkEnd - 5; i++) {
          if (
            bytes[i] === 0xff &&
            bytes[i + 1] === 0x51 &&
            bytes[i + 2] === 0x03 &&
            bytes[i + 3] === 0x07 &&
            bytes[i + 4] === 0xa1 &&
            bytes[i + 5] === 0x20
          ) {
            foundTempo = true;
          }
        }
      }

      parsedChunks++;
      offset = chunkEnd;
    }

    expect(parsedChunks).toBe(trackCount);
    expect(foundTempo).toBe(true);
    expect(offset).toBe(bytes.length);
  });

  it('encodes single-track stems with conductor track + 1 instrument track', () => {
    const groove = generateGroove(createDefaultConfig('edm', 1001));
    const bassTrack = groove.tracks.find((t) => t.id === 'bass')!;
    const bytes = encodeSingleTrackMidi(groove, bassTrack);
    expect((bytes[10] << 8) | bytes[11]).toBe(2); // conductor + 1 stem
  });
});

describe('Music theory, Ragas & Genre generators', () => {
  it('generates valid grooves across all 5 genres including Indian Fusion', () => {
    for (const genre of GENRE_LIST) {
      const cfg = createDefaultConfig(genre.id, 777);
      cfg.bars = 8;
      const groove = generateGroove(cfg);
      const coveredBars = new Set(groove.chords.map((c) => c.bar));
      expect(coveredBars.size).toBe(8);
      expect(groove.tracks.length).toBe(7);

      const totalSteps = cfg.bars * 16;
      for (const track of groove.tracks) {
        expect(track.notes.length).toBeGreaterThan(0);
        for (const n of track.notes) {
          expect(n.pitch).toBeGreaterThanOrEqual(0);
          expect(n.pitch).toBeLessThanOrEqual(127);
          expect(n.velocity).toBeGreaterThanOrEqual(1);
          expect(n.velocity).toBeLessThanOrEqual(127);
          expect(n.startStep).toBeGreaterThanOrEqual(0);
          expect(n.startStep).toBeLessThan(totalSteps);
          expect(n.durationSteps).toBeGreaterThan(0);
        }
      }

      // Drums and percussion must use GM Channel 10 (index 9)
      expect(groove.tracks.find((t) => t.id === 'drums')?.midiChannel).toBe(9);
      expect(groove.tracks.find((t) => t.id === 'percussion')?.midiChannel).toBe(9);
    }
  });

  it('produces genuine bar-to-bar variation and fills instead of monotonous 1-bar repeats when spice is active', () => {
    const cfg = createDefaultConfig('indian', 4040);
    cfg.bars = 4;
    cfg.spice = 80;
    const groove = generateGroove(cfg);

    const barSignature = (notes: typeof groove.tracks[number]['notes'], barIdx: number) =>
      notes
        .filter((n) => n.startStep >= barIdx * 16 && n.startStep < (barIdx + 1) * 16)
        .map((n) => `${n.pitch}@${Math.round((n.startStep - barIdx * 16) * 4)}`)
        .join(',');

    const drums = groove.tracks.find((t) => t.id === 'drums')!;
    const perc = groove.tracks.find((t) => t.id === 'percussion')!;
    const melody = groove.tracks.find((t) => t.id === 'melody')!;

    // Bar 1 vs Bar 4 (turnaround/fill) must differ on drums, tabla percussion, and melody
    expect(barSignature(drums.notes, 0)).not.toBe(barSignature(drums.notes, 3));
    expect(barSignature(perc.notes, 0)).not.toBe(barSignature(perc.notes, 3));
    expect(barSignature(melody.notes, 0)).not.toBe(barSignature(melody.notes, 2));
  });

  it('keeps Indian Fusion melody strictly within the selected Raga scale pitch classes', () => {
    const cfg = createDefaultConfig('indian', 2026);
    cfg.rootKey = 2; // D
    cfg.scale = 'ragaBhairav';
    const groove = generateGroove(cfg);
    const allowedPcs = new Set(SCALES.ragaBhairav.intervals.map((i) => (cfg.rootKey + i) % 12));
    const melody = groove.tracks.find((t) => t.id === 'melody')!;
    expect(melody.notes.length).toBeGreaterThan(4);
    for (const note of melody.notes) {
      expect(allowedPcs.has(note.pitch % 12)).toBe(true);
    }
    expect(getScalePitches(2, 'ragaBhairav', 60, 72).length).toBeGreaterThan(5);
  });

  it('regenerates a single track without altering other tracks or chords', () => {
    const groove = generateGroove(createDefaultConfig('hiphop', 555));
    const updated = regenerateSingleTrack(groove, 'melody', 99999);

    expect(updated.chords).toEqual(groove.chords);
    expect(updated.tracks.find((t) => t.id === 'drums')?.notes).toEqual(
      groove.tracks.find((t) => t.id === 'drums')?.notes
    );
    expect(updated.tracks.find((t) => t.id === 'bass')?.notes).toEqual(
      groove.tracks.find((t) => t.id === 'bass')?.notes
    );
    expect(updated.tracks.find((t) => t.id === 'melody')?.seed).toBe(99999);
  });
});
