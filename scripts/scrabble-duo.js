(function(){
  // -------------------------------------------------------------------
  // SCRABBLE DUO: a two-player word game on a full 15 x 15 board, you against a partner. Standard 100-tile bag and tile values, the usual premium squares
  // (double/triple letter, double/triple word, a star in the middle), a 50-point bonus for using all seven tiles, and the usual end: the bag empty and one
  // rack empty, or six scoreless turns in a row. Words are checked against assets/words/words.txt (see scripts/word-games.js).
  //   Quick game (default): each of you takes eight turns. Full game: play until the tiles run out.
  //   The partner finds every legal play and chooses by level: Easy (a middling play), Normal (one of its best five), Hard (the best).
  //   Played from the Tavern it is saved as you go (game.wordGames.duo) and can be resumed; from Game Night (opts.persist === false) it is not.
  //   A win pays through the host: Word Games payout in the Tavern, or Game Night's own finish.
  // Tune: TURNS_QUICK, the level choice in aiPick(), and the layout tables below.
  // -------------------------------------------------------------------
  const N = 15, C = 112, TURNS_QUICK = 8, BINGO = 50, PASS_LIMIT = 6;
  const DIST = { a:9, b:2, c:2, d:4, e:12, f:2, g:3, h:2, i:9, j:1, k:1, l:4, m:2, n:6, o:8, p:2, q:1, r:6, s:4, t:6, u:4, v:2, w:2, x:1, y:2, z:1, '?':2 };
  const VAL = { a:1, b:3, c:3, d:2, e:1, f:4, g:2, h:4, i:1, j:8, k:5, l:1, m:3, n:1, o:1, p:3, q:10, r:1, s:1, t:1, u:1, v:4, w:4, x:8, y:4, z:10, '?':0 };
  const PREM = {};
  [[0,0],[0,7],[0,14],[7,0],[7,14],[14,0],[14,7],[14,14]].forEach(function(p){ PREM[p[0] * N + p[1]] = 'TW'; });
  [[1,1],[2,2],[3,3],[4,4],[10,10],[11,11],[12,12],[13,13],[1,13],[2,12],[3,11],[4,10],[10,4],[11,3],[12,2],[13,1],[7,7]].forEach(function(p){ PREM[p[0] * N + p[1]] = 'DW'; });
  [[1,5],[1,9],[5,1],[5,5],[5,9],[5,13],[9,1],[9,5],[9,9],[9,13],[13,5],[13,9]].forEach(function(p){ PREM[p[0] * N + p[1]] = 'TL'; });
  [[0,3],[0,11],[2,6],[2,8],[3,0],[3,7],[3,14],[6,2],[6,6],[6,8],[6,12],[7,3],[7,11],[8,2],[8,6],[8,8],[8,12],[11,0],[11,7],[11,14],[12,6],[12,8],[14,3],[14,11]].forEach(function(p){ PREM[p[0] * N + p[1]] = 'DL'; });
  const PCOL = { TW: '#b3402f', DW: '#c77f8f', TL: '#2f6fa8', DL: '#7fb3d6' };

  let api = (window.ctWordGames && window.ctWordGames.api) || null, S = null, opts = null, ui = null;
  const esc = function(s){ return api ? api.esc(s) : String(s); };
  function isWord(w){ return api.isWord(w); }

  // ---- the bag and the racks ----
  function newBag(){ const b = []; Object.keys(DIST).forEach(function(k){ for (let i = 0; i < DIST[k]; i++) b.push(k); }); return api.shuffle(b); }
  function draw(rack, bag){ while (rack.length < 7 && bag.length) rack.push(bag.pop()); }
  function rackValue(r){ return r.reduce(function(s, c){ return s + (VAL[c] || 0); }, 0); }

  // ---- the board: board[i] is null or { ch, blank } ----
  function tileAt(board, extra, i){ return extra && extra.has(i) ? extra.get(i) : board[i]; }
  function wordAt(board, extra, i, dir){
    const step = dir === 'h' ? 1 : N;
    const inLine = function(a, b){ return dir === 'h' ? Math.floor(a / N) === Math.floor(b / N) : true; };
    let s = i;
    while (true) { const p = s - step; if (p < 0 || !inLine(s, p) || !tileAt(board, extra, p)) break; s = p; }
    const cells = []; let j = s;
    while (j >= 0 && j < N * N && tileAt(board, extra, j)) { cells.push(j); const nx = j + step; if (nx >= N * N || !inLine(j, nx)) break; j = nx; }
    return { cells: cells, word: cells.map(function(c){ return tileAt(board, extra, c).ch; }).join('') };
  }
  // check and score a set of new tiles: place = [{ i, ch, blank }]. Returns { ok, err, words: [{ w, s }], total }
  function evaluate(board, place, first){
    if (!place.length) return { ok: false, err: 'Place some tiles first.' };
    const extra = new Map(); place.forEach(function(p){ extra.set(p.i, { ch: p.ch, blank: !!p.blank }); });
    if (extra.size !== place.length) return { ok: false, err: 'Two tiles on one square.' };
    if (place.some(function(p){ return board[p.i]; })) return { ok: false, err: 'That square is taken.' };
    const rows = new Set(place.map(function(p){ return Math.floor(p.i / N); })), cols = new Set(place.map(function(p){ return p.i % N; }));
    let dir;
    if (place.length === 1) dir = null; else if (rows.size === 1) dir = 'h'; else if (cols.size === 1) dir = 'v'; else return { ok: false, err: 'Tiles must be in one row or one column.' };
    // no gaps along the line
    if (dir) {
      const idx = place.map(function(p){ return p.i; }).sort(function(a, b){ return a - b; }), step = dir === 'h' ? 1 : N;
      for (let k = idx[0]; k <= idx[idx.length - 1]; k += step) if (!tileAt(board, extra, k)) return { ok: false, err: 'There is a gap between your tiles.' };
    }
    // connected to the game
    if (first) {
      if (!extra.has(C)) return { ok: false, err: 'The first word must cover the star.' };
      if (place.length < 2) return { ok: false, err: 'The first word needs two tiles.' };
    } else {
      const touch = place.some(function(p){ const r = Math.floor(p.i / N), c = p.i % N; return [[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]].some(function(q){ return q[0] >= 0 && q[0] < N && q[1] >= 0 && q[1] < N && board[q[0] * N + q[1]]; }); });
      if (!touch) return { ok: false, err: 'Your word must connect to the tiles on the board.' };
    }
    const lists = [];
    if (dir) {
      const m = wordAt(board, extra, place[0].i, dir); if (m.cells.length > 1) lists.push(m);
      place.forEach(function(p){ const x = wordAt(board, extra, p.i, dir === 'h' ? 'v' : 'h'); if (x.cells.length > 1) lists.push(x); });
    } else {
      const h = wordAt(board, extra, place[0].i, 'h'), v = wordAt(board, extra, place[0].i, 'v');
      if (h.cells.length > 1) lists.push(h); if (v.cells.length > 1) lists.push(v);
    }
    if (!lists.length) return { ok: false, err: 'A word needs at least two letters.' };
    const words = []; let total = 0;
    for (let k = 0; k < lists.length; k++) {
      const L = lists[k];
      if (!isWord(L.word)) return { ok: false, err: L.word.toUpperCase() + ' is not in the word list.' };
      let sum = 0, mult = 1;
      L.cells.forEach(function(ci){
        const t = tileAt(board, extra, ci), isNew = extra.has(ci); let v = t.blank ? 0 : VAL[t.ch];
        if (isNew) { const pr = PREM[ci]; if (pr === 'DL') v *= 2; else if (pr === 'TL') v *= 3; else if (pr === 'DW') mult *= 2; else if (pr === 'TW') mult *= 3; }
        sum += v;
      });
      sum *= mult; words.push({ w: L.word, s: sum }); total += sum;
    }
    if (place.length === 7) { total += BINGO; words.push({ w: 'all seven tiles', s: BINGO }); }
    return { ok: true, words: words, total: total };
  }

  // ---- the partner: every legal play, found line by line ----
  function crossAllowed(board, idx, dir){
    // letters that may be put on idx when the main word runs along dir: what the crossing word needs to be, or null when nothing crosses
    const r = Math.floor(idx / N), before = [], after = [];
    if (dir === 'h') {
      let p = idx - N; while (p >= 0 && board[p]) { before.unshift(board[p].ch); p -= N; }
      let q = idx + N; while (q < N * N && board[q]) { after.push(board[q].ch); q += N; }
    } else {
      let p = idx - 1; while (p >= 0 && Math.floor(p / N) === r && board[p]) { before.unshift(board[p].ch); p--; }
      let q = idx + 1; while (q < N * N && Math.floor(q / N) === r && board[q]) { after.push(board[q].ch); q++; }
    }
    if (!before.length && !after.length) return null;
    const pre = before.join(''), suf = after.join(''), ok = {};
    for (let k = 97; k < 123; k++) { const ch = String.fromCharCode(k); if (isWord(pre + ch + suf)) ok[ch] = true; }
    return ok;
  }
  function genMoves(board, rack, first){
    const out = [], seen = new Set();
    const counts = {}; rack.forEach(function(t){ counts[t] = (counts[t] || 0) + 1; });
    ['h', 'v'].forEach(function(dir){
      if (first && dir === 'v') return;
      for (let k = 0; k < N; k++) {
        if (first && k !== 7) continue;
        const cells = []; for (let j = 0; j < N; j++) cells.push(dir === 'h' ? k * N + j : j * N + k);
        const cross = cells.map(function(ci){ return board[ci] ? null : crossAllowed(board, ci, dir); });
        const anchors = []; cells.forEach(function(ci, j){ if (board[ci] || cross[j]) anchors.push(j); });
        if (first) anchors.length = 0;
        const lo = first ? 0 : (anchors.length ? Math.max(0, anchors[0] - 7) : N), hi = first ? 7 : (anchors.length ? anchors[anchors.length - 1] : -1);
        for (let s = lo; s <= hi; s++) {
          if (s > 0 && board[cells[s - 1]]) continue;
          (function dfs(pos, prefix, placed){
            const atEnd = pos >= N || !board[cells[pos]];
            if (atEnd && prefix.length >= 2 && placed.length && isWord(prefix)) {
              const touches = first ? placed.some(function(p){ return p.i === C; })
                : (prefix.length > placed.length || placed.some(function(p){ return !!cross[dir === 'h' ? p.i % N : Math.floor(p.i / N)]; }));
              if (touches) {
                const key = dir + ':' + placed.map(function(p){ return p.i + p.ch + (p.blank ? '*' : ''); }).join(',');
                if (!seen.has(key)) { seen.add(key); out.push({ dir: dir, word: prefix, place: placed.slice() }); }
              }
            }
            if (pos >= N) return;
            const ci = cells[pos];
            if (board[ci]) { const np = prefix + board[ci].ch; if (api.hasPrefix(np)) dfs(pos + 1, np, placed); return; }
            if (placed.length >= 7) return;
            const tried = {};
            Object.keys(counts).forEach(function(t){
              if (!counts[t] || tried[t]) return; tried[t] = 1;
              const letters = t === '?' ? 'abcdefghijklmnopqrstuvwxyz'.split('') : [t];
              letters.forEach(function(ch){
                if (cross[pos] && !cross[pos][ch]) return;
                const np = prefix + ch; if (!api.hasPrefix(np)) return;
                counts[t]--; placed.push({ i: ci, ch: ch, blank: t === '?' });
                dfs(pos + 1, np, placed);
                placed.pop(); counts[t]++;
              });
            });
          })(s, '', []);
        }
      }
    });
    return out;
  }
  function scoreMoves(board, moves, first){
    const res = [];
    moves.forEach(function(m){ const e = evaluate(board, m.place, first); if (e.ok) res.push({ word: m.word, place: m.place, score: e.total, words: e.words }); });
    res.sort(function(a, b){ return b.score - a.score; });
    return res;
  }
  function aiPick(list, level){
    if (!list.length) return null;
    if (level === 'hard') return list[0];
    if (level === 'easy') { const a = Math.floor(list.length * 0.35), b = Math.max(a + 1, Math.floor(list.length * 0.7)); return list[a + Math.floor(Math.random() * (b - a))]; }
    return list[Math.floor(Math.random() * Math.min(5, list.length))];
  }
  // the legal plays for a rack, found a line at a time so the page stays responsive
  function findPlays(board, rack, first){
    return new Promise(function(resolve){ setTimeout(function(){ resolve(scoreMoves(board, genMoves(board, rack, first), first)); }, 30); });
  }

  // ---- state ----
  function boardEmpty(b){ return !b.some(Boolean); }
  function newGame(o){
    const bag = newBag(), me = [], ai = [];
    draw(me, bag); draw(ai, bag);
    const t = o.quick === false ? 999 : TURNS_QUICK;
    return { board: new Array(N * N).fill(null), rack: { me: me, ai: ai }, bag: bag, score: { me: 0, ai: 0 }, turn: 'me', passes: 0, turns: { me: t, ai: t }, log: [], over: false, hint: false, opp: o.opponent || 'Your partner', level: o.level || 'normal', quick: o.quick !== false, last: [] };
  }
  function pack(s){
    return { b: s.board.map(function(t){ return t ? (t.blank ? t.ch.toUpperCase() : t.ch) : '.'; }).join(''), r: { me: s.rack.me.join(''), ai: s.rack.ai.join('') }, g: s.bag.join(''), sc: s.score, t: s.turn, p: s.passes, tn: s.turns, l: s.log.slice(-12), h: s.hint, o: s.opp, lv: s.level, q: s.quick };
  }
  function unpack(p){
    const board = p.b.split('').map(function(c){ return c === '.' ? null : { ch: c.toLowerCase(), blank: c !== c.toLowerCase() }; });
    return { board: board, rack: { me: p.r.me.split(''), ai: p.r.ai.split('') }, bag: p.g.split(''), score: p.sc, turn: p.t, passes: p.p, turns: p.tn, log: p.l || [], over: false, hint: !!p.h, opp: p.o, level: p.lv, quick: p.q !== false, last: [] };
  }
  function persist(){
    if (!opts || opts.persist === false) return;
    try { const g = api.wg(); g.duo = S && !S.over ? { s: pack(S) } : null; if (typeof saveGameQuiet === 'function') saveGameQuiet(); } catch (e) {}
  }

  // ---- finishing ----
  function checkEnd(){
    const outMe = !S.rack.me.length && !S.bag.length, outAi = !S.rack.ai.length && !S.bag.length;
    const noTurns = S.turns.me <= 0 && S.turns.ai <= 0;
    if (!(outMe || outAi || S.passes >= PASS_LIMIT || noTurns)) return false;
    S.over = true;
    const mv = rackValue(S.rack.me), av = rackValue(S.rack.ai);
    S.score.me -= mv; S.score.ai -= av;
    if (outMe) S.score.me += av; if (outAi) S.score.ai += mv;
    return true;
  }
  function finish(resigned){
    const won = !resigned && S.score.me > S.score.ai, tie = !resigned && S.score.me === S.score.ai;
    S.over = true; persist();
    const label = '🧩 ' + S.score.me + ' to ' + S.score.ai + (resigned ? ' (resigned)' : '') + '.';
    if (opts && opts.onDone) { try { api.closeOverlay(); } catch (e) {} opts.onDone(won, label, { me: S.score.me, ai: S.score.ai, tie: tie, resigned: !!resigned }); return; }
    const msg = api.payout('duo', won, 2); api.best('duo', S.score.me);
    const g = api.wg(); g.duo = null;
    ui.result = { won: won, tie: tie, text: (won ? '🏆 You win ' : tie ? 'A tie ' : 'Good game ') + S.score.me + ' to ' + S.score.ai + (won ? '.' + msg : '.') };
    render();
  }

  // ---- turns ----
  function logAdd(t){ S.log.push(t); if (S.log.length > 30) S.log.shift(); }
  function afterTurn(){
    if (checkEnd()) { render(); setTimeout(function(){ finishNormal(); }, 50); return; }
    persist(); render();
    if (S.turn === 'ai') setTimeout(aiTurn, 400);
  }
  function finishNormal(){ finish(false); }
  function applyPlay(who, place, words, total){
    const rack = S.rack[who];
    place.forEach(function(p){ S.board[p.i] = { ch: p.ch, blank: !!p.blank }; const t = p.blank ? '?' : p.ch; const k = rack.indexOf(t); if (k >= 0) rack.splice(k, 1); });
    draw(rack, S.bag);
    S.score[who] += total; S.passes = 0; S.turns[who]--; S.last = place.map(function(p){ return p.i; });
  }
  async function aiTurn(){
    if (!S || S.over || S.turn !== 'ai') return;
    ui.thinking = true; render();
    const first = boardEmpty(S.board);
    const list = await findPlays(S.board, S.rack.ai, first);
    ui.thinking = false;
    if (!S || S.over) return;
    const mv = aiPick(list, S.level);
    if (mv) {
      applyPlay('ai', mv.place, mv.words, mv.score);
      logAdd(S.opp + ': ' + mv.word.toUpperCase() + ' for ' + mv.score + '.');
    } else if (S.bag.length >= 7) {
      const rack = S.rack.ai; S.bag = S.bag.concat(rack.splice(0)); S.bag = api.shuffle(S.bag); draw(rack, S.bag); S.passes++; S.turns.ai--;
      logAdd(S.opp + ' swapped tiles.');
    } else { S.passes++; S.turns.ai--; logAdd(S.opp + ' passed.'); }
    S.turn = 'me'; afterTurn();
  }
  function myPlay(){
    const place = ui.pending.map(function(p){ return { i: p.i, ch: p.ch, blank: p.blank }; });
    const e = evaluate(S.board, place, boardEmpty(S.board));
    if (!e.ok) { ui.msg = e.err; render(); return; }
    applyPlay('me', place, e.words, e.total);
    logAdd('You: ' + e.words.filter(function(w){ return w.w.indexOf(' ') < 0; }).map(function(w){ return w.w.toUpperCase(); }).join(' + ') + ' for ' + e.total + '.');
    ui.pending = []; ui.sel = -1; ui.msg = ''; ui.hint = null;
    S.turn = 'ai'; afterTurn();
  }
  function myPass(){
    ui.pending = []; S.passes++; S.turns.me--; logAdd('You passed.'); ui.msg = ''; S.turn = 'ai'; afterTurn();
  }
  function mySwap(){
    const chosen = ui.swap.slice().sort(function(a, b){ return b - a; });
    if (!chosen.length) { ui.msg = 'Pick the tiles to swap.'; render(); return; }
    if (S.bag.length < chosen.length) { ui.msg = 'Not enough tiles left in the bag to swap.'; render(); return; }
    const out = chosen.map(function(i){ return S.rack.me.splice(i, 1)[0]; });
    draw(S.rack.me, S.bag); S.bag = api.shuffle(S.bag.concat(out));
    ui.swap = null; ui.pending = []; S.passes++; S.turns.me--; logAdd('You swapped ' + out.length + ' tile' + (out.length === 1 ? '' : 's') + '.'); S.turn = 'ai'; afterTurn();
  }

  // ---- drawing ----
  function tileHTML(ch, blank, extra){
    return '<div style="width:100%;height:100%;display:flex;align-items:center;justify-content:center;position:relative;background:#e9d6a0;color:' + (blank ? '#b3402f' : '#2a1d08') + ';font-weight:700;text-transform:uppercase;border-radius:3px;box-shadow:inset 0 -2px 0 rgba(0,0,0,.25);' + (extra || '') + '">' + ch + (blank ? '' : '<sub style="position:absolute;right:1px;bottom:0;font-size:.42em;font-weight:600;">' + VAL[ch] + '</sub>') + '</div>';
  }
  function cellHTML(i){
    const t = S.board[i], pend = ui.pending.find(function(p){ return p.i === i; });
    const pr = PREM[i], last = S.last && S.last.indexOf(i) >= 0;
    let inner = '', bg = 'rgba(196,163,90,.10)', label = '';
    if (t) inner = tileHTML(t.ch, t.blank, last ? 'outline:2px solid #e8c547;outline-offset:-2px;' : '');
    else if (pend) inner = tileHTML(pend.ch, pend.blank, 'background:#f4e7b8;outline:2px solid #3f8f55;outline-offset:-2px;');
    else { if (pr) { bg = PCOL[pr]; label = pr; } if (i === C) label = '★'; }
    return '<button type="button" data-i="' + i + '" onclick="ctScrabbleDuo.cell(' + i + ')" aria-label="' + (t ? t.ch : pend ? 'your ' + pend.ch : (pr || 'empty')) + ', row ' + (Math.floor(i / N) + 1) + ', column ' + (i % N + 1) + '" style="padding:0;min-width:0;min-height:0;width:100%;overflow:hidden;border:1px solid rgba(0,0,0,.35);border-radius:3px;background:' + bg + ';color:#fff;font-size:min(2.1vw,.6rem);line-height:1;aspect-ratio:1;cursor:pointer;">' + (inner || label) + '</button>';
  }
  function render(){
    const b = api.body(); if (!b) return;
    if (!S) return;
    const mine = S.turn === 'me' && !S.over && !ui.thinking;
    let cells = ''; for (let i = 0; i < N * N; i++) cells += cellHTML(i);
    const usedIdx = ui.pending.map(function(p){ return p.r; });
    const rack = S.rack.me.map(function(t, k){
      const used = usedIdx.indexOf(k) >= 0, sel = ui.sel === k, sw = ui.swap && ui.swap.indexOf(k) >= 0;
      return '<button type="button" onclick="ctScrabbleDuo.rackTap(' + k + ')" ' + (used || S.over ? 'disabled' : '') + ' aria-label="tile ' + (t === '?' ? 'blank' : t) + '" style="width:44px;height:48px;padding:0;border:0;background:none;opacity:' + (used ? .25 : 1) + ';' + (sel || sw ? 'transform:translateY(-6px);filter:drop-shadow(0 0 5px #e8c547);' : '') + '">' + tileHTML(t === '?' ? '' : t, t === '?', 'font-size:1.35rem;' + (t === '?' ? 'background:#d9c78f;' : '')) + '</button>';
    }).join('');
    const picker = ui.blankFor ? '<div style="margin:8px 0;text-align:center;font-size:.8rem;">Blank tile: choose its letter<div style="display:flex;gap:3px;flex-wrap:wrap;justify-content:center;margin-top:4px;">' +
      'abcdefghijklmnopqrstuvwxyz'.split('').map(function(c){ return '<button class="btn btn-small" style="min-width:30px;padding:6px 0;text-transform:uppercase;" onclick="ctScrabbleDuo.blank(\'' + c + '\')">' + c + '</button>'; }).join('') + '</div></div>' : '';
    const live = ui.pending.length ? evaluate(S.board, ui.pending.map(function(p){ return { i: p.i, ch: p.ch, blank: p.blank }; }), boardEmpty(S.board)) : null;
    const preview = live ? (live.ok ? '<span style="color:#7bd28f;">' + live.words.filter(function(w){ return w.w.indexOf(' ') < 0; }).map(function(w){ return w.w.toUpperCase(); }).join(' + ') + ' = ' + live.total + '</span>' : '<span style="opacity:.8;">' + esc(live.err) + '</span>') : '';
    const turnsText = S.quick ? ' · turns left: you ' + Math.max(0, S.turns.me) + ', ' + esc(S.opp) + ' ' + Math.max(0, S.turns.ai) : '';
    const result = ui.result ? '<div class="panel" style="margin-top:10px;"><div class="panel-title">' + esc(ui.result.text) + '</div><div style="display:flex;gap:6px;flex-wrap:wrap;"><button class="btn btn-success" onclick="ctScrabbleDuo.again()">Play again</button><button class="btn btn-small" onclick="ctWordGames.api.closeOverlay()">Close</button></div></div>' : '';
    b.innerHTML = '<div style="display:flex;justify-content:space-between;gap:8px;font-size:.9rem;flex-wrap:wrap;"><span>You <b>' + S.score.me + '</b> · ' + esc(S.opp) + ' <b>' + S.score.ai + '</b></span><span>Bag ' + S.bag.length + turnsText + '</span></div>' +
      '<div style="text-align:center;font-size:.82rem;min-height:1.2rem;margin:4px 0;">' + (ui.thinking ? esc(S.opp) + ' is thinking…' : S.over ? 'Game over.' : mine ? 'Your turn. Tap a tile, then a square.' : '') + '</div>' +
      '<div id="scdBoard" style="display:grid;grid-template-columns:repeat(15,minmax(0,1fr));gap:1px;max-width:640px;margin:0 auto;background:#1a1408;padding:2px;border-radius:5px;touch-action:manipulation;">' + cells + '</div>' +
      '<div style="display:flex;gap:6px;justify-content:center;margin:12px 0 4px;flex-wrap:wrap;">' + rack + '</div>' + picker +
      '<div style="text-align:center;font-size:.84rem;min-height:1.3rem;">' + (preview || '') + (ui.msg ? ' <span style="color:#e8a547;">' + esc(ui.msg) + '</span>' : '') + (ui.hint ? ' <span style="color:#7bb4e8;">' + esc(ui.hint) + '</span>' : '') + '</div>' +
      (ui.swap ? '<div style="text-align:center;margin:6px 0;font-size:.85rem;">Tap the tiles to swap, then <button class="btn btn-small btn-success" onclick="ctScrabbleDuo.swapGo()">Swap them</button> <button class="btn btn-small" onclick="ctScrabbleDuo.swapCancel()">Cancel</button></div>' :
      '<div style="display:flex;gap:6px;justify-content:center;flex-wrap:wrap;margin-top:6px;"><button class="btn btn-success" ' + (mine && ui.pending.length ? '' : 'disabled') + ' onclick="ctScrabbleDuo.play()">Play word</button>' +
      '<button class="btn btn-small" ' + (mine ? '' : 'disabled') + ' onclick="ctScrabbleDuo.recall()">Recall</button><button class="btn btn-small" onclick="ctScrabbleDuo.shuffle()">Shuffle</button>' +
      '<button class="btn btn-small" ' + (mine ? '' : 'disabled') + ' onclick="ctScrabbleDuo.swapOpen()">Swap</button><button class="btn btn-small" ' + (mine ? '' : 'disabled') + ' onclick="ctScrabbleDuo.pass()">Pass</button>' +
      '<button class="btn btn-small" ' + (mine && !S.hint ? '' : 'disabled') + ' onclick="ctScrabbleDuo.hint()">💡 Hint' + (S.hint ? ' (used)' : '') + '</button><button class="btn btn-small btn-danger" ' + (S.over ? 'disabled' : '') + ' onclick="ctScrabbleDuo.resign()">Resign</button></div>') +
      result +
      '<div style="margin-top:10px;font-size:.78rem;opacity:.85;">' + S.log.slice(-5).reverse().map(function(l){ return '<div>' + esc(l) + '</div>'; }).join('') + '</div>' +
      '<div style="margin-top:8px;font-size:.7rem;opacity:.6;">Premium squares: <span style="background:' + PCOL.DL + ';padding:0 4px;border-radius:3px;">DL</span> <span style="background:' + PCOL.TL + ';padding:0 4px;border-radius:3px;">TL</span> <span style="background:' + PCOL.DW + ';padding:0 4px;border-radius:3px;">DW</span> <span style="background:' + PCOL.TW + ';padding:0 4px;border-radius:3px;">TW</span>. Using all seven tiles scores 50 extra.</div>';
  }

  // ---- taps ----
  function cell(i){
    if (!S || S.over || S.turn !== 'me' || ui.thinking) return;
    ui.msg = ''; ui.hint = null;
    const pk = ui.pending.findIndex(function(p){ return p.i === i; });
    if (pk >= 0) { ui.pending.splice(pk, 1); render(); return; }
    if (S.board[i]) return;
    if (ui.sel < 0 || ui.sel >= S.rack.me.length) { ui.msg = 'Tap a tile from your rack first.'; render(); return; }
    const t = S.rack.me[ui.sel];
    if (t === '?') { ui.blankFor = { r: ui.sel, i: i }; render(); return; }
    ui.pending.push({ i: i, ch: t, blank: false, r: ui.sel }); ui.sel = nextFree(); render();
  }
  function nextFree(){ const used = ui.pending.map(function(p){ return p.r; }); for (let k = 0; k < S.rack.me.length; k++) if (used.indexOf(k) < 0) return k; return -1; }
  function blank(ch){
    const f = ui.blankFor; ui.blankFor = null; if (!f) return;
    ui.pending.push({ i: f.i, ch: ch, blank: true, r: f.r }); ui.sel = nextFree(); render();
  }
  function rackTap(k){
    if (!S || S.over) return;
    if (ui.swap) { const x = ui.swap.indexOf(k); if (x >= 0) ui.swap.splice(x, 1); else ui.swap.push(k); render(); return; }
    if (S.turn !== 'me') return;
    ui.sel = ui.sel === k ? -1 : k; render();
  }
  function start(o){
    api = (o && o.api) || (window.ctWordGames && window.ctWordGames.api); if (!api) return;
    opts = o || {}; ui = { pending: [], sel: -1, msg: '', hint: null, thinking: false, swap: null, blankFor: null, result: null };
    const title = '🧩 Scrabble Duo' + (opts.opponent ? ' with ' + opts.opponent : '');
    api.openOverlay(title, function(){ S = null; });
    api.withDict(function(){
      api.onKeys(function(e){ if (e.key === 'Escape') { ui.sel = -1; ui.pending = []; render(); } });
      const saved = (opts.persist === false) ? null : (api.wg().duo && api.wg().duo.s);
      if (saved && !opts.fresh) { chooseResume(saved); return; }
      if (opts.autostart) { begin(); return; }
      setup();
    });
  }
  function setup(){
    const b = api.body();
    b.innerHTML = '<div class="panel"><div class="panel-title">New game</div>' +
      '<p style="font-size:.85rem;opacity:.85;margin:0 0 8px;">A two-player game on a full 15 × 15 board. Place tiles in one row or column to make words; they must join the tiles already there. ' + (opts.opponent ? 'You play ' + esc(opts.opponent) + '.' : 'You play a Tavern regular.') + '</p>' +
      '<label style="font-size:.85rem;">Level: <select id="scdLevel" style="margin:0 6px;padding:6px;"><option value="easy">Easy</option><option value="normal" selected>Normal</option><option value="hard">Hard</option></select></label> ' +
      '<label style="font-size:.85rem;">Length: <select id="scdLen" style="margin:0 6px;padding:6px;"><option value="quick" selected>Quick (8 turns each)</option><option value="full">Full game</option></select></label>' +
      '<div style="margin-top:10px;"><button class="btn btn-success" onclick="ctScrabbleDuo.begin()">Start</button></div></div>';
  }
  function chooseResume(saved){
    const b = api.body();
    b.innerHTML = '<div class="panel"><div class="panel-title">A game is in progress</div><p style="font-size:.85rem;">You and ' + esc(saved.o || 'your partner') + ' are at ' + saved.sc.me + ' to ' + saved.sc.ai + '.</p>' +
      '<div style="display:flex;gap:6px;flex-wrap:wrap;"><button class="btn btn-success" onclick="ctScrabbleDuo.resume()">Resume</button><button class="btn btn-small" onclick="ctScrabbleDuo.setup()">Start a new game</button></div></div>';
  }
  function begin(){
    const lv = document.getElementById('scdLevel'), ln = document.getElementById('scdLen');
    S = newGame({ opponent: opts.opponent || 'A Tavern regular', level: lv ? lv.value : (opts.level || 'normal'), quick: ln ? ln.value === 'quick' : opts.quick !== false });
    ui.result = null; persist(); render();
  }
  function resume(){ const saved = api.wg().duo && api.wg().duo.s; if (!saved) { setup(); return; } S = unpack(saved); ui.result = null; ui.pending = []; if (S.turn === 'ai') { render(); setTimeout(aiTurn, 300); } else render(); }

  window.ctScrabbleDuo = {
    open: start, cell: cell, blank: blank, rackTap: rackTap, begin: begin, resume: resume, setup: setup,
    play: function(){ if (S && S.turn === 'me' && !S.over) myPlay(); },
    recall: function(){ if (ui) { ui.pending = []; ui.sel = -1; ui.msg = ''; ui.blankFor = null; render(); } },
    shuffle: function(){ if (S && !ui.pending.length) { S.rack.me = api.shuffle(S.rack.me); render(); } else if (ui) { ui.msg = 'Recall your tiles first.'; render(); } },
    swapOpen: function(){ if (S && S.turn === 'me' && !S.over) { if (S.bag.length < 1) { ui.msg = 'The bag is empty.'; render(); return; } ui.pending = []; ui.swap = []; render(); } },
    swapGo: mySwap, swapCancel: function(){ ui.swap = null; render(); },
    pass: function(){ if (S && S.turn === 'me' && !S.over && confirm('Pass this turn?')) myPass(); },
    hint: async function(){
      if (!S || S.turn !== 'me' || S.over || S.hint) return;
      S.hint = true; ui.pending = []; ui.msg = ''; ui.hint = 'Looking…'; render();
      const list = await findPlays(S.board, S.rack.me, boardEmpty(S.board));
      ui.hint = list.length ? 'Try ' + list[0].word.toUpperCase() + ' (' + list[0].score + ' points).' : 'No play found: swap or pass.'; render();
    },
    resign: function(){ if (S && !S.over && confirm('Resign this game?')) finish(true); },
    again: function(){ if (opts) { opts.fresh = true; ui.result = null; setup(); } },
    // test helpers
    _evaluate: evaluate, _genMoves: genMoves, _scoreMoves: scoreMoves, _newGame: newGame, _state: function(){ return { S: S, ui: ui }; }, _pack: pack, _unpack: unpack, _setState: function(s){ S = s; }, DIST: DIST, VAL: VAL, PREM: PREM
  };
})();
