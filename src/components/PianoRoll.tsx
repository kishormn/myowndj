import { useMemo } from 'react';
import { Download, RefreshCw } from 'lucide-react';
import {
  GM_DRUMS,
  GM_DRUM_LABELS,
  type MidiNote,
  type ProjectConfig,
  type TrackData,
} from '../types/music';
import { SCALES, midiToNoteName } from '../engine/scales';

interface PianoRollProps {
  track: TrackData;
  config: ProjectConfig;
  currentStep: number;
  isPlaying: boolean;
  onToggleNote: (trackId: TrackData['id'], pitch: number, step: number) => void;
  onRemoveNote: (trackId: TrackData['id'], noteId: string) => void;
  onPreviewNote: (trackId: TrackData['id'], pitch: number) => void;
  onRegenerateTrack: (trackId: TrackData['id']) => void;
  onExportTrack: (track: TrackData) => void;
}

const BLACK_PITCH_CLASSES = new Set([1, 3, 6, 8, 10]);

const DRUM_ROWS = [
  GM_DRUMS.CRASH,
  GM_DRUMS.RIDE,
  GM_DRUMS.OPEN_HAT,
  GM_DRUMS.CLOSED_HAT,
  GM_DRUMS.HIGH_TOM,
  GM_DRUMS.MID_TOM,
  GM_DRUMS.LOW_TOM,
  GM_DRUMS.CLAP,
  GM_DRUMS.SNARE,
  GM_DRUMS.RIMSHOT,
  GM_DRUMS.KICK,
];

const PERC_ROWS = [
  GM_DRUMS.WOODBLOCK_HI,
  GM_DRUMS.WOODBLOCK_LO,
  GM_DRUMS.SHAKER,
  GM_DRUMS.TAMBOURINE,
  GM_DRUMS.HIGH_BONGO,
  GM_DRUMS.OPEN_HIGH_CONGA,
  GM_DRUMS.MUTE_HIGH_CONGA,
  GM_DRUMS.LOW_BONGO,
  GM_DRUMS.LOW_CONGA,
];

