import { WALTZ_BPM } from '../types/game3d';

/**
 * 100% procedural Web Audio API sound engine for MASCHERA 3D.
 * Zero external audio files — unlocked automatically on first user gesture.
 */
export class SoundEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private droneGain: GainNode | null = null;
  private humOsc: OscillatorNode | null = null;
  private humOsc2: OscillatorNode | null = null;
  private humGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted = false;
  private waltzTimer: number | null = null;
  private waltzStep = 0;
  private unlocked = false;

  // Venetian D-minor harpsichord arpeggio (Hz)
  private readonly chords = [
    [146.83, 220.0, 293.66], // Dm
    [174.61, 220.0, 349.23], // F
    [116.54, 174.61, 293.66], // Bb
    [110.0, 164.81, 277.18], // A major dominant tension
  ];

  private readonly harpsichordMel = [
    587.33, 0, 523.25,
    440.0, 0, 523.25,
    466.16, 0, 440.0,
    392.0, 349.23, 329.63,
  ];

  public isMuted(): boolean {
    return this.muted;
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.muted ? 0 : 0.78, this.ctx.currentTime, 0.04);
    }
    if (this.muted && this.humGain && this.ctx) {
      this.humGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.03);
    }
    return this.muted;
  }

  public unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.78;
      this.master.connect(this.ctx.destination);
      this.createNoiseBuffer();
      this.setupDrone();
      this.setupLanternHum();
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
    if (!this.unlocked) {
      this.unlocked = true;
      this.startWaltzLoop();
    }
  }

  private createNoiseBuffer(): void {
    if (!this.ctx) return;
    const len = Math.floor(this.ctx.sampleRate * 0.9);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    this.noiseBuffer = buf;
  }

  private setupDrone(): void {
    if (!this.ctx || !this.master) return;
    this.droneGain = this.ctx.createGain();
    this.droneGain.gain.value = 0.045;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 190;

    const d1 = this.ctx.createOscillator();
    d1.type = 'sawtooth';
    d1.frequency.value = 73.42; // D2
    const d2 = this.ctx.createOscillator();
    d2.type = 'triangle';
    d2.frequency.value = 110.0; // A2

    d1.connect(lp);
    d2.connect(lp);
    lp.connect(this.droneGain);
    this.droneGain.connect(this.master);
    d1.start();
    d2.start();
  }

  private setupLanternHum(): void {
    if (!this.ctx || !this.master) return;
    this.humGain = this.ctx.createGain();
    this.humGain.gain.value = 0;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 760;
    bp.Q.value = 2.8;

    this.humOsc = this.ctx.createOscillator();
    this.humOsc.type = 'sawtooth';
    this.humOsc.frequency.value = 180;
    this.humOsc2 = this.ctx.createOscillator();
    this.humOsc2.type = 'triangle';
    this.humOsc2.frequency.value = 390;

    this.humOsc.connect(bp);
    this.humOsc2.connect(bp);
    bp.connect(this.humGain);
    this.humGain.connect(this.master);
    this.humOsc.start();
    this.humOsc2.start();
  }

  private startWaltzLoop(): void {
    if (this.waltzTimer !== null) return;
    const beatMs = (60 / WALTZ_BPM) * 1000;
    this.waltzTimer = window.setInterval(() => {
      if (!this.ctx || !this.master || this.muted || this.ctx.state !== 'running') return;
      const bar = Math.floor(this.waltzStep / 3) % this.chords.length;
      const beat = this.waltzStep % 3;
      const freq = this.chords[bar][beat];
      this.playHarpsichord(freq, beat === 0 ? 0.055 : 0.032, beat === 0 ? 0.9 : 0.55);

      const mel = this.harpsichordMel[this.waltzStep % this.harpsichordMel.length];
      if (mel > 0) this.playHarpsichord(mel, 0.02, 0.68);
      this.waltzStep++;
    }, beatMs);
  }

  private playHarpsichord(freq: number, peak: number, dur: number): void {
    if (!this.ctx || !this.master) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(2200, t);
    lp.frequency.exponentialRampToValueAtTime(620, t + dur);

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);

    osc.connect(lp);
    lp.connect(g);
    g.connect(this.master);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  /** Soft echoing marble footstep synced to player head-bob. */
  public playFootstep(isSprint: boolean): void {
    if (!this.ctx || !this.master || this.muted || !this.noiseBuffer) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = isSprint ? 520 + Math.random() * 140 : 410 + Math.random() * 110;
    bp.Q.value = 1.6;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(isSprint ? 0.075 : 0.045, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.085);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.master);
    src.start(t);
    src.stop(t + 0.095);
  }

  /** Resonant glass-ring whoosh when raising or lowering the Truth Glass. */
  public playGlassToggle(raised: boolean): void {
    this.unlock();
    if (!this.ctx || !this.master || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    if (raised) {
      osc.frequency.setValueAtTime(520, t);
      osc.frequency.exponentialRampToValueAtTime(1180, t + 0.16);
    } else {
      osc.frequency.setValueAtTime(980, t);
      osc.frequency.exponentialRampToValueAtTime(420, t + 0.14);
    }
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.075, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.24);
    osc.connect(g);
    g.connect(this.master);
    osc.start(t);
    osc.stop(t + 0.26);
  }

  /** Crisp crystalline chord on anchoring a Spectral Bridge. */
  public playAnchor(): void {
    this.unlock();
    if (!this.ctx || !this.master || this.muted) return;
    const t = this.ctx.currentTime;
    const freqs = [880.0, 1174.66, 1760.0, 2349.32];
    freqs.forEach((f, i) => {
      const osc = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      osc.type = i === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(f * 0.97, t + i * 0.016);
      osc.frequency.exponentialRampToValueAtTime(f, t + i * 0.016 + 0.05);
      g.gain.setValueAtTime(0.0001, t + i * 0.016);
      g.gain.linearRampToValueAtTime(i === 0 ? 0.12 : 0.06, t + i * 0.016 + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.016 + 0.48);
      osc.connect(g);
      g.connect(this.master!);
      osc.start(t + i * 0.016);
      osc.stop(t + i * 0.016 + 0.5);
    });
  }

  /** Fracture snap when unmaking/shattering the active Reality Anchor. */
  public playShatter(byLantern = false): void {
    this.unlock();
    if (!this.ctx || !this.master || this.muted) return;
    const t = this.ctx.currentTime;
    const count = byLantern ? 8 : 5;
    for (let i = 0; i < count; i++) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      const f = (byLantern ? 1500 : 1200) + Math.random() * 2100;
      const d = i * 0.02;
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t + d);
      osc.frequency.exponentialRampToValueAtTime(f * 0.65, t + d + 0.14);
      g.gain.setValueAtTime(0.0001, t + d);
      g.gain.linearRampToValueAtTime(byLantern ? 0.085 : 0.06, t + d + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.16);
      osc.connect(g);
      g.connect(this.master);
      osc.start(t + d);
      osc.stop(t + d + 0.18);
    }
    this.playNoise(byLantern ? 0.28 : 0.18, 2300, byLantern ? 0.13 : 0.08);
  }

  /** Subtle crackling warning sound while standing on a grace bridge. */
  public playCrackTick(): void {
    if (!this.ctx || !this.master || this.muted) return;
    this.playNoise(0.055, 2900, 0.04);
  }

  /** Golden Seal pickup chord. */
  public playSeal(): void {
    this.unlock();
    if (!this.ctx || !this.master || this.muted) return;
    const t = this.ctx.currentTime;
    [587.33, 739.99, 880.0, 1174.66].forEach((f, i) => {
      const osc = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, t + i * 0.055);
      g.gain.setValueAtTime(0.0001, t + i * 0.055);
      g.gain.linearRampToValueAtTime(0.13, t + i * 0.055 + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.055 + 0.8);
      osc.connect(g);
      g.connect(this.master!);
      osc.start(t + i * 0.055);
      osc.stop(t + i * 0.055 + 0.85);
    });
  }

  /** Lagoon splash + porcelain shatter chimes on assassin canal takedown! */
  public playTakedown(): void {
    this.unlock();
    if (!this.ctx || !this.master || this.muted) return;
    this.playNoise(0.5, 580, 0.26);
    const t = this.ctx.currentTime;
    for (let i = 0; i < 6; i++) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      const f = 1800 + Math.random() * 1900;
      const d = 0.04 + i * 0.028;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, t + d);
      osc.frequency.exponentialRampToValueAtTime(f * 0.72, t + d + 0.11);
      g.gain.setValueAtTime(0.0001, t + d);
      g.gain.linearRampToValueAtTime(0.07, t + d + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.14);
      osc.connect(g);
      g.connect(this.master);
      osc.start(t + d);
      osc.stop(t + d + 0.16);
    }
    this.playHarpsichord(587.33, 0.16, 1.0);
    this.playHarpsichord(880.0, 0.12, 0.8);
  }

  /** Deep metallic San Marco bronze bell toll (Sovereign Seal & 12th Bell Finale). */
  public playBellToll(intensity = 1.0): void {
    this.unlock();
    if (!this.ctx || !this.master || this.muted) return;
    const t = this.ctx.currentTime;
    const base = 130.81; // C3 deep Venetian bronze
    const partials: [number, number, number][] = [
      [0.5, 0.16, 4.2],
      [1.0, 0.28, 3.6],
      [1.19, 0.15, 3.0],
      [2.0, 0.12, 2.4],
      [2.76, 0.07, 1.7],
      [4.07, 0.05, 1.1],
    ];
    partials.forEach(([ratio, amp, dur]) => {
      const osc = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(base * ratio, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(amp * intensity, t + 0.014);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(g);
      g.connect(this.master!);
      osc.start(t);
      osc.stop(t + dur + 0.06);
    });
  }

  public playCaught(): void {
    this.unlock();
    if (!this.ctx || !this.master || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(146.83, t);
    osc.frequency.exponentialRampToValueAtTime(65.41, t + 0.55);
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 380;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.2, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.62);
    osc.connect(lp);
    lp.connect(g);
    g.connect(this.master);
    osc.start(t);
    osc.stop(t + 0.65);
    this.playNoise(0.22, 1600, 0.1);
  }

  public playClear(): void {
    this.unlock();
    if (!this.ctx || !this.master || this.muted) return;
    const t = this.ctx.currentTime;
    [293.66, 369.99, 440.0, 587.33, 739.99].forEach((f, i) => {
      const osc = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      osc.type = i < 2 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(f, t + i * 0.045);
      g.gain.setValueAtTime(0.0001, t + i * 0.045);
      g.gain.linearRampToValueAtTime(0.095, t + i * 0.045 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.045 + 1.25);
      osc.connect(g);
      g.connect(this.master!);
      osc.start(t + i * 0.045);
      osc.stop(t + i * 0.045 + 1.3);
    });
  }

  public updateLanternHum(ratio: number): void {
    if (!this.ctx || !this.humGain || !this.humOsc || !this.humOsc2) return;
    const t = this.ctx.currentTime;
    if (this.muted || ratio <= 0.01) {
      this.humGain.gain.setTargetAtTime(0, t, 0.04);
      return;
    }
    const c = Math.min(1, Math.max(0, ratio));
    this.humGain.gain.setTargetAtTime(0.03 + c * 0.12, t, 0.03);
    this.humOsc.frequency.setTargetAtTime(190 + c * 360, t, 0.03);
    this.humOsc2.frequency.setTargetAtTime(380 + c * 720, t, 0.03);
  }

  private playNoise(dur: number, cutoffHz: number, peak: number): void {
    if (!this.ctx || !this.master || !this.noiseBuffer) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = cutoffHz;
    bp.Q.value = 0.85;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.master);
    src.start(t);
    src.stop(t + dur + 0.02);
  }

  /** Crisp dazzling Venetian Glass Ward / Stiletto counter burst (E key). */
  public playShardDefend(): void {
    this.unlock();
    if (!this.ctx || !this.master || this.muted) return;
    const t = this.ctx.currentTime;
    this.playNoise(0.24, 3400, 0.16);
    [1318.5, 1760.0, 2637.0, 3520.0].forEach((f, idx) => {
      const osc = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      osc.type = idx % 2 === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(f * 1.12, t + idx * 0.012);
      osc.frequency.exponentialRampToValueAtTime(f * 0.78, t + idx * 0.012 + 0.28);
      g.gain.setValueAtTime(0.0001, t + idx * 0.012);
      g.gain.linearRampToValueAtTime(0.11 - idx * 0.02, t + idx * 0.012 + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t + idx * 0.012 + 0.34);
      osc.connect(g);
      g.connect(this.master!);
      osc.start(t + idx * 0.012);
      osc.stop(t + idx * 0.012 + 0.36);
    });
  }

  public dispose(): void {
    if (this.waltzTimer !== null) {
      window.clearInterval(this.waltzTimer);
      this.waltzTimer = null;
    }
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
