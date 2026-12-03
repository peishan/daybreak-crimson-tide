(function(){
  // -------------------------------------------------------------------
  // SAVE SNAPSHOTS: an in-browser safety net against a bad update or an accident, on top of the exported files and the Gist backup.
  //   * Loads before the game, so it copies the save exactly as the PREVIOUS session left it, before any migration or new code touches it.
  //   * Keeps the last few snapshots: one per day, plus one the first time a new build runs ("before update to V…").
  //   * Stored in IndexedDB, not localStorage: a late-game save can be several million characters and localStorage holds only about 5 million in
  //     total, so copies there would have crowded out the save itself.
  //   * Log screen > "Recent saves" lists them with a Restore button (it snapshots the current save first, so a restore can be undone too).
  // Snapshots live only in this browser. They do not replace Export or the Gist backup, which survive clearing site data.
  // -------------------------------------------------------------------
  const KEY = 'daybreak_crimson_tide_v2', DB = 'ct_save_snapshots', STORE = 'snaps', KEEP = 5, MAX_CHARS = 8000000;
  let earlyRaw = null, lastBuild = null;
  try { earlyRaw = localStorage.getItem(KEY); lastBuild = localStorage.getItem('ct_last_build'); } catch (e) {}

  function open(){
    return new Promise(function(res, rej){
      if (!window.indexedDB) return rej(new Error('no indexedDB'));
      const rq = indexedDB.open(DB, 1);
      rq.onupgradeneeded = function(){ rq.result.createObjectStore(STORE, { keyPath: 'ts' }); };
      rq.onsuccess = function(){ res(rq.result); };
      rq.onerror = function(){ rej(rq.error); };
    });
  }
  function tx(db, mode, fn){ return new Promise(function(res, rej){ const t = db.transaction(STORE, mode), s = t.objectStore(STORE), r = fn(s); t.oncomplete = function(){ res(r && r.result); }; t.onerror = t.onabort = function(){ rej(t.error); }; }); }
  function list(){ return open().then(function(db){ return tx(db, 'readonly', function(s){ return s.getAll(); }); }).then(function(a){ return (a || []).sort(function(x, y){ return y.ts - x.ts; }); }); }
  function dayKey(ts){ const d = new Date(ts); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); }
  function summary(raw){
    try { const g = JSON.parse(raw); return { level: (typeof xpForLevel === 'function' && g.xpTotal != null) ? null : null, gold: g.gold, day: g.day, xp: g.xpTotal }; } catch (e) { return {}; }
  }
  function add(raw, label){
    if (!raw || raw.length > MAX_CHARS) return Promise.resolve(false);
    return list().then(function(all){
      if (all[0] && all[0].raw === raw) return false;               // nothing changed since the last snapshot
      return open().then(function(db){
        const rec = { ts: Date.now(), label: (label || '') + (window.__ctSlot > 1 ? ' · slot ' + window.__ctSlot : ''), size: raw.length, build: lastBuild || '', raw: raw, info: summary(raw) };
        return tx(db, 'readwrite', function(s){ s.put(rec); all.slice(KEEP - 1).forEach(function(o){ s.delete(o.ts); }); return {}; }).then(function(){ return true; });
      });
    }).catch(function(){ return false; });
  }
  window.ctSnapshotNow = function(label){ try { return add(localStorage.getItem(KEY), label || 'manual'); } catch (e) { return Promise.resolve(false); } };

  // the daily snapshot, taken from the save as it was before this session touched it
  if (earlyRaw) list().then(function(all){
    if (!all[0] || dayKey(all[0].ts) !== dayKey(Date.now())) add(earlyRaw, 'daily');
  }).catch(function(){});

  // once the page (and so the build number) is known: a new build gets its own "before update" snapshot, and the current build is remembered
  window.addEventListener('load', function(){
    setTimeout(function(){
      try {
        const b = window.__CT_BUILD__ || '';
        if (b && earlyRaw && lastBuild && lastBuild !== b) add(earlyRaw, 'before update to ' + b);
        if (b) localStorage.setItem('ct_last_build', b);
      } catch (e) {}
    }, 1500);
    addPanel();
  });

  // ---- the "Recent saves" panel on the Log screen ----
  function esc(s){ return String(s == null ? '' : s).replace(/[&<>"]/g, function(c){ return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function fmt(ts){ const d = new Date(ts); return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) + ' ' + d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' }); }
  function render(box){
    list().then(function(all){
      if (!all.length) { box.innerHTML = '<p style="font-size:.78rem;opacity:.75;">No snapshots yet. One is taken the first time you open the game each day, and before the first run of a new update.</p>'; return; }
      box.innerHTML = all.map(function(s){
        const i = s.info || {};
        return '<div style="display:flex;gap:8px;align-items:center;justify-content:space-between;padding:6px 0;border-top:1px solid rgba(232,197,71,.15);font-size:.8rem;">' +
          '<div><b>' + esc(fmt(s.ts)) + '</b> · ' + esc(s.label) + '<br><span style="opacity:.7;">' + (i.gold != null ? esc(Number(i.gold).toLocaleString()) + ' gold · ' : '') + (i.day != null ? 'day ' + esc(i.day) + ' · ' : '') + Math.round(s.size / 1000) + 'k' + (s.build ? ' · ' + esc(String(s.build).split(' · ')[0]) : '') + '</span></div>' +
          '<button class="btn btn-small" data-ts="' + s.ts + '">Restore</button></div>';
      }).join('');
      box.querySelectorAll('button[data-ts]').forEach(function(b){ b.onclick = function(){ restore(Number(b.dataset.ts), all); }; });
    }).catch(function(){ box.innerHTML = '<p style="font-size:.78rem;opacity:.75;">Snapshots are not available in this browser.</p>'; });
  }
  function restore(ts, all){
    const s = all.find(function(x){ return x.ts === ts; }); if (!s) return;
    if (!confirm('Restore the save from ' + fmt(s.ts) + ' (' + s.label + ')? Your current progress is snapshotted first, so you can switch back.')) return;
    window.ctSnapshotNow('before restoring ' + fmt(s.ts)).then(function(){
      try { if (typeof gameSessionActive !== 'undefined') gameSessionActive = false; } catch (e) {}   // stop the running game writing over it
      try { localStorage.setItem(KEY, s.raw); } catch (e) { alert('The browser refused to write the save (' + e.message + '). Nothing was changed.'); return; }
      location.reload();
    });
  }
  function addPanel(){
    const btn = document.querySelector('button[onclick="exportSave()"]'), anchor = btn && btn.closest('.panel');
    if (!anchor || document.getElementById('ctSnapshotsPanel')) return;
    const p = document.createElement('div'); p.className = 'panel'; p.id = 'ctSnapshotsPanel';
    p.innerHTML = '<div class="panel-title">🕑 Recent saves</div><p style="font-size:.78rem;opacity:.8;margin-bottom:6px;">Automatic copies of your save kept in this browser: one a day, and one before a new update first runs. If an update ever goes wrong, restore from here. (Export and the Gist backup are still your protection against clearing browser data.)</p><div id="ctSnapshotsList"></div>';
    anchor.insertAdjacentElement('afterend', p);
    const box = p.querySelector('#ctSnapshotsList'); render(box);
    // refresh when the Log screen is opened
    const oldGo = window.goScreen;
    if (typeof oldGo === 'function') window.goScreen = function(name){ const r = oldGo.apply(this, arguments); if (name === 'log') render(box); return r; };
  }
})();
