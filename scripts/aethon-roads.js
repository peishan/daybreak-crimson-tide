(function(){
  // -------------------------------------------------------------------
  // AETHON'S ROADS. While the crew are in Aethon (or sailing into or out of it) the sea's raiders are not part of the voyage.
  //
  //   * No pirates, rival frigates, sirens or sea monsters: the voyage's event pool for an Aethon sail (scripts/crimson-sea-monsters.js asks
  //     window.voyageEventPool) is its own, and the day's raider activity is taken out of the odds (window.seaVoyageMods) and out of the Set Sail popup
  //     (window.seaHostilityLabel). The rival captains stay a Veyren and Fair Tide matter, so nobody is "captured" on an Aethon road.
  //   * What can happen instead is Aethon's own: a squall, a carrier on the road with news and a little coin, wreckage by the way, something dropped by
  //     an earlier traveller, a quiet day, and now and then one of the region's own monsters stepping into the road. That fight is an ordinary Daybreak
  //     fight (the same monsters, scaling and drops as the Explore tab, so it counts for the notice board's hunts); it interrupts the voyage the way any
  //     sea fight does, and "Return to Port" puts the crew back where they set out from.
  //   * Not touched: Veyren and Crimson Horizon voyages (every other sail behaves exactly as before), the story-safe crossings, and the sea choice
  //     encounters (scripts/sea-choices.js, which has no Aethon set yet).
  //   * The Drowned Admiral (Chapter 8's guardian, whose card shows in every port's Explore tab) is held to Veyren: not offered, and not
  //     fightable, in Aethon or Crimson Horizon's waters (window.isVeyrenPort).
  // Tune: POOL.
  // -------------------------------------------------------------------
  const isDb = function(id){ return typeof window.isDaybreakPort === 'function' && window.isDaybreakPort(id); };
  const aethonSail = function(dest){ try { return isDb(dest) || isDb(game.location) || !!game.daybreakSailing; } catch (e) { return false; } };
  let lastDest = null;
  const WILD = { type: 'aethon_wild', text: 'Something local steps into the road ahead!', danger: 3, combat: 'aethon_wild' };
  const POOL = [
    { type: 'storm', text: 'A sudden squall sweeps in off the Aethon coast. The crew scrambles!', danger: 2 },
    { type: 'merchant', text: 'A carrier on the road waves the ship down. They share their news, and a little coin.', danger: 0 },
    { type: 'wreck', text: 'Wreckage lies by the way: a cart, a crate, a spilled load. There might be salvage...', danger: 1 },
    { type: 'treasure', text: 'Something an earlier traveller dropped glints in the grass.', danger: 0 },
    { type: 'calm', text: 'The way is quiet. A peaceful stretch of road.', danger: 0 },
    { type: 'calm', text: 'Wind in the trees and nothing else. A peaceful stretch of road.', danger: 0 },
    WILD, WILD
  ];

  // (monsterFor is defined below; it is only called when a voyage rolls)
  const prevPool = window.voyageEventPool;
  window.voyageEventPool = function(destId){
    if (aethonSail(destId)) { lastDest = destId; return monsterFor(destId) ? POOL : POOL.filter(function(e){ return !e.combat; }); }   // no local monster to meet, no fight
    return typeof prevPool === 'function' ? prevPool.apply(this, arguments) : (typeof EVENTS !== 'undefined' ? EVENTS : []);
  };

  // raiders do not raise the odds on an Aethon sail
  const prevMods = window.seaVoyageMods;
  if (typeof prevMods === 'function') window.seaVoyageMods = function(portId){
    const m = prevMods.apply(this, arguments);
    try { if (m && aethonSail(portId)) return Object.assign({}, m, { hostile: 1 }); } catch (e) {}
    return m;
  };
  const prevLabel = window.seaHostilityLabel;
  if (typeof prevLabel === 'function') window.seaHostilityLabel = function(portId){
    try { if (aethonSail(portId)) return '🌿 none on Aethon’s roads'; } catch (e) {}
    return prevLabel.apply(this, arguments);
  };

  // the wild encounter: one of the region's own monsters, as in the Explore tab
  function monsterFor(dest){
    const places = [dest, game.location].filter(function(id){ return isDb(id); });
    for (let i = 0; i < places.length; i++) {
      const p = (typeof PORTS !== 'undefined') ? PORTS.find(function(x){ return x.id === places[i]; }) : null;
      const list = p && Array.isArray(p.harbor) ? p.harbor.filter(function(k){ return typeof enemyLookup === 'function' && enemyLookup(k); }) : [];
      if (list.length) return list[Math.floor(Math.random() * list.length)];
    }
    return null;
  }
  const prevStart = window.startSeaGroupEncounter;
  window.startSeaGroupEncounter = function(key){
    if (key === 'aethon_wild') {
      const m = monsterFor(lastDest);
      if (m) {
        const el = document.getElementById('voyageEvent');
        try { const e = enemyLookup(m); if (el && e) el.innerHTML = '<span style="color: var(--danger);">' + String(e.icon || '') + ' ' + String(e.name || 'Something local') + ' steps into the road ahead!</span>'; } catch (er) {}
        startCombat({ kind: 'harbor', key: m, enemy: scaledEnemyForExplore(m, 'harbor') });
        return;
      }
      // nothing to meet here: a quiet day
      try { const el = document.getElementById('voyageEvent'); if (el) el.innerHTML = '<span style="color: var(--success);">The road stays quiet.</span>'; } catch (e) {}
      return;
    }
    return typeof prevStart === 'function' ? prevStart.apply(this, arguments) : startCombat({ kind: 'sea', key: key, enemy: scaledEnemyForExplore(key, 'sea') });
  };
  window.aethonSail = aethonSail;

  // Veyren's own ports: the base campaign's harbours and Fair Tide. Aethon (Daybreak) and Crimson Horizon's waters are not Veyren, so Veyren's
  // last-passage boss (the Drowned Admiral) is neither offered nor fightable there (core-engine.js renderExplore, startFinalFight, startFinalRematch).
  window.isVeyrenPort = function(id){
    try {
      if (isDb(id)) return false;
      const ch = (window.CRIMSON_HORIZON_PORTS || []).some(function(p){ return p && p.id === id; });
      if (ch) return false;
      const port = (typeof PORTS !== 'undefined') ? PORTS.find(function(p){ return p.id === id; }) : null;
      if (port && port.standalone) return false;
      return true;
    } catch (e) { return true; }
  };
})();
