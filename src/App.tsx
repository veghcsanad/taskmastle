import { useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, BarChart3, Check, ChevronRight, CircleHelp, Copy, Flag, RotateCcw, Trophy } from 'lucide-react';
import {
  addGuess, ageAtPremiere, COLUMNS, compare, contestantById, contestants, dailyAnswer, elapsedTime, formatDuration, gameStatus, giveUp,
  londonDate, MAX_GUESSES, practiceAnswer, puzzleNumber, secondsUntilReset, shareText, type Contestant, type Game,
} from './game';
import { emptyStore, loadStore, newGame, saveStore, statistics, STORAGE_KEY, type Store } from './storage';
import { SearchBox } from './components/SearchBox';
import { Modal } from './components/Modal';

type Mode = 'daily' | 'practice';
type Dialog = 'help' | 'stats' | 'giveup' | 'share' | null;
const errorMessage = (error: unknown) => error instanceof Error ? error.message : String(error);

function initialState(): { store: Store; error: string | null; unreadable: boolean } {
  try { return { store: loadStore(), error: null, unreadable: false }; }
  catch (error) {
    return { store: emptyStore(), error: `Could not read saved progress: ${errorMessage(error)} Reset saved data to enable saving.`, unreadable: true };
  }
}

function Seal({ small = false }: { small?: boolean }) {
  return <div className={`seal ${small ? 'seal--small' : ''}`} aria-hidden="true"><span>T</span></div>;
}

function GuessRow({ contestant, answer, number }: { contestant: Contestant; answer: Contestant; number: number }) {
  const tiles = compare(contestant, answer);
  return (
    <tr>
      <th scope="row"><span className="guess-number">{String(number).padStart(2, '0')}</span><span>{contestant.name}</span></th>
      {tiles.map(tile => {
        const label = COLUMNS.find(c => c.key === tile.key)!.label;
        const description = `${label}: ${tile.value}. ${tile.match === 'correct' ? 'Exact match' : tile.match === 'close' ? 'Close match' : 'Not a match'}${tile.direction ? `. The answer is ${tile.direction}` : ''}.`;
        return <td key={tile.key}><div className={`tile tile--${tile.match}`} aria-label={description} title={description}>
          <span>{tile.value}</span>
          {tile.direction === 'higher' ? <ArrowUp size={14} aria-hidden="true" /> :
            tile.direction === 'lower' ? <ArrowDown size={14} aria-hidden="true" /> :
              tile.match === 'correct' ? <Check size={13} aria-hidden="true" /> : null}
        </div></td>;
      })}
    </tr>
  );
}

