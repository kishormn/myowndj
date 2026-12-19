import * as Tone from 'tone';
import {
  GM_DRUMS,
  type GeneratedGroove,
  type InstrumentRole,
  type TrackData,
} from '../types/music';
import { TRACK_ORDER } from '../engine/genres';

type PlayheadListener = (currentStep: number, isPlaying: boolean) => void;

/**
 * Multi-instrument Web Audio / Tone.js studio playback engine.
 * Synthesizes all 7 instrument tracks (including GM Drums & Indian Tabla/Sitar/Tanpura voices)
 * with zero external sample latency, real-time Mute/Solo/Volume, and smooth playhead sync.
 */
class StudioSynthEngine {
  private initialized = false;
  private isPlaying = false;
  private currentGroove: GeneratedGroove | null = null;
  private scheduledEvents: number[] = [];
  private rafId: number | null = null;
  private listener: PlayheadListener | null = null;
  private metronomeEnabled = false;

  // Audio buses
  private masterLimiter: Tone.Limiter | null = null;
  private reverb: Tone.Reverb | null = null;
  private trackGains: Partial<Record<InstrumentRole, Tone.Gain>> = {};

  // Drum & Percussion voices
  private kickSynth: Tone.MembraneSynth | null = null;
  private snareNoise: Tone.NoiseSynth | null = null;
  private snareBody: Tone.MembraneSynth | null = null;
  private hatSynth: Tone.NoiseSynth | null = null;
  private hatFilter: Tone.Filter | null = null;
  private openHatSynth: Tone.NoiseSynth | null = null;
  private tomSynth: Tone.MembraneSynth | null = null;
  private bayanSynth: Tone.MembraneSynth | null = null;
  private dayanSynth: Tone.MembraneSynth | null = null;
  private shakerSynth: Tone.NoiseSynth | null = null;
  private metroSynth: Tone.Synth | null = null;

  // Pitched voices
  private bassSynth: Tone.MonoSynth | null = null;
  private chordSynth: Tone.PolySynth | null = null;
  private melodySynth: Tone.PolySynth<Tone.FMSynth> | null = null;
  private arpSynth: Tone.PolySynth | null = null;
  private padSynth: Tone.PolySynth | null = null;

