(function(){
  // -------------------------------------------------------------------
  // ZONES OPENED BY AREA BOSSES. Daybreak is an optional world to explore, a campaign of its own with its own progression (the main campaign, Crimson
  // Horizon and Daybreak are separate roads, and the Daybreak world is meant to grow into the largest of them).
  // The three original zones of Legends of Daybreak (the Starting Lands, the Arcane Ascent and the Elemental Wars) are charted by the crew's own wins, not
  // by a journal chapter: most of their places have no chapter, so they stayed "not yet charted" for ever.
  //
  // The rule (worked out from the saved raid clears, nothing is stored, so a save that already beat a boss has the places open at once):
  //   * a region's places run in level order, and the places that have an AREA BOSS are its milestones;
  //   * beat a milestone's area boss and the road on is charted: every place that has no journal chapter between it and the NEXT milestone opens, and
  //     that next milestone's own place with them, so its boss can be faced in turn;
  //   * a place a chapter or a visit already opened stays open; a place that has its own chapter (a story place) is never opened by a boss, only by
  //     its chapter;
  //   * all of this waits for the gate above (Chapter 150 read, and the later reunion with the Daybreak counterparts);
  //   * an area boss that has no journal chapter of its own is fightable once its place is open and visited (the journal gates the others, as before).
  // Only these three zones: the Aftermath Roads and the Verdant Reach are the journal's own places (and "locked slots" for what is still to come).
  // Hints: a locked place says which boss opens it. Announcements: beating a boss lists the places it charted.
  // -------------------------------------------------------------------
  const REGIONS = ['starting-lands', 'arcane-ascent', 'elemental-wars'];
  // THE GATE. The wider Daybreak world is not part of the first expedition. It opens only after Chapter 150 has been read (the crew are home) AND San
  // and Joel have later gone back to Aethon and been reunited with their Daybreak counterparts. That return is a later story beat: whichever chapter
  // writes it calls window.daybreakMarkReunion() (it sets game.daybreakReunited), and until then none of this opens. (Saves whose journal opens
  // everything, legacy 'all', are untouched: they never reach this file.)
  const read = function(n){ try { return !!(window.daybreakChapterRead && window.daybreakChapterRead(n)); } catch (e) { return false; } };
  const worldOpen = function(){ return read(150) && (game.daybreakReunited === true || read(153)); };   // 153 is the reunion at the Daybreak camp (the second expedition)
  window.daybreakReunionDone = function(){ return game.daybreakReunited === true || read(153); };
  window.daybreakMarkReunion = function(){ if (!read(150)) return false; game.daybreakReunited = true; try { if (typeof saveGameQuiet === 'function') saveGameQuiet(); } catch (e) {} return true; };
  window.daybreakWorldOpen = worldOpen;
  const isDb = function(id){ return typeof window.isDaybreakPort === 'function' && window.isDaybreakPort(id); };
  const cleared = function(id){ return !!(game.raidsCleared && game.raidsCleared[id]); };
  const bossId = function(lair){ return 'db_boss_' + String(lair).replace(/^db_/, ''); };
  const hasChapter = function(id){ try { return !!(window.daybreakPlaceChapter && window.daybreakPlaceChapter(id)); } catch (e) { return false; } };
  const place = function(id){ try { const p = PORTS.find(function(x){ return x.id === id; }); return p ? p.name : id; } catch (e) { return id; } };

  // region -> { order: [place ids in level order], boss: {placeId: boss raid}, }
  let cache = null;
  function plan(){
    if (cache && cache.n === (window.daybreakLocs ? window.daybreakLocs().length : 0)) return cache;
    const locs = window.daybreakLocs ? window.daybreakLocs() : [], bosses = window.daybreakAreaBosses ? window.daybreakAreaBosses() : [], byLair = {};
    bosses.forEach(function(b){ byLair[b.lair] = b; });
    const out = { n: locs.length, region: {} };
    REGIONS.forEach(function(r){
      const order = locs.map(function(l, i){ return { l: l, i: i }; }).filter(function(x){ return x.l.region === r; })
        .sort(function(a, b){ return (a.l.lv - b.l.lv) || (a.i - b.i); }).map(function(x){ return x.l.id; });
      const milestones = order.filter(function(id){ return !!byLair[id]; });
      out.region[r] = { order: order, milestones: milestones };
    });
    out.byLair = byLair;
    cache = out; return out;
  }
  // every place a cleared boss has charted, and the boss that did it
  function charted(){
    const p = plan(), opened = {};
    REGIONS.forEach(function(r){
      const R = p.region[r], ms = R.milestones;
      ms.forEach(function(m, k){
        const b = p.byLair[m]; if (!b || !cleared(b.id)) return;
        const from = R.order.indexOf(m), nextM = ms[k + 1], to = nextM ? R.order.indexOf(nextM) : R.order.length - 1;
        for (let i = from + 1; i <= to; i++) { const id = R.order[i]; if (!opened[id]) opened[id] = { by: b, from: m }; }
      });
    });
    return opened;
  }
  window.daybreakZoneOpen = function(id){
    try { if (!isDb(id) || hasChapter(id) || !worldOpen()) return false; return !!charted()[id]; } catch (e) { return false; }
  };
  window.daybreakZoneSnapshot = function(){ try { if (!worldOpen()) return []; return Object.keys(charted()).filter(function(id){ return !hasChapter(id); }); } catch (e) { return []; } };
  // a boss with no chapter gate: fightable once its place is open (the card still asks the crew to be there)
  window.daybreakZoneBossOpen = function(lair){
    try {
      if (!worldOpen()) return false;
      const p = plan(); if (!p.byLair[lair]) return false;
      if (REGIONS.indexOf((window.daybreakLocs().find(function(l){ return l.id === lair; }) || {}).region) === -1) return false;
      return !!(window.daybreakPlaceOpen && window.daybreakPlaceOpen(lair));
    } catch (e) { return false; }
  };
  // which boss opens a locked place
  window.daybreakZoneHint = function(id){
    try {
      if (!isDb(id) || hasChapter(id)) return '';
      if (!read(150)) return 'The wider Daybreak world is beyond the first expedition. It opens after Chapter 150.';
      if (!worldOpen()) return 'The wider Daybreak world opens when San and Joel return to Aethon and are reunited with their Daybreak counterparts.';
      const p = plan();
      for (let i = 0; i < REGIONS.length; i++) {
        const R = p.region[REGIONS[i]], at = R.order.indexOf(id); if (at === -1) continue;
        let prev = null; for (let j = at - 1; j >= 0; j--) { if (p.byLair[R.order[j]]) { prev = R.order[j]; break; } }
        if (!prev) return '';
        const b = p.byLair[prev];
        return 'Opens when the area boss of ' + place(prev) + ' (' + b.name + ') is beaten.';
      }
    } catch (e) {}
    return '';
  };

  // beating a boss lists the places it charted
  const oldVictory = window.handleVictory;
  if (typeof oldVictory === 'function') window.handleVictory = function(){
    let before = null; try { before = window.daybreakZoneSnapshot(); } catch (e) {}
    const r = oldVictory.apply(this, arguments);
    try {
      const after = window.daybreakZoneSnapshot(), fresh = after.filter(function(id){ return before.indexOf(id) === -1; });
      if (fresh.length) {
        const names = fresh.map(place);
        if (typeof logEvent === 'function') logEvent('🗺️ The road on is charted: ' + names.join(', ') + '.', 'good');
        if (typeof toast === 'function') setTimeout(function(){ toast('🗺️ Newly charted: ' + names.slice(0, 4).join(', ') + (names.length > 4 ? ' and ' + (names.length - 4) + ' more' : '') + '.', 4800); }, 1200);
        if (typeof saveGameQuiet === 'function') saveGameQuiet();
      }
    } catch (e) {}
    return r;
  };
  if (typeof handleVictory !== 'undefined') { try { handleVictory = window.handleVictory; } catch (e) {} }
  // ---- TEST SWITCH (Log screen): lets the save's owner mark the reunion done or undone, to try the wider world before that chapter is written ----
  function testRefresh(){
    const b = document.getElementById('daybreakTestBtn'), s = document.getElementById('daybreakTestStatus'); if (!b) return;
    const on = window.daybreakReunionDone();
    b.textContent = on ? 'Reunion: ON (tap to turn off)' : 'Reunion: OFF (tap to turn on)';
    if (s) s.textContent = 'Chapter 150: ' + (read(150) ? 'read' : 'not read yet') + ' · Reunion: ' + (on ? 'on' : 'off') + ' · Wider Daybreak world: ' + (worldOpen() ? 'open' : 'closed');
  }
  window.daybreakTestReunion = function(){
    game.daybreakReunited = !(game.daybreakReunited === true);
    try { if (typeof saveGameQuiet === 'function') saveGameQuiet(); } catch (e) {}
    testRefresh();
    try { if (typeof toast === 'function') toast(game.daybreakReunited ? '🧪 Reunion marked as done.' + (read(150) ? '' : ' (The world stays closed until Chapter 150 is read.)') : '🧪 Reunion switched off.', 3600); } catch (e) {}
  };
  window.daybreakTestRefresh = testRefresh;
  const oldGo = window.goScreen;
  if (typeof oldGo === 'function') window.goScreen = function(name){ const r = oldGo.apply(this, arguments); try { if (name === 'log') testRefresh(); } catch (e) {} return r; };
  if (typeof goScreen !== 'undefined') { try { goScreen = window.goScreen; } catch (e) {} }
})();
