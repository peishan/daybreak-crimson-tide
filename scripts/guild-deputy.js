(function(){
  // -------------------------------------------------------------------
  // GUILD DEPUTY: when the crew are away in Aethon, Fair Tide's guild is out of reach, so someone is named to keep it running. Automatic, no choice to make.
  //   Who      the best-geared crew member left on the bench (Hall members next, then the Hall's steward). Chosen the moment the crew cross over.
  //   What     each real day away (up to three) the deputy keeps the daily Muster: one rune and 450 Hall funds, half of a day you fight it yourself.
  //   When     handed over on the return, with a line in the guild chat, the log and a toast. Nothing is paid while you are away, and nothing for a trip
  //            of less than a day. Members you took with you are not on the roster for the trip, so a large party does thin the Muster.
  // State: game.guildDeputy = {since: 'YYYY-MM-DD', id, name}, set on departure and cleared on return. Needs the sequel (Arc XLII done).
  // -------------------------------------------------------------------
  const G = window.guildChat;
  if (!G || typeof window.ctMusterRoster !== 'function') return;
  const MAX_DAYS = 3, FUNDS = 450;
  const NOT_RECRUITABLE = ['san', 'joel', 'aisyah', 'soel'];   // never the deputy, never listed as sent away
  const away = function(){ try { return !!(window.daybreakInAethon && window.daybreakInAethon()); } catch (e) { return false; } };
  const sequel = function(){ return !!(game && game.arc42Complete); };
  const lvl = function(){ try { return Math.max(1, level()); } catch (e) { return 1; } };
  const esc2 = function(s){ return typeof esc === 'function' ? esc(s) : String(s); };

  function pick(){
    const r = window.ctMusterRoster().filter(function(m){ return String(m.id).indexOf('vol') !== 0 && NOT_RECRUITABLE.indexOf(String(m.id).toLowerCase()) < 0; });
    const crew = r.filter(function(m){ return m.party; }).sort(function(a, b){ return window.ctMusterGearRatio(b) - window.ctMusterGearRatio(a); });
    const m = crew[0] || r[0];
    return m ? { id: m.id, name: m.name } : { id: 'steward', name: 'The Hall’s steward' };
  }
  window.guildDeputy = function(){ const d = game.guildDeputy; return d && d.id ? { id: d.id, name: d.name } : pick(); };
  window.guildDeputyDays = function(){
    const d = game.guildDeputy; if (!d || !d.since) return 0;
    const n = typeof dateDiffDays === 'function' ? dateDiffDays(d.since, realDateKey()) : 0;
    return Math.max(0, Math.min(MAX_DAYS, n));
  };

  function settle(){
    const d = game.guildDeputy; if (!d) return;
    const days = window.guildDeputyDays();
    delete game.guildDeputy;                                        // cleared first: a reload or a second tick cannot pay it twice
    if (typeof saveGameQuiet === 'function') { try { saveGameQuiet(); } catch (e) {} }
    if (!days) return;
    const tier = lvl() >= 150 ? 2 : 1, kinds = ['ember', 'tide', 'bulwark', 'vital', 'gale', 'spring'];
    for (let i = 0; i < days; i++) { const t = kinds[Math.floor(Math.random() * kinds.length)]; if (typeof window.ctGiveRune === 'function') window.ctGiveRune(t + tier, 1); }
    if (typeof window.guildHallAdd === 'function') window.guildHallAdd(FUNDS * days);
    try { if (typeof window.addRenown === 'function') window.addRenown('hall_event'); } catch (e) {}
    const txt = d.name + ' kept the guild while you were away: ' + days + ' day' + (days === 1 ? '' : 's') + ', +' + days + ' rune' + (days === 1 ? '' : 's') + ', +' + (FUNDS * days) + ' Hall funds.';
    try { G.sys('🏰 ' + txt); } catch (e) {}
    if (typeof logEvent === 'function') logEvent('🏰 ' + txt, 'gold');
    if (typeof toast === 'function') toast('🏰 ' + txt, 5200);
    if (typeof saveGameQuiet === 'function') { try { saveGameQuiet(); } catch (e) {} }
  }
  function tick(){
    if (!sequel()) return;
    const a = away();
    if (a && !game.guildDeputy) { const p = pick(); game.guildDeputy = { since: realDateKey(), id: p.id, name: p.name }; }
    else if (!a && game.guildDeputy) settle();
  }
  window.guildDeputyTick = tick;
  const oldUpdate = window.updateUI;
  window.updateUI = function(){ const r = oldUpdate.apply(this, arguments); try { tick(); } catch (e) {} return r; };

  // ---- the panel in the Daybreak tab ----
  function panel(){
    if (!sequel() || !away()) return '';
    const d = window.guildDeputy(), days = window.guildDeputyDays();
    let sent = ''; try { const n = window.daybreakPartyNames ? window.daybreakPartyNames() : []; sent = (Array.isArray(n) ? n : []).filter(function(x){ return NOT_RECRUITABLE.indexOf(String(x).toLowerCase()) < 0 && String(x).toLowerCase() !== 'helmsman'; }).join(', '); } catch (e) {}
    return '<div class="panel" style="margin-top:10px;"><div class="panel-title">🏰 The guild while you are away</div><div style="font-size:.84rem;line-height:1.5;">'
      + '<strong>' + esc2(d.name) + '</strong> is keeping Fair Tide’s guild. Each full day away they keep the daily Muster for half the usual reward (a rune and ' + FUNDS + ' Hall funds), up to ' + MAX_DAYS + ' days, handed over when you are back in Fair Tide.<br>'
      + '<span style="opacity:.85;">Banked so far: <strong>' + days + '</strong> of ' + MAX_DAYS + ' days.' + (sent ? ' With you in Aethon, and off the Muster for now: ' + esc2(sent) + '.' : '') + '</span></div></div>';
  }
  const oldRender = window.renderDaybreak;
  window.renderDaybreak = function(){
    const r = oldRender ? oldRender.apply(this, arguments) : undefined;
    try { const el = document.getElementById('daybreakContent'); const p = panel(); if (el && p && window.daybreakOpen && window.daybreakOpen()) { const d = el.querySelector('details'); if (d) d.insertAdjacentHTML('beforebegin', p); else el.insertAdjacentHTML('beforeend', p); } } catch (e) { console.error('deputy panel', e); }
    return r;
  };
})();
