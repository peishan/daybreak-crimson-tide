(function(){
  // -------------------------------------------------------------------
  // MORE KINDS OF TAVERN CONTRACT, AND A BOARD THAT KEEPS ITS MIX.
  //
  // The Tavern board offered only a handful of jobs (hunt this, deliver that, move cargo), and once the sequel's ports opened, a couple of dozen
  // fixed deliveries joined the same pool, so the board filled with "sell X at Y" and the old contracts almost never came up again.
  // This adds five new kinds of contract and keeps the board mixed:
  //   battles     Win N battles, anywhere (counts every victory, so it works in the sequel)
  //   sea hunt    Sink N hostile ships or sea monsters on a voyage
  //   profit      Earn N gold selling cargo
  //   stock       Buy N of a particular trade good
  //   voyages     Complete N voyages
  // Each kind has several names and descriptions, a random size, and rewards in line with the delivery contracts. No kind takes more than a few
  // slots: at most MAX_FIXED of the sequel's fixed deliveries, and at most MAX_PER_KIND of any other. A contract you have started is never taken
  // away, and a locked board is left alone except to fill empty places. State: ordinary entries in game.activeQuests with type 'variety'.
  // Tune: MAX_FIXED, MAX_PER_KIND, the SIZE and REWARD numbers in make().
  // -------------------------------------------------------------------
  const BOARD = 10, MAX_FIXED = 3, MAX_PER_KIND = 2;
  const KINDS = ['battles', 'sea', 'profit', 'stock', 'voyages'];
  function pick(a){ return a[Math.floor(Math.random() * a.length)]; }
  function between(a, b){ return a + Math.floor(Math.random() * (b - a + 1)); }
  function openPorts(){ try { return PORTS.filter(function(p){ return isPortUnlocked(p.id); }); } catch (e) { return []; } }
  function canSail(){ return openPorts().length >= 2; }
  function isSea(key){
    key = String(key || '');
    return (typeof SEA_ENEMIES !== 'undefined' && !!SEA_ENEMIES[key]) || key.indexOf('chsea_') === 0;
  }
  function tradeGood(){
    const ids = Object.keys(GOODS).filter(function(g){ return g !== 'contraband' && (typeof deliveryGoodAvailable !== 'function' || deliveryGoodAvailable(g)); });
    return ids.length ? pick(ids) : null;
  }
  function eligible(kind){
    if (kind === 'sea' || kind === 'voyages') return canSail();
    if (kind === 'stock') return !!tradeGood();
    return true;
  }
  let serial = 0;
  function make(kind){
    const id = 'v_' + kind + '_' + Date.now().toString(36) + (serial++).toString(36);
    const base = { id: id, type: 'variety', vtype: kind, c: 0, done: false };
    if (kind === 'battles') {
      const need = between(4, 8);
      const t = pick([['⚔️', 'Prove the Crew', 'A captain across the quay wants proof the Crimson Tide can still fight. Win {n} battles, wherever you meet them.'],
        ['🛡️', 'Keep the Peace', 'Word has gone round that the crew keeps trouble off the docks. Win {n} battles to keep it so.'],
        ['🔥', 'Seasoning', 'A veteran offers a purse to any crew that can win {n} battles. Any battle counts.'],
        ['🥊', 'Fighting Fit', 'The crew has been sitting at anchor too long. Win {n} battles and loosen them up.']]);
      return Object.assign(base, { need: need, icon: t[0], name: t[1], desc: t[2].replace('{n}', need), rw: { xp: need * 90, gold: need * 60, rep: 4 } });
    }
    if (kind === 'sea') {
      const need = between(2, 4);
      const t = pick([['🌊', 'Clear the Lanes', 'Traders will not leave harbour while the lanes are watched by raiders and sea beasts. Sink {n} hostile ships or monsters at sea.'],
        ['⚓', 'Rough Water', 'The harbour master is tired of salvage and widows. Defeat {n} enemies met on a voyage.'],
        ['🐙', 'A Quieter Sea', 'Fishers are losing nets to something in the deep. Defeat {n} enemies at sea.'],
        ['🏴‍☠️', 'Letters of Marque', 'A shipping house will pay for every hostile you defeat at sea. Bring them {n}.']]);
      return Object.assign(base, { need: need, icon: t[0], name: t[1], desc: t[2].replace('{n}', need), rw: { xp: need * 140, gold: need * 100, rep: 6 } });
    }
    if (kind === 'profit') {
      const need = pick([400, 600, 800, 1000, 1500]);
      const t = pick([['💰', 'A Good Week', 'A broker wants to see what the crew can do with a hold of cargo. Earn {n}g selling goods.'],
        ['📈', 'Beat the Market', 'Prices are moving, and a trading house will pay a bonus to a captain who can ride them. Earn {n}g from sales.'],
        ['🪙', 'Pay Day', 'The crew\'s share needs topping up. Sell cargo for {n}g.'],
        ['🧾', 'Clear the Ledger', 'A merchant\'s books are short. Help them close the gap by selling {n}g of cargo.']]);
      return Object.assign(base, { need: need, icon: t[0], name: t[1], desc: t[2].replace('{n}', need), rw: { xp: Math.round(need * 0.25), gold: Math.round(need * 0.3), rep: 3 } });
    }
    if (kind === 'stock') {
      const gid = tradeGood(), good = GOODS[gid], need = between(8, 20);
      const t = pick(['A buyer is setting up a stall and needs a captain to stock the hold. Buy {n}x {g}.', 'Word is {g} will be short next season. Buy {n}x {g} before the price turns.',
        'The galley wants {g}, and so does half the quay. Buy {n}x {g}.', 'A cargo agent will pay a finder\'s fee on any captain who stocks {n}x {g}.']);
      return Object.assign(base, { need: need, good: gid, icon: good.icon, name: 'Stock ' + good.name,
        desc: t.replace(/\{n\}/g, need).replace(/\{g\}/g, good.icon + ' ' + good.name), rw: { xp: Math.round(need * good.basePrice * 0.5), gold: Math.round(need * good.basePrice * 0.4), rep: 3 } });
    }
    const need = between(2, 4);
    const t = pick([['🧭', 'Keep Moving', 'A chartmaker wants the crew\'s logbook full. Complete {n} voyages.'],
      ['⛵', 'Show the Flag', 'The Crimson Tide should be seen in more harbours. Complete {n} voyages between ports.'],
      ['🗺️', 'The Long Way Round', 'A cartographer will pay for fresh soundings. Make {n} voyages.'],
      ['📜', 'Regular Run', 'A shipping clerk wants a steady crew on the lanes. Complete {n} voyages.']]);
    return Object.assign(base, { need: need, icon: t[0], name: t[1], desc: t[2].replace('{n}', need), rw: { xp: need * 160, gold: need * 120, rep: 5 } });
  }

  function category(q){
    if (q.type === 'variety') return 'v:' + q.vtype;
    if (q.type === 'kill') return 'kill';
    if (q.type === 'trade_volume') return 'trade';
    if (q.type === 'deliver') return /^q_deliver_/.test(q.id) ? 'deliver' : 'fixed';
    return 'other';
  }
  function cap(cat){ return cat === 'fixed' ? MAX_FIXED : MAX_PER_KIND; }
  function counts(list){ const c = {}; list.forEach(function(q){ const k = category(q); c[k] = (c[k] || 0) + 1; }); return c; }

  const oldRefresh = window.refreshQuests;
  if (typeof oldRefresh === 'function') {
    window.refreshQuests = function(){
      const r = oldRefresh.apply(this, arguments);
      try {
        const locked = !!game.questsLocked;
        let list = (game.activeQuests || []).slice();
        if (!locked) {
          // trim any kind that has taken too many places (only contracts not yet started)
          const c = counts(list);
          Object.keys(c).forEach(function(cat){
            let over = c[cat] - cap(cat);
            for (let i = list.length - 1; over > 0 && i >= 0; i--) {
              const q = list[i];
              if (category(q) === cat && !q.done && !(q.c > 0)) { list.splice(i, 1); over--; }
            }
          });
        }
        // fill empty places, preferring the kinds the board has least of
        let guard = 0;
        while (list.length < BOARD && guard++ < 20) {
          const c = counts(list);
          const open = KINDS.filter(function(k){ return eligible(k) && (c['v:' + k] || 0) < MAX_PER_KIND; });
          if (!open.length) break;
          open.sort(function(a, b){ return (c['v:' + a] || 0) - (c['v:' + b] || 0) || Math.random() - 0.5; });
          list.push(make(open[0]));
        }
        game.activeQuests = list;
      } catch (e) { if (window.console) console.warn('contract variety failed', e); }
      return r;
    };
  }

  // ---- progress ----
  function bump(vtype, amount, good){
    let any = false;
    (game.activeQuests || []).forEach(function(q){
      if (q.type !== 'variety' || q.vtype !== vtype || q.done) return;
      if (vtype === 'stock' && q.good !== good) return;
      q.c = Math.min(q.need, (q.c || 0) + amount); any = true;
      if (q.c >= q.need) {
        q.done = true;
        try { gainXP(q.rw.xp); } catch (e) {}
        game.gold += q.rw.gold; game.reputation = (game.reputation || 0) + (q.rw.rep || 0);
        if (typeof toast === 'function') toast('🎯 Contract complete: ' + q.name + ' · +' + q.rw.xp + ' XP · +' + q.rw.gold + 'g');
      } else if (typeof window.progressToast === 'function') window.progressToast('📜 ' + q.name + ': ' + q.c + '/' + q.need);
    });
    if (!any) return;
    game.activeQuests = (game.activeQuests || []).filter(function(q){ return !q.done; });
    try { if (typeof saveGameQuiet === 'function') saveGameQuiet(); } catch (e) {}
    try { window.refreshQuests(); } catch (e) {}
  }
  window.contractVarietyBump = bump;

  const oldProgress = window.checkQuestProgress;
  if (typeof oldProgress === 'function') {
    window.checkQuestProgress = function(type, target, amount){
      const r = oldProgress.apply(this, arguments);
      try {
        if (type === 'kill') { bump('battles', 1); if (isSea(target)) bump('sea', 1); }
      } catch (e) {}
      return r;
    };
  }
  const oldBuy = window.buyGood;
  if (typeof oldBuy === 'function') {
    window.buyGood = function(goodId, qty){
      const had = Number((game.cargo || {})[goodId] || 0);
      const r = oldBuy.apply(this, arguments);
      try { const got = Number((game.cargo || {})[goodId] || 0) - had; if (got > 0) bump('stock', got, goodId); } catch (e) {}
      return r;
    };
  }
  const oldSell = window.sellGood;
  if (typeof oldSell === 'function') {
    window.sellGood = function(goodId, qty){
      const g0 = game.gold || 0;
      const r = oldSell.apply(this, arguments);
      try { const earned = (game.gold || 0) - g0; if (earned > 0) bump('profit', earned); } catch (e) {}
      return r;
    };
  }
  const oldVoyage = window.doVoyage;
  if (typeof oldVoyage === 'function') {
    window.doVoyage = function(){
      const r = oldVoyage.apply(this, arguments);
      try { bump('voyages', 1); } catch (e) {}
      return r;
    };
  }
})();
