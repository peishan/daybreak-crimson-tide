(function(){
  // -------------------------------------------------------------------
  // GUILD MUSTER -- a boss the whole guild fights, not just your crew (a Fair Tide hub tab, sequel only; sits under Group Content).
  //
  // Your fielded crew fights as usual. Every other guild member (the Hall's members, residents and roster, and every crew member you have left on
  // the bench) fights alongside, striking the boss automatically at the start of each of its turns:
  //
  //   Strike   each fighter adds a share of the boss's health to the round's strike: damage dealers 0.5%, tanks 0.35%, healers 0.25%, to a cap of 22%.
  //   Gear     THE ADVANTAGE: a benched crew member who is geared fights up to three times as hard (x1 bare, x2 at typical gear, x3 at double). Their gear
  //            counts through the ordinary Equipment screen, runes and affixes included. So outfitting the crew you do not sail with pays off here.
  //   Support  tanks and healers among the guild soak and mend: every living crew member recovers a little each round (tanks 0.6%, healers 1.2%, cap 8%).
  //
  // One boss a week (four in rotation), one reward a day (the first win): two runes, gold, Hall funds and Renown. Fight it as often as you like.
  // State: game.guildMuster = { won: 'YYYY-M-D', wins: n }. Tune: BOSSES, WEIGHT, CAP, GEAR_X, HEAL.
  // -------------------------------------------------------------------
  const G = window.guildChat;
  if (!G) return;
  const WEIGHT = { dps: 0.005, tank: 0.0035, healer: 0.0025 }, CAP = 0.22, GEAR_X = 2, GEAR_RATIO_MAX = 1.5;
  const HEAL = { tank: 0.006, healer: 0.012, cap: 0.08 };
  const HP_PER_L = 2000, DMG_PER_L = 0.4;   // boss health = HP_PER_L x level, boss damage = DMG_PER_L x level (before the difficulty setting)
  const TANKS = ['joel', 'ser_aldric', 'ate_joy', 'zaki', 'jade', 'devon', 'sairen'];
  const HEALERS = ['eliz', 'sister_wren', 'sky', 'dr_aa', 'maera', 'jenika', 'jovie'];
  const DPS = ['sally', 'levi', 'renn', 'mimi', 'erynn', 'mezstorm', 'senedra', 'aisyah', 'kw_liang', 'iris', 'brada_shah', 'caelan', 'adrian', 'fen', 'aster', 'eve', 'hugh', 'sera', 'helmsman', 'vaeren', 'joelle'];
  const NOT_MUSTER = ['san', 'soel', 'nala'], MIN_FIGHTERS = 8;

  const BOSSES = [
    { key: 'colossus', name: 'The Drowned Colossus', icon: '🗿', hp: 2000000, dmg: 200, xp: 5200, gold: 2600,
      desc: 'A drowned statue as tall as the harbor wall, rising out of the silt with the tide on its shoulders.',
      phases: [ { at: 0.67, text: '🗿 The Colossus stands. The harbor shakes, and the first stage mends.', heal: 0.03, dmgMult: 1.12 },
                { at: 0.34, text: '🗿 The Colossus cracks, and the water pours through it. It mends every round.', dmgMult: 1.2, twist: 'mender', twistText: 'The Colossus mends every round' } ] },
    { key: 'many_armed', name: 'The Many-Armed Tide', icon: '🐙', hp: 2000000, dmg: 200, xp: 5200, gold: 2600,
      desc: 'A tide with arms. Every wave that reaches the quay is a hand that has not yet let go of something.',
      phases: [ { at: 0.67, text: '🐙 More arms break the surface. The first stage mends.', heal: 0.03, dmgMult: 1.12 },
                { at: 0.34, text: '🐙 The whole sea reaches for the quay, and every blow comes faster.', dmgMult: 1.18, twist: 'frenzy', twistText: 'The last stage: its blows grow harder every round' } ] },
    { key: 'rime_throne', name: 'The Rime Throne', icon: '🪑', hp: 2000000, dmg: 200, xp: 5200, gold: 2600,
      desc: 'A throne of black ice that has been waiting for a ruler who will not come, and has decided to rule without one.',
      phases: [ { at: 0.67, text: '🪑 Frost runs up the quay. The first stage mends.', heal: 0.03, dmgMult: 1.14 },
                { at: 0.34, text: '🪑 The Throne rises on its own, and it does not stop.', dmgMult: 1.2, twist: 'mender', twistText: 'The Throne mends every round' } ] },
    { key: 'wreck_admiral', name: 'The Wreck-Admiral', icon: '⚓', hp: 2000000, dmg: 200, xp: 5200, gold: 2600,
      desc: 'The commander of every ship the Court ever lost, still giving orders to a fleet that is no longer there.',
      phases: [ { at: 0.67, text: '⚓ The Admiral raises a signal. The first stage mends.', heal: 0.03, dmgMult: 1.12 },
                { at: 0.34, text: '⚓ The lost fleet answers, and every blow comes on the order.', dmgMult: 1.18, twist: 'frenzy', twistText: 'The last stage: its blows grow harder every round' } ] }
  ];
  window.GUILD_MUSTER_BOSSES = BOSSES;

  function lvl(){ try { return Math.max(1, level()); } catch (e) { return 1; } }
  function sequel(){ return !!(game && game.arc42Complete); }
  function esc2(s){ return typeof esc === 'function' ? esc(s) : String(s); }
  function dayKey(){ const d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); }
  function st(){ game.guildMuster = game.guildMuster || { won: null, wins: 0 }; return game.guildMuster; }
  function weekBoss(){ const k = String(G.weekKey()); let n = 0; for (let i = 0; i < k.length; i++) n = (n * 31 + k.charCodeAt(i)) | 0; return Math.abs(n) % BOSSES.length; }
  function roleOf(id){
    if (TANKS.indexOf(id) >= 0) return 'tank'; if (HEALERS.indexOf(id) >= 0) return 'healer'; if (DPS.indexOf(id) >= 0) return 'dps';
    let n = 0; for (let i = 0; i < id.length; i++) n = (n * 31 + id.charCodeAt(i)) | 0;
    const h = Math.abs(n) % 6; return h === 0 ? 'tank' : h === 1 ? 'healer' : 'dps';
  }
  function crewIds(){
    const s = new Set(NOT_MUSTER);
    try { (typeof getCrimsonCombatParty === 'function' && game.inCombat ? getCrimsonCombatParty() : []).forEach(function(m){ s.add(m.id); }); } catch (e) {}
    try { (typeof window.getFieldedIds === 'function' ? window.getFieldedIds() : []).forEach(function(id){ s.add(id); }); } catch (e) {}
    return s;
  }
  function partyEntry(id){ try { return ALL_PARTY.find(function(m){ return m.id === id; }) || null; } catch (e) { return null; } }
  // everyone in the guild who is not in the fighting crew
  function roster(){
    const crew = crewIds(), out = [];
    G.members().forEach(function(m){
      const id = G.key(m); if (!id || crew.has(id)) return;
      const p = partyEntry(id);
      out.push({ id: id, name: m.name, icon: m.icon || '👤', role: roleOf(id), party: !!p });
    });
    // a small guild still answers the call: volunteers fill it out to at least eight (tests/balance-sim.js sets window.__simMuster for a fixed crowd)
    for (let i = out.length; i < Math.max(MIN_FIGHTERS, window.__simMuster || 0); i++) out.push({ id: 'vol' + i, name: 'Volunteer ' + (i + 1), icon: '🧑', role: i % 6 === 0 ? 'tank' : i % 6 === 1 ? 'healer' : 'dps', party: false });
    return out;
  }
  // 0 for a bare member, up to GEAR_RATIO_MAX for double typical gear
  function gearRatio(m){
    if (!m.party) return 0;
    try { const b = gearBonuses(m.id); return Math.max(0, Math.min(GEAR_RATIO_MAX, (b.atk + b.magic) / Math.max(1, 0.5 * lvl()))); } catch (e) { return 0; }
  }
  function weightOf(m){ return WEIGHT[m.role] * (1 + GEAR_X * gearRatio(m)); }
  function summary(){
    const r = roster(); let pct = 0, tanks = 0, healers = 0, benched = 0, geared = 0;
    r.forEach(function(m){ pct += weightOf(m); if (m.role === 'tank') tanks++; if (m.role === 'healer') healers++; if (m.party) { benched++; if (gearRatio(m) >= 0.5) geared++; } });
    return { roster: r, pct: Math.min(CAP, pct), tanks: tanks, healers: healers, benched: benched, geared: geared, heal: Math.min(HEAL.cap, tanks * HEAL.tank + healers * HEAL.healer) };
  }
  window.ctMusterSummary = summary;
  window.ctMusterRoster = roster; window.ctMusterGearRatio = gearRatio;   // the guild deputy (scripts/guild-deputy.js) picks from these

  function enemyFor(idx){
    const def = BOSSES[idx];
    const e = scaleCrimsonEnemy(def, 'guardian', 465);
    // the boss grows with the captain: its health and bite are set from the level, not fixed (a fixed number is trivial a few levels on)
    e.musterScale = true;   // sized when the fight starts (startCombat below), from the level then
    e.rule = 'vault'; e.muster = true; e.twistText = 'The whole guild fights. Benched crew with gear strike harder.';
    e.phases = JSON.parse(JSON.stringify(def.phases)); e.phaseIdx = 0; e.phaseMult = 1; e.baseDmg = e.dmg;
    return e;
  }
  window.musterSimBosses = function(){ return BOSSES.map(function(b, i){ try { return { kind: 'group', key: 'muster:' + i, label: '🏰 Guild Muster · ' + b.name, arc: 30, enemies: [enemyFor(i)] }; } catch (e) { return null; } }).filter(Boolean).slice(0, 1); };

  const prevStart = window.startCombat;
  window.startCombat = function(enc){
    try {
      const e = enc && enc.enemy;
      if (e && e.musterScale && !e._musterSized) {
        const L = lvl(); e.hp = Math.round(HP_PER_L * L); if (e.maxHp) e.maxHp = e.hp; e.dmg = Math.round(DMG_PER_L * L); e.baseDmg = e.dmg; e._musterSized = true;
      }
    } catch (er) {}
    return prevStart.apply(this, arguments);
  };

  // ---- the fight: the guild strikes at the start of each of the boss's turns ----
  function log(t){ try { if (typeof logCombat === 'function') logCombat(t); } catch (e) {} }
  function phases(e){
    if (!e.phases) return;
    let i = e.phaseIdx || 0;
    while (i < e.phases.length && game.combatEnemyHp > 0 && game.combatEnemyHp <= e.phases[i].at * e.hp) {
      const p = e.phases[i]; i++;
      log('<b>' + p.text + '</b>');
      if (p.heal) game.combatEnemyHp = Math.min(e.hp, game.combatEnemyHp + Math.round(e.hp * p.heal));
      if (p.dmgMult) e.phaseMult = (e.phaseMult || 1) * p.dmgMult;
      if (p.twist) { e.twist = p.twist; e.twistText = p.twistText || e.twistText; e.baseDmg = e.baseDmg || e.dmg; }
      e.phaseIdx = i;
    }
  }
  function strike(e){
    const s = summary(); if (!s.roster.length) return;
    const hit = Math.max(1, Math.round(e.hp * s.pct * (0.9 + 0.2 * Math.random())));
    game.combatEnemyHp = Math.max(0, game.combatEnemyHp - hit);
    log('🏰 <b>The Guild Muster</b> (' + s.roster.length + ' fighters' + (s.geared ? ', ' + s.geared + ' geared' : '') + ') strikes ' + e.name + ' for ' + hit.toLocaleString() + '.');
    if (s.heal > 0 && game.combatEnemyHp > 0 && typeof getCrimsonCombatParty === 'function') {
      let n = 0;
      getCrimsonCombatParty().forEach(function(m){
        const cur = game.partyHp[m.id]; if (cur == null || cur <= 0) return;
        const mx = effectiveMaxHp(m), add = Math.round(mx * s.heal); if (add > 0 && cur < mx) { game.partyHp[m.id] = Math.min(mx, cur + add); n++; }
      });
      if (n) log('🛡️ The guild’s tanks and healers cover the crew: +' + Math.round(s.heal * 100) + '% health.');
    }
    phases(e);
  }
  const prevCounter = window.enemyCounterAttack;
  window.enemyCounterAttack = function(){
    const e = game.combatEnemy;
    if (e && e.muster && game.inCombat && !game.combatResolved) {
      try { phases(e); strike(e); } catch (er) { if (window.console) console.warn('muster', er); }
      if (game.combatEnemyHp <= 0) { if (typeof handleVictory === 'function') handleVictory(); return; }
      try { if (typeof renderCombat === 'function') renderCombat(); } catch (er) {}
    }
    return prevCounter.apply(this, arguments);
  };

  // ---- the reward: the first win each day ----
  const prevVictory = window.handleVictory;
  window.handleVictory = function(){
    const live = !!(game.inCombat && !game.combatResolved), e = game.combatEnemy;
    const out = prevVictory.apply(this, arguments);
    try {
      if (live && game.combatResolved && e && e.muster) {
        const g = st(); g.wins = (g.wins || 0) + 1;
        if (g.won !== dayKey()) {
          g.won = dayKey();
          const tier = lvl() >= 150 ? 2 : 1;
          ['ember', 'tide', 'bulwark', 'vital', 'gale', 'spring'].sort(function(){ return Math.random() - 0.5; }).slice(0, 2).forEach(function(t){ if (typeof window.ctGiveRune === 'function') window.ctGiveRune(t + tier, 1); });
          if (typeof window.guildHallAdd === 'function') window.guildHallAdd(900);
          try { if (typeof window.addRenown === 'function') window.addRenown('hall_event'); } catch (er) {}
          G.sys('🏰 The Muster brings down ' + e.name + '. Everyone gets a share.');
          if (typeof toast === 'function') toast('🏰 The guild wins the day: two runes and a share of the spoils.', 4200);
          if (typeof logEvent === 'function') logEvent('🏰 Guild Muster: ' + e.name + ' defeated. +2 runes, +900 Hall funds.', 'gold');
        }
        if (typeof saveGameQuiet === 'function') saveGameQuiet();
      }
    } catch (er) {}
    return out;
  };

  window.ctMusterStart = function(){
    if (!sequel()) return;
    if (game.inCombat) { toast('Finish the current fight first.'); return; }
    const idx = weekBoss(), s = summary();
    if (typeof G.sys === 'function') G.sys('🏰 The Muster is called: ' + s.roster.length + ' answer. Target: ' + BOSSES[idx].name + '.');
    startCombat({ kind: 'crimson_horizon', key: 'gm:muster:' + idx, enemy: enemyFor(idx) });
    log('🏰 The guild answers the call: ' + s.roster.length + ' fighters stand with your crew. Benched crew with gear strike hardest.');
    try { if (typeof renderCombat === 'function') renderCombat(); } catch (er) {}
  };

  // ---- the card, under Group Content ----
  function cardHtml(){
    const s = summary(), b = BOSSES[weekBoss()], g = st(), done = g.won === dayKey();
    let h = '<div class="panel-title" style="font-size:1rem;margin-top:14px;">🏰 Guild Muster</div><article class="quest-item" id="ctMusterCard">';
    h += '<strong>' + b.icon + ' ' + esc2(b.name) + '</strong> <span class="story-chip">this week</span><br><span style="font-size:.8rem;opacity:.85;">' + esc2(b.desc) + '</span><br>';
    h += '<span style="font-size:.82rem;opacity:.9;">Everyone fights, not just your crew. The guild strikes at the start of each of its turns: <strong>' + s.roster.length + '</strong> fighters, about <strong>' + (Math.round(s.pct * 1000) / 10) + '%</strong> of its health a round, and the tanks and healers mend your crew (+' + Math.round(s.heal * 100) + '% a round).</span><br>';
    h += '<span style="font-size:.8rem;color:var(--gold);">⚙️ Benched crew: ' + s.geared + ' of ' + s.benched + ' geared. A geared crew member who is not sailing fights up to three times as hard here: outfit them on the Equipment screen.</span><br>';
    h += '<span style="font-size:.76rem;opacity:.75;">' + (done ? '✓ Today’s reward is collected; you can still fight it for the practice.' : 'First win each day: two runes, 900 Hall funds and Renown.') + ' Wins: ' + (g.wins || 0) + '.</span><br>';
    h += '<button class="btn btn-small btn-danger" style="margin-top:6px;" onclick="ctMusterStart()"' + (game.inCombat ? ' disabled' : '') + '>🏰 Call the Muster</button></article>';
    return h;
  }
  const prevHub = window.renderFairTideHub;
  window.renderFairTideHub = function(){
    if (typeof prevHub === 'function') prevHub.apply(this, arguments);
    try {
      if (!sequel() || (game.fairTideActiveTab || 'buildings') !== 'guildgroup') return;
      const el = document.getElementById('ft-tab-guildgroup'); if (!el || el.querySelector('#ctMusterCard')) return;
      el.insertAdjacentHTML('beforeend', cardHtml());
    } catch (e) {}
  };

  // a hint on the Equipment screen
  const prevEquip = window.renderEquipment;
  window.renderEquipment = function(){
    if (typeof prevEquip === 'function') prevEquip.apply(this, arguments);
    try {
      if (!sequel()) return;
      const a = document.getElementById('gearAudit'); if (!a || a.querySelector('.ct-muster-hint')) return;
      a.insertAdjacentHTML('beforeend', '<div class="ct-muster-hint" style="margin-top:4px;font-size:.78rem;opacity:.9;">🏰 Crew you are not sailing with still fight in the Guild Muster, and gear makes them up to three times as strong.</div>');
    } catch (e) {}
  };
})();
