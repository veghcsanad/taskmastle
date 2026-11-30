import { afterEach, describe, expect, it, vi } from 'vitest';
import { addGuess, contestants, dailyAnswer, giveUp } from './game';
import { emptyStore, loadStore, newGame, parseStore, statistics, STORAGE_KEY, type Store } from './storage';

function finish(store: Store, date: string, won: boolean, duration = 0): Store {
  const game = newGame(dailyAnswer(date).id);
  const other = contestants.find(c => c.id !== game.answerId)!;
  const started = addGuess(game, other.id, 1000);
  return { ...store, daily: { ...store.daily, [date]: won ? addGuess(started, game.answerId, 1000 + duration) : giveUp(started, 1000 + duration) } };
}
afterEach(() => vi.unstubAllGlobals());
describe('saved progress', () => {
  it('round-trips both modes including completed games', () => {
    const store = finish(emptyStore(), '2026-11-30', true);
    store.practice = addGuess(newGame(contestants[0].id), contestants[1].id);
    expect(parseStore(JSON.stringify(store))).toEqual(store);
  });
  it.each([
    'null', '[]', '{}', 'bad json',
    JSON.stringify({ ...emptyStore(), version: 1 }),
    JSON.stringify({ ...emptyStore(), practice: { answerId: 'missing', guesses: [], gaveUp: false } }),
    JSON.stringify({ ...emptyStore(), practice: { ...newGame(contestants[0].id), guesses: [contestants[1].id, contestants[1].id] } }),
    JSON.stringify({ ...emptyStore(), practice: { ...newGame(contestants[0].id), guesses: [contestants[0].id, contestants[1].id] } }),
    JSON.stringify({ ...emptyStore(), practice: { ...newGame(contestants[0].id), guesses: [contestants[0].id], gaveUp: true } }),
    JSON.stringify({ ...emptyStore(), practice: { ...newGame(contestants[0].id), guesses: contestants.slice(1, 12).map(c => c.id) } }),
    JSON.stringify({ ...emptyStore(), daily: { '2026-02-31': newGame(contestants[0].id) } }),
    JSON.stringify({ ...emptyStore(), daily: { '2026-11-30': newGame(dailyAnswer('2026-12-01').id) } }),
    JSON.stringify({ ...emptyStore(), practice: { ...newGame(contestants[0].id), startedAt: 1000 } }),
    JSON.stringify({ ...emptyStore(), practice: { ...newGame(contestants[0].id), guesses: [contestants[1].id], startedAt: null } }),
    JSON.stringify({ ...emptyStore(), practice: { ...newGame(contestants[0].id), guesses: [contestants[1].id], startedAt: 1000, finishedAt: 2000 } }),
    JSON.stringify({ ...emptyStore(), practice: { ...newGame(contestants[0].id), guesses: [contestants[0].id], startedAt: 1000, finishedAt: null } }),
    JSON.stringify({ ...emptyStore(), practice: { ...newGame(contestants[0].id), guesses: [contestants[0].id], startedAt: 1000, finishedAt: 999 } }),
  ])('rejects corrupt or incompatible saved data (%#)', text => {
    expect(() => parseStore(text)).toThrow();
  });
  it('resets and removes old data, then keeps new data on subsequent loads', () => {
    const data = new Map<string, string>([['taskmastle:v1', JSON.stringify({ version: 1, daily: { old: 'data' }, practice: null })]]);
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => data.get(key) ?? null,
      setItem: (key: string, value: string) => data.set(key, value),
      removeItem: (key: string) => data.delete(key),
    });
    expect(loadStore()).toEqual(emptyStore());
    expect(data.has('taskmastle:v1')).toBe(false);
    const next = finish(emptyStore(), '2026-11-30', true, 12000);
    data.set(STORAGE_KEY, JSON.stringify(next));
    expect(loadStore()).toEqual(next);
  });
  it('does not delete old data if saving the reset fails', () => {
    const removeItem = vi.fn();
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => key === 'taskmastle:v1' ? 'old progress' : null,
      setItem: () => { throw new Error('Storage unavailable'); },
      removeItem,
    });
    expect(() => loadStore()).toThrow('Storage unavailable');
    expect(removeItem).not.toHaveBeenCalled();
  });
});
describe('daily statistics', () => {
  it('does not count practice games or incomplete daily games', () => {
    const store = emptyStore();
    store.practice = addGuess(newGame(contestants[0].id), contestants[0].id);
    store.daily['2026-11-30'] = newGame(dailyAnswer('2026-11-30').id);
    expect(statistics(store, '2026-11-30')).toMatchObject({ played: 0, winRate: 0, bestStreak: 0, currentStreak: 0 });
  });
  it('counts completed games once and computes distribution and streaks', () => {
    let store = emptyStore();
    store = finish(store, '2026-11-27', true);
    store = finish(store, '2026-11-28', true);
    expect(statistics(store, '2026-11-29')).toMatchObject({ played: 2, wins: 2, winRate: 100, currentStreak: 2, bestStreak: 2 });
    store = finish(store, '2026-11-29', false);
    store = finish(store, '2026-11-30', true);
    expect(statistics(store, '2026-11-30')).toMatchObject({ played: 4, wins: 3, winRate: 75, currentStreak: 1, bestStreak: 2 });
    expect(statistics(store, '2026-11-30').distribution).toEqual([0, 3, 0, 0, 0, 0]);
    expect(statistics(store, '2026-12-02').currentStreak).toBe(0);
    expect(statistics(parseStore(JSON.stringify(store)), '2026-11-30').played).toBe(4);
  });
  it('reports the last completed time including losses, and best and average wins only', () => {
    let store = emptyStore();
    store = finish(store, '2026-11-27', true, 5000);
    store = finish(store, '2026-11-28', true, 15000);
    store = finish(store, '2026-11-29', false, 30000);
    store.practice = addGuess(newGame(contestants[0].id), contestants[0].id, 1000);
    expect(statistics(store, '2026-11-29')).toMatchObject({ lastTime: 30000, bestTime: 5000, averageTime: 10000 });
    expect(statistics(parseStore(JSON.stringify(store)), '2026-11-29')).toMatchObject({ lastTime: 30000, bestTime: 5000, averageTime: 10000 });
    expect(statistics(finish(emptyStore(), '2026-11-29', false, 30000), '2026-11-29')).toMatchObject({ lastTime: 30000, bestTime: null, averageTime: null });
  });
});
