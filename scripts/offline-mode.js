// Offline & Sync: for a weak or missing connection.
//
// The game already opens and plays with no connection (the service worker keeps the app and every page of code, and the game saves on this
// device first). This adds the three things that were missing:
//   1. a small "Offline" notice while there is no connection, and "Back online" when it returns, so it is clear the game is still saving;
//   2. "Save art for offline" (Log screen, above the GitHub Gist Backup): downloads the art in groups, with progress, a pause when the
//      connection drops, and a resume (files already saved are skipped). The list is offline-pack.json (tools/make-offline-pack.js).
//      Art you open is also kept automatically; this only gets it ahead of time. Videos and music are never part of it;
//   3. a switch for automatic backup, which copies the save to the Gist when a connection is available (the logic lives with the backup, in
//      arc9-and-systems.js, as window.ctAutoBackup, and only ever uploads when that cannot lose progress).
// Nothing here touches the save.
(function () {
  'use strict';
  const RUNTIME = 'crimson-tide-runtime';
  const MB = 1048576;
  let pack = null, packErr = '', running = null, starting = false, stopAsked = false, wentOffline = false, again = false;

  const q = function (id) { return document.getElementById(id); };
  const esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  const mbText = function (b) { return b >= 10 * MB ? Math.round(b / MB) + ' MB' : (b / MB).toFixed(1) + ' MB'; };
  const say = function (m) { try { if (typeof toast === 'function') toast(m, 3200); } catch (e) {} };
  const urlOf = function (path) { return path.split('/').map(encodeURIComponent).join('/'); };
  const isOnline = function () { return navigator.onLine !== false; };

  // ---- 1. the connection notice ----
  function banner(text, cls) {
    let b = q('ctNetBanner');
    if (!b) {
      b = document.createElement('div'); b.id = 'ctNetBanner'; b.setAttribute('role', 'status'); b.setAttribute('aria-live', 'polite');
      b.style.cssText = 'position:fixed;left:50%;top:calc(env(safe-area-inset-top,0px) + 4px);transform:translateX(-50%);z-index:99990;max-width:92vw;padding:3px 12px;border-radius:999px;font-size:.72rem;line-height:1.35;pointer-events:none;border:1px solid rgba(232,197,71,.5);box-shadow:0 2px 10px rgba(0,0,0,.45);transition:opacity .3s;text-align:center;';
      document.body.appendChild(b);
    }
    b.className = cls;
    b.style.background = cls === 'offline' ? 'rgba(60,25,25,.94)' : 'rgba(18,52,40,.94)';
    b.style.color = cls === 'offline' ? '#ffd9a8' : '#bff0cf';
    b.textContent = text; b.style.opacity = '1'; b.style.display = 'block';
    return b;
  }
  function hideBanner() { const b = q('ctNetBanner'); if (b) { b.style.opacity = '0'; setTimeout(function () { if (b.style.opacity === '0') b.style.display = 'none'; }, 350); } }
  let backTimer = null;
  function onOffline() {
    wentOffline = true; clearTimeout(backTimer);
    banner('📴 Offline · your game keeps saving on this device', 'offline');
    refreshPanel();
  }
  function onOnline() {
    refreshPanel();
    if (!wentOffline) return;
    wentOffline = false;
    banner('✅ Back online', 'online');
    clearTimeout(backTimer); backTimer = setTimeout(hideBanner, 3200);
  }
  window.addEventListener('offline', onOffline);
  window.addEventListener('online', onOnline);

  // ---- 2. saving art for offline ----
  async function loadPack() {
    if (pack) return pack;
    try {
      const res = await fetch('offline-pack.json', { cache: 'no-cache' });
      if (!res.ok) throw new Error('status ' + res.status);
      pack = await res.json(); packErr = '';
    } catch (e) {
      packErr = isOnline() ? 'The list of art could not be loaded. Try again in a moment.' : 'Connect once to load the list of art, then it works offline too.';
    }
    return pack;
  }
  async function savedPaths() {
    const set = new Set();
    try {
      for (const k of await caches.keys()) {
        if (k.indexOf('crimson-tide-') !== 0) continue;   // only this app's own caches count as saved art (other apps on this origin keep theirs)
        const c = await caches.open(k);
        (await c.keys()).forEach(function (r) { try { set.add(decodeURIComponent(new URL(r.url).pathname).replace(/^\//, '')); } catch (e) {} });
      }
    } catch (e) {}
    return set;
  }
  function groupState(g, have) {
    let n = 0, left = 0;
    g.files.forEach(function (f) { if (have.has(f[0])) n++; else left += f[1]; });
    return { saved: n, total: g.files.length, leftBytes: left };
  }

  // one download at a time, also for a double tap before the first one has started
  async function savePack(id, opts) {
    if (running || starting) return { busy: true };
    starting = true; stopAsked = false;
    try { return await doSave(id, opts || {}); } finally { starting = false; }
  }
  async function doSave(id, opts) {
    const p = await loadPack(); if (!p) { refreshPanel(); return { error: packErr }; }
    const g = p.groups.filter(function (x) { return x.id === id; })[0]; if (!g) return { error: 'unknown group' };
    if (!('caches' in window)) { say('This browser cannot save art for offline.'); return { error: 'no cache api' }; }
    const have = await savedPaths();
    let todo = g.files.filter(function (f) { return !have.has(f[0]); });
    if (opts.limit) todo = todo.slice(0, opts.limit);
    const need = todo.reduce(function (n, f) { return n + f[1]; }, 0);
    try {
      if (navigator.storage && navigator.storage.estimate) {
        const e = await navigator.storage.estimate();
        if (e && e.quota && (e.usage || 0) + need > e.quota * 0.9) { say('Not enough free space on this device for ' + mbText(need) + '.'); return { error: 'space' }; }
      }
      if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function () {});
    } catch (e) {}
    const job = running = { id: id, done: 0, failed: 0, bytes: 0, total: todo.length, cancel: stopAsked, paused: false };
    refreshPanel();
    let next = 0;
    const waitOnline = function () { return new Promise(function (res) { if (isOnline()) return res(); job.paused = true; refreshPanel(); const f = function () { window.removeEventListener('online', f); job.paused = false; res(); }; window.addEventListener('online', f); }); };
    async function one(f) {
      for (let attempt = 0; attempt < 3 && !job.cancel; attempt++) {
        if (!isOnline()) await waitOnline();
        try {
          const res = await fetch(urlOf(f[0]));   // the service worker stores it as it passes through
          if (!res.ok) throw new Error('status ' + res.status);
          await res.blob();
          job.done++; job.bytes += f[1]; return;
        } catch (e) { await new Promise(function (r) { setTimeout(r, 700 * (attempt + 1)); }); }
      }
      if (!job.cancel) job.failed++;
    }
    async function worker() { while (!job.cancel && next < todo.length) { const f = todo[next++]; await one(f); if (job.done % 8 === 0) refreshPanel(); } }
    await Promise.all([worker(), worker(), worker()]);
    running = null;
    refreshPanel();
    if (job.cancel) say('Stopped. What was saved stays saved; press Save again to carry on.');
    else if (job.failed) say(job.failed + ' file' + (job.failed === 1 ? '' : 's') + ' could not be saved. Press Save again to retry them.');
    else say('Saved for offline: ' + g.label + '.');
    return { done: job.done, failed: job.failed, cancelled: job.cancel };
  }
  window.ctOfflineSave = savePack;
  window.ctOfflineCancel = function () { if (running || starting) stopAsked = true; if (running) running.cancel = true; };   // also counts when pressed just before the download has begun

  function confirmBig(g, st, go) {
    if (typeof showModal !== 'function') { if (window.confirm('Save ' + mbText(st.leftBytes) + ' for offline?')) go(); return; }
    showModal('Save ' + mbText(st.leftBytes) + ' for offline?', '<div style="font-size:.86rem;line-height:1.5;">' + esc(g.label) + ': ' + (st.total - st.saved) + ' pictures, about ' + esc(mbText(st.leftBytes)) + '. Best on Wi-Fi. It can be stopped and resumed, and anything already saved is skipped.</div>',
      [{ text: 'Save', action: function () { try { closeModal(); } catch (e) {} go(); } }, { text: 'Not now', action: function () { try { closeModal(); } catch (e) {} } }]);
  }
  window.ctOfflineClear = function () {
    const go = async function () { try { await caches.delete(RUNTIME); } catch (e) {} say('Saved art cleared. It will be saved again as you open it.'); refreshPanel(); };
    if (typeof showModal !== 'function') { go(); return; }
    showModal('Clear saved art?', '<div style="font-size:.86rem;line-height:1.5;">This removes the art kept on this device for offline use. Your game and backups are not touched. Art you open is saved again, and the game itself keeps working offline.</div>',
      [{ text: 'Clear', action: function () { try { closeModal(); } catch (e) {} go(); } }, { text: 'Cancel', action: function () { try { closeModal(); } catch (e) {} } }]);
  };

  // ---- the panel ----
  function buildPanel() {
    if (q('ctOfflinePanel')) return;
    const push = q('gistPushBtn'); const host = push && push.closest('.panel'); if (!host) return;
    const el = document.createElement('div'); el.className = 'panel'; el.id = 'ctOfflinePanel';
    el.innerHTML = '<div class="panel-title">📶 Offline &amp; Sync</div><div id="ctOffBody"></div>';
    host.parentNode.insertBefore(el, host);
    el.addEventListener('click', function (ev) {
      const b = ev.target.closest('[data-off]'); if (!b) return;
      const act = b.getAttribute('data-off'), id = b.getAttribute('data-id');
      if (act === 'save') {
        loadPack().then(function (p) {
          if (!p) return refreshPanel();
          const g = p.groups.filter(function (x) { return x.id === id; })[0]; if (!g) return;
          savedPaths().then(function (have) { const st = groupState(g, have); if (st.leftBytes > 150 * MB) confirmBig(g, st, function () { savePack(id); }); else savePack(id); });
        });
      } else if (act === 'cancel') window.ctOfflineCancel();
      else if (act === 'clear') window.ctOfflineClear();
      else if (act === 'now') { setAutoLine('Checking…'); if (typeof window.ctAutoBackup === 'function') window.ctAutoBackup('now'); }
    });
    el.addEventListener('change', function (ev) {
      if (ev.target && ev.target.id === 'ctAutoBackupOn' && typeof window.ctSetAutoBackup === 'function') { window.ctSetAutoBackup(ev.target.checked); refreshPanel(); }
    });
    refreshPanel();
  }
  function setAutoLine(t) { const a = q('ctAutoLine'); if (a) a.textContent = t; }
  window.addEventListener('ct-auto-backup', function (ev) {
    refreshPanel();
    const d = ev && ev.detail; if (d && d.code === 'done') say('☁️ Save backed up.');
    if (d && d.code === 'ahead') say('☁️ The backup has newer progress. Nothing was overwritten.');
  });

  let refreshing = false;
  async function refreshPanel() {
    const body = q('ctOffBody'); if (!body) return; if (refreshing) { again = true; return; } refreshing = true;
    try {
      const sw = 'serviceWorker' in navigator && navigator.serviceWorker.controller;
      const p = pack || await loadPack();
      const have = p ? await savedPaths() : new Set();
      let est = '';
      try { if (navigator.storage && navigator.storage.estimate) { const e = await navigator.storage.estimate(); if (e && e.quota) est = 'Saved on this device: ' + mbText(e.usage || 0) + ' of about ' + mbText(e.quota) + ' available.'; } } catch (e) {}
      const auto = typeof window.ctAutoBackupEnabled === 'function' && window.ctAutoBackupEnabled();
      const st = typeof window.ctAutoBackupState === 'function' ? window.ctAutoBackupState() : null;
      let h = '<div style="font-size:.78rem;opacity:.85;line-height:1.5;margin-bottom:8px;">' + (isOnline() ? '🟢 Online' : '🔴 Offline') + ' · ' + (sw ? 'The game is saved on this device and opens without a connection.' : 'Open the game once with a connection, then reload, so it can be kept for offline play.') + ' Your progress always saves on this device first.</div>';
      h += '<label style="display:flex;align-items:flex-start;gap:9px;font-size:.85rem;cursor:pointer;margin-bottom:4px;"><input id="ctAutoBackupOn" type="checkbox"' + (auto ? ' checked' : '') + ' style="margin-top:3px;"> <span>☁️ Back up automatically when a connection is available</span></label>';
      h += '<div style="font-size:.72rem;opacity:.75;line-height:1.45;margin:0 0 10px 26px;">Uses the token and Gist ID saved below. It runs when the connection returns, when the game opens and every 15 minutes. It only uploads, and never replaces a backup that has progress this device lacks. <span id="ctAutoLine">' + esc(st && st.text ? st.text : (auto ? '' : 'Off.')) + '</span> ' + (auto ? '<button class="btn btn-small" data-off="now" style="padding:2px 8px;">Back up now</button>' : '') + '</div>';
      h += '<div style="font-size:.8rem;color:var(--gold);margin:6px 0 4px;">Save art for offline</div>';
      h += '<div style="font-size:.72rem;opacity:.75;line-height:1.45;margin-bottom:6px;">Art you open is kept automatically. These download it ahead of time, so it is there with a weak or no connection. Pictures only, no videos or music.</div>';
      if (!p) h += '<div style="font-size:.76rem;opacity:.8;">' + esc(packErr || 'Loading…') + '</div>';
      else p.groups.forEach(function (g) {
        const s = groupState(g, have), full = s.saved >= s.total, mine = running && running.id === g.id;
        h += '<div style="display:flex;align-items:center;gap:8px;margin:5px 0;"><div style="flex:1;min-width:0;"><div style="font-size:.82rem;">' + esc(g.label) + '</div><div style="font-size:.7rem;opacity:.7;">' + (mine ? ('Saving ' + running.done + ' of ' + running.total + (running.paused ? ' · waiting for a connection' : '') + (running.failed ? ' · ' + running.failed + ' to retry' : '')) : (full ? '✅ All saved (' + s.total + ')' : s.saved + ' of ' + s.total + ' saved · ' + esc(mbText(s.leftBytes)) + ' to go')) + '</div>' +
          (mine ? '<div style="height:4px;border-radius:3px;background:rgba(255,255,255,.15);margin-top:3px;"><div style="height:4px;border-radius:3px;background:var(--gold);width:' + Math.round(100 * (running.done + running.failed) / Math.max(1, running.total)) + '%;"></div></div>' : '') + '</div>' +
          (mine ? '<button class="btn btn-small" data-off="cancel">Stop</button>' : (full ? '' : '<button class="btn btn-small btn-success" data-off="save" data-id="' + esc(g.id) + '"' + (running ? ' disabled' : '') + '>' + (s.saved ? 'Resume' : 'Save') + '</button>')) + '</div>';
      });
      if (est) h += '<div style="font-size:.7rem;opacity:.65;margin-top:6px;">' + esc(est) + ' <button class="btn btn-small" data-off="clear" style="padding:2px 8px;margin-left:4px;">Clear saved art</button></div>';
      body.innerHTML = h;
    } catch (e) {}
    refreshing = false;
    if (again) { again = false; refreshPanel(); }
  }
  window.ctOfflineRefresh = refreshPanel;

  // keep the panel current when the Log screen is opened
  const oldGo = window.goScreen;
  if (typeof oldGo === 'function') window.goScreen = function () { const r = oldGo.apply(this, arguments); try { buildPanel(); refreshPanel(); } catch (e) {} return r; };
  const start = function () { buildPanel(); if (!isOnline()) onOffline(); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
