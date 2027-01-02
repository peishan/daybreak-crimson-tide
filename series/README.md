# Daybreak: Crimson Tide, Animated Series

A private series player that is separate from the game and Story Mode. Open `series.html` (the main page has an "Animated Series" button that opens it in a new window).

One generic player plays every episode. An episode is only data in `registry.json`: nothing in the player is written per episode, so it scales to hundreds.

## Files

| File | What it is |
| --- | --- |
| `series.html` | The page shell. |
| `series/series.js`, `series/series.css` | The player and the episode list. |
| `series/config.json` | Series title, tagline, where the video lives, the access rule, player timing. |
| `series/registry.json` | The episode registry (metadata only). |

## Video storage (keep videos out of the repo)

**Current setup:** the clips live in a private Cloudflare R2 bucket (`dct-series`) and are served through a key-checked Worker (`worker/series-media.js`); `storage.baseUrl` in `config.json` points at it. Clips uploaded to `series/media/epNNN/` in this repo are copied to the bucket by the "Sync series media to R2" workflow (`.github/workflows/r2-sync.yml`) and then removed from the repo. The Pages deploy leaves `series/media` out of the site. `node tests/verify-series-media.js` only sees clips that are present locally.

Set `storage.baseUrl` in `config.json` to your private storage, for example `https://media.example.com/daybreak/`. Clips are found by file name (see below), or by an explicit `src` relative to it or a full `https://` URL. Leave `baseUrl` empty to use `series/media/` in this repo (see `series/media/README.md`; files there are public if the site is public).

Authorisation is sent with every clip request: `storage.auth` is `{ "type": "query", "param": "key" }` (the access key is added as `?key=...`) or `{ "type": "none" }`. A base URL containing `{key}` has it replaced by the key. `storage.versionParam` (default `v`) adds the clip's `version` to its URL so a replaced clip is not served from a cache; set it to `""` if your storage uses signed URLs that a changed query would break.

**Protection.** A static site cannot keep a file private by itself. The page only holds the player; real protection must come from the storage refusing requests without a valid key (for example a signed URL, or a small Worker or edge function that checks `?key=`). Videos should not be placed in the public repo or the public game files.

## File naming (upload straight into the folder)

Clip N of episode E is looked up at `ep{EEE}/{CCC}.mp4` (episode and clip both three digits) under the storage root, so Episode 001's clips are:

```
ep001/001.mp4   The Storm
ep001/002.mp4   Lost Memories
ep001/003.mp4   Awakening
ep001/004.mp4   Her Only Memory
ep001/005.mp4   Learning to Survive
ep001/006.mp4   Do You Remember?
ep001/007.mp4   It Feels Right
ep001/008.mp4   We Sail. We Live.
```

Episode 002 goes in `ep002/`, and so on. Just drop the files into the folder, no registry edit needed; the clip titles come from the registry, in order. A clip whose file is missing is skipped silently: no placeholder screen, and it takes no time on the progress bar. Only if no clip of the episode can play does the player say "This episode is not available yet." The clip list still marks missing clips as "not uploaded". The pattern can be changed with `naming.pattern` in `config.json` (`{ep}` and `{clip}` are both 3-digit numbers). A clip may still set its own `src` to override the convention.

## Access

`access.required: true` asks for a key. The key is stored on the device and sent to storage with each clip.
- `access.keyHash`: SHA-256 of the owner key. The player compares the entered key's hash. (The unlock screen shows a key's hash under "Owner: key hash" so you can paste it here.)
- `access.checkUrl`: a URL that returns 200 only for a valid key (the key is added as for clips).
- If neither is set, the first key entered becomes the key for that device (a soft gate).

## Story gate (spoiler guard)

