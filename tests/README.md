# Automated checks

Run on every pull request and push to main by `.github/workflows/ci.yml` (they do not block the deploy).

| Check | What it catches |
| --- | --- |
| `node --check` on every script | a syntax error anywhere |
| `node tests/check-assets.js` | a code reference to an image, sound or video file that does not exist. Missing comic art is only counted (the author adds it later). Known gaps are in `known-missing-assets.txt`. |
| `node tests/check-series.js` | series registry problems: duplicate or out-of-order clip ids, introductions for unknown clips, media files that will not be found (for example two-digit names) |
| `tests/smoke.js` (headless Chrome) | the game loads without errors or missing images, the whole sequel story can be read start to finish with every gate satisfied, a fight runs under auto-battle (and a blessed ability works), the save is written and reloads, and the series page loads behind its key |

Run the smoke test locally:

```
python3 -m http.server 8080 &
npm i --no-save playwright && npx playwright install chromium
BASE=http://localhost:8080 node tests/smoke.js
```
