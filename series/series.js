/* Daybreak: Crimson Tide, Animated Series. A standalone, private player that is independent of the game and Story Mode.
 * One generic player serves every episode: an episode is only data in series/registry.json (ordered clips, durations, status).
 * Video files live in private storage (config.storage.baseUrl), never in this code. See series/README.md. */
(function(){
  'use strict';
  const LS = { key: 'ct_series_key', local: 'ct_series_local_hash', progress: 'ct_series_progress', vol: 'ct_series_volume', dur: 'ct_series_durations' };
  const app = document.getElementById('srApp');
  const lockBtn = document.getElementById('srLock');
  let config = null, registry = null, player = null;

  // ---------- helpers ----------
  function lsGet(k, d){ try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }
  function lsSet(k, v){ try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function esc(s){ return String(s == null ? '' : s).replace(/[&<>"']/g, function(c){ return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function fmt(t){ t = Math.max(0, Math.floor(t || 0)); const h = Math.floor(t / 3600), m = Math.floor(t % 3600 / 60), s = t % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(s).padStart(2, '0'); }
  function arcLine(ep){ if (!ep.arcTitle) return ''; const r = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'][Number(ep.arc)] || String(ep.arc); return 'ARC ' + r + ' \u2014 ' + String(ep.arcTitle).toUpperCase(); }
  // The game's soundtrack lives in another tab. While a clip is playing, tell that tab (a ping every few seconds) so it pauses its music;
  // when playback stops, pauses, ends or the page closes, tell it to resume. Nothing listens in the series page itself.
  const audioChan = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('ct_series_audio') : null;
  let audioPing = 0;
  function audioSignal(on){
    try {
      clearInterval(audioPing); audioPing = 0;
      if (!audioChan) return;
      audioChan.postMessage({ t: on ? 'playing' : 'stopped' });
      if (on) audioPing = setInterval(function(){ try { audioChan.postMessage({ t: 'playing' }); } catch (e) {} }, 3000);
    } catch (e) {}
  }
  window.addEventListener('pagehide', function(){ audioSignal(false); });
  function pad3(n){ return String(n).padStart(3, '0'); }
  function sleep(ms){ return new Promise(function(r){ setTimeout(r, ms); }); }
  function sha256(str){
    if (window.crypto && crypto.subtle && window.isSecureContext) {
      return crypto.subtle.digest('SHA-256', new TextEncoder().encode(str)).then(function(b){ return Array.from(new Uint8Array(b)).map(function(x){ return x.toString(16).padStart(2, '0'); }).join(''); });
    }
    return Promise.resolve(sha256sync(str));
  }
  function sha256sync(ascii){   // small fallback for non-secure contexts
    function rr(v, a){ return (v >>> a) | (v << (32 - a)); }
    const K = [], H = []; let pc = 0; const isC = {};
    for (let c = 2; pc < 64; c++) if (!isC[c]) { for (let i = 0; i < 313; i += c) isC[i] = c; H[pc] = (Math.pow(c, .5) * 4294967296) | 0; K[pc++] = (Math.pow(c, 1 / 3) * 4294967296) | 0; }
    ascii = unescape(encodeURIComponent(ascii)); const words = [], len = ascii.length * 8;
    ascii += '\x80'; while (ascii.length % 64 - 56) ascii += '\x00';
    for (let i = 0; i < ascii.length; i++) words[i >> 2] |= ascii.charCodeAt(i) << ((3 - i) % 4) * 8;
    words[words.length] = (len / 4294967296) | 0; words[words.length] = len;
    for (let j = 0; j < words.length;) {
      const w = words.slice(j, j += 16), old = H.slice(0, 8), h = H.slice(0, 8);
      for (let i = 0; i < 64; i++) {
        const w15 = w[i - 15], w2 = w[i - 2], a = h[0], e = h[4];
        const t1 = h[7] + (rr(e, 6) ^ rr(e, 11) ^ rr(e, 25)) + ((e & h[5]) ^ (~e & h[6])) + K[i] + (w[i] = i < 16 ? w[i] : (w[i - 16] + (rr(w15, 7) ^ rr(w15, 18) ^ (w15 >>> 3)) + w[i - 7] + (rr(w2, 17) ^ rr(w2, 19) ^ (w2 >>> 10))) | 0);
        const t2 = (rr(a, 2) ^ rr(a, 13) ^ rr(a, 22)) + ((a & h[1]) ^ (a & h[2]) ^ (h[1] & h[2]));
        h.unshift((t1 + t2) | 0); h[4] = (h[4] + t1) | 0; h.length = 8;
      }
      for (let i = 0; i < 8; i++) H[i] = (H[i] + h[i]) | 0; void old;
    }
    let out = ''; for (let i = 0; i < 8; i++) for (let j = 3; j + 1; j--) { const b = (H[i] >> (j * 8)) & 255; out += (b < 16 ? '0' : '') + b.toString(16); }
    return out;
  }

  // ---------- storage URLs (private external storage) ----------
  function storageBase(){
    let b = (config.storage && config.storage.baseUrl) || 'series/media/';
    if (b.indexOf('{key}') >= 0) b = b.replace('{key}', encodeURIComponent(lsGet(LS.key, '')));
    return b.replace(/\/?$/, '/');
  }
  function withAuth(url){
    const a = (config.storage && config.storage.auth) || { type: 'none' };
    if (a.type === 'query' && a.param) { const key = lsGet(LS.key, ''); if (key) url += (url.indexOf('?') < 0 ? '?' : '&') + encodeURIComponent(a.param) + '=' + encodeURIComponent(key); }
    return url;
  }
  // File naming convention: with no explicit src, clip N of episode E lives at naming.pattern
  // (default "ep{ep}/{clip}.mp4" -> ep001/001.mp4), so files can be uploaded straight into the episode folder.
  function conventionPath(epNum, n, digits){
    const pat = (config.naming && config.naming.pattern) || 'ep{ep}/{clip}.mp4';
    return pat.replace('{ep}', String(epNum).padStart(3, '0')).replace('{clip}', String(n).padStart(digits || 3, '0'));
  }
  function clipUrl(clip){
    let u = /^https?:\/\//i.test(clip.src) ? clip.src : storageBase() + String(clip.src).replace(/^\//, '');
    const vp = config.storage && config.storage.versionParam;
    if (vp && clip.version != null && clip.version !== '') u += (u.indexOf('?') < 0 ? '?' : '&') + vp + '=' + encodeURIComponent(clip.version);
    return withAuth(u);
  }
  function isMissing(clip){ return !clip || !clip.src || clip.status === 'pending' || clip.status === 'missing' || !!clip._failed; }

  // ---------- story gate ----------
  // Episodes follow the player's own game: EP001..freeThroughEpisode are always open; later ones open as the matching chapters are read in the game (the save in
  // this browser's localStorage, the active save slot). It is a spoiler guard, not security (config.progressGate; ownerKeyHash bypasses it).
  let gateOwner = false, gateSave;
  function gameSave(){
    if (gateSave !== undefined) return gateSave;
    try { const raw = localStorage.getItem('daybreak_crimson_tide_v2'); gateSave = raw ? JSON.parse(raw) : null; } catch (e) { gateSave = null; }
    return gateSave;
  }
  function progressMap(arc){ const g = gameSave(); return g ? g[Number(arc) === 1 ? 'comicProgress' : 'comicProgress' + arc] : null; }
  function chapterRead(arc, ch){ const m = progressMap(arc); return !!(m && m[ch]); }
  function arcReached(arc){
    for (let a = Number(arc); a <= 12; a++) { const m = progressMap(a); if (m && Object.keys(m).some(function(k){ return m[k]; })) return true; }
    return false;
  }
  function lockOf(ep){
    const g = config.progressGate;
    if (!g || !g.enabled || gateOwner) return null;
    if (ep.number <= (Number(g.freeThroughEpisode) || 0)) return null;
    const chs = ep.chapters && ep.chapters.length ? ep.chapters : null;
    if (g.mode !== 'arc' && chs) {
      const last = chs[chs.length - 1];
      return chapterRead(last.arc, last.chapter) ? null : { hint: 'Read Arc ' + last.arc + ', Chapter ' + last.chapter + ' in the game to unlock this episode.' };
    }
    return arcReached(ep.arc) ? null : { hint: 'Reach Arc ' + ep.arc + ' in the game to unlock this episode.' };
  }

  // ---------- puzzle lock ----------
  // An optional way in: instead of being given the key, a friend answers a few questions (maths, riddles) and the answers open a locked copy of the real key
  // kept in config.access.puzzle. The key, its hash and the storage check are unchanged; the puzzle only hands over the same key. Answers are
  // lower-cased with everything except letters and digits dropped ("Forty-Two" = "forty two" = "fortytwo"), joined with "|", stretched with
  // PBKDF2 (SHA-256) and used as an AES-GCM key. Nothing secret is stored in the page: wrong answers simply fail to decrypt.
  function normAnswer(x){ return String(x == null ? '' : x).normalize('NFKD').toLowerCase().replace(/[^a-z0-9]/g, ''); }
  function b64(bytes){ let t = ''; bytes.forEach(function(b){ t += String.fromCharCode(b); }); return btoa(t); }
  function unb64(t){ const r = atob(String(t)), o = new Uint8Array(r.length); for (let i = 0; i < r.length; i++) o[i] = r.charCodeAt(i); return o; }
  async function puzzleKey(answers, salt, iter){
    const enc = new TextEncoder(), base = await crypto.subtle.importKey('raw', enc.encode(answers.map(normAnswer).join('|')), 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey({ name: 'PBKDF2', salt: salt, iterations: iter, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  }
  async function puzzleOpen(pz, answers){   // the real key, or null when the answers are wrong
    try {
      const k = await puzzleKey(answers, unb64(pz.salt), Number(pz.iter) || 600000);
      const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(pz.iv) }, k, unb64(pz.blob));
      return new TextDecoder().decode(plain);
    } catch (e) { return null; }
  }
  async function puzzleMake(key, pairs){    // pairs: [{ q, a }] -> the object that goes in config.access.puzzle
    const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12)), iter = 600000;
    const k = await puzzleKey(pairs.map(function(x){ return x.a; }), salt, iter);
    const blob = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv }, k, new TextEncoder().encode(key)));
    return { questions: pairs.map(function(x){ return { q: x.q }; }), iter: iter, salt: b64(salt), iv: b64(iv), blob: b64(blob) };
  }
  window.ctSeriesPuzzle = { normAnswer: normAnswer, open: puzzleOpen, make: puzzleMake };   // used by the checks in tests/smoke.js

  // ---------- access ----------
  async function authorised(){
    const acc = config.access || {};
    if (!acc.required) return true;
    const key = lsGet(LS.key, ''); if (!key) return false;
    const h = await sha256(key);
    if (acc.keyHash) return h === String(acc.keyHash).toLowerCase();
    if (acc.checkUrl) { try { const r = await fetch(withAuth(acc.checkUrl), { cache: 'no-store' }); return r.ok; } catch (e) { return false; } }
    return h === lsGet(LS.local, '');
  }
  function renderGate(msg){
    const acc = config.access || {}, setup = !acc.keyHash && !acc.checkUrl && !lsGet(LS.local, '');
    const hasPuzzle = !!(acc.puzzle && Array.isArray(acc.puzzle.questions) && acc.puzzle.questions.length && acc.puzzle.blob && window.crypto && crypto.subtle);
    lockBtn.hidden = true;
    app.innerHTML = '<div class="sr-panel sr-gate"><h1 class="sr-h1">Private series</h1>' +
      '<p class="sr-sub">' + (setup ? 'No owner key is configured yet. Choose a key for this device.' : 'Enter your access key to watch.') + '</p>' +
      '<input id="srKey" type="password" autocomplete="off" placeholder="Access key"><div class="sr-err" id="srErr">' + esc(msg || '') + '</div>' +
      '<button class="sr-btn" id="srGo" type="button">' + (setup ? 'Set key and continue' : 'Unlock') + '</button>' +
      (hasPuzzle ? ' <button class="sr-btn ghost" id="srPz" type="button">Solve the puzzle instead</button>' : '') +
      '<p class="sr-small" style="margin-top:14px">This key is stored only on this device. It is also sent to your video storage to authorise each clip, so keep it private. ' +
      'Real protection comes from the storage rejecting requests without a valid key; the page itself only holds the player.</p>' +
      '<details class="sr-small"><summary>Owner: key hash for config.json</summary><p id="srHash">Type a key above to see its SHA-256.</p></details>' +
      '<details class="sr-small"><summary>Owner: make a puzzle lock for config.json</summary>' +
      '<p>Type your real key in the Access key box above first. Then write one question per line as <code>question =&gt; answer</code> (maths or riddles; use at least 3 so the answers cannot be guessed). Answers ignore capitals, spaces and punctuation. Nothing leaves this device.</p>' +
      '<textarea id="srPzIn" rows="6" placeholder="What is 12 times 7? =&gt; 84"></textarea><button class="sr-btn ghost" id="srPzMake" type="button">Make the lock</button>' +
      '<p id="srPzOut">Paste the result into <code>access.puzzle</code> in series/config.json.</p></details></div>';
    const input = document.getElementById('srKey');
    input.addEventListener('input', function(){ sha256(input.value).then(function(h){ document.getElementById('srHash').innerHTML = input.value ? '<code>' + h + '</code>' : 'Type a key above to see its SHA-256.'; }); });
    const go = async function(){
      const v = input.value.trim(); if (!v) return;
      lsSet(LS.key, v);
      if (setup) lsSet(LS.local, await sha256(v));
      if (await authorised()) start(); else { lsSet(LS.key, ''); document.getElementById('srErr').textContent = 'That key was not accepted.'; }
    };
    document.getElementById('srGo').addEventListener('click', go);
    if (hasPuzzle) document.getElementById('srPz').addEventListener('click', function(){ renderPuzzle(''); });
    document.getElementById('srPzMake').addEventListener('click', async function(){
      const out = document.getElementById('srPzOut'), key = input.value.trim();
      const pairs = document.getElementById('srPzIn').value.split('\n').map(function(l){ const i = l.indexOf('=>'); return i < 0 ? null : { q: l.slice(0, i).trim(), a: l.slice(i + 2).trim() }; }).filter(function(x){ return x && x.q && normAnswer(x.a); });
      if (!key) { out.textContent = 'Type your real key in the Access key box first.'; return; }
      if (pairs.length < 3) { out.textContent = 'Write at least 3 lines of the form question => answer.'; return; }
      if (!(window.crypto && crypto.subtle)) { out.textContent = 'This needs a secure page (https).'; return; }
      out.textContent = 'Working...';
      const pz = await puzzleMake(key, pairs);
      out.innerHTML = 'Paste this as <code>"puzzle"</code> inside <code>"access"</code> in series/config.json:<br><code>' + esc(JSON.stringify(pz)) + '</code>';
    });
    input.addEventListener('keydown', function(e){ if (e.key === 'Enter') go(); });
    input.focus();
  }
  function renderPuzzle(msg){
    const pz = (config.access || {}).puzzle; lockBtn.hidden = true;
    app.innerHTML = '<div class="sr-panel sr-gate"><h1 class="sr-h1">Solve the puzzle</h1><p class="sr-sub">Answer every question to open the series. Capitals, spaces and punctuation do not matter.</p>' +
      pz.questions.map(function(x, i){ return '<label class="sr-q" for="srA' + i + '">' + (i + 1) + '. ' + esc(x.q) + '</label><input id="srA' + i + '" type="text" autocomplete="off" autocapitalize="off" spellcheck="false">'; }).join('') +
      '<div class="sr-err" id="srErr" role="alert">' + esc(msg || '') + '</div>' +
      '<button class="sr-btn" id="srPzGo" type="button">Open</button> <button class="sr-btn ghost" id="srPzBack" type="button">Use a key instead</button></div>';
    const inputs = pz.questions.map(function(x, i){ return document.getElementById('srA' + i); });
    const go = async function(){
      const answers = inputs.map(function(x){ return x.value; });
      if (answers.some(function(a){ return !normAnswer(a); })) { document.getElementById('srErr').textContent = 'Answer every question first.'; return; }
      const btn = document.getElementById('srPzGo'); btn.disabled = true; document.getElementById('srErr').textContent = 'Checking...';
      const key = await puzzleOpen(pz, answers);
      btn.disabled = false;
      if (key) { lsSet(LS.key, key); if (await authorised()) { start(); return; } lsSet(LS.key, ''); }
      document.getElementById('srErr').textContent = 'Those answers do not open it. Check each one and try again.';
    };
    document.getElementById('srPzGo').addEventListener('click', go);
    document.getElementById('srPzBack').addEventListener('click', function(){ renderGate(''); });
    inputs.forEach(function(x){ x.addEventListener('keydown', function(e){ if (e.key === 'Enter') go(); }); });
    inputs[0].focus();
  }
  lockBtn.addEventListener('click', function(){ if (player) player.destroy(); lsSet(LS.key, ''); renderGate(''); });

  // ---------- data ----------
  async function loadJson(url, withKey){
    const r = await fetch(withKey ? withAuth(url) : url, { cache: 'no-store' });
    if (!r.ok) throw new Error(url + ' ' + r.status);
    return r.json();
  }
  // Cinematic introductions: optional per-clip name cards (a character, place, item, ability...). They live in the registry (clip.intros) or in
  // series/intros.json keyed by clip id, so they can be added to any episode, old or new, without touching a video. Nothing is added automatically.
  let introMap = null;
  async function getIntros(){
    if (introMap) return introMap;
    introMap = {};
    const url = config.introsUrl;
    if (!url) return introMap;
    try { const d = await loadJson(url, /^https?:/i.test(url)); introMap = (d && d.clips) || {}; } catch (e) {}
    return introMap;
  }
  function normIntros(list, dflt){
    if (!Array.isArray(list)) return [];
    return list.map(function(x){
      if (!x || typeof x !== 'object' || !x.name) return null;
      const start = Number(x.start), dur = Number(x.duration);
      return { category: x.category ? String(x.category) : '', name: String(x.name), subtitle: x.subtitle ? String(x.subtitle) : '',
        start: isFinite(start) && start >= 0 ? start : 0, duration: isFinite(dur) && dur > 0 ? dur : dflt,
        side: x.side === 'right' ? 'right' : 'left', enabled: x.enabled !== false };
    }).filter(function(x){ return x && x.enabled; });
  }
  async function loadEpisode(ep){
    if (ep.file && !ep.clips) { const full = await loadJson(ep.file, /^https?:/i.test(ep.file)); Object.assign(ep, full); }
    ep.clips = ep.clips || [];
    const im = await getIntros(), dflt = Number((config.player && config.player.introSeconds) || 3);
    ep.clips.forEach(function(c, i){ if (!c.src) { c.src = conventionPath(ep.number, i + 1); c._alt = conventionPath(ep.number, i + 1, 2); }   // _alt: a two-digit name (ep001/01.mp4) is tried once if the three-digit file is not there
       c.intros = normIntros(c.intros || im[c.id], dflt); });
    // clips with no estimate share what is left of the episode's expected runtime, so the timeline is close before the real durations are read
    if (Number(ep.expectedRuntime) > 0) {
      const blank = ep.clips.filter(function(c){ return !(Number(c.estimate) > 0) && !(typeof c.duration === 'number' && c.duration > 0); });
      const known = ep.clips.reduce(function(a, c){ return a + (Number(c.estimate) > 0 ? Number(c.estimate) : (typeof c.duration === 'number' && c.duration > 0 ? c.duration : 0)); }, 0);
      if (blank.length && ep.expectedRuntime > known) blank.forEach(function(c){ c.estimate = (ep.expectedRuntime - known) / blank.length; });
    }
    ep.status = ep.status || { production: 'planned', approval: 'pending' };
    return ep;
  }
  // Saved progress carries the episode's revision. When an episode is restructured (clips added, removed or reordered) its registry entry bumps `revision`,
  // and progress saved against the old layout is ignored instead of resuming at the wrong clip.
  function progressOf(n, rev){ const p = (lsGet(LS.progress, {}))[n] || null; return p && (p.rev || 1) !== (rev || 1) ? null : p; }
  function saveProgress(n, p){ const all = lsGet(LS.progress, {}); all[n] = p; lsSet(LS.progress, all); }
  function durCache(){ return lsGet(LS.dur, {}); }
  function clipDurKey(c){ return c.src + '@' + (c.version == null ? '' : c.version); }
  function knownDuration(c){ return (typeof c.duration === 'number' && c.duration > 0) ? c.duration : (durCache()[clipDurKey(c)] || 0); }
  function epDuration(ep){ let t = 0, all = true; ep.clips.forEach(function(c){ const d = knownDuration(c); if (d) t += d; else all = false; }); return all && ep.clips.length ? t : 0; }
  function badges(ep){
    const p = (ep.status && ep.status.production) || 'planned', a = (ep.status && ep.status.approval) || 'pending';
    const pc = p === 'ready' ? 'ok' : p === 'in_production' ? 'warn' : '', ac = a === 'approved' ? 'ok' : a === 'rejected' ? 'bad' : 'warn';
    return '<span class="sr-badge ' + pc + '">' + esc((ep.status && ep.status.label) || p.replace('_', ' ')) + '</span><span class="sr-badge ' + ac + '">' + esc(a) + '</span>';
  }

  // ---------- list view ----------
  function renderList(){
    epToken++;
    if (player) { player.destroy(); player = null; }
    gateSave = undefined;                                              // the save is read fresh each time the list or an episode is opened
    lockBtn.hidden = !(config.access && config.access.required);
    const eps = (registry.episodes || []).slice().sort(function(a, b){ return a.number - b.number; });
    app.innerHTML = '<h1 class="sr-h1">' + esc(config.seriesTitle) + '</h1><p class="sr-sub">Animated Series · ' + eps.length + ' episode' + (eps.length === 1 ? '' : 's') + '</p><div class="sr-grid">' +
      eps.map(function(ep){
        const p = progressOf(ep.number, ep.revision), total = epDuration(ep), pct = p && total ? Math.min(100, Math.round(p.t / total * 100)) : (p && p.done ? 100 : 0);
        const lk = lockOf(ep);
        if (lk) return '<div class="sr-card locked" aria-disabled="true"><div class="sr-thumb"><b>EP ' + pad3(ep.number) + '</b></div><div class="sr-body"><h3>🔒 Locked</h3><p>' + esc(lk.hint) + '</p></div></div>';
        return '<a class="sr-card" href="#/ep/' + ep.number + '"><div class="sr-thumb" style="' + (ep.thumbnail ? 'background-image:url(' + esc(ep.thumbnail) + ')' : '') + '"><b>EP ' + pad3(ep.number) + '</b><i style="width:' + pct + '%"></i></div>' +
          '<div class="sr-body"><h3>' + esc(ep.title) + '</h3><p>' + esc(ep.description || '') + '</p><div class="sr-badges">' + badges(ep) + (p && p.done ? '<span class="sr-badge ok">watched</span>' : '') + '</div></div></a>';
      }).join('') + '</div>';
  }

  // ---------- episode view ----------
  let epToken = 0;
  async function renderEpisode(n){
    // Going from one episode to another (the Next episode link, Back and Forward) used to leave the previous player running unseen: its detached video kept
    // playing, so a device could play sound with nothing moving on screen. The previous player is shut down first, and a slow load that has been
    // overtaken by a newer navigation is dropped.
    const tok = ++epToken;
    if (player) { player.destroy(); player = null; }
    const ep = (registry.episodes || []).find(function(e){ return e.number === n; });
    if (!ep) { location.hash = ''; return; }
    gateSave = undefined;
    const lk = lockOf(ep);
    if (lk) { lockBtn.hidden = !(config.access && config.access.required); app.innerHTML = '<a class="sr-small" href="#">← All episodes</a><h1 class="sr-h1">Episode ' + pad3(ep.number) + ' · Locked</h1><div class="sr-panel"><p style="margin:0;line-height:1.5">' + esc(lk.hint) + '</p></div>'; return; }
    app.innerHTML = '<p class="sr-loading">Loading episode…</p>';
    try { await loadEpisode(ep); if (tok !== epToken) return; } catch (e) { if (tok !== epToken) return; app.innerHTML = '<p class="sr-err">Could not load this episode. ' + esc(e.message) + '</p><a class="sr-btn ghost" href="#">All episodes</a>'; return; }
    lockBtn.hidden = !(config.access && config.access.required);
    const chapters = (ep.chapters || []).map(function(c){ return (c.arc === ep.arc ? '' : 'Arc ' + c.arc + ' · ') + 'Chapter ' + c.chapter; }).join(', ');
    app.innerHTML = '<a class="sr-small" href="#">← All episodes</a>' +
      '<h1 class="sr-h1">Episode ' + pad3(ep.number) + ' · ' + esc(ep.title) + '</h1>' +
      '<p class="sr-sub">Arc ' + esc(ep.arc) + (ep.arcTitle ? ' · ' + esc(ep.arcTitle) : '') + (chapters ? ' · ' + esc(chapters) : '') + '</p>' +
      '<div class="sr-stage" id="srStage" tabindex="0"></div>' +
      '<div class="sr-info"><div class="sr-panel"><div class="sr-badges" style="margin:0 0 8px">' + badges(ep) + '</div><p style="margin:0;line-height:1.5">' + esc(ep.description || '') + '</p></div>' +
      '<div class="sr-panel"><b>Clips</b><ul class="sr-cliplist" id="srClips"></ul></div></div>';
    player = new Player(ep, document.getElementById('srStage'), document.getElementById('srClips'));
    player.showPoster();
  }

  // ---------- the player ----------
  function Player(ep, stage, listEl){
    const cfg = Object.assign({ openingSeconds: 4, endingHoldSeconds: 4, missingClipSeconds: 3, preloadSeconds: 8, resumeRewindSeconds: 2, defaultClipSeconds: 10 }, config.player || {});
    const clips = ep.clips, n = clips.length;
    let probed = durCache(), offsets = [], total = 0;
    let active = 0, cur = 0, state = 'idle', playing = false, dragging = false, destroyed = false, virtual = null, idleTimer = null, lastSave = 0, openingTimer = null;
    let slots = [], audioOn = false, skipOpening = null;

    stage.innerHTML =
      '<video playsinline webkit-playsinline preload="auto"></video><video playsinline webkit-playsinline preload="auto"></video>' +
      '<div class="sr-spin"></div>' +
      '<div class="sr-intro left" id="srIntroL"></div><div class="sr-intro right" id="srIntroR"></div>' +
      '<div class="sr-over sr-miss" id="srMiss"></div>' +
      '<div class="sr-over sr-play" id="srPlayOver"><button type="button" aria-label="Play">▶</button></div>' +
      '<div class="sr-over sr-open' + (ep.opening && ep.opening.lines && ep.opening.lines.length ? ' has-theme' : '') + '" id="srOpen"><div class="kick">' + esc(config.seriesTitle) + '</div>' + (arcLine(ep) ? '<div class="arcl">' + esc(arcLine(ep)) + '</div>' : '') + '<div class="num">EPISODE ' + pad3(ep.number) + '</div><div class="ttl">' + esc(ep.title) + '</div>' + (ep.opening && ep.opening.lines && ep.opening.lines.length ? '<div class="theme">' + ep.opening.lines.map(function(l){ return '<span>' + esc(l) + '</span>'; }).join('') + '</div>' : '') + '<div class="skip">tap to skip</div></div>' +
      '<div class="sr-over sr-end" id="srEnd">' + (ep.ending && ep.ending.heading ? '<div class="hd">' + esc(ep.ending.heading) + '</div>' : '') + '<div class="tag">' + esc((ep.ending && ep.ending.tagline) || config.tagline) + '</div></div>' +
      '<div class="sr-over sr-card" id="srCard"></div>' +
      '<div class="sr-fade"></div>' +
      '<div class="sr-over sr-endpanel" id="srEndPanel"></div>' +
      '<div class="sr-over sr-resume" id="srResume"></div>' +
      '<div class="sr-ctl"><div class="sr-bar"><div class="sr-ticks" id="srTicks"></div><input id="srSeek" type="range" min="0" max="1000" value="0" step="1" aria-label="Seek"></div>' +
      '<div class="sr-row"><button id="srPP" type="button" aria-label="Play or pause">▶</button><button id="srPrev" type="button" aria-label="Previous clip">⏮</button><button id="srNext" type="button" aria-label="Next clip">⏭</button>' +
      '<span class="sr-time" id="srTime">0:00 / 0:00</span><span class="sr-clipname" id="srName"></span>' +
      '<span class="sr-vol"><button id="srMute" type="button" aria-label="Mute">🔊</button><input id="srVol" type="range" min="0" max="100" value="100" aria-label="Volume"></span>' +
      '<button id="srFs" type="button" aria-label="Fullscreen">⛶</button></div></div>';
    const $ = function(id){ return stage.querySelector('#' + id); };
    const vids = stage.querySelectorAll('video');
    const el = { miss: $('srMiss'), playOver: $('srPlayOver'), open: $('srOpen'), end: $('srEnd'), card: $('srCard'), endPanel: $('srEndPanel'), resume: $('srResume'), seek: $('srSeek'), time: $('srTime'), name: $('srName'), pp: $('srPP'), vol: $('srVol'), mute: $('srMute'), introL: $('srIntroL'), introR: $('srIntroR'), fs: $('srFs'), ticks: $('srTicks') };
    slots = [{ v: vids[0], idx: -1, ready: false, err: false, missing: false }, { v: vids[1], idx: -1, ready: false, err: false, missing: false }];

    // durations
    // A clip with no file is skipped silently (no placeholder screen, no time on the bar). Only if no clip at all can play do we say so.
    function allMissing(){ return clips.every(isMissing); }
    function skipClip(i){ return isMissing(clips[i]) && !allMissing(); }
    function nextAvail(i){ for (let j = Math.max(0, i); j < n; j++) if (!skipClip(j)) return j; return -1; }
    function prevAvail(i){ for (let j = i; j >= 0; j--) if (!skipClip(j)) return j; return -1; }
    function dur(i){ const c = clips[i]; if (!c || skipClip(i)) return 0; return knownDuration(c) || probed[clipDurKey(c)] || (isMissing(c) ? cfg.missingClipSeconds : (Number(c.estimate) > 0 ? Number(c.estimate) : cfg.defaultClipSeconds)); }
    function recompute(){ offsets = []; total = 0; for (let i = 0; i < n; i++) { offsets.push(total); total += dur(i); } drawTicks(); }
    function drawTicks(){ el.ticks.innerHTML = offsets.slice(1).map(function(o){ return '<u style="left:' + (o / total * 100) + '%"></u>'; }).join(''); }
    function curTime(){ const s = slots[active]; const t = s && s.idx === cur && !s.missing ? (s.v.currentTime || 0) : (virtual ? virtual.off : 0); return Math.min(dur(cur), t); }
    function globalTime(){ return (offsets[cur] || 0) + curTime(); }
    function locate(t){ t = Math.max(0, Math.min(total - 0.05, t)); let i = 0; while (i < n - 1 && t >= offsets[i + 1]) i++; return { idx: i, off: t - offsets[i] }; }

    // Bonus clips (clip.bonus) are optional epilogue footage after the main clips: they are never needed for the episode to count as complete.
    function mainCount(){ let m = 0; clips.forEach(function(c){ if (!c.bonus) m++; }); return m; }
    function clipLabel(i){ const c = clips[i]; if (c && c.bonus) { let b = 0; for (let j = 0; j <= i; j++) if (clips[j].bonus) b++; return 'Bonus ' + b; } return String(i + 1).padStart(2, '0'); }
    // clip list
    function drawList(){
      listEl.innerHTML = clips.map(function(c, i){
        const done = state === 'ended' || i < cur;
        return '<li data-i="' + i + '" class="' + (i === cur ? 'cur ' : '') + (done ? 'done ' : '') + (c.bonus ? 'bonus ' : '') + (isMissing(c) ? 'miss' : '') + '"><span class="dot"></span><span>' + clipLabel(i) + ' · ' + esc(c.title || 'Clip ' + (i + 1)) + '</span><small>' + (isMissing(c) ? 'not uploaded' : (knownDuration(c) || probed[clipDurKey(c)] ? fmt(dur(i)) : '')) + '</small></li>';
      }).join('');
    }
    listEl.onclick = function(e){ const li = e.target.closest('li'); if (!li) return; jumpTo(Number(li.dataset.i), 0); };

    // slots and preloading
    function prep(slot, idx){
      const clip = clips[idx], v = slot.v;
      if (slot.goFn) { v.removeEventListener('loadedmetadata', slot.goFn); slot.goFn = null; }   // a start that was waiting on the old clip must not fire for the new one
      slot.idx = idx; slot.ready = false; slot.err = false; slot.missing = isMissing(clip);
      v.pause(); v.removeAttribute('src');
      if (slot.missing) { v.load(); return; }
      v.src = clipUrl(clip); v.preload = 'auto'; v.load();
    }
    function wire(slot, k){
      const v = slot.v;
      v.addEventListener('loadedmetadata', function(){
        if (slot.idx < 0 || !isFinite(v.duration)) return;
        const c = clips[slot.idx], key = clipDurKey(c);
        if (!(typeof c.duration === 'number' && c.duration > 0) && Math.abs((probed[key] || 0) - v.duration) > 0.2) { probed[key] = Math.round(v.duration * 100) / 100; const all = durCache(); all[key] = probed[key]; lsSet(LS.dur, all); recompute(); drawList(); }
      });
      v.addEventListener('canplay', function(){ slot.ready = true; if (k === active) stage.classList.remove('buffering'); });
      v.addEventListener('error', function(){
        const c0 = slot.idx >= 0 ? clips[slot.idx] : null;
        if (c0 && c0._alt) {                                               // older uploads may use two-digit names: try that file once before treating the clip as missing
          const i = slot.idx, isAct = k === active && i === cur;
          c0.src = c0._alt; c0._alt = null; caps[i] = undefined;
          prep(slot, i);
          if (isAct) startClip(i, 0, playing || state === 'playing'); else recompute();
          return;
        }
        slot.err = true;
        if (slot.idx < 0) return;
        if (k === active && slot.idx === cur) onClipFailed();
        else { clips[slot.idx]._failed = true; recompute(); drawList(); }   // a preloaded clip that cannot load is skipped when its turn comes
      });
      v.addEventListener('waiting', function(){ if (k === active && playing) stage.classList.add('buffering'); });
      v.addEventListener('playing', function(){ if (k === active) { reveal(k); stage.classList.remove('buffering'); } });
      v.addEventListener('ended', function(){ if (k === active) clipEnded(); });
      v.addEventListener('timeupdate', function(){ if (k === active) tick(); });
    }
    slots.forEach(wire);
    function reveal(k){ slots.forEach(function(s, j){ s.v.classList.toggle('on', j === k); if (j !== k && slots[j].idx !== slots[k].idx) { try { s.v.pause(); } catch (e) {} } }); }
    function preloadNext(){
      const ni = nextAvail(cur + 1); if (ni < 0) return;
      const other = slots[1 - active];
      if (other.idx !== ni) prep(other, ni);
    }

    // introductions: shown purely from the clip's current time, so seeking, pausing, replaying and resuming all stay in step
    function drawIntros(){
      const found = { left: null, right: null };
      const list = clips[cur] && clips[cur].intros, s = slots[active];
      if (list && list.length && introsOn() && (state === 'playing' || state === 'paused') && s && !s.missing && s.idx === cur && s.v.classList.contains('on')) {
        const t = curTime();
        list.forEach(function(x){ if (t >= x.start && t < x.start + x.duration && !found[x.side]) found[x.side] = x; });
      }
      [['left', el.introL], ['right', el.introR]].forEach(function(p){
        const x = found[p[0]], node = p[1];
        if (x) {
          if (node._cur !== x) {
            node.innerHTML = (x.category ? '<div class="in-cat">' + esc(x.category) + '</div>' : '') + '<div class="in-name">' + esc(x.name) + '</div>' + (x.subtitle ? '<div class="in-sub">' + esc(x.subtitle) + '</div>' : '');
            node._cur = x;
          }
          node.classList.add('on');
        } else node.classList.remove('on');     // the text stays in place while it fades out
      });
    }
    function introsOn(){ return !(config.player && config.player.introsEnabled === false); }

    // playback
    function startClip(idx, off, autoplay){
      hideOver(el.miss); virtual = null; endCard();
      if (allMissing()) { cur = idx; showNoFiles(); playing = false; setPlayUi(); return; }
      if (skipClip(idx)) { const j = nextAvail(idx); if (j < 0) { cur = n - 1; finish(); return; } idx = j; off = 0; }
      cur = idx;
      let k = slots.findIndex(function(s){ return s.idx === idx; });
      if (k < 0) { k = 1 - active; prep(slots[k], idx); }
      active = k;
      const s = slots[k];
      drawList(); updateName();
      if (s.missing) {
        slots.forEach(function(x){ x.v.classList.remove('on'); });
        virtual = { off: off || 0, last: performance.now() };
        showMissing(idx);
        playing = !!autoplay; setPlayUi();
      } else {
        const go = function(){
          s.goFn = null; if (active !== k || cur !== idx || s.idx !== idx) return;
          try { if (off > 0.05) s.v.currentTime = off; } catch (e) {}
          if (autoplay) { const p = s.v.play(); if (p && p.catch) p.catch(function(){ playing = false; setPlayUi(); stage.classList.remove('buffering'); }); playing = true; if (!s.ready) stage.classList.add('buffering'); }
          else { playing = false; reveal(k); }
          setPlayUi();
        };
        if (s.goFn) s.v.removeEventListener('loadedmetadata', s.goFn);
        if (s.v.readyState >= 1) go(); else { s.goFn = go; s.v.addEventListener('loadedmetadata', go, { once: true }); }
        if (s.err) onClipFailed();
      }
      preloadNext();
      tick();
    }
    function showMissing(idx){ const c = clips[idx]; el.miss.innerHTML = '<b>' + (c.bonus ? clipLabel(idx) : 'Clip ' + String(idx + 1).padStart(2, '0')) + ' · ' + esc(c.title || '') + '</b><span>' + (c && c.src ? 'This clip is not available yet.' : 'No file is set for this clip.') + '</span>'; showOver(el.miss); }
    function showNoFiles(){ el.miss.innerHTML = (arcLine(ep) ? '<small class="arcl">' + esc(arcLine(ep)) + '</small>' : '') + '<b>Episode ' + pad3(ep.number) + ' · ' + esc(ep.title) + '</b><span>' + (n ? 'This episode is not available yet.' : ((ep.status && ep.status.production) === 'planned' ? 'Coming soon.' : 'In production. Coming soon.')) + '</span>'; slots.forEach(function(x){ x.v.classList.remove('on'); }); showOver(el.miss); stage.classList.remove('buffering'); }
    function onClipFailed(){
      clips[cur]._failed = true; recompute(); drawList(); stage.classList.remove('buffering');
      if (state !== 'playing' && state !== 'paused') return;     // behind the title card: it is skipped when playback starts
      if (allMissing()) { showNoFiles(); playing = false; setPlayUi(); return; }
      slots[active].v.classList.remove('on'); next();
    }
    // A clip may carry a message (clip.card: stanzas and seconds) that fades in over its held final frame and then fades out before the next clip. It runs on the
    // heartbeat, so pausing holds it; Next skips it. Only a clip that really played gets its message: a missing or failed clip shows nothing.
    let card = null, lastCardTick = 0;
    function cardHtml(cd){ return (cd.stanzas || []).map(function(st){ return '<p>' + st.map(esc).join('<br>') + '</p>'; }).join(''); }
    function clipEnded(){
      const c = clips[cur], s = slots[active];
      if (c && c.card && c.card.stanzas && c.card.stanzas.length && !isMissing(c) && !s.missing && !s.err && state === 'playing') {
        el.card.innerHTML = '<div class="msg">' + cardHtml(c.card) + '</div>';
        showOver(el.card); card = { left: (Number(c.card.seconds) || 7) * 1000, fading: false }; lastCardTick = performance.now();
      } else next();
    }
    function endCard(){ if (!card) return; card = null; hideOver(el.card); }
    function cardTick(now){
      const dt = now - lastCardTick; lastCardTick = now;
      if (!card || !playing || card.fading) return;
      card.left -= dt;
      if (card.left <= 0) { card.fading = true; hideOver(el.card); setTimeout(function(){ if (destroyed || !card) return; card = null; next(); }, 1000); }
    }
    function next(){ endCard(); if (cur + 1 >= n) finish(); else startClip(cur + 1, 0, true); }
    function prev(){ const j = prevAvail(cur - 1); if (curTime() > 3 || j < 0) startClip(cur, 0, playing); else startClip(j, 0, playing); }
    function jumpTo(i, off){ if (state !== 'playing' && state !== 'paused') { beginPlayback({ idx: i, off: off, skipOpening: true }); return; } state = 'playing'; startClip(i, off, true); }
    function seekTo(t){ const l = locate(t); const hadCard = !!card; endCard(); if (l.idx === cur && !slots[active].missing && slots[active].idx === cur) { try { slots[active].v.currentTime = l.off; if (hadCard && playing) { const pr = slots[active].v.play(); if (pr && pr.catch) pr.catch(function(){}); } } catch (e) {} if (virtual) virtual.off = l.off; tick(); } else startClip(l.idx, l.off, playing); }
    function togglePlay(){
      if (state === 'idle') { beginPlayback({}); return; }
      if (state === 'ended') return;
      if (state === 'opening') { if (skipOpening) skipOpening(); return; }
      const s = slots[active];
      if (playing) { playing = false; if (!s.missing) s.v.pause(); state = 'paused'; save(true); }
      else { playing = true; state = 'playing'; if (virtual) virtual.last = performance.now(); else if (card) lastCardTick = performance.now(); else { const p = s.v.play(); if (p && p.catch) p.catch(function(){}); } }
      setPlayUi(); wake();
    }
    function setPlayUi(){ el.pp.textContent = playing ? '⏸' : '▶'; if (playing || state !== 'paused') hideOver(el.playOver); if (audioOn !== !!playing) { audioOn = !!playing; audioSignal(audioOn); } }
    function updateName(){ el.name.textContent = (clips[cur] && clips[cur].bonus ? clipLabel(cur) : String(cur + 1) + '/' + mainCount()) + ' · ' + (clips[cur] && clips[cur].title || ''); }

    // the single heartbeat: UI, missing-clip timing, preloading, progress saving
    function tick(){
      if (destroyed) return;
      const now = performance.now();
      cardTick(now);
      if (virtual) {
        if (playing) virtual.off += (now - virtual.last) / 1000;
        virtual.last = now;
        if (virtual.off >= dur(cur)) { virtual = null; next(); return; }
      } else {
        const s = slots[active];
        if (s && s.idx === cur && isFinite(s.v.duration) && playing && s.v.duration - s.v.currentTime < cfg.preloadSeconds) preloadNext();
      }
      if (!dragging) { const g = globalTime(); el.seek.value = total ? Math.round(g / total * 1000) : 0; el.seek.style.setProperty('--p', (total ? g / total * 100 : 0) + '%'); el.time.textContent = fmt(g) + ' / ' + fmt(total); }
      // safety net: if the clip is playing but its picture is not the one on show (or a title card is still over it), bring the picture forward
      if (state === 'playing' && playing) {
        const a = slots[active];
        if (a && !a.missing && a.idx === cur && !a.v.paused && !a.v.classList.contains('on') && a.v.readyState >= 2) reveal(active);
        if (el.open.classList.contains('on')) hideOver(el.open);
        if (el.playOver.classList.contains('on')) hideOver(el.playOver);
      }
      drawIntros();
      save(false);
    }
    const heartbeat = setInterval(tick, 250);

    // progress
    function save(force){
      const t = performance.now(); if (!force && t - lastSave < 3000) return; lastSave = t;
      if (state === 'idle' || state === 'opening' || state === 'ended') return;
      saveProgress(ep.number, { t: globalTime(), clip: cur, off: curTime(), done: false, rev: ep.revision || 1, ts: Date.now() });
    }
    const onHide = function(){ save(true); }, onVis = function(){ if (document.hidden) save(true); };
    window.addEventListener('pagehide', onHide);
    document.addEventListener('visibilitychange', onVis);

    // overlays
    function showOver(o){ o.classList.add('on'); }
    function hideOver(o){ o.classList.remove('on'); }

    // opening, ending
    function beginPlayback(opts){
      opts = opts || {}; hideOver(el.playOver); hideOver(el.resume); hideOver(el.endPanel); hideOver(el.end);
      stage.classList.remove('dim'); stage.classList.remove('idle');
      recompute();
      const idx = opts.idx || 0, off = opts.off || 0;
      if (opts.skipOpening || idx > 0 || off > 0) { state = 'playing'; startClip(idx, off, true); wake(); return; }
      state = 'opening'; showOver(el.open);
      { const f0 = nextAvail(0); if (f0 >= 0) prep(slots[active], f0); }     // preload the first playable clip behind the title card
      const proceed = skipOpening = function(){ if (state !== 'opening') return; clearTimeout(openingTimer); hideOver(el.open); state = 'playing'; setTimeout(function(){ if (!destroyed && state === 'playing') startClip(0, 0, true); }, 500); wake(); };
      openingTimer = setTimeout(proceed, ((ep.opening && Number(ep.opening.seconds)) || cfg.openingSeconds) * 1000);   // an opening theme may ask for a little longer
      el.open.onclick = proceed;
    }
    // Arc finale: a dedicated completion screen (ending.screen) in place of the tagline card. It is shown only when every clip of the episode is available,
    // so a half-uploaded finale never announces that the arc is complete.
    function arcScreenHtml(sc){
      const compass = '<svg class="sr-compass" viewBox="0 0 120 120" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.2"><circle cx="60" cy="60" r="52"/><circle cx="60" cy="60" r="44" stroke-width=".6"/><circle cx="60" cy="60" r="8"/></g><g fill="currentColor"><path d="M60 6 L66 54 L60 60 L54 54Z"/><path d="M60 114 L54 66 L60 60 L66 66Z" opacity=".7"/><path d="M6 60 L54 54 L60 60 L54 66Z" opacity=".7"/><path d="M114 60 L66 66 L60 60 L66 54Z" opacity=".7"/></g><g fill="none" stroke="currentColor" stroke-width=".8"><path d="M60 60 L90 30 M60 60 L90 90 M60 60 L30 90 M60 60 L30 30" opacity=".6"/></g></svg>';
      const div = '<div class="sr-div"><i></i><b></b><i></i></div>';
      const stanzas = (sc.stanzas || []).map(function(st){ return '<p class="st">' + st.map(esc).join('<br>') + '</p>'; }).join('');
      const tail = (sc.epLine ? '<div class="ep">' + esc(sc.epLine) + '</div>' : '') + (sc.tbc ? '<div class="tbc">' + esc(sc.tbc) + '</div>' : '') +
        (sc.next ? '<div class="nx">' + (sc.nextLabel ? '<small>' + esc(sc.nextLabel) + '</small>' : '') + esc(sc.next) + (sc.nextSub ? sc.nextSub.map(function(l){ return '<span class="ns">' + esc(l) + '</span>'; }).join('') : '') + (sc.nextQuote ? '<em class="nq">' + esc(sc.nextQuote) + '</em>' : '') + '</div>' : '');
      const closing = (sc.closing || []).length ? '<p class="cl">' + sc.closing.map(esc).join('<br>') + '</p>' : '';
      return '<div class="sr-arc">' + compass + (sc.kicker ? '<div class="kk">' + esc(sc.kicker) + '</div>' : '') + (sc.title ? '<h2 class="tt">' + esc(sc.title) + '</h2>' : '') +
        (sc.subtitle ? '<div class="sb">' + esc(sc.subtitle) + '</div>' : '') + (sc.title || sc.subtitle || sc.kicker ? div : '') + stanzas + (sc.emphasis ? '<p class="em">' + sc.emphasis.map(esc).join('<br>') + '</p>' : '') + div + closing + tail + '<div class="row" id="srArcRow"></div></div>';
    }
    function finish(){
      state = 'ended'; playing = false; virtual = null; setPlayUi(); stage.classList.remove('buffering');
      const sc = ep.ending && ep.ending.screen ? ep.ending.screen : null;
      // An episode counts as watched only when every clip is really there: playing the clips that exist does not complete an episode that has gaps.
      allClipsReal(function(ok){
        if (destroyed) return;
        if (ok) saveProgress(ep.number, { t: total, clip: n - 1, off: 0, done: true, rev: ep.revision || 1, ts: Date.now() });
        else saveProgress(ep.number, null);
        drawList();
        if (state !== 'ended') return;
        if (sc && ok) arcEnding(sc); else standardEnding(ok);
      });
    }
    // true only when every clip's file is really there (a clip that never played, or was skipped by a seek, is checked with a one-byte request)
    function allClipsReal(cb){
      let pending = 0, ok = true;
      clips.forEach(function(c){
        if (c.bonus) return;                                           // optional epilogue footage never decides whether the episode is complete
        if (isMissing(c)) { ok = false; return; }
        if (probed[clipDurKey(c)]) return;
        pending++;
        fetch(clipUrl(c), { headers: { Range: 'bytes=0-0' } }).then(function(r){ if (!r.ok) ok = false; }).catch(function(){ ok = false; }).then(function(){ if (--pending === 0) cb(ok); });
      });
      if (!pending) cb(ok);
    }
    function arcEnding(sc){
      {
        const nextEp0 = (registry.episodes || []).filter(function(e){ return e.number > ep.number && ((e.clips && e.clips.length) || e.file); }).sort(function(a, b){ return a.number - b.number; })[0];
        setTimeout(function(){
          if (destroyed || state !== 'ended') return;
          stage.classList.add('dim');
          setTimeout(function(){
            if (destroyed || state !== 'ended') return;
            stage.classList.add('arcdone'); stage.classList.remove('idle');
            el.endPanel.className = 'sr-over sr-endpanel sr-arcpanel';
            el.endPanel.innerHTML = arcScreenHtml(sc);
            el.endPanel.querySelector('#srArcRow').innerHTML = (nextEp0 ? '<a class="sr-btn" href="#/ep/' + nextEp0.number + '">▶ Next episode</a>' : '') +
              '<button class="sr-btn ghost" id="srReplay" type="button">↻ Replay Episode ' + pad3(ep.number) + '</button><a class="sr-btn ghost" href="#">☰ All episodes</a>';
            showOver(el.endPanel); el.endPanel.scrollTop = 0;
            el.endPanel.querySelector('#srReplay').onclick = function(){ saveProgress(ep.number, null); stage.classList.remove('arcdone'); stage.classList.remove('dim'); el.endPanel.className = 'sr-over sr-endpanel'; hideOver(el.endPanel); virtual = null; slots.forEach(function(s){ s.idx = -1; s.v.classList.remove('on'); }); beginPlayback({}); };
          }, 1300);
        }, 2000);
      }
    }
    function standardEnding(complete){
      const art = ep.ending && ep.ending.art;
      if (art) { el.end.style.backgroundImage = 'url(' + art + ')'; el.end.style.backgroundSize = 'cover'; }
      showOver(el.end);                                                // the tagline over the held final frame
      setTimeout(function(){
        if (destroyed || state !== 'ended') return;
        stage.classList.add('dim');                                    // fade out
        setTimeout(function(){
          if (destroyed || state !== 'ended') return;
          hideOver(el.end);
          const nextEp = (registry.episodes || []).filter(function(e){ return e.number > ep.number && ((e.clips && e.clips.length) || e.file); }).sort(function(a, b){ return a.number - b.number; })[0];
          el.endPanel.innerHTML = (ep.ending && ep.ending.heading ? '<div class="sr-arcdone">' + esc(ep.ending.heading) + '</div>' : '') + '<h2>Episode ' + pad3(ep.number) + ' · ' + esc(ep.title) + '</h2>' + (complete === false ? '<p style="opacity:.8;margin:0 0 10px;">Some clips are not available yet, so this episode is not complete.</p>' : '') + '<div class="row">' +
            (nextEp ? '<a class="sr-btn" href="#/ep/' + nextEp.number + '">▶ Next episode</a>' : '') +
            '<button class="sr-btn ghost" id="srReplay" type="button">↻ Replay</button><a class="sr-btn ghost" href="#">☰ All episodes</a></div>';
          showOver(el.endPanel);
          el.endPanel.querySelector('#srReplay').onclick = function(){ saveProgress(ep.number, null); stage.classList.remove('dim'); virtual = null; slots.forEach(function(s){ s.idx = -1; s.v.classList.remove('on'); }); beginPlayback({}); };
        }, 1300);
      }, cfg.endingHoldSeconds * 1000);
    }

    // controls
    el.pp.onclick = function(e){ e.stopPropagation(); togglePlay(); };
    el.playOver.querySelector('button').onclick = function(e){ e.stopPropagation(); togglePlay(); };
    $('srPrev').onclick = function(e){ e.stopPropagation(); if (state === 'playing' || state === 'paused') prev(); };
    $('srNext').onclick = function(e){ e.stopPropagation(); if (state === 'playing' || state === 'paused') next(); };
    el.seek.addEventListener('input', function(){ dragging = true; const t = el.seek.value / 1000 * total; el.time.textContent = fmt(t) + ' / ' + fmt(total); el.seek.style.setProperty('--p', el.seek.value / 10 + '%'); });
    el.seek.addEventListener('change', function(){ dragging = false; if (state === 'idle') { const l = locate(el.seek.value / 1000 * total); beginPlayback({ idx: l.idx, off: l.off, skipOpening: true }); } else if (state === 'playing' || state === 'paused') seekTo(el.seek.value / 1000 * total); });
    function applyVol(){ const vol = Number(el.vol.value) / 100; slots.forEach(function(s){ s.v.volume = vol; s.v.muted = vol === 0 || muted; }); el.mute.textContent = (muted || vol === 0) ? '🔇' : '🔊'; lsSet(LS.vol, { v: vol, m: muted }); }
    const sv = lsGet(LS.vol, { v: 1, m: false }); let muted = !!sv.m; el.vol.value = Math.round((sv.v == null ? 1 : sv.v) * 100); applyVol();
    el.vol.oninput = function(){ muted = false; applyVol(); };
    el.mute.onclick = function(e){ e.stopPropagation(); muted = !muted; applyVol(); };
    function fsOn(){ return document.fullscreenElement === stage || document.webkitFullscreenElement === stage || stage.classList.contains('pseudo-fs'); }
    function toggleFs(){
      if (!fsOn()) {
        const rq = stage.requestFullscreen || stage.webkitRequestFullscreen;
        if (rq) { Promise.resolve(rq.call(stage)).then(function(){ try { if (screen.orientation && screen.orientation.lock) screen.orientation.lock('landscape').catch(function(){}); } catch (e) {} }).catch(function(){ stage.classList.add('pseudo-fs'); }); }
        else stage.classList.add('pseudo-fs');
      } else {
        if (document.fullscreenElement || document.webkitFullscreenElement) (document.exitFullscreen || document.webkitExitFullscreen).call(document);
        stage.classList.remove('pseudo-fs'); try { if (screen.orientation && screen.orientation.unlock) screen.orientation.unlock(); } catch (e) {}
      }
    }
    el.fs.onclick = function(e){ e.stopPropagation(); toggleFs(); };
    stage.addEventListener('dblclick', function(e){ if (!e.target.closest('.sr-ctl')) toggleFs(); });
    stage.addEventListener('click', function(e){ if (e.target.closest('.sr-ctl') || e.target.closest('.sr-over.on a, .sr-over.on button')) return; if (state === 'playing' || state === 'paused') togglePlay(); });
    function poke(){ stage.classList.remove('idle'); clearTimeout(idleTimer); idleTimer = setTimeout(function(){ if (playing) stage.classList.add('idle'); }, 3200); }
    ['mousemove', 'touchstart', 'keydown', 'click'].forEach(function(ev){ stage.addEventListener(ev, poke, { passive: true }); });
    stage.addEventListener('keydown', function(e){
      if (e.key === ' ' || e.key === 'k') { e.preventDefault(); togglePlay(); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); if (e.shiftKey) { if (state === 'playing' || state === 'paused') next(); } else seekTo(globalTime() + 5); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); if (e.shiftKey) prev(); else seekTo(globalTime() - 5); }
      else if (e.key === 'f') toggleFs(); else if (e.key === 'm') { muted = !muted; applyVol(); }
    });
    let lock = null;
    function wake(){ try { if (playing && navigator.wakeLock && !lock) navigator.wakeLock.request('screen').then(function(l){ lock = l; l.addEventListener('release', function(){ lock = null; }); }).catch(function(){}); } catch (e) {} }

    // public
    this.showPoster = function(){
      recompute(); drawList(); updateName();
      const p = progressOf(ep.number, ep.revision);
      el.time.textContent = '0:00 / ' + fmt(total);
      const poster = ep.thumbnail; if (poster) stage.style.background = '#000 url(' + poster + ') center/cover no-repeat';
      if (!n) { stage.classList.add('empty'); showNoFiles(); el.ticks.innerHTML = ''; return; }
      // Find clips whose file is not uploaded yet (404) right away, so the clip list, timeline and runtime reflect what can really play.
      // A one-byte range request is aborted as soon as the headers arrive; any other result leaves the clip alone.
      clips.forEach(function(c){
        if (isMissing(c) || probed[clipDurKey(c)]) return;
        const ac = typeof AbortController !== 'undefined' ? new AbortController() : null;
        fetch(clipUrl(c), { headers: { Range: 'bytes=0-0' }, signal: ac ? ac.signal : undefined }).then(function(r){
          if (ac) ac.abort();
          if (!destroyed && (r.status === 404 || r.status === 410)) { c._failed = true; recompute(); drawList(); el.time.textContent = '0:00 / ' + fmt(total); }
        }).catch(function(){});
      });           // a placeholder episode (no clips yet): "In production. Coming soon."
      showOver(el.playOver);
      el.playOver.querySelector('button').onclick = function(e){
        e.stopPropagation();
        const saved = progressOf(ep.number, ep.revision);
        if (saved && !saved.done && saved.t > 5) {
          el.resume.innerHTML = '<h2 style="margin:0;color:var(--gold2)">Resume?</h2><p style="margin:0">You stopped at ' + fmt(saved.t) + ' (clip ' + (saved.clip + 1) + ' of ' + n + ').</p><div class="row"><button class="sr-btn" id="srRes" type="button">▶ Resume</button><button class="sr-btn ghost" id="srFresh" type="button">Start over</button></div>';
          showOver(el.resume); hideOver(el.playOver);
          el.resume.querySelector('#srRes').onclick = function(ev){ ev.stopPropagation(); beginPlayback({ idx: Math.min(n - 1, saved.clip || 0), off: Math.max(0, (saved.off || 0) - cfg.resumeRewindSeconds), skipOpening: true }); };
          el.resume.querySelector('#srFresh').onclick = function(ev){ ev.stopPropagation(); saveProgress(ep.number, null); beginPlayback({}); };
        } else beginPlayback({});
      };
      void p;
    };
    this.destroy = function(){
      destroyed = true; audioSignal(false); clearInterval(heartbeat); window.removeEventListener('pagehide', onHide); document.removeEventListener('visibilitychange', onVis); clearTimeout(idleTimer); clearTimeout(openingTimer); card = null; save(true);
      slots.forEach(function(s){ try { s.v.pause(); s.v.removeAttribute('src'); s.v.load(); } catch (e) {} });
      if (document.fullscreenElement) { try { document.exitFullscreen(); } catch (e) {} }
      try { if (lock) lock.release(); } catch (e) {}
    };
    this._debug = function(){ return { state: state, cur: cur, active: active, playing: playing, total: total, offsets: offsets, slots: slots.map(function(s){ return { idx: s.idx, ready: s.ready, on: s.v.classList.contains('on'), t: s.v.currentTime }; }) }; };
    this._seek = seekTo; this._next = next; this._prev = prev; this._toggle = togglePlay;
  }

  // ---------- routing and start ----------
  function route(){
    const m = /^#\/ep\/(\d+)/.exec(location.hash);
    if (m) renderEpisode(Number(m[1])); else renderList();
  }
  async function start(){
    try { registry = await loadJson(config.registryUrl, /^https?:/i.test(config.registryUrl)); }
    catch (e) { app.innerHTML = '<p class="sr-err">Could not load the episode registry. ' + esc(e.message) + '</p>'; return; }
    try { const oh = config.progressGate && config.progressGate.ownerKeyHash; const k = lsGet(LS.key, ''); gateOwner = !!(oh && k && (await sha256(k)) === String(oh).toLowerCase()); } catch (e) { gateOwner = false; }
    route();
  }
  window.addEventListener('hashchange', function(){ if (registry) route(); });
  window.__series = { get player(){ return player; } };
  (async function init(){
    try { config = await loadJson('series/config.json', false); }
    catch (e) { app.innerHTML = '<p class="sr-err">Could not load series/config.json. ' + esc(e.message) + '</p>'; return; }
    if (await authorised()) start(); else renderGate('');
  })();
})();
