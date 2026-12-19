import { useRef } from 'react';
import {
  Disc3,
  Download,
  FolderArchive,
  Play,
  RefreshCw,
  Square,
  Timer,
} from 'lucide-react';
import type { ProjectConfig, ScaleId } from '../types/music';
import { NOTE_NAMES, SCALE_LIST } from '../engine/scales';

interface TransportBarProps {
  config: ProjectConfig;
  isPlaying: boolean;
  currentStep: number;
  metronome: boolean;
  onTogglePlay: () => void;
  onToggleMetronome: () => void;
  onChangeBpm: (bpm: number) => void;
  onChangeKey: (rootKey: number) => void;
  onChangeScale: (scale: ScaleId) => void;
  onChangeBars: (bars: 4 | 8 | 16) => void;
  onRegenerateAll: () => void;
  onExportFullMidi: () => void;
  onExportZip: () => void;
}

export function TransportBar({
  config,
  isPlaying,
  currentStep,
  metronome,
  onTogglePlay,
  onToggleMetronome,
  onChangeBpm,
  onChangeKey,
  onChangeScale,
  onChangeBars,
  onRegenerateAll,
  onExportFullMidi,
  onExportZip,
}: TransportBarProps) {
  const tapTimesRef = useRef<number[]>([]);

  const currentBar = Math.floor(currentStep / 16) + 1;
  const currentBeat = Math.floor((currentStep % 16) / 4) + 1;

  const westernScales = SCALE_LIST.filter((s) => s.category === 'Western');
  const indianRagas = SCALE_LIST.filter((s) => s.category === 'Indian Raga');

  const handleTapTempo = () => {
    const now = performance.now();
    const recent = tapTimesRef.current.filter((t) => now - t < 2400);
    recent.push(now);
    tapTimesRef.current = recent.slice(-5);

    if (recent.length >= 2) {
      let totalInterval = 0;
      for (let i = 1; i < recent.length; i++) {
        totalInterval += recent[i] - recent[i - 1];
      }
      const avgMs = totalInterval / (recent.length - 1);
      const tappedBpm = Math.round(60000 / avgMs);
      onChangeBpm(Math.max(60, Math.min(180, tappedBpm)));
    }
  };

  return (
    <header className="transport-bar">
      <div className="transport-group">
        <div className="brand-lockup">
          <div className="brand-badge" aria-hidden="true">
            <Disc3 size={20} strokeWidth={2.2} />
          </div>
          <div>
            <h1 className="brand-title">MyOwnDJ</h1>
            <div className="brand-spec">SMF Type 1 · 480 PPQN · Logic Pro Ready</div>
          </div>
        </div>

        <button
          id="btn-transport-play"
          type="button"
          className={`btn btn-play ${isPlaying ? 'is-playing' : ''}`}
          onClick={onTogglePlay}
          title="Play / Stop (Space)"
        >
          {isPlaying ? <Square size={14} fill="currentColor" /> : <Play size={15} fill="currentColor" />}
          <span>{isPlaying ? 'Stop' : 'Play'}</span>
        </button>

        <button
          id="btn-metronome"
          type="button"
          className="btn btn-sm"
          style={
            metronome
              ? {
                  background: 'var(--accent-amber-dim)',
                  borderColor: 'rgba(245, 158, 11, 0.5)',
                  color: 'var(--accent-amber)',
                }
              : undefined
          }
          onClick={onToggleMetronome}
          aria-pressed={metronome}
          title="Toggle Metronome Click"
        >
          <Timer size={14} />
          <span>Click</span>
        </button>

        <div className="lcd-display" aria-label="Transport readout">
          <div className="lcd-cell">
            <span className="lcd-label">POS</span>
            <span className="lcd-value">
              {currentBar}.{currentBeat}
            </span>
          </div>
          <div className="lcd-cell">
            <label htmlFor="input-bpm" className="lcd-label">
              BPM
            </label>
            <input
              id="input-bpm"
              type="number"
              className="lcd-bpm-input"
              min={60}
              max={180}
              value={config.bpm}
              onChange={(e) => {
                const v = Number(e.target.value);
                if (!Number.isNaN(v)) onChangeBpm(Math.max(60, Math.min(180, v)));
              }}
            />
          </div>
          <button
            id="btn-tap-tempo"
            type="button"
            className="segmented-btn"
            onClick={handleTapTempo}
            title="Tap repeatedly to set BPM"
          >
            TAP
          </button>
        </div>
      </div>

      <div className="transport-group">
        <select
          id="select-root-key"
          className="studio-select"
          aria-label="Root Key"
          value={config.rootKey}
          onChange={(e) => onChangeKey(Number(e.target.value))}
        >
          {NOTE_NAMES.map((name, idx) => (
            <option key={name} value={idx}>
              Key: {name}
            </option>
          ))}
        </select>

        <select
          id="select-scale"
          className="studio-select"
          aria-label="Scale or Raga"
          value={config.scale}
          onChange={(e) => onChangeScale(e.target.value as ScaleId)}
        >
          <optgroup label="Western Scales">
            {westernScales.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </optgroup>
          <optgroup label="Indian Ragas">
            {indianRagas.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </optgroup>
        </select>

        <div className="segmented-control" role="group" aria-label="Loop length in bars">
          {([4, 8, 16] as const).map((barCount) => (
            <button
              key={barCount}
              id={`btn-bars-${barCount}`}
              type="button"
              className={`segmented-btn ${config.bars === barCount ? 'is-active' : ''}`}
              onClick={() => onChangeBars(barCount)}
            >
              {barCount} Bars
            </button>
          ))}
        </div>

        <button
          id="btn-generate-all"
          type="button"
          className="btn"
          onClick={onRegenerateAll}
          title="Generate a fresh groove (preserves locked tracks)"
        >
          <RefreshCw size={15} />
          <span>Generate</span>
        </button>

        <button
          id="btn-export-midi"
          type="button"
          className="btn btn-primary"
          onClick={onExportFullMidi}
          title="Download multi-track Type 1 .mid file for Logic Pro / DAWs"
        >
          <Download size={15} />
          <span>Export .mid</span>
        </button>

        <button
          id="btn-export-zip"
          type="button"
          className="btn"
          onClick={onExportZip}
          title="Download full arrangement + individual instrument stem .mid files as a ZIP"
        >
          <FolderArchive size={15} />
          <span>Stems .zip</span>
        </button>
      </div>
    </header>
  );
}
