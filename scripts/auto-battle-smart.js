(function(){
  // -------------------------------------------------------------------
  // SMARTER AUTO-BATTLE (sequel only). The old auto-battle picked random damage spells, healed only below 40% health, never used a high skill, kept
  // recasting single-ally shields on whoever was nearby, and ignored buffs. Against the sequel's bosses that wasted most turns: the balance simulator
  // (tests/balance-sim.js) found five fights an Auto player could not win at all. Each turn now goes down this ladder, and anything it does not
  // decide falls through to the old logic untouched:
  //   1. revive a fallen crewmate;  2. heal when anyone is below 55%;  3. blessed ability / Custodians' Accord / First Mate's Aegis when ready;
  //   4. a team buff that is not already up (expose, haste, defence), if the actor can spare the MP;
  //   5. the strongest damage spell (casters), or the high skill / skill with the biggest multiplier (everyone else);
  //   6. guard an ally only when someone is actually hurt;  7. otherwise a plain attack.
  // Turn it off with game.smartAuto = false. Only runs in the sequel (Arc XLII complete); earlier content keeps its tuning.
  // -------------------------------------------------------------------
  const old = window.autoBattleAction;
  if (typeof old !== 'function') return;
  function party(){ try { return getCrimsonCombatParty(); } catch (e) { return []; } }
  function pct(m){ return partyHpOf(m) / Math.max(1, effectiveMaxHp(m)); }
  function avgDice(d){ const m = /^(\d+)d(\d+)$/.exec(d || ''); return m ? (+m[1]) * (+m[2] + 1) / 2 : 0; }
  function cast(actor, spellList, s){ castSpell(spellList.indexOf(s)); return true; }

  function smartTurn(actor){
    const kit = kitFor(actor.id), mp = game.partyMp[actor.id] || 0, all = party(), alive = all.filter(function(m){ return partyHpOf(m) > 0; });
    const spellList = kitSpellList(kit).filter(function(s){ return (s.levelReq || 1) <= level(); });
    const maxMp = typeof effectiveMaxMp === 'function' ? Math.max(1, effectiveMaxMp(actor)) : 100;
    const enemy = game.combatEnemy || {};

    // 1. revive
    if (kit.skill && kit.skill.effect === 'revive' && mp >= (kit.skill.mp || 0)) {
      const fallen = all.find(function(m){ return partyHpOf(m) <= 0 && !UNKILLABLE_IDS.has(m.id); });
      if (fallen) { combatAction('SKILL'); return true; }
    }
    // 2. heal
    const healSpells = spellList.filter(function(s){ return s.healMult && mp >= s.mp; });
    const hurt = alive.filter(function(m){ return pct(m) < 0.55; });
    if (healSpells.length && hurt.length) {
      // one badly hurt ally: the strongest heal; a few lightly hurt: a cheaper one is enough
      const worst = Math.min.apply(null, hurt.map(pct));
      const pick = healSpells.slice().sort(function(a, b){ return a.healMult - b.healMult; });
      const s = (worst < 0.3 || hurt.length >= 3) ? pick[pick.length - 1] : pick[Math.min(1, pick.length - 1)];
      return cast(actor, spellList, s);
    }
    // 3. blessed ability, Accord, Aegis
    if (window.blessAutoUse && window.blessAutoUse(actor)) return true;
    if ((window.accordAvailable && window.accordAvailable(actor) && (game.shieldTurns || 0) <= 1) || (typeof aegisAvailable === 'function' && aegisAvailable(actor) && !game.aegisArmed)) { old.call(window, actor); return true; }
    // 4. a team buff that is not up (never drain a healer's MP below 50%)
    const spare = kit.role === 'healer' ? mp / maxMp > 0.5 : true;
    if (spare) {
      const ex = spellList.find(function(s){ return s.buffType === 'expose' && mp >= s.mp; });
      if (ex && (game.enemyVulnerable || 0) <= 0) return cast(actor, spellList, ex);
      const hs = spellList.find(function(s){ return s.buffType === 'haste' && mp >= s.mp; });
      if (hs && (game.hasteTurns || 0) <= 0) return cast(actor, spellList, hs);
      const df = spellList.filter(function(s){ return s.buffType === 'defense' && mp >= s.mp; }).sort(function(a, b){ return (b.buffVal || 0) - (a.buffVal || 0); })[0];
      if (df && (game.shieldTurns || 0) <= 0 && (game.accordTurns || 0) <= 0) return cast(actor, spellList, df);
    }
    // 5. damage
    const dmgSpells = spellList.filter(function(s){ return s.dice && mp >= s.mp; }).sort(function(a, b){ return avgDice(b.dice) - avgDice(a.dice); });
    if (kit.role === 'caster' && dmgSpells.length && Math.random() < 0.9) return cast(actor, spellList, dmgSpells[0]);
    const hs = kit.highSkill;
    if (hs && level() >= (hs.levelReq || 1) && mp >= (hs.mp || 0)) {
      if (hs.effect === 'guardAlly') { if (alive.some(function(m){ return m.id !== actor.id && pct(m) < 0.6; })) { combatAction('HIGHSKILL'); return true; } }
      else if (hs.effect === 'stun') { /* a stun only matters against a big hitter; leave it to the old logic */ }
      else if (!hs.effect || hs.effect === 'tauntStrike') { if (hs.mult) { combatAction('HIGHSKILL'); return true; } }
    }
    const sk = kit.skill;
    if (sk && mp >= (sk.mp || 0)) {
      if (!sk.effect && sk.mult > 1) { combatAction('SKILL'); return true; }
      // single-ally shields are only worth it when someone is hurt
      if (sk.effect === 'guardAlly') { if (alive.some(function(m){ return m.id !== actor.id && pct(m) < 0.6; })) { combatAction('SKILL'); return true; } combatAction('ATTACK'); return true; }
    }
    // dice spells for non-casters (archers, rogues) beat a plain attack too
    if (dmgSpells.length && kit.role !== 'healer' && Math.random() < 0.7) return cast(actor, spellList, dmgSpells[0]);
    return false;   // let the old logic decide (support buffs, taunt, potions, plain attack)
  }

  window.autoBattleAction = function(actor){
    try {
      if (game.smartAuto !== false && game.arc42Complete && game.inCombat && !game.combatResolved && actor && partyHpOf(actor) > 0) {
        if (smartTurn(actor)) return;
      }
    } catch (e) { if (window.console) console.warn('smart auto-battle failed', e); }
    return old.apply(this, arguments);
  };
})();
