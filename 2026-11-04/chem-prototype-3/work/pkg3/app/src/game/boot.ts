import { AudioSystem } from './audio'
import { ChemGame } from './store'

declare global {
  interface Window {
    __GAME_READY__?: boolean
    __chemGame?: {
      state: () => ReturnType<ChemGame['debugState']>
      start: () => void
      win: () => void
      lose: () => void
    }
  }
}

export const game = new ChemGame()
let audio: AudioSystem | null = null
let keyboardAttached = false

const onKeyDown = (event: KeyboardEvent) => {
  const phase = game.getSnapshot().phase
  if (event.code === 'Space') {
    event.preventDefault()
    if (phase === 'title') game.start()
    else if (phase === 'result') game.restart()
  }
  if (event.code === 'Escape' || event.code === 'KeyP') {
    if (phase === 'playing' || phase === 'paused') game.togglePause()
  }
  if (event.code === 'KeyE' && phase === 'playing') game.endTurn()
}

export function startGame(): void {
  if (!audio) audio = new AudioSystem()
  game.onSound = (name) => audio?.sfx(name)
  if (!keyboardAttached) {
    window.addEventListener('keydown', onKeyDown)
    keyboardAttached = true
  }
  window.__chemGame = {
    state: () => game.debugState(),
    start: () => game.start('standard'),
    win: () => game.debugWin(),
    lose: () => game.debugLose(),
  }
  window.__GAME_READY__ = true
}

export function stopGame(): void {
  audio?.dispose()
  audio = null
  game.onSound = () => {}
  if (keyboardAttached) {
    window.removeEventListener('keydown', onKeyDown)
    keyboardAttached = false
  }
  window.__GAME_READY__ = false
}

export function toggleAudio(): boolean {
  if (!audio) audio = new AudioSystem()
  return audio.toggleMute()
}

export function audioMuted(): boolean {
  return audio?.muted ?? false
}

export function tutorialVoiceSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window
}

export function speakTutorial(text: string): void {
  audio?.speak(text)
}

export function speakHint(text: string): void {
  audio?.speak(text)
}

export function stopTutorialSpeech(): void {
  audio?.stopSpeech()
}
