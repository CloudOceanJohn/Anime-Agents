/**
 * WebAudio Notification Chimes + Rich Procedural Anime Studio Office Radio (BGM Engine v2).
 *
 * Features (zero external audio dependencies):
 * - Chris Wilson look-ahead WebAudio clock scheduler (AudioContext.currentTime + 160ms window)
 *   so note timing stays rock-solid even under heavy terminal / 60fps floor rendering load.
 * - Full 5-voice arrangement: warm filtered chord pad, groove bass, synthesized drum kit
 *   (kick + noise snare/brush + swung hi-hat), sparkling counter-melody/arp, and seeded lead.
 * - 8-bar song structure (Section A + Section B harmonic lift + bar-4/8 rhythmic fills).
 * - Scene-aware `auto` mood that smoothly shifts at bar boundaries based on live HQ activity.
 * - Automatic click-free BGM ducking whenever a completion / permission / error chime plays.
 * - Auto-resume helper respecting browser Autoplay Policy (resumes cleanly on first gesture).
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
    shortLabel: '☀️ Lo-Fi',
    bpm: 84,
    swing: 0.08,
    wave: 'triangle',
    arpWave: 'sine',
    bassWave: 'sine',
    leadFilterHz: 2300,
    padFilterHz: 1150,
    drumStyle: 'lofi',
    scale: [60, 62, 64, 67, 69, 72, 74, 76], // C major pentatonic
    chordsA: [
      [48, 55, 59, 64], // Cmaj7
      [45, 52, 55, 60], // Am7
      [41, 48, 52, 57], // Fmaj7
      [43, 50, 53, 59], // G7
    ],
    chordsB: [
      [41, 48, 52, 57], // Fmaj7
      [43, 50, 55, 59], // G6
      [45, 52, 55, 60], // Am7
      [43, 50, 53, 57], // G9sus4
    ],
  },
  sunset: {
    label: '🌇 日落爵士',
    shortLabel: '🌇 爵士',
    bpm: 76,
    swing: 0.14,
    wave: 'sine',
    arpWave: 'triangle',
    bassWave: 'triangle',
    leadFilterHz: 1900,
    padFilterHz: 950,
    drumStyle: 'jazz',
    scale: [58, 60, 62, 65, 67, 70, 72, 74], // Bb major pentatonic
    chordsA: [
      [46, 53, 57, 62], // Bbmaj7
      [43, 50, 53, 58], // Gm7
      [48, 55, 58, 62], // Cm9
      [41, 48, 51, 57], // F9
    ],
    chordsB: [
      [51, 58, 62, 65], // Ebmaj7
      [50, 57, 60, 65], // Dm7
      [48, 55, 58, 62], // Cm9
      [41, 48, 53, 57], // F13
    ],
  },
  cyber: {
    label: '🌙 赛博合成器',
    shortLabel: '🌙 赛博',
    bpm: 104,
    swing: 0.0,
    wave: 'sawtooth',
    arpWave: 'triangle',
    bassWave: 'sawtooth',
    leadFilterHz: 1850,
    padFilterHz: 1300,
    drumStyle: 'synth',
    scale: [57, 60, 62, 64, 67, 69, 72, 76], // A minor
    chordsA: [
      [45, 52, 57, 60], // Am
      [41, 48, 53, 57], // Fmaj7
      [48, 55, 60, 64], // C
      [43, 50, 55, 59], // G
    ],
    chordsB: [
      [41, 48, 53, 57], // F
      [43, 50, 55, 59], // G
      [45, 52, 57, 60], // Am
      [40, 47, 52, 56], // E7
    ],
  },
  turbo: {
    label: '⚡ 8-bit 狂敲电台',
    shortLabel: '⚡ 狂敲',
    bpm: 128,
    swing: 0.0,
    wave: 'square',
    arpWave: 'square',
    bassWave: 'triangle',
    leadFilterHz: 2800,
    padFilterHz: 1500,
    drumStyle: 'chiptune',
    scale: [60, 62, 64, 67, 69, 72, 74, 76, 79],
    chordsA: [
      [48, 52, 55, 60], // C
      [43, 47, 50, 55], // G
      [45, 48, 52, 57], // Am
      [41, 45, 48, 53], // F
    ],
    chordsB: [
      [41, 45, 48, 53], // F
      [43, 47, 50, 55], // G
      [48, 52, 55, 60], // C
      [43, 47, 50, 57], // G6
    ],
  },
};

export const RADIO_MOODS = [
  { id: 'auto', label: '✨ 智能随场景 (Auto)', shortLabel: '✨ Auto' },
  ...Object.entries(MOOD_PRESETS).map(([id, v]) => ({ id, label: v.label, shortLabel: v.shortLabel })),
];

export const VALID_RADIO_MOOD_IDS = RADIO_MOODS.map((m) => m.id);

/**
 * Pure scene-aware mood resolver so BGM responds musically to live office activity.
 */
