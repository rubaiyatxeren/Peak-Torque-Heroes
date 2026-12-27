/**
 * Procedural Web Audio API sound engine for PeakTorque.
 * Synthesizes an RPM-modulated engine rumble, turbo hiss, coin chime cascade,
 * fuel refill glug, landing thuds, flip fanfare, level-up arpeggio, and crash crunch.
 * Zero external audio assets needed — instant load & zero network errors.
 */
export class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private engineOsc1: OscillatorNode | null = null;
  private engineOsc2: OscillatorNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private engineGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted = false;
  private volume = 0.85;
  private unlocked = false;
  private coinPitchStep = 0;
  private lastCoinTime = 0;

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.42 * this.volume, this.ctx.currentTime, 0.04);
    }
  }

  public setVolume(volume: number): void {
    this.volume = Math.max(0, Math.min(1, volume));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 0.42 * this.volume, this.ctx.currentTime, 0.04);
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public unlock(): void {
    if (this.unlocked) {
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.42 * this.volume;
      this.masterGain.connect(this.ctx.destination);

      // Build white-noise buffer once for exhaust/turbo/crash bursts
      const length = this.ctx.sampleRate * 1.2;
      this.noiseBuffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }

      // Continuous dual-oscillator motor synth (silenced when paused/title)
      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = 0;
      this.engineFilter = this.ctx.createBiquadFilter();
      this.engineFilter.type = 'lowpass';
      this.engineFilter.frequency.value = 260;

      this.engineOsc1 = this.ctx.createOscillator();
      this.engineOsc1.type = 'sawtooth';
      this.engineOsc1.frequency.value = 52;

      this.engineOsc2 = this.ctx.createOscillator();
      this.engineOsc2.type = 'triangle';
      this.engineOsc2.frequency.value = 104;

      this.engineOsc1.connect(this.engineFilter);
      this.engineOsc2.connect(this.engineFilter);
      this.engineFilter.connect(this.engineGain);
      this.engineGain.connect(this.masterGain);

      this.engineOsc1.start();
      this.engineOsc2.start();
      this.unlocked = true;
    } catch {
      // Ignore Web Audio errors in headless environments
    }
  }

  public updateEngine(rpm: number, active: boolean, nitroActive: boolean, pitchScale = 1): void {
    if (!this.ctx || !this.engineGain || !this.engineOsc1 || !this.engineOsc2 || !this.engineFilter) return;
    const now = this.ctx.currentTime;
    if (!active || this.muted) {
      this.engineGain.gain.setTargetAtTime(0, now, 0.06);
      return;
    }
    const baseFreq = (48 + rpm * 128 + (nitroActive ? 38 : 0)) * pitchScale;
    this.engineOsc1.frequency.setTargetAtTime(baseFreq, now, 0.04);
    this.engineOsc2.frequency.setTargetAtTime(baseFreq * 1.99, now, 0.04);
    this.engineFilter.frequency.setTargetAtTime(220 + rpm * 680 + (nitroActive ? 520 : 0), now, 0.05);
    this.engineGain.gain.setTargetAtTime(0.08 + rpm * 0.14 + (nitroActive ? 0.06 : 0), now, 0.05);
  }

  public playCoin(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    if (now - this.lastCoinTime < 0.75) {
      this.coinPitchStep = Math.min(8, this.coinPitchStep + 1);
    } else {
      this.coinPitchStep = 0;
    }
    this.lastCoinTime = now;

    const pitch = 780 * Math.pow(1.06, this.coinPitchStep);
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(pitch, now);
    osc.frequency.exponentialRampToValueAtTime(pitch * 1.45, now + 0.08);
    g.gain.setValueAtTime(0.22, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  public playFuel(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const notes = [330, 440, 587];
    notes.forEach((freq, i) => {
      if (!this.ctx || !this.masterGain) return;
      const t = now + i * 0.055;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.25, t + 0.09);
      g.gain.setValueAtTime(0.2, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.17);
    });
  }

  public playLand(intensity: number): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(115, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 0.14);
    g.gain.setValueAtTime(Math.min(0.35, 0.12 + intensity * 0.26), now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  public playFlip(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    [523, 659, 784, 1046].forEach((freq, i) => {
      if (!this.ctx || !this.masterGain) return;
      const t = now + i * 0.055;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.18, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.3);
    });
  }

  public playLevelUp(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    [440, 554, 659, 880, 1109].forEach((freq, i) => {
      if (!this.ctx || !this.masterGain) return;
      const t = now + i * 0.07;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.1, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.34);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.36);
    });
  }

  public playUpgrade(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    [392, 587, 784].forEach((f, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const t = now + idx * 0.045;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.18, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.22);
    });
  }

  public playNitroBurst(): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1100, now);
    filter.frequency.exponentialRampToValueAtTime(340, now + 0.24);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.24, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.masterGain);
    src.start(now);
    src.stop(now + 0.26);
  }

  public playCrash(): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1800, now);
    filter.frequency.exponentialRampToValueAtTime(140, now + 0.45);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.45, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.masterGain);
    src.start(now);
    src.stop(now + 0.5);

    const osc = this.ctx.createOscillator();
    const og = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(130, now);
    osc.frequency.exponentialRampToValueAtTime(28, now + 0.35);
    og.gain.setValueAtTime(0.28, now);
    og.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    osc.connect(og);
    og.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.4);
  }

  public playUiClick(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(620, now);
    osc.frequency.exponentialRampToValueAtTime(840, now + 0.045);
    g.gain.setValueAtTime(0.1, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  public playLaser(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(1450, now);
    osc.frequency.exponentialRampToValueAtTime(220, now + 0.22);
    g.gain.setValueAtTime(0.22, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.25);
  }

  public playFireball(): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(950, now);
    filter.frequency.exponentialRampToValueAtTime(180, now + 0.22);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.32, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.masterGain);
    src.start(now);
    src.stop(now + 0.25);
  }

  public playPlasma(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(920, now);
    osc.frequency.exponentialRampToValueAtTime(180, now + 0.14);
    g.gain.setValueAtTime(0.26, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  public playNova(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    [220, 440, 880].forEach((freq) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.25, now + 0.42);
      g.gain.setValueAtTime(0.18, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.46);
    });
  }

  public playEnemyKill(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(280, now);
    osc.frequency.exponentialRampToValueAtTime(620, now + 0.08);
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  public playBoostPad(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    [330, 523, 784].forEach((f, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const t = now + idx * 0.04;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, t);
      osc.frequency.exponentialRampToValueAtTime(f * 1.6, t + 0.18);
      g.gain.setValueAtTime(0.11, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.24);
    });
  }

  public playSpringBounce(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.exponentialRampToValueAtTime(760, now + 0.22);
    g.gain.setValueAtTime(0.28, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.3);
  }

  public playPowerup(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    [440, 659, 880, 1175].forEach((f, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const t = now + idx * 0.05;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t);
      osc.frequency.exponentialRampToValueAtTime(f * 1.15, t + 0.16);
      g.gain.setValueAtTime(0.19, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.26);
    });
  }

  public playExplosion(secondary = false): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;
    const now = this.ctx.currentTime;
    const dur = secondary ? 0.65 : 0.95;

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(secondary ? 1400 : 2100, now);
    lp.frequency.exponentialRampToValueAtTime(95, now + dur);
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(secondary ? 0.42 : 0.62, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + dur);
    src.connect(lp);
    lp.connect(ng);
    ng.connect(this.masterGain);
    src.start(now);
    src.stop(now + dur + 0.04);

    // Sub-bass shockwave boom
    const osc = this.ctx.createOscillator();
    const og = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(secondary ? 115 : 145, now);
    osc.frequency.exponentialRampToValueAtTime(24, now + (secondary ? 0.48 : 0.72));
    og.gain.setValueAtTime(secondary ? 0.36 : 0.5, now);
    og.gain.exponentialRampToValueAtTime(0.001, now + (secondary ? 0.5 : 0.75));
    osc.connect(og);
    og.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.78);
  }

  public playTyreBounce(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(52, now + 0.11);
    g.gain.setValueAtTime(0.16, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.13);
  }

  public playDizzyStars(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    [740, 988, 659, 880].forEach((f, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const t = now + idx * 0.085;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, t);
      osc.frequency.exponentialRampToValueAtTime(f * 1.18, t + 0.09);
      g.gain.setValueAtTime(0.14, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.18);
    });
  }

  /**
   * Realistic V8 engine-start sequence played when the hero lands in the driver seat:
   * relay click + fuel-pump prime -> accelerating starter cranking with gear whine ->
   * deep combustion catch thump -> soft-clipped V8 rev flare & exhaust roar -> warm idle settle.
   */
  public playCarStartIgnition(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    const ctx = this.ctx;
    const now = ctx.currentTime;

    // Dedicated ignition bus with soft-clip saturation for warm, punchy analog grit
    const shaper = ctx.createWaveShaper();
    const curve = new Float32Array(256);
    for (let i = 0; i < 256; i++) {
      const x = (i / 127.5) - 1;
      curve[i] = Math.tanh(x * 1.9) / Math.tanh(1.9);
    }
    shaper.curve = curve;
    shaper.oversample = '2x';

    const bus = ctx.createGain();
    bus.gain.setValueAtTime(0.72, now);
    bus.connect(shaper);
    shaper.connect(this.masterGain);

    // 1. Crisp ignition relay click (t = 0.00s)
    const clickOsc = ctx.createOscillator();
    const clickGain = ctx.createGain();
    clickOsc.type = 'triangle';
    clickOsc.frequency.setValueAtTime(1650, now);
    clickOsc.frequency.exponentialRampToValueAtTime(340, now + 0.024);
    clickGain.gain.setValueAtTime(0.18, now);
    clickGain.gain.exponentialRampToValueAtTime(0.001, now + 0.028);
    clickOsc.connect(clickGain);
    clickGain.connect(this.masterGain);
    clickOsc.start(now);
    clickOsc.stop(now + 0.032);

    // 2. Mechanical starter motor gear whine (t = 0.03s -> 0.42s)
    const whineOsc = ctx.createOscillator();
    const whineBp = ctx.createBiquadFilter();
    const whineGain = ctx.createGain();
    whineOsc.type = 'sawtooth';
    whineOsc.frequency.setValueAtTime(185, now + 0.03);
    whineOsc.frequency.exponentialRampToValueAtTime(335, now + 0.38);
    whineBp.type = 'bandpass';
    whineBp.frequency.setValueAtTime(520, now + 0.03);
    whineBp.frequency.exponentialRampToValueAtTime(920, now + 0.38);
    whineBp.Q.value = 2.6;
    whineGain.gain.setValueAtTime(0.001, now + 0.03);
    whineGain.gain.linearRampToValueAtTime(0.075, now + 0.08);
    whineGain.gain.setValueAtTime(0.07, now + 0.31);
    whineGain.gain.exponentialRampToValueAtTime(0.001, now + 0.43);
    whineOsc.connect(whineBp);
    whineBp.connect(whineGain);
    whineGain.connect(bus);
    whineOsc.start(now + 0.03);
    whineOsc.stop(now + 0.45);

    // 3. Accelerating weighted compression cranks ("chuh-CHUH-chuh-CHUH")
    const crankOffsets = [0.04, 0.145, 0.24, 0.322];
    crankOffsets.forEach((offset, i) => {
      const t = now + offset;
      const dur = 0.082 - i * 0.005;
      const osc = ctx.createOscillator();
      const sub = ctx.createOscillator();
      const lp = ctx.createBiquadFilter();
      const g = ctx.createGain();

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(48 + i * 7, t);
      osc.frequency.exponentialRampToValueAtTime(35 + i * 5, t + dur);

      sub.type = 'triangle';
      sub.frequency.setValueAtTime(96 + i * 14, t);
      sub.frequency.exponentialRampToValueAtTime(64 + i * 10, t + dur);

      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(220 + i * 65, t);
      lp.frequency.exponentialRampToValueAtTime(140 + i * 35, t + dur);
      lp.Q.value = 2.1;

      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.28 + i * 0.04, t + 0.014);
      g.gain.exponentialRampToValueAtTime(0.008, t + dur);

      osc.connect(lp);
      sub.connect(lp);
      lp.connect(g);
      g.connect(bus);
      osc.start(t);
      sub.start(t);
      osc.stop(t + dur + 0.01);
      sub.stop(t + dur + 0.01);

      // Subtle mechanical chuff burst on each compression stroke
      if (this.noiseBuffer) {
        const chuff = ctx.createBufferSource();
        chuff.buffer = this.noiseBuffer;
        const cLp = ctx.createBiquadFilter();
        cLp.type = 'bandpass';
        cLp.frequency.setValueAtTime(240 + i * 55, t);
        cLp.Q.value = 1.8;
        const cG = ctx.createGain();
        cG.gain.setValueAtTime(0.001, t);
        cG.gain.linearRampToValueAtTime(0.14 + i * 0.02, t + 0.012);
        cG.gain.exponentialRampToValueAtTime(0.001, t + dur * 0.9);
        chuff.connect(cLp);
        cLp.connect(cG);
        cG.connect(bus);
        chuff.start(t);
        chuff.stop(t + dur);
      }
    });

    // 4. Deep combustion catch thump (t = 0.38s) — chest-punch cylinder fire
    const catchTime = now + 0.38;
    const thump = ctx.createOscillator();
    const thumpGain = ctx.createGain();
    thump.type = 'sine';
    thump.frequency.setValueAtTime(118, catchTime);
    thump.frequency.exponentialRampToValueAtTime(41, catchTime + 0.21);
    thumpGain.gain.setValueAtTime(0.001, catchTime);
    thumpGain.gain.linearRampToValueAtTime(0.55, catchTime + 0.016);
    thumpGain.gain.exponentialRampToValueAtTime(0.001, catchTime + 0.25);
    thump.connect(thumpGain);
    thumpGain.connect(this.masterGain);
    thump.start(catchTime);
    thump.stop(catchTime + 0.27);

    // 5. Twin-bank V8 rev bark + breathing idle settle (t = 0.37s -> 1.52s)
    const engineLp = ctx.createBiquadFilter();
    engineLp.type = 'lowpass';
    engineLp.frequency.setValueAtTime(260, catchTime - 0.01);
    engineLp.frequency.exponentialRampToValueAtTime(2200, catchTime + 0.16);
    engineLp.frequency.exponentialRampToValueAtTime(760, catchTime + 0.44);
    engineLp.frequency.exponentialRampToValueAtTime(340, catchTime + 0.88);
    engineLp.frequency.exponentialRampToValueAtTime(230, catchTime + 1.15);
    engineLp.Q.value = 1.9;

    const engineEnv = ctx.createGain();
    engineEnv.gain.setValueAtTime(0.001, catchTime - 0.01);
    engineEnv.gain.linearRampToValueAtTime(0.46, catchTime + 0.055);
    engineEnv.gain.exponentialRampToValueAtTime(0.32, catchTime + 0.34);
    engineEnv.gain.linearRampToValueAtTime(0.24, catchTime + 0.72);
    engineEnv.gain.exponentialRampToValueAtTime(0.001, catchTime + 1.16);

    // Subtle V8 cam lope modulation on the settling idle
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(14, catchTime);
    lfo.frequency.exponentialRampToValueAtTime(8.5, catchTime + 0.9);
    lfoGain.gain.setValueAtTime(0.0, catchTime);
    lfoGain.gain.linearRampToValueAtTime(4.5, catchTime + 0.38);
    lfoGain.gain.exponentialRampToValueAtTime(1.5, catchTime + 1.05);
    lfo.connect(lfoGain);

    const bankConfigs: Array<{ type: OscillatorType; detune: number; mult: number; vol: number }> = [
      { type: 'sawtooth', detune: -11, mult: 1.0, vol: 0.38 },
      { type: 'sawtooth', detune: 14, mult: 1.008, vol: 0.34 },
      { type: 'triangle', detune: 0, mult: 0.5, vol: 0.42 },
      { type: 'square', detune: 5, mult: 1.5, vol: 0.1 },
    ];

    bankConfigs.forEach((cfg) => {
      const osc = ctx.createOscillator();
      const v = ctx.createGain();
      osc.type = cfg.type;
      osc.detune.value = cfg.detune;
      osc.frequency.setValueAtTime(52 * cfg.mult, catchTime - 0.01);
      osc.frequency.exponentialRampToValueAtTime(158 * cfg.mult, catchTime + 0.17);
      osc.frequency.exponentialRampToValueAtTime(108 * cfg.mult, catchTime + 0.38);
      osc.frequency.exponentialRampToValueAtTime(64 * cfg.mult, catchTime + 0.78);
      osc.frequency.exponentialRampToValueAtTime(56 * cfg.mult, catchTime + 1.15);
      lfoGain.connect(osc.frequency);
      v.gain.value = cfg.vol;
      osc.connect(v);
      v.connect(engineLp);
      osc.start(catchTime - 0.01);
      osc.stop(catchTime + 1.18);
    });

    lfo.start(catchTime);
    lfo.stop(catchTime + 1.16);
    engineLp.connect(engineEnv);
    engineEnv.connect(bus);

    // 6. Layered muffler exhaust roar & quick peak intake hiss
    if (this.noiseBuffer) {
      const exhaust = ctx.createBufferSource();
      exhaust.buffer = this.noiseBuffer;
      const exBp = ctx.createBiquadFilter();
      exBp.type = 'bandpass';
      exBp.frequency.setValueAtTime(210, catchTime);
      exBp.frequency.exponentialRampToValueAtTime(780, catchTime + 0.16);
      exBp.frequency.exponentialRampToValueAtTime(240, catchTime + 0.72);
      exBp.Q.value = 1.05;
      const exG = ctx.createGain();
      exG.gain.setValueAtTime(0.001, catchTime);
      exG.gain.linearRampToValueAtTime(0.36, catchTime + 0.045);
      exG.gain.exponentialRampToValueAtTime(0.11, catchTime + 0.42);
      exG.gain.exponentialRampToValueAtTime(0.001, catchTime + 0.96);
      exhaust.connect(exBp);
      exBp.connect(exG);
      exG.connect(bus);
      exhaust.start(catchTime);
      exhaust.stop(catchTime + 0.98);

      // Subtle turbo / air-intake whoosh near the rev apex
      const hiss = ctx.createBufferSource();
      hiss.buffer = this.noiseBuffer;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(1900, catchTime + 0.11);
      const hG = ctx.createGain();
      hG.gain.setValueAtTime(0.001, catchTime + 0.11);
      hG.gain.linearRampToValueAtTime(0.065, catchTime + 0.19);
      hG.gain.exponentialRampToValueAtTime(0.001, catchTime + 0.48);
      hiss.connect(hp);
      hp.connect(hG);
      hG.connect(this.masterGain);
      hiss.start(catchTime + 0.11);
      hiss.stop(catchTime + 0.5);
    }
  }

  public playBossWarning(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    // Deep cinematic brass horn drop
    [55, 82.41, 110].forEach((freq, i) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const lp = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq * 1.12, now);
      osc.frequency.exponentialRampToValueAtTime(freq, now + 0.45);
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(340, now);
      lp.frequency.exponentialRampToValueAtTime(980, now + 0.22);
      lp.frequency.exponentialRampToValueAtTime(220, now + 0.95);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(i === 0 ? 0.28 : 0.16, now + 0.08);
      g.gain.exponentialRampToValueAtTime(0.001, now + 1.0);
      osc.connect(lp);
      lp.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 1.05);
    });
  }

  public playZombieGroan(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const lp = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(102, now);
    osc.frequency.linearRampToValueAtTime(76, now + 0.38);
    osc.frequency.exponentialRampToValueAtTime(52, now + 0.72);
    lp.type = 'bandpass';
    lp.frequency.setValueAtTime(340, now);
    lp.frequency.linearRampToValueAtTime(210, now + 0.7);
    lp.Q.value = 3.2;
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.18, now + 0.12);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.74);
    osc.connect(lp);
    lp.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.76);
  }

  public playZombieBite(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    const now = this.ctx.currentTime;
    const thud = this.ctx.createOscillator();
    const tg = this.ctx.createGain();
    thud.type = 'triangle';
    thud.frequency.setValueAtTime(165, now);
    thud.frequency.exponentialRampToValueAtTime(48, now + 0.16);
    tg.gain.setValueAtTime(0.32, now);
    tg.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    thud.connect(tg);
    tg.connect(this.masterGain);
    thud.start(now);
    thud.stop(now + 0.2);

    if (this.noiseBuffer) {
      const crunch = this.ctx.createBufferSource();
      crunch.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(980, now);
      bp.Q.value = 1.6;
      const cg = this.ctx.createGain();
      cg.gain.setValueAtTime(0.24, now);
      cg.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      crunch.connect(bp);
      bp.connect(cg);
      cg.connect(this.masterGain);
      crunch.start(now);
      crunch.stop(now + 0.16);
    }
  }

  public playBossHit(heavy = false): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = heavy ? 'sawtooth' : 'square';
    osc.frequency.setValueAtTime(heavy ? 180 : 280, now);
    osc.frequency.exponentialRampToValueAtTime(heavy ? 48 : 88, now + (heavy ? 0.18 : 0.1));
    g.gain.setValueAtTime(heavy ? 0.26 : 0.16, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + (heavy ? 0.2 : 0.11));
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + (heavy ? 0.22 : 0.12));
  }

  public playBossFinisher(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;

    // 1. Charge-up whine (0 -> 0.72s)
    const charge = this.ctx.createOscillator();
    const cg = this.ctx.createGain();
    charge.type = 'sawtooth';
    charge.frequency.setValueAtTime(110, now);
    charge.frequency.exponentialRampToValueAtTime(980, now + 0.72);
    cg.gain.setValueAtTime(0.01, now);
    cg.gain.exponentialRampToValueAtTime(0.28, now + 0.7);
    cg.gain.exponentialRampToValueAtTime(0.001, now + 0.78);
    charge.connect(cg);
    cg.connect(this.masterGain);
    charge.start(now);
    charge.stop(now + 0.8);

    // 2. Massive energy beam strike + sub boom (0.72s -> 1.85s)
    const strikeTime = now + 0.72;
    const beam = this.ctx.createOscillator();
    const bg = this.ctx.createGain();
    beam.type = 'triangle';
    beam.frequency.setValueAtTime(220, strikeTime);
    beam.frequency.exponentialRampToValueAtTime(42, strikeTime + 0.95);
    bg.gain.setValueAtTime(0.45, strikeTime);
    bg.gain.exponentialRampToValueAtTime(0.001, strikeTime + 1.1);
    beam.connect(bg);
    bg.connect(this.masterGain);
    beam.start(strikeTime);
    beam.stop(strikeTime + 1.15);

    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(2600, strikeTime);
      lp.frequency.exponentialRampToValueAtTime(120, strikeTime + 1.05);
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.55, strikeTime);
      ng.gain.exponentialRampToValueAtTime(0.001, strikeTime + 1.15);
      src.connect(lp);
      lp.connect(ng);
      ng.connect(this.masterGain);
      src.start(strikeTime);
      src.stop(strikeTime + 1.2);
    }

    // 3. Heroic victory chord shimmer (1.55s)
    const chordTime = now + 1.55;
    [523.25, 659.25, 783.99, 1046.5].forEach((freq) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, chordTime);
      g.gain.setValueAtTime(0.001, chordTime);
      g.gain.linearRampToValueAtTime(0.14, chordTime + 0.05);
      g.gain.exponentialRampToValueAtTime(0.001, chordTime + 0.65);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(chordTime);
      osc.stop(chordTime + 0.68);
    });
  }
}
