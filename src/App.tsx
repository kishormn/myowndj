import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import type {
  GeneratedGroove,
  GenreId,
  InstrumentRole,
  ProjectConfig,
  ScaleId,
  TrackData,
} from './types/music';
import { GENRES } from './engine/genres';
import { createRandomSeed } from './engine/prng';
import {
  createDefaultConfig,
  createInitialTracks,
  generateGroove,
  generateNotesForTrack,
  regenerateSingleTrack,
} from './engine/grooveGenerator';
import {
  downloadFullMidi,
  downloadStemsZip,
  downloadTrackMidi,
} from './engine/exportHelper';
import { synthEngine } from './audio/synthEngine';
import { TransportBar } from './components/TransportBar';
import { GenreSidebar } from './components/GenreSidebar';
import { ChordTimeline } from './components/ChordTimeline';
import { TrackRack } from './components/TrackRack';
import { PianoRoll } from './components/PianoRoll';

export function App() {
  const [groove, setGroove] = useState<GeneratedGroove>(() =>
    generateGroove(createDefaultConfig('edm', 202601))
  );
  const [selectedTrackId, setSelectedTrackId] = useState<InstrumentRole>('melody');
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentStep, setCurrentStep] = useState(0);
  const [metronome, setMetronome] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(null), 3400);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  // Connect live playhead listener
  useEffect(() => {
    synthEngine.setPlayheadListener((step, playing) => {
      setCurrentStep(step);
      setIsPlaying(playing);
    });
    return () => {
      synthEngine.setPlayheadListener(null);
      synthEngine.stop();
    };
  }, []);

  // Keep synthEngine synced whenever groove changes
  useEffect(() => {
    synthEngine.loadGroove(groove);
  }, [groove]);

  const handleTogglePlay = useCallback(async () => {
    const playing = await synthEngine.togglePlay(groove);
    setIsPlaying(playing);
  }, [groove]);

  // Keyboard shortcut: Space to Play / Stop (ignoring inputs/selects)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code !== 'Space') return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA' || tag === 'BUTTON') {
        return;
      }
      e.preventDefault();
      void handleTogglePlay();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleTogglePlay]);

  const handleToggleMetronome = () => {
    const next = !metronome;
    setMetronome(next);
    synthEngine.setMetronome(next);
  };

  const applyConfigChange = (
    patch: Partial<ProjectConfig>,
    rerollChords = false
  ) => {
    setGroove((prev) => {
      const nextConfig: ProjectConfig = { ...prev.config, ...patch };
      return generateGroove(nextConfig, prev.tracks, prev.chords, rerollChords);
    });
  };

  const handleSelectGenre = (genreId: GenreId) => {
    const seed = createRandomSeed();
    const nextConfig = createDefaultConfig(genreId, seed);
    nextConfig.bars = groove.config.bars;
    const freshTracks = createInitialTracks(genreId, seed);
    setGroove(generateGroove(nextConfig, freshTracks, undefined, true));
    setSelectedTrackId(genreId === 'indian' ? 'percussion' : 'melody');
  };

  const handleSelectSubStyle = (subStyle: string) => {
    const newSeed = createRandomSeed();
    setGroove((prev) => {
      const nextConfig: ProjectConfig = {
        ...prev.config,
        subStyle,
        masterSeed: newSeed,
      };
      const reseededTracks = prev.tracks.map((t, idx) =>
        t.locked ? t : { ...t, seed: newSeed + idx * 733 }
      );
      return generateGroove(nextConfig, reseededTracks, prev.chords, false);
    });
  };

  const handleChangeBpm = (bpm: number) => {
    synthEngine.setBpm(bpm);
    setGroove((prev) => ({
      ...prev,
      config: { ...prev.config, bpm },
    }));
  };

  const handleRegenerateAll = () => {
    const newMasterSeed = createRandomSeed();
    setGroove((prev) => {
      const nextConfig: ProjectConfig = { ...prev.config, masterSeed: newMasterSeed };
      const reseeded = prev.tracks.map((t, idx) =>
        t.locked ? t : { ...t, seed: newMasterSeed + idx * 1013 }
      );
      return generateGroove(nextConfig, reseeded, undefined, true);
    });
  };

  const handleRerollChords = () => {
    const newSeed = createRandomSeed();
    applyConfigChange({ masterSeed: newSeed }, true);
  };

  const handleRegenerateTrack = (trackId: InstrumentRole) => {
    setGroove((prev) => regenerateSingleTrack(prev, trackId, createRandomSeed()));
  };

  const handleToggleTrackEnabled = (role: InstrumentRole) => {
    setGroove((prev) => {
      const tracks = prev.tracks.map((t) =>
        t.id === role ? { ...t, enabled: !t.enabled } : t
      );
      synthEngine.syncMix(tracks);
      return { ...prev, tracks };
    });
  };

  const handleToggleMute = (role: InstrumentRole) => {
    setGroove((prev) => {
      const tracks = prev.tracks.map((t) =>
        t.id === role ? { ...t, muted: !t.muted } : t
      );
      synthEngine.syncMix(tracks);
      return { ...prev, tracks };
    });
  };

  const handleToggleSolo = (role: InstrumentRole) => {
    setGroove((prev) => {
      const tracks = prev.tracks.map((t) =>
        t.id === role ? { ...t, solo: !t.solo } : t
      );
      synthEngine.syncMix(tracks);
      return { ...prev, tracks };
    });
  };

  const handleToggleLock = (role: InstrumentRole) => {
    setGroove((prev) => ({
      ...prev,
      tracks: prev.tracks.map((t) =>
        t.id === role ? { ...t, locked: !t.locked } : t
      ),
    }));
  };

  const handleChangeVolume = (role: InstrumentRole, volume: number) => {
    setGroove((prev) => {
      const tracks = prev.tracks.map((t) =>
        t.id === role ? { ...t, volume } : t
      );
      synthEngine.syncMix(tracks);
      return { ...prev, tracks };
    });
  };

  const handleChangeComplexity = (role: InstrumentRole, complexity: number) => {
    setGroove((prev) => {
      const drumTrack = prev.tracks.find((t) => t.id === 'drums');
      const kickSteps =
        drumTrack?.notes.filter((n) => n.pitch === 36).map((n) => Math.round(n.startStep)) ?? [
          0, 4, 8, 12,
        ];
      const tracks = prev.tracks.map((t) => {
        if (t.id !== role) return t;
        const updated = { ...t, complexity };
        const res = generateNotesForTrack(updated, prev.config, prev.chords, kickSteps);
        return { ...updated, notes: res.notes };
      });
      return { ...prev, tracks };
    });
  };

  const handleChangeOctave = (role: InstrumentRole, delta: number) => {
    setGroove((prev) => {
      const drumTrack = prev.tracks.find((t) => t.id === 'drums');
      const kickSteps =
        drumTrack?.notes.filter((n) => n.pitch === 36).map((n) => Math.round(n.startStep)) ?? [
          0, 4, 8, 12,
        ];
      const tracks = prev.tracks.map((t) => {
        if (t.id !== role) return t;
        const nextOct = Math.max(-2, Math.min(2, t.octaveShift + delta));
        if (nextOct === t.octaveShift) return t;
        const updated = { ...t, octaveShift: nextOct };
        const res = generateNotesForTrack(updated, prev.config, prev.chords, kickSteps);
        return { ...updated, notes: res.notes };
      });
      return { ...prev, tracks };
    });
  };

  const handleChangeGmProgram = (role: InstrumentRole, gmProgram: number) => {
    setGroove((prev) => ({
      ...prev,
      tracks: prev.tracks.map((t) =>
        t.id === role ? { ...t, gmProgram } : t
      ),
    }));
  };

  // Piano Roll direct note editing
  const handleTogglePianoNote = (role: InstrumentRole, pitch: number, step: number) => {
    void synthEngine.previewNote(role, pitch, 100);
    setGroove((prev) => {
      const tracks = prev.tracks.map((t) => {
        if (t.id !== role) return t;
        const existingIdx = t.notes.findIndex(
          (n) => n.pitch === pitch && Math.abs(n.startStep - step) < 0.45
        );
        if (existingIdx >= 0) {
          return {
            ...t,
            notes: t.notes.filter((_, idx) => idx !== existingIdx),
          };
        }
        const defaultDur = t.midiChannel === 9 ? 0.45 : t.id === 'pad' ? 4 : 1;
        return {
          ...t,
          notes: [
            ...t.notes,
            {
              id: `usr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              pitch,
              startStep: step,
              durationSteps: defaultDur,
              velocity: 100,
            },
          ].sort((a, b) => a.startStep - b.startStep),
        };
      });
      return { ...prev, tracks };
    });
  };

  const handleRemovePianoNote = (role: InstrumentRole, noteId: string) => {
    setGroove((prev) => ({
      ...prev,
      tracks: prev.tracks.map((t) =>
        t.id === role ? { ...t, notes: t.notes.filter((n) => n.id !== noteId) } : t
      ),
    }));
  };

  const handlePreviewNote = (role: InstrumentRole, pitch: number) => {
    void synthEngine.previewNote(role, pitch, 98);
  };

  const handleExportFullMidi = () => {
    const filename = downloadFullMidi(groove);
    const activeCount = groove.tracks.filter((t) => t.enabled && !t.muted).length;
    showToast(`Exported ${filename} (${activeCount} tracks · ${groove.config.bpm} BPM)`);
  };

  const handleExportTrack = (track: TrackData) => {
    const filename = downloadTrackMidi(groove, track);
    showToast(`Exported stem ${filename}`);
  };

  const handleExportZip = async () => {
    const zipName = await downloadStemsZip(groove);
    showToast(`Exported full arrangement + stems archive: ${zipName}`);
  };

  const selectedTrack =
    groove.tracks.find((t) => t.id === selectedTrackId) ?? groove.tracks[0];
  const genreName = GENRES[groove.config.genre].name;

  return (
    <div className="app-shell">
      <TransportBar
        config={groove.config}
        isPlaying={isPlaying}
        currentStep={currentStep}
        metronome={metronome}
        onTogglePlay={() => void handleTogglePlay()}
        onToggleMetronome={handleToggleMetronome}
        onChangeBpm={handleChangeBpm}
        onChangeKey={(rootKey) => applyConfigChange({ rootKey }, true)}
        onChangeScale={(scale: ScaleId) => applyConfigChange({ scale }, true)}
        onChangeBars={(bars) => applyConfigChange({ bars }, true)}
        onRegenerateAll={handleRegenerateAll}
        onExportFullMidi={handleExportFullMidi}
        onExportZip={() => void handleExportZip()}
      />

      <div className="workspace-grid">
        <GenreSidebar
          config={groove.config}
          tracks={groove.tracks}
          onSelectGenre={handleSelectGenre}
          onSelectSubStyle={handleSelectSubStyle}
          onChangeBpm={handleChangeBpm}
          onChangeSwing={(swing) => applyConfigChange({ swing }, false)}
          onChangeHumanize={(humanize) => applyConfigChange({ humanize }, false)}
          onChangeSpice={(spice) => applyConfigChange({ spice }, true)}
          onToggleTrackEnabled={handleToggleTrackEnabled}
        />

        <main className="studio-main studio-scroll" aria-label={`${genreName} MIDI arrangement`}>
          <ChordTimeline
            chords={groove.chords}
            bars={groove.config.bars}
            currentStep={currentStep}
            isPlaying={isPlaying}
            onRerollChords={handleRerollChords}
          />

          <TrackRack
            tracks={groove.tracks}
            bars={groove.config.bars}
            selectedTrackId={selectedTrack.id}
            currentStep={currentStep}
            isPlaying={isPlaying}
            onSelectTrack={setSelectedTrackId}
            onToggleMute={handleToggleMute}
            onToggleSolo={handleToggleSolo}
            onToggleLock={handleToggleLock}
            onRegenerateTrack={handleRegenerateTrack}
            onChangeComplexity={handleChangeComplexity}
            onChangeVolume={handleChangeVolume}
            onChangeOctave={handleChangeOctave}
            onChangeGmProgram={handleChangeGmProgram}
            onExportTrack={handleExportTrack}
          />

          <PianoRoll
            track={selectedTrack}
            config={groove.config}
            currentStep={currentStep}
            isPlaying={isPlaying}
            onToggleNote={handleTogglePianoNote}
            onRemoveNote={handleRemovePianoNote}
            onPreviewNote={handlePreviewNote}
            onRegenerateTrack={handleRegenerateTrack}
            onExportTrack={handleExportTrack}
          />
        </main>
      </div>

      {toastMessage && (
        <div className="studio-toast" role="status" aria-live="polite">
          <CheckCircle2 size={16} color="#10b981" />
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
}

export default App;
