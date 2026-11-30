import { contestantById, dailyAnswer, elapsedTime, gameStatus, MAX_GUESSES, type Game } from './game';

export const STORAGE_KEY = 'taskmastle:v2';
const OLD_STORAGE_KEY = 'taskmastle:v1';
export interface Store {
  version: 2;
  daily: Record<string, Game>;
  practice: Game | null;
}
export function emptyStore(): Store {
  return { version: 2, daily: {}, practice: null };
}
export function newGame(answerId: string): Game {
  return { answerId, guesses: [], gaveUp: false, startedAt: null, finishedAt: null };
}

function isGame(value: unknown): value is Game {
  if (!value || typeof value !== 'object') return false;
  const g = value as Record<string, unknown>;
  if (typeof g.answerId !== 'string' || !contestantById.has(g.answerId) ||
    typeof g.gaveUp !== 'boolean' || !Array.isArray(g.guesses) || g.guesses.length > MAX_GUESSES ||
    !g.guesses.every(id => typeof id === 'string' && contestantById.has(id)) ||
    new Set(g.guesses).size !== g.guesses.length) return false;
  const correctIndex = g.guesses.indexOf(g.answerId);
  if (correctIndex !== -1 && (correctIndex !== g.guesses.length - 1 || g.gaveUp)) return false;
  const terminal = g.gaveUp || correctIndex !== -1 || g.guesses.length === MAX_GUESSES;
  if (g.guesses.length === 0) return !g.gaveUp && g.startedAt === null && g.finishedAt === null;
  if (typeof g.startedAt !== 'number' || !Number.isSafeInteger(g.startedAt) || g.startedAt < 0) return false;
  if (!terminal) return g.finishedAt === null;
  return typeof g.finishedAt === 'number' && Number.isSafeInteger(g.finishedAt) && g.finishedAt >= g.startedAt;
}

export function parseStore(text: string): Store {
  const value: unknown = JSON.parse(text);
  if (!value || typeof value !== 'object') throw new Error('Saved progress is not valid.');
  const data = value as Record<string, unknown>;
  if (data.version !== 2 || !data.daily || typeof data.daily !== 'object' || Array.isArray(data.daily) ||
    (data.practice !== null && !isGame(data.practice))) throw new Error('Saved progress has an unsupported format.');
  for (const [date, game] of Object.entries(data.daily)) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(Date.parse(date)) ||
      new Date(date).toISOString().slice(0, 10) !== date || !isGame(game) || dailyAnswer(date).id !== game.answerId) {
      throw new Error('A saved daily task is invalid.');
    }
  }
  return { version: 2, daily: data.daily as Record<string, Game>, practice: data.practice as Game | null };
}

export function loadStore(): Store {
  const text = localStorage.getItem(STORAGE_KEY);
  const store = text === null ? emptyStore() : parseStore(text);
  if (localStorage.getItem(OLD_STORAGE_KEY) !== null) {
    if (text === null) saveStore(store);
    localStorage.removeItem(OLD_STORAGE_KEY);
  }
  return store;
}
export function saveStore(store: Store): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
}

export function statistics(store: Store, today: string) {
  const completed = Object.entries(store.daily).filter(([date, game]) => date <= today && gameStatus(game) !== 'playing')
    .sort(([a], [b]) => a.localeCompare(b));
  const wins = completed.filter(([, game]) => gameStatus(game) === 'won');
  const winTimes = wins.map(([, game]) => elapsedTime(game)!);
  const lastCompleted = completed.at(-1)?.[1];
  const distribution = Array.from({ length: MAX_GUESSES }, (_, i) => wins.filter(([, g]) => g.guesses.length === i + 1).length);
  let bestStreak = 0;
  let run = 0;
  let previousWin = 0;
  for (const [date, game] of completed) {
    const day = Date.parse(date) / 86_400_000;
    run = gameStatus(game) === 'won' ? (day === previousWin + 1 ? run + 1 : 1) : 0;
    if (gameStatus(game) === 'won') previousWin = day;
    bestStreak = Math.max(bestStreak, run);
  }
  let currentStreak = 0;
  let day = Date.parse(today);
  if (!store.daily[today] || gameStatus(store.daily[today]) === 'playing') day -= 86_400_000;
  for (; ; day -= 86_400_000) {
    const date = new Date(day).toISOString().slice(0, 10);
    if (!store.daily[date] || gameStatus(store.daily[date]) !== 'won') break;
    currentStreak++;
  }
  return {
    played: completed.length, wins: wins.length,
    winRate: completed.length ? Math.round((wins.length / completed.length) * 100) : 0,
    currentStreak, bestStreak, distribution,
    lastTime: lastCompleted ? elapsedTime(lastCompleted) : null,
    bestTime: winTimes.length ? Math.min(...winTimes) : null,
    averageTime: winTimes.length ? Math.round(winTimes.reduce((sum, time) => sum + time, 0) / winTimes.length) : null,
  };
}
