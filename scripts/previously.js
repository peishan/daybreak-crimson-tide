(function(){
  // -------------------------------------------------------------------
  // "PREVIOUSLY..." RECAP for the Crimson Horizon story. The sequel is now over 400 chapters, and a player who comes back after a few days (or one
  // who just wants to remember where things stand) gets the last few chapters they read, each with its own summary line, plus what to do next.
  //   * a "📖 Previously…" button on the Current Objective banner (sequel, once a few chapters are read);
  //   * it opens by itself once when a returning player has been away 3 days or more.
  // Uses only chapters already read, so it never spoils. Reads each chapter's existing summary (its "focus" line); nothing new is stored in the save.
  // -------------------------------------------------------------------
  const SHOW = 5, AWAY_DAYS = 3, SEEN = 'ct_last_seen';
  let gapDays = 0, offered = false;
  try { const last = Number(localStorage.getItem(SEEN) || 0); gapDays = last ? (Date.now() - last) / 86400000 : 0; } catch (e) {}
  function stamp(){ try { localStorage.setItem(SEEN, String(Date.now())); } catch (e) {} }
  stamp(); setInterval(stamp, 60000);
  document.addEventListener('visibilitychange', stamp); window.addEventListener('pagehide', stamp);

  function esc2(s){ return String(s == null ? '' : s).replace(/[&<>"]/g, function(c){ return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function recent(){
    const prog = game.comicProgressCrimsonHorizon || {}, side = window.CH_SIDE || {};
    return (window.CRIMSON_HORIZON_CHAPTERS || []).filter(function(c){ return prog[c.id] && !side[c.id]; }).slice(-SHOW);
  }
  function next(){
    try {
      const so = window.crimsonHorizonObjectiveState && window.crimsonHorizonObjectiveState();
      const ch = (window.CRIMSON_HORIZON_CHAPTERS || []).find(function(c){ return so === 'complete_crimson_horizon_chapter_' + c.id; });
      return ch ? ch.title : '';
    } catch (e) { return ''; }
  }
  window.openPreviously = function(){
    const r = recent();
    if (!r.length || typeof showModal !== 'function') return;
    const nx = next();
    const html = '<p style="font-size:.8rem;opacity:.8;margin-bottom:8px;">Where you left off, newest last.</p>' +
      r.map(function(c){ return '<div style="margin:8px 0;"><b>' + esc2(c.title) + '</b><br><span style="font-size:.84rem;opacity:.9;">' + esc2(c.focus) + '</span></div>'; }).join('') +
      (nx ? '<div style="margin-top:12px;padding-top:8px;border-top:1px solid rgba(232,197,71,.3);font-size:.84rem;"><b>Up next:</b> ' + esc2(nx) + '</div>' : '');
    showModal('📖 Previously…', html, [{ text: 'Close', action: function(){ if (typeof closeModal === 'function') closeModal(); } }]);
  };

  const oldGoal = window.renderMainGoal;
  window.renderMainGoal = function(){
    if (oldGoal) oldGoal.apply(this, arguments);
    try {
      const el = document.getElementById('mainGoalPanel');
      if (!el || !game.arc42Complete || recent().length < 3) return;
      if (!el.querySelector('.ct-previously')) el.insertAdjacentHTML('beforeend', '<div class="ct-previously" style="margin-top:6px;"><button class="btn btn-small" onclick="openPreviously()">📖 Previously…</button></div>');
      if (!offered && gapDays >= AWAY_DAYS && typeof gameSessionActive !== 'undefined' && gameSessionActive) {
        offered = true; setTimeout(window.openPreviously, 1200);
      }
    } catch (e) {}
  };
})();
