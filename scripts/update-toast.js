(function(){
  // -------------------------------------------------------------------
  // "A new update is available". When a new service worker takes over an already-running game, the page used to reload itself on the spot, which
  // could cut in on a fight, a story popup or a trade. Now a small banner asks instead: Refresh now (saves first, then reloads) or Later.
  //   * Only an UPDATE asks. A first install, which has no earlier worker, never does (scripts/clan-settlement-and-sw.js decides that).
  //   * Refresh waits while a fight is on: the banner stays and says to finish it first.
  //   * Later hides the banner for this visit. The new files are already cached, so the next launch simply opens on the new build.
  //   * Long sessions: the page asks for a newer sw.js every 30 minutes and when the tab comes back to the front, so an open tab hears about updates too.
  // -------------------------------------------------------------------
  let shown = false;
  function bar(){ return document.getElementById('ctUpdateBar'); }
  window.ctReloadNow = function(){ location.reload(); };
  window.ctUpdateRefresh = function(){
    try { if (typeof game !== 'undefined' && game && game.inCombat && !game.combatResolved) { if (typeof toast === 'function') toast('Finish the fight first, then refresh.', 3200); return; } } catch (e) {}
    try { if (typeof saveGame === 'function') saveGame(); else if (typeof saveGameQuiet === 'function') saveGameQuiet(); } catch (e) {}
    window.ctReloadNow();
  };
  window.ctUpdateLater = function(){ const b = bar(); if (b) b.style.display = 'none'; };
  window.ctUpdateAvailable = function(){
    if (shown && bar()) { bar().style.display = 'flex'; return; }
    shown = true;
    const b = document.createElement('div');
    b.id = 'ctUpdateBar'; b.setAttribute('role', 'status'); b.setAttribute('aria-live', 'polite');
    b.style.cssText = 'position:fixed;top:calc(env(safe-area-inset-top,0px) + 8px);left:50%;transform:translateX(-50%);z-index:1250;display:flex;align-items:center;gap:10px;flex-wrap:wrap;justify-content:center;width:max-content;max-width:94vw;box-sizing:border-box;padding:9px 14px;border-radius:12px;background:rgba(8,20,36,.96);border:1px solid var(--gold,#e0b552);color:var(--parchment,#f2e6cc);font-size:.86rem;box-shadow:0 8px 28px rgba(0,0,0,.45);';
    b.innerHTML = '<span>🔄 <strong>A new update is available.</strong></span>'
      + '<span style="display:flex;gap:6px;"><button class="btn btn-small btn-success" onclick="ctUpdateRefresh()">Refresh now</button><button class="btn btn-small" onclick="ctUpdateLater()">Later</button></span>';
    document.body.appendChild(b);
  };
  // keep an open tab checking for a newer sw.js
  if ('serviceWorker' in navigator) {
    const check = function(){ try { navigator.serviceWorker.getRegistration().then(function(r){ if (r) r.update().catch(function(){}); }).catch(function(){}); } catch (e) {} };
    setInterval(check, 30 * 60 * 1000);
    document.addEventListener('visibilitychange', function(){ if (document.visibilityState === 'visible') check(); });
  }
})();
