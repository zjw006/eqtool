import { storage } from "./storage";

/** Procedural Web Audio palette from the audiovisual specification. No audio files. */
export class AudioSystem {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private disposed = false;
  private speechDucking = false;
  muted = storage.get<boolean>("chem-synth-muted", false);

  private readonly unlock = () => {
    if (this.muted || this.disposed) return;
    this.ensureCtx();
  };

  private readonly onVisibility = () => {
    if (!this.ctx) return;
    if (document.hidden) void this.ctx.suspend();
    else if (!this.muted) void this.ctx.resume();
  };

  constructor() {
    window.addEventListener("pointerdown", this.unlock, { passive: true });
    window.addEventListener("keydown", this.unlock);
    document.addEventListener("visibilitychange", this.onVisibility);
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    window.removeEventListener("pointerdown", this.unlock);
    window.removeEventListener("keydown", this.unlock);
    document.removeEventListener("visibilitychange", this.onVisibility);
    this.master?.disconnect();
    this.master = null;
    const ctx = this.ctx;
    this.ctx = null;
    if (ctx && ctx.state !== "closed") void ctx.close();
  }

  private ensureCtx(): AudioContext | null {
    if (this.disposed || this.muted) return null;
    if (!this.ctx) {
      this.ctx = new AudioContext();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.18;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === "suspended") void this.ctx.resume();
    return this.ctx;
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    storage.set("chem-synth-muted", this.muted);
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.muted ? 0 : this.speechDucking ? 0.05 : 0.18, this.ctx.currentTime, 0.02);
    }
    if (!this.muted) this.ensureCtx();
    return this.muted;
  }

  setSpeechDucking(ducking: boolean): void {
    this.speechDucking = ducking;
    if (this.master && this.ctx) {
      const gain = this.muted ? 0 : ducking ? 0.05 : 0.18;
      this.master.gain.setTargetAtTime(gain, this.ctx.currentTime, 0.025);
    }
  }

  private tone(frequency: number, duration: number, gain: number, type: OscillatorType = "sine", delay = 0, endFrequency?: number): void {
    const ctx = this.ensureCtx();
    if (!ctx || !this.master) return;
    const start = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(frequency, start);
    if (endFrequency) osc.frequency.exponentialRampToValueAtTime(endFrequency, start + duration);
    env.gain.setValueAtTime(0.0001, start);
    env.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), start + 0.008);
    env.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(env).connect(this.master);
    osc.start(start);
    osc.stop(start + duration + 0.02);
  }

  ui(): void { this.tone(440, 0.055, 0.08, "sine", 0, 520); }
  select(): void { this.tone(523, 0.085, 0.12, "triangle", 0, 659); }
  backtrack(): void { this.tone(659, 0.07, 0.07, "triangle", 0, 523); }

  bond(count: number, kind: "atom" | "group" | "molecule"): void {
    if (kind === "group") {
      [523, 659, 784].forEach((note) => this.tone(note, 0.16, 0.06, "triangle"));
    } else {
      for (let i = 0; i < Math.min(count, 4); i += 1) this.tone(523 * 2 ** (i * 4 / 12), 0.1, 0.065, "triangle", i * 0.07);
    }
    if (kind === "molecule") this.tone(1568, 0.08, 0.07, "sine", 0.08);
  }

  success(): void {
    [261.6, 329.6, 392].forEach((note) => this.tone(note, 0.5, 0.11, "sine"));
    this.tone(1318, 0.18, 0.045, "sine", 0.1);
  }

  error(): void {
    this.tone(110, 0.22, 0.07, "triangle");
    this.tone(123, 0.22, 0.055, "triangle");
  }

  fall(): void {
    for (let i = 0; i < 5; i += 1) this.tone(740 - i * 75, 0.05, 0.035, "triangle", i * 0.055);
  }

  shuffle(): void {
    this.tone(200, 0.18, 0.08, "sine", 0, 400);
    this.tone(400, 0.18, 0.07, "sine", 0.16, 590);
  }

  stars(count: number): void {
    if (count === 1) this.tone(392, 0.4, 0.1);
    if (count === 2) { this.tone(392, 0.45, 0.1); this.tone(494, 0.45, 0.08); }
    if (count === 3) [523, 659, 784].forEach((note, i) => this.tone(note, 0.6, 0.09, "sine", i * 0.09));
  }

  unlockCodex(): void {
    this.tone(880, 0.15, 0.075);
    this.tone(1174.7, 0.25, 0.075, "sine", 0.13);
    this.tone(1174.7, 0.18, 0.022, "sine", 0.25);
  }

  ratingDrop(): void { this.tone(220, 0.1, 0.05); }
}
