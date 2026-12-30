// 100% Offline Live Vocal Vegas Casino Announcer + Crowd Atmosphere Engine
// Layers Web Speech API vocal callouts with procedural Web Audio brass stingers,
// pink-noise crowd cheers/whistles, heavy steel coin hopper cascades, and Bally's bells.

export type AnnouncerStyle = 'hype' | 'dealer' | 'pa';
export type CrowdIntensity = 'small' | 'big' | 'roar';
export type WinAnnounceTier = 'win' | 'big' | 'mega' | 'jackpot';

type AnnounceListener = (phrase: string, style: AnnouncerStyle) => void;

class VegasAnnouncerEngine {
  private ctx: AudioContext | null = null;
  private enabled = true;
  private cachedVoice: SpeechSynthesisVoice | null = null;
  private speakTimer: number | null = null;
  private speakToken = 0;
  private listeners = new Set<AnnounceListener>();

  constructor() {
    this.initVoices();
  }

  private initVoices(): void {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      const synth = window.speechSynthesis;
      const pickVoice = () => {
        const voices = synth.getVoices();
        if (!voices || voices.length === 0) return;
        // Prefer punchy US English voices for classic Las Vegas announcer timbre
        const preferred =
          voices.find((v) => /en-US/i.test(v.lang) && /(google|samantha|alex|david|mark|daniel|guy)/i.test(v.name)) ??
          voices.find((v) => /en-US/i.test(v.lang)) ??
          voices.find((v) => /^en/i.test(v.lang)) ??
          voices[0];
        this.cachedVoice = preferred ?? null;
      };
      pickVoice();
      if (typeof synth.addEventListener === 'function') {
        synth.addEventListener('voiceschanged', pickVoice);
      } else if ('onvoiceschanged' in synth) {
        synth.onvoiceschanged = pickVoice;
      }
    } catch {
      // Safely ignore restricted WebView speechSynthesis quirks
    }
  }

  private ensureCtx(): AudioContext | null {
    if (!this.enabled) return null;
    if (typeof window === 'undefined') return null;
    try {
      if (!this.ctx) {
        const AC =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!AC) return null;
        this.ctx = new AC();
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled) {
      this.cancelSpeech();
    }
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  public subscribe(listener: AnnounceListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emitCallout(phrase: string, style: AnnouncerStyle): void {
    this.listeners.forEach((fn) => {
      try {
        fn(phrase, style);
      } catch {
        // ignore listener errors
      }
    });
  }

  public cancelSpeech(): void {
    this.speakToken++;
    if (this.speakTimer !== null && typeof window !== 'undefined') {
      window.clearTimeout(this.speakTimer);
      this.speakTimer = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
  }

  public speak(phrase: string, style: AnnouncerStyle = 'hype'): void {
    const clean = phrase.trim();
    if (!clean) return;
    this.emitCallout(clean, style);
    if (!this.enabled) return;
    if (
      typeof window === 'undefined' ||
      !('speechSynthesis' in window) ||
      typeof SpeechSynthesisUtterance === 'undefined'
    ) {
      return;
    }

    // Cancel stale queued utterances cleanly so live Vegas callouts never back up
    this.cancelSpeech();
    const token = ++this.speakToken;

    // Slight defer after cancel prevents Chromium/Android WebView from silently dropping speech
    this.speakTimer = window.setTimeout(() => {
      if (token !== this.speakToken || !this.enabled) return;
      try {
        const synth = window.speechSynthesis;
        if (!this.cachedVoice) {
          const voices = synth.getVoices();
          if (voices && voices.length > 0) {
            this.cachedVoice =
              voices.find((v) => /en-US/i.test(v.lang)) ??
              voices.find((v) => /^en/i.test(v.lang)) ??
              voices[0] ??
              null;
          }
        }

        const utter = new SpeechSynthesisUtterance(clean);
        if (this.cachedVoice) {
          utter.voice = this.cachedVoice;
        }
        utter.lang = this.cachedVoice?.lang || 'en-US';

        if (style === 'hype') {
          utter.rate = 1.14;
          utter.pitch = 1.18;
          utter.volume = 1.0;
        } else if (style === 'dealer') {
          utter.rate = 1.06;
          utter.pitch = 0.96;
          utter.volume = 0.95;
        } else {
          // 'pa' — booming casino intercom overhead announcer
          utter.rate = 0.97;
          utter.pitch = 0.86;
          utter.volume = 1.0;
        }

        synth.speak(utter);
      } catch {
        // Never crash UI if TTS fails in an embedded WebView
      }
    }, 28);
  }

  // ===========================================================================
  // PROCEDURAL WEB AUDIO SYNTHESIS PRIMITIVES (100% OFFLINE)
  // ===========================================================================

  private createPinkNoiseBuffer(ctx: AudioContext, durationSec: number): AudioBuffer {
    const length = Math.max(1, Math.floor(ctx.sampleRate * durationSec));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const out = buffer.getChannelData(0);
    // Paul Kellet refined pink noise filter for rich human-crowd roar warmth
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    let b3 = 0;
    let b4 = 0;
    let b5 = 0;
    let b6 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      out[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
      b6 = white * 0.115926;
    }
    return buffer;
  }

  private playBrassChord(
    freqs: number[],
    startDelay: number,
    duration: number,
    volume: number
  ): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime + startDelay;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(600, now);
    filter.frequency.exponentialRampToValueAtTime(3400, now + 0.07);
    filter.frequency.exponentialRampToValueAtTime(1400, now + duration);
    filter.Q.value = 1.8;

    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0.0001, now);
    masterGain.gain.linearRampToValueAtTime(volume, now + 0.025);
    masterGain.gain.setValueAtTime(volume * 0.85, now + Math.max(0.04, duration * 0.65));
    masterGain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    filter.connect(masterGain);
    masterGain.connect(ctx.destination);

    freqs.forEach((f) => {
      // Slightly detuned twin sawtooths emulate a thick 1980s Vegas showroom horn section
      [-5, 5].forEach((detuneCents) => {
        const osc = ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(f, now);
        osc.detune.setValueAtTime(detuneCents, now);
        osc.connect(filter);
        osc.start(now);
        osc.stop(now + duration + 0.04);
      });
    });
  }

  public playBrassStinger(kind: 'short' | 'fanfare' | 'alarm' = 'short'): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;

    if (kind === 'short') {
      // Classic Las Vegas showroom "BA-DA-BING!" horn punch
      this.playBrassChord([261.63, 329.63, 392.0, 523.25], 0, 0.14, 0.11);
      this.playBrassChord([293.66, 369.99, 440.0, 587.33], 0.12, 0.14, 0.11);
      this.playBrassChord([329.63, 415.30, 493.88, 659.25], 0.24, 0.36, 0.14);
      return;
    }

    if (kind === 'fanfare') {
      // Big Bally's / Harrah's brass jackpot fanfare
      this.playBrassChord([261.63, 329.63, 392.0], 0.0, 0.16, 0.12);
      this.playBrassChord([329.63, 392.0, 523.25], 0.15, 0.16, 0.13);
      this.playBrassChord([392.0, 493.88, 587.33], 0.30, 0.18, 0.14);
      this.playBrassChord([261.63, 392.0, 523.25, 659.25, 783.99], 0.46, 0.65, 0.16);
      return;
    }

    // 'alarm' — Bank vault security klaxon / Bankrupt buzzer
    const now = ctx.currentTime;
    for (let i = 0; i < 3; i++) {
      const t = now + i * 0.22;
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const gain = ctx.createGain();
      osc1.type = 'sawtooth';
      osc2.type = 'square';
      osc1.frequency.setValueAtTime(195, t);
      osc1.frequency.linearRampToValueAtTime(145, t + 0.18);
      osc2.frequency.setValueAtTime(207, t);
      osc2.frequency.linearRampToValueAtTime(153, t + 0.18);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.11, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.19);
      osc1.connect(gain);
      osc2.connect(gain);
      gain.connect(ctx.destination);
      osc1.start(t);
      osc2.start(t);
      osc1.stop(t + 0.21);
      osc2.stop(t + 0.21);
    }
  }

  public playMechanicalBell(clangs = 4): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const count = Math.min(12, Math.max(1, clangs));

    for (let i = 0; i < count; i++) {
      const t = now + i * 0.115;
      // Metallic steel dome bell inharmonic partials (Bally's top-box clanger)
      const partials: [number, number, number][] = [
        [1480, 0.14, 0.34],
        [2990, 0.08, 0.24],
        [4210, 0.055, 0.16],
        [5890, 0.03, 0.11],
      ];
      partials.forEach(([freq, vol, dur]) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq + (Math.random() - 0.5) * 18, t);
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.linearRampToValueAtTime(vol, t + 0.004);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + dur + 0.02);
      });
    }
  }

  public playCrowdCheer(intensity: CrowdIntensity = 'big'): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    const dur = intensity === 'small' ? 1.35 : intensity === 'big' ? 2.15 : 3.2;
    const peakGain = intensity === 'small' ? 0.16 : intensity === 'big' ? 0.24 : 0.32;
    const noiseBuf = this.createPinkNoiseBuffer(ctx, dur + 0.1);

    // Layer 1: Warm vocal crowd roar (mid-band formant sweep)
    const roarSrc = ctx.createBufferSource();
    roarSrc.buffer = noiseBuf;
    const roarFilter = ctx.createBiquadFilter();
    roarFilter.type = 'bandpass';
    roarFilter.frequency.setValueAtTime(620, now);
    roarFilter.frequency.exponentialRampToValueAtTime(1250, now + dur * 0.3);
    roarFilter.frequency.exponentialRampToValueAtTime(780, now + dur);
    roarFilter.Q.value = 1.1;

    const roarGain = ctx.createGain();
    roarGain.gain.setValueAtTime(0.0001, now);
    roarGain.gain.linearRampToValueAtTime(peakGain, now + 0.18);
    roarGain.gain.setValueAtTime(peakGain * 0.88, now + dur * 0.55);
    roarGain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    roarSrc.connect(roarFilter);
    roarFilter.connect(roarGain);
    roarGain.connect(ctx.destination);
    roarSrc.start(now);
    roarSrc.stop(now + dur + 0.05);

    // Layer 2: High-frequency applause shimmer
    const clapBedSrc = ctx.createBufferSource();
    clapBedSrc.buffer = noiseBuf;
    const clapFilter = ctx.createBiquadFilter();
    clapFilter.type = 'bandpass';
    clapFilter.frequency.setValueAtTime(2400, now);
    clapFilter.Q.value = 0.8;

    const clapBedGain = ctx.createGain();
    clapBedGain.gain.setValueAtTime(0.0001, now);
    clapBedGain.gain.linearRampToValueAtTime(peakGain * 0.55, now + 0.25);
    clapBedGain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    clapBedSrc.connect(clapFilter);
    clapFilter.connect(clapBedGain);
    clapBedGain.connect(ctx.destination);
    clapBedSrc.start(now);
    clapBedSrc.stop(now + dur + 0.05);

    // Layer 3: Distinct foreground rhythmic hand-claps
    const clapCount = intensity === 'small' ? 8 : intensity === 'big' ? 16 : 26;
    const shortClapBuf = this.createPinkNoiseBuffer(ctx, 0.045);
    for (let i = 0; i < clapCount; i++) {
      const delay = 0.06 + Math.random() * (dur * 0.72);
      const cSrc = ctx.createBufferSource();
      cSrc.buffer = shortClapBuf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1400 + Math.random() * 1400;
      bp.Q.value = 2.0;
      const cg = ctx.createGain();
      const v = (0.06 + Math.random() * 0.07) * (intensity === 'roar' ? 1.25 : 1);
      cg.gain.setValueAtTime(v, now + delay);
      cg.gain.exponentialRampToValueAtTime(0.0001, now + delay + 0.04);
      cSrc.connect(bp);
      bp.connect(cg);
      cg.connect(ctx.destination);
      cSrc.start(now + delay);
    }

    // Layer 4: Celebratory casino crowd whistles ("WOO-HOO!") on big / roar
    if (intensity === 'big' || intensity === 'roar') {
      const whistles = intensity === 'roar' ? 3 : 1;
      for (let w = 0; w < whistles; w++) {
        const wt = now + 0.14 + w * 0.48 + Math.random() * 0.18;
        const osc = ctx.createOscillator();
        const wg = ctx.createGain();
        osc.type = 'sine';
        const baseF = 1650 + Math.random() * 450;
        osc.frequency.setValueAtTime(baseF, wt);
        osc.frequency.exponentialRampToValueAtTime(baseF * 1.48, wt + 0.14);
        osc.frequency.exponentialRampToValueAtTime(baseF * 1.18, wt + 0.34);
        wg.gain.setValueAtTime(0.0001, wt);
        wg.gain.linearRampToValueAtTime(0.042, wt + 0.04);
        wg.gain.exponentialRampToValueAtTime(0.0001, wt + 0.36);
        osc.connect(wg);
        wg.connect(ctx.destination);
        osc.start(wt);
        osc.stop(wt + 0.38);
      }
    }
  }

  public playHeavyCoinHopper(durationMs = 1500): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const durSec = Math.min(4.0, Math.max(0.35, durationMs / 1000));

    // Mechanical hopper chute rattle + steel tray resonant ring
    const coinHits = Math.floor(durSec * 22);
    for (let i = 0; i < coinHits; i++) {
      const frac = i / Math.max(1, coinHits);
      // Slight acceleration into heavy pour then natural tail-off
      const jitter = (Math.random() - 0.5) * 0.024;
      const t = Math.max(now, now + frac * durSec + jitter);
      const primaryF = 2450 + Math.random() * 1900;
      const ringF = primaryF * (1.41 + Math.random() * 0.18);
      const vol = (0.045 + Math.random() * 0.04) * (1 - frac * 0.35);

      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const g = ctx.createGain();
      osc1.type = 'sine';
      osc2.type = 'triangle';
      osc1.frequency.setValueAtTime(primaryF, t);
      osc1.frequency.exponentialRampToValueAtTime(primaryF * 1.04, t + 0.055);
      osc2.frequency.setValueAtTime(ringF, t);

      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(vol, t + 0.003);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.075);

      osc1.connect(g);
      osc2.connect(g);
      g.connect(ctx.destination);
      osc1.start(t);
      osc2.start(t);
      osc1.stop(t + 0.085);
      osc2.stop(t + 0.085);

      // Every 4th coin adds a lower stainless-steel tray clang resonance
      if (i % 4 === 0) {
        const trayOsc = ctx.createOscillator();
        const trayGain = ctx.createGain();
        trayOsc.type = 'triangle';
        trayOsc.frequency.setValueAtTime(720 + Math.random() * 260, t);
        trayGain.gain.setValueAtTime(0.028, t);
        trayGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.11);
        trayOsc.connect(trayGain);
        trayGain.connect(ctx.destination);
        trayOsc.start(t);
        trayOsc.stop(t + 0.12);
      }
    }
  }

  public playWheelPegClick(speedRatio = 0.5): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Leather-and-chrome clapper flicking past brass wheel peg
    const pitch = 780 + Math.min(1, Math.max(0, speedRatio)) * 520;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(pitch, now);
    osc.frequency.exponentialRampToValueAtTime(240, now + 0.028);
    g.gain.setValueAtTime(0.11, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.032);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.036);
  }

  public playLightningSlam(): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Heavy sub-bass lock slam + electric metallic coin ping
    const sub = ctx.createOscillator();
    const subG = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(165, now);
    sub.frequency.exponentialRampToValueAtTime(48, now + 0.14);
    subG.gain.setValueAtTime(0.22, now);
    subG.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
    sub.connect(subG);
    subG.connect(ctx.destination);
    sub.start(now);
    sub.stop(now + 0.18);

    const zing = ctx.createOscillator();
    const zingG = ctx.createGain();
    zing.type = 'sawtooth';
    zing.frequency.setValueAtTime(1480, now);
    zing.frequency.exponentialRampToValueAtTime(2960, now + 0.09);
    zingG.gain.setValueAtTime(0.08, now);
    zingG.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);
    zing.connect(zingG);
    zingG.connect(ctx.destination);
    zing.start(now);
    zing.stop(now + 0.13);
  }

  public playVaultDoorOpen(isAlarm = false): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Heavy steel bolt clank
    const bolt = ctx.createOscillator();
    const boltG = ctx.createGain();
    bolt.type = 'square';
    bolt.frequency.setValueAtTime(240, now);
    bolt.frequency.exponentialRampToValueAtTime(75, now + 0.09);
    boltG.gain.setValueAtTime(0.14, now);
    boltG.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);
    bolt.connect(boltG);
    boltG.connect(ctx.destination);
    bolt.start(now);
    bolt.stop(now + 0.12);

    if (isAlarm) {
      this.playBrassStinger('alarm');
    } else {
      this.playHeavyCoinHopper(480);
    }
  }

  private playPAChime(): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const notes = [659.25, 830.61, 987.77, 1318.51];
    notes.forEach((f, idx) => {
      const t = ctx.currentTime + idx * 0.16;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.14, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.42);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.45);
    });
  }

  // ===========================================================================
  // ICONIC LAS VEGAS CASINO FLOOR VOCAL ANNOUNCEMENTS
  // ===========================================================================

  public announceBonusTime(bonusTitle?: string): void {
    this.playBrassStinger('fanfare');
    this.playMechanicalBell(3);
    this.playCrowdCheer('big');
    const line = bonusTitle ? `BONUS TIME!! ${bonusTitle}!` : 'BONUS TIME!!';
    this.speak(line, 'hype');
  }

  public announceYouWin(tier: WinAnnounceTier, amount?: number): void {
    const amountSuffix =
      typeof amount === 'number' && amount >= 500
        ? ` ${Math.round(amount).toLocaleString()} DOLLARS!`
        : '';

    if (tier === 'win') {
      this.playBrassStinger('short');
      this.playCrowdCheer('small');
      this.playHeavyCoinHopper(650);
      this.speak('YOU WIN!', 'hype');
      return;
    }

    if (tier === 'big') {
      this.playBrassStinger('fanfare');
      this.playMechanicalBell(2);
      this.playCrowdCheer('big');
      this.playHeavyCoinHopper(1300);
      this.speak(`BIG WIN!! YOU WIN!${amountSuffix}`, 'hype');
      return;
    }

    if (tier === 'mega') {
      this.playBrassStinger('fanfare');
      this.playMechanicalBell(5);
      this.playCrowdCheer('roar');
      this.playHeavyCoinHopper(2000);
      this.speak(`MEGA WIN!! UNBELIEVABLE!${amountSuffix}`, 'hype');
      return;
    }

    // 'jackpot' — Full Bally's / Binion's floor eruption!
    this.playBrassStinger('fanfare');
    this.playMechanicalBell(9);
    this.playCrowdCheer('roar');
    this.playHeavyCoinHopper(2900);
    this.speak('JACKPOT!! RING THE BELLS!! CALL THE SLOT ATTENDANT!!', 'hype');
  }

  public announceSpinWheel(): void {
    this.playBrassStinger('short');
    this.playCrowdCheer('small');
    this.speak('WHEEL OF FORTUNE BONUS! SPIN THAT WHEEL!!', 'hype');
  }

  public announceHoldAndSpin(): void {
    this.playLightningSlam();
    this.playBrassStinger('short');
    this.playCrowdCheer('small');
    this.speak('LIGHTNING HOLD AND SPIN! LOCK THAT GOLD!!', 'hype');
  }

  public announceVaultPick(): void {
    this.playBrassStinger('short');
    this.playVaultDoorOpen(false);
    this.speak("BINION'S MILLION DOLLAR VAULT! PICK A SAFE!!", 'hype');
  }

  public announceDiceTrail(): void {
    this.playBrassStinger('short');
    this.playCrowdCheer('small');
    this.speak('VEGAS STRIP BONUS BOARD! ROLL THOSE DICE!!', 'hype');
  }

  public announceTableCall(phrase: string): void {
    this.speak(phrase, 'dealer');
  }

  public announce3AMDrawing(): void {
    this.playPAChime();
    this.playMechanicalBell(4);
    this.playCrowdCheer('big');
    this.speak('ATTENTION NANA MANIA PLAYERS! IT IS THREE A M GRAND DRAWING TIME!', 'pa');
  }
}

export const vegasAnnouncer = new VegasAnnouncerEngine();