  async ensureStarted(): Promise<void> {
    await Tone.start();
    if (this.initialized) return;

    this.masterLimiter = new Tone.Limiter(-1.5).toDestination();
    this.reverb = new Tone.Reverb({ decay: 1.9, wet: 0.24 }).connect(this.masterLimiter);

    for (const role of TRACK_ORDER) {
      const gain = new Tone.Gain(0.8);
      if (role === 'chords' || role === 'melody' || role === 'arp' || role === 'pad') {
        gain.connect(this.reverb);
      } else {
        gain.connect(this.masterLimiter);
      }
      this.trackGains[role] = gain;
    }

    const drumBus = this.trackGains.drums!;
    const percBus = this.trackGains.percussion!;

    // Drums
    this.kickSynth = new Tone.MembraneSynth({
      pitchDecay: 0.055,
      octaves: 5.5,
      oscillator: { type: 'sine' },
      envelope: { attack: 0.002, decay: 0.28, sustain: 0.01, release: 0.14 },
    }).connect(drumBus);

    this.snareNoise = new Tone.NoiseSynth({
      noise: { type: 'white' },
      envelope: { attack: 0.002, decay: 0.14, sustain: 0, release: 0.06 },
    });
    const snareFilter = new Tone.Filter(1800, 'highpass').connect(drumBus);
    this.snareNoise.connect(snareFilter);

    this.snareBody = new Tone.MembraneSynth({
      pitchDecay: 0.02,
      octaves: 2,
      envelope: { attack: 0.001, decay: 0.1, sustain: 0, release: 0.05 },
    }).connect(drumBus);

    this.hatFilter = new Tone.Filter(6800, 'highpass').connect(drumBus);
    this.hatSynth = new Tone.NoiseSynth({
      noise: { type: 'white' },
      envelope: { attack: 0.001, decay: 0.045, sustain: 0, release: 0.02 },
    }).connect(this.hatFilter);

    this.openHatSynth = new Tone.NoiseSynth({
      noise: { type: 'white' },
      envelope: { attack: 0.002, decay: 0.24, sustain: 0, release: 0.08 },
    }).connect(this.hatFilter);

    this.tomSynth = new Tone.MembraneSynth({
      pitchDecay: 0.04,
      octaves: 2.5,
      envelope: { attack: 0.002, decay: 0.2, sustain: 0, release: 0.1 },
    }).connect(drumBus);

    // Percussion & Indian Tabla/Bayan/Dayan
    this.bayanSynth = new Tone.MembraneSynth({
      pitchDecay: 0.075,
      octaves: 2.6,
      oscillator: { type: 'sine' },
      envelope: { attack: 0.004, decay: 0.26, sustain: 0.02, release: 0.14 },
    }).connect(percBus);

    this.dayanSynth = new Tone.MembraneSynth({
      pitchDecay: 0.02,
      octaves: 1.4,
      oscillator: { type: 'triangle' },
      envelope: { attack: 0.002, decay: 0.15, sustain: 0, release: 0.09 },
    }).connect(percBus);

    const shakerFilter = new Tone.Filter(5200, 'bandpass').connect(percBus);
    this.shakerSynth = new Tone.NoiseSynth({
      noise: { type: 'pink' },
      envelope: { attack: 0.004, decay: 0.055, sustain: 0, release: 0.03 },
    }).connect(shakerFilter);

    // Metronome
    this.metroSynth = new Tone.Synth({
      oscillator: { type: 'triangle' },
      envelope: { attack: 0.001, decay: 0.04, sustain: 0, release: 0.02 },
    }).connect(this.masterLimiter);
    this.metroSynth.volume.value = -10;

    // Bass / 808
    this.bassSynth = new Tone.MonoSynth({
      oscillator: { type: 'sawtooth' },
      filter: { Q: 2.5, type: 'lowpass', rolloff: -24 },
      envelope: { attack: 0.008, decay: 0.25, sustain: 0.65, release: 0.18 },
      filterEnvelope: {
        attack: 0.005,
        decay: 0.18,
        sustain: 0.25,
        release: 0.2,
        baseFrequency: 110,
        octaves: 2.4,
      },
    }).connect(this.trackGains.bass!);

    // Chords / Rhodes Keys
    this.chordSynth = new Tone.PolySynth(Tone.Synth, {
      oscillator: { type: 'triangle' },
      envelope: { attack: 0.015, decay: 0.45, sustain: 0.35, release: 0.65 },
    }).connect(this.trackGains.chords!);
    this.chordSynth.maxPolyphony = 16;
    this.chordSynth.volume.value = -6;

    // Lead / Sitar / Synth
    this.melodySynth = new Tone.PolySynth(Tone.FMSynth, {
      harmonicity: 2.5,
      modulationIndex: 4.5,
      oscillator: { type: 'triangle' },
      modulation: { type: 'sine' },
      envelope: { attack: 0.01, decay: 0.35, sustain: 0.35, release: 0.4 },
      modulationEnvelope: { attack: 0.008, decay: 0.22, sustain: 0.15, release: 0.25 },
    }).connect(this.trackGains.melody!);
    this.melodySynth.maxPolyphony = 10;
    this.melodySynth.volume.value = -5;

    // Arp / Pluck
    this.arpSynth = new Tone.PolySynth(Tone.Synth, {
      oscillator: { type: 'fatsawtooth', count: 2, spread: 14 },
      envelope: { attack: 0.005, decay: 0.18, sustain: 0.08, release: 0.22 },
    }).connect(this.trackGains.arp!);
    this.arpSynth.maxPolyphony = 12;
    this.arpSynth.volume.value = -9;

    // Pad / Strings / Tanpura Drone
    this.padSynth = new Tone.PolySynth(Tone.Synth, {
      oscillator: { type: 'fatsawtooth', count: 3, spread: 24 },
      envelope: { attack: 0.38, decay: 0.6, sustain: 0.65, release: 1.2 },
    });
    const padFilter = new Tone.Filter(1450, 'lowpass').connect(this.trackGains.pad!);
    this.padSynth.connect(padFilter);
    this.padSynth.maxPolyphony = 12;
    this.padSynth.volume.value = -11;

    this.initialized = true;
  }

  setPlayheadListener(cb: PlayheadListener | null): void {
    this.listener = cb;
  }

  setMetronome(enabled: boolean): void {
    this.metronomeEnabled = enabled;
    if (this.currentGroove) {
      this.rescheduleCurrentGroove();
    }
  }

  /** Updates live per-track mute, solo, enable, and volume without interrupting playback */
  syncMix(tracks: TrackData[]): void {
    if (!this.initialized) return;
    const anySolo = tracks.some((t) => t.enabled && t.solo);
    for (const track of tracks) {
      const gain = this.trackGains[track.id];
      if (!gain) continue;
      const audible = track.enabled && (anySolo ? track.solo : !track.muted);
      const target = audible ? Math.max(0, Math.min(1.2, track.volume)) : 0;
      gain.gain.rampTo(target, 0.025);
    }
  }

  /** Updates transport BPM smoothly in real time */
  setBpm(bpm: number): void {
    Tone.getTransport().bpm.rampTo(Math.max(50, Math.min(200, bpm)), 0.05);
  }

