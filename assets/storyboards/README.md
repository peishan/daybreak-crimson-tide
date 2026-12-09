# Storyboards (Crimson Horizon, Chapter 199 onward)

Optional companion illustrations. Chapters 1 to 198 keep their full comics (`assets/comics/sequel/`).

To add one:
1. Save the picture as `assets/storyboards/arcNN/<name>.webp` (keep its own aspect ratio; one file per illustration, even if it covers several chapters).
2. In `scripts/storyboards.js`, find its entry in `STORYBOARDS` (or add one) and set `status` to `'published'` (or `'approved'`).
   Chapters are listed by the number in the chapter title (205 is "205 · The Last Two Upstream").
3. Run `node tests/check-storyboards.js`. A published entry whose file is missing fails the check; a planned one is ignored.

The Story screen shows a "Storyboard" button on a chapter (and a short list on its arc) only when the entry is published, every chapter it covers has been read, and the file loads.
