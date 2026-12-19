import JSZip from 'jszip';
import type { GeneratedGroove, TrackData } from '../types/music';
import {
  buildMidiFilename,
  encodeMultiTrackMidi,
  encodeSingleTrackMidi,
} from './midiWriter';

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Downloads a single combined SMF Type 1 `.mid` file containing all active tracks */
export function downloadFullMidi(groove: GeneratedGroove): string {
  const bytes = encodeMultiTrackMidi(groove);
  const filename = buildMidiFilename(groove);
  const blob = new Blob([bytes.buffer as ArrayBuffer], { type: 'audio/midi' });
  triggerDownload(blob, filename);
  return filename;
}

/** Downloads an individual instrument stem `.mid` file */
export function downloadTrackMidi(groove: GeneratedGroove, track: TrackData): string {
  const bytes = encodeSingleTrackMidi(groove, track);
  const filename = buildMidiFilename(groove, track.name);
  const blob = new Blob([bytes.buffer as ArrayBuffer], { type: 'audio/midi' });
  triggerDownload(blob, filename);
  return filename;
}

/** Packages the combined multi-track `.mid` + every enabled track stem into one `.zip` archive */
export async function downloadStemsZip(groove: GeneratedGroove): Promise<string> {
  const zip = new JSZip();

  // Include combined multi-track MIDI
  const fullBytes = encodeMultiTrackMidi(groove);
  zip.file(buildMidiFilename(groove), fullBytes);

  // Include individual stems inside stems/
  const stemsFolder = zip.folder('stems');
  const enabledTracks = groove.tracks.filter((t) => t.enabled && t.notes.length > 0);
  for (const track of enabledTracks) {
    const stemBytes = encodeSingleTrackMidi(groove, track);
    stemsFolder?.file(buildMidiFilename(groove, track.name), stemBytes);
  }

  const blob = await zip.generateAsync({ type: 'blob' });
  const zipName = buildMidiFilename(groove).replace('_full-arrangement.mid', '_stems.zip');
  triggerDownload(blob, zipName);
  return zipName;
}
