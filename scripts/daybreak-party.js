(function(){
  // -------------------------------------------------------------------
  // THE DAYBREAK TRAVELLING PARTY. Before the Lodestar (or whatever ship you sail) crosses to Daybreak, the player chooses who goes.
  //
  //   * The party size is the SHIP's: getShipFieldCap(), the same number that limits who is fielded on the Crew screen.
  //   * San, Joel, Aisyah and Soel are always aboard (they cannot be sent to Fair Tide), and so is the Helmsman if you sail as one. San, Joel, Soel and
  //     the Helmsman do not use a slot (as on the Crew screen); Aisyah does.
  //   * From the second expedition (Chapter 151) Vaeren and Joelle travel with their parents as SUPERVISED STORY COMPANIONS: they are still never in the party,
  //     never fielded and never in a fight (daybreakStoryCompanions in daybreak-story.js). Mez and Mimi are story companions too (no slot).
  //   * Vaeren, Joelle and Sairen stay at Fair Tide (the twins write the letters home), and so do Ate Joy and Caelan, who keep the guild while the crew are away
  //     (scripts/guild-deputy.js). None of them is in the Daybreak party or on the chooser.
  //   * Renn and Erynn are part of the story of the crossing, so they always go (whether or not Crimson Horizon has been started), take no slot and cannot be
  //     left behind. Mezstorm and Mimi stay on the ship to keep it safe: they are never in the party, never on a comic panel, and are not offered here
  //     (Mimi comes back in later chapters).
  //   * Jade and Devon are not needed, but can be taken along (they use a slot, and are not ticked by default). Sky, Levi and Sally are not part of this crossing.
  //   * Everyone else who has joined the crew can be picked, up to the ship's limit.
  //
  // How it works: a trip is {party, backup}. Setting sail for a Daybreak port from anywhere else starts it: the ordinary fielded crew (game.fieldedIds) is
  // saved as `backup` and the Daybreak party stands in for it everywhere (combat, raids, the Crew screen). It lasts while you are at a Daybreak port or on
  // the water towards one, and the first time you are anywhere else the backup is put back. The Crew screen's own choices are untouched.
  // State: game.daybreakTrip = {party:[ids], backup:[ids]}, game.daybreakSailing, game.daybreakPartyPref = [ids].
  // -------------------------------------------------------------------
  const ALWAYS = ['san', 'joel', 'aisyah', 'soel'];
  const NOT_THIS_CROSSING = ['sky', 'levi', 'sally'];
  const STAY_AT_FAIR_TIDE = ['vaeren', 'joelle', 'sairen', 'ate_joy', 'caelan'];   // the twins write the letters; Ate Joy and Caelan keep the guild
  const second = function(){ try { return !!(window.daybreakSecondExpedition && window.daybreakSecondExpedition()); } catch (e) { return false; } };   // Chapter 151 read: the twins travel as supervised story companions (never fielded)
  const STORY_PAIR = ['renn', 'erynn'];                // always go, no slot
  const STAY_ON_SHIP = ['mezstorm', 'mimi'];           // guard the ship, never in the Daybreak party
  const OPTIONAL_PAIR = ['jade', 'devon'];             // may be taken along, never by default
    const isDb = function(id){ return typeof window.isDaybreakPort === 'function' && window.isDaybreakPort(id); };
  const free = function(id){ return STORY_PAIR.indexOf(id) !== -1 || (typeof window.isFreeFieldId === 'function' && window.isFreeFieldId(id)); };
  const unlocked = function(){ try { return getActiveParty(); } catch (e) { return []; } };
  const helmsman = function(){ try { return typeof window.helmsmanActive === 'function' && window.helmsmanActive(); } catch (e) { return false; } };
  const cap = function(){ try { return window.getShipFieldCap(); } catch (e) { return 4; } };
  const nameOf = function(m){ const n = String(m.name || m.id); return n.charAt(0).toUpperCase() + n.slice(1).toLowerCase(); };
  const locked = function(){ return ALWAYS.concat(helmsman() ? ['helmsman'] : [], STORY_PAIR); };

  // Who can be chosen on top of the locked crew.
  function pool(){
    const have = {}; unlocked().forEach(function(m){ have[m.id] = m; });
    return unlocked().filter(function(m){
      if (locked().indexOf(m.id) !== -1 || NOT_THIS_CROSSING.indexOf(m.id) !== -1 || STAY_ON_SHIP.indexOf(m.id) !== -1 || STAY_AT_FAIR_TIDE.indexOf(m.id) !== -1) return false;
      if (typeof window.isTrainingLocked === 'function' && window.isTrainingLocked(m.id)) return false;
      return true;
    });
  }
  // Slots used by a list of ids: everyone except the free members (San, Joel, Soel, the Helmsman and the like).
  function slotsUsed(ids){ return ids.filter(function(id){ return !free(id); }).length; }
  function freeSlots(extras){ return Math.max(0, cap() - slotsUsed(locked().filter(function(i){ return unlocked().some(function(m){ return m.id === i; }); })) - slotsUsed(extras)); }
  // The full list for a set of chosen extras, trimmed to the ship.
  function fullParty(extras){
    const have = {}; unlocked().forEach(function(m){ have[m.id] = true; });
    const ids = ['san'];
    locked().forEach(function(i){ if (i !== 'san' && have[i] && ids.indexOf(i) === -1) ids.push(i); });
    const ok = pool().map(function(m){ return m.id; });
    (extras || []).forEach(function(i){
      if (ok.indexOf(i) === -1 || ids.indexOf(i) !== -1) return;
      if (!free(i) && slotsUsed(ids) >= cap()) return;
      ids.push(i);
    });
    return ids;
  }
  window.daybreakPartyIds = function(){ const t = game.daybreakTrip; return t ? fullParty(t.party) : null; };
  window.daybreakPartyFull = fullParty;

  // ---- the trip ----
  function tripApplies(){ const t = game.daybreakTrip; return !!t && (isDb(game.location) || !!game.daybreakSailing); }
  window.daybreakTripActive = tripApplies;
  function restore(){
    const t = game.daybreakTrip; if (!t) return;
    game.fieldedIds = (t.backup && t.backup.length ? t.backup : ['san']).slice();
    delete game.daybreakTrip; game.daybreakSailing = false;
  }
  function sync(){
    try {
      const t = game.daybreakTrip; if (!t) return false;
      if (isDb(game.location) && game.daybreakSailing) game.daybreakSailing = false;   // arrived
      if (!tripApplies()) { restore(); return false; }
      return true;
    } catch (e) { return false; }
  }
  window.syncDaybreakTrip = sync;
  function startTrip(extras){
    sync();
    if (!game.daybreakTrip) game.daybreakTrip = { party: [], backup: (game.fieldedIds || ['san']).slice() };
    game.daybreakTrip.party = (extras || []).slice();
    game.daybreakPartyPref = (extras || []).slice();
    game.fieldedIds = fullParty(game.daybreakTrip.party);
  }

  // While on the trip, the Daybreak party is the fielded crew (everywhere that asks).
  const oldGetFielded = window.getFieldedIds;
  if (typeof oldGetFielded === 'function') window.getFieldedIds = function(){
    sync();
    const r = oldGetFielded.apply(this, arguments);
    if (tripApplies()) { game.fieldedIds = fullParty(game.daybreakTrip.party); return game.fieldedIds; }
    return r;
  };
  if (typeof getFieldedIds !== 'undefined') { try { getFieldedIds = window.getFieldedIds; } catch (e) {} }
  const oldToggle = window.toggleFielded;
  if (typeof oldToggle === 'function') window.toggleFielded = function(id){
    if (sync() && tripApplies()) { if (typeof toast === 'function') toast('🌄 This is your Daybreak party. Change it from the Daybreak tab; the Crew screen comes back when you sail home.', 3600); return; }
    return oldToggle.apply(this, arguments);
  };
  const oldGo = window.goScreen;
  if (typeof oldGo === 'function') window.goScreen = function(name){
    try { if (name !== 'combat' && name !== 'voyage') sync(); } catch (e) {}
    return oldGo.apply(this, arguments);
  };
  // A lost fight on the way ends the voyage where you are.
  const oldDefeat = window.handleDefeat;
  if (typeof oldDefeat === 'function') window.handleDefeat = function(){
    const r = oldDefeat.apply(this, arguments);
    try { game.daybreakSailing = false; if (!isDb(game.location)) sync(); } catch (e) {}
    return r;
  };

  // Setting sail to Daybreak: the party chooser comes first (from anywhere but a Daybreak port).
  const oldSail = window.sailTo;
  window.sailTo = function(id){
    if (isDb(id) && window.daybreakOpen && window.daybreakOpen()) {
      sync();
      if (!game.daybreakTrip) {
        choose({ title: '⛵ Who sails to Daybreak?', ok: '⛵ Continue to the voyage', crossing: true }, function(extras){ game.daybreakPartyPref = extras.slice(); oldSail.call(window, id); });
        return;
      }
    }
    return oldSail.apply(this, arguments);
  };
  const oldVoyage = window.doVoyage;
  if (typeof oldVoyage === 'function') window.doVoyage = function(portId){
    try {
      if (isDb(portId)) {
        sync();
        if (!game.daybreakTrip) startTrip(game.daybreakPartyPref || defaults());
        game.daybreakSailing = true;
      } else if (game.daybreakTrip) game.daybreakSailing = false;   // heading home: the party stays until you arrive
    } catch (e) {}
    return oldVoyage.apply(this, arguments);
  };
  if (typeof doVoyage !== 'undefined') { try { doVoyage = window.doVoyage; } catch (e) {} }

  // The suggested party is the one drawn in the comic pages (the cast sheet in the Daybreak tab): Senedra, Eliz and Zaki, whoever of them has joined
  // (Renn and Erynn are always aboard, see above). It is only a default: tick or untick anyone.
  const COMIC_PARTY = ['senedra', 'eliz', 'zaki'];
  function defaults(){
    const ok = pool().map(function(m){ return m.id; });
    return COMIC_PARTY.filter(function(i){ return ok.indexOf(i) !== -1; });
  }

  // ---- the chooser ----
  function close(){ const o = document.getElementById('dbPartyChoose'); if (o) o.remove(); }
  function choose(opts, done){
    opts = opts || {};
    close();
    const start = opts.current || game.daybreakPartyPref || defaults();
    let sel = fullParty(start).filter(function(i){ return locked().indexOf(i) === -1; });
    const o = document.createElement('div');
    o.id = 'dbPartyChoose';
    o.setAttribute('role', 'dialog'); o.setAttribute('aria-label', 'Choose the Daybreak party');
    o.style.cssText = 'position:fixed;inset:0;z-index:99999;background:rgba(5,8,14,.9);display:flex;align-items:center;justify-content:center;padding:12px;';
    document.body.appendChild(o);
    function draw(){
      const have = {}; unlocked().forEach(function(m){ have[m.id] = m; });
      const fixed = locked().filter(function(i){ return have[i] || i === 'helmsman'; });
      const used = slotsUsed(fixed.filter(function(i){ return have[i]; })) + slotsUsed(sel), max = cap();
      const row = function(m, isLocked, on){
        const slot = free(m.id) ? 'no slot' : '1 slot';
        return '<button type="button" class="dbp-row" data-id="' + m.id + '" ' + (isLocked ? 'disabled' : '') + ' aria-pressed="' + (on ? 'true' : 'false') + '" style="display:flex;width:100%;align-items:center;gap:10px;text-align:left;margin:0 0 6px;padding:8px 10px;border-radius:9px;border:1px solid ' + (on ? '#e8c547' : 'rgba(255,255,255,.18)') + ';background:' + (on ? 'rgba(232,197,71,.14)' : 'rgba(255,255,255,.04)') + ';color:inherit;font:inherit;' + (isLocked ? 'opacity:.85;cursor:default;' : 'cursor:pointer;') + '">' +
          '<span style="font-size:1.3rem;">' + (m.portrait && m.portrait.length < 6 ? m.portrait : '🙂') + '</span>' +
          '<span style="flex:1;min-width:0;"><strong>' + nameOf(m) + '</strong><br><span style="font-size:.74rem;opacity:.75;">' + (m.role || '') + (m.combatRole ? ' · ' + m.combatRole : '') + '</span></span>' +
          '<span style="font-size:.74rem;opacity:.85;text-align:right;">' + (isLocked ? '🔒 always aboard<br>' + slot : (on ? '✔ going<br>' + slot : slot)) + '</span></button>';
      };
      const lockRows = fixed.map(function(i){
        const m = have[i] || (i === 'helmsman' ? { id: 'helmsman', name: (game.avatar && game.avatar.name) || 'Helmsman', role: 'Helmsman', combatRole: 'Support', portrait: '⚓' } : null);
        return m ? row(m, true, true) : '';
      }).join('');
      const pick = pool().map(function(m){ return row(m, false, sel.indexOf(m.id) !== -1); }).join('') || '<div style="font-size:.84rem;opacity:.75;">Nobody else has joined the crew yet.</div>';
      o.innerHTML = '<div style="max-width:440px;width:100%;max-height:92vh;overflow:auto;background:#101826;border:1px solid #c9a24a;border-radius:12px;padding:16px;color:#f2ead7;">' +
        '<div style="font-size:1.1rem;font-weight:700;margin-bottom:4px;">' + (opts.title || '🌄 Daybreak party') + '</div>' +
        '<p style="font-size:.82rem;opacity:.85;margin:0 0 10px;line-height:1.45;">Your ship takes <strong>' + max + '</strong> in the fielded party (' + ((typeof currentVessel === 'function' && currentVessel()) ? currentVessel().name : 'your ship') + '). San, Joel, Aisyah and Soel always go, and so does the Helmsman if you sail as one. Renn and Erynn always come along too (story), and take no slot. ' + (second() ? 'Vaeren and Joelle travel with their parents as supervised story companions: they are never in the party or a fight, and a responsible adult stays with them at every halt. Mez and Mimi are story companions too and take no slot. Sairen, Ate Joy and Caelan stay at Fair Tide.' : 'Mezstorm and Mimi stay on the ship to guard it. Vaeren, Joelle and Sairen stay at Fair Tide (the twins write the letters), and so do Ate Joy and Caelan, who keep the guild.') + ' Jade and Devon are optional; Sky, Levi and Sally stay home. The Crew screen returns when you sail home.</p>' +
        (opts.crossing ? '<p style="font-size:.8rem;line-height:1.45;margin:0 0 10px;padding:8px;border-radius:8px;border:1px solid rgba(232,197,71,.5);">⚠️ <strong>Crossing into Aethon.</strong> While the crew are there, Fair Tide, every place of Veyren' + (game.daybreakDeparture ? '' : ', the main campaign and Crimson Horizon') + ' are out of reach' + (game.daybreakDeparture ? '' : ' until the crew find the way back (a chapter in the Daybreak tab)') + '. You return by sailing home to Fair Tide. Saving and loading in Aethon keeps you there.</p>' : '') +
        '<div style="font-size:.8rem;margin-bottom:6px;"><strong>Party slots: ' + used + ' / ' + max + '</strong></div>' +
        '<div style="font-size:.76rem;opacity:.75;margin:6px 0 4px;">Always aboard</div>' + lockRows +
        '<div style="font-size:.76rem;opacity:.75;margin:10px 0 4px;">Choose who else goes</div>' + pick +
        '<div style="display:flex;gap:8px;margin-top:12px;"><button type="button" id="dbpOk" class="btn btn-success" style="flex:1;">' + (opts.ok || '✔ Confirm party') + '</button><button type="button" id="dbpCancel" class="btn btn-small">Not now</button></div></div>';
      o.querySelectorAll('.dbp-row:not([disabled])').forEach(function(b){
        b.onclick = function(){
          const id = b.getAttribute('data-id'), i = sel.indexOf(id);
          if (i !== -1) sel.splice(i, 1);
          else {
            const have2 = fixed.filter(function(x){ return have[x]; });
            if (!free(id) && slotsUsed(have2) + slotsUsed(sel) >= max) { if (typeof toast === 'function') toast('🚫 The ship’s party is full (' + max + '). Take someone off first.', 2800); return; }
            sel.push(id);
          }
          draw();
        };
      });
      o.querySelector('#dbpOk').onclick = function(){ const picked = sel.slice(); close(); done(picked); };
      o.querySelector('#dbpCancel').onclick = close;
    }
    draw();
  }
  window.daybreakChoose = choose;
  window.daybreakStartTrip = startTrip;
  // Change the party while in Daybreak.
  window.ctDaybreakParty = function(){
    sync();
    const t = game.daybreakTrip;
    choose({ title: '🧳 Change the Daybreak party', ok: '✔ Confirm party', current: t ? t.party : null }, function(extras){
      if (game.daybreakTrip) { game.daybreakTrip.party = extras.slice(); game.daybreakPartyPref = extras.slice(); game.fieldedIds = fullParty(extras); }
      else game.daybreakPartyPref = extras.slice();
      if (typeof saveGameQuiet === 'function') saveGameQuiet();
      if (typeof window.renderDaybreak === 'function') window.renderDaybreak();
    });
  };
  window.daybreakPartyNames = function(){
    const ids = fullParty(game.daybreakTrip ? game.daybreakTrip.party : (game.daybreakPartyPref || defaults()));
    const by = {}; unlocked().forEach(function(m){ by[m.id] = m; });
    return ids.map(function(i){ return by[i] ? nameOf(by[i]) : (i === 'helmsman' ? ((game.avatar && game.avatar.name) || 'Helmsman') : i); });
  };
})();
