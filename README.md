# MyOwnDJ

**Algorithmic Multi-Track MIDI Loop Generator for Logic Pro & DAWs**

Live App: https://kishormn.github.io/myowndj/

## Features

- **5 Genre Engines + Sub-Styles:** EDM / House / Techno, Hip-Hop / Trap / Lo-Fi, Pop / R&B, Rock / Indie / Cinematic, and **Indian Fusion** (Ragas `Yaman`, `Bhairav`, `Bhairavi`, `Kafi`, `Khamaj`, `Bhoopali`, `Malkauns`, `Charukeshi`, Tabla/Dholak Tintal & Keherwa grooves, Sitar/Bansuri ornaments, and Tanpura drone).
- **4, 8, or 16-Bar Grooves:** Pick Key, Scale/Raga, BPM (with Tap Tempo), Swing, and Humanize, then lock favorite tracks and regenerate individual instruments without losing the rest of your groove.
- **Live Browser Audio Preview:** Built-in Tone.js multi-instrument synthesis with real-time Mute, Solo, Volume, Metronome, and interactive Piano Roll editing.
- **Logic Pro-Ready SMF Type 1 Export (`480 PPQN`):**
  - Conductor track embeds exact BPM, time signature, and key signature.
  - Separate named tracks with General MIDI Program Changes and **Channel 10 GM Drum/Percussion mapping**.
  - Download combined multi-track `.mid`, single-track stem `.mid`, or all stems as `.zip`.

## Local Development

```bash
npm install
npm run dev
```

## Testing & Production Build

```bash
npm test
npm run lint
npm run build
```
