// 100% Offline Procedural 1980s/1990s Vegas Casino Web Audio Synthesizer

class CasinoAudioEngine {
  private ctx: AudioContext | null = null;
  private enabled = true;
  private ambienceOn = false;
  private ambienceNodes: { oscs: OscillatorNode[]; gain: GainNode } | null = null;

  private ensureCtx(): AudioContext | null {
    if (!this.enabled) return null;
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public setEnabled(val: boolean) {
    this.enabled = val;
    if (!val) this.stopAmbience();
  }

  public setAmbience(val: boolean) {
    this.ambienceOn = val;
    if (val && this.enabled) {
      this.startAmbience();
    } else {
      this.stopAmbience();
    }
  }

  public unlock() {
    const ctx = this.ensureCtx();
    if (ctx && this.ambienceOn && !this.ambienceNodes) {
      this.startAmbience();
    }
  }

  private tone(
    freq: number,
    duration: number,
    type: OscillatorType = 'triangle',
    volume = 0.14,
    delay = 0,
    slideTo?: number
  ) {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  private noiseBurst(duration: number, volume = 0.06, delay = 0, highpass = 1200) {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const bufferSize = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.4));
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = highpass;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
  }

  public playClick() {
    this.tone(680, 0.045, 'square', 0.06, 0, 920);
  }

  public playChip() {
    this.tone(1850, 0.05, 'sine', 0.09, 0, 2400);
    this.tone(2750, 0.04, 'triangle', 0.06, 0.02, 2200);
  }

  public playLeverPull() {
    this.tone(180, 0.14, 'sawtooth', 0.1, 0, 95);
    this.tone(420, 0.07, 'square', 0.07, 0.09, 640);
  }

  public playReelTick() {
    this.tone(260 + Math.random() * 80, 0.03, 'square', 0.04, 0, 140);
  }

  public playReelStop(reelIndex: number) {
    const base = 150 + reelIndex * 32;
    this.tone(base, 0.08, 'triangle', 0.14, 0, base * 0.55);
    this.noiseBurst(0.04, 0.05, 0, 1800);
  }

  public playCoinDrop(count = 6) {
    const n = Math.min(20, Math.max(2, count));
    for (let i = 0; i < n; i++) {
      const d = i * 0.055;
      const f = 1950 + (i % 4) * 280 + Math.random() * 90;
      this.tone(f, 0.09, 'sine', 0.08, d, f * 1.06);
      this.tone(f * 1.5, 0.06, 'triangle', 0.04, d + 0.015);
    }
  }