  /** Loads and schedules a generated groove onto the Tone.Transport loop */
  loadGroove(groove: GeneratedGroove): void {
    this.currentGroove = groove;
    if (!this.initialized) return;
    this.tuneVoicesForGenre(groove);
    this.syncMix(groove.tracks);
    this.rescheduleCurrentGroove();
  }

  private tuneVoicesForGenre(groove: GeneratedGroove): void {
    if (!this.melodySynth || !this.bassSynth) return;
    const isIndian = groove.config.genre === 'indian';
    // Give Sitar/Indian fusion melody a resonant plucked FM shimmer
    this.melodySynth.set({
      harmonicity: isIndian ? 3.01 : 2,
      modulationIndex: isIndian ? 8.5 : 3.2,
      envelope: {
        attack: isIndian ? 0.006 : 0.015,
        decay: isIndian ? 0.42 : 0.3,
        sustain: isIndian ? 0.18 : 0.42,
        release: isIndian ? 0.5 : 0.35,
      },
    });
    // Subbier low-pass for Trap/Indian 808s
    const bassFreq = groove.config.genre === 'hiphop' || isIndian ? 85 : 140;
    this.bassSynth.filterEnvelope.baseFrequency = bassFreq;
  }

  private clearScheduled(): void {
    const transport = Tone.getTransport();
    for (const id of this.scheduledEvents) {
      transport.clear(id);
    }
    this.scheduledEvents = [];
  }

  private rescheduleCurrentGroove(): void {
    const groove = this.currentGroove;
    if (!groove || !this.initialized) return;

    this.clearScheduled();
    const transport = Tone.getTransport();
    transport.bpm.value = groove.config.bpm;
    transport.loop = true;
    transport.loopStart = 0;
    transport.loopEnd = `${groove.config.bars}:0:0`;

    const secPer16th = (60 / groove.config.bpm) / 4;

    // Optional metronome clicks
    if (this.metronomeEnabled) {
      for (let beat = 0; beat < groove.config.bars * 4; beat++) {
        const bar = Math.floor(beat / 4);
        const beatInBar = beat % 4;
        const pos = `${bar}:${beatInBar}:0`;
        const id = transport.schedule((time) => {
          this.metroSynth?.triggerAttackRelease(beatInBar === 0 ? 'G5' : 'C5', '32n', time, 0.45);
        }, pos);
        this.scheduledEvents.push(id);
      }
    }

    for (const track of groove.tracks) {
      for (const note of track.notes) {
        // Convert 16th-note step (including fractional swing/humanize) into Tone ticks
        // Tone.Transport PPQ defaults to 192 ticks per quarter => 48 ticks per 16th step
        const ppq = transport.PPQ;
        const tickPos = Math.max(0, Math.round(note.startStep * (ppq / 4)));
        const durSec = Math.max(0.03, note.durationSteps * secPer16th);
        const vel = Math.max(0.08, Math.min(1, note.velocity / 127));

        const id = transport.schedule((time) => {
          this.triggerTrackNote(track.id, note.pitch, durSec, time, vel);
        }, `${tickPos}i`);

        this.scheduledEvents.push(id);
      }
    }
  }

  private triggerTrackNote(
    role: InstrumentRole,
    pitch: number,
    durSec: number,
    time: number,
    vel: number
  ): void {
    if (role === 'drums') {
      this.triggerDrumHit(pitch, time, vel);
      return;
    }
    if (role === 'percussion') {
      this.triggerPercussionHit(pitch, time, vel);
      return;
    }

    const freq = Tone.Frequency(pitch, 'midi').toFrequency();
    const safeDur = Math.max(0.04, Math.min(durSec, 6));

    switch (role) {
      case 'bass':
        this.bassSynth?.triggerAttackRelease(freq, safeDur, time, vel * 0.9);
        break;
      case 'chords':
        this.chordSynth?.triggerAttackRelease(freq, safeDur, time, vel * 0.65);
        break;
      case 'melody':
        this.melodySynth?.triggerAttackRelease(freq, safeDur, time, vel * 0.78);
        break;
      case 'arp':
        this.arpSynth?.triggerAttackRelease(freq, Math.min(safeDur, 0.35), time, vel * 0.65);
        break;
      case 'pad':
        this.padSynth?.triggerAttackRelease(freq, safeDur, time, vel * 0.55);
        break;
    }
  }