export function computeSceneMood({
  workingCount = 0,
  turboCount = 0,
  waitingApprovalCount = 0,
  errorCount = 0,
  timeScene = 'sunny',
} = {}) {
  // Calm warm jazz when an agent needs human review / approval or hit an error
  if (waitingApprovalCount > 0 || errorCount > 0) return 'sunset';
  // High-energy turbo when bursting TPS or 3+ agents are actively coding in parallel
  if (turboCount > 0 || workingCount >= 3) return 'turbo';
  // Moderate work follows cyber night or sunlit studio vibes
  if (workingCount >= 1) {
    if (timeScene === 'cyber') return 'cyber';
    if (timeScene === 'sunset') return 'sunset';
    return 'sunny';
  }
  // All idle / chilling
  return timeScene === 'cyber' ? 'sunset' : 'sunny';
}

/**
 * Pure deterministic 8-bar (64 eighth-note steps) song builder:
 * Section A (bars 0–3, steps 0..31) + Section B (bars 4–7, steps 32..63) with arpeggio & drum fills.
 */
export function buildRadioSong(resolvedMood, seed) {
  const moodKey = MOOD_PRESETS[resolvedMood] ? resolvedMood : 'sunny';
  const preset = MOOD_PRESETS[moodKey];
  const rng = makeRng(`${moodKey}:${seed || 'ANIME-HQ-2026'}`);

  // Generate 32-step Section A lead motif
  const leadA = [];
  let lastIdx = Math.floor(rng() * preset.scale.length);
  for (let i = 0; i < 32; i++) {
    const isDownbeat = i % 8 === 0;
    const prob = isDownbeat ? 0.72 : (i % 2 === 0 ? 0.58 : 0.36);
    if (rng() > prob) {
      leadA.push(null);
    } else {
      // Smooth melodic contour (±2 scale steps) with occasional leap
      const delta = rng() < 0.78 ? (Math.floor(rng() * 5) - 2) : (Math.floor(rng() * 7) - 3);
      lastIdx = Math.max(0, Math.min(preset.scale.length - 1, lastIdx + delta));
      leadA.push(preset.scale[lastIdx]);
    }
  }

  // Generate 32-step Section B lead: lifted harmonic variation + phrase turnaround on last bar
  const leadB = [];
  for (let i = 0; i < 32; i++) {
    const baseNote = leadA[i];
    if (i >= 24) {
      // Turnaround bar: fresh closing phrase leading back into Section A
      if (rng() < 0.65) {
        const idx = Math.max(0, Math.min(preset.scale.length - 1, Math.floor(rng() * preset.scale.length)));
        leadB.push(preset.scale[idx]);
      } else {
        leadB.push(null);
      }
    } else if (baseNote && rng() < 0.7) {
      // Lift melody one scale degree brighter in Section B
      const pos = preset.scale.indexOf(baseNote);
      const nextPos = pos >= 0 ? Math.min(preset.scale.length - 1, pos + (rng() < 0.65 ? 1 : 0)) : 0;
      leadB.push(preset.scale[nextPos]);
    } else if (!baseNote && rng() < 0.35) {
      const idx = Math.floor(rng() * preset.scale.length);
      leadB.push(preset.scale[idx]);
    } else {
      leadB.push(null);
    }
  }

  const melody = [...leadA, ...leadB];
  const arpOrder = [0, 1, 2, 3, 2, 1, 3, 2];

  // Build drum hits + arp notes per step (64 steps total)
  const steps = [];
  for (let s = 0; s < 64; s++) {
    const section = s < 32 ? 'A' : 'B';
    const localStep = s % 32;
    const bar = Math.floor(localStep / 8); // 0..3
    const beatStep = s % 8; // 0..7 (8th notes in a 4/4 bar)
    const chords = section === 'A' ? preset.chordsA : preset.chordsB;
    const chord = chords[bar % chords.length];
    const isFillZone = bar === 3 && beatStep >= 5; // turnaround fill at end of Section A & B

    let kick = false;
    let snare = false;
    let hat = 0; // 0 = none, 0.4..1.0 = velocity
    if (preset.drumStyle === 'lofi') {
      kick = beatStep === 0 || beatStep === 5 || (section === 'B' && beatStep === 3 && bar % 2 === 1);
      snare = beatStep === 2 || beatStep === 6 || (isFillZone && beatStep === 7);
      hat = beatStep % 2 === 0 ? 0.65 : (section === 'B' ? 0.42 : 0.28);
    } else if (preset.drumStyle === 'jazz') {
      kick = beatStep === 0 || (section === 'B' && beatStep === 4);
      snare = beatStep === 2 || beatStep === 6 || (isFillZone && beatStep >= 6);
      hat = beatStep === 0 || beatStep === 2 || beatStep === 3 || beatStep === 4 || beatStep === 6 || beatStep === 7 ? 0.55 : 0.2;
    } else if (preset.drumStyle === 'synth') {
      kick = beatStep === 0 || beatStep === 2 || beatStep === 4 || beatStep === 6;
      snare = beatStep === 2 || beatStep === 6 || (isFillZone && beatStep >= 5);
      hat = beatStep % 2 === 1 ? 0.85 : 0.45;
    } else {
      // chiptune turbo
      kick = beatStep === 0 || beatStep === 3 || beatStep === 4 || (isFillZone && beatStep === 6);
      snare = beatStep === 2 || beatStep === 6 || (isFillZone && beatStep >= 5);
      hat = beatStep % 2 === 0 ? 0.72 : 0.55;
    }

    // Bass groove: root on downbeat + syncopated fifth/octave on step 4 & pickup step 6
    let bass = null;
    if (beatStep === 0) bass = chord[0] - 12;
    else if (beatStep === 4) bass = (section === 'B' ? chord[1] : chord[0]) - 12;
    else if (beatStep === 6 && (section === 'B' || preset.drumStyle === 'synth' || preset.drumStyle === 'chiptune')) {
      bass = chord[0] - 12 + (bar === 3 ? 2 : 0);
    }

    // Sparkling counter-melody / arpeggio (gentle on offbeats in A, fuller 8th-note motion in B)
    let arp = null;
    if (section === 'B' || beatStep % 2 === 1) {
      const chordTone = chord[arpOrder[beatStep] % chord.length];
      arp = chordTone + 12;
    }

    steps.push({
      step: s,
      section,
      bar,
      beatStep,
      chord,
      padOn: beatStep === 0,
      bass,
      arp,
      lead: melody[s],
      kick,
      snare,
      hat,
      isFill: isFillZone,
    });
  }

  return {
    mood: moodKey,
    preset,
    totalSteps: 64,
    steps,
  };
}

