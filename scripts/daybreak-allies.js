(function(){
  // -------------------------------------------------------------------
  // ALLIED PARTIES. A friendly group that stands with your crew for a fight the story names, then goes its own way. Built for the original Daybreak
  // party in "When Daybreak Meets Crimson Tide" (chapters 129 to 140), and written so any later crossover can add its own group the same way.
  //
  //   * It is NARRATIVE and TEMPORARY. Nobody joins the crew, the roster, the Crew screen or the Daybreak party. Allies have no health, gear or level of
  //     their own and cannot be hit. Your own fielded party fights exactly as it always does.
  //   * An ally takes an action of its own at the start of each of the enemy's turns, by its class, and each one is written to the battle log:
  //       striker   (a sorceress, a mage)  strikes for a share of the enemy's health (STRIKE);
  //       rogue     (a blade)              strikes a little less, but quicker (ROGUE);
  //       guard     (a shield)             covers the crew: every living crew member recovers a little (GUARD);
  //       familiar  (a companion)          mends whoever is hurt most (MEND).
  //     Their combined strike is capped at STRIKE_CAP of the enemy's health a round, so allies help a fight and never decide it.
  //   * ABILITIES are what two matched characters do together, and they need BOTH halves: the ally and the crew member it pairs with must be there.
  //     Each is a short effect on a rhythm (Twin Aegis when the crew is hurt, Convergence every third round, Sisterblades every second, Spirit
  //     Resonance every fourth) and United Front, once a fight, when three or more of the others are ready. They are temporary: they exist only while
  //     the group fights beside you, and nothing about them is carried into your own party's skills.
  //   * WHERE is a table (ENCOUNTERS): a raid or boss id, the group and which of its members are present, and a `when` that says whether they are there
  //     (the story fight, and an optional test of the route until the parting). Nothing promises they are anywhere else: a later repeat is your crew alone.
  //   * Failing keeps the story where it was (the journal only moves on a win), so a retry is the same fight with the same allies.
  //
  // To add another group: ctAllies.register({id, name, icon, desc, members:{id:{name, icon, role, with, text}}, abilities:[...]}) and
  // ctAllies.bind(raidId, {group, members:[ids], when: function(){...}}). State: game.daybreakAllies = {uses:{ability:n}, fights:{raidId:n}}.
  // Tune: STRIKE, ROGUE, GUARD, MEND, STRIKE_CAP and each group's abilities.
  // -------------------------------------------------------------------
  const STRIKE = 0.015, ROGUE = 0.012, GUARD = 0.015, MEND = 0.03, STRIKE_CAP = 0.10;
  const chapterRead = function(n){ try { return !!(window.daybreakChapterRead && window.daybreakChapterRead(n)); } catch (e) { return false; } };
  const esc = function(s){ return String(s == null ? '' : s).replace(/[&<>"]/g, function(c){ return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  const log = function(t){ try { if (typeof logCombat === 'function') logCombat(t); } catch (e) {} };
  const GROUPS = {}, ENCOUNTERS = {};

  // ---- the original Daybreak party ----
  // role: striker | rogue | guard | familiar. `with` is the crew member an ability pairs the ally with.
  GROUPS.lod_original = {
    id: 'lod_original', name: 'The original Daybreak party', icon: '🌅',
    desc: 'San, Joel, Aisyah and Soel of the original Legends of Daybreak, met at the woodland crossing. Another San and another Joel, from a Brunei that was not ours, and the same road.',
    members: {
      lod_san:    { name: 'San (original)',    icon: '🔮', role: 'striker',  with: 'san',    text: 'A sorceress in midnight-blue robes. She holds a fight’s attention with bursts of magic from the bank.' },
      lod_joel:   { name: 'Joel (original)',   icon: '🛡️', role: 'guard',    with: 'joel',   text: 'A paladin in dark plate and his own heraldic shield. He braces on the higher side and keeps the way clear.' },
      lod_aisyah: { name: 'Aisyah (original)', icon: '🗡️', role: 'rogue',    with: 'aisyah', text: 'Short dark hair and two daggers. She checks the exits before she sits down.' },
      lod_iris:   { name: 'Iris (original)',    icon: '🏹', role: 'rogue',    with: 'iris',   text: 'A Kindled scout of the far frontier. She calls out where the disturbance is moving, and takes the nearest approach beside the two parties rather than in front of them.' },
      lod_ash:    { name: 'Ash (original)',    icon: '🦊', role: 'familiar', with: 'ash',    text: 'Her fox. He steadies the original defenders’ footing, and mends whoever is hurt most.' },
      lod_liang:  { name: 'Liang (original)',  icon: '🐇', role: 'rogue',    with: 'kw_liang', text: 'KW Liang of the Daybreak party, with his rabbits. Quick, and learning to wait to be called into the opening.' },
      lod_soel:   { name: 'Soel (original)',   icon: '🐈', role: 'familiar', with: 'soel',   text: 'Grey and white, amber-eyed, no stripes. He stops exactly when yours does.' }
    },
    abilities: [
      { id: 'twin_aegis', name: 'Twin Aegis', icon: '🛡️', needs: 'lod_joel', text: 'Both Joels raise their shields together when someone in the crew is below half health: the next blow is cut by 35% and the crew recovers 5%. Every third round at most.' },
      { id: 'convergence', name: 'Convergence', icon: '🔮', needs: 'lod_san', text: 'Both Sans send their spells at the same target every third round, for 4% of its health.' },
      { id: 'sisterblades', name: 'Sisterblades', icon: '🗡️', needs: 'lod_aisyah', text: 'The two Aisyahs strike together every second round: two blows of 2.5%.' },
      { id: 'spirit_resonance', name: 'Spirit Resonance', icon: '🐾', needs: 'lod_soel', text: 'The two Soels answer one another every fourth round, and the whole crew recovers 5%.' },
      { id: 'united_front', name: 'United Front', icon: '🌅', united: 3, text: 'Once a fight, from the fourth round, when three of the others are ready: a combined blow of 6%, a 25% shield for one blow and 6% back for the crew.' }
    ]
  };

  // ---- where they fight (story-named fights only) ----
  const storyFight = function(lair){ try { const st = window.daybreakStoryState && window.daybreakStoryState(); return !!(st && st.fightOpen === lair); } catch (e) { return false; } };
  ENCOUNTERS.db_boss_the_woodland_crossing = { group: 'lod_original', members: ['lod_san', 'lod_joel'], when: function(){ return storyFight('db_the_woodland_crossing'); } };
  // The second expedition (chapters 163, 164, 167, 168): the whole Daybreak party (San, Joel, Aisyah and Soel) stands with the crew, for the chapter's own fight only. They are there only
  // while that chapter's fight is running (the chapter id is set when it starts and cleared on a win, a loss or an exit), so a retry has the same allies and a
  // later visit does not. The twins are never in these fights.
  const chapterFight = function(n, lair){ return function(){ try { return window.__dbStoryChapter === n && !chapterRead(n) && (!lair || storyFight(lair)); } catch (e) { return false; } }; };
  ENCOUNTERS.db_boss_the_retainer_s_hollow = { group: 'lod_original', members: ['lod_san', 'lod_joel', 'lod_aisyah', 'lod_soel'], when: chapterFight(163, 'db_the_retainer_s_hollow') };
  ENCOUNTERS.db_boss_the_treeline_detail = { group: 'lod_original', members: ['lod_joel', 'lod_san', 'lod_aisyah', 'lod_soel'], when: chapterFight(164, 'db_the_treeline_detail') };
  ENCOUNTERS.db_hunt_skarrowyn = { group: 'lod_original', members: ['lod_san', 'lod_joel', 'lod_aisyah', 'lod_soel'], when: chapterFight(167) };
  ENCOUNTERS.db_hunt_nyxathorne = { group: 'lod_original', members: ['lod_san', 'lod_joel', 'lod_aisyah', 'lod_soel'], when: chapterFight(168) };
  // Part II (172, 173, 176, 189): the Daybreak party again, with Iris and Ash for 176 and Liang and his rabbits for 189 (he joins the party in 182).
  const four = ['lod_san', 'lod_joel', 'lod_aisyah', 'lod_soel'];
  ENCOUNTERS.db_boss_the_thinning = { group: 'lod_original', members: four, when: chapterFight(172, 'db_the_thinning') };
  ENCOUNTERS.db_boss_the_held_line = { group: 'lod_original', members: four, when: chapterFight(173, 'db_the_held_line') };
  ENCOUNTERS.db_boss_the_farthest_kindling = { group: 'lod_original', members: four.concat(['lod_iris', 'lod_ash']), when: chapterFight(176, 'db_the_farthest_kindling') };
  ENCOUNTERS.db_boss_the_system_that_won_t_stop = { group: 'lod_original', members: four.concat(['lod_liang']), when: function(){ return chapterRead(182) && chapterFight(189, 'db_the_system_that_won_t_stop')(); } };
  // Parts III and IV (196, 198, 204, 209): the Daybreak party again, with Liang for 196 (he joined in 182)
  ENCOUNTERS.db_boss_what_it_was_becoming = { group: 'lod_original', members: four.concat(['lod_liang']), when: function(){ return chapterRead(182) && chapterFight(196, 'db_what_it_was_becoming')(); } };
  ENCOUNTERS.db_boss_what_the_architect_was_actually_drawing = { group: 'lod_original', members: four, when: chapterFight(198, 'db_what_the_architect_was_actually_drawing') };
  ENCOUNTERS.db_boss_the_last_page_of_the_index = { group: 'lod_original', members: four, when: chapterFight(204, 'db_the_last_page_of_the_index') };
  ENCOUNTERS.db_boss_proof_it_can_be_done_gently = { group: 'lod_original', members: four, when: chapterFight(209, 'db_proof_it_can_be_done_gently') };
  // Part VIII (303): Daybreak San directs her companions at sea, with Joel and Aisyah. Soel and the children are not aboard, and the Wraithtide's own crew is shown in the scene only.
  // Part IX (328): Daybreak San, Joel and Aisyah again, at the mirror Malacca waterfront. Kade's crew keeps the mooring in order from the Wraithtide, in the scene only.
  ENCOUNTERS.db_boss_the_mooring_point = { group: 'lod_original', members: ['lod_san', 'lod_joel', 'lod_aisyah'], when: chapterFight(328, 'db_the_mooring_point') };
  ENCOUNTERS.db_boss_the_open_water = { group: 'lod_original', members: ['lod_san', 'lod_joel', 'lod_aisyah'], when: chapterFight(303, 'db_the_open_water') };
  ENCOUNTERS.db_opt_blank_stretch = { group: 'lod_original', members: ['lod_san', 'lod_joel', 'lod_aisyah', 'lod_soel'], when: function(){ return chapterRead(139) && !chapterRead(140); } };

  function state(){ return game.daybreakAllies = game.daybreakAllies || { uses: {}, fights: {} }; }
  function active(raidId){
    try {
      const enc = ENCOUNTERS[raidId]; if (!enc || !GROUPS[enc.group]) return null;
      if (typeof enc.when === 'function' && !enc.when()) return null;
      return enc;
    } catch (e) { return null; }
  }
  function currentEnc(){ try { return game.raid && game.raid.active ? active(game.raid.raidId) : null; } catch (e) { return null; } }

  // the allies who are actually there: listed for the fight, and (for abilities) with their crew counterpart in the party
  function present(enc){
    const g = GROUPS[enc.group], crew = {};
    try { getCrimsonCombatParty().forEach(function(m){ crew[m.id] = true; }); } catch (e) {}
    return enc.members.filter(function(id){ return g.members[id]; }).map(function(id){ const m = g.members[id]; return { id: id, def: m, paired: !!crew[m.with] }; });
  }
  function crewAlive(){
    try { return getCrimsonCombatParty().filter(function(m){ return (game.partyHp[m.id] != null ? game.partyHp[m.id] : m.hp) > 0; }); } catch (e) { return []; }
  }
  function heal(frac){
    let n = 0;
    crewAlive().forEach(function(m){
      const cur = game.partyHp[m.id]; if (cur == null) return;
      const mx = effectiveMaxHp(m), add = Math.round(mx * frac); if (add > 0 && cur < mx) { game.partyHp[m.id] = Math.min(mx, cur + add); n++; }
    });
    return n;
  }
  function hurt(){
    return crewAlive().some(function(m){ const cur = game.partyHp[m.id]; return cur != null && cur < 0.5 * effectiveMaxHp(m); });
  }
  function use(id){ const s = state(); s.uses[id] = (s.uses[id] || 0) + 1; }
  // one round of allied action, at the start of the enemy's turn
  function act(enc){
    const e = game.combatEnemy, g = GROUPS[enc.group];
    let a = game.ctAlly; const sid = game.combatSessionId || 0;
    if (!a || a.sid !== sid) a = game.ctAlly = { sid: sid, round: 0, cd: {}, used: {}, intro: false };
    a.round++;
    const who = present(enc);
    if (!who.length) return;
    const maxHp = e.hp || game.combatEnemyHp || 1;
    let pct = 0;   // share of the enemy's health struck this round
    const acted = [];   // allies whose strike or guard really resolved this round (reported to the painted stage at the end, cosmetic only)
    if (!a.intro) { a.intro = true; log('🤝 <b>' + esc(g.name) + '</b> stand with the crew for this fight: ' + who.map(function(w){ return esc(w.def.name); }).join(', ') + '.'); }
    who.forEach(function(w){
      const r = w.def.role;
      if (r === 'striker') { pct += STRIKE; acted.push(w.id); log(w.def.icon + ' ' + esc(w.def.name) + ' holds its attention with a burst of magic.'); }
      else if (r === 'rogue') { pct += ROGUE; log(w.def.icon + ' ' + esc(w.def.name) + ' slips in and cuts it.'); }
      else if (r === 'guard') { const n = heal(GUARD); acted.push(w.id); if (n) log(w.def.icon + ' ' + esc(w.def.name) + ' braces behind his shield and covers the crew: +' + Math.round(GUARD * 1000) / 10 + '% health.'); else log(w.def.icon + ' ' + esc(w.def.name) + ' braces behind his shield and keeps the way clear.'); }
      else if (r === 'familiar') {
        let low = null, lowPct = 2; crewAlive().forEach(function(m){ const cur = game.partyHp[m.id], mx = effectiveMaxHp(m); if (cur != null && cur / mx < lowPct) { lowPct = cur / mx; low = m; } });
        if (low && lowPct < 1) { const mx = effectiveMaxHp(low); game.partyHp[low.id] = Math.min(mx, game.partyHp[low.id] + Math.round(mx * MEND)); log(w.def.icon + ' ' + esc(w.def.name) + ' goes to ' + esc(low.name || low.id) + ': +' + Math.round(MEND * 1000) / 10 + '% health.'); }
      }
    });
    // abilities: both halves must be there (the ally listed for the fight AND its crew counterpart in the party)
    const ready = [];
    g.abilities.forEach(function(ab){
      if (ab.united) return;
      const w = who.find(function(x){ return x.id === ab.needs; });
      if (w && w.paired) ready.push(ab);
    });
    const has = function(id){ return ready.some(function(ab){ return ab.id === id; }); };
    if (has('twin_aegis') && a.round >= 2 && hurt() && (a.round - (a.cd.twin_aegis || -9)) >= 3) {
      a.cd.twin_aegis = a.round; use('twin_aegis');
      game.shieldTurns = Math.max(game.shieldTurns || 0, 1); game.shieldPct = Math.max(game.shieldPct || 0, 0.35); heal(0.05);
      log('🛡️ <b>Twin Aegis.</b> Both Joels raise their shields together. The next blow is cut by 35% and the crew recovers 5%.');
    }
    if (has('convergence') && a.round % 3 === 0) { use('convergence'); pct += 0.04; log('🔮 <b>Convergence.</b> Both Sans send their spells at the same target.'); }
    if (has('sisterblades') && a.round % 2 === 0) { use('sisterblades'); pct += 0.05; log('🗡️ <b>Sisterblades.</b> The two Aisyahs strike together, twice.'); }
    if (has('spirit_resonance') && a.round % 4 === 0) { use('spirit_resonance'); heal(0.05); log('🐾 <b>Spirit Resonance.</b> The two Soels answer one another, and the whole crew recovers 5%.'); }
    const unite = g.abilities.find(function(ab){ return ab.united; });
    if (unite && ready.length >= unite.united && a.round >= 4 && !a.used.united_front) {
      a.used.united_front = true; use('united_front'); pct += 0.06; heal(0.06);
      game.shieldTurns = Math.max(game.shieldTurns || 0, 1); game.shieldPct = Math.max(game.shieldPct || 0, 0.25);
      log('🌅 <b>United Front.</b> Both parties move as one: a combined blow, a shield for the next blow and the crew recovers 6%.');
    }
    if (pct > 0) {
      pct = Math.min(STRIKE_CAP, pct);
      const hit = Math.max(1, Math.round(maxHp * pct * (0.9 + 0.2 * Math.random())));
      game.combatEnemyHp = Math.max(0, game.combatEnemyHp - hit);
      log('🤝 The allies strike ' + esc(e.name) + ' for <span class="damage">' + hit.toLocaleString() + '</span>.');
    }
    // tell the painted stage (scripts/archive-battle-stage.js), after the real resolution: a pose only, with the ally's id and this fight's session; it changes nothing
    try { if (typeof window.ctAllyCue === 'function') acted.forEach(function (id) { window.ctAllyCue({ allyId: id, sessionId: sid }); }); } catch (er) {}
  }
  const prevCounter = window.enemyCounterAttack;
  if (typeof prevCounter === 'function') window.enemyCounterAttack = function(){
    const enc = (game.inCombat && !game.combatResolved && game.combatEnemy) ? currentEnc() : null;
    if (enc) {
      try { act(enc); } catch (er) { if (window.console) console.warn('allies', er); }
      if (game.combatEnemyHp <= 0) { if (typeof handleVictory === 'function') handleVictory(); return; }
      try { if (typeof renderCombat === 'function') renderCombat(); } catch (er) {}
    }
    return prevCounter.apply(this, arguments);
  };
  if (typeof enemyCounterAttack !== 'undefined') { try { enemyCounterAttack = window.enemyCounterAttack; } catch (e) {} }

  // count the fights the allies were in (a win only)
  const prevVictory = window.handleVictory;
  if (typeof prevVictory === 'function') window.handleVictory = function(){
    const live = !!(game.inCombat && !game.combatResolved), enc = live ? currentEnc() : null, id = enc && game.raid ? game.raid.raidId : null;
    const out = prevVictory.apply(this, arguments);
    try { if (live && enc && game.combatResolved) { const s = state(); s.fights[id] = (s.fights[id] || 0) + 1; if (typeof saveGameQuiet === 'function') saveGameQuiet(); } } catch (e) {}
    return out;
  };
  if (typeof handleVictory !== 'undefined') { try { handleVictory = window.handleVictory; } catch (e) {} }

  // ---- the optional test of the route, with the other party, until the parting ----
  function registerBoss(){
    if (typeof window.daybreakAddBoss !== 'function') return;
    window.daybreakAddBoss({ id: 'db_opt_blank_stretch', name: 'The Stalker of the Blank Stretch', icon: '🐺', lair: 'db_the_woodland_crossing', tier: 'optional', hpMult: 1.1, dmgMult: 1.05, xpMult: 1.1, good: 'db_seeds', first: 6, repeat: 2,
      desc: 'Something has been keeping the carriers off the one stretch of path neither party could confirm. The two groups agreed to walk it together before they part. The other party fights beside you only until you part at the fork.',
      open: function(){ return chapterRead(139); }, needText: 'Be at the Woodland Crossing after the route exchange (chapter 139)' });
  }
  registerBoss();

  // ---- the Daybreak tab: who is allied, and what they do ----
  function panel(){
    const g = GROUPS.lod_original;
    if (!chapterRead(129) || !g) return '';
    const together = !chapterRead(140), s = state();
    let h = '<div class="panel" style="margin-top:10px;"><div class="panel-title">🤝 Allied parties</div>';
    h += '<div style="font-size:.76rem;opacity:.75;margin-bottom:6px;">Allies stand with your crew for the fights the story names, then go their own way. Nobody joins your party, crew or roster.</div>';
    h += '<article class="quest-item"><strong>' + g.icon + ' ' + esc(g.name) + '</strong> <span class="story-chip">' + (together ? 'together at the crossing' : 'parted at the woodland fork') + '</span><br>';
    h += '<span style="font-size:.8rem;opacity:.85;">' + esc(g.desc) + '</span>';
    h += '<ul style="margin:6px 0 4px 16px;padding:0;font-size:.8rem;line-height:1.45;">' + Object.keys(g.members).map(function(id){ const m = g.members[id]; return '<li>' + m.icon + ' <strong>' + esc(m.name) + '</strong> · ' + esc(m.text) + '</li>'; }).join('') + '</ul>';
    h += '<div style="font-size:.78rem;opacity:.9;margin-top:4px;"><strong>Together, temporarily</strong></div><ul style="margin:2px 0 0 16px;padding:0;font-size:.78rem;line-height:1.4;">' + g.abilities.map(function(ab){ const n = s.uses[ab.id] || 0; return '<li>' + ab.icon + ' <strong>' + esc(ab.name) + '</strong> · ' + esc(ab.text) + (n ? ' <span style="opacity:.7;">(used ' + n + '×)</span>' : '') + '</li>'; }).join('') + '</ul>';
    h += '<div style="font-size:.74rem;opacity:.7;margin-top:6px;">' + (together ? 'They fight beside you in the river guardian’s fight and in the optional route test, until you part at chapter 140.' : 'They parted at the fork. Nothing promises that they will be at the crossing again, and the fights there are your crew alone.') + '</div></article></div>';
    return h;
  }
  const oldRender = window.renderDaybreak;
  window.renderDaybreak = function(){
    const r = oldRender ? oldRender.apply(this, arguments) : undefined;
    try { const el = document.getElementById('daybreakContent'); if (el && window.daybreakOpen && window.daybreakOpen()) el.insertAdjacentHTML('beforeend', panel()); } catch (e) { console.error('daybreak allies', e); }
    return r;
  };

  window.ctAllies = {
    groups: GROUPS, encounters: ENCOUNTERS, active: active,
    register: function(def){ if (def && def.id && def.members && def.abilities) GROUPS[def.id] = def; },
    bind: function(raidId, enc){ if (raidId && enc && enc.group && Array.isArray(enc.members)) ENCOUNTERS[raidId] = enc; }
  };
})();
