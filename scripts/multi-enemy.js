(function(){
  // -------------------------------------------------------------------
  // ENEMY GROUPS: SOME FIGHTS NOW COME AS TWO OR THREE ENEMIES AT ONCE.
  //
  // Every fight used to be one enemy against the crew. Ordinary harbour fights now sometimes arrive as a pair or a trio (mixing the types that
  // live in that harbour where it can), and a few sea encounters that make sense as a group (a pack of sirens, a patrol, a fleet) can too.
  // Bosses, rule fights, story fights and everything with its own mechanics are untouched.
  //
  // How it works. The engine still fights ONE enemy at a time (game.combatEnemy / game.combatEnemyHp are the one you are targeting), so every
  // existing rule, spell and ability keeps working. The rest of the group waits in game.combatGroup. Changes:
  //   * you can tap another enemy in the strip under the enemy panel to target it (free, no turn used); Auto simply carries on to the next one;
  //   * after each crew member acts, EVERY living enemy attacks, not just the one being hit, so killing one makes the fight easier;
  //   * a defeated enemy drops out and the next becomes the target; rewards are added up and paid once at the end, and each one still counts
  //     toward kill contracts and bounties.
  // Balance: the group as a whole has about 1.3x the health of the single enemy it replaces, hits about 1.25x as hard in total, and pays 1.15x,
  // split between its members, so a group is a different fight rather than a harder one.
  // On/off on the Log screen (game.groupFights, default on). Tune: CHANCE, HP_BUDGET, DMG_BUDGET, PAY_BUDGET.
  // -------------------------------------------------------------------
  const CHANCE = { harbor: [0.35, 0.15], sea: [0.2, 0.0] };    // [pair, trio] chance for a groupable fight of that kind
  const HP_BUDGET = 1.3, DMG_BUDGET = 1.25, PAY_BUDGET = 1.15;
  const SEA_GROUPABLE = ['rival_frigate', 'siren_pack', 'suspicious_patrol_boat', 'shore_pack_scout'];
  const LETTERS = ['A', 'B', 'C'];

  function on(){ return !(game && game.groupFights === false); }
  function grp(){ const g = game && game.combatGroup; return g && g.units && g.units.length > 1 && game.inCombat && !g.done ? g : null; }
  function log(t){ try { if (typeof logCombat === 'function') logCombat(t); } catch (e) {} }
  function alive(g){ return g.units.filter(function(u){ return u.alive; }); }

  function unitFrom(e, key, hpF, dmgF, payF){
    const o = Object.assign({}, e);
    o.hp = Math.max(1, Math.round(e.hp * hpF)); if (o.maxHp) o.maxHp = o.hp;
    o.dmg = Math.max(1, Math.round(e.dmg * dmgF)); if (o.baseDmg) o.baseDmg = Math.round(e.baseDmg * dmgF);
    o.xp = Math.round((e.xp || 0) * payF); o.gold = Math.round((e.gold || 0) * payF);
    return { key: key, enemy: o, hp: o.hp, maxHp: o.hp, alive: true, status: null, vuln: 0, vulnPct: 0 };
  }

  function maybeGroup(encounter){
    if (!on() || !game.inCombat || game.combatResolved || game.combatPartyOverride) return;
    const kind = encounter && encounter.kind, e = game.combatEnemy;
    if (!e || !CHANCE[kind]) return;
    if (e.rule || (e.phases && e.phases.length) || e.twist || e.kind === 'training') return;
    if (kind === 'sea' && SEA_GROUPABLE.indexOf(String(encounter.key)) === -1) return;
    if (typeof window.ctPirateCrewKey === 'function' && window.ctPirateCrewKey(encounter)) return;   // pirate crews (pirate-crews.js) build their own mixed group
    const roll = Math.random(), c = CHANCE[kind];
    const n = roll < c[1] ? 3 : roll < c[1] + c[0] ? 2 : 1;
    if (n < 2) return;
    // who joins: other enemies from the same harbour where there are some, otherwise more of the same
    const mates = [];
    try {
      const port = (kind === 'harbor' && typeof PORTS !== 'undefined') ? PORTS.find(function(p){ return p.id === (encounter.portId || game.location); }) : null;
      const others = port && port.harbor ? port.harbor.filter(function(k){ return k !== encounter.key; }) : [];
      for (let i = 1; i < n; i++) {
        if (others.length && Math.random() < 0.6 && typeof scaledEnemyForExplore === 'function') {
          const k = others[Math.floor(Math.random() * others.length)], se = scaledEnemyForExplore(k, 'harbor');
          if (se && se.hp) { mates.push({ key: k, e: se }); continue; }
        }
        mates.push({ key: encounter.key, e: e });
      }
    } catch (er) { mates.length = 0; for (let i = 1; i < n; i++) mates.push({ key: encounter.key, e: e }); }
    const hpF = HP_BUDGET / n, dmgF = DMG_BUDGET / n, payF = PAY_BUDGET / n;
    const units = [unitFrom(e, encounter.key, hpF, dmgF, payF)].concat(mates.map(function(m){ return unitFrom(m.e, m.key, hpF, dmgF, payF); }));
    // same-name members get letters
    const names = {}; units.forEach(function(u){ names[u.enemy.name] = (names[u.enemy.name] || 0) + 1; });
    const seen = {};
    units.forEach(function(u){ if (names[u.enemy.name] > 1) { seen[u.enemy.name] = (seen[u.enemy.name] || 0) + 1; u.enemy.name = u.enemy.name + ' ' + LETTERS[seen[u.enemy.name] - 1]; } });
    game.combatGroup = { units: units, cur: 0, xp: 0, gold: 0, kind: kind, portId: encounter.portId, done: false };
    applyTarget(game.combatGroup, 0, true);
    log('👥 It is a group: ' + units.map(function(u){ return u.enemy.name; }).join(', ') + '. Tap one to target it. Every one of them attacks each turn.');
  }

  // make unit i the one the engine is fighting; the previous target's state is stored on it
  function applyTarget(g, i, first){
    const cur = g.units[g.cur];
    if (!first && cur) { cur.hp = game.combatEnemyHp; cur.status = game.enemyStatus || null; cur.vuln = game.enemyVulnerable || 0; cur.vulnPct = game.enemyVulnerablePct || 0; }
    const u = g.units[i], keep = game.combatEnemy || {};
    game.combatEnemy = Object.assign({}, u.enemy, { kind: keep.kind, key: u.key, portId: keep.portId });
    game.combatEnemyHp = u.hp;
    game.enemyStatus = u.status || null; game.enemyVulnerable = u.vuln || 0; game.enemyVulnerablePct = u.vulnPct || 0;
    g.cur = i;
  }
  // for pirate-crews.js: build a mixed group from a list of ready-made units and make the first one the target
  window.ctMakeUnit = unitFrom;
  window.ctSetGroup = function(encounter, units){
    game.combatGroup = { units: units, cur: 0, xp: 0, gold: 0, kind: encounter.kind, portId: encounter.portId, done: false };
    applyTarget(game.combatGroup, 0, true);
    return game.combatGroup;
  };
  window.combatTargetEnemy = function(i){
    const g = grp(); if (!g || !g.units[i] || !g.units[i].alive || i === g.cur || game.combatResolved) return;
    applyTarget(g, i, false);
    if (typeof renderCombat === 'function') renderCombat();
  };

  const oldStart = window.startCombat;
  if (typeof oldStart === 'function') window.startCombat = function(encounter){
    game.combatGroup = null;
    const r = oldStart.apply(this, arguments);
    try { maybeGroup(encounter); } catch (e) { game.combatGroup = null; if (window.console) console.warn('enemy group failed', e); }
    try { if (game.combatGroup && typeof renderCombat === 'function') renderCombat(); } catch (e) {}
    return r;
  };

  // every living enemy attacks, not only the one being targeted
  const oldCounter = window.enemyCounterAttack;
  // One enemy's attack. A class hook (window.ctEnemyClassHook, set by pirate-crews.js) may let the enemy use a special action instead of attacking
  // (before returns {skip:true}), change its damage for this blow, and finish up afterwards.
  function strike(self, args){
    const h = window.ctEnemyClassHook, e = game.combatEnemy;
    let ctl = null;
    try { ctl = h && h.before && e && e.cls ? h.before(e) : null; } catch (er) { if (window.console) console.warn('class hook', er); }
    if (ctl && ctl.skip) { try { if (h.after) h.after(e, ctl); } catch (er) {} return; }
    try { return oldCounter.apply(self, args); }
    finally { try { if (h && h.after && e && e.cls) h.after(e, ctl); } catch (er) {} }
  }
  if (typeof oldCounter === 'function') window.enemyCounterAttack = function(){
    const g = grp(), self = this, args = arguments;
    try { if (window.ctEnemyClassHook && window.ctEnemyClassHook.tick) window.ctEnemyClassHook.tick(); } catch (er) {}
    const res = strike(self, args);
    if (!g) return res;
    try {
      g.units.forEach(function(u, i){
        if (i === g.cur || !u.alive || !game.inCombat || game.combatResolved) return;
        const saved = game.combatEnemy, savedHp = game.combatEnemyHp;
        game.combatEnemy = Object.assign({}, u.enemy, { kind: saved.kind, key: u.key, portId: saved.portId });
        game.combatEnemyHp = u.hp;
        g.curHpOverride = savedHp;                       // while another member acts, the target's own health lives here (class hooks may heal it)
        try { strike(self, args); } finally {
          if (game.combatEnemy !== saved && game.inCombat && !game.combatResolved) { game.combatEnemy = saved; game.combatEnemyHp = g.curHpOverride != null ? g.curHpOverride : savedHp; }
          g.curHpOverride = null;
        }
      });
    } catch (e) { if (window.console) console.warn('group attack failed', e); }
    return res;
  };

  // a defeated member drops out; the fight ends when the last one falls
  const oldVictory = window.handleVictory;
  if (typeof oldVictory === 'function') window.handleVictory = function(){
    const g = grp();
    if (g && game.inCombat && !game.combatResolved && game.combatEnemyHp <= 0) {
      const dead = g.units[g.cur]; dead.alive = false; dead.hp = 0;
      g.xp += dead.enemy.xp || 0; g.gold += dead.enemy.gold || 0;
      const rest = alive(g);
      if (rest.length) {
        try {
          if (typeof checkBountyProgress === 'function') checkBountyProgress('kill', dead.key, 1);
          if (typeof checkQuestProgress === 'function') checkQuestProgress('kill', dead.key, 1);
          if (typeof checkTempleQuestProgress === 'function') checkTempleQuestProgress('kill', dead.key, 1);
        } catch (e) {}
        log('✔️ ' + dead.enemy.name + ' is down. ' + rest.length + ' left.');
        applyTarget(g, g.units.indexOf(rest[0]), true);
        g.cur = g.units.indexOf(rest[0]);
        if (typeof renderCombat === 'function') renderCombat();
        return;
      }
      // the last one: pay the whole group at once, through the normal victory
      game.combatEnemy.xp = (game.combatEnemy.xp || 0) + (g.xp - (dead.enemy.xp || 0));
      game.combatEnemy.gold = (game.combatEnemy.gold || 0) + (g.gold - (dead.enemy.gold || 0));
      g.done = true;
    }
    return oldVictory.apply(this, arguments);
  };

  // the strip of enemies under the enemy panel
  function drawStrip(){
    let el = document.getElementById('ctEnemyGroup');
    const g = grp();
    if (!g) { if (el) el.remove(); return; }
    const anchor = document.getElementById('enemyBuffs');
    if (!anchor) return;
    if (!el) { el = document.createElement('div'); el.id = 'ctEnemyGroup'; el.style.cssText = 'display:flex;gap:6px;flex-wrap:wrap;justify-content:center;margin:8px 0 2px;'; anchor.insertAdjacentElement('afterend', el); }
    el.innerHTML = g.units.map(function(u, i){
      const hp = i === g.cur ? Math.max(0, game.combatEnemyHp) : u.hp, pct = Math.max(0, Math.round(hp / Math.max(1, u.maxHp) * 100));
      const art = u.enemy.art || u.enemy.icon || '⚔️';
      return '<button type="button" ' + (u.enemy.skillText ? 'title="' + String(u.enemy.skillText).replace(/"/g, '&quot;') + '" ' : '') + (u.alive ? '' : 'disabled ') + 'onclick="combatTargetEnemy(' + i + ')" style="min-width:84px;padding:5px 6px;border-radius:8px;border:1.5px solid ' + (i === g.cur && u.alive ? 'var(--gold)' : 'rgba(255,255,255,.22)') +
        ';background:rgba(0,0,0,.28);color:inherit;opacity:' + (u.alive ? 1 : 0.35) + ';font-size:.72rem;line-height:1.25;cursor:pointer;">' +
        '<div style="font-size:1.1rem;">' + art + (i === g.cur && u.alive ? ' 🎯' : '') + '</div><div>' + u.enemy.name + '</div>' +
        '<div style="height:4px;background:rgba(255,255,255,.15);border-radius:3px;margin-top:3px;"><div style="height:4px;width:' + pct + '%;background:var(--danger);border-radius:3px;"></div></div></button>';
    }).join('');
  }
  const oldRender = window.renderCombat;
  if (typeof oldRender === 'function') window.renderCombat = function(){
    const r = oldRender.apply(this, arguments);
    try { drawStrip(); } catch (e) {}
    return r;
  };

  // an on/off switch on the Log screen, under Combat difficulty
  function panel(){
    if (document.getElementById('ctGroupPanel')) return;
    const anchor = document.getElementById('ctDifficultyPanel') || document.getElementById('ctSnapshotsPanel');
    if (!anchor) return;
    const p = document.createElement('div'); p.className = 'panel'; p.id = 'ctGroupPanel';
    anchor.insertAdjacentElement('afterend', p); draw(p);
  }
  function draw(p){
    const onNow = on();
    p.innerHTML = '<div class="panel-title">👥 Enemy groups</div><p style="font-size:.78rem;opacity:.8;margin-bottom:8px;">Ordinary harbour fights (and a few sea encounters) sometimes bring two or three enemies at once. Bosses and story fights are not affected.</p>' +
      '<button class="btn btn-small ' + (onNow ? 'btn-success' : '') + '" id="ctGroupToggle">' + (onNow ? 'On: tap to turn off' : 'Off: tap to turn on') + '</button>';
    p.querySelector('#ctGroupToggle').onclick = function(){ game.groupFights = !on(); if (typeof saveGameQuiet === 'function') saveGameQuiet(); draw(p); };
  }
  window.addEventListener('load', function(){ setTimeout(function(){
    panel();
    const oldGo = window.goScreen;
    if (typeof oldGo === 'function' && !oldGo.__grp) {
      window.goScreen = function(name){ const r = oldGo.apply(this, arguments); if (name === 'log') setTimeout(function(){ try { panel(); const p = document.getElementById('ctGroupPanel'); if (p) draw(p); } catch (e) {} }, 60); return r; };
      window.goScreen.__grp = true;
    }
  }, 500); });
})();