export class AnimeAudioEngine {
  constructor() {
    this.ctx = null;
    this._radioMasterGain = null;
    this._radioFilter = null;
    this._noiseBuffer = null;

    this.soundEnabled = true;
    this.soundVolume = 0.6;
    this.radioPlaying = false;
    this.radioEnabledPref = false;
    this.awaitingGesture = false;

    this.radioMood = 'auto'; // 'auto' | 'sunny' | 'sunset' | 'cyber' | 'turbo'
    this.resolvedMood = 'sunny';
    this._pendingResolvedMood = null;
    this.radioVolume = 0.28;
    this.radioSeed = 'ANIME-HQ-2026';

    this._sceneContext = {
      workingCount: 0,
      turboCount: 0,
      waitingApprovalCount: 0,
      errorCount: 0,
      timeScene: 'sunny',
    };

    this._schedulerTimer = null;
    this._nextStepTime = 0;
    this._step = 0;
    this._duckUntil = 0;
    this._gestureHandler = null;
    this._listeners = new Set();

    this._song = buildRadioSong(this.resolvedMood, this.radioSeed);
  }

  onChange(fn) {
    if (typeof fn === 'function') this._listeners.add(fn);
    return () => this._listeners.delete(fn);
  }

  _emitChange() {
    const st = this.getStatus();
    for (const fn of this._listeners) {
      try { fn(st); } catch {}
    }
  }

