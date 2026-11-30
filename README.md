# Taskmastle

A Taskmaster-themed daily contestant guessing game, inspired by SpotleHungary.
Includes **all 110 regular contestants from Taskmaster UK series 1–22**.
No specials, stand-ins, guests, or hints.

## Run locally

Requires Node.js **22.12+**.

```sh
npm install
npm run dev
```

Open the address printed by Vite (normally http://127.0.0.1:5173).

```sh
npm test          # rules, boundaries, dataset integrity, storage, statistics
npm run build    # TypeScript checks and production build
npm run preview  # preview the built site
```

React, TypeScript, and Vite. No database, server, accounts, API keys, or runtime data
requests are needed. Fonts use Google Fonts, with local serif/sans-serif fallbacks.
The seal and stage decorations are original CSS/SVG, not copied show artwork.

## Rules

Find the contestant in **6 guesses**. Each guess shows six comparisons.
Green means an exact match; yellow means close; other tiles have no colour.
Arrows indicate whether the answer's numeric value is higher or lower.

| Detail | Yellow |
|---|---|
| Series | 1 or 2 series away |
| Seat | 1 position away |
| Gender | Exact matches only |
| Total points | **Strictly less than 10** points away |
| Origin | Exact matches only |
| Age | 1–3 years away, inclusive |

- Seats are 1–5, alphabetical by **first name** within each regular series.
- Points are the final on-screen total for that regular series, not combined
  appearances or unofficial corrections.
- Age is completed years **at the first UK broadcast of their series**, not current
  age or filming age.
- Origin is **national identity / where the contestant is from**, not birthplace.
  Categories: England, Wales, Ireland (Republic of Ireland), Northern Ireland,
  Scotland, and `outside UK`. Mixed British/international identities use the UK
  home nation; for example, Ivo Graham and David Baddiel are England despite
  being born abroad. These categories are curated, not inferred from birthplace.
- Gender uses public identities, including non-binary and gender-fluid.

## Daily, practice, and saved games

Everyone gets the same deterministic daily answer, resetting at **midnight
Europe/London**, including British Summer Time. A fixed shuffled 110-day rotation
avoids repeats within a cycle. Practice is unlimited and never picks the immediately
previous practice answer.

Both modes save progress in browser localStorage under `taskmastle:v2`. The timer
starts when the first guess is submitted and stops when the game ends, including
losses and concessions. It continues while the page is closed or modes are switched.
The result shows the elapsed time. Only completed daily games affect statistics:
last completed time includes losses, while best and average times count wins only.
Streaks require consecutive UK calendar dates; reloading cannot count a result twice.
Sharing produces a spoiler-free six-square grid. Clipboard failures provide selectable
text instead.

Upgrading from the 10-guess version resets its saved games and statistics, including
in-progress daily and practice games. The new version removes the old `taskmastle:v1`
entry when loaded.

This is a **static client-side fan game**, like SpotleHungary's Pages build:
the dataset and answers can be inspected in browser tools. It is not intended
as an anti-cheat service. Clearing browser data removes saved progress.

## Data and provenance

[`data/contestants.json`](data/contestants.json) contains the full factual dataset:
name, series, seat, gender, points, origin, birth date, premiere date, and per-entry
source URLs. Checked on **30 November 2026**.

Primary source: [Taskmaster Wiki](https://taskmaster.fandom.com/wiki/Taskmaster_Wiki).
Its MediaWiki API provides contestant infoboxes and regular-series pages even
when the normal web pages reject automated access. National identities are
curated from contestant biographies; Chloe Petts' public gender identity is
also documented on [Wikipedia](https://en.wikipedia.org/wiki/Chloe_Petts).
Only factual fields are included, not source articles or their prose.

The former [TaskMaster.Info](https://taskmaster.info/show.php?id=1) database was
used to cross-check the series 1–20 roster and official scores. Its archived
series 21 scores and provisional date were out of date; **the completed wiki
results are used**, with the correct 9 April 2026 premiere. Series 22 premiered
on 3 September 2026. Specials are excluded even when a regular contestant returned.

When updating facts, keep the full 22 × 5 roster and unique IDs stable. Changing
the selection pool/order changes daily answers and invalidates stored daily
games; version/migrate storage if intentionally doing so.

## Deploy

`npm run build` writes a static site to `dist/`. Host that directory, not the
unbuilt repository. Relative asset paths support both domain-root and subpath
hosting; `VITE_BASE` can override the base if needed.

The included [GitHub Pages workflow](.github/workflows/deploy.yml) tests, builds,
and deploys pushes to `main`. Enable **Settings → Pages → Build and deployment →
Source: GitHub Actions** in the repository first.

Unofficial fan project, not affiliated with Taskmaster, Avalon, or Channel 4.
