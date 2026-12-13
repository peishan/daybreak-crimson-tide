(function(){
  // -------------------------------------------------------------------
  // AETHON LOCKS THE CREW IN. A general rule for the Daybreak crossing (scripts/daybreak-crossover.js).
  //
  //   * While the crew are in Aethon (at any Daybreak place) the places of Veyren are out of reach: Fair Tide and every other Veyren port, harbours,
  //     the Archive, inter-world expeditions and the rest. The only way back is the voyage home, and it is only open once the crew have the way back.
  //   * The main campaign and Crimson Horizon are locked too (the Story screen, the comics, chapter reading) from the moment the crew cross into Aethon
  //     until the departure chapter, "The Way Back to Veyren" (in the Daybreak tab). In Legends of Daybreak the sea voyage is a late-game mechanic
  //     (the ship is built at World 6, Level 560, where the party first meets the merfolk), so the crew need the equivalent chapter before they can
  //     leave Aethon. Reading it restores the campaigns and lets the Lodestar sail home. It is read once: later crossings are not locked out of the
  //     campaigns, but you still have to sail back to Veyren to reach its places.
  //   * Nothing here is stored but game.daybreakDeparture. Whether the crew are "in Aethon" is simply where the ship is (game.location is saved), so
  //     saving and loading during the expedition resumes in Aethon with the lock still on.
  //
  // The chapter opens once the crew have reached the Unbroken Vale (the Verdant Reach, Daybreak's World 6 gate) and explored at least NEED_VISITED places.
  // That is deliberately about exploring, not winning, so nobody can be stuck in Aethon for want of a hard fight. Tune: NEED_VISITED, GATE_PLACE.
  // -------------------------------------------------------------------
  const isDb = function(id){ return typeof window.isDaybreakPort === 'function' && window.isDaybreakPort(id); };
  const HOME = 'fair_tide', GATE_PLACE = 'db_the_unbroken_vale', NEED_VISITED = 20;
  const inAethon = function(){ try { return !!game && isDb(game.location); } catch (e) { return false; } };
  const campaignLocked = function(){ return inAethon() && !game.daybreakDeparture; };
  window.daybreakInAethon = inAethon;
  window.daybreakCampaignLocked = campaignLocked;
  function visitedCount(){ return Object.keys(game.daybreakVisited || {}).filter(function(k){ return !!game.daybreakVisited[k]; }).length; }
  function chapterReady(){ return !!(game.daybreakVisited && game.daybreakVisited[GATE_PLACE]) && visitedCount() >= NEED_VISITED; }
  window.daybreakDepartureReady = chapterReady;

  const SCENE = 'The Unbroken Vale is quiet in a way that the rest of Aethon has not been. Past the last green terrace the ground drops to a river, and the river runs to a bay, and in the bay, for the first time since the Lodestar crossed, there is open sea that belongs to nobody’s war. San walks down to it alone. Joel, after a while, follows. The water is clear to a surprising depth, and she is looking into it when something looks back. They are not pirates, and not spirits. They are merfolk, a small family of them, surfacing a careful distance from the shore with the manner of people who were told that strangers come here now and are not sure what to make of it. The eldest, a woman with salt in her hair and a shell horn on a cord, does not speak first. She holds up something in her open hand. It is a compass needle, bright and a little bent, of the same make as the Lodestar’s, and it points quite steadily over San’s shoulder and out to sea. She says that it has pointed that way since the Lodestar arrived. She says that every ship that ever came into Aethon from somewhere else needed the sea road to find its way out, and that the sea road opens only for those who have walked the whole of the land first. Joel looks at San. San looks at the horizon. The crew gather on the shore that evening, and nobody speaks of staying: Aethon is a world they are guests in, and a guest knows when the road home has opened. By morning the Lodestar’s compass has settled on a single bearing, and Aisyah, in a voice that allows no argument, informs the crew that Veyren is five days away.';

  // ---- the voyage home ----
  const oldSail = window.sailTo;
  window.sailTo = function(id){
    if (inAethon() && !isDb(id)) {
      if (!game.daybreakDeparture) { if (typeof toast === 'function') toast('🌄 The Lodestar cannot leave Aethon yet. Find the way back: see “The Way Back to Veyren” in the Daybreak tab.', 4600); return; }
      if (id !== HOME) { if (typeof toast === 'function') toast('🌄 The way back to Veyren leads to Fair Tide. Sail home first.', 3600); return; }
    }
    return oldSail.apply(this, arguments);
  };

  // ---- the screens ----
  // Veyren's places: out of reach while in Aethon. The campaigns: out of reach until the departure chapter.
  const PLACES = ['fairtide', 'interworld', 'crossover', 'piratecove', 'harbour', 'archive', 'forestcoast', 'dragoncoast', 'mountainport', 'crystalcoast', 'oldharbour', 'tidenetwork', 'clansettlement'];
  const CAMPAIGN = ['story', 'comics', 'illusions'];
  const oldGo = window.goScreen;
  window.goScreen = function(name){
    try {
      if (inAethon()) {
        if (PLACES.indexOf(name) !== -1) { if (typeof toast === 'function') toast('🌄 You are in Aethon. Fair Tide and the places of Veyren are out of reach until the Lodestar sails home.', 4200); return; }
        if (CAMPAIGN.indexOf(name) !== -1 && !game.daybreakDeparture) { if (typeof toast === 'function') toast('🌄 You are in Aethon. The main campaign and Crimson Horizon wait until the crew find the way home (the Daybreak tab).', 4600); return; }
      }
    } catch (e) {}
    return oldGo.apply(this, arguments);
  };
  // Chapter reading itself, in case a button reaches it without the Story screen.
  ['__ctReadCrimsonHorizonChapter', 'readStoryQuestComic'].forEach(function(fn){
    const old = window[fn]; if (typeof old !== 'function') return;
    window[fn] = function(){
      if (campaignLocked()) { if (typeof toast === 'function') toast('🌄 You are in Aethon. The campaigns wait until the crew find the way home (the Daybreak tab).', 4200); return; }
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
          grid.querySelectorAll('.port-card[data-port]').forEach(function(c){ if (!isDb(c.getAttribute('data-port')) && !(game.daybreakDeparture && c.getAttribute('data-port') === HOME)) c.remove(); });
          if (!document.getElementById('aethonNote')) grid.insertAdjacentHTML('beforebegin', '<div id="aethonNote" class="panel" style="margin-bottom:8px;font-size:.86rem;line-height:1.5;">🌄 <strong>In Aethon.</strong> ' + (game.daybreakDeparture ? 'The way home is open: sail to Fair Tide from the Daybreak tab.' : 'The crew cannot leave until they find the way back. See the Daybreak tab.') + '</div>');
        }
      } else { const n = document.getElementById('aethonNote'); if (n) n.remove(); }
    } catch (e) {}
    return r;
  };

  // ---- the departure chapter ----
  window.ctDaybreakDeparture = function(){
    if (!inAethon() || !chapterReady()) return;
    const replay = !!game.daybreakDeparture;
    showModal('📖 The Way Back to Veyren', '<div style="font-size:.9rem;line-height:1.6;">' + SCENE + '</div>' + (replay ? '' : '<p style="font-size:.84rem;opacity:.85;margin-top:10px;">The main campaign and Crimson Horizon are open again, and the Lodestar can sail home to Fair Tide.</p>'), [
      { text: replay ? 'Close' : '⛵ Continue', action: function(){
        closeModal();
        if (!game.daybreakDeparture) {
          game.daybreakDeparture = true;
          if (typeof window.notify === 'function') window.notify({ icon: '📖', title: 'The way back to Veyren', text: 'The campaigns are open again. Sail home to Fair Tide from the Daybreak tab when you are ready.', kind: 'info', duration: 6000 });
          if (typeof saveGameQuiet === 'function') saveGameQuiet();
        }
        if (typeof window.renderDaybreak === 'function') window.renderDaybreak();
      } }
    ]);
  };
  window.ctDaybreakHome = function(){ sailTo(HOME); };

  function panel(){
    if (!inAethon()) return '';
    const done = !!game.daybreakDeparture, ready = chapterReady();
    const seenGate = !!(game.daybreakVisited && game.daybreakVisited[GATE_PLACE]);
    let body;
    if (done) body = '<div style="font-size:.84rem;line-height:1.5;">The way back is open. The campaigns are unlocked; Fair Tide and the places of Veyren return when the Lodestar reaches home.</div>' +
      '<div style="margin-top:8px;display:flex;gap:8px;flex-wrap:wrap;"><button class="btn btn-small btn-success" onclick="ctDaybreakHome()">⛵ Return to Veyren</button><button class="btn btn-small" onclick="ctDaybreakDeparture()">📖 Read the chapter again</button></div>';
    else if (ready) body = '<div style="font-size:.84rem;line-height:1.5;">The sea road has opened. Read the chapter to unlock the way home and the campaigns.</div><div style="margin-top:8px;"><button class="btn btn-small btn-success" onclick="ctDaybreakDeparture()">📖 Read Chapter</button></div>';
    else body = '<div style="font-size:.84rem;line-height:1.5;">The crew are in Aethon, and the main campaign, Crimson Horizon and every place of Veyren are out of reach until they find the way back. In Legends of Daybreak the sea voyage comes late: reach <strong>The Unbroken Vale</strong> in the Verdant Reach' + (seenGate ? ' ✓' : '') + ' and explore at least <strong>' + NEED_VISITED + '</strong> places (' + Math.min(visitedCount(), NEED_VISITED) + ' of ' + NEED_VISITED + ').</div>';
    return '<div class="panel" style="margin-top:10px;border:1px solid rgba(232,197,71,.5);"><div class="panel-title">📖 The Way Back to Veyren</div>' + body + '</div>';
  }
  const oldRender = window.renderDaybreak;
  window.renderDaybreak = function(){
    const r = oldRender ? oldRender.apply(this, arguments) : undefined;
    try { const el = document.getElementById('daybreakContent'); const p = panel(); if (el && p && window.daybreakOpen && window.daybreakOpen()) { const d = el.querySelector('details'); if (d) d.insertAdjacentHTML('beforebegin', p); else el.insertAdjacentHTML('afterbegin', p); } } catch (e) { console.error('aethon panel', e); }
    return r;
  };
})();
