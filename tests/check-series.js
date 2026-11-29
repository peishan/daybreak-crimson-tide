// Static check of the animated-series data. Run: node tests/check-series.js
const fs = require('fs'), path = require('path');
const root = path.resolve(__dirname, '..');
const read = f => JSON.parse(fs.readFileSync(path.join(root, f), 'utf8'));
const problems = [];
const reg = read('series/registry.json'), intros = read('series/intros.json'), cfg = read('series/config.json');
const ids = new Set(), nums = new Set();
if (!cfg.access || cfg.access.required !== true) problems.push('config.access.required should stay true');
for (const e of reg.episodes) {
  if (nums.has(e.number)) problems.push('duplicate episode number ' + e.number); nums.add(e.number);
  if (!e.title) problems.push('episode ' + e.number + ' has no title');
  if (!Array.isArray(e.clips) || !e.clips.length) { if (!e.file && !(e.status && ['in_production', 'planned'].includes(e.status.production))) problems.push('episode ' + e.number + ' has no clips'); continue; }   // an in-production placeholder may have none yet
  e.clips.forEach((c, i) => {
    const want = String(e.number).padStart(3, '0') + '-' + String(i + 1).padStart(2, '0');
    if (!c.id) problems.push('episode ' + e.number + ' clip ' + (i + 1) + ' has no id');
    else if (ids.has(c.id)) problems.push('duplicate clip id ' + c.id); else ids.add(c.id);
    if (c.id && c.id !== want) problems.push('clip id ' + c.id + ' is not in order (expected ' + want + ')');
    if (!c.title) problems.push(c.id + ' has no title');
    if (c.duration != null && !(c.duration > 0)) problems.push(c.id + ' has a bad duration');
    if (!c.src) { // convention: ep001/001.mp4; a file that exists must be playable-looking
      const f = path.join(root, 'series/media', 'ep' + String(e.number).padStart(3, '0'), String(i + 1).padStart(3, '0') + '.mp4');
      if (fs.existsSync(f) && fs.statSync(f).size < 10000) problems.push(f + ' is suspiciously small');
    }
  });
}
for (const [clipId, list] of Object.entries(intros.clips || {})) {
  if (!ids.has(clipId)) problems.push('intros.json refers to unknown clip ' + clipId);
  (list || []).forEach(x => { if (!x.name) problems.push(clipId + ': an introduction has no name'); if (x.side && !['left', 'right'].includes(x.side)) problems.push(clipId + ': bad side ' + x.side); });
}
// wrongly named uploads (two digits, or stray extensions) would be silently skipped by the player
const mediaDir = path.join(root, 'series/media');
if (fs.existsSync(mediaDir)) for (const d of fs.readdirSync(mediaDir)) {
  const p = path.join(mediaDir, d); if (!fs.statSync(p).isDirectory()) continue;
  if (!/^ep\d{3}$/.test(d)) { problems.push('media folder ' + d + ' should be named epNNN'); continue; }
  for (const f of fs.readdirSync(p)) if (!/^\d{2,3}\.(mp4|vtt)$/.test(f) && f !== '.gitkeep') problems.push(d + '/' + f + ' will not be found (use 001.mp4 style names; 01.mp4 is also accepted for older uploads)');
}
console.log('series: ' + reg.episodes.length + ' episodes, ' + ids.size + ' clips');
if (problems.length) { console.log('PROBLEMS:\n  ' + problems.join('\n  ')); process.exit(1); }
console.log('ok');
