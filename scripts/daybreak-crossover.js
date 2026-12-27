(function(){
  // -------------------------------------------------------------------
  // THE DAYBREAK CROSSOVER. A 🌄 Daybreak tab that lets San and Joel, aboard the Lodestar, sail to the places of Legends of Daybreak.
  //
  // It is NOT part of Crimson Horizon and not a story chapter. It opens on its own, with no chapter reading needed:
  //   * the Lodestar must be owned (scripts/horizon-ship.js), and
  //   * the captain must be Level GATE_LEVEL (455) or higher: the level the Lodestar itself needs (scripts/horizon-ship.js), so in practice owning her
  //     is the gate. The crossing sits just before the Bridge to Arc XLII, ahead of Crimson Horizon, and its places and bosses are levelled to the group.
  // It is a what-if, like the Aethon Codex: here the travellers who reached Aethon were never Daybreak's San at all, but DCT's San and Joel, who crossed
  // into the past. So these places are visited by San and Joel and their crew; the Daybreak San never appears and is never replaced.
  // Jade's group is not needed; whoever is in the party travels.
  //
  // Content: five illustrated region maps from the Legends of Daybreak v2 repository (63 locations, scripts/daybreak-data.js). Each location is a
  // regular standalone port (id db_...) you can sail to, trade at (its local goods are in the new Daybreak Finds category) and read a short what-if
  // scene about. Daybreak ports do not appear on the Sail screen; the Daybreak tab is where you pick them. State: game.daybreakVisited = { id: true }.
  // -------------------------------------------------------------------
  const GATE_LEVEL = 455;
  const REGIONS = window.DAYBREAK_REGIONS || [];
  const GOODS_DEF = window.DAYBREAK_GOODS || {};
  const REGION_ICON = { 'starting-lands': '🌲', 'arcane-ascent': '🔮', 'elemental-wars': '🔥', 'aftermath-roads': '🛤️', 'verdant-reach': '🌱', 'the-thinning': '🌫️', 'the-portal-world': '🌀', 'the-wider-aethon': '🏛️', 'the-further-worlds': '🚪', 'the-mirror-sea': '⚓' };
  const LOCS = [];
  REGIONS.forEach(function(r){ r.locs.forEach(function(l){ LOCS.push(Object.assign({ region: r.id }, l)); }); });
  const ID_SET = {}; LOCS.forEach(function(l){ ID_SET[l.id] = l; });
  const isDb = function(id){ return !!ID_SET[id]; };
  window.isDaybreakPort = isDb;

  // ---- the gate ----
  function lodestarOwned(){
    try {
      const i = VESSELS.findIndex(function(v){ return v.id === 'horizon_junk'; });
      return i >= 0 && ((Number(game.shipTier) || 0) >= i || !!game.horizonShipAcquired);
    } catch (e) { return false; }
  }
  window.daybreakLodestar = lodestarOwned;
  window.daybreakGateLevel = GATE_LEVEL;
  window.daybreakOpen = function(){ try { return lodestarOwned() && level() >= GATE_LEVEL; } catch (e) { return false; } };

  // ---- goods ----
  Object.keys(GOODS_DEF).forEach(function(k){ if (typeof GOODS !== 'undefined' && !GOODS[k]) GOODS[k] = GOODS_DEF[k]; });
  const oldAvail = window.deliveryGoodAvailable;
  if (typeof oldAvail === 'function') window.deliveryGoodAvailable = function(g){ return GOODS_DEF[g] ? window.daybreakOpen() : oldAvail.apply(this, arguments); };

  // ---- ports ----
  function ensurePorts(){
    if (typeof PORTS === 'undefined') return;
    LOCS.forEach(function(l){
      if (PORTS.some(function(p){ return p.id === l.id; })) return;
      const d = {};
      PORTS.forEach(function(p){ if (!isDb(p.id)) d[p.id] = (p.id === 'fair_tide') ? 5 : 6; });
      LOCS.forEach(function(o){ if (o.id !== l.id) d[o.id] = (o.region === l.region) ? 1 : 2; });
      PORTS.push(Object.assign({ chapterId: null, companion: null, guardian: null, harbor: ['dock_thief', 'smuggler_crew'] },
        { id: l.id, name: l.n, icon: REGION_ICON[l.region] || '🌄', danger: l.dg, specialties: l.goods.slice(), standalone: true, daybreak: true, desc: l.blurb, blurb: l.blurb }, { distances: d }));
    });
    PORTS.forEach(function(p){
      if (isDb(p.id)) return;
      if (!p.distances) p.distances = {};
      LOCS.forEach(function(l){ if (!p.distances[l.id]) p.distances[l.id] = (p.id === 'fair_tide') ? 5 : 6; });
    });
  }
  ensurePorts();
  const oldUnlocked = window.isPortUnlocked;
  window.isPortUnlocked = function(id){ return isDb(id) ? window.daybreakOpen() : oldUnlocked.apply(this, arguments); };
  const oldSail = window.sailTo;
  window.sailTo = function(id){ ensurePorts(); return oldSail.apply(this, arguments); };
  // Daybreak places are picked in the Daybreak tab, not on the Sail screen.
  const oldNav = window.renderNavigation;
  if (typeof oldNav === 'function') window.renderNavigation = function(){
    const r = oldNav.apply(this, arguments);
    try { document.querySelectorAll('#navPortGrid .port-card[data-port]').forEach(function(c){ if (isDb(c.getAttribute('data-port'))) c.remove(); }); } catch (e) {}
    return r;
  };

  // ---- visits ----
  function visited(){ game.daybreakVisited = game.daybreakVisited || {}; return game.daybreakVisited; }
  function markHere(){
    try {
      if (!game || !isDb(game.location) || visited()[game.location]) return;
      visited()[game.location] = true;
      if (typeof window.notify === 'function') window.notify({ icon: '🌄', title: ID_SET[game.location].n, text: 'A place of Aethon, visited by San and Joel. Read its scene in the Daybreak tab.', kind: 'info', duration: 5000 });
      if (typeof saveGameQuiet === 'function') saveGameQuiet();
    } catch (e) {}
  }

  // ---- the screen ----
  let region = REGIONS.length ? REGIONS[0].id : null, picked = null;
  function ensureScreen(){
    if (document.getElementById('daybreakScreen')) return;
    const d = document.createElement('div'); d.className = 'screen'; d.id = 'daybreakScreen';
    d.innerHTML = '<div class="game-container"><div class="header"><h1>🌄 Daybreak</h1><div class="subtitle">A world that was, and might have been</div></div>' +
      '<div class="nav-bar"><button class="nav-btn" onclick="goScreen(\'port\')">🏛️ Port</button><button class="nav-btn" onclick="goScreen(\'navigate\')">🗺️ Sail</button><button class="nav-btn" onclick="goScreen(\'story\')">📖 Story</button><button class="nav-btn" onclick="goScreen(\'party\')">👥 Crew</button><button class="nav-btn" onclick="goScreen(\'crossover\')">🌉 Crossover</button><button class="nav-btn active daybreak-nav-btn" onclick="goScreen(\'daybreak\')">🌄 Daybreak</button><button class="nav-btn" onclick="goScreen(\'inventory\')">🎒 Cargo</button><button class="nav-btn" onclick="goScreen(\'shipyard\')">⚓ Shipyard</button><button class="nav-btn" onclick="goScreen(\'tavern\')">🍺 Tavern</button><button class="nav-btn" onclick="goScreen(\'log\')">📜 Log</button></div>' +
      '<div id="daybreakContent"></div></div>';
    document.body.appendChild(d);
  }
  function danger(n){ return '⚔️'.repeat(n); }
  function regionOf(id){ return REGIONS.find(function(r){ return r.id === id; }); }
  function render(){
    ensureScreen(); ensurePorts();
    const el = document.getElementById('daybreakContent'); if (!el) return;
    const splash = '<div style="border-radius:14px;overflow:hidden;border:2px solid rgba(232,197,71,.45);margin-bottom:10px;"><img src="assets/daybreak/splash.webp" alt="When Daybreak meets Crimson Tide: the crew resting on stone steps above a sunrise over Aethon" style="width:100%;display:block;" loading="lazy"></div>';
    const intro = splash + '<details class="panel" style="margin-bottom:10px;"><summary style="cursor:pointer;"><strong>🧭 What is this crossing?</strong></summary>' +
      '<p style="font-size:.86rem;line-height:1.55;margin-top:8px;">The Lodestar’s compass does not only point at worlds. It points at years. This crossing carries San and Joel back to Aethon, the world of <em>Legends of Daybreak</em>, in a version where the travellers who reached it were never Daybreak’s San at all, but the San and Joel of the Crimson Tide, who crossed into the past. Like the Aethon Codex, it is a what-if. It is not part of Crimson Horizon, and it never meets or replaces the original San. The crossing begins with a chapter at Fair Tide (see the journal below), and from there the crew’s own version of Aethon unfolds, one chapter and one place at a time.</p><p style="font-size:.86rem;line-height:1.55;margin-top:8px;"><strong>Story order.</strong> In the story this crossing comes before the Bridge to Arc XLII, and Crimson Horizon follows it. Nothing forces that order: the Bridge and Crimson Horizon stay yours to start first whenever you are not in Aethon, and you can cross later.</p></details>';
    if (!window.daybreakOpen()) {
      let why = '';
      if (!lodestarOwned()) why = 'Commission the Lodestar at the Shipyard.';
      else why = 'Reach Level ' + GATE_LEVEL + ' (you are Level ' + level() + ').';
      el.innerHTML = intro + '<div class="panel"><div class="panel-title">🔒 The crossing is not open yet</div><p style="font-size:.88rem;">The Daybreak crossing needs the Lodestar and Level ' + GATE_LEVEL + '. ' + why + ' Crimson Horizon chapters are not required.</p></div>';
      return;
    }
    const total = LOCS.length, seen = LOCS.filter(function(l){ return visited()[l.id]; }).length;
    const tabs = REGIONS.filter(function(r){ return typeof r.showWhen !== 'function' || r.showWhen(); }).map(function(r){
      const n = r.locs.filter(function(l){ return visited()[l.id]; }).length;
      return '<button class="btn btn-small' + (r.id === region ? ' btn-success' : '') + '" style="flex:0 0 auto;white-space:nowrap;" onclick="ctDaybreakRegion(\'' + r.id + '\')">' + (REGION_ICON[r.id] || '🌄') + ' ' + r.name + ' · ' + n + '/' + r.locs.length + '</button>';
    }).join('');
    const R = regionOf(region) || REGIONS[0];
    const lv = R.locs.map(function(l){ return l.lv; });
    const dots = R.locs.map(function(l){
      const v = !!visited()[l.id], here = game.location === l.id;
      return '<button type="button" aria-label="' + esc(l.n) + '" onclick="ctDaybreakPick(\'' + l.id + '\')" style="position:absolute;left:' + l.x + '%;top:' + l.y + '%;transform:translate(-50%,-50%);width:22px;height:22px;min-width:0;min-height:0;box-sizing:border-box;font-size:0;line-height:0;border-radius:50%;border:2px solid #fff;background:' + (here ? '#e8c547' : v ? '#3aa86b' : 'rgba(20,20,40,.85)') + ';padding:0;' + (window.daybreakPlaceOpen && !window.daybreakPlaceOpen(l.id) ? 'opacity:.4;border-style:dashed;' : '') + (picked === l.id ? 'box-shadow:0 0 0 3px #e8c547;' : '') + '"></button>';
    }).join('');
    let detail = '<div class="panel" style="text-align:center;font-size:.86rem;opacity:.85;">Tap a marker on the map to read about a place.</div>';
    const L = picked && ID_SET[picked] && ID_SET[picked].region === R.id ? ID_SET[picked] : null;
    if (L) {
      const here = game.location === L.id, v = !!visited()[L.id];
      const goods = L.goods.map(function(g){ return GOODS_DEF[g].icon + ' ' + GOODS_DEF[g].name; }).join(' · ');
      detail = '<div class="panel"><div class="panel-title">' + (REGION_ICON[L.region] || '🌄') + ' ' + esc(L.n) + '</div>' +
        '<div style="font-size:.78rem;opacity:.8;margin-bottom:6px;">Level ~' + (window.daybreakLevelOf ? window.daybreakLevelOf(L.lv) : L.lv) + ' · Danger ' + danger(L.dg) + ' · ' + (v ? 'visited ✓' : 'not visited yet') + '</div>' +
        '<p style="font-size:.88rem;line-height:1.5;">' + esc(L.blurb) + '</p>' +
        (v ? '<p style="font-size:.88rem;line-height:1.55;border-left:3px solid #e8c547;padding-left:10px;">' + esc(L.scene) + '</p>' : '<p style="font-size:.8rem;opacity:.75;">Visit this place to read what San and Joel find there.</p>') +
        '<div style="font-size:.8rem;margin:6px 0;">Local goods: ' + goods + '</div>' +
        (here ? '<button class="btn btn-small btn-magic" onclick="goScreen(\'port\')">🏛️ Go to the port</button> <span style="font-size:.8rem;opacity:.8;">You are here.</span>' : (window.daybreakPlaceOpen && !window.daybreakPlaceOpen(L.id) ? '<div style="font-size:.8rem;opacity:.85;">🔒 ' + esc(window.daybreakPlaceHint ? window.daybreakPlaceHint(L.id) : 'Not yet charted.') + '</div>' : '<button class="btn btn-small btn-magic" onclick="sailTo(\'' + L.id + '\')">⛵ Sail to ' + esc(L.n) + '</button>')) + '</div>';
    }
    el.innerHTML = intro + '<div class="panel" style="padding:8px;"><div style="font-size:.82rem;opacity:.85;">Places visited: <strong>' + seen + '</strong> of ' + total + '. Each place is a port you can trade at; its local goods are in the Daybreak Finds category.</div></div>' +
      '<div style="display:flex;gap:6px;overflow-x:auto;padding:4px 0 8px;">' + tabs + '</div>' +
      '<div style="font-size:.8rem;opacity:.8;margin-bottom:4px;text-align:center;">' + esc(R.blurb) + ' · Levels around ' + (window.daybreakLevelOf ? window.daybreakLevelOf(Math.min.apply(null, lv)) + '–' + window.daybreakLevelOf(Math.max.apply(null, lv)) : Math.min.apply(null, lv) + '–' + Math.max.apply(null, lv)) + '</div>' +
      '<div style="position:relative;width:100%;border-radius:12px;overflow:hidden;border:2px solid rgba(255,255,255,.25);margin-bottom:10px;"><img src="' + R.map + '" alt="' + esc(R.name) + ' map" style="width:100%;display:block;" loading="lazy">' + dots + '</div>' + detail;
  }
  window.renderDaybreak = render;
  window.ctDaybreakRegion = function(id){ region = id; picked = null; window.renderDaybreak(); };
  window.ctDaybreakPick = function(id){ picked = id; window.renderDaybreak(); };
  window.daybreakRegionId = function(){ return region; };
  window.daybreakPickedId = function(){ return picked; };
  window.daybreakLocs = function(){ return LOCS; };
  window.daybreakRegions = function(){ return REGIONS; };

  // ---- nav button on every nav bar, once the Lodestar is owned ----
  function findButton(bar, name){
    const bs = bar.querySelectorAll('button');
    for (let i = 0; i < bs.length; i++) if ((bs[i].getAttribute('onclick') || '').indexOf("goScreen('" + name + "')") !== -1) return bs[i];
    return null;
  }
  function sync(){
    const show = lodestarOwned();
    document.querySelectorAll('.nav-bar').forEach(function(bar){
      if (bar.closest('#daybreakScreen')) return;
      const ex = bar.querySelector('.daybreak-nav-btn');
      const anchor = findButton(bar, 'crossover') || findButton(bar, 'navigate') || findButton(bar, 'port');
      if (!anchor || !show) { if (ex) ex.remove(); return; }
      if (!ex) anchor.insertAdjacentHTML('afterend', '<button class="nav-btn daybreak-nav-btn" onclick="goScreen(\'daybreak\')">🌄 Daybreak</button>');
    });
  }
  window.syncDaybreakNav = sync;
  const oldGo = window.goScreen;
  if (typeof oldGo === 'function') window.goScreen = function(name){
    if (name === 'daybreak') ensureScreen();
    const r = oldGo.apply(this, arguments);
    try { markHere(); if (name === 'daybreak') window.renderDaybreak(); sync(); } catch (e) {}
    return r;
  };
  window.addEventListener('load', function(){ setTimeout(function(){ try { ensureScreen(); sync(); } catch (e) {} }, 500); });
})();
