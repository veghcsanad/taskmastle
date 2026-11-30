import { describe, expect, it } from 'vitest';
import {
  addGuess, ageAtPremiere, compare, contestants, COUNTRIES, dailyAnswer, elapsedTime, formatDuration, gameStatus, giveUp,
  londonDate, MAX_GUESSES, practiceAnswer, puzzleNumber, searchContestants, secondsUntilReset, shareText, type Contestant,
} from './game';
import { newGame } from './storage';

const sample: Contestant = {
  id: 'test', name: 'Test Contestant', season: 10, seat: 3, gender: 'Man', points: 150,
  country: 'England', birthDate: '1986-06-15', premiere: '2026-06-15', sources: ['https://example.com'],
};
const match = (key: string, changes: Partial<Contestant>) => compare({ ...sample, ...changes }, sample).find(tile => tile.key === key)!;

describe('contestant dataset', () => {
  it('has exactly five unique regular contestants for each UK series 1–22', () => {
    expect(contestants).toHaveLength(110);
    expect(new Set(contestants.map(c => c.id)).size).toBe(110);
    expect(new Set(contestants.map(c => c.name)).size).toBe(110);
    for (let season = 1; season <= 22; season++) {
      const cast = contestants.filter(c => c.season === season);
      expect(cast).toHaveLength(5);
      expect(cast.map(c => c.seat)).toEqual([1, 2, 3, 4, 5]);
      expect(cast.map(c => c.name)).toEqual([...cast.map(c => c.name)].sort((a, b) => a.localeCompare(b, 'en')));
      expect(new Set(cast.map(c => c.premiere)).size).toBe(1);
    }
  });
  it('contains complete, sourced facts and sensible premiere ages', () => {
    for (const c of contestants) {
      expect(COUNTRIES).toContain(c.country);
      expect(c.points).toBeGreaterThan(0);
      expect(Number.isFinite(c.points)).toBe(true);
      expect(new Date(c.birthDate).toISOString().slice(0, 10)).toBe(c.birthDate);
      expect(new Date(c.premiere).toISOString().slice(0, 10)).toBe(c.premiere);
      expect(ageAtPremiere(c)).toBeGreaterThanOrEqual(18);
      expect(ageAtPremiere(c)).toBeLessThan(80);
      expect(c.sources.some(url => url.includes(`Series_${c.season}`))).toBe(true);
      expect(c.sources.every(url => url.startsWith('https://'))).toBe(true);
    }
  });
  it('includes completed, not placeholder, results for series 21 and 22', () => {
    expect(contestants.filter(c => c.season === 21).map(c => c.points)).toEqual([155, 161, 165, 150, 160]);
    expect(contestants.filter(c => c.season === 22).map(c => c.points)).toEqual([173, 152, 147, 158, 131]);
    expect(contestants.find(c => c.season === 21)?.premiere).toBe('2026-04-09');
    expect(contestants.find(c => c.season === 22)?.premiere).toBe('2026-09-03');
  });
  it('uses national origin rather than birthplace and preserves gender identities', () => {
    expect(contestants.find(c => c.name === 'Ivo Graham')?.country).toBe('England');
    expect(contestants.find(c => c.name === 'David Baddiel')?.country).toBe('England');
    expect(contestants.find(c => c.name === 'Mae Martin')?.gender).toBe('Non-binary');
    expect(contestants.find(c => c.name === 'Chloe Petts')?.gender).toBe('Gender-fluid');
  });
});

