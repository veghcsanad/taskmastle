import rawContestants from '../data/contestants.json';

export const MAX_GUESSES = 6;
export const COUNTRIES = ['England', 'Wales', 'Ireland', 'Northern Ireland', 'Scotland', 'outside UK'] as const;
export type Country = typeof COUNTRIES[number];
export type Gender = 'Man' | 'Woman' | 'Non-binary' | 'Gender-fluid';
export interface Contestant {
  id: string;
  name: string;
  season: number;
  seat: number;
  gender: Gender;
  points: number;
  country: Country;
  birthDate: string;
  premiere: string;
  sources: string[];
}
export type Match = 'correct' | 'close' | 'wrong';
export type Attribute = 'season' | 'seat' | 'gender' | 'points' | 'country' | 'age';
export interface Tile {
  key: Attribute;
  value: string | number;
  match: Match;
  direction: 'higher' | 'lower' | null;
}
export const COLUMNS: { key: Attribute; label: string }[] = [
  { key: 'season', label: 'Series' },
  { key: 'seat', label: 'Seat' },
  { key: 'gender', label: 'Gender' },
  { key: 'points', label: 'Points' },
  { key: 'country', label: 'Origin' },
  { key: 'age', label: 'Age' },
];

function isContestant(value: unknown): value is Contestant {
  if (!value || typeof value !== 'object') return false;
  const c = value as Record<string, unknown>;
  return typeof c.id === 'string' && typeof c.name === 'string' &&
    Number.isInteger(c.season) && Number(c.season) >= 1 && Number(c.season) <= 22 &&
    Number.isInteger(c.seat) && Number(c.seat) >= 1 && Number(c.seat) <= 5 &&
    ['Man', 'Woman', 'Non-binary', 'Gender-fluid'].includes(String(c.gender)) &&
    COUNTRIES.some(country => country === c.country) &&
    typeof c.points === 'number' && Number.isFinite(c.points) && c.points > 0 &&
    typeof c.birthDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(c.birthDate) &&
    typeof c.premiere === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(c.premiere) &&
    Array.isArray(c.sources) && c.sources.length > 0 && c.sources.every(s => typeof s === 'string');
}
if (!rawContestants.every(isContestant)) throw new Error('Invalid contestant data. Please check the dataset.');
export const contestants: Contestant[] = rawContestants;
export const contestantById = new Map(contestants.map(c => [c.id, c]));

export function ageAtPremiere(c: Pick<Contestant, 'birthDate' | 'premiere'>): number {
  const [birthYear, birthMonth, birthDay] = c.birthDate.split('-').map(Number);
  const [year, month, day] = c.premiere.split('-').map(Number);
  return year - birthYear - Number(month < birthMonth || (month === birthMonth && day < birthDay));
}

export function compare(guess: Contestant, answer: Contestant): Tile[] {
  const numeric = (key: Attribute, value: number, target: number, within: number, exclusive = false): Tile => ({
    key, value,
    match: value === target ? 'correct' :
      (exclusive ? Math.abs(value - target) < within : Math.abs(value - target) <= within) ? 'close' : 'wrong',
    direction: value === target ? null : value < target ? 'higher' : 'lower',
  });
  const exact = (key: Attribute, value: string, target: string): Tile => ({
    key, value, match: value === target ? 'correct' : 'wrong', direction: null,
  });
  return [
    numeric('season', guess.season, answer.season, 2),
    numeric('seat', guess.seat, answer.seat, 1),
    exact('gender', guess.gender, answer.gender),
    numeric('points', guess.points, answer.points, 10, true),
    exact('country', guess.country, answer.country),
    numeric('age', ageAtPremiere(guess), ageAtPremiere(answer), 3),
  ];
}

export const searchKey = (text: string) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

export function searchContestants(query: string, excluded: string[]): Contestant[] {
  const key = searchKey(query);
  if (!key) return [];
  return contestants.filter(c => !excluded.includes(c.id) && searchKey(c.name).includes(key))
    .sort((a, b) => Number(!searchKey(a.name).startsWith(key)) - Number(!searchKey(b.name).startsWith(key)) || a.name.localeCompare(b.name, 'en'))
    .slice(0, 8);
}

