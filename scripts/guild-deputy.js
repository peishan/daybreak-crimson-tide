(function(){
  // -------------------------------------------------------------------
  // GUILD STEWARDS (the guild deputy): when the crew are away in Aethon, Fair Tide's guild is out of reach, so Ate Joy and Caelan, who stay at Fair Tide, run it.
  // Automatic, no choice to make. With neither of them in the crew, the best-geared bench member keeps the Muster as before.
  //   What     each real day away (up to three): the daily Muster at half the usual reward (one rune and 450 Hall funds), and three attempts at the Tide Titan
  //            (scripts/fair-tide-titan-dailies.js, ctTitanSteward: half a full attempt each, never the final blow).
  //   When     handed over on the return, with a line in the guild chat, the log and a toast, a "While you were away" popup, and a card at the top of the Titan and
  //            Group tabs that says what was done. Nothing is paid while you are away, and nothing for a trip of less than a day. Members you took with you are
  //            not on the roster for the trip, so a large party does thin the Muster.
  // State: game.guildDeputy = {since: 'YYYY-MM-DD', id, name}, set on departure and cleared on return; game.stewardReport = what was done (kept until the next trip).
  // Needs the sequel (Arc XLII done).
  // -------------------------------------------------------------------
  const G = window.guildChat;
  if (!G || typeof window.ctMusterRoster !== 'function') return;
  const MAX_DAYS = 3, FUNDS = 450;
  const NOT_RECRUITABLE = ['san', 'joel', 'aisyah', 'soel'];   // never the deputy, never listed as sent away
  const away = function(){ try { return !!(window.daybreakInAethon && window.daybreakInAethon()); } catch (e) { return false; } };
  const sequel = function(){ return !!(game && game.arc42Complete); };
  const lvl = function(){ try { return Math.max(1, level()); } catch (e) { return 1; } };
  const esc2 = function(s){ return typeof esc === 'function' ? esc(s) : String(s); };

  // Ate Joy and Caelan stay at Fair Tide (scripts/daybreak-party.js) and keep the Hall while the crew are away: the Muster and the Tide Titan. They go by the
  // names of whichever of the two have joined; with neither, the best-geared bench member keeps the Muster as before.
  const STEWARDS = [['ate_joy', 'Ate Joy'], ['caelan', 'Caelan']];
  function stewards(){ return STEWARDS.filter(function(x){ return !!(game.foundCompanions && game.foundCompanions[x[0]]); }); }
  function stewardNames(){ const n = stewards().map(function(x){ return x[1]; }); return n.length > 1 ? n[0] + ' and ' + n[1] : (n[0] || ''); }
  function pick(){
    const st = stewards();
    if (st.length) return { id: st.map(function(x){ return x[0]; }).join('+'), name: stewardNames() };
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
    let titan = null; try { titan = typeof window.ctTitanSteward === 'function' ? window.ctTitanSteward(days, d.name) : null; } catch (e) {}
    game.stewardReport = { at: realDateKey(), who: d.name, days: days, runes: days, funds: FUNDS * days, titan: titan };
    try { if (titan) G.sys('🌊 ' + d.name + ' took ' + titan.attempts + ' attempts at ' + titan.name + ' while you were away: ' + titan.dmg.toLocaleString() + ' damage, down to ' + titan.pct + '%.'); } catch (e) {}
    try { if (titan && typeof logEvent === 'function') logEvent('🌊 ' + d.name + ' took ' + titan.attempts + ' Tide Titan attempts while you were away: ' + titan.dmg.toLocaleString() + ' damage.', 'gold'); } catch (e) {}
    setTimeout(function(){ try { report(); } catch (e) {} }, 700);
    try { G.sys('🏰 ' + txt); } catch (e) {}
    if (typeof logEvent === 'function') logEvent('🏰 ' + txt, 'gold');
    if (typeof toast === 'function') toast('🏰 ' + txt, 5200);
    if (typeof saveGameQuiet === 'function') { try { saveGameQuiet(); } catch (e) {} }
  }
  function reportHtml(r){
    let h = '<div style="line-height:1.5;"><strong>' + esc2(r.who) + '</strong> kept Fair Tide’s guild while you were away (' + r.days + ' day' + (r.days === 1 ? '' : 's') + ').</div>';
    h += '<ul style="margin:8px 0 0 18px;padding:0;line-height:1.55;"><li>✓ <strong>Guild Muster</strong> held each day: +' + r.runes + ' rune' + (r.runes === 1 ? '' : 's') + ', +' + r.funds.toLocaleString() + ' Hall funds.</li>';
    if (r.titan) h += '<li>✓ <strong>' + esc2(r.titan.name) + '</strong>: ' + r.titan.attempts + ' attempts taken, ' + r.titan.dmg.toLocaleString() + ' damage, down to ' + r.titan.pct + '%. (They never land the final blow.)</li>';
    return h + '</ul>';
  }
  function report(tries){
    const r = game.stewardReport; if (!r || r.shown) return;
    const ov = document.getElementById('modalOverlay');
    if (ov && ov.classList.contains('active')) { if ((tries || 0) < 12) setTimeout(function(){ try { report((tries || 0) + 1); } catch (e) {} }, 2500); return; }   // another popup is open: wait for it (the card in the guild tabs shows it meanwhile)
    r.shown = true;
    if (typeof showModal === 'function') showModal('🏰 While you were away', reportHtml(r), [{ text: 'Got it', action: function(){ closeModal(); } }]);
    if (typeof saveGameQuiet === 'function') { try { saveGameQuiet(); } catch (e) {} }
  }
  window.guildStewardReport = function(){ return game.stewardReport || null; };
  const oldHub = window.renderFairTideHub;
  window.renderFairTideHub = function(){
    if (typeof oldHub === 'function') oldHub.apply(this, arguments);
    try {
      const r = game.stewardReport; if (!r) return;
      ['titan', 'guildgroup'].forEach(function(k){
        const el = document.getElementById('ft-tab-' + k); if (!el || (game.fairTideActiveTab || 'buildings') !== k || el.querySelector('.ct-steward-card')) return;
        el.insertAdjacentHTML('afterbegin', '<article class="quest-item ct-steward-card"><strong>🏰 Done while you were away</strong><br>' + reportHtml(r) + '</article>');
      });
    } catch (e) {}
  };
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
      + '<strong>' + esc2(d.name) + '</strong> ' + (stewards().length ? 'stay at Fair Tide and run the guild' : 'is keeping Fair Tide’s guild') + '. Each full day away they keep the daily Muster for half the usual reward (a rune and ' + FUNDS + ' Hall funds) and take three attempts at the Tide Titan, up to ' + MAX_DAYS + ' days. When you are back in Fair Tide it shows what was done.<br>'
      + '<span style="opacity:.85;">Banked so far: <strong>' + days + '</strong> of ' + MAX_DAYS + ' days.' + (sent ? ' With you in Aethon, and off the Muster for now: ' + esc2(sent) + '.' : '') + '</span></div></div>';
  }
  const oldRender = window.renderDaybreak;
  window.renderDaybreak = function(){
    const r = oldRender ? oldRender.apply(this, arguments) : undefined;
    try { const el = document.getElementById('daybreakContent'); const p = panel(); if (el && p && window.daybreakOpen && window.daybreakOpen()) { const d = el.querySelector('details'); if (d) d.insertAdjacentHTML('beforebegin', p); else el.insertAdjacentHTML('beforeend', p); } } catch (e) { console.error('deputy panel', e); }
    return r;
  };
})();