describe('six comparison rules', () => {
  it('reveals exactly six attributes and all green for the answer', () => {
    expect(compare(sample, sample).map(t => t.key)).toEqual(['season', 'seat', 'gender', 'points', 'country', 'age']);
    expect(compare(sample, sample).every(t => t.match === 'correct' && t.direction === null)).toBe(true);
  });
  it.each([-3, -2, -1, 1, 2, 3])('colours series difference %i at the exact boundary', delta => {
    const tile = match('season', { season: sample.season + delta });
    expect(tile.match).toBe(Math.abs(delta) <= 2 ? 'close' : 'wrong');
    expect(tile.direction).toBe(delta < 0 ? 'higher' : 'lower');
  });
  it.each([-2, -1, 1, 2])('colours seat difference %i at the exact boundary', delta => {
    expect(match('seat', { seat: sample.seat + delta }).match).toBe(Math.abs(delta) === 1 ? 'close' : 'wrong');
  });
  it.each([-10, -9, -0.5, 0.5, 9, 9.5, 9.9999999, 10])('uses strictly less than 10 for points difference %f', delta => {
    expect(match('points', { points: sample.points + delta }).match).toBe(Math.abs(delta) < 10 ? 'close' : 'wrong');
  });
  it.each([-4, -3, -1, 1, 3, 4])('colours age difference %i at the exact boundary', delta => {
    expect(match('age', { birthDate: `${1986 - delta}-06-15` }).match).toBe(Math.abs(delta) <= 3 ? 'close' : 'wrong');
  });
  it('never gives yellow or arrows for gender or country', () => {
    expect(match('gender', { gender: 'Woman' })).toMatchObject({ match: 'wrong', direction: null });
    expect(match('country', { country: 'Ireland' })).toMatchObject({ match: 'wrong', direction: null });
  });
  it('handles birthdays before, on and after the premiere', () => {
    expect(ageAtPremiere(sample)).toBe(40);
    expect(ageAtPremiere({ ...sample, birthDate: '1986-06-16' })).toBe(39);
    expect(ageAtPremiere({ ...sample, birthDate: '1986-06-14' })).toBe(40);
    expect(ageAtPremiere({ ...sample, birthDate: '1986-07-01' })).toBe(39);
    expect(ageAtPremiere({ ...sample, birthDate: '1986-05-30' })).toBe(40);
  });
});

describe('daily selection and reset', () => {
  it('is deterministic with no repeated answers within the 110-day rotation', () => {
    const dates = Array.from({ length: 110 }, (_, i) => new Date(Date.UTC(2026, 0, i + 1)).toISOString().slice(0, 10));
    expect(new Set(dates.map(date => dailyAnswer(date).id)).size).toBe(110);
    expect(dailyAnswer('2026-11-30')).toEqual(dailyAnswer('2026-11-30'));
    expect(puzzleNumber('2026-01-01')).toBe(1);
    expect(dailyAnswer('2025-12-31')).toBeDefined();
  });
  it('uses UK local dates in both GMT and BST', () => {
    expect(londonDate(new Date('2026-11-30T23:59:59Z'))).toBe('2026-11-30');
    expect(londonDate(new Date('2026-07-01T23:00:00Z'))).toBe('2026-07-02');
    expect(londonDate(new Date('2026-11-30T00:00:00Z'))).toBe('2026-11-30');
  });
  it.each([
    ['2026-11-30T23:59:59Z', 1],
    ['2026-07-01T22:59:59Z', 1],
    ['2026-03-29T00:00:00Z', 23 * 3600],
    ['2026-10-24T23:00:00Z', 25 * 3600],
  ])('counts down to the actual next UK midnight at %s', (instant, expected) => {
    expect(secondsUntilReset(new Date(instant))).toBe(expected);
  });
  it('practice excludes the previous answer', () => {
    for (let i = 0; i < 50; i++) expect(practiceAnswer(contestants[0].id).id).not.toBe(contestants[0].id);
  });
});

