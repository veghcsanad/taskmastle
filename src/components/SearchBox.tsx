import { useId, useRef, useState, type KeyboardEvent } from 'react';
import { ArrowRight, Search } from 'lucide-react';
import { searchContestants, type Contestant } from '../game';

export function SearchBox({ guessed, onGuess }: { guessed: string[]; onGuess: (contestant: Contestant) => void }) {
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const [open, setOpen] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const id = useId();
  const results = searchContestants(query, guessed);
  const expanded = open && query.trim().length > 0;

  function choose(contestant: Contestant) {
    onGuess(contestant);
    setQuery('');
    setActive(0);
    setOpen(false);
    input.current?.focus();
  }
  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Escape') { setOpen(false); return; }
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      setOpen(true);
      if (results.length) setActive(i => (i + (event.key === 'ArrowDown' ? 1 : -1) + results.length) % results.length);
    }
    if (event.key === 'Enter') {
      event.preventDefault();
      if (!open) { setOpen(true); return; }
      const liveResults = searchContestants(event.currentTarget.value, guessed);
      const choice = liveResults[active] ?? liveResults[0];
      if (choice) choose(choice);
    }
  }
  return (
    <div className="search-wrap">
      <label className="eyebrow search-label" htmlFor={id}>Name your contestant</label>
      <div className={`search-box ${expanded ? 'search-box--open' : ''}`}>
        <Search size={20} aria-hidden="true" />
        <input ref={input} id={id} role="combobox" value={query} autoComplete="off" spellCheck={false}
          aria-autocomplete="list" aria-expanded={expanded} aria-controls={`${id}-results`}
          aria-activedescendant={expanded && results[active] ? `${id}-option-${active}` : undefined}
          placeholder="Start typing a name…" onKeyDown={onKeyDown}
          onChange={event => { setQuery(event.target.value); setActive(0); setOpen(true); }}
          onFocus={() => setOpen(true)} onBlur={() => setOpen(false)} />
        <button className="search-submit" aria-label="Submit selected contestant" disabled={!results.length}
          onMouseDown={event => event.preventDefault()} onClick={() => { const choice = results[active] ?? results[0]; if (choice) choose(choice); }}>
          <ArrowRight size={22} />
        </button>
      </div>
      <ul className="search-results" id={`${id}-results`} role="listbox" aria-label="Contestants" hidden={!expanded}>
        {!results.length && <li className="search-empty" role="presentation">No unguessed contestants found.</li>}
        {results.map((c, i) => (
          <li key={c.id} id={`${id}-option-${i}`} role="option" aria-selected={i === active}
            className={i === active ? 'selected' : ''} onMouseDown={event => event.preventDefault()}
            onMouseEnter={() => setActive(i)} onClick={() => choose(c)}>
            <span>{c.name}</span><ArrowRight size={16} aria-hidden="true" />
          </li>
        ))}
      </ul>
    </div>
  );
}
