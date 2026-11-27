import { LEVELS, scoreFor } from "./chemistry";
import { storage } from "./storage";

export interface PlayerProgress {
  version: 2;
  unlocked: number;
  currentLevel: number;
  stars: Record<string, number>;
}

const DEFAULT_PROGRESS: PlayerProgress = { version: 2, unlocked: 1, currentLevel: 1, stars: {} };

export function loadProgress(): PlayerProgress {
  const raw = storage.get<Partial<PlayerProgress>>("chem-synth-progress-v2", DEFAULT_PROGRESS);
  const stars = raw.stars && typeof raw.stars === "object" ? raw.stars : {};
  const unlocked = Math.max(1, Math.min(LEVELS.length, Number(raw.unlocked) || 1));
  const currentLevel = Math.max(1, Math.min(unlocked, Number(raw.currentLevel) || 1));
  return { version: 2, unlocked, currentLevel, stars };
}

export function saveProgress(progress: PlayerProgress): void {
  storage.set("chem-synth-progress-v2", progress);
}

export function completeLevel(progress: PlayerProgress, levelId: number, stars: number): PlayerProgress {
  const previousBest = Number(progress.stars[String(levelId)]) || 0;
  const next: PlayerProgress = {
    version: 2,
    unlocked: Math.max(progress.unlocked, Math.min(LEVELS.length, levelId + 1)),
    currentLevel: Math.min(LEVELS.length, levelId + 1),
    stars: { ...progress.stars, [String(levelId)]: Math.max(previousBest, stars) },
  };
  saveProgress(next);
  return next;
}

export function totalScore(progress: PlayerProgress): number {
  return Object.values(progress.stars).reduce((sum, stars) => sum + scoreFor(Number(stars) || 0), 0);
}

export function resetProgress(): PlayerProgress {
  saveProgress(DEFAULT_PROGRESS);
  return { ...DEFAULT_PROGRESS, stars: {} };
}
