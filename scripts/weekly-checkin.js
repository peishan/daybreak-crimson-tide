// Weekly check-in: the daily login reward becomes a seven-day calendar. Each day pays something different, day 7 is the Captain's Chest,
// and nothing is paid until the player taps Check in. Sits on top of the existing login streak (prepareLoginRewards keeps counting days,
// streak shields still bridge a missed day); only the claim and its display are replaced.
(function(){
  if (typeof window.claimDailyReward !== 'function' || typeof window.loginRewardsHTML !== 'function') return;
  const MAX_SHIELDS = 3;
  // gold/xp scale with the number of full weeks kept (+15% a week, to 2.5x); items are fixed
  const DAYS = [
    { icon: '🪙', name: 'Coin purse',      gold: 80,  xp: 0,   items: {} },
    { icon: '📘', name: 'Lesson',     gold: 0,   xp: 150, items: {} },
    { icon: '🧪', name: 'Medic kit',     gold: 40,  xp: 0,   items: { health_potion: 2 } },
    { icon: '💰', name: 'Strongbox',       gold: 200, xp: 60,  items: {} },
    { icon: '🔮', name: 'Draught',  gold: 0,   xp: 150, items: { mana_potion: 2 } },
    { icon: '🛡️', name: 'Shield',   gold: 100, xp: 0,   items: {}, shield: 1 },
    { icon: '🏆', name: 'Chest', gold: 500, xp: 400, items: { health_potion: 1, mana_potion: 1 }, shield: 1, big: true }
  ];
  const ITEM_NAMES = { health_potion: 'Health Potion', mana_potion: 'Mana Potion' };
  function streakNow(){ return Math.max(1, Number(game.loginStreak || 1)); }
  function dayOf(streak){ return ((streak - 1) % 7); }                    // 0..6
  function mult(streak){ return 1 + 0.15 * Math.min(10, Math.floor((streak - 1) / 7)); }
  function reward(streak){
    const d = DAYS[dayOf(streak)], m = mult(streak);
    return { d: d, gold: Math.round(d.gold * m), xp: Math.round(d.xp * m), items: d.items, shield: d.shield || 0 };
  }
  window.ctCheckinReward = reward;
  function log(){ game.checkinDays = game.checkinDays || {}; return game.checkinDays; }
  function prune(s){ const L = log(); Object.keys(L).forEach(function(k){ if (Number(k) < s - 16) delete L[k]; }); }
  function rewardLine(r){
    const bits = [];
    if (r.gold) bits.push('+' + r.gold + 'g');
    if (r.xp) bits.push('+' + r.xp + ' XP');
    Object.keys(r.items).forEach(function(k){ bits.push('+' + r.items[k] + ' ' + (ITEM_NAMES[k] || k)); });
    if (r.shield) bits.push('+1 🛡️ Shield');
    return bits.join(' · ');
  }

  window.claimDailyReward = function(){
    prepareLoginRewards();
    if (game.dailyRewardClaimed) { toast('Already checked in today. Come back tomorrow.'); return; }
    const s = streakNow(), r = reward(s), L = log();
    game.dailyRewardClaimed = true; L[s] = realDateKey(); prune(s);       // recorded first: a double tap or a reload cannot pay twice
    try { if (typeof saveGameQuiet === 'function') saveGameQuiet(); } catch (e) {}
    game.gold += r.gold; if (r.xp) gainXP(r.xp);
    game.consumables = game.consumables || {};
    Object.keys(r.items).forEach(function(k){ game.consumables[k] = (game.consumables[k] || 0) + r.items[k]; });
    let shieldTxt = '';
    if (r.shield) {
      game.streakShields = Number(game.streakShields || 0);
      if (game.streakShields < MAX_SHIELDS) { game.streakShields += 1; shieldTxt = ' +1 🛡️ Shield'; }
      else { game.gold += 150; shieldTxt = ' (shields full: +150g instead)'; }
    }
    if (dayOf(s) === 6) game.weeklyRewardClaimedStreak = s;
    window.__checkinFresh = s;
    logEvent('🎁 Day ' + (dayOf(s) + 1) + ' check-in, ' + r.d.name + ': ' + rewardLine(r) + shieldTxt + '. Streak ' + s + '.', 'gold');
    toast((r.d.big ? '🏆 ' : '🎁 ') + 'Day ' + (dayOf(s) + 1) + ': ' + rewardLine(r) + shieldTxt);
    try { saveGame(); } catch (e) {}
    try { renderTavern(); } catch (e) {}
    try { updateUI(); } catch (e) {}
    try { renderLandingV24(); renderAFKWelcome(); } catch (e) {}
    try { if (typeof window.renderQuestTrackerWidget === 'function') window.renderQuestTrackerWidget(); } catch (e) {}
  };

  function style(){
    if (document.getElementById('ctCheckinCss')) return;
    const st = document.createElement('style'); st.id = 'ctCheckinCss';
    st.textContent = '.ctci{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:4px;margin:8px 0}'
      + '.ctci .d{border:1px solid rgba(255,255,255,.18);border-radius:8px;padding:5px 1px 4px;text-align:center;background:rgba(0,0,0,.18);min-width:0;position:relative}'
      + '.ctci .d b{display:block;font-size:.6rem;letter-spacing:.04em;opacity:.7;font-weight:600}'
      + '.ctci .d i{display:block;font-style:normal;font-size:1.15rem;line-height:1.5}'
      + '.ctci .d small{display:block;font-size:.55rem;opacity:.75;line-height:1.15;padding:0 1px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}'
      + '.ctci .d.done{opacity:.55;background:rgba(80,160,100,.18)}'
      + '.ctci .d.done:after{content:"✓";position:absolute;top:1px;right:3px;font-size:.7rem;color:#7bd28f}'
      + '.ctci .d.missed{opacity:.35}'
      + '.ctci .d.today{border-color:var(--gold,#e0b552);box-shadow:0 0 0 1px var(--gold,#e0b552),0 0 10px rgba(224,181,82,.45);animation:ctciPulse 1.6s ease-in-out infinite}'
      + '.ctci .d.today.done{animation:none;box-shadow:none;border-color:rgba(123,210,143,.6)}'
      + '.ctci .d.big{grid-column:auto;border-color:rgba(224,181,82,.6)}'
      + '.ctci .d.fresh{animation:ctciStamp .7s cubic-bezier(.2,1.6,.4,1)}'
      + '@keyframes ctciPulse{50%{box-shadow:0 0 0 1px var(--gold,#e0b552),0 0 18px rgba(224,181,82,.8)}}'
      + '@keyframes ctciStamp{0%{transform:scale(1.6) rotate(-8deg);opacity:0}100%{transform:none;opacity:1}}'
      + '@media (prefers-reduced-motion:reduce){.ctci .d.today,.ctci .d.fresh{animation:none}}';
    document.head.appendChild(st);
  }

  // the calendar and the lines around it; the button is added by the panel (or by the popup, which has its own)
  function calendarParts(){
    prepareLoginRewards(); style();
    const s = streakNow(), td = dayOf(s), claimed = !!game.dailyRewardClaimed, L = log();
    const cells = DAYS.map(function(d, i){
      const sn = s - td + i;                                            // the streak number this cell stands for
      let cls = 'd';
      if (i < td) cls += (L[sn] || sn < 1) ? ' done' : ' missed';
      else if (i === td) { cls += ' today' + (claimed ? ' done' : ''); if (claimed && window.__checkinFresh === s) cls += ' fresh'; }
      if (d.big) cls += ' big';
      const r = reward(sn < 1 ? s : sn);
      return '<div class="' + cls + '" title="' + d.name + ': ' + rewardLine(r).replace(/"/g, '') + '"><b>DAY ' + (i + 1) + '</b><i>' + d.icon + '</i><small>' + d.name + '</small></div>';
    }).join('');
    const rt = reward(s), next = reward(s + 1), shields = Number(game.streakShields || 0);
    return {
      s: s, td: td, claimed: claimed,
      head: '<div style="font-size:.82rem;line-height:1.5;"><strong>🔥 Streak: ' + s + ' day' + (s === 1 ? '' : 's') + '</strong> <span style="opacity:.7;">· Week ' + (Math.floor((s - 1) / 7) + 1) + '</span></div>',
      cells: '<div class="ctci">' + cells + '</div>',
      line: '<div style="font-size:.8rem;line-height:1.45;">' + (claimed
        ? '<span style="opacity:.85;">✓ Checked in. Tomorrow: <strong>' + next.d.icon + ' ' + next.d.name + '</strong> (' + rewardLine(next) + ')</span>'
        : 'Today: <strong>' + rt.d.icon + ' ' + rt.d.name + '</strong> (' + rewardLine(rt) + ')') + '</div>',
      foot: '<div style="font-size:.7rem;opacity:.7;margin-top:6px;">🛡️ Streak Shields ' + shields + '/' + MAX_SHIELDS + ': one covers a missed day. Day 6 and Day 7 each give one. Rewards grow 15% each week you keep the streak.</div>'
    };
  }
  window.loginRewardsHTML = function(){
    const p = calendarParts();
    return p.head + p.cells + p.line
      + '<button class="btn btn-success btn-small" style="margin-top:8px;" onclick="claimDailyReward()" ' + (p.claimed ? 'disabled' : '') + '>'
      + (p.claimed ? '✓ Checked in' : '🎁 Check in · Day ' + (p.td + 1)) + '</button>' + p.foot;
  };

  // ---- the popup after Continue Voyage: the calendar, with Check in and Later. Once a day while it is unclaimed. ----
  let popupPending = false;
  function popupOpen(){ const o = document.getElementById('modalOverlay'); return !!(o && o.classList.contains('active')); }
  window.ctCheckinPopup = function(){
    if (typeof showModal !== 'function') return false;
    const p = calendarParts(); if (p.claimed) return false;
    showModal('🗓️ Weekly check-in', p.head + p.cells + p.line + p.foot, [
      { text: '🎁 Check in · Day ' + (p.td + 1), action: function(){
        window.claimDailyReward();
        const q = calendarParts();
        showModal('🗓️ Checked in', q.head + q.cells + q.line, [{ text: '⛵ Continue voyage', action: function(){ closeModal(); } }]);
      } },
      { text: 'Later', action: function(){ closeModal(); } }
    ]);
    return true;
  };
  // after the voyage is loaded: wait for the screen, then for any popup already open (What's new, an AFK welcome, a story popup) to be closed first
  function schedulePopup(){
    if (popupPending) return;
    popupPending = true;
    let tries = 0;
    const tick = function(){
      tries++;
      try {
        if (typeof gameSessionActive !== 'undefined' && !gameSessionActive) { if (tries < 30) setTimeout(tick, 600); else popupPending = false; return; }
        if (game.inCombat || popupOpen()) { if (tries < 40) setTimeout(tick, 800); else popupPending = false; return; }
        popupPending = false; window.ctCheckinPopup();
      } catch (e) { popupPending = false; }
    };
    setTimeout(tick, 1800);
  }
  if (typeof window.landingPrimaryAction === 'function') {
    const oldAction = window.landingPrimaryAction;
    window.landingPrimaryAction = function(){
      const saved = typeof hasSavedVoyage === 'function' && hasSavedVoyage();
      const r = oldAction.apply(this, arguments);
      if (saved) schedulePopup();
      return r;
    };
  }
  try { if (typeof renderLoginRewards === 'function') renderLoginRewards(); } catch (e) {}
})();
