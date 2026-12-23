// Procedural Web Audio API synthesizer for tactile unboxing feedback
export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.masterGain = null;
  }

  ensureContext() {
    if (this.muted) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.55;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
    return this.ctx;
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.55, this.ctx.currentTime, 0.02);
    }
  }

  // Crisp UI / vinyl click
  playClick(pitch = 620) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(pitch, now);
    osc.frequency.exponentialRampToValueAtTime(pitch * 0.45, now + 0.045);
    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.055);
  }

  // Noise burst helper
  _playNoise(duration, filterFreq, filterType, volume, delay = 0) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const bufferSize = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / bufferSize, 1.5);
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(filterFreq, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start(now);
  }

  // Box smash or slash impact with escalating tension pitch
  playImpact(step, maxSteps, isSlash = false) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const progress = Math.min(1, step / Math.max(1, maxSteps));

    // 1. Sub-bass punch
    const sub = ctx.createOscillator();
    const subGain = ctx.createGain();
    sub.type = 'sine';
    const baseFreq = isSlash ? 220 : 145;
    sub.frequency.setValueAtTime(baseFreq + progress * 40, now);
    sub.frequency.exponentialRampToValueAtTime(42, now + 0.14);
    subGain.gain.setValueAtTime(isSlash ? 0.35 : 0.65, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    sub.connect(subGain);
    subGain.connect(this.masterGain);
    sub.start(now);
    sub.stop(now + 0.17);

    // 2. Cardboard/plastic crackle or sharp slash whoosh
    if (isSlash) {
      this._playNoise(0.14, 2400 + progress * 1500, 'bandpass', 0.42);
      const swish = ctx.createOscillator();
      const swGain = ctx.createGain();
      swish.type = 'sawtooth';
      swish.frequency.setValueAtTime(900 + progress * 400, now);
      swish.frequency.exponentialRampToValueAtTime(220, now + 0.11);
      swGain.gain.setValueAtTime(0.14, now);
      swGain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      swish.connect(swGain);
      swGain.connect(this.masterGain);
      swish.start(now);
      swish.stop(now + 0.13);
    } else {
      this._playNoise(0.11, 900 + progress * 800, 'bandpass', 0.5);
    }

    // 3. Rising tension crystal chime
    const notes = [261.63, 329.63, 392.0, 493.88, 587.33, 783.99];
    const freq = notes[Math.min(notes.length - 1, step - 1)] || 523.25;
    const chime = ctx.createOscillator();
    const chimeGain = ctx.createGain();
    chime.type = 'triangle';
    chime.frequency.setValueAtTime(freq, now);
    chime.frequency.exponentialRampToValueAtTime(freq * 1.02, now + 0.22);
    chimeGain.gain.setValueAtTime(0.16 + progress * 0.14, now);
    chimeGain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    chime.connect(chimeGain);
    chimeGain.connect(this.masterGain);
    chime.start(now);
    chime.stop(now + 0.3);
  }

  // Fakeout upgrade tension sound ("假紫变金" / "假蓝变彩")
  playFakeout() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Dramatic upward sweep
    const osc = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc2.type = 'triangle';

    osc.frequency.setValueAtTime(180, now);
    osc.frequency.exponentialRampToValueAtTime(1180, now + 0.72);
    osc2.frequency.setValueAtTime(270, now);
    osc2.frequency.exponentialRampToValueAtTime(1770, now + 0.72);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(600, now);
    filter.frequency.exponentialRampToValueAtTime(4800, now + 0.72);

    gain.gain.setValueAtTime(0.01, now);
    gain.gain.linearRampToValueAtTime(0.28, now + 0.55);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.78);

    osc.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);

    osc.start(now);
    osc2.start(now);
    osc.stop(now + 0.8);
    osc2.stop(now + 0.8);

    // Rapid sparkle pings
    const sparkles = [880, 1108, 1318, 1760, 2093];
    sparkles.forEach((f, idx) => {
      const t = now + 0.15 + idx * 0.1;
      const s = ctx.createOscillator();
      const g = ctx.createGain();
      s.type = 'sine';
      s.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.14, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
      s.connect(g);
      g.connect(this.masterGain);
      s.start(t);
      s.stop(t + 0.19);
    });
  }

  // Final box shatter + rarity fanfare
  playExplode(rarityId) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // 1. Massive punchy boom
    const boom = ctx.createOscillator();
    const boomGain = ctx.createGain();
    boom.type = 'sine';
    boom.frequency.setValueAtTime(170, now);
    boom.frequency.exponentialRampToValueAtTime(34, now + 0.36);
    boomGain.gain.setValueAtTime(0.85, now);
    boomGain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
    boom.connect(boomGain);
    boomGain.connect(this.masterGain);
    boom.start(now);
    boom.stop(now + 0.45);

    // 2. Shatter burst noise
    this._playNoise(0.28, 1600, 'highpass', 0.45);
    this._playNoise(0.18, 500, 'lowpass', 0.45);

    // 3. Rarity-scaled musical fanfare
    const chords = {
      common: [523.25, 659.25, 783.99],
      rare: [523.25, 659.25, 783.99, 1046.5],
      epic: [440, 554.37, 659.25, 880, 1108.73],
      legendary: [523.25, 659.25, 783.99, 987.77, 1174.66, 1567.98],
      mythic: [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98, 2093.0],
    };
    const notes = chords[rarityId] || chords.common;
    const stagger = rarityId === 'mythic' ? 0.055 : rarityId === 'legendary' ? 0.06 : 0.045;
    const sustain = rarityId === 'mythic' ? 1.35 : rarityId === 'legendary' ? 1.05 : 0.65;

    notes.forEach((freq, i) => {
      const t = now + 0.04 + i * stagger;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = rarityId === 'legendary' || rarityId === 'mythic' ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, t);

      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.18, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t + sustain);

      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + sustain + 0.05);

      // Shimmer harmonic for Epic+
      if (rarityId === 'epic' || rarityId === 'legendary' || rarityId === 'mythic') {
        const sh = ctx.createOscillator();
        const shG = ctx.createGain();
        sh.type = 'sine';
        sh.frequency.setValueAtTime(freq * 2, t + 0.03);
        shG.gain.setValueAtTime(0.07, t + 0.03);
        shG.gain.exponentialRampToValueAtTime(0.001, t + sustain * 0.9);
        sh.connect(shG);
        shG.connect(this.masterGain);
        sh.start(t + 0.03);
        sh.stop(t + sustain);
      }
    });
  }

  // Toy landing bounce on pedestal
  playBounce() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(210, now);
    osc.frequency.exponentialRampToValueAtTime(360, now + 0.07);
    osc.frequency.exponentialRampToValueAtTime(160, now + 0.14);
    gain.gain.setValueAtTime(0.24, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  // Subtle plastic toy poke boing in 360 inspect mode
  playPoke() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(320, now);
    osc.frequency.exponentialRampToValueAtTime(680, now + 0.09);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.18);
    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.21);
  }
}