  private triggerDrumHit(pitch: number, time: number, vel: number): void {
    switch (pitch) {
      case GM_DRUMS.KICK:
        this.kickSynth?.triggerAttackRelease('C1', '8n', time, vel);
        break;
      case GM_DRUMS.SNARE:
      case GM_DRUMS.ELECTRIC_SNARE:
        this.snareNoise?.triggerAttackRelease('16n', time, vel * 0.72);
        this.snareBody?.triggerAttackRelease('D2', '16n', time, vel * 0.65);
        break;
      case GM_DRUMS.CLAP:
        this.snareNoise?.triggerAttackRelease('16n', time, vel * 0.68);
        break;
      case GM_DRUMS.RIMSHOT:
        this.snareBody?.triggerAttackRelease('G3', '32n', time, vel * 0.5);
        break;
      case GM_DRUMS.CLOSED_HAT:
      case GM_DRUMS.PEDAL_HAT:
        this.hatSynth?.triggerAttackRelease('32n', time, vel * 0.32);
        break;
      case GM_DRUMS.OPEN_HAT:
      case GM_DRUMS.CRASH:
      case GM_DRUMS.RIDE:
        this.openHatSynth?.triggerAttackRelease('8n', time, vel * 0.38);
        break;
      case GM_DRUMS.LOW_TOM:
        this.tomSynth?.triggerAttackRelease('F2', '8n', time, vel * 0.8);
        break;
      case GM_DRUMS.MID_TOM:
        this.tomSynth?.triggerAttackRelease('A2', '8n', time, vel * 0.8);
        break;
      case GM_DRUMS.HIGH_TOM:
        this.tomSynth?.triggerAttackRelease('D3', '8n', time, vel * 0.8);
        break;
      default:
        this.hatSynth?.triggerAttackRelease('32n', time, vel * 0.25);
        break;
    }
  }

  private triggerPercussionHit(pitch: number, time: number, vel: number): void {
    switch (pitch) {
      case GM_DRUMS.LOW_CONGA:
        // Deep Tabla Bayan (Ghe / Dha)
        this.bayanSynth?.triggerAttackRelease('G1', '8n', time, vel * 0.9);
        break;
      case GM_DRUMS.LOW_BONGO:
        this.bayanSynth?.triggerAttackRelease('C2', '16n', time, vel * 0.8);
        break;
      case GM_DRUMS.OPEN_HIGH_CONGA:
        // Resonant Tabla Dayan (Na / Ta)
        this.dayanSynth?.triggerAttackRelease('D3', '16n', time, vel * 0.82);
        break;
      case GM_DRUMS.MUTE_HIGH_CONGA:
        // Muted Tabla Tin / Te
        this.dayanSynth?.triggerAttackRelease('F3', '32n', time, vel * 0.65);
        break;
      case GM_DRUMS.HIGH_BONGO:
        this.dayanSynth?.triggerAttackRelease('A3', '32n', time, vel * 0.72);
        break;
      case GM_DRUMS.WOODBLOCK_HI:
        this.dayanSynth?.triggerAttackRelease('E4', '32n', time, vel * 0.6);
        break;
      case GM_DRUMS.WOODBLOCK_LO:
        this.dayanSynth?.triggerAttackRelease('C4', '32n', time, vel * 0.6);
        break;
      case GM_DRUMS.SHAKER:
      case GM_DRUMS.TAMBOURINE:
      default:
        this.shakerSynth?.triggerAttackRelease('32n', time, vel * 0.35);
        break;
    }
  }

  /** Auditions a single note immediately (e.g. clicking a key or note in the Piano Roll) */
  async previewNote(role: InstrumentRole, pitch: number, velocity = 96): Promise<void> {
    await this.ensureStarted();
    this.triggerTrackNote(role, pitch, 0.28, Tone.now(), velocity / 127);
  }

  async play(groove: GeneratedGroove): Promise<void> {
    await this.ensureStarted();
    this.loadGroove(groove);
    const transport = Tone.getTransport();
    if (transport.state !== 'started') {
      transport.position = 0;
      transport.start('+0.04');
    }
    this.isPlaying = true;
    this.startPlayheadLoop();
  }

  stop(): void {
    const transport = Tone.getTransport();
    transport.stop();
    transport.position = 0;
    this.isPlaying = false;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.listener?.(0, false);
  }

  async togglePlay(groove: GeneratedGroove): Promise<boolean> {
    if (this.isPlaying) {
      this.stop();
      return false;
    }
    await this.play(groove);
    return true;
  }

  private startPlayheadLoop(): void {
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    const tick = () => {
      if (!this.isPlaying || !this.currentGroove) return;
      const transport = Tone.getTransport();
      const totalSteps = this.currentGroove.config.bars * 16;
      const stepFromTicks = (transport.ticks / (transport.PPQ / 4)) % totalSteps;
      this.listener?.(stepFromTicks < 0 ? 0 : stepFromTicks, true);
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }
}

export const synthEngine = new StudioSynthEngine();