  public playWin(tier: 'small' | 'big' | 'mega' | 'jackpot') {
    if (tier === 'small') {
      const notes = [523.25, 659.25, 783.99];
      notes.forEach((n, i) => this.tone(n, 0.14, 'triangle', 0.12, i * 0.07));
      this.playCoinDrop(4);
      return;
    }
    if (tier === 'big') {
      const notes = [523.25, 659.25, 783.99, 1046.5, 987.77, 1046.5];
      notes.forEach((n, i) => this.tone(n, 0.18, 'sawtooth', 0.11, i * 0.085));
      this.playCoinDrop(10);
      return;
    }
    if (tier === 'mega') {
      const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98, 2093];
      notes.forEach((n, i) => {
        this.tone(n, 0.25, 'sawtooth', 0.12, i * 0.08);
        this.tone(n * 0.5, 0.25, 'square', 0.08, i * 0.08);
      });
      this.playCasinoBell(3);
      this.playCoinDrop(16);
      return;
    }
    // JACKPOT SIREN + BELLS + 80s SYNTH FANFARE
    this.playJackpotSiren();
    this.playCasinoBell(6);
    this.playCoinDrop(20);
  }

  public playCasinoBell(rings = 4) {
    for (let i = 0; i < rings; i++) {
      const d = i * 0.16;
      this.tone(1568, 0.32, 'sine', 0.16, d);
      this.tone(3136, 0.22, 'triangle', 0.09, d);
      this.tone(4186, 0.12, 'sine', 0.05, d);
    }
  }

  public playJackpotSiren() {
    for (let i = 0; i < 4; i++) {
      const d = i * 0.36;
      this.tone(540, 0.18, 'sawtooth', 0.12, d, 1180);
      this.tone(1180, 0.18, 'sawtooth', 0.12, d + 0.18, 540);
    }
  }

  public playDrawingAnnouncement() {
    // Classic Vegas PA chime (Ding-Dong-Ding!) + celebratory brass
    this.tone(880, 0.28, 'sine', 0.16, 0);
    this.tone(1108.73, 0.28, 'sine', 0.16, 0.22);
    this.tone(1318.51, 0.45, 'sine', 0.18, 0.44);
    this.playCasinoBell(5);
  }

  public playBonusTrigger() {
    const arp = [440, 554.37, 659.25, 880, 1108.73, 1318.51, 1760];
    arp.forEach((f, i) => {
      this.tone(f, 0.2, 'sawtooth', 0.1, i * 0.065);
    });
    this.playCasinoBell(2);
  }

  public playCardDeal() {
    this.noiseBurst(0.055, 0.09, 0, 2400);
    this.tone(320, 0.04, 'triangle', 0.06, 0.01, 190);
  }

  public playDiceRoll() {
    for (let i = 0; i < 6; i++) {
      this.noiseBurst(0.035, 0.09, i * 0.055, 1600);
      this.tone(240 + Math.random() * 240, 0.03, 'square', 0.05, i * 0.055);
    }
  }

  public playWheelTick() {
    this.tone(940, 0.025, 'triangle', 0.07, 0, 620);
  }

  public playLevelUp() {
    const melody = [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98];
    melody.forEach((f, i) => this.tone(f, 0.26, 'triangle', 0.14, i * 0.09));
    this.playCasinoBell(2);
  }

  public playGrandCelebration() {
    // Full 1980s Vegas brass fanfare + sirens + casino bells + coin cascade!
    const fanfare = [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5, 1318.51, 1567.98, 2093];
    fanfare.forEach((f, i) => {
      this.tone(f, 0.28, 'sawtooth', 0.11, i * 0.085);
      this.tone(f * 0.5, 0.28, 'triangle', 0.09, i * 0.085);
    });
    this.playCasinoBell(5);
    this.playCoinDrop(18);
  }

  public playPitBossAlert() {
    // Dramatic low synth sting when a Pit Boss approaches the table!
    this.tone(220, 0.2, 'sawtooth', 0.13, 0, 146.83);
    this.tone(196, 0.28, 'sawtooth', 0.14, 0.18, 110);
    this.tone(440, 0.12, 'square', 0.07, 0.05);
  }

  public playElevatorChime() {
    // Classic brass Vegas elevator ding!
    this.tone(1046.5, 0.35, 'sine', 0.15, 0);
    this.tone(1318.51, 0.5, 'sine', 0.16, 0.22);
  }

  private startAmbience() {
    const ctx = this.ensureCtx();
    if (!ctx || this.ambienceNodes) return;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.018, ctx.currentTime);
    gain.connect(ctx.destination);
    // Warm 1980s neon synth chord pad (Cmaj9 low hum)
    const freqs = [130.81, 196.0, 246.94, 293.66];
    const oscs = freqs.map((f, idx) => {
      const osc = ctx.createOscillator();
      osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
      osc.frequency.value = f;
      const filt = ctx.createBiquadFilter();
      filt.type = 'lowpass';
      filt.frequency.value = 380;
      osc.connect(filt);
      filt.connect(gain);
      osc.start();
      return osc;
    });
    this.ambienceNodes = { oscs, gain };
  }

  private stopAmbience() {
    if (!this.ambienceNodes) return;
    try {
      this.ambienceNodes.oscs.forEach((o) => {
        o.stop();
        o.disconnect();
      });
      this.ambienceNodes.gain.disconnect();
    } catch {
      // ignore already stopped
    }
    this.ambienceNodes = null;
  }
}

export const casinoAudio = new CasinoAudioEngine();
