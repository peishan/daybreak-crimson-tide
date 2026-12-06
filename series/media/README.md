# Series video folder

Upload clips straight into the episode folder using the clip number as the file name:

    series/media/ep001/001.mp4  ...  series/media/ep001/008.mp4
    series/media/ep002/001.mp4  ...

Notes
- Anything in this folder is part of the repository and is served with the site. If the site is public, these files are public. For private videos, point `storage.baseUrl` in `series/config.json` at private storage and use the same `ep001/001.mp4` layout there.
- GitHub's browser upload accepts files up to 25 MB each (100 MB through git). Compress with `tools/process-cinematic.sh in.mp4 out.mp4` first.
- To replace a clip, upload a file with the same name and bump that clip's `version` in `series/registry.json`.
- Make sure each file has its index at the start (faststart) so it streams without waiting: `ffmpeg -i in.mp4 -c copy -movflags +faststart out.mp4`. `tools/process-cinematic.sh` already does this.

Note: clips added here are copied to the private storage by the "Sync series media to R2" workflow and then removed from the repo, so this folder normally holds only `.gitkeep` files. See `series/STORAGE.md`.
