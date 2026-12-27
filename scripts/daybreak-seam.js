(function(){
  // -------------------------------------------------------------------
  // THE CONTROLLED SEAM (When Daybreak Meets Crimson Tide, chapters 178 to 190). A separate, local crossing from the Mended Grove to Liang's former world
  // (The Threshold District, The Unpaid Ledger, The Signal Dark, Where the Bunnies Ran, The Last Warren, The System That Won't Stop).
  //
  // It is one of THREE separate interworld functions and does not touch the other two:
  //   * Voyage / the Horizon Engine is the physical crossing between Aethon and Fair Tide (scripts/aethon-lock.js). Unchanged.
  //   * The Vision Machine is an observation window (chapters 169 and 170). Unchanged.
  //   * This seam is a local, controlled crossing under Varel and Daybreak Mimi, with the way back confirmed first. It opens when Chapter 184 is read.
  //
  // Rules:
  //   * The far side is reached ONLY by the seam (a button, never an ordinary sail), and left only by the seam. You can always come back: the return is
  //     always on offer while you are over there, and it needs nothing.
  //   * It is never part of Voyage: from the far side the Lodestar cannot sail to Fair Tide, and "Return to Aethon" never points over there (the checkpoint is
  //     kept on the Aethon side).
  //   * The twins stay at the Mended Grove on the Aethon side, under supervision, and are never taken across.
  //   * Nothing here is stored beyond game.daybreakSeam = { open, base, signal } (set when the chapters are read) and game.daybreakWarren = { shutdown }.
  // -------------------------------------------------------------------
  const BASE = 'db_the_unbroken_vale';
  // The far sides, one WORLD each. You can sail between the places of one world, never from one world to another (go back through the seam first).
  const WORLDS = {
    liang: ['db_the_threshold_district', 'db_the_unpaid_ledger', 'db_the_signal_dark', 'db_where_the_bunnies_ran', 'db_the_last_warren', 'db_the_system_that_won_t_stop'],
    forming: ['db_the_first_uncertainty', 'db_where_the_map_gives_up', 'db_the_half_finished_hall', 'db_the_waiting_shape', 'db_what_it_was_becoming'],
    roads: ['db_a_door_that_knew_it_was_a_door', 'db_the_garden_that_remembers_every_path', 'db_where_they_practiced_leaving_gently', 'db_the_toll_they_chose_to_pay', 'db_the_last_working_threshold', 'db_proof_it_can_be_done_gently'],
    library: ['db_the_library', 'db_the_waystation']
  };
  // where each crossing lands, and when it is on offer: [world, landing place, button, open when]
  const DESTS = [
    ['liang', 'db_the_threshold_district', '🌀 Cross to the Threshold District', function(){ return read(184); }],
    ['liang', 'db_the_last_warren', '🐇 Cross to the Last Warren', function(){ return read(187); }],
    ['forming', 'db_the_first_uncertainty', '🌫️ Cross to The First Uncertainty', function(){ return read(191); }],
    ['roads', 'db_a_door_that_knew_it_was_a_door', '🛤️ Cross to the Steadfast Roads', function(){ return read(204); }],
    ['library', 'db_the_library', '📚 Cross to the Library', function(){ return read(209); }]
  ];
  const WORLD_NAME = { liang: 'Liang’s former world', forming: 'the still-forming world', roads: 'the Steadfast Roads', library: 'the Library’s world' };
  function worldOf(id){ const k = Object.keys(WORLDS); for (let i = 0; i < k.length; i++) if (WORLDS[k[i]].indexOf(id) !== -1) return k[i]; return null; }
  const isFar = function(id){ return worldOf(id) !== null; };
  window.daybreakSeamWorld = worldOf;
  const read = function(n){ try { return !!(window.daybreakChapterRead && window.daybreakChapterRead(n)); } catch (e) { return false; } };
  const esc = function(s){ return String(s == null ? '' : s).replace(/[&<>"]/g, function(c){ return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  const placeName = function(id){ try { const p = PORTS.find(function(x){ return x.id === id; }); return p ? p.name : id; } catch (e) { return id; } };
  window.daybreakIsSeamWorld = isFar;
  window.daybreakSeamBase = BASE;
  window.daybreakSeamOpen = function(){ return read(184) || !!(game.daybreakSeam && game.daybreakSeam.open); };

  // The conditions for the crossing (also the requirement for Chapter 184): the way back is known (the Mended Grove has been visited, or you are there)
  // and San and Joel, the adults, are in the party. The twins are never part of it.
  window.daybreakSeamReady = function(){
    let ids = []; try { ids = typeof getFieldedIds === 'function' ? getFieldedIds() : []; } catch (e) {}
    const party = ids.indexOf('san') !== -1 && ids.indexOf('joel') !== -1;
    const route = game.location === BASE || !!(game.daybreakVisited && game.daybreakVisited[BASE]) || read(170);
    return { ok: party && route, party: party, route: route };
  };

  // ---- the guard on sailing ----
  const oldSail = window.sailTo;
  if (typeof oldSail === 'function') window.sailTo = function(id){
    try {
      const toFar = isFar(id), fromFar = isFar(game.location);
      if (toFar && fromFar && worldOf(id) !== worldOf(game.location)) { if (typeof toast === 'function') toast('🌀 That is another world. Return through the seam to the Mended Grove first, then cross to it (the seam card in the Daybreak tab).', 4200); return; }
      if (toFar && !fromFar) { if (typeof toast === 'function') toast('🌀 That world is reached only through the controlled seam at the Mended Grove (the seam card in the Daybreak tab).', 4200); return; }
      if (fromFar && !toFar) { if (typeof toast === 'function') toast('🌀 You are on the far side of the seam. Return through the seam to the Mended Grove first (the seam card in the Daybreak tab).', 4200); return; }
    } catch (e) {}
    return oldSail.apply(this, arguments);
  };
  // "Return to Aethon" and the saved checkpoint always point at the Aethon side.
  function fixCheckpoint(){ try { const c = game.daybreakCheckpoint; if (c && isFar(c.location)) game.daybreakCheckpoint = { location: BASE, day: c.day || game.day || 0 }; } catch (e) {} }
  const oldGo = window.goScreen;
  if (typeof oldGo === 'function') window.goScreen = function(){ const r = oldGo.apply(this, arguments); fixCheckpoint(); return r; };
  const oldReturn = window.ctDaybreakReturn;
  if (typeof oldReturn === 'function') window.ctDaybreakReturn = function(){ fixCheckpoint(); return oldReturn.apply(this, arguments); };

  // ---- crossing and returning ----
  function arrive(id){
    game.location = id; game.daybreakVisited = game.daybreakVisited || {}; game.daybreakVisited[id] = true;
    try { if (typeof generateMarketPrices === 'function') generateMarketPrices(); } catch (e) {}
    try { document.querySelectorAll('.screen').forEach(function(s){ s.classList.remove('active'); }); const ps = document.getElementById('portScreen'); if (ps) ps.classList.add('active'); } catch (e) {}
    try { if (typeof saveGameQuiet === 'function') saveGameQuiet(); } catch (e) {}
    try { if (typeof updateUI === 'function') updateUI(); } catch (e) {}
    try { if (typeof window.syncDaybreakNav === 'function') window.syncDaybreakNav(); } catch (e) {}
    try { if (typeof window.renderDaybreak === 'function') window.renderDaybreak(); } catch (e) {}
  }
  window.ctDaybreakSeamCross = function(dest){
    if (!window.daybreakSeamOpen()) return;
    if (game.location !== BASE) { if (typeof toast === 'function') toast('🌀 The crossing is at the Mended Grove, in Varel’s work area. Sail there first.', 3600); return; }
    const hit = DESTS.filter(function(d){ return d[1] === dest && d[3](); })[0];
    if (!hit) { if (typeof toast === 'function') toast('🌀 The seam is not set to that place yet.', 3200); return; }
    const to = hit[1];
    if (game.inCombat || (game.raid && game.raid.active)) { if (typeof toast === 'function') toast('🌀 Finish the fight first. The seam cannot be crossed in the middle of one.', 3200); return; }
    if (window.daybreakPlaceOpen && !window.daybreakPlaceOpen(to)) { if (typeof toast === 'function') toast('🌀 That place has not been charted yet.', 3200); return; }
    const rdy = window.daybreakSeamReady();
    if (!rdy.ok) { if (typeof toast === 'function') toast('🌀 The crossing needs San and Joel in the party and the way back confirmed.', 3600); return; }
    showModal('🌀 Cross the seam?', '<div style="font-size:.86rem;line-height:1.55;">Varel and Daybreak Mimi hold the seam open, and the way back is confirmed: you can return through it at any time. You will arrive at <strong>' + esc(placeName(to)) + '</strong>.<br><br>The twins stay at the Mended Grove on the Aethon side, with designated adults. Nobody takes Vaeren or Joelle across.</div>',
      [{ text: '🌀 Cross', action: function(){ closeModal(); arrive(to); } }, { text: 'Not now', action: function(){ closeModal(); } }]);
  };
  window.ctDaybreakSeamReturn = function(){
    if (!isFar(game.location)) return;
    arrive(BASE);
    if (typeof toast === 'function') toast('🌀 You are back at the Mended Grove, on the Aethon side.', 3200);
  };

  // ---- the card in the Daybreak tab ----
  function panel(){
    if (!window.daybreakSeamOpen()) return '';
    const far = isFar(game.location), here = game.location === BASE;   // the card shows the way over from the Mended Grove and the way back from any far side
    let body;
    if (far) body = '<div style="font-size:.84rem;line-height:1.5;">You are on the far side of the seam, in ' + (WORLD_NAME[worldOf(game.location)] || 'another world') + '. The way back is confirmed and always open.</div><div style="margin-top:8px;"><button class="btn btn-small btn-success" onclick="ctDaybreakSeamReturn()">↩️ Return through the seam to the Mended Grove</button></div>';
    else if (here) body = '<div style="font-size:.84rem;line-height:1.5;">The controlled seam is open at the Mended Grove. The way back is confirmed, and the twins stay here under supervision. Each destination is a separate, verified world.' + (read(190) && !read(191) ? ' The seam is also answering a different signature, which is only observed: nothing is entered or opened.' : '') + '</div>' +
      '<div style="margin-top:8px;display:flex;gap:6px;flex-wrap:wrap;">' + DESTS.filter(function(d){ return d[3](); }).map(function(d){ return '<button class="btn btn-small btn-magic" onclick="ctDaybreakSeamCross(\'' + d[1] + '\')">' + d[2] + '</button>'; }).join('') + '</div>';
    else body = '<div style="font-size:.84rem;line-height:1.5;">The controlled seam is open at the Mended Grove, in Varel’s work area. Sail there to use it.</div>';
    return '<div class="panel" style="margin-top:10px;border:1px solid rgba(120,200,255,.45);"><div class="panel-title">🌀 The controlled seam</div>' + body + '<div style="font-size:.74rem;opacity:.7;margin-top:6px;">A local crossing, separate from Voyage (the Horizon Engine) and from the Vision Machine.</div></div>';
  }
  const oldRender = window.renderDaybreak;
  window.renderDaybreak = function(){
    const r = oldRender ? oldRender.apply(this, arguments) : undefined;
    try { const el = document.getElementById('daybreakContent'); const p = panel(); if (el && p && window.daybreakOpen && window.daybreakOpen()) { const d = el.querySelector('details'); if (d) d.insertAdjacentHTML('beforebegin', p); else el.insertAdjacentHTML('afterbegin', p); } } catch (e) { console.error('daybreak seam', e); }
    return r;
  };

  // ---- region tabs: a region appears when its story does ----
  try {
    (window.DAYBREAK_REGIONS || []).forEach(function(r){
      if (r.id === 'the-thinning') r.showWhen = function(){ return read(171) || (game.daybreakVisited && Object.keys(game.daybreakVisited).some(function(k){ return (r.locs || []).some(function(l){ return l.id === k; }); })); };
      if (r.id === 'the-portal-world') r.showWhen = function(){ return read(184) || worldOf(game.location) === 'liang'; };
      if (r.id === 'the-wider-aethon') r.showWhen = function(){ return read(192) || (r.locs || []).some(function(l){ return game.daybreakVisited && game.daybreakVisited[l.id]; }); };
      if (r.id === 'the-mirror-sea') r.showWhen = function(){ return read(251) || (r.locs || []).some(function(l){ return game.daybreakVisited && game.daybreakVisited[l.id]; }); };
      if (r.id === 'the-further-worlds') r.showWhen = function(){ return read(191) || isFar(game.location); };
    });
  } catch (e) {}
})();
