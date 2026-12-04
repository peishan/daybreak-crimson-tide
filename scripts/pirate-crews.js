(function(){
  // -------------------------------------------------------------------
  // PIRATE CREWS: A TEAM OF CLASSES INSTEAD OF "A FRIGATE".
  //
  // A pirate fight used to be one enemy called "Rival Pirate Frigate" (or, at sea, two identical halves of one). It is now a crew of three or four people who
  // each fight differently, the way a Legends of Daybreak ambush pack has a mage and a cleric behind its fighters. Every member is a separate enemy in the
  // enemy group (multi-enemy.js): tap one to target it, and every living member attacks each turn.
  //
  //   Cutlass Brute   ⚔️  Tough and slow. Heavy Swing: every third turn it hits 1.7x as hard.
  //   Powder Gunner   🔫  Fragile. Aimed Shot: picks off the most wounded crew member instead of a random one.
  //   Storm Hexer     🌩️  Fragile. Hex: sometimes uses its turn to jinx a crew member, who loses their next action (Defend, or Renn's Unbound, shakes it off).
  //   Ship's Surgeon  🩺  Weak hitter. Patch Up: sometimes heals the most wounded pirate for 15% of their health instead of attacking. Take it out first (Auto does).
  //   Bosun           📣  Rally: every third turn it shouts an order and the whole crew hits 25% harder for about two rounds.
  //   Cutpurse        🗝️  Light Fingers: lifts some of your gold when it attacks. Beat it and the gold is returned.
  //   Pirate Captain  🏴‍☠️  Toughest of the crew. Rousing Order: at half health it rallies the crew once, then fights on.
  //
  // Where. A voyage's Rival Pirate Frigate, and every Pirate Cove enemy (a Lookout, a Powder Smuggler, an Enforcer, the Quartermaster), now arrives as a crew.
  // Turn crews off with the Enemy groups switch on the Log screen (then it is the single enemy as before).
  // Balance. The crew as a whole has about 1.15x the health and 1.5x the damage of the single enemy it replaces (its members die one by one, so the damage falls as the fight goes), and pays 1.3x, split by class: a surgeon has little health,
  // a brute a lot. Its abilities make it a harder fight than the numbers say. Auto-battle aims at the surgeon first, then the hexer, then the bosun. Bounties and contracts
  // count each pirate beaten.
  // State: game.combatGroup.st (per pirate: turns taken, loot), game.combatGroup.rally, game.pirateHex (one crew id), game.enemyAim.
  // Tune: CLASSES (weights and text), CREWS, RALLY_PCT, HEAL_PCT, STEAL_PCT.
  // -------------------------------------------------------------------
  const HP_BUDGET = 1.15, DMG_BUDGET = 1.5, PAY_BUDGET = 1.3;      // a crew's special abilities make it harder than its size suggests, so its raw health and damage budget is lower than an ordinary group's, and it pays more
  const RALLY_PCT = 0.25, HEAL_PCT = 0.15, HEAL_CHANCE = 0.45, STEAL_PCT = 0.03;
  const CLASSES = {
    brute:    { label: 'Brute',   title: 'Cutlass Brute',  icon: '⚔️', hp: 1.35, dmg: 0.95, skill: 'Heavy Swing: every third turn it hits 1.7x as hard.' },
    gunner:   { label: 'Gunner',  title: 'Powder Gunner',  icon: '🔫', hp: 0.7,  dmg: 1.2,  skill: 'Aimed Shot: picks off the most wounded crew member.' },
    hexer:    { label: 'Hexer',   title: 'Storm Hexer',    icon: '🌩️', hp: 0.65, dmg: 0.85, skill: 'Hex: a crew member loses their next action. Defend, or Renn\'s Unbound, shakes it off.' },
    surgeon:  { label: 'Surgeon', title: "Ship's Surgeon", icon: '🩺', hp: 0.7,  dmg: 0.5,  skill: 'Patch Up: heals the most wounded pirate instead of attacking. Take it out first.' },
    bosun:    { label: 'Bosun',   title: 'Bosun',          icon: '📣', hp: 1.0,  dmg: 0.85, skill: 'Rally: every third turn the whole crew hits 25% harder for about two rounds.' },
    cutpurse: { label: 'Cutpurse', title: 'Cutpurse',      icon: '🗝️', hp: 0.75, dmg: 0.85, skill: 'Light Fingers: lifts gold when it attacks. Beat it and the gold comes back.' },
    captain:  { label: 'Captain', title: 'Pirate Captain', icon: '🏴‍☠️', hp: 1.6,  dmg: 1.15, skill: 'Rousing Order: at half health it rallies the crew once.' }
  };
  const NICKS = ['Black Tom', 'Rosa Redhand', 'One-Eyed Jun', 'Salt Mara', 'Dagger Pell', 'Old Fennick', 'Quick Sela', 'Mad Orrin', 'Gull', 'Barnacle Bea', 'Tallow', 'Iron Kess', 'Cutter Wynn', 'Slate', 'Lucky Dev', 'Pitch'];
  // who sails with whom. front: first member (always); extra: picked from these for the rest.
  const CREWS = {
    frigate: { front: ['captain', 'brute', 'brute'], extra: ['gunner', 'hexer', 'surgeon', 'bosun'], size: [3, 4] },
    lookout: { front: ['gunner'], extra: ['cutpurse', 'brute', 'hexer'], size: [3, 3] },
    smuggler:{ front: ['gunner', 'hexer'], extra: ['cutpurse', 'brute', 'surgeon'], size: [3, 3] },
    enforcer:{ front: ['brute'], extra: ['brute', 'surgeon', 'bosun', 'gunner'], size: [3, 3] },
    quartermaster: { front: ['bosun'], extra: ['cutpurse', 'brute', 'gunner', 'surgeon'], size: [3, 4] }
  };
  const KEYS = { rival_frigate: 'frigate', cove_lookout: 'lookout', powder_smuggler: 'smuggler', cove_enforcer: 'enforcer', the_quartermaster: 'quartermaster' };

  function on(){ return !(game && game.groupFights === false); }
  function pick(a){ return a[Math.floor(Math.random() * a.length)]; }
  function log(t){ try { if (typeof logCombat === 'function') logCombat(t); } catch (e) {} }
  function esc2(s){ return typeof esc === 'function' ? esc(s) : s; }
  function crewKind(encounter){
    if (!encounter) return null;
    if (encounter.kind === 'sea' && encounter.key === 'rival_frigate') return KEYS.rival_frigate;
    if ((encounter.kind === 'piratecove_explore' || encounter.kind === 'piratecove_voyage') && KEYS[encounter.key]) return KEYS[encounter.key];
    return null;
  }
  window.ctPirateCrewKey = function(encounter){ return !!crewKind(encounter) && on(); };
  window.PIRATE_CLASSES = CLASSES;

  // ---- building a crew ----
  function compose(kind){
    const def = CREWS[kind], n = def.size[0] + (def.size[1] > def.size[0] && Math.random() < 0.4 ? 1 : 0);
    const list = [pick(def.front)];
    let guard = 0;
    while (list.length < n && guard++ < 30) {
      const c = pick(def.extra);
      if (c === 'surgeon' && list.indexOf('surgeon') >= 0) continue;     // one of each support class
      if ((c === 'hexer' || c === 'bosun') && list.indexOf(c) >= 0) continue;
      list.push(c);
    }
    return list;
  }
  function build(encounter, kind){
    const base = game.combatEnemy;
    if (!base || typeof window.ctMakeUnit !== 'function' || typeof window.ctSetGroup !== 'function') return false;
    const classes = compose(kind), n = classes.length;
    const sumHp = classes.reduce(function(a, c){ return a + CLASSES[c].hp; }, 0), sumDmg = classes.reduce(function(a, c){ return a + CLASSES[c].dmg; }, 0);
    const nicks = NICKS.slice().sort(function(){ return Math.random() - 0.5; });
    const units = classes.map(function(c, i){
      const d = CLASSES[c];
      const u = window.ctMakeUnit(base, encounter.key, HP_BUDGET * d.hp / sumHp, DMG_BUDGET * d.dmg / sumDmg, PAY_BUDGET / n);
      const e = u.enemy;
      e.cls = c; e.uid = 'p' + i; e.skillText = d.title + ': ' + d.skill;
      e.name = nicks[i] + ' the ' + d.label; e.icon = d.icon; e.art = d.icon;
      e.desc = d.title + '. ' + d.skill;
      return u;
    });
    window.ctSetGroup(encounter, units);
    const g = game.combatGroup; g.st = {}; g.rally = null; g.crew = true;
    game.pirateHex = null; game.enemyAim = null;
    log('🏴‍☠️ <b>A pirate crew</b>: ' + units.map(function(u){ return esc2(u.enemy.name); }).join(', ') + '.');
    log('   ' + classes.filter(function(c, i, a){ return a.indexOf(c) === i; }).map(function(c){ return CLASSES[c].icon + ' ' + CLASSES[c].title + ' — ' + CLASSES[c].skill; }).join('<br>   '));
    return true;
  }
  const oldStart = window.startCombat;
  if (typeof oldStart === 'function') window.startCombat = function(encounter){
    game.pirateHex = null; game.enemyAim = null;
    const r = oldStart.apply(this, arguments);
    try {
      const kind = crewKind(encounter);
      if (kind && on() && game.inCombat && !game.combatResolved && !game.combatPartyOverride && !game.combatGroup) {
        if (build(encounter, kind) && typeof renderCombat === 'function') renderCombat();
      }
    } catch (e) { if (window.console) console.warn('pirate crew failed', e); }
    return r;
  };
  // a voyage's frigate is one crew in the group system, not a two-part chain
  const oldSeaGroup = window.startSeaGroupEncounter;
  if (typeof oldSeaGroup === 'function') window.startSeaGroupEncounter = function(baseKey){
    if (on() && baseKey === 'rival_frigate') { return startCombat({ kind: 'sea', key: baseKey, enemy: scaledEnemyForExplore(baseKey, 'sea') }); }
    return oldSeaGroup.apply(this, arguments);
  };

  // ---- what each class does on its turn ----
  function grp(){ const g = game.combatGroup; return g && g.crew && g.units && !g.done ? g : null; }
  function unitOf(g, e){ return g.units.find(function(u){ return u.enemy.uid === e.uid; }); }
  // the target's own health is game.combatEnemyHp, except while another member is acting (multi-enemy.js keeps it in g.curHpOverride)
  function hpOf(g, u){ if (g.units[g.cur] !== u) return u.hp; return Math.max(0, g.curHpOverride != null ? g.curHpOverride : game.combatEnemyHp); }
  function setHp(g, u, v){ if (g.units[g.cur] !== u) u.hp = v; else if (g.curHpOverride != null) g.curHpOverride = v; else game.combatEnemyHp = v; }
  function crewAlive(){ try { return getCrimsonCombatParty().filter(function(m){ return partyHpOf(m) > 0; }); } catch (e) { return []; } }
  function nm(e){ return esc2(e.name); }

  const hook = {
    // once per crew action
    tick: function(){
      const g = grp(); if (!g) return;
      if (g.rally && g.rally.calls > 0) { g.rally.calls--; if (g.rally.calls <= 0) { g.rally = null; log('📣 The pirates\' rally fades.'); } }
    },
    before: function(e){
      const g = grp(); if (!g) return null;
      const u = unitOf(g, e); if (!u) return null;
      const s = g.st[e.uid] = g.st[e.uid] || { t: 0, loot: 0 };
      s.t++;
      const ctl = { dmg0: null, aim: false };
      let heavy = false;
      switch (e.cls) {
        case 'surgeon': {
          const hurt = g.units.filter(function(x){ return x.alive && x !== u && hpOf(g, x) < x.maxHp * 0.75; });
          if (hurt.length && Math.random() < HEAL_CHANCE) {
            hurt.sort(function(a, b){ return hpOf(g, a) / a.maxHp - hpOf(g, b) / b.maxHp; });
            const t = hurt[0], amt = Math.max(1, Math.round(t.maxHp * HEAL_PCT));
            setHp(g, t, Math.min(t.maxHp, hpOf(g, t) + amt));
            log('🩺 ' + nm(e) + ' patches up ' + esc2(t.enemy.name) + '! <span class="heal">+' + amt + '</span> HP.');
            return { skip: true };
          }
          break;
        }
        case 'bosun':
          if (s.t % 3 === 0 && !(g.rally && g.rally.calls > 0)) {
            g.rally = { calls: Math.max(2, crewAlive().length * 2), pct: RALLY_PCT };
            log('📣 ' + nm(e) + ' bellows an order: the whole crew hits harder!');
            return { skip: true };
          }
          break;
        case 'captain':
          if (!s.rallied && hpOf(g, u) <= u.maxHp * 0.5) {
            s.rallied = true;
            g.rally = { calls: Math.max(2, crewAlive().length * 3), pct: RALLY_PCT };
            log('🏴‍☠️ ' + nm(e) + ' roars a rousing order: the crew fights on, harder!');
            return { skip: true };
          }
          break;
        case 'hexer': {
          if (!game.pirateHex && Math.random() < 0.4) {
            const who = crewAlive(); if (who.length) {
              const m = pick(who); game.pirateHex = m.id;
              log('🌩️ ' + nm(e) + ' hexes ' + esc2(m.name) + ': their next action is lost unless a crewmate Defends.');
              if (typeof toast === 'function') toast('🌩️ ' + m.name + ' is hexed and will lose their next action. A crewmate can Defend to break it.', 2800);
              return { skip: true };
            }
          }
          break;
        }
        case 'gunner': game.enemyAim = 'lowest'; ctl.aim = true; break;
        case 'brute': if (s.t % 3 === 0) { heavy = true; log('⚔️ ' + nm(e) + ' winds up a Heavy Swing!'); } break;
      }
      const f = (1 + (g.rally && g.rally.calls > 0 ? g.rally.pct : 0)) * (heavy ? 1.7 : 1);
      if (f !== 1) { ctl.dmg0 = e.dmg; e.dmg = Math.max(1, Math.round(e.dmg * f)); }
      return ctl;
    },
    after: function(e, ctl){
      if (ctl && ctl.dmg0 != null) e.dmg = ctl.dmg0;
      if (ctl && ctl.aim) game.enemyAim = null;
      const g = grp(); if (!g || ctl && ctl.skip) return;
      if (e.cls === 'cutpurse' && game.inCombat && !game.combatResolved && (game.gold || 0) > 0 && Math.random() < 0.6) {
        const s = g.st[e.uid] = g.st[e.uid] || { t: 0, loot: 0 };
        const take = Math.min(game.gold, Math.max(5, Math.min(400, Math.round(game.gold * STEAL_PCT))));
        game.gold -= take; s.loot = (s.loot || 0) + take;
        log('🗝️ ' + nm(e) + ' lifts <span class="damage">' + take + 'g</span> in the scuffle. Beat them to get it back.');
      }
    }
  };
  window.ctEnemyClassHook = hook;

  // Auto-battle goes after the pirates that make the fight longer or harder, in order: surgeon, hexer, bosun
  const oldAuto = window.autoBattleAction;
  if (typeof oldAuto === 'function') window.autoBattleAction = function(){
    try {
      const g = grp();
      if (g && game.inCombat && !game.combatResolved) {
        const order = ['surgeon', 'hexer', 'bosun'];
        for (let k = 0; k < order.length; k++) {
          const i = g.units.findIndex(function(u){ return u.alive && u.enemy.cls === order[k]; });
          if (i >= 0) { if (i !== g.cur && typeof window.combatTargetEnemy === 'function') window.combatTargetEnemy(i); break; }
        }
      }
    } catch (e) {}
    return oldAuto.apply(this, arguments);
  };

  // a beaten cutpurse drops what it took
  const oldVictory = window.handleVictory;
  if (typeof oldVictory === 'function') window.handleVictory = function(){
    try {
      const g = grp();
      if (g && game.inCombat && !game.combatResolved && game.combatEnemyHp <= 0) {
        const u = g.units[g.cur], s = u && u.enemy && g.st[u.enemy.uid];
        if (s && s.loot > 0) { game.gold += s.loot; log('🗝️ ' + esc2(u.enemy.name) + ' drops <span class="heal">' + s.loot + 'g</span>: it is back in your purse.'); s.loot = 0; }
      }
    } catch (e) {}
    return oldVictory.apply(this, arguments);
  };

  // a hexed crew member loses their next action; Defend breaks the hex for everyone
  function actorNow(){ try { const party = getCrimsonCombatParty().filter(function(m){ return partyHpOf(m) > 0; }); return party[game.combatTurn]; } catch (e) { return null; } }
  function hexed(action){
    if (!game.pirateHex || !game.inCombat || game.combatResolved) return false;
    if (action === 'DEFEND') { game.pirateHex = null; log('🛡️ The crew steadies itself: the hex is broken.'); return false; }
    const a = actorNow();
    if (a && a.id === game.pirateHex) {
      game.pirateHex = null;
      log('🌩️ ' + esc2(a.name) + ' is hexed and loses the turn.');
      game.skillMenuOpen = false; game.spellMenuOpen = false; game.itemMenuOpen = false;
      if (typeof endTurn === 'function') endTurn();
      return true;
    }
    return false;
  }
  const oldAction = window.combatAction;
  if (typeof oldAction === 'function') window.combatAction = function(action){ if (hexed(action)) return; return oldAction.apply(this, arguments); };
  const oldCast = window.castSpell;
  if (typeof oldCast === 'function') window.castSpell = function(){ if (hexed('SPELL')) return; return oldCast.apply(this, arguments); };
  // Renn's Unbound lifts a hex too
  window.pirateHexLift = function(){ if (game.pirateHex) { game.pirateHex = null; return true; } return false; };
})();
