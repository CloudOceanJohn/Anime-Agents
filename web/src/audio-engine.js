/**
 * WebAudio Notification Chimes + Procedural Anime Lo-Fi / 8-bit Office Radio.
 * Zero external audio assets — pure WebAudio synthesis with deterministic shareable song seeds!
 */

function hashSeed(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h || 1337;
}

function makeRng(seedStr) {
  let s = hashSeed(String(seedStr || 'ANIME-HQ-2026'));
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function midiToFreq(m) {
  return 440 * Math.pow(2, (m - 69) / 12);
}

const MOOD_PRESETS = {
  sunny: {
    label: '☀️ 晴空 Lo-Fi',
    bpm: 84,
    wave: 'triangle',
    bassWave: 'sine',
    scale: [60, 62, 64, 67, 69, 72, 74, 76], // C major pentatonic
    chords: [
      [48, 55, 59, 64], // Cmaj7
      [45, 52, 55, 60], // Am7
      [41, 48, 52, 57], // Fmaj7
      [43, 50, 53, 59], // G7
    ],
  },
  sunset: {
    label: '🌇 日落爵士',
    bpm: 76,
    wave: 'sine',
    bassWave: 'triangle',
    scale: [58, 60, 62, 65, 67, 70, 72, 74], // Bb major pentatonic
    chords: [
      [46, 53, 57, 62], // Bbmaj7
      [43, 50, 53, 58], // Gm7
      [48, 55, 58, 62], // Cm9
      [41, 48, 51, 57], // F9
    ],
  },
  cyber: {
    label: '🌙 赛博合成器',
    bpm: 102,
    wave: 'sawtooth',
    bassWave: 'sawtooth',
    scale: [57, 60, 62, 64, 67, 69, 72, 76], // A minor
    chords: [
      [45, 52, 57, 60], // Am
      [41, 48, 53, 57], // F
      [48, 55, 60, 64], // C
      [43, 50, 55, 59], // G
    ],
  },
  turbo: {
    label: '⚡ 8-bit 狂敲电台',
    bpm: 132,
    wave: 'square',
    bassWave: 'triangle',
    scale: [60, 62, 64, 67, 69, 72, 74, 76, 79],
    chords: [
      [48, 52, 55],
      [43, 47, 50],
      [45, 48, 52],
      [41, 45, 48],
    ],
  },
};

export const RADIO_MOODS = Object.entries(MOOD_PRESETS).map(([id, v]) => ({ id, label: v.label }));

export class AnimeAudioEngine {
  constructor() {
    this.ctx = null;
    this.soundEnabled = true;
    this.soundVolume = 0.6;
    this.radioPlaying = false;
    this.radioMood = 'sunny';
    this.radioVolume = 0.25;
    this.radioSeed = 'ANIME-HQ-2026';
    this._timer = null;
    this._step = 0;
    this._melody = [];
    this._rebuildPattern();
  }

  _ensureCtx() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  configure({ soundEnabled, soundVolume, radioMood, radioVolume, radioSeed } = {}) {
    if (typeof soundEnabled === 'boolean') this.soundEnabled = soundEnabled;
    if (typeof soundVolume === 'number') this.soundVolume = Math.max(0, Math.min(1, soundVolume));
    let rebuild = false;
    if (radioMood && MOOD_PRESETS[radioMood] && radioMood !== this.radioMood) {
      this.radioMood = radioMood;
      rebuild = true;
    }
    if (typeof radioVolume === 'number') this.radioVolume = Math.max(0, Math.min(1, radioVolume));
    if (radioSeed && radioSeed !== this.radioSeed) {
      this.radioSeed = String(radioSeed);
      rebuild = true;
    }
    if (rebuild) {
      this._rebuildPattern();
      if (this.radioPlaying) {
        this.stopRadio();
        this.startRadio();
      }
    }
  }

  _rebuildPattern() {
    const preset = MOOD_PRESETS[this.radioMood] || MOOD_PRESETS.sunny;
    const rng = makeRng(`${this.radioMood}:${this.radioSeed}`);
    const steps = 32;
    this._melody = [];
    for (let i = 0; i < steps; i++) {
      if (rng() < 0.42) {
        this._melody.push(null);
      } else {
        const note = preset.scale[Math.floor(rng() * preset.scale.length)];
        this._melody.push(note);
      }
    }
  }

  _playTone(freq, startOffset, dur, { wave = 'triangle', gain = 0.14, filterHz = 2200 } = {}) {
    const ctx = this._ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime + startOffset;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(filterHz, now);

    osc.type = wave;
    osc.frequency.setValueAtTime(freq, now);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(gain, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    osc.connect(filter);
    filter.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.03);
  }

  playChime(kind = 'done') {
    if (!this.soundEnabled || this.soundVolume <= 0.01) return;
    const vol = this.soundVolume * 0.22;
    if (kind === 'permission') {
      this._playTone(880, 0, 0.14, { wave: 'sine', gain: vol, filterHz: 4000 });
      this._playTone(1318.5, 0.12, 0.22, { wave: 'triangle', gain: vol, filterHz: 4000 });
      this._playTone(880, 0.30, 0.14, { wave: 'sine', gain: vol * 0.75, filterHz: 4000 });
    } else if (kind === 'done') {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
        this._playTone(f, idx * 0.075, 0.24, { wave: 'triangle', gain: vol * 0.9, filterHz: 3500 });
      });
    } else if (kind === 'error') {
      this._playTone(311.13, 0, 0.18, { wave: 'sawtooth', gain: vol * 0.7, filterHz: 1400 });
      this._playTone(233.08, 0.16, 0.28, { wave: 'sawtooth', gain: vol * 0.7, filterHz: 1200 });
    } else if (kind === 'message') {
      this._playTone(698.46, 0, 0.09, { wave: 'sine', gain: vol * 0.75, filterHz: 3500 });
      this._playTone(932.33, 0.08, 0.15, { wave: 'sine', gain: vol * 0.75, filterHz: 3500 });
    } else if (kind === 'pet') {
      this._playTone(784, 0, 0.07, { wave: 'triangle', gain: vol * 0.6 });
      this._playTone(1174.66, 0.06, 0.12, { wave: 'triangle', gain: vol * 0.65 });
    }
  }

  startRadio() {
    if (this.radioPlaying) return;
    this._ensureCtx();
    this.radioPlaying = true;
    const preset = MOOD_PRESETS[this.radioMood] || MOOD_PRESETS.sunny;
    const stepMs = Math.round((60_000 / preset.bpm) / 2); // 8th-note grid

    const tick = () => {
      if (!this.radioPlaying) return;
      const vol = this.radioVolume * 0.16;
      if (vol > 0.002) {
        const s = this._step % 32;
        const bar = Math.floor(s / 8) % preset.chords.length;
        const chord = preset.chords[bar];

        // Pad chord on downbeat of each bar
        if (s % 8 === 0) {
          for (const n of chord) {
            this._playTone(midiToFreq(n), 0, (stepMs * 7.5) / 1000, {
              wave: 'sine',
              gain: vol * 0.42,
              filterHz: 1100,
            });
          }
        }
        // Soft bass pulse
        if (s % 4 === 0) {
          this._playTone(midiToFreq(chord[0] - 12), 0, (stepMs * 2.4) / 1000, {
            wave: preset.bassWave,
            gain: vol * 0.55,
            filterHz: 650,
          });
        }
        // Procedural melody note
        const mel = this._melody[s];
        if (mel) {
          this._playTone(midiToFreq(mel), 0, (stepMs * 1.7) / 1000, {
            wave: preset.wave,
            gain: vol * (this.radioMood === 'turbo' ? 0.52 : 0.78),
            filterHz: this.radioMood === 'cyber' ? 1800 : 2400,
          });
        }
      }
      this._step = (this._step + 1) % 32;
    };

    tick();
    this._timer = setInterval(tick, stepMs);
  }

  stopRadio() {
    this.radioPlaying = false;
    if (this._timer) {
      clearInterval(this._timer);
      this._timer = null;
    }
  }

  toggleRadio() {
    if (this.radioPlaying) this.stopRadio();
    else this.startRadio();
    return this.radioPlaying;
  }

  generateRandomSeed() {
    const words = ['SAKURA', 'NEON', 'STARLIGHT', 'MOCHA', 'WHALE', 'DRAGON', 'LOFI', 'TOKYO', 'PIXEL'];
    const a = words[Math.floor(Math.random() * words.length)];
    const n = Math.floor(100 + Math.random() * 900);
    return `${a}-${n}`;
  }
}
