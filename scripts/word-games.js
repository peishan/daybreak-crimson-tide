(function(){
  // -------------------------------------------------------------------
  // WORD GAMES: small word games on one screen, in the Tavern (a "Word Games" panel) and, for Scrabble Duo, in Game Night at Fair Tide.
  //   🔤 Word Zap        a rack of seven letters, sixty seconds: make as many words as you can; a word that uses all seven is worth a bonus
  //   ❓ Word Guess      find the hidden five-letter word in six tries (green: right place, gold: in the word, grey: not in it)
  //   🔀 Anagrams        five sea-and-trade words with their letters mixed up; unscramble four to win
  //   🧩 Scrabble Duo    a two-player game on a full 15 x 15 board against a partner (scripts/scrabble-duo.js)
  // The word list is a file (assets/words/words.txt, about 270,000 words of 2 to 15 letters) fetched the first time a game is opened and kept by the
  // service worker, so it costs nothing until then. Curated lists below choose the answers and racks: common words only.
  // Rewards: a win pays a little gold, five paid wins a day (game.wordGames: { day, paid, plays, wins, best, duo }). Everything else is just play.
  // Tune: PAID_PER_DAY, the lists, GOLD below.
  // -------------------------------------------------------------------
  const PAID_PER_DAY = 5;
  const ANSWERS5 = 'about above abuse actor acute admit adopt adult after again agent agree ahead alarm album alert alike alive allow alone along alter among anger angle angry ankle apart apple apply arena argue arise armor array arrow aside asset avoid awake award aware badly baker bases basic basin basis beach beard beast begin being below bench berry birth black blade blame blank blast blaze bleed blend bless blind block blood bloom board boast boost booth bound brain brake brand brave bread break breed brick bride brief bring broad broke brown brush build built bunch burst buyer cabin cable candy carry carve catch cause chain chair chalk charm chart chase cheap check cheek cheer chess chest chief child chill choir chord chose chunk civic claim class clean clear clerk click cliff climb clock close cloth cloud coach coast coral count court cover crack craft crane crash crawl crazy cream crime crisp cross crowd crown crush curve cycle daily dairy dance death debut delay depth devil diary dirty doubt dozen draft drain drama drank drawn dream dress dried drift drill drink drive drown eager early earth eight elbow elder elect elite empty enemy enjoy enter entry equal error essay event every exact exist extra faint fairy faith false fancy fatal feast fence fever fiber field fifth fifty fight final first flame flash fleet flesh float flood floor flour fluid flute focus force forge forth forty forum frame frank fresh front frost fruit fully funny gamma ghost giant given glass globe glory glove grace grade grain grand grant grape graph grasp grass grave great green greet grief grill grind groan gross group grove guard guess guest guide habit happy harsh haste haunt heart heavy hello hence honey honor horse hotel house human humor hurry ideal image imply index inner input issue ivory jelly jewel joint judge juice knife knock known label labor large laser later laugh layer learn lease least leave legal lemon level light limit linen liver lobby local lodge logic loose lover lower loyal lucky lunch magic major maker march marsh match maybe mayor meant medal media melon mercy merge merit metal meter might minor minus mixed model money month moral motor mount mouse mouth movie music naked naval nerve never newly night noble noise north novel nurse ocean offer often olive onion opera orbit order organ other ought outer owner paint panel paper party pasta patch pause peace pearl phase phone photo piano piece pilot pitch pizza place plain plane plant plate plaza point polar porch pound power press price pride prime print prior prize proof proud prove pulse punch pupil queen query quest quick quiet quite quote radar radio raise rally ranch range rapid ratio reach react ready realm rebel refer relax reply rider ridge rifle right rigid rival river roast robin robot rocky rough round route royal rural sadly saint salad sandy sauce scale scare scene scent scope score scout screw sense serve seven shade shake shall shape share shark sharp sheep sheer sheet shelf shell shift shine shiny shirt shock shoot shore short shown sight silly since sixth sixty skill skirt sleep slice slide slope small smart smell smile smoke snake solid solve sorry sound south space spare spark speak speed spell spend spice spike spine split spoke spoon sport spray squad stack staff stage stain stair stake stamp stand stare start state steak steal steam steel steep steer stern stick stiff still stock stone stood store storm story stove strap straw strip stuck study stuff style sugar suite sunny super sweat sweet swept swift swing sword table taste teach tease teeth tempo thank theme thick thief thing think third thorn those three threw throw thumb tidal tiger tight timer tired title toast today token tooth topic total touch tough towel tower trace track trade trail train trait treat trend trial tribe trick tried troop truck truly trunk trust truth twice twist ultra uncle under union unity until upper upset urban usage usual valid value valve vapor vault verse video vigor villa vinyl viral visit vital vivid vocal voice voter wagon waste watch water weary weave wedge weigh weird whale wheat wheel where which while white whole whose widen widow width windy witch woman world worry worse worst worth would wound woven wrist write wrong wrote yacht yield young youth zebra'.split(' ');
  const RACKS7 = 'ability absence academy account achieve address advance adviser against airport alcohol already ancient another anxiety anybody applied arrange arrival article attempt attract auction average balance banking battery bedroom believe benefit between billion biology blanket brother builder cabinet capital captain caption capture careful carrier central century certain chamber channel chapter charity charter chicken citizen climate closely cluster coastal collect college combine comfort command comment company compare compete complex concept concern conduct confirm connect consist contact contain content contest context control convert cookies correct council counter country courage covered creator crystal culture current custody dancing dealing decline default defence deliver density deposit desktop despite destroy develop devoted diamond digital discuss display distant disturb divided doctors dolphin drawing driving dropped dynamic eastern economy edition elderly element emotion emperor enemies engaged enhance enquiry entered episode essence evening evident exactly examine example excited exclude exhibit expense explain explore express extreme factory failure fashion feature finance finding fishing fitness flowers focused foreign forever formula fortune forward founded freedom friends gallery garbage general genuine getting glacial gravity greatly grocery growing habitat halfway handled harbour healthy hearing heavily helpful herself highway himself history holiday horizon hostile hundred husband illness imagine improve include initial inquiry insight inspire install instant instead intense involve islands journey justice kingdom kitchen knowing landing lantern largely lasting leading leather lecture letters liberty library license lighter limited lingers machine manager mandate mansion marking massive mastery meaning measure medical meeting mention message million mineral minimum minutes mirrors missing mission mixture monitor monthly morning musical mystery natural nearest neither network nothing noticed nuclear nursery observe obvious officer ongoing opening operate opinion optical organic outcome outside overall pacific package painted parking partner passage passing patient pattern payment penalty pending perfect perhaps phrases picking picture pioneer planets planned playing pleased popular portion poverty precise predict premium prepare present prevent primary printer privacy private problem proceed process produce product profile program project promise promote protect provide publish purpose pursuit quality quarter quickly quietly radical railway rainbow reading reality receive reduced reflect regular related release remains removal removed replace request require reserve resolve respect restore retired rewards rolling routine running sailing sailors satisfy savings scatter science scratch screens seafood seasons seating secrets section seeking selling senator serious servant service session setting seventh several shadows shelter shining shipped shortly showing silence similar singing sisters sixteen skilled sliding smaller smiling society soldier solving somehow someone sources speaker special species spirits sponsor spreads squares staying storage stories strange stretch strikes strings student studied subject succeed success suggest summary support suppose surface surgery surplus survive suspect sustain symbols systems tablets talking teacher teenage tension testing theatre therapy thereby thought threats through thunder tonight totally touched trading traffic trained trainer transit trouble trusted tunnels turning typical uncover undergo uniform unknown unusual upgrade upwards usually variety various vehicle venture version victory viewing village visible visitor volcano voyages waiting walking wanting warning warrior watched weather website wedding weekend welcome welfare western whether whisper winning wishing without witness wizards working worried writing written'.split(' ');
  const THEME = 'admiral ale anchor anchorage bait banner barrel beacon bounty bow breeze cabin cannon captain cargo chart clipper coffee compass coral crew current dagger deck dinghy dock ember ensign explorer feast flag fog frigate galleon galley ghost harbour harpoon hearth helm hook horizon hull island jetty keel knot kraken lagoon lantern lighthouse longboat map market mast mead merchant mermaid monsoon mooring navigator net oar paddle pearl pier pirate plank port quay reef rice rope rudder rum sail sailor schooner serpent sextant shield shore silk siren skipper sloop spice starboard stern storm stowaway sword tavern tea telescope tide timber treasure trident typhoon voyage voyager wave wine wreck'.split(' ');
  const VAL = { a:1, b:3, c:3, d:2, e:1, f:4, g:2, h:4, i:1, j:8, k:5, l:1, m:3, n:1, o:1, p:3, q:10, r:1, s:1, t:1, u:1, v:4, w:4, x:8, y:4, z:10 };

  function esc(s){ return String(s).replace(/[&<>"']/g, function(c){ return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function today(){ const d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); }
  function lvl(){ try { return typeof level === 'function' ? level() : 1; } catch (e) { return 1; } }
  function pick(a){ return a[Math.floor(Math.random() * a.length)]; }
  function shuffle(a){ a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function wg(){
    const g = game.wordGames = game.wordGames || {};
    if (g.day !== today()) { g.day = today(); g.paid = 0; g.plays = 0; g.wins = 0; }
    g.best = g.best || {};
    return g;
  }

  // ---- the word list ----
  const D = { set: null, list: null, loading: null, keys: null, memo: new Map() };
  function loadDict(){
    if (D.set) return Promise.resolve(D.set);
    if (D.loading) return D.loading;
    D.loading = fetch('assets/words/words.txt').then(function(r){ if (!r.ok) throw new Error('word list ' + r.status); return r.text(); }).then(function(t){
      const a = t.split('\n').filter(function(x){ return x.length > 1; });
      D.list = a; D.set = new Set(a); return D.set;
    }).catch(function(e){ D.loading = null; throw e; });
    return D.loading;
  }
  function isWord(w){ return !!(D.set && D.set.has(String(w).toLowerCase())); }
  // is there any word that starts with p? (binary search in the sorted list, remembered)
  function hasPrefix(p){
    if (D.memo.has(p)) return D.memo.get(p);
    const a = D.list; let lo = 0, hi = a.length;
    while (lo < hi) { const m = (lo + hi) >> 1; if (a[m] < p) lo = m + 1; else hi = m; }
    const r = lo < a.length && a[lo].lastIndexOf(p, 0) === 0;
    if (D.memo.size > 400000) D.memo.clear();
    D.memo.set(p, r); return r;
  }
  function sortKey(w){ return w.split('').sort().join(''); }
  // words of 2 to 8 letters by their sorted letters, for Word Zap and Anagrams
  function keys(){
    if (D.keys) return D.keys;
    const m = new Map(), a = D.list;
    for (let i = 0; i < a.length; i++) { const w = a[i]; if (w.length > 8) continue; const k = sortKey(w); const e = m.get(k); if (e) e.push(w); else m.set(k, [w]); }
    D.keys = m; return m;
  }
  function wordPoints(w){ let s = 0; for (let i = 0; i < w.length; i++) s += VAL[w[i]] || 0; return s; }

  // ---- the full-screen panel every game uses ----
  let cleanup = null;
  function closeOverlay(){
    if (cleanup) { try { cleanup(); } catch (e) {} cleanup = null; }
    const el = document.getElementById('ctWgOverlay'); if (el) el.remove();
    document.body.style.overflow = '';
  }
  function openOverlay(title, onClose){
    closeOverlay();
    const el = document.createElement('div'); el.id = 'ctWgOverlay'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', title);
    el.style.cssText = 'position:fixed;inset:0;z-index:10050;background:#050d13;overflow:auto;-webkit-overflow-scrolling:touch;';
    el.innerHTML = '<div style="max-width:760px;margin:0 auto;padding:12px 12px 40px;box-sizing:border-box;">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:10px;"><h2 style="margin:0;font-size:1.15rem;color:var(--gold,#e8c547);font-family:Cinzel,serif;">' + esc(title) + '</h2>' +
      '<button class="btn btn-small" id="ctWgClose" aria-label="Close">✕ Close</button></div><div id="ctWgBody"></div></div>';
    document.body.appendChild(el); document.body.style.overflow = 'hidden';
    el.querySelector('#ctWgClose').onclick = function(){ closeOverlay(); if (onClose) onClose(); };
    cleanup = null;
    return el.querySelector('#ctWgBody');
  }
  function body(){ return document.getElementById('ctWgBody'); }
  function onKeys(fn){
    const h = function(e){ if (e.ctrlKey || e.metaKey || e.altKey) return; if (/^(INPUT|TEXTAREA|SELECT)$/.test((document.activeElement || {}).tagName || '')) return; fn(e); };
    document.addEventListener('keydown', h);
    const prev = cleanup; cleanup = function(){ document.removeEventListener('keydown', h); if (prev) prev(); };
  }
  function addCleanup(fn){ const prev = cleanup; cleanup = function(){ try { fn(); } catch (e) {} if (prev) prev(); }; }
  function withDict(render){
    const b = body(); b.innerHTML = '<p style="opacity:.85;">Loading the word list…</p>';
    loadDict().then(function(){ if (document.getElementById('ctWgOverlay')) render(); }).catch(function(){
      const bb = body(); if (bb) bb.innerHTML = '<p>Could not load the word list. Check your connection and try again.</p><button class="btn btn-small" onclick="ctWordGames.retry()">Try again</button>';
    });
  }
  let lastLaunch = null;

  // ---- rewards ----
  function payout(kind, won, mult){
    const g = wg(); g.plays += 1; let msg = '';
    if (won) {
      g.wins += 1;
      if (g.paid < PAID_PER_DAY) {
        g.paid += 1;
        const gold = Math.round((30 + Math.min(lvl(), 60) * 1.5) * (mult || 1));
        game.gold = (game.gold || 0) + gold; msg = ' +' + gold + 'g';
      } else msg = ' (today’s paid wins are used up)';
    }
    try { if (typeof window.dailyBump === 'function') window.dailyBump('play', 1); } catch (e) {}
    try { if (typeof updateUI === 'function') updateUI(); if (typeof saveGameQuiet === 'function') saveGameQuiet(); } catch (e) {}
    refreshPanels();
    return msg;
  }
  function best(kind, n){ const g = wg(); if (!(g.best[kind] >= n)) { g.best[kind] = n; return true; } return false; }
  function left(){ const g = wg(); return Math.max(0, PAID_PER_DAY - g.paid); }

  // ---- 🔤 Word Zap ----
  let Z = null;
  function zapKey(letters){ return letters.slice().sort().join(''); }
  function zapSolve(letters){
    const m = keys(), found = new Map(), n = letters.length;
    for (let mask = 1; mask < (1 << n); mask++) {
      const sub = []; for (let i = 0; i < n; i++) if (mask & (1 << i)) sub.push(letters[i]);
      if (sub.length < 2) continue;
      const ws = m.get(zapKey(sub)); if (ws) ws.forEach(function(w){ found.set(w, true); });
    }
    return Array.from(found.keys());
  }
  function zapScore(w){ return wordPoints(w) + (w.length >= 5 ? (w.length - 4) * 3 : 0) + (w.length >= 7 ? 25 : 0); }
  function zapStart(){
    const m = keys(); let word = pick(RACKS7), all;
    // a rack from a common seven-letter word, so there is always a word that uses every letter
    all = zapSolve(word.split(''));
    const total = all.reduce(function(s, w){ return s + zapScore(w); }, 0);
    Z = { word: word, letters: shuffle(word.split('')), cur: [], found: [], score: 0, time: 60, all: all, total: total, target: Math.max(35, Math.min(150, Math.round(total * 0.25))), done: false, msg: '' };
    zapDraw(); zapTimer();
  }
  function zapTimer(){
    const t = setInterval(function(){
      if (!Z || Z.done || !document.getElementById('ctWgOverlay')) { clearInterval(t); return; }
      Z.time -= 1; const el = document.getElementById('zapTime'); if (el) el.textContent = Z.time + 's';
      const bar = document.getElementById('zapBar'); if (bar) bar.style.width = Math.max(0, Z.time / 60 * 100) + '%';
      if (Z.time <= 0) { clearInterval(t); zapEnd(); }
    }, 1000);
    addCleanup(function(){ clearInterval(t); });
  }
  function zapDraw(){
    const b = body(); if (!b || !Z) return;
    const usedIdx = Z.cur;
    const tiles = Z.letters.map(function(ch, i){
      const used = usedIdx.indexOf(i) >= 0;
      return '<button class="btn" style="width:46px;height:52px;font-size:1.4rem;font-weight:700;text-transform:uppercase;opacity:' + (used ? .3 : 1) + ';" ' + (used || Z.done ? 'disabled' : '') + ' onclick="ctWordGames.zapTap(' + i + ')">' + ch + '<sub style="font-size:.55rem;">' + VAL[ch] + '</sub></button>';
    }).join(' ');
    b.innerHTML = '<div style="display:flex;justify-content:space-between;font-size:.9rem;"><span>Score <b>' + Z.score + '</b> · aim for <b>' + Z.target + '</b></span><span id="zapTime">' + Z.time + 's</span></div>' +
      '<div style="height:6px;background:rgba(0,0,0,.4);border-radius:4px;margin:6px 0;"><div id="zapBar" style="height:100%;width:' + Math.max(0, Z.time / 60 * 100) + '%;background:var(--gold,#e8c547);border-radius:4px;"></div></div>' +
      '<div style="text-align:center;font-size:1.8rem;letter-spacing:.2em;min-height:2.4rem;text-transform:uppercase;margin:8px 0;">' + (Z.cur.map(function(i){ return Z.letters[i]; }).join('') || '<span style="opacity:.4;">· · ·</span>') + '</div>' +
      '<div style="display:flex;gap:6px;justify-content:center;flex-wrap:wrap;margin:8px 0;">' + tiles + '</div>' +
      '<div style="display:flex;gap:6px;justify-content:center;flex-wrap:wrap;"><button class="btn btn-success" ' + (Z.done ? 'disabled' : '') + ' onclick="ctWordGames.zapGo()">⚡ Zap</button><button class="btn btn-small" onclick="ctWordGames.zapBack()">⌫</button><button class="btn btn-small" onclick="ctWordGames.zapClear()">Clear</button><button class="btn btn-small" onclick="ctWordGames.zapShuffle()">🔀 Shuffle</button></div>' +
      '<div style="text-align:center;font-size:.85rem;min-height:1.3rem;margin-top:6px;">' + esc(Z.msg) + '</div>' +
      '<div style="margin-top:8px;font-size:.85rem;">' + (Z.found.length ? Z.found.map(function(w){ return '<span style="display:inline-block;margin:2px 4px;padding:2px 8px;border:1px solid rgba(232,197,71,.4);border-radius:12px;text-transform:uppercase;">' + w + ' ' + zapScore(w) + '</span>'; }).join('') : '<span style="opacity:.6;">Type or tap letters, then Zap (Enter). Longer words score more.</span>') + '</div>';
  }
  function zapEnd(){
    Z.done = true;
    const won = Z.score >= Z.target, g = payout('zap', won, 1), nb = best('zap', Z.score);
    const missed = Z.all.filter(function(w){ return Z.found.indexOf(w) < 0; }).sort(function(a, b){ return zapScore(b) - zapScore(a); }).slice(0, 8);
    zapDraw();
    const b = body();
    b.insertAdjacentHTML('beforeend', '<div class="panel" style="margin-top:12px;"><div class="panel-title">' + (won ? '🏆 Zapped!' : 'Time') + '</div>' +
      '<p>You scored <b>' + Z.score + '</b> (aim ' + Z.target + ')' + (won ? '.' + esc(g) : '. Close, try another rack.') + (nb && Z.score ? ' New best!' : '') + '</p>' +
      '<p style="font-size:.82rem;opacity:.85;">The seven letters spelled <b style="text-transform:uppercase;">' + Z.word + '</b>. Others: ' + missed.map(function(w){ return '<span style="text-transform:uppercase;">' + w + '</span>'; }).join(', ') + '.</p>' +
      '<button class="btn btn-success" onclick="ctWordGames.open(\'zap\')">Another rack</button></div>');
  }
  function zapSubmit(){
    if (!Z || Z.done) return;
    const w = Z.cur.map(function(i){ return Z.letters[i]; }).join('');
    if (w.length < 2) { Z.msg = 'Make a word of two or more letters.'; zapDraw(); return; }
    if (Z.found.indexOf(w) >= 0) Z.msg = 'Already found ' + w.toUpperCase() + '.';
    else if (!isWord(w)) Z.msg = w.toUpperCase() + ' is not in the word list.';
    else { const s = zapScore(w); Z.found.push(w); Z.score += s; Z.msg = w.toUpperCase() + ' +' + s + (w.length === 7 ? ' — all seven letters!' : ''); }
    Z.cur = []; zapDraw();
  }
  function zapKeyFn(e){
    if (!Z || Z.done) return;
    if (e.key === 'Enter') { e.preventDefault(); zapSubmit(); return; }
    if (e.key === 'Backspace') { e.preventDefault(); Z.cur.pop(); zapDraw(); return; }
    if (e.key === 'Escape') { Z.cur = []; zapDraw(); return; }
    if (/^[a-zA-Z]$/.test(e.key)) {
      const ch = e.key.toLowerCase();
      for (let i = 0; i < Z.letters.length; i++) if (Z.letters[i] === ch && Z.cur.indexOf(i) < 0) { Z.cur.push(i); zapDraw(); return; }
    }
  }

  // ---- ❓ Word Guess ----
  let W = null;
  const ROWS = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'];
  function guessStart(){
    const g = wg(); let ans = pick(ANSWERS5), tries = 0; while (ans === g.lastGuessWord && tries++ < 5) ans = pick(ANSWERS5);
    g.lastGuessWord = ans;
    W = { ans: ans, guesses: [], cur: '', done: false, won: false, msg: '' };
    guessDraw();
  }
  function grade(guess, ans){
    const res = ['x', 'x', 'x', 'x', 'x'], left = {};
    for (let i = 0; i < 5; i++) { if (guess[i] === ans[i]) res[i] = 'g'; else left[ans[i]] = (left[ans[i]] || 0) + 1; }
    for (let i = 0; i < 5; i++) if (res[i] === 'x' && left[guess[i]] > 0) { res[i] = 'y'; left[guess[i]]--; }
    return res;
  }
  const COL = { g: '#3f8f55', y: '#b8932a', x: '#39434c', e: 'rgba(0,0,0,.3)' };
  function guessDraw(){
    const b = body(); if (!b || !W) return;
    const state = {};
    W.guesses.forEach(function(gs){ const r = grade(gs, W.ans); for (let i = 0; i < 5; i++) { const c = gs[i], v = r[i]; if (state[c] === 'g') continue; if (state[c] === 'y' && v === 'x') continue; state[c] = v; } });
    let rows = '';
    for (let r = 0; r < 6; r++) {
      const gs = W.guesses[r], isCur = r === W.guesses.length && !W.done;
      const res = gs ? grade(gs, W.ans) : null;
      rows += '<div style="display:flex;gap:5px;justify-content:center;margin:5px 0;">';
      for (let i = 0; i < 5; i++) {
        const ch = gs ? gs[i] : (isCur ? (W.cur[i] || '') : '');
        rows += '<div style="width:46px;height:46px;display:flex;align-items:center;justify-content:center;font-size:1.5rem;font-weight:700;text-transform:uppercase;border:2px solid ' + (gs ? COL[res[i]] : (ch ? '#c4a35a' : 'rgba(196,163,90,.3)')) + ';background:' + (gs ? COL[res[i]] : COL.e) + ';border-radius:6px;" aria-label="' + (ch || 'empty') + (gs ? ', ' + ({ g: 'right place', y: 'in the word', x: 'not in the word' })[res[i]] : '') + '">' + ch + '</div>';
      }
      rows += '</div>';
    }
    const kb = ROWS.map(function(row, ri){
      let h = '<div style="display:flex;gap:4px;justify-content:center;margin:4px 0;">';
      if (ri === 2) h += '<button class="btn btn-small" style="min-width:52px;" onclick="ctWordGames.guessKey(\'Enter\')">Enter</button>';
      row.split('').forEach(function(c){ h += '<button class="btn btn-small" style="min-width:30px;padding:8px 0;background:' + (state[c] ? COL[state[c]] : '') + ';text-transform:uppercase;" onclick="ctWordGames.guessKey(\'' + c + '\')">' + c + '</button>'; });
      if (ri === 2) h += '<button class="btn btn-small" style="min-width:52px;" onclick="ctWordGames.guessKey(\'Backspace\')">⌫</button>';
      return h + '</div>';
    }).join('');
    b.innerHTML = '<p style="text-align:center;font-size:.85rem;opacity:.85;margin:0 0 6px;">Find the five-letter word in six tries. Green: right place. Gold: in the word, wrong place.</p>' + rows +
      '<div style="text-align:center;min-height:1.3rem;font-size:.85rem;">' + esc(W.msg) + '</div>' + (W.done ? '' : kb);
  }
  function guessKey(k){
    if (!W || W.done) return;
    if (k === 'Enter') {
      if (W.cur.length < 5) { W.msg = 'Five letters, please.'; guessDraw(); return; }
      if (!isWord(W.cur)) { W.msg = W.cur.toUpperCase() + ' is not in the word list.'; guessDraw(); return; }
      W.guesses.push(W.cur); W.msg = '';
      const won = W.cur === W.ans; W.cur = '';
      if (won || W.guesses.length >= 6) { W.done = true; W.won = won; guessEnd(); return; }
      guessDraw(); return;
    }
    if (k === 'Backspace') { W.cur = W.cur.slice(0, -1); W.msg = ''; guessDraw(); return; }
    if (/^[a-z]$/.test(k) && W.cur.length < 5) { W.cur += k; W.msg = ''; guessDraw(); }
  }
  function guessEnd(){
    const g = payout('guess', W.won, 1), nb = W.won && best('guess', 7 - W.guesses.length) ;
    guessDraw();
    body().insertAdjacentHTML('beforeend', '<div class="panel" style="margin-top:12px;"><div class="panel-title">' + (W.won ? '🏆 Found it' : 'Out of tries') + '</div><p>' +
      (W.won ? 'You found <b style="text-transform:uppercase;">' + W.ans + '</b> in ' + W.guesses.length + (W.guesses.length === 1 ? ' try.' : ' tries.') + esc(g) + (nb ? ' Your quickest yet.' : '') : 'The word was <b style="text-transform:uppercase;">' + W.ans + '</b>.') +
      '</p><button class="btn btn-success" onclick="ctWordGames.open(\'guess\')">Another word</button></div>');
  }

  // ---- 🔀 Anagrams ----
  let A = null;
  function scramble(w){ let s, t = 0; do { s = shuffle(w.split('')).join(''); } while (s === w && t++ < 10); return s; }
  function anagramStart(){
    const words = shuffle(THEME.filter(function(w){ return w.length >= 4 && w.length <= 9; })).slice(0, 5);
    A = { words: words, i: 0, solved: 0, time: 45, scr: scramble(words[0]), msg: '', done: false, hinted: false, results: [] };
    anagramDraw(); anagramTimer();
  }
  function anagramTimer(){
    const t = setInterval(function(){
      if (!A || A.done || !document.getElementById('ctWgOverlay')) { clearInterval(t); return; }
      A.time -= 1; const el = document.getElementById('anTime'); if (el) el.textContent = A.time + 's';
      if (A.time <= 0) { A.msg = 'Time. It was ' + A.words[A.i].toUpperCase() + '.'; anagramNext(false); }
    }, 1000);
    addCleanup(function(){ clearInterval(t); });
  }
  function anagramDraw(){
    const b = body(); if (!b || !A) return;
    const w = A.words[A.i];
    b.innerHTML = '<div style="display:flex;justify-content:space-between;font-size:.9rem;"><span>Word <b>' + (A.i + 1) + '</b> of 5 · solved <b>' + A.solved + '</b> (need 4)</span><span id="anTime">' + A.time + 's</span></div>' +
      '<div style="text-align:center;font-size:2rem;letter-spacing:.3em;text-transform:uppercase;margin:16px 0;font-weight:700;">' + A.scr + '</div>' +
      '<div style="text-align:center;font-size:.8rem;opacity:.8;">' + w.length + ' letters' + (A.hinted ? ' · starts with ' + w[0].toUpperCase() : '') + '</div>' +
      '<div style="display:flex;gap:6px;justify-content:center;flex-wrap:wrap;margin:10px 0;"><input id="anIn" autocomplete="off" autocapitalize="none" spellcheck="false" maxlength="12" placeholder="your word" style="padding:10px;border:1px solid var(--sand,#c4a35a);border-radius:7px;background:rgba(0,0,0,.35);color:inherit;font-size:1.1rem;text-transform:uppercase;width:11em;">' +
      '<button class="btn btn-success" onclick="ctWordGames.anagramGo()">Check</button></div>' +
      '<div style="display:flex;gap:6px;justify-content:center;"><button class="btn btn-small" onclick="ctWordGames.anagramHint()">💡 First letter</button><button class="btn btn-small" onclick="ctWordGames.anagramSkip()">Skip</button></div>' +
      '<div style="text-align:center;font-size:.85rem;min-height:1.3rem;margin-top:8px;">' + esc(A.msg) + '</div>';
    const inp = document.getElementById('anIn'); if (inp) { inp.focus(); inp.onkeydown = function(e){ if (e.key === 'Enter') { e.preventDefault(); anagramGo(); } }; }
  }
  function anagramGo(){
    if (!A || A.done) return;
    const inp = document.getElementById('anIn'), v = (inp && inp.value || '').trim().toLowerCase(), w = A.words[A.i];
    if (!v) return;
    if (v.length === w.length && sortKey(v) === sortKey(w) && (v === w || isWord(v))) { A.solved++; A.msg = '✓ ' + v.toUpperCase() + '!'; anagramNext(true); }
    else { A.msg = 'Not quite. Try again.'; anagramDraw(); }
  }
  function anagramNext(ok){
    A.results.push(ok);
    if (A.i >= 4) { A.done = true; anagramEnd(); return; }
    A.i++; A.time = 45; A.scr = scramble(A.words[A.i]); A.hinted = false; anagramDraw();
  }
  function anagramEnd(){
    const won = A.solved >= 4, g = payout('anagram', won, 1), nb = best('anagram', A.solved);
    anagramDraw();
    body().innerHTML = '<div class="panel"><div class="panel-title">' + (won ? '🏆 Unscrambled' : 'Not this time') + '</div><p>You solved <b>' + A.solved + '</b> of 5.' + (won ? esc(g) : ' Four wins it.') + (nb && won ? ' A new best.' : '') + '</p>' +
      '<p style="font-size:.85rem;opacity:.85;">' + A.words.map(function(w, i){ return '<span style="text-transform:uppercase;margin-right:8px;' + (A.results[i] ? 'color:#7bd28f;' : 'opacity:.7;') + '">' + w + '</span>'; }).join('') + '</p>' +
      '<button class="btn btn-success" onclick="ctWordGames.open(\'anagram\')">Play again</button></div>';
  }

  // ---- launcher ----
  function open(kind){
    lastLaunch = kind;
    const titles = { zap: '🔤 Word Zap', guess: '❓ Word Guess', anagram: '🔀 Anagrams' };
    if (kind === 'duo') { openDuo(); return; }
    openOverlay(titles[kind] || 'Word Games', function(){ Z = null; W = null; A = null; });
    withDict(function(){
      if (kind === 'zap') { onKeys(zapKeyFn); zapStart(); }
      else if (kind === 'guess') { onKeys(function(e){ if (!W || W.done) return; if (e.key === 'Enter' || e.key === 'Backspace') { e.preventDefault(); guessKey(e.key); } else if (/^[a-zA-Z]$/.test(e.key)) guessKey(e.key.toLowerCase()); }); guessStart(); }
      else if (kind === 'anagram') anagramStart();
    });
  }
  function openDuo(opts){
    if (typeof window.ctScrabbleDuo !== 'function' && !(window.ctScrabbleDuo && window.ctScrabbleDuo.open)) { if (typeof toast === 'function') toast('Scrabble Duo is not available.'); return; }
    window.ctScrabbleDuo.open(Object.assign({ api: api }, opts || {}));
  }

  // ---- the Tavern panel ----
  function panelHTML(){
    const g = wg(), b = g.best || {};
    const row = function(k, icon, name, text, extra){ return '<article class="quest-item"><strong>' + icon + ' ' + name + '</strong>' + (extra ? ' <span style="font-size:.74rem;opacity:.75;">' + extra + '</span>' : '') + '<br><span style="font-size:.8rem;opacity:.85;">' + text + '</span><br><button class="btn btn-small btn-success" style="margin-top:6px;" onclick="ctWordGames.open(\'' + k + '\')">Play</button></article>'; };
    return '<div class="panel-title">🔤 Word Games</div><p style="font-size:.82rem;opacity:.85;margin:0 0 8px;">Short word games. A win pays a little gold: <b>' + left() + '</b> paid win' + (left() === 1 ? '' : 's') + ' left today. Your word list loads the first time you play.</p>' +
      row('zap', '🔤', 'Word Zap', 'Seven letters, sixty seconds. Make as many words as you can.', b.zap ? 'best ' + b.zap : '') +
      row('guess', '❓', 'Word Guess', 'Find the hidden five-letter word in six tries.', b.guess ? 'quickest ' + (7 - b.guess) + ' ' + (7 - b.guess === 1 ? 'try' : 'tries') : '') +
      row('anagram', '🔀', 'Anagrams', 'Five sea-and-trade words, letters mixed up. Unscramble four.', b.anagram ? 'best ' + b.anagram + ' of 5' : '') +
      row('duo', '🧩', 'Scrabble Duo', 'A two-player game on a full 15 × 15 board against a Tavern regular.', g.duo && g.duo.s ? 'a game is in progress' : '');
  }
  function refreshPanels(){ const el = document.getElementById('ctWordGamesTavern'); if (el) el.innerHTML = panelHTML(); }
  const oldTavern = window.renderTavern;
  if (typeof oldTavern === 'function') window.renderTavern = function(){
    const r = oldTavern.apply(this, arguments);
    try {
      let el = document.getElementById('ctWordGamesTavern');
      if (!el) {
        const login = document.getElementById('loginRewards'), host = login && login.closest('.panel');
        const water = document.getElementById('ctWaterTavern');
        const anchor = water || host; if (!anchor) return r;
        el = document.createElement('div'); el.id = 'ctWordGamesTavern'; el.className = 'panel'; anchor.insertAdjacentElement('afterend', el);
      }
      el.innerHTML = panelHTML();
    } catch (e) {}
    return r;
  };

  // ---- what the games borrow from here ----
  const api = { loadDict: loadDict, isWord: isWord, hasPrefix: hasPrefix, VAL: VAL, esc: esc, shuffle: shuffle, pick: pick, openOverlay: openOverlay, closeOverlay: closeOverlay, body: body, withDict: withDict, onKeys: onKeys, addCleanup: addCleanup, payout: payout, best: best, left: left, wg: wg, wordPoints: wordPoints, keys: keys, sortKey: sortKey };
  window.ctWordGames = {
    api: api, open: open, retry: function(){ if (lastLaunch) open(lastLaunch); }, openDuo: openDuo, panelHTML: panelHTML, loadDict: loadDict, isWord: isWord, PAID_PER_DAY: PAID_PER_DAY,
    zapTap: function(i){ if (Z && !Z.done && Z.cur.indexOf(i) < 0) { Z.cur.push(i); zapDraw(); } }, zapGo: zapSubmit, zapBack: function(){ if (Z && !Z.done) { Z.cur.pop(); zapDraw(); } },
    zapClear: function(){ if (Z && !Z.done) { Z.cur = []; zapDraw(); } }, zapShuffle: function(){ if (Z && !Z.done) { Z.letters = shuffle(Z.letters); Z.cur = []; zapDraw(); } },
    guessKey: guessKey, anagramGo: anagramGo, anagramSkip: function(){ if (A && !A.done) { A.msg = 'Skipped. It was ' + A.words[A.i].toUpperCase() + '.'; anagramNext(false); } },
    anagramHint: function(){ if (A && !A.done) { A.hinted = true; anagramDraw(); } },
    _state: function(){ return { Z: Z, W: W, A: A }; }, _grade: grade, _zapScore: zapScore, _zapSolve: zapSolve
  };
})();
