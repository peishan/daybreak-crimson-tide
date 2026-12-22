
(function(){
  // -------------------------------------------------------------------
  // INTER-WORLD EXPEDITIONS. Gated behind game.arc12Complete — matching
  // the exact naming convention every other arc uses (arc6Complete,
  // arc9Complete, arc10Complete, etc.).
  //
  // "Beyond the Horizon"'s flavor below is now reconciled against Arc
  // XII's real chapter text (arc10-12.js), which landed after this file
  // was first built against a placeholder guess. Two things changed:
  //   1. No `enemies` array. Ch.7 is explicit the settlement has
  //      "No people. No sign of danger either." and nothing in the arc's
  //      24 chapters ever puts the crew in a fight there — the tension
  //      is all survival/mystery (bad water, wrong food, a drifting
  //      return point), never combat. A destination with no `enemies`
  //      always resolves to a discovery (see resolveInterworldExpedition
  //      below) rather than rolling for a fight that was never real.
  //   2. Discoveries now come straight from the chapters themselves:
  //      the child's toy (Ch.8), the settlement's sign and writing that
  //      never resolves into anything readable (Ch.8-9), and the
  //      structure beneath the harbour (Ch.16/19) -- the arc's one
  //      genuine new piece of lore, built by whoever lived there not to
  //      open a way between worlds but to find where the boundary
  //      itself sits.
  //
  // Built genuinely data-driven from the start, per "future worlds can
  // be added as discoveries" — INTERWORLD_DESTINATIONS is an array, not
  // a single hardcoded destination, so adding a second world later is
  // just a new entry, not new plumbing. A later world that Arc XII-style
  // content actually puts in danger can carry its own `enemies` array;
  // this one just doesn't.
  // -------------------------------------------------------------------
  const INTERWORLD_DESTINATIONS = [
    {
      id: 'beyond_the_horizon',
      name: 'Beyond the Horizon',
      tagline: 'The first world the Horizon Engine ever opened a door to. A coastal settlement, left behind rather than destroyed -- no people, no danger, just quiet.',
      supplyCost: {gold: 80, food: 15},
      discoveries: [
        {name: 'A Child\'s Toy', icon: '🧸', flavor: 'Half-buried in dust in one of the empty homes. Small, worn soft at the edges. Someone loved this enough to leave it behind reluctantly, not carelessly.'},
        {name: 'A Sign in No Language', icon: '📜', flavor: 'Faded lettering, unmistakably a sign, utterly unreadable. Some of the shapes almost look familiar -- which turns out to mean nothing. A familiar shape doesn\'t promise a familiar meaning.'},
        {name: 'The Thing Beneath the Harbour', icon: '🗿', flavor: 'Not a weapon. Not a machine, not in any sense the crew has categories for. Whoever built it wasn\'t trying to open a way between worlds -- they were trying to find where the boundary itself sits. They understood inter-world phenomena long before the Crimson Tide ever built an Engine of their own.'}
      ]
    },
    // Lunareth -- the bridge chapter between Arc XLI and Arc XLII. Only
    // the arrival region (see the bridge's own "first priority is to
    // establish where they have arrived," never the whole world at
    // once). unlockCheck gates it out of the Known Worlds list entirely
    // until the bridge completes -- per the bridge's own build notes
    // ("do not unlock all Lunareth locations immediately"), the one
    // reason this file's render loop below now checks an optional
    // per-destination unlockCheck instead of always showing every
    // registered world. No `enemies` here either, same reasoning as
    // Beyond the Horizon above: the bridge's own build notes rule out
    // new bosses/combat for this content, and deeper Lunareth regions
    // (with whatever threats Arc XLII actually calls for) get their own
    // destination entries, locked behind their own story chapters, once
    // that arc is actually built.
    {
      id: 'lunareth_arrival_shore',
      name: 'Lunareth — The Arrival Shore',
      tagline: 'A world reached, not just observed, for the first time since the Horizon Engine opened its very first door. Mountains, settlements, forests and waterways stretch beyond the coastline -- far more than anyone could explore in a single crossing.',
      supplyCost: {gold: 100, food: 20},
      unlockCheck: function(){ return !!game.arc41BridgeComplete; },
      discoveries: [
        {name: 'A Market Sign, Half-Readable', icon: '🏮', flavor: 'Enough of it resolves for the crew to make out trade goods, prices, maybe a place name. Not enough to be sure of any of it yet.'},
        {name: 'Lights Along the Coast Road', icon: '🕯️', flavor: 'Too evenly spaced to be natural, too far apart to be one settlement. Something connects them. Nobody\'s followed the road far enough yet to say what.'},
        {name: 'Fresh Tracks, No Owner', icon: '👣', flavor: 'Recent. Confident, unhurried -- whoever left them wasn\'t running from anything. Which means they live here, and the crew very much doesn\'t, yet.'}
      ]
    },
    // Daybreak (Aethon) -- the places the Crimson Tide's first expedition charted, as repeatable Known Worlds trips once the journal's chapter 150 has been
    // read (window.daybreakFirstExpeditionDone, scripts/daybreak-story.js). Same shape as Lunareth's arrival shore: a tagline, a supply cost and three
    // discoveries each, no enemies. They are research trips from Fair Tide; the Daybreak tab and Voyage still carry the crew there in person. Nothing here
    // promises that the original Daybreak party is anywhere.
    {
      id: 'daybreak_silver_inlet',
      name: 'Daybreak — The Silver Inlet',
      tagline: 'The quiet inlet between wooded headlands where the Crimson Tide first dropped anchor in Aethon, and where she waited for the whole of the first expedition.',
      supplyCost: {gold: 100, food: 20},
      unlockCheck: function(){ return typeof window.daybreakFirstExpeditionDone === 'function' && window.daybreakFirstExpeditionDone(); },
      discoveries: [
        {name: 'Silver Grass at the Waterline', icon: '🌾', flavor: 'It runs down to the tide line and takes the last of the light, and the hills have long since lost it. It is the first thing anyone mentions about the inlet.'},
        {name: 'A Landing Someone Has Kept Clear', icon: '⚓', flavor: 'The crew\'s own landing, still in use. Someone has been tidying the bank, and nobody on the crew has been here to do it.'},
        {name: 'A Compass That Settles', icon: '🧭', flavor: 'Aboard, the old shield\'s groove brightens the moment the ship is back at the inlet, and then goes still. It has not said why.'}
      ]
    },
    {
      id: 'daybreak_ridge_waystation',
      name: 'Daybreak — The Ridge Waystation',
      tagline: 'A keeper\'s room on the ridge road, with old stone on the windowsill, spare blankets for travellers, and tea for anyone who sits down.',
      supplyCost: {gold: 100, food: 20},
      unlockCheck: function(){ return typeof window.daybreakFirstExpeditionDone === 'function' && window.daybreakFirstExpeditionDone(); },
      discoveries: [
        {name: 'A Fresh Rubbing of the Familiar Mark', icon: '🪨', flavor: 'The stroke and the divided circle again, and a worn line beside it. Related work, and no further than that.'},
        {name: 'Stone with a Label', icon: '🏷️', flavor: 'A fragment from the windowsill, each with a scrap of paper recording where it was found. The keeper has more stone than chairs.'},
        {name: 'The Keeper\'s Tea', icon: '🍵', flavor: 'Offered to anyone who sits down, with no questions about where they came from.'}
      ]
    },
    {
      id: 'daybreak_boundary_watch',
      name: 'Daybreak — Varel\'s Boundary Watch',
      tagline: 'A stone room, a covered table and an open platform facing the hills, where a watcher keeps a book of readings and a sighting frame pointed at a distant ridge.',
      supplyCost: {gold: 100, food: 20},
      unlockCheck: function(){ return typeof window.daybreakFirstExpeditionDone === 'function' && window.daybreakFirstExpeditionDone(); },
      discoveries: [
        {name: 'Another Reading, Farther East', icon: '🔭', flavor: 'A pale line beside the last one, drawn in the same hand. No destination written next to it.'},
        {name: 'A Weighted Page', icon: '📖', flavor: 'The corner of the open page is pinned down so the wind cannot lift it, and the margin has a date and nothing else.'},
        {name: 'A Better Question', icon: '❓', flavor: 'Left on the desk for the next visitor, in Varel\'s writing. It has not been answered yet.'}
      ]
    },
    {
      id: 'daybreak_woodland_crossing',
      name: 'Daybreak — The Woodland Crossing',
      tagline: 'An old river crossing used by woodcutters, pilgrims and people travelling between settlements, with a rest clearing on the higher bank.',
      supplyCost: {gold: 120, food: 25},
      unlockCheck: function(){ return typeof window.daybreakFirstExpeditionDone === 'function' && window.daybreakFirstExpeditionDone(); },
      discoveries: [
        {name: 'A Mended Fence, Fresh Cord', icon: '🧵', flavor: 'Someone still cares whether the animals get through. The cord on the gate is newer than anything else along the trail.'},
        {name: 'Flat Stones Around a Fire Ring', icon: '🔥', flavor: 'Set out for more than one crew. The ring is cold, and the stones are arranged for people who were not expecting to be alone.'},
        {name: 'Two Sets of Tracks at the Stream', icon: '🐾', flavor: 'Small, close together, on both banks. Whoever made them stopped at the same moment, and then went their separate ways.'}
      ]
    }
  ];
  window.INTERWORLD_DESTINATIONS = INTERWORLD_DESTINATIONS;

  window.interWorldTravelUnlocked = function(){
    return !!game.arc12Complete;
  };

  function interworldState(){ game.interworldDiscoveries = game.interworldDiscoveries || {}; return game.interworldDiscoveries; }
  window.interworldDiscoveryState = interworldState;

  // What a crossing actually costs and how long it takes, after Horizon Engine upgrades
  // (scripts/horizon-engine-upgrades.js; with none, exactly the base figures).
  window.interworldTripCost = function(dest){
    const f = (typeof window.horizonEngineSupplyFactor === 'function') ? window.horizonEngineSupplyFactor() : 1;
    const out = {};
    Object.entries(dest.supplyCost).forEach(([k,v]) => { out[k] = Math.max(1, Math.round(v * f)); });
    return out;
  };
  window.interworldCrossingDays = function(){
    return (typeof window.horizonEngineCrossingDays === 'function') ? window.horizonEngineCrossingDays(EXPEDITION_TOTAL_DAYS) : EXPEDITION_TOTAL_DAYS;
  };

  window.canAffordInterworldTrip = function(destId){
    const dest = INTERWORLD_DESTINATIONS.find(d => d.id === destId);
    if (!dest) return false;
    const cost = window.interworldTripCost(dest);
    if ((game.gold||0) < (cost.gold||0)) return false;
    const res = game.fairTideResources || {};
    return Object.entries(cost).every(([k,v]) => k === 'gold' || (res[k]||0) >= v);
  };

  // Crossing-only flavor events — no combat entries here on purpose. The
  // real encounter-or-discovery roll already happens on arrival (see
  // resolveInterworldExpedition below); giving the crossing itself its
  // own separate combat chance would just double up that risk rather
  // than adding anything new.
  const INTERWORLD_VOYAGE_EVENTS = [
    { type: 'flavor', text: 'The Horizon Engine\'s door holds steady behind you. Ahead, there\'s nothing to steer by at all.' },
    { type: 'flavor', text: 'The crew stops trying to describe what\'s outside the hull. Words weren\'t built for it.' },
    { type: 'flavor', text: 'For a moment the ship isn\'t moving through water anymore. Then it is again, and nobody mentions it.' },
    { type: 'flavor', text: 'Erynn keeps a running count of things he can\'t explain. He stopped reading it aloud after the third one.' },
    { type: 'calm', text: 'The crossing settles into something almost ordinary. Almost.' }
  ];

  // An expedition is a genuinely different undertaking from a normal
  // voyage, not just a reskinned one — so it plays by its own rules:
  //
  // 1. Only launches from Fair Tide. The Horizon Engine itself lives
  //    there; every other port, harbour, or settlement is somewhere the
  //    crew merely visits. San can't open a door to another world from
  //    Manila's dock any more than she could from open water.
  // 2. Takes longer than any regular voyage. Real port-to-port routes
  //    top out around 7 days (the longest trade distances in PORTS), and
  //    every OTHER special-location crossing (Unknown Harbour, Tide
  //    Network, Clan Settlement, Forest Coast, Dragon Mountain) is a flat
  //    10 days. An inter-world crossing is categorically further than any
  //    of those — EXPEDITION_TOTAL_DAYS is deliberately longer than that
  //    10-day ceiling, not just matching it.
  //
  // Deducts supplies immediately (so a player who bails out mid-crossing
  // hasn't gotten a free look), then spends real game days on the
  // crossing itself via the shared runDestinationVoyage() — same
  // mechanism as every other special-location destination — before the
  // existing combat-or-discovery roll fires on arrival.
  const EXPEDITION_TOTAL_DAYS = 18;

  // canLaunchFairTideVoyage (tide-network.js) is the single shared "must
  // be docked at Fair Tide" check every non-regular voyage now uses —
  // kept as its own named function here too since callers elsewhere
  // already reference canLaunchInterworldExpeditionHere by name.
  window.canLaunchInterworldExpeditionHere = function(){
    return typeof window.canLaunchFairTideVoyage === 'function' ? window.canLaunchFairTideVoyage() : game.location === 'fair_tide';
  };

  window.launchInterworldExpedition = function(destId){
    if (!window.interWorldTravelUnlocked()) { toast('🔒 Not yet — the way isn\'t open.'); return; }
    if (!window.canLaunchInterworldExpeditionHere()) { toast('🔒 The Horizon Engine only opens at Fair Tide.', 3200); return; }
    const destForGate = INTERWORLD_DESTINATIONS.find(d => d.id === destId);
    if (destForGate && typeof destForGate.unlockCheck === 'function' && !destForGate.unlockCheck()) { toast('🔒 Not yet — that destination isn\'t open.'); return; }
    const dest = INTERWORLD_DESTINATIONS.find(d => d.id === destId);
    if (!dest) return;
    if (!window.canAffordInterworldTrip(destId)) { toast('Not enough supplies for the crossing.'); return; }
    const tripCost = window.interworldTripCost(dest);
    game.gold -= (tripCost.gold||0);
    game.fairTideResources = game.fairTideResources || {};
    Object.entries(tripCost).forEach(([k,v]) => { if (k !== 'gold') game.fairTideResources[k] = Math.max(0, (game.fairTideResources[k]||0) - v); });

    game.pendingInterworldExpedition = destId;
    if (typeof window.runDestinationVoyage === 'function') {
      window.runDestinationVoyage({
        destLabel: dest.name,
        events: INTERWORLD_VOYAGE_EVENTS,
        combatKind: 'interworld_crossing_voyage',
        screenName: 'interworld',
        totalDays: window.interworldCrossingDays()
      });
    } else {
      resolveInterworldExpedition(dest);
    }
  };

  function resolveInterworldExpedition(dest){
    game.interworldExpeditionsCompleted = (game.interworldExpeditionsCompleted||0) + 1;
    const canFight = Array.isArray(dest.enemies) && dest.enemies.length > 0;
    if (canFight && Math.random() < 0.5) {
      const enemyBase = dest.enemies[Math.floor(Math.random() * dest.enemies.length)];
      const enemy = (typeof scaleCrimsonEnemy === 'function') ? scaleCrimsonEnemy(enemyBase, 'harbor') : Object.assign({}, enemyBase);
      toast('🌌 Something\'s waiting on the other side.', 2600);
      startCombat({kind:'interworld', key: dest.id, enemy: enemy, portId:null});
    } else {
      const disc = dest.discoveries[Math.floor(Math.random() * dest.discoveries.length)];
      const state = interworldState();
      const firstEver = state[disc.name] === undefined;
      state[disc.name] = (state[disc.name]||0) + 1;
      logEvent('🌌 ' + dest.name + ': the crew brings back ' + disc.icon + ' ' + disc.name + '.', 'gold');
      if (firstEver) {
        setTimeout(function(){
          if (typeof showStoryModal === 'function') showStoryModal({title: disc.icon + ' ' + disc.name, blurb: disc.flavor});
        }, 500);
      } else {
        toast('🌌 The crew brings back another ' + disc.icon + ' ' + disc.name + '.', 3600);
      }
    }
    if (typeof saveGameQuiet === 'function') saveGameQuiet();
    if (typeof renderInterworldScreen === 'function') renderInterworldScreen();
  }

  window.renderInterworldScreen = function(){
    const container = document.getElementById('interworldContent');
    if (!container) return;
    if (!window.interWorldTravelUnlocked()) {
      container.innerHTML = '<div class="panel"><div class="panel-title">🌌 Inter-World Expeditions</div>'+
        '<div class="story-chip">🔒 Opens once the first crossing is complete.</div></div>';
      return;
    }
    const atFairTide = window.canLaunchInterworldExpeditionHere();
    let html = '<div class="panel"><div class="panel-title">🌌 Known Worlds</div>'+
      '<p style="font-size:.82rem;opacity:.8;margin-bottom:10px;">Limited travel, each trip its own preparation. Every crossing still has to be earned.</p>'+
      (atFairTide ? '' : '<div class="story-chip">🔒 The Horizon Engine only opens here at Fair Tide — return home to launch a new expedition.</div>')+
      '</div>';
    INTERWORLD_DESTINATIONS.forEach(function(dest){
      if (typeof dest.unlockCheck === 'function' && !dest.unlockCheck()) return;
      const afford = window.canAffordInterworldTrip(dest.id);
      const canLaunch = afford && atFairTide;
      const btnLabel = atFairTide ? '🌌 Prepare Expedition' : '🔒 Return to Fair Tide';
      html += '<div class="panel"><div class="panel-title">'+dest.name+'</div>'+
        '<p style="font-size:.82rem;opacity:.85;">'+dest.tagline+'</p>'+
        '<div style="font-size:.78rem;opacity:.7;margin:6px 0;">Supplies needed: '+
        Object.entries(window.interworldTripCost(dest)).map(([k,v]) => v+' '+k).join(', ')+' · Crossing: '+window.interworldCrossingDays()+' days</div>'+
        '<button class="btn btn-small '+(canLaunch?'btn-success':'')+'" '+(canLaunch?'':'disabled')+' onclick="launchInterworldExpedition(\''+dest.id+'\')">'+btnLabel+'</button>'+
        '</div>';
    });
    const state = interworldState();
    const found = Object.keys(state).length;
    html += '<div class="panel"><div class="panel-title">📦 Discoveries — '+found+'</div>';
    if (!found) html += '<p style="font-size:.8rem;opacity:.6;">Nothing brought back yet.</p>';
    Object.entries(state).forEach(function([name, count]){
      html += '<div style="font-size:.8rem;padding:3px 0;">'+name+(count>1?' ×'+count:'')+'</div>';
    });
    html += '</div>';
    container.innerHTML = html;
  };

  const oldRenderNavigationForInterworld = window.renderNavigation;
  window.renderNavigation = function(){
    if (oldRenderNavigationForInterworld) oldRenderNavigationForInterworld();
    const grid = document.getElementById('navSpecialLocationsGrid');
    if (!grid || !window.interWorldTravelUnlocked()) return;
    // Still clickable from anywhere (so a player away from Fair Tide can
    // open the screen, check discoveries, and see why the button's
    // disabled) — only the subtitle changes to say Fair Tide is required.
    const atFairTide = window.canLaunchInterworldExpeditionHere();
    grid.insertAdjacentHTML('beforeend',
      '<div class="port-card" style="cursor:pointer;border-color:rgba(255,180,80,.5);" onclick="goScreen(\'interworld\')">'+
      '<div style="font-size:1.6rem;">🌌</div><div style="font-weight:600;">Inter-World Expeditions</div>'+
      '<div style="font-size:.72rem;opacity:.7;">'+(atFairTide ? 'Beyond the Horizon Engine\'s door.' : '🔒 Only opens from Fair Tide.')+'</div></div>');
  };

  const oldGoScreenForInterworld = window.goScreen;
  window.goScreen = function(name){
    if (oldGoScreenForInterworld) oldGoScreenForInterworld(name);
    if (name !== 'interworld') return;
    if (game.pendingInterworldExpedition) {
      const destId = game.pendingInterworldExpedition;
      game.pendingInterworldExpedition = null;
      const dest = INTERWORLD_DESTINATIONS.find(d => d.id === destId);
      if (dest) { resolveInterworldExpedition(dest); return; }
    }
    if (typeof window.renderInterworldScreen === 'function') window.renderInterworldScreen();
  };
})();
