import { GM_DRUMS, type MidiNote, type ProjectConfig } from '../../types/music';
import { SeededRandom } from '../prng';
import { applyGrooveFeel } from './humanize';

/**
 * Generates expressive percussion & Indian Tabla/Dholak grooves mapped to GM Channel 10.
 * Evolves across 4/8/16-bar arcs with Theka -> Lagga/Rela flourishes -> Tihai cadences
 * and polyrhythmic 3-against-4 accents for electronic/pop/hip-hop genres.
 */
export function generatePercussion(
  config: ProjectConfig,
  complexity: number,
  seed: number
): MidiNote[] {
  const rng = new SeededRandom(seed);
  const totalSteps = config.bars * 16;
  const density = complexity / 100;
  const spice = Math.max(0, Math.min(100, config.spice)) / 100;
  const notes: MidiNote[] = [];
  let seq = 0;

  const add = (pitch: number, step: number, velocity: number, dur = 0.4) => {
    if (step < 0 || step >= totalSteps - 0.02) return;
    notes.push({
      id: `prc-${seq++}`,
      pitch,
      startStep: step,
      durationSteps: dur,
      velocity: Math.max(24, Math.min(127, Math.round(velocity))),
    });
  };

  if (config.genre === 'indian') {
    const patternType = rng.pick(['tintal', 'keherwa', 'fusionSync']);

    for (let bar = 0; bar < config.bars; bar++) {
      const off = bar * 16;
      const phrasePos = bar % 4; // 0: Theka, 1: Syncopated reply, 2: Rela energy lift, 3: Tihai turnaround
      const isPhraseEnd = phrasePos === 3;
      const isLoopEnd = bar === config.bars - 1;
      const inSecondHalf = config.bars >= 8 && bar >= config.bars / 2;

      // Reserve final 6 steps of phrase-end bar for an authentic Tihai cadence when spice > 0.35
      const tihaiCut = isPhraseEnd && spice > 0.35 ? 10 : 16;

      if (patternType === 'tintal') {
        const bayanSteps = phrasePos === 2 && spice > 0.45 ? [0, 2, 4, 6, 7, 14] : [0, 2, 4, 6, 8, 14];
        for (const s of bayanSteps) {
          if (s < tihaiCut) add(GM_DRUMS.LOW_CONGA, off + s, s === 0 ? 112 : 88, 0.55);
        }
        const dayanHits: Array<[number, number, number]> = [
          [0, GM_DRUMS.OPEN_HIGH_CONGA, 104],
          [3, GM_DRUMS.HIGH_BONGO, 78],
          [4, GM_DRUMS.OPEN_HIGH_CONGA, 96],
          [8, GM_DRUMS.MUTE_HIGH_CONGA, 88], // Khali
          [10, GM_DRUMS.MUTE_HIGH_CONGA, 82],
          [11, GM_DRUMS.HIGH_BONGO, 76],
          [12, GM_DRUMS.OPEN_HIGH_CONGA, 98],
          [14, GM_DRUMS.LOW_BONGO, 90],
        ];
        for (const [s, p, v] of dayanHits) {
          if (s < tihaiCut) add(p, off + s, v);
        }
      } else if (patternType === 'keherwa') {
        for (const half of [0, 8]) {
          if (half >= tihaiCut) break;
          add(GM_DRUMS.LOW_CONGA, off + half + 0, 110, 0.5);
          add(GM_DRUMS.OPEN_HIGH_CONGA, off + half + 0, 96);
          if (half + 2 < tihaiCut) add(GM_DRUMS.LOW_BONGO, off + half + 2, 86);
          if (half + 3 < tihaiCut) add(GM_DRUMS.HIGH_BONGO, off + half + 3, 76);
          if (half + 4 < tihaiCut) add(GM_DRUMS.MUTE_HIGH_CONGA, off + half + 4, 88);
          if (half + 6 < tihaiCut) {
            add(GM_DRUMS.LOW_CONGA, off + half + 6, 94);
            add(GM_DRUMS.OPEN_HIGH_CONGA, off + half + 6, 90);
          }
          if (half + 7 < tihaiCut) add(GM_DRUMS.HIGH_BONGO, off + half + 7, 74);
        }
      } else {
        for (const s of [0, 3, 6, 10, 12]) {
          if (s < tihaiCut) add(GM_DRUMS.LOW_CONGA, off + s, s === 0 ? 110 : 88);
        }
        for (const s of [2, 4, 7, 8, 11, 14]) {
          if (s < tihaiCut) {
            add(
              s % 4 === 0 ? GM_DRUMS.OPEN_HIGH_CONGA : GM_DRUMS.HIGH_BONGO,
              off + s,
              78 + (s % 4 === 0 ? 14 : 0)
            );
          }
        }
      }

      // Bar 2 & Bar 3: expressive Tirakita / Rela 16th & 32nd-note bol flourishes!
      if ((phrasePos === 1 || phrasePos === 2 || inSecondHalf) && (density > 0.35 || spice > 0.45)) {
        const flourishSteps = phrasePos === 2 ? [1, 5, 6.5, 9, 13, 13.5, 14.5, 15] : [1, 5, 9, 13];
        for (const s of flourishSteps) {
          if (s >= tihaiCut) continue;
          if (rng.chance(0.45 + spice * 0.4)) {
            const p = s % 2 === 1 ? GM_DRUMS.MUTE_HIGH_CONGA : GM_DRUMS.HIGH_BONGO;
            add(p, off + s, 58 + rng.int(0, 22), 0.22);
          }
        }
      }

      // Dynamic ghungroo / shaker swell
      if (density > 0.35 || inSecondHalf) {
        for (let s = 0; s < tihaiCut; s += 2) {
          const swell = inSecondHalf ? 10 : 0;
          add(GM_DRUMS.SHAKER, off + s, (s % 4 === 0 ? 64 : 44) + swell, 0.28);
        }
      }

      // Authentic 3-part Tihai turnaround landing straight into Beat 1 (Sam) of the next phrase!
      if (tihaiCut < 16) {
        // Three repeating 2-step rhythmic motifs: [10, 10.5, 11], [12, 12.5, 13], [14, 14.5, 15, 15.5]
        const tihaiPhrases = [10, 12, 14];
        tihaiPhrases.forEach((base, pIdx) => {
          const boost = pIdx * 9 + (isLoopEnd ? 8 : 0);
          add(GM_DRUMS.LOW_CONGA, off + base, 88 + boost, 0.32);
          add(GM_DRUMS.OPEN_HIGH_CONGA, off + base, 86 + boost, 0.3);
          add(GM_DRUMS.MUTE_HIGH_CONGA, off + base + 0.5, 68 + boost, 0.2);
          add(GM_DRUMS.HIGH_BONGO, off + base + 1, 82 + boost, 0.25);
          if (pIdx === 2 && spice > 0.55) {
            add(GM_DRUMS.OPEN_HIGH_CONGA, off + 15.5, 110, 0.22);
          }
        });
      }
    }
  } else {
    // Non-Indian genres: evolving polyrhythmic 3-step congas, shaker swells & call-response fills
    for (let bar = 0; bar < config.bars; bar++) {
      const off = bar * 16;
      const isBBar = bar % 2 === 1;
      const isPhraseEnd = (bar + 1) % 4 === 0;
      const inSecondHalf = config.bars >= 8 && bar >= config.bars / 2;

      if (config.genre === 'edm') {
        // Dynamic 16th shaker groove with velocity wave
        for (let s = 0; s < 16; s++) {
          if (s % 2 === 1 || density > 0.5 || inSecondHalf) {
            const waveVel = s % 4 === 2 ? 84 : s % 4 === 3 ? 64 : 44;
            add(GM_DRUMS.SHAKER, off + s, waveVel, 0.25);
          }
        }
        // Polyrhythmic 3-against-4 tribal conga pattern on B bars / high spice
        if (density > 0.35 || spice > 0.4) {
          const congaSteps = isBBar && spice > 0.45 ? [3, 6, 9, 12, 14.5] : [6, 14];
          congaSteps.forEach((s, i) => {
            add(
              i % 2 === 0 ? GM_DRUMS.OPEN_HIGH_CONGA : GM_DRUMS.LOW_CONGA,
              off + s,
              72 + (i % 2) * 14,
              0.35
            );
          });
        }
      } else if (config.genre === 'hiphop') {
        for (const s of [2, 6, 10, 14]) {
          add(GM_DRUMS.SHAKER, off + s, s % 8 === 6 ? 70 : 54, 0.3);
        }
        // Syncopated trap/boom-bap woodblocks & bongos
        if (spice > 0.35) {
          const hits = isBBar ? [3, 7, 11, 13.5, 15] : [3, 11];
          hits.forEach((s, idx) => {
            add(
              idx % 2 === 0 ? GM_DRUMS.WOODBLOCK_HI : GM_DRUMS.WOODBLOCK_LO,
              off + s,
              64 + (idx % 2) * 12,
              0.25
            );
          });
        }
      } else if (config.genre === 'pop') {
        for (let s = 0; s < 16; s += 2) {
          add(GM_DRUMS.TAMBOURINE, off + s, s % 4 === 2 ? 86 : 54, 0.32);
        }
        if (density > 0.4 || spice > 0.45) {
          const bongoSteps = isBBar ? [3, 7, 10, 14, 15] : [7, 15];
          bongoSteps.forEach((s, i) => {
            add(i % 2 === 0 ? GM_DRUMS.HIGH_BONGO : GM_DRUMS.LOW_BONGO, off + s, 72 + i * 3, 0.3);
          });
        }
      } else {
        for (const s of [0, 4, 8, 12]) {
          add(GM_DRUMS.TAMBOURINE, off + s, s % 8 === 4 ? 84 : 60);
        }
        if (density > 0.35 || spice > 0.4) {
          const hits = isBBar ? [3, 6, 10, 14] : [6, 14];
          for (const s of hits) {
            add(GM_DRUMS.LOW_CONGA, off + s, 78);
          }
        }
      }

      // Phrase-end percussion sparkle
      if (isPhraseEnd && spice > 0.45) {
        add(GM_DRUMS.HIGH_BONGO, off + 13, 78, 0.25);
        add(GM_DRUMS.OPEN_HIGH_CONGA, off + 14, 88, 0.25);
        add(GM_DRUMS.LOW_CONGA, off + 15, 96, 0.35);
      }
    }
  }

  return applyGrooveFeel(notes, totalSteps, config.swing, config.humanize, true, rng);
}
