import { Shuffle } from 'lucide-react';
import type { ChordEvent } from '../types/music';

interface ChordTimelineProps {
  chords: ChordEvent[];
  bars: number;
  currentStep: number;
  isPlaying: boolean;
  onRerollChords: () => void;
}

export function ChordTimeline({
  chords,
  bars,
  currentStep,
  isPlaying,
  onRerollChords,
}: ChordTimelineProps) {
  const activeBar = isPlaying ? Math.floor(currentStep / 16) : -1;

  // Group chord events by bar so split-bar turnarounds display cleanly as "Chord1 → Chord2"
  const byBar = Array.from({ length: bars }, (_, barIdx) =>
    chords.filter((c) => c.bar === barIdx)
  );

  return (
    <section className="chord-strip" aria-label="Chord progression timeline">
      <div className="chord-strip-meta">
        <span className="section-title">Chord Grid</span>
        <span className="brand-spec">{bars} Bar Loop</span>
      </div>

      <div
        className="chord-bars-grid"
        style={{
          gridTemplateColumns: `repeat(${Math.min(bars, 8)}, minmax(0, 1fr))`,
        }}
      >
        {byBar.map((barChords, barIdx) => {
          const isSplit = barChords.length > 1;
          const symbolLabel = isSplit
            ? barChords.map((c) => c.symbol).join(' → ')
            : barChords[0]?.symbol ?? '—';
          const romanLabel = isSplit
            ? barChords.map((c) => c.roman).join('→')
            : barChords[0]?.roman ?? '';

          return (
            <div
              key={barIdx}
              className={`chord-cell ${activeBar === barIdx ? 'is-current' : ''}`}
            >
              <span
                className="chord-symbol"
                style={isSplit ? { fontSize: '0.76rem' } : undefined}
              >
                {symbolLabel}
              </span>
              <span className="chord-roman">
                Bar {barIdx + 1} · {romanLabel}
              </span>
            </div>
          );
        })}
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
