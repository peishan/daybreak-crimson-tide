(function(){
  // -------------------------------------------------------------------
  // RENN'S TIDEWIND ARTS: six abilities from the story (Arc V, "The Mage Who Stole the Wind").
  //
  // They join his spellbook (Spell menu, unlocked by level like his other spells):
  //   Turn the Wind        lv  8  Manipulates wind direction and sail movement. A crew-wide haste in battle; at sea (Sail screen) the next passage is a day shorter.
  //   Trickster's Breeze   lv 14  Redirects attacks towards another opponent: for the next two enemy attacks each enemy's blow lands on another enemy of its
  //                               group (it cannot kill; it leaves them on 1 HP). Against a lone enemy the blow is blown wide and nothing lands.
  //   Spell Distortion     lv 20  Turns dangerous spells into harmless magical effects: for four enemy attacks the enemy hits 40% softer and its special
  //                               effects (round rules such as chills and echoes, and twists such as frenzy and mending) fizzle into sparks.
  //   Unbound              lv 26  Magically releases restraints and binding spells: lifts any chill that holds the crew from acting, and keeps new ones off
  //                               for four enemy attacks.
  //   Arcane Reversal      lv 32  Redirects hostile magic towards its caster: for the next two enemy attacks each blow is turned back on the one who threw
  //                               it (full damage to the attacker, none to the crew). A non-targeted group member is left on 1 HP at worst.
  //   Veil of the Tide     lv 38  Temporarily conceals the Crimson Tide. In battle there is a 50% chance (75% in a sea battle) that an enemy attack finds only
  //                               mist, for four attacks. At sea (Sail screen) no hostile ship or monster finds the ship for the whole next voyage.
  // The two sea uses (Turn the Wind, Veil of the Tide) are set from the Sail screen when Renn is in the crew; each spends his MP and applies to the next
  // voyage only. State: game.rennArts (battle, reset every fight), game.rennSail (armed for the next voyage), game.rennVeilUntilDay.
  // Tune: SPELLS (levels, MP), the counts in cast(), SOFTEN and VEIL_CHANCE.
  // -------------------------------------------------------------------
  const SOFTEN = 0.6, VEIL_CHANCE = 0.5, VEIL_CHANCE_SEA = 0.75;
  const SEA = { wind: { lv: 8, mp: 12 }, veil: { lv: 38, mp: 30 } };
  const SPELLS = [
    { name: 'Turn the Wind', icon: '🌬️', mp: 16, levelReq: 8, desc: 'Swings the wind behind the crew: faster hands, faster sails.', buffType: 'haste', buffVal: 6, buffTurns: 3 },
    { name: "Trickster's Breeze", icon: '🍃', mp: 22, levelReq: 14, desc: 'A sly gust turns the next blows toward another opponent.', effect: 'renn_breeze' },
    { name: 'Spell Distortion', icon: '🌀', mp: 26, levelReq: 20, desc: 'Dangerous spells come out as harmless sparks, and hits land softer.', effect: 'renn_distort' },
    { name: 'Unbound', icon: '🔓', mp: 20, levelReq: 26, desc: 'Releases restraints and binding spells, and keeps new ones off.', effect: 'renn_unbound' },
    { name: 'Arcane Reversal', icon: '🔁', mp: 34, levelReq: 32, desc: 'Hostile magic is turned back on whoever threw it.', effect: 'renn_reversal' },
    { name: 'Veil of the Tide', icon: '🌫️', mp: 30, levelReq: 38, desc: 'The Crimson Tide slips out of sight. Enemies lose their aim.', effect: 'renn_veil' }
  ];
  function log(t){ try { if (typeof logCombat === 'function') logCombat(t); } catch (e) {} }
  function say(t, ms){ try { if (typeof toast === 'function') toast(t, ms || 2600); } catch (e) {} }
  function name(s){ return typeof esc === 'function' ? esc(s) : s; }

  // ---- put the abilities in his spellbook (in level order; the existing spells keep their order) ----
  try {
    const kit = CLASS_KIT.renn;
    if (kit && kit.spells && !kit.spells.some(function(s){ return s.name === 'Arcane Reversal'; })) {
      kit.spells = kit.spells.concat(SPELLS).map(function(s, i){ return { s: s, i: i }; })
        .sort(function(a, b){ return (a.s.levelReq || 1) - (b.s.levelReq || 1) || a.i - b.i; }).map(function(x){ return x.s; });
    }
  } catch (e) { if (window.console) console.warn('renn abilities: spellbook', e); }

  // ---- battle state ----
  function fresh(){ return { breeze: 0, distort: 0, unbound: 0, reversal: 0, veil: 0 }; }
  function st(){ return game.rennArts || (game.rennArts = fresh()); }
  function foes(){
    const g = game.combatGroup, out = [];
    if (g && g.units && g.units.length > 1 && !g.done) g.units.forEach(function(u, i){ if (u.alive) out.push({ u: u, i: i, cur: i === g.cur }); });
    else out.push({ u: null, i: 0, cur: true });
    return out;
  }
  function enemyOf(f){ return f.cur ? game.combatEnemy : f.u.enemy; }
  function hurt(f, n){
    if (f.cur) { game.combatEnemyHp = Math.max(0, game.combatEnemyHp - n); return; }
    f.u.hp = Math.max(1, f.u.hp - n);
  }
  function eachEnemyObj(fn){
    if (game.combatEnemy) fn(game.combatEnemy);
    const g = game.combatGroup;
    if (g && g.units) g.units.forEach(function(u){ if (u && u.enemy) fn(u.enemy); });
  }
  function blow(e){ return Math.max(1, Math.round((e.dmg || 1) + Math.floor(Math.random() * 10))); }

  const oldStart = window.startCombat;
  if (typeof oldStart === 'function') window.startCombat = function(){
    game.rennArts = fresh();
    return oldStart.apply(this, arguments);
  };

  // ---- casting ----
  function cast(actor, spell){
    const mp = game.partyMp[actor.id] || 0;
    if (mp < spell.mp) { say('Not enough MP!'); return; }
    game.partyMp[actor.id] = mp - spell.mp;
    const s = st(), who = name(actor.name), head = who + ' casts ' + spell.icon + ' ' + spell.name + '! ';
    if (spell.effect === 'renn_breeze') {
      s.breeze = 2;
      log(head + 'The next blows will be turned toward another opponent.');
    } else if (spell.effect === 'renn_distort') {
      s.distort = 4;
      log(head + 'The enemy\'s magic comes out as harmless sparks, and its blows land softer.');
    } else if (spell.effect === 'renn_unbound') {
      let freed = (typeof window.pirateHexLift === 'function' && window.pirateHexLift()) ? 1 : 0;
      eachEnemyObj(function(e){ if (e.chilled) { freed += Object.keys(e.chilled).length; e.chilled = {}; } });
      s.unbound = 4;
      log(head + (freed ? 'The chill lifts: the crew is free to act.' : 'Nothing binds the crew right now, and nothing will for a while.'));
    } else if (spell.effect === 'renn_reversal') {
      s.reversal = 2;
      log(head + 'Hostile magic will be turned back on whoever throws it.');
    } else if (spell.effect === 'renn_veil') {
      s.veil = 4;
      log(head + 'The Crimson Tide slips into the veil.');
    }
    game.spellMenuOpen = false; game.skillMenuOpen = false;
    endTurn();
  }
  const oldCast = window.castSpell;
  if (typeof oldCast === 'function') window.castSpell = function(index){
    try {
      if (game.inCombat && !game.combatResolved && game.combatEnemyHp > 0) {
        const alive = getCrimsonCombatParty().filter(function(m){ return partyHpOf(m) > 0; });
        const actor = alive[game.combatTurn];
        if (actor && actor.id === 'renn') {
          const spell = kitSpellList(kitFor('renn')).filter(function(s){ return (s.levelReq || 1) <= level(); })[index];
          if (spell && /^renn_/.test(spell.effect || '')) return cast(actor, spell);
        }
      }
    } catch (e) { if (window.console) console.warn('renn cast failed', e); }
    return oldCast.apply(this, arguments);
  };

  // ---- what the enemy's turn does while the arts are up ----
  const oldCounter = window.enemyCounterAttack;
  if (typeof oldCounter === 'function') window.enemyCounterAttack = function(){
    const s = game.rennArts, self = this, args = arguments;
    if (!s || !game.inCombat || game.combatResolved || !(s.breeze > 0 || s.distort > 0 || s.unbound > 0 || s.reversal > 0 || s.veil > 0)) return oldCounter.apply(self, args);
    const had = { breeze: s.breeze > 0, distort: s.distort > 0, unbound: s.unbound > 0, reversal: s.reversal > 0, veil: s.veil > 0 };
    ['breeze', 'distort', 'unbound', 'reversal', 'veil'].forEach(function(k){ if (s[k] > 0) s[k]--; });
    const list = foes();
    try {
      if (had.reversal) {
        list.forEach(function(f){
          const e = enemyOf(f), n = blow(e);
          hurt(f, n);
          log('🔁 <b>Arcane Reversal.</b> ' + name(e.name) + '\'s own magic turns on it for <span class="damage">' + n + '</span> damage. The crew is untouched.');
        });
        return;
      }
      if (had.breeze) {
        if (list.length > 1) {
          list.forEach(function(f){
            const others = list.filter(function(o){ return o !== f; }), t = others[Math.floor(Math.random() * others.length)], e = enemyOf(f), n = blow(e);
            hurt(t, n);
            log('🍃 <b>Trickster\'s Breeze.</b> ' + name(e.name) + '\'s blow swerves into ' + name(enemyOf(t).name) + ' for <span class="damage">' + n + '</span> damage.');
          });
        } else {
          log('🍃 <b>Trickster\'s Breeze.</b> The wind throws ' + name(game.combatEnemy.name) + '\'s blow wide. Nothing lands.');
        }
        return;
      }
      if (had.veil) {
        const sea = game.combatEnemy && game.combatEnemy.kind === 'sea';
        if (Math.random() < (sea ? VEIL_CHANCE_SEA : VEIL_CHANCE)) {
          log('🌫️ <b>Veil of the Tide.</b> The Crimson Tide is a shape in the mist: ' + name(game.combatEnemy.name) + ' loses sight of the ship. The attack finds only mist.');
          return;
        }
      }
      // softer hits and fizzling effects (Spell Distortion): lowered for the length of this attack, then put back
      const saved = [];
      if (had.distort) {
        eachEnemyObj(function(e){ saved.push({ e: e, dmg: e.dmg, rule: e.rule, twist: e.twist }); e.dmg = Math.max(1, Math.round(e.dmg * SOFTEN)); e.rule = null; e.twist = null; });
        log('🌀 <b>Spell Distortion.</b> The enemy\'s magic fizzles into sparks, and its blows land softer.');
      }
      try { return oldCounter.apply(self, args); }
      finally {
        saved.forEach(function(x){ x.e.dmg = x.dmg; x.e.rule = x.rule; x.e.twist = x.twist; });
        if (had.unbound) eachEnemyObj(function(e){ if (e.chilled && Object.keys(e.chilled).length) { e.chilled = {}; log('🔓 Renn\'s Unbound turns the chill aside.'); } });
      }
    } catch (er) {
      if (window.console) console.warn('renn arts failed', er);
    }
  };

  // ---- a note under the enemy panel while the arts are up ----
  const oldRender = window.renderCombat;
  if (typeof oldRender === 'function') window.renderCombat = function(){
    const r = oldRender.apply(this, arguments);
    try {
      const s = game.rennArts, el = document.getElementById('enemyBuffs');
      if (s && el && game.inCombat) {
        const bits = [];
        if (s.reversal > 0) bits.push('🔁 Reversal ' + s.reversal);
        if (s.breeze > 0) bits.push('🍃 Breeze ' + s.breeze);
        if (s.distort > 0) bits.push('🌀 Distortion ' + s.distort);
        if (s.unbound > 0) bits.push('🔓 Unbound ' + s.unbound);
        if (s.veil > 0) bits.push('🌫️ Veil ' + s.veil);
        const old = el.querySelector('.ct-renn'); if (old) old.remove();
        if (bits.length) { const sp = document.createElement('span'); sp.className = 'ct-renn'; sp.style.cssText = 'display:inline-block;margin:2px 6px;color:#9ad1ff;'; sp.textContent = bits.join(' · '); el.appendChild(sp); }
      }
    } catch (e) {}
    return r;
  };

  // ---- at sea: set from the Sail screen, used by the next voyage ----
  function crew(){ try { return getActiveParty().some(function(m){ return m.id === 'renn'; }); } catch (e) { return false; } }
  function armed(){ return game.rennSail || (game.rennSail = { wind: false, veil: false }); }
  window.rennSailArm = function(kind){
    const def = SEA[kind], a = armed();
    if (!def || !crew()) return;
    if (level() < def.lv) { say('Renn has not learned this yet (level ' + def.lv + ').'); return; }
    if (a[kind]) { say('Already set for the next voyage.'); return; }
    const mp = (game.partyMp && game.partyMp.renn) || 0;
    if (mp < def.mp) { say('Renn needs ' + def.mp + ' MP.'); return; }
    game.partyMp.renn = mp - def.mp; a[kind] = true;
    say(kind === 'wind' ? '🌬️ Renn turns the wind. The next passage will be a day shorter (two days or more).' : '🌫️ Renn draws the veil. No hostile ship or monster will find you on the next voyage.', 3200);
    try { if (typeof renderNavigation === 'function') renderNavigation(); if (typeof updateUI === 'function') updateUI(); } catch (e) {}
  };
  const oldNav = window.renderNavigation;
  if (typeof oldNav === 'function') window.renderNavigation = function(){
    const r = oldNav.apply(this, arguments);
    try {
      const host = document.getElementById('voyageConditions');
      if (host) {
        const prev = document.getElementById('ctRennSail'); if (prev) prev.remove();
        if (crew() && level() >= SEA.wind.lv) {
          const a = armed(), mp = (game.partyMp && game.partyMp.renn) || 0, box = document.createElement('div');
          box.id = 'ctRennSail'; box.style.cssText = 'margin-top:8px;padding:8px;border:1px solid rgba(154,209,255,.35);border-radius:8px;';
          function btn(kind, label){
            const d = SEA[kind], locked = level() < d.lv, on = a[kind], dis = locked || on || mp < d.mp;
            return '<button class="btn btn-small" ' + (dis ? 'disabled ' : '') + 'onclick="rennSailArm(\'' + kind + '\')">' + label + (on ? ' ✔ set' : locked ? ' (lv ' + d.lv + ')' : ' · ' + d.mp + ' MP') + '</button> ';
          }
          box.innerHTML = '<b>🔮 Renn</b> <span style="opacity:.8">(' + mp + ' MP)</span><br>' + btn('wind', '🌬️ Turn the Wind: next passage a day shorter') + btn('veil', '🌫️ Veil of the Tide: no hostile encounters');
          host.appendChild(box);
        }
      }
    } catch (e) {}
    return r;
  };
  const oldVoyage = window.doVoyage;
  if (typeof oldVoyage === 'function') window.doVoyage = function(){
    const a = Array.prototype.slice.call(arguments), rs = game.rennSail;
    try {
      if (rs && typeof a[1] === 'number') {
        if (rs.wind && a[1] > 1) { a[1] -= 1; rs.wind = false; if (typeof logEvent === 'function') logEvent('🌬️ Renn turns the wind: the passage is a day shorter.', 'good'); }
        if (rs.veil) { rs.veil = false; game.rennVeilUntilDay = (game.day || 0) + a[1]; if (typeof logEvent === 'function') logEvent('🌫️ Renn draws the veil over the Crimson Tide.', 'good'); }
      }
    } catch (e) {}
    return oldVoyage.apply(this, a);
  };
  const oldMods = window.seaVoyageMods;
  if (typeof oldMods === 'function') window.seaVoyageMods = function(){
    const m = oldMods.apply(this, arguments);
    try { if (m && game.rennVeilUntilDay != null && (game.day || 0) <= game.rennVeilUntilDay) return Object.assign({}, m, { hostile: 0 }); } catch (e) {}
    return m;
  };
})();
