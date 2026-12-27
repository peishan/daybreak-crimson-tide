(function(){
  // -------------------------------------------------------------------
  // STRONGHOLDS AND LETTERS. What the journal (scripts/daybreak-story.js) leaves behind in Aethon.
  //
  //   * THREE STRONGHOLDS, each opened by finishing a chapter: the Gatehouse (060, shelter), Ashfall Market (068, trade and resupply) and Rustbound Docks
  //     (076, repair and supply). Being at the place in the story and having it as a place to come back to are separate: the strongholds open when the
  //     chapter is READ, and nothing is stored (it is worked out from the chapters read, so older saves are brought forward as they are).
  //   * ONE SHARED STRONGHOLD PANEL (Daybreak tab, while the ship is at an open stronghold) with only the actions that stronghold has: Rest (free,
  //     once a day, the crew restored), Trade (the place's market), Supplies (potions and repair kits, at their usual prices), Repair (the hull, 3g a point)
  //     and the Request board.
  //   * REQUESTS: two at each stronghold, optional, independent of the journal. Kill requests count wins over the local monsters anywhere in Aethon after you
  //     take them; deliveries are taken at one stronghold and handed in at another. Each pays once per claim (the state is saved BEFORE the reward), then
  //     comes back on the board three days later, the way the daily bounty board resets. State: game.daybreakRequests = {id:{state,c,day}}.
  //   * LETTERS: Widow's Watch is a letter stop from chapter 090. Letter state is derived from the chapters (084 posted, 088 reply, 090 second letter), so
  //     waiting, a Voyage round trip and revisiting the lighthouse never move the first reply forward, and re-reading a letter never completes anything again.
  // Tune: STRONG, REQUESTS, REPLY.
  // -------------------------------------------------------------------
  const isDb = function(id){ return typeof window.isDaybreakPort === 'function' && window.isDaybreakPort(id); };
  const read = function(n){ try { return !!(window.daybreakChapterRead && window.daybreakChapterRead(n)); } catch (e) { return false; } };
  const lvl = function(){ try { return Math.max(1, level()); } catch (e) { return 1; } };
  const esc = function(s){ return String(s == null ? '' : s).replace(/[&<>"]/g, function(c){ return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  const placeName = function(id){ try { const p = PORTS.find(function(x){ return x.id === id; }); return p ? p.name : id; } catch (e) { return id; } };
  const GOODS_DEF = function(){ return (typeof GOODS !== 'undefined') ? GOODS : {}; };

  const STRONG = {
    db_gatehouse_stronghold: { chapter: 60, name: 'Gatehouse Stronghold', icon: '🛡️', actions: ['rest', 'requests'], text: 'A courtyard with a pump, a covered passage, and a wall where someone is always on watch. A place to put your boots down.' },
    db_ashfall_market:       { chapter: 68, name: 'Ashfall Market Stronghold', icon: '🪙', actions: ['trade', 'supplies', 'requests'], text: 'The loading yard behind the cloth stalls, and a market that has gone back to honest weights. Mara keeps the first stall.' },
    db_rustbound_docks:      { chapter: 76, name: 'Rustbound Docks Stronghold', icon: '⚓', actions: ['repair', 'supplies', 'trade', 'requests'], text: 'The first berth, with a shift sheet that has a closing time on it, a storekeeper with the riverside room open, and the Foreman on the bench outside.' },
    db_the_drowned_ledger:   { chapter: 97, requestsFrom: 99, name: 'Counting-House Storehouse', icon: '🏚️', actions: ['rest', 'supplies', 'requests'], text: 'A dry floor, two shelves and a bench long enough to sleep on, in the old storehouse above the flooded vaults. The dockworkers keep a lamp and a water jug by the door, a place to wait if the water comes up before you are across.' }
    ,
    db_the_ridge_waystation: { chapter: 105, name: 'Ridge Waystation', icon: '🪨', actions: ['rest', 'supplies'], text: 'The keeper’s room, with old stone on the windowsill, spare blankets and supplies kept for travellers, and tea for anyone who sits down. A place to stop on the way along the ridge.' },
    db_the_unbroken_vale: { chapter: 162, name: 'Mended Sanctum', icon: '🌿', actions: ['rest', 'supplies'], text: 'The small sanctum the Daybreak party helped restore in the Mended Grove: a quiet place to rest, with supplies kept for people passing through and a corner where the children can be kept safe.' },
    db_the_held_line: { chapter: 173, name: 'Held Line Watch', icon: '🛡️', actions: ['rest', 'supplies'], text: 'A watch post set up by both parties, with supplies left where later visitors can reach them, so that somebody can come back before the line gets this bad again.' },
    db_the_last_warren: { chapter: 187, name: 'Warren Refuge', icon: '🐇', actions: ['rest', 'supplies'], text: 'The refuge of the surviving Bunnies, which keeps its records and the names it wants to remember. It is a safe place to rest, and its people decide who comes in.' },
    db_the_library: { chapter: 210, name: 'Library Reading Room', icon: '📚', actions: ['rest'], text: 'A reading room with an empty table for anyone willing to let the research take as long as it needs. A lamp burns, and Renn Evergreen is somewhere among the shelves.' },
    db_the_waystation: { chapter: 216, name: 'The Waystation', icon: '🐈', actions: ['rest'], text: 'A small stone waystation among trees, with a bench on the porch and a good many cats. It is a quiet place to sit, if you mind where.' },
    db_the_woodland_crossing: { chapter: 139, name: 'Woodland Rest Clearing', icon: '🏕️', actions: ['rest', 'supplies'], text: 'The rest clearing on the higher bank, with flat stones for sitting and a ring for a fire, marked on the chart as a place to come back to. The carriers who use the crossing keep a little water and bread here. The travellers you met are no longer here.' }
  };
  window.daybreakStrongholdOpen = function(id){
    const s = STRONG[id]; if (!s) return false;
    try { const st = window.daybreakStoryState ? window.daybreakStoryState() : null; if (st && st.legacy === 'all') return true; } catch (e) {}
    return read(s.chapter);
  };
  window.daybreakStrongholds = function(){ return Object.keys(STRONG); };

  // ---- requests ----
  // type: kill_region (wins over a region's monsters), kill_any, deliver (take here, hand in at `to`)
  const REQUESTS = [
    { id: 'gate_escort', at: 'db_gatehouse_stronghold', icon: '🛡️', name: 'Escort on the Gatehouse road', type: 'kill_region', region: 'aftermath-roads', need: 3, desc: 'Walk the road and see off three of the things that have been stopping the carts.' },
    { id: 'gate_ore', at: 'db_gatehouse_stronghold', icon: '⛏️', name: 'Ore for the market stalls', type: 'deliver', good: 'db_ore', need: 6, to: 'db_ashfall_market', desc: 'Six lots of ore for the Ashfall smiths, handed in at the market.' },
    { id: 'ash_lime', at: 'db_ashfall_market', icon: '🐀', name: 'The old lime shed', type: 'kill_any', need: 4, desc: 'Someone pays coin to clear the animals out of the old lime shed. Anything of Aethon’s counts.' },
    { id: 'ash_grain', at: 'db_ashfall_market', icon: '🌾', name: 'Meal for the Gatehouse', type: 'deliver', good: 'island_grain', need: 5, to: 'db_gatehouse_stronghold', desc: 'Mara promised the Gatehouse a sack. Carry five lots up the hill.' },
    { id: 'dock_berth', at: 'db_rustbound_docks', icon: '⚙️', name: 'Clear the second berth', type: 'kill_region', region: 'aftermath-roads', need: 3, desc: 'The second berth is full of old machinery that still thinks it has a shift. See off three.' },
    { id: 'ledger_vaults', at: 'db_the_drowned_ledger', icon: '🌊', name: 'The lower vaults', type: 'kill_region', region: 'aftermath-roads', need: 4, desc: 'The dock crews will not take the lower vaults while things still wander them. See off four.' },
    { id: 'ledger_sums', at: 'db_the_drowned_ledger', icon: '📒', name: 'The damp sums', type: 'kill_any', need: 5, desc: 'Something keeps adding columns in the dark. The crews would like it to stop. Five of Aethon’s creatures will do.' },
    { id: 'ledger_oil', at: 'db_the_drowned_ledger', icon: '🏮', name: 'Oil for the Docks', type: 'deliver', good: 'lamp_oil', need: 6, to: 'db_rustbound_docks', desc: 'The dock crews take turns keeping lights, and need oil for them. Six lots, handed in at the Rustbound Docks.' },
    { id: 'dock_rope', at: 'db_rustbound_docks', icon: '🪢', name: 'Rope for the Gatehouse gate', type: 'deliver', good: 'rope', need: 6, to: 'db_gatehouse_stronghold', desc: 'The Gatehouse gate runs on a counterweight, and the counterweight on rope. Six lots, delivered.' }
  ];
  const RESET_DAYS = 3;
  function st(){ game.daybreakRequests = game.daybreakRequests || {}; return game.daybreakRequests; }
  function rq(r){
    const s = st(); let x = s[r.id];
    if (!x) x = s[r.id] = { state: 'open', c: 0, day: 0 };
    if (x.state === 'claimed' && (game.day || 0) >= (x.day || 0) + RESET_DAYS) { x.state = 'open'; x.c = 0; }
    return x;
  }
  function reward(r){
    const L = lvl();
    if (r.type === 'deliver') { const price = (GOODS_DEF()[r.good] && GOODS_DEF()[r.good].basePrice) || 50; return { gold: Math.round(r.need * price * 1.5 + (100 + 4 * L) * 0.2), xp: Math.round((60 + 3 * L) * 0.3 * r.need) }; }
    return { gold: Math.round((100 + 4 * L) * 0.55 * r.need), xp: Math.round((60 + 3 * L) * 0.4 * r.need) };
  }
  function pay(r){
    const x = rq(r), rw = reward(r);
    if (x.state === 'claimed') return false;
    x.state = 'claimed'; x.day = game.day || 0;                       // recorded first: a repeated click, a reload or a campaign switch cannot pay it twice
    if (typeof saveGameQuiet === 'function') { try { saveGameQuiet(); } catch (e) {} }
    game.gold = (game.gold || 0) + rw.gold; if (typeof gainXP === 'function') gainXP(rw.xp);
    if (typeof window.notify === 'function') window.notify({ icon: r.icon, title: 'Request done', text: r.name + '. +' + rw.gold + 'g, +' + rw.xp + ' XP.', kind: 'info', duration: 5000 });
    if (typeof updateUI === 'function') { try { updateUI(); } catch (e) {} }
    if (typeof saveGameQuiet === 'function') { try { saveGameQuiet(); } catch (e) {} }
    return true;
  }
  window.ctDaybreakRequest = function(id, action){
    const r = REQUESTS.find(function(q){ return q.id === id; }); if (!r) return;
    if (!boardOpen(r.at)) return;
    const x = rq(r);
    if (action === 'take' && x.state === 'open' && game.location === r.at) { x.state = 'taken'; x.c = 0; }
    else if (action === 'claim' && x.state === 'ready' && game.location === r.at) pay(r);
    else if (action === 'deliver' && x.state === 'taken' && r.type === 'deliver' && game.location === r.to) {
      const have = (game.cargo && game.cargo[r.good]) || 0;
      if (have < r.need) { if (typeof toast === 'function') toast('📌 You need ' + r.need + ' in the hold (you have ' + have + ').', 3000); }
      else { game.cargo[r.good] = have - r.need; game.cargoUsed = Math.max(0, (game.cargoUsed || 0) - r.need * ((GOODS_DEF()[r.good] && GOODS_DEF()[r.good].weight) || 1)); pay(r); }
    }
    if (typeof saveGameQuiet === 'function') { try { saveGameQuiet(); } catch (e) {} }
    if (typeof window.renderDaybreak === 'function') window.renderDaybreak();
  };
  function requestHtml(id){
    const here = REQUESTS.filter(function(r){ return r.at === id; });
    const handIns = REQUESTS.filter(function(r){ return r.to === id && rq(r).state === 'taken'; });
    let h = '<div style="font-size:.78rem;opacity:.75;margin:6px 0 4px;">Optional. They are independent of the journal and come back three days after a claim.</div>';
    here.forEach(function(r){
      const x = rq(r), rw = reward(r);
      let act;
      if (x.state === 'open') act = '<button class="btn btn-small btn-success" onclick="ctDaybreakRequest(\'' + r.id + '\',\'take\')">Take</button>';
      else if (x.state === 'taken') act = r.type === 'deliver' ? '<span style="font-size:.76rem;opacity:.8;">Taken: hand in at ' + esc(placeName(r.to)) + '</span>' : '<span style="font-size:.76rem;opacity:.8;">' + x.c + ' / ' + r.need + '</span>';
      else if (x.state === 'ready') act = '<button class="btn btn-small btn-success" onclick="ctDaybreakRequest(\'' + r.id + '\',\'claim\')">Claim</button>';
      else act = '<span style="font-size:.76rem;opacity:.7;">✓ Done. Back in ' + Math.max(1, (x.day || 0) + RESET_DAYS - (game.day || 0)) + ' day(s).</span>';
      h += '<article class="quest-item"><strong>' + r.icon + ' ' + esc(r.name) + '</strong><br><span style="font-size:.8rem;opacity:.85;">' + esc(r.desc) + '</span><br><span style="font-size:.76rem;opacity:.75;">Reward ' + rw.gold + 'g, ' + rw.xp + ' XP</span><div style="margin-top:4px;">' + act + '</div></article>';
    });
    handIns.forEach(function(r){
      const have = (game.cargo && game.cargo[r.good]) || 0, G = GOODS_DEF()[r.good] || { icon: '', name: r.good };
      h += '<article class="quest-item" style="border-left-color:#e8c547;"><strong>📦 Hand in: ' + esc(r.name) + '</strong><br><span style="font-size:.8rem;opacity:.85;">' + r.need + ' × ' + G.icon + ' ' + esc(G.name) + ' (you have ' + have + '), from ' + esc(placeName(r.at)) + '.</span><div style="margin-top:4px;"><button class="btn btn-small' + (have >= r.need ? ' btn-success' : '') + '" onclick="ctDaybreakRequest(\'' + r.id + '\',\'deliver\')">Deliver</button></div></article>';
    });
    return h;
  }
  // kills over Aethon's monsters count for taken kill requests
  const oldVictory = window.handleVictory;
  window.handleVictory = function(){
    const e = game.combatEnemy;
    const r = oldVictory.apply(this, arguments);
    try {
      if (e && e.kind === 'harbor' && String(e.key || '').indexOf('db_m_') === 0 && isDb(game.location)) {
        const LOCS = window.daybreakLocs ? window.daybreakLocs() : []; const L = LOCS.find(function(l){ return l.id === game.location; });
        REQUESTS.forEach(function(q){
          if (q.type === 'deliver') return;
          const x = rq(q); if (x.state !== 'taken') return;
          const home = LOCS.find(function(l){ return l.id === q.at; });
          if (q.type === 'kill_region' && !(L && L.region === q.region)) return;
          x.c = Math.min(q.need, (x.c || 0) + 1); if (x.c >= q.need) x.state = 'ready';
        });
      }
    } catch (er) {}
    return r;
  };

  // ---- the shared stronghold panel ----
  const SUPPLIES = ['health_potion', 'mana_potion', 'ship_repair', 'reinforced_repair_kit'];
  function hullInfo(){ const max = Number(game.maxHealth) || 100, cur = Number(game.health); return { max: max, cur: isFinite(cur) ? cur : max }; }
  window.ctDaybreakRest = function(){
    const id = game.location; if (!STRONG[id] || !window.daybreakStrongholdOpen(id)) return;
    game.daybreakRestDay = game.daybreakRestDay || {};
    if (game.daybreakRestDay[id] === game.day) { if (typeof toast === 'function') toast('You have already rested here today.'); return; }
    game.daybreakRestDay[id] = game.day;
    if (typeof restoreAllAboardCrew === 'function') restoreAllAboardCrew();
    if (typeof logEvent === 'function') logEvent('🛏️ The crew rests at the ' + STRONG[id].name + '. Everyone is fully recovered.', 'good');
    if (typeof updateUI === 'function') { try { updateUI(); } catch (e) {} }
    if (typeof saveGameQuiet === 'function') { try { saveGameQuiet(); } catch (e) {} }
    if (typeof window.renderDaybreak === 'function') window.renderDaybreak();
  };
  window.ctDaybreakRepair = function(){
    const h = hullInfo(), need = Math.max(0, Math.ceil(h.max - h.cur)), cost = need * 3;
    if (!need) { if (typeof toast === 'function') toast('The hull is sound.'); return; }
    if ((game.gold || 0) < cost) { if (typeof toast === 'function') toast('Repairs would cost ' + cost + 'g.'); return; }
    game.gold -= cost; game.health = h.max;
    if (typeof logEvent === 'function') logEvent('🔧 The dock crews refit the hull for ' + cost + 'g.', 'good');
    if (typeof updateUI === 'function') { try { updateUI(); } catch (e) {} }
    if (typeof saveGameQuiet === 'function') { try { saveGameQuiet(); } catch (e) {} }
    if (typeof window.renderDaybreak === 'function') window.renderDaybreak();
  };
  window.ctDaybreakBuy = function(id){ if (typeof buyPotion === 'function') { buyPotion(id); if (typeof window.renderDaybreak === 'function') window.renderDaybreak(); } };
  window.ctDaybreakTrade = function(){ goScreen('port'); };
  window.ctDaybreakStrongholdRequests = function(){};
  // a stronghold's board can open later than the stronghold itself (the storehouse opens at 097, its requests at 099)
  function boardOpen(id){ const s = STRONG[id]; if (!s) return false; try { const st = window.daybreakStoryState ? window.daybreakStoryState() : null; if (st && st.legacy === 'all') return true; } catch (e) {} return !s.requestsFrom || read(s.requestsFrom); }
  function strongholdPanel(){
    const id = game.location, s = STRONG[id];
    if (!s || !window.daybreakStrongholdOpen(id)) return '';
    let h = '<div class="panel" style="margin-top:10px;border:1px solid rgba(232,197,71,.5);"><div class="panel-title">' + s.icon + ' ' + esc(s.name) + '</div><div style="font-size:.84rem;line-height:1.5;margin-bottom:8px;">' + esc(s.text) + '</div><div style="display:flex;flex-wrap:wrap;gap:6px;">';
    if (s.actions.indexOf('rest') !== -1) { const used = (game.daybreakRestDay || {})[id] === game.day; h += '<button class="btn btn-small btn-success" ' + (used ? 'disabled' : '') + ' onclick="ctDaybreakRest()">🛏️ Rest' + (used ? ' (done today)' : ' (free, once a day)') + '</button>'; }
    if (s.actions.indexOf('trade') !== -1) h += '<button class="btn btn-small btn-magic" onclick="ctDaybreakTrade()">🛒 Trade</button>';
    if (s.actions.indexOf('repair') !== -1) { const hi = hullInfo(), need = Math.max(0, Math.ceil(hi.max - hi.cur)); h += '<button class="btn btn-small" ' + (need ? '' : 'disabled') + ' onclick="ctDaybreakRepair()">🔧 Repair the hull' + (need ? ' (' + need * 3 + 'g)' : ' (sound)') + '</button>'; }
    h += '</div>';
    if (s.actions.indexOf('supplies') !== -1 && typeof POTION_CATALOG !== 'undefined') {
      h += '<div style="font-size:.78rem;opacity:.75;margin:10px 0 4px;">🎒 Supplies</div><div style="display:flex;flex-wrap:wrap;gap:6px;">' + SUPPLIES.map(function(pid){ const p = POTION_CATALOG.find(function(x){ return x.id === pid; }); return p ? '<button class="btn btn-small" onclick="ctDaybreakBuy(\'' + pid + '\')">' + p.icon + ' ' + esc(p.name) + ' · ' + p.price + 'g</button>' : ''; }).join('') + '</div>';
    }
    if (s.actions.indexOf('requests') !== -1 && boardOpen(id)) h += '<div style="font-size:.78rem;opacity:.75;margin:10px 0 0;">📋 Request board</div>' + requestHtml(id);
    return h + '</div>';
  }
  // hand-ins at a place that is not itself a stronghold with a board (none today), kept for safety
  function handInPanel(){ return ''; }

  // ---- letters ----
  const REPLY = [
    'The paper has the faint blue lines Fair Tide uses for its harbour books.',
    'The first lines say they were glad the two of them were safe. Then comes the answer to Joel’s question about breakfast, followed by a note that one of the mooring posts came loose after the last rain. Someone has drawn the crooked post in the margin.',
    'There is another line at the bottom, squeezed in sideways to fit: the twins have started setting a second spoon beside the first, even on mornings when nobody needs it. When asked what the extra one is for, they looked at each other and refused to say.'
  ];
  const SECOND_REPLY = [
    'The fold in the letter is still sharp. Fair Tide has received their reply.',
    'At the bottom of the sheet are two spoons drawn in different hands. One is about the length of a thumb. The other curves up the margin and nearly reaches the fold.'
  ];
  const DEPOSITED = [
    'San’s reply, written at a corner of Varel’s table, is in the upstairs drawer at Widow’s Watch. The dockworker moved the unused paper aside and said it would be kept dry.',
    'Joel’s two spoons are still in the margin, one noticeably larger than the other.',
    'No answer has come back yet. Leaving the letter is not the same as Fair Tide receiving it.'
  ];
  const PREPARED = [
    'San writes a short reply to Fair Tide at a corner of Varel’s table. She tells the twins that she has seen a road above the sea and that Aisyah has found them a place to rest along it.',
    'Joel leans over her shoulder and draws two spoons in the margin, one noticeably larger than the other.',
    'The reply is in the outgoing packet for Widow’s Watch. It has not been posted.'
  ];
  const SENT = ['We’re safe.', 'We’re thinking about them, and will write again as soon as we can.', 'Joel adds a question about the small thing one of the twins always insists on bringing to breakfast.'];
  const REPLIED = ['We got your letter.', 'San and Joel wrote it slowly over breakfast, so there was room for San to add her own lines.'];
  window.ctDaybreakLetter = function(which){
    const t = which === 'deposited' ? { title: '✉️ The reply in the drawer', body: DEPOSITED } : which === 'pending' ? { title: '✉️ The prepared reply', body: PREPARED } : which === 'third' ? { title: '📨 The second reply', body: SECOND_REPLY } : which === 'reply' ? { title: '📨 The first reply', body: REPLY } : (which === 'sent' ? { title: '✉️ The first letter', body: SENT } : { title: '✉️ The second letter', body: REPLIED });
    if (typeof showModal === 'function') showModal(t.title, t.body.map(function(p){ return '<p style="margin:0 0 8px;line-height:1.5;">' + esc(p) + '</p>'; }).join('') + '<div style="font-size:.76rem;opacity:.65;">Re-reading a letter changes nothing.</div>', [{ text: 'Close', action: function(){ closeModal(); } }]);
  };
  window.daybreakLetterState = function(){
    return { posted: read(84), reply: read(88), second: read(90), stop: read(90), third: read(98), pending: read(117) && !read(122), deposited: read(122) };
  };
  function lettersPanel(){
    const L = window.daybreakLetterState();
    if (!L.posted) return '';
    let h = '<div class="panel" style="margin-top:10px;"><div class="panel-title">✉️ Letters to Fair Tide</div><div style="font-size:.84rem;line-height:1.5;">';
    h += L.reply ? 'Contact with Fair Tide is confirmed: the first reply has been read.' : 'The first letter is posted at Widow’s Watch. A reply will come when the story reaches it; waiting, Voyage and revisiting the Watch do not hurry it.';
    if (L.third) h += ' The second reply from Fair Tide is in, collected from the drawer upstairs.';
    if (L.pending) h += ' A reply is written and waiting in the outgoing packet for Widow’s Watch. It has not been posted yet.';
    if (L.deposited) h += ' The reply is in the upstairs drawer at Widow’s Watch. No answer has come back yet.';
    if (L.second) h += ' The crew have left the watch lit, with a dry drawer upstairs for any letter that comes for the Crimson Tide, and Widow’s Watch is a letter stop you can return to.';
    h += '</div><div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:8px;"><button class="btn btn-small" onclick="ctDaybreakLetter(\'sent\')">✉️ Re-read the first letter</button>';
    if (L.reply) h += '<button class="btn btn-small" onclick="ctDaybreakLetter(\'reply\')">📨 Re-read the reply</button>';
    if (L.second) h += '<button class="btn btn-small" onclick="ctDaybreakLetter(\'second\')">✉️ Re-read our second letter</button>';
    if (L.third) h += '<button class="btn btn-small" onclick="ctDaybreakLetter(\'third\')">📨 Re-read the second reply</button>';
    if (L.pending) h += '<button class="btn btn-small" onclick="ctDaybreakLetter(\'pending\')">✉️ Re-read the prepared reply</button>';
    if (L.deposited) h += '<button class="btn btn-small" onclick="ctDaybreakLetter(\'deposited\')">✉️ Re-read the reply in the drawer</button>';
    return h + '</div></div>';
  }

  const oldRender = window.renderDaybreak;
  window.renderDaybreak = function(){
    const r = oldRender ? oldRender.apply(this, arguments) : undefined;
    try {
      const el = document.getElementById('daybreakContent');
      if (el && window.daybreakOpen && window.daybreakOpen()) {
        const inA = isDb(game.location);
        const html = (inA ? strongholdPanel() : '') + (inA ? lettersPanel() : '');
        if (html) { const d = el.querySelector('details'); if (d) d.insertAdjacentHTML('beforebegin', html); else el.insertAdjacentHTML('afterbegin', html); }
      }
    } catch (e) { console.error('daybreak strongholds', e); }
    return r;
  };
  window.DAYBREAK_REQUESTS = REQUESTS;
})();
