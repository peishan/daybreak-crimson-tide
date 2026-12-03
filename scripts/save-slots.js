(function(){
  // -------------------------------------------------------------------
  // SAVE SLOTS: several separate voyages in one browser, so testing does not need a second device.
  //
  // The game still reads and writes one save, exactly as before (localStorage, SAVE_KEY): that is the ACTIVE slot. The other slots are kept
  // in the browser's IndexedDB (they do not share localStorage's 5 MB limit). Switching slots:
  //   1. saves the current voyage and files it under the active slot,
  //   2. puts the chosen slot's voyage (or nothing, for a new one) into the normal save,
  //   3. reloads the page, so the game starts clean from that save.
  // While a switch is under way every write to the save key is ignored, so the page being closed cannot write the old voyage over the new one.
  // Each slot has a name (rename it), a one-line summary, and can be copied from the current voyage (handy for trying something on a spare copy) or
  // erased (not the active one). Slot 1 is the voyage you already have. Panels: the landing screen and the Log screen.
  // State: localStorage 'ct_slots_v1' = {active, names, info}; IndexedDB 'ct_save_slots' / store 'slots' = {id, raw, ts}.
  // The snapshots list (Log screen) is shared by all slots; each snapshot's label now says which slot it came from.
  // Tune: SLOTS (how many).
  // -------------------------------------------------------------------
  const SLOTS = 6, META = 'ct_slots_v1', DB = 'ct_save_slots', STORE = 'slots', KEY = 'daybreak_crimson_tide_v2';
  const rawSet = Storage.prototype.setItem, rawRemove = Storage.prototype.removeItem;
  let locked = false;
  // while switching, nothing may write or remove the save key
  Storage.prototype.setItem = function(k){ if (locked && k === KEY) return; return rawSet.apply(this, arguments); };
  Storage.prototype.removeItem = function(k){ if (locked && k === KEY) return; return rawRemove.apply(this, arguments); };

  function meta(){
    let m = null;
    try { m = JSON.parse(localStorage.getItem(META) || 'null'); } catch (e) {}
    if (!m || typeof m !== 'object') m = {};
    m.active = Number(m.active) >= 1 && Number(m.active) <= SLOTS ? Number(m.active) : 1;
    m.names = m.names || {}; m.info = m.info || {};
    return m;
  }
  function saveMeta(m){ try { rawSet.call(localStorage, META, JSON.stringify(m)); } catch (e) {} }
  window.__ctSlot = meta().active;
  function nameOf(m, n){ return m.names[n] || ('Slot ' + n); }

  // ---- IndexedDB ----
  function open(){
    return new Promise(function(res, rej){
      if (!window.indexedDB) { rej(new Error('no indexedDB')); return; }
      const rq = indexedDB.open(DB, 1);
      rq.onupgradeneeded = function(){ rq.result.createObjectStore(STORE, { keyPath: 'id' }); };
      rq.onsuccess = function(){ res(rq.result); };
      rq.onerror = function(){ rej(rq.error); };
    });
  }
  function run(mode, fn){
    return open().then(function(db){
      return new Promise(function(res, rej){
        const t = db.transaction(STORE, mode), s = t.objectStore(STORE); let out;
        try { out = fn(s); } catch (e) { rej(e); return; }
        t.oncomplete = function(){ db.close(); res(out && out.result !== undefined ? out.result : out); };
        t.onerror = t.onabort = function(){ db.close(); rej(t.error || new Error('db')); };
      });
    });
  }
  const getSlot = function(n){ return run('readonly', function(s){ return s.get(n); }); };
  const putSlot = function(n, raw){ return run('readwrite', function(s){ return s.put({ id: n, raw: raw, ts: Date.now() }); }); };
  const delSlot = function(n){ return run('readwrite', function(s){ return s.delete(n); }); };

  // ---- summaries ----
  function summary(raw){
    try {
      const g = JSON.parse(raw); let l = 1; const xp = Number(g.xpTotal != null ? g.xpTotal : g.xp) || 0;
      while (50 * l * (l + 1) <= xp && l < 100000) l++;
      return { lvl: l, day: g.day || 1, gold: g.gold || 0, ts: Date.now() };
    } catch (e) { return null; }
  }
  function currentRaw(){
    try { if (typeof gameSessionActive !== 'undefined' && gameSessionActive && typeof saveGameQuiet === 'function') saveGameQuiet(); } catch (e) {}
    try { return localStorage.getItem(KEY); } catch (e) { return null; }
  }
  function line(info){
    if (!info) return 'Empty';
    return 'Lv ' + info.lvl + ' · Day ' + info.day + ' · ' + Math.round(info.gold).toLocaleString() + 'g · ' + new Date(info.ts).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
  }
  function say(t){ try { if (typeof toast === 'function') toast(t, 3200); else alert(t); } catch (e) {} }

  // ---- operations ----
  function fileCurrent(m, raw){
    if (raw) { m.info[m.active] = summary(raw) || m.info[m.active]; return putSlot(m.active, raw); }
    delete m.info[m.active]; return delSlot(m.active);
  }
  function switchTo(n){
    const m = meta();
    if (n === m.active || n < 1 || n > SLOTS) return;
    const raw = currentRaw();
    fileCurrent(m, raw).then(function(){ return getSlot(n); }).then(function(rec){
      locked = true;
      if (rec && rec.raw) rawSet.call(localStorage, KEY, rec.raw); else rawRemove.call(localStorage, KEY);
      m.active = n; saveMeta(m);
      location.reload();
    }).catch(function(){ locked = false; say('Could not switch slots in this browser.'); });
  }
  function copyHere(n){
    const m = meta();
    if (n === m.active) return;
    const raw = currentRaw();
    if (!raw) { say('Nothing to copy yet: this voyage has not been saved.'); return; }
    const had = !!m.info[n];
    if (had && !window.confirm('Replace ' + nameOf(m, n) + ' with a copy of the current voyage?')) return;
    putSlot(n, raw).then(function(){ m.info[n] = summary(raw); saveMeta(m); say('Copied to ' + nameOf(m, n) + '.'); refresh(); }).catch(function(){ say('Could not copy in this browser.'); });
  }
  function erase(n){
    const m = meta();
    if (n === m.active) { say('Switch to another slot first.'); return; }
    if (!window.confirm('Erase ' + nameOf(m, n) + '? This cannot be undone.')) return;
    delSlot(n).then(function(){ delete m.info[n]; saveMeta(m); refresh(); }).catch(function(){ say('Could not erase in this browser.'); });
  }
  function rename(n){
    const m = meta();
    const v = window.prompt('Name for this slot:', nameOf(m, n));
    if (v == null) return;
    m.names[n] = String(v).trim().slice(0, 24) || ('Slot ' + n); saveMeta(m); refresh();
  }
  window.ctSlots = { switchTo: switchTo, copyHere: copyHere, erase: erase, rename: rename, active: function(){ return meta().active; } };

  // ---- panel ----
  function esc(s){ return String(s == null ? '' : s).replace(/[&<>"]/g, function(c){ return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function draw(box){
    const m = meta();
    // the active slot's summary is live
    try { const raw = localStorage.getItem(KEY); if (raw) { const s = summary(raw); if (s) { m.info[m.active] = s; saveMeta(m); } } } catch (e) {}
    let h = '<p style="font-size:.78rem;opacity:.8;margin:0 0 8px;">Keep separate voyages in this browser. Switching saves this voyage and reloads the game.</p>';
    for (let n = 1; n <= SLOTS; n++) {
      const act = n === m.active, info = m.info[n];
      h += '<div style="display:flex;flex-wrap:wrap;gap:6px;align-items:center;padding:6px 0;border-top:1px solid rgba(255,255,255,.1);">' +
        '<div style="flex:1 1 150px;min-width:140px;"><b>' + (act ? '▶ ' : '') + esc(nameOf(m, n)) + '</b>' + (act ? ' <span style="opacity:.7;font-size:.75rem;">(playing)</span>' : '') +
        '<div style="font-size:.75rem;opacity:.75;">' + esc(line(info)) + '</div></div>' +
        (act ? '' : '<button class="btn btn-small" data-s="sw" data-n="' + n + '">' + (info ? 'Switch' : 'Start new') + '</button>') +
        '<button class="btn btn-small" data-s="rn" data-n="' + n + '">Rename</button>' +
        (act ? '' : '<button class="btn btn-small" data-s="cp" data-n="' + n + '" title="Copy the current voyage into this slot">Copy here</button>') +
        (act || !info ? '' : '<button class="btn btn-small btn-danger" data-s="er" data-n="' + n + '">Erase</button>') + '</div>';
    }
    box.innerHTML = h;
    box.querySelectorAll('button[data-s]').forEach(function(b){
      b.onclick = function(){ const n = Number(b.dataset.n), k = b.dataset.s; if (k === 'sw') switchTo(n); else if (k === 'rn') rename(n); else if (k === 'cp') copyHere(n); else if (k === 'er') erase(n); };
    });
  }
  function refresh(){ document.querySelectorAll('.ct-slots-body').forEach(draw); tag(); }
  function tag(){
    const m = meta(), el = document.getElementById('ctSlotsLandingBtn');
    if (el) el.textContent = '💾 Save Slots · ' + nameOf(m, m.active);
  }
  function logPanel(){
    if (document.getElementById('ctSlotsPanel')) return;
    const anchor = document.getElementById('ctGroupPanel') || document.getElementById('ctDifficultyPanel') || document.getElementById('ctSnapshotsPanel');
    if (!anchor) return;
    const p = document.createElement('div'); p.className = 'panel'; p.id = 'ctSlotsPanel';
    p.innerHTML = '<div class="panel-title">💾 Save slots</div><div class="ct-slots-body"></div>';
    anchor.insertAdjacentElement('afterend', p); draw(p.querySelector('.ct-slots-body'));
  }
  function landing(){
    if (document.getElementById('ctSlotsLanding')) return;
    const anchor = document.getElementById('v24SaveState');
    if (!anchor) return;
    const d = document.createElement('div'); d.id = 'ctSlotsLanding'; d.style.cssText = 'margin:6px 0;text-align:center;';
    d.innerHTML = '<button class="btn btn-small" id="ctSlotsLandingBtn" type="button"></button><div class="ct-slots-body" id="ctSlotsLandingBody" style="display:none;text-align:left;margin-top:8px;"></div>';
    anchor.insertAdjacentElement('afterend', d);
    const btn = d.querySelector('#ctSlotsLandingBtn'), body = d.querySelector('#ctSlotsLandingBody');
    btn.onclick = function(){ const on = body.style.display === 'none'; body.style.display = on ? 'block' : 'none'; if (on) draw(body); };
    tag();
  }
  window.addEventListener('load', function(){ setTimeout(function(){
    try { landing(); logPanel(); } catch (e) {}
    const oldGo = window.goScreen;
    if (typeof oldGo === 'function' && !oldGo.__slots) {
      window.goScreen = function(name){ const r = oldGo.apply(this, arguments); if (name === 'log') setTimeout(function(){ try { logPanel(); const b = document.querySelector('#ctSlotsPanel .ct-slots-body'); if (b) draw(b); } catch (e) {} }, 60); return r; };
      window.goScreen.__slots = true;
    }
  }, 600); });
})();