`config.json` → `progressGate` makes the episodes follow the player's own game. The player reads the save in this browser (the active save slot), so a device with no save shows only the free episodes.
- `freeThroughEpisode` (3): always open. EP001–EP003 end with Joel's rescue.
- `mode: "chapter"` (default): an episode opens once its LAST chapter (the `chapters` list in the registry) has been read in the game. An episode with no `chapters` listed opens once its arc has been reached.
- `mode: "arc"`: an episode opens once its arc has been reached (any chapter of that arc or a later one read).
- `ownerKeyHash`: SHA-256 of a key that skips the gate (empty means nobody does). Use the key-hash box on the unlock screen to make one.
- Locked episodes show as "🔒 Locked" with a hint, and a direct link shows the same hint. This is a spoiler guard, not security: it reads the browser's own save.

## Restructuring an episode

If an episode's clips are added, removed or reordered, set `"revision": N` (a new number) on its registry entry and bump each clip's `version`. Progress saved on a device against the old layout is then ignored (no resume at the wrong clip), and cached durations are re-read, while other episodes are untouched. A clip may also carry `"estimate": 15` (seconds): it is used for the progress bar only until the real length is read from the file.

## Episode length

Episodes can have any number of clips (Episode 004 has five). List only the clips the episode has, in order; nothing assumes ten.

## Closing tagline, platform and placeholders

- `ending.tagline` (per episode, optional) replaces the series tagline on that episode's closing card. Episode 006 uses its own line.
- A clip may carry `platform` (the generator it came from) and `note`; the player ignores them.
- A placeholder episode (`status.production: "in_production"` with `clips: []`) shows as a card with an "in production" badge and, when opened, "In production. Coming soon." It is not offered as the "Next episode" until it has clips. Episode 007 is one: add its clips (ids `007-01`, ...) and bump `revision` when production supplies them.
- Check what is actually uploaded with `node tests/verify-series-media.js 6` (files found, real durations from the file, anything unplayable or far from its estimate).

## Arc finales, labels and older file names

- `ending.heading` (optional) adds a heading such as "ARC I COMPLETE" above the closing tagline and on the end panel. Episode 008 uses it.
- `status.label` (optional) replaces the production badge text, for example "coming soon" on a not yet started placeholder (production `planned`, no clips).
- `classification`, `artworkAssets`, `expectedRuntime`, `adaptationNote` and a clip's `summary` are notes for the producer; the player ignores them.
- New episodes use three-digit names (`ep008/001.mp4`). If a three-digit file is not found, the player tries the two-digit name once (`ep008/01.mp4`) before treating the clip as missing, so older uploads still play and no saved progress changes. `tests/verify-series-media.js` does the same lookup.
- Replacing a file (for example a regenerated clip): upload over the same name and bump that clip's `version`; its URL changes (`?v=`) and its stored duration is read again.

## Arc finale screen

An episode may carry `ending.screen` (see Episode 008): `kicker`, `title`, `subtitle`, `stanzas` (lists of lines), `closing` (lines). After the last clip it fades to a navy completion screen with a compass ornament, with Replay, All episodes and, when a later episode has clips, Next episode. It appears only when every clip of the episode is available; otherwise the normal ending is used, so an unfinished finale never announces the arc as complete. `arcTitle` adds a name after the arc number ("Arc 1 · The First Voyage"). For a mid-arc episode (no End of Arc), leave out `kicker`, `title` and `subtitle` and use `stanzas`, then `epLine`, `tbc` ("TO BE CONTINUED"), `nextLabel` and `next` (Episode 010 does this). `ending.screen.emphasis` (a list of lines) adds one line in bold gold between the stanzas and the closing lines (Episode 030 uses it for the recruitment line). A clip with `bonus: true` is optional epilogue footage: it must come after every main clip, has its own `src` (for example `ep030/bonus001.mp4`) and an id like `030-B1`, is listed as "Bonus 1", and never decides whether the episode or arc counts as complete; a bonus clip that is missing is skipped. A clip's `card` (`stanzas`, `seconds`) is a message that fades in over the held final frame of that clip and fades out before the next one; it runs on the player's clock (so pausing holds it), the Next button skips it, and a clip that is missing or fails to load shows no card. A clip's `review` field is a producer note for something to check after upload; the player ignores it. `series/canon.json` holds the animated series' crew registry and visual rules (not read by the player).

## Adding an episode

