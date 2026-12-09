// Report which clip files of an episode are present and playable, with real durations (needs ffprobe). Not part of CI (the videos are not in CI).
// Run: node tests/verify-series-media.js 6        (episode number; omit for every episode)
const fs = require('fs'), path = require('path'), cp = require('child_process');
const root = path.resolve(__dirname, '..');
const reg = JSON.parse(fs.readFileSync(path.join(root, 'series/registry.json'), 'utf8'));
const want = process.argv[2] ? Number(process.argv[2]) : null;
let hasProbe = true; try { cp.execSync('ffprobe -version', { stdio: 'ignore' }); } catch (e) { hasProbe = false; }
let bad = 0;
for (const ep of reg.episodes) {
  if (want && ep.number !== want) continue;
  const dir = 'ep' + String(ep.number).padStart(3, '0');
  let found = 0, total = 0, est = 0; const lines = [];
  let mainOk = 0, mainN = 0;
  ep.clips.forEach((c, i) => {
    let f = path.join(root, 'series/media', dir, String(i + 1).padStart(3, '0') + '.mp4');
    if (c.bonus && c.src) f = path.join(root, 'series/media', c.src);   // bonus clips have their own file names (ep030/bonus001.mp4)
    if (!c.bonus) mainN++;
    if (!fs.existsSync(f)) { const f2 = path.join(root, 'series/media', dir, String(i + 1).padStart(2, '0') + '.mp4'); if (fs.existsSync(f2)) f = f2; }   // older two-digit name
    if (!c.bonus) est += c.estimate || 0;
    if (!fs.existsSync(f)) { lines.push('  ' + c.id + '  MISSING' + (c.bonus ? ' (optional bonus)' : '') + '  ' + c.title); return; }
    if (!hasProbe) { found++; lines.push('  ' + c.id + '  present (ffprobe not installed: not checked)  ' + c.title); return; }
    try {
      const j = JSON.parse(cp.execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration:stream=codec_type', '-of', 'json', f], { encoding: 'utf8' }));
      const dur = Number(j.format.duration), audio = (j.streams || []).some(s => s.codec_type === 'audio'), video = (j.streams || []).some(s => s.codec_type === 'video');
      if (!(dur > 0) || !video) { bad++; lines.push('  ' + c.id + '  NOT PLAYABLE  ' + c.title); return; }
      found++; if (!c.bonus) { total += dur; mainOk++; }
      const off = c.estimate && Math.abs(dur - c.estimate) > 0.75 ? '  <-- expected about ' + c.estimate + ' s' : '';
      lines.push('  ' + c.id + '  ' + dur.toFixed(2) + ' s' + (audio ? '' : '  (no audio track)') + off + '  ' + c.title);
    } catch (e) { bad++; lines.push('  ' + c.id + '  NOT PLAYABLE  ' + c.title); }
  });
  console.log('Episode ' + String(ep.number).padStart(3, '0') + ' · ' + ep.title + ': ' + found + ' of ' + ep.clips.length + ' files found' + (ep.clips.some(c => c.bonus) ? ' (main ' + mainOk + ' of ' + mainN + ')' : '') + (found ? ', main runtime ' + total.toFixed(2) + ' s' : '') + ((ep.expectedRuntime || est) ? ' (expected about ' + Number(ep.expectedRuntime || est).toFixed(2) + ' s)' : ''));
  lines.forEach(l => console.log(l));
}
process.exit(bad ? 1 : 0);