export default function App() {
  const [initial] = useState(initialState);
  const [store, setStore] = useState(initial.store);
  const [error, setError] = useState(initial.error);
  const [unreadable, setUnreadable] = useState(initial.unreadable);
  const [mode, setMode] = useState<Mode>('daily');
  const [now, setNow] = useState(() => new Date());
  const [dialog, setDialog] = useState<Dialog>(null);
  const [copied, setCopied] = useState(false);
  const [shareError, setShareError] = useState<string | null>(null);
  const date = londonDate(now);
  const game = mode === 'daily' ? store.daily[date] ?? newGame(dailyAnswer(date).id) : store.practice;
  const status = game ? gameStatus(game) : 'playing';
  const elapsed = game ? elapsedTime(game, now.getTime()) : null;
  const answer = game ? contestantById.get(game.answerId)! : null;
  const stats = statistics(store, date);
  const title = mode === 'daily' ? `#${puzzleNumber(date)}` : 'Practice';
  const share = game && status !== 'playing' ? shareText(game, title, window.location.origin + window.location.pathname) : '';

  useEffect(() => {
    const tick = () => setNow(new Date());
    const timer = window.setInterval(tick, 1000);
    document.addEventListener('visibilitychange', tick);
    return () => { window.clearInterval(timer); document.removeEventListener('visibilitychange', tick); };
  }, []);
  useEffect(() => { setDialog(null); setCopied(false); }, [mode, date]);

  function persist(next: Store) {
    setStore(next);
    if (unreadable) return;
    try { saveStore(next); setError(null); }
    catch (error) { setError(`Progress could not be saved. Keep this page open: ${errorMessage(error)}`); }
  }
  function updateGame(next: Game) {
    persist(mode === 'daily' ? { ...store, daily: { ...store.daily, [date]: next } } : { ...store, practice: next });
  }
  function switchMode(nextMode: Mode) {
    if (nextMode === 'practice' && !store.practice) persist({ ...store, practice: newGame(practiceAnswer().id) });
    setMode(nextMode);
    setCopied(false);
  }
  function guess(contestant: Contestant) {
    if (!game) return;
    try { updateGame(addGuess(game, contestant.id)); }
    catch (error) { setError(errorMessage(error)); }
  }
  function resetStorage() {
    try {
      localStorage.removeItem(STORAGE_KEY);
      setStore(emptyStore()); setUnreadable(false); setError(null); setMode('daily');
    } catch (error) { setError(`Could not reset saved data: ${errorMessage(error)}`); }
  }
  async function copyShare() {
    setShareError(null);
    try { await navigator.clipboard.writeText(share); setCopied(true); }
    catch (error) {
      setShareError(`Clipboard unavailable: ${errorMessage(error)} You can copy the result below.`);
      setDialog('share');
    }
  }
  const remaining = secondsUntilReset(now);
  const countdown = `${String(Math.floor(remaining / 3600)).padStart(2, '0')}:${String(Math.floor((remaining % 3600) / 60)).padStart(2, '0')}:${String(remaining % 60).padStart(2, '0')}`;

  return (
    <div className="app">
      <header className="masthead">
        <a className="wordmark" href="./" aria-label="Taskmastle home"><Seal small /><span>TASKMASTLE</span></a>
        <div className="header-actions">
          <button className="icon-button" aria-label="How to play" onClick={() => setDialog('help')}><CircleHelp size={20} /></button>
          <button className="icon-button" aria-label="Daily statistics" onClick={() => setDialog('stats')}><BarChart3 size={20} /></button>
        </div>
      </header>

      <main>
        <section className="hero" aria-labelledby="hero-title">
          <p className="eyebrow hero-eyebrow"><span /> A Taskmaster guessing game <span /></p>
          <h1 id="hero-title">Find the Taskmaster Contestant.</h1>
          <p className="hero-subtitle">One hidden contestant. Six guesses. Your time starts with your first guess.</p>
        </section>

        <nav className="mode-toggle" aria-label="Game mode">
          <button aria-pressed={mode === 'daily'} className={mode === 'daily' ? 'active' : ''} onClick={() => switchMode('daily')}>The daily task <span>{`#${puzzleNumber(date)}`}</span></button>
          <button aria-pressed={mode === 'practice'} className={mode === 'practice' ? 'active' : ''} onClick={() => switchMode('practice')}>Practice <RotateCcw size={13} aria-hidden="true" /></button>
        </nav>

        {error && <div className="error-banner" role="alert"><p>{error}</p>{unreadable && <button className="text-button" onClick={resetStorage}>Reset saved data</button>}</div>}

        <section className="task-card" aria-label="Your task">
          <div className="task-card-top"><span className="eyebrow">Your task</span><span className="task-file">TM / UK / 01—22</span></div>
          <div className="task-card-content"><div>
            <h2>Identify the Taskmaster contestant.</h2>
            <p>You have six guesses. Each guess reveals six clues: series, seating position, gender, points, origin and age. Green means a match. Yellow means you're close. Arrows point you in the right direction.</p>
            <p>Only regular contestants from UK Series 1–22 are eligible.</p>
            <p>Your time starts when you make your first guess and ends when you identify the hidden contestant.</p>
          </div><Seal /></div>
          <div className="task-card-bottom"><span>UK SERIES 1–22</span><i /><span>{contestants.length} CONTESTANTS</span><i /><span>NO SPECIALS</span></div>
        </section>

        <section className="game-panel" aria-label={`${mode === 'daily' ? 'Daily' : 'Practice'} guessing game`}>
          <div className="game-toolbar">
            <div className="game-status"><span className={`status-dot ${status !== 'playing' ? 'status-dot--done' : ''}`} /><span>{status === 'playing' ? 'THE TASK IS SET' : status === 'won' ? 'TASK COMPLETE' : 'TASK CLOSED'}</span></div>
            <div className="game-progress">
              {elapsed !== null && <span className="game-timer">Time <strong>{formatDuration(elapsed)}</strong></span>}
              <span className="guess-count"><strong>{game?.guesses.length ?? 0}</strong> / {MAX_GUESSES} guesses</span>
            </div>
          </div>
          {game && status === 'playing' && <SearchBox key={`${mode}-${date}-${game.answerId}`} guessed={game.guesses} onGuess={guess} />}

          {game && answer && status !== 'playing' && (
            <div className={`result result--${status}`} role="status">
              <Trophy size={30} strokeWidth={1.4} aria-hidden="true" />
              <div><p className="eyebrow">{status === 'won' ? 'Five points to you.' : 'The Taskmaster has spoken.'}</p>
                <h2>{answer.name}</h2><p>{status === 'won' ? `Identified in ${game.guesses.length} ${game.guesses.length === 1 ? 'guess' : 'guesses'}. A fine performance.` : 'That was your hidden contestant. There is always another task.'}</p>
                <p className="result-details">Series {answer.season} · Seat {answer.seat} · {answer.points} points · Age {ageAtPremiere(answer)}<br />{answer.gender} · {answer.country}{elapsed !== null && <> · Time {formatDuration(elapsed)}</>}</p>
              </div>
              <button className="gold-button" onClick={() => void copyShare()}><Copy size={15} />{copied ? 'Copied!' : 'Share result'}</button>
            </div>
          )}

          <div className="legend" aria-label="Comparison key"><span><i className="legend-dot exact" />Exact match</span><span><i className="legend-dot close" />Close</span><span><i className="legend-dot wrong" />Not a match</span><span className="legend-arrows"><ArrowUp size={13} /><ArrowDown size={13} /> Aim higher / lower</span></div>

          {game?.guesses.length ? (
            <>
              <p className="sr-only" aria-live="polite">{`Guess ${game.guesses.length}: ${contestantById.get(game.guesses[game.guesses.length - 1])!.name}. ${compare(contestantById.get(game.guesses[game.guesses.length - 1])!, answer!).map(t => `${t.key}: ${t.value}, ${t.match}${t.direction ? `, answer ${t.direction}` : ''}`).join('. ')}.`}</p>
              <div className="board-scroll" role="region" aria-label="Your guesses. Scroll horizontally on small screens." tabIndex={0}>
                <table className="guess-board"><caption className="sr-only">Your guesses, most recent first. Age is at the series premiere.</caption>
                  <thead><tr><th scope="col">Contestant</th>{COLUMNS.map(c => <th scope="col" key={c.key}>{c.label}{c.key === 'age' && <span className="column-note">at premiere</span>}</th>)}</tr></thead>
                  <tbody>{[...game.guesses].reverse().map((id, i) => <GuessRow key={id} contestant={contestantById.get(id)!} answer={answer!} number={game.guesses.length - i} />)}</tbody>
                </table>
              </div>
            </>
          ) : (
            <div className="empty-board">
              <div className="empty-seats" aria-hidden="true">{[1, 2, 3, 4, 5].map(n => <span key={n}><i /><b>{n}</b></span>)}</div>
              <p>Five chairs. Twenty-two series. Who’s on your mind?</p><span>Your first guess sets the scene.</span>
            </div>
          )}
          <div className="board-footer"><p>Age at series premiere. Points from their regular series.</p>
            {game && status === 'playing' && game.guesses.length > 0 && <button className="text-button surrender" onClick={() => setDialog('giveup')}><Flag size={12} /> Concede the task</button>}
          </div>
          {status !== 'playing' && mode === 'practice' && <button className="gold-button next-task" onClick={() => { persist({ ...store, practice: newGame(practiceAnswer(game?.answerId).id) }); setCopied(false); }}><RotateCcw size={15} /> Another task</button>}
          {status !== 'playing' && mode === 'daily' && <div className="next-daily"><span>Next daily task in <strong>{countdown}</strong></span><button className="text-button" onClick={() => switchMode('practice')}>Try a practice task <ChevronRight size={14} /></button></div>}
        </section>

        <section className="rule-strip" aria-label="Close match rules">
          <div><span className="rule-mark">±2</span><p><strong>Series</strong><span>Within two series</span></p></div>
          <div><span className="rule-mark">±1</span><p><strong>Seat</strong><span>Alphabetical by first name</span></p></div>
          <div><span className="rule-mark">&lt;10</span><p><strong>Points</strong><span>Fewer than ten apart</span></p></div>
          <div><span className="rule-mark">±3</span><p><strong>Age</strong><span>Within three years</span></p></div>
        </section>
      </main>
      <footer className="site-footer"><span className="footer-line" /><p>Made for the task-obsessed.</p><span>Unofficial fan game. Not affiliated with Taskmaster or Channel 4.</span>
        <div><a href="https://taskmaster.fandom.com/wiki/Taskmaster_Wiki" target="_blank" rel="noreferrer">Contestant data: Taskmaster Wiki ↗</a><span>Daily reset: midnight, UK time</span></div>
      </footer>

      {dialog && <Modal title={dialog === 'help' ? 'All the information is here.' : dialog === 'stats' ? 'Your track record.' : dialog === 'giveup' ? 'Concede the task?' : 'Share your result.'} onClose={() => setDialog(null)}>
        {dialog === 'help' && <div className="help-content"><p>Find the hidden <strong>Taskmaster UK</strong> contestant in <strong>{MAX_GUESSES} guesses</strong>. Only the five regular contestants from each of series 1–22 are included. No specials, substitutes or guest appearances.</p>
          <p>Search a name and select it, or use the arrow keys and Enter. Every guess reveals six comparisons:</p>
          <table className="rules-table"><thead><tr><th>Detail</th><th>Green</th><th>Yellow</th></tr></thead><tbody>
            <tr><th>Series</th><td>Same</td><td>1–2 away</td></tr><tr><th>Seat</th><td>Same</td><td>1 away</td></tr><tr><th>Gender</th><td>Same</td><td>—</td></tr><tr><th>Total points</th><td>Same</td><td>Less than 10 away</td></tr><tr><th>Origin</th><td>Same</td><td>—</td></tr><tr><th>Age</th><td>Same</td><td>1–3 years away</td></tr>
          </tbody></table>
          <p><strong>Arrows point towards the answer</strong>: ↑ means higher, ↓ means lower. Unmatched tiles have no colour. Each tile also has a text description.</p>
          <p><strong>Seat</strong> is 1–5 from left to right, alphabetical by first name within that series. <strong>Points</strong> are the final on-screen total for that regular series, not lifetime points. <strong>Age</strong> is at the UK premiere of their series.</p>
          <p><strong>Origin</strong> uses national identity, not birthplace: England, Wales, Ireland (Republic of Ireland), Northern Ireland, Scotland, or outside UK. Where a contestant has a British and another national identity, their UK home nation is used.</p>
          <p>The timer starts on your first guess and stops when the game ends. It continues while the page is closed or you switch modes. Daily statistics show your last completed time (including losses), and your best and average winning times.</p>
          <p>Everyone gets the same daily task, changing at <strong>midnight in the UK</strong>. Practice as much as you like; only daily tasks affect your statistics. Progress is saved on this browser. No hints are available.</p>
          <button className="gold-button" onClick={() => setDialog(null)}>Understood. Let’s begin. <ChevronRight size={16} aria-hidden="true" /></button>
        </div>}
        {dialog === 'stats' && <div className="stats-content"><p className="muted">Daily tasks only · saved on this browser</p><div className="stat-grid">
          {[[stats.played, 'Played'], [`${stats.winRate}%`, 'Win rate'], [stats.currentStreak, 'Current streak'], [stats.bestStreak, 'Best streak']].map(([value, label]) => <div key={label}><strong>{value}</strong><span>{label}</span></div>)}
          </div><h3>Task times</h3><div className="time-stats">
            {[[stats.lastTime, 'Last completed'], [stats.bestTime, 'Best win'], [stats.averageTime, 'Average win']].map(([time, label]) => <div key={label}><strong>{typeof time === 'number' ? formatDuration(time) : '—'}</strong><span>{label}</span></div>)}
          </div><p className="muted">Last completed includes losses. Best and average count daily wins only.</p>
          <h3>Guesses to glory</h3><div className="distribution">{stats.distribution.map((count, i) => <div key={i} aria-label={`${i + 1} guesses: ${count} wins`}><span>{i + 1}</span><div style={{ width: `${Math.max(7, (count / Math.max(1, ...stats.distribution)) * 100)}%` }}>{count}</div></div>)}</div>{!stats.played && <p className="muted">Your first daily task is waiting.</p>}</div>}
        {dialog === 'giveup' && <div><p>This will reveal the contestant and count as a loss{mode === 'daily' ? ' in your daily statistics' : ''}.</p><div className="dialog-actions"><button className="text-button" onClick={() => setDialog(null)}>Keep guessing</button><button className="gold-button" onClick={() => { try { if (game) updateGame(giveUp(game)); setDialog(null); } catch (error) { setError(errorMessage(error)); } }}>Reveal contestant</button></div></div>}
        {dialog === 'share' && <div>{shareError && <p role="alert">{shareError}</p>}<label className="eyebrow" htmlFor="share-text">Spoiler-free result</label><textarea id="share-text" className="share-text" value={share} readOnly onFocus={event => event.currentTarget.select()} rows={Math.max(5, (game?.guesses.length ?? 0) + 2)} /></div>}
      </Modal>}
    </div>
  );
}
