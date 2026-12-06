# Daybreak: Crimson Tide

A browser game (installable as a PWA) about San, Joel and the crew of the Crimson Tide: trading, sailing, fighting, and a long story told through comic chapters and, privately, an animated series. It is a static site: no build step and no server code. Save data lives in the browser (`localStorage` key `daybreak_crimson_tide_v2`, plus an IndexedDB store for extra save slots).

Live site: GitHub Pages, deployed from `main`.

## Running it

```
python3 -m http.server 8080
# then open http://localhost:8080/index.html   (the animated series is http://localhost:8080/series.html)
```

The game needs to be served over http (not opened as a file) so the service worker and scripts load.

## How the code is organised

- `index.html` loads about 250 plain scripts from `scripts/`, in order. There is no bundler. Each script is a self-contained layer: `core-engine.js` and `arc9-and-systems.js` hold the base rules, and later files add a feature by wrapping `window.*` functions (for example `price-book.js`, then `trade-views.js` on top of it). When a file changes behaviour it says so in its header comment. Load order matters, so a new script goes at the end of the list in `index.html` and in the `PRECACHE` list in `sw.js`.
- Story data: the first campaign is `scripts/arc*.js`; the sequel (Crimson Horizon) is `scripts/crimson-horizon-sequel.js`, which holds every sequel chapter, scene, port, fight and unlock. Arc titles, covers and chapter images live there too.
- Bonds, Fair Tide buildings, the market, auto-battle and so on each have their own script; start from the file's header comment.
- `assets/`: images, audio and comic pages. Comic pages are WebP; PNG/JPG uploads into `assets/comics/` are converted by the Pages workflow.
- `sw.js`: the service worker. **When a game script changes, bump `CACHE_VERSION` in `sw.js` and the `window.__CT_BUILD__` string at the end of `scripts/story-mode-advance.js`** so players get the new files. Comic pages, portraits and audio refresh themselves and need no bump; neither do series-only changes.

## Feature map (recent systems and where they live)

| Feature | Script | Where in the game |
|---|---|---|
| Captain's Talents (15 perks, 9 picks) | `talents.js` | Crew screen |
| Rune sockets and gear affixes | `rune-sockets.js` | Equipment screen |
| Guild Muster (a boss the whole guild fights; geared benched crew strike harder) | `guild-muster.js` | Fair Tide, Group Content |
| Drowned Vault (5 bosses) and Tide Court (6) | `guild-group.js` | Fair Tide, Group Content |
| Raids with seven stages | `raid-stages.js` | Raids |
| Port event deck | `port-event-deck.js` | Explore |
| Price trends, best deals, chart map | `trade-views.js` | Market and Sail |
| Story places: chapters that need a sail (Memory Archive, Senedra's tower) and safe story voyages | `story-places.js` | Story, Current Objective |
| Sequel difficulty (Story / Standard / Hard) | `sequel-difficulty.js` | Log screen |
| Colour themes | `ui-theme.js`, `assets/ui-theme.css` | Log screen and Settings |
| Port at a glance (arrival popup and Port screen card) | `port-glance.js` | Port screen, on arrival |
| Harbour Underwriters (Hull Cover, Trade Cover, no-claims discount) | `underwriters.js` (beside `voyage-insurance.js`) | Tavern screen |
| Sail sections (Home waters, Lunareth side, Crimson Horizon) | `sail-sections.js` | Sail screen, chart trail |
| What's new | `whats-new.js` | Opens once after an update; Log screen |

Balance numbers (fight health and damage, talents, runes, the muster) were set with `tests/balance-sim.js`; its report is `tests/balance-report.md`.

## The animated series (private)

`series.html` plus `series/`: one generic player driven by `series/registry.json` (episodes and clips), `series/config.json` (storage, access key hash, progress gate) and `series/canon.json` (continuity notes). Adding an episode is data only. See `series/README.md`.

The videos are not in this repo. They live in a private Cloudflare R2 bucket and are served by a small Worker (`worker/series-media.js`) that only answers requests carrying the access key. Clips added under `series/media/epNNN/` are copied to the bucket by `.github/workflows/r2-sync.yml` and then removed from the repo; the Pages deploy leaves `series/media` out of the site. See `series/STORAGE.md`.

## Tests and workflows

- `.github/workflows/ci.yml` ("Checks"): syntax of every script, asset paths (`tests/check-assets.js`), series data (`tests/check-series.js`) and a headless-browser smoke test (`tests/smoke.js`). Details and how to run them locally: `tests/README.md`.
- `tests/balance-sim.js`: a manual balance simulator that writes `tests/balance-report.md`.
- `tests/verify-series-media.js`: reports which clips of an episode are present and playable (needs `ffprobe`; only sees clips that are on disk).
- `.github/workflows/pages.yml`: deploys the site to GitHub Pages on every push to `main` (it can also be run by hand from the Actions tab if GitHub's own deploy step fails).
- `.github/workflows/r2-sync.yml`: moves series clips into the private bucket (needs the repository secrets `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`).

## Conventions

- Add features as new scripts or small wraps; do not rewrite story chapters to fit a change.
- Missing art is allowed: a chapter with an image path but no file shows "artwork isn't ready yet" and still reads as text.
- Animated-series rules (in `series/README.md` and `series/canon.json`): no placeholder videos, an episode is only marked complete when every clip is present and played through, and clip files are named `epNNN/NNN.mp4`.
