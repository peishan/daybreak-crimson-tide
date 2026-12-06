# Automated checks

Run on every pull request and push to main by `.github/workflows/ci.yml` (they do not block the deploy).

| Check | What it catches |
| --- | --- |
| `node --check` on every script | a syntax error anywhere |
| `node tests/check-scripts.js` | a script that is not loaded by `index.html` or not in the service worker's cache list (easy to forget when adding one), a reference to a missing script, a duplicate, or a missing build string or cache version |
| `node tests/check-assets.js` | a code reference to an image, sound or video file that does not exist. Missing comic art is only counted (the author adds it later). Known gaps are in `known-missing-assets.txt`. |
| `node tests/check-series.js` | series registry problems: duplicate or out-of-order clip ids, introductions for unknown clips, media files that will not be found (for example two-digit names) |
| `tests/smoke.js` (headless Chrome) | the game loads without errors or missing images, the whole sequel story can be read start to finish with every gate satisfied, a fight runs under auto-battle (and a blessed ability works), the save is written and reloads, and the series page loads behind its key |

Run the smoke test locally:

```
python3 -m http.server 8080 &
npm i --no-save playwright && npx playwright install chromium
BASE=http://localhost:8080 node tests/smoke.js
```

## Balance simulator (manual, not part of CI)

`tests/balance-sim.js` runs every sequel fight (story fights, optional fights, the group bosses and the nine raid-mode raids, each as a whole run with its checkpoints) through the real combat engine under auto-battle, with a typical party at the level a player usually has at that point, and writes `tests/balance-report.md`: win rate, rounds and health left, for three equipment presets (`plain` = none, `typical` = calibrated to a real level-1384 party, `strong` = double). Fights are flagged `TOO HARD`, `hard` or `easy` from the `typical` preset.

```
BASE=http://localhost:8080 node tests/balance-sim.js                 # everything, 3 trials (about 20 minutes)
TRIALS=8 FILTER=arc30 PRESETS=typical node tests/balance-sim.js      # one arc, more trials, one preset
```

It is a guide for tuning, not a verdict: players pick their own spells, gear and party, and auto-battle is a fairly simple player.
