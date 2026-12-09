// Static check of the Crimson Horizon storyboard registry (scripts/storyboards.js). Run: node tests/check-storyboards.js
const fs = require('fs'), path = require('path'), vm = require('vm');
const root = path.resolve(__dirname, '..');
const problems = [];
const win = {}; const sandbox = { window: win, document: { addEventListener() {}, getElementById() { return null; } }, game: {}, Image: function () {}, console };
vm.createContext(sandbox);
vm.runInContext(fs.readFileSync(path.join(root, 'scripts/storyboards.js'), 'utf8'), sandbox);
const list = sandbox.window.STORYBOARDS || [];
// chapter number (the number in the title) -> { id, arc }, read from the sequel chapter list
const src = fs.readFileSync(path.join(root, 'scripts/crimson-horizon-sequel.js'), 'utf8');
const chapters = {}; let m; const re = /\{id:(\d+), arc:(\d+), title:["']([^"']*)["']/g;
while ((m = re.exec(src))) { const n = /^(\d+)\s*·/.exec(m[3]); if (n) chapters[Number(n[1])] = { id: Number(m[1]), arc: Number(m[2]) }; }
const ids = new Set(), images = {}; let published = 0;
for (const sb of list) {
  const w = sb.id || '(no id)';
  if (!sb.id) problems.push('a storyboard has no id'); else if (ids.has(sb.id)) problems.push('duplicate storyboard id ' + sb.id); else ids.add(sb.id);
  if (sb.type !== 'storyboard') problems.push(w + ': type must be "storyboard"');
  if (!sb.title) problems.push(w + ': no title');
  if (!['planned', 'approved', 'published'].includes(sb.status)) problems.push(w + ': status must be planned, approved or published');
  if (!Array.isArray(sb.chapters) || !sb.chapters.length) problems.push(w + ': no chapters');
  (sb.chapters || []).forEach(n => {
    if (n < 199) problems.push(w + ': chapter ' + n + ' is comic-era (storyboards start at Chapter 199)');
    const c = chapters[n]; if (!c) problems.push(w + ': there is no chapter numbered ' + n); else if (c.arc !== sb.arcId) problems.push(w + ': chapter ' + n + ' is in arc ' + c.arc + ', not ' + sb.arcId);
  });
  if (!/^assets\/storyboards\/[a-z0-9\/_-]+\.webp$/.test(sb.image || '')) problems.push(w + ': image should be assets/storyboards/<arc>/<name>.webp');
  if (images[sb.image]) problems.push(w + ': image ' + sb.image + ' is already used by ' + images[sb.image]); else images[sb.image] = w;   // one file per illustration: a storyboard covering several chapters lists them all
  if (sb.status !== 'planned') { published++; if (!fs.existsSync(path.join(root, sb.image))) problems.push(w + ' is ' + sb.status + ' but ' + sb.image + ' does not exist'); }
}
// a planned or missing storyboard must never be the reason a chapter shows a button: the player checks status and the file, so only the registry needs to be right
console.log('storyboards: ' + list.length + ' entries, ' + published + ' approved or published');
if (problems.length) { console.log('PROBLEMS:\n  ' + problems.join('\n  ')); process.exit(1); }
console.log('ok');
