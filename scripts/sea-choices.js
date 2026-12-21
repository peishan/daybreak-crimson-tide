(function(){
  // -------------------------------------------------------------------
  // SEA CHOICE ENCOUNTERS. The quiet events of a voyage (a passing merchant, a wreck, a squall) used to resolve themselves with a small payout. Now each
  // one stops the voyage and puts a choice to the captain, and the answer is what pays or costs:
  //
  //   Drifting survivors   help them aboard / pass by
  //   Rival trader         bargain / race them to the buyer
  //   Shrine pilgrim       carry them / refuse
  //   Customs inspection   pay the fee / talk your way through
  //   Storm remnant        ride it out / use sorcery
  //   Wreck                search it / leave it
  //
  // Pirates, sea monsters and every other fight are unchanged, and so are calm days, treasure and the "story-safe" crossings the Objective asks for.
  // The voyage waits while the question is open (core-engine.js asks ctSeaPaused() each day) and carries on when it is answered or the popup is closed (a
  // closed popup takes the safe answer). Payouts are sized from the captain's level, like the dailies, so they mean something at any level.
  //
  // Each outcome can pay or cost: gold, XP (a share of a level), Fair Tide Mood, goods, hull, a day, supplies. Hull damage goes through
  // handleVoyageEvent so Hull Cover (scripts/underwriters.js, which loads after this) still pays back its share.
  //
  // SETS: the table below is the Veyren set. A later set (the Crimson Tide's own crossings to Daybreak, for instance) is added with
  // ctSeaChoices.registerSet({ id, match(game) -> bool, map: {eventType: [encounter ids]}, encounters: {...} }); the first set whose match() is true is used.
  // Aethon voyages (Daybreak ports) have no set yet, so they behave as before.
  // Also here: the SET SAIL popup shows the day's event chance (seaRiskLine), worked out from the very formula doVoyage rolls (it changes no odds).
  // The choices never fire on a story voyage (the Objective's own crossings), are weighted by the destination's danger (a pilgrim or a lost survivor is
  // likelier on a quiet route), put the rival trader's bargain on the crew's Charm (the same check as the port deck), and leave a hint toward the next
  // lost companion in a wreck while Arc I is still running. Helping and carrying earn a little reputation; refusing a pilgrim costs some.
  // State: game.seaChoices = {n}, game.seaEventFlags = {'encounter:answer': count}.
  // Tune: TUNING and the encounter table.
  // -------------------------------------------------------------------
  const TUNING = { goldBase: 40, goldPerLevel: 3, xpShare: 0.02, goodsShare: 0.03, hullFloor: 1, repGain: 2, repLoss: 2, bargainDC: 12, calm: 0.30, chancy: 0.50 };
  const lvl = function(){ try { return Math.max(1, level()); } catch (e) { return 1; } };
  const isDb = function(id){ return typeof window.isDaybreakPort === 'function' && window.isDaybreakPort(id); };
  const log = function(t, k){ try { if (typeof logEvent === 'function') logEvent(t, k || 'neutral'); } catch (e) {} };
  const esc = function(s){ return String(s == null ? '' : s).replace(/[&<>"]/g, function(c){ return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };

  // outcome fields: text, gold (x the level-sized sum), loseGold (x), xp (x the XP share), mood, hull (percent lost), heal (percent), goods (x the haul), day, food
  const VEYREN = {
    id: 'veyren',
    match: function(){ try { return !(game.daybreakSailing || isDb(game.location)); } catch (e) { return true; } },
    map: { merchant: ['rival_trader', 'customs', 'pilgrim'], wreck: ['survivors', 'wreck'], storm: ['storm_remnant'] },
    encounters: {
      survivors: { icon: '🛟', title: 'Drifting survivors', text: 'Figures cling to a broken spar, and one of them waves a torn shirt. They have been in the water a long while.', safe: 1,
        choices: [
          { label: 'Help them aboard', note: 'Most are grateful. Some cost a day and supplies.', roll: [
            [0.75, { text: 'They are grateful, and one of them knows a good berth at the next port. The crew shares what they have, and a small purse is pressed into San’s hand.', gold: 0.6, xp: 1, mood: 3, rep: 1 }],
            [0.25, { text: 'They are half-starved and the crew gives up its own rations. A day is lost nursing them to the nearest shore.', day: 1, food: 3 }] ] },
          { label: 'Pass by', note: 'Nothing gained, nothing lost.', roll: [[1, { text: 'You sail on. The spar is soon a speck behind you, and nobody on deck says much for a while.' }]] }
        ] },
      rival_trader: { icon: '⚖️', title: 'A rival trader', text: 'A trading vessel signals from the next swell. Her master has goods for sale, and a clear idea that you are heading for the same buyer.', safe: 0,
        choices: [
          { label: 'Bargain', note: function(){ return 'A Charm check, about ' + checkOdds('charm', TUNING.bargainDC) + '%: a fair price, or an overpay.'; }, check: { skill: 'charm', dc: TUNING.bargainDC },
            win: { text: 'You talk him down to a fair price, and the crates come across at a good rate.', goods: 1, xp: 0.5 },
            miss: { text: 'He reads you well, and you overpay for the privilege of being friendly.', loseGold: 0.8 } },
          { label: 'Race them', note: 'Win the buyer, or lose the sale.', roll: [
            [0.55, { text: 'You reach the buyer first, and he pays well for the early cargo.', gold: 1.2, xp: 1 }],
            [0.45, { text: 'They get there first. The buyer has what he needs by the time you arrive.' }] ] }
        ] },
      pilgrim: { icon: '⛩️', title: 'A shrine pilgrim', text: 'A lone pilgrim in a small boat asks for passage to the Shrine of Quiet Tides. The crew is split on whether there is room.', safe: 0,
        choices: [
          { label: 'Carry them', note: 'A blessing for the ship.', roll: [[1, { text: 'The pilgrim blesses the ship at the rail and leaves an offering for the crew. The hull seems a little less tired for it.', mood: 3, gold: 0.5, heal: 5, rep: 1 }]] },
          { label: 'Refuse', note: 'The Shrine will hear of it.', roll: [[1, { text: 'The pilgrim says nothing, and turns the boat around. The word will reach the Shrine before you do.', mood: -2, rep: -1 }]] }
        ] },
      customs: { icon: '📜', title: 'Customs inspection', text: 'A cutter lies across the channel with a flag you are meant to know. An officer calls for you to heave to and show your papers.', safe: 0,
        choices: [
          { label: 'Pay the fee', note: 'Clean and quick.', roll: [[1, { text: 'The fee is paid and the papers stamped. The officer waves you through without a second look at the hold.', loseGold: 0.8, xp: 0.5 }]] },
          { label: 'Talk your way through', note: 'Free if it works, a fine if it does not.', roll: [
            [0.55, { text: 'San talks, and the officer listens. By the end he is giving directions, and the fee is forgotten.', xp: 1 }],
            [0.45, { text: 'The officer is not moved. He finds something wrong with the papers, and the fine is twice the fee.', loseGold: 1.6 }] ] }
        ] },
      storm_remnant: { icon: '⛈️', title: 'A storm remnant', text: 'The tail of a squall is coming up fast astern, dark and low. There is time to decide how to meet it.', safe: 0,
        choices: [
          { label: 'Ride it out', note: 'A little damage, a little XP.', roll: [[1, { text: 'The crew lashes everything down and lets it break over the ship. The hull takes a beating, and the crew learns from it.', hull: 8, xp: 0.6 }]] },
          { label: 'Use sorcery', note: 'Turn it aside, or pay for failing.', roll: [
            [0.7, { text: 'San raises her hands, and the squall goes round the ship. The crew watches the edge of the rain pass them by.', xp: 1.4 }],
            [0.3, { text: 'The spell slips, and the squall comes through anyway. The hull pays for the attempt.', hull: 12 }] ] }
        ] },
      wreck: { icon: '🚢', title: 'A drifting wreck', text: 'A hull rides low in the water, abandoned and half under. There might be salvage in it, and there might be a reason it sank.', safe: 1,
        choices: [
          { label: 'Search it', note: 'Salvage, or trouble.', roll: [
            [0.4, { text: 'The holds are not empty. The crew hauls up what the sea left.', goods: 1, hint: 1 }],
            [0.25, { text: 'A floating chest is wedged under the stern.', gold: 1.5, hint: 1 }],
            [0.2, { text: 'Nothing but water and weed. The hunt takes the afternoon.', hint: 1 }],
            [0.15, { text: 'The deck gives way under the boarding party. They come back wet, and a day late.', hull: 5, day: 1 }] ] },
          { label: 'Leave it', note: 'Nothing gained, nothing lost.', roll: [[1, { text: 'You give the wreck a wide berth. Whatever sank her can keep her.' }]] }
        ] }
    }
  };
  // weights by the destination's danger (1 to 5), per encounter id: the quiet ones fade as the sea gets dangerous
  VEYREN.weight = { survivors: function(d){ return d <= 3 ? 1 : 0.5; }, rival_trader: function(){ return 1; }, pilgrim: function(d){ return d <= 2 ? 1 : 0.35; }, customs: function(){ return 0.6; }, storm_remnant: function(){ return 1; }, wreck: function(){ return 1; } };
  Object.keys(VEYREN.encounters).forEach(function(k){ VEYREN.encounters[k].id = k; });
  const SETS = [VEYREN];
  function setFor(){ for (let i = 0; i < SETS.length; i++) { try { if (SETS[i].match()) return SETS[i]; } catch (e) {} } return null; }

  // ---- the voyage in progress: where to, how dangerous, and whether it is a story voyage ----
  let ctx = { portId: null, danger: 1, storySafe: false };
  const prevVoyage = window.doVoyage;
  if (typeof prevVoyage === 'function') window.doVoyage = function(portId, days, danger){
    try { ctx = { portId: portId, danger: Number(danger) || 1, storySafe: !!(typeof window.ctStorySail === 'function' && window.ctStorySail(portId)) }; } catch (e) {}
    return prevVoyage.apply(this, arguments);
  };
  if (typeof doVoyage !== 'undefined') { try { doVoyage = window.doVoyage; } catch (e) {} }

  // the day's chance of an event, from the very numbers doVoyage rolls (it changes nothing)
  window.seaRiskLine = function(portId, danger){
    try {
      const sea = typeof window.seaVoyageMods === 'function' ? window.seaVoyageMods(portId) : { event: 1 };
      const p = Math.max(0, Math.min(1, (0.3 + 0.07 * Number(danger)) * (1 - 0.45 * voyageSafety()) * sea.event));
      const label = p < TUNING.calm ? 'Calm' : p < TUNING.chancy ? 'Chancy' : 'Dangerous';
      return '<br>Chance of an event each day: <strong>' + label + '</strong> (about ' + Math.round(p * 100) + '%). Your ship, crew and talents are already counted.';
    } catch (e) { return ''; }
  };
  window.seaRiskPercent = function(portId, danger){
    const sea = typeof window.seaVoyageMods === 'function' ? window.seaVoyageMods(portId) : { event: 1 };
    return Math.max(0, Math.min(1, (0.3 + 0.07 * Number(danger)) * (1 - 0.45 * voyageSafety()) * sea.event));
  };

  // a skill check, the same shape as the port deck's: d20 plus the crew's bonus against a difficulty (one harder on a dangerous route)
  function checkOdds(skill, dc){
    let b = 0; try { b = typeof window.ctSkillBonus === 'function' ? Number(window.ctSkillBonus(skill)) || 0 : 0; } catch (e) {}
    const need = dc + (ctx.danger >= 3 ? 1 : 0) - b;
    return Math.max(5, Math.min(95, Math.round((21 - need) / 20 * 100)));
  }
  // while Arc I is running, a wreck points at the next lost companion's port
  function wreckHint(){
    try {
      const q = ARC1_STORY_QUESTS.find(function(x){ return x.companion && x.companion !== 'final' && !(game.foundCompanions && game.foundCompanions[x.companion]); });
      if (!q) return '';
      const port = PORTS.find(function(x){ return x.id === q.portId; });
      return ' Among the wreckage is a waterlogged page with ' + (port ? port.name : 'a port') + ' written on it, circled twice. Someone there is still waiting to be found.';
    } catch (e) { return ''; }
  }
  function pickId(set, ids){
    const ws = ids.map(function(id){ const f = set.weight && set.weight[id]; return Math.max(0, f ? f(ctx.danger) : 1); });
    let tot = ws.reduce(function(a, b){ return a + b; }, 0); if (!tot) return ids[0];
    let r = Math.random() * tot;
    for (let i = 0; i < ids.length; i++) { r -= ws[i]; if (r < 0) return ids[i]; }
    return ids[ids.length - 1];
  }

  // ---- applying an outcome ----
  const goldSum = function(mult){ return Math.max(1, Math.round((TUNING.goldBase + TUNING.goldPerLevel * lvl()) * mult * (0.85 + 0.3 * Math.random()))); };
  function giveGoods(mult){
    try {
      const ids = Object.keys(GOODS).filter(function(g){ return g !== 'contraband' && (!GOODS[g].category || GOODS[g].category !== 'daybreak') && (typeof deliveryGoodAvailable !== 'function' || deliveryGoodAvailable(g)); });
      if (!ids.length) return null;
      const id = ids[Math.floor(Math.random() * ids.length)], w = GOODS[id].weight || 1;
      const space = Math.floor(((Number(game.cargoCapacity) || 0) - (Number(game.cargoUsed) || 0)) / w);
      const want = Math.max(3, Math.round((Number(game.cargoCapacity) || 100) * TUNING.goodsShare * mult / w));
      const q = Math.max(0, Math.min(want, space));
      if (!q) return { id: id, q: 0 };
      game.cargo = game.cargo || {}; game.cargo[id] = (game.cargo[id] || 0) + q; game.cargoUsed = (Number(game.cargoUsed) || 0) + w * q;
      return { id: id, q: q };
    } catch (e) { return null; }
  }
  function apply(o){
    const lines = [];
    if (o.gold) { const g = goldSum(o.gold); game.gold += g; lines.push('+' + g.toLocaleString() + 'g'); }
    if (o.loseGold) { const g = Math.min(game.gold, goldSum(o.loseGold)); game.gold -= g; lines.push('−' + g.toLocaleString() + 'g'); }
    if (o.xp) {
      try { const need = Math.max(1, xpForLevel(lvl() + 1) - xpForLevel(lvl())), x = Math.max(1, Math.round(need * TUNING.xpShare * o.xp)); gainXP(x); lines.push('+' + x.toLocaleString() + ' XP'); } catch (e) {}
    }
    if (o.mood && typeof window.addFairTideMood === 'function') { window.addFairTideMood(o.mood); lines.push((o.mood > 0 ? '+' : '−') + Math.abs(o.mood) + ' Fair Tide Mood'); }
    if (o.goods) { const r = giveGoods(o.goods); if (r && r.q) lines.push('+' + r.q + ' ' + GOODS[r.id].name); else if (r) lines.push('(the hold was full)'); }
    if (o.hull) { try { window.handleVoyageEvent({ type: 'sea_choice_hull', pct: o.hull }); lines.push('−' + o.hull + '% hull'); } catch (e) {} }
    if (o.rep) { game.reputation = (Number(game.reputation) || 0) + o.rep; lines.push((o.rep > 0 ? '+' : '−') + Math.abs(o.rep) + ' reputation'); }
    if (o.heal) { game.health = Math.min(100, game.health + o.heal); lines.push('+' + o.heal + '% hull'); }
    if (o.day) { game.day += o.day; lines.push('−' + o.day + ' day'); }
    if (o.food) { if (typeof game.food === 'number') { const f = Math.min(game.food, o.food); game.food -= f; lines.push('−' + f + ' supplies'); } }
    return lines;
  }
  function pickOutcome(choice){
    if (choice.check) return Math.random() < checkOdds(choice.check.skill, choice.check.dc) / 100 ? choice.win : choice.miss;
    let r = Math.random(), acc = 0;
    for (let i = 0; i < choice.roll.length; i++) { acc += choice.roll[i][0]; if (r < acc) return choice.roll[i][1]; }
    return choice.roll[choice.roll.length - 1][1];
  }

  // ---- the question, and the pause ----
  let pending = null;
  const overlayOpen = function(){ const ov = document.getElementById('modalOverlay'); return !!(ov && ov.classList.contains('active')); };
  window.ctSeaPaused = function(){
    if (!pending) return false;
    if (overlayOpen()) return true;
    if (pending.stage === 'result') { pending = null; return false; }   // the answer was already given and its result popup closed
    // the popup was closed without an answer: the safe answer is taken, and the voyage goes on
    const p = pending; pending = null;
    try { const c = p.enc.choices[p.enc.safe]; const o = pickOutcome(c); const l = apply(o); log(p.enc.icon + ' ' + p.enc.title + ' (' + c.label + '): ' + o.text + (l.length ? ' ' + l.join(', ') + '.' : ''), 'neutral'); } catch (e) {}
    return false;
  };
  function answer(enc, idx){
    pending = null;
    const c = enc.choices[idx], o0 = pickOutcome(c), o = o0.hint ? Object.assign({}, o0, { text: o0.text + wreckHint() }) : o0, lines = apply(o);
    try { const f = game.seaEventFlags = game.seaEventFlags || {}, k = (enc.id || enc.title) + ':' + idx; f[k] = (f[k] || 0) + 1; } catch (e) {}
    const kind = (o.gold || o.goods || o.mood > 0 || o.xp) && !o.hull && !o.loseGold ? 'good' : (o.hull || o.loseGold || o.day || o.food || o.mood < 0 ? 'bad' : 'neutral');
    log(enc.icon + ' ' + enc.title + ' (' + c.label + '): ' + o.text + (lines.length ? ' ' + lines.join(', ') + '.' : ''), kind);
    game.seaChoices = game.seaChoices || { n: 0 }; game.seaChoices.n++;
    pending = { enc: enc, stage: 'result' };
    const done = function(){ pending = null; closeModal(); try { if (typeof updateUI === 'function') updateUI(); } catch (e) {} };
    showModal(enc.icon + ' ' + enc.title, '<p style="line-height:1.5;margin:0 0 8px;">' + esc(o.text) + '</p>' + (lines.length ? '<div style="font-size:.84rem;opacity:.9;">' + esc(lines.join(' · ')) + '</div>' : ''), [{ text: 'Sail on', action: done }]);
    try { if (typeof updateUI === 'function') updateUI(); } catch (e) {}
  }
  function ask(enc){
    pending = { enc: enc, stage: 'ask' };
    const btns = enc.choices.map(function(c, i){ return { text: c.label, action: function(){ closeModal(); answer(enc, i); } }; });
    showModal(enc.icon + ' ' + enc.title, '<p style="line-height:1.5;margin:0 0 8px;">' + esc(enc.text) + '</p>' + enc.choices.map(function(c){ return '<div style="font-size:.8rem;opacity:.85;">• <strong>' + esc(c.label) + '</strong>: ' + esc(typeof c.note === 'function' ? c.note() : c.note) + '</div>'; }).join(''), btns);
  }

  // ---- the hook ----
  const prev = window.handleVoyageEvent;
  if (typeof prev === 'function') window.handleVoyageEvent = function(event){
    if (event && event.type === 'sea_choice_hull') {
      game.health -= Number(event.pct) || 0;
      return prev.call(this, { type: 'none' });   // the old handler's critical-hull check
    }
    try {
      const set = event && !event.combat ? setFor() : null, ids = set && set.map[event.type];
      if (ids && ids.length && !ctx.storySafe && !(event.type === 'storm' && game.ship && game.ship.sails >= 4) && !pending) {
        const id = pickId(set, ids), enc = set.encounters[id];
        if (enc) { ask(enc); return; }
      }
    } catch (e) { if (window.console) console.warn('sea choices', e); }
    return prev.apply(this, arguments);
  };
  if (typeof handleVoyageEvent !== 'undefined') { try { handleVoyageEvent = window.handleVoyageEvent; } catch (e) {} }

  window.ctSeaChoices = {
    tuning: TUNING, sets: SETS,
    registerSet: function(s){ if (s && s.id && typeof s.match === 'function' && s.map && s.encounters) { Object.keys(s.encounters).forEach(function(k){ s.encounters[k].id = s.encounters[k].id || k; }); SETS.unshift(s); } },
    hint: wreckHint,
    context: function(c){ if (c) ctx = Object.assign({ portId: null, danger: 1, storySafe: false }, c); return ctx; },
    ask: function(id){ const set = setFor(), enc = set && set.encounters[id]; if (enc) ask(enc); return !!enc; },
    pending: function(){ return pending ? { id: pending.enc.title, stage: pending.stage } : null; }
  };
})();
