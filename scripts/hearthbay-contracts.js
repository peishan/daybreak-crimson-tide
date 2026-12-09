(function(){
  // -------------------------------------------------------------------
  // HEARTHBAY CONTRACTS: three small, optional, repeatable postings on the existing Tavern board (the same board, the same refill, the same save).
  //
  //   Keep the Lantern Lit   a short non-combat run: Aisyah leads a check of the beacon and a restock of the refuge store.
  //   Storm Watch            a short protection fight: hold a squall off a fishing boat for six rounds. Wards and healing help the boat; nobody has to cast anything
  //                          in particular, and the squall breaking early counts too.
  //   Clear the Refuge Path  one stormback encounter, fought with the ordinary combat system so the whole ensemble uses its current kits.
  //
  // When they appear: the Founders' Blessing is given (every one of the crew blessed) AND the outer refuge is open (Ch.415, id 416, crimsonHorizonRefugeOpen).
  // Before that nothing is posted. They are board postings of type 'variety' (vtype hb_lantern, hb_storm, hb_path) in game.activeQuests, so they are kept across
  // save and load, refill through refreshQuests when one is finished, and are never taken away, timed, or punished for being skipped. The work itself is done at Hearthbay.
  // Rewards are modest and not story rewards: Hearthbay standing, Repair Kits and potions (game.consumables). No XP, no gold, no gear, no runes, no permanent power.
  // A posting pays once (its id is recorded in game.hearthbay.paid); the refill is a new posting with a new id.
  // Fixed crew: in the two fights the party is the canon crew (San, Joel, Aisyah, Mezstorm, Sairen, Vaeren, Joelle, Soel, Jade, Devon, Sky, Levi, Sally), whoever is
  // fielded by hand. Nothing here recruits anyone, and a hired temporary hand does not join.
  // State: game.hearthbay = { serial, paid: { postingId: true }, runs: { lantern, storm, path } }, game.hbFight = { id, kind, boat?, ... } while a fight is on.
  // Tune: REWARD, STORM and PATH below.
  // -------------------------------------------------------------------
  const CREW = ['san', 'joel', 'aisyah', 'mezstorm', 'sairen', 'vaeren', 'joelle', 'soel', 'jade', 'devon', 'sky', 'levi', 'sally'];
  const KINDS = ['lantern', 'storm', 'path'];
  const REWARD = {
    lantern: { standing: 12, items: { ship_repair: 2 } },
    storm:   { standing: 12, items: { health_potion: 2 }, bonus: { ship_repair: 1 } },    // the bonus is for a safe passage (the boat finishes with at least 50%)
    path:    { standing: 15, items: { ship_repair: 1, health_potion: 1 } }
  };
  const STORM = { limit: 6, boat: 100, strike: 0.7, safe: 50, mend: 40, mendMax: 5, hp: 14000, dmg: 34 };   // the boat loses `strike` a hit (more with crew down, less under a ward); healing the crew mends her
  const PATH = { hp: 1800, dmg: 52 };
  const DEFS = {
    lantern: { icon: '🏮', name: 'Keep the Lantern Lit', desc: 'Marit’s rota has a gap this week. Aisyah will lead a check of the beacon on the cliff and a restock of the refuge store. A short walk, no fighting, and nobody is rushed.' },
    storm:   { icon: '⛈️', name: 'Storm Watch', desc: 'A fishing boat is still out in a rising blow. See her in past the rocks. Wards and healing keep her safe, and nobody has to cast anything in particular.' },
    path:    { icon: '⚡', name: 'Clear the Refuge Path', desc: 'A young stormback has settled on the cliff path again. One optional fight to clear it, so the rota can get through.' }
  };
  const ITEM_NAMES = { ship_repair: 'Repair Kit', health_potion: 'Health Potion', mana_potion: 'Mana Potion' };

  // ---- state and gates ----
  function st(){ const h = game.hearthbay = game.hearthbay || {}; h.paid = h.paid || {}; h.runs = h.runs || {}; h.serial = h.serial || 0; return h; }
  function crewFound(){ return CREW.filter(function(id){ return id === 'san' || !!(game.foundCompanions && game.foundCompanions[id]); }); }
  // open once the whole ensemble is blessed and the outer refuge is open; the Founders' Blessing is one grant for all thirteen, but check each so a partial state never opens it
  window.hearthbayContractsOpen = function(){
    try {
      if (!game || !game.arc42Complete || !game.crimsonHorizonRefugeOpen) return false;
      if (typeof window.blessedEligible !== 'function' || !window.blessedEligible()) return false;
      if (!CREW.every(function(id){ return window.isBlessed(id); })) return false;
      return typeof isPortUnlocked === 'function' ? !!isPortUnlocked('hearthbay') : true;
    } catch (e) { return false; }
  };
  function atHearthbay(){ return game.location === 'hearthbay'; }
  function save(){ try { if (typeof saveGameQuiet === 'function') saveGameQuiet(); } catch (e) {} }
  function esc2(s){ return typeof esc === 'function' ? esc(s) : String(s); }
  function rewardText(kind){
    const r = REWARD[kind], bits = ['Hearthbay standing +' + r.standing];
    Object.keys(r.items).forEach(function(k){ bits.push(r.items[k] + ' ' + ITEM_NAMES[k] + (r.items[k] > 1 ? 's' : '')); });
    return bits.join(' · ') + (r.bonus ? ' (a safe passage adds ' + Object.keys(r.bonus).map(function(k){ return r.bonus[k] + ' ' + ITEM_NAMES[k]; }).join(', ') + ')' : '');
  }
  function make(kind){
    const h = st(); h.serial++;
    const d = DEFS[kind];
    return { id: 'hb_' + kind + '_' + h.serial, type: 'variety', vtype: 'hb_' + kind, hb: kind, c: 0, need: 1, done: false, step: 0, icon: d.icon, name: d.name, desc: d.desc, rw: { xp: 0, gold: 0, rep: 0 }, rewardText: rewardText(kind) };
  }
  function isHb(q){ return !!(q && q.hb && KINDS.indexOf(q.hb) >= 0); }

  // ---- the board: the same refreshQuests the Tavern already uses ----
  const oldRefresh = window.refreshQuests;
  if (typeof oldRefresh === 'function') {
    window.refreshQuests = function(){
      const r = oldRefresh.apply(this, arguments);
      try {
        if (!window.hearthbayContractsOpen()) return r;
        const locked = !!game.questsLocked;
        let list = (game.activeQuests || []).slice();
        KINDS.forEach(function(kind){
          if (list.some(function(q){ return isHb(q) && q.hb === kind; })) return;
          if (list.length >= 10) {
            // a full board makes room by dropping a posting nobody has started; a locked board is left alone and gets the posting when a place opens
            if (locked) return;
            let i = list.length - 1;
            while (i >= 0 && (isHb(list[i]) || list[i].done || (list[i].c || 0) > 0 || list[i].type === 'deliver')) i--;
            if (i < 0) return;
            list.splice(i, 1);
          }
          list.push(make(kind));
        });
        game.activeQuests = list;
      } catch (e) { if (window.console) console.warn('hearthbay postings failed', e); }
      return r;
    };
  }

  // ---- what the board shows: a button, only at Hearthbay ----
  window.questItemExtra = function(q){
    if (!isHb(q)) return '';
    if (game.hbFight && game.hbFight.id === q.id && game.inCombat) return '<div style="font-size:.76rem;opacity:.8;margin-top:5px;">In progress: finish the fight first.</div>';
    const here = atHearthbay(), label = q.hb === 'lantern' ? (q.step > 0 ? '🏮 Carry on up the cliff' : '🏮 Go up with Aisyah') : q.hb === 'storm' ? '⛈️ Take the watch' : '⚡ Clear the path';
    return '<div style="margin-top:6px;">' + (here ? '<button class="btn btn-small btn-success" onclick="hearthbayContract(\'' + q.id + '\')">' + label + '</button>' : '<span style="font-size:.76rem;opacity:.75;">📍 Do this at Hearthbay.</span>') +
      '<span style="font-size:.72rem;opacity:.65;"> Optional. It waits for you.</span></div>';
  };

  window.hearthbayContract = function(id){
    const q = (game.activeQuests || []).find(function(x){ return x && x.id === id; });
    if (!isHb(q) || q.done) return;
    if (!window.hearthbayContractsOpen()) { if (typeof toast === 'function') toast('The refuge contracts are not open yet.'); return; }
    if (!atHearthbay()) { if (typeof toast === 'function') toast('⚓ This one is done at Hearthbay.', 3000); return; }
    if (q.hb === 'lantern') { lanternStep(q); return; }
    if (game.inCombat) { if (typeof toast === 'function') toast('Finish the current fight first.'); return; }
    startFight(q);
  };

  // ---- payment: once per posting ----
  function payout(q, extra){
    const h = st();
    if (!q || h.paid[q.id]) return false;
    h.paid[q.id] = true;
    const r = REWARD[q.hb], got = [];
    game.consumables = game.consumables || {};
    const items = Object.assign({}, r.items); if (extra && r.bonus) Object.keys(r.bonus).forEach(function(k){ items[k] = (items[k] || 0) + r.bonus[k]; });
    Object.keys(items).forEach(function(k){ game.consumables[k] = (game.consumables[k] || 0) + items[k]; got.push(items[k] + ' ' + ITEM_NAMES[k] + (items[k] > 1 ? 's' : '')); });
    game.portStanding = game.portStanding || {};
    game.portStanding.hearthbay = (game.portStanding.hearthbay || 0) + r.standing;
    h.runs[q.hb] = (h.runs[q.hb] || 0) + 1;
    game.activeQuests = (game.activeQuests || []).filter(function(x){ return x && x.id !== q.id; });
    game.hbFight = null;
    try { window.refreshQuests(); } catch (e) {}                          // the posting is replaced through the ordinary board flow
    if (typeof logEvent === 'function') logEvent('🔥 Hearthbay: ' + q.name + ' done. +' + r.standing + ' standing, ' + got.join(', ') + '.', 'good');
    save();
    try { if (typeof updateUI === 'function') updateUI(); } catch (e) {}
    return got.join(', ') + ' and +' + r.standing + ' Hearthbay standing';
  }

  // ---- Keep the Lantern Lit: three short steps, resumable ----
  const LANTERN = [
    { title: '🏮 The Cliff Stair', text: 'Aisyah takes the lead without being asked, Marit’s rota book under one arm and the lamp log under the other. Joel carries the oil, Mezstorm watches the sky, and Soel pads along three steps behind as if the climb were his idea.<br><br>“Every watch signs the log,” Aisyah says. “If it is not written down, it did not happen.” By the top of the stair she has found the last three entries, and the gap Marit was worried about.', next: 'Climb on' },
    { title: '🏮 The Beacon', text: 'The beacon house is a squat stone room with a lamp as tall as a child. Aisyah checks the glass for salt, the wick for fray and the oil for water, and finds everything either fine or fixable. Joel tops up the reservoir. Mezstorm tells them the wind will back round before dark, and trims the shutters to suit.<br><br>Aisyah signs the log and lets the oldest watcher’s pen, which is tied to the desk, finish the line.', next: 'Check the store' },
    { title: '🏮 The Refuge Store', text: 'Below the beacon, the refuge store is a dry cellar with a shelf for every kind of thing a stranded sailor might need. Aisyah counts it twice, restocks the lamp oil, the kindling, the blankets and the biscuit, and moves the full tin of tar to where Wyl can find it in the dark.<br><br>“Done,” she says, and rules a neat line under the list. Hearthbay’s keys stay where they belong, and the lamp is lit by the time they reach the harbor.', next: 'Back down' }
  ];
  function lanternStep(q){
    const n = Math.max(0, Math.min(LANTERN.length - 1, q.step || 0)), s = LANTERN[n];
    if (typeof showModal !== 'function') return;
    showModal(s.title, s.text, [
      { text: s.next, action: function(){
        if (typeof closeModal === 'function') closeModal();
        const live = (game.activeQuests || []).find(function(x){ return x && x.id === q.id; });
        if (!live || live.done || st().paid[live.id]) return;               // a posting already paid (or gone) cannot be run again
        if (n >= LANTERN.length - 1) {
          const got = payout(live, false);
          if (got && typeof window.notify === 'function') window.notify({ icon: '🏮', title: 'The lantern is lit', text: got + '.', kind: 'info', duration: 7000 });
          try { if (typeof renderTavern === 'function' && document.getElementById('tavernScreen').classList.contains('active')) renderTavern(); } catch (e) {}
        } else { live.step = n + 1; save(); setTimeout(function(){ lanternStep(live); }, 200); }
      } },
      { text: 'Not now', action: function(){ if (typeof closeModal === 'function') closeModal(); save(); } }
    ]);
  }

  // ---- the two fights ----
  function startFight(q){
    if (typeof startCombat !== 'function') return;
    const crew = crewFound();
    game.hbFight = { id: q.id, kind: q.hb, boat: q.hb === 'storm' ? STORM.boat : null, at: game.day || 0 };
    if (q.hb === 'storm') {
      startCombat({ kind: 'crimson_horizon', key: 'hb_storm', enemy: { name: 'The Squall Line', icon: '⛈️', hp: STORM.hp, dmg: STORM.dmg, xp: 0, gold: 0, hbStorm: true,
        desc: 'A fishing boat is out in the blow. Hold the squall off her for ' + STORM.limit + ' rounds. Wards and healing keep her safe; the squall breaking early counts too.' } });
    } else {
      startCombat({ kind: 'crimson_horizon', key: 'hb_path', enemy: { name: 'A Young Stormback', icon: '⚡', hp: PATH.hp, dmg: PATH.dmg, xp: 0, gold: 0, hbPath: true,
        desc: 'A young stormback on the cliff path, mane crackling. One fight: clear it from the path.' } });
    }
    game.combatPartyOverride = crew;                                        // the canon crew, whoever is fielded by hand
    if (typeof logCombat === 'function') logCombat(q.hb === 'storm' ? '⛵ <b>' + STORM.limit + ' rounds.</b> The boat is counting on you.' : '⚡ <b>Clear the path.</b> No rush: the whole crew is here.');
    save();
  }
  function fightOn(){ return !!(game.hbFight && game.inCombat && !game.combatResolved && game.combatEnemy && (game.combatEnemy.hbStorm || game.combatEnemy.hbPath)); }

  // the fixed party: the canon crew only (no hired hand and no one fielded by hand in their place)
  const oldParty = window.getCrimsonCombatParty;
  if (typeof oldParty === 'function') {
    window.getCrimsonCombatParty = function(){
      const full = oldParty.apply(this, arguments);
      return fightOn() ? full.filter(function(m){ return !m.temp && CREW.indexOf(m.id) >= 0; }) : full;
    };
    try { getCrimsonCombatParty = window.getCrimsonCombatParty; } catch (e) {}
  }

  function settle(how){
    const f = game.hbFight, e = game.combatEnemy;
    if (!f || !e || game.combatResolved) return;
    game.combatResolved = true; game.inCombat = false; game.combatPartyOverride = null; game.autoBattle = false;
    if (game.combatActionTimer) { clearTimeout(game.combatActionTimer); game.combatActionTimer = null; }
    try { if (typeof stopAutoBattle === 'function') stopAutoBattle(); } catch (er) {}
    const q = (game.activeQuests || []).find(function(x){ return x && x.id === f.id; });
    const storm = f.kind === 'storm', boat = Math.round(f.boat == null ? 0 : f.boat);
    const win = storm ? (how === 'time' || how === 'win') && boat > 0 : how === 'win';
    let msg;
    if (win && q) {
      const safe = storm && boat >= STORM.safe, got = payout(q, safe);
      msg = storm ? (how === 'win' ? 'The squall breaks and the boat runs in ahead of it.' : 'The boat reaches the harbor.') + (safe ? ' She is barely scratched.' : ' She is battered, but she is in.') + ' ' + (got || '') + '.'
        : 'The young stormback bolts down the far side of the cliff, and the path is clear. ' + (got || '') + '.';
    } else {
      // a miss costs nothing: the crew is restored and the posting is still there to try again, whenever
      try { getCrimsonCombatParty().forEach(function(m){ game.partyHp[m.id] = effectiveMaxHp(m); game.partyMp[m.id] = effectiveMaxMp(m); }); } catch (er) {}
      game.hbFight = null;
      msg = storm ? (boat <= 0 ? 'The boat has to turn back into the harbor. Nobody is hurt, and the posting is still open.' : 'You fall back. The boat finds her own way in. Nobody is hurt, and the posting is still open.')
        : 'You fall back from the path. Nobody is hurt, and the posting is still open.';
    }
    game.pendingPostBattle = { message: msg, buttonsHtml: '<button class="btn btn-success" onclick="exitBattleToPort(); goScreen(\'tavern\')">🍺 Back to the Tavern</button> <button class="btn" onclick="exitBattleToPort()">🏛️ Return to Port</button>' };
    save();
    try { if (typeof renderPendingPostBattle === 'function') renderPendingPostBattle(); } catch (er) {}
  }

  const oldVictory = window.handleVictory;
  if (typeof oldVictory === 'function') window.handleVictory = function(){
    if (fightOn()) { try { settle('win'); } catch (er) { console.error('hearthbay win', er); } return; }   // no trophy, no reputation, no drops: it is a posting, not a boss
    return oldVictory.apply(this, arguments);
  };
  const oldDefeat = window.handleDefeat;
  if (typeof oldDefeat === 'function') window.handleDefeat = function(){
    if (fightOn()) { try { settle('defeat'); } catch (er) { console.error('hearthbay defeat', er); } try { if (typeof renderPendingPostBattle === 'function') renderPendingPostBattle(); } catch (er) {} return; }
    return oldDefeat.apply(this, arguments);
  };
  const oldFlee = window.fleeCombat;
  if (typeof oldFlee === 'function') window.fleeCombat = function(){
    if (fightOn()) { try { settle('retreat'); } catch (er) { console.error('hearthbay retreat', er); } if (typeof window.renderCombat === 'function') window.renderCombat(); return; }
    return oldFlee.apply(this, arguments);
  };

  // the boat: every strike of the squall also hits the boat; a ward under the crew softens it, crew standing keeps it lighter
  const oldCounter = window.enemyCounterAttack;
  if (typeof oldCounter === 'function') window.enemyCounterAttack = function(){
    const r = oldCounter.apply(this, arguments);
    try {
      const f = game.hbFight, e = game.combatEnemy;
      if (f && f.kind === 'storm' && e && e.hbStorm && game.inCombat && !game.combatResolved) {
        const party = getCrimsonCombatParty(), down = party.filter(function(m){ return partyHpOf(m) <= 0; }).length / Math.max(1, party.length);
        let d = STORM.strike * (1 + down);
        if ((game.shieldTurns || 0) > 0) d *= 1 - Math.min(0.6, game.shieldPct || 0);
        if (game.allyShield) d *= 0.95;
        f.boat = Math.max(0, Math.round((f.boat - d) * 100) / 100);
        if (f.boat <= 0) settle('lost');
      }
    } catch (er) { console.error('hearthbay boat', er); }
    return r;
  };
  // healing the crew mends the boat: any heal (a spell or a blessing) adds a little, in proportion to how much of the crew's health it restored
  function crewHp(){ try { return getCrimsonCombatParty().reduce(function(a, m){ return a + Math.max(0, partyHpOf(m)); }, 0); } catch (e) { return 0; } }
  function crewMax(){ try { return getCrimsonCombatParty().reduce(function(a, m){ return a + effectiveMaxHp(m); }, 0) || 1; } catch (e) { return 1; } }
  function mendAround(name){
    const old = window[name];
    if (typeof old !== 'function') return;
    window[name] = function(){
      const f = game.hbFight, on = f && f.kind === 'storm' && game.inCombat && !game.combatResolved, h0 = on ? crewHp() : 0;
      const r = old.apply(this, arguments);
      try { if (on && game.hbFight === f && f.boat != null) { const up = crewHp() - h0; if (up > 0) f.boat = Math.min(STORM.boat, Math.round((f.boat + Math.min(STORM.mendMax, up / crewMax() * STORM.mend)) * 100) / 100); } } catch (e) {}
      return r;
    };
  }
  mendAround('castSpell'); mendAround('useBlessedAbility');

  const oldRender = window.renderCombat;
  if (typeof oldRender === 'function') window.renderCombat = function(){
    const r = oldRender.apply(this, arguments);
    try {
      const f = game.hbFight, e = game.combatEnemy;
      if (f && f.kind === 'storm' && e && e.hbStorm && game.inCombat && !game.combatResolved) {
        if ((game.combatRound || 1) > STORM.limit) { settle('time'); return oldRender.apply(this, arguments); }
        let bar = document.getElementById('hbBoat');
        const roster = document.getElementById('combatPartyRoster');
        if (!bar && roster) { bar = document.createElement('div'); bar.id = 'hbBoat'; bar.style.cssText = 'margin:6px 0;font-size:.85rem;'; roster.insertAdjacentElement('afterend', bar); }
        if (bar) bar.innerHTML = '⛵ Fishing boat: <b>' + Math.round(f.boat) + '%</b> · round ' + Math.min(STORM.limit, game.combatRound || 1) + '/' + STORM.limit;
      } else { const old = document.getElementById('hbBoat'); if (old) old.remove(); }
    } catch (er) { console.error('hearthbay render', er); }
    return r;
  };

  // for tests/balance-sim.js: the stormback fight as the simulator runs the others (the storm watch is a round-limited boat objective and is checked in tests/check-hearthbay.js)
  window.hearthbaySimFights = function(){ return [{ kind: 'group', key: 'hb_path', label: '🔥 Hearthbay · Clear the Refuge Path', arc: 33, enemies: [{ name: 'A Young Stormback', icon: '⚡', hp: PATH.hp, dmg: PATH.dmg, xp: 0, gold: 0, desc: 'sim' }] }]; };

  window.HEARTHBAY_CONTRACTS = { CREW: CREW, REWARD: REWARD, STORM: STORM, PATH: PATH, isHb: isHb, make: make };
})();