export function PianoRoll({
  track,
  config,
  currentStep,
  isPlaying,
  onToggleNote,
  onRemoveNote,
  onPreviewNote,
  onRegenerateTrack,
  onExportTrack,
}: PianoRollProps) {
  const totalSteps = config.bars * 16;
  const isPercussive = track.midiChannel === 9;

  const scalePitchClasses = useMemo(() => {
    const intervals = SCALES[config.scale].intervals;
    return new Set(intervals.map((i) => (config.rootKey + i) % 12));
  }, [config.rootKey, config.scale]);

  // Compute displayed rows (top = highest pitch, bottom = lowest pitch)
  const rows = useMemo(() => {
    if (track.id === 'drums') {
      const present = new Set(track.notes.map((n) => n.pitch));
      const combined = Array.from(new Set([...DRUM_ROWS, ...present]));
      return combined.sort((a, b) => b - a);
    }
    if (track.id === 'percussion') {
      const present = new Set(track.notes.map((n) => n.pitch));
      const combined = Array.from(new Set([...PERC_ROWS, ...present]));
      return combined.sort((a, b) => b - a);
    }

    // Pitched track: frame around active notes with ~2 octaves of breathing room
    let minP = 48;
    let maxP = 72;
    if (track.notes.length > 0) {
      minP = Math.min(...track.notes.map((n) => n.pitch)) - 3;
      maxP = Math.max(...track.notes.map((n) => n.pitch)) + 3;
    }
    if (maxP - minP < 18) {
      const mid = Math.round((minP + maxP) / 2);
      minP = mid - 9;
      maxP = mid + 9;
    }
    minP = Math.max(24, minP);
    maxP = Math.min(96, maxP);

    const out: number[] = [];
    for (let p = maxP; p >= minP; p--) {
      out.push(p);
    }
    return out;
  }, [track.id, track.notes]);

  const notesByPitch = useMemo(() => {
    const map = new Map<number, MidiNote[]>();
    for (const n of track.notes) {
      const list = map.get(n.pitch);
      if (list) list.push(n);
      else map.set(n.pitch, [n]);
    }
    return map;
  }, [track.notes]);

  const canvasMinWidth = Math.max(640, totalSteps * 18);
  const playheadPct = (currentStep / totalSteps) * 100;

  return (
    <section className="piano-roll-panel" aria-label={`Piano Roll for ${track.name}`}>
      <div className="piano-roll-header">
        <div className="piano-roll-title-group">
          <span
            className="track-short-tag"
            style={{ backgroundColor: track.color }}
          >
            {track.shortName}
          </span>
          <strong style={{ fontSize: '0.92rem' }}>{track.name} — Piano Roll</strong>
          <span className="piano-roll-hint">
            Click grid to add note · Click existing note to delete · Click left key to audition
          </span>
        </div>

        <div className="transport-group">
          <button
            id="btn-pianoroll-regen"
            type="button"
            className="btn btn-sm"
            onClick={() => onRegenerateTrack(track.id)}
          >
            <RefreshCw size={13} />
            <span>Regenerate Track</span>
          </button>
          <button
            id="btn-pianoroll-export"
            type="button"
            className="btn btn-sm"
            onClick={() => onExportTrack(track)}
          >
            <Download size={13} />
            <span>Export Stem .mid</span>
          </button>
        </div>
      </div>

      <div className="piano-roll-body studio-scroll">
        {/* Left Piano / Drum Key Labels */}
        <div className="piano-keys-col">
          {rows.map((pitch) => {
            const isBlack = !isPercussive && BLACK_PITCH_CLASSES.has(pitch % 12);
            const inScale = !isPercussive && scalePitchClasses.has(pitch % 12);
            const label = isPercussive
              ? GM_DRUM_LABELS[pitch] ?? `Perc ${pitch}`
              : midiToNoteName(pitch);

            return (
              <div
                key={pitch}
                className={`piano-key-row ${isBlack ? 'is-black-key' : ''} ${
                  inScale ? 'is-in-scale' : ''
                }`}
                onClick={() => onPreviewNote(track.id, pitch)}
                title={`Audition ${label} (MIDI ${pitch})`}
              >
                <span className="track-name-text">{label}</span>
                {!isPercussive && inScale && (
                  <span
                    style={{
                      width: 5,
                      height: 5,
                      borderRadius: '50%',
                      backgroundColor: track.color,
                      opacity: 0.75,
                      flexShrink: 0,
                    }}
                  />
                )}
              </div>
            );
          })}
        </div>

        {/* Right Interactive Note Grid */}
        <div className="piano-grid-scroll studio-scroll">
          <div className="piano-grid-canvas" style={{ minWidth: canvasMinWidth }}>
            {rows.map((pitch) => {
              const isBlack = !isPercussive && BLACK_PITCH_CLASSES.has(pitch % 12);
              const rowNotes = notesByPitch.get(pitch) ?? [];

              return (
                <div
                  key={pitch}
                  className={`piano-grid-row ${isBlack ? 'is-black-row' : ''}`}
                >
                  {Array.from({ length: totalSteps }).map((_, stepIdx) => {
                    const isBar = stepIdx % 16 === 0;
                    const isBeat = stepIdx % 4 === 0;
                    return (
                      <div
                        key={stepIdx}
                        className={`piano-grid-cell ${isBar ? 'is-bar-start' : isBeat ? 'is-beat-start' : ''}`}
                        onClick={() => onToggleNote(track.id, pitch, stepIdx)}
                      />
                    );
                  })}

                  {rowNotes.map((note) => {
                    const leftPct = (note.startStep / totalSteps) * 100;
                    const widthPct = Math.max(0.8, (note.durationSteps / totalSteps) * 100);
                    return (
                      <div
                        key={note.id}
                        className="piano-note-block"
                        style={{
                          left: `${leftPct}%`,
                          width: `${widthPct}%`,
                          backgroundColor: track.color,
                          opacity: 0.55 + (note.velocity / 127) * 0.45,
                        }}
                        title={`${isPercussive ? GM_DRUM_LABELS[note.pitch] ?? note.pitch : midiToNoteName(note.pitch)} · Vel ${note.velocity} · Click to remove`}
                        onClick={(e) => {
                          e.stopPropagation();
                          onRemoveNote(track.id, note.id);
                        }}
                      >
                        {widthPct > 2.2 && !isPercussive ? midiToNoteName(note.pitch) : ''}
                      </div>
                    );
                  })}
                </div>
              );
            })}

            {isPlaying && (
              <div className="lane-playhead" style={{ left: `${playheadPct}%` }} />
            )}
          </div>
        </div>
      </div>

      {/* Velocity Overview Strip */}
      <div className="velocity-lane">
        <div className="velocity-label">
          <span>Velocity</span>
          <span>1–127</span>
        </div>
        <div className="velocity-bars-area">
          {track.notes.map((note) => (
            <div
              key={note.id}
              className="velocity-bar"
              style={{
                left: `${(note.startStep / totalSteps) * 100}%`,
                height: `${Math.max(12, (note.velocity / 127) * 92)}%`,
                backgroundColor: track.color,
              }}
            />
          ))}
          {isPlaying && (
            <div className="lane-playhead" style={{ left: `${playheadPct}%` }} />
          )}
        </div>
      </div>
    </section>
  );
}
