import { AudioSystem } from "./audio";
import { SpeechSystem } from "./speech";

declare global {
  interface Window {
    __GAME_READY__?: boolean;
  }
}

export interface GameSystems {
  audio: AudioSystem;
  speech: SpeechSystem;
}

let systems: GameSystems | null = null;

export function startGame(): GameSystems {
  stopGame();
  const audio = new AudioSystem();
  systems = { audio, speech: new SpeechSystem(audio) };
  window.__GAME_READY__ = true;
  return systems;
}

export function stopGame(): void {
  systems?.speech.dispose();
  systems?.audio.dispose();
  systems = null;
  window.__GAME_READY__ = false;
}