  getStatus() {
    const activePreset = MOOD_PRESETS[this.resolvedMood] || MOOD_PRESETS.sunny;
    return {
      playing: this.radioPlaying,
      awaitingGesture: this.awaitingGesture,
      enabledPref: this.radioEnabledPref,
      mood: this.radioMood,
      resolvedMood: this.resolvedMood,
      moodLabel: activePreset.label,
      moodShortLabel: activePreset.shortLabel,
      seed: this.radioSeed,
      volume: this.radioVolume,
      section: this._step < 32 ? 'A' : 'B',
      bpm: activePreset.bpm,
    };
  }

  _ensureCtx() {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
      this._radioFilter = this.ctx.createBiquadFilter();
      this._radioFilter.type = 'lowpass';
      this._radioFilter.frequency.value = 5400;

      this._radioMasterGain = this.ctx.createGain();
      this._radioMasterGain.gain.value = this._targetRadioGain();

      this._radioFilter.connect(this._radioMasterGain);
      this._radioMasterGain.connect(this.ctx.destination);
      this._noiseBuffer = this._createNoiseBuffer(this.ctx);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  _createNoiseBuffer(ctx) {
    const len = Math.floor(ctx.sampleRate * 0.28);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    return buf;
  }

  _targetRadioGain() {
    return Math.max(0.0001, Math.min(0.65, this.radioVolume * 0.42));
  }

  _syncMasterGainNow() {
    if (!this.ctx || !this._radioMasterGain) return;
    const now = this.ctx.currentTime;
    if (now < this._duckUntil) return;
    const target = this._targetRadioGain();
    try {
      this._radioMasterGain.gain.cancelScheduledValues(now);
      this._radioMasterGain.gain.setTargetAtTime(target, now, 0.04);
    } catch {}
  }

  /** Smoothly duck radio volume whenever a chime plays so chimes pop cleanly without clash. */
  duckForChime(holdSec = 0.55) {
    if (!this.radioPlaying || !this.ctx || !this._radioMasterGain) return;
    const now = this.ctx.currentTime;
    const base = this._targetRadioGain();
    const ducked = Math.max(0.0001, base * 0.22);
    this._duckUntil = now + holdSec + 0.45;
    try {
      const g = this._radioMasterGain.gain;
      g.cancelScheduledValues(now);
      g.setValueAtTime(Math.max(0.0001, g.value), now);
      g.linearRampToValueAtTime(ducked, now + 0.04);
      g.setValueAtTime(ducked, now + 0.04 + holdSec);
      g.linearRampToValueAtTime(base, now + 0.04 + holdSec + 0.42);
    } catch {}
  }

  configure({ soundEnabled, soundVolume, radioEnabled, radioMood, radioVolume, radioSeed } = {}) {
    if (typeof soundEnabled === 'boolean') this.soundEnabled = soundEnabled;
    if (typeof soundVolume === 'number') this.soundVolume = Math.max(0, Math.min(1, soundVolume));

    let rebuild = false;
    if (radioMood && VALID_RADIO_MOOD_IDS.includes(radioMood) && radioMood !== this.radioMood) {
      this.radioMood = radioMood;
      const nextResolved = radioMood === 'auto' ? computeSceneMood(this._sceneContext) : radioMood;
      if (nextResolved !== this.resolvedMood) {
        this.resolvedMood = nextResolved;
        this._pendingResolvedMood = null;
        rebuild = true;
      }
    }
    if (typeof radioVolume === 'number') {
      this.radioVolume = Math.max(0, Math.min(1, radioVolume));
      this._syncMasterGainNow();
    }
    if (radioSeed && String(radioSeed) !== this.radioSeed) {
      this.radioSeed = String(radioSeed);
      rebuild = true;
    }
    if (rebuild) {
      this._song = buildRadioSong(this.resolvedMood, this.radioSeed);
      this._emitChange();
    }

    if (typeof radioEnabled === 'boolean') {
      this.radioEnabledPref = radioEnabled;
      if (radioEnabled && !this.radioPlaying && !this.awaitingGesture) {
        this.armAutoResume();
      } else if (!radioEnabled && (this.radioPlaying || this.awaitingGesture)) {
        this.stopRadio();
      }
    }
  }

  updateSceneContext(ctxObj = {}) {
    this._sceneContext = { ...this._sceneContext, ...ctxObj };
    if (this.radioMood !== 'auto') return;
    const nextResolved = computeSceneMood(this._sceneContext);
    if (nextResolved === this.resolvedMood) {
      this._pendingResolvedMood = null;
      return;
    }
    if (!this.radioPlaying) {
      this.resolvedMood = nextResolved;
      this._song = buildRadioSong(this.resolvedMood, this.radioSeed);
      this._emitChange();
    } else {
      // Queue seamless switch on the next bar downbeat so the beat never stutters!
      this._pendingResolvedMood = nextResolved;
    }
  }

  /**
   * Respects browser Autoplay Policy: if AudioContext is already unlocked, starts immediately;
   * otherwise arms a one-shot pointerdown/keydown listener so BGM starts on first interaction.
   */
  armAutoResume() {
    if (this.radioPlaying) return;
    if (typeof window === 'undefined') return;
    const ctx = this._ensureCtx();
    if (ctx && ctx.state === 'running') {
      this.awaitingGesture = false;
      this.startRadio();
      return;
    }
    if (this.awaitingGesture) return;
    this.awaitingGesture = true;
    this._detachGestureListener();
    const unlock = () => {
      this._detachGestureListener();
      if (!this.radioEnabledPref) {
        this.awaitingGesture = false;
        this._emitChange();
        return;
      }
      this.awaitingGesture = false;
      this.startRadio();
    };
    this._gestureHandler = unlock;
    window.addEventListener('pointerdown', unlock, { once: true, capture: true });
    window.addEventListener('keydown', unlock, { once: true, capture: true });
    this._emitChange();
  }

  _detachGestureListener() {
    if (!this._gestureHandler || typeof window === 'undefined') return;
    window.removeEventListener('pointerdown', this._gestureHandler, { capture: true });
    window.removeEventListener('keydown', this._gestureHandler, { capture: true });
    this._gestureHandler = null;
  }

  _scheduleToneAt(when, freq, dur, {
    wave = 'triangle',
    gain = 0.14,
    filterHz = 2200,
    attack = 0.014,
    dest = null,
    detune = 0,
  } = {}) {
    const ctx = this._ensureCtx();
    if (!ctx) return;
    const targetDest = dest || ctx.destination;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(filterHz, when);

    osc.type = wave;
    osc.frequency.setValueAtTime(freq, when);
    if (detune) osc.detune.setValueAtTime(detune, when);

    const safeGain = Math.max(0.0001, gain);
    g.gain.setValueAtTime(0.0001, when);
    g.gain.linearRampToValueAtTime(safeGain, when + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, when + Math.max(attack + 0.02, dur));

    osc.connect(filter);
    filter.connect(g);
    g.connect(targetDest);
    osc.start(when);
    osc.stop(when + dur + 0.04);
  }

  _scheduleKick(when, gain) {
    const ctx = this.ctx;
    if (!ctx || !this._radioFilter) return;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(132, when);
    osc.frequency.exponentialRampToValueAtTime(42, when + 0.09);
    g.gain.setValueAtTime(Math.max(0.0001, gain), when);
    g.gain.exponentialRampToValueAtTime(0.0001, when + 0.16);
    osc.connect(g);
    g.connect(this._radioFilter);
    osc.start(when);
    osc.stop(when + 0.18);
  }

  _scheduleSnare(when, gain, crisp = false) {
    const ctx = this.ctx;
    if (!ctx || !this._radioFilter || !this._noiseBuffer) return;
    // Filtered noise burst
    const src = ctx.createBufferSource();
    src.buffer = this._noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(crisp ? 2400 : 1650, when);
    bp.Q.setValueAtTime(0.9, when);
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(Math.max(0.0001, gain * 0.7), when);
    ng.gain.exponentialRampToValueAtTime(0.0001, when + (crisp ? 0.12 : 0.15));
    src.connect(bp);
    bp.connect(ng);
    ng.connect(this._radioFilter);
    src.start(when);
    src.stop(when + 0.18);

    // Subtle body tone
    this._scheduleToneAt(when, 185, 0.09, {
      wave: 'triangle',
      gain: gain * 0.35,
      filterHz: 700,
      attack: 0.004,
      dest: this._radioFilter,
    });
  }

  _scheduleHiHat(when, gain) {
    const ctx = this.ctx;
    if (!ctx || !this._radioFilter || !this._noiseBuffer) return;
    const src = ctx.createBufferSource();
    src.buffer = this._noiseBuffer;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(7200, when);
    const g = ctx.createGain();
    g.gain.setValueAtTime(Math.max(0.0001, gain), when);
    g.gain.exponentialRampToValueAtTime(0.0001, when + 0.045);
    src.connect(hp);
    hp.connect(g);
    g.connect(this._radioFilter);
    src.start(when);
    src.stop(when + 0.06);
  }

  _playChimeTone(freq, startOffset, dur, opts = {}) {
    const ctx = this._ensureCtx();
    if (!ctx) return;
    this._scheduleToneAt(ctx.currentTime + startOffset, freq, dur, { ...opts, dest: ctx.destination });
  }

  playChime(kind = 'done') {
    if (!this.soundEnabled || this.soundVolume <= 0.01) return;
    this.duckForChime(kind === 'permission' ? 0.62 : 0.50);
    const vol = this.soundVolume * 0.22;
    if (kind === 'permission') {
      this._playChimeTone(880, 0, 0.14, { wave: 'sine', gain: vol, filterHz: 4000 });
      this._playChimeTone(1318.5, 0.12, 0.22, { wave: 'triangle', gain: vol, filterHz: 4000 });
      this._playChimeTone(880, 0.30, 0.14, { wave: 'sine', gain: vol * 0.75, filterHz: 4000 });
    } else if (kind === 'done') {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
        this._playChimeTone(f, idx * 0.075, 0.24, { wave: 'triangle', gain: vol * 0.9, filterHz: 3500 });
      });
    } else if (kind === 'error') {
      this._playChimeTone(311.13, 0, 0.18, { wave: 'sawtooth', gain: vol * 0.7, filterHz: 1400 });
      this._playChimeTone(233.08, 0.16, 0.28, { wave: 'sawtooth', gain: vol * 0.7, filterHz: 1200 });
    } else if (kind === 'message') {
      this._playChimeTone(698.46, 0, 0.09, { wave: 'sine', gain: vol * 0.75, filterHz: 3500 });
      this._playChimeTone(932.33, 0.08, 0.15, { wave: 'sine', gain: vol * 0.75, filterHz: 3500 });
    } else if (kind === 'pet') {
      this._playChimeTone(784, 0, 0.07, { wave: 'triangle', gain: vol * 0.6 });
      this._playChimeTone(1174.66, 0.06, 0.12, { wave: 'triangle', gain: vol * 0.65 });
    }
  }

  _scheduleStep(stepIdx, when, stepDur) {
    // Seamless bar-boundary scene mood transition in Auto mode
    if (stepIdx % 8 === 0 && this._pendingResolvedMood && this._pendingResolvedMood !== this.resolvedMood) {
      this.resolvedMood = this._pendingResolvedMood;
      this._pendingResolvedMood = null;
      this._song = buildRadioSong(this.resolvedMood, this.radioSeed);
      this._emitChange();
    }

    const song = this._song;
    const preset = song.preset;
    const st = song.steps[stepIdx % song.totalSteps];
    const dest = this._radioFilter;
    if (!dest) return;

    // Apply subtle swing delay on off-beat eighth notes
    const swingOffset = (st.beatStep % 2 === 1 && preset.swing > 0) ? stepDur * preset.swing : 0;
    const t = when + swingOffset;

    // 1. Lush warm chord pad on each bar downbeat (subtle detune for stereo warmth)
    if (st.padOn) {
      const padDur = stepDur * 7.6;
      const padVol = st.section === 'B' ? 0.14 : 0.115;
      for (let i = 0; i < st.chord.length; i++) {
        this._scheduleToneAt(t, midiToFreq(st.chord[i]), padDur, {
          wave: 'sine',
          gain: padVol,
          filterHz: preset.padFilterHz,
          attack: 0.07,
          detune: i % 2 === 0 ? -4 : 4,
          dest,
        });
      }
    }

    // 2. Groove bass voice
    if (st.bass !== null) {
      this._scheduleToneAt(t, midiToFreq(st.bass), stepDur * 2.1, {
        wave: preset.bassWave,
        gain: 0.24,
        filterHz: 620,
        attack: 0.012,
        dest,
      });
    }

    // 3. Percussion layer (Kick + Snare/Brush + Hi-Hat)
    if (st.kick) this._scheduleKick(t, st.isFill ? 0.28 : 0.34);
    if (st.snare) this._scheduleSnare(t, st.isFill ? 0.18 : 0.22, preset.drumStyle === 'synth' || preset.drumStyle === 'chiptune');
    if (st.hat > 0) this._scheduleHiHat(t, 0.085 * st.hat);

    // 4. Sparkling counter-melody / arpeggio voice
    if (st.arp !== null) {
      this._scheduleToneAt(t, midiToFreq(st.arp), stepDur * 1.15, {
        wave: preset.arpWave,
        gain: st.section === 'B' ? 0.095 : 0.055,
        filterHz: preset.leadFilterHz * 0.9,
        attack: 0.012,
        dest,
      });
    }

    // 5. Expressive lead melody voice
    if (st.lead !== null) {
      const leadGain = this.resolvedMood === 'turbo' ? 0.16 : 0.22;
      this._scheduleToneAt(t, midiToFreq(st.lead), stepDur * 1.85, {
        wave: preset.wave,
        gain: leadGain,
        filterHz: preset.leadFilterHz,
        attack: 0.016,
        dest,
      });
    }
  }

  startRadio() {
    if (this.radioPlaying) return;
    const ctx = this._ensureCtx();
    if (!ctx) return;
    this._detachGestureListener();
    this.awaitingGesture = false;
    this.radioPlaying = true;
    this.radioEnabledPref = true;
    this._syncMasterGainNow();

    this._nextStepTime = ctx.currentTime + 0.05;
    const lookAheadSec = 0.16;

    const scheduleLoop = () => {
      if (!this.radioPlaying || !this.ctx) return;
      // Guard against huge tab-background catch-up bursts
      if (this._nextStepTime < this.ctx.currentTime - 0.5) {
        this._nextStepTime = this.ctx.currentTime + 0.05;
      }
      while (this._nextStepTime < this.ctx.currentTime + lookAheadSec) {
        const bpm = (this._song?.preset?.bpm) || 84;
        const stepDur = (60 / bpm) / 2; // 8th note duration in seconds
        this._scheduleStep(this._step, this._nextStepTime, stepDur);
        this._nextStepTime += stepDur;
        this._step = (this._step + 1) % 64;
      }
    };

    scheduleLoop();
    this._schedulerTimer = setInterval(scheduleLoop, 25);
    this._emitChange();
  }

  stopRadio() {
    this._detachGestureListener();
    this.awaitingGesture = false;
    this.radioPlaying = false;
    if (this._schedulerTimer) {
      clearInterval(this._schedulerTimer);
      this._schedulerTimer = null;
    }
    this._emitChange();
  }

  toggleRadio() {
    if (this.radioPlaying) {
      this.radioEnabledPref = false;
      this.stopRadio();
    } else {
      this.radioEnabledPref = true;
      this.startRadio();
    }
    return this.radioPlaying;
  }

  cycleMood() {
    const idx = VALID_RADIO_MOOD_IDS.indexOf(this.radioMood);
    const next = VALID_RADIO_MOOD_IDS[(idx + 1) % VALID_RADIO_MOOD_IDS.length];
    this.configure({ radioMood: next });
    return next;
  }

  rerollSeed() {
    const nextSeed = this.generateRandomSeed();
    this.configure({ radioSeed: nextSeed });
    return nextSeed;
  }

  generateRandomSeed() {
    const words = ['SAKURA', 'NEON', 'STARLIGHT', 'MOCHA', 'WHALE', 'DRAGON', 'LOFI', 'TOKYO', 'PIXEL'];
    const a = words[Math.floor(Math.random() * words.length)];
    const n = Math.floor(100 + Math.random() * 900);
    return `${a}-${n}`;
  }
}
