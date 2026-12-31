// Writes offline-pack.json: the list of art files the game can save to a phone for offline play
// (Settings > Offline & Sync). Images and the word list only; videos and music are never part of it.
// Run after adding art:  node tools/make-offline-pack.js     (tests/check-assets.js fails if the list names a missing file)
const fs = require('fs'), path = require('path');
const root = path.resolve(__dirname, '..');
const OK = /\.(webp|png|jpe?g|gif|svg|txt|json)$/i;
function walk(dir, out) {
  const abs = path.join(root, dir);
  if (!fs.existsSync(abs)) return out;
  for (const n of fs.readdirSync(abs).sort()) {
    const rel = dir + '/' + n, st = fs.statSync(path.join(root, rel));
    if (st.isDirectory()) walk(rel, out);
    else if (OK.test(n)) out.push([rel, st.size]);
  }
  return out;
}
const comicDirs = fs.readdirSync(path.join(root, 'assets/comics')).filter(d => fs.statSync(path.join(root, 'assets/comics', d)).isDirectory());
const ctComics = comicDirs.filter(d => d !== 'daybreak' && d !== 'sequel');
const groups = [
  { id: 'essentials', label: 'Portraits, scenes and chapter art', note: 'Everything outside the comic pages that the game shows.', dirs: ['assets/portraits', 'assets/bios', 'assets/splash', 'assets/chapter-art', 'assets/game-chapters', 'assets/icons', 'assets/crew', 'assets/title', 'assets/events', 'assets/correspondence', 'assets/words', 'assets/storyboards', 'assets/battle', 'assets/daybreak'] },
  { id: 'comics-ct', label: 'Crimson Tide story comics', note: 'Every arc, interlude and the memory archive.', dirs: ctComics.map(d => 'assets/comics/' + d) },
  { id: 'comics-dmct', label: 'When Daybreak Meets Crimson Tide pages', note: 'The crossover chapter art.', dirs: ['assets/comics/daybreak'] },
  { id: 'comics-ch', label: 'Crimson Horizon pages', note: 'The sequel chapter art.', dirs: ['assets/comics/sequel'] }
];
const outGroups = groups.map(g => {
  const files = [];
  g.dirs.forEach(d => walk(d, files));
  return { id: g.id, label: g.label, note: g.note, bytes: files.reduce((n, f) => n + f[1], 0), files };
});
// a top-level file the page itself shows (landing art)
const loose = fs.readdirSync(root).filter(n => /\.webp$/i.test(n)).map(n => [n, fs.statSync(path.join(root, n)).size]);
outGroups[0].files = loose.concat(outGroups[0].files);
outGroups[0].bytes += loose.reduce((n, f) => n + f[1], 0);
fs.writeFileSync(path.join(root, 'offline-pack.json'), JSON.stringify({ version: 1, groups: outGroups }));
outGroups.forEach(g => console.log(g.id.padEnd(12), String(g.files.length).padStart(5), 'files', (g.bytes / 1048576).toFixed(1).padStart(7), 'MB'));
