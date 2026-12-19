import type { GenreId, InstrumentRole, ProjectConfig, TrackData } from '../types/music';
import { GENRE_LIST, GENRES } from '../engine/genres';
import { SCALES } from '../engine/scales';
import { StudioSlider } from './StudioSlider';

interface GenreSidebarProps {
  config: ProjectConfig;
  tracks: TrackData[];
  onSelectGenre: (genreId: GenreId) => void;
  onSelectSubStyle: (subStyle: string) => void;
  onChangeBpm: (bpm: number) => void;
  onChangeSwing: (swing: number) => void;
  onChangeHumanize: (humanize: number) => void;
  onChangeSpice: (spice: number) => void;
  onToggleTrackEnabled: (role: InstrumentRole) => void;
}

export function GenreSidebar({
  config,
  tracks,
  onSelectGenre,
  onSelectSubStyle,
  onChangeBpm,
  onChangeSwing,
  onChangeHumanize,
  onChangeSpice,
  onToggleTrackEnabled,
}: GenreSidebarProps) {
  const activeGenre = GENRES[config.genre];
  const activeScale = SCALES[config.scale];

  return (
    <aside className="studio-sidebar studio-scroll" aria-label="Genre and groove settings">
      <section className="sidebar-section">
        <div className="section-header">
          <h2 className="section-title">1. Genre &amp; Style</h2>
        </div>

        <div className="genre-list">
          {GENRE_LIST.map((genre) => {
            const isSelected = genre.id === config.genre;
            return (
              <button
                key={genre.id}
                id={`btn-genre-${genre.id}`}
                type="button"
                className={`genre-card ${isSelected ? 'is-active' : ''}`}
                onClick={() => onSelectGenre(genre.id)}
              >
                <div className="genre-card-top">
                  <span className="genre-card-name">{genre.name}</span>
                  <span className="genre-card-bpm">
                    {genre.bpmRange[0]}–{genre.bpmRange[1]} BPM
                  </span>
                </div>
                <div className="genre-card-tagline">{genre.tagline}</div>
              </button>
            );
          })}
        </div>

        <div className="substyle-row" role="group" aria-label="Sub-style presets">
          {activeGenre.subStyles.map((sub) => (
            <button
              key={sub}
              id={`btn-substyle-${sub.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`}
              type="button"
              className={`substyle-pill ${config.subStyle === sub ? 'is-active' : ''}`}
              onClick={() => onSelectSubStyle(sub)}
            >
              {sub}
            </button>
          ))}
        </div>
      </section>

      <section className="sidebar-section">
        <div className="section-header">
          <h2 className="section-title">2. Tempo &amp; Groove Feel</h2>
        </div>

        <StudioSlider
          id="slider-bpm"
          label="Tempo"
          value={config.bpm}
          min={60}
          max={180}
          displayValue={`${config.bpm} BPM`}
          onChange={onChangeBpm}
        />

        <StudioSlider
          id="slider-spice"
          label="Spice (Fills & Ear Candy)"
          value={config.spice}
          min={0}
          max={100}
          displayValue={`${config.spice}%`}
          accentColor="#f97316"
          onChange={onChangeSpice}
        />

        <StudioSlider
          id="slider-swing"
          label="Swing (16th)"
          value={config.swing}
          min={0}
          max={65}
          displayValue={`${config.swing}%`}
          onChange={onChangeSwing}
        />

        <StudioSlider
          id="slider-humanize"
          label="Humanize (Timing & Vel)"
          value={config.humanize}
          min={0}
          max={100}
          displayValue={`${config.humanize}%`}
          onChange={onChangeHumanize}
        />
      </section>

      <section className="sidebar-section">
        <div className="section-header">
          <h2 className="section-title">3. Instruments</h2>
          <span className="brand-spec">
            {tracks.filter((t) => t.enabled).length}/{tracks.length} ON
          </span>
        </div>

        <div className="instrument-grid">
          {tracks.map((track) => (
            <button
              key={track.id}
              id={`btn-toggle-inst-${track.id}`}
              type="button"
              className={`instrument-chip ${track.enabled ? 'is-enabled' : ''}`}
              aria-pressed={track.enabled}
              onClick={() => onToggleTrackEnabled(track.id)}
            >
              <span
                className="instrument-dot"
                style={{ backgroundColor: track.color }}
                aria-hidden="true"
              />
              <span className="track-name-text">{track.name}</span>
            </button>
          ))}
        </div>
      </section>

      <section className="sidebar-section">
        <div className="daw-tip-box">
          <strong>Scale: {activeScale.name}</strong>
          <br />
          {activeScale.description}.
          <br />
          <br />
          <strong>Logic Pro Workflow:</strong> Drag the exported <code>.mid</code> directly onto
          Logic&apos;s workspace — tempo ({config.bpm} BPM), key signature, Channel 10 GM Drums, and
          separate software instrument tracks import automatically.
        </div>
      </section>
    </aside>
  );
}
