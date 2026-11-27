import type { AudioSystem } from "./audio";
import { storage } from "./storage";

/** Browser-local Chinese TTS with silent degradation and Web Audio ducking. */
export class SpeechSystem {
  enabled = storage.get<boolean>("chem-synth-voice", true);
  private disposed = false;
  private speechId = 0;

  private readonly onVisibility = () => {
    if (document.hidden) this.cancel();
  };

  constructor(private readonly audio: AudioSystem) {
    document.addEventListener("visibilitychange", this.onVisibility);
  }

  toggle(): boolean {
    this.enabled = !this.enabled;
    storage.set("chem-synth-voice", this.enabled);
    if (!this.enabled) this.cancel();
    return this.enabled;
  }

  speak(name: string, trivia: string): void {
    if (!this.enabled || this.disposed || !("speechSynthesis" in window) || !("SpeechSynthesisUtterance" in window)) return;
    this.cancel();
    const id = ++this.speechId;
    try {
      const utterance = new SpeechSynthesisUtterance(`${name}。${trivia}`);
      utterance.lang = "zh-CN";
      utterance.rate = 0.95;
      utterance.pitch = 1;
      utterance.volume = 0.85;
      const finish = () => {
        if (id !== this.speechId || this.disposed) return;
        this.audio.setSpeechDucking(false);
      };
      utterance.onend = finish;
      utterance.onerror = finish;
      this.audio.setSpeechDucking(true);
      window.speechSynthesis.speak(utterance);
    } catch {
      this.audio.setSpeechDucking(false);
    }
  }

  cancel(): void {
    this.speechId += 1;
    try {
      if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    } catch { /* unsupported WebViews degrade silently */ }
    this.audio.setSpeechDucking(false);
  }

  dispose(): void {
    if (this.disposed) return;
    this.cancel();
    this.disposed = true;
    document.removeEventListener("visibilitychange", this.onVisibility);
  }
}
