(function(){
  // -------------------------------------------------------------------
  // WINTER SOLSTICE (冬至) -- a small, optional real-calendar event. Nothing in it is required, and it never interrupts a story voyage.
  //
  //   WHEN     22 to 28 December (GMT+8) is the collecting window; tang yuan can still be exchanged through 31 December. The dates are a table per
  //            year (YEAR_WINDOWS, below) with DEFAULT_WINDOW for any year not listed, so a future year is one line (or nothing). The date is the real
  //            date read through window.__ctNow like the other real-calendar events (scripts/real-calendar-events.js), so tests can set it.
  //   DROPS    tang yuan (汤圆, a pink-and-white rice dumpling) fall from a combat victory (25%) and a completed ordinary voyage (30%), one or two each, and
  //            the first eligible completion of each day always drops one. A drop is awarded once per fight or voyage (a fight by its combat session, a
  //            voyage by a token taken when it sets sail), never per render or refresh, and a daily cap (DAILY_CAP) stops idle or automatic fights from
  //            farming without limit. Training bouts never drop. Same wrap-handleVictory pattern as scripts/festival-drops.js.
  //   FAIR TIDE a card at the top of the Fair Tide screen (the screen opens naturally, so there is nothing to unlock): the basket, the dates, and two
  //            exchanges. 5 tang yuan -> Warm Bowls (the active crew recover fully and two Health Potions and a Mana Potion go in the hold; at most
  //            SUPPLY_LIMIT a year). 15 -> the Reunion Feast, once a year: a Fair Tide Mood lift, a little gold, a Codex memory (game.festivalMemories,
  //            which the Fair Tide Chronicle already mirrors) and a short +10% XP and gold buff through the same getReputationBonus aggregator the
  //            Fair Tide morale boost uses. The greeting artwork shows only once the twins have been introduced, since it draws them.
  //   STATE    game.winterSolstice = { years: { '2026': { tang, earned, spent, supply, feast, feastUntilDay, days: {'2026-12-22': {drops, first}}, sid, memory } } }.
  //            Everything is per year, so a clock set back cannot repeat a claim, and a save made before this file simply starts empty.
  // Tune: YEAR_WINDOWS, DEFAULT_WINDOW, CHANCE, DAILY_CAP, COSTS, FEAST_DAYS, FEAST_BONUS.
  // -------------------------------------------------------------------
  const DEFAULT_WINDOW = { start: [12, 22], end: [12, 28], redeemUntil: [12, 31] };
  const YEAR_WINDOWS = { 2026: { start: [12, 22], end: [12, 28], redeemUntil: [12, 31] } };
  const CHANCE = { combat: 0.25, voyage: 0.30 };
  const DAILY_CAP = 12, COSTS = { supply: 5, feast: 15 }, SUPPLY_LIMIT = 6, FEAST_DAYS = 3, FEAST_BONUS = 0.10;
  const TZ_HOURS = 8;
  window.WINTER_SOLSTICE_WINDOWS = YEAR_WINDOWS;

  const now = function(){ return (typeof window.__ctNow === 'function') ? window.__ctNow() : new Date(); };
  const esc = function(s){ return String(s == null ? '' : s).replace(/[&<>"]/g, function(c){ return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  function gmt8(){ const t = new Date(now().getTime() + TZ_HOURS * 3600 * 1000); return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() }; }
  const num = function(a){ return a[0] * 100 + a[1]; };
  const pad = function(n){ return String(n).padStart(2, '0'); };
  function windowFor(y){ return YEAR_WINDOWS[y] || DEFAULT_WINDOW; }

  // phase: 'earn' (22 to 28 Dec), 'redeem' (29 to 31 Dec), or 'off'
  function status(){
    const t = gmt8(), w = windowFor(t.y), n = t.m * 100 + t.d;
    const phase = (n >= num(w.start) && n <= num(w.end)) ? 'earn' : (n > num(w.end) && n <= num(w.redeemUntil)) ? 'redeem' : 'off';
    return { phase: phase, year: t.y, day: t.y + '-' + pad(t.m) + '-' + pad(t.d), window: w };
  }
  window.winterSolsticeStatus = status;

  function root(){ if (!game.winterSolstice || typeof game.winterSolstice !== 'object') game.winterSolstice = { years: {} }; if (!game.winterSolstice.years) game.winterSolstice.years = {}; return game.winterSolstice; }
  function yearState(y){ const r = root(); const k = String(y); if (!r.years[k]) r.years[k] = { tang: 0, earned: 0, spent: 0, supply: 0, feast: false, days: {} }; return r.years[k]; }
  function dayState(ys, day){ if (!ys.days[day]) ys.days[day] = { drops: 0, first: false }; return ys.days[day]; }
  window.winterSolsticeState = function(){ const s = status(); return yearState(s.year); };

  // ---- drops ----
  function award(kind){
    try {
      const s = status(); if (s.phase !== 'earn') return 0;
      const ys = yearState(s.year), ds = dayState(ys, s.day);
      if (ds.drops >= DAILY_CAP) return 0;
      let qty = 0;
      if (!ds.first) { ds.first = true; qty = 1 + (Math.random() < 0.5 ? 1 : 0); }   // the first eligible completion of the day always drops
      else if (Math.random() < CHANCE[kind]) qty = 1 + (Math.random() < 0.5 ? 1 : 0);
      if (!qty) return 0;
      qty = Math.min(qty, DAILY_CAP - ds.drops);
      ds.drops += qty; ys.tang += qty; ys.earned += qty;
      if (typeof toast === 'function') toast('🍡 Found ' + qty + ' tang yuan! (' + ys.tang + ' in the basket — see Fair Tide)', 3600);
      if (typeof saveGameQuiet === 'function') saveGameQuiet();
      return qty;
    } catch (e) { return 0; }
  }
  window.winterSolsticeAward = award;   // the one place a drop is made (tests and any future source use it)

  const oldVictory = window.handleVictory;
  if (typeof oldVictory === 'function') window.handleVictory = function(){
    const wasResolved = game.combatResolved, enemy = game.combatEnemy, sid = game.combatSessionId;
    const out = oldVictory.apply(this, arguments);
    try {
      if (!wasResolved && enemy && enemy.kind !== 'training' && game.combatResolved) {
        const s = status();
        if (s.phase === 'earn') { const ys = yearState(s.year); if (ys.sid !== sid || sid == null) { ys.sid = sid; award('combat'); } }
      }
    } catch (e) {}
    return out;
  };
  if (typeof handleVictory !== 'undefined') { try { handleVictory = window.handleVictory; } catch (e) {} }

  // a voyage takes one token when it sets sail, and spends it on arrival: nothing else that happens on arrival can pay a second time
  let voyageToken = null, voyageSeq = 0;
  const oldVoyage = window.doVoyage;
  if (typeof oldVoyage === 'function') window.doVoyage = function(){ voyageToken = ++voyageSeq; return oldVoyage.apply(this, arguments); };
  if (typeof doVoyage !== 'undefined') { try { doVoyage = window.doVoyage; } catch (e) {} }
  const oldArrive = window.triggerArrivalStory;
  if (typeof oldArrive === 'function') window.triggerArrivalStory = function(){
    const token = voyageToken; voyageToken = null;
    const out = oldArrive.apply(this, arguments);
    if (token != null) award('voyage');
    return out;
  };
  if (typeof triggerArrivalStory !== 'undefined') { try { triggerArrivalStory = window.triggerArrivalStory; } catch (e) {} }

  // ---- exchanges ----
  function canExchange(kind){
    const s = status();
    if (s.phase === 'off') return { ok: false, why: 'The festival is over for this year.' };
    const ys = yearState(s.year);
    if (ys.tang < COSTS[kind]) return { ok: false, why: 'Needs ' + COSTS[kind] + ' tang yuan.' };
    if (kind === 'supply' && ys.supply >= SUPPLY_LIMIT) return { ok: false, why: 'The bowls are all given out for this year.' };
    if (kind === 'feast' && ys.feast) return { ok: false, why: 'The Reunion Feast is held once a year.' };
    return { ok: true };
  }
  window.winterSolsticeCanExchange = canExchange;

  window.winterSolsticeExchange = function(kind){
    const c = canExchange(kind);
    if (!c.ok) { if (typeof toast === 'function') toast('🍡 ' + c.why, 3000); return false; }
    const s = status(), ys = yearState(s.year);
    ys.tang -= COSTS[kind]; ys.spent += COSTS[kind];   // saved before the reward, like every other claim
    if (kind === 'supply') {
      ys.supply++;
      try {
        const party = typeof getActiveParty === 'function' ? getActiveParty() : [];
        game.partyHp = game.partyHp || {}; game.partyMp = game.partyMp || {};
        party.forEach(function(m){ game.partyHp[m.id] = effectiveMaxHp(m); if (typeof effectiveMaxMp === 'function') game.partyMp[m.id] = effectiveMaxMp(m); });
      } catch (e) {}
      game.consumables = game.consumables || {};
      game.consumables.health_potion = (game.consumables.health_potion || 0) + 2;
      game.consumables.mana_potion = (game.consumables.mana_potion || 0) + 1;
      if (typeof logEvent === 'function') logEvent('🍡 Warm Bowls: the crew are fed and rested, and two Health Potions and a Mana Potion go into the hold.', 'good');
      if (typeof toast === 'function') toast('🍡 Warm Bowls: the crew recover fully. +2 Health Potions, +1 Mana Potion.', 4200);
    } else {
      ys.feast = true; ys.feastUntilDay = (Number(game.day) || 0) + FEAST_DAYS;
      const gold = 60 + 2 * (typeof level === 'function' ? level() : 1);
      game.gold = (game.gold || 0) + gold;
      if (typeof window.addFairTideMood === 'function') window.addFairTideMood(10);
      if (!game.festivalMemories) game.festivalMemories = [];
      if (!ys.memory) { ys.memory = true; game.festivalMemories.push({ id: 'winter_solstice', year: s.year, text: 'Tang yuan went round the table at Fair Tide, hot and sweet, with the lanterns lit along the quay. Even across worlds, some traditions find their way home.', day: game.day || 0 }); }
      if (typeof logEvent === 'function') logEvent('🥣 The Reunion Feast: +' + gold + 'g, a lift for Fair Tide, and +10% XP and gold for ' + FEAST_DAYS + ' days.', 'gold');
      if (typeof toast === 'function') toast('🥣 The Reunion Feast! +' + gold + 'g, Fair Tide Mood up, and +10% XP and gold for ' + FEAST_DAYS + ' days.', 4800);
    }
    if (typeof saveGameQuiet === 'function') saveGameQuiet();
    if (typeof window.renderFairTideHub === 'function') { try { window.renderFairTideHub(); } catch (e) {} }
    return true;
  };

  // the buff rides the same aggregator as the Fair Tide morale boost
  const oldBonus = window.getReputationBonus;
  window.getReputationBonus = function(statKey){
    let total = oldBonus ? oldBonus.apply(this, arguments) : 0;
    try { if ((statKey === 'xpBonus' || statKey === 'goldBonus') && window.winterSolsticeFeastActive()) total += FEAST_BONUS; } catch (e) {}
    return total;
  };
  window.winterSolsticeFeastActive = function(){
    try { const w = game.winterSolstice; if (!w || !w.years) return false; return Object.keys(w.years).some(function(k){ const y = w.years[k]; return y && y.feast && Number(game.day) <= Number(y.feastUntilDay); }); } catch (e) { return false; }
  };

  // ---- the Fair Tide card ----
  function tangIcon(px){
    const r = Math.round(px / 2.4);
    return '<svg width="' + (px * 1.6) + '" height="' + px + '" viewBox="0 0 40 25" role="img" aria-label="Tang yuan" style="vertical-align:middle;"><circle cx="12" cy="13" r="10" fill="#f7a9b8" stroke="#e57f95" stroke-width="1"/><circle cx="28" cy="13" r="10" fill="#fff8f0" stroke="#e5d6c4" stroke-width="1"/><ellipse cx="9" cy="9" rx="3.4" ry="2" fill="#fff" opacity=".55"/><ellipse cx="25" cy="9" rx="3.4" ry="2" fill="#fff" opacity=".7"/></svg>';
  }
  window.winterSolsticeIconHtml = tangIcon;
  function twinsKnown(){ try { return typeof window.fairTideChildrenUnlocked === 'function' && !!window.fairTideChildrenUnlocked(); } catch (e) { return false; } }
  function dateLabel(w, y){
    const mon = 'Dec';
    return w.start[1] + '–' + w.end[1] + ' ' + mon + ' ' + y;
  }
  function cardHtml(){
    const s = status(); if (s.phase === 'off') return '';
    const ys = yearState(s.year), ds = dayState(ys, s.day), w = s.window;
    const sup = canExchange('supply'), fea = canExchange('feast');
    const btn = function(kind, label, c){ return '<button class="btn btn-small ' + (c.ok ? 'btn-success' : '') + '" ' + (c.ok ? '' : 'disabled') + ' onclick="winterSolsticeExchange(\'' + kind + '\')">' + label + '</button>'; };
    let h = '<div id="winterSolsticeCard" class="panel" style="margin:10px 0;border:1px solid #c9a24a;background:linear-gradient(180deg,rgba(120,20,30,.28),rgba(10,16,40,.55));">';
    if (twinsKnown()) h += '<img src="assets/events/winter-solstice-2026.webp" alt="Happy Winter Solstice from Daybreak: Crimson Tide" loading="lazy" decoding="async" style="width:100%;max-height:240px;object-fit:cover;object-position:50% 38%;border-radius:8px;margin-bottom:8px;" onerror="this.remove()">';
    h += '<div class="panel-title" style="margin-bottom:2px;">🏮 冬至快乐 · Winter Solstice Festival</div>';
    h += '<div style="font-size:.76rem;opacity:.8;">' + esc(dateLabel(w, s.year)) + ' (GMT+8), redeem through ' + w.redeemUntil[1] + ' Dec · ' + (s.phase === 'earn' ? 'tang yuan are dropping now' : 'collecting has ended: exchange what you have') + '</div>';
    h += '<div style="margin:8px 0;font-size:1.05rem;">' + tangIcon(20) + ' <strong>' + ys.tang + '</strong> tang yuan <span style="font-size:.74rem;opacity:.7;">· today ' + ds.drops + '/' + DAILY_CAP + ' from drops</span></div>';
    h += '<div style="font-size:.8rem;line-height:1.45;margin-bottom:8px;"><em>San:</em> “Even across worlds, some traditions find their way home.”<br><em>Joel:</em> “Come on. The tang yuan are getting cold.”</div>';
    h += '<div style="display:flex;flex-wrap:wrap;gap:6px;">' + btn('supply', '🍲 Warm Bowls · 5', sup) + btn('feast', '🥣 Reunion Feast · 15', fea) + '</div>';
    h += '<div style="font-size:.72rem;opacity:.75;margin-top:6px;">Warm Bowls: the active crew recover fully, +2 Health Potions, +1 Mana Potion (' + ys.supply + '/' + SUPPLY_LIMIT + ' this year). Reunion Feast, once a year: +gold, Fair Tide Mood, a Codex memory and +10% XP and gold for ' + FEAST_DAYS + ' days' + (ys.feast ? ' ✓ held' : '') + '.</div>';
    if (!sup.ok && ys.tang >= COSTS.supply) h += '<div style="font-size:.72rem;opacity:.7;margin-top:4px;">' + esc(sup.why) + '</div>';
    h += '<div style="font-size:.7rem;opacity:.6;margin-top:6px;">Optional. Drops: fights 25%, voyages 30%, the first each day is sure, up to ' + DAILY_CAP + ' a day.</div></div>';
    return h;
  }
  window.winterSolsticeCardHtml = cardHtml;

  function mountCard(){
    try {
      const screen = document.getElementById('fairTideScreen'); if (!screen) return;
      let el = document.getElementById('winterSolsticeCard');
      const html = cardHtml();
      if (!html) { if (el) el.remove(); return; }
      const tabs = screen.querySelector('.tabs'); if (!tabs) return;
      const tmp = document.createElement('div'); tmp.innerHTML = html;
      if (el) el.replaceWith(tmp.firstChild); else tabs.parentNode.insertBefore(tmp.firstChild, tabs);
    } catch (e) { if (window.console) console.warn('winter solstice card', e); }
  }
  const oldHub = window.renderFairTideHub;
  if (typeof oldHub === 'function') window.renderFairTideHub = function(){
    const out = oldHub.apply(this, arguments);
    mountCard();
    return out;
  };
  if (typeof renderFairTideHub !== 'undefined') { try { renderFairTideHub = window.renderFairTideHub; } catch (e) {} }
})();
