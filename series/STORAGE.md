# Moving the series videos out of the repository

> **Current setup (live).** The videos are in a private Cloudflare R2 bucket and are served by the Worker in `worker/series-media.js`, which checks the access key. It was created in the Cloudflare dashboard (Workers & Pages): paste the file, bind the R2 bucket as `MEDIA`, add the variable `KEY_HASH` (the `access.keyHash` value in `series/config.json`), and deploy. `series/config.json` has `storage.baseUrl` pointing at that Worker. Clips added under `series/media/epNNN/` in this repo are uploaded to the bucket by `.github/workflows/r2-sync.yml` (repository secrets `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`) and then removed from the repo; the Pages deploy leaves `series/media` out of the site. The command-line route described below (wrangler and `tools/series-storage/`) is an alternative that is not in use.

**Why.** The repo is public and every episode adds about 60 MB to Git history for good (the repo is already over 3 GB, and GitHub Pages recommends sites under 1 GB). A public repo also cannot keep a video private: the access key only guards the player page, not the file URLs.

**How.** Keep the same file layout (`ep001/001.mp4`, `ep001/001.vtt`) in a private Cloudflare R2 bucket, served by a tiny Worker that only answers when the request carries the access key. The player already sends the key as `?key=` on every clip request, so it only needs a new base URL. R2's free tier (10 GB, no download fees) covers this.

## One-time setup (about 15 minutes)

1. Create a free Cloudflare account and run `npx wrangler login`.
2. Create the bucket: `npx wrangler r2 bucket create daybreak-series`
3. Deploy the Worker: `cd tools/series-storage && npx wrangler deploy`
4. Give it the key hash: `npx wrangler secret put KEYHASH` and paste the `access.keyHash` value from `series/config.json`.
5. Upload the videos: `tools/series-storage/upload.sh` (or `upload.sh ep005` for one episode).
6. Point the player at it: in `series/config.json` set `"storage": { "baseUrl": "https://daybreak-series-media.<your-account>.workers.dev/", ... }`.
7. Check an episode plays and seeks, then remove the videos from the repo: `git rm -r --cached series/media` (keep the `.gitkeep` files), add `series/media/*/*.mp4` to `.gitignore`, and commit.
8. Optional: set `ALLOW_ORIGIN` in `wrangler.toml` to your site's address.

After that, new clips go to the bucket instead of GitHub (`upload.sh`), and nothing needs changing in the registry.

## What it protects

Someone without the key gets a 403 for every video. Someone with the key can watch (and, of course, copy what they watch). Old copies of the videos stay in Git history until it is rewritten; if privacy of the already-published episodes matters, rewrite history after the move (ask and I will walk through it).

## Not done yet

The videos are still in the repo. Nothing is removed until you have set up the bucket and confirmed playback, so there is no gap.
