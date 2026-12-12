# Volleyball Danmark — League Tracker

A fast, modern web viewer for Danish volleyball league standings and schedules, built as a single-page static site on top of data scraped from [resultater.volleyball.dk](https://resultater.volleyball.dk).

## Leagues covered

| Category | League | PuljeId |
|----------|--------|---------|
| Women | 1. Division Kvinder, Øst | 4128 |
| Women | 2. Division Kvinder, Øst | 4125 |
| Women | Danmarksserie Damer, Sjælland | 4133 |
| Women | Serie 3 Damer, Sjælland | 4139 |
| Men | 1. Division Herrer, Øst | 4118 |
| Men | Danmarksserie Herrer, Sjælland | 4130 |
| Men | Serie 3 Herrer, Sjælland | 4132 |
| Mix | Mix 1, Sjælland | 4136 |
| Mix | Mix 2, Sjælland | 4137 |

## Features

- **League table** — position, played, won, lost, sets, set ratio, form over the last five matches, next opponent and points
- **Team panel** — tap a team for its home/away record, clean wins, deciding-set record and current streak; results and fixtures filter to that team
- **Results with set scores** and **fixtures** with venue links, grouped by date
- **The league in numbers** — home wins, clean results, deciding sets
- **English / Danish**, **two looks** (Clean and Arcade), a bottom bar for jumping between sections on a phone, and the selected league and team kept in the URL so a link opens the same view
- Team logos, with automatic suffix matching (e.g. "KSV.3" reuses the KSV logo)

The styles are in `assets/site.css`: two switchable looks built for a phone first. **Clean** is the default: white, one orange accent (KSV's colour), large type. **Arcade** is an 80s cabinet: pixel type, scanlines, a high-score table and a VS screen for the next match. Its fonts (Press Start 2P and VT323, both under the SIL Open Font License) are bundled in `assets/fonts/`. English is the default language; Danish is one tap away.

## Getting started

### Prerequisites

- Node.js 22.13 or later (for the scraper; the PDF parser needs it)

### Install dependencies

```bash
npm install
```

### Fetch fresh data

The scraper fetches standings and fixtures for all 9 leagues from resultater.volleyball.dk and writes one JSON file per league:

```bash
npm run scrape
```

This produces `data/data-4128.json`, `data/data-4118.json`, etc. in the `data/` directory.

### View the site

Serve the project root with any static file server. The simplest option:

```bash
npm run serve
```

Then open [http://localhost:3000](http://localhost:3000) in your browser.

Alternatively, open `index.html` directly in a browser — note that `fetch()` calls require a server in most browsers (CORS restriction on `file://` URLs).

## Project structure

```
├── index.html          # League page (markup)
├── standings-page.js   # …its rendering code
├── assets/
│   ├── site.css        # shared styles (light and dark)
│   └── common.js       # leagues, logos, language, theme, top bar, footer
├── scraper.js          # Node.js scraper (cheerio) — writes data/*.json
├── package.json
├── logos/              # Team logo images
└── data/               # Generated: data-<id>.json (standings, fixtures, set scores)
```

## Keeping data up to date

Re-run `npm run scrape` whenever you want fresh standings and results. The scraper skips a league if it returns empty data to avoid overwriting good data with a failed fetch.

### Automatic updates with GitHub Pages

GitHub Actions refreshes the data daily. When standings or fixtures actually change, it commits the updated `data/*.json` files back to the repository. Timestamp-only changes are ignored.

To host the site for free, enable GitHub Pages in the repository settings:

1. Open **Settings → Pages**.
2. Under **Build and deployment**, choose **Deploy from a branch**.
3. Select the `main` branch and the `/ (root)` folder, then click **Save**.

The site will be available at `https://<github-user>.github.io/<repository-name>/` after GitHub Pages finishes publishing.

## Tech stack

- **Frontend** — vanilla HTML, CSS, and JavaScript (no framework or build step)
- **Scraper** — Node.js ES module using [cheerio](https://cheerio.js.org/) for HTML parsing
- **Data source** — [resultater.volleyball.dk](https://resultater.volleyball.dk) (Volleyball Danmark's official results system)
