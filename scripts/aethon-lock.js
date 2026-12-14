(function(){
  // -------------------------------------------------------------------
  // AETHON AND VOYAGE. A general rule for the Daybreak crossing (scripts/daybreak-crossover.js, scripts/daybreak-story.js).
  //
  //   * While the crew are in Aethon (at any Daybreak place) the places of Veyren are out of reach, and so are the main campaign and Crimson Horizon
  //     (the Story screen, the comics, chapter reading). Whether the crew are "in Aethon" is simply where the ship is, and game.location is saved, so saving
  //     and loading in Aethon resumes there with the lock on.
  //   * Leaving Aethon is VOYAGE. It opens when Chapter 078, "The Bearing Home", is read (the crew have recorded the return bearing); before that the
  //     Lodestar cannot leave. Voyage sails to Fair Tide, and from there the main campaign and Crimson Horizon (whatever the save has unlocked) are open
  //     again. Story-wise, San and Joel have chosen to stay in Aethon a while; Voyage is a choice they can make, not a departure.
  //   * Each campaign keeps its own checkpoint. Aethon's is its journal progress (game.daybreakStory: chapters read, fights won, places charted) plus
  //     game.daybreakCheckpoint = {location, day}, written every time the crew are in Aethon; "Return to Aethon" sails back to that place and the party
  //     is chosen again (the last choice is preselected). The home side's is wherever the crew were when they crossed (game.veyrenCheckpoint) and, as
  //     always, the campaigns' own saved progress. Nothing about a round trip advances or repeats an Aethon chapter.
  //   * Voyage is derived from chapter progress (read(78)), not stored: older saves that already read chapters up to 078 simply have it.
  // -------------------------------------------------------------------
  const isDb = function(id){ return typeof window.isDaybreakPort === 'function' && window.isDaybreakPort(id); };
  const HOME = 'fair_tide';
  const inAethon = function(){ try { return !!game && isDb(game.location); } catch (e) { return false; } };
  const readCh = function(n){ try { return !!(window.daybreakChapterRead && window.daybreakChapterRead(n)); } catch (e) { return false; } };
  const voyageOpen = function(){
    try { const st = window.daybreakStoryState ? window.daybreakStoryState() : null; if (st && st.legacy === 'all') return true; } catch (e) {}
    return readCh(78) || !!game.daybreakDeparture;
  };
  const campaignLocked = function(){ return inAethon(); };
  window.daybreakInAethon = inAethon;
  window.daybreakCampaignLocked = campaignLocked;
  window.daybreakVoyageOpen = voyageOpen;

  // ---- the checkpoint ----
  function saveCheckpoint(){
    try { if (inAethon()) game.daybreakCheckpoint = { location: game.location, day: game.day || 0 }; } catch (e) {}
  }
  window.daybreakSaveCheckpoint = saveCheckpoint;
  function checkpointPlace(){
    const c = game.daybreakCheckpoint, ok = c && isDb(c.location) && (!window.daybreakPlaceOpen || window.daybreakPlaceOpen(c.location));
    return ok ? c.location : 'db_silver_inlet';
  }
  const placeName = function(id){ try { const p = PORTS.find(function(x){ return x.id === id; }); return p ? p.name : id; } catch (e) { return id; } };

  // ---- sailing ----
  const oldSail = window.sailTo;
  window.sailTo = function(id){
    if (inAethon() && !isDb(id)) {
      if (!voyageOpen()) { if (typeof toast === 'function') toast('🌄 The Lodestar cannot leave Aethon yet. The crew need the return bearing (the journal reaches it at “The Bearing Home”).', 4600); return; }
      if (id !== HOME) { if (typeof toast === 'function') toast('🌄 Voyage leads to Fair Tide. Sail home first.', 3600); return; }
      saveCheckpoint();
    }
    return oldSail.apply(this, arguments);
  };
  window.ctDaybreakHome = function(){ sailTo(HOME); };
  window.ctDaybreakReturn = function(){ sailTo(checkpointPlace()); };

  // ---- the screens ----
  // Veyren's places: out of reach while in Aethon. The campaigns: out of reach while in Aethon.
  const PLACES = ['fairtide', 'interworld', 'crossover', 'piratecove', 'harbour', 'archive', 'forestcoast', 'dragoncoast', 'mountainport', 'crystalcoast', 'oldharbour', 'tidenetwork', 'clansettlement'];
  const CAMPAIGN = ['story', 'comics', 'illusions'];
  const oldGo = window.goScreen;
  window.goScreen = function(name){
    try {
      if (inAethon()) {
        if (PLACES.indexOf(name) !== -1) { if (typeof toast === 'function') toast('🌄 You are in Aethon. Fair Tide and the places of Veyren are out of reach until the Lodestar sails home' + (voyageOpen() ? ' (Voyage, in the Daybreak tab).' : '.'), 4200); return; }
        if (CAMPAIGN.indexOf(name) !== -1) { if (typeof toast === 'function') toast('🌄 You are in Aethon. The main campaign and Crimson Horizon are open at home' + (voyageOpen() ? ': use Voyage in the Daybreak tab to sail home.' : ', once the crew have the return bearing.'), 4600); return; }
      }
    } catch (e) {}
    const r = oldGo.apply(this, arguments);
    try { saveCheckpoint(); } catch (e) {}
    return r;
  };
  // Chapter reading itself, in case a button reaches it without the Story screen.
  ['__ctReadCrimsonHorizonChapter', 'readStoryQuestComic'].forEach(function(fn){
    const old = window[fn]; if (typeof old !== 'function') return;
    window[fn] = function(){
      if (campaignLocked()) { if (typeof toast === 'function') toast('🌄 You are in Aethon. The campaigns are open at home (Voyage, in the Daybreak tab).', 4200); return; }
      return old.apply(this, arguments);
    };
  });

  // ---- the Sail screen ----
  const oldNav = window.renderNavigation;
  if (typeof oldNav === 'function') window.renderNavigation = function(){
    const r = oldNav.apply(this, arguments);
    try {
      if (inAethon()) {
        const grid = document.getElementById('navPortGrid');
        if (grid) {
          grid.querySelectorAll('.port-card[data-port]').forEach(function(c){ if (!isDb(c.getAttribute('data-port')) && !(voyageOpen() && c.getAttribute('data-port') === HOME)) c.remove(); });
          if (!document.getElementById('aethonNote')) grid.insertAdjacentHTML('beforebegin', '<div id="aethonNote" class="panel" style="margin-bottom:8px;font-size:.86rem;line-height:1.5;">🌄 <strong>In Aethon.</strong> ' + (voyageOpen() ? 'Voyage is open: sail to Fair Tide from here, or from the Daybreak tab.' : 'The crew cannot leave until they have the return bearing. See the Daybreak tab.') + '</div>');
        }
      } else { const n = document.getElementById('aethonNote'); if (n) n.remove(); }
    } catch (e) {}
    return r;
  };

  // ---- the Voyage panel in the Daybreak tab ----
  function panel(){
    const st = window.daybreakStoryState ? window.daybreakStoryState() : null;
    if (!st || !st.crossed) return '';
    const here = inAethon(), open = voyageOpen();
    let body;
    if (here && !open) body = '<div style="font-size:.84rem;line-height:1.5;">The Lodestar cannot leave Aethon yet. The crew need the return bearing: the journal reaches it at “The Bearing Home” (chapter 078). Until then the main campaign, Crimson Horizon and Veyren’s places are out of reach.</div>';
    else if (here) body = '<div style="font-size:.84rem;line-height:1.5;">Voyage is open. The Lodestar can sail to Fair Tide, where the main campaign and Crimson Horizon are open again. Aethon keeps your place: <strong>' + placeName(checkpointPlace()) + '</strong>, and the journal waits at the next chapter. San and Joel have chosen to stay in Aethon; this is only a visit home.</div>' +
      '<div style="margin-top:8px;"><button class="btn btn-small btn-success" onclick="ctDaybreakHome()">⛵ Voyage to Fair Tide</button></div>';
    else body = '<div style="font-size:.84rem;line-height:1.5;">You are home. Aethon keeps your place at <strong>' + placeName(checkpointPlace()) + '</strong>, with the journal waiting at its next unread chapter.</div>' +
      (open ? '<div style="margin-top:8px;"><button class="btn btn-small btn-success" onclick="ctDaybreakReturn()">⛵ Return to Aethon</button></div>' : '');
    return '<div class="panel" style="margin-top:10px;border:1px solid rgba(232,197,71,.5);"><div class="panel-title">⛵ Voyage</div>' + body + '</div>';
  }
  const oldRender = window.renderDaybreak;
  window.renderDaybreak = function(){
    const r = oldRender ? oldRender.apply(this, arguments) : undefined;
    try { const el = document.getElementById('daybreakContent'); const p = panel(); if (el && p && window.daybreakOpen && window.daybreakOpen()) { const d = el.querySelector('details'); if (d) d.insertAdjacentHTML('beforebegin', p); else el.insertAdjacentHTML('afterbegin', p); } } catch (e) { console.error('voyage panel', e); }
    return r;
  };
})();
