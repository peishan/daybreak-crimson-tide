// Static check: every literal asset path in the code points at a file that exists.
// Dynamic paths (built with + or ${}) are skipped. Run: node tests/check-assets.js
const fs = require('fs'), path = require('path');
const root = path.resolve(__dirname, '..');
const files = ['index.html', 'sw.js', 'series.html', 'assets-manifest.json'].concat(
  fs.readdirSync(path.join(root, 'scripts')).filter(f => f.endsWith('.js')).map(f => 'scripts/' + f),
  fs.readdirSync(path.join(root, 'series')).filter(f => /\.(js|css|json)$/.test(f)).map(f => 'series/' + f));
const re = /(?<![A-Za-z0-9_\/.-])((?:assets\/|\.\/assets\/)[A-Za-z0-9_\-\/.@ %()']*?\.(?:png|webp|jpg|jpeg|gif|svg|mp3|mp4|ogg|woff2?|json|pdf))(?=["'`)\s?#,;<]|$)/g;
const missing = new Map();
let checked = 0;
for (const f of files) {
  const p = path.join(root, f); if (!fs.existsSync(p)) continue;
  const text = fs.readFileSync(p, 'utf8');
  let m;
  while ((m = re.exec(text))) {
    let a = m[1].replace(/^\.\//, '');
    const after = text.slice(m.index + m[0].length, m.index + m[0].length + 2);
    if (/[$+]/.test(a)) continue;
    checked++;
    if (!fs.existsSync(path.join(root, decodeURIComponent(a)))) { const k = a; if (!missing.has(k)) missing.set(k, f); }
  }
}
// The offline pack (offline-pack.json, made by tools/make-offline-pack.js) must only name files that exist; new art not yet in the list is fine.
try {
  const pk = JSON.parse(fs.readFileSync(path.join(root, 'offline-pack.json'), 'utf8'));
  const gone = [];
  pk.groups.forEach(g => g.files.forEach(f => { if (!fs.existsSync(path.join(root, f[0]))) gone.push(f[0]); }));
  if (gone.length) { console.log('offline-pack.json names ' + gone.length + ' missing file(s), e.g. ' + gone.slice(0, 3).join(', ') + ' (run: node tools/make-offline-pack.js)'); process.exit(1); }
  console.log('offline pack ok (' + pk.groups.reduce((n, g) => n + g.files.length, 0) + ' files)');
} catch (e) { console.log('offline-pack.json is missing or unreadable: ' + e.message); process.exit(1); }
console.log('checked ' + checked + ' asset references in ' + files.length + ' files');
// Comic art for new chapters is supplied later by the author, so missing comic images are only counted, never a failure.
const pendingArt = [...missing.keys()].filter(a => a.startsWith('assets/comics/') || a.startsWith('assets/storyboards/'));   // storyboards: tests/check-storyboards.js insists published ones exist
pendingArt.forEach(a => missing.delete(a));
console.log('comic art still to come: ' + pendingArt.length);
if (missing.size) { console.log('MISSING (' + missing.size + '):'); missing.forEach((f, a) => console.log('  ' + a + '   <- ' + f)); }
// A baseline of known gaps (assets that are optional or still to come) lives in tests/known-missing-assets.txt
let known = new Set(); try { known = new Set(fs.readFileSync(path.join(__dirname, 'known-missing-assets.txt'), 'utf8').split('\n').map(s => s.trim()).filter(Boolean)); } catch (e) {}
const fresh = [...missing.keys()].filter(a => !known.has(a));
if (fresh.length) { console.log('NEW missing: ' + fresh.length); process.exit(1); }
console.log('ok (' + missing.size + ' known gaps)');