describe('game lifecycle and sharing', () => {
  it('wins only on the correct contestant, not matching individual facts', () => {
    const game = addGuess(newGame(contestants[0].id), contestants[0].id);
    expect(gameStatus(game)).toBe('won');
    expect(() => addGuess(game, contestants[1].id)).toThrow('already complete');
  });
  it('rejects invalid and repeated guesses without mutating state', () => {
    const game = newGame(contestants[0].id);
    expect(() => addGuess(game, 'nonexistent')).toThrow();
    const next = addGuess(game, contestants[1].id);
    expect(game.guesses).toEqual([]);
    expect(() => addGuess(next, contestants[1].id)).toThrow('already guessed');
  });
  it('loses after exactly six wrong guesses or conceding', () => {
    expect(MAX_GUESSES).toBe(6);
    let game = newGame(contestants[0].id);
    for (const c of contestants.slice(1, MAX_GUESSES)) game = addGuess(game, c.id);
    expect(gameStatus(game)).toBe('playing');
    game = addGuess(game, contestants[MAX_GUESSES].id);
    expect(gameStatus(game)).toBe('lost');
    expect(() => addGuess(game, contestants[0].id)).toThrow();
    expect(gameStatus(giveUp(addGuess(newGame(contestants[0].id), contestants[1].id)))).toBe('lost');
  });
  it('still wins when the sixth guess is correct', () => {
    let game = newGame(contestants[0].id);
    for (const c of contestants.slice(1, MAX_GUESSES)) game = addGuess(game, c.id);
    game = addGuess(game, contestants[0].id);
    expect(gameStatus(game)).toBe('won');
  });
  it('shares six spoiler-free squares per guess, with no names or facts', () => {
    let game = addGuess(newGame(contestants[0].id), contestants[1].id);
    expect(() => shareText(game, '#1', 'https://example.com')).toThrow();
    game = addGuess(game, contestants[0].id);
    const text = shareText(game, '#1', 'https://example.com');
    expect(text.split('\n')[0]).toBe('Taskmastle #1 2/6');
    expect([...text.split('\n')[1]]).toHaveLength(6);
    expect(text.split('\n')[2]).toBe('🟩🟩🟩🟩🟩🟩');
    expect(text).not.toContain(contestants[0].name);
    expect(shareText(giveUp(addGuess(newGame(contestants[0].id), contestants[1].id)), 'Practice', '')).toContain('X/6');
  });
  it('starts on the first guess and freezes on a win, loss, or concession', () => {
    const empty = newGame(contestants[0].id);
    expect(elapsedTime(empty, 1000)).toBeNull();
    expect(() => giveUp(empty, 1000)).toThrow('Make a guess');
    const started = addGuess(empty, contestants[1].id, 1000);
    expect(started).toMatchObject({ startedAt: 1000, finishedAt: null });
    expect(elapsedTime(started, 3500)).toBe(2500);
    const won = addGuess(started, contestants[0].id, 6500);
    expect(won).toMatchObject({ startedAt: 1000, finishedAt: 6500 });
    expect(elapsedTime(won, 100000)).toBe(5500);
    expect(elapsedTime(giveUp(started, 4000), 100000)).toBe(3000);
    let lost = started;
    for (let i = 2; i <= MAX_GUESSES; i++) lost = addGuess(lost, contestants[i].id, i * 1000);
    expect(gameStatus(lost)).toBe('lost');
    expect(elapsedTime(lost, 100000)).toBe(5000);
  });
  it('records an instant first-guess win and handles clock changes without negative durations', () => {
    const won = addGuess(newGame(contestants[0].id), contestants[0].id, 5000);
    expect(elapsedTime(won)).toBe(0);
    const started = addGuess(newGame(contestants[0].id), contestants[1].id, 5000);
    expect(elapsedTime(started, 4000)).toBe(0);
    expect(elapsedTime(giveUp(started, 4000))).toBe(0);
  });
  it('formats elapsed times including long games', () => {
    expect(formatDuration(0)).toBe('00:00');
    expect(formatDuration(65000)).toBe('01:05');
    expect(formatDuration(3600000)).toBe('1:00:00');
    expect(formatDuration(90061000)).toBe('25:01:01');
  });
  it('searches accent-insensitively and omits previous guesses', () => {
    expect(searchContestants('dara o briain', [])[0]?.name).toBe('Dara Ó Briain');
    expect(searchContestants('babatunde', [])[0]?.name).toBe('Babátúndé Aléshé');
    expect(searchContestants('sian', [])[0]?.name).toBe('Siân Gibson');
    expect(searchContestants('Frank Skinner', [contestants[0].id])).toEqual([]);
    expect(searchContestants(' ', [])).toEqual([]);
    expect(searchContestants('a', []).length).toBeLessThanOrEqual(8);
  });
});
