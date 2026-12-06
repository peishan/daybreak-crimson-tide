(function(){
  // -------------------------------------------------------------------
  // CAPTAIN'S TALENTS -- a handful of permanent perks you choose as you level, adapted from Legends of Daybreak's talent system. Three branches
  // (Trade, Sea, Command), fifteen talents, but only nine picks in all (a pick at levels 20, 40, 60, 80, 120, 160, 200, 260 and 320), so a build
  // is a real choice. A talent also has its own level; you cannot take it before then. The panel is on the Crew screen. Respeccing is free the
  // first time, then costs gold (25 a level).
  //
  //   Trade    Sharp Bargain / Fair Dealer / Market Legend (better buy and sell prices) · Quick Eye / Silver Tongue (the quay events)
  //   Sea      Fair Winds / Wind in the Sails (shorter voyages) · Storm Reader / Weather Eye (fewer hostile encounters) · Sea Legs (crew health)
  //   Command  Second Wind (a heal once a fight) · Steady Aim (attack and magic) · Rally (a little of everything) · Quick Study (more XP)
  //
  // Each effect is small on purpose; gear still matters more. Combat bonuses scale with level (a few percent of what typical gear gives).
  // State: game.talents = { picked: { id: true }, respecs: n }. Tune: TALENTS, PICK_LEVELS, RESPEC_PER_LEVEL.
  // -------------------------------------------------------------------
  const PICK_LEVELS = [20, 40, 60, 80, 120, 160, 200, 260, 320], RESPEC_PER_LEVEL = 25;
  const BRANCH = { trade: { name: 'Trade', icon: '💰' }, sea: { name: 'Sea', icon: '⛵' }, command: { name: 'Command', icon: '⚔️' } };
  const TALENTS = [
    { id: 'sharp_bargain', branch: 'trade', name: 'Sharp Bargain', icon: '🪙', lv: 20, desc: 'Buy goods 3% cheaper.', fx: { buyEdge: 0.03 } },
    { id: 'fair_dealer', branch: 'trade', name: 'Fair Dealer', icon: '⚖️', lv: 20, desc: 'Sell goods for 3% more.', fx: { sellEdge: 0.03 } },
    { id: 'quick_eye', branch: 'trade', name: 'Quick Eye', icon: '👁️', lv: 40, desc: '+2 to every skill check at the quay events.', fx: { eventBonus: 2 } },
    { id: 'silver_tongue', branch: 'trade', name: 'Silver Tongue', icon: '🗣️', lv: 140, desc: 'Quay events pay 15% more, and +2 to Charm checks.', fx: { eventPct: 0.15, charmBonus: 2 } },
    { id: 'market_legend', branch: 'trade', name: 'Market Legend', icon: '🏅', lv: 220, desc: 'Buy 3% cheaper and sell for 3% more, on top of the others.', fx: { buyEdge: 0.03, sellEdge: 0.03 } },
    { id: 'fair_winds', branch: 'sea', name: 'Fair Winds', icon: '🌬️', lv: 20, desc: 'Voyages of 3 days or more take a day less.', fx: { sail3: 1 } },
    { id: 'storm_reader', branch: 'sea', name: 'Storm Reader', icon: '⛈️', lv: 40, desc: 'Fewer hostile encounters at sea.', fx: { safety: 0.12 } },
    { id: 'sea_legs', branch: 'sea', name: 'Sea Legs', icon: '🦵', lv: 80, desc: 'Everyone aboard has a little more health.', fx: { hpPerLevel: 0.06 } },
    { id: 'weather_eye', branch: 'sea', name: 'Weather Eye', icon: '🔭', lv: 140, desc: 'Even fewer hostile encounters at sea.', fx: { safety: 0.12 } },
    { id: 'wind_in_the_sails', branch: 'sea', name: 'Wind in the Sails', icon: '⛵', lv: 220, desc: 'Voyages of 4 days or more take another day less.', fx: { sail4: 1 } },
    { id: 'second_wind', branch: 'command', name: 'Second Wind', icon: '💨', lv: 20, desc: 'Once a fight, the first crew member to fall below 15% health is healed for a quarter of their health.', fx: { secondWind: 1 } },
    { id: 'steady_aim', branch: 'command', name: 'Steady Aim', icon: '🎯', lv: 80, desc: 'A little more attack and magic for everyone aboard.', fx: { atkPerLevel: 0.02 } },
    { id: 'quick_study', branch: 'command', name: 'Quick Study', icon: '📖', lv: 140, desc: '5% more XP from everything.', fx: { xpPct: 0.05 } },
    { id: 'rally', branch: 'command', name: 'Rally', icon: '🚩', lv: 220, desc: 'A little more attack, magic and health for everyone aboard.', fx: { atkPerLevel: 0.012, hpPerLevel: 0.03 } },
    { id: 'steel_nerve', branch: 'command', name: 'Steel Nerve', icon: '🛡️', lv: 160, desc: 'Second Wind also restores a quarter of their magic.', fx: { windMp: 1 }, needs: 'second_wind' }
  ];
  window.CAPTAIN_TALENTS = TALENTS;

  function lvl(){ try { return Math.max(1, level()); } catch (e) { return 1; } }
  function st(){ game.talents = game.talents || { picked: {}, respecs: 0 }; game.talents.picked = game.talents.picked || {}; return game.talents; }
  function has(id){ return !!st().picked[id]; }
  function totalPoints(){ const L = lvl(); return PICK_LEVELS.filter(function(x){ return L >= x; }).length; }
  function spent(){ return Object.keys(st().picked).filter(function(k){ return st().picked[k]; }).length; }
  function free(){ return Math.max(0, totalPoints() - spent()); }
  function fx(key){ let n = 0; TALENTS.forEach(function(t){ if (has(t.id) && t.fx[key]) n += t.fx[key]; }); return n; }
  window.ctTalent = has; window.ctTalentFx = fx; window.ctTalentPoints = function(){ return { total: totalPoints(), spent: spent(), free: free() }; };
  function esc(s){ return String(s == null ? '' : s).replace(/[&<>"]/g, function(c){ return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  window.ctTakeTalent = function(id){
    const t = TALENTS.find(function(x){ return x.id === id; }); if (!t) return;
    if (has(id)) return;
    if (lvl() < t.lv) { toast('Needs Level ' + t.lv + '.'); return; }
    if (t.needs && !has(t.needs)) { toast('Needs ' + TALENTS.find(function(x){ return x.id === t.needs; }).name + ' first.'); return; }
    if (free() <= 0) { toast('No talent picks left. The next one comes at a higher level.'); return; }
    st().picked[id] = true; toast(t.icon + ' ' + t.name + ' learned.', 2600);
    try { if (typeof saveGameQuiet === 'function') saveGameQuiet(); } catch (e) {}
    try { if (typeof renderPartyScreen === 'function') renderPartyScreen(); } catch (e) {}
  };
  function respecCost(){ return st().respecs > 0 ? RESPEC_PER_LEVEL * lvl() : 0; }
  window.ctRespecTalents = function(){
    const cost = respecCost();
    if ((game.gold || 0) < cost) { toast('Needs ' + cost.toLocaleString() + ' gold.'); return; }
    if (!spent()) { toast('Nothing to respec.'); return; }
    game.gold -= cost; st().picked = {}; st().respecs = (st().respecs || 0) + 1;
    toast('Talents cleared. Choose again.', 2600);
    try { if (typeof updateUI === 'function') updateUI(); if (typeof saveGameQuiet === 'function') saveGameQuiet(); if (typeof renderPartyScreen === 'function') renderPartyScreen(); } catch (e) {}
  };

  // ---- effects ----
  const oldHaggle = window.haggleMultiplier;
  if (typeof oldHaggle === 'function') window.haggleMultiplier = function(){ const m = oldHaggle.apply(this, arguments), e = fx('buyEdge'); return e ? m * (1 - e) : m; };
  const oldSell = window.sellGood;
  if (typeof oldSell === 'function') window.sellGood = function(){
    const before = game.gold, r = oldSell.apply(this, arguments), e = fx('sellEdge'), gain = game.gold - before;
    if (e && gain > 0) { game.gold += Math.round(gain * e); try { if (typeof updateUI === 'function') updateUI(); } catch (x) {} }
    return r;
  };
  window.ctTalentDays = function(days){
    let cut = 0; if (days >= 3) cut += fx('sail3'); if (days >= 4) cut += fx('sail4');
    return Math.max(1, days - cut);
  };
  const oldSafety = window.voyageSafety;
  if (typeof oldSafety === 'function') window.voyageSafety = function(){ return Math.min(1, oldSafety.apply(this, arguments) + fx('safety')); };
  const oldGear = window.gearBonuses;
  if (typeof oldGear === 'function') window.gearBonuses = function(){
    const o = oldGear.apply(this, arguments), L = lvl(), a = fx('atkPerLevel'), h = fx('hpPerLevel');
    if (a) { o.atk += Math.round(L * a); o.magic += Math.round(L * a); }
    if (h) o.hp += Math.round(L * h);
    return o;
  };
  const oldXp = window.gainXP;
  if (typeof oldXp === 'function') window.gainXP = function(amount){
    const p = fx('xpPct'); const args = Array.prototype.slice.call(arguments);
    if (p && typeof amount === 'number' && amount > 0) args[0] = Math.round(amount * (1 + p));
    return oldXp.apply(this, args);
  };
  window.ctTalentCheckBonus = function(skill){ return fx('eventBonus') + (skill === 'charm' ? fx('charmBonus') : 0); };
  window.ctTalentEventPct = function(){ return fx('eventPct'); };

  // Second Wind: once a fight, the first crew member to drop below 15% (but still standing) after the enemy's turn is healed.
  const oldStart = window.startCombat;
  if (typeof oldStart === 'function') window.startCombat = function(){ game.ctSecondWindUsed = false; return oldStart.apply(this, arguments); };
  const oldCounter = window.enemyCounterAttack;
  if (typeof oldCounter === 'function') window.enemyCounterAttack = function(){
    const r = oldCounter.apply(this, arguments);
    try {
      if (has('second_wind') && !game.ctSecondWindUsed && typeof getCrimsonCombatParty === 'function') {
        const low = getCrimsonCombatParty().filter(function(m){ const hp = game.partyHp[m.id]; return hp != null && hp > 0 && hp / Math.max(1, effectiveMaxHp(m)) < 0.15; })
          .sort(function(a, b){ return game.partyHp[a.id] / effectiveMaxHp(a) - game.partyHp[b.id] / effectiveMaxHp(b); })[0];
        if (low) {
          game.ctSecondWindUsed = true;
          const mx = effectiveMaxHp(low); game.partyHp[low.id] = Math.min(mx, game.partyHp[low.id] + Math.round(mx * 0.25));
          if (has('steel_nerve') && game.partyMp && game.partyMp[low.id] != null) { const mm = effectiveMaxMp(low); game.partyMp[low.id] = Math.min(mm, game.partyMp[low.id] + Math.round(mm * 0.25)); }
          if (typeof toast === 'function') toast('💨 Second Wind: ' + low.name + ' gets back on their feet.', 3000);
          try { if (typeof renderCombat === 'function') renderCombat(); } catch (e) {}
        }
      }
    } catch (e) {}
    return r;
  };

  // ---- panel on the Crew screen ----
  function panelHtml(){
    const pts = window.ctTalentPoints();
    let h = '<div class="panel" id="ctTalents" style="margin-top:12px;"><div class="panel-title">⭐ Captain’s Talents</div>' +
      '<p style="font-size:.8rem;opacity:.85;margin:0 0 8px;">Permanent perks, chosen as you level. <strong>' + pts.free + '</strong> pick' + (pts.free === 1 ? '' : 's') + ' to spend (' + pts.spent + ' of ' + pts.total + ' used; picks come at Levels ' + PICK_LEVELS.join(', ') + '). Fifteen talents, nine picks: choose what suits your voyage.</p>';
    Object.keys(BRANCH).forEach(function(b){
      h += '<div style="font-size:.82rem;color:var(--gold);margin:8px 0 3px;">' + BRANCH[b].icon + ' ' + BRANCH[b].name + '</div>';
      TALENTS.filter(function(t){ return t.branch === b; }).forEach(function(t){
        const taken = has(t.id), locked = lvl() < t.lv || (t.needs && !has(t.needs));
        const btn = taken ? '<span class="story-chip">✓ Learned</span>'
          : locked ? '<span style="font-size:.72rem;opacity:.6;">🔒 ' + (lvl() < t.lv ? 'Level ' + t.lv : 'Needs ' + esc(TALENTS.find(function(x){ return x.id === t.needs; }).name)) + '</span>'
          : '<button class="btn btn-small ' + (pts.free > 0 ? 'btn-success' : '') + '" ' + (pts.free > 0 ? '' : 'disabled') + ' onclick="ctTakeTalent(\'' + t.id + '\')">Learn</button>';
        h += '<div style="display:flex;gap:8px;align-items:center;padding:4px 0;border-top:1px solid rgba(255,255,255,.07);"><div style="font-size:1.2rem;">' + t.icon + '</div>' +
          '<div style="flex:1;min-width:0;"><strong style="font-size:.84rem;">' + esc(t.name) + '</strong><div style="font-size:.74rem;opacity:.8;">' + esc(t.desc) + '</div></div><div>' + btn + '</div></div>';
      });
    });
    const cost = respecCost();
    h += '<div style="margin-top:8px;"><button class="btn btn-small" onclick="ctRespecTalents()" ' + (spent() ? '' : 'disabled') + '>🔄 Respec' + (cost ? ' (' + cost.toLocaleString() + 'g)' : ' (free the first time)') + '</button></div></div>';
    return h;
  }
  const oldParty = window.renderPartyScreen;
  if (typeof oldParty === 'function') window.renderPartyScreen = function(){
    const r = oldParty.apply(this, arguments);
    try {
      const c = document.getElementById('partyDetail');
      if (c) { const old = document.getElementById('ctTalents'); if (old) old.remove(); c.insertAdjacentHTML('beforeend', panelHtml()); }
    } catch (e) { if (window.console) console.warn('talents panel failed', e); }
    return r;
  };
})();