Add an entry to `registry.json`:

```json
{ "number": 2, "arc": 1, "title": "...", "description": "...",
  "chapters": [ { "arc": 1, "chapter": 2 } ], "thumbnail": "assets/comics/arc1/ch02-the-first-port.webp",
  "status": { "production": "in_production", "approval": "pending" },
  "ending": { "art": "" },
  "clips": [ { "id": "002-01", "title": "...", "duration": null, "version": 1 } ] }
```

For many episodes, keep the registry small and give each episode its own file: `{ "number": 2, "title": "...", "file": "series/episodes/ep002.json" }`. It is loaded only when opened.

- `duration`: seconds, or `null` to let the player read it from the file (it caches what it reads).
- `status` (optional): leave it out and the player simply tries the file. Set `pending` to skip a clip deliberately.
- `production`: `planned`, `in_production` or `ready`. `approval`: `pending`, `approved` or `rejected`.
- `ending.art`: an optional image to show behind the closing tagline; otherwise the last frame is held.

## Cinematic introductions

An optional name card that fades in over a clip to introduce a character, companion, place, item, ability or settlement. It never touches the video file, audio or playback: it is drawn from the clip's current time, so seeking, pausing, replaying and resuming all stay in step. **Nothing is added automatically**; add a card only for a name, role or title you have approved.

Add entries to `series/intros.json` (or give a clip an `intros` array in the registry), keyed by clip id:

```json
{ "clips": { "004-02": [
  { "category": "Companion", "name": "Joel", "subtitle": "First Mate", "start": 2, "duration": 3, "side": "left" }
] } }
```

- `category`: small gold label above the name (Character, Companion, Location, Equipment, Ability, Settlement, ...). Optional.
- `name`: the large ivory serif name. Required.
- `subtitle`: optional smaller gold line, such as a role.
- `start`: seconds into the clip. `duration`: seconds on screen (default 3, or `player.introSeconds`).
- `side`: `left` or `right` (lower third, away from the middle of the frame). `enabled: false` switches one off.
- `player.introsEnabled: false` in `config.json` turns every card off.

## Replacing a clip

Upload the new file over the old one (same name) and bump that clip's `version` so devices do not serve the cached copy. The other clips and the episode do not change.

## Playback

Clips play in order from two video elements: the next clip is loaded in the background and swapped in without a gap (the old frame stays on screen until the new one is playing). One progress bar spans the whole episode, with a mark at each clip boundary. Play and pause, seek, volume, fullscreen (landscape is requested on phones), and skip between clips. Progress is saved on the device and offered as Resume. The episode opens with the series title, number and name, and ends with the tagline over the held last frame, a fade, and Next episode, Replay and Episode list.

Keys: space or K play and pause, left and right 5 seconds, Shift plus left or right previous or next clip, F fullscreen, M mute.

## Letting friends in with a puzzle instead of a password

The access key stays exactly as it is (same key, same hash, same storage check). The puzzle is a second way to *receive* that key: friends answer a few questions and the answers open a locked copy of it.

1. Open the series page, and in **Owner: make a puzzle lock for config.json** type your real key in the Access key box above it.
2. Write at least 3 lines, one question per line, as `question => answer`. Maths or riddles both work, for example `What is 12 times 7? => 84`. Answers ignore capitals, spaces and punctuation, so keep them to words or numbers with one clear spelling.
3. Press **Make the lock** and paste the result as `"puzzle": { ... }` inside `"access"` in `series/config.json`, then commit. Friends now see **Solve the puzzle instead** under Unlock.
4. Share the questions' location (the page), not the answers. Anyone who solves it gets the real key, and could pass it on, just as with a password.

**Why 3 or more questions.** The locked copy is public in the repository, so a stranger could try guesses against it offline. The answers are joined and stretched (PBKDF2, 600,000 rounds), which slows each guess, but a single short answer such as `42` would still fall quickly. Several answers together are far harder. To change the questions, make a new lock the same way. To revoke the puzzle, delete `access.puzzle` (to revoke *access*, change the key and its hash as before).
