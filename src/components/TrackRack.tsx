import { Download, Lock, RefreshCw, Unlock } from 'lucide-react';
import type { InstrumentRole, TrackData } from '../types/music';
import { GM_PATCHES_BY_ROLE } from '../engine/genres';
import { StudioSlider } from './StudioSlider';

interface TrackRackProps {
  tracks: TrackData[];
  bars: number;
  selectedTrackId: InstrumentRole;
  currentStep: number;
  isPlaying: boolean;
  onSelectTrack: (id: InstrumentRole) => void;
  onToggleMute: (id: InstrumentRole) => void;
  onToggleSolo: (id: InstrumentRole) => void;
  onToggleLock: (id: InstrumentRole) => void;
  onRegenerateTrack: (id: InstrumentRole) => void;
  onChangeComplexity: (id: InstrumentRole, value: number) => void;
  onChangeVolume: (id: InstrumentRole, value: number) => void;
  onChangeOctave: (id: InstrumentRole, delta: number) => void;
  onChangeGmProgram: (id: InstrumentRole, program: number) => void;
  onExportTrack: (track: TrackData) => void;
}

export function TrackRack({
  tracks,
  bars,
  selectedTrackId,
  currentStep,
  isPlaying,
  onSelectTrack,
  onToggleMute,
  onToggleSolo,
  onToggleLock,
  onRegenerateTrack,
  onChangeComplexity,
  onChangeVolume,
  onChangeOctave,
  onChangeGmProgram,
  onExportTrack,
}: TrackRackProps) {
  const totalSteps = bars * 16;
  const playheadPct = (currentStep / totalSteps) * 100;

  return (
    <section className="track-rack" aria-label="Multi-track MIDI lanes">
      {tracks.map((track) => {
        const isSelected = track.id === selectedTrackId;
        const isPercussive = track.midiChannel === 9;
        const patchOptions = GM_PATCHES_BY_ROLE[track.id];

        // Compute vertical pitch range for crisp mini preview scaling
        let minPitch = 127;
        let maxPitch = 0;
        for (const n of track.notes) {
          if (n.pitch < minPitch) minPitch = n.pitch;
          if (n.pitch > maxPitch) maxPitch = n.pitch;
        }
        const pitchSpan = Math.max(12, maxPitch - minPitch + 2);

        return (
          <div
            key={track.id}
            className={`track-row ${isSelected ? 'is-selected' : ''} ${
              !track.enabled ? 'is-disabled' : ''
            }`}
          >
            {/* Left Track Control Header */}
            <div className="track-header">
              <div
                className="track-color-bar"
                style={{ backgroundColor: track.color }}
                aria-hidden="true"
              />

              <div className="track-header-top">
                <button
                  id={`btn-select-track-${track.id}`}
                  type="button"
                  className="track-title-btn"
                  onClick={() => onSelectTrack(track.id)}
                  title="Inspect & edit this track in the Piano Roll"
                >
                  <span
                    className="track-short-tag"
                    style={{ backgroundColor: track.color }}
                  >
                    {track.shortName}
                  </span>
                  <span className="track-name-text">{track.name}</span>
                </button>

                <div className="track-action-btns">
                  <button
                    id={`btn-mute-${track.id}`}
                    type="button"
                    className={`mini-toggle ${track.muted ? 'is-muted' : ''}`}
                    aria-pressed={track.muted}
                    onClick={() => onToggleMute(track.id)}
                    title="Mute Track"
                  >
                    M
                  </button>
                  <button
                    id={`btn-solo-${track.id}`}
                    type="button"
                    className={`mini-toggle ${track.solo ? 'is-solo' : ''}`}
                    aria-pressed={track.solo}
                    onClick={() => onToggleSolo(track.id)}
                    title="Solo Track"
                  >
                    S
                  </button>
                  <button
                    id={`btn-lock-${track.id}`}
                    type="button"
                    className={`mini-toggle ${track.locked ? 'is-locked' : ''}`}
                    aria-pressed={track.locked}
                    onClick={() => onToggleLock(track.id)}
                    title={track.locked ? 'Unlock Track' : 'Lock Track (keep when regenerating all)'}
                  >
                    {track.locked ? <Lock size={12} /> : <Unlock size={12} />}
                  </button>
                  <button
                    id={`btn-regen-${track.id}`}
                    type="button"
                    className="mini-toggle"
                    onClick={() => onRegenerateTrack(track.id)}
                    title={`Regenerate ${track.name} pattern only`}
                  >
                    <RefreshCw size={12} />
                  </button>
                  <button
                    id={`btn-export-stem-${track.id}`}
                    type="button"
                    className="mini-toggle"
                    onClick={() => onExportTrack(track)}
                    title={`Download ${track.name} stem (.mid)`}
                  >
                    <Download size={12} />
                  </button>
                </div>
              </div>

              <div className="track-controls-row">
                <StudioSlider
                  id={`slider-comp-${track.id}`}
                  label="Density"
                  value={track.complexity}
                  min={15}
                  max={100}
                  displayValue={`${track.complexity}%`}
                  accentColor={track.color}
                  compact
                  onChange={(v) => onChangeComplexity(track.id, v)}
                />

                <StudioSlider
                  id={`slider-vol-${track.id}`}
                  label="Vol"
                  value={Math.round(track.volume * 100)}
                  min={0}
                  max={100}
                  displayValue={`${Math.round(track.volume * 100)}`}
                  accentColor={track.color}
                  compact
                  onChange={(v) => onChangeVolume(track.id, v / 100)}
                />

                {!isPercussive && (
                  <div className="octave-stepper" title="Octave shift">
                    <button
                      type="button"
                      className="octave-btn"
                      onClick={() => onChangeOctave(track.id, -1)}
                      aria-label={`Lower ${track.name} octave`}
                    >
                      -
                    </button>
                    <span>{track.octaveShift >= 0 ? `+${track.octaveShift}` : track.octaveShift}o</span>
                    <button
                      type="button"
                      className="octave-btn"
                      onClick={() => onChangeOctave(track.id, 1)}
                      aria-label={`Raise ${track.name} octave`}
                    >
                      +
                    </button>
                  </div>
                )}
              </div>

              {!isPercussive && patchOptions.length > 1 && (
                <div style={{ paddingLeft: 6 }}>
                  <select
                    id={`select-gm-${track.id}`}
                    className="studio-select studio-select-sm"
                    style={{ width: '100%' }}
                    aria-label={`${track.name} General MIDI instrument patch`}
                    value={track.gmProgram}
                    onChange={(e) => onChangeGmProgram(track.id, Number(e.target.value))}
                  >
                    {patchOptions.map((opt) => (
                      <option key={opt.program} value={opt.program}>
                        GM {opt.program + 1}: {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            {/* Right Interactive Region Preview */}
            <div
              className="track-lane-preview"
              role="button"
              tabIndex={0}
              aria-label={`Open ${track.name} in Piano Roll (${track.notes.length} notes)`}
              onClick={() => onSelectTrack(track.id)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSelectTrack(track.id);
                }
              }}
            >
              {/* Beat & Bar Gridlines */}
              {Array.from({ length: bars * 4 }).map((_, beatIdx) => {
                const isBar = beatIdx % 4 === 0;
                return (
                  <div
                    key={beatIdx}
                    className={`lane-grid-line ${isBar ? 'is-bar' : ''}`}
                    style={{ left: `${(beatIdx / (bars * 4)) * 100}%` }}
                  />
                );
              })}

              {/* Mini MIDI Note Blocks */}
              {track.notes.map((note) => {
                const leftPct = (note.startStep / totalSteps) * 100;
                const widthPct = Math.max(0.55, (note.durationSteps / totalSteps) * 100);
                const normY = (maxPitch - note.pitch) / pitchSpan;
                const topPct = 10 + normY * 74;
                const opacity = 0.45 + (note.velocity / 127) * 0.55;

                return (
                  <div
                    key={note.id}
                    className="lane-note-pill"
                    style={{
                      left: `${leftPct}%`,
                      width: `${widthPct}%`,
                      top: `${topPct}%`,
                      height: isPercussive ? '6px' : '5px',
                      backgroundColor: track.color,
                      opacity,
                    }}
                  />
                );
              })}

              {isPlaying && (
                <div className="lane-playhead" style={{ left: `${playheadPct}%` }} />
              )}

              <div className="lane-badge">
                {track.notes.length} notes · Ch {track.midiChannel + 1}
              </div>
            </div>
          </div>
        );
      })}
    </section>
  );
}
