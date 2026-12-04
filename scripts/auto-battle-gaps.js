(function(){
  // -------------------------------------------------------------------
  // AUTO-BATTLE: THE SPELLS IT NEVER CAST. An audit of every spellbook found 28 of 137 spells that Auto-battle simply never used, so a crew member who relied on
  // one stood there attacking:
  //   * spell-form revives (Eliz's Breath of Renewal, Ate Joy's Stay With Me): a fallen crewmate now gets revived when the actor can afford it;
  //   * Erynn's expose spells before the sequel (the sequel's smart auto-battle already casts them): cast when no exposure is up and the fight is not almost over;
  //   * evasion spells (Vanishing Step, Hero of the Night, Smoke Veil): cast when the actor is under 70% health and not already evasive;
  //   * Shared Reserve and its kin (shareMp): top up a crewmate whose MP is under 30% when the caster has plenty;
  //   * Renn's Tidewind arts: Unbound when a crew member is hexed or chilled; Spell Distortion, Arcane Reversal or the Veil when the crew is under 60% health.
  // Everything else falls through to the existing auto-battle layers untouched. Training bouts are left alone. Turn off with game.smartAuto = false.
  // -------------------------------------------------------------------
  const old = window.autoBattleAction;
  if (typeof old !== 'function') return;
  function party(){ try { return getCrimsonCombatParty(); } catch (e) { return []; } }
  function pct(m){ return partyHpOf(m) / Math.max(1, effectiveMaxHp(m)); }

  function turn(actor){
    const kit = kitFor(actor.id), mp = game.partyMp[actor.id] || 0, all = party();
    const alive = all.filter(function(m){ return partyHpOf(m) > 0; });
    const spells = kitSpellList(kit).filter(function(s){ return (s.levelReq || 1) <= level(); });
    const pay = function(s){ return mp >= (s.mp || 0); };
    const cast = function(s){ castSpell(spells.indexOf(s)); return true; };

    // revive spells
    const rv = spells.find(function(s){ return s.effect === 'revive' && pay(s); });
    if (rv && all.some(function(m){ return partyHpOf(m) <= 0 && !UNKILLABLE_IDS.has(m.id); })) return cast(rv);

    // Renn's arts
    const un = spells.find(function(s){ return s.effect === 'renn_unbound' && pay(s); });
    if (un) {
      const e = game.combatEnemy || {}, chilled = e.chilled && Object.keys(e.chilled).length;
      if (game.pirateHex || chilled) return cast(un);
    }
    const avg = alive.length ? alive.reduce(function(a, m){ return a + pct(m); }, 0) / alive.length : 1;
    if (avg < 0.6) {
      const arts = game.rennArts || {};
      const want = [['renn_reversal', 'reversal'], ['renn_distort', 'distort'], ['renn_veil', 'veil']];
      for (let i = 0; i < want.length; i++) {
        const s = spells.find(function(x){ return x.effect === want[i][0] && pay(x); });
        if (s && !(arts[want[i][1]] > 0)) return cast(s);
      }
    }

    // expose, before the sequel (smart auto-battle handles it there)
    if (!game.arc42Complete) {
      const ex = spells.find(function(s){ return s.buffType === 'expose' && pay(s); });
      if (ex && (game.enemyVulnerable || 0) <= 0 && (game.combatEnemyHp || 0) > 0 && (game.combatEnemy && game.combatEnemyHp > (game.combatEnemy.hp || 0) * 0.25)) return cast(ex);
    }
    // evasion
    const ev = spells.find(function(s){ return s.buffType === 'evade' && pay(s); });
    if (ev && pct(actor) < 0.7 && !(game.evade && game.evade.id === actor.id)) return cast(ev);
    // share MP
    const sh = spells.find(function(s){ return s.effect === 'shareMp' && pay(s); });
    if (sh) {
      const maxMp = Math.max(1, effectiveMaxMp(actor));
      const low = alive.find(function(m){ return m.id !== actor.id && effectiveMaxMp(m) > 0 && (game.partyMp[m.id] || 0) / effectiveMaxMp(m) < 0.3; });
      if (low && mp / maxMp > 0.5) return cast(sh);
    }
    return false;
  }

  window.autoBattleAction = function(actor){
    try {
      if (game.smartAuto !== false && game.inCombat && !game.combatResolved && actor && partyHpOf(actor) > 0 && !(game.combatEnemy && game.combatEnemy.kind === 'training')) {
        if (turn(actor)) return;
      }
    } catch (e) { if (window.console) console.warn('auto-battle gaps failed', e); }
    return old.apply(this, arguments);
  };
})();
