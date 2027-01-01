// Static check that every game script is loaded and cached. Run: node tests/check-scripts.js
//  - every scripts/*.js file is in index.html (so it actually runs) and in sw.js PRECACHE_URLS (so it works offline and updates with the cache version)
//  - nothing in index.html or sw.js points at a script that does not exist, and no script is listed twice
//  - the build string (end of scripts/story-mode-advance.js) and CACHE_VERSION (sw.js) are present
const fs = require('fs'), path = require('path');
const root = path.resolve(__dirname, '..');
const idx = fs.readFileSync(path.join(root, 'index.html'), 'utf8'), sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
const problems = [];
const inIdx = [...idx.matchAll(/<script src="([^"]+)"/g)].map(m => m[1].split('?')[0]);
const inSw = [...sw.matchAll(/'\.\/(scripts\/[^']+\.js)'/g)].map(m => m[1]);
const files = fs.readdirSync(path.join(root, 'scripts')).filter(f => f.endsWith('.js')).map(f => 'scripts/' + f);
for (const f of files) {
  if (!inIdx.includes(f)) problems.push(f + ' is not loaded by index.html');
  if (!inSw.includes(f)) problems.push(f + ' is not in sw.js PRECACHE_URLS');
}
for (const f of inIdx) if (f.startsWith('scripts/') && !fs.existsSync(path.join(root, f))) problems.push('index.html loads a missing file: ' + f);
for (const f of inSw) if (!fs.existsSync(path.join(root, f))) problems.push('sw.js caches a missing file: ' + f);
for (const [name, list] of [['index.html', inIdx], ['sw.js', inSw]]) {
  const seen = new Set(); for (const f of list) { if (seen.has(f)) problems.push(name + ' lists ' + f + ' twice'); seen.add(f); }
}
if (!/window\.__CT_BUILD__='V\d+ · [^']+';/.test(fs.readFileSync(path.join(root, 'scripts/story-mode-advance.js'), 'utf8'))) problems.push("scripts/story-mode-advance.js should end with window.__CT_BUILD__='V### · ...';");
if (!/const CACHE_VERSION = 'crimson-tide-v\d+';/.test(sw)) problems.push('sw.js has no CACHE_VERSION');
// a merge that was committed with its conflict markers still in the file shows as stray text on screen (this happened to index.html once)
for (const f of ['index.html', 'sw.js', 'offline-pack.json', ...files, ...fs.readdirSync(path.join(root, 'tests')).filter(x => x.endsWith('.js')).map(x => 'tests/' + x)]) {
  const t = fs.readFileSync(path.join(root, f), 'utf8');
  if (/^(<{7} |={7}$|>{7} )/m.test(t)) problems.push(f + ' still has merge conflict markers');
}
console.log('scripts: ' + files.length + ' files, ' + inIdx.length + ' in index.html, ' + inSw.length + ' in sw.js');
if (problems.length) { console.log('PROBLEMS:\n' + problems.join('\n')); process.exit(1); }
console.log('ok');
