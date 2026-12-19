import { Shuffle } from 'lucide-react';
import type { ChordEvent } from '../types/music';

interface ChordTimelineProps {
  chords: ChordEvent[];
  currentStep: number;
  isPlaying: boolean;
  onRerollChords: () => void;
}

export function ChordTimeline({
  chords,
  currentStep,
  isPlaying,
  onRerollChords,
}: ChordTimelineProps) {
  const activeBar = isPlaying ? Math.floor(currentStep / 16) : -1;

  return (
    <section className="chord-strip" aria-label="Chord progression timeline">
      <div className="chord-strip-meta">
        <span className="section-title">Chord Grid</span>
        <span className="brand-spec">{chords.length} Bar Loop</span>
      </div>

      <div
        className="chord-bars-grid"
        style={{
          gridTemplateColumns: `repeat(${Math.min(chords.length, 8)}, minmax(0, 1fr))`,
        }}
      >
        {chords.map((chord) => (
          <div
            key={chord.bar}
            className={`chord-cell ${activeBar === chord.bar ? 'is-current' : ''}`}
          >
            <span className="chord-symbol">{chord.symbol}</span>
            <span className="chord-roman">
              Bar {chord.bar + 1} · {chord.roman}
            </span>
          </div>
        ))}
      </div>

      <button
        id="btn-reroll-chords"
        type="button"
        className="btn btn-sm"
        onClick={onRerollChords}
        title="Roll a new chord progression while keeping locked tracks"
      >
        <Shuffle size={13} />
        <span>New Chords</span>
      </button>
    </section>
  );
}
