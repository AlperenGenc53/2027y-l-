// Pure procedural Web Audio API sound synthesizer — zero external audio files required

class SoundEngine {
  private ctx: AudioContext | null = null;
  private enabled = true;
  private volume = 0.75; // 0..1

  setEnabled(value: boolean) {
    this.enabled = value;
  }

  isEnabled(): boolean {
    return this.enabled;
  }

  setVolume(value: number) {
    this.volume = Math.max(0, Math.min(1, value));
  }

  getVolume(): number {
    return this.volume;
  }

  private ensureContext(): AudioContext | null {
    if (!this.enabled || this.volume <= 0.001) return null;
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => undefined);
    }
    return this.ctx;
  }

  unlock() {
    this.ensureContext();
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType = 'sine',
    volume = 0.08,
    delay = 0,
    endFreq?: number
  ) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const scaled = volume * this.volume;
    if (scaled <= 0.0005) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(scaled, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.04);
  }

  // Soft sleigh bell shimmer for festive rhythm track
  sleighBell(accent = false) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const duration = accent ? 0.14 : 0.09;
    const bufferSize = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.25));
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = accent ? 5400 : 6200;

    const gain = ctx.createGain();
    const peak = (accent ? 0.032 : 0.018) * this.volume;
    gain.gain.setValueAtTime(peak, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start();
  }

  // Warm bell note synchronized directly with rhythm chart melody
  festiveMelodyNote(freq: number, duration = 0.28, isChordRoot = false) {
    this.playTone(freq, duration, 'triangle', isChordRoot ? 0.055 : 0.068);
    // Gentle celesta/bell overtone
    this.playTone(freq * 2, duration * 0.72, 'sine', 0.022);
  }

  festiveBassNote(freq: number, duration = 0.5) {
    this.playTone(freq, duration, 'sine', 0.042);
  }

  click() {
    this.playTone(620, 0.08, 'sine', 0.045, 0, 760);
  }

  lilyFound(count: number) {
    const scale = [523.25, 587.33, 659.25, 783.99, 880, 987.77, 1046.5, 1174.66];
    const base = scale[(count - 1) % scale.length];
    this.playTone(base, 0.35, 'sine', 0.07);
    this.playTone(base * 1.25, 0.45, 'triangle', 0.045, 0.07);
    this.playTone(base * 1.5, 0.55, 'sine', 0.04, 0.14);
  }

  rustle() {
    this.playTone(210, 0.09, 'triangle', 0.03, 0, 140);
    this.playTone(290, 0.08, 'sine', 0.02, 0.03, 210);
  }

  rhythmHit(lane: number, quality: 'perfect' | 'good' | 'miss') {
    const freqs = [523.25, 659.25, 783.99, 1046.5]; // sparkling C major chime
    const f = freqs[lane % freqs.length];
    if (quality === 'perfect') {
      this.playTone(f, 0.18, 'sine', 0.05);
      this.playTone(f * 1.5, 0.16, 'triangle', 0.028, 0.015);
    } else if (quality === 'good') {
      this.playTone(f, 0.14, 'sine', 0.038);
    } else {
      this.playTone(155, 0.14, 'sawtooth', 0.022, 0, 115);
    }
  }

  boxOpen(rare = false) {
    this.playTone(392, 0.22, 'triangle', 0.06);
    this.playTone(523.25, 0.28, 'sine', 0.065, 0.08);
    this.playTone(659.25, 0.35, 'sine', 0.06, 0.16);
    if (rare) {
      this.playTone(783.99, 0.45, 'triangle', 0.065, 0.24);
      this.playTone(1046.5, 0.65, 'sine', 0.075, 0.32);
    }
  }

  balloonPop(bonus = false) {
    this.playTone(bonus ? 540 : 380, 0.09, 'sine', 0.075, 0, bonus ? 1020 : 700);
    if (bonus) {
      this.playTone(783.99, 0.22, 'triangle', 0.055, 0.06);
    }
  }

  doorWrong() {
    this.playTone(230, 0.18, 'triangle', 0.06, 0, 175);
    this.playTone(185, 0.22, 'sine', 0.045, 0.1, 145);
  }

  doorOpen() {
    this.playTone(330, 0.28, 'sine', 0.055);
    this.playTone(440, 0.32, 'triangle', 0.055, 0.09);
    this.playTone(659.25, 0.55, 'sine', 0.065, 0.18);
  }

  cardFlip() {
    this.playTone(440, 0.07, 'sine', 0.04, 0, 560);
  }

  cardMatch() {
    this.playTone(523.25, 0.22, 'triangle', 0.06);
    this.playTone(659.25, 0.26, 'sine', 0.06, 0.08);
    this.playTone(783.99, 0.38, 'sine', 0.055, 0.16);
  }

  cardMismatch() {
    this.playTone(240, 0.14, 'sine', 0.035, 0, 200);
  }

  keyTap() {
    this.playTone(560, 0.055, 'sine', 0.035);
  }

  missionComplete() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => {
      this.playTone(n, 0.5, 'triangle', 0.065, i * 0.1);
    });
  }

  vaultUnlock() {
    const chord = [261.63, 329.63, 392.0, 523.25, 659.25, 783.99, 1046.5];
    chord.forEach((n, i) => {
      this.playTone(n, 0.9, i % 2 === 0 ? 'triangle' : 'sine', 0.055, i * 0.075);
    });
  }

  countdownTick(num: number) {
    this.playTone(num === 1 ? 880 : 620, 0.22, 'sine', 0.065);
  }

  fireworkBurst() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const duration = 0.28;
    const bufferSize = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.28));
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1100 + Math.random() * 900;
    filter.Q.value = 0.9;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.06 * this.volume, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start();

    const chime = 780 + Math.random() * 620;
    this.playTone(chime, 0.25, 'sine', 0.018, 0.04);
  }
}

export const sound = new SoundEngine();