export function londonDate(now = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/London', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(now);
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find(p => p.type === type)!.value;
  return `${part('year')}-${part('month')}-${part('day')}`;
}

export function secondsUntilReset(now: Date): number {
  const nextDay = Date.parse(`${londonDate(now)}T00:00:00Z`) + 86_400_000;
  const offsetHours = Number(new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/London', hour: '2-digit', hourCycle: 'h23',
  }).format(new Date(nextDay)));
  return Math.ceil((nextDay - offsetHours * 3_600_000 - now.getTime()) / 1000);
}

const EPOCH = Date.UTC(2026, 0, 1);
export function puzzleNumber(date: string): number {
  return Math.floor((Date.parse(`${date}T00:00:00Z`) - EPOCH) / 86_400_000) + 1;
}

function shufflePool(): Contestant[] {
  const pool = [...contestants].sort((a, b) => a.id.localeCompare(b.id, 'en'));
  let state = 0x7461736b;
  for (let i = pool.length - 1; i > 0; i--) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    const j = state % (i + 1);
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool;
}
const dailyPool = shufflePool();
export function dailyAnswer(date: string): Contestant {
  const index = puzzleNumber(date) - 1;
  return dailyPool[((index % dailyPool.length) + dailyPool.length) % dailyPool.length];
}

export function practiceAnswer(previousId?: string): Contestant {
  const pool = contestants.filter(c => c.id !== previousId);
  const random = new Uint32Array(1);
  crypto.getRandomValues(random);
  return pool[Math.floor((random[0] / 0x100000000) * pool.length)];
}

export interface Game {
  answerId: string;
  guesses: string[];
  gaveUp: boolean;
  startedAt: number | null;
  finishedAt: number | null;
}
export type Status = 'playing' | 'won' | 'lost';
export function gameStatus(game: Game): Status {
  if (game.guesses.includes(game.answerId)) return 'won';
  return game.gaveUp || game.guesses.length >= MAX_GUESSES ? 'lost' : 'playing';
}
export function addGuess(game: Game, id: string, now = Date.now()): Game {
  if (!contestantById.has(id)) throw new Error('That contestant is not in this game.');
  if (gameStatus(game) !== 'playing') throw new Error('This task is already complete.');
  if (game.guesses.includes(id)) throw new Error('You have already guessed that contestant.');
  const startedAt = game.startedAt ?? now;
  const guesses = [...game.guesses, id];
  const finishedAt = id === game.answerId || guesses.length === MAX_GUESSES ? Math.max(now, startedAt) : null;
  return { ...game, guesses, startedAt, finishedAt };
}
export function giveUp(game: Game, now = Date.now()): Game {
  if (gameStatus(game) !== 'playing') throw new Error('This task is already complete.');
  if (game.startedAt === null) throw new Error('Make a guess before conceding.');
  return { ...game, gaveUp: true, finishedAt: Math.max(now, game.startedAt) };
}
export function elapsedTime(game: Game, now = Date.now()): number | null {
  if (game.startedAt === null) return null;
  return Math.max(0, (game.finishedAt ?? now) - game.startedAt);
}
export function formatDuration(milliseconds: number): string {
  const totalSeconds = Math.floor(milliseconds / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return `${hours ? `${hours}:` : ''}${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}
export function shareText(game: Game, title: string, url: string): string {
  const answer = contestantById.get(game.answerId);
  if (!answer || gameStatus(game) === 'playing') throw new Error('Finish the task before sharing.');
  const squares: Record<Match, string> = { correct: '🟩', close: '🟨', wrong: '⬜' };
  const rows = game.guesses.map(id => compare(contestantById.get(id)!, answer).map(t => squares[t.match]).join(''));
  return [`Taskmastle ${title} ${gameStatus(game) === 'won' ? game.guesses.length : 'X'}/${MAX_GUESSES}`, ...rows, url].join('\n');
}
