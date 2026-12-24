class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private unlocked = false;
  private listenersAttached = false;
  private currentAct: 0 | 1 | 2 | 3 = 0;
  private loopTimer: number | null = null;
  private stepIndex = 0;

  constructor() {
    this.attachUnlockListeners();
  }

  private attachUnlockListeners(): void {
    if (this.listenersAttached || typeof window === "undefined") return;
    this.listenersAttached = true;
    const handleGesture = () => {
      this.unlock();
    };
    window.addEventListener("pointerdown", handleGesture, { once: true, capture: true, passive: true });
    window.addEventListener("touchstart", handleGesture, { once: true, capture: true, passive: true });
    window.addEventListener("keydown", handleGesture, { once: true, capture: true, passive: true });
  }

  private ensureContext(): AudioContext | null {
    if (this.muted || !this.unlocked || typeof window === "undefined") return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public unlock(): void {
    this.unlocked = true;
    this.ensureContext();
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(mute: boolean): void {
    this.muted = mute;
    if (mute) {
      this.stopMusic();
    } else if (this.currentAct === 1 || this.currentAct === 2 || this.currentAct === 3) {
      this.startMusic(this.currentAct);
    }
  }

  public setAct(act: 0 | 1 | 2 | 3): void {
    if (this.currentAct === act) return;
    this.currentAct = act;
    if (!this.muted && (act === 1 || act === 2 || act === 3)) {
      this.startMusic(act);
    } else if (act === 0) {
      this.stopMusic();
    }
  }

  private startMusic(act: 1 | 2 | 3): void {
    this.currentAct = act;
    if (this.muted || typeof window === "undefined") return;
    if (this.loopTimer !== null) return;

    const bassNotes = [130.81, 130.81, 164.81, 196.0, 146.83, 146.83, 174.61, 196.0];
    const arpNotes = [523.25, 659.25, 783.99, 659.25, 587.33, 698.46, 880.0, 783.99];
    const leadNotes = [1046.5, 0, 987.77, 1046.5, 1174.66, 0, 1318.51, 1046.5];

    this.loopTimer = window.setInterval(() => {
      if (this.muted || this.currentAct === 0) return;
      const ctx = this.ensureContext();
      if (!ctx) return;

      const idx = this.stepIndex % 8;
      this.stepIndex++;

      // Layer 1 (Acts 1-3): Bouncy bass
      this.tone(bassNotes[idx], 0.14, "triangle", 0.045, 0);

      // Layer 2 (Acts 2-3): Crisp arpeggio
      if (this.currentAct >= 2) {
        this.tone(arpNotes[idx], 0.1, "square", 0.025, 0.02);
      }

      // Layer 3 (Act 3): Lead + percussion tick
      if (this.currentAct >= 3) {
        if (leadNotes[idx] > 0) {
          this.tone(leadNotes[idx], 0.11, "sine", 0.03, 0.01);
        }
        if (idx % 2 === 1) {
          this.noise(0.04, 0.02, 2400);
        }
      }
    }, 220);
  }

  public stopMusic(): void {
    if (this.loopTimer !== null && typeof window !== "undefined") {
      window.clearInterval(this.loopTimer);
      this.loopTimer = null;
    }
  }

  private tone(
    freq: number,
    duration: number,
    type: OscillatorType = "sine",
    gainPeak = 0.12,
    delay = 0,
    slideToFreq?: number
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideToFreq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideToFreq), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  private noise(duration: number, gainPeak = 0.1, filterFreq = 1200): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const sampleCount = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = filterFreq;
    const gain = ctx.createGain();
    const now = ctx.currentTime;
    gain.gain.setValueAtTime(gainPeak, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
  }

  public playIntroHum(): void {
    this.tone(110, 1.4, "sine", 0.05, 0, 130);
  }

  public playThunder(): void {
    this.noise(0.55, 0.22, 260);
    this.tone(95, 0.45, "sawtooth", 0.14, 0, 42);
  }

  public playFanfare(): void {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      this.tone(f, 0.22, "triangle", 0.12, i * 0.09);
    });
  }

  public playSinkSplash(): void {
    this.noise(0.2, 0.1, 1400);
    this.tone(320, 0.18, "sine", 0.11, 0, 620);
  }

  public playLockClink(): void {
    this.tone(900, 0.08, "square", 0.08, 0);
    this.tone(680, 0.1, "square", 0.08, 0.06);
  }

  public playScratch(bpm: number): void {
    const base = 240 + Math.min(200, bpm);
    this.tone(base, 0.06, "sawtooth", 0.09, 0, base * 1.45);
    this.tone(base * 1.4, 0.05, "sawtooth", 0.07, 0.05, base * 0.7);
  }

  public playCrowdBoo(): void {
    this.tone(190, 0.25, "sawtooth", 0.09, 0, 130);
    this.tone(160, 0.3, "sawtooth", 0.08, 0.12, 110);
  }

  public playFaucetBlast(): void {
    this.noise(0.28, 0.16, 1800);
    this.tone(240, 0.25, "triangle", 0.14, 0, 740);
  }

  public playCheckpoint(): void {
    this.tone(587.33, 0.1, "square", 0.09, 0);
    this.tone(880, 0.24, "square", 0.11, 0.09);
  }

  public playDiceThrow(): void {
    [320, 420, 520, 640].forEach((f, i) => this.tone(f, 0.05, "triangle", 0.08, i * 0.045));
  }

  public playGlassShatter(): void {
    this.noise(0.32, 0.22, 3400);
    this.tone(1400, 0.12, "square", 0.1, 0, 320);
    this.tone(1900, 0.15, "triangle", 0.08, 0.04, 480);
  }

  public playPigeonCoo(): void {
    this.tone(520, 0.1, "sine", 0.09, 0, 640);
    this.tone(640, 0.12, "sine", 0.09, 0.11, 490);
  }

  public playGulpGrow(): void {
    this.tone(260, 0.25, "triangle", 0.12, 0, 780);
  }

  public playDialTone(): void {
    this.tone(697, 0.08, "sine", 0.08, 0);
    this.tone(1209, 0.08, "sine", 0.08, 0);
  }

  public playProTicket(): void {
    this.tone(880, 0.08, "triangle", 0.12, 0);
    this.tone(1174.66, 0.12, "triangle", 0.12, 0.07);
    this.tone(1567.98, 0.2, "triangle", 0.12, 0.14);
  }

  public playGravityFlip(): void {
    this.tone(620, 0.26, "sawtooth", 0.1, 0, 220);
  }

  public playOperatorWake(): void {
    this.tone(523.25, 0.09, "square", 0.09, 0);
    this.tone(783.99, 0.14, "square", 0.09, 0.08);
  }

  public playWarpPipe(): void {
    [420, 340, 270, 210].forEach((f, i) => this.tone(f, 0.07, "square", 0.09, i * 0.06));
  }

  public playFilterClog(): void {
    this.noise(0.14, 0.14, 420);
    this.tone(180, 0.16, "sawtooth", 0.12, 0, 95);
  }

  public playFilterClean(): void {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => this.tone(f, 0.14, "sine", 0.1, i * 0.06));
  }

  public playLaserZap(): void {
    this.tone(980, 0.09, "sawtooth", 0.08, 0, 260);
  }

  public playTrayDump(): void {
    this.noise(0.24, 0.14, 900);
    this.tone(240, 0.22, "square", 0.12, 0, 480);
  }

  public playSlotPull(): void {
    this.tone(300, 0.14, "triangle", 0.11, 0, 180);
  }

  public playSlotWin(): void {
    [659.25, 783.99, 987.77, 1318.51].forEach((f, i) => this.tone(f, 0.15, "square", 0.09, i * 0.07));
  }

  public playWheelTick(): void {
    this.tone(720, 0.03, "triangle", 0.06, 0);
  }

  public playJudge(approved: boolean): void {
    if (approved) {
      this.tone(523.25, 0.1, "triangle", 0.12, 0);
      this.tone(783.99, 0.2, "triangle", 0.12, 0.08);
    } else {
      this.tone(240, 0.16, "sawtooth", 0.11, 0);
      this.tone(180, 0.26, "sawtooth", 0.11, 0.12);
    }
  }

  public playStamp(approved: boolean): void {
    this.noise(0.1, 0.14, 650);
    this.playJudge(approved);
  }

  public playScissors(): void {
    this.tone(1300, 0.07, "square", 0.09, 0, 700);
    this.noise(0.1, 0.1, 2200);
  }

  public playParcelPop(): void {
    this.tone(380, 0.12, "sine", 0.14, 0, 880);
    this.playFanfare();
  }

  public playTrophyDrop(): void {
    [587.33, 739.99, 880, 1174.66].forEach((f, i) => this.tone(f, 0.18, "triangle", 0.12, i * 0.07));
  }
}

export const soundEngine = new SoundEngine();
