(function(){
  // -------------------------------------------------------------------
  // ARC V STORY BATTLES: SAN AND JOEL ONLY.
  //
  // Arc V (The Bond) is about San and Joel: Shield Wall (Ch.3), the Mark (Ch.4) and the First Mate's Aegis (Ch.5) are their fights. They used to be
  // fought by the whole active crew. Now these three story battles (kind 'arc5_story') are fought by San and Joel alone. Two fighters cannot take on
  // enemies tuned for a full crew, so each enemy is re-tuned to the pair's own strength when the fight starts (never stronger than before):
  //   * health so the pair needs about TARGET_ROUNDS rounds, from their basic-attack damage (with a factor for spells, skills and crits);
  //   * damage so one hit is a fixed share of the pair's average health, which leaves them roughly a third of their health at the end of a close fight.
  // That keeps the fights fair whatever the pair's level and equipment. Rewards are unchanged. If Joel is not in the party the fight is left as it
  // was. Tune: TARGET_ROUNDS, SKILL_FACTOR, HIT_SHARE and the per-chapter factors.
  // -------------------------------------------------------------------
  const TARGET_ROUNDS = 7, SKILL_FACTOR = 1.0, HIT_SHARE = 0.07;
  const CHAPTER = { 3: { hp: 0.85, dmg: 0.9 }, 4: { hp: 0.95, dmg: 0.95 }, 5: { hp: 1.05, dmg: 1.05 } };
  const oldStart = window.startCombat;
  if (typeof oldStart === 'function') window.startCombat = function(encounter){
    const r = oldStart.apply(this, arguments);
    try {
      if (encounter && encounter.kind === 'arc5_story' && game.inCombat && !game.combatResolved) {
        const ids = (typeof getActiveParty === 'function' ? getActiveParty() : []).map(function(m){ return m.id; });
        if (ids.indexOf('san') >= 0 && ids.indexOf('joel') >= 0) {
          game.combatPartyOverride = ['san', 'joel'];
          const duo = (typeof getCrimsonCombatParty === 'function' ? getCrimsonCombatParty() : []).filter(function(m){ return m.id === 'san' || m.id === 'joel'; });
          const cannons = (game.ship && game.ship.cannons) || 0;
          const basic = duo.reduce(function(a, m){ return a + (18 + 10.5 + ((typeof gearBonuses === 'function' && gearBonuses(m.id).atk) || 0)) * (1 + cannons * 0.12); }, 0) / Math.max(1, duo.length);
          const avgHp = duo.reduce(function(a, m){ return a + effectiveMaxHp(m); }, 0) / Math.max(1, duo.length);
          const m = String(encounter.key || '').match(/(\d+)$/), c = CHAPTER[m ? Number(m[1]) : 4] || CHAPTER[4];
          const e = game.combatEnemy;
          const hp = Math.round(basic * SKILL_FACTOR * duo.length * TARGET_ROUNDS * c.hp), dmg = Math.round(avgHp * HIT_SHARE * c.dmg);
          e.hp = Math.max(1, Math.min(e.hp, hp)); e.dmg = Math.max(1, Math.min(e.dmg, dmg));
          game.combatEnemyHp = e.hp;
          if (typeof logCombat === 'function') logCombat('🤝 San and Joel face this one alone.');
          if (typeof renderCombat === 'function') renderCombat();
        }
      }
    } catch (er) { if (window.console) console.warn('duo fight failed', er); }
    return r;
  };
})();
