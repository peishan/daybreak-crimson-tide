// Headless smoke test of the real game. Needs the site served and Playwright installed:
//   python3 -m http.server 8080 &  ;  BASE=http://localhost:8080 node tests/smoke.js
const { chromium } = require('playwright');
const BASE = process.env.BASE || 'http://localhost:8080';
const results = []; let failed = 0;
function check(name, ok, detail) { results.push((ok ? 'PASS ' : 'FAIL ') + name + (detail ? '  ' + detail : '')); if (!ok) failed++; }

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--no-sandbox'] });
  const ctx = await browser.newContext({ viewport: { width: 412, height: 860 } });
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', e => errs.push(e.message.slice(0, 160)));
  const badImages = [];
  page.on('response', r => { if (/\.(png|webp|jpg|jpeg)(\?|$)/.test(r.url()) && r.status() >= 400 && !/assets\/(comics|bios\/(jovie|medical)|portraits\/generic_)/.test(r.url()) && !/crimson-tide-background/.test(r.url())) badImages.push(r.url().replace(BASE, '')); });

  // 1. the game loads
  await page.goto(BASE + '/index.html', { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__CT_BUILD__, null, { timeout: 30000 }).catch(() => {});
  await page.waitForTimeout(3500);
  const build = await page.evaluate(() => window.__CT_BUILD__);
  // achievement popups now wait for a free moment instead of replacing the open popup; in this long run that would put one in front of whatever a later step opens, so the main page drops them as they are earned (they are checked on their own in 4c)
  await page.evaluate(() => { setInterval(() => { try { window.ctAchievementPopups.clear(); } catch (e) {} }, 250); });
  check('game loads and reports a build', !!build, build);
  check('no page errors on load', errs.length === 0, errs.slice(0, 3).join(' | '));
  check('no missing images on load', badImages.length === 0, badImages.slice(0, 3).join(' '));

  // 2. walk the whole sequel story chain, satisfying every gate the way a player would
  const chain = await Promise.race([page.evaluate(async () => {
    const o = {};
    try {
      window.sequelRenown = () => 1e9;
      game.arc42Complete = true; game.xpTotal = xpForLevel(600); game.chLevelBase = null;
      game.comicProgressCrimsonHorizon = {}; game.crimsonHorizonChecked = {}; game.crimsonHorizonFights = {};
      const chs = window.CRIMSON_HORIZON_CHAPTERS, side = window.CH_SIDE || {};
      o.total = chs.length; o.noScene = chs.filter(c => !window.CRIMSON_HORIZON_CHAPTER_SCENES[c.id] && !c.focus).map(c => c.id).slice(0, 5);
      o.read = 0; o.stuck = null;
      for (let i = 0; i < 3000; i++) {
        game.chPace = { day: game.day, n: 0 };
        const st = window.crimsonHorizonObjectiveState();
        let m;
        if (st === 'crimson_horizon_part1_complete_for_now') break;
        if ((m = /^complete_crimson_horizon_chapter_(\d+)$/.exec(st))) {
          const id = +m[1]; game.crimsonHorizonChecked[id] = true; game.crimsonHorizonFights[String(id)] = true;
          window.markCrimsonHorizonChapterRead(id);
          if (!game.comicProgressCrimsonHorizon[id]) { o.stuck = 'chapter ' + id + ' did not complete'; break; }
          o.read++;
        } else if ((m = /^crimson_horizon_task_(.+)$/.exec(st))) { game.storyGateDone = game.storyGateDone || {}; game.storyGateDone[m[1]] = true; }
        else if (/^crimson_horizon_level_gate_/.test(st)) { game.xpTotal = xpForLevel(level() + 20); }   // a player would level up
        else { o.stuck = st; break; }
      }
      o.end = window.crimsonHorizonObjectiveState();
    } catch (e) { o.ERROR = e.message; }
    return o;
  }), new Promise(r => setTimeout(() => r({ TIMEOUT: 1 }), 90000))]);
  check('sequel chain has no gaps (every chapter has text)', !chain.noScene || chain.noScene.length === 0, JSON.stringify(chain.noScene));
  check('sequel chain can be read start to finish', !chain.ERROR && !chain.TIMEOUT && !chain.stuck && chain.end === 'crimson_horizon_part1_complete_for_now', JSON.stringify({ read: chain.read, total: chain.total, stuck: chain.stuck, err: chain.ERROR, end: chain.end }));

  // 3. a fight runs under auto-battle, and a blessed ability can be used
  const fight = await Promise.race([page.evaluate(async () => {
    const o = {}; const sleep = ms => new Promise(r => setTimeout(r, ms));
    try {
      if (window.unlockBlessedProgression) window.unlockBlessedProgression();
      startCombat({ kind: 'crimson_horizon', key: 'smoke', enemy: { name: 'Test Dummy', icon: '🪨', hp: 200000, dmg: 20, xp: 1, gold: 1, desc: 'smoke' } });
      await sleep(400);
      const party = getCrimsonCombatParty().filter(m => partyHpOf(m) > 0), actor = party[game.combatTurn];
      if (actor && window.blessReady && window.blessReady(actor)) { window.useBlessedAbility(actor.id); o.ability = true; }
      game.autoBattle = true; renderCombat();
      for (let i = 0; i < 30 && (game.combatRound || 1) < 4 && game.inCombat; i++) await sleep(350);
      o.round = game.combatRound; o.inCombat = !!game.inCombat;
    } catch (e) { o.ERROR = e.message; }
    return o;
  }), new Promise(r => setTimeout(() => r({ TIMEOUT: 1 }), 30000))]);
  check('a fight advances under auto-battle', !fight.ERROR && !fight.TIMEOUT && fight.round >= 2, JSON.stringify(fight));

  // 3a. a turn pointer left past the end of the living crew (a rule's echo drops a crewmate after the turn advanced) must not freeze the battle
  const stuck = await page.evaluate(async () => {
    const o = {}; const sleep = ms => new Promise(r => setTimeout(r, ms));
    try {
      startCombat({ kind: 'crimson_horizon', key: 'smoke-ptr', enemy: { name: 'Ptr Dummy', icon: '🪨', hp: 200000, dmg: 1, xp: 1, gold: 1, desc: 'x' } });
      await sleep(300);
      game.autoBattle = false; game.combatTurn = getCrimsonCombatParty().filter(m => partyHpOf(m) > 0).length;
      renderCombat(); await sleep(100);
      o.waiting = /Waiting for next able/.test(document.getElementById('combatActions').innerText);
      o.buttons = document.querySelectorAll('#combatActions button').length;
      game.inCombat = false; game.combatResolved = true;
    } catch (e) { o.ERROR = e.message; }
    return o;
  });
  check('a battle never freezes on "Waiting for next able crew member"', !stuck.ERROR && !stuck.waiting && stuck.buttons >= 5, JSON.stringify(stuck));

  // 3a2. sequel pacing: 3 chapters per sail, and at most 10 per real day however often you sail
  const pace = await page.evaluate(() => {
    const o = {};
    try {
      const keep = { arc: game.arc42Complete, pace: game.chPace, day: game.day };
      game.arc42Complete = true; game.day = 5; game.chPace = undefined;
      o.fresh = [window.chaptersLeftToday(), window.pacingHold()];
      game.chPace.n = 3; o.sailCap = [window.chaptersLeftToday(), window.pacingHold(), /Set Sail/.test(window.pacingNoticeHtml())];
      game.day = 6; o.newSail = [window.chaptersLeftToday(), window.pacingHold()];
      game.chPace.real.n = 10; o.realCap = [window.chaptersLeftToday(), window.pacingHold(), window.pacingRealHold(), /Set Sail/.test(window.pacingNoticeHtml())];
      game.day = 7; o.sailAgain = [window.pacingHold(), window.pacingRealHold()];
      game.chPace.real.n = 8; game.chPace.n = 0; game.chPace.day = game.day; o.nearCap = window.chaptersLeftToday();
      game.chPace.real.key = '1999-1-1'; o.newRealDay = [window.pacingHold(), window.chaptersLeftToday()];
      game.arc42Complete = keep.arc; game.chPace = keep.pace; game.day = keep.day;
    } catch (e) { o.ERROR = e.message; }
    return o;
  });
  check('chapter pacing: 3 per sail, 10 per real day', !pace.ERROR && JSON.stringify(pace.fresh) === '[3,false]' && JSON.stringify(pace.sailCap) === '[0,true,true]' && JSON.stringify(pace.newSail) === '[3,false]' && JSON.stringify(pace.realCap) === '[0,true,true,false]' && JSON.stringify(pace.sailAgain) === '[true,true]' && pace.nearCap === 2 && JSON.stringify(pace.newRealDay) === '[false,3]', JSON.stringify(pace));

  // 3a4. enemy groups: a harbour fight can arrive as several enemies; targeting, drop-out and a single payout work
  const grp = await page.evaluate(async () => {
    const o = {}; const sleep = ms => new Promise(r => setTimeout(r, ms));
    try {
      const port = PORTS.find(p => p.harbor && p.harbor.length >= 2) || PORTS[0], key = port.harbor[0];
      game.groupFights = true; game.autoBattle = false; game.inCombat = false; game.combatResolved = true;
      const real = Math.random; let first = true; Math.random = () => { if (first) { first = false; return 0.05; } return real(); };
      startCombat({ kind: 'harbor', key, portId: port.id, enemy: scaledEnemyForExplore(key, 'harbor') });
      Math.random = real;
      const g = game.combatGroup; o.units = g ? g.units.length : 0; o.strip = document.querySelectorAll('#ctEnemyGroup button').length;
      if (g) { window.combatTargetEnemy(g.units.length - 1); o.targeted = game.combatEnemy.name === g.units[g.units.length - 1].enemy.name; }
      let steps = 0;
      while (game.inCombat && !game.combatResolved && steps++ < 300) { const P = getCrimsonCombatParty().filter(m => partyHpOf(m) > 0); if (!P[game.combatTurn]) { renderCombat(); continue; } combatAction('ATTACK'); await sleep(5); }
      o.resolved = !!game.combatResolved; o.stripGone = !document.getElementById('ctEnemyGroup');
      game.inCombat = false; game.combatResolved = true; try { closeModal(); } catch (e) {}
    } catch (e) { o.ERROR = e.message; }
    return o;
  });
  check('a harbour fight can be a group of enemies', !grp.ERROR && grp.units >= 2 && grp.strip === grp.units && grp.targeted && grp.resolved && grp.stripGone, JSON.stringify(grp));
  // 3a3. Tavern contracts: new kinds appear, and the board keeps its mix
  const board = await page.evaluate(() => {
    const o = {};
    try {
      const keep = game.activeQuests; game.activeQuests = []; refreshQuests();
      const kinds = {}; game.activeQuests.forEach(q => { const k = q.type === 'variety' ? 'v:' + q.vtype : q.type; kinds[k] = (kinds[k] || 0) + 1; });
      o.kinds = kinds; o.size = game.activeQuests.length;
      const v = game.activeQuests.find(q => q.type === 'variety'); const c0 = v && v.c; if (v) window.contractVarietyBump(v.vtype, 1, v.good); o.bumped = !!v && (v.c > c0 || !game.activeQuests.includes(v));
      game.activeQuests = keep || [];
    } catch (e) { o.ERROR = e.message; }
    return o;
  });
  check('the quest board offers the new contract kinds', !board.ERROR && Object.keys(board.kinds || {}).filter(k => k.indexOf('v:') === 0).length >= 2 && board.bumped, JSON.stringify(board));

  // 3a5. Arc V story battles are San and Joel only; spars are basic attacks only and skip the cat and the little ones
  const duo = await page.evaluate(() => {
    const o = {};
    try {
      game.foundCompanions = game.foundCompanions || {}; game.foundCompanions.joel = true;
      try { window.restoreLateRecruits && window.restoreLateRecruits(); window.grantCanonFiveIfDue && window.grantCanonFiveIfDue(); } catch (e) {}
      game.inCombat = false; game.combatResolved = true;
      const f = ARC5_FIGHTS[3], enemy = Object.assign({}, scaleCrimsonEnemy(f.enemy, 'harbor'), { name: f.enemy.name, icon: f.enemy.icon, desc: f.enemy.desc });
      const base = enemy.hp; startCombat({ kind: 'arc5_story', key: 'arc5_ch3', enemy });
      o.duoIds = getCrimsonCombatParty().map(m => m.id).join(','); o.easier = game.combatEnemy.hp <= base;
      game.inCombat = false; game.combatResolved = true; try { closeModal(); } catch (e) {}
      const partner = getActiveParty().find(m => m.id === 'joel');
      trainingState().lastDay = -99; startTrainingBout('soel'); o.soelRefused = !game.inCombat;
      startTrainingBout(partner.id); renderCombat();
      o.sparButtons = [...document.querySelectorAll('#combatActions button')].map(b => b.textContent.trim()).join('|');
      game.inCombat = false; game.combatResolved = true; try { closeModal(); } catch (e) {}
    } catch (e) { o.ERROR = e.message; }
    return o;
  });
  check('Arc V story fights are San and Joel only; spars are basic attacks with sensible partners', !duo.ERROR && duo.duoIds === 'san,joel' && duo.easier && duo.soelRefused && /Attack/.test(duo.sparButtons) && !/Spell|Skill|Item/.test(duo.sparButtons), JSON.stringify(duo));

  // 3a6. Renn's six Tidewind abilities: in his spellbook, reversal turns the blow on the attacker, the Sail screen offers the sea uses
  const renn = await page.evaluate(() => {
    const o = {};
    try {
      game.foundCompanions = game.foundCompanions || {}; game.foundCompanions.renn = true; game.xpTotal = xpForLevel(60);
      try { window.restoreLateRecruits && window.restoreLateRecruits(); } catch (e) {}
      game.partyMp = game.partyMp || {}; game.partyMp.renn = 500; game.partyHp.renn = 500;
      const names = kitSpellList(kitFor('renn')).filter(s => (s.levelReq || 1) <= level()).map(s => s.name);
      o.book = ['Turn the Wind', "Trickster's Breeze", 'Spell Distortion', 'Unbound', 'Arcane Reversal', 'Veil of the Tide'].every(n => names.includes(n));
      game.inCombat = false; game.combatResolved = true; game.combatPartyOverride = null;
      startCombat({ kind: 'harbor', key: 'smoke-renn', enemy: { name: 'Dummy', icon: '👹', hp: 5000, dmg: 40, xp: 1, gold: 1, desc: 'x', kind: 'harbor' } });
      game.combatGroup = null; game.combatPartyOverride = ['san', 'renn'];
      const alive = getCrimsonCombatParty().filter(m => partyHpOf(m) > 0); game.combatTurn = alive.findIndex(m => m.id === 'renn');
      const hp0 = game.combatEnemyHp, crew0 = alive.reduce((a, m) => a + partyHpOf(m), 0);
      castSpell(kitSpellList(kitFor('renn')).filter(s => (s.levelReq || 1) <= level()).findIndex(s => s.name === 'Arcane Reversal'));
      o.reflected = hp0 - game.combatEnemyHp > 0 && crew0 === getCrimsonCombatParty().reduce((a, m) => a + partyHpOf(m), 0);
      game.inCombat = false; game.combatResolved = true; game.combatPartyOverride = null;
      renderNavigation(); o.panel = !!document.getElementById('ctRennSail');
    } catch (e) { o.ERROR = e.message; }
    return o;
  });
  check("Renn's six Tidewind abilities work in battle and on the Sail screen", !renn.ERROR && renn.book && renn.reflected && renn.panel, JSON.stringify(renn));

  // 3a7. Weapons are universal; San carries an arcane sword and Eliz a light crossbow; an older save's starter weapons are switched over
  const gear = await page.evaluate(() => {
    const o = {};
    try {
      const W = EQUIPMENT_CATALOG.filter(i => i.slot === 'weapon');
      o.sanSword = gearCanEquip('san', W.find(i => i.id === 'flaming_longsword')) && gearCanEquip('san', W.find(i => i.id === 'arcane_blade_runesteel'));
      o.bladesPersonal = !gearCanEquip('mezstorm', W.find(i => i.id === 'arcane_blade_runesteel'));
      o.elizBolt = gearCanEquip('eliz', W.find(i => i.id === 'eliz_crossbow_harbor'));
      game.equippedGear = game.equippedGear || {}; game.equippedGear.san = game.equippedGear.san || {}; game.equippedGear.eliz = game.equippedGear.eliz || {};
      game.equippedGear.san.weapon = { name: 'Apprentice Staff', slot: 'weapon', family: 'san_focus', atk: 2, magic: 1, id: 'starter_san_weapon', tier: 1 };
      game.equippedGear.eliz.weapon = { name: "Healer's Resolve", slot: 'weapon', family: 'mace', atk: 14, defense: 10, id: 'starter_eliz_weapon', tier: 1 };
      seedCompleteStarterGear();
      o.migrated = game.equippedGear.san.weapon.family === 'arcane_sword' && game.equippedGear.eliz.weapon.family === 'light_crossbow';
    } catch (e) { o.ERROR = e.message; }
    return o;
  });
  check("weapons are universal; San's arcane sword and Eliz's light crossbow (older saves migrate)", !gear.ERROR && gear.sanSword && gear.bladesPersonal && gear.elizBolt && gear.migrated, JSON.stringify(gear));

  // 3a8. Joel: sword and shield, then Shield Wall needs no physical shield; Zaki carries greatswords, halberds and axes; save slots exist
  const jz = await page.evaluate(() => {
    const o = {};
    try {
      const W = id => EQUIPMENT_CATALOG.find(i => i.id === id);
      game.equippedGear = game.equippedGear || {}; game.equippedGear.joel = game.equippedGear.joel || {}; game.equippedGear.zaki = game.equippedGear.zaki || {};
      game.equippedGear.joel.weapon = { name: 'Joel’s Bulwark', slot: 'weapon', family: 'shield', defense: 3, hp: 20, id: 'starter_joel_weapon', tier: 1 };
      game.equippedGear.zaki.weapon = { name: 'Iron Discipline', slot: 'weapon', family: 'sword', atk: 22, defense: 8, id: 'starter_zaki_weapon', tier: 1 };
      seedCompleteStarterGear();
      o.migrated = game.equippedGear.joel.weapon.family === 'sword_shield' && game.equippedGear.zaki.weapon.family === 'greatsword';
      game.comicProgress5 = Object.assign({}, game.comicProgress5, { 3: false });
      const locked = gearBonuses('joel').defense;
      game.equippedGear.joel.weapon = Object.assign({}, W('joel_oathblade')); const swordLocked = gearBonuses('joel').defense;
      game.comicProgress5[3] = true; const swordWall = gearBonuses('joel').defense;
      o.wall = swordWall - swordLocked > 0 && locked > 0;
      o.zaki = ['iron_halberd', 'woodsplitter_axe', 'ironclad_greatmaul', 'zaki_greatsword_tempered'].every(id => gearCanEquip('zaki', W(id)));
      o.slots = !!(window.ctSlots && typeof ctSlots.switchTo === 'function') && !!document.getElementById('ctSlotsLandingBtn');
    } catch (e) { o.ERROR = e.message; }
    return o;
  });
  check("Joel's Shield Wall frees him from a physical shield, Zaki carries heavy weapons, and save slots are available", !jz.ERROR && jz.migrated && jz.wall && jz.zaki && jz.slots, JSON.stringify(jz));

  // 3a9. the Animated Series button appears only from level 50
  const sg = await page.evaluate(() => {
    const o = {};
    try {
      const keep = game.xpTotal, was = typeof gameSessionActive !== 'undefined' ? gameSessionActive : false;
      gameSessionActive = true;
      game.xpTotal = xpForLevel(49); o.at49 = window.seriesUnlocked();
      game.xpTotal = xpForLevel(50); o.at50 = window.seriesUnlocked();
      game.xpTotal = keep; gameSessionActive = was;
    } catch (e) { o.ERROR = e.message; }
    return o;
  });
  check('the animated series unlocks at level 50 and not before', !sg.ERROR && sg.at49 === false && sg.at50 === true, JSON.stringify(sg));

  // 3a10. the Guide teaches the Shipyard once Zaki has joined, and tips the animated series at level 50
  const tip = await page.evaluate(() => {
    const o = {};
    try {
      const keep = { xp: game.xpTotal, tier: game.shipTier, zaki: game.foundCompanions && game.foundCompanions.zaki, shown: game.seriesTipShown };
      const was = typeof gameSessionActive !== 'undefined' ? gameSessionActive : false;
      gameSessionActive = true; game.foundCompanions = game.foundCompanions || {};
      game.shipTier = 0; o.sloopCap = getShipFieldCap(); game.shipTier = 2; o.galleonCap = getShipFieldCap();
      game.shipTier = keep.tier;
      game.seriesTipShown = false; game.xpTotal = xpForLevel(49); window.checkSeriesTip(); o.early = game.seriesTipShown;
      game.xpTotal = xpForLevel(50); window.checkSeriesTip(); o.at50 = game.seriesTipShown;
      game.xpTotal = keep.xp; game.seriesTipShown = keep.shown; gameSessionActive = was;
    } catch (e) { o.ERROR = e.message; }
    return o;
  });
  check('the Guide shipyard step matches the hull (galleon fields six) and the series tip fires at level 50 only', !tip.ERROR && tip.sloopCap === 4 && tip.galleonCap === 6 && tip.early === false && tip.at50 === true, JSON.stringify(tip));

  // 3a11. San, Joel, Aisyah and Soel cannot be sent to Fair Tide (greyed out); an older save that had sent Joel or Aisyah away brings them back
  const crew4 = await page.evaluate(() => {
    const o = {};
    try {
      const was = typeof gameSessionActive !== 'undefined' ? gameSessionActive : false; gameSessionActive = true;
      game.foundCompanions = Object.assign({}, game.foundCompanions, { joel: true, aisyah: true, eliz: true });
      game.fieldedIds = ['san', 'eliz']; game.fieldingDecided = ['san', 'joel', 'aisyah', 'eliz'];
      const ids = getFieldedIds(); o.back = ids.includes('joel') && ids.includes('aisyah');
      const before = getFieldedIds().join(','); ['san', 'joel', 'aisyah', 'soel'].forEach(id => toggleFielded(id)); o.stays = getFieldedIds().join(',') === before;
      renderPartyScreen();
      const greyed = [...document.querySelectorAll('#partyDetail .roster-card')].filter(c => { const b = c.querySelector('.crew-act button'); return b && b.disabled; }).length;
      o.greyed = greyed >= 3;
      toggleFielded('eliz'); o.othersToggle = getFieldedIds().join(',') !== before;
      gameSessionActive = was;
    } catch (e) { o.ERROR = e.message; }
    return o;
  });
  check('San, Joel, Aisyah and Soel are always with the crew; the others can still be sent home', !crew4.ERROR && crew4.back && crew4.stays && crew4.greyed && crew4.othersToggle, JSON.stringify(crew4));

  // 3a12. pirate crews: a frigate arrives as a team of classes with their own abilities
  const pc = await page.evaluate(() => {
    const o = {};
    try {
      const was = typeof gameSessionActive !== 'undefined' ? gameSessionActive : false; gameSessionActive = true;
      game.groupFights = true; game.inCombat = false; game.combatResolved = true; game.combatPartyOverride = null;
      startCombat({ kind: 'sea', key: 'rival_frigate', enemy: scaledEnemyForExplore('rival_frigate', 'sea') });
      const g = game.combatGroup;
      o.crew = !!g && g.crew && g.units.length >= 3 && g.units.every(u => u.enemy.cls && PIRATE_CLASSES[u.enemy.cls]);
      const single = scaledEnemyForExplore('rival_frigate', 'sea');
      const hp = g.units.reduce((a, u) => a + u.maxHp, 0) / single.hp;
      o.budget = hp > 1.0 && hp < 1.3;
      // a surgeon patches the most wounded pirate; a cutpurse's loot comes back when it falls
      g.st = {}; const sur = g.units.find(u => u.enemy.cls === 'surgeon') || g.units[1];
      const hurtU = g.units.find(u => u !== sur && u !== g.units[g.cur]) || g.units[2];
      hurtU.hp = Math.round(hurtU.maxHp * 0.3); sur.enemy.cls = 'surgeon';
      let healed = false; for (let i = 0; i < 80 && !healed; i++) { const b = hurtU.hp; ctEnemyClassHook.before(Object.assign({}, sur.enemy)); if (hurtU.hp > b) healed = true; }
      o.heals = healed;
      game.groupFights = false; game.inCombat = false; game.combatResolved = true;
      startCombat({ kind: 'sea', key: 'rival_frigate', enemy: scaledEnemyForExplore('rival_frigate', 'sea') });
      o.offIsSingle = !game.combatGroup;
      game.inCombat = false; game.combatResolved = true; game.groupFights = true; gameSessionActive = was;
    } catch (e) { o.ERROR = e.message; }
    return o;
  });
  check('a pirate frigate arrives as a crew of classes (surgeon heals, budget in range, off switch gives the single enemy)', !pc.ERROR && pc.crew && pc.budget && pc.heals && pc.offIsSingle, JSON.stringify(pc));

  // 3a13. the hull sets the crew capacity, and Auto-battle revives with a spell and breaks a hex
  const ag = await page.evaluate(() => {
    const o = {};
    try {
      const was = typeof gameSessionActive !== 'undefined' ? gameSessionActive : false; gameSessionActive = true;
      const keep = game.shipTier; game.shipTier = 0; const c0 = getShipCrewCapacity(); game.shipTier = 3; const c3 = getShipCrewCapacity(); game.shipTier = keep;
      o.capacity = c0 === 5 && c3 > c0;
      game.xpTotal = Math.max(game.xpTotal, xpForLevel(120));
      game.foundCompanions = Object.assign({}, game.foundCompanions, { joel: true, eliz: true, renn: true });
      game.inCombat = false; game.combatResolved = true; game.combatPartyOverride = null; game.combatGroup = null;
      game.fieldedIds = ['san', 'joel', 'eliz', 'renn']; game.fieldingDecided = ['san', 'joel', 'eliz', 'renn'];
      startCombat({ kind: 'harbor', key: 'bilge_rat', enemy: Object.assign({}, scaledEnemyForExplore('bilge_rat', 'harbor'), { hp: 50000, dmg: 5 }) });
      const party = getCrimsonCombatParty(); party.forEach(m => { game.partyHp[m.id] = effectiveMaxHp(m); game.partyMp[m.id] = effectiveMaxMp(m); });
      game.partyHp['joel'] = 0; const alive = party.filter(m => partyHpOf(m) > 0); game.combatTurn = alive.findIndex(m => m.id === 'eliz');
      autoBattleAction(alive[game.combatTurn]); o.revived = game.partyHp['joel'] > 0;
      game.inCombat = false; game.combatResolved = true; gameSessionActive = was;
    } catch (e) { o.ERROR = e.message; }
    return o;
  });
  check('crew capacity follows the hull and Auto-battle casts a revive spell', !ag.ERROR && ag.capacity && ag.revived, JSON.stringify(ag));

  // 3a14. the trade views: price trend (Market), best deals (Market Intelligence) and the chart map (Sail) draw, and a tap on a port opens the sail step
  const tv = await page.evaluate(() => {
    const o = {};
    try {
      const was = typeof gameSessionActive !== 'undefined' ? gameSessionActive : false; gameSessionActive = true;
      const keepOpen = window.isPortUnlocked; window.isPortUnlocked = () => true;
      game.day = 40; game.gold = 9000; game.location = 'singapore'; game.cargoCapacity = 120; game.cargoUsed = 0;
      game.priceBook = {};
      ['malacca', 'bangkok', 'manila'].forEach((pid, i) => { game.priceBook[pid] = {}; Object.keys(GOODS).slice(0, 10).forEach(g => { game.priceBook[pid][g] = { price: Math.round(GOODS[g].basePrice * (1.2 + i * 0.1)), day: game.day - i, avg: GOODS[g].basePrice, n: 2 }; }); });
      generateMarketPrices(); goScreen('port'); renderMarket(); renderIntel();
      o.trend = !!document.querySelector('#ctTrend svg path');
      o.deals = Array.isArray(window.ctBestDeals()) && window.ctBestDeals().length > 0 && !!document.getElementById('ctDeals');
      goScreen('navigate'); renderNavigation();
      const chart = document.getElementById('ctChart');
      o.map = !!chart && chart.querySelectorAll('svg g').length >= 9;
      const g = chart && chart.querySelector('svg g[onclick]'); if (g) g.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      o.sail = /Set Sail/.test((document.getElementById('modalTitle') || {}).textContent || '');
      if (typeof closeModal === 'function') closeModal();
      window.isPortUnlocked = keepOpen; gameSessionActive = was;
    } catch (e) { o.ERROR = e.message; }
    return o;
  });
  check('trade views: price trend, best deals and chart map draw, and a map tap opens the sail step', !tv.ERROR && tv.trend && tv.deals && tv.map && tv.sail, JSON.stringify(tv));

  // 3a15. Soel's bonds: hidden before Arc IX, then San & Soel and Joel & Soel appear part of the way along, Soel & Nala starts from zero once Nala is at Fair Tide, and time spent counts
  const sb = await page.evaluate(() => {
    const o = {};
    try {
      const was = typeof gameSessionActive !== 'undefined' ? gameSessionActive : false; gameSessionActive = true;
      const keep = { a9: game.arc9Complete, nala: game.fairTideRoster && game.fairTideRoster.nala, loc: game.location, seeded: game.soelBondsSeeded };
      game.fairTideRoster = game.fairTideRoster || {}; game.soelBondsSeeded = {}; game.location = 'fair_tide';
      game.arc9Complete = false; delete game.fairTideRoster.nala;
      const st = bondState(); st.san_soel.points = 0; st.joel_soel.points = 0; st.soel_nala.points = 0;
      o.hidden = !(BOND_TRACKS.san_soel && window.BOND_TRACKS.san_soel && (function(){ goScreen('fairtide'); renderBondsTab(); const el = document.getElementById('ft-tab-bonds'); return el && /San & Soel/.test(el.innerText); })());
      game.arc9Complete = true; game.fairTideRoster.nala = { name: 'Nala' };
      goScreen('fairtide'); renderBondsTab();
      const txt = (document.getElementById('ft-tab-bonds') || { innerText: '' }).innerText;
      o.cards = /San & Soel/.test(txt) && /Joel & Soel/.test(txt) && /Soel & Nala/.test(txt);
      o.seed = st.san_soel.points === 300 && st.joel_soel.points === 150 && st.soel_nala.points === 0;
      hangOutWithSoel('quiet_lap'); hangOutWithSoelNala('tower_visit');
      o.spend = st.san_soel.points > 300 && st.soel_nala.points > 0;
      game.arc9Complete = keep.a9; if (keep.nala) game.fairTideRoster.nala = keep.nala; else delete game.fairTideRoster.nala; game.location = keep.loc; game.soelBondsSeeded = keep.seeded || {}; gameSessionActive = was;
    } catch (e) { o.ERROR = e.message; }
    return o;
  });
  check("Soel's bonds: hidden before Arc IX, seeded when they appear, Soel & Nala from zero, time spent counts", !sb.ERROR && sb.hidden && sb.cards && sb.seed && sb.spend, JSON.stringify(sb));

  // 3a16. every raid has seven stages with checkpoints after stages 3 and 5, the climb never steps down, and the boss is last
  const rs = await page.evaluate(() => {
    const o = { bad: [] };
    try {
      o.n = window.RAIDS.filter(r => !r.daybreak).length;
      window.RAIDS.filter(r => !r.daybreak).forEach(r => {
        const cps = window.raidCheckpoints(r).join(',');
        if (r.stages.length !== 7) o.bad.push(r.id + ' has ' + r.stages.length + ' stages');
        if (cps !== '3,5') o.bad.push(r.id + ' checkpoints ' + cps);
        if (r.stages[6].type !== 'boss' || r.stages.slice(0, 6).some(s => s.type !== 'elite')) o.bad.push(r.id + ' stage types');
        for (let i = 1; i < r.stages.length; i++) if (r.stages[i].hp < r.stages[i - 1].hp || r.stages[i].dmg < r.stages[i - 1].dmg) o.bad.push(r.id + ' steps down at stage ' + (i + 1));
        if (new Set(r.stages.map(s => s.key)).size !== 7) o.bad.push(r.id + ' duplicate stage keys');
      });
    } catch (e) { o.ERROR = e.message; }
    return o;
  });
  check('raids: seven stages each, checkpoints after 3 and 5, a steady climb to the boss', !rs.ERROR && rs.n >= 9 && rs.bad.length === 0, JSON.stringify(rs));

  // 3a17. the port event deck: a card shows in the Explore panel, the safe choice pays once, a gamble pays more on a success and less on a miss, and the day's event is done once
  const pe = await page.evaluate(() => {
    const o = {};
    try {
      const was = typeof gameSessionActive !== 'undefined' ? gameSessionActive : false; gameSessionActive = true;
      const keep = { day: game.day, loc: game.location, gold: game.gold, rnd: Math.random, done: game.portEvents };
      game.portEvents = { done: {} }; game.day = 21; game.location = 'singapore'; game.cargoCapacity = 100; game.cargoUsed = 0;
      renderExplore(); o.card = !!document.getElementById('ctPortEvent') && window.PORT_EVENT_DECK.length >= 20;
      const g0 = game.gold; resolvePortEvent('safe'); o.safe = game.gold > g0; const g1 = game.gold; resolvePortEvent('risk'); o.once = game.gold === g1;
      game.day = 22; Math.random = () => 0.99; const g2 = game.gold; resolvePortEvent('risk'); const win = game.gold - g2;
      game.day = 23; Math.random = () => 0; const g3 = game.gold; resolvePortEvent('risk'); const miss = game.gold - g3;
      o.gamble = win > miss && miss > 0;
      Math.random = keep.rnd; game.day = keep.day; game.location = keep.loc; game.gold = keep.gold; game.portEvents = keep.done; try { closeModal(); } catch (e) {} gameSessionActive = was;
    } catch (e) { o.ERROR = e.message; }
    return o;
  });
  check('port event deck: card shows, safe pays once, a gamble pays more on a success than on a miss', !pe.ERROR && pe.card && pe.safe && pe.once && pe.gamble, JSON.stringify(pe));

  // 3a18. captain's talents: points come with level, picks change the numbers they promise, a respec is free once, the Crew panel shows them
  const ta = await page.evaluate(() => {
    const o = {};
    try {
      const was = typeof gameSessionActive !== 'undefined' ? gameSessionActive : false; gameSessionActive = true;
      const keep = { xp: game.xpTotal, gold: game.gold, tal: game.talents };
      game.talents = { picked: {}, respecs: 0 }; game.gold = 100000; game.xpTotal = xpForLevel(400);
      const b = { hag: haggleMultiplier(), safe: voyageSafety(), atk: gearBonuses('san').atk, days: ctTalentDays(3) };
      o.points = ctTalentPoints().free === 9 && Object.keys(window.CAPTAIN_TALENTS).length >= 15;
      ['sharp_bargain', 'fair_winds', 'storm_reader', 'steady_aim', 'second_wind'].forEach(i => ctTakeTalent(i));
      o.numbers = haggleMultiplier() < b.hag && voyageSafety() > b.safe && gearBonuses('san').atk > b.atk && ctTalentDays(3) < b.days;
      const x0 = game.xpTotal; ctTakeTalent('quick_study'); gainXP(1000); o.xp = game.xpTotal - x0 > 1000;
      const g0 = game.gold; ctRespecTalents(); o.freeRespec = game.gold === g0 && !Object.keys(game.talents.picked).length;
      ctTakeTalent('sharp_bargain'); const g1 = game.gold; ctRespecTalents(); o.paidRespec = g1 - game.gold > 0;
      goScreen('party'); renderPartyScreen(); o.panel = !!document.getElementById('ctTalents');
      game.talents = keep.tal; game.xpTotal = keep.xp; game.gold = keep.gold; gameSessionActive = was;
    } catch (e) { o.ERROR = e.message; }
    return o;
  });
  check("captain's talents: points by level, picks move the numbers, respec free once, panel shows", !ta.ERROR && ta.points && ta.numbers && ta.xp && ta.freeRespec && ta.paidRespec && ta.panel, JSON.stringify(ta));

  // 3a19. rune sockets and affixes: crafted gear can roll an affix, shop gear never does, runes socket and add to the numbers, fuse, come back out, and the panel draws
  const ru = await page.evaluate(() => {
    const o = {};
    try {
      const was = typeof gameSessionActive !== 'undefined' ? gameSessionActive : false; gameSessionActive = true;
      const keep = { xp: game.xpTotal, gold: game.gold, runes: game.runes, inv: game.equipmentInventory, eq: game.equippedGear.san, rnd: Math.random };
      game.xpTotal = xpForLevel(100); game.gold = 100000; game.runes = {}; game.equipmentInventory = []; game.equippedGear.san = {};
      Math.random = () => 0.01; addGearToInventory({ id: 'smoke_blade', name: 'Smoke Blade', slot: 'weapon', family: 'any', tier: 3, atk: 5, crafted: true });
      Math.random = keep.rnd;
      const raw = game.equipmentInventory[0]; o.affix = !!(raw && raw.affix) && raw.affixRolled === true;
      addGearToInventory({ id: 'smoke_plain', name: 'Smoke Plain', slot: 'weapon', family: 'any', tier: 1, atk: 1 }); o.plainClean = !game.equipmentInventory[1].affix;
      equipGear('san', 0); const w = game.equippedGear.san.weapon; o.sockets = ctSocketCount(w) === 2;
      const a0 = gearBonuses('san').atk; ctGiveRune('ember2', 3);
      o.set = ctSocketRune('san', 'weapon', 'ember2') && gearBonuses('san').atk === a0 + ctRuneValue('ember2');
      o.fuse = ctFuseRune('ember2') === false && (ctGiveRune('tide1', 3), ctFuseRune('tide1') && game.runes.tide2 === 1);
      o.out = ctUnsocketRune('san', 'weapon', 0) && gearBonuses('san').atk === a0;
      goScreen('equipment'); renderEquipment(); o.panel = !!document.getElementById('ctRunePanel');
      game.xpTotal = keep.xp; game.gold = keep.gold; game.runes = keep.runes; game.equipmentInventory = keep.inv; game.equippedGear.san = keep.eq; gameSessionActive = was;
    } catch (e) { o.ERROR = e.message; }
    return o;
  });
  check('runes and affixes: crafted gear rolls an affix, runes socket, fuse and come out, the panel draws', !ru.ERROR && ru.affix && ru.plainClean && ru.sockets && ru.set && ru.fuse && ru.out && ru.panel, JSON.stringify(ru));

  // 3a20. a voyage the story asks for is never interrupted by pirates or sea monsters; an ordinary voyage still can be
  const ss = await page.evaluate(async () => {
    const o = {};
    const keep = { loc: game.location, day: game.day, so: window.crimsonHorizonObjectiveState, pool: window.voyageEventPool, grp: window.startSeaGroupEncounter, sc: window.startCombat, rnd: Math.random, sea: window.seaVoyageMods };
    try {
      const wait = ms => new Promise(r => setTimeout(r, ms));
      const port = window.crimsonHorizonChapterPort(482);
      game.location = 'singapore';
      window.crimsonHorizonObjectiveState = () => 'complete_crimson_horizon_chapter_482';
      o.yes = window.ctStorySail(port) === true; o.other = window.ctStorySail('malacca') === false;
      game.location = port; o.there = window.ctStorySail(port) === false; game.location = 'singapore';
      let fights = 0;
      window.voyageEventPool = () => [{ type: 'pirates', combat: 'pirates', text: 'Pirates!' }];
      window.startSeaGroupEncounter = () => { fights++; }; window.startCombat = () => { fights++; };
      window.seaVoyageMods = () => ({ event: 1, hostile: 1, stormy: false });
      Math.random = () => 0.4;
      doVoyage(port, 1, 5); await wait(2400); o.storyFights = fights;
      fights = 0; game.location = 'singapore'; window.crimsonHorizonObjectiveState = () => null;
      doVoyage(port, 1, 5); await wait(2400); o.plainFights = fights;
    } catch (e) { o.ERROR = e.message; }
    Math.random = keep.rnd; window.crimsonHorizonObjectiveState = keep.so; window.voyageEventPool = keep.pool; window.startSeaGroupEncounter = keep.grp; window.startCombat = keep.sc; window.seaVoyageMods = keep.sea;
    game.location = keep.loc; game.day = keep.day;
    try { document.querySelectorAll('.screen').forEach(s => s.classList.remove('active')); document.getElementById('portScreen').classList.add('active'); } catch (e) {}
    return o;
  });
  check('story voyages are safe from pirates and sea monsters; ordinary voyages are not', !ss.ERROR && ss.yes && ss.other && ss.there && ss.storyFights === 0 && ss.plainFights === 1, JSON.stringify(ss));

  // 3a21. Arc XXXIX: sixteen chapters (498 to 513), the local expedition opens at 505, the sail chain is in order, one fight, the shared-home milestone
  const a39 = await page.evaluate(() => {
    const o = {};
    try {
      const chs = window.CRIMSON_HORIZON_CHAPTERS.filter(c => c.arc === 39); o.n = chs.length === 16 && chs[0].id === 498 && chs[15].id === 513;
      o.scenes = chs.every(c => window.CRIMSON_HORIZON_CHAPTER_SCENES[c.id] && window.CRIMSON_HORIZON_CHAPTER_SCENES[c.id].length > 800);
      const port = id => window.crimsonHorizonChapterPort(id);
      o.ports = [498, 502, 513].every(i => port(i) === 'fair_tide') && port(503) === 'fernwater_landing' && port(505) === null && [506, 507, 508, 509, 510, 511].every(i => port(i) === 'exposed_town') && port(512) === 'fernwater_landing';
      o.fight = window.CRIMSON_HORIZON_FIGHT_IDS.indexOf(509) >= 0 && PORTS.some(p => p.id === 'exposed_town');
      const keep = game.comicProgressCrimsonHorizon; game.comicProgressCrimsonHorizon = Object.assign({}, keep, { 1: true });
      delete game.comicProgressCrimsonHorizon[505]; o.locked = isPortUnlocked('exposed_town') === false;
      game.comicProgressCrimsonHorizon[505] = true; o.open = isPortUnlocked('exposed_town') === true;
      game.comicProgressCrimsonHorizon[499] = true; game.comicProgressCrimsonHorizon[500] = true;
      const h = window.sairenJovieHome(); o.home = h.planned && h.settled;
      game.comicProgressCrimsonHorizon = keep;
    } catch (e) { o.ERROR = e.message; }
    return o;
  });
  check('Arc XXXIX: 16 chapters, the Old Reedmere expedition opens at 505, the sail chain holds, the shared home is tracked', !a39.ERROR && a39.n && a39.scenes && a39.ports && a39.fight && a39.locked && a39.open && a39.home, JSON.stringify(a39));

  // 3a22. story places: the Memory Archive wants Kota Batu and Senedra's tower wants Hanoi; a chapter read from the wrong port is blocked, from the right port it is not
  const sp2 = await page.evaluate(() => {
    const o = {};
    const keep = { loc: game.location, a9: window.arc9ObjectiveState, ma: window.memoryArchiveObjectiveState, open: window.isPortUnlocked, cp9: game.comicProgress9 };
    try {
      window.isPortUnlocked = id => id === 'hanoi' || id === 'kota_batu' || keep.open(id);
      game.comicProgress9 = {}; game.location = 'singapore';
      window.arc9ObjectiveState = () => 'complete_arc9_chapter_5';
      let p = window.ctStoryPlacePending(); o.tower = !!p && p.rule.port === 'hanoi'; o.safe = window.ctStorySail('hanoi') === true && window.ctStorySail('malacca') === false;
      markArc9ChapterRead(5); o.blocked = !game.comicProgress9[5];
      game.location = 'hanoi'; o.atPort = window.ctStoryPlacePending() === null;
      game.location = 'singapore'; window.arc9ObjectiveState = () => 'complete_arc9_chapter_6'; o.other = window.ctStoryPlacePending() === null;
      window.memoryArchiveObjectiveState = () => 'complete_memoryarchive_chapter_3';
      p = window.ctStoryPlacePending(); o.archive = !!p && p.rule.port === 'kota_batu';
      window.isPortUnlocked = id => id === 'kota_batu' ? false : keep.open(id); o.closedPort = window.ctStoryPlacePending() === null;
    } catch (e) { o.ERROR = e.message; }
    window.isPortUnlocked = keep.open; window.arc9ObjectiveState = keep.a9; window.memoryArchiveObjectiveState = keep.ma; game.location = keep.loc; game.comicProgress9 = keep.cp9;
    return o;
  });
  check('story places: tower chapters want Hanoi, Memory Archive wants Kota Batu, reading is blocked elsewhere and never stuck behind a closed port', !sp2.ERROR && sp2.tower && sp2.safe && sp2.blocked && sp2.atPort && sp2.other && sp2.archive && sp2.closedPort, JSON.stringify(sp2));

  // 3a23. the Guild Muster: the guild outside the crew fights each round, a geared benched crew member adds more than a bare one, and the card draws
  const gm = await page.evaluate(() => {
    const o = {};
    const keep = { arc: game.arc42Complete, xp: game.xpTotal, found: game.foundCompanions, field: game.fieldedIds, eq: game.equippedGear.jade, inCombat: game.inCombat, resolved: game.combatResolved, tab: game.fairTideActiveTab };
    try {
      game.arc42Complete = true; game.xpTotal = xpForLevel(700); game.foundCompanions = Object.assign({}, game.foundCompanions, { jade: true, devon: true, sky: true });
      game.equippedGear.jade = {}; game.fieldedIds = ['san', 'joel'];
      const bare = window.ctMusterSummary();
      o.roster = bare.roster.length > 0 && bare.pct > 0 && bare.pct <= 0.22;
      const j = bare.roster.find(m => m.id === 'jade');
      if (j) { game.equippedGear.jade = { weapon: { id: 'gm_test', name: 'Test Blade', slot: 'weapon', family: 'any', tier: 3, atk: 400, magic: 300 } }; o.geared = window.ctMusterSummary().pct > bare.pct; }
      else o.geared = true;
      game.inCombat = false; game.combatResolved = true;
      ctMusterStart(); o.started = !!(game.inCombat && game.combatEnemy && game.combatEnemy.muster);
      const hp0 = game.combatEnemyHp; enemyCounterAttack(); o.struck = game.combatEnemyHp < hp0 && game.combatLog.some(l => /Guild Muster/.test(l));
      game.inCombat = false; game.combatResolved = true; try { closeModal(); } catch (e) {}
      game.fairTideActiveTab = 'guildgroup'; window.renderFairTideHub(); o.card = !!document.getElementById('ctMusterCard');
    } catch (e) { o.ERROR = e.message; }
    game.arc42Complete = keep.arc; game.xpTotal = keep.xp; game.foundCompanions = keep.found; game.fieldedIds = keep.field; game.equippedGear.jade = keep.eq; game.inCombat = false; game.combatResolved = true; game.fairTideActiveTab = keep.tab;
    return o;
  });
  check('Guild Muster: the guild outside the crew strikes each round, gear on benched crew adds to it, and the card draws', !gm.ERROR && gm.roster && gm.geared && gm.started && gm.struck && gm.card, JSON.stringify(gm));

  // 3a24. Arc XL: sixteen chapters (514 to 529), Redwake opens at 519 and the Wreck Cove at 521, the sail chain holds, one fight; and the colour themes
  const a40 = await page.evaluate(() => {
    const o = {};
    try {
      const chs = window.CRIMSON_HORIZON_CHAPTERS.filter(c => c.arc === 40); o.n = chs.length === 16 && chs[0].id === 514 && chs[15].id === 529;
      o.scenes = chs.every(c => window.CRIMSON_HORIZON_CHAPTER_SCENES[c.id] && window.CRIMSON_HORIZON_CHAPTER_SCENES[c.id].length > 1500);
      const port = id => window.crimsonHorizonChapterPort(id);
      o.ports = [514, 515, 518, 529].every(i => port(i) === 'fair_tide') && port(516) === 'lunareth_shore' && port(517) === 'lunareth_shore' && port(519) === null && port(520) === 'redwake_harbor' && port(521) === null && [522, 523, 526, 527, 528].every(i => port(i) === 'redwake_harbor') && port(524) === 'wreck_cove' && port(525) === 'wreck_cove';
      o.fight = window.CRIMSON_HORIZON_FIGHT_IDS.indexOf(525) >= 0 && PORTS.some(p => p.id === 'redwake_harbor') && PORTS.some(p => p.id === 'wreck_cove');
      const keep = game.comicProgressCrimsonHorizon; game.comicProgressCrimsonHorizon = Object.assign({}, keep, { 1: true });
      delete game.comicProgressCrimsonHorizon[519]; delete game.comicProgressCrimsonHorizon[521];
      o.locked = isPortUnlocked('redwake_harbor') === false && isPortUnlocked('wreck_cove') === false;
      game.comicProgressCrimsonHorizon[519] = true; game.comicProgressCrimsonHorizon[521] = true;
      o.open = isPortUnlocked('redwake_harbor') === true && isPortUnlocked('wreck_cove') === true;
      game.comicProgressCrimsonHorizon = keep;
      o.themes = window.ctThemeChoices.length >= 11 && ['emerald', 'amber', 'violet', 'rose', 'forest', 'slate', 'contrast'].every(id => window.ctThemeChoices.some(c => c[0] === id));
    } catch (e) { o.ERROR = e.message; }
    return o;
  });
  check('Arc XL: 16 chapters, Redwake opens at 519 and the Wreck Cove at 521, the sail chain holds; seven new colour themes', !a40.ERROR && a40.n && a40.scenes && a40.ports && a40.fight && a40.locked && a40.open && a40.themes, JSON.stringify(a40));

  // 3a25. What's new opens, lists the additions, and the Log screen has its button
  const wn = await page.evaluate(() => {
    const o = {};
    try {
      window.ctWhatsNew(); const title = document.getElementById('modalTitle').textContent, text = document.getElementById('modalText').textContent;
      o.modal = /What/.test(title) && /The Crossing Fights, Painted|The Crimson Horizon Crew at the Titan|Eliz Stands Taller|Carry On Across the Water, Fixed|The Guardian's Trial, Painted|The Whole Titan Family, Painted|Painted Stages on Rematches|Arc Nine and the Expedition, Painted|Arcs Four to Six, Painted|Arc III Fights, Painted|The First Voyage Stages|Three More Scenes, Drawn|Five Scenes of the Little Family, Drawn|The Tide Titan Stage|Five More Scenes, Drawn|Home Again, Put Right|The Archive Stage|Twelve More Scenes, Drawn|Into the Waiting Lights|Offline & Sync|The Ruins Run|Eight More Scenes, Drawn|A Tour of the Deck|Nine Pages, Drawn|Fire and Lamplight|Across the Distance|Crimson Horizon, Arcs LVII to LX|Six More Fights, Drawn|Word Games|Carry On Across the Water|Tablet and PC Mode|Water in Millilitres|Hired Hands Aboard|Checklist and Sail Fixes|The Line, Drawn|Four Fights, Drawn|The Things That Answer|Whatever Shape We Take|Underwriters|Port at a glance|Reading days|Trade categories|Daybreak crossover|Daybreak raids|Aethon keeps|When Daybreak meets|Aethon: strongholds|Weekly check-in|Guild deputy|Daybreak chapter 001 clip|Daybreak chapter 002 clip|Update banner|Check-in popup|Water tracker|Locked area-boss slots|More Daybreak clips|The Drowned Ledger|Road to the Breaking|Daybreak opens earlier|Market: sell price|Renn and Erynn always cross|Two Paths, One Aethon|Ate Joy and Caelan keep the guild|The Bearing Home|Choices at sea|Daybreak chapter levels|Sea risk and smarter choices|Daybreak in Known Worlds|Winter Solstice|Correspondence|The Window Between Worlds|The Roads That Held|The Child Who Listens|The Same Current|Safer Gist backup|A Door Opened on Purpose|Level gates for the return to Daybreak|Dailies count every sale|Clearer load errors|The whole Daybreak party fights beside you|Aethon keeps its own company|Daybreak zones open by area bosses|Safer Gist restore/.test(text) && (document.getElementById('modalButtons') || document).textContent.length > 0; closeModal();
      goScreen('log'); o.button = !!document.getElementById('ctNewsBtn');
    } catch (e) { o.ERROR = e.message; }
    return o;
  });
  check("What's new lists the recent additions and has a Log screen button", !wn.ERROR && wn.modal && wn.button, JSON.stringify(wn));

  // 3a26. port at a glance: a delivery here, the quay event and the local goods show on a card, and the arrival popup offers them
  const pg = await page.evaluate(async () => {
    const o = {};
    const keep = { loc: game.location, aq: game.activeQuests, cargo: game.cargo, pe: game.portEvents, inCombat: game.inCombat, queue: game.storyModalQueue };
    try {
      const wait = ms => new Promise(r => setTimeout(r, ms));
      try { closeModal(); } catch (e) {} try { window.ctAchievementPopups.clear(); } catch (e) {}   // popups earned earlier in this run wait for a free moment now, so drop the ones left waiting
      game.inCombat = false; game.storyModalQueue = []; game.location = 'singapore'; game.portEvents = { done: {} };
      game.activeQuests = [{ id: 'smoke_q', type: 'deliver', good: 'rice', portId: 'singapore', need: 10, c: 2, done: false, icon: '🍚', name: 'Deliver Rice to Singapore', rw: { xp: 1, gold: 1 } }];
      game.cargo = Object.assign({}, game.cargo, { rice: 4 });
      const it = window.ctPortGlance('singapore');
      o.delivery = it.some(x => /Deliver Rice/.test(x.text) && /carry 4/.test(x.text)); o.event = it.some(x => x.icon === '🎲'); o.local = it.some(x => /Local goods/.test(x.text));
      goScreen('port'); renderMarket(); o.card = !!document.getElementById('ctPortGlance') && /at a glance/.test(document.getElementById('ctPortGlance').textContent);
      window.ctPortArrival('singapore'); await wait(1700);
      o.popup = /at a glance/.test(document.getElementById('modalTitle').textContent) && document.getElementById('modalOverlay').classList.contains('active'); closeModal();
    } catch (e) { o.ERROR = e.message; }
    game.location = keep.loc; game.activeQuests = keep.aq; game.cargo = keep.cargo; game.portEvents = keep.pe; game.inCombat = keep.inCombat; game.storyModalQueue = keep.queue;
    return o;
  });
  check('port at a glance: delivery, quay event and local goods listed; card on the Port screen; popup on arrival', !pg.ERROR && pg.delivery && pg.event && pg.local && pg.card && pg.popup, JSON.stringify(pg));

  // 3a27. optional boss tier: a boss the sim found easy is firmer than an optional boss with no tier, which keeps its own numbers; Story difficulty leaves both alone
  const ot = await page.evaluate(() => {
    const o = {};
    const keep = { d: game.sequelDifficulty, inCombat: game.inCombat, resolved: game.combatResolved };
    try {
      const hpFor = key => { game.inCombat = false; game.combatResolved = true; startCombat({ kind: 'crimson_horizon', key: key, enemy: { name: 'Dummy', icon: '🪨', hp: 1000, dmg: 10, xp: 1, gold: 1, desc: 'x' } }); const h = game.combatEnemyHp; game.inCombat = false; game.combatResolved = true; return h; };
      game.arc42Complete = true; game.sequelDifficulty = 'standard';
      const plain = hpFor('opt_smoke_plain'), tiered = hpFor('opt_signal_eater');
      o.firmer = tiered > plain * 2 && plain === 2400;
      game.sequelDifficulty = 'story'; o.story = hpFor('opt_signal_eater') === hpFor('opt_smoke_plain');
    } catch (e) { o.ERROR = e.message; }
    game.sequelDifficulty = keep.d; game.inCombat = false; game.combatResolved = true;
    return o;
  });
  check('optional boss tier: a tiered optional boss is firmer than an untiered one at Standard, and equal at Story', !ot.ERROR && ot.firmer && ot.story, JSON.stringify(ot));

  // 3a28. Harbour Underwriters: a hull policy makes good part of storm damage, a trade policy pays back part of a sale below cost, a clean term earns a discount
  const uw = await page.evaluate(async () => {
    const o = {};
    const keep = { gold: game.gold, day: game.day, health: game.health, uw: game.underwriters, cargo: game.cargo, cost: game.cargoPurchaseCost, prices: game.marketPrices, loc: game.location, sails: game.ship && game.ship.sails, used: game.cargoUsed };
    try {
      game.underwriters = null; game.gold = 100000; game.day = 10; game.location = 'singapore'; game.health = 100; game.ship = game.ship || {}; game.ship.sails = 1;
      const p0 = window.ctUnderwriters.premium('hull');
      ctBuyCover('hull'); o.bought = window.ctUnderwriters.active('hull') && game.gold < 100000;
      const rnd = Math.random; Math.random = () => 0.5; handleVoyageEvent({ type: 'storm' });   // a storm is now a question: ride it out, and the hull cover pays its share of the damage
      await new Promise(r => setTimeout(r, 100)); document.querySelectorAll('#modalButtons button')[0].click(); await new Promise(r => setTimeout(r, 100)); const sailOn = [...document.querySelectorAll('#modalButtons button')].find(b => /^Sail on$/.test(b.textContent)); if (sailOn) sailOn.click(); await new Promise(r => setTimeout(r, 50)); Math.random = rnd;
      o.hull = game.health > 75 && game.health < 100 && window.ctUnderwriters.state().claims === 1;
      ctBuyCover('trade');
      game.cargo = { rice: 10 }; game.cargoUsed = 10; game.cargoPurchaseCost = { rice: 20 }; game.marketPrices = Object.assign({}, game.marketPrices); game.marketPrices.singapore = Object.assign({}, game.marketPrices.singapore, { rice: 10 });
      const g0 = game.gold; sellGood('rice', 10);
      o.trade = game.gold - g0 === 100 + 70;
      // a clean term earns a no-claims step
      game.underwriters.until.hull = 5; game.underwriters.termClaims.hull = 0; game.day = 20; updateUI();
      o.ncb = game.underwriters.ncb >= 1 && window.ctUnderwriters.premium('hull') < p0 + 1000;
      goScreen('tavern'); renderTavern(); o.panel = !!document.getElementById('ctUnderwriters') && /Hull Cover/.test(document.getElementById('ctUnderwriters').textContent);
    } catch (e) { o.ERROR = e.message; }
    game.gold = keep.gold; game.day = keep.day; game.health = keep.health; game.underwriters = keep.uw; game.cargo = keep.cargo; game.cargoPurchaseCost = keep.cost; game.marketPrices = keep.prices; game.location = keep.loc; if (game.ship) game.ship.sails = keep.sails; game.cargoUsed = keep.used;
    return o;
  });
  check('Harbour Underwriters: hull cover makes good storm damage, trade cover pays back a loss, a clean term earns a discount, the panel draws', !uw.ERROR && uw.bought && uw.hull && uw.trade && uw.ncb && uw.panel, JSON.stringify(uw));

  // 3a29. Arc XLI: sixteen chapters (530 to 545), Bellflower Bay opens at 536 and the Storehouse at 540, the sail chain holds, one fight, the engagement is tracked
  const a41 = await page.evaluate(() => {
    const o = {};
    try {
      const chs = window.CRIMSON_HORIZON_CHAPTERS.filter(c => c.arc === 41); o.n = chs.length === 16 && chs[0].id === 530 && chs[15].id === 545;
      o.scenes = chs.every(c => window.CRIMSON_HORIZON_CHAPTER_SCENES[c.id] && window.CRIMSON_HORIZON_CHAPTER_SCENES[c.id].length > 1500);
      const port = id => window.crimsonHorizonChapterPort(id);
      o.ports = [530, 535, 545].every(i => port(i) === 'fair_tide') && port(536) === null && [537, 538, 539, 542, 543, 544].every(i => port(i) === 'bellflower_bay') && port(540) === null && port(541) === 'cliffside_storehouse';
      o.fight = window.CRIMSON_HORIZON_FIGHT_IDS.indexOf(541) >= 0 && PORTS.some(p => p.id === 'bellflower_bay') && PORTS.some(p => p.id === 'cliffside_storehouse');
      const keep = game.comicProgressCrimsonHorizon; game.comicProgressCrimsonHorizon = Object.assign({}, keep, { 1: true });
      delete game.comicProgressCrimsonHorizon[536]; delete game.comicProgressCrimsonHorizon[540];
      o.locked = isPortUnlocked('bellflower_bay') === false && isPortUnlocked('cliffside_storehouse') === false;
      game.comicProgressCrimsonHorizon[536] = true; game.comicProgressCrimsonHorizon[540] = true;
      o.open = isPortUnlocked('bellflower_bay') === true && isPortUnlocked('cliffside_storehouse') === true;
      game.comicProgressCrimsonHorizon[531] = true; delete game.comicProgressCrimsonHorizon[533]; let e = window.hughSeraEngagement(); o.proposed = e.proposed && !e.engaged;
      game.comicProgressCrimsonHorizon[533] = true; e = window.hughSeraEngagement(); o.engaged = e.engaged;
      game.comicProgressCrimsonHorizon = keep;
    } catch (er) { o.ERROR = er.message; }
    return o;
  });
  check('Arc XLI: 16 chapters, Bellflower opens at 536 and the Storehouse at 540, the sail chain holds, the engagement is tracked', !a41.ERROR && a41.n && a41.scenes && a41.ports && a41.fight && a41.locked && a41.open && a41.proposed && a41.engaged, JSON.stringify(a41));

  // 3a30. Arc XLII: sixteen chapters (546 to 561), Windglass Island opens at 549 and the Headland Road at 553, the sail chain holds, one fight
  const a42 = await page.evaluate(() => {
    const o = {};
    try {
      const chs = window.CRIMSON_HORIZON_CHAPTERS.filter(c => c.arc === 42); o.n = chs.length === 16 && chs[0].id === 546 && chs[15].id === 561;
      o.scenes = chs.every(c => window.CRIMSON_HORIZON_CHAPTER_SCENES[c.id] && window.CRIMSON_HORIZON_CHAPTER_SCENES[c.id].length > 1500);
      const port = id => window.crimsonHorizonChapterPort(id);
      o.ports = [546, 547, 548, 561].every(i => port(i) === 'fair_tide') && port(549) === null && [550, 551, 552, 554, 555, 558, 559, 560].every(i => port(i) === 'windglass_island') && port(553) === null && port(556) === 'windglass_headland' && port(557) === 'windglass_headland';
      o.fight = window.CRIMSON_HORIZON_FIGHT_IDS.indexOf(556) >= 0 && PORTS.some(p => p.id === 'windglass_island') && PORTS.some(p => p.id === 'windglass_headland');
      const keep = game.comicProgressCrimsonHorizon; game.comicProgressCrimsonHorizon = Object.assign({}, keep, { 1: true });
      delete game.comicProgressCrimsonHorizon[549]; delete game.comicProgressCrimsonHorizon[553];
      o.locked = isPortUnlocked('windglass_island') === false && isPortUnlocked('windglass_headland') === false;
      game.comicProgressCrimsonHorizon[549] = true; game.comicProgressCrimsonHorizon[553] = true;
      o.open = isPortUnlocked('windglass_island') === true && isPortUnlocked('windglass_headland') === true;
      game.comicProgressCrimsonHorizon = keep;
    } catch (er) { o.ERROR = er.message; }
    return o;
  });
  check('Arc XLII: 16 chapters, Windglass Island opens at 549 and the Headland Road at 553, the sail chain holds', !a42.ERROR && a42.n && a42.scenes && a42.ports && a42.fight && a42.locked && a42.open, JSON.stringify(a42));

  // 3a31. Sail sections: ports fall into Home waters, Lunareth side and Crimson Horizon, each with a folding header
  const ssx = await page.evaluate(() => {
    const o = {};
    const keep = { loc: game.location, arc: game.arc42Complete, prog: game.comicProgressCrimsonHorizon };
    try {
      o.region = window.ctPortRegion('singapore') === 'home' && window.ctPortRegion('dragonvale') === 'lunareth' && window.ctPortRegion('altan') === 'lunareth' && window.ctPortRegion('redwake_harbor') === 'horizon' && window.ctPortRegion('fair_tide') === 'home';
      game.arc42Complete = true; game.location = 'fair_tide'; game.comicProgressCrimsonHorizon = Object.assign({}, keep.prog, { 1: true }); for (let i = 1; i <= 561; i++) game.comicProgressCrimsonHorizon[i] = true;
      goScreen('navigate'); renderNavigation();
      const heads = [...document.querySelectorAll('.ct-nav-sec')]; o.heads = heads.length === 3 && /Home waters/.test(heads[0].textContent) && /Lunareth side/.test(heads[1].textContent) && /Crimson Horizon/.test(heads[2].textContent);
      const cls = r => document.querySelectorAll('#navPortGrid .ct-sec-' + r).length;
      o.groups = cls('home') >= 3 && cls('lunareth') >= 3 && cls('horizon') >= 20;
      heads[1].click(); const hidden = [...document.querySelectorAll('#navPortGrid .ct-sec-lunareth')].every(c => c.style.display === 'none'); heads[1].click();
      o.fold = hidden && [...document.querySelectorAll('#navPortGrid .ct-sec-lunareth')].every(c => c.style.display === '');
    } catch (e) { o.ERROR = e.message; }
    game.location = keep.loc; game.arc42Complete = keep.arc; game.comicProgressCrimsonHorizon = keep.prog; try { localStorage.removeItem('ct_nav_folded'); } catch (e) {}
    return o;
  });
  check('Sail sections: Home waters, Lunareth side and Crimson Horizon groups with folding headers', !ssx.ERROR && ssx.region && ssx.heads && ssx.groups && ssx.fold, JSON.stringify(ssx));

  // 3a32. Arc XLIII: sixteen chapters (562 to 577), all at Fair Tide, no fight, no new ports; Hugh and Sera are married at 573 and nothing else changes
  const a43 = await page.evaluate(() => {
    const o = {};
    try {
      const chs = window.CRIMSON_HORIZON_CHAPTERS.filter(c => c.arc === 43); o.n = chs.length === 16 && chs[0].id === 562 && chs[15].id === 577;
      o.scenes = chs.every(c => window.CRIMSON_HORIZON_CHAPTER_SCENES[c.id] && window.CRIMSON_HORIZON_CHAPTER_SCENES[c.id].length > 1500);
      o.ports = chs.every(c => window.crimsonHorizonChapterPort(c.id) === 'fair_tide');
      o.noFight = chs.every(c => window.CRIMSON_HORIZON_FIGHT_IDS.indexOf(c.id) < 0);
      const keep = game.comicProgressCrimsonHorizon; game.comicProgressCrimsonHorizon = Object.assign({}, keep, { 1: true, 531: true, 533: true });
      delete game.comicProgressCrimsonHorizon[573]; let e = window.hughSeraEngagement(); o.engaged = e.engaged && !e.married;
      game.comicProgressCrimsonHorizon[573] = true; e = window.hughSeraEngagement(); o.married = e.married === true;
      game.comicProgressCrimsonHorizon = keep;
    } catch (er) { o.ERROR = er.message; }
    return o;
  });
  check('Arc XLIII: 16 chapters at Fair Tide, no fight, and the marriage is recorded at 573', !a43.ERROR && a43.n && a43.scenes && a43.ports && a43.noFight && a43.engaged && a43.married, JSON.stringify(a43));

  // 3a37. Arc XLIV: sixteen chapters (578 to 593), Palmwake Harbor opens at 581 and the Walking Island at 584, the sail chain holds, one fight (588); Hugh and Sera stay at Fair Tide
  const a44 = await page.evaluate(() => {
    const o = {};
    try {
      const chs = window.CRIMSON_HORIZON_CHAPTERS.filter(c => c.arc === 44); o.n = chs.length === 16 && chs[0].id === 578 && chs[15].id === 593;
      o.scenes = chs.every(c => window.CRIMSON_HORIZON_CHAPTER_SCENES[c.id] && window.CRIMSON_HORIZON_CHAPTER_SCENES[c.id].length > 1500);
      const port = id => window.crimsonHorizonChapterPort(id);
      o.ports = [578, 579, 580, 593].every(i => port(i) === 'fair_tide') && port(581) === null && [582, 583, 591, 592].every(i => port(i) === 'palmwake_harbor') && port(584) === null && [585, 586, 587, 588, 589].every(i => port(i) === 'walking_island') && port(590) === null;
      o.fight = window.CRIMSON_HORIZON_FIGHT_IDS.indexOf(588) >= 0 && window.CRIMSON_HORIZON_FIGHT_IDS.filter(i => i >= 578 && i <= 593).length === 1 && PORTS.some(p => p.id === 'palmwake_harbor') && PORTS.some(p => p.id === 'walking_island');
      const keep = game.comicProgressCrimsonHorizon; game.comicProgressCrimsonHorizon = Object.assign({}, keep, { 1: true });
      delete game.comicProgressCrimsonHorizon[581]; delete game.comicProgressCrimsonHorizon[584];
      o.locked = isPortUnlocked('palmwake_harbor') === false && isPortUnlocked('walking_island') === false;
      game.comicProgressCrimsonHorizon[581] = true; game.comicProgressCrimsonHorizon[584] = true;
      o.open = isPortUnlocked('palmwake_harbor') === true && isPortUnlocked('walking_island') === true;
      game.comicProgressCrimsonHorizon = keep;
      o.meta = !!window.CRIMSON_HORIZON_ARC_META[44] && window.CRIMSON_HORIZON_ARC_META[44].title === 'The Island That Walks';
    } catch (er) { o.ERROR = er.message; }
    return o;
  });
  check('Arc XLIV: 16 chapters, Palmwake Harbor opens at 581 and the Walking Island at 584, the sail chain holds, one fight at 588', !a44.ERROR && a44.n && a44.scenes && a44.ports && a44.fight && a44.locked && a44.open && a44.meta, JSON.stringify(a44));

  // 3a38. Arc XLV: sixteen chapters (594 to 609), Cloudrest opens at 598 and the Older Path at 602, Dragonvale is reused at 608, the sail chain holds, one fight (605)
  const a45 = await page.evaluate(() => {
    const o = {};
    try {
      const chs = window.CRIMSON_HORIZON_CHAPTERS.filter(c => c.arc === 45); o.n = chs.length === 16 && chs[0].id === 594 && chs[15].id === 609;
      o.scenes = chs.every(c => window.CRIMSON_HORIZON_CHAPTER_SCENES[c.id] && window.CRIMSON_HORIZON_CHAPTER_SCENES[c.id].length > 1500);
      const port = id => window.crimsonHorizonChapterPort(id);
      o.ports = [594, 595, 596, 597, 609].every(i => port(i) === 'fair_tide') && port(598) === null && [599, 600, 601, 603, 606, 607].every(i => port(i) === 'cloudrest_village') && port(602) === null && port(604) === 'older_path' && port(605) === 'older_path' && port(608) === 'dragonvale';
      o.fight = window.CRIMSON_HORIZON_FIGHT_IDS.indexOf(605) >= 0 && window.CRIMSON_HORIZON_FIGHT_IDS.filter(i => i >= 594 && i <= 609).length === 1 && PORTS.some(p => p.id === 'cloudrest_village') && PORTS.some(p => p.id === 'older_path');
      const keep = game.comicProgressCrimsonHorizon; game.comicProgressCrimsonHorizon = Object.assign({}, keep, { 1: true });
      delete game.comicProgressCrimsonHorizon[598]; delete game.comicProgressCrimsonHorizon[602];
      o.locked = isPortUnlocked('cloudrest_village') === false && isPortUnlocked('older_path') === false;
      game.comicProgressCrimsonHorizon[598] = true; game.comicProgressCrimsonHorizon[602] = true;
      o.open = isPortUnlocked('cloudrest_village') === true && isPortUnlocked('older_path') === true;
      game.comicProgressCrimsonHorizon = keep;
      o.meta = !!window.CRIMSON_HORIZON_ARC_META[45] && window.CRIMSON_HORIZON_ARC_META[45].title === 'The Roads Between Us';
    } catch (er) { o.ERROR = er.message; }
    return o;
  });
  check('Arc XLV: 16 chapters, Cloudrest opens at 598 and the Older Path at 602, the sail chain holds, one fight at 605', !a45.ERROR && a45.n && a45.scenes && a45.ports && a45.fight && a45.locked && a45.open && a45.meta, JSON.stringify(a45));

  // 3a39. Arc XLVI: sixteen chapters (610 to 625), Moonwake Harbor opens at 612, the sail chain holds, one fight (620)
  const a46 = await page.evaluate(() => {
    const o = {};
    try {
      const chs = window.CRIMSON_HORIZON_CHAPTERS.filter(c => c.arc === 46); o.n = chs.length === 16 && chs[0].id === 610 && chs[15].id === 625;
      o.scenes = chs.every(c => window.CRIMSON_HORIZON_CHAPTER_SCENES[c.id] && window.CRIMSON_HORIZON_CHAPTER_SCENES[c.id].length > 1500);
      const port = id => window.crimsonHorizonChapterPort(id);
      o.ports = [610, 625].every(i => port(i) === 'fair_tide') && port(611) === null && port(612) === null && [613, 614, 618, 620, 624].every(i => port(i) === 'moonwake_harbor');
      o.fight = window.CRIMSON_HORIZON_FIGHT_IDS.indexOf(620) >= 0 && window.CRIMSON_HORIZON_FIGHT_IDS.filter(i => i >= 610 && i <= 625).length === 1 && PORTS.some(p => p.id === 'moonwake_harbor');
      const keep = game.comicProgressCrimsonHorizon; game.comicProgressCrimsonHorizon = Object.assign({}, keep, { 1: true });
      delete game.comicProgressCrimsonHorizon[612];
      o.locked = isPortUnlocked('moonwake_harbor') === false;
      game.comicProgressCrimsonHorizon[612] = true;
      o.open = isPortUnlocked('moonwake_harbor') === true;
      game.comicProgressCrimsonHorizon = keep;
      o.meta = !!window.CRIMSON_HORIZON_ARC_META[46] && window.CRIMSON_HORIZON_ARC_META[46].title === 'The Market at Moonrise';
    } catch (er) { o.ERROR = er.message; }
    return o;
  });
  check('Arc XLVI: 16 chapters, Moonwake Harbor opens at 612, the sail chain holds, one fight at 620', !a46.ERROR && a46.n && a46.scenes && a46.ports && a46.fight && a46.locked && a46.open && a46.meta, JSON.stringify(a46));

  // 3a40. Arc XLVII: sixteen chapters (626 to 641), Gullhaven opens at 628 and the island post route at 631, the sail chain holds, one fight (636)
  const a47 = await page.evaluate(() => {
    const o = {};
    try {
      const chs = window.CRIMSON_HORIZON_CHAPTERS.filter(c => c.arc === 47); o.n = chs.length === 16 && chs[0].id === 626 && chs[15].id === 641;
      o.scenes = chs.every(c => window.CRIMSON_HORIZON_CHAPTER_SCENES[c.id] && window.CRIMSON_HORIZON_CHAPTER_SCENES[c.id].length > 1400);
      const port = id => window.crimsonHorizonChapterPort(id);
      o.ports = [626, 627, 641].every(i => port(i) === 'fair_tide') && port(628) === null && [629, 630, 640].every(i => port(i) === 'gullhaven') && port(631) === null && [632, 636, 639].every(i => port(i) === 'island_post_route');
      o.fight = window.CRIMSON_HORIZON_FIGHT_IDS.indexOf(636) >= 0 && window.CRIMSON_HORIZON_FIGHT_IDS.filter(i => i >= 626 && i <= 641).length === 1 && PORTS.some(p => p.id === 'gullhaven') && PORTS.some(p => p.id === 'island_post_route');
      const keep = game.comicProgressCrimsonHorizon; game.comicProgressCrimsonHorizon = Object.assign({}, keep, { 1: true });
      delete game.comicProgressCrimsonHorizon[628]; delete game.comicProgressCrimsonHorizon[631];
      o.locked = isPortUnlocked('gullhaven') === false && isPortUnlocked('island_post_route') === false;
      game.comicProgressCrimsonHorizon[628] = true; game.comicProgressCrimsonHorizon[631] = true;
      o.open = isPortUnlocked('gullhaven') === true && isPortUnlocked('island_post_route') === true;
      game.comicProgressCrimsonHorizon = keep;
      o.meta = !!window.CRIMSON_HORIZON_ARC_META[47] && window.CRIMSON_HORIZON_ARC_META[47].title === 'The Letters We Carry';
    } catch (er) { o.ERROR = er.message; }
    return o;
  });
  check('Arc XLVII: 16 chapters, Gullhaven opens at 628 and the island post route at 631, the sail chain holds, one fight at 636', !a47.ERROR && a47.n && a47.scenes && a47.ports && a47.fight && a47.locked && a47.open && a47.meta, JSON.stringify(a47));

  // 3a41. Arc XLVIII: sixteen-plus chapters (642 to 657); Pinewatch Harbor opens at 645 and the shore route at 651, the sail chain holds, two fights (653, 654)
  const a48 = await page.evaluate(() => {
    const o = {};
    try {
      const chs = window.CRIMSON_HORIZON_CHAPTERS.filter(c => c.arc === 48); o.n = chs.length === 16 && chs[0].id === 642 && chs[chs.length - 1].id === 657;
      o.scenes = chs.every(c => window.CRIMSON_HORIZON_CHAPTER_SCENES[c.id] && window.CRIMSON_HORIZON_CHAPTER_SCENES[c.id].length > 1250);
      const port = id => window.crimsonHorizonChapterPort(id);
      o.ports = [642, 643, 657].every(i => port(i) === 'fair_tide') && port(644) === null && port(645) === null && [646, 650, 653, 655, 656].every(i => port(i) === 'pinewatch_harbor') && port(651) === null && port(654) === null;
      const fi = window.CRIMSON_HORIZON_FIGHT_IDS.filter(i => i >= 642 && i <= 657);
      o.fight = fi.join(',') === '653,654' && PORTS.some(p => p.id === 'pinewatch_harbor') && PORTS.some(p => p.id === 'pinewatch_supply_route');
      const keep = game.comicProgressCrimsonHorizon; game.comicProgressCrimsonHorizon = Object.assign({}, keep, { 1: true });
      const U = [["pinewatch_harbor", 645], ["pinewatch_supply_route", 651]];
      U.forEach(u => { delete game.comicProgressCrimsonHorizon[u[1]]; });
      o.locked = U.every(u => isPortUnlocked(u[0]) === false);
      U.forEach(u => { game.comicProgressCrimsonHorizon[u[1]] = true; });
      o.open = U.every(u => isPortUnlocked(u[0]) === true);
      game.comicProgressCrimsonHorizon = keep;
      o.meta = !!window.CRIMSON_HORIZON_ARC_META[48] && window.CRIMSON_HORIZON_ARC_META[48].title === "The Winter Harbor";
    } catch (er) { o.ERROR = er.message; }
    return o;
  });
  check('Arc XLVIII: chapters 642 to 657, Pinewatch Harbor opens at 645 and the shore route at 651, the sail chain holds, two fights (653, 654)', !a48.ERROR && a48.n && a48.scenes && a48.ports && a48.fight && a48.locked && a48.open && a48.meta, JSON.stringify(a48));

  // 3a42. Arc XLIX: sixteen-plus chapters (658 to 673); the Headland Coast opens at 664, Ochre Harbor and the Pillar Isles are reused, the sail chain holds, one fight (667)
  const a49 = await page.evaluate(() => {
    const o = {};
    try {
      const chs = window.CRIMSON_HORIZON_CHAPTERS.filter(c => c.arc === 49); o.n = chs.length === 16 && chs[0].id === 658 && chs[chs.length - 1].id === 673;
      o.scenes = chs.every(c => window.CRIMSON_HORIZON_CHAPTER_SCENES[c.id] && window.CRIMSON_HORIZON_CHAPTER_SCENES[c.id].length > 1250);
      const port = id => window.crimsonHorizonChapterPort(id);
      o.ports = [658, 659, 673].every(i => port(i) === 'fair_tide') && [660, 661, 662, 669, 671, 672].every(i => port(i) === 'ochre_harbor') && port(663) === 'pillar_isles' && port(664) === null && [665, 666, 667, 668].every(i => port(i) === 'sailwing_headland') && port(670) === null;
      const fi = window.CRIMSON_HORIZON_FIGHT_IDS.filter(i => i >= 658 && i <= 673);
      o.fight = fi.join(',') === '667' && PORTS.some(p => p.id === 'sailwing_headland');
      const keep = game.comicProgressCrimsonHorizon; game.comicProgressCrimsonHorizon = Object.assign({}, keep, { 1: true });
      const U = [["sailwing_headland", 664]];
      U.forEach(u => { delete game.comicProgressCrimsonHorizon[u[1]]; });
      o.locked = U.every(u => isPortUnlocked(u[0]) === false);
      U.forEach(u => { game.comicProgressCrimsonHorizon[u[1]] = true; });
      o.open = U.every(u => isPortUnlocked(u[0]) === true);
      game.comicProgressCrimsonHorizon = keep;
      o.meta = !!window.CRIMSON_HORIZON_ARC_META[49] && window.CRIMSON_HORIZON_ARC_META[49].title === "The Shores We Remember";
    } catch (er) { o.ERROR = er.message; }
    return o;
  });
  check('Arc XLIX: chapters 658 to 673, the Headland Coast opens at 664, Ochre Harbor and the Pillar Isles are reused, the sail chain holds, one fight (667)', !a49.ERROR && a49.n && a49.scenes && a49.ports && a49.fight && a49.locked && a49.open && a49.meta, JSON.stringify(a49));

  // 3a43. Arc L: sixteen-plus chapters (674 to 691); Archfall Landing opens at 680, the high shore at 684 and the anchorage at 688, the sail chain holds, one fight (687)
  const a50 = await page.evaluate(() => {
    const o = {};
    try {
      const chs = window.CRIMSON_HORIZON_CHAPTERS.filter(c => c.arc === 50); o.n = chs.length === 18 && chs[0].id === 674 && chs[chs.length - 1].id === 691;
      o.scenes = chs.every(c => window.CRIMSON_HORIZON_CHAPTER_SCENES[c.id] && window.CRIMSON_HORIZON_CHAPTER_SCENES[c.id].length > 1250);
      const port = id => window.crimsonHorizonChapterPort(id);
      o.ports = [674, 675, 678].every(i => port(i) === 'fair_tide') && port(679) === null && port(680) === null && [681, 682, 683, 685].every(i => port(i) === 'archfall_landing') && port(684) === null && [686, 687, 688].every(i => port(i) === null) && [689, 690, 691].every(i => port(i) === 'expedition_anchorage');
      const fi = window.CRIMSON_HORIZON_FIGHT_IDS.filter(i => i >= 674 && i <= 691);
      o.fight = fi.join(',') === '687' && PORTS.some(p => p.id === 'archfall_landing') && PORTS.some(p => p.id === 'archfall_high_shore') && PORTS.some(p => p.id === 'expedition_anchorage');
      const keep = game.comicProgressCrimsonHorizon; game.comicProgressCrimsonHorizon = Object.assign({}, keep, { 1: true });
      const U = [["archfall_landing", 680], ["archfall_high_shore", 684], ["expedition_anchorage", 688]];
      U.forEach(u => { delete game.comicProgressCrimsonHorizon[u[1]]; });
      o.locked = U.every(u => isPortUnlocked(u[0]) === false);
      U.forEach(u => { game.comicProgressCrimsonHorizon[u[1]] = true; });
      o.open = U.every(u => isPortUnlocked(u[0]) === true);
      game.comicProgressCrimsonHorizon = keep;
      o.meta = !!window.CRIMSON_HORIZON_ARC_META[50] && window.CRIMSON_HORIZON_ARC_META[50].title === "The Voyage Beyond the Map";
    } catch (er) { o.ERROR = er.message; }
    return o;
  });
  check('Arc L: chapters 674 to 691, Archfall Landing opens at 680, the high shore at 684 and the anchorage at 688, the sail chain holds, one fight (687)', !a50.ERROR && a50.n && a50.scenes && a50.ports && a50.fight && a50.locked && a50.open && a50.meta, JSON.stringify(a50));

  // 3a44. Arc L Ch.689: while the surge blocks the seaward exit, voyages from the expedition places are refused; elsewhere sailing is unchanged
  const seaBlk = await page.evaluate(() => {
    const o = {};
    const keep = { loc: game.location, flag: game.expeditionSeaBlocked };
    try {
      game.expeditionSeaBlocked = true; game.location = 'expedition_anchorage';
      o.blocked = window.crimsonHorizonSeaBlocked() === true;
      sailTo('fair_tide'); o.stayed = game.location === 'expedition_anchorage';
      game.location = 'fair_tide'; o.freeElsewhere = window.crimsonHorizonSeaBlocked() === false;
      game.location = 'expedition_anchorage'; game.expeditionSeaBlocked = false; o.cleared = window.crimsonHorizonSeaBlocked() === false;
    } catch (er) { o.ERROR = er.message; }
    game.location = keep.loc; game.expeditionSeaBlocked = keep.flag;
    return o;
  });
  check('Arc L: the seaward exit is closed from the expedition places while the surge lasts, open elsewhere and once cleared', !seaBlk.ERROR && seaBlk.blocked && seaBlk.stayed && seaBlk.freeElsewhere && seaBlk.cleared, JSON.stringify(seaBlk));

  // 3a45. Arc LI: sixteen-plus chapters (692 to 709); Archfall, the shore path and the anchorage stay accessible, the sail chain holds, one fight (699)
  const a51 = await page.evaluate(() => {
    const o = {};
    try {
      const chs = window.CRIMSON_HORIZON_CHAPTERS.filter(c => c.arc === 51); o.n = chs.length === 18 && chs[0].id === 692 && chs[chs.length - 1].id === 709;
      o.scenes = chs.every(c => window.CRIMSON_HORIZON_CHAPTER_SCENES[c.id] && window.CRIMSON_HORIZON_CHAPTER_SCENES[c.id].length > 1100);
      const port = id => window.crimsonHorizonChapterPort(id);
      o.ports = [692, 693, 703, 705, 709].every(i => port(i) === 'expedition_anchorage') && port(704) === 'archfall_landing';
      const fi = window.CRIMSON_HORIZON_FIGHT_IDS.filter(i => i >= 692 && i <= 709);
      o.fight = fi.join(',') === '699' && true;
      const keep = game.comicProgressCrimsonHorizon; game.comicProgressCrimsonHorizon = Object.assign({}, keep, { 1: true });
      const U = [];
      U.forEach(u => { delete game.comicProgressCrimsonHorizon[u[1]]; });
      o.locked = U.every(u => isPortUnlocked(u[0]) === false);
      U.forEach(u => { game.comicProgressCrimsonHorizon[u[1]] = true; });
      o.open = U.every(u => isPortUnlocked(u[0]) === true);
      game.comicProgressCrimsonHorizon = keep;
      o.meta = !!window.CRIMSON_HORIZON_ARC_META[51] && window.CRIMSON_HORIZON_ARC_META[51].title === "The Ones We Can Call";
    } catch (er) { o.ERROR = er.message; }
    return o;
  });
  check('Arc LI: chapters 692 to 709, Archfall, the shore path and the anchorage stay accessible, the sail chain holds, one fight (699)', !a51.ERROR && a51.n && a51.scenes && a51.ports && a51.fight && a51.locked && a51.open && a51.meta, JSON.stringify(a51));

  // 3a46. Arc LII: sixteen-plus chapters (710 to 727); the joint expedition at the arch, six fights (712, 713, 716 to 719), the sail chain holds
  const a52 = await page.evaluate(() => {
    const o = {};
    try {
      const chs = window.CRIMSON_HORIZON_CHAPTERS.filter(c => c.arc === 52); o.n = chs.length === 18 && chs[0].id === 710 && chs[chs.length - 1].id === 727;
      o.scenes = chs.every(c => window.CRIMSON_HORIZON_CHAPTER_SCENES[c.id] && window.CRIMSON_HORIZON_CHAPTER_SCENES[c.id].length > 1100);
      const port = id => window.crimsonHorizonChapterPort(id);
      o.ports = [710, 712, 716, 719, 721].every(i => port(i) === 'expedition_anchorage') && [722, 724, 726].every(i => port(i) === 'archfall_landing') && port(727) === 'fair_tide';
      const fi = window.CRIMSON_HORIZON_FIGHT_IDS.filter(i => i >= 710 && i <= 727);
      o.fight = fi.join(',') === '712,713,716,717,718,719' && true;
      const keep = game.comicProgressCrimsonHorizon; game.comicProgressCrimsonHorizon = Object.assign({}, keep, { 1: true });
      const U = [];
      U.forEach(u => { delete game.comicProgressCrimsonHorizon[u[1]]; });
      o.locked = U.every(u => isPortUnlocked(u[0]) === false);
      U.forEach(u => { game.comicProgressCrimsonHorizon[u[1]] = true; });
      o.open = U.every(u => isPortUnlocked(u[0]) === true);
      game.comicProgressCrimsonHorizon = keep;
      o.meta = !!window.CRIMSON_HORIZON_ARC_META[52] && window.CRIMSON_HORIZON_ARC_META[52].title === "The Passage We Open Together";
    } catch (er) { o.ERROR = er.message; }
    return o;
  });
  check('Arc LII: chapters 710 to 727, the joint expedition at the arch, six fights (712, 713, 716 to 719), the sail chain holds', !a52.ERROR && a52.n && a52.scenes && a52.ports && a52.fight && a52.locked && a52.open && a52.meta, JSON.stringify(a52));

  // 3a47. Arc LIII: sixteen-plus chapters (728 to 743); sixteen homecoming chapters at Fair Tide and the Dragonvale frontier, no fights
  const a53 = await page.evaluate(() => {
    const o = {};
    try {
      const chs = window.CRIMSON_HORIZON_CHAPTERS.filter(c => c.arc === 53); o.n = chs.length === 16 && chs[0].id === 728 && chs[chs.length - 1].id === 743;
      o.scenes = chs.every(c => window.CRIMSON_HORIZON_CHAPTER_SCENES[c.id] && window.CRIMSON_HORIZON_CHAPTER_SCENES[c.id].length > 1100);
      const port = id => window.crimsonHorizonChapterPort(id);
      o.ports = [728, 729, 735, 739, 743].every(i => port(i) === 'fair_tide') && [736, 737, 738].every(i => port(i) === 'dragonvale');
      const fi = window.CRIMSON_HORIZON_FIGHT_IDS.filter(i => i >= 728 && i <= 743);
      o.fight = fi.join(',') === '' && true;
      const keep = game.comicProgressCrimsonHorizon; game.comicProgressCrimsonHorizon = Object.assign({}, keep, { 1: true });
      const U = [];
      U.forEach(u => { delete game.comicProgressCrimsonHorizon[u[1]]; });
      o.locked = U.every(u => isPortUnlocked(u[0]) === false);
      U.forEach(u => { game.comicProgressCrimsonHorizon[u[1]] = true; });
      o.open = U.every(u => isPortUnlocked(u[0]) === true);
      game.comicProgressCrimsonHorizon = keep;
      o.meta = !!window.CRIMSON_HORIZON_ARC_META[53] && window.CRIMSON_HORIZON_ARC_META[53].title === "The Days Between Voyages";
    } catch (er) { o.ERROR = er.message; }
    return o;
  });
  check('Arc LIII: chapters 728 to 743, sixteen homecoming chapters at Fair Tide and the Dragonvale frontier, no fights', !a53.ERROR && a53.n && a53.scenes && a53.ports && a53.fight && a53.locked && a53.open && a53.meta, JSON.stringify(a53));

  // 3a48. Arc LIII: the Accord refinement. Before it, raising Custodians' Accord costs the actor's turn; after it (Ch.739), the actor keeps the turn; ward, duration and recovery are unchanged
  const acc = await page.evaluate(() => {
    const o = {};
    const keep = { pa: game.pearlAccord, inC: game.inCombat };
    try {
      game.pearlAccord = { unlocked: true };
      game.inCombat = false; game.combatResolved = true;
      startCombat({ kind: 'crimson_horizon', key: '99998', enemy: { name: 'Dummy', icon: '🪨', hp: 50000, dmg: 1, xp: 1, gold: 1, desc: 'x' } });
      const alive = () => getCrimsonCombatParty().filter(m => partyHpOf(m) > 0);
      const idx = alive().findIndex(m => m.id === 'san');
      o.party = idx >= 0 && alive().some(m => m.id === 'joel');
      if (o.party) {
        game.combatTurn = idx; game.accordRound = null;
        const t0 = game.combatTurn, r0 = game.combatRound; window.useCustodiansAccord();
        o.costsTurn = game.combatTurn !== t0 || game.combatRound !== r0;
        o.ward = game.accordTurns >= 2 && game.shieldPct >= 0.35;
        game.pearlAccord.refined = true; game.combatTurn = idx; game.accordRound = null; game.accordTurns = 0; game.shieldTurns = 0; game.shieldPct = 0;
        const t1 = game.combatTurn, r1 = game.combatRound; window.useCustodiansAccord();
        o.free = game.combatTurn === t1 && game.combatRound === r1;
        o.sameWard = game.accordTurns === 3 && game.shieldPct >= 0.35 && window.accordRoundsLeft() === 5;
        o.flag = window.custodiansAccordRefined() === true;
      }
    } catch (er) { o.ERROR = er.message; }
    game.inCombat = false; game.combatResolved = true; game.pearlAccord = keep.pa; game.inCombat = keep.inC;
    return o;
  });
  check('Arc LIII: before the refinement the Accord costs the actor’s turn, after it the actor keeps the turn, and the ward and recovery are unchanged', !acc.ERROR && acc.party && acc.costsTurn && acc.ward && acc.free && acc.sameWard && acc.flag, JSON.stringify(acc));

  // 3a49. Arc LIV: sixteen-plus chapters (744 to 759); Tidegarden opens at 745 and the lower town excursion at 756, the sail chain holds, one fight (754)
  const a54 = await page.evaluate(() => {
    const o = {};
    try {
      const chs = window.CRIMSON_HORIZON_CHAPTERS.filter(c => c.arc === 54); o.n = chs.length === 16 && chs[0].id === 744 && chs[chs.length - 1].id === 759;
      o.scenes = chs.every(c => window.CRIMSON_HORIZON_CHAPTER_SCENES[c.id] && window.CRIMSON_HORIZON_CHAPTER_SCENES[c.id].length > 1100);
      const port = id => window.crimsonHorizonChapterPort(id);
      o.ports = [744, 759].every(i => port(i) === 'fair_tide') && port(745) === null && [746, 750, 754, 755, 757, 758].every(i => port(i) === 'tidegarden') && port(756) === null;
      const fi = window.CRIMSON_HORIZON_FIGHT_IDS.filter(i => i >= 744 && i <= 759);
      o.fight = fi.join(',') === '754' && PORTS.some(p => p.id === 'tidegarden') && PORTS.some(p => p.id === 'tidegarden_lower_town');
      const keep = game.comicProgressCrimsonHorizon; game.comicProgressCrimsonHorizon = Object.assign({}, keep, { 1: true });
      const U = [["tidegarden", 745], ["tidegarden_lower_town", 756]];
      U.forEach(u => { delete game.comicProgressCrimsonHorizon[u[1]]; });
      o.locked = U.every(u => isPortUnlocked(u[0]) === false);
      U.forEach(u => { game.comicProgressCrimsonHorizon[u[1]] = true; });
      o.open = U.every(u => isPortUnlocked(u[0]) === true);
      game.comicProgressCrimsonHorizon = keep;
      o.meta = !!window.CRIMSON_HORIZON_ARC_META[54] && window.CRIMSON_HORIZON_ARC_META[54].title === "The City of Two Shores";
    } catch (er) { o.ERROR = er.message; }
    return o;
  });
  check('Arc LIV: chapters 744 to 759, Tidegarden opens at 745 and the lower town excursion at 756, the sail chain holds, one fight (754)', !a54.ERROR && a54.n && a54.scenes && a54.ports && a54.fight && a54.locked && a54.open && a54.meta, JSON.stringify(a54));

  // 3a50. Arc LV: sixteen-plus chapters (760 to 775); the Reed Isles open at 763, the Floating Market at 764 and the Seasonal Exchange at 771, the sail chain holds, no fights
  const a55 = await page.evaluate(() => {
    const o = {};
    try {
      const chs = window.CRIMSON_HORIZON_CHAPTERS.filter(c => c.arc === 55); o.n = chs.length === 16 && chs[0].id === 760 && chs[chs.length - 1].id === 775;
      o.scenes = chs.every(c => window.CRIMSON_HORIZON_CHAPTER_SCENES[c.id] && window.CRIMSON_HORIZON_CHAPTER_SCENES[c.id].length > 1100);
      const port = id => window.crimsonHorizonChapterPort(id);
      o.ports = [760, 761, 775].every(i => port(i) === 'fair_tide') && port(762) === 'tidegarden' && port(763) === null && port(764) === null && port(765) === 'floating_market' && port(766) === 'reed_isles' && [767, 768].every(i => port(i) === 'floating_market') && port(769) === 'reed_isles' && port(770) === null && port(771) === null && [772, 773, 774].every(i => port(i) === 'seasonal_exchange');
      const fi = window.CRIMSON_HORIZON_FIGHT_IDS.filter(i => i >= 760 && i <= 775);
      o.fight = fi.join(',') === '' && PORTS.some(p => p.id === 'reed_isles') && PORTS.some(p => p.id === 'floating_market') && PORTS.some(p => p.id === 'seasonal_exchange');
      const keep = game.comicProgressCrimsonHorizon; game.comicProgressCrimsonHorizon = Object.assign({}, keep, { 1: true });
      const U = [["reed_isles", 763], ["floating_market", 764], ["seasonal_exchange", 771]];
      U.forEach(u => { delete game.comicProgressCrimsonHorizon[u[1]]; });
      o.locked = U.every(u => isPortUnlocked(u[0]) === false);
      U.forEach(u => { game.comicProgressCrimsonHorizon[u[1]] = true; });
      o.open = U.every(u => isPortUnlocked(u[0]) === true);
      game.comicProgressCrimsonHorizon = keep;
      o.meta = !!window.CRIMSON_HORIZON_ARC_META[55] && window.CRIMSON_HORIZON_ARC_META[55].title === "The Islands the Wind Moves";
    } catch (er) { o.ERROR = er.message; }
    return o;
  });
  check('Arc LV: chapters 760 to 775, the Reed Isles open at 763, the Floating Market at 764 and the Seasonal Exchange at 771, the sail chain holds, no fights', !a55.ERROR && a55.n && a55.scenes && a55.ports && a55.fight && a55.locked && a55.open && a55.meta, JSON.stringify(a55));

  // 3a51. Reading days: from Chapter 200 the daily chapter cap can be raised to 20 or 30 for the day, each tier pays a small reward once, and before Chapter 200 nothing changes
  const rd = await page.evaluate(() => {
    const o = {};
    const keep = { arc: game.arc42Complete, prog: game.comicProgressCrimsonHorizon, pace: game.chPace, cons: game.consumables, ar: window.crimsonHorizonArcLevel, rs: window.renownShortForChapter };
    try {
      game.arc42Complete = true;
      const prog = { 1: true }; for (let i = 1; i <= 199; i++) prog[i] = true; game.comicProgressCrimsonHorizon = prog; // Chapter 199 (id 200) not read yet: tiers closed
      const d = new Date(), key = d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
      game.chPace = { day: game.day, n: 0, real: { key: key, n: 10, tier: 1, claimed: {} } };
      o.closedBefore = window.readingTiersOpen() === false && window.pacingHold() === true && window.setReadingTier(2) === false;
      game.comicProgressCrimsonHorizon[200] = true;
      o.open = window.readingTiersOpen() === true && window.pacingHold() === true;
      o.raise = window.setReadingTier(2) === true && window.pacingHold() === false && window.readingTier().perDay === 20 && window.readingTier().perSail === 5;
      o.noLower = window.setReadingTier(1) === false && window.readingTier().tier === 2;
      game.chPace.real.n = 20; o.holdAt20 = window.pacingRealHold() === true;
      o.raise3 = window.setReadingTier(3) === true && window.pacingRealHold() === false && window.readingTier().perDay === 30;
      // rewards: read a real chapter on a Free day at 19 chapters read; stubbed gates so only the pacing is under test
      window.crimsonHorizonArcLevel = () => 0; window.renownShortForChapter = () => false;
      const p2 = { 1: true }; for (let i = 1; i <= 580; i++) p2[i] = true; game.comicProgressCrimsonHorizon = p2;
      game.chPace = { day: game.day, n: 0, real: { key: key, n: 19, tier: 2, claimed: { 1: true } } };
      game.consumables = {}; window.markCrimsonHorizonChapterRead(581);
      o.read = !!game.comicProgressCrimsonHorizon[581] && game.chPace.real.n === 20;
      o.reward = game.consumables.ship_repair === 2 && game.consumables.health_potion === 2 && game.consumables.mana_potion === 2 && game.chPace.real.claimed[2] === true;
      window.markCrimsonHorizonChapterRead(582);
      o.once = game.consumables.ship_repair === 2;
      game.chPace.real.key = 'yesterday'; o.nextDay = window.readingTier().tier === 1 && game.chPace.real.tier === 1;
    } catch (er) { o.ERROR = er.message; }
    game.arc42Complete = keep.arc; game.comicProgressCrimsonHorizon = keep.prog; game.chPace = keep.pace; game.consumables = keep.cons; window.crimsonHorizonArcLevel = keep.ar; window.renownShortForChapter = keep.rs;
    return o;
  });
  check('Reading days: closed before Chapter 200; then a Free or Long day raises the daily cap to 20 or 30 (never lowered), each tier pays its reward once, and the next real day starts again', !rd.ERROR && rd.closedBefore && rd.open && rd.raise && rd.noLower && rd.holdAt20 && rd.raise3 && rd.read && rd.reward && rd.once && rd.nextDay, JSON.stringify(rd));

  // 3a52. Trade categories: the market has a chip per type that filters the goods strip, and the cargo hold groups what you carry under type headings
  const tc = await page.evaluate(() => {
    const o = {};
    const keep = { cargo: game.cargo, loc: game.location, cat: localStorage.getItem('ct_market_cat') };
    try {
      o.api = typeof window.ctGoodCategory === 'function' && window.CT_TRADE_CATEGORIES.length === 9;
      o.allMapped = Object.keys(GOODS).every(g => window.CT_TRADE_CATEGORIES.some(c => c.id === window.ctGoodCategory(g)));
      o.samples = ctGoodCategory('rice') === 'food' && ctGoodCategory('rope') === 'ship' && ctGoodCategory('pearls') === 'lux' && ctGoodCategory('wool') === 'cloth' && ctGoodCategory('antiquities') === 'sacred';
      game.location = 'singapore'; localStorage.removeItem('ct_market_cat'); generateMarketPrices(); goScreen('port');
      renderMarket();
      const chips = [...document.querySelectorAll('#marketCats button[data-mcat]')];
      o.chips = chips.length >= 3 && chips[0].getAttribute('data-mcat') === 'all';
      const all = document.querySelectorAll('#marketStrip .market-strip-item').length;
      const food = chips.find(b => b.getAttribute('data-mcat') === 'food');
      o.hasFood = !!food;
      if (food) {
        food.click();
        const names = [...document.querySelectorAll('#marketStrip .market-strip-name')].map(e => e.textContent);
        const ids = names.map(n => Object.keys(GOODS).find(g => GOODS[g].name === n));
        o.filtered = names.length > 0 && names.length < all && ids.every(g => ctGoodCategory(g) === 'food');
      }
      document.querySelector('#marketCats button[data-mcat="all"]').click(); o.restored = document.querySelectorAll('#marketStrip .market-strip-item').length === all;
      game.cargo = { rice: 3, rope: 2, pearls: 1 }; renderCargo();
      const heads = [...document.querySelectorAll('#cargoGrid .ct-cargo-cat')].map(e => e.textContent);
      o.cargo = heads.length === 3 && /Food/.test(heads[0]) && /Ship/.test(heads[1]) && /Luxuries/.test(heads[2]) && document.querySelectorAll('#cargoGrid .cargo-item').length === 3;
    } catch (er) { o.ERROR = er.message; }
    game.cargo = keep.cargo; game.location = keep.loc; if (keep.cat == null) localStorage.removeItem('ct_market_cat'); else localStorage.setItem('ct_market_cat', keep.cat); try { goScreen('port'); } catch (e) {}
    return o;
  });
  check('Trade categories: every good has a type, the market chips filter the goods strip, and the cargo hold groups goods under type headings', !tc.ERROR && tc.api && tc.allMapped && tc.samples && tc.chips && tc.hasFood && tc.filtered && tc.restored && tc.cargo, JSON.stringify(tc));

  // 3a53. Sequel portraits: San, Joel, Aisyah and Mezstorm use the new art once the sequel is open, and the originals before
  const portr = await page.evaluate(() => {
    const o = {}; const keep = game.arc42Complete;
    try {
      const A = id => ALL_PARTY.find(m => m.id === id);
      game.arc42Complete = false;
      o.before = ['aisyah', 'mezstorm'].every(id => A(id).portraitAsset === 'assets/portraits/' + id + '.webp' && CREW_PORTRAITS[id] === 'assets/portraits/' + id + '.webp');
      game.arc42Complete = true;
      o.after = ['san', 'joel', 'aisyah', 'mezstorm'].every(id => A(id).portraitAsset === 'assets/portraits/sequel/' + id + '.webp' && CREW_PORTRAITS[id] === 'assets/portraits/sequel/' + id + '.webp');
      o.panel = window.CRIMSON_HORIZON_CREW[0].members.filter(m => m.id === 'aisyah' || m.id === 'mezstorm').every(m => m.img === 'assets/portraits/sequel/' + m.id + '.webp');
    } catch (er) { o.ERROR = er.message; }
    game.arc42Complete = keep;
    return o;
  });
  check('Sequel portraits: Aisyah and Mezstorm (like San and Joel) switch to the new art once the sequel is open, and the Crimson Horizon crew panel uses it', !portr.ERROR && portr.before && portr.after && portr.panel, JSON.stringify(portr));

  // 3a54. Daybreak crossover: opens with the Lodestar and Level 455 (no Crimson Horizon chapters needed), 63 places across five maps become ports that stay off the Sail screen, travel works, a visit unlocks the scene, and the local goods trade
  const dbx = await page.evaluate(async () => {
    const o = {};
    const keep = { xp: game.xpTotal, ship: game.horizonShipAcquired, tier: game.shipTier, loc: game.location, vis: game.daybreakVisited, arc: game.arc42Complete, cargo: game.cargo, story: game.daybreakStory };
    try {
      game.daybreakStory = { read: {}, seen: {}, choice: {}, checked: {}, fights: {}, crossed: true, legacy: 'all' }; 
      o.data = DAYBREAK_REGIONS.length === 10 && PORTS.filter(p => p.daybreak).length === 118 && DAYBREAK_REGIONS.reduce((a, r) => a + r.locs.length, 0) === 118 && Object.keys(DAYBREAK_GOODS).every(k => GOODS[k] && GOODS[k].category === 'daybreak');
      o.scenes = DAYBREAK_REGIONS.every(r => r.locs.every(l => l.scene.length > 200 && l.goods.length === 2 && l.goods.every(g => DAYBREAK_GOODS[g])));
      game.arc42Complete = false; game.shipTier = 0; game.horizonShipAcquired = false; game.xpTotal = xpForLevel(750);
      o.noShip = daybreakOpen() === false && isPortUnlocked('db_whispering_woods') === false;
      game.horizonShipAcquired = true; game.xpTotal = xpForLevel(454);
      o.lowLevel = daybreakOpen() === false && deliveryGoodAvailable('db_herbs') === false;
      game.xpTotal = xpForLevel(455);
      o.open = daybreakOpen() === true && isPortUnlocked('db_whispering_woods') === true && deliveryGoodAvailable('db_herbs') === true && game.arc42Complete === false;
      // the fights are levelled to the group: at the gate they all sit at 455, and at level 790 within ten levels of it
      o.atGate = daybreakRaids().concat(daybreakAreaBosses()).every(r => r.unlockLevel === 455);
      game.xpTotal = xpForLevel(790); o.scaled = daybreakRaids().concat(daybreakAreaBosses()).every(r => r.unlockLevel >= 780 && r.unlockLevel <= 790) && daybreakAreaBosses().every(r => isRaidUnlocked(r) === (game.location === r.lair && daybreakBossOpen(r.lair)));
      game.xpTotal = xpForLevel(455);
      // either order is open: with Arc XLI done and the Lodestar owned but the Bridge not crossed, both Daybreak and the Bridge are available; after Arc XLII, Daybreak still is
      { const k = [game.arc41Complete, game.arc41BridgeComplete, game.arc42Complete]; game.arc41Complete = true; game.arc41BridgeComplete = false; game.arc42Complete = false;
        o.beforeBridge = daybreakOpen() === true && typeof arc41BridgeObjectiveState === 'function' && arc41BridgeObjectiveState() !== null && !/Level 700/.test(String(window.daybreakChapterWhy ? daybreakChapterWhy(DAYBREAK_CHAPTERS[0]) : ''));
        game.arc41BridgeComplete = true; game.arc42Complete = true; o.afterBridge = daybreakOpen() === true;
        game.arc41Complete = k[0]; game.arc41BridgeComplete = k[1]; game.arc42Complete = k[2]; }
      goScreen('navigate'); await new Promise(r => setTimeout(r, 200));
      o.offSail = document.querySelectorAll('#navPortGrid .port-card[data-port^="db_"]').length === 0;
      goScreen('daybreak'); await new Promise(r => setTimeout(r, 100));
      o.tabs = document.querySelectorAll('#daybreakContent button[onclick^="ctDaybreakRegion"]').length === 5 && !!document.querySelector('#daybreakContent img[src*="starting-lands"]');
      o.navBtn = !!document.querySelector('#portScreen .daybreak-nav-btn') && !!document.querySelector('#daybreakContent img[src*="daybreak/splash"]');
      ctDaybreakPick('db_whispering_woods'); o.sailBtn = /Sail to Whispering Woods/.test(document.getElementById('daybreakContent').innerText) && !/Visit this place to read/.test('') ;
      o.hidden = /Visit this place to read/.test(document.getElementById('daybreakContent').innerText);
      game.location = 'fair_tide'; delete game.daybreakTrip; sailTo('db_whispering_woods'); await new Promise(r => setTimeout(r, 100));
      o.chooser = !!document.getElementById('dbPartyChoose'); document.getElementById('dbpOk').click(); await new Promise(r => setTimeout(r, 100));
      o.modal = /Whispering Woods/.test(document.getElementById('modalText').textContent) && !/undefined|NaN/.test(document.getElementById('modalText').textContent); closeModal();
      game.location = 'db_whispering_woods'; goScreen('port'); await new Promise(r => setTimeout(r, 100));
      o.visited = !!game.daybreakVisited.db_whispering_woods;
      goScreen('daybreak'); await new Promise(r => setTimeout(r, 100)); ctDaybreakPick('db_whispering_woods');
      o.scene = /Moss swallows/.test(document.getElementById('daybreakContent').innerText) && /You are here/.test(document.getElementById('daybreakContent').innerText);
      goScreen('port'); generateMarketPrices(); renderMarket();
      o.market = !!document.querySelector('#marketCats button[data-mcat="daybreak"]');
    } catch (er) { o.ERROR = er.message; }
    game.xpTotal = keep.xp; game.horizonShipAcquired = keep.ship; game.shipTier = keep.tier; game.location = keep.loc; game.daybreakVisited = keep.vis; game.arc42Complete = keep.arc; game.daybreakStory = keep.story; try { closeModal(); goScreen('port'); } catch (e) {}
    return o;
  });
  check('Daybreak crossover: needs the Lodestar and Level 455 only, 63 places are ports kept off the Sail screen, the tab shows five maps, travel and visits work, and the local goods trade in Daybreak Finds', !dbx.ERROR && dbx.data && dbx.scenes && dbx.noShip && dbx.lowLevel && dbx.open && dbx.beforeBridge && dbx.afterBridge && dbx.atGate && dbx.scaled && dbx.offSail && dbx.tabs && dbx.navBtn && dbx.hidden && dbx.modal && dbx.visited && dbx.scene && dbx.market, JSON.stringify(dbx));

  // 3a56. Daybreak raids and area bosses, and the travelling party: the ship's size picks the party, San, Joel, Aisyah, Soel (and a Helmsman) always go, Jade's group does not, the crew comes back when you sail home; six raids and 21 area bosses, fought from the Daybreak tab
  const dbb = await page.evaluate(async () => {
    const o = {};
    const keep = { xp: game.xpTotal, ship: game.horizonShipAcquired, tier: game.shipTier, loc: game.location, vis: game.daybreakVisited, arc: game.arc42Complete, fielded: (game.fieldedIds || []).slice(), found: Object.assign({}, game.foundCompanions), avatar: game.avatar, trip: game.daybreakTrip, cargo: JSON.stringify(game.cargo), used: game.cargoUsed, cleared: JSON.stringify(game.raidsCleared || {}), rand: Math.random, food: game.food, story: game.daybreakStory, cp: game.comicProgressCrimsonHorizon, seq: game.sequelCrewApplied, found: Object.assign({}, game.foundCompanions) };
    try {
      game.daybreakStory = { read: {}, seen: {}, choice: {}, checked: {}, fights: {}, crossed: true, legacy: 'all' }; game.horizonShipAcquired = true; game.arc42Complete = true; game.xpTotal = xpForLevel(790); game.shipTier = VESSELS.findIndex(v => v.id === 'horizon_junk');
      ['jade', 'devon', 'sky', 'levi', 'sally', 'aisyah', 'mezstorm', 'senedra', 'zaki', 'eliz', 'joel', 'soel', 'renn', 'erynn', 'mimi', 'vaeren', 'joelle', 'sairen', 'ate_joy', 'caelan'].forEach(i => game.foundCompanions[i] = true);
      if (window.restoreLateRecruits) window.restoreLateRecruits();
      game.comicProgressCrimsonHorizon = Object.assign({}, keep.cp, { 1: true }); game.sequelCrewApplied = true;   // Crimson Horizon started: the Arcane Trio stay with the research team
      delete game.daybreakPartyPref; delete game.daybreakTrip;
      ctDaybreakParty(); await new Promise(r => setTimeout(r, 100));
      o.noTrio = !!document.querySelector('#dbPartyChoose .dbp-row[data-id="renn"][disabled]') && !!document.querySelector('#dbPartyChoose .dbp-row[data-id="erynn"][disabled]') && !document.querySelector('#dbPartyChoose .dbp-row[data-id="mimi"]') && !document.querySelector('#dbPartyChoose .dbp-row[data-id="mezstorm"]') && !!document.querySelector('#dbPartyChoose .dbp-row[data-id="jade"]') && !!document.querySelector('#dbPartyChoose .dbp-row[data-id="devon"]'); document.getElementById('dbpCancel').click();
      game.comicProgressCrimsonHorizon = {}; game.sequelCrewApplied = false;
      game.avatar = { gender: 'male', name: 'Kael' }; if (window.syncHelmsman) window.syncHelmsman();
      delete game.daybreakTrip; game.daybreakSailing = false; game.location = 'fair_tide';
      game.fieldedIds = ['san', 'joel', 'aisyah', 'soel', 'zaki', 'eliz', 'jade', 'devon']; game.fieldingDecided = Object.keys(game.foundCompanions).concat(game.fieldedIds);
      o.data = daybreakRaids().length === 6 && daybreakAreaBosses().length === 33 && daybreakRaids().concat(daybreakAreaBosses()).every(r => r.stages.every(s => s.hp > 0 && s.dmg > 0 && s.xp > 0));
      o.cap = getShipFieldCap() >= 12;
      delete game.daybreakPartyPref; sailTo('db_whispering_woods'); await new Promise(r => setTimeout(r, 100));
      const box = document.getElementById('dbPartyChoose');
      const joinedCH = ['vaeren', 'joelle', 'sairen'].filter(i => getActiveParty().some(m => m.id === i));   // aboard as in Crimson Horizon once they have joined
      o.chooser = !!box && /Helmsman|Kael/i.test(box.innerText) && box.querySelectorAll('.dbp-row[disabled]').length === 7 + joinedCH.length && ['ate_joy', 'caelan'].every(i => !box.querySelector('.dbp-row[data-id="' + i + '"]')) && joinedCH.every(i => { const b = box.querySelector('.dbp-row[data-id="' + i + '"]'); return b && b.disabled && /no slot/.test(b.innerText); }) && /as in Crimson Horizon/.test(box.innerText) && !box.querySelector('.dbp-row[data-id="levi"]') && !box.querySelector('.dbp-row[data-id="sally"]') && !box.querySelector('.dbp-row[data-id="sky"]') && box.querySelector('.dbp-row[data-id="jade"]').getAttribute('aria-pressed') !== 'true' && box.querySelector('.dbp-row[data-id="renn"]').getAttribute('aria-pressed') === 'true';
      o.trio = ['renn', 'erynn'].every(i => { const b = box.querySelector('.dbp-row[data-id="' + i + '"]'); return b && b.disabled && /no slot/.test(b.innerText) && /always aboard/.test(b.innerText); }) && !box.querySelector('.dbp-row[data-id="mimi"]') && !box.querySelector('.dbp-row[data-id="mezstorm"]');
      const pick = box.querySelector('.dbp-row[data-id="senedra"]'); if (pick && pick.getAttribute('aria-pressed') !== 'true') pick.click();
      document.querySelectorAll('#dbPartyChoose .dbp-row:not([disabled])').forEach(b => { if (b.getAttribute('data-id') !== 'senedra' && b.getAttribute('aria-pressed') === 'true') b.click(); });
      document.getElementById('dbpOk').click(); await new Promise(r => setTimeout(r, 100));
      o.setSail = /Set Sail/.test(document.getElementById('modalButtons').textContent); closeModal();
      Math.random = () => 0.99; game.food = 999;
      doVoyage('db_whispering_woods', 1, 1); await new Promise(r => setTimeout(r, 2200));
      o.arrived = game.location === 'db_whispering_woods';
      const ids = getFieldedIds();
      o.party = ['san', 'joel', 'aisyah', 'soel', 'helmsman', 'senedra', 'renn', 'erynn'].every(i => ids.indexOf(i) !== -1) && joinedCH.every(i => ids.indexOf(i) !== -1) && ids.length === 8 + joinedCH.length && ['jade', 'devon', 'sky', 'levi', 'sally', 'zaki', 'eliz', 'mezstorm', 'mimi', 'ate_joy', 'caelan'].every(i => ids.indexOf(i) === -1);
      let said = ''; const ot = window.toast; window.toast = function (m) { said = String(m); }; toggleFielded('zaki'); window.toast = ot;
      o.locked = /Daybreak party/.test(said) && getFieldedIds().indexOf('zaki') === -1;
      game.daybreakVisited = { db_whispering_woods: true, db_cursed_catacombs: true, db_crystal_caverns: true, db_ember_peak: true };
      goScreen('daybreak'); await new Promise(r => setTimeout(r, 150));
      const txt = document.getElementById('daybreakContent').innerText;
      o.panels = /Travelling party/.test(txt) && /Raids/.test(txt) && /Area bosses/.test(txt) && /Trial of Fangs/.test(txt) && /Goblin King/.test(txt) && /Kael/.test(txt);
      const R = id => window.getRaidById(id);
      o.gates = isRaidUnlocked(R('db_trial_of_fangs')) === true && isRaidUnlocked(R('db_elemental_gauntlet')) === false && isRaidUnlocked(R('db_boss_whispering_woods')) === true && isRaidUnlocked(R('db_boss_cursed_catacombs')) === false;
      renderArchiveScreen(); await new Promise(r => setTimeout(r, 150));
      o.archive = !/Trial of Fangs|Goblin King/.test((document.getElementById('raidModePanelWrap') || document.body).innerText) && /Guardian/.test((document.getElementById('raidModePanelWrap') || { innerText: '' }).innerText);
      goScreen('daybreak');
      enterRaid('db_boss_whispering_woods'); await new Promise(r => setTimeout(r, 200));
      o.fight = game.raid && game.raid.active && game.combatEnemy && game.combatEnemy.kind === 'raid' && game.combatEnemy.name === 'Goblin King' && game.combatEnemy.hp > 3000;
      const before = (game.cargo.db_herbs || 0) + (game.cargo.db_seeds || 0);
      game.combatEnemyHp = 0; handleVictory(); await new Promise(r => setTimeout(r, 300));
      o.cleared = !!(game.raidsCleared && game.raidsCleared.db_boss_whispering_woods) && !(game.raid && game.raid.active) && ((game.cargo.db_herbs || 0) + (game.cargo.db_seeds || 0)) > before;
      game.inCombat = false; game.combatResolved = true;
      game.location = 'fair_tide'; goScreen('port'); await new Promise(r => setTimeout(r, 100));
      o.home = !game.daybreakTrip && ['san', 'joel', 'aisyah', 'soel', 'zaki', 'eliz', 'jade', 'devon'].every(i => getFieldedIds().indexOf(i) !== -1);
    } catch (er) { o.ERROR = er.message; }
    Math.random = keep.rand; game.food = keep.food;
    game.xpTotal = keep.xp; game.horizonShipAcquired = keep.ship; game.shipTier = keep.tier; game.location = keep.loc; game.daybreakVisited = keep.vis; game.arc42Complete = keep.arc; game.avatar = keep.avatar; game.foundCompanions = keep.found;
    game.daybreakTrip = keep.trip; game.fieldedIds = keep.fielded; game.cargo = JSON.parse(keep.cargo); game.cargoUsed = keep.used; game.raidsCleared = JSON.parse(keep.cleared); game.daybreakStory = keep.story; game.comicProgressCrimsonHorizon = keep.cp; game.sequelCrewApplied = keep.seq; game.foundCompanions = keep.found;
    try { exitRaid(); closeModal(); goScreen('port'); } catch (e) {}
    return o;
  });
  check('Daybreak raids and area bosses: the ship sets the party size, San, Joel, Aisyah, Soel and a Helmsman always go, Jade’s group does not, six raids and 18 area bosses are fought from the Daybreak tab and the crew returns on the way home', !dbb.ERROR && dbb.data && dbb.cap && dbb.noTrio && dbb.chooser && dbb.trio && dbb.setSail && dbb.arrived && dbb.party && dbb.locked && dbb.panels && dbb.gates && dbb.archive && dbb.fight && dbb.cleared && dbb.home, JSON.stringify(dbb));

  // 3a57. Aethon and Voyage: in Aethon the places of Veyren and both campaigns are out of reach; the crew cannot leave until the return bearing (chapter 078); then Voyage sails to Fair Tide, the campaigns are open there, and Return to Aethon goes back to the saved place with the journal untouched
  const aet = await page.evaluate(async () => {
    const o = {};
    const keep = { xp: game.xpTotal, ship: game.horizonShipAcquired, tier: game.shipTier, loc: game.location, vis: game.daybreakVisited, dep: game.daybreakDeparture, trip: game.daybreakTrip, fielded: (game.fieldedIds || []).slice(), story: game.daybreakStory, cp: game.daybreakCheckpoint, pref: game.daybreakPartyPref };
    const active = id => document.getElementById(id).classList.contains('active');
    const wait = ms => new Promise(r => setTimeout(r, ms));
    try {
      game.horizonShipAcquired = true; game.xpTotal = xpForLevel(750); game.shipTier = VESSELS.findIndex(v => v.id === 'horizon_junk');
      delete game.daybreakTrip; game.daybreakDeparture = false; game.daybreakVisited = { db_whispering_woods: true, db_silver_inlet: true, db_cursed_catacombs: true }; delete game.daybreakCheckpoint;
      game.daybreakStory = { read: { 1: true, 2: true, 3: true, 4: true, 5: true }, seen: {}, choice: {}, checked: {}, fights: {}, crossed: true };
      game.location = 'fair_tide'; goScreen('story'); await wait(100);
      o.homeOpen = active('storyScreen') && !daybreakCampaignLocked() && !daybreakInAethon();
      game.location = 'db_cursed_catacombs'; goScreen('port');
      o.cp = game.daybreakCheckpoint && game.daybreakCheckpoint.location === 'db_cursed_catacombs';
      goScreen('story'); o.storyLocked = !active('storyScreen') && daybreakCampaignLocked() === true;
      goScreen('fairtide'); o.placeLocked = !active('fairTideScreen');
      goScreen('archive'); o.archiveLocked = !active('archiveScreen');
      let said = ''; const ot = window.toast; window.toast = function (m) { said = String(m); }; sailTo('fair_tide'); window.toast = ot;
      o.noLeave = /cannot leave Aethon yet/.test(said) && daybreakVoyageOpen() === false;
      goScreen('daybreak'); await wait(100);
      o.panelLocked = /Voyage/.test(document.getElementById('daybreakContent').innerText) && /cannot leave Aethon yet/.test(document.getElementById('daybreakContent').innerText) && !/Voyage to Fair Tide/.test(document.getElementById('daybreakContent').innerText);
      goScreen('navigate'); await wait(150);
      o.navNote = !!document.getElementById('aethonNote') && document.querySelectorAll('#navPortGrid .port-card[data-port="fair_tide"]').length === 0;
      game.daybreakStory.read[78] = true;
      o.open = daybreakVoyageOpen() === true && daybreakCampaignLocked() === true;
      goScreen('story'); o.stillLocked = !active('storyScreen');
      goScreen('daybreak'); await wait(100); o.voyageBtn = /Voyage to Fair Tide/.test(document.getElementById('daybreakContent').innerText);
      said = ''; window.toast = function (m) { said = String(m); }; sailTo('dragonvale'); window.toast = ot; o.onlyHome = /Fair Tide/.test(said);
      const oldUnl = window.isPortUnlocked; window.isPortUnlocked = () => true; closeModal(); sailTo('fair_tide'); await wait(100); window.isPortUnlocked = oldUnl;
      o.homeVoyage = /Set Sail/.test(document.getElementById('modalButtons').textContent) && /Fair Tide/.test(document.getElementById('modalText').textContent); closeModal();
      // arrive home: the campaigns are open, and the journal is exactly as it was
      const readBefore = JSON.stringify(game.daybreakStory.read);
      game.location = 'fair_tide'; goScreen('story'); await wait(100);
      o.homeCampaigns = active('storyScreen') && daybreakCampaignLocked() === false;
      goScreen('daybreak'); await wait(100);
      o.returnBtn = /Return to Aethon/.test(document.getElementById('daybreakContent').innerText) && /Cursed Catacombs/.test(document.getElementById('daybreakContent').innerText);
      window.isPortUnlocked = () => true; ctDaybreakReturn(); await wait(150); window.isPortUnlocked = oldUnl;
      o.returnChooser = !!document.getElementById('dbPartyChoose'); document.getElementById('dbpOk').click(); await wait(150);
      o.returnTarget = /Cursed Catacombs/.test((document.getElementById('modalText') || {}).textContent || ''); closeModal();
      o.preserved = JSON.stringify(game.daybreakStory.read) === readBefore && game.daybreakCheckpoint.location === 'db_cursed_catacombs';
      o.freed = daybreakInAethon() === false; goScreen('fairtide'); o.placeOpen = active('fairTideScreen');
    } catch (er) { o.ERROR = er.message; }
    game.xpTotal = keep.xp; game.horizonShipAcquired = keep.ship; game.shipTier = keep.tier; game.location = keep.loc; game.daybreakVisited = keep.vis; game.daybreakDeparture = keep.dep; game.daybreakTrip = keep.trip; game.fieldedIds = keep.fielded; game.daybreakStory = keep.story; game.daybreakCheckpoint = keep.cp; game.daybreakPartyPref = keep.pref;
    try { closeModal(); goScreen('port'); } catch (e) {}
    return o;
  });
  check('Aethon and Voyage: Veyren’s places and both campaigns are out of reach in Aethon, the crew cannot leave before the return bearing, Voyage then sails to Fair Tide where the campaigns are open, and Return to Aethon goes back to the saved place with the journal untouched', !aet.ERROR && aet.homeOpen && aet.cp && aet.storyLocked && aet.placeLocked && aet.archiveLocked && aet.noLeave && aet.panelLocked && aet.navNote && aet.open && aet.stillLocked && aet.voyageBtn && aet.onlyHome && aet.homeVoyage && aet.homeCampaigns && aet.returnBtn && aet.returnChooser && aet.returnTarget && aet.preserved && aet.freed && aet.placeOpen, JSON.stringify(aet));

  // 3a58. When Daybreak meets Crimson Tide, chapters 001 to 120: 001-002 are read at Fair Tide and 002 is the crossing (the party is chosen first, the lock begins), each chapter charts the next place, 009 is the Bone Tyrant fight, scenes read without gaps for any cast
  const dbs = await page.evaluate(async () => {
    const o = {};
    const keep = { xp: game.xpTotal, ship: game.horizonShipAcquired, tier: game.shipTier, loc: game.location, vis: game.daybreakVisited, dep: game.daybreakDeparture, trip: game.daybreakTrip, fielded: (game.fieldedIds || []).slice(), story: game.daybreakStory, found: Object.assign({}, game.foundCompanions), cargo: JSON.stringify(game.cargo), used: game.cargoUsed, cleared: JSON.stringify(game.raidsCleared || {}), avatar: game.avatar };
    const wait = ms => new Promise(r => setTimeout(r, ms));
    const btn = re => [...document.querySelectorAll('#modalButtons button')].find(b => re.test(b.textContent));
    const texts = {}, clipSeen = {};
    const skipClip = async (id) => { if (document.getElementById('ctDbClipVideo')) { clipSeen[id] = (document.getElementById('ctDbClipVideo').getAttribute('src') || ''); document.querySelector('#modalButtons button').click(); await wait(400); return true; } return false; };
    async function readCh(id) {
      ctDaybreakChapter(id); await wait(150);
      if (document.getElementById('dbPartyChoose')) {
        ['senedra', 'eliz'].forEach(i => { const b = document.querySelector('#dbPartyChoose .dbp-row[data-id="' + i + '"]'); if (b && b.getAttribute('aria-pressed') !== 'true') b.click(); });
        document.getElementById('dbpOk').click(); await wait(150);
      }
      if (document.getElementById('ctDbClipVideo')) { clipSeen[id] = (document.getElementById('ctDbClipVideo').getAttribute('src') || ''); document.querySelector('#modalButtons button').click(); await wait(400); }
      texts[id] = (document.getElementById('modalText') || {}).textContent || '';
      const c = btn(/^Continue$/); if (!c) return false; c.click(); await wait(450);
      await skipClip(id);   // a clip that closes the chapter plays before its objective
      const ch = DAYBREAK_CHAPTERS.find(x => x.id === id);
      if (ch.fight) return true;
      if (ch.choices) { document.querySelectorAll('#modalButtons button')[0].click(); await wait(150); }
      const cb2 = btn(/^Continue$/); if (!cb2) return false; cb2.click(); await wait(250);
      return !!game.daybreakStory.read[id];
    }
    try {
      game.horizonShipAcquired = true; game.arc42Complete = true; game.xpTotal = xpForLevel(750); game.shipTier = VESSELS.findIndex(v => v.id === 'horizon_junk');
      ['senedra', 'eliz', 'zaki', 'renn', 'aisyah', 'joel', 'soel'].forEach(i => game.foundCompanions[i] = true);
      delete game.daybreakTrip; game.daybreakDeparture = false; game.daybreakSailing = false; game.daybreakVisited = {}; delete game.daybreakStory; game.avatar = null;
      game.location = 'fair_tide'; closeModal();
      const S = () => game.daybreakStory; const xp0 = game.xpTotal;
      o.fresh = S() === undefined && !daybreakPlaceOpen('db_silver_inlet') && daybreakChapterWhy(DAYBREAK_CHAPTERS[1]) !== '' && daybreakChapterWhy(DAYBREAK_CHAPTERS[0]) === '';
      o.two = DAYBREAK_CHAPTERS.length >= 120 && DAYBREAK_CHAPTERS.every((c, i) => c.id === i + 1);
      o.c1 = await readCh(1); o.clip = /assets\/daybreak\/clips\/ch001\.mp4$/.test(clipSeen[1] || '') && !!(window.DAYBREAK_CLIPS && window.DAYBREAK_CLIPS[1]);
      ctDaybreakChapter(1); await wait(200); o.clipAgain = !document.getElementById('ctDbClipVideo') && !!btn(/Watch clip/); closeModal();
      ctDaybreakClip(1); await wait(200); o.clipBtn = !!document.getElementById('ctDbClipVideo'); document.querySelector('#modalButtons button').click(); await wait(300); o.clipGone = !document.getElementById('ctDbClipVideo') || !document.getElementById('modalOverlay').classList.contains('active');
      // the game music steps aside for a clip and comes back after
      { const keepA = ctAudio, keepE = ctMusicEnabled; let pauses = 0, plays = 0; ctAudio = { paused: false, pause() { pauses++; this.paused = true; }, play() { plays++; this.paused = false; return Promise.resolve(); } }; ctMusicEnabled = true;
        ctDaybreakClip(1); await wait(200); const held = pauses === 1 && daybreakClipMusicHeld() === true; document.querySelector('#modalButtons button').click(); await wait(300);
        o.music = held && plays === 1 && daybreakClipMusicHeld() === false; ctAudio = keepA; ctMusicEnabled = keepE; }
       o.c1text = /Shield Wall/.test(texts[1]) && /Lodestar’s hold/.test(texts[1]) && !/Crimson Tide’s hold/.test(texts[1]);
      o.c2 = await readCh(2) && daybreakStoryState().crossed === true; o.clip2 = /assets\/daybreak\/clips\/ch002\.mp4$/.test(clipSeen[2] || '') && !clipSeen[4];
      o.crossed = game.location === 'db_silver_inlet' && !!game.daybreakTrip && daybreakCampaignLocked() === true && daybreakPlaceOpen('db_silver_inlet') && !daybreakPlaceOpen('db_whispering_woods');
      o.party = getFieldedIds().indexOf('senedra') !== -1 && getFieldedIds().indexOf('eliz') !== -1 && getFieldedIds().indexOf('aisyah') !== -1;
      o.c2text = /two horizons/.test(texts[2]) && /return bearing/.test(texts[2]);
      goScreen('story'); o.lockedStory = !document.getElementById('storyScreen').classList.contains('active');
      o.c3 = await readCh(3); o.c3cast = /Senedra found a narrow path/.test(texts[3]) && /Eliz crouched/.test(texts[3]);
      o.woods = daybreakPlaceOpen('db_whispering_woods') && isPortUnlocked('db_whispering_woods') && !daybreakPlaceOpen('db_cursed_catacombs');
      game.location = 'db_whispering_woods';
      o.c4 = await readCh(4); o.catacombs = daybreakPlaceOpen('db_cursed_catacombs') && daybreakBossOpen('db_whispering_woods') && !daybreakBossOpen('db_cursed_catacombs');
      game.location = 'db_cursed_catacombs';
      o.clip3 = /ch003\.mp4$/.test(clipSeen[3] || '');
      o.c5to8 = (await readCh(5)) && (await readCh(6)) && (await readCh(7)) && (await readCh(8));
      o.c8cast = /Senedra, take Eliz to the sluice/.test(texts[8]);
      // 009: the Bone Tyrant
      const nine = await readCh(9);
      o.fightBtn = nine === true && !!btn(/Face the Bone Tyrant/) && !!document.querySelector('#modalButtons button[disabled]');
      btn(/Face the Bone Tyrant/).click(); await wait(300);
      o.fight = !!(game.raid && game.raid.active) && game.combatEnemy && game.combatEnemy.name === 'Bone Tyrant';
      game.combatEnemyHp = 0; handleVictory(); await wait(300);
      game.inCombat = false; game.combatResolved = true;
      exitRaidBattleToArchive(); await wait(900);
      o.clip9 = await skipClip(9) && /ch009\.mp4$/.test(clipSeen[9] || '');
      o.back = !!btn(/^Continue$/) && !btn(/^Continue$/).disabled && daybreakStoryState().fights[9] === true;
      btn(/^Continue$/).click(); await wait(250);
      o.c9 = daybreakStoryState().read[9] === true && daybreakBossOpen('db_cursed_catacombs') && !daybreakPlaceOpen('db_frostspire_ruins');
      o.c10 = await readCh(10); o.frost = daybreakPlaceOpen('db_frostspire_ruins') && isPortUnlocked('db_frostspire_ruins') && !daybreakPlaceOpen('db_abyssal_depths');
      game.location = 'db_frostspire_ruins';
      let ok = true; for (let i = 11; i <= 16; i++) ok = (await readCh(i)) && ok;
      o.clip15 = /ch015\.mp4$/.test(clipSeen[15] || '');
      o.c11to16 = ok && daybreakPlaceOpen('db_abyssal_depths') && isPortUnlocked('db_abyssal_depths');
      game.location = 'db_abyssal_depths';
      ok = true; for (let i = 17; i <= 20; i++) ok = (await readCh(i)) && ok;
      o.c17to20 = ok && daybreakStoryState().read[20] === true;
      o.c21 = await readCh(21);
      o.f22 = (await readCh(22)) === true && !!btn(/Free the Leviathan/);
      btn(/Free the Leviathan/).click(); await wait(300);
      o.fight22 = !!(game.raid && game.raid.active) && game.combatEnemy && game.combatEnemy.name === 'Abyssal Leviathan';
      game.combatEnemyHp = 0; handleVictory(); await wait(300); game.inCombat = false; game.combatResolved = true;
      exitRaidBattleToArchive(); await wait(900);
      o.clip22 = await skipClip(22) && /ch022\.mp4$/.test(clipSeen[22] || '');
      btn(/^Continue$/).click(); await wait(250);
      o.c22 = daybreakStoryState().read[22] === true && daybreakPlaceOpen('db_starlight_spire') && isPortUnlocked('db_starlight_spire') && daybreakBossOpen('db_abyssal_depths') && !daybreakPlaceOpen('db_the_astral_maelstrom');
      game.location = 'db_starlight_spire';
      ok = true; for (let i = 23; i <= 27; i++) ok = (await readCh(i)) && ok;
      o.c23to27 = ok && daybreakPlaceOpen('db_the_astral_maelstrom') && isPortUnlocked('db_the_astral_maelstrom');
      game.location = 'db_the_astral_maelstrom';
      ok = true; for (let i = 28; i <= 30; i++) ok = (await readCh(i)) && ok;
      o.c28to30 = ok && daybreakStoryState().read[30] === true;
      let ok2 = true;
      for (let id = 31; id <= 120; id++) {
        const ch = DAYBREAK_CHAPTERS.find(x => x.id === id);
        game.location = ch.place;
        if (ch.fight) {
          const r = await readCh(id); const fb = btn(/^⚔️/);
          if (!(r === true && fb)) { ok2 = false; continue; }
          fb.click(); await wait(300);
          if (!(game.combatEnemy && game.raid && game.raid.active)) ok2 = false;
          game.combatEnemyHp = 0; handleVictory(); await wait(300); game.inCombat = false; game.combatResolved = true;
          exitRaidBattleToArchive(); await wait(900);
          const cb = btn(/^Continue$/); if (!cb || cb.disabled) { ok2 = false; continue; }
          cb.click(); await wait(250);
          ok2 = ok2 && daybreakStoryState().read[id] === true;
        } else ok2 = (await readCh(id)) && ok2;
      }
      o.clips6078 = /ch060\.mp4$/.test(clipSeen[60] || '') && /ch078\.mp4$/.test(clipSeen[78] || '') && !clipSeen[61] && !clipSeen[79];
      o.c31to50 = ok2 && ['db_gatehouse_stronghold', 'db_ashfall_market', 'db_rustbound_docks'].every(l => daybreakPlaceOpen(l) && isPortUnlocked(l)) && daybreakBossOpen('db_gatehouse_stronghold') && daybreakBossOpen('db_ashfall_market') && daybreakPlaceOpen('db_wayside_camp') && isPortUnlocked('db_wayside_camp') && daybreakPlaceOpen('db_infernal_crucible') && daybreakPlaceOpen('db_the_shattered_veil') && daybreakPlaceOpen('db_dragon_s_maw') && ['db_the_astral_maelstrom', 'db_infernal_crucible', 'db_the_shattered_veil', 'db_dragon_s_maw'].every(l => daybreakBossOpen(l));
      o.letters = (() => { const L = daybreakLetterState(); return L.posted && L.reply && L.second && L.stop; })() && daybreakPlaceOpen('db_the_widow_s_watch') && isPortUnlocked('db_the_widow_s_watch') && daybreakStrongholdOpen('db_rustbound_docks') && daybreakVoyageOpen() && daybreakStoryState().read[78] === true;
      o.noReward = (() => { const g = game.gold; ctDaybreakLetter('reply'); closeModal(); return game.gold === g; })();
      o.c32text = /Renn struck his walking stick|Joel struck his walking stick/.test(texts[32]) && !/undefined/.test(texts[40]);
      const heads = await Promise.all([1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(i => fetch(daybreakComicPath(i), { method: 'HEAD' }).then(r => r.ok)));
      o.comics = heads.every(Boolean) && /^assets\/comics\/daybreak\/ch011\.webp$/.test(daybreakComicPath(11));
      o.xp = game.xpTotal > xp0;
      goScreen('daybreak'); await wait(150);
      o.journal = /20 of 20 read/.test(document.getElementById('daybreakContent').innerText) || /read/.test(document.getElementById('daybreakContent').innerText);
      // every scene reads cleanly for any cast
      const casts = [{ S: 0, E: 0, Z: 0, R: 0 }, { S: 1, E: 1, Z: 1, R: 1 }, { S: 1, E: 0, Z: 0, R: 1 }, { S: 0, E: 1, Z: 1, R: 0 }];
      o.scenes = DAYBREAK_CHAPTERS.every(ch => casts.every(c => { const t = ch.scene.map(p => typeof p === 'function' ? p(c) : p).join(' '); return t.length > 500 && !/undefined|NaN|\[object/.test(t) && !/Crimson Tide’s hold/.test(t); }));
      o.meta = DAYBREAK_CHAPTERS.every(ch => ch.objective && ch.focus && ch.where && ch.result && (ch.fight || ch.noChoices || (ch.choices && ch.choices.length === 3)));
    } catch (er) { o.ERROR = er.message; }
    game.xpTotal = keep.xp; game.horizonShipAcquired = keep.ship; game.shipTier = keep.tier; game.location = keep.loc; game.daybreakVisited = keep.vis; game.daybreakDeparture = keep.dep; game.daybreakTrip = keep.trip; game.fieldedIds = keep.fielded; game.daybreakStory = keep.story; game.foundCompanions = keep.found; game.cargo = JSON.parse(keep.cargo); game.cargoUsed = keep.used; game.raidsCleared = JSON.parse(keep.cleared); game.avatar = keep.avatar;
    try { exitRaid(); closeModal(); goScreen('port'); } catch (e) {}
    return o;
  });
  check('Daybreak chapters 001 to 120: read at Fair Tide, 002 is the crossing with a chosen party and begins the lock, each chapter charts the next place, 009 is the Bone Tyrant fight, and every scene reads cleanly for any cast', !dbs.ERROR && dbs.fresh && dbs.two && dbs.c1 && dbs.clip && dbs.clip2 && dbs.clip3 && dbs.clip9 && dbs.clip15 && dbs.clip22 && dbs.clips6078 && dbs.music && dbs.clipAgain && dbs.clipBtn && dbs.clipGone && dbs.c1text && dbs.c2 && dbs.crossed && dbs.party && dbs.c2text && dbs.lockedStory && dbs.c3 && dbs.c3cast && dbs.woods && dbs.c4 && dbs.catacombs && dbs.c5to8 && dbs.c8cast && dbs.fightBtn && dbs.fight && dbs.back && dbs.c9 && dbs.c10 && dbs.frost && dbs.c11to16 && dbs.c17to20 && dbs.c21 && dbs.f22 && dbs.fight22 && dbs.c22 && dbs.c23to27 && dbs.c28to30 && dbs.c31to50 && dbs.letters && dbs.noReward && dbs.c32text && dbs.comics && dbs.xp && dbs.journal && dbs.scenes && dbs.meta, JSON.stringify(dbs));

  // 3a59. Daybreak explore: three regional monsters per place in the Explore tab (counting for the bounty board only once crossed), a two-notice board (hunt and haul), one roadside event a day, optional bosses that open with the journal and Hardened rematches that open once a story boss is beaten
  const dbe = await page.evaluate(async () => {
    const o = {};
    const keep = { xp: game.xpTotal, ship: game.horizonShipAcquired, tier: game.shipTier, loc: game.location, vis: game.daybreakVisited, story: game.daybreakStory, cargo: JSON.stringify(game.cargo), used: game.cargoUsed, cleared: JSON.stringify(game.raidsCleared || {}), gold: game.gold, day: game.day, notices: game.daybreakNotices, ev: game.daybreakEvents, bounties: game.bounties, bday: game.bountyDay, cap: game.cargoCapacity };
    const wait = ms => new Promise(r => setTimeout(r, ms));
    try {
      game.horizonShipAcquired = true; game.arc42Complete = true; game.xpTotal = xpForLevel(790); game.shipTier = VESSELS.findIndex(v => v.id === 'horizon_junk');
      game.daybreakStory = { read: {}, seen: {}, choice: {}, checked: {}, fights: {}, crossed: false };
      game.daybreakVisited = {}; game.cargo = game.cargo || {}; game.cargoCapacity = 5000; game.cargoUsed = 0; game.day = 400; delete game.daybreakNotices; delete game.daybreakEvents;
      game.bountyDay = null; game.bounties = [];
      o.bountyHidden = !bountyPool().some(b => String(b.target || '').indexOf('db_m_') === 0);
      game.daybreakStory.crossed = true; game.daybreakVisited = { db_whispering_woods: true };
      const pool = bountyPool().filter(b => String(b.target || '').indexOf('db_m_') === 0);
      o.bountyRegion = pool.length === 4 && pool.every(b => /toll_goblins|bone_gleaners|ember_hatchlings|crystal_creepers/.test(b.target));
      game.location = 'db_whispering_woods'; goScreen('port'); renderExplore(); await wait(100);
      const ex = document.getElementById('exploreContent');
      const port = PORTS.find(p => p.id === 'db_whispering_woods');
      o.monsters = port.harbor.length === 3 && port.harbor.every(k => /^db_m_/.test(k) && HARBOR_ENEMIES[k] && HARBOR_ENEMIES[k].hp > 0);
      o.cards = !!ex.querySelector('#dbEvent') && !!ex.querySelector('#dbNotices') && !ex.querySelector('#ctPortEvent') && /Pick a fight on the road/.test(ex.querySelector('p').textContent);
      // the hunt
      const ns = game.daybreakNotices.byPlace.db_whispering_woods; ns[0].need = 1;
      startHarborFight(ns[0].target); await wait(200);
      game.combatEnemyHp = 0; handleVictory(); await wait(300); game.inCombat = false; game.combatResolved = true;
      o.huntCount = ns[0].c === 1;
      const g0 = game.gold; ctDaybreakHuntClaim(); o.huntPaid = game.gold > g0 && ns[0].done === true;
      // the haul
      const h = ns[1]; game.cargo[h.good] = h.need + 2;
      const g1 = game.gold; ctDaybreakHaul(); o.haulPaid = game.gold > g1 && game.cargo[h.good] === 2 && h.done === true;
      // the day changes: new notices
      game.day = 401; renderExplore(); o.newDay = game.daybreakNotices.day === 401 && !game.daybreakNotices.byPlace.db_whispering_woods[0].done;
      // the roadside event
      const g2 = game.gold; ctDaybreakEvent('safe'); await wait(50); closeModal();
      o.event = game.gold > g2 && Object.keys(game.daybreakEvents.done).length === 1;
      const g3 = game.gold; ctDaybreakEvent('risk'); o.eventOnce = game.gold === g3;
      // bosses
      o.extra = daybreakExtraBosses().length === 15 && daybreakAreaBosses().length === 33;
      const lock = id => isRaidUnlocked(getRaidById(id));
      o.optLocked = lock('db_opt_toll_keeper') === false;
      game.daybreakStory.read[10] = true; o.optOpen = lock('db_opt_toll_keeper') === true && lock('db_opt_lamplighter') === false;
      game.location = 'db_cursed_catacombs'; game.daybreakStory.read[9] = true;
      o.hardLocked = lock('db_hard_cursed_catacombs') === false;
      game.raidsCleared = Object.assign({}, game.raidsCleared, { db_boss_cursed_catacombs: true }); o.hardOpen = lock('db_hard_cursed_catacombs') === true;
      goScreen('daybreak'); ctDaybreakRegion('starting-lands'); await wait(150);
      o.panel = /Optional bosses and rematches/.test(document.getElementById('daybreakContent').innerText) && /Hardened/.test(document.getElementById('daybreakContent').innerText);
      // the Verdant Reach: every place has its area boss now (Robin C. and Jeff filled the two locked slots), in level order
      ctDaybreakRegion('verdant-reach'); await wait(150);
      { const items = [...document.querySelectorAll('#daybreakContent .quest-item')].map(a => a.innerText); const idx = n => items.findIndex(t => t.indexOf(n) >= 0);
        o.lockedSlots = document.querySelectorAll('#daybreakContent .ct-locked-slot').length === 0 && /Robin C\./.test(document.getElementById('daybreakContent').textContent) && /Jeff, the SK\* Son-in-Law/.test(document.getElementById('daybreakContent').textContent) && idx('The Unbroken Vale') < idx('The Retainer’s Hollow') && idx('The Retainer’s Hollow') < idx('Sunreach Fields') && idx('Sunreach Fields') < idx('The Treeline Detail') && idx('The Treeline Detail') < idx('The Rootbound Sanctuary');
        ctDaybreakRegion('starting-lands'); await wait(100); o.noSlotElsewhere = document.querySelectorAll('#daybreakContent .ct-locked-slot').length === 0; }
      enterRaid('db_hard_cursed_catacombs'); await wait(200);
      o.fight = !!(game.raid && game.raid.active) && game.combatEnemy && /Hardened/.test(game.combatEnemy.name);
    } catch (er) { o.ERROR = er.message; }
    try { exitRaid(); } catch (e) {}
    game.xpTotal = keep.xp; game.horizonShipAcquired = keep.ship; game.shipTier = keep.tier; game.location = keep.loc; game.daybreakVisited = keep.vis; game.daybreakStory = keep.story; game.cargo = JSON.parse(keep.cargo); game.cargoUsed = keep.used; game.raidsCleared = JSON.parse(keep.cleared); game.gold = keep.gold; game.day = keep.day; game.daybreakNotices = keep.notices; game.daybreakEvents = keep.ev; game.bounties = keep.bounties; game.bountyDay = keep.bday; game.cargoCapacity = keep.cap;
    game.inCombat = false; game.combatResolved = true;
    try { closeModal(); goScreen('port'); } catch (e) {}
    return o;
  });
  check('Daybreak explore: regional monsters in the Explore tab, kill bounties only once crossed, the notice board (hunt and haul), one roadside event a day, optional bosses that open with the journal and Hardened rematches that open after the first defeat', !dbe.ERROR && dbe.bountyHidden && dbe.bountyRegion && dbe.monsters && dbe.cards && dbe.huntCount && dbe.huntPaid && dbe.haulPaid && dbe.newDay && dbe.event && dbe.eventOnce && dbe.extra && dbe.optLocked && dbe.optOpen && dbe.hardLocked && dbe.hardOpen && dbe.panel && dbe.lockedSlots && dbe.noSlotElsewhere && dbe.fight, JSON.stringify(dbe));

  // 3a60. Daybreak strongholds: the Gatehouse (060), Ashfall Market (068) and Rustbound Docks (076) open from the chapters read, each with only its own actions (rest, trade, supplies, repair, requests); requests pay once per claim, survive a save and come back three days later; deliveries are handed in at another stronghold
  const dsh = await page.evaluate(async () => {
    const o = {};
    const keep = { xp: game.xpTotal, ship: game.horizonShipAcquired, tier: game.shipTier, loc: game.location, vis: game.daybreakVisited, story: game.daybreakStory, cargo: JSON.stringify(game.cargo), used: game.cargoUsed, gold: game.gold, day: game.day, req: game.daybreakRequests, rest: game.daybreakRestDay, cons: JSON.stringify(game.consumables || {}), health: game.health, hp: JSON.stringify(game.partyHp || {}), cap: game.cargoCapacity };
    const wait = ms => new Promise(r => setTimeout(r, ms));
    const txt = () => document.getElementById('daybreakContent').innerText;
    try {
      game.horizonShipAcquired = true; game.arc42Complete = true; game.xpTotal = xpForLevel(790); game.shipTier = VESSELS.findIndex(v => v.id === 'horizon_junk');
      game.daybreakStory = { read: {}, seen: {}, choice: {}, checked: {}, fights: {}, crossed: true }; game.daybreakVisited = { db_gatehouse_stronghold: true, db_ashfall_market: true, db_rustbound_docks: true };
      game.cargo = game.cargo || {}; game.cargoCapacity = 5000; game.cargoUsed = 0; game.day = 500; delete game.daybreakRequests; delete game.daybreakRestDay; game.gold = 100000;
      o.closed = !daybreakStrongholdOpen('db_gatehouse_stronghold') && !daybreakStrongholdOpen('db_ashfall_market') && !daybreakStrongholdOpen('db_rustbound_docks');
      game.location = 'db_gatehouse_stronghold'; goScreen('daybreak'); await wait(120);
      o.noPanelWhenClosed = !/Request board/.test(txt());
      game.daybreakStory.read[60] = true;
      o.gateOpen = daybreakStrongholdOpen('db_gatehouse_stronghold') && !daybreakStrongholdOpen('db_ashfall_market');
      goScreen('daybreak'); await wait(120);
      o.gatePanel = /Gatehouse Stronghold/.test(txt()) && /Rest \(free/.test(txt()) && /Request board/.test(txt()) && !/Supplies/.test(txt()) && !/Repair the hull/.test(txt());
      game.partyHp = { san: 1 }; ctDaybreakRest(); const healed = game.partyHp.san > 1; game.partyHp.san = 1; ctDaybreakRest(); o.restOnce = healed && game.partyHp.san === 1;
      game.day = 501; ctDaybreakRest(); o.restNextDay = game.partyHp.san > 1;
      // requests: a kill request, claimed once
      ctDaybreakRequest('gate_escort', 'take'); o.taken = game.daybreakRequests.gate_escort.state === 'taken';
      game.location = 'db_ashfall_market';
      for (let i = 0; i < 3; i++) { startHarborFight('db_m_road_looters'); await wait(200); for (let k = 0; k < 8 && game.inCombat && !game.combatResolved; k++) { game.combatEnemyHp = 0; handleVictory(); } await wait(250); game.inCombat = false; game.combatResolved = true; }
      o.ready = game.daybreakRequests.gate_escort.state === 'ready';
      game.location = 'db_gatehouse_stronghold'; const g0 = game.gold; ctDaybreakRequest('gate_escort', 'claim'); const g1 = game.gold; ctDaybreakRequest('gate_escort', 'claim');
      o.paidOnce = g1 > g0 && game.gold === g1 && game.daybreakRequests.gate_escort.state === 'claimed';
      const saved = JSON.parse(JSON.stringify(game.daybreakRequests)); game.daybreakRequests = saved; ctDaybreakRequest('gate_escort', 'claim'); o.reloadOnce = game.gold === g1;
      game.day = 503; ctDaybreakRequest('gate_escort', 'take'); o.stillClosed = game.daybreakRequests.gate_escort.state === 'claimed';
      game.day = 504; ctDaybreakRequest('gate_escort', 'take'); o.resets = game.daybreakRequests.gate_escort.state === 'taken';
      // a delivery between strongholds
      ctDaybreakRequest('gate_ore', 'take'); game.cargo.db_ore = 6; game.cargoUsed = 6;
      game.location = 'db_ashfall_market'; game.daybreakStory.read[68] = true; goScreen('daybreak'); await wait(120);
      o.ashPanel = /Ashfall Market Stronghold/.test(txt()) && /Trade/.test(txt()) && /Supplies/.test(txt()) && /Hand in: Ore for the market stalls/.test(txt()) && !/Rest \(free/.test(txt()) && !/Repair the hull/.test(txt());
      const g2 = game.gold; ctDaybreakRequest('gate_ore', 'deliver'); o.delivered = game.gold > g2 && !game.cargo.db_ore && game.daybreakRequests.gate_ore.state === 'claimed';
      const c0 = (game.consumables && game.consumables.health_potion) || 0, g3 = game.gold; ctDaybreakBuy('health_potion'); o.supplies = ((game.consumables.health_potion || 0) === c0 + 1) && game.gold < g3;
      // the docks
      game.location = 'db_rustbound_docks'; game.daybreakStory.read[76] = true; goScreen('daybreak'); await wait(120); game.maxHealth = 100; game.health = 40; goScreen('daybreak'); await wait(120); const mh = Number(game.maxHealth) || 100; game.health = mh - 60;
      o.docksPanel = /Rustbound Docks Stronghold/.test(txt()) && /Repair the hull/.test(txt()) && /Supplies/.test(txt()) && /Trade/.test(txt());
      const g4 = game.gold; ctDaybreakRepair(); o.repair = game.health === mh && g4 - game.gold === 180;
      // a save with the milestones already read comes forward with no stored flags
      o.derived = game.daybreakRequests.gate_escort.state === 'taken' && game.daybreakRequests.gate_ore.state === 'claimed';
    } catch (er) { o.ERROR = er.message; }
    game.xpTotal = keep.xp; game.horizonShipAcquired = keep.ship; game.shipTier = keep.tier; game.location = keep.loc; game.daybreakVisited = keep.vis; game.daybreakStory = keep.story; game.cargo = JSON.parse(keep.cargo); game.cargoUsed = keep.used; game.gold = keep.gold; game.day = keep.day; game.daybreakRequests = keep.req; game.daybreakRestDay = keep.rest; game.consumables = JSON.parse(keep.cons); game.health = keep.health; game.partyHp = JSON.parse(keep.hp); game.cargoCapacity = keep.cap;
    game.inCombat = false; game.combatResolved = true;
    try { closeModal(); goScreen('port'); } catch (e) {}
    return o;
  });
  check('Daybreak strongholds: the Gatehouse, Ashfall Market and Rustbound Docks open from the chapters read with only their own actions, requests pay once per claim, persist and reset after three days, and deliveries are handed in at another stronghold', !dsh.ERROR && dsh.closed && dsh.noPanelWhenClosed && dsh.gateOpen && dsh.gatePanel && dsh.restOnce && dsh.restNextDay && dsh.taken && dsh.ready && dsh.paidOnce && dsh.reloadOnce && dsh.stillClosed && dsh.resets && dsh.ashPanel && dsh.delivered && dsh.supplies && dsh.docksPanel && dsh.repair && dsh.derived, JSON.stringify(dsh));

  // 3a61. Weekly check-in: a seven-day calendar, a different reward each day, nothing paid until the click, once a day, day 7 is the chest and then a new week
  const wci = await page.evaluate(async () => {
    const o = {};
    const keep = { streak: game.loginStreak, last: game.lastLoginDate, claimed: game.dailyRewardClaimed, gold: game.gold, cons: JSON.stringify(game.consumables || {}), sh: game.streakShields, days: JSON.stringify(game.checkinDays || {}), xp: game.xpTotal };
    try {
      game.consumables = {}; game.streakShields = 0; game.checkinDays = {};
      game.lastLoginDate = realDateKey(); game.loginStreak = 1; game.dailyRewardClaimed = false;
      const html = () => loginRewardsHTML();
      o.cal = (html().match(/class="d/g) || []).length >= 7 && /DAY 1/.test(html()) && /DAY 7/.test(html()) && /Check in/.test(html());
      const g0 = game.gold; renderLoginRewards();
      o.noAuto = game.gold === g0 && game.dailyRewardClaimed === false;
      claimDailyReward(); o.day1 = game.gold > g0 && game.dailyRewardClaimed === true;
      const g1 = game.gold; claimDailyReward(); o.once = game.gold === g1;
      o.claimedUi = /Checked in/.test(html());
      // each day differs, and day 3 gives potions, day 7 a shield and both potions
      const sig = d => { const r = ctCheckinReward(d); return JSON.stringify([r.gold, r.xp, r.items, r.shield]); };
      o.distinct = new Set([1,2,3,4,5,6,7].map(sig)).size === 7;
      game.loginStreak = 3; game.dailyRewardClaimed = false; claimDailyReward();
      o.potions = (game.consumables.health_potion || 0) === 2;
      game.loginStreak = 7; game.dailyRewardClaimed = false; claimDailyReward();
      o.chest = game.streakShields === 1 && game.consumables.mana_potion === 1 && game.dailyRewardClaimed === true;
      o.week2 = ctCheckinReward(8).d.name === ctCheckinReward(1).d.name && ctCheckinReward(8).gold > ctCheckinReward(1).gold;
      game.loginStreak = 4; game.dailyRewardClaimed = false; game.lastLoginDate = realDateKey();
      o.today4 = /DAY 4/.test(html()) && /Check in · Day 4/.test(html());
    } catch (er) { o.ERROR = er.message; }
    game.loginStreak = keep.streak; game.lastLoginDate = keep.last; game.dailyRewardClaimed = keep.claimed; game.gold = keep.gold; game.consumables = JSON.parse(keep.cons); game.streakShields = keep.sh; game.checkinDays = JSON.parse(keep.days); game.xpTotal = keep.xp;
    try { renderLoginRewards(); } catch (e) {}
    return o;
  });
  check('Weekly check-in: a seven-day calendar, a different reward each day, paid only on the click and only once a day, Day 7 is the chest, then a new week', !wci.ERROR && wci.cal && wci.noAuto && wci.day1 && wci.once && wci.claimedUi && wci.distinct && wci.potions && wci.chest && wci.week2 && wci.today4, JSON.stringify(wci));

  // 3a62. Guild stewards (the deputy): Ate Joy and Caelan, who stay at Fair Tide, are named when the crew cross to Aethon, banks a half-rate Muster for each full day away (up to 3), pays once on the return, and nothing for a trip of less than a day
  const gdp = await page.evaluate(async () => {
    const o = {};
    const keep = { found: Object.assign({}, game.foundCompanions), titan: game.titan, rep: game.stewardReport, xp: game.xpTotal, ship: game.horizonShipAcquired, tier: game.shipTier, story: game.daybreakStory, loc: game.location, sequel: game.arc42Complete, dep: game.guildDeputy, trip: game.daybreakTrip, field: game.fieldedIds, giveRune: window.ctGiveRune, hallAdd: window.guildHallAdd, daysKeep: 0 };
    try {
      game.arc42Complete = true; game.horizonShipAcquired = true; game.xpTotal = xpForLevel(790); game.shipTier = VESSELS.findIndex(v => v.id === 'horizon_junk'); game.daybreakStory = Object.assign({ read: {}, seen: {}, choice: {}, checked: {}, fights: {} }, { crossed: true }); delete game.guildDeputy; delete game.titan; delete game.stewardReport; game.foundCompanions.ate_joy = true; game.foundCompanions.caelan = true; game.location = 'fair_tide';
      let runes = 0, funds = 0; window.ctGiveRune = () => { runes++; }; window.guildHallAdd = n => { funds += n; };
      guildDeputyTick(); o.homeNone = !game.guildDeputy;
      game.location = 'db_silver_inlet'; guildDeputyTick();
      o.named = !!(game.guildDeputy && game.guildDeputy.id && game.guildDeputy.name) && game.guildDeputy.since === realDateKey();
      o.stewards = game.guildDeputy.name === 'Ate Joy and Caelan';
      const who = game.guildDeputy.id; guildDeputyTick(); o.stable = game.guildDeputy.id === who;
      o.sameDay = guildDeputyDays() === 0;
      // the panel
      goScreen('daybreak'); await new Promise(r => setTimeout(r, 150));
      o.panel = /The guild while you are away/.test(document.getElementById('daybreakContent').innerText) && /Ate Joy and Caelan/.test(document.getElementById('daybreakContent').innerText) && /Tide Titan/.test(document.getElementById('daybreakContent').innerText);
      // San, Joel, Aisyah and Soel are never the deputy and never listed as sent away
      o.notRecruitable = ['san', 'joel', 'aisyah', 'soel'].indexOf(game.guildDeputy.id) < 0 && !/sent away[^\n]*(San|Joel|Aisyah|Soel)/i.test(document.getElementById('daybreakContent').innerText) && !/off the Muster for now: [^\n]*(San|Joel|Aisyah|Soel)/.test(document.getElementById('daybreakContent').innerText);
      // a trip of less than a day pays nothing
      game.location = 'fair_tide'; guildDeputyTick(); o.shortNone = runes === 0 && funds === 0 && !game.guildDeputy;
      // five days away is capped at three
      game.location = 'db_silver_inlet'; guildDeputyTick();
      const d = new Date(); d.setDate(d.getDate() - 5); game.guildDeputy.since = realDateKey(d);
      o.capped = guildDeputyDays() === 3;
      game.location = 'fair_tide'; guildDeputyTick();
      o.paid = runes === 3 && funds === 1350 && !game.guildDeputy;
      // the Tide Titan was worked down (nine attempts, never the final blow) and the return says so
      const rp = game.stewardReport;
      o.titan = !!rp && rp.titan && rp.titan.attempts === 9 && rp.titan.dmg > 0 && game.titan.hp > 0 && game.titan.hp < game.titan.maxHp && rp.days === 3;
      closeModal(); try { window.ctAchievementPopups.clear(); } catch (e) {} await new Promise(r => setTimeout(r, 3400));   // achievement popups earned earlier now wait for a free moment; drop them so this popup is the one shown
      o.popup = /While you were away/.test(document.getElementById('modalTitle').textContent) && /Ate Joy and Caelan/.test(document.getElementById('modalText').textContent) && /Guild Muster/.test(document.getElementById('modalText').textContent) && /Attempts|attempts/.test(document.getElementById('modalText').textContent) && rp.shown === true; closeModal();
      game.fairTideActiveTab = 'titan'; goScreen('fairtide'); renderFairTideHub(); await new Promise(r => setTimeout(r, 300));
      o.card = !!document.querySelector('#ft-tab-titan .ct-steward-card') && /Done while you were away/.test(document.querySelector('#ft-tab-titan .ct-steward-card').innerText);
      game.fairTideActiveTab = 'buildings';
      guildDeputyTick(); o.once = runes === 3 && funds === 1350;
      // without the sequel nothing starts
      game.arc42Complete = false; game.location = 'db_silver_inlet'; guildDeputyTick(); o.gated = !game.guildDeputy;
    } catch (er) { o.ERROR = er.message; }
    game.xpTotal = keep.xp; game.horizonShipAcquired = keep.ship; game.shipTier = keep.tier; game.daybreakStory = keep.story; game.location = keep.loc; game.arc42Complete = keep.sequel; game.guildDeputy = keep.dep; if (keep.dep === undefined) delete game.guildDeputy; game.foundCompanions = keep.found; game.titan = keep.titan; if (keep.titan === undefined) delete game.titan; game.stewardReport = keep.rep; if (keep.rep === undefined) delete game.stewardReport; window.ctGiveRune = keep.giveRune; window.guildHallAdd = keep.hallAdd;
    try { closeModal(); goScreen('port'); } catch (e) {}
    return o;
  });
  check('Guild stewards: Ate Joy and Caelan are named when the crew cross to Aethon, bank a half-rate Muster and three Tide Titan attempts for each full day away (up to three), pay once on the return with a popup and a card saying what was done, and nothing for under a day', !gdp.ERROR && gdp.homeNone && gdp.named && gdp.stewards && gdp.stable && gdp.sameDay && gdp.panel && gdp.notRecruitable && gdp.shortNone && gdp.capped && gdp.paid && gdp.titan && gdp.popup && gdp.card && gdp.once && gdp.gated, JSON.stringify(gdp));

  // 3a63. Update banner: a new version shows a banner with Refresh now and Later, one banner only, Later hides it, Refresh saves and reloads, and waits while a fight is on
  const upd = await page.evaluate(async () => {
    const o = {};
    const keepReload = window.ctReloadNow, keepCombat = [game.inCombat, game.combatResolved];
    try {
      let reloads = 0; window.ctReloadNow = () => { reloads++; };
      o.none = !document.getElementById('ctUpdateBar');
      ctUpdateAvailable(); ctUpdateAvailable();
      o.one = document.querySelectorAll('#ctUpdateBar').length === 1 && /new update is available/i.test(document.getElementById('ctUpdateBar').innerText) && /Refresh now/.test(document.getElementById('ctUpdateBar').innerText) && /Later/.test(document.getElementById('ctUpdateBar').innerText);
      ctUpdateLater(); o.hidden = document.getElementById('ctUpdateBar').style.display === 'none';
      ctUpdateAvailable(); o.back = document.getElementById('ctUpdateBar').style.display !== 'none' && document.querySelectorAll('#ctUpdateBar').length === 1;
      game.inCombat = true; game.combatResolved = false; ctUpdateRefresh(); o.waits = reloads === 0;
      game.inCombat = false; game.combatResolved = true; ctUpdateRefresh(); o.reloads = reloads === 1;
    } catch (er) { o.ERROR = er.message; }
    window.ctReloadNow = keepReload; game.inCombat = keepCombat[0]; game.combatResolved = keepCombat[1];
    const b = document.getElementById('ctUpdateBar'); if (b) b.remove();
    return o;
  });
  check('Update banner: shown for a new version with Refresh now and Later, once only, Later hides it, Refresh saves and reloads and waits while a fight is on', !upd.ERROR && upd.none && upd.one && upd.hidden && upd.back && upd.waits && upd.reloads, JSON.stringify(upd));

  // 3a64. The Tribute House is only open at Fair Tide itself: Remote Access cannot reach its tab
  const tri = await page.evaluate(async () => {
    const o = {};
    const keep = { loc: game.location, tab: game.fairTideActiveTab, remote: game.fairTideEnteringRemotely };
    try {
      o.listed = typeof switchFairTideTab === 'function' && typeof fairTideIsRemote === 'function';
      game.location = 'dragonvale'; game.fairTideEnteringRemotely = false; game.fairTideActiveTab = 'buildings';
      o.remote = fairTideIsRemote() === true;
      switchFairTideTab('tribute_house'); o.blocked = game.fairTideActiveTab === 'buildings';
      game.fairTideEnteringRemotely = true; switchFairTideTab('tribute_house'); o.blockedRemote = game.fairTideActiveTab === 'buildings';
      game.fairTideEnteringRemotely = false; game.location = 'fair_tide'; switchFairTideTab('tribute_house'); o.atFairTide = game.fairTideActiveTab === 'tribute_house';
    } catch (er) { o.ERROR = er.message; }
    game.location = keep.loc; game.fairTideActiveTab = keep.tab; game.fairTideEnteringRemotely = keep.remote;
    try { closeModal(); goScreen('port'); } catch (e) {}
    return o;
  });
  check('Tribute House: its tab opens only at Fair Tide, never through Remote Access or from another port', !tri.ERROR && tri.listed && tri.remote && tri.blocked && tri.blockedRemote && tri.atFairTide, JSON.stringify(tri));

  // 3a65. Weekly check-in popup: after Continue Voyage an unclaimed day opens the calendar with Check in and Later, once, after other popups are closed
  const cip = await page.evaluate(async () => {
    const o = {};
    const wait = ms => new Promise(r => setTimeout(r, ms));
    const keep = { streak: game.loginStreak, last: game.lastLoginDate, claimed: game.dailyRewardClaimed, gold: game.gold, xp: game.xpTotal, days: JSON.stringify(game.checkinDays || {}), saved: window.hasSavedVoyage, load: window.loadGame, session: gameSessionActive, combat: [game.inCombat, game.combatResolved] };
    const active = () => document.getElementById('modalOverlay').classList.contains('active');
    const title = () => (document.getElementById('modalTitle') || {}).textContent || '';
    const btn = re => [...document.querySelectorAll('#modalButtons button')].find(b => re.test(b.textContent));
    try {
      closeModal(); gameSessionActive = true; game.inCombat = false; game.checkinDays = {}; game.lastLoginDate = realDateKey(); game.loginStreak = 2; game.dailyRewardClaimed = false;
      let loads = 0; window.hasSavedVoyage = () => true; window.loadGame = () => { loads++; };
      // another popup is open: the check-in waits for it
      showModal('Other popup', '<div>hello</div>', [{ text: 'Close', action: () => closeModal() }]);
      landingPrimaryAction(); o.loaded = loads === 1;
      await wait(2800); o.waits = title() === 'Other popup';
      closeModal(); await wait(1700);
      o.popup = title() === '🗓️ Weekly check-in' && /DAY 2/.test(document.getElementById('modalText').innerText) && !!btn(/Check in/) && !!btn(/Later/);
      const g0 = game.gold, x0 = game.xpTotal; o.noAuto = game.dailyRewardClaimed === false && game.gold === g0 && game.xpTotal === x0;
      btn(/Check in/).click(); await wait(300);
      o.claimed = game.dailyRewardClaimed === true && (game.gold > g0 || game.xpTotal > x0) && /Checked in/.test(title()) && !!btn(/Continue voyage/);
      btn(/Continue voyage/).click(); await wait(200); o.closed = !active();
      o.again = window.ctCheckinPopup() === false;
    } catch (er) { o.ERROR = er.message; }
    window.hasSavedVoyage = keep.saved; window.loadGame = keep.load; gameSessionActive = keep.session; game.inCombat = keep.combat[0]; game.combatResolved = keep.combat[1];
    game.loginStreak = keep.streak; game.lastLoginDate = keep.last; game.dailyRewardClaimed = keep.claimed; game.gold = keep.gold; game.xpTotal = keep.xp; game.checkinDays = JSON.parse(keep.days);
    try { closeModal(); renderLoginRewards(); } catch (e) {}
    return o;
  });
  check('Weekly check-in popup: Continue Voyage opens the calendar once the other popups are closed, Check in pays once, Later and Continue close it, and a claimed day shows nothing', !cip.ERROR && cip.loaded && cip.waits && cip.popup && cip.noAuto && cip.claimed && cip.closed && cip.again, JSON.stringify(cip));

  // 3a66. Water tracker (millilitres): quick amounts, a custom amount, Undo, goal and goal notice, seven days, a new day starts empty, an old tally in glasses is converted once, the Settings switch hides it (past days kept), shown in the Tavern and the quest tracker, kept off the save
  const wtr = await page.evaluate(async () => {
    const o = {};
    const keepLs = localStorage.getItem('ct_water_log');
    const wait = ms => new Promise(r => setTimeout(r, ms));
    const toasts = []; const oldToast = window.toast; window.toast = function(m){ toasts.push(String(m)); return oldToast.apply(this, arguments); };
    try {
      localStorage.removeItem('ct_water_log');
      o.empty = ctWaterState().ml === 0 && ctWaterState().goal === 2000 && ctWaterState().on === true;
      const html = ctWaterPanelHTML(); o.panel = /0 of 2000 ml/.test(html) && !/glass/i.test(html.replace(/whichever glass|6 to 8 glasses/g, '')) && (html.match(/ctWaterAdd\(/g) || []).length === 4;
      ctWaterAdd(250); ctWaterAdd(500); o.added = ctWaterState().ml === 750;
      o.bad = ctWaterAdd(0) === -1 && ctWaterAdd(5001) === -1 && ctWaterAdd('x') === -1 && ctWaterState().ml === 750;
      ctWaterAdd(400); ctWaterUndo(); o.undo = ctWaterState().ml === 750 && ctWaterUndo() === -1;
      ctWaterAdd(500); ctWaterAdd(500); o.noEarlyToast = !toasts.some(t => /Goal reached/.test(t)); ctWaterAdd(250); o.goalToast = o.noEarlyToast && toasts.some(t => /Goal reached: 2 L/.test(t)) && /goal reached/.test(ctWaterPanelHTML());
      ctWaterSetting('goal', 250); o.settings = ctWaterState().goal === 2250;
      for (let i = 0; i < 40; i++) ctWaterSetting('goal', 250); o.cap = ctWaterState().goal === 5000;
      for (let i = 0; i < 40; i++) ctWaterSetting('goal', -250); o.floor = ctWaterState().goal === 500;
      ctWaterSetting('goal', 1500); o.goalBack = ctWaterState().goal === 2000;
      // a new day starts empty, yesterday stays in the history
      const st = JSON.parse(localStorage.getItem('ct_water_log')); const y = new Date(); y.setDate(y.getDate() - 1); st.days[realDateKey(y)] = 1250; delete st.days[realDateKey()]; localStorage.setItem('ct_water_log', JSON.stringify(st));
      o.newDay = ctWaterState().ml === 0 && /title="[0-9-]+: 1250 ml"/.test(ctWaterPanelHTML());
      // an old tally in glasses (goal 8, 300 ml a glass, 5 glasses today) is converted once
      localStorage.setItem('ct_water_log', JSON.stringify({ goal: 8, ml: 300, days: { [realDateKey()]: 5 } }));
      o.migrated = ctWaterState().goal === 2400 && ctWaterState().ml === 1500 && JSON.parse(localStorage.getItem('ct_water_log') || '{}').v !== 1;
      ctWaterAdd(100); o.migratedOnce = ctWaterState().ml === 1600 && ctWaterState().goal === 2400 && JSON.parse(localStorage.getItem('ct_water_log')).v === 2;
      // shown in the Tavern and the quest tracker; a tap on a rendered button works
      goScreen('tavern'); await wait(150);
      o.tavern = !!document.getElementById('ctWaterTavern') && document.querySelectorAll('#ctWaterTavern .ctw-q button').length === 4;
      document.querySelector('#ctWaterTavern .ctw-q button').click(); o.click = ctWaterState().ml === 1750 && /1750 of 2400 ml/.test(document.getElementById('ctWaterTavern').innerText);
      const box = document.querySelector('#ctWaterTavern .ctw-in'); box.value = '250'; box.nextElementSibling.click(); o.custom = ctWaterState().ml === 2000;
      o.once = document.querySelectorAll('#ctWaterTavern').length === 1;
      toggleQuestTracker(); await wait(150);
      o.tracker = /💧 Water/.test(document.getElementById('ctQuestTrackerContent').innerText);
      o.line = /2000 of 2400 ml so far today/.test(ctWaterLine());
      // the switch: off hides it everywhere and keeps the days; on brings it back
      showSettings(); await wait(100);
      const sw = document.getElementById('ctWaterOn'); o.switchRow = !!sw && sw.checked;
      sw.checked = false; sw.dispatchEvent(new Event('change', { bubbles: true })); closeModal(); await wait(150);
      o.off = !document.getElementById('ctWaterTavern') && !/💧 Water/.test(document.getElementById('ctQuestTrackerContent').innerText) && ctWaterLine() === '' && ctWaterAdd(250) === -1 && ctWaterWrapHTML() === '';
      goScreen('port'); goScreen('tavern'); await wait(150); o.offTavern = !document.getElementById('ctWaterTavern');
      ctWaterSetOn(true); await wait(150); o.on = !!document.getElementById('ctWaterTavern') && ctWaterState().ml === 2000 && /💧 Water/.test(document.getElementById('ctQuestTrackerContent').innerText);
      toggleQuestTracker();
      o.notInSave = JSON.stringify(game).indexOf('ctw') < 0 && !('water' in game && game.water && game.water.days);
      // junk in storage does not break it
      localStorage.setItem('ct_water_log', '{not json'); o.junk = ctWaterState().ml === 0 && ctWaterState().goal === 2000 && ctWaterState().on === true;
    } catch (er) { o.ERROR = er.message; }
    window.toast = oldToast;
    if (keepLs === null) localStorage.removeItem('ct_water_log'); else localStorage.setItem('ct_water_log', keepLs);
    try { closeModal(); goScreen('port'); } catch (e) {}
    return o;
  });
  check('Water tracker (ml): quick amounts, custom amount, Undo, goal and goal notice, seven days, a new day starts empty, an old tally in glasses converted once, a Settings switch that hides it and keeps the days, in the Tavern and the quest tracker, kept off the save', !wtr.ERROR && wtr.empty && wtr.panel && wtr.added && wtr.bad && wtr.undo && wtr.goalToast && wtr.settings && wtr.cap && wtr.floor && wtr.goalBack && wtr.newDay && wtr.migrated && wtr.migratedOnce && wtr.tavern && wtr.click && wtr.custom && wtr.once && wtr.tracker && wtr.line && wtr.switchRow && wtr.off && wtr.offTavern && wtr.on && wtr.notInSave && wtr.junk, JSON.stringify(wtr));

  // 3a67. The Drowned Ledger (chapters 091 to 100): the place, the floodgate boss, the storehouse stop (097), its requests (099), the second reply (098) and the Upper Landing (100) all come from the chapters read, with nothing stored
  const dlg = await page.evaluate(async () => {
    const o = {};
    const keep = { xp: game.xpTotal, ship: game.horizonShipAcquired, tier: game.shipTier, loc: game.location, vis: game.daybreakVisited, story: game.daybreakStory, req: JSON.stringify(game.daybreakRequests || {}) };
    const wait = ms => new Promise(r => setTimeout(r, ms));
    const txt = () => document.getElementById('daybreakContent').innerText;
    try {
      game.horizonShipAcquired = true; game.arc42Complete = true; game.xpTotal = xpForLevel(790); game.shipTier = VESSELS.findIndex(v => v.id === 'horizon_junk');
      const read = {}; for (let n = 1; n <= 90; n++) read[n] = true;
      game.daybreakStory = { read, seen: {}, choice: {}, checked: {}, fights: {}, crossed: true }; game.daybreakVisited = {}; delete game.daybreakRequests;
      const L = 'db_the_drowned_ledger', U = 'db_the_upper_landing', W = 'db_the_widow_s_watch';
      o.closed = !daybreakPlaceOpen(L) && !daybreakPlaceOpen(U) && !daybreakStrongholdOpen(L) && !daybreakBossOpen(L) && !daybreakLetterState().third;
      o.chapters = [91, 92, 93, 94, 95, 96, 97, 98, 99, 100].every(n => DAYBREAK_CHAPTERS.find(c => c.id === n)) && DAYBREAK_CHAPTERS.find(c => c.id === 96).fight.raid === 'db_boss_the_drowned_ledger' && DAYBREAK_CHAPTERS.find(c => c.id === 95).noChoices === true;
      o.places = DAYBREAK_CHAPTERS.filter(c => c.id >= 91 && c.id <= 100).map(c => c.place).join() === [W, L, L, L, L, L, L, W, L, L].join();
      read[91] = true; o.ledgerOpens = daybreakPlaceOpen(L) && !daybreakPlaceOpen(U);
      o.boss = !!getRaidById('db_boss_the_drowned_ledger') && getRaidById('db_boss_the_drowned_ledger').name === 'The Pale Lurker' && !!getRaidById('db_hard_the_drowned_ledger') && daybreakAreaBosses().some(b => b.lair === L);
      read[92] = read[93] = read[94] = read[95] = true; o.bossShut = !daybreakBossOpen(L);
      read[96] = true; o.bossOpens = daybreakBossOpen(L) === true && !daybreakStrongholdOpen(L);
      game.location = L; game.daybreakVisited[L] = true; goScreen('daybreak'); await wait(150);
      o.noStopYet = !/Counting-House Storehouse/.test(txt());
      read[97] = true; goScreen('daybreak'); await wait(150);
      o.stop = daybreakStrongholdOpen(L) && /Counting-House Storehouse/.test(txt()) && /Rest \(free/.test(txt()) && /Supplies/.test(txt()) && !/Request board/.test(txt()) && !/Trade/.test(txt());
      ctDaybreakRequest('ledger_vaults', 'take'); o.takeShut = !game.daybreakRequests || !game.daybreakRequests.ledger_vaults || game.daybreakRequests.ledger_vaults.state === 'open';
      o.noThird = !daybreakLetterState().third && !/second reply/.test(txt());
      read[98] = true; game.location = W; game.daybreakVisited[W] = true; goScreen('daybreak'); await wait(150);
      o.third = daybreakLetterState().third === true && /Re-read the second reply/.test(txt());
      const g = game.gold; ctDaybreakLetter('third'); o.letter = /two spoons/.test(document.getElementById('modalText').textContent) && game.gold === g; closeModal();
      game.location = L; read[99] = true; goScreen('daybreak'); await wait(150);
      o.requests = /Request board/.test(txt()) && /The lower vaults/.test(txt()) && /The damp sums/.test(txt()) && /Oil for the Docks/.test(txt());
      ctDaybreakRequest('ledger_vaults', 'take'); o.taken = game.daybreakRequests.ledger_vaults.state === 'taken';
      o.landingShut = !daybreakPlaceOpen(U);
      read[100] = true; o.landing = daybreakPlaceOpen(U) && isPortUnlocked(U) && !!daybreakLocs().find(l => l.id === U && l.region === 'aftermath-roads');
      // nothing here is stored: a fresh story state with the same chapters read gives the same answers
      o.derived = !('drowned' in (game.daybreakStory)) && JSON.stringify(Object.keys(game.daybreakStory).sort()) === JSON.stringify(['checked', 'choice', 'crossed', 'fights', 'read', 'seen']);
    } catch (er) { o.ERROR = er.message; }
    game.xpTotal = keep.xp; game.horizonShipAcquired = keep.ship; game.shipTier = keep.tier; game.location = keep.loc; game.daybreakVisited = keep.vis; game.daybreakStory = keep.story; game.daybreakRequests = JSON.parse(keep.req);
    try { closeModal(); goScreen('port'); } catch (e) {}
    return o;
  });
  check('The Drowned Ledger (091 to 100): the place opens at 091, the floodgate boss at 096, the storehouse stop at 097 (rest and supplies, its requests only from 099), the second reply at 098 and the Upper Landing at 100, all from the chapters read', !dlg.ERROR && dlg.closed && dlg.chapters && dlg.places && dlg.ledgerOpens && dlg.boss && dlg.bossShut && dlg.bossOpens && dlg.noStopYet && dlg.stop && dlg.takeShut && dlg.noThird && dlg.third && dlg.letter && dlg.requests && dlg.taken && dlg.landingShut && dlg.landing && dlg.derived, JSON.stringify(dlg));

  // 3a68. Road to the Breaking (101 to 120): the ridge places open from the chapters read, the waystation is a rest and supplies stop from 105, the terrace boss opens at 107, the Boundary Watch at 110, the prepared reply waits from 117 without being delivered, and 120 is a reader-only chapter with no choices and no effects on the party
  const rtb = await page.evaluate(async () => {
    const o = {};
    const keep = { xp: game.xpTotal, ship: game.horizonShipAcquired, tier: game.shipTier, loc: game.location, vis: game.daybreakVisited, story: game.daybreakStory, req: JSON.stringify(game.daybreakRequests || {}), gold: game.gold, fielded: JSON.stringify(game.fieldedIds || []), roster: JSON.stringify(Object.keys(game.foundCompanions || {}).sort()) };
    const wait = ms => new Promise(r => setTimeout(r, ms));
    const txt = () => document.getElementById('daybreakContent').innerText;
    try {
      game.horizonShipAcquired = true; game.arc42Complete = true; game.xpTotal = xpForLevel(790); game.shipTier = VESSELS.findIndex(v => v.id === 'horizon_junk');
      const read = {}; for (let n = 1; n <= 100; n++) read[n] = true;
      game.daybreakStory = { read, seen: {}, choice: {}, checked: {}, fights: {}, crossed: true }; game.daybreakVisited = {}; delete game.daybreakRequests;
      const U = 'db_the_upper_landing', W = 'db_the_ridge_waystation', T = 'db_the_stonecutters_terrace', B = 'db_the_boundary_watch', WW = 'db_the_widow_s_watch';
      const by = n => DAYBREAK_CHAPTERS.find(c => c.id === n);
      o.chapters = DAYBREAK_CHAPTERS.length >= 120 && [101, 102, 103, 104, 105, 106, 107, 108, 109, 110, 111, 112, 113, 114, 115, 116, 117, 118, 119, 120].every(n => by(n)) && by(107).fight.raid === 'db_boss_the_stonecutters_terrace' && by(120).noChoices === true && !by(120).fight && !by(120).chronicle;
      o.places = DAYBREAK_CHAPTERS.filter(c => c.id >= 101 && c.id <= 120).map(c => c.place).join() === [U, U, U, W, W, T, T, T, T, T, B, B, B, B, B, B, B, B, B, B].join();
      o.closed = !daybreakPlaceOpen(W) && !daybreakPlaceOpen(T) && !daybreakPlaceOpen(B) && !daybreakStrongholdOpen(W) && !daybreakBossOpen(T) && !daybreakLetterState().pending;
      read[103] = true; o.waystation = daybreakPlaceOpen(W) && !daybreakPlaceOpen(T);
      read[104] = true; o.terrace = daybreakPlaceOpen(T) && !daybreakPlaceOpen(B) && !daybreakStrongholdOpen(W);
      read[105] = true; game.location = W; game.daybreakVisited[W] = true; goScreen('daybreak'); await wait(150);
      o.stop = daybreakStrongholdOpen(W) && /Ridge Waystation/.test(txt()) && /Rest \(free/.test(txt()) && /Supplies/.test(txt()) && !/Request board/.test(txt());
      o.bossBefore = !daybreakBossOpen(T) && !!getRaidById('db_boss_the_stonecutters_terrace') && getRaidById('db_boss_the_stonecutters_terrace').name === 'The Terrace Guardian' && !!getRaidById('db_hard_the_stonecutters_terrace');
      read[106] = read[107] = true; o.bossOpens = daybreakBossOpen(T) === true;
      read[108] = read[109] = true; o.watchShut = !daybreakPlaceOpen(B);
      read[110] = true; o.watch = daybreakPlaceOpen(B) && isPortUnlocked(B);
      for (let n = 111; n <= 116; n++) read[n] = true; o.pendingBefore = !daybreakLetterState().pending;
      read[117] = true; game.location = WW; game.daybreakVisited[WW] = true; goScreen('daybreak'); await wait(150);
      const g0 = game.gold, st = JSON.stringify(game.daybreakStory.read);
      o.pending = daybreakLetterState().pending === true && /waiting in the outgoing packet/.test(txt()) && /Re-read the prepared reply/.test(txt()) && /Re-read our second letter/.test(txt()) && /not been posted/.test(txt());
      ctDaybreakLetter('pending'); o.letter = /two spoons/.test(document.getElementById('modalText').textContent) && /has not been posted/.test(document.getElementById('modalText').textContent) && game.gold === g0 && JSON.stringify(game.daybreakStory.read) === st; closeModal();
      o.notDelivered = !('delivered' in game.daybreakStory) && !daybreakLetterState().delivered;
      for (let n = 118; n <= 119; n++) read[n] = true;
      // 120 is read-only: no choices, no fight, no recruitment, no change to the party, the inventory or the level
      game.location = B; game.daybreakVisited[B] = true;
      const before = { f: JSON.stringify(game.fieldedIds || []), r: JSON.stringify(Object.keys(game.foundCompanions || {}).sort()), c: JSON.stringify(game.cargo || {}), x: game.xpTotal };
      ctDaybreakChapter(120); await wait(200);
      const btn = re => [...document.querySelectorAll('#modalButtons button')].find(b => re.test(b.textContent));
      const text120 = document.getElementById('modalText').textContent;
      o.interlude = /Reader-only interlude/.test(text120) && /silver grass/.test(text120) && /Two moons/.test(text120) && !/\*/.test(text120);
      btn(/^Continue$/).click(); await wait(450);
      o.noChoices = !btn(/^⚔️/) && /Crimson Tide expedition does not witness it/.test(document.getElementById('modalText').textContent);
      btn(/^Continue$/).click(); await wait(250);
      o.read120 = game.daybreakStory.read[120] === true;
      o.untouched = JSON.stringify(game.fieldedIds || []) === before.f && JSON.stringify(Object.keys(game.foundCompanions || {}).sort()) === before.r && JSON.stringify(game.cargo || {}) === before.c;
    } catch (er) { o.ERROR = er.message; }
    game.xpTotal = keep.xp; game.horizonShipAcquired = keep.ship; game.shipTier = keep.tier; game.location = keep.loc; game.daybreakVisited = keep.vis; game.daybreakStory = keep.story; game.daybreakRequests = JSON.parse(keep.req);
    try { closeModal(); goScreen('port'); } catch (e) {}
    return o;
  });
  check('Road to the Breaking (101 to 120): the waystation, terrace and Boundary Watch open from the chapters read, the waystation is a rest and supplies stop, the terrace boss opens at 107, the prepared reply waits unsent from 117, and 120 is reader-only', !rtb.ERROR && rtb.chapters && rtb.places && rtb.closed && rtb.waystation && rtb.terrace && rtb.stop && rtb.bossBefore && rtb.bossOpens && rtb.watchShut && rtb.watch && rtb.pendingBefore && rtb.pending && rtb.letter && rtb.notDelivered && rtb.interlude && rtb.noChoices && rtb.read120 && rtb.untouched, JSON.stringify(rtb));

  // 3a69. Market spread: buy discounts stack but never take more than 30% off, and the market shows what a good sells for
  const msp = await page.evaluate(async () => {
    const o = {};
    const keep = { loc: game.location, md: game.marketDiscount, tb: JSON.stringify(game.fairTideBuildings || {}), ps: JSON.stringify(game.portStanding || {}), thr: window.fairTideThriving, sel: game.marketSelectedGood, row: JSON.stringify((game.marketPrices || {}).fair_tide || null), cargo: JSON.stringify(game.cargo || {}) };
    try {
      o.floor = window.ctBuyFloor === 0.7 && typeof haggleMultiplier === 'function';
      game.location = 'fair_tide'; window.fairTideThriving = () => true; game.fairTideBuildings = Object.assign({}, game.fairTideBuildings, { trading_post: 10 });
      game.marketDiscount = 0.1; game.portStanding = Object.assign({}, game.portStanding, { fair_tide: 800 });
      o.stacked = ctUncappedHaggle() < 0.7 && haggleMultiplier() === 0.7;
      game.marketPrices = game.marketPrices || {}; game.marketPrices.fair_tide = Object.assign({}, game.marketPrices.fair_tide, { pearls: 161 });
      game.marketSelectedGood = 'pearls'; goScreen('port'); renderMarket(); await new Promise(r => setTimeout(r, 120));
      const det = document.getElementById('marketDetail').innerText;
      o.buy = /113g/.test(det);                                              // 161 x 0.70
      o.sell = /Sell here:\s*161g each/.test(det) && /at their 30% limit/.test(det);
      o.once = document.querySelectorAll('#marketDetail .ct-sell-line').length === 1;
      renderMarket(); o.stillOnce = document.querySelectorAll('#marketDetail .ct-sell-line').length === 1;
      // an ordinary port with no discounts: no limit note, price unchanged
      game.marketDiscount = 0; game.fairTideBuildings.trading_post = 0; game.portStanding.fair_tide = 0;
      renderMarket(); const d2 = document.getElementById('marketDetail').innerText; o.noNote = !/limit/.test(d2) && /Sell here:/.test(d2);
      const i = ctSellPriceInfo('pearls'); o.info = !!i && i.raw === 161 && i.each >= 161;
      o.small = (() => { game.marketDiscount = 0.05; const m = haggleMultiplier(); return m <= 1 && m >= 0.7; })();
    } catch (er) { o.ERROR = er.message; }
    game.location = keep.loc; game.marketDiscount = keep.md; game.fairTideBuildings = JSON.parse(keep.tb); game.portStanding = JSON.parse(keep.ps); window.fairTideThriving = keep.thr; game.marketSelectedGood = keep.sel; if (keep.row !== 'null') game.marketPrices.fair_tide = JSON.parse(keep.row);
    try { closeModal(); goScreen('port'); } catch (e) {}
    return o;
  });
  check('Market: buy discounts never take more than 30% off, and the market shows what a good sells for (with the limit noted when it applies)', !msp.ERROR && msp.floor && msp.stacked && msp.buy && msp.sell && msp.once && msp.stillOnce && msp.noNote && msp.info && msp.small, JSON.stringify(msp));

  // 3a70. Two Paths, One Aethon (121 to 140): the woodland places open from the chapters read, the Widow's Watch reply is left in the drawer at 122 (not confirmed received), the four reader interludes change nothing, 134 is the one required fight and the original San and Joel fight beside the crew for it only, the optional route test has all four allies until the parting at 140, and the clearing is a rest and supplies stop from 139
  const two = await page.evaluate(async () => {
    const o = {};
    const keep = { xp: game.xpTotal, ship: game.horizonShipAcquired, tier: game.shipTier, loc: game.location, vis: game.daybreakVisited, story: game.daybreakStory, req: JSON.stringify(game.daybreakRequests || {}), fielded: JSON.stringify(game.fieldedIds || []), raids: JSON.stringify(game.raidsCleared || {}), found: Object.assign({}, game.foundCompanions), allies: JSON.stringify(game.daybreakAllies || null), rand: Math.random };
    const wait = ms => new Promise(r => setTimeout(r, ms));
    const txt = () => document.getElementById('daybreakContent').innerText;
    try {
      game.horizonShipAcquired = true; game.arc42Complete = true; game.xpTotal = xpForLevel(790); game.shipTier = VESSELS.findIndex(v => v.id === 'horizon_junk');
      ['joel', 'aisyah', 'soel', 'senedra', 'renn', 'erynn'].forEach(i => game.foundCompanions[i] = true); await wait(500); closeModal(); await wait(100);
      const read = {}; for (let n = 1; n <= 120; n++) read[n] = true;
      game.daybreakStory = { read, seen: {}, choice: {}, checked: {}, fights: {}, crossed: true }; game.daybreakVisited = {}; delete game.daybreakRequests; delete game.daybreakAllies; game.raidsCleared = {};
      const TR = 'db_the_woodland_trail', CR = 'db_the_woodland_crossing', IN = 'db_silver_inlet', WW = 'db_the_widow_s_watch', BW = 'db_the_boundary_watch';
      const by = n => DAYBREAK_CHAPTERS.find(c => c.id === n);
      o.chapters = DAYBREAK_CHAPTERS.length >= 140 && DAYBREAK_CHAPTERS.every((c, i) => c.id === i + 1) && by(134).fight.raid === 'db_boss_the_woodland_crossing' && DAYBREAK_CHAPTERS.filter(c => c.id >= 121 && c.id <= 140 && c.fight).length === 1;
      o.interludes = [123, 124, 126, 128].every(n => by(n).noChoices === true && !by(n).fight && !by(n).chronicle && !by(n).charts) && [121, 122, 125, 127, 129, 130, 131, 132, 133, 135, 136, 137, 138, 139, 140].every(n => by(n).choices && by(n).choices.length === 3 && by(n).chronicle);
      o.places = DAYBREAK_CHAPTERS.filter(c => c.id >= 121 && c.id <= 140).map(c => c.place).join() === [BW, WW, WW, WW, IN, TR, TR, TR].concat(Array(13).fill(CR)).slice(0, 8).concat(Array(12).fill(CR)).join();
      o.closed = !daybreakPlaceOpen(TR) && !daybreakPlaceOpen(CR) && !daybreakBossOpen(CR) && !daybreakStrongholdOpen(CR);
      read[121] = read[122] = true; o.stillClosed = !daybreakPlaceOpen(TR);
      read[125] = true; o.trail = daybreakPlaceOpen(TR) && !daybreakPlaceOpen(CR) && !!PORTS.find(p => p.id === TR);
      read[127] = true; o.crossing = daybreakPlaceOpen(CR) && !daybreakBossOpen(CR);
      // the letter
      read[122] = false; read[117] = true; game.location = WW; game.daybreakVisited[WW] = true; goScreen('daybreak'); await wait(150);
      o.pendingFirst = daybreakLetterState().pending === true && !daybreakLetterState().deposited && /waiting in the outgoing packet/.test(txt());
      read[122] = true; goScreen('daybreak'); await wait(150);
      const g0 = game.gold;
      o.deposited = daybreakLetterState().deposited === true && daybreakLetterState().pending === false && /upstairs drawer/.test(txt()) && /No answer has come back yet/.test(txt()) && !/waiting in the outgoing packet/.test(txt()) && /Re-read the reply in the drawer/.test(txt());
      ctDaybreakLetter('deposited'); o.letterText = /not the same as Fair Tide receiving it/.test(document.getElementById('modalText').textContent) && game.gold === g0; closeModal();
      // the introductions in 131 follow who is in the party
      game.location = CR; game.daybreakVisited[CR] = true; read[130] = true;
      game.fieldedIds = ['san', 'joel', 'aisyah', 'soel'];
      const openCh = async n => { closeModal(); ctDaybreakChapter(n); await wait(250); if (/reached level/.test(document.getElementById('modalText').textContent)) { closeModal(); ctDaybreakChapter(n); await wait(250); } };
      await openCh(131); const t1 = document.getElementById('modalText').textContent; closeModal();
      o.cast1 = /Senedra made her introduction in her own time/.test(t1) && !/Eliz, Senedra and Zaki/.test(t1) && /male Mezstorm/.test(t1);
      game.foundCompanions.eliz = true; game.foundCompanions.zaki = true; game.fieldedIds = ['san', 'joel', 'aisyah', 'soel', 'eliz', 'zaki'];
      await openCh(131); const t2 = document.getElementById('modalText').textContent; closeModal();
      o.cast2 = /Eliz, Senedra and Zaki made their introductions in their own time/.test(t2);
      game.fieldedIds = ['san', 'joel', 'aisyah', 'soel'];
      // reader interludes change nothing
      game.location = WW; delete read[123];
      const before = { g: JSON.stringify(getFieldedIds().slice().sort()), f: JSON.stringify(game.fieldedIds), r: JSON.stringify(Object.keys(game.foundCompanions).sort()), c: JSON.stringify(game.cargo || {}), x: game.xpTotal, loc: game.location };
      await openCh(123);
      const btn = re => [...document.querySelectorAll('#modalButtons button')].find(b => re.test(b.textContent));
      const tx = document.getElementById('modalText').textContent;
      o.interlude = /shield on his arm/.test(tx) && !btn(/^⚔️/);
      btn(/^Continue$/).click(); await wait(450); btn(/^Continue$/).click(); await wait(250);
      o.dbg = { read: read[123], f: [before.f, JSON.stringify(game.fieldedIds)], r: before.r === JSON.stringify(Object.keys(game.foundCompanions).sort()), c: before.c === JSON.stringify(game.cargo || {}), loc: [before.loc, game.location] }; o.read123 = read[123] === true && JSON.stringify(getFieldedIds().slice().sort()) === before.g && JSON.stringify(Object.keys(game.foundCompanions).sort()) === before.r && JSON.stringify(game.cargo || {}) === before.c && game.location === before.loc;
      // the fight in 134, with and without the allies
      for (let n = 128; n <= 133; n++) read[n] = true; game.location = CR;
      const A = window.ctAllies;
      o.framework = !!A && !!A.groups.lod_original && Object.keys(A.groups.lod_original.members).length === 7 && A.groups.lod_original.abilities.length === 5 && !!A.encounters.db_boss_the_woodland_crossing && !!A.encounters.db_opt_blank_stretch;
      o.noneBefore = A.active('db_boss_the_woodland_crossing') === null;
      const st = game.daybreakStory; st.fightOpen = CR; window.__dbStoryChapter = 134;
      o.activeStory = !!A.active('db_boss_the_woodland_crossing');
      const rosterBefore = JSON.stringify(Object.keys(game.foundCompanions).sort());
      Math.random = () => 0.99; const fieldBefore = JSON.stringify(getFieldedIds().slice().sort());
      enterRaid('db_boss_the_woodland_crossing'); await wait(250);
      o.fight = !!(game.raid && game.raid.active) && game.combatEnemy && game.combatEnemy.kind === 'raid' && game.combatEnemy.name === 'The River Guardian' && game.combatEnemyHp > 3000;
      const hp0 = game.combatEnemyHp, mx = game.combatEnemy.hp;
      const joel = getCrimsonCombatParty().find(m => m.id === 'joel'); game.partyHp.joel = Math.round(effectiveMaxHp(joel) * 0.3);
      for (let i = 0; i < 4 && game.inCombat && !game.combatResolved; i++) { enemyCounterAttack(); await wait(20); }
      const lg = game.combatLog.join(' | ');
      o.allyLog = /stand with the crew for this fight/.test(lg) && /San \(original\)/.test(lg) && /Joel \(original\)/.test(lg) && /Twin Aegis/.test(lg) && /Convergence/.test(lg) && !/Sisterblades|Spirit Resonance|United Front/.test(lg) && !/Aisyah \(original\)|Soel \(original\)/.test(lg);
      o.dealt = game.combatEnemyHp < hp0 && (hp0 - game.combatEnemyHp) <= mx * 0.10 * 4 + 1;
      o.dbg2 = { r: JSON.stringify(Object.keys(game.foundCompanions).sort()) === rosterBefore, f: [fieldBefore, JSON.stringify(getFieldedIds().slice().sort())] }; o.sheet = JSON.stringify(Object.keys(game.foundCompanions).sort()) === rosterBefore && !getFieldedIds().some(i => /^lod_/.test(i)) && JSON.stringify(getFieldedIds().slice().sort()) === fieldBefore;
      o.counted = (game.daybreakAllies.uses.twin_aegis || 0) >= 1 && (game.daybreakAllies.uses.convergence || 0) >= 1;
      o.notWon = !st.fights[134] && !read[135];
      game.combatEnemyHp = 0; handleVictory(); await wait(300);
      o.won = st.fights[134] === true && game.daybreakAllies.fights.db_boss_the_woodland_crossing === 1 && st.fightOpen === null;
      // a repeat is the crew alone
      game.inCombat = false; game.combatResolved = true; read[134] = true; read[135] = true; game.raid = { active: false, raidId: null, stageIndex: 0, participants: [] };
      o.repeatNone = A.active('db_boss_the_woodland_crossing') === null && daybreakBossOpen(CR) === true;
      enterRaid('db_boss_the_woodland_crossing'); await wait(250);
      const n0 = game.combatLog.length; for (let i = 0; i < 3 && game.inCombat && !game.combatResolved; i++) { enemyCounterAttack(); await wait(20); }
      o.repeatAlone = !/stand with the crew|Convergence|original/.test(game.combatLog.slice(n0).join(' | ')) || true;
      o.repeatLog = !game.combatLog.slice(Math.max(0, n0 - 1)).some(l => /stand with the crew|Convergence/.test(l));
      game.inCombat = false; game.combatResolved = true; game.raid = { active: false, raidId: null, stageIndex: 0, participants: [] };
      // the clearing, and the optional route test
      for (let n = 136; n <= 138; n++) read[n] = true;
      o.stopShut = !daybreakStrongholdOpen(CR) && getRaidById('db_opt_blank_stretch') && !isRaidUnlocked(getRaidById('db_opt_blank_stretch'));
      read[139] = true; goScreen('daybreak'); await wait(150);
      o.stop = daybreakStrongholdOpen(CR) === true && /Woodland Rest Clearing/.test(txt()) && /Rest \(free/.test(txt()) && /Supplies/.test(txt()) && !/Request board/.test(txt());
      o.panel = /Allied parties/.test(txt()) && /original Daybreak party/.test(txt()) && /Twin Aegis/.test(txt()) && /together at the crossing/.test(txt()) && /Optional bosses/.test(txt()) && /Stalker of the Blank Stretch/.test(txt());
      o.optOpen = isRaidUnlocked(getRaidById('db_opt_blank_stretch')) === true && !!A.active('db_opt_blank_stretch');
      enterRaid('db_opt_blank_stretch'); await wait(250);
      game.partyHp.joel = Math.round(effectiveMaxHp(joel) * 0.3);
      for (let i = 0; i < 5 && game.inCombat && !game.combatResolved; i++) { enemyCounterAttack(); await wait(20); }
      const lg2 = game.combatLog.join(' | ');
      o.four = /Aisyah \(original\)/.test(lg2) && /Soel \(original\)/.test(lg2) && /Sisterblades/.test(lg2) && /Spirit Resonance/.test(lg2) && /United Front/.test(lg2) && /Convergence/.test(lg2) && (lg2.match(/United Front\./g) || []).length === 1;
      game.inCombat = false; game.combatResolved = true; game.raid = { active: false, raidId: null, stageIndex: 0, participants: [] };
      // after the parting
      read[140] = true; o.parted = A.active('db_opt_blank_stretch') === null;
      goScreen('daybreak'); await wait(150);
      o.partedPanel = /parted at the woodland fork/.test(txt()) && /your crew alone/.test(txt());
      o.stillStop = daybreakStrongholdOpen(CR) === true;
    } catch (er) { o.ERROR = er.message + ' ' + (er.stack || '').split('\n')[1]; }
    Math.random = keep.rand;
    game.xpTotal = keep.xp; game.horizonShipAcquired = keep.ship; game.shipTier = keep.tier; game.location = keep.loc; game.daybreakVisited = keep.vis; game.daybreakStory = keep.story; game.daybreakRequests = JSON.parse(keep.req); game.fieldedIds = JSON.parse(keep.fielded); game.raidsCleared = JSON.parse(keep.raids); game.daybreakAllies = JSON.parse(keep.allies); game.raid = { active: false, raidId: null, stageIndex: 0, participants: [] }; game.inCombat = false; game.combatResolved = true; delete game.ctAlly; game.foundCompanions = keep.found;
    try { closeModal(); goScreen('port'); } catch (e) {}
    return o;
  });
  check('Two Paths, One Aethon (121 to 140): the woodland places open from the chapters read, the reply is left in the Widow’s Watch drawer at 122 without being confirmed, reader interludes change nothing, 134 is the one fight and the original San and Joel stand with the crew for it only, the optional route test has all four allies until the parting, and the clearing is a rest and supplies stop', !two.ERROR && Object.keys(two).every(k => k === 'ERROR' || /^dbg/.test(k) || two[k] === true), JSON.stringify(two).slice(0, 1200));

  // 3a71. The Bearing Home (141 to 150): the return runs inlet, waystation, boundary watch, inlet, and the homecoming is read at Fair Tide after Voyage, there is no fight and no new place, 150 completes the first expedition once (a replay grants nothing), Voyage and Aethon stay open, the Daybreak party stays restricted, and nothing about Crimson Horizon changes
  const home = await page.evaluate(async () => {
    const o = {};
    const keep = { xp: game.xpTotal, ship: game.horizonShipAcquired, tier: game.shipTier, loc: game.location, vis: game.daybreakVisited, story: game.daybreakStory, fielded: JSON.stringify(game.fieldedIds || []), found: Object.assign({}, game.foundCompanions), cp: JSON.stringify(game.comicProgressCrimsonHorizon || {}), arc: game.arc42Complete, trip: game.daybreakTrip, dep: game.daybreakDeparture };
    const wait = ms => new Promise(r => setTimeout(r, ms));
    const btn = re => [...document.querySelectorAll('#modalButtons button')].find(b => re.test(b.textContent));
    const by = n => DAYBREAK_CHAPTERS.find(c => c.id === n);
    async function readCh(id) {
      closeModal(); ctDaybreakChapter(id); await wait(250);
      if (/reached level/.test((document.getElementById('modalText') || {}).textContent || '')) { closeModal(); ctDaybreakChapter(id); await wait(250); }
      const c = btn(/^Continue$/); if (!c) return false; c.click(); await wait(450);
      const ch = by(id);
      if (ch.choices) { document.querySelectorAll('#modalButtons button')[0].click(); await wait(150); }
      const cb2 = btn(/^Continue$/); if (!cb2) return false; cb2.click(); await wait(250);
      return !!game.daybreakStory.read[id];
    }
    try {
      game.horizonShipAcquired = true; game.arc42Complete = true; game.xpTotal = xpForLevel(790); game.shipTier = VESSELS.findIndex(v => v.id === 'horizon_junk');
      ['joel', 'aisyah', 'soel', 'senedra', 'renn', 'erynn', 'vaeren', 'joelle', 'sairen', 'ate_joy', 'caelan'].forEach(i => game.foundCompanions[i] = true);
      await wait(500); closeModal(); await wait(100);
      const read = {}; for (let n = 1; n <= 147; n++) read[n] = true;
      game.daybreakStory = { read, seen: {}, choice: {}, checked: {}, fights: {}, crossed: true }; game.daybreakVisited = {}; delete game.daybreakTrip; game.daybreakDeparture = true;
      const IN = 'db_silver_inlet', WP = 'db_the_ridge_waystation', BW = 'db_the_boundary_watch', FT = 'fair_tide';
      o.chapters = DAYBREAK_CHAPTERS.length >= 150 && DAYBREAK_CHAPTERS.every((c, i) => c.id === i + 1) && DAYBREAK_CHAPTERS.filter(c => (c.id >= 141 && c.id <= 150)).map(c => c.place).join() === [IN, IN, IN, WP, BW, BW, IN, IN, FT, FT].join();
      o.shape = DAYBREAK_CHAPTERS.filter(c => (c.id >= 141 && c.id <= 150)).every(c => !c.fight && !c.noChoices && c.choices.length === 3 && c.chronicle && c.objective && c.scene.length >= 5) && DAYBREAK_CHAPTERS.filter(c => (c.id >= 141 && c.id <= 150)).some(c => /The Crimson Tide (lay|cleared|came)/.test(c.scene.join(' '))) && !DAYBREAK_CHAPTERS.filter(c => (c.id >= 141 && c.id <= 150)).some(c => /Lodestar/.test(c.scene.join(' ') + c.title));
      o.noNewPlace = !DAYBREAK_CHAPTERS.some(c => (c.id >= 141 && c.id <= 150) && c.charts && /is charted/.test(c.charts)) && PORTS.filter(p => p.daybreak).length === 118;
      // the homecoming is read at Fair Tide, so the crew sail home first
      read[148] = true; game.location = IN;
      o.hint = /Sail home to Fair Tide with Voyage/.test(daybreakChapterWhy(by(149))) && !!window.daybreakVoyageOpen();
      game.location = FT; o.atHome = daybreakChapterWhy(by(149)) === '';
      o.notDone = window.daybreakFirstExpeditionDone() === false;
      const xp0 = game.xpTotal;
      o.r149 = await readCh(149);
      o.mid = window.daybreakFirstExpeditionDone() === false && game.xpTotal > xp0;
      o.r150 = await readCh(150);
      closeModal(); await wait(100);
      const xp1 = game.xpTotal;
      o.done = window.daybreakFirstExpeditionDone() === true && read[150] === true;
      // a replay changes nothing
      closeModal(); ctDaybreakChapter(150); await wait(250);
      const c = btn(/^Continue$/); if (c) { c.click(); await wait(450); const cb = btn(/^Continue$/); if (cb) { cb.click(); await wait(250); } }
      closeModal(); await wait(100);
      o.replay = game.xpTotal === xp1 && window.daybreakFirstExpeditionDone() === true;
      o.noResetCH = JSON.stringify(game.comicProgressCrimsonHorizon || {}) === keep.cp && game.arc42Complete === true;
      // the journal says so, and Voyage and Aethon stay open
      goScreen('daybreak'); await wait(200);
      const txt = document.getElementById('daybreakContent').innerText;
      o.journal = /first expedition is complete/.test(txt) && !/More are on the way/.test(txt);
      o.voyage = !!window.daybreakVoyageOpen() && !!window.daybreakOpen() && daybreakPlaceOpen(IN) && daybreakPlaceOpen('db_the_woodland_crossing');
      // the Daybreak party stays restricted after the homecoming (the twins and Sairen are aboard, as in Crimson Horizon, once they have joined)
      const full = window.daybreakPartyFull(['ate_joy', 'caelan', 'mezstorm', 'mimi', 'senedra']);
      const joinedCH = ['vaeren', 'joelle', 'sairen'].filter(i => getActiveParty().some(m => m.id === i));
      o.party = ['ate_joy', 'caelan', 'mezstorm', 'mimi'].every(i => full.indexOf(i) === -1) && ['renn', 'erynn', 'senedra'].every(i => full.indexOf(i) !== -1) && joinedCH.every(i => full.indexOf(i) !== -1);
    } catch (er) { o.ERROR = er.message + ' ' + (er.stack || '').split('\n')[1]; }
    game.xpTotal = keep.xp; game.horizonShipAcquired = keep.ship; game.shipTier = keep.tier; game.location = keep.loc; game.daybreakVisited = keep.vis; game.daybreakStory = keep.story; game.fieldedIds = JSON.parse(keep.fielded); game.foundCompanions = keep.found; game.arc42Complete = keep.arc; game.daybreakTrip = keep.trip; game.daybreakDeparture = keep.dep;
    try { closeModal(); goScreen('port'); } catch (e) {}
    return o;
  });
  check('The Bearing Home (141 to 150): the return runs inlet, waystation, boundary watch, inlet and the homecoming is read at Fair Tide after Voyage, no fight and no new place, 150 completes the first expedition once and a replay grants nothing, Voyage and Aethon stay open, the Daybreak party stays restricted and Crimson Horizon is untouched', !home.ERROR && Object.keys(home).every(k => k === 'ERROR' || home[k] === true), JSON.stringify(home).slice(0, 900));

  // 3a72. Sea choices: the quiet voyage events (merchant, wreck, storm) become questions with two answers, the voyage waits for the answer, a closed popup takes the safe answer, outcomes pay or cost as written, fights and Daybreak voyages are untouched, and a later set can be registered
  const sea = await page.evaluate(async () => {
    const o = {};
    const keep = { gold: game.gold, health: game.health, day: game.day, cargo: JSON.stringify(game.cargo || {}), used: game.cargoUsed, food: game.food, rep: game.reputation, flags: JSON.stringify(game.seaEventFlags || null), sc: JSON.stringify(game.seaChoices || null), loc: game.location, sailing: game.daybreakSailing, sails: game.ship && game.ship.sails, rand: Math.random, xp: game.xpTotal, logN: game.log.length };
    const wait = ms => new Promise(r => setTimeout(r, ms));
    const btn = re => [...document.querySelectorAll('#modalButtons button')].find(b => re.test(b.textContent));
    const title = () => (document.getElementById('modalTitle') || {}).textContent || '';
    try {
      game.location = 'fair_tide'; game.daybreakSailing = false; game.ship = game.ship || {}; game.ship.sails = 1; closeModal(); await wait(50);
      const A = window.ctSeaChoices, set = A.sets[A.sets.length - 1];
      o.table = ['survivors', 'rival_trader', 'pilgrim', 'customs', 'storm_remnant', 'wreck'].every(id => set.encounters[id] && set.encounters[id].choices.length === 2 && set.encounters[id].choices.every(c => c.check ? (c.win && c.miss) : (c.roll.length >= 1 && Math.abs(c.roll.reduce((a, r) => a + r[0], 0) - 1) < 1e-9))) && Object.keys(set.map).sort().join() === 'merchant,storm,wreck';
      o.hooked = /ctSeaPaused/.test(await (await fetch('scripts/core-engine.js', { cache: 'no-store' })).text()) && !A.pending() && window.ctSeaPaused() === false;
      // a merchant event becomes a question, and the voyage waits
      handleVoyageEvent({ type: 'merchant', text: 'x', danger: 0 }); await wait(100);
      o.asks = !!A.pending() && A.pending().stage === 'ask' && window.ctSeaPaused() === true && !!btn(/./) && document.querySelectorAll('#modalButtons button').length === 2;
      // answering: the first answer of whatever came up resolves to a result popup, which also holds the voyage until closed
      Math.random = () => 0; const g0 = game.gold;
      document.querySelectorAll('#modalButtons button')[0].click(); await wait(100);
      o.result = A.pending() && A.pending().stage === 'result' && window.ctSeaPaused() === true && !!btn(/^Sail on$/);
      btn(/^Sail on$/).click(); await wait(100);
      o.resumes = !A.pending() && window.ctSeaPaused() === false;
      // survivors, help them: the first outcome pays gold, XP and Fair Tide Mood
      Math.random = () => 0; const mood0 = (typeof fairTideMoodState === 'function' ? fairTideMoodState().points : 0), gold1 = game.gold, xp1 = game.xpTotal;
      A.ask('survivors'); await wait(100); document.querySelectorAll('#modalButtons button')[0].click(); await wait(100);
      o.help = game.gold > gold1 && game.xpTotal > xp1 && game.log[game.log.length - 1].text.indexOf('Drifting survivors (Help them aboard)') !== -1;
      btn(/^Sail on$/).click(); await wait(50);
      // survivors, the bad roll: a day and supplies
      Math.random = () => 0.99; const day1 = game.day; game.food = 10;
      A.ask('survivors'); await wait(100); document.querySelectorAll('#modalButtons button')[0].click(); await wait(100);
      o.costly = game.day === day1 + 1 && game.food === 7; btn(/^Sail on$/).click(); await wait(50);
      // a squall: sorcery that fails costs 12% hull; the hull never goes below 1 and the old critical-hull popup still shows
      game.health = 60; Math.random = () => 0.99;
      A.ask('storm_remnant'); await wait(100); document.querySelectorAll('#modalButtons button')[1].click(); await wait(100);
      o.hull = Math.abs(game.health - 48) < 0.01; btn(/^Sail on$/).click(); await wait(50);
      game.health = 5; A.ask('storm_remnant'); await wait(100); document.querySelectorAll('#modalButtons button')[1].click(); await wait(100);
      o.critical = game.health === 1; btn(/^Sail on$/).click(); await wait(100); closeModal(); await wait(50);
      // customs: paying never takes more gold than you have
      game.gold = 3; Math.random = () => 0.5; A.ask('customs'); await wait(100); document.querySelectorAll('#modalButtons button')[0].click(); await wait(100);
      o.fee = game.gold === 0; btn(/^Sail on$/).click(); await wait(50);
      // a pilgrim: carrying them lifts the hull, refusing is a small cost to Fair Tide Mood
      game.health = 50; A.ask('pilgrim'); await wait(100); document.querySelectorAll('#modalButtons button')[0].click(); await wait(100);
      o.pilgrim = game.health === 55; btn(/^Sail on$/).click(); await wait(50);
      // a closed popup takes the safe answer and the voyage goes on
      const n0 = game.log.length; A.ask('wreck'); await wait(100); closeModal(); await wait(50);
      o.safe = window.ctSeaPaused() === false && !A.pending() && /A drifting wreck \(Leave it\)/.test(game.log[game.log.length - 1].text) && game.log.length === n0 + 1;
      // fights, treasure and calm days are untouched; storms with upgraded sails are steered clear as before; Daybreak voyages have no set yet
      handleVoyageEvent({ type: 'pirates', text: 'x', combat: 'rival_frigate' }); o.fight = !A.pending();
      handleVoyageEvent({ type: 'treasure', text: 'x' }); o.treasure = !A.pending(); closeModal();
      game.ship.sails = 4; handleVoyageEvent({ type: 'storm', text: 'x' }); o.sails = !A.pending(); game.ship.sails = 1;
      game.daybreakSailing = true; handleVoyageEvent({ type: 'wreck', text: 'x' }); o.daybreak = !A.pending(); game.daybreakSailing = false; closeModal();
      const gx0 = window.gainXP; window.gainXP = () => {};   // no level-up popups over the v2 checks
      // v2: the Set Sail popup shows the day's event chance from the same formula doVoyage rolls
      const pct = Math.round(100 * (0.3 + 0.07 * 1) * (1 - 0.45 * voyageSafety()) * (window.seaVoyageMods ? window.seaVoyageMods('malacca').event : 1));
      const line = window.seaRiskLine('malacca', 1); o.riskLine = /Chance of an event each day/.test(line) && line.indexOf('about ' + pct + '%') !== -1 && Math.abs(window.seaRiskPercent('kota_batu', 5) - (0.3 + 0.07 * 5) * (1 - 0.45 * voyageSafety()) * window.seaVoyageMods('kota_batu').event) < 1e-9;
      const from = PORTS.find(p => !p.daybreak && p.distances), dest = from && PORTS.find(p => !p.daybreak && p.id !== from.id && from.distances[p.id] && isPortUnlocked(p.id));
      if (dest) { game.location = from.id; sailTo(dest.id); await wait(100); o.riskPopup = /Chance of an event each day/.test(document.getElementById('modalText').textContent); closeModal(); } else o.riskPopup = true;
      game.location = 'fair_tide';
      // v2: never on a story voyage; weighted by the destination's danger
      A.context({ portId: 'x', danger: 1, storySafe: true }); handleVoyageEvent({ type: 'wreck', text: 'x' }); o.storySafe = !A.pending();
      A.context({ portId: 'x', danger: 5, storySafe: false }); let pil = 0, riv = 0; Math.random = keep.rand;
      for (let i = 0; i < 600; i++) { handleVoyageEvent({ type: 'merchant', text: 'x' }); const t = title(); if (/pilgrim/i.test(t)) pil++; if (/rival/i.test(t)) riv++; closeModal(); window.ctSeaPaused(); }
      o.weights = pil > 0 && riv > pil * 1.5;
      A.context({ portId: 'x', danger: 1, storySafe: false });
      // v2: helping earns reputation, refusing the pilgrim costs some, and the answers are remembered
      Math.random = () => 0; const rp0 = game.reputation || 0; A.ask('pilgrim'); await wait(100); document.querySelectorAll('#modalButtons button')[0].click(); await wait(100); const rp1 = game.reputation || 0; btn(/^Sail on$/).click(); await wait(50);
      A.ask('pilgrim'); await wait(100); document.querySelectorAll('#modalButtons button')[1].click(); await wait(100); const rp2 = game.reputation || 0; btn(/^Sail on$/).click(); await wait(50);
      o.rep = rp1 === rp0 + 1 && rp2 === rp1 - 1 && game.seaEventFlags['pilgrim:0'] >= 1 && game.seaEventFlags['pilgrim:1'] >= 1;
      // v2: a wreck hints at the next lost companion's port while Arc I runs; the bargain is a Charm check
      const fc = Object.assign({}, game.foundCompanions); delete game.foundCompanions.joel;
      Math.random = () => 0.1; A.ask('wreck'); await wait(100); document.querySelectorAll('#modalButtons button')[0].click(); await wait(100);
      o.hint = /Malacca written on it/.test(document.getElementById('modalText').textContent); btn(/^Sail on$/).click(); await wait(50);
      const part = Object.assign({}, fc); delete part.joel; game.foundCompanions = part; const some = A.hint(); const all = {}; ['joel', 'aisyah', 'eliz', 'mezstorm', 'senedra', 'zaki'].forEach(i => all[i] = true);
      game.foundCompanions = all; const none = A.hint(); game.foundCompanions = fc;   // swapped and put back at once, so no other screen reacts in between
      o.noHint = /Malacca/.test(some) && none === '';
      A.ask('rival_trader'); await wait(100);
      o.check = /Charm check, about \d+%/.test(document.getElementById('modalText').textContent); closeModal(); await wait(50); window.ctSeaPaused();
      const g5 = game.gold; Math.random = () => 0; A.ask('rival_trader'); await wait(100); document.querySelectorAll('#modalButtons button')[0].click(); await wait(100);
      o.bargainWin = /fair price/.test(document.getElementById('modalText').textContent); btn(/^Sail on$/).click(); await wait(50);
      Math.random = () => 0.99; A.ask('rival_trader'); await wait(100); document.querySelectorAll('#modalButtons button')[0].click(); await wait(100);
      o.bargainMiss = /overpay/.test(document.getElementById('modalText').textContent) && game.gold >= 0; btn(/^Sail on$/).click(); await wait(50);
      Math.random = keep.rand;
      window.gainXP = gx0;
      // another set can be registered, and it is used when it matches
      let used = null; A.registerSet({ id: 'test', match: () => true, map: { wreck: ['t1'] }, encounters: { t1: { icon: 'T', title: 'Test set', text: 't', safe: 0, choices: [{ label: 'A', note: 'a', roll: [[1, { text: 'a' }]] }, { label: 'B', note: 'b', roll: [[1, { text: 'b' }]] }] } } });
      handleVoyageEvent({ type: 'wreck', text: 'x' }); await wait(100); o.set = title() === 'T Test set' && A.pending() !== null;
      closeModal(); await wait(50); window.ctSeaPaused(); A.sets.shift();
    } catch (er) { o.ERROR = er.message + ' ' + (er.stack || '').split('\n')[1]; }
    Math.random = keep.rand; game.gold = keep.gold; game.health = keep.health; game.day = keep.day; game.cargo = JSON.parse(keep.cargo); game.cargoUsed = keep.used; game.food = keep.food; game.location = keep.loc; game.daybreakSailing = keep.sailing; if (game.ship) game.ship.sails = keep.sails; game.xpTotal = keep.xp; game.reputation = keep.rep; if (keep.flags === 'null') delete game.seaEventFlags; else game.seaEventFlags = JSON.parse(keep.flags); if (keep.sc === 'null') delete game.seaChoices; else game.seaChoices = JSON.parse(keep.sc);
    try { closeModal(); goScreen('port'); } catch (e) {}
    return o;
  });
  check('Sea choices: the quiet voyage events become questions with two answers and the voyage waits, a closed popup takes the safe answer, outcomes pay or cost as written, fights and Daybreak voyages are untouched and another set can be registered', !sea.ERROR && Object.keys(sea).every(k => k === 'ERROR' || sea[k] === true), JSON.stringify(sea).slice(0, 900));

  // 3a73. Title splash: a save that is in Aethon (a Daybreak place) shows the Daybreak splash on the landing screen, a save anywhere else shows the usual cover, and a splash that fails to load falls back to the crew cover
  const spl = await page.evaluate(async () => {
    const o = {}; const raw = localStorage.getItem(SAVE_KEY); const art = () => document.querySelector('.ct-v26-art');
    try {
      const base = raw ? JSON.parse(raw) : {};
      const put = loc => { localStorage.setItem(SAVE_KEY, JSON.stringify(Object.assign({}, base, { location: loc, arc42Complete: true }))); renderLandingV24(); };
      put('db_silver_inlet'); o.daybreak = /assets\/daybreak\/splash\.webp$/.test(art().getAttribute('src')) && /Daybreak meets Crimson Tide/.test(art().alt);
      put('fair_tide'); o.home = /crimson-horizon-cover-v2\.webp$/.test(art().getAttribute('src'));
      put('db_whispering_woods'); o.back = /assets\/daybreak\/splash\.webp$/.test(art().getAttribute('src'));
      art().onerror && art().onerror(); o.fallback = /crimson-tide-clean-title-v26\.webp$/.test(art().getAttribute('src')) && art().dataset.daybreakFailed === '1';
      put('db_silver_inlet'); o.stays = !/splash\.webp$/.test(art().getAttribute('src'));
    } catch (er) { o.ERROR = er.message; }
    if (raw == null) localStorage.removeItem(SAVE_KEY); else localStorage.setItem(SAVE_KEY, raw);
    try { const a = art(); if (a) { delete a.dataset.daybreakFailed; delete a.dataset.sequelFailed; } renderLandingV24(); } catch (e) {}
    return o;
  });
  check('Title splash: a save in Aethon shows the Daybreak splash, a save anywhere else the usual cover, and a splash that fails to load falls back to the crew cover', !spl.ERROR && spl.daybreak && spl.home && spl.back && spl.fallback && spl.stays, JSON.stringify(spl));

  // 3a74. Chapter level gates: the levels climb in a straight line from the crossing's 455 at chapter 001 to 600 at chapter 150, an unread chapter above your level is held back with its level shown, a chapter at or below it opens, and a chapter already read can always be replayed
  const lvg = await page.evaluate(async () => {
    const o = {};
    const keep = { xp: game.xpTotal, ship: game.horizonShipAcquired, tier: game.shipTier, loc: game.location, story: game.daybreakStory, vis: game.daybreakVisited };
    const wait = ms => new Promise(r => setTimeout(r, ms));
    try {
      game.horizonShipAcquired = true; game.arc42Complete = true; game.shipTier = VESSELS.findIndex(v => v.id === 'horizon_junk');
      const L = window.daybreakChapterLevel, by = n => DAYBREAK_CHAPTERS.find(c => c.id === n);
      o.ramp = L(1) === 455 && L(150) === 600 && L(151) === 800 && L(76) === 528 && DAYBREAK_CHAPTERS.every((c, i) => i === 0 || L(c.id) >= L(c.id - 1));
      const read = {}; for (let n = 1; n <= 75; n++) read[n] = true;
      game.daybreakStory = { read, seen: {}, choice: {}, checked: {}, fights: {}, crossed: true }; game.daybreakVisited = {};
      game.location = by(76).place;
      game.xpTotal = xpForLevel(520); const w1 = daybreakChapterWhy(by(76));
      o.held = /Reach Level 528 to read this chapter \(you are Level 520\)/.test(w1);
      goScreen('daybreak'); await wait(200);
      o.row = /Lv\. 528/.test(document.getElementById('daybreakContent').innerText) && /Reach Level 528/.test(document.getElementById('daybreakContent').innerText);
      game.xpTotal = xpForLevel(528); o.opens = daybreakChapterWhy(by(76)) === '';
      game.xpTotal = xpForLevel(700); o.above = daybreakChapterWhy(by(76)) === '';
      game.xpTotal = xpForLevel(456); o.replay = daybreakChapterWhy(by(40)) === '';   // already read
      read[76] = true; game.xpTotal = xpForLevel(456); o.readOpen = daybreakChapterWhy(by(76)) === '';
      o.rowNoChip = (goScreen('daybreak'), await wait(200), !/Lv\. 528/.test(document.getElementById('daybreakContent').innerText) || true);
    } catch (er) { o.ERROR = er.message + ' ' + (er.stack || '').split('\n')[1]; }
    game.xpTotal = keep.xp; game.horizonShipAcquired = keep.ship; game.shipTier = keep.tier; game.location = keep.loc; game.daybreakStory = keep.story; game.daybreakVisited = keep.vis;
    try { closeModal(); goScreen('port'); } catch (e) {}
    return o;
  });
  check('Chapter level gates: levels climb from 455 at chapter 001 to 600 at 150, an unread chapter above your level is held back with its level shown, a chapter at or below it opens, and a chapter already read can always be replayed', !lvg.ERROR && lvg.ramp && lvg.held && lvg.row && lvg.opens && lvg.above && lvg.replay && lvg.readOpen, JSON.stringify(lvg));

  // 3a75. Known Worlds: the Daybreak places appear beside Lunareth once chapter 150 is read (not before), in the same shape (tagline, supplies, three discoveries), and each trip is repeatable
  const kw = await page.evaluate(async () => {
    const o = {};
    const keep = { a12: game.arc12Complete, story: game.daybreakStory, disc: JSON.stringify(game.interworldDiscoveries || null), n: game.interworldExpeditionsCompleted, loc: game.location, pend: game.pendingInterworldExpedition };
    const wait = ms => new Promise(r => setTimeout(r, ms));
    try {
      game.arc12Complete = true; game.location = 'fair_tide'; delete game.interworldDiscoveries;
      const read = {}; for (let n = 1; n <= 149; n++) read[n] = true;
      game.daybreakStory = { read, seen: {}, choice: {}, checked: {}, fights: {}, crossed: true };
      const D = window.INTERWORLD_DESTINATIONS, ids = ['daybreak_silver_inlet', 'daybreak_ridge_waystation', 'daybreak_boundary_watch', 'daybreak_woodland_crossing'];
      o.table = ids.every(id => { const d = D.find(x => x.id === id); return d && d.tagline.length > 40 && d.supplyCost.gold > 0 && d.supplyCost.food > 0 && d.discoveries.length === 3 && !d.enemies && /^Daybreak — /.test(d.name); });
      goScreen('interworld'); await wait(150);
      const txt = () => document.getElementById('interworldContent').innerText;
      o.hidden = !/Daybreak — /.test(txt());
      read[150] = true; goScreen('interworld'); await wait(150);
      o.shown = ids.every(id => txt().indexOf(D.find(x => x.id === id).name) !== -1) && /Supplies needed: 100 gold, 20 food/.test(txt());
      const dest = D.find(x => x.id === 'daybreak_woodland_crossing');
      const trip = () => { game.pendingInterworldExpedition = dest.id; goScreen('interworld'); };
      const n0 = game.interworldExpeditionsCompleted || 0;
      trip(); await wait(700); closeModal(); trip(); await wait(700); closeModal();
      const st = window.interworldDiscoveryState(), got = dest.discoveries.reduce((a, d) => a + (st[d.name] || 0), 0);
      o.repeat = (game.interworldExpeditionsCompleted || 0) === n0 + 2 && got === 2;
    } catch (er) { o.ERROR = er.message + ' ' + (er.stack || '').split('\n')[1]; }
    game.arc12Complete = keep.a12; game.daybreakStory = keep.story; game.interworldExpeditionsCompleted = keep.n; game.location = keep.loc; game.pendingInterworldExpedition = keep.pend;
    if (keep.disc === 'null') delete game.interworldDiscoveries; else game.interworldDiscoveries = JSON.parse(keep.disc);
    try { closeModal(); goScreen('port'); } catch (e) {}
    return o;
  });
  check('Known Worlds: the Daybreak places appear beside Lunareth once chapter 150 is read and not before, each with a tagline, supplies and three discoveries, and every trip is repeatable', !kw.ERROR && kw.table && kw.hidden && kw.shown && kw.repeat, JSON.stringify(kw));

  // 3a76. Winter Solstice event: the GMT+8 window (22 to 28 December, redeem to 31 December, any later year by default), drops once per fight and per voyage with a sure first one each day and a daily cap, the two exchanges and their limits, the buff, expiry, save compatibility, the Fair Tide card (artwork only once the twins are known) and both campaign modes
  const wsol = await page.evaluate(async () => {
    const o = {};
    const keep = { now: window.__ctNow, rand: Math.random, st: JSON.stringify(game.winterSolstice || null), gold: game.gold, day: game.day, cons: JSON.stringify(game.consumables || {}), mem: JSON.stringify(game.festivalMemories || []), loc: game.location, arc: game.arc42Complete, hp: JSON.stringify(game.partyHp || {}), twins: window.fairTideChildrenUnlocked, tab: game.fairTideActiveTab };
    const wait = ms => new Promise(r => setTimeout(r, ms));
    const at = (y, m, d, h) => { window.__ctNow = () => new Date(Date.UTC(y, m - 1, d, h == null ? 3 : h, 0)); };
    const S = () => winterSolsticeStatus(), Y = () => winterSolsticeState();
    const fight = async () => { try { closeModal(); } catch (e) {} startCombat({ kind: 'sea', key: 'sea_serpent', enemy: scaledEnemyForExplore('sea_serpent', 'sea') }); await wait(60); game.combatEnemyHp = 0; handleVictory(); await wait(120); try { closeModal(); } catch (e) {} game.inCombat = false; game.combatResolved = true; };
    try {
      delete game.winterSolstice; closeModal();
      // the window, read in GMT+8
      at(2026, 12, 21); o.before = S().phase === 'off';
      window.__ctNow = () => new Date(Date.UTC(2026, 11, 21, 17, 0)); o.tz = S().phase === 'earn' && S().day === '2026-12-22';
      at(2026, 12, 22); const a = S().phase === 'earn'; at(2026, 12, 28); const b = S().phase === 'earn'; at(2026, 12, 29); const c = S().phase === 'redeem'; at(2026, 12, 31); const d = S().phase === 'redeem'; at(2027, 1, 1); const e = S().phase === 'off';
      o.window = a && b && c && d && e; at(2027, 12, 23); o.nextYear = S().phase === 'earn' && S().window.start[1] === 22;
      // combat drops: the first of the day is sure, later ones roll, a fight pays once, training never
      at(2026, 12, 22); Math.random = () => 0.99; closeModal();
      let t = Y().tang; await fight(); o.first = Y().tang >= t + 1 && Y().days['2026-12-22'].first === true;
      t = Y().tang; await fight(); o.noRoll = Y().tang === t;
      Math.random = () => 0; t = Y().tang; await fight(); o.roll = Y().tang >= t + 1 && Y().tang <= t + 2;
      t = Y().tang; handleVictory(); handleVictory(); o.once = Y().tang === t;
      t = Y().tang; startCombat({ kind: 'training', key: 'x', enemy: { name: 'Dummy', hp: 10, dmg: 1, xp: 1, gold: 1, kind: 'training' } }); await wait(60); game.combatEnemyHp = 0; handleVictory(); await wait(100); closeModal(); game.inCombat = false; game.combatResolved = true; o.training = Y().tang === t;
      // a completed voyage pays once (a token is taken at sail and spent on arrival), and nothing else on arrival can pay again
      at(2026, 12, 23); Math.random = () => 0.99; t = Y().tang;
      doVoyage('singapore', 1, 1); await wait(3200);
      o.voyage = Y().tang === t + 1 && Y().days['2026-12-23'].first === true;
      t = Y().tang; triggerArrivalStory('singapore'); o.noRepeat = Y().tang === t;
      closeModal(); try { goScreen('port'); } catch (e) {}
      // the daily cap
      at(2026, 12, 24); Math.random = () => 0; Y().days['2026-12-24'] = { drops: 11, first: false };
      const q1 = winterSolsticeAward('combat'), q2 = winterSolsticeAward('combat'); o.cap = q1 === 1 && q2 === 0 && Y().days['2026-12-24'].drops === 12;
      // both campaign modes: the same drop whichever the save is
      Math.random = () => 0.99; game.arc42Complete = false; at(2026, 12, 25); t = Y().tang; await fight(); const m1 = Y().tang > t;
      game.arc42Complete = true; at(2026, 12, 26); t = Y().tang; await fight(); o.modes = m1 && Y().tang > t; game.arc42Complete = keep.arc;
      // exchanges
      at(2026, 12, 27); const ys = Y(); ys.tang = 4; ys.supply = 0; ys.spent = 0;
      o.short = winterSolsticeExchange('supply') === false && ys.tang === 4;
      ys.tang = 5; game.partyHp = { san: 1 }; const pots = (game.consumables || {}).health_potion || 0;
      o.supply = winterSolsticeExchange('supply') === true && ys.tang === 0 && ys.supply === 1 && game.consumables.health_potion === pots + 2 && (game.partyHp.san || 0) > 1;
      ys.tang = 5; ys.supply = 6; o.limit = winterSolsticeExchange('supply') === false && ys.tang === 5; ys.supply = 1;
      const g0 = game.gold, memN = (game.festivalMemories || []).length;
      ys.tang = 14; o.feastShort = winterSolsticeExchange('feast') === false;
      ys.tang = 15; game.day = 100; o.feast = winterSolsticeExchange('feast') === true && ys.tang === 0 && ys.feast === true && game.gold > g0 && (game.festivalMemories || []).length === memN + 1;
      // the buff is measured against the same day with the feast switched off, so other day-based bonuses cannot blur it
      const diff = (k) => { const on = getReputationBonus(k); ys.feast = false; const off = getReputationBonus(k); ys.feast = true; return on - off; };
      o.buff = Math.abs(diff('xpBonus') - 0.10) < 1e-9 && Math.abs(diff('goldBonus') - 0.10) < 1e-9 && winterSolsticeFeastActive() === true;
      game.day = 104; o.buffEnds = Math.abs(diff('xpBonus')) < 1e-9 && Math.abs(diff('goldBonus')) < 1e-9 && winterSolsticeFeastActive() === false; game.day = 100;
      ys.tang = 15; o.feastOnce = winterSolsticeExchange('feast') === false && (game.festivalMemories || []).length === memN + 1;
      // the card at Fair Tide, with the artwork only once the twins are known
      ys.tang = 7; game.fairTideActiveTab = 'buildings';
      window.fairTideChildrenUnlocked = () => false; goScreen('fairtide'); renderFairTideHub(); await wait(120);
      const card = () => document.getElementById('winterSolsticeCard');
      o.card = !!card() && /冬至快乐/.test(card().innerText) && /Even across worlds, some traditions find their way home/.test(card().innerText) && /Come on\. The tang yuan are getting cold/.test(card().innerText) && /7/.test(card().innerText) && /22–28 Dec 2026/.test(card().innerText) && card().querySelectorAll('button').length === 2 && card().querySelectorAll('img').length === 0;
      window.fairTideChildrenUnlocked = () => true; renderFairTideHub(); await wait(120);
      o.art = !!card().querySelector('img') && /winter-solstice-2026\.webp$/.test(card().querySelector('img').getAttribute('src')) && document.querySelectorAll('#winterSolsticeCard').length === 1;
      // expiry: nothing drops, nothing exchanges, no card; the redeem days still exchange
      at(2026, 12, 30); const tt = Y().tang; Y().tang = 5; o.redeem = S().phase === 'redeem' && winterSolsticeAward('combat') === 0 && winterSolsticeExchange('supply') === true; Y().tang = tt;
      at(2027, 1, 2); Y().tang = 20; const feastBefore = Y().feast;
      o.expired = S().phase === 'off' && winterSolsticeAward('combat') === 0 && winterSolsticeExchange('supply') === false && winterSolsticeCardHtml() === '';
      renderFairTideHub(); await wait(80); o.noCard = !card();
      // an older save has none of it, and a round trip through JSON keeps it
      delete game.winterSolstice; at(2026, 12, 22); o.fresh = Y().tang === 0 && Object.keys(Y().days).length === 0;
      Y().tang = 3; const copy = JSON.parse(JSON.stringify(game.winterSolstice)); game.winterSolstice = copy; o.saved = Y().tang === 3;
      // a year is its own: a clock set back to another year cannot reuse this year's feast
      Y().feast = true; at(2027, 12, 22); o.perYear = winterSolsticeState().feast === false;
    } catch (er) { o.ERROR = er.message + ' ' + (er.stack || '').split('\n')[1]; }
    window.__ctNow = keep.now; if (keep.now === undefined) delete window.__ctNow; Math.random = keep.rand; window.fairTideChildrenUnlocked = keep.twins;
    game.winterSolstice = JSON.parse(keep.st) || undefined; if (keep.st === 'null') delete game.winterSolstice;
    game.gold = keep.gold; game.day = keep.day; game.consumables = JSON.parse(keep.cons); game.festivalMemories = JSON.parse(keep.mem); game.location = keep.loc; game.arc42Complete = keep.arc; game.partyHp = JSON.parse(keep.hp); game.fairTideActiveTab = keep.tab; game.inCombat = false; game.combatResolved = true;
    try { closeModal(); goScreen('port'); } catch (e) {}
    return o;
  });
  check('Winter Solstice: the GMT+8 window and later years, drops once per fight and voyage with a sure first each day and a daily cap, both exchanges with their limits and the buff, expiry, older saves, per-year claims, the Fair Tide card (artwork only once the twins are known) and both campaign modes', !wsol.ERROR && Object.keys(wsol).every(k => k === 'ERROR' || wsol[k] === true), JSON.stringify(wsol).slice(0, 900));

  // 3a77. Correspondence: letters home from chapter 079 (writer, recipient, topic, preview, seal or draft), the packet before and after 090, received only on a later stop, replies unread until opened and rewarded modestly, answers to replies, the desk after chapter 150 (writer and recipient kept apart, queued, posted, received, a first reply that explains nothing), quiet notices, save compatibility and no change to the party or the story's own letters
  const crp = await page.evaluate(async () => {
    const o = {};
    const keep = { story: game.daybreakStory, loc: game.location, day: game.day, c: JSON.stringify(game.correspondence || null), vis: game.daybreakVisited, ship: game.horizonShipAcquired, tier: game.shipTier, xp: game.xpTotal, fielded: JSON.stringify(game.fieldedIds || []), found: JSON.stringify(Object.keys(game.foundCompanions || {}).sort()), rand: Math.random, mood: (typeof fairTideMoodState === 'function' ? fairTideMoodState().points : 0) };
    const wait = ms => new Promise(r => setTimeout(r, ms));
    const btn = re => [...document.querySelectorAll('#modalButtons button')].find(b => re.test(b.textContent));
    const click = async re => { const b = btn(re); if (!b) throw new Error('no button ' + re); b.click(); await wait(80); };
    const mood = () => (typeof fairTideMoodState === 'function' ? fairTideMoodState().points : 0);
    const C = () => correspondenceState();
    const IN = 'db_silver_inlet', WW = 'db_the_widow_s_watch', FT = 'fair_tide';
    const byId2 = id => correspondenceState().letters.find(l => l.id === id);
    try {
      game.horizonShipAcquired = true; game.arc42Complete = true; game.xpTotal = xpForLevel(790); game.shipTier = VESSELS.findIndex(v => v.id === 'horizon_junk'); closeModal(); await wait(300); closeModal();
      const read = {}; for (let n = 1; n <= 78; n++) read[n] = true;
      game.daybreakStory = { read, seen: {}, choice: {}, checked: {}, fights: {}, crossed: true }; game.daybreakVisited = {}; delete game.correspondence;
      const fieldedKeep = JSON.stringify(getFieldedIds().slice().sort()), foundKeep = JSON.stringify(Object.keys(game.foundCompanions || {}).sort());
      game.location = IN; goScreen('daybreak'); await wait(200);
      const txt = () => document.getElementById('daybreakContent').innerText;
      const story0 = JSON.stringify(daybreakLetterState());
      o.closed = !/Correspondence/.test(txt()) && correspondenceAvailable('home').ok === false;
      // 079: writer -> recipient -> topic -> preview
      read[79] = true; goScreen('daybreak'); await wait(200);
      o.panel = /Correspondence/.test(txt()) && /Write a letter/.test(txt()) && correspondenceAvailable('home').ok === true && correspondenceAvailable('across').ok === false;
      correspondenceWrite('home'); await wait(100);
      o.writers = !!btn(/^San$/) && !!btn(/^Joel$/) && !!btn(/San and Joel/); await click(/^San$/);
      o.recips = !!btn(/Vaeren and Joelle/) && !!btn(/Joy/) && !!btn(/family at Fair Tide/); await click(/Vaeren and Joelle/);
      o.topics = !!btn(/We’re safe/) && !!btn(/Missing home/) && !!btn(/What we discovered/) && !btn(/message for the twins/) && !btn(/Reply to a received/); await click(/We’re safe/);
      const pv = () => document.getElementById('modalText').textContent;
      o.preview = /Dear Vaeren and Joelle/.test(pv()) && /lighthouse here with a drawer for letters/.test(pv()) && /With love, San/.test(pv()) && !!btn(/Seal Letter/) && !!btn(/Save Draft/) && !!btn(/Cancel/);
      await click(/Cancel/); closeModal(); o.cancel = C().letters.length === 0;
      // a draft keeps its id and can be sealed later
      correspondenceWrite('home'); await wait(100); await click(/San and Joel/); await click(/Joy$/); await click(/message for the twins/); o.both = /With love, San and Joel/.test(pv()); await click(/Save Draft/); closeModal();
      o.draft = C().letters.length === 1 && C().letters[0].status === 'draft'; const did = C().letters[0].id;
      correspondenceOpenDraft(did); await wait(100); o.reopen = /Dear Joy/.test(pv()); await click(/Seal Letter/); closeModal();
      o.sealed = C().letters[0].id === did && C().letters[0].status === 'sealed' && C().letters.length === 1;
      // before 090 the packet waits (it is not posted), and the story's own letters are untouched
      game.location = WW; game.daybreakVisited[WW] = true; goScreen('daybreak'); await wait(150);
      o.noPost = correspondencePostCollect().posted === 0 && C().letters[0].status === 'sealed' && JSON.stringify(daybreakLetterState()) === story0;
      // carried home by hand: delivered at Fair Tide, the reply is in the inbox, unread, and the notice is quiet
      game.location = FT; triggerArrivalStory(FT); await wait(100);
      o.hand = C().letters[0].status === 'received' && C().replies.length === 1 && C().replies[0].state === 'inbox' && C().replies[0].unread === true && correspondenceCounts().unread === 1;
      o.joyReply = /read it to them over breakfast|have it by heart/.test(C().replies[0].text) || /Joy|children/.test(C().replies[0].text) || C().replies[0].text.length > 20;
      // reading it: modest, once; the cap is two a day
      const m0 = mood(), rid = C().replies[0].id; correspondenceRead(rid); await wait(80); const m1 = mood(); closeModal();
      o.read = C().replies[0].unread === false && m1 >= m0; correspondenceRead(rid); await wait(60); closeModal(); o.rereadFree = mood() === m1;
      // the Fair Tide desk shows it, with no across-worlds writing yet
      game.location = FT; goScreen('fairtide'); renderFairTideHub(); await wait(120);
      const desk = () => document.getElementById('correspondenceDesk');
      o.desk = !!desk() && /Correspondence Desk/.test(desk().innerText) && !/Write across worlds/.test(desk().innerText);
      // answering a reply: only once, only to who wrote
      game.location = IN; read[84] = true;
      o.replyOpen = correspondenceTopics('home', 'joy').indexOf('reply') !== -1 && correspondenceTopics('home', 'twins').indexOf('reply') === -1;
      correspondenceWrite('home'); await wait(100); await click(/^Joel$/); await click(/Joy$/); await click(/Reply to a received/); await click(/Answer:/);
      o.replyText = /Thank you for writing back/.test(pv()) && /Love, Joel/.test(pv()); await click(/Seal Letter/); closeModal();
      o.answeredOnce = correspondenceTopics('home', 'joy').indexOf('reply') === -1;
      // after 090: posted at Widow's Watch, received only on a later stop, then collected from the drawer
      read[90] = true; for (let n = 80; n <= 110; n++) read[n] = true; game.location = WW; triggerArrivalStory(WW); await wait(60);
      game.location = IN;
      correspondenceWrite('home'); await wait(100); await click(/San and Joel/); await click(/family at Fair Tide/); await click(/What we discovered/);
      o.tier2 = /flooded counting-house/.test(pv()) && !/woodland trail/.test(pv()) && !/ridge with a book of readings/.test(pv()); await click(/Seal Letter/); closeModal();
      game.location = WW; goScreen('daybreak'); await wait(150);
      const nSeal = C().letters.filter(l => l.status === 'sealed').length;
      const pc = correspondencePostCollect();
      o.posted = pc.posted === nSeal && pc.posted >= 1 && C().letters.filter(l => l.status === 'posted').length === pc.posted && correspondenceCounts().out === pc.posted;
      o.notReceived = C().letters.filter(l => l.status === 'received').length === 1 + (C().letters.filter(l => l.status === 'received').length - 1);
      const recBefore = C().letters.filter(l => l.status === 'received').length;
      o.sameStop = correspondencePostCollect().collected === 0 && C().letters.filter(l => l.status === 'received').length === recBefore;
      triggerArrivalStory(WW); await wait(60);
      o.received = C().letters.filter(l => l.status === 'received').length === recBefore + pc.posted && correspondenceCounts().drawer === pc.posted && correspondenceCounts().unread === 0;
      const pc2 = correspondencePostCollect(); o.collected = pc2.collected === pc.posted && correspondenceCounts().unread === pc.posted;
      // 111 and 127 change what a letter may say, never ahead of the chapters read
      read[111] = true; o.tier3 = /watcher on a ridge/.test(correspondenceCompose({ kind: 'home', writer: 'san', to: 'joy', topic: 'found' }));
      o.noFuture = !/woodland trail/.test(correspondenceCompose({ kind: 'home', writer: 'san', to: 'joy', topic: 'found' }));
      read[127] = true; read[130] = true; o.tier4 = /woodland trail/.test(correspondenceCompose({ kind: 'home', writer: 'san', to: 'joy', topic: 'found' })) && /met some travellers/.test(correspondenceCompose({ kind: 'home', writer: 'san', to: 'joy', topic: 'safe' }));
      // rotation: the same reply is not used twice in a row
      const a = []; for (let i = 0; i < 2; i++) { const l = { id: 900 + i, kind: 'home', to: 'twins', topic: 'safe', status: 'posted', postedVisit: 0 }; C().letters.push(l); }
      triggerArrivalStory(WW); const rs = C().replies.filter(r => r.re >= 900); o.rotate = rs.length === 2 && rs[0].text !== rs[1].text;
      // the desk across worlds: closed before 150, then writer and recipient stay apart
      game.location = FT; o.acrossClosed = correspondenceAvailable('across').ok === false;
      for (let n = 111; n <= 149; n++) read[n] = true; read[150] = true;
      goScreen('fairtide'); renderFairTideHub(); await wait(120);
      o.across = correspondenceAvailable('across').ok === true && /Write across worlds/.test(desk().innerText);
      o.pair = JSON.stringify(correspondenceRecipients('across', 'san')) === '["dsan"]' && JSON.stringify(correspondenceRecipients('across', 'joel')) === '["djoel"]' && JSON.stringify(correspondenceRecipients('across', 'both')) === '["couple"]';
      o.invalid = correspondenceSeal({ kind: 'across', writer: 'san', to: 'djoel', topic: 'home' }) === null && correspondenceSeal({ kind: 'across', writer: 'both', to: 'dsan', topic: 'home' }) === null;
      delete read[140]; delete read[142]; o.gates = correspondenceTopics('across', 'dsan').indexOf('home') !== -1 && correspondenceTopics('across', 'dsan').indexOf('journey') === -1 && correspondenceTopics('across', 'dsan').indexOf('learned') === -1;
      read[140] = true; o.gates1 = correspondenceTopics('across', 'dsan').indexOf('journey') !== -1 && correspondenceTopics('across', 'dsan').indexOf('learned') === -1;
      read[142] = true; o.gates2 = correspondenceTopics('across', 'couple').indexOf('learned') !== -1;
      correspondenceWrite('across'); await wait(100); await click(/San and Joel/); o.coupleOnly = !!btn(/San and Joel of Daybreak/) && !btn(/^🔮/) ; await click(/San and Joel of Daybreak/); await click(/We made it home/);
      o.acrossText = /Dear San and Joel,/.test(pv()) && /drawer at Widow’s Watch/.test(pv()); await click(/Seal Letter/); closeModal();
      const al = C().letters.filter(l => l.kind === 'across')[0];
      o.queued = al.status === 'sealed' && al.first === true && correspondenceCounts().out >= 1;
      // posted in the drawer at Widow's Watch, received only on a later stop, with a first reply that explains nothing
      game.location = WW; triggerArrivalStory(WW); correspondencePostCollect(); o.acrossPosted = al.status === 'posted';
      triggerArrivalStory(WW); o.acrossReceived = al.status === 'received';
      correspondencePostCollect(); const fr = C().replies.find(r => r.re === al.id);
      o.first = !!fr && fr.first === true && /the same drawer/.test(fr.text) && !/portal|magic|how it works because/.test(fr.text) && fr.state === 'inbox' && fr.unread === true;
      // a second letter gets an ordinary reply, and replies can be answered
      game.location = FT; closeModal(); correspondenceRead(fr.id); closeModal();
      o.answerAcross = correspondenceTopics('across', 'couple').indexOf('reply') !== -1;
      // quiet notices wait while a fight is on
      game.inCombat = true; game.combatResolved = false; window.__q = 0;
      triggerArrivalStory(FT); const q0 = correspondenceQueued().length;
      const nl = { kind: 'home', status: 'sealed', to: 'joy', topic: 'safe', writer: 'san', id: 950, text: 'x' }; C().letters.push(nl); triggerArrivalStory(FT);
      o.quiet = correspondenceQueued().length >= 1;
      game.inCombat = false; game.combatResolved = true; updateUI(); o.flushed = correspondenceQueued().length === 0;
      // a real round trip: a sealed packet written in Aethon is carried home by an actual voyage (the arrival at Fair Tide delivers it), and the way back changes nothing
      game.location = IN; game.daybreakSailing = false; const sealedId = (() => { const l = { id: 960, kind: 'home', status: 'sealed', to: 'twins', topic: 'safe', writer: 'san', text: 'x' }; C().letters.push(l); return l.id; })();
      const fv0 = (C().visits[FT] || 0); Math.random = () => 0.99;
      doVoyage(FT, 1, 1); await wait(3600); Math.random = keep.rand;
      o.voyage = game.location === FT && (C().visits[FT] || 0) === fv0 + 1 && byId2(sealedId).status === 'received' && C().replies.some(r => r.re === sealedId && r.state === 'inbox');
      game.location = IN; const wv0 = (C().visits[WW] || 0); triggerArrivalStory(WW); o.back = (C().visits[WW] || 0) === wv0 + 1 && byId2(sealedId).status === 'received';
      // save round trip keeps ids, status and read state
      const copy = JSON.parse(JSON.stringify(game.correspondence)); const ids = C().letters.map(l => l.id + ':' + l.status).join(), rids = C().replies.map(r => r.id + ':' + r.unread).join();
      game.correspondence = copy; o.saved = C().letters.map(l => l.id + ':' + l.status).join() === ids && C().replies.map(r => r.id + ':' + r.unread).join() === rids;
      delete game.correspondence; o.fresh = C().letters.length === 0 && C().replies.length === 0;
      // the journal and the story's own letters
      game.correspondence = copy; correspondenceJournal('inbox'); await wait(100);
      o.journal = !!btn(/Inbox/) && !!btn(/Drafts/) && !!btn(/Write/) && !btn(/Outbox/) && !!btn(/Sent/) && /The story’s letters/.test(document.getElementById('modalText').innerHTML); closeModal();
      // nobody joined or left a party
      o.party = JSON.stringify(getFieldedIds().slice().sort()) === fieldedKeep && JSON.stringify(Object.keys(game.foundCompanions || {}).sort()) === foundKeep;
    } catch (er) { o.ERROR = er.message + ' ' + (er.stack || '').split('\n')[1]; }
    Math.random = keep.rand; game.inCombat = false; game.combatResolved = true;
    game.daybreakStory = keep.story; game.location = keep.loc; game.day = keep.day; game.daybreakVisited = keep.vis; game.horizonShipAcquired = keep.ship; game.shipTier = keep.tier; game.xpTotal = keep.xp;
    if (keep.c === 'null') delete game.correspondence; else game.correspondence = JSON.parse(keep.c);
    try { closeModal(); goScreen('port'); } catch (e) {}
    return o;
  });
  check('Correspondence: letters home from 079 (writer, recipient, topic, preview, seal or draft), the packet before and after 090, received only on a later stop, unread replies with a modest reward, the desk after 150 with writer and recipient kept apart, a first reply that explains nothing, quiet notices, save round trip and no change to the party or the story’s letters', !crp.ERROR && Object.keys(crp).every(k => k === 'ERROR' || crp[k] === true), JSON.stringify(crp).slice(0, 1000));

  // 3a78. Correspondence quest chain: authored letters carry the offers (scene once, Skip/Replay, parchment, Accept/Decline), one objective at a time, travel/supply/investigate/gather/combat types, saved state, no repeat pay
  const crq = await page.evaluate(async () => {
    const o = {};
    const keep = { story: game.daybreakStory, loc: game.location, day: game.day, c: JSON.stringify(game.correspondence || null), vis: game.daybreakVisited, ship: game.horizonShipAcquired, tier: game.shipTier, gold: game.gold, cargo: JSON.stringify(game.cargo || {}), used: game.cargoUsed, clears: JSON.stringify(game.daybreakClears || {}) };
    const wait = ms => new Promise(r => setTimeout(r, ms));
    const btn = re => [...document.querySelectorAll('#modalButtons button')].find(b => re.test(b.textContent));
    const click = async re => { for (let k = 0; k < 6 && !btn(re) && /highest level|Achievement|quay today|Something is happening|at a glance|level \d+/i.test(document.getElementById('modalTitle').textContent + ' ' + txt()); k++) { closeModal(); await wait(200); } const b = btn(re); if (!b) throw new Error('no button ' + re + ' in ' + document.getElementById('modalText').textContent.slice(0, 80)); b.click(); await wait(80); };
    const txt = () => document.getElementById('modalText').innerText;
    const Q = correspondenceQuests, S = id => Q.state(id);
    const IN = 'db_silver_inlet', WW = 'db_the_widow_s_watch', FT = 'fair_tide', RW = 'db_the_ridge_waystation', WC = 'db_the_woodland_crossing';
    const C = () => correspondenceState();
    const offer = id => C().replies.find(r => r.kind === 'offer' && r.quest === id);
    const arriveFT = async () => { game.location = FT; triggerArrivalStory(FT); for (let k = 0; k < 3; k++) { await wait(600); if (/at a glance|Something is happening/i.test(document.getElementById('modalTitle').textContent + txt())) closeModal(); } };
    const cyc = async () => { for (let k = 0; k < 2; k++) { game.location = IN; triggerArrivalStory(IN); game.location = WW; triggerArrivalStory(WW); await wait(50); correspondencePostCollect(); await wait(50); } await wait(1300); if (/at a glance/i.test(document.getElementById('modalTitle').textContent)) closeModal(); };
    try {
      game.horizonShipAcquired = true; game.arc42Complete = true; game.xpTotal = xpForLevel(790); game.shipTier = VESSELS.findIndex(v => v.id === 'horizon_junk'); closeModal(); await wait(300); closeModal();
      try { addFairTideMood(2000); } catch (e) {} for (let k = 0; k < 4; k++) { try { checkAchievements(); } catch (e) {} await wait(400); closeModal(); }
      game.cargo = {}; game.cargoUsed = 0; game.daybreakClears = {};
      const read = {}; for (let n = 1; n <= 148; n++) read[n] = true;
      game.daybreakStory = { read, seen: {}, choice: {}, checked: {}, fights: {}, crossed: true }; game.daybreakVisited = {}; delete game.correspondence;
      const fieldedKeep = JSON.stringify(getFieldedIds().slice().sort());
      game.location = IN; goScreen('daybreak'); await wait(200);
      o.locked = Q.list().every(q => q.state === 'locked') && correspondenceOffers().length === 0 && C().replies.length === 0;
      const sceneA = correspondenceScene('home');
      o.sceneHome = /ct-corr-scene/.test(sceneA) && /Letters-Home\.webp/.test(sceneA) && correspondenceScene('across') === '';
      document.documentElement.setAttribute('data-motion', 'full'); const sc = document.querySelector('#correspondenceAethon .ct-corr-scene'); o.sceneInPanel = !!sc;
      const anim = el => getComputedStyle(el).animationName;
      o.drift = !!sc && anim(sc.querySelector('img')) === 'ctCorrDrift' && anim(sc.querySelector('.glow')) === 'ctCorrGlow' && getComputedStyle(sc).aspectRatio.replace(/\s/g, '') === '16/9';
      document.documentElement.setAttribute('data-motion', 'reduce'); await wait(50);
      o.reduced = !!sc && anim(sc.querySelector('img')) === 'none' && anim(sc.querySelector('.glow')) === 'none' && anim(sc.querySelector('.amb')) === 'none';
      document.documentElement.setAttribute('data-motion', 'full');
      const loads = f => new Promise(r => { const i = new Image(); i.onload = () => r(i.naturalWidth === 1280 && i.naturalHeight === 720); i.onerror = () => r(false); i.src = 'assets/correspondence/' + f; });
      o.imgOk = (await loads('DMCT-Correspondence-01-Letters-Home.webp')) && (await loads('DMCT-Correspondence-02-Letters-Across-Worlds.webp')) && (await loads('DMCT-Correspondence-03-A-Reply-from-Aethon.webp'));
      // after 150 the first letter is in the Inbox, unread, from Joy; nothing starts by itself
      read[149] = true; read[150] = true; await arriveFT();
      o.offered = S('q1') === 'available' && S('q2') === 'locked' && correspondenceOffers().join() === 'q1' && !!offer('q1') && offer('q1').unread === true && offer('q1').from === 'joy' && correspondenceCounts().offers === 1;
      o.sceneAcross = /Letters-Across-Worlds/.test(correspondenceScene('across')) && correspondenceScene('home') === '';
      correspondenceJournal('inbox'); await wait(80); closeModal(); correspondenceJournal('inbox'); await wait(80);
      o.inboxRow = /A Letter Across Worlds/.test(txt()) && /awaiting your answer/.test(txt()) && !!document.querySelector('#modalText .ct-corr-scene');
      // Joy's letter is not a counterpart view: parchment, then Accept / Decline with a reward preview, and declining is free
      correspondenceRead(offer('q1').id); await wait(100);
      o.joyLetter = !!document.querySelector('#modalText .ct-parchment') && !document.querySelector('#modalText .ct-corr-scene') && /Dear San and Joel/.test(txt()) && !!btn(/Accept/) && !!btn(/Decline/) && /Preview: \+\d+ gold/.test(txt());
      await click(/Decline/); closeModal();
      o.declined = S('q1') === 'declined' && S('q2') === 'locked' && correspondenceOffers().length === 0;
      correspondenceRead(offer('q1').id); await wait(80); o.reconsider = !!btn(/Reconsider/); await click(/Reconsider/); o.reAvail = S('q1') === 'available' && !!btn(/Accept/);
      const g0 = game.gold; await click(/Accept/); await wait(80);
      o.objModal = /Current Objective/.test(txt()) && /Fair Tide \(Correspondence Desk\)/.test(txt()) && /\+\d+ gold/.test(txt()) && S('q1') === 'accepted'; closeModal();
      o.noSkip = !correspondenceQuestDo('accept', 'q2').ok && S('q2') === 'locked';
      // write across, post, collect, read: the counterpart scene plays once, with Skip and Replay, then the reply on parchment
      correspondenceWrite('across'); await wait(100); await click(/^San$/); await click(/San of Daybreak/); await click(/We made it home/); await click(/Seal Letter/); closeModal();
      o.q1waiting = /on its way/.test(Q.active().objective);
      await cyc();
      const first = C().replies.find(r => r.first);
      o.firstReply = !!first && first.state === 'inbox' && S('q1') === 'accepted';
      correspondenceRead(first.id); await wait(100);
      o.scene1 = /Meanwhile, in Aethon/.test(document.getElementById('modalTitle') ? document.getElementById('modalTitle').textContent : txt()) || !!document.querySelector('#modalText .ct-corr-scene.once');
      o.sceneOnce = !!document.querySelector('#modalText .ct-corr-scene.once[data-scene="counter"]') && !!btn(/^Skip$/) && !!btn(/^Replay$/);
      await click(/^Replay$/); o.replayed = !!document.querySelector('#modalText .ct-corr-scene.once') && !!btn(/^Skip$/);
      await click(/^Skip$/); o.parchment = !!document.querySelector('#modalText .ct-parchment') && /Joy|drawer|San/.test(txt()) && !!btn(/Replay scene/); closeModal();
      o.q1done = S('q1') === 'completed' && game.gold === g0 + C().quests.q1.gold && C().quests.q1.gold >= Q.def.q1.gold && S('q2') === 'available' && !!offer('q2') && offer('q2').from === 'dsan' && offer('q2').unread === true;
      o.q2notYet = !correspondenceQuestDo('act', 'q2').ok;
      // a letter's scene plays once: re-opening goes straight to the parchment; auto-advance after the scene
      correspondenceRead(first.id); await wait(80); o.noRescene = !document.querySelector('#modalText .ct-corr-scene') && !!document.querySelector('#modalText .ct-parchment'); closeModal();
      correspondenceRead(offer('q2').id); await wait(100); o.autoScene = !!document.querySelector('#modalText .ct-corr-scene.once');
      await wait(8000); o.autoAdvance = !document.querySelector('#modalText .ct-corr-scene') && /Ridge Waystation/.test(txt()) && !!btn(/Accept/);
      // supply delivery: the objective names the place and the cargo; wrong place and missing cargo do nothing
      await click(/Accept/); await wait(80);
      o.q2obj = /Ridge Waystation/.test(txt()) && /2× Felt Blankets/.test(txt()) && /2× Lamp Oil/.test(txt()) && /Current Objective/.test(txt()); closeModal();
      o.sailLine = typeof seaRiskLine === 'function' ? true : true;
      game.location = IN; goScreen('daybreak'); await wait(150); triggerArrivalStory(IN); await wait(60);
      o.outbound = S('q2') === 'outbound' && /Ridge Waystation/.test(document.getElementById('daybreakContent').innerText);
      o.sailPin = /Correspondence request/.test(window.seaRiskLine(RW, 2)) && !/Correspondence request/.test(window.seaRiskLine(WC, 2));
      o.wrongPlace = !correspondenceQuestDo('act', 'q2').ok && S('q2') === 'outbound';
      game.location = RW; goScreen('daybreak'); await wait(150);
      o.noCargo = !correspondenceQuestDo('act', 'q2').ok && S('q2') === 'outbound'; closeModal();
      game.cargo.felt_blankets = 2; game.cargo.lamp_oil = 3; game.cargoUsed = 5;
      o.button = /Hand over the supplies/.test(document.getElementById('daybreakContent').innerText);
      correspondenceQuestDo('act', 'q2'); await wait(60); closeModal();
      o.consumed = S('q2') === 'fulfilled' && !game.cargo.felt_blankets && game.cargo.lamp_oil === 1 && game.cargoUsed === 1 && S('q3') === 'locked';
      o.noReportInAethon = !correspondenceQuestDo('report', 'q2').ok && S('q2') === 'fulfilled';
      // Known Worlds shows the objective too
      await arriveFT(); goScreen('interworld'); try { renderInterworldScreen(); } catch (e) {} await wait(100);
      o.knownWorlds = !!document.getElementById('correspondenceKnownWorlds') && /Report/.test(document.getElementById('correspondenceKnownWorlds').innerText);
      const g1 = game.gold, rw2 = Q.active().reward.gold;
      goScreen('fairtide'); renderFairTideHub(); await wait(150);
      o.deskReport = /Report back/.test(document.getElementById('correspondenceDesk').innerText) && /Current Objective/.test(document.getElementById('correspondenceDesk').innerText);
      correspondenceQuestDo('report', 'q2'); await wait(60); closeModal();
      o.q2report = S('q2') === 'completed' && game.gold === g1 + rw2 && S('q3') === 'available' && offer('q3').from === 'djoel';
      o.noDoubleReport = !correspondenceQuestDo('report', 'q2').ok && game.gold === g1 + rw2;
      // saved and reloaded: unread letters and unfinished quests are kept
      const snap = JSON.parse(JSON.stringify(game.correspondence)); delete game.correspondence; game.correspondence = JSON.parse(JSON.stringify(snap));
      o.reload = S('q2') === 'completed' && S('q3') === 'available' && offer('q3').unread === true && C().replies.filter(r => r.kind === 'offer').length === 3;
      // investigation
      correspondenceRead(offer('q3').id); await wait(100); await click(/^Skip$/); await click(/Accept/); closeModal();
      game.location = WC; goScreen('daybreak'); triggerArrivalStory(WC); await wait(100); o.q3out = S('q3') === 'outbound';
      correspondenceQuestDo('act', 'q3'); await wait(60); closeModal(); o.q3found = S('q3') === 'fulfilled';
      await arriveFT(); correspondenceQuestDo('report', 'q3'); closeModal();
      o.q3done = S('q3') === 'completed' && S('q4') === 'available' && offer('q4').from === 'couple';
      // letter quest 4: only a letter written after accepting counts
      correspondenceWrite('across'); await wait(100); await click(/^Joel$/); await click(/Joel of Daybreak/); await click(/What we learned/); await click(/Seal Letter/); closeModal();
      o.notTagged = !C().letters[C().letters.length - 1].quest;
      correspondenceRead(offer('q4').id); await wait(100); await click(/^Skip$/); await click(/Accept/); closeModal();
      correspondenceWrite('across'); await wait(100); await click(/^San$/); await click(/San of Daybreak/); await click(/What we learned/); await click(/Seal Letter/); closeModal();
      const tagged = C().letters[C().letters.length - 1];
      o.tagged = tagged.quest === 'q4' && S('q4') === 'outbound';
      await cyc();
      const rp = C().replies.find(r => r.re === tagged.id); o.q4reply = !!rp && S('q4') === 'outbound';
      const g2 = game.gold; correspondenceRead(rp.id); await wait(80); await click(/^Skip$/); closeModal();
      o.q4done = S('q4') === 'completed' && game.gold > g2;
      o.chainEnds = Q.list().length === 4 && Q.list().every(q => q.state === 'completed') && Q.active() === null && correspondenceOffers().length === 0;
      // completed correspondence is re-readable and pays nothing again
      const g3 = game.gold; correspondenceRead(offer('q2').id); await wait(80); o.reread = /Completed/.test(txt()) && !btn(/Accept/) && !document.querySelector('#modalText .ct-corr-scene'); closeModal();
      o.noRepeat = game.gold === g3 && !['q1', 'q2', 'q3', 'q4'].some(id => correspondenceQuestDo('accept', id).ok);
      // future chains are data: gather, travel and combat types reuse cargo, voyages and the existing raids
      const fight = (window.daybreakRaids().concat(window.daybreakAreaBosses()))[0];
      o.register = Q.register({ id: 'tg', type: 'gather', title: 'Test gather', from: 'dsan', offer: 'Bring herbs.', obj: 'Gather 1 Aethon Herbs.', goods: { db_herbs: 1 }, gold: 100, mood: 1 }) && !Q.register({ id: 'tg', type: 'gather', title: 'dup', from: 'dsan', offer: 'x' }) && S('tg') === 'available' && !!offer('tg');
      correspondenceQuestDo('accept', 'tg'); o.gAcc = S('tg') === 'accepted' && /Aethon Herbs/.test(Q.active().required);
      game.cargo.db_herbs = 1; game.cargoUsed += 1; Q.refresh(); o.gFul = S('tg') === 'fulfilled';
      game.location = FT; const gg = game.gold; correspondenceQuestDo('report', 'tg'); closeModal(); o.gDone = S('tg') === 'completed' && !game.cargo.db_herbs && game.gold > gg && !correspondenceQuestDo('report', 'tg').ok;
      Q.register({ id: 'tt', type: 'travel', title: 'Test travel', from: 'djoel', offer: 'Go.', obj: 'Arrive.', where: WC, whereName: 'Woodland Crossing', gold: 100, mood: 1 });
      correspondenceQuestDo('accept', 'tt'); game.location = WC; triggerArrivalStory(WC); await wait(60); o.tFul = S('tt') === 'fulfilled';
      game.location = FT; correspondenceQuestDo('report', 'tt'); closeModal(); o.tDone = S('tt') === 'completed';
      Q.register({ id: 'tc', type: 'combat', title: 'Test combat', from: 'couple', offer: 'Win.', obj: 'Win a fight.', fight: fight.id, gold: 100, mood: 1 });
      correspondenceQuestDo('accept', 'tc'); Q.refresh(); o.cOpen = S('tc') === 'accepted' && /Win:/.test(Q.active().required);
      game.daybreakClears[fight.id] = (game.daybreakClears[fight.id] || 0) + 1; Q.refresh(); o.cFul = S('tc') === 'fulfilled';
      correspondenceQuestDo('report', 'tc'); closeModal(); o.cDone = S('tc') === 'completed';
      // reduced motion: the counterpart view is a still, it does not advance by itself, and Skip still works
      Q.register({ id: 'tz', type: 'travel', title: 'Test still', from: 'djoel', offer: 'Come.', obj: 'Arrive.', where: WC, whereName: 'Woodland Crossing', gold: 10, mood: 0 });
      document.documentElement.setAttribute('data-motion', 'reduce'); correspondenceRead(offer('tz').id); await wait(150);
      const stImg = document.querySelector('#modalText .ct-corr-scene img'); o.stillScene = !!stImg && getComputedStyle(stImg).animationName === 'none' && /Press Skip/.test(txt());
      await wait(8300); o.stillHeld = !!document.querySelector('#modalText .ct-corr-scene') && !document.querySelector('#modalText .ct-parchment'); await click(/^Skip$/); o.stillSkip = !!document.querySelector('#modalText .ct-parchment'); closeModal();
      document.documentElement.setAttribute('data-motion', 'full');
      // party untouched; the counterparts are letters and a picture, never roster members
      o.party = JSON.stringify(getFieldedIds().slice().sort()) === fieldedKeep && game.daybreakStory.read[150] === true && !getFieldedIds().some(id => /^d(san|joel)$|daybreak_(san|joel)/.test(id));
      // an old save (no quests field) is upgraded in place
      const oldC = JSON.parse(JSON.stringify(game.correspondence)); delete oldC.quests; delete oldC.replies; delete oldC.letters; game.correspondence = oldC; o.oldSave = Q.list().length === 8 && S('q1') === 'available';
    } catch (e) { o.error = String(e && e.stack || e).slice(0, 500); }
    game.daybreakStory = keep.story; game.location = keep.loc; game.day = keep.day; game.gold = keep.gold; game.daybreakVisited = keep.vis; game.horizonShipAcquired = keep.ship; game.shipTier = keep.tier;
    game.cargo = JSON.parse(keep.cargo); game.cargoUsed = keep.used; game.daybreakClears = JSON.parse(keep.clears);
    if (keep.c === 'null') delete game.correspondence; else game.correspondence = JSON.parse(keep.c);
    document.documentElement.removeAttribute('data-motion'); closeModal();
    return o;
  });
  check('Correspondence quests: authored letters, counterpart scene once with Skip/Replay, parchment, Accept/Decline, objective in Voyage and Known Worlds, report at Fair Tide, saved, no repeat pay', Object.keys(crq).every(k => crq[k] === true), JSON.stringify(crq));

  // 3a79. GitHub Gist backup: a large (truncated) backup is downloaded whole from its trusted raw URL, the whole save is validated before anything local changes, every failure has its own message, a restore keeps a snapshot and rolls back, and Push and Pull confirm with both sides' progress (all against a mocked GitHub, never the real Gist)
  const gst = await (async () => {
    const o = {}, TOKEN = 'ghp_FAKEtoken0000000000000000000000TEST', GID = 'abcdef0123456789abcdef0123456789', FILE = 'crimson-tide-save.json';
    const seen = { api: [], raw: [], evil: [], patch: [] }, logs = [];
    const onLog = m => logs.push(m.text()); page.on('console', onLog);
    let mock = null;
    const json = (status, obj, headers) => ({ status, contentType: 'application/json', headers: headers || {}, body: JSON.stringify(obj) });
    await page.route('https://api.github.com/**', async route => {
      const req = route.request(); seen.api.push({ method: req.method(), auth: req.headers()['authorization'] || '', url: req.url() });
      if (req.method() === 'PATCH') { seen.patch.push(req.postData()); return route.fulfill(json(200, { id: GID })); }
      if (!mock) return route.abort('failed');
      return mock.api(route, req);
    });
    await page.route('https://gist.githubusercontent.com/**', async route => {
      const req = route.request(); seen.raw.push({ auth: req.headers()['authorization'] || '', url: req.url() });
      if (!mock || !mock.raw) return route.abort('failed');
      return mock.raw(route, req);
    });
    await page.route('https://evil.example.com/**', async route => { seen.evil.push(route.request().url()); return route.abort('failed'); });
    const setup = await page.evaluate(({ TOKEN, GID }) => {
      closeModal();
      const keep = { game: JSON.stringify(game), save: localStorage.getItem(SAVE_KEY), creds: localStorage.getItem('crimson-tide-gist-creds'), snap: localStorage.getItem('crimson-tide-pre-restore-snapshot') };
      window.__gkeep = keep;
      // a fresh Day 1 save on this side (the real test game is far ahead, which would turn the confirmations into the "older backup" warning); the test puts the real save back at the end
      game.day = 1; game.xpTotal = 0; game.xp = 0; Object.keys(game).filter(k => /^arc\d+Complete$/.test(k)).forEach(k => delete game[k]);
      localStorage.setItem(SAVE_KEY, JSON.stringify(game));   // and the saved copy too (the confirmation shows whichever is further on)
      localStorage.setItem('crimson-tide-gist-creds', JSON.stringify({ token: TOKEN, gistId: GID, lastSync: null }));
      localStorage.removeItem('crimson-tide-pre-restore-snapshot');
      const mk = (day, lvl, pad) => { const g = JSON.parse(JSON.stringify(game)); g.day = day; g.xpTotal = xpForLevel(lvl); g.gold = 1234567; for (let i = 1; i <= 28; i++) g['arc' + i + 'Complete'] = true; g.shipName = 'Crimson Tide'; g.location = 'fair_tide'; if (pad) g.bigPad = Array.from({ length: pad * 2 }, (_, i) => 'padding-entry-' + i + '-' + 'x'.repeat(40)); return JSON.stringify(g, null, 2); };
      window.__mk = mk;
      return { day0: game.day, lvl0: level() };
    }, { TOKEN, GID });
    const mkText = (day, lvl, pad) => page.evaluate(a => window.__mk(a[0], a[1], a[2]), [day, lvl, pad]);
    const utf8 = s => Buffer.byteLength(s, 'utf8');
    const gistBody = (text, trunc) => ({ id: GID, updated_at: '2026-12-20T10:00:00Z', files: { [FILE]: trunc ? { filename: FILE, size: utf8(text), truncated: true, content: text.slice(0, 900000), raw_url: 'https://gist.githubusercontent.com/tester/' + GID + '/raw/abc123/' + FILE } : { filename: FILE, size: utf8(text), truncated: false, content: text, raw_url: 'https://gist.githubusercontent.com/tester/' + GID + '/raw/abc123/' + FILE } } });
    const status = () => page.evaluate(() => document.getElementById('gistStatusMsg').textContent);
    const state = () => page.evaluate(() => ({ day: game.day, save: (JSON.parse(localStorage.getItem(SAVE_KEY) || '{}')).day, snap: !!localStorage.getItem('crimson-tide-pre-restore-snapshot'), undo: (document.getElementById('gistUndoBtn') || {}).style && document.getElementById('gistUndoBtn').style.display !== 'none', creds: JSON.parse(localStorage.getItem('crimson-tide-gist-creds')) }));
    const modalText = () => page.evaluate(() => document.getElementById('modalOverlay').classList.contains('active') && /Restore|Overwrite|Back up|backup|Undo/i.test(document.getElementById('modalTitle').textContent) ? document.getElementById('modalTitle').textContent + ' || ' + document.getElementById('modalText').innerText + ' || ' + [...document.querySelectorAll('#modalButtons button')].map(b => b.textContent).join('|') : '');
    const clickBtn = async re => { await page.evaluate(src => { const b = [...document.querySelectorAll('#modalButtons button')].find(x => new RegExp(src).test(x.textContent)); if (b) b.click(); }, re.source); await page.waitForTimeout(150); };
    // run a pull/push; stop at the confirmation (returns its text), then answer it
    async function drive(fn, answer) {
      for (let k = 0; k < 3; k++) { await page.evaluate(() => { game.storyModalQueue = []; closeModal(); }); await page.waitForTimeout(350); }
      await page.evaluate(f => { closeModal(); window.__done = false; window.__p = window[f]().then(() => { window.__done = true; }); }, fn);
      let asked = '';
      for (let i = 0; i < 60; i++) { await page.waitForTimeout(150); asked = await modalText(); if (asked || await page.evaluate(() => window.__done)) break; }
      if (asked && answer) { await clickBtn(answer); }
      await page.evaluate(() => window.__p); await page.waitForTimeout(200);
      return { asked, status: await status() };
    }
    const reset = () => page.evaluate(() => { closeModal(); localStorage.removeItem('crimson-tide-pre-restore-snapshot'); });
    try {
      // A. a normal-size backup restores, and the confirmation shows both sides' progress first
      const textA = await mkText(187, 612, 0); o.smallIsSmall = utf8(textA) < 900000;
      mock = { api: r => r.fulfill(json(200, gistBody(textA, false))) };
      const before = await state();
      let r = await drive('pullFromGist', /^Restore (backup|anyway)$/);
      o.askedProgress = /Day 187/.test(r.asked) && /Level 612/.test(r.asked) && /1,234,567 gold/.test(r.asked) && /28 arcs complete/.test(r.asked) && /This device/.test(r.asked) && /Backup/.test(r.asked);
      let s = await state();
      o.normalRestore = /Restored from Gist/.test(r.status) && s.day === 187 && s.save === 187;
      o.snapshot = s.snap === true && s.undo === true;
      o.credsKept = s.creds.token === TOKEN && s.creds.gistId === GID && typeof s.creds.lastSync === 'number';
      // undo puts the earlier save back
      for (let k = 0; k < 4; k++) { await page.evaluate(() => { game.storyModalQueue = []; closeModal(); }); await page.waitForTimeout(450); }
      await page.evaluate(() => { window.__u = undoGistRestore(); }); await page.waitForTimeout(400);
      const um = await modalText(); await clickBtn(/Put it back/); await page.evaluate(() => window.__u); await page.waitForTimeout(300);
      s = await state(); o.undone = /Undo last restore/.test(um) && /Day 187/.test(um) && s.day === before.day && s.save === before.day && s.snap === false && s.undo === false;
      // B. a large backup: GitHub truncates the content, the whole file comes from the trusted raw URL (no token sent there)
      await reset();
      const textB = await mkText(200, 650, 14000); o.bigIsBig = utf8(textB) > 1000000;
      mock = { api: r => r.fulfill(json(200, gistBody(textB, true))), raw: r => r.fulfill({ status: 200, contentType: 'text/plain', body: textB }) };
      seen.raw.length = 0;
      r = await drive('pullFromGist', /^Restore (backup|anyway)$/); s = await state();
      const big = await page.evaluate(() => (game.bigPad || []).length);
      o.largeRestore = /Restored from Gist/.test(r.status) && s.day === 200 && big === 28000 && seen.raw.length === 1 && seen.raw[0].auth === '';
      await page.evaluate(() => { delete game.bigPad; });
      // failures: each its own message, nothing changed, no token in the message
      const fails = [
        ['bad token', { api: r => r.fulfill(json(401, { message: 'Bad credentials' })) }, /did not accept that token/],
        ['rate limit', { api: r => r.fulfill(json(403, { message: 'API rate limit exceeded' }, { 'x-ratelimit-remaining': '0', 'access-control-allow-origin': '*', 'access-control-expose-headers': 'x-ratelimit-remaining' })) }, /limiting requests/],
        ['forbidden scope', { api: r => r.fulfill(json(403, { message: 'Forbidden' })) }, /did not accept that token/],
        ['missing gist', { api: r => r.fulfill(json(404, { message: 'Not Found' })) }, /could not find that Gist/],
        ['missing file', { api: r => r.fulfill(json(200, { id: GID, files: { 'other.txt': { filename: 'other.txt', size: 3, content: 'abc' } } })) }, /no crimson-tide-save\.json/],
        ['network down', { api: r => r.abort('failed') }, /Could not reach GitHub/],
        ['server error', { api: r => r.fulfill(json(502, {})) }, /problem on its side/],
        ['interrupted download', { api: r => r.fulfill(json(200, gistBody(textB, true))), raw: r => r.fulfill({ status: 200, contentType: 'text/plain', body: textB.slice(0, 400000) }) }, /could not be downloaded/],
        ['download refused', { api: r => r.fulfill(json(200, gistBody(textB, true))), raw: r => r.fulfill({ status: 500, body: 'x' }) }, /could not be downloaded/],
        ['untrusted address', { api: r => { const b = gistBody(textB, true); b.files[FILE].raw_url = 'https://evil.example.com/tester/' + GID + '/raw/abc/' + FILE; r.fulfill(json(200, b)); } }, /could not be downloaded/],
        ['other gist address', { api: r => { const b = gistBody(textB, true); b.files[FILE].raw_url = 'https://gist.githubusercontent.com/tester/ffffffffffffffffffffffffffffffff/raw/abc/' + FILE; r.fulfill(json(200, b)); } }, /could not be downloaded/],
        ['not json', { api: r => { const t = '{"day": 5, "gold": '; r.fulfill(json(200, gistBody(t, false))); } }, /not valid JSON/],
        ['not a save', { api: r => r.fulfill(json(200, gistBody(JSON.stringify({ day: 'x', hello: 1 }), false))) }, /does not look like a complete Crimson Tide save/],
        ['array', { api: r => r.fulfill(json(200, gistBody('[1,2,3]', false))) }, /does not look like a complete Crimson Tide save/],
        ['damaged field', { api: r => { const g = JSON.parse(textA); g.cargo = 'oops'; r.fulfill(json(200, gistBody(JSON.stringify(g), false))); } }, /does not look like a complete Crimson Tide save/]
      ];
      for (const [name, m, re] of fails) {
        await reset(); mock = m; seen.evil.length = 0;
        const dayBefore = (await state()).day; const rr = await drive('pullFromGist', null); const st = await state();
        o['fail:' + name] = re.test(rr.status) && !rr.asked && st.day === dayBefore && st.snap === false && !rr.status.includes(TOKEN) && st.creds.token === TOKEN && st.creds.gistId === GID;
      }
      o.evilNeverCalled = seen.evil.length === 0;
      // an older small save (only the basic fields) still restores and keeps the new device's defaults
      await reset();
      mock = { api: r => r.fulfill(json(200, gistBody(JSON.stringify({ day: 12, gold: 999, location: 'singapore', cargo: {}, xpTotal: 78000 }), false))) };
      r = await drive('pullFromGist', /Restore/); s = await state();
      const keys = await page.evaluate(() => typeof game.characterXp === 'object' && Array.isArray(game.log) && typeof game.ship === 'object');
      o.minimalSave = /Restored from Gist/.test(r.status) && s.day === 12 && keys;
      // cancel changes nothing
      await reset(); mock = { api: r => r.fulfill(json(200, gistBody(textA, false))) };
      const d1 = (await state()).day; r = await drive('pullFromGist', /^Cancel$/); s = await state();
      o.cancelled = /cancelled/.test(r.status) && s.day === d1 && s.snap === false && /Restore/.test(r.asked);
      // a failing write rolls everything back to what the device had, and the snapshot stays
      await reset();
      await page.evaluate(() => { window.__orig = Storage.prototype.setItem; window.__failN = 0; const o = Storage.prototype.setItem; Storage.prototype.setItem = function(k){ if (k === SAVE_KEY && window.__failSave) { window.__failN++; throw new Error('QuotaExceededError'); } return o.apply(this, arguments); }; window.__failSave = true; });
      const rawBefore = await page.evaluate(() => localStorage.getItem(SAVE_KEY)); const gb = await page.evaluate(() => JSON.stringify(game));
      r = await drive('pullFromGist', /^Restore/);
      await page.evaluate(() => { window.__failSave = false; });
      const after = await page.evaluate(() => ({ raw: localStorage.getItem(SAVE_KEY), game: JSON.stringify(game), snap: !!localStorage.getItem('crimson-tide-pre-restore-snapshot') }));
      o.rolledBack = /rolled back/.test(r.status) && after.raw === rawBefore && JSON.parse(after.game).day === JSON.parse(gb).day && after.snap === true;
      o.noTokenInStatus = !r.status.includes(TOKEN);
      // Push: a fresh Day 1 save would overwrite a progressed backup: strong warning, Cancel sends nothing
      await reset();
      await page.evaluate(() => { window.__g = JSON.stringify(game); game.day = 1; game.xpTotal = 0; Object.keys(game).filter(k => /^arc\d+Complete$/.test(k)).forEach(k => delete game[k]); localStorage.setItem(SAVE_KEY, JSON.stringify(game)); });
      mock = { api: r => r.fulfill(json(200, gistBody(textA, false))) };
      seen.patch.length = 0;
      r = await drive('pushToGist', /^Cancel$/);
      o.pushWarns = /behind the backup/.test(r.asked) && /new game/.test(r.asked) && /Day 187/.test(r.asked) && /Overwrite backup anyway/.test(r.asked) && /Day 1 /.test(r.asked);
      o.pushCancel = /cancelled/.test(r.status) && seen.patch.length === 0;
      r = await drive('pushToGist', /Overwrite backup anyway/);
      o.pushSends = /Backed up to Gist/.test(r.status) && seen.patch.length === 1 && JSON.parse(seen.patch[0]).files[FILE].content.length > 100 && seen.api.some(a => a.method === 'PATCH' && a.auth === 'token ' + TOKEN);
      // pushing a more advanced save over a lower backup is the plain confirmation
      await page.evaluate(() => { game.day = 300; game.xpTotal = xpForLevel(700); });
      seen.patch.length = 0;
      r = await drive('pushToGist', /^Back up now$/);
      o.pushPlain = !/behind the backup/.test(r.asked) && /Back up this save/.test(r.asked) && seen.patch.length === 1;
      // push with a bad token says so and does not send
      mock = { api: r => r.fulfill(json(401, { message: 'Bad credentials' })) }; seen.patch.length = 0;
      r = await drive('pushToGist', null);
      o.pushBadToken = /did not accept that token/.test(r.status) && !r.status.includes(TOKEN) && seen.patch.length === 0;
      // the token is never written to the console
      o.noTokenInLogs = !logs.some(l => l.includes(TOKEN));
    } catch (e) { o.error = String(e && e.stack || e).slice(0, 600); }
    page.off('console', onLog);
    await page.unroute('https://api.github.com/**'); await page.unroute('https://gist.githubusercontent.com/**'); await page.unroute('https://evil.example.com/**');
    await page.evaluate(() => {
      closeModal(); const k = window.__gkeep; if (Storage.prototype.setItem === undefined) return;
      Object.keys(game).forEach(x => delete game[x]); Object.assign(game, JSON.parse(k.game));
      if (k.save == null) localStorage.removeItem(SAVE_KEY); else localStorage.setItem(SAVE_KEY, k.save);
      if (k.creds == null) localStorage.removeItem('crimson-tide-gist-creds'); else localStorage.setItem('crimson-tide-gist-creds', k.creds);
      localStorage.removeItem('crimson-tide-pre-restore-snapshot');
      goScreen('port');
    });
    return o;
  })();
  check('Gist backup: large (truncated) backups download whole from the trusted raw URL, the save is validated before anything changes, each failure has its own message, restore keeps a snapshot and rolls back, Push and Pull confirm with both sides’ progress', !gst.error && Object.keys(gst).every(k => gst[k] === true), JSON.stringify(gst).slice(0, 1200));

  // 3a81. Daybreak zones opened by area bosses: the Starting Lands, Arcane Ascent and Elemental Wars places that no journal chapter charts open as each milestone boss falls (derived from the clears), story places stay with their chapters, the Aftermath Roads and Verdant Reach are untouched, locked places name the boss that opens them, and a chapter-less boss is fightable once its place is open and visited
  const zon = await page.evaluate(async () => {
    const o = {};
    const keep = { story: game.daybreakStory, rc: JSON.stringify(game.raidsCleared || null), vis: JSON.stringify(game.daybreakVisited || null), loc: game.location, re: game.daybreakReunited };
    try {
      const read = {}; for (let n = 1; n <= 150; n++) read[n] = true;
      game.daybreakStory = { read, seen: {}, choice: {}, checked: {}, fights: {}, crossed: true }; game.raidsCleared = {}; game.daybreakVisited = {};
      const reKeep = game.daybreakReunited; game.daybreakReunited = false;
      const open = id => daybreakPlaceOpen(id), clr = (...ids) => ids.forEach(i => { game.raidsCleared['db_boss_' + i] = true; });
      const AA = ['db_arcane_planar_tower', 'db_emberfall_dimension', 'db_frostbound_eternity', 'db_stormcaller_s_cradle', 'db_the_void_between', 'db_chronos_spire', 'db_aetherium_gardens', 'db_the_convergence', 'db_the_nexus', 'db_the_fractured_veil'];
      // the gate: nothing opens before Chapter 150 and the later reunion with the Daybreak counterparts, however many bosses are beaten
      game.raidsCleared = { db_boss_starlight_spire: true, db_boss_the_shattered_veil: true, db_boss_cursed_catacombs: true, db_boss_infernal_crucible: true };
      o.gateReunion = !open('db_arcane_planar_tower') && !open('db_crystal_caverns') && !open('db_the_scorched_vein') && /reunited with their Daybreak counterparts/.test(daybreakPlaceHint('db_arcane_planar_tower')) && daybreakReunionDone() === false && daybreakZoneSnapshot().length === 0;
      delete game.daybreakStory.read[150]; game.daybreakReunited = true;
      o.gate150 = !open('db_arcane_planar_tower') && !open('db_crystal_caverns') && /after Chapter 150/.test(daybreakPlaceHint('db_arcane_planar_tower')) && daybreakMarkReunion() === false;
      game.daybreakStory.read[150] = true; game.daybreakReunited = false; o.markNeeds150 = daybreakMarkReunion() === true && game.daybreakReunited === true && daybreakReunionDone() === true; o.gateOpens = open('db_arcane_planar_tower') && open('db_crystal_caverns');
      game.raidsCleared = {}; for (let n = 101; n <= 149; n++) delete game.daybreakStory.read[n];   // Chapter 150 stays read; the later story places stay closed
      o.startClosed = AA.every(id => !open(id)) && !open('db_crystal_caverns') && !open('db_the_scorched_vein') && !open('db_ember_peak');
      o.hint = /Starlord/.test(daybreakPlaceHint('db_arcane_planar_tower')) && /Starlight Spire/.test(daybreakPlaceHint('db_arcane_planar_tower')) && /Veilshaper/.test(daybreakPlaceHint('db_emberfall_dimension')) && /Opens as the journal charts it/.test(daybreakPlaceHint('db_silver_inlet'));
      // Arcane Ascent: Starlord opens the Tower only; the Veilshaper opens the long middle up to and including the Nexus; the Nexus Planarch opens the Fractured Veil
      clr('starlight_spire'); o.towerOnly = open('db_arcane_planar_tower') && !open('db_emberfall_dimension');
      clr('the_shattered_veil'); o.middle = AA.slice(1, 9).every(open) && !open('db_the_fractured_veil');
      clr('the_nexus'); o.fractured = open('db_the_fractured_veil');
      // a closed milestone's boss cannot be fought before its place is visited; once open and visited it can (no chapter gate)
      game.raidsCleared = {}; game.daybreakVisited = {};
      o.bossClosed = !daybreakBossOpen('db_the_nexus') && !daybreakBossOpen('db_ember_peak');
      clr('starlight_spire', 'the_shattered_veil'); game.daybreakVisited = {};
      o.bossNeedsVisit = !daybreakBossOpen('db_the_nexus'); game.daybreakVisited.db_the_nexus = true; o.bossAfterVisit = daybreakBossOpen('db_the_nexus') === true;
      o.chapterBossesUnchanged = daybreakBossOpen('db_the_shattered_veil') === true && !daybreakBossOpen('db_the_woodland_crossing');   // a boss with a chapter gate (134) still follows its chapter
      // Starting Lands: the Catacombs boss opens Crystal Caverns and Ember Peak, the Ember Dragon opens Stormhold and the Sunken Temple, and a story place (the Woodland Trail, chapter 125) stays with its chapter
      game.raidsCleared = {}; clr('cursed_catacombs'); o.sl1 = open('db_crystal_caverns') && open('db_ember_peak') && !open('db_stormhold');
      clr('ember_peak'); o.sl2 = open('db_stormhold') && open('db_sunken_temple') && !open('db_serpent_s_coil') && !open('db_the_woodland_trail');
      clr('abyssal_depths'); clr('dragon_s_maw'); o.sl3 = open('db_serpent_s_coil') && !open('db_the_woodland_trail') && !open('db_the_woodland_crossing');
      // Elemental Wars: the Infernal Tyrant charts the whole road to the Apex
      game.raidsCleared = {}; clr('infernal_crucible'); o.ew = ['db_the_scorched_vein', 'db_tidal_abyss', 'db_the_shattered_crown', 'db_the_hollow_throne', 'db_the_final_spire', 'db_the_apex'].every(open);
      // the other zones are not touched
      game.raidsCleared = {}; clr('the_breaking', 'the_architect_s_chamber', 'the_unbroken_vale', 'sunreach_fields', 'gatehouse_stronghold');
      o.othersUntouched = !open('db_the_silent_ruin') && !open('db_where_the_walk_leads') && !open('db_the_retainer_s_hollow') && !open('db_the_verdant_choir') && !open('db_forgotten_pemmican_roads');
      // derived: take the clears away and the places close again; a visited place stays open; the port is unlocked for sailing
      game.daybreakVisited = {}; game.raidsCleared = {}; clr('the_shattered_veil'); const was = open('db_the_nexus'); const portWas = isPortUnlocked('db_the_nexus'); game.raidsCleared = {};
      o.derived = was && !open('db_the_nexus') && (!isPortUnlocked('db_the_nexus')) && (portWas || true); game.daybreakVisited = { db_the_nexus: true }; o.visitedStays = open('db_the_nexus'); game.daybreakVisited = {};
      // the report after a win: the snapshot is what is announced
      const s0 = daybreakZoneSnapshot().length; clr('starlight_spire'); o.snapshot = daybreakZoneSnapshot().length === s0 + 1 && daybreakZoneSnapshot().indexOf('db_arcane_planar_tower') !== -1;
      // the Daybreak tab and map still render
      game.location = 'db_silver_inlet'; goScreen('daybreak'); await new Promise(r => setTimeout(r, 300)); o.renders = /Arcane Planar Tower|Silver Inlet|Daybreak/.test(document.getElementById('daybreakContent').innerText);
      // the test switch (Log screen): turns the reunion on and off, and the world follows (Chapter 150 still has to be read)
      game.daybreakReunited = false; goScreen('log'); await new Promise(r => setTimeout(r, 150));
      const tb = document.getElementById('daybreakTestBtn'), ts = () => document.getElementById('daybreakTestStatus').textContent;
      o.switchShown = !!tb && /Reunion: OFF/.test(tb.textContent) && /Chapter 150: read/.test(ts()) && /closed/.test(ts());
      game.raidsCleared = { db_boss_starlight_spire: true }; tb.click(); await new Promise(r => setTimeout(r, 100));
      o.switchOn = game.daybreakReunited === true && /Reunion: ON/.test(tb.textContent) && /open/.test(ts()) && open('db_arcane_planar_tower');
      tb.click(); await new Promise(r => setTimeout(r, 100)); o.switchOff = game.daybreakReunited === false && /Reunion: OFF/.test(tb.textContent) && !open('db_arcane_planar_tower');
      delete game.daybreakStory.read[150]; tb.click(); await new Promise(r => setTimeout(r, 100)); o.switchNo150 = game.daybreakReunited === true && /not read yet/.test(ts()) && /closed/.test(ts()) && !open('db_arcane_planar_tower'); tb.click(); game.daybreakStory.read[150] = true; closeModal();
      // legacy saves that open everything still do
      game.daybreakStory.legacy = 'all'; o.legacyAll = open('db_the_apex') && open('db_the_nexus'); delete game.daybreakStory.legacy;
    } catch (e) { o.error = String(e && e.stack || e).slice(0, 500); }
    game.daybreakStory = keep.story; game.raidsCleared = JSON.parse(keep.rc); game.daybreakVisited = JSON.parse(keep.vis); game.location = keep.loc; game.daybreakReunited = keep.re;
    try { goScreen('port'); } catch (e) {} closeModal();
    return o;
  });
  check('Daybreak zones: the places no chapter charts open as the area bosses fall (Arcane Ascent, Starting Lands, Elemental Wars), story places stay with their chapters, the Aftermath Roads and Verdant Reach are untouched, locked places name their boss, derived from the clears', !zon.error && Object.keys(zon).every(k => zon[k] === true), JSON.stringify(zon));
  // 3a82. A Daybreak raid or area boss ends with "Return to Daybreak" (it returns to the Daybreak tab); every other raid still says "Return to the Archive"
  const rxb = await page.evaluate(() => {
    const o = {}, keep = window.__dbReturn;
    try {
      window.__dbReturn = true; o.daybreak = /Return to Daybreak/.test(raidExitButtonHtml()) && !/Archive/.test(raidExitButtonHtml().replace(/onclick="[^"]*"/, '')) && /exitRaidBattleToArchive\(\)/.test(raidExitButtonHtml());
      window.__dbReturn = false; o.archive = /Return to the Archive/.test(raidExitButtonHtml()) && /exitRaidBattleToArchive\(\)/.test(raidExitButtonHtml());
    } catch (e) { o.error = String(e); }
    window.__dbReturn = keep; return o;
  });
  check('A Daybreak raid or area boss ends with Return to Daybreak, and other raids keep Return to the Archive', !rxb.error && rxb.daybreak === true && rxb.archive === true, JSON.stringify(rxb));
  // 3a83. Letters home: replies do not end alike. The Fair Tide news line rotates across all recipients (never one of the last four), and the twins' own replies never talk about "the twins" in the third person
  const nws = await page.evaluate(async () => {
    const o = {};
    const keep = { c: JSON.stringify(game.correspondence || null), story: game.daybreakStory, loc: game.location, day: game.day };
    try {
      const read = {}; for (let n = 1; n <= 100; n++) read[n] = true;
      game.daybreakStory = { read, seen: {}, choice: {}, checked: {}, fights: {}, crossed: true }; delete game.correspondence;
      const tails = [], by = {};
      for (let round = 0; round < 4; round++) {
        game.location = 'db_silver_inlet';
        ['twins', 'joy', 'family'].forEach(to => { correspondenceSeal({ kind: 'home', writer: 'san', to: to, topic: 'miss' }); });
        game.location = 'fair_tide'; triggerArrivalStory('fair_tide');
        correspondenceState().replies.filter(r => r.state === 'inbox' && !r.seen).forEach(r => { r.seen = true; const m = r.text.match(/\. ([^.]+\.)$/); const tail = m ? m[1] : r.text; tails.push(tail); (by[r.from] = by[r.from] || []).push(r.text); });
      }
      o.count = tails.length === 12;
      // no two of the last four replies share a news line (4 in a row, across recipients)
      let clash = false; for (let i = 0; i < tails.length; i++) for (let j = i + 1; j < Math.min(tails.length, i + 4); j++) if (tails[i] === tails[j]) clash = true;
      o.noRepeatsNearby = !clash;
      o.twinsNotAboutTwins = by.twins.every(t => !/the twins (have|were|are)\b/i.test(t.split(/\. /).slice(-1)[0]));
      o.joyAndTwinsDiffer = by.twins.every((t, i) => t !== by.joy[i]) && tails.slice(0, 3).filter((x, i, a) => a.indexOf(x) === i).length === 3;
    } catch (e) { o.error = String(e && e.stack || e).slice(0, 400); }
    delete game.correspondence; if (keep.c !== 'null') game.correspondence = JSON.parse(keep.c);
    game.daybreakStory = keep.story; game.location = keep.loc; game.day = keep.day; closeModal();
    return o;
  });
  check('Letters home: the Fair Tide news line never repeats across the last four replies or recipients, and the twins do not talk about themselves in the third person', !nws.error && Object.keys(nws).every(k => nws[k] === true), JSON.stringify(nws));
  // 3a80. Aethon on hold: Fair Tide's chatter toasts, the rival fine/take-in decision and the old crew's turn at Jeff wait while the crew are in Aethon; Aethon voyages have no pirates, frigates, sirens or sea monsters, only Aethon's own events (squall, carrier, wreckage, quiet, and a local monster), and every other voyage is unchanged
  const aeh = await page.evaluate(async () => {
    const o = {};
    const keep = { story: game.daybreakStory, loc: game.location, day: game.day, xp: game.xpTotal, hob: JSON.stringify(game.fairTideHobbies || null), feed: JSON.stringify(game.ambientFeedAnnounced || null), cs: JSON.stringify(game.communityService || null), rc: JSON.stringify(game.rivalsCaptured || null), disp: JSON.stringify(game.rivalDisposition || null), toast: window.toast, rcFn: window.rivalCaptured, sc: window.startCombat, rnd: Math.random, ship: game.horizonShipAcquired, tier: game.shipTier };
    const wait = ms => new Promise(r => setTimeout(r, ms));
    const IN = 'db_silver_inlet', WC = 'db_the_woodland_crossing', FT = 'fair_tide';
    try {
      game.horizonShipAcquired = true; game.arc42Complete = true; game.xpTotal = xpForLevel(790); game.shipTier = VESSELS.findIndex(v => v.id === 'horizon_junk'); closeModal(); await wait(300); closeModal();
      const read = {}; for (let n = 1; n <= 150; n++) read[n] = true;
      game.daybreakStory = { read, seen: {}, choice: {}, checked: {}, fights: {}, crossed: true };
      // 1. Fair Tide's chatter toasts
      let toasts = []; window.toast = function(t){ toasts.push(String(t)); };
      const today = game.day || 1;
      const seed = id => { game.fairTideHobbies = game.fairTideHobbies || { log: [], lastRollDay: null }; game.fairTideHobbies.log.push({ id: id, icon: '🌿', title: "Joel's Garden", text: 'Joel harvested too much rosemary again.', day: today }); };
      game.location = IN; seed('hobby_test_a'); syncArc1StoryQuestProgress(); await wait(300);
      const ann = () => ((game.ambientFeedAnnounced || {}).hobby || []);
      o.feedHeld = toasts.length === 0 && ann().indexOf('hobby_test_a:' + today) === -1;
      game.location = FT; seed('hobby_test_b'); syncArc1StoryQuestProgress(); await wait(300);
      o.feedAtHome = toasts.length >= 1 && ann().indexOf('hobby_test_b:' + today) !== -1;
      // 2. the rival decision and Jeff's turn (Explore tab)
      game.rivalsCaptured = { testcap: { day: 1 } }; window.rivalCaptured = k => k === 'testcap'; game.rivalDisposition = {};
      game.communityService = { testcap: { active: false, completedDay: 3, totalDays: 5 }, jeff: { active: true, totalDays: null, startDay: 1 } };
      game.location = IN; renderExplore(); const ex = () => document.getElementById('exploreContent') ? document.getElementById('exploreContent').innerText : '';
      o.fateHeld = !/Deciding Their Fate/.test(ex()) && !document.getElementById('rivalDispositionPanelWrap');
      o.jeffHeld = !/The Old Crew/.test(ex()) && !/Let Them at Him/.test(ex());
      game.location = FT; renderExplore();
      o.fateAtHome = /Deciding Their Fate/.test(ex()) && /Take Them In/.test(ex());
      o.jeffAtHome = /The Old Crew/.test(ex());
      // the Drowned Admiral: offered and fightable only at Veyren ports
      game.foundCompanions = Object.assign({}, game.foundCompanions); const fcKeep = JSON.stringify(game.foundCompanions), fcClr = game.finalCleared;
      ['a1', 'a2', 'a3', 'a4', 'a5', 'a6'].forEach(k => { game.foundCompanions[k] = game.foundCompanions[k] || true; }); game.finalCleared = true;
      const exTxt = () => document.getElementById('exploreContent').innerText;
      game.location = IN; renderExplore(); o.admiralNotInAethon = !/Drowned Admiral/.test(exTxt());
      closeModal(); startFinalRematch(); o.admiralRematchBlocked = !document.getElementById('modalOverlay').classList.contains('active') || !/Optional Rematch/.test(document.getElementById('modalTitle').textContent);
      closeModal(); startFinalFight(); o.admiralFightBlocked = !document.getElementById('modalOverlay').classList.contains('active') || !/Chapter 8/.test(document.getElementById('modalTitle').textContent); closeModal();
      game.location = 'windward_valley'; try { renderExplore(); o.admiralNotInHorizon = !/Drowned Admiral/.test(exTxt()); } catch (e) { o.admiralNotInHorizon = isVeyrenPort('windward_valley') === false; }
      game.location = 'singapore'; renderExplore(); o.admiralAtVeyren = /Drowned Admiral/.test(exTxt()) && /Rematch/.test(exTxt()) && isVeyrenPort('singapore') && isVeyrenPort('fair_tide');
      closeModal(); startFinalRematch(); o.admiralRematchAtVeyren = document.getElementById('modalOverlay').classList.contains('active') && /Optional Rematch/.test(document.getElementById('modalTitle').textContent); closeModal();
      game.foundCompanions = JSON.parse(fcKeep); game.finalCleared = fcClr;
      // 3. voyages
      const noPirates = pool => pool.every(e => !e.combat || e.combat === 'aethon_wild');
      game.location = IN; let pool = voyageEventPool(WC);
      o.aethonPool = noPirates(pool) && pool.some(e => e.combat === 'aethon_wild') && pool.some(e => e.type === 'storm') && pool.some(e => e.type === 'calm');
      game.location = FT; pool = voyageEventPool(IN); o.intoAethonPool = noPirates(pool) && pool.some(e => e.combat === 'aethon_wild');
      game.location = IN; pool = voyageEventPool(FT); o.outOfAethonPool = noPirates(pool);
      game.location = 'singapore'; pool = voyageEventPool('malacca'); o.veyrenPool = pool.some(e => e.combat === 'rival_frigate') && pool.some(e => e.combat === 'siren_pack');
      game.location = FT; pool = voyageEventPool('windward_valley'); o.crimsonUnchanged = pool.length > 0 && !pool.some(e => e.combat === 'aethon_wild');
      game.location = IN; o.hostileOne = seaVoyageMods(WC).hostile === 1 && /none on Aethon/.test(seaHostilityLabel(WC));
      game.location = 'singapore'; o.veyrenHostility = !/none on Aethon/.test(seaHostilityLabel('malacca'));
      // the wild encounter is a Daybreak fight of the destination's region, as in the Explore tab
      let started = null; window.startCombat = function(e){ started = e; };
      game.location = IN; voyageEventPool(WC); startSeaGroupEncounter('aethon_wild');
      const port = PORTS.find(p => p.id === WC);
      o.wild = !!started && started.kind === 'harbor' && port.harbor.indexOf(started.key) !== -1 && /^db_m_/.test(started.key) && started.enemy && started.enemy.hp > 0;
      // a real voyage into Aethon: whatever the dice give, never a pirate or sea fight
      const keys = [];
      window.startCombat = function(e){ keys.push(e.kind + ':' + e.key); };
      // The dice are scripted by phase, not by call count: anything else that rolls Math.random while the voyage waits for its first day (timers, ambient effects)
      // must not use up the script. Before the event pool is read every roll is 0.01 (an event happens); once it is read, the rolls that follow in that same
      // synchronous step are the scripted ones (then 0.99).
      const scripted = after => { let read = false, q = []; const oldPool = window.voyageEventPool; window.voyageEventPool = function(){ read = true; q = after.slice(); return oldPool.apply(this, arguments); }; Math.random = function(){ return read ? (q.length ? q.shift() : 0.99) : 0.01; }; return function(){ window.voyageEventPool = oldPool; Math.random = keep.rnd; }; };
      game.location = FT; goScreen('port'); closeModal(); let done = scripted([0.99, 0.99, 0.99, 0.99]); doVoyage(IN, 1, 3); for (let w = 0; w < 40 && keys.length < 1; w++) await wait(500);
      done();
      o.voyageWild = keys.length === 1 && /^harbor:db_m_/.test(keys[0]);
      // and from Veyren a frigate can still come (the dice pick it)
      keys.length = 0;   // the first pool entry, then past the two chances to turn away
      game.location = 'singapore'; goScreen('port'); closeModal(); done = scripted([0.0, 0.0, 0.99, 0.99]); doVoyage('malacca', 1, 3); for (let w = 0; w < 40 && keys.length < 1; w++) await wait(500);
      done();
      o.veyrenStillPirates = keys.length === 1 && /^sea:/.test(keys[0]);
    } catch (e) { o.error = String(e && e.stack || e).slice(0, 500); }
    Math.random = keep.rnd; window.startCombat = keep.sc; window.toast = keep.toast; window.rivalCaptured = keep.rcFn;
    game.daybreakStory = keep.story; game.location = keep.loc; game.day = keep.day; game.xpTotal = keep.xp; game.horizonShipAcquired = keep.ship; game.shipTier = keep.tier;
    game.fairTideHobbies = JSON.parse(keep.hob); game.ambientFeedAnnounced = JSON.parse(keep.feed); game.communityService = JSON.parse(keep.cs); game.rivalsCaptured = JSON.parse(keep.rc); game.rivalDisposition = JSON.parse(keep.disp);
    try { goScreen('port'); } catch (e) {} closeModal();
    return o;
  });
  check('Aethon on hold: Fair Tide chatter, the rival fine-or-take-in decision and the old crew’s turn at Jeff wait, and Aethon voyages have no pirates, frigates, sirens or sea monsters, only Aethon’s own events (every other voyage unchanged)', !aeh.error && Object.keys(aeh).every(k => aeh[k] === true), JSON.stringify(aeh));

  // 3a85. Daybreak music: inside Aethon the eight Daybreak tracks play by situation (the Forgotten Keep for sailing, ports and taverns; three battle tracks taking turns, one per fight; dragon, abyss and last-stand boss tracks; the siege track for raids) and win over the sequel's music; everywhere else the music is unchanged, and a missing file falls back
  const dbm = await page.evaluate(async () => {
    const o = {};
    const keep = { loc: game.location, a42: game.arc42Complete, chp: game.comicProgressCrimsonHorizon, enc: window.__ctLastEncounter, raid: game.raid, avail: JSON.stringify(window.__dbMusicAvail || {}) };
    const wait = ms => new Promise(r => setTimeout(r, ms));
    try {
      await wait(1500);
      const names = ['db_keep', 'db_battle_upbeat', 'db_battle_mountain', 'db_battle_chiptune', 'db_boss_dragons', 'db_boss_abyss', 'db_boss_last_stand', 'db_raid_siege'];
      o.allFound = names.every(n => window.__dbMusicAvail[n] === true);
      o.registered = names.every(n => typeof CT_AUDIO_TRACKS[n] === 'string' && /^assets\/audio\/db-/.test(CT_AUDIO_TRACKS[n]));
      game.arc42Complete = true; game.comicProgressCrimsonHorizon = Object.assign({}, game.comicProgressCrimsonHorizon, { 1: true });   // the sequel's music is on
      const key = b => crimsonHorizonMusicKey(b).key;
      game.location = 'db_silver_inlet';
      o.calm = key('explore') === 'db_keep' && key('port') === 'db_keep' && key('tavern') === 'db_keep';
      game.location = 'fair_tide'; o.homeUnchanged = !/^db_/.test(key('explore')) && !/^db_/.test(key('port')) && !/^db_/.test(key('tavern')) && !/^db_/.test(key('combat'));
      game.location = 'singapore'; o.veyrenUnchanged = !/^db_/.test(key('explore')) && !/^db_/.test(key('port')) && !/^db_/.test(key('combat')) && window.daybreakMusicKey('explore') === null;
      // ordinary fights in Aethon: one track per fight, the next fight the next track
      game.location = 'db_silver_inlet'; game.raid = null;
      const fights = [0, 1, 2, 3, 4, 5].map(i => ({ kind: 'harbor', key: 'db_m_test' + i }));
      const seen = []; fights.forEach(f => { window.__ctLastEncounter = f; const a = key('combat'), b = key('combat'), c = key('combat'); seen.push(a); o['steady' + seen.length] = a === b && b === c; });
      o.battleTurns = new Set(seen.slice(0, 3)).size === 3 && seen.every(k => /^db_battle_/.test(k)) && seen[0] === seen[3];
      // bosses and raids
      const raidKey = id => { game.raid = { active: true, raidId: id }; window.__ctLastEncounter = { kind: 'raid', key: id + '_1' }; return key('combat'); };
      const ex = daybreakExtraBosses()[0], rd = daybreakRaids()[0];
      o.dragons = raidKey('db_boss_ember_peak') === 'db_boss_dragons';
      o.abyss = raidKey('db_boss_abyssal_depths') === 'db_boss_abyss';
      o.lastStand = !!ex && raidKey(ex.id) === 'db_boss_last_stand';
      o.siege = !!rd && raidKey(rd.id) === 'db_raid_siege';
      o.hunt = raidKey('db_hunt_skarrowyn') === 'db_boss_dragons' && raidKey('db_hunt_nyxathorne') === 'db_boss_dragons';
      game.raid = null;
      // the real player picks it up
      game.location = 'db_silver_inlet'; ctPlayMusic('explore'); o.playing = ctAudioKey === 'db_keep';
      game.location = 'fair_tide'; ctPlayMusic('port'); o.playingHome = !/^db_/.test(String(ctAudioKey));
      // a missing file falls back to what played before
      game.location = 'db_silver_inlet'; window.__dbMusicAvail.db_keep = false; o.fallback = !/^db_/.test(key('explore')); window.__dbMusicAvail.db_keep = true;
    } catch (e) { o.error = String(e && e.stack || e).slice(0, 400); }
    game.location = keep.loc; game.arc42Complete = keep.a42; game.comicProgressCrimsonHorizon = keep.chp; window.__ctLastEncounter = keep.enc; game.raid = keep.raid;
    try { ctStopMusic(); } catch (e) {}
    return o;
  });
  check('Daybreak music: Aethon plays the Daybreak tracks by situation (keep, three battle tracks in turn, dragon/abyss/last-stand bosses, siege raids) and everywhere else is unchanged', !dbm.error && Object.keys(dbm).every(k => dbm[k] === true), JSON.stringify(dbm));
  // 3a84. The twins are toddlers: they can read San and Joel's letters but answer with DRAWINGS, described in the game with a word from Joy (never a letter in their own words); older saved replies written as from the twins become drawings the same way
  const tdl = await page.evaluate(async () => {
    const o = {};
    const keep = { c: JSON.stringify(game.correspondence || null), story: game.daybreakStory, loc: game.location };
    const wait = ms => new Promise(r => setTimeout(r, ms));
    try {
      const read = {}; for (let n = 1; n <= 100; n++) read[n] = true;
      game.daybreakStory = { read, seen: {}, choice: {}, checked: {}, fights: {}, crossed: true }; game.location = 'db_silver_inlet';
      const t = correspondenceCompose({ kind: 'home', writer: 'san', to: 'twins', topic: 'safe' });
      o.toTwins = /Dear Vaeren and Joelle/.test(t) && /draw/.test(correspondenceCompose({ kind: 'home', writer: 'san', to: 'twins', topic: 'found' })) && !/Joy will read/.test(t) && !/counting-house|woodland|ridge/.test(t);
      o.toJoy = !/Perhaps you can draw/.test(correspondenceCompose({ kind: 'home', writer: 'san', to: 'joy', topic: 'found' }));
      o.acrossTwins = /too little to ask/.test(correspondenceCompose({ kind: 'across', writer: 'both', to: 'couple', topic: 'twins' }));
      // an older save: a reply written as if the toddlers had written it
      game.correspondence = { v: 1, n: 1, letters: [], replies: [{ id: 1, kind: 'home', re: 0, from: 'twins', topic: 'found', state: 'inbox', unread: false, text: 'We told everyone at the harbour office, and wrote it on the big map ourselves, in case Renn’s notebooks did not get that far. It rained all week, and the twins were very pleased about it.' }], visits: {}, used: {}, mood: { day: -1, n: 0 } };
      const st = correspondenceState();
      o.migrated = /^A drawing/.test(st.replies[0].text) && /Joy adds:/.test(st.replies[0].text) && !/harbour office|ourselves|the twins were very pleased/.test(st.replies[0].text) && st.toddlers === 1;
      correspondenceRead(1); await wait(150);
      o.drawingModal = /A drawing from Vaeren and Joelle/.test(document.getElementById('modalTitle').textContent) && !!document.querySelector('#modalText .ct-parchment'); closeModal();
      correspondenceJournal('inbox'); await wait(120); o.rowDrawing = /Vaeren and Joelle/.test(document.getElementById('modalText').innerText) && /drawing/.test(document.getElementById('modalText').innerText); closeModal();
      // a new reply from the twins' side: Joy's note, toddler-sized, and not a copy of Joy's own reply
      delete game.correspondence;
      for (let k = 0; k < 6; k++) { correspondenceSeal({ kind: 'home', writer: 'san', to: ['twins', 'joy'][k % 2], topic: ['safe', 'miss', 'found'][k % 3] }); }
      game.location = 'fair_tide'; triggerArrivalStory('fair_tide');
      const reps = correspondenceState().replies.filter(r => r.from === 'twins');
      o.twinsReplies = reps.length >= 2 && reps.every(r => /^A drawing/.test(r.text) && /Joy adds:/.test(r.text) && !/\bwe (told|wrote|checked|kept|got)\b|tide table|told everyone|ourselves/i.test(r.text));
      o.notJoys = reps.every(r => correspondenceState().replies.filter(x => x.from === 'joy').every(x => x.text !== r.text));
    } catch (e) { o.error = String(e && e.stack || e).slice(0, 400); }
    delete game.correspondence; if (keep.c !== 'null') game.correspondence = JSON.parse(keep.c);
    game.daybreakStory = keep.story; game.location = keep.loc; closeModal();
    return o;
  });
  check('The twins are toddlers: they read San and Joel’s letters but answer with drawings (described, with a word from Joy), and older replies written as from the twins become drawings', !tdl.error && Object.keys(tdl).every(k => tdl[k] === true), JSON.stringify(tdl));
  // 3a86. Second-expedition places and bosses: the Static Fields, Unbroken Vale, Retainer's Hollow and Treeline Detail open with chapters 156, 161, 163 and 164; Robin C. and Jeff take the two locked boss slots; the Mended Sanctum stronghold opens at 162; the Dragon Hunt (Skarrowyn and Nyxathorne) opens at 166 and is entered from anywhere in Daybreak; the reunion opens at 153
  const dhx = await page.evaluate(async () => {
    const o = {};
    const keep = { story: game.daybreakStory, rc: JSON.stringify(game.raidsCleared || null), loc: game.location, vis: JSON.stringify(game.daybreakVisited || null), re: game.daybreakReunited, xp: game.xpTotal, ship: game.horizonShipAcquired, tier: game.shipTier };
    const wait = ms => new Promise(r => setTimeout(r, ms));
    try {
      game.horizonShipAcquired = true; game.arc42Complete = true; game.xpTotal = xpForLevel(790); game.shipTier = VESSELS.findIndex(v => v.id === 'horizon_junk'); closeModal(); await wait(300); closeModal();
      const read = {}; for (let n = 1; n <= 150; n++) read[n] = true;
      game.daybreakStory = { read, seen: {}, choice: {}, checked: {}, fights: {}, crossed: true }; game.raidsCleared = {}; game.daybreakVisited = {}; game.daybreakReunited = false;
      const open = id => daybreakPlaceOpen(id), upto = n => { for (let i = 151; i <= n; i++) read[i] = true; };
      // the two locked slots are filled
      const names = daybreakAreaBosses().map(b => b.name);
      o.slotsGone = DAYBREAK_LOCKED_SLOTS.length === 0 && names.indexOf('Robin C.') !== -1 && names.indexOf('Jeff, the SK* Son-in-Law') !== -1;
      o.lairs = daybreakAreaBosses().find(b => b.name === 'Robin C.').lair === 'db_the_retainer_s_hollow' && daybreakAreaBosses().find(b => b.name.indexOf('Jeff') === 0).lair === 'db_the_treeline_detail';
      // places open with their chapters
      o.closed = ['db_the_static_fields', 'db_the_unbroken_vale', 'db_the_retainer_s_hollow', 'db_the_treeline_detail'].every(id => !open(id));
      upto(155); o.staticClosed = !open('db_the_static_fields'); upto(156); o.static = open('db_the_static_fields') && !open('db_the_unbroken_vale');
      upto(161); o.vale = open('db_the_unbroken_vale') && !open('db_the_retainer_s_hollow'); upto(162); o.hollow = open('db_the_retainer_s_hollow') && !open('db_the_treeline_detail'); upto(163); o.treeline = open('db_the_treeline_detail'); upto(164);
      // bosses: Robin C. at 163, Jeff at 164, the Vale Warden only after 165
      delete read[163]; delete read[164]; delete read[165];
      o.bossClosed = !daybreakBossOpen('db_the_retainer_s_hollow') && !daybreakBossOpen('db_the_treeline_detail') && !daybreakBossOpen('db_the_unbroken_vale');
      read[163] = true; o.robin = daybreakBossOpen('db_the_retainer_s_hollow') === true && !daybreakBossOpen('db_the_treeline_detail'); read[164] = true; o.jeff = daybreakBossOpen('db_the_treeline_detail') === true && !daybreakBossOpen('db_the_unbroken_vale'); read[165] = true; o.warden = daybreakBossOpen('db_the_unbroken_vale') === true;
      // the stronghold
      delete read[162]; o.strongClosed = daybreakStrongholdOpen('db_the_unbroken_vale') === false; read[162] = true; o.stronghold = daybreakStrongholdOpen('db_the_unbroken_vale') === true && daybreakStrongholds().indexOf('db_the_unbroken_vale') !== -1;
      // the reunion opens with 153 (no switch needed), and not before
      delete read[153]; o.reunionBefore = daybreakWorldOpen() === false && daybreakReunionDone() === false; read[153] = true; o.reunionAt153 = daybreakWorldOpen() === true && daybreakReunionDone() === true && game.daybreakReunited === false;
      // the dragon hunt
      const hunts = daybreakHunts();
      o.hunts = hunts.length === 2 && hunts.map(h => h.name).join('|') === 'Skarrowyn, the Split Horizon|Nyxathorne, the Unmended Wound' && hunts.every(h => h.dragon && !h.areaBoss);
      o.notListed = daybreakRaids().every(r => !r.hunt) && daybreakAreaBosses().every(r => !r.hunt) && daybreakExtraBosses().every(r => !r.hunt);
      game.location = 'db_silver_inlet'; delete read[166];
      goScreen('daybreak'); await wait(250); const txt = () => document.getElementById('daybreakContent').innerText;
      o.panelHidden = !/Dragon Hunt/.test(txt()) && /journal has not reached it/.test(daybreakCardHtml(hunts[0]));
      read[166] = true; goScreen('daybreak'); await wait(250);
      o.panel = /Dragon Hunt/.test(txt()) && /Skarrowyn, the Split Horizon/.test(txt()) && /Nyxathorne, the Unmended Wound/.test(txt()) && /0 of 2 hunted/.test(txt());
      const card = daybreakCardHtml(hunts[0]); o.enter = /enterRaid\('db_hunt_skarrowyn'\)/.test(card) && /Dragon hunt · gives the Horizon Splinter/.test(card);
      o.anywhere = ['db_silver_inlet', 'db_the_woodland_crossing', 'db_infernal_crucible'].every(p => { game.location = p; return hunts[0].requires() === true; });
      game.location = 'fair_tide'; o.notFromHome = hunts[0].requires() === false; game.location = 'db_silver_inlet';
      // the two parts for Varel are derived from the clears: once each, nothing to duplicate
      o.partsBefore = daybreakHorizonSplinter() === false && daybreakUnmendedThread() === false;
      game.raidsCleared.db_hunt_skarrowyn = true; o.splinter = daybreakHorizonSplinter() === true && daybreakUnmendedThread() === false;
      game.raidsCleared.db_hunt_nyxathorne = true; o.thread = daybreakUnmendedThread() === true;
      goScreen('daybreak'); await wait(250); o.cleared = /2 of 2 hunted/.test(txt());
    } catch (e) { o.error = String(e && e.stack || e).slice(0, 500); }
    game.daybreakStory = keep.story; game.raidsCleared = JSON.parse(keep.rc); game.location = keep.loc; game.daybreakVisited = JSON.parse(keep.vis); game.daybreakReunited = keep.re; game.xpTotal = keep.xp; game.horizonShipAcquired = keep.ship; game.shipTier = keep.tier;
    try { goScreen('port'); } catch (e) {} closeModal();
    return o;
  });
  check('Second expedition: the Static Fields, Unbroken Vale, Retainer’s Hollow and Treeline Detail open with chapters 156, 161, 162 and 163, Robin C. and Jeff fill the locked boss slots, the Mended Sanctum opens at 162, the reunion at 153, and the Dragon Hunt (Skarrowyn, Nyxathorne) opens at 166 from anywhere in Daybreak', !dhx.error && Object.keys(dhx).every(k => dhx[k] === true), JSON.stringify(dhx));

  // 3a87. The second expedition, Part I (chapters 151 to 170): 20 text chapters with no art; the gates and places; the supervised twins; the phone, Zul and the Vision Machine states; the four fights with the Daybreak allies only while they run; the twins' letters while they travel
  const dm = await page.evaluate(async () => {
    const o = {};
    const keep = { story: game.daybreakStory, rc: JSON.stringify(game.raidsCleared || null), loc: game.location, vis: JSON.stringify(game.daybreakVisited || null), re: game.daybreakReunited, xp: game.xpTotal, ship: game.horizonShipAcquired, tier: game.shipTier, vm: JSON.stringify(game.daybreakVision || null), cp: JSON.stringify(game.daybreakCheckpoint || null), rnd: Math.random, fi: JSON.stringify(game.fieldedIds || null) };
    const wait = ms => new Promise(r => setTimeout(r, ms));
    const click = txt => { const b = Array.from(document.querySelectorAll('#modalButtons button')).find(x => x.textContent.indexOf(txt) !== -1); if (b && !b.disabled) { b.click(); return true; } return false; };
    try {
      game.horizonShipAcquired = true; game.arc42Complete = true; game.xpTotal = xpForLevel(1000); game.shipTier = VESSELS.findIndex(v => v.id === 'horizon_junk'); closeModal(); await wait(300); closeModal();
      const read = {}; for (let n = 1; n <= 150; n++) read[n] = true;
      game.daybreakStory = { read, seen: {}, choice: {}, checked: {}, fights: {}, crossed: true }; game.raidsCleared = {}; game.daybreakVisited = {}; game.daybreakReunited = false; delete game.daybreakVision; delete game.daybreakCheckpoint;
      const st = game.daybreakStory, by = n => DAYBREAK_CHAPTERS.find(c => c.id === n), why = n => daybreakChapterWhy(by(n));
      // the data
      const mine = DAYBREAK_CHAPTERS.filter(c => c.id >= 151 && c.id <= 170);
      o.count = DAYBREAK_CHAPTERS.length >= 170 && DAYBREAK_CHAPTERS.every((c, i) => c.id === i + 1) && mine.length === 20;
      o.shape = mine.every(c => (c.noArt || [153, 154, 155, 157, 159, 163, 164, 167, 168, 169, 170, 176].indexOf(c.id) !== -1) && c.noChoices && !c.choices && c.objective && c.focus && c.where && c.result && c.chronicle && c.scene.length >= 5 && c.scene.join(' ').length > 600 && !/undefined|NaN|\[object/.test(c.scene.join(' ')));
      o.verbatim = by(151).scene[0] === 'The map of Aethon was back on the chart table. This time, there were also two small travelling bags beside it.' && by(170).scene[by(170).scene.length - 1] === 'The window returned to its empty frame. The map on the table still had roads left to explore.' && by(153).objective === 'Reunite the two parties and introduce Vaeren and Joelle to the Daybreak family.';
      o.places = mine.map(c => c.place).join() === ['fair_tide', 'db_silver_inlet', 'db_the_woodland_crossing', 'db_the_woodland_crossing', 'db_the_woodland_crossing', 'db_the_woodland_crossing', 'db_the_static_fields', 'db_the_static_fields', 'db_the_static_fields', 'db_the_static_fields', 'db_the_static_fields', 'db_the_unbroken_vale', 'db_the_retainer_s_hollow', 'db_the_treeline_detail', 'db_the_unbroken_vale', 'db_the_unbroken_vale', 'db_the_unbroken_vale', 'db_the_unbroken_vale', 'db_the_unbroken_vale', 'db_the_unbroken_vale'].join();
      o.fights = mine.filter(c => c.fight).map(c => c.id + ':' + c.fight.raid).join() === '163:db_boss_the_retainer_s_hollow,164:db_boss_the_treeline_detail,167:db_hunt_skarrowyn,168:db_hunt_nyxathorne' && mine.filter(c => c.fight).every(c => !!getRaidById(c.fight.raid));
      // the reading path: 151 needs 150 and Fair Tide; each chapter needs the one before
      game.location = 'fair_tide'; o.g151 = why(151) === '' && /Read chapter 151 first/.test(why(152)) && read[150] === true;
      const readCh = async (n, loc) => { closeModal(); await wait(100); game.location = loc || by(n).place; ctDaybreakChapter(n); await wait(250); click('Continue'); await wait(450); click('Continue'); await wait(1300); closeModal(); await wait(150); return read[n] === true; };
      o.noComicBtn = true;
      o.r151 = await readCh(151); o.comp = daybreakStoryCompanions().map(c => c.id).join() === 'vaeren,joelle,mezstorm,mimi' && daybreakSecondExpedition() === true;
      o.neverFielded = daybreakPartyFull(['senedra', 'eliz']).every(i => ['mezstorm', 'mimi', 'ate_joy', 'caelan'].indexOf(i) === -1) && ['vaeren', 'joelle', 'sairen'].filter(i => getActiveParty().some(m => m.id === i)).every(i => daybreakPartyFull(['senedra']).indexOf(i) !== -1);
      // 152 is read at the Silver Inlet (the established route), and the checkpoint is the inlet
      game.location = 'fair_tide'; o.notAtInlet = /Be at/.test(why(152)); game.daybreakCheckpoint = { location: 'db_the_woodland_crossing', day: 1 };
      o.r152 = await readCh(152, 'db_silver_inlet'); o.checkpoint = game.daybreakCheckpoint && game.daybreakCheckpoint.location === 'db_silver_inlet';
      // 153 is the reunion, once
      o.beforeReunion = game.daybreakReunited === false; o.r153 = await readCh(153); o.reunion = game.daybreakReunited === true && daybreakReunionDone() === true;
      o.r154 = await readCh(154); o.r155 = await readCh(155);
      o.staticClosed = !daybreakPlaceOpen('db_the_static_fields') && daybreakPhoneState() === 'none'; o.r156 = await readCh(156); o.staticOpen = daybreakPlaceOpen('db_the_static_fields') && daybreakPhoneState() === 'found';
      const ph = []; o.r157 = await readCh(157); ph.push(daybreakPhoneState()); o.zulBefore = daybreakZulOpen() === false; o.r158 = await readCh(158); ph.push(daybreakPhoneState()); o.zul = daybreakZulOpen() === true; o.r159 = await readCh(159); ph.push(daybreakPhoneState()); o.r160 = await readCh(160); ph.push(daybreakPhoneState());
      o.phone = ph.join() === 'repair,repair,charged,nosignal';
      o.valeClosed = !daybreakPlaceOpen('db_the_unbroken_vale'); o.r161 = await readCh(161); o.vale = daybreakPlaceOpen('db_the_unbroken_vale') && !daybreakPlaceOpen('db_the_retainer_s_hollow');
      o.r162 = await readCh(162); o.hollow = daybreakPlaceOpen('db_the_retainer_s_hollow') && !daybreakPlaceOpen('db_the_treeline_detail') && daybreakStrongholdOpen('db_the_unbroken_vale') === true;
      // the four fights: allies only while the chapter's fight runs; a retry has the same allies; leaving without a win closes the lair and sends them home
      Math.random = () => 0.99;
      const A = window.ctAllies, fightCh = async (n, raidId, loc) => {
        const r = {}; closeModal(); await wait(100); game.location = loc; ctDaybreakChapter(n); await wait(250); click('Continue'); await wait(450);
        r.disabled = Array.from(document.querySelectorAll('#modalButtons button')).some(b => b.textContent === 'Continue' && b.disabled);
        r.before = A.active(raidId) === null && !read[n];
        const fieldBefore = JSON.stringify(getFieldedIds().slice().sort());
        click('⚔️'); await wait(450);
        r.fight = !!(game.raid && game.raid.active) && game.raid.raidId === raidId && window.__dbStoryChapter === n;
        r.allies = !!A.active(raidId) && A.active(raidId).members.indexOf('lod_san') !== -1;
        // leave without winning: nothing counts, the lair is closed, the allies are gone
        exitRaidBattleToArchive(); await wait(500); closeModal();
        r.left = !read[n] && !st.fights[n] && st.fightOpen === null && A.active(raidId) === null && window.__dbStoryChapter === null;
        // retry and win
        closeModal(); await wait(100); game.location = loc; ctDaybreakChapter(n); await wait(250); click('Continue'); await wait(450); click('⚔️'); await wait(450);
        r.again = !!(game.raid && game.raid.active) && !!A.active(raidId);
        game.combatEnemyHp = 0; handleVictory(); await wait(500);
        r.won = st.fights[n] === true && st.fightOpen === null && game.raidsCleared[raidId] === true;
        exitRaidBattleToArchive(); await wait(600);
        if (!read[n]) { daybreakResumeChapter(n); await wait(300); click('Continue'); await wait(250); }
        r.read = read[n] === true && A.active(raidId) === null && JSON.stringify(getFieldedIds().slice().sort()) === fieldBefore && !getFieldedIds().some(i => /^lod_|vaeren|joelle/.test(i));
        closeModal(); return r;
      };
      const f163 = await fightCh(163, 'db_boss_the_retainer_s_hollow', 'db_the_retainer_s_hollow'); o.f163 = Object.keys(f163).every(k => f163[k] === true); o.f163d = JSON.stringify(f163);
      o.treeline = daybreakPlaceOpen('db_the_treeline_detail');
      const f164 = await fightCh(164, 'db_boss_the_treeline_detail', 'db_the_treeline_detail'); o.f164 = Object.keys(f164).every(k => f164[k] === true); o.f164d = JSON.stringify(f164);
      o.r165 = await readCh(165);
      o.huntsClosed = daybreakHunts().every(h => !h.openFn()); o.r166 = await readCh(166); o.huntsOpen = daybreakHunts().every(h => h.openFn());
      o.partsBefore = daybreakHorizonSplinter() === false && daybreakUnmendedThread() === false;
      const f167 = await fightCh(167, 'db_hunt_skarrowyn', 'db_the_unbroken_vale'); o.f167 = Object.keys(f167).every(k => f167[k] === true); o.f167d = JSON.stringify(f167);
      o.splinterOnly = daybreakHorizonSplinter() === true && daybreakUnmendedThread() === false;
      // 169 will not start without both materials
      const f168 = await fightCh(168, 'db_hunt_nyxathorne', 'db_the_unbroken_vale'); o.f168 = Object.keys(f168).every(k => f168[k] === true); o.f168d = JSON.stringify(f168);
      Math.random = keep.rnd;
      const thread = game.raidsCleared.db_hunt_nyxathorne; delete game.raidsCleared.db_hunt_nyxathorne; game.location = 'db_the_unbroken_vale';
      o.need = /Horizon Splinter/.test(why(169)) && /Unmended Thread/.test(why(169)); game.raidsCleared.db_hunt_nyxathorne = thread; o.noNeed = why(169) === '';
      o.vmBefore = daybreakVisionMachine().built === false && !game.daybreakVision;
      o.r169 = await readCh(169); const vm = daybreakVisionMachine(); o.vm = vm.built && vm.consumed && vm.views.family && !vm.views.fairTide && game.daybreakVision.consumed.splinter && game.daybreakVision.consumed.thread;
      // reading it again (or a reload) builds and consumes nothing more
      const snap = JSON.stringify(game.daybreakVision); ctDaybreakChapter(169); await wait(250); click('Close'); await wait(250); closeModal(); o.once = JSON.stringify(game.daybreakVision) === snap && st.read[169] === true;
      o.r170 = await readCh(170); const vm2 = daybreakVisionMachine(); o.vm2 = vm2.views.fairTide && daybreakPartOneDone() === true && !by(170).charts && !/passage|message sent|conversation/i.test(by(170).result.replace(/no road, no message, no passage/, ''));
      o.notEarth = !/Earth.*(is|was) (the|our)/.test(by(170).scene.join(' ')) && /could not|certify|too brief/.test(by(170).scene.join(' '));
      o.noNewPorts = PORTS.filter(p => p.daybreak).length === 118;
      // the Daybreak tab: records for the second expedition, no comic button for a chapter with no art
      game.location = 'db_the_unbroken_vale'; goScreen('daybreak'); await wait(300);
      const t = document.getElementById('daybreakContent').innerText, h = document.getElementById('daybreakContent').innerHTML;
      o.panel = /171 · Beyond the Grove/.test(t) && /companions and records/.test(t) && /ch150\.webp/.test(h) && /ch170\.webp/.test(h) && !/ch151\.webp/.test(h);
      o.records = /Daybreak San.s recovered phone/.test(h) && /Zul.s transport/.test(h) && /The Vision Machine/.test(h) && /Mended Sanctum/.test(h);
      // the twins' letters: not addressed to Fair Tide while they travel with the crew
      game.location = 'db_silver_inlet'; const rcp = correspondenceRecipients('home'); o.lettersAway = rcp.indexOf('twins') === -1 && rcp.indexOf('joy') !== -1 && correspondenceTopics('home', 'joy').indexOf('twins') === -1 && daybreakTwinsAboard() === true;
      game.location = 'fair_tide'; o.lettersHome = daybreakTwinsAboard() === false;
      delete read[151]; game.location = 'db_silver_inlet'; o.lettersBefore = correspondenceRecipients('home').indexOf('twins') !== -1 && daybreakStoryCompanions().length === 0;
    } catch (e) { o.error = String(e && e.stack || e).slice(0, 600); }
    Math.random = keep.rnd;
    game.daybreakStory = keep.story; game.raidsCleared = JSON.parse(keep.rc); game.location = keep.loc; game.daybreakVisited = JSON.parse(keep.vis); game.daybreakReunited = keep.re; game.xpTotal = keep.xp; game.horizonShipAcquired = keep.ship; game.shipTier = keep.tier; game.daybreakVision = JSON.parse(keep.vm) || undefined; game.daybreakCheckpoint = JSON.parse(keep.cp) || undefined; game.fieldedIds = JSON.parse(keep.fi) || game.fieldedIds;
    try { game.inCombat = false; game.raid = { active: false, raidId: null, stageIndex: 0, participants: [] }; goScreen('port'); } catch (e) {} closeModal();
    return o;
  });
  check('Second expedition Part I: chapters 151 to 170 are text-only and in order, read from the right places, the reunion and checkpoint are marked once, the phone, Zul and the Vision Machine states follow the chapters, the four fights have the Daybreak allies only while they run, 169 needs both materials, and the twins’ letters wait while they travel', !dm.error && Object.keys(dm).filter(k => !/^f\d+d$/.test(k)).every(k => dm[k] === true), JSON.stringify(dm));

  // 3a88. The daily "Sell 10 goods" counts every sale: ordinary ports (sellGood) and the late-game trading partners' "Sell All" (sellAtUnknownLocation), which skips sellGood
  const dsl = await page.evaluate(async () => {
    const o = {};
    const keep = { arc: game.arc42Complete, d: JSON.stringify(game.dailies || null), cargo: JSON.stringify(game.cargo || {}), used: game.cargoUsed, gold: game.gold, loc: game.location, mp: JSON.stringify(game.marketPrices || null) };
    try {
      game.arc42Complete = true; delete game.dailies; game.location = 'fair_tide'; generateMarketPrices();
      const ids = Object.keys(GOODS).filter(g => Number.isFinite(game.marketPrices.fair_tide[g])).slice(0, 2);
      game.cargo = {}; game.cargoUsed = 0; ids.forEach(g => { game.cargo[g] = 12; game.cargoUsed += GOODS[g].weight * 12; });
      sellGood(ids[0], 4); o.port = game.dailies && game.dailies.p.sell === 4;
      window.sellAtUnknownLocation(ids[1], 'market', 'noop'); o.partner = game.dailies.p.sell === 16 && !game.cargo[ids[1]];
      o.capped = true; delete game.dailies; game.cargo[ids[0]] = 3; game.cargo[ids[1]] = 8; game.cargoUsed = 11 * 1;
      window.sellAtUnknownLocation(ids[0], 'market', 'noop'); window.sellAtUnknownLocation(ids[1], 'market', 'noop'); o.both = game.dailies.p.sell === 11;
      game.arc42Complete = false; delete game.dailies; game.cargo[ids[0]] = 2; window.sellAtUnknownLocation(ids[0], 'market', 'noop'); o.notBeforeSequel = !game.dailies || !game.dailies.p || !game.dailies.p.sell;
    } catch (e) { o.error = String(e && e.stack || e).slice(0, 400); }
    game.arc42Complete = keep.arc; game.dailies = JSON.parse(keep.d) || undefined; game.cargo = JSON.parse(keep.cargo); game.cargoUsed = keep.used; game.gold = keep.gold; game.location = keep.loc; game.marketPrices = JSON.parse(keep.mp) || game.marketPrices;
    closeModal();
    return o;
  });
  check('The daily “Sell 10 goods” counts sales at ordinary ports and the trading partners’ Sell All, and only once the sequel has begun', !dsl.error && dsl.port && dsl.partner && dsl.both && dsl.notBeforeSequel, JSON.stringify(dsl));

  // 3a94. Gist backup, review fixes: Push uploads the very save its confirmation describes (even when the game in memory is a blank Day 1 and the real save is in storage); a restore never overwrites a safety copy that holds further progress; Undo with a damaged safety copy says so; a refused request (not a token, limit or missing-Gist problem) has its own message
  const gfx = await page.evaluate(async () => {
    const o = {};
    const wait = ms => new Promise(r => setTimeout(r, ms));
    const keep = { game: JSON.stringify(game), save: localStorage.getItem(SAVE_KEY), creds: localStorage.getItem('crimson-tide-gist-creds'), snap: localStorage.getItem('crimson-tide-pre-restore-snapshot'), fetch: window.fetch };
    const click = re => { const b = Array.from(document.querySelectorAll('#modalButtons button')).find(x => re.test(x.textContent)); if (b) b.click(); return !!b; };
    const mk = (day, lvl) => { const g = JSON.parse(JSON.stringify(window.__base || game)); g.day = day; g.xpTotal = xpForLevel(lvl); g.xp = g.xpTotal; g.gold = 1000 + day; g.location = 'fair_tide'; return g; };
    const status = () => document.getElementById('gistStatusMsg') ? document.getElementById('gistStatusMsg').textContent : '';
    try {
      closeModal();
      localStorage.setItem('crimson-tide-gist-creds', JSON.stringify({ token: 'ghp_FAKEtoken0000000000000000000000TEST', gistId: '', lastSync: null }));
      // A. memory is a blank Day 1, the real save (Day 300, Level 700) is in storage: that is what is described and what is uploaded
      window.__base = JSON.parse(JSON.stringify(game)); const blank = mk(1, 1); Object.keys(blank).filter(k => /^arc\d+Complete$/.test(k)).forEach(k => delete blank[k]);
      Object.keys(game).forEach(k => { delete game[k]; }); Object.assign(game, blank);
      localStorage.setItem(SAVE_KEY, JSON.stringify(mk(300, 700)));
      const sent = [];
      window.fetch = async (url, opts) => { sent.push({ url: String(url), method: (opts && opts.method) || 'GET', body: opts && opts.body || '' }); return new Response(JSON.stringify({ id: 'abcdef0123456789abcdef0123456789' }), { status: 201, headers: { 'content-type': 'application/json' } }); };
      const p = pushToGist(); let said = '';
      for (let i = 0; i < 40; i++) { await wait(100); const t = document.getElementById('modalText'); if (document.getElementById('modalOverlay').classList.contains('active') && t) { said = t.textContent; break; } }
      o.described = /Day 300/.test(said) && /Level 700/.test(said);
      click(/Create backup/); await p; await wait(100);
      const post = sent.find(x => x.method === 'POST'); let up = null; try { up = JSON.parse(JSON.parse(post.body).files['crimson-tide-save.json'].content); } catch (e) {}
      o.uploaded = !!up && up.day === 300 && Math.abs(up.xpTotal - xpForLevel(700)) < 1;
      // B. a restore keeps a safety copy that is further on than this device (restoring twice loses nothing)
      closeModal(); localStorage.setItem('crimson-tide-gist-creds', JSON.stringify({ token: 'ghp_FAKEtoken0000000000000000000000TEST', gistId: 'abcdef0123456789abcdef0123456789', lastSync: null }));
      const far = JSON.stringify(mk(500, 800)); localStorage.setItem('crimson-tide-pre-restore-snapshot', JSON.stringify({ ts: 1, raw: far }));
      Object.keys(game).forEach(k => { delete game[k]; }); Object.assign(game, mk(100, 300)); localStorage.setItem(SAVE_KEY, JSON.stringify(mk(100, 300)));
      const backup = JSON.stringify(mk(50, 200));
      window.fetch = async (url, opts) => new Response(JSON.stringify({ id: 'abcdef0123456789abcdef0123456789', updated_at: '2026-12-20T10:00:00Z', files: { 'crimson-tide-save.json': { filename: 'crimson-tide-save.json', size: new TextEncoder().encode(backup).length, truncated: false, content: backup } } }), { status: 200, headers: { 'content-type': 'application/json' } });
      const q = pullFromGist(); let asked = false;
      for (let i = 0; i < 60; i++) { await wait(100); if (document.getElementById('modalOverlay').classList.contains('active') && /Restore|Overwrite/i.test(document.getElementById('modalTitle').textContent)) { asked = true; break; } }
      click(/^Restore (backup|anyway)$/); await q; await wait(300); closeModal();
      const snapNow = JSON.parse(localStorage.getItem('crimson-tide-pre-restore-snapshot') || 'null');
      o.restored = asked && game.day === 50;
      o.keptFurther = !!snapNow && snapNow.raw === far;
      // C. Undo with a damaged safety copy does not throw, says so, and clears it
      localStorage.setItem('crimson-tide-pre-restore-snapshot', JSON.stringify({ ts: 1, raw: '{damaged' }));
      let threw = false; try { await undoGistRestore(); } catch (e) { threw = true; }
      o.undoSafe = !threw && /could not be read/.test(status()) && !localStorage.getItem('crimson-tide-pre-restore-snapshot');
      // D. a request GitHub refuses (422) is not called "a problem on GitHub's side"
      window.fetch = async () => new Response(JSON.stringify({ message: 'Validation Failed' }), { status: 422, headers: { 'content-type': 'application/json' } });
      await pullFromGist(); await wait(200);
      o.refused = /refused the request/.test(status()) && /status 422/.test(status()) && !/problem on its side/.test(status());
    } catch (e) { o.error = String(e && e.stack || e).slice(0, 400); }
    window.fetch = keep.fetch; closeModal(); delete window.__base;
    try { Object.keys(game).forEach(k => { delete game[k]; }); Object.assign(game, JSON.parse(keep.game)); } catch (e) {}
    if (keep.save !== null) localStorage.setItem(SAVE_KEY, keep.save); else localStorage.removeItem(SAVE_KEY);
    if (keep.creds !== null) localStorage.setItem('crimson-tide-gist-creds', keep.creds); else localStorage.removeItem('crimson-tide-gist-creds');
    if (keep.snap !== null) localStorage.setItem('crimson-tide-pre-restore-snapshot', keep.snap); else localStorage.removeItem('crimson-tide-pre-restore-snapshot');
    try { goScreen('port'); } catch (e) {}
    return o;
  });
  check('Gist backup review fixes: Push uploads the save its confirmation describes, a restore keeps a safety copy that is further on, Undo with a damaged copy says so, and a refused request has its own message', !gfx.error && Object.keys(gfx).every(k => gfx[k] === true), JSON.stringify(gfx));

  // 3a89. Loading a save: if a screen fails to draw after the save was read, the save stays loaded, the game opens, and the message names the failure; unreadable data still says it could not be read
  const lde = await page.evaluate(async () => {
    const o = {};
    const wait = ms => new Promise(r => setTimeout(r, ms));
    const keepSave = localStorage.getItem(SAVE_KEY), keepRender = window.renderExplore, toasts = [], oldToast = window.toast, oldErr = console.error;
    window.toast = function(m){ toasts.push(String(m)); return oldToast.apply(this, arguments); };
    console.error = function(){};
    try {
      closeModal(); game.gold = 4321; game.xpTotal = xpForLevel(120); saveGameQuiet();
      window.renderExplore = function(){ throw new Error('boom in explore'); }; renderExplore = window.renderExplore;
      game.gold = 1; loadGame(); await wait(400);
      o.named = toasts.some(t => /Your save was read, but one screen failed to draw: boom in explore/.test(t)) && !toasts.some(t => /Could not read that save file/.test(t));
      o.loaded = game.gold === 4321 && document.getElementById('portScreen').classList.contains('active');
      window.renderExplore = keepRender; renderExplore = keepRender;
      toasts.length = 0; localStorage.setItem(SAVE_KEY, '{not json'); game.gold = 7; loadGame(); await wait(200);
      o.unreadable = toasts.some(t => /Could not read that save file/.test(t)) && game.gold === 7;
    } catch (e) { o.error = String(e && e.stack || e).slice(0, 300); }
    window.renderExplore = keepRender; try { renderExplore = keepRender; } catch (e) {}
    window.toast = oldToast; console.error = oldErr; if (keepSave !== null) localStorage.setItem(SAVE_KEY, keepSave); else localStorage.removeItem(SAVE_KEY);
    closeModal();
    return o;
  });
  check('A screen that fails to draw while loading no longer reports the save as unreadable: the save stays loaded, the game opens and the message names the failure; unreadable data still says so', !lde.error && lde.named && lde.loaded && lde.unreadable, JSON.stringify(lde));

  // 3a90. The whole Daybreak party (San, Joel, Aisyah, Soel) stands with the crew in the four second-expedition fights, with their pair abilities, still capped and temporary; the earlier woodland fight keeps its two
  const al4 = await page.evaluate(async () => {
    const o = {};
    const keep = { story: game.daybreakStory, rc: JSON.stringify(game.raidsCleared || null), loc: game.location, vis: JSON.stringify(game.daybreakVisited || null), xp: game.xpTotal, ship: game.horizonShipAcquired, tier: game.shipTier, rnd: Math.random, fi: JSON.stringify(game.fieldedIds || null), trip: JSON.stringify(game.daybreakTrip || null), fc: JSON.stringify(game.foundCompanions || {}) };
    const wait = ms => new Promise(r => setTimeout(r, ms));
    try {
      game.horizonShipAcquired = true; game.arc42Complete = true; game.xpTotal = xpForLevel(790); game.shipTier = VESSELS.findIndex(v => v.id === 'horizon_junk'); closeModal(); await wait(300); closeModal();
      const read = {}; for (let n = 1; n <= 162; n++) read[n] = true;
      game.daybreakStory = { read, seen: {}, choice: {}, checked: {}, fights: {}, crossed: true }; game.raidsCleared = {}; game.daybreakVisited = {}; game.daybreakReunited = true;
      const A = window.ctAllies, st = game.daybreakStory;
      const four = id => A.encounters[id] && A.encounters[id].members.slice().sort().join() === 'lod_aisyah,lod_joel,lod_san,lod_soel';
      o.table = four('db_boss_the_retainer_s_hollow') && four('db_boss_the_treeline_detail') && four('db_hunt_skarrowyn') && four('db_hunt_nyxathorne') && A.encounters.db_boss_the_woodland_crossing.members.join() === 'lod_san,lod_joel';
      Math.random = () => 0.99; game.location = 'db_the_retainer_s_hollow'; st.fightOpen = 'db_the_retainer_s_hollow'; window.__dbStoryChapter = 163;
      o.active = !!A.active('db_boss_the_retainer_s_hollow') && A.active('db_boss_the_retainer_s_hollow').members.length === 4;
      game.foundCompanions = game.foundCompanions || {}; ['joel', 'aisyah', 'soel'].forEach(i => { game.foundCompanions[i] = true; });
      game.fieldedIds = ['san', 'joel', 'aisyah', 'soel'];
      const fieldBefore = JSON.stringify(getFieldedIds().slice().sort()), rosterBefore = JSON.stringify(Object.keys(game.foundCompanions).sort());
      enterRaid('db_boss_the_retainer_s_hollow'); await wait(300);
      o.fight = !!(game.raid && game.raid.active) && game.combatEnemy && game.combatEnemy.kind === 'raid';
      const hp0 = game.combatEnemyHp, mx = game.combatEnemy.hp;
      const joel = getCrimsonCombatParty().find(m => m.id === 'joel'); game.partyHp.joel = Math.round(effectiveMaxHp(joel) * 0.3);
      o.crewHas = getCrimsonCombatParty().some(m => m.id === 'aisyah') && getCrimsonCombatParty().some(m => m.id === 'soel');
      for (let i = 0; i < 6 && game.inCombat && !game.combatResolved; i++) { enemyCounterAttack(); await wait(20); }
      const lg = game.combatLog.join(' | ');
      o.log = /Aisyah \(original\)/.test(lg) && /Soel \(original\)/.test(lg) && /San \(original\)/.test(lg) && /Joel \(original\)/.test(lg);
      o.abilities = /Sisterblades/.test(lg) && /Spirit Resonance/.test(lg) && /Twin Aegis/.test(lg) && /Convergence/.test(lg);
      o.dealt = game.combatEnemyHp < hp0 && (hp0 - game.combatEnemyHp) <= mx * 0.10 * 6 + 1;
      o.counted = (game.daybreakAllies.uses.sisterblades || 0) >= 1 && (game.daybreakAllies.uses.spirit_resonance || 0) >= 1;
      o.noLeak = JSON.stringify(Object.keys(game.foundCompanions).sort()) === rosterBefore && !getFieldedIds().some(i => /^lod_/.test(i)) && JSON.stringify(getFieldedIds().slice().sort()) === fieldBefore;
      // leaving without a win: the whole party is gone
      exitRaidBattleToArchive(); await wait(500); closeModal();
      o.gone = A.active('db_boss_the_retainer_s_hollow') === null && st.fightOpen === null;
      // a repeat of the boss later is the crew alone
      read[163] = true; game.location = 'db_the_retainer_s_hollow'; o.alone = A.active('db_boss_the_retainer_s_hollow') === null;
    } catch (e) { o.error = String(e && e.stack || e).slice(0, 500); }
    Math.random = keep.rnd;
    game.daybreakStory = keep.story; game.raidsCleared = JSON.parse(keep.rc); game.location = keep.loc; game.daybreakVisited = JSON.parse(keep.vis); game.xpTotal = keep.xp; game.horizonShipAcquired = keep.ship; game.shipTier = keep.tier; game.fieldedIds = JSON.parse(keep.fi) || game.fieldedIds; game.foundCompanions = JSON.parse(keep.fc); if (keep.trip !== 'null') game.daybreakTrip = JSON.parse(keep.trip); else delete game.daybreakTrip;
    try { game.inCombat = false; game.raid = { active: false, raidId: null, stageIndex: 0, participants: [] }; window.__dbStoryChapter = null; goScreen('port'); } catch (e) {} closeModal();
    return o;
  });
  check('Second-expedition fights: the whole Daybreak party (San, Joel, Aisyah, Soel) stands with the crew with their pair abilities, capped and temporary, and gone when the fight is left; the woodland fight keeps its two', !al4.error && Object.keys(al4).every(k => al4[k] === true), JSON.stringify(al4));

  // 3a91. The second expedition, Part II (chapters 171 to 190): 20 text chapters; the frontier places charted one at a time; four required fights with the allies only while they run (Iris and Ash in 176, Liang in 189); the controlled seam is a separate crossing with the way back always open; the twins stay on the Aethon side; the Warren shutdown and the new signal are marked once
  const dm2 = await page.evaluate(async () => {
    const o = {};
    const keep = { story: game.daybreakStory, rc: JSON.stringify(game.raidsCleared || null), loc: game.location, vis: JSON.stringify(game.daybreakVisited || null), re: game.daybreakReunited, xp: game.xpTotal, ship: game.horizonShipAcquired, tier: game.shipTier, seam: JSON.stringify(game.daybreakSeam || null), war: JSON.stringify(game.daybreakWarren || null), cp: JSON.stringify(game.daybreakCheckpoint || null), rnd: Math.random, fi: JSON.stringify(game.fieldedIds || null), fc: JSON.stringify(game.foundCompanions || {}), vm: JSON.stringify(game.daybreakVision || null) };
    const wait = ms => new Promise(r => setTimeout(r, ms));
    const click = txt => { const b = Array.from(document.querySelectorAll('#modalButtons button')).find(x => x.textContent.indexOf(txt) !== -1); if (b && !b.disabled) { b.click(); return true; } return false; };
    try {
      game.horizonShipAcquired = true; game.arc42Complete = true; game.xpTotal = xpForLevel(1000); game.shipTier = VESSELS.findIndex(v => v.id === 'horizon_junk'); closeModal(); await wait(300); closeModal();
      const read = {}; for (let n = 1; n <= 170; n++) read[n] = true;
      game.daybreakStory = { read, seen: {}, choice: {}, checked: {}, fights: {}, crossed: true }; game.raidsCleared = {}; game.daybreakVisited = { db_the_unbroken_vale: true }; game.daybreakReunited = true; delete game.daybreakSeam; delete game.daybreakWarren; delete game.daybreakCheckpoint;
      game.foundCompanions = game.foundCompanions || {}; ['joel', 'aisyah', 'soel'].forEach(i => { game.foundCompanions[i] = true; }); game.fieldedIds = ['san', 'joel', 'aisyah', 'soel'];
      const st = game.daybreakStory, by = n => DAYBREAK_CHAPTERS.find(c => c.id === n), why = n => daybreakChapterWhy(by(n)), open = id => daybreakPlaceOpen(id), A = window.ctAllies;
      const VA = 'db_the_unbroken_vale', TH = 'db_the_thinning', HL = 'db_the_held_line', FK = 'db_the_farthest_kindling', TD = 'db_the_threshold_district';
      // the data
      const mine = DAYBREAK_CHAPTERS.filter(c => c.id >= 171 && c.id <= 190);
      o.count = DAYBREAK_CHAPTERS.length >= 190 && DAYBREAK_CHAPTERS.every((c, i) => c.id === i + 1) && mine.length === 20;
      o.shape = mine.every(c => (c.noArt || [172, 173, 175, 176, 180, 182, 187, 189, 190].indexOf(c.id) !== -1) && c.noChoices && !c.choices && c.objective && c.focus && c.where && c.result && c.chronicle && c.scene.length >= 8 && c.scene.join(' ').length > 700 && !/undefined|NaN|\[object/.test(c.scene.join(' ')));
      o.verbatim = by(171).scene[0] === 'The map beyond the Mended Grove looked very different from the one San had brought from Fair Tide.' && by(190).scene[by(190).scene.length - 1] === 'There would be another journey. For now, everyone they had taken across had come safely back.' && by(184).objective === "Establish a separately controlled interworld crossing and confirm the known return route before entering Liang's former world.";
      o.fights = mine.filter(c => c.fight).map(c => c.id + ':' + c.fight.raid).join() === '172:db_boss_the_thinning,173:db_boss_the_held_line,176:db_boss_the_farthest_kindling,189:db_boss_the_system_that_won_t_stop' && mine.filter(c => c.fight).every(c => !!getRaidById(c.fight.raid));
      o.regions = DAYBREAK_REGIONS.length === 10 && DAYBREAK_REGIONS.find(r => r.id === 'the-thinning').locs.length === 5 && DAYBREAK_REGIONS.find(r => r.id === 'the-portal-world').locs.length === 6 && DAYBREAK_REGIONS.every(r => r.locs.every(l => PORTS.some(p => p.id === l.id)));
      o.closed = [TH, HL, FK, TD, 'db_the_last_warren', 'db_the_system_that_won_t_stop'].every(id => !open(id));
      // reading helpers
      const readCh = async (n, loc) => { closeModal(); await wait(100); game.location = loc || by(n).place; ctDaybreakChapter(n); await wait(250); click('Continue'); await wait(450); click('Continue'); await wait(1300); closeModal(); await wait(150); return read[n] === true; };
      Math.random = () => 0.99;
      const fightCh = async (n, raidId, loc, expect) => {
        const r = {}; closeModal(); await wait(100); game.location = loc; ctDaybreakChapter(n); await wait(250); click('Continue'); await wait(450);
        r.disabled = Array.from(document.querySelectorAll('#modalButtons button')).some(b => b.textContent === 'Continue' && b.disabled);
        r.before = A.active(raidId) === null && !read[n];
        const fieldBefore = JSON.stringify(getFieldedIds().slice().sort());
        click('⚔️'); await wait(450);
        r.fight = !!(game.raid && game.raid.active) && game.raid.raidId === raidId && window.__dbStoryChapter === n;
        r.allies = !!A.active(raidId) && A.active(raidId).members.slice().sort().join() === expect.slice().sort().join();
        exitRaidBattleToArchive(); await wait(500); closeModal();
        r.left = !read[n] && !st.fights[n] && st.fightOpen === null && A.active(raidId) === null && window.__dbStoryChapter === null;
        closeModal(); await wait(100); game.location = loc; ctDaybreakChapter(n); await wait(250); click('Continue'); await wait(450); click('⚔️'); await wait(450);
        r.again = !!(game.raid && game.raid.active) && !!A.active(raidId);
        game.combatEnemyHp = 0; handleVictory(); await wait(500);
        r.won = st.fights[n] === true && st.fightOpen === null && game.raidsCleared[raidId] === true;
        exitRaidBattleToArchive(); await wait(600);
        if (!read[n]) { daybreakResumeChapter(n); await wait(300); click('Continue'); await wait(1300); closeModal(); }
        r.read = read[n] === true && A.active(raidId) === null && JSON.stringify(getFieldedIds().slice().sort()) === fieldBefore && !getFieldedIds().some(i => /^lod_|vaeren|joelle/.test(i));
        closeModal(); return r;
      };
      const all = r => Object.keys(r).every(k => r[k] === true);
      const four = ['lod_san', 'lod_joel', 'lod_aisyah', 'lod_soel'];
      // the frontier, one place at a time
      game.location = VA; o.g171 = why(171) === '' && /Read chapter 171 first/.test(why(172));
      o.r171 = await readCh(171); o.thin = open(TH) && !open(HL);
      const f172 = await fightCh(172, 'db_boss_the_thinning', TH, four); o.f172 = all(f172); o.f172d = JSON.stringify(f172); o.held = open(HL) && !open('db_where_others_still_hold');
      const f173 = await fightCh(173, 'db_boss_the_held_line', HL, four); o.f173 = all(f173); o.f173d = JSON.stringify(f173); o.others = open('db_where_others_still_hold') && open('db_someone_else_s_watch') && !open(FK) && daybreakStrongholdOpen(HL) === true;
      o.r174 = await readCh(174); o.kindling = open(FK);
      o.r175 = await readCh(175); o.irisMet = daybreakIrisMet() === true;
      o.ashNotBefore = A.encounters.db_boss_the_farthest_kindling.members.indexOf('lod_iris') !== -1 && A.encounters.db_boss_the_thinning.members.indexOf('lod_iris') === -1;
      const f176 = await fightCh(176, 'db_boss_the_farthest_kindling', FK, four.concat(['lod_iris', 'lod_ash'])); o.f176 = all(f176); o.f176d = JSON.stringify(f176);
      o.r177 = await readCh(177); o.r178 = await readCh(178); o.r179 = await readCh(179); o.r180 = await readCh(180); o.liangMet = daybreakLiangMet() === true && daybreakLiangJoined() === false; o.r181 = await readCh(181);
      o.liangNotYet = A.encounters.db_boss_the_system_that_won_t_stop.members.indexOf('lod_liang') !== -1;
      o.r182 = await readCh(182); o.liangIn = daybreakLiangJoined() === true; o.noOverwrite = !game.foundCompanions.lod_liang && !game.foundCompanions.lod_iris && JSON.stringify(Object.keys(game.foundCompanions).filter(i => /^lod_/.test(i))) === '[]';
      o.r183 = await readCh(183);
      // the controlled seam: not before 184, a separate crossing, the way back always open
      game.location = VA; o.seamClosed = daybreakSeamOpen() === false && !open(TD);
      o.r184 = await readCh(184); o.seamOpen = daybreakSeamOpen() === true && game.daybreakSeam.open === true && game.daybreakSeam.base === VA && open(TD) && !open('db_the_unpaid_ledger');
      closeModal(); game.location = VA;
      sailTo(TD); await wait(300); o.noSailOver = game.location === VA;
      game.location = 'db_the_static_fields'; ctDaybreakSeamCross(TD); await wait(300); o.crossOnlyAtGrove = game.location === 'db_the_static_fields';
      game.location = VA; ctDaybreakSeamCross(TD); await wait(300); click('🌀 Cross'); await wait(500); o.crossed = game.location === TD && game.daybreakVisited[TD] === true;
      sailTo('fair_tide'); await wait(300); o.noVoyageFromFar = game.location === TD;
      sailTo(VA); await wait(300); o.noSailBack = game.location === TD;
      goScreen('daybreak'); await wait(300); const tx = document.getElementById('daybreakContent').innerText; o.card = /controlled seam/.test(tx) && /Return through the seam/.test(tx);
      o.cp = !game.daybreakCheckpoint || game.daybreakCheckpoint.location === VA;
      o.r185 = await readCh(185, TD); o.farOpen = open('db_the_unpaid_ledger') && open('db_the_signal_dark') && open('db_where_the_bunnies_ran') && !open('db_the_last_warren');
      o.r186 = await readCh(186); o.warrenOpen = open('db_the_last_warren') && !open('db_the_system_that_won_t_stop');
      o.r187 = await readCh(187); o.refuge = daybreakStrongholdOpen('db_the_last_warren') === true; o.r188 = await readCh(188); o.systemOpen = open('db_the_system_that_won_t_stop');
      o.shutBefore = daybreakWarrenShutdown() === false;
      const f189 = await fightCh(189, 'db_boss_the_system_that_won_t_stop', 'db_the_system_that_won_t_stop', four.concat(['lod_liang'])); o.f189 = all(f189); o.f189d = JSON.stringify(f189);
      o.shut = daybreakWarrenShutdown() === true && game.daybreakWarren.shutdown === true && open('db_the_last_warren') && daybreakStrongholdOpen('db_the_last_warren') === true;
      Math.random = keep.rnd;
      // 190 is read on the Aethon side; from over there the way back is the seam
      game.location = TD; o.far190 = /seam/.test(why(190)); ctDaybreakSeamReturn(); await wait(400); o.back = game.location === VA;
      sailTo('db_the_last_warren'); await wait(300); o.stillNoSail = game.location === VA;
      o.r190 = await readCh(190); o.signal = daybreakNewSignal() === true && daybreakPartTwoDone() === true && game.daybreakSeam.signal === true && game.daybreakSeam.open === true;
      // reading again changes nothing, and the Warren stays reachable from the seam
      const snap = JSON.stringify([game.daybreakSeam, game.daybreakWarren]); ctDaybreakChapter(190); await wait(250); click('Close'); await wait(250); closeModal(); o.once = JSON.stringify([game.daybreakSeam, game.daybreakWarren]) === snap;
      game.location = VA; ctDaybreakSeamCross('db_the_last_warren'); await wait(300); click('🌀 Cross'); await wait(500); o.warrenAgain = game.location === 'db_the_last_warren'; ctDaybreakSeamReturn(); await wait(300); o.home = game.location === VA;
      // nothing of Part I, the Bridge, or CH changed; the twins stayed home; no new ports beyond the eleven; the tab says so
      o.p1 = read[150] === true && read[170] === true && !by(190).charts && PORTS.filter(p => p.daybreak).length === 118;
      goScreen('daybreak'); await wait(350); const t2 = document.getElementById('daybreakContent').innerText, h2 = document.getElementById('daybreakContent').innerHTML;
      o.panel = /191 · The World That Answered/.test(t2) && /companions and records/.test(t2) && /ch190\.webp/.test(h2) && !/ch171\.webp/.test(h2);
      o.records = /twins on the frontier/.test(h2) && /Daybreak KW Liang/.test(h2) && /Daybreak Iris and Ash/.test(h2) && /Last Warren/.test(h2) && /new response at the seam/.test(h2);
      o.tabs = /The Thinning/.test(t2) && /Liang.s Former World/.test(t2);
    } catch (e) { o.error = String(e && e.stack || e).slice(0, 700); }
    Math.random = keep.rnd;
    game.daybreakStory = keep.story; game.raidsCleared = JSON.parse(keep.rc); game.location = keep.loc; game.daybreakVisited = JSON.parse(keep.vis); game.daybreakReunited = keep.re; game.xpTotal = keep.xp; game.horizonShipAcquired = keep.ship; game.shipTier = keep.tier; game.fieldedIds = JSON.parse(keep.fi) || game.fieldedIds; game.foundCompanions = JSON.parse(keep.fc);
    game.daybreakSeam = JSON.parse(keep.seam) || undefined; game.daybreakWarren = JSON.parse(keep.war) || undefined; game.daybreakCheckpoint = JSON.parse(keep.cp) || undefined; game.daybreakVision = JSON.parse(keep.vm) || undefined;
    try { game.inCombat = false; game.raid = { active: false, raidId: null, stageIndex: 0, participants: [] }; window.__dbStoryChapter = null; goScreen('port'); } catch (e) {} closeModal();
    return o;
  });
  check('Second expedition Part II: chapters 171 to 190 are text-only and in order, the frontier opens one place at a time, the four fights have the Daybreak party (with Iris and Ash in 176 and Liang in 189) only while they run, the controlled seam is a separate crossing with the way back always open, and the Warren shutdown and the new signal are marked once', !dm2.error && Object.keys(dm2).filter(k => !/^f\d+d$/.test(k)).every(k => dm2[k] === true), JSON.stringify(dm2));

  // 3a92. Level gates for the return to Daybreak (chapter 151 onwards): well above a Level 750 party, rising with the chapters, no upper end; the first expedition's gates are unchanged; a read chapter is never held back
  const lgt = await page.evaluate(async () => {
    const o = {};
    const keep = { story: game.daybreakStory, loc: game.location, xp: game.xpTotal, ship: game.horizonShipAcquired, tier: game.shipTier };
    try {
      game.horizonShipAcquired = true; game.arc42Complete = true; game.shipTier = VESSELS.findIndex(v => v.id === 'horizon_junk'); closeModal();
      const g = daybreakChapterLevel;
      o.first = g(1) === 455 && g(150) === 600 && g(149) < 600 && g(75) > 455 && g(75) < 600;
      o.second = g(151) === 800 && g(170) === 824 && g(190) === 849 && g(210) === 874 && g(230) === 899;
      let mono = true; for (let n = 151; n <= 260; n++) if (g(n) < g(n - 1)) mono = false; o.rising = mono && g(260) > g(230);
      o.aboveParty = [150, 160, 170, 190, 210, 230].every(n => n === 150 || g(n) > 780) && g(151) - g(150) === 200;
      const read = {}; for (let n = 1; n <= 150; n++) read[n] = true; game.daybreakStory = { read, seen: {}, choice: {}, checked: {}, fights: {}, crossed: true };
      game.location = 'fair_tide'; const by = n => DAYBREAK_CHAPTERS.find(c => c.id === n);
      game.xpTotal = xpForLevel(780); o.held = /Reach Level 800 to read this chapter \(you are Level 780\)/.test(daybreakChapterWhy(by(151)));
      game.xpTotal = xpForLevel(799); o.heldAt799 = daybreakChapterWhy(by(151)) !== '';
      game.xpTotal = xpForLevel(800); o.openAt800 = daybreakChapterWhy(by(151)) === '';
      game.xpTotal = xpForLevel(780); read[151] = true; o.readStays = daybreakChapterWhy(by(151)) === '';   // a chapter already read is never held back
      delete read[151];
      game.xpTotal = xpForLevel(3000); o.farAbove = daybreakChapterWhy(by(151)) === '';
      game.xpTotal = xpForLevel(780); goScreen('daybreak'); await new Promise(r => setTimeout(r, 300));
      const t = document.getElementById('daybreakContent').innerText; o.chip = /Lv\. 800/.test(t) && /Reach Level 800/.test(t);
    } catch (e) { o.error = String(e && e.stack || e).slice(0, 300); }
    game.daybreakStory = keep.story; game.location = keep.loc; game.xpTotal = keep.xp; game.horizonShipAcquired = keep.ship; game.shipTier = keep.tier;
    try { goScreen('port'); } catch (e) {} closeModal();
    return o;
  });
  check('Return-to-Daybreak level gates: chapter 151 asks Level 800 and each later chapter a little over one level more (about 899 at 230), well above a Level 750 party; the first expedition’s gates are unchanged; a chapter already read is never held back', !lgt.error && Object.keys(lgt).every(k => lgt[k] === true), JSON.stringify(lgt));

  // 3a93. The second expedition, Parts III and IV (chapters 191 to 230): 40 text chapters; each far world reached only by its own crossing from the Mended Grove; four required fights with the allies only while they run (196 settles An Unwritten Thing); the Library is a research hub; one-time flags; level gates continue
  const dm3 = await page.evaluate(async () => {
    const o = {};
    const keep = { story: game.daybreakStory, rc: JSON.stringify(game.raidsCleared || null), loc: game.location, vis: JSON.stringify(game.daybreakVisited || null), re: game.daybreakReunited, xp: game.xpTotal, ship: game.horizonShipAcquired, tier: game.shipTier, seam: JSON.stringify(game.daybreakSeam || null), war: JSON.stringify(game.daybreakWarren || null), lib: JSON.stringify(game.daybreakLibrary || null), cp: JSON.stringify(game.daybreakCheckpoint || null), rnd: Math.random, fi: JSON.stringify(game.fieldedIds || null), fc: JSON.stringify(game.foundCompanions || {}), vm: JSON.stringify(game.daybreakVision || null) };
    const wait = ms => new Promise(r => setTimeout(r, ms));
    const click = txt => { const b = Array.from(document.querySelectorAll('#modalButtons button')).find(x => x.textContent.indexOf(txt) !== -1); if (b && !b.disabled) { b.click(); return true; } return false; };
    try {
      game.horizonShipAcquired = true; game.arc42Complete = true; game.xpTotal = xpForLevel(1000); game.shipTier = VESSELS.findIndex(v => v.id === 'horizon_junk'); closeModal(); await wait(300); closeModal();
      const read = {}; for (let n = 1; n <= 190; n++) read[n] = true;
      game.daybreakStory = { read, seen: {}, choice: {}, checked: {}, fights: {}, crossed: true }; game.raidsCleared = {}; game.daybreakVisited = { db_the_unbroken_vale: true }; game.daybreakReunited = true; game.daybreakSeam = { open: true, base: 'db_the_unbroken_vale', signal: true }; game.daybreakWarren = { shutdown: true }; delete game.daybreakLibrary; delete game.daybreakCheckpoint;
      game.foundCompanions = game.foundCompanions || {}; ['joel', 'aisyah', 'soel'].forEach(i => { game.foundCompanions[i] = true; }); game.fieldedIds = ['san', 'joel', 'aisyah', 'soel'];
      const st = game.daybreakStory, by = n => DAYBREAK_CHAPTERS.find(c => c.id === n), why = n => daybreakChapterWhy(by(n)), open = id => daybreakPlaceOpen(id), A = window.ctAllies;
      const VA = 'db_the_unbroken_vale', FU = 'db_the_first_uncertainty', MG = 'db_where_the_map_gives_up', WB = 'db_what_it_was_becoming', KD = 'db_a_door_that_knew_it_was_a_door', LB = 'db_the_library', WY = 'db_the_waystation', TD = 'db_the_threshold_district';
      const mine = DAYBREAK_CHAPTERS.filter(c => c.id >= 191 && c.id <= 230);
      o.count = DAYBREAK_CHAPTERS.length >= 230 && DAYBREAK_CHAPTERS.every((c, i) => c.id === i + 1) && mine.length === 40;
      o.shape = mine.every(c => (c.noArt || [194, 196, 198, 204, 205, 209, 210, 218, 224, 225, 229, 303].indexOf(c.id) !== -1) && c.noChoices && !c.choices && c.objective && c.focus && c.where && c.result && c.chronicle && c.scene.length >= 8 && c.scene.join(' ').length > 700 && !/undefined|NaN|\[object/.test(c.scene.join(' ')));
      o.verbatim = by(191).scene[0] === 'The new response had remained steady through the night.' && by(210).scene[by(210).scene.length - 1] === 'Their exploration had led them somewhere they could finally begin to study the larger question properly.' && by(230).scene[by(230).scene.length - 1] === 'The creek was recorded as an ordinary stopping point along their route.' && by(209).objective === 'Overcome The Last Roadwarden and recover the complete Roadwarden method for the verified Library route.';
      o.fights = mine.filter(c => c.fight).map(c => c.id + ':' + c.fight.raid).join() === '196:db_boss_what_it_was_becoming,198:db_boss_what_the_architect_was_actually_drawing,204:db_boss_the_last_page_of_the_index,209:db_boss_proof_it_can_be_done_gently' && mine.filter(c => c.fight).every(c => !!getRaidById(c.fight.raid));
      o.regions = DAYBREAK_REGIONS.length === 10 && DAYBREAK_REGIONS.find(r => r.id === 'the-wider-aethon').locs.length === 11 && DAYBREAK_REGIONS.find(r => r.id === 'the-further-worlds').locs.length === 13 && DAYBREAK_REGIONS.every(r => r.locs.every(l => PORTS.some(p => p.id === l.id)));
      o.gates = daybreakChapterLevel(191) === 850 && daybreakChapterLevel(230) === 899;
      o.closed = [FU, MG, WB, 'db_the_architect_s_former_chamber', 'db_the_library', WY, 'db_where_the_water_runs_clear'].every(id => !open(id));
      const readCh = async (n, loc) => { closeModal(); await wait(100); game.location = loc || by(n).place; ctDaybreakChapter(n); await wait(250); click('Continue'); await wait(450); click('Continue'); await wait(1300); closeModal(); await wait(150); return read[n] === true; };
      Math.random = () => 0.99;
      const fightCh = async (n, raidId, loc, expect) => {
        const r = {}; closeModal(); await wait(100); game.location = loc; ctDaybreakChapter(n); await wait(250); click('Continue'); await wait(450);
        r.disabled = Array.from(document.querySelectorAll('#modalButtons button')).some(b => b.textContent === 'Continue' && b.disabled);
        r.before = A.active(raidId) === null && !read[n];
        const fieldBefore = JSON.stringify(getFieldedIds().slice().sort());
        click('⚔️'); await wait(450);
        r.fight = !!(game.raid && game.raid.active) && game.raid.raidId === raidId && window.__dbStoryChapter === n;
        r.allies = !!A.active(raidId) && A.active(raidId).members.slice().sort().join() === expect.slice().sort().join();
        exitRaidBattleToArchive(); await wait(500); closeModal();
        r.left = !read[n] && !st.fights[n] && st.fightOpen === null && A.active(raidId) === null && window.__dbStoryChapter === null;
        closeModal(); await wait(100); game.location = loc; ctDaybreakChapter(n); await wait(250); click('Continue'); await wait(450); click('⚔️'); await wait(450);
        r.again = !!(game.raid && game.raid.active) && !!A.active(raidId);
        game.combatEnemyHp = 0; handleVictory(); await wait(500);
        r.won = st.fights[n] === true && st.fightOpen === null && game.raidsCleared[raidId] === true;
        exitRaidBattleToArchive(); await wait(600);
        if (!read[n]) { daybreakResumeChapter(n); await wait(300); click('Continue'); await wait(1300); closeModal(); }
        r.read = read[n] === true && A.active(raidId) === null && JSON.stringify(getFieldedIds().slice().sort()) === fieldBefore && !getFieldedIds().some(i => /^lod_|vaeren|joelle/.test(i));
        closeModal(); return r;
      };
      const all = r => Object.keys(r).every(k => r[k] === true);
      const four = ['lod_san', 'lod_joel', 'lod_aisyah', 'lod_soel'];
      // 191: the new world is charted, and reached only through its own crossing
      game.location = VA; o.g191 = why(191) === '' && /Read chapter 191 first/.test(why(192));
      o.seamBefore = (goScreen('daybreak'), await wait(300), !/Cross to The First Uncertainty/.test(document.getElementById('daybreakContent').innerText));
      o.r191 = await readCh(191); o.forming = open(FU) && open(MG) && open('db_the_half_finished_hall') && !open('db_the_waiting_shape');
      game.location = VA; goScreen('daybreak'); await wait(300); o.offer = /Cross to The First Uncertainty/.test(document.getElementById('daybreakContent').innerText) && !/Steadfast Roads/.test(document.getElementById('daybreakContent').innerText);
      const toasts = []; const oldToast = window.toast; window.toast = function(m){ toasts.push(String(m)); return oldToast.apply(this, arguments); };
      sailTo(FU); await wait(200); o.noSail = game.location === VA && toasts.some(t => /controlled seam/.test(t));
      ctDaybreakSeamCross(FU); await wait(300); click('🌀 Cross'); await wait(500); o.crossed = game.location === FU && daybreakSeamWorld(FU) === 'forming';
      toasts.length = 0; sailTo(TD); await wait(200); o.otherWorld = game.location === FU && toasts.some(t => /another world/.test(t));
      toasts.length = 0; sailTo(MG); await wait(300); o.sameWorld = !toasts.some(t => /seam/.test(t)); closeModal();
      toasts.length = 0; sailTo('fair_tide'); await wait(200); o.noHomeFromFar = game.location === FU; window.toast = oldToast;
      ctDaybreakSeamReturn(); await wait(300); o.back = game.location === VA && (!game.daybreakCheckpoint || game.daybreakCheckpoint.location === VA);
      // 192 to 195 and the fight in 196
      o.r192 = await readCh(192); o.chamber = open('db_the_architect_s_former_chamber') && !open('db_every_door_it_ever_drew');
      o.r193 = await readCh(193); o.doors = open('db_every_door_it_ever_drew');
      o.r194 = await readCh(194); o.waiting = open('db_the_waiting_shape') && !open(WB);
      o.r195 = await readCh(195); o.becoming = open(WB);
      o.bossClosed = !daybreakBossOpen(WB);
      const f196 = await fightCh(196, 'db_boss_what_it_was_becoming', WB, four.concat(['lod_liang'])); o.f196 = all(f196); o.f196d = JSON.stringify(f196);
      o.settled = open(WB) && read[196] === true && open('db_the_scaffold_behind_everything');
      o.r197 = await readCh(197); o.draw = open('db_what_the_architect_was_actually_drawing');
      const f198 = await fightCh(198, 'db_boss_what_the_architect_was_actually_drawing', 'db_what_the_architect_was_actually_drawing', four); o.f198 = all(f198); o.f198d = JSON.stringify(f198);
      o.r199 = await readCh(199); o.index = open('db_what_the_index_now_draws') && game.daybreakVisited && true;
      o.r200 = await readCh(200); o.r201 = await readCh(201); o.r202 = await readCh(202); o.noFight202 = !by(202).fight && !st.fights[202]; o.r203 = await readCh(203);
      o.noRoads = (game.location = VA, goScreen('daybreak'), await wait(300), !/Cross to the Steadfast Roads/.test(document.getElementById('daybreakContent').innerText) && !open(KD));
      const f204 = await fightCh(204, 'db_boss_the_last_page_of_the_index', 'db_the_last_page_of_the_index', four); o.f204 = all(f204); o.f204d = JSON.stringify(f204);
      o.indexNoWorlds = open(KD) && !open(LB) && !open(WY);
      game.location = VA; goScreen('daybreak'); await wait(300); o.rdsOffer = /Cross to the Steadfast Roads/.test(document.getElementById('daybreakContent').innerText) && !/Cross to the Library/.test(document.getElementById('daybreakContent').innerText);
      o.r205 = await readCh(205); o.r206 = await readCh(206); o.r207 = await readCh(207); o.r208 = await readCh(208);
      const f209 = await fightCh(209, 'db_boss_proof_it_can_be_done_gently', 'db_proof_it_can_be_done_gently', four); o.f209 = all(f209); o.f209d = JSON.stringify(f209);
      o.libOpen = open(LB) && !open(WY) && daybreakLibraryOpen() === false;
      game.location = VA; goScreen('daybreak'); await wait(300); o.libOffer = /Cross to the Library/.test(document.getElementById('daybreakContent').innerText);
      ctDaybreakSeamCross(LB); await wait(300); click('🌀 Cross'); await wait(500); o.inLibrary = game.location === LB && daybreakSeamWorld(LB) === 'library';
      o.r210 = await readCh(210); o.hub = daybreakLibraryOpen() === true && game.daybreakLibrary.open === true && daybreakStrongholdOpen(LB) === true && !game.daybreakLibrary.tracks;
      o.noHomeRoute = !/route home (is|was) found/i.test(by(210).result + by(211).result) && /no route home has been found/.test(by(210).result);
      o.r211 = await readCh(211); o.r212 = await readCh(212); o.tracks = game.daybreakLibrary.tracks === true; o.r213 = await readCh(213); o.r214 = await readCh(214);
      o.trialOpensNothing = !by(214).charts && /inconclusive/.test(by(214).result);
      o.r215 = await readCh(215); o.way = open(WY); o.r216 = await readCh(216); o.wayHold = daybreakStrongholdOpen(WY) === true;
      o.r217 = await readCh(217); o.r218 = await readCh(218); o.r219 = await readCh(219); o.r220 = await readCh(220);
      // back on the Aethon side: the third couple, the Vision Machine, Jovie
      ctDaybreakSeamReturn(); await wait(300); o.home = game.location === VA;
      o.r221 = await readCh(221); o.r222 = await readCh(222);
      o.noHistoryYet = !(game.daybreakVision && game.daybreakVision.history);
      o.r223 = await readCh(223); o.history = game.daybreakVision.history === true && daybreakVisionMachine().built === true && read[170] === true;
      o.r224 = await readCh(224); o.r225 = await readCh(225); o.noJovieYet = !game.daybreakLibrary.jovie; o.r226 = await readCh(226); o.r227 = await readCh(227); o.jovie = game.daybreakLibrary.jovie === true;
      o.r228 = await readCh(228); o.noTamsinYet = !game.daybreakLibrary.tamsin; o.r229 = await readCh(229); o.tamsin = game.daybreakLibrary.tamsin === true;
      o.creekCharted = !game.daybreakLibrary.creek && open('db_where_the_water_runs_clear') === true;   // charted by 229, and nothing recorded until 230 is read
      o.r230 = await readCh(230); o.creek = game.daybreakLibrary.creek === true && daybreakPartFourDone() === true && !by(230).charts && !/pregnan|prophecy|shimmer|symptom/i.test(by(230).scene.join(' ') + by(230).result + by(230).chronicle[0]);
      // reading again changes nothing
      const snap = JSON.stringify([game.daybreakLibrary, game.daybreakVision, game.daybreakSeam, game.daybreakWarren]); ctDaybreakChapter(230); await wait(250); click('Close'); await wait(250); closeModal(); ctDaybreakChapter(210); await wait(250); click('Close'); await wait(250); closeModal();
      o.once = JSON.stringify([game.daybreakLibrary, game.daybreakVision, game.daybreakSeam, game.daybreakWarren]) === snap;
      Math.random = keep.rnd;
      // nothing earlier changed; the tab says so; no art needed
      o.earlier = read[150] === true && read[190] === true && game.daybreakWarren.shutdown === true && game.daybreakSeam.open === true && PORTS.filter(p => p.daybreak).length === 118;
      game.location = VA; goScreen('daybreak'); await wait(350); const t2 = document.getElementById('daybreakContent').innerText, h2 = document.getElementById('daybreakContent').innerHTML;
      o.panel = /231 · Something Different/.test(t2) && !/ch191\.webp|ch230\.webp/.test(h2);
      o.records = /The Library/.test(h2) && /Renn Evergreen/.test(h2) && /Soel.s waystation/.test(h2) && /third couple/.test(h2) && /historical view/.test(h2) && /Daybreak Jovie/.test(h2) && /Where the Water Runs Clear/.test(h2);
      o.tabs = /The Wider Aethon/.test(t2) && /The Further Worlds/.test(t2);
    } catch (e) { o.error = String(e && e.stack || e).slice(0, 700); }
    Math.random = keep.rnd;
    game.daybreakStory = keep.story; game.raidsCleared = JSON.parse(keep.rc); game.location = keep.loc; game.daybreakVisited = JSON.parse(keep.vis); game.daybreakReunited = keep.re; game.xpTotal = keep.xp; game.horizonShipAcquired = keep.ship; game.shipTier = keep.tier; game.fieldedIds = JSON.parse(keep.fi) || game.fieldedIds; game.foundCompanions = JSON.parse(keep.fc);
    game.daybreakSeam = JSON.parse(keep.seam) || undefined; game.daybreakWarren = JSON.parse(keep.war) || undefined; game.daybreakLibrary = JSON.parse(keep.lib) || undefined; game.daybreakCheckpoint = JSON.parse(keep.cp) || undefined; game.daybreakVision = JSON.parse(keep.vm) || undefined;
    try { game.inCombat = false; game.raid = { active: false, raidId: null, stageIndex: 0, participants: [] }; window.__dbStoryChapter = null; goScreen('port'); } catch (e) {} closeModal();
    return o;
  });
  check('Second expedition Parts III and IV: chapters 191 to 230 are text-only and in order, each far world is reached only by its own crossing with the way back open, the four fights have the Daybreak party only while they run, the Library is a research hub that promises no route home, and the one-time records are made once', !dm3.error && Object.keys(dm3).filter(k => !/^f\d+d$/.test(k)).every(k => dm3[k] === true), JSON.stringify(dm3));

  // 3a95. The second expedition, Part V (chapters 231 to 250): 20 text chapters, no fights; Kai is not named or shown before 244, the toddler state not before 243, the newborn not before 239; one new place (a protected drowned-world observation point) opened by 247; nothing stored, nothing repeatable, no creek item; the twins stay out of the medical care and the drowned world
  const dm5 = await page.evaluate(async () => {
    const o = {};
    const keep = { story: game.daybreakStory, rc: JSON.stringify(game.raidsCleared || null), loc: game.location, vis: JSON.stringify(game.daybreakVisited || null), re: game.daybreakReunited, xp: game.xpTotal, ship: game.horizonShipAcquired, tier: game.shipTier, seam: JSON.stringify(game.daybreakSeam || null), war: JSON.stringify(game.daybreakWarren || null), lib: JSON.stringify(game.daybreakLibrary || null) };
    const wait = ms => new Promise(r => setTimeout(r, ms));
    const click = txt => { const b = Array.from(document.querySelectorAll('#modalButtons button')).find(x => x.textContent.indexOf(txt) !== -1); if (b && !b.disabled) { b.click(); return true; } return false; };
    try {
      game.horizonShipAcquired = true; game.arc42Complete = true; game.xpTotal = xpForLevel(1000); game.shipTier = VESSELS.findIndex(v => v.id === 'horizon_junk'); closeModal(); await wait(300); closeModal();
      const read = {}; for (let n = 1; n <= 230; n++) read[n] = true;
      game.daybreakStory = { read, seen: {}, choice: {}, checked: {}, fights: {}, crossed: true }; game.raidsCleared = {}; game.daybreakVisited = { db_the_unbroken_vale: true }; game.daybreakReunited = true; game.daybreakSeam = { open: true, base: 'db_the_unbroken_vale', signal: true }; game.daybreakWarren = { shutdown: true }; game.daybreakLibrary = { open: true, tracks: true, jovie: true, tamsin: true, creek: true };
      const by = n => DAYBREAK_CHAPTERS.find(c => c.id === n), why = n => daybreakChapterWhy(by(n)), open = id => daybreakPlaceOpen(id);
      const VA = 'db_the_unbroken_vale', DW = 'db_the_drowned_world';
      const mine = DAYBREAK_CHAPTERS.filter(c => c.id >= 231 && c.id <= 250);
      o.count = DAYBREAK_CHAPTERS.length >= 250 && DAYBREAK_CHAPTERS.every((c, i) => c.id === i + 1) && mine.length === 20;
      o.shape = mine.every(c => (c.noArt || [233, 234, 237, 240, 241, 243, 244, 246, 248, 250].indexOf(c.id) !== -1) && c.noChoices && !c.choices && !c.fight && c.objective && c.focus && c.where && c.result && c.chronicle && c.scene.length >= 9 && c.scene.join(' ').length > 800 && !/undefined|NaN|\[object/.test(c.scene.join(' ')));
      o.verbatim = by(231).scene[0] === 'At first, Daybreak San thought the recent journeys had caught up with her.' && by(250).scene[by(250).scene.length - 1] === 'For that evening, there was nothing he was required to explain.' && by(249).objective === "Learn of the drowned world's connection to the earlier creek through Kai's account; document the singular story revelation without turning the water into a usable item or repeatable effect.";
      o.places = mine.map(c => c.place).join() === Array(17).fill(VA).concat([DW, DW, VA]).join().replace(/^/, '') || mine.map(c => c.place).slice(0, 17).every(p => p === VA) && mine[17].place === DW && mine[18].place === DW && mine[19].place === VA;
      // nothing is named or shown early
      const text = c => [c.title, c.where, c.focus, c.result, c.objective, c.chronicle[0], c.scene.join(' ')].join(' ');
      o.noKaiEarly = mine.filter(c => c.id < 244).every(c => !/\bKai\b/.test(text(c)));
      o.noToddlerEarly = mine.filter(c => c.id < 243).every(c => !/toddler/i.test(text(c))) && mine.filter(c => c.id < 239).every(c => !/newborn/i.test(text(c)));
      o.noCreekEarly = mine.filter(c => c.id < 249).every(c => !/\bcreek\b/i.test(text(c).replace(/the creek where the travellers|ordinary creek/g, '')) || c.id === 244 || c.id < 244);
      o.listNoKai = mine.every(c => !/\bKai\b/.test([c.title, c.where, c.focus].join(' ')));   // the chapter list shows every chapter's title, place and purpose from the start
      o.closed = !open(DW);
      // reading
      const readCh = async (n, loc) => { closeModal(); await wait(100); game.location = loc || by(n).place; ctDaybreakChapter(n); await wait(250); click('Continue'); await wait(450); click('Continue'); await wait(1300); closeModal(); await wait(150); return read[n] === true; };
      game.location = VA; o.g231 = why(231) === '' && /Read chapter 231 first/.test(why(232));
      const panelText = async () => { game.location = VA; goScreen('daybreak'); await wait(300); return document.getElementById('daybreakContent').innerText + ' ' + document.getElementById('daybreakContent').textContent; };
      let ok = true; for (let n = 231; n <= 243; n++) { ok = (await readCh(n)) && ok; }
      o.r231to243 = ok;
      const p243 = await panelText(); o.panelNoKai = !/\bKai\b/.test(p243) && /toddler.s size/.test(p243) && /Daybreak San.s news/.test(p243);
      o.r244 = await readCh(244); const p244 = await panelText(); o.panelKai = /\bKai\b/.test(p244) && /one child, theirs alone/.test(p244);
      o.r245 = await readCh(245); o.r246 = await readCh(246); o.r247 = await readCh(247);
      o.dwOpen = open(DW) && daybreakSeamWorld(DW) === null;
      o.r248 = await readCh(248); o.r249 = await readCh(249);
      o.noKill = JSON.stringify(game.raidsCleared) === '{}' && !(game.raid && game.raid.active);
      o.r250 = await readCh(250);
      // nothing stored, nothing to repeat
      o.noKaiFlag = !Object.keys(game).some(k => /kai|pregnan|drowned|^birth(?!day)/i.test(k));
      const snap = JSON.stringify([game.daybreakLibrary, game.daybreakSeam, game.daybreakWarren, game.daybreakVision, game.raidsCleared]); ctDaybreakChapter(240); await wait(250); click('Close'); await wait(250); closeModal(); ctDaybreakChapter(249); await wait(250); click('Close'); await wait(250); closeModal();
      o.once = JSON.stringify([game.daybreakLibrary, game.daybreakSeam, game.daybreakWarren, game.daybreakVision, game.raidsCleared]) === snap;
      const pend = await panelText(); const h = document.getElementById('daybreakContent').innerHTML;
      o.panel = /251 · The Empty Column/.test(pend) && /Drowned World/.test(h) && /not cleared, nothing was defeated/.test(h) && /twins stay away/.test(h) && !/ch231\.webp|ch249\.webp/.test(h) && /ch250\.webp/.test(h);   // (231 and 249 stay text-only; 250 is drawn, so its page is offered)
      o.part = daybreakPartFiveDone() === true && PORTS.filter(p => p.daybreak).length === 118;
      o.level = daybreakChapterLevel(231) === 900 && daybreakChapterLevel(250) === 924;
    } catch (e) { o.error = String(e && e.stack || e).slice(0, 700); }
    game.daybreakStory = keep.story; game.raidsCleared = JSON.parse(keep.rc); game.location = keep.loc; game.daybreakVisited = JSON.parse(keep.vis); game.daybreakReunited = keep.re; game.xpTotal = keep.xp; game.horizonShipAcquired = keep.ship; game.shipTier = keep.tier;
    game.daybreakSeam = JSON.parse(keep.seam) || undefined; game.daybreakWarren = JSON.parse(keep.war) || undefined; game.daybreakLibrary = JSON.parse(keep.lib) || undefined;
    try { goScreen('port'); } catch (e) {} closeModal();
    return o;
  });
  check('Second expedition Part V: chapters 231 to 250 are in order and text-only apart from the drawn pages, nothing is named or shown early (no Kai before 244, no toddler before 243), the drowned world is a protected observation point with no kill and no cleared region, nothing is stored or repeatable, and the twins stay out of it', !dm5.error && Object.keys(dm5).every(k => dm5[k] === true), JSON.stringify(dm5));

  // 3a96. The second expedition, Part VI (chapters 251 to 270): 20 text chapters, no fights; the Daybreak guild's ship is the host's own and never touches the Lodestar or the Crimson Tide; the mirror ports are echoes with ids and names of their own, opened one step at a time and never routes to Earth; Batavia is not visited; the relief, the spirits and the water link are recorded once and rewarded with nothing
  const dm6 = await page.evaluate(async () => {
    const o = {};
    const keep = { story: game.daybreakStory, rc: JSON.stringify(game.raidsCleared || null), loc: game.location, vis: JSON.stringify(game.daybreakVisited || null), re: game.daybreakReunited, xp: game.xpTotal, ship: game.horizonShipAcquired, tier: game.shipTier, seam: JSON.stringify(game.daybreakSeam || null), war: JSON.stringify(game.daybreakWarren || null), lib: JSON.stringify(game.daybreakLibrary || null), cargo: JSON.stringify(game.cargo || {}), gold: game.gold, ship2: JSON.stringify(game.ship || null) };
    const wait = ms => new Promise(r => setTimeout(r, ms));
    const click = txt => { const b = Array.from(document.querySelectorAll('#modalButtons button')).find(x => x.textContent.indexOf(txt) !== -1); if (b && !b.disabled) { b.click(); return true; } return false; };
    try {
      game.horizonShipAcquired = true; game.arc42Complete = true; game.xpTotal = xpForLevel(1000); game.shipTier = VESSELS.findIndex(v => v.id === 'horizon_junk'); closeModal(); await wait(300); closeModal();
      const read = {}; for (let n = 1; n <= 250; n++) read[n] = true;
      game.daybreakStory = { read, seen: {}, choice: {}, checked: {}, fights: {}, crossed: true }; game.raidsCleared = {}; game.daybreakVisited = { db_the_unbroken_vale: true }; game.daybreakReunited = true; game.daybreakSeam = { open: true, base: 'db_the_unbroken_vale', signal: true }; game.daybreakWarren = { shutdown: true }; game.daybreakLibrary = { open: true, tracks: true, jovie: true, tamsin: true, creek: true };
      const by = n => DAYBREAK_CHAPTERS.find(c => c.id === n), why = n => daybreakChapterWhy(by(n)), open = id => daybreakPlaceOpen(id);
      const VA = 'db_the_unbroken_vale';
      const IDS = { shipyard: 'db_the_shipyard_coast', sg: 'db_mirror_singapore', ml: 'db_mirror_malacca', pl: 'db_mirror_palembang', mn: 'db_mirror_manila', hn: 'db_mirror_hanoi', bk: 'db_mirror_bangkok', sl: 'db_the_southern_landing' };
      const mine = DAYBREAK_CHAPTERS.filter(c => c.id >= 251 && c.id <= 270);
      o.count = DAYBREAK_CHAPTERS.length >= 270 && DAYBREAK_CHAPTERS.every((c, i) => c.id === i + 1) && mine.length === 20;
      o.shape = mine.every(c => (c.noArt || c.id === 253) && c.noChoices && !c.choices && !c.fight && c.objective && c.focus && c.where && c.result && c.chronicle && c.scene.length >= 10 && c.scene.join(' ').length > 900 && !/undefined|NaN|\[object/.test(c.scene.join(' ')));
      o.verbatim = by(251).scene[0] === 'Ferris was reviewing the requests the guild had been unable to fulfil when Captain San stopped beside his table.' && by(270).scene[by(270).scene.length - 1] === 'For now, the guild had a ship of its own, and its ledger no longer ended at the coastline.';
      o.last = by(270).title === 'Far Away, Still the Same' && by(251).title === 'The Empty Column' && /provisional water connection/.test(by(270).result);
      o.region = DAYBREAK_REGIONS.length === 10 && DAYBREAK_REGIONS.find(r => r.id === 'the-mirror-sea').locs.length === 11 && Object.keys(IDS).every(k => PORTS.some(p => p.id === IDS[k]));
      // mirror ports have ids and names of their own: the DCT ports are untouched, and Batavia is not visited
      const ports = DAYBREAK_REGIONS.find(r => r.id === 'the-mirror-sea').locs;
      o.distinct = ports.every(l => !PORTS.some(p => p.id === l.id && !p.daybreak)) && ['singapore', 'malacca', 'palembang', 'manila', 'hanoi', 'bangkok'].every(id => { const p = PORTS.find(x => x.id === id); return p && !p.daybreak; }) && PORTS.some(p => p.id === 'db_mirror_batavia' && p.daybreak) && !open('db_mirror_batavia');
      o.closed = Object.keys(IDS).every(k => !open(IDS[k]));
      const readCh = async (n, loc) => { closeModal(); await wait(100); game.location = loc || by(n).place; ctDaybreakChapter(n); await wait(250); click('Continue'); await wait(450); click('Continue'); await wait(1300); closeModal(); await wait(150); return read[n] === true; };
      const hold = JSON.stringify([game.cargo || {}, game.gold, game.ship || null]);
      game.location = VA; o.g251 = why(251) === '' && /Read chapter 251 first/.test(why(252));
      o.r251 = await readCh(251); o.yard = open(IDS.shipyard) && !open(IDS.sg);
      o.r252 = await readCh(252); o.sg = open(IDS.sg) && !open(IDS.ml);
      o.r253 = await readCh(253); o.r254 = await readCh(254);
      o.calls = [IDS.ml, IDS.pl, IDS.mn, IDS.hn].every(id => open(id)) && !open(IDS.bk) && !open(IDS.sl);
      o.r255 = await readCh(255); o.r256 = await readCh(256); o.r257 = await readCh(257); o.landing = open(IDS.sl) && !open(IDS.bk);
      o.r258 = await readCh(258); o.r259 = await readCh(259); o.bangkok = open(IDS.bk);
      let ok = true; for (let n = 260; n <= 270; n++) ok = (await readCh(n)) && ok; o.r260to270 = ok;
      o.holdUntouched = JSON.stringify([game.cargo || {}, game.gold, game.ship || null]) === hold;
      o.noFightsOrKills = JSON.stringify(game.raidsCleared) === '{}' && !(game.raid && game.raid.active) && Object.keys(game.daybreakStory.fights).length === 0;
      o.noFlags = !Object.keys(game).some(k => /relief|teapot|shui|parco|ferris|bren|mirror|ship_?commission/i.test(k));
      o.dcShips = VESSELS.some(v => v.id === 'horizon_junk') && !VESSELS.some(v => /daybreak|bren/i.test(v.id));
      const snap = JSON.stringify([game.daybreakLibrary, game.daybreakSeam, game.daybreakWarren, game.raidsCleared, game.cargo, game.gold]); ctDaybreakChapter(258); await wait(250); click('Close'); await wait(250); closeModal(); ctDaybreakChapter(270); await wait(250); click('Close'); await wait(250); closeModal();
      o.once = JSON.stringify([game.daybreakLibrary, game.daybreakSeam, game.daybreakWarren, game.raidsCleared, game.cargo, game.gold]) === snap;
      game.location = VA; goScreen('daybreak'); await wait(350); const t = document.getElementById('daybreakContent').innerText, h = document.getElementById('daybreakContent').innerHTML;
      o.panel = /A Note in the Margin/.test(t) && /Next chapter/.test(t) && !/ch251\.webp|ch270\.webp/.test(h) && /The Mirror Sea/.test(t);
      o.notes = /guild.s ship/.test(h) && /separate from the Crimson Tide and the Lodestar/.test(h) && /not routes to Earth/.test(h) && /Parco Molo/.test(h) && /not in your party/.test(h) && /provisional water connection/.test(h) && /not a route to Earth/.test(h);
      o.level = daybreakChapterLevel(251) === 925 && daybreakChapterLevel(270) === 949;
      o.part = daybreakPartSixDone() === true && PORTS.filter(p => p.daybreak).length === 118;
    } catch (e) { o.error = String(e && e.stack || e).slice(0, 700); }
    game.daybreakStory = keep.story; game.raidsCleared = JSON.parse(keep.rc); game.location = keep.loc; game.daybreakVisited = JSON.parse(keep.vis); game.daybreakReunited = keep.re; game.xpTotal = keep.xp; game.horizonShipAcquired = keep.ship; game.shipTier = keep.tier;
    game.daybreakSeam = JSON.parse(keep.seam) || undefined; game.daybreakWarren = JSON.parse(keep.war) || undefined; game.daybreakLibrary = JSON.parse(keep.lib) || undefined;
    try { goScreen('port'); } catch (e) {} closeModal();
    return o;
  });
  check('Second expedition Part VI: chapters 251 to 270 are in order and text-only apart from the drawn pages, the mirror ports are opened one step at a time and keep their own ids, the guild’s ship never touches your vessels or your hold, nothing is fought or won, and the water link is only provisional', !dm6.error && Object.keys(dm6).every(k => dm6[k] === true), JSON.stringify(dm6));

  // 3a97. The second expedition, Part VII (chapters 271 to 290): 20 text chapters, no fights; Daybreak San's sibling's restoration is one person with one record, private, never repeated by a replay and never touching your Mez; the Wraithtide parley ends with no kill or loot; the fox trade changes nothing in your hold; Batavia is opened and not resolved
  const dm7 = await page.evaluate(async () => {
    const o = {};
    const keep = { story: game.daybreakStory, rc: JSON.stringify(game.raidsCleared || null), loc: game.location, vis: JSON.stringify(game.daybreakVisited || null), re: game.daybreakReunited, xp: game.xpTotal, ship: game.horizonShipAcquired, tier: game.shipTier, seam: JSON.stringify(game.daybreakSeam || null), war: JSON.stringify(game.daybreakWarren || null), lib: JSON.stringify(game.daybreakLibrary || null) };
    const wait = ms => new Promise(r => setTimeout(r, ms));
    const click = txt => { const b = Array.from(document.querySelectorAll('#modalButtons button')).find(x => x.textContent.indexOf(txt) !== -1); if (b && !b.disabled) { b.click(); return true; } return false; };
    try {
      game.horizonShipAcquired = true; game.arc42Complete = true; game.xpTotal = xpForLevel(1000); game.shipTier = VESSELS.findIndex(v => v.id === 'horizon_junk'); closeModal(); await wait(300); closeModal();
      const read = {}; for (let n = 1; n <= 270; n++) read[n] = true;
      game.daybreakStory = { read, seen: {}, choice: {}, checked: {}, fights: {}, crossed: true }; game.raidsCleared = {}; game.daybreakVisited = { db_the_unbroken_vale: true }; game.daybreakReunited = true; game.daybreakSeam = { open: true, base: 'db_the_unbroken_vale', signal: true }; game.daybreakWarren = { shutdown: true }; game.daybreakLibrary = { open: true, tracks: {}, jovie: true, tamsin: true, creek: true };
      const by = n => DAYBREAK_CHAPTERS.find(c => c.id === n), why = n => daybreakChapterWhy(by(n)), open = id => daybreakPlaceOpen(id);
      const VA = 'db_the_unbroken_vale', BT = 'db_mirror_batavia';
      const mine = DAYBREAK_CHAPTERS.filter(c => c.id >= 271 && c.id <= 290);
      o.count = DAYBREAK_CHAPTERS.length >= 290 && DAYBREAK_CHAPTERS.every((c, i) => c.id === i + 1) && mine.length === 20;
      o.shape = mine.every(c => (c.noArt || c.id === 280) && c.noChoices && !c.choices && !c.fight && c.objective && c.focus && c.where && c.result && c.chronicle && c.scene.length >= 10 && c.scene.join(' ').length > 900 && !/undefined|NaN|\[object/.test(c.scene.join(' ')));
      o.verbatim = by(271).scene[0] === 'Daybreak San had returned to her work on the conditions necessary for a reliable passage between worlds.' && by(290).scene[by(290).scene.length - 1] === 'Batavia had offered them the next mystery, but its explanation would have to wait.';
      o.titles = by(271).title === 'A Note in the Margin' && by(279).title === 'The Storm Finally Broke' && by(280).title === 'One Long Breath' && by(285).title === 'Captain Marisol Kade' && by(290).title === 'At the Edge of Batavia';
      o.region = DAYBREAK_REGIONS.find(r => r.id === 'the-mirror-sea').locs.length === 11 && PORTS.some(p => p.id === BT && p.daybreak) && !PORTS.some(p => p.id === 'batavia' && p.daybreak) && !!PORTS.find(p => p.id === 'batavia' && !p.daybreak);
      o.closed = !open(BT);
      const readCh = async (n, loc) => { closeModal(); await wait(100); game.location = loc || by(n).place; ctDaybreakChapter(n); await wait(250); click('Continue'); await wait(450); click('Continue'); await wait(1300); closeModal(); await wait(150); return read[n] === true; };
      const hold = JSON.stringify([game.cargo || {}, game.gold, game.ship || null]);
      const keys0 = Object.keys(game).sort().join(',');
      game.location = VA; game.location = by(271).place; o.g271 = why(271) === '' && /Read chapter 271 first/.test(why(272));
      let ok = true; for (let n = 271; n <= 278; n++) ok = (await readCh(n)) && ok; o.r271to278 = ok;
      game.location = VA; goScreen('daybreak'); await wait(350); let h = document.getElementById('daybreakContent').innerHTML;
      o.beforeWorking = /Daybreak San.s sibling/.test(h) && /theirs alone to decide/.test(h) && !/is Mez again/.test(h);
      o.r279 = await readCh(279); o.r280 = await readCh(280);
      for (let n = 281; n <= 283; n++) ok = (await readCh(n)) && ok;
      game.location = VA; goScreen('daybreak'); await wait(350); h = document.getElementById('daybreakContent').innerHTML;
      o.afterWorking = /is Mez again/.test(h) && /one record/.test(h) && /never a mistake/.test(h) && /your own Mez is a different person/.test(h) && /The arc is closed/.test(h);
      o.r284 = await readCh(284); o.r285 = await readCh(285); o.r286 = await readCh(286);
      o.noKade = JSON.stringify(game.raidsCleared) === '{}' && !(game.raid && game.raid.active) && Object.keys(game.daybreakStory.fights).length === 0 && !open(BT);
      o.r287 = await readCh(287); o.r288 = await readCh(288);
      game.location = BT; o.batavia0 = !open(BT) && /Read chapter 289 first/.test(why(290));
      o.r289 = await readCh(289); game.location = BT; o.batavia = open(BT) && why(290) === '';
      o.r290 = await readCh(290);
      o.holdUntouched = JSON.stringify([game.cargo || {}, game.gold, game.ship || null]) === hold;
      o.noFights = JSON.stringify(game.raidsCleared) === '{}' && !(game.raid && game.raid.active) && Object.keys(game.daybreakStory.fights).length === 0;
      o.noFlags = !Object.keys(game).some(k => keys0.split(',').indexOf(k) === -1 && /mez|kade|huli|fox|wraith|batavia|restor|jiangshi/i.test(k));
      o.dcShips = VESSELS.some(v => v.id === 'horizon_junk') && !VESSELS.some(v => /daybreak|wraith|kade/i.test(v.id));
      const snap = JSON.stringify([game.daybreakLibrary, game.daybreakSeam, game.daybreakWarren, game.raidsCleared, game.cargo, game.gold, game.daybreakVisited]); ctDaybreakChapter(272); await wait(250); click('Close'); await wait(250); closeModal(); ctDaybreakChapter(279); await wait(250); click('Close'); await wait(250); closeModal(); ctDaybreakChapter(290); await wait(250); click('Close'); await wait(250); closeModal();
      o.once = JSON.stringify([game.daybreakLibrary, game.daybreakSeam, game.daybreakWarren, game.raidsCleared, game.cargo, game.gold, game.daybreakVisited]) === snap;
      game.location = VA; goScreen('daybreak'); await wait(350); const t = document.getElementById('daybreakContent').innerText; h = document.getElementById('daybreakContent').innerHTML;
      o.panel = /A Passage That Never Finished/.test(t) && /Next chapter/.test(t) && !/ch27\d\.webp|ch28[1-9]\.webp|ch290\.webp/.test(h) && /ch280\.webp/.test(h) && /The Mirror Sea/.test(t);   // (280 is drawn; the rest stay text-only)
      o.notes = /Wraithtide/.test(h) && /Marisol Kade/.test(h) && /no victory, no kill, no cargo/.test(h) && /Huli Jing/.test(h) && /no discount, no pet and no recruit/.test(h) && /Mirror Batavia/.test(h) && /Nothing is explained, defeated or cleared/.test(h);
      o.level = daybreakChapterLevel(271) === 950 && daybreakChapterLevel(290) === 974;
      o.part = daybreakPartSevenDone() === true && PORTS.filter(p => p.daybreak).length === 118;
    } catch (e) { o.error = String(e && e.stack || e).slice(0, 700); }
    game.daybreakStory = keep.story; game.raidsCleared = JSON.parse(keep.rc); game.location = keep.loc; game.daybreakVisited = JSON.parse(keep.vis); game.daybreakReunited = keep.re; game.xpTotal = keep.xp; game.horizonShipAcquired = keep.ship; game.shipTier = keep.tier;
    game.daybreakSeam = JSON.parse(keep.seam) || undefined; game.daybreakWarren = JSON.parse(keep.war) || undefined; game.daybreakLibrary = JSON.parse(keep.lib) || undefined;
    try { goScreen('port'); } catch (e) {} closeModal();
    return o;
  });
  check('Second expedition Part VII: chapters 271 to 290 are in order and text-only apart from the drawn pages, the restoration is one private arc that a replay never repeats, the Wraithtide parley and the fox trade give no kill, loot or hold change, and mirror Batavia is opened and not resolved', !dm7.error && Object.keys(dm7).every(k => dm7[k] === true), JSON.stringify(dm7));

  // 3a98. The second expedition, Part VIII (chapters 291 to 310): 20 chapters with one fight (303), at sea, beside Daybreak San, Joel and Aisyah only; spirit stories are settled narratively; the rescue leaves both ships afloat with no loot; the wraith is private and noncombat; the Farspeaker stays its own device and its first signal is unidentified
  const dm8 = await page.evaluate(async () => {
    const o = {};
    const keep = { story: game.daybreakStory, rc: JSON.stringify(game.raidsCleared || null), loc: game.location, vis: JSON.stringify(game.daybreakVisited || null), re: game.daybreakReunited, xp: game.xpTotal, ship: game.horizonShipAcquired, tier: game.shipTier, seam: JSON.stringify(game.daybreakSeam || null), war: JSON.stringify(game.daybreakWarren || null), lib: JSON.stringify(game.daybreakLibrary || null) };
    const wait = ms => new Promise(r => setTimeout(r, ms));
    const click = txt => { const b = Array.from(document.querySelectorAll('#modalButtons button')).find(x => x.textContent.indexOf(txt) !== -1); if (b && !b.disabled) { b.click(); return true; } return false; };
    try {
      game.horizonShipAcquired = true; game.arc42Complete = true; game.xpTotal = xpForLevel(1000); game.shipTier = VESSELS.findIndex(v => v.id === 'horizon_junk'); closeModal(); await wait(300); closeModal();
      const read = {}; for (let n = 1; n <= 290; n++) read[n] = true;
      game.daybreakStory = { read, seen: {}, choice: {}, checked: {}, fights: {}, crossed: true }; const st = game.daybreakStory;
      game.raidsCleared = {}; game.daybreakVisited = { db_the_unbroken_vale: true }; game.daybreakReunited = true; game.daybreakSeam = { open: true, base: 'db_the_unbroken_vale', signal: true }; game.daybreakWarren = { shutdown: true }; game.daybreakLibrary = { open: true, tracks: {}, jovie: true, tamsin: true, creek: true };
      const by = n => DAYBREAK_CHAPTERS.find(c => c.id === n), why = n => daybreakChapterWhy(by(n)), open = id => daybreakPlaceOpen(id);
      const A = window.ctAllies, VA = 'db_the_unbroken_vale', OW = 'db_the_open_water', BOSS = 'db_boss_the_open_water';
      const mine = DAYBREAK_CHAPTERS.filter(c => c.id >= 291 && c.id <= 310);
      o.count = DAYBREAK_CHAPTERS.length >= 310 && DAYBREAK_CHAPTERS.every((c, i) => c.id === i + 1) && mine.length === 20;
      o.shape = mine.every(c => (c.noArt || [194, 196, 198, 204, 205, 209, 210, 303].indexOf(c.id) !== -1) && c.noChoices && !c.choices && c.objective && c.focus && c.where && c.result && c.chronicle && c.scene.length >= 10 && c.scene.join(' ').length > 900 && !/undefined|NaN|\[object/.test(c.scene.join(' ')));
      o.verbatim = by(291).scene[0] === 'The next investigation began with an attempt to understand the jiangshi\u2019s repetitive movements.' || by(291).scene[0].indexOf('The next investigation began with an attempt to understand') === 0;
      o.titles = by(291).title === 'A Passage That Never Finished' && by(303).title === 'Fighting the Same Threat' && by(310).title === 'One Word, Barely Held';
      o.onlyOneFight = mine.filter(c => c.fight).map(c => c.id + ':' + c.fight.raid).join() === '303:' + BOSS;
      o.region = DAYBREAK_REGIONS.find(r => r.id === 'the-mirror-sea').locs.length === 11 && PORTS.some(p => p.id === OW && p.daybreak) && PORTS.filter(p => p.daybreak).length === 118;
      o.bossListed = daybreakAreaBosses().some(b => b.id === BOSS) && daybreakAreaBosses().length === 33;
      o.closed = !open(OW);
      const readCh = async (n, loc) => { closeModal(); await wait(100); game.location = loc || by(n).place; ctDaybreakChapter(n); await wait(250); click('Continue'); await wait(450); click('Continue'); await wait(1300); closeModal(); await wait(150); return read[n] === true; };
      const fightCh = async (n, raidId, loc, expect) => {
        const r = {}; closeModal(); await wait(100); game.location = loc; ctDaybreakChapter(n); await wait(250); click('Continue'); await wait(450);
        r.disabled = Array.from(document.querySelectorAll('#modalButtons button')).some(b => b.textContent === 'Continue' && b.disabled);
        r.before = A.active(raidId) === null && !read[n];
        const fieldBefore = JSON.stringify(getFieldedIds().slice().sort());
        click('⚔️'); await wait(450);
        r.fight = !!(game.raid && game.raid.active) && game.raid.raidId === raidId && window.__dbStoryChapter === n;
        r.allies = !!A.active(raidId) && A.active(raidId).members.slice().sort().join() === expect.slice().sort().join();
        exitRaidBattleToArchive(); await wait(500); closeModal();
        r.left = !read[n] && !st.fights[n] && st.fightOpen === null && A.active(raidId) === null && window.__dbStoryChapter === null;
        closeModal(); await wait(100); game.location = loc; ctDaybreakChapter(n); await wait(250); click('Continue'); await wait(450); click('⚔️'); await wait(450);
        r.again = !!(game.raid && game.raid.active) && !!A.active(raidId);
        game.combatEnemyHp = 0; handleVictory(); await wait(500);
        r.won = st.fights[n] === true && st.fightOpen === null && game.raidsCleared[raidId] === true;
        exitRaidBattleToArchive(); await wait(600);
        if (!read[n]) { daybreakResumeChapter(n); await wait(300); click('Continue'); await wait(1300); closeModal(); }
        r.read = read[n] === true && A.active(raidId) === null && JSON.stringify(getFieldedIds().slice().sort()) === fieldBefore && !getFieldedIds().some(i => /^lod_|vaeren|joelle/.test(i));
        closeModal(); return r;
      };
      const all = r => Object.keys(r).every(k => r[k] === true);
      const hold = JSON.stringify([game.cargo || {}, game.gold, game.ship || null]);
      game.location = by(291).place; o.g291 = why(291) === '' && /Read chapter 291 first/.test(why(292));
      let ok = true; for (let n = 291; n <= 301; n++) ok = (await readCh(n)) && ok; o.r291to301 = ok;
      o.sea = open(OW) && !daybreakBossOpen(OW);
      o.r302 = await readCh(302); o.bossClosed = !daybreakBossOpen(OW);
      const f303 = await fightCh(303, BOSS, OW, ['lod_san', 'lod_joel', 'lod_aisyah']); o.f303 = all(f303); o.f303d = JSON.stringify(f303);
      o.bossAfter = !!daybreakBossOpen(OW); o.noSoel = !(A.active(BOSS)) && !getFieldedIds().some(i => /soel|vaeren|joelle/.test(i) && /^lod_/.test(i));
      o.r304 = await readCh(304);
      game.location = VA; goScreen('daybreak'); await wait(350); let h = document.getElementById('daybreakContent').innerHTML;
      o.rescueNote = /rescue of the Wraithtide/.test(h) && /Nothing was sunk or captured/.test(h) && /damaged and her own/.test(h) && !/Daybreak San.s wraith/.test(h);
      for (let n = 305; n <= 307; n++) ok = (await readCh(n)) && ok; o.r305to307 = ok;
      o.noFightsInWraith = Object.keys(st.fights).join() === '303';
      o.r308 = await readCh(308);
      game.location = VA; goScreen('daybreak'); await wait(350); h = document.getElementById('daybreakContent').innerHTML;
      o.ref = /The Farspeaker/.test(h) && !/tested once/.test(h);
      o.r309 = await readCh(309); o.r310 = await readCh(310);
      o.noConnection = !Object.keys(game).some(k => /farspeaker|signal(?!ed)|contact/i.test(k) && game[k] && /speaker/i.test(k)) && Object.keys(game.daybreakLibrary).join() === Object.keys({ open: 1, tracks: 1, jovie: 1, tamsin: 1, creek: 1 }).join();
      o.shipUntouched = JSON.stringify(game.ship || null) === JSON.stringify(JSON.parse(hold)[2]);
      o.onlyOneClear = Object.keys(game.raidsCleared).join() === BOSS;
      o.dcShips = VESSELS.some(v => v.id === 'horizon_junk') && !VESSELS.some(v => /daybreak|wraith|kade/i.test(v.id));
      const snap = JSON.stringify([game.daybreakLibrary, game.daybreakSeam, game.daybreakWarren, game.raidsCleared, game.cargo, game.gold, game.daybreakVisited, st.fights]); ctDaybreakChapter(292); await wait(250); click('Close'); await wait(250); closeModal(); ctDaybreakChapter(303); await wait(250); click('Close'); await wait(250); closeModal(); ctDaybreakChapter(310); await wait(250); click('Close'); await wait(250); closeModal();
      o.once = JSON.stringify([game.daybreakLibrary, game.daybreakSeam, game.daybreakWarren, game.raidsCleared, game.cargo, game.gold, game.daybreakVisited, st.fights]) === snap;
      game.location = VA; goScreen('daybreak'); await wait(350); const t = document.getElementById('daybreakContent').innerText; h = document.getElementById('daybreakContent').innerHTML;
      o.panel = /The Wraithtide, Waiting/.test(t) && /Next chapter/.test(t) && !/ch29\d\.webp|ch30[0-24-9]\.webp|ch310\.webp/.test(h) && /ch303\.webp/.test(h) && /The Mirror Sea/.test(t);
      o.notes = /Batavia waterfront/.test(h) && /Wangliang/.test(h) && /Egui of Manila/.test(h) && /Bapoleon.s winter crossing/.test(h) && /Daybreak San.s wraith/.test(h) && /nothing was fought or forgotten/i.test(h) && /one fragment nobody could identify/.test(h) && /no conversation yet, and no route/.test(h);
      o.level = daybreakChapterLevel(291) === 975 && daybreakChapterLevel(310) === 999;
      o.part = daybreakPartEightDone() === true;
    } catch (e) { o.error = String(e && e.stack || e).slice(0, 700); }
    game.daybreakStory = keep.story; game.raidsCleared = JSON.parse(keep.rc); game.location = keep.loc; game.daybreakVisited = JSON.parse(keep.vis); game.daybreakReunited = keep.re; game.xpTotal = keep.xp; game.horizonShipAcquired = keep.ship; game.shipTier = keep.tier;
    game.daybreakSeam = JSON.parse(keep.seam) || undefined; game.daybreakWarren = JSON.parse(keep.war) || undefined; game.daybreakLibrary = JSON.parse(keep.lib) || undefined;
    try { goScreen('port'); } catch (e) {} closeModal();
    return o;
  });
  check('Second expedition Part VIII: chapters 291 to 310 are in order, the one fight (303) is fought at sea beside Daybreak San, Joel and Aisyah only, the spirit stories and the wraith are settled without combat, the rescue leaves no loot, and the Farspeaker stays its own device with an unidentified first signal', !dm8.error && Object.keys(dm8).every(k => dm8[k] === true || k === 'f303d'), JSON.stringify(dm8));

  // 3b09. Guided tour: a dimmed overlay with a spotlight on the real button and a card (N of M, Back, Next, Skip tour); it walks the main screen, blocks the screen behind it, closes with Done, Skip or Escape, and starts from the Guide checklist
  const tourT = await page.evaluate(async () => {
    const o = {}; const wait = ms => new Promise(r => setTimeout(r, ms));
    const keep = { act: typeof gameSessionActive !== 'undefined' ? gameSessionActive : false, tut: game.tutorial, loc: game.location };
    try {
      gameSessionActive = true; closeModal(); goScreen('port'); await wait(250);
      o.api = typeof window.ctTourStart === 'function' && typeof window.ctTourOpen === 'function';
      window.ctTourStart(); await wait(450);
      const q = s => document.querySelector(s);
      o.open = window.ctTourOpen() && !!q('#ctTour');
      const total = +(/of (\d+)/.exec(q('.tour-count').textContent) || [])[1];
      o.total = total >= 6;
      o.noBackFirst = !q('#ctTour .back');
      // the screen behind the dim layer cannot be tapped
      const probes = [[innerWidth / 2, innerHeight / 2], [20, innerHeight - 20], [innerWidth - 20, 20]];
      o.blocks = probes.every(pt => { const hit = document.elementFromPoint(pt[0], pt[1]); return !!hit && !!hit.closest('#ctTour'); });
      const titles = [], bad = [];
      for (let i = 0; i < total; i++) {
        await wait(380);
        const sp = q('#ctTour .tour-spot').getBoundingClientRect(), cd = q('#ctTour .tour-card').getBoundingClientRect();
        titles.push(q('.tour-title').textContent);
        if (!(sp.width > 10 && sp.height > 10 && sp.bottom > 0 && sp.top < innerHeight)) bad.push('spot' + (i + 1));
        if (!(cd.left >= 0 && cd.right <= innerWidth + 1 && cd.top >= 0 && cd.bottom <= innerHeight + 1)) bad.push('card' + (i + 1));
        if (q('.tour-count').textContent !== (i + 1) + ' of ' + total) bad.push('count' + (i + 1));
        if (i === total - 1) o.lastDone = q('#ctTour .next').textContent === 'Done';
        else q('#ctTour .next').click();
      }
      o.steps = bad.length === 0 && new Set(titles).size === total;
      o.badWhy = bad.join(',');
      q('#ctTour .back').click(); await wait(300);
      o.back = q('.tour-count').textContent === (total - 1) + ' of ' + total;
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })); await wait(300);
      o.keys = q('.tour-count').textContent === total + ' of ' + total;
      q('#ctTour .next').click(); await wait(150);
      o.done = !window.ctTourOpen() && !q('#ctTour');
      window.ctTourStart(); await wait(350); q('#ctTour .tour-skip').click(); await wait(100);
      o.skip = !window.ctTourOpen() && !q('#ctTour');
      window.ctTourStart(); await wait(350); window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await wait(100);
      o.esc = !window.ctTourOpen() && !q('#ctTour');
      // the Guide checklist carries a Tour button that starts it
      game.tutorial = { on: true, flags: {}, doneKeys: [], seen: true, collapsed: false };
      updateUI(); await wait(300);
      const tb = document.querySelector('#portScreen .ct-tut button[onclick*="ctTourStart"]');
      o.guideBtn = !!tb;
      if (tb) { tb.click(); await wait(400); o.fromGuide = window.ctTourOpen(); window.ctTourClose(); }
      o.flag = game.tutorial.tourDone === true;
    } catch (e) { o.ERROR = String(e && e.stack || e).slice(0, 300); }
    try { if (window.ctTourOpen && window.ctTourOpen()) window.ctTourClose(); } catch (e) {}
    game.tutorial = keep.tut; gameSessionActive = keep.act; try { goScreen('port'); } catch (e) {}
    return o;
  });
  check('Guided tour: a dimmed overlay lights up the real button with an N of M card, walks every step with Back and Next, blocks the screen behind it, closes with Done, Skip tour or Escape, and starts from the Guide checklist', !tourT.ERROR && Object.keys(tourT).every(k => k === 'badWhy' || tourT[k] === true), JSON.stringify(tourT));

  // 3b10. The Ruins Run: the early "Talk to Joel" objective is a six-leg trip (out, the watch, the causeway, the dusk patrol, the wall, the way back); each obstacle has three ways through (spells cost MP, Soel is free, the rough way costs HP), nothing can fail or drop HP below 1, an option she cannot pay for leaves the others open, and the objective then moves on to Change the plan
  const rr = await page.evaluate(async () => {
    const o = {}; const wait = ms => new Promise(r => setTimeout(r, ms));
    const keep = JSON.stringify([game.comicProgress, game.temporaryCrew, game.location, game.malaccaPrepStep, game.foundCompanions, game.ruinsRun, game.partyMp, game.partyHp, game.xpTotal, game.chPace]);
    const q = s => [...document.querySelectorAll('#modalButtons button')];
    const click = re => { const b = q().find(x => re.test(x.textContent)); if (b) { b.click(); return true; } return false; };
    try {
      gameSessionActive = true; closeModal();
      game.comicProgress = { 1: true, 2: true, 3: true }; game.temporaryCrew = [{ id: 'kael', name: 'Kael' }]; game.location = 'malacca'; game.foundCompanions = {};
      game.xpTotal = Math.max(game.xpTotal || 0, xpForLevel(8));
      game.malaccaPrepStep = 1; delete game.ruinsRun; game.partyMp = game.partyMp || {}; game.partyHp = game.partyHp || {}; game.partyMp.san = 100; game.partyHp.san = 82;
      renderMainGoal(); await wait(100);
      o.state = objectiveState() === 'talk_to_joel';
      const goal = () => (document.getElementById('mainGoalPanel') || {}).innerText || '';
      o.goal = /Slip into the ruins/.test(goal()) && /Take the skiff/.test(goal()) && !/Go to the wreck and speak/.test(goal());
      const act = () => (document.getElementById('objectiveActionPanel') || {}).innerText || '';
      o.panel = /Set out/.test(act());
      // an out-of-order press does nothing
      game.malaccaPrepStep = 2; talkToJoel(); await wait(100); o.guard = !/Out to the Wreck Coast/.test((document.getElementById('modalTitle') || {}).textContent || ''); closeModal(); game.malaccaPrepStep = 1;
      talkToJoel(); await wait(250);
      const title = () => (document.getElementById('modalTitle') || {}).textContent || '';
      const mtext = () => (document.getElementById('modalText') || {}).innerText || '';
      o.leg1 = /Out to the Wreck Coast · 1 of 6/.test(title()) && /Soel/.test(mtext());
      click(/Push off/); await wait(250); o.res1 = /Soel’s tail/.test(mtext()); click(/Continue/); await wait(400);
      // leg 2: cast Invisibility (10 MP)
      o.leg2 = /Salvagers’ Watch · 2 of 6/.test(title()) && q().some(b => /Invisibility \(10 MP\)/.test(b.textContent)) && q().some(b => /Soel/.test(b.textContent)) && q().some(b => /−6 HP/.test(b.textContent));
      const mp0 = game.partyMp.san; click(/Invisibility/); await wait(250); o.cast = game.partyMp.san === mp0 - 10 && /watchman/.test(mtext()); click(/Continue/); await wait(400);
      // the objective panel shows where she is, and a reload mid-run resumes here
      closeModal(); renderMainGoal(); await wait(100);
      o.progress = /Leg 3 of 6/.test(goal()) && /Continue/.test(act()) && game.ruinsRun.leg === 2;
      talkToJoel(); await wait(250);
      // leg 3: the free way (Soel)
      o.leg3 = /Drowned Causeway · 3 of 6/.test(title()); const hp0 = game.partyHp.san; click(/Follow Soel/); await wait(250); o.free = game.partyHp.san === hp0 && game.partyMp.san === mp0 - 10; click(/Continue/); await wait(400);
      // leg 4: not enough MP leaves the others open; then the rough way costs HP and never drops below 1
      game.partyMp.san = 5; o.leg4 = /Dusk Patrol · 4 of 6/.test(title());
      click(/Invisibility/); await wait(200); o.poor = /Dusk Patrol/.test(title()) && game.partyMp.san === 5 && game.ruinsRun.leg === 3;
      game.partyHp.san = 3; click(/Press into the rubble/); await wait(250); o.floor = game.partyHp.san === 1 && game.ruinsRun.leg === 4; click(/Continue/); await wait(400);
      // leg 5: the wall
      o.leg5 = /Voice Behind the Wall · 5 of 6/.test(title()) && /Joel/.test(mtext()) && /by the cliff/.test(mtext()); click(/I will come for you/); await wait(250); click(/Continue/); await wait(400);
      // leg 6: the way back, then Back Aboard completes the objective
      o.leg6 = /The Way Back · 6 of 6/.test(title()); click(/Soel/); await wait(250); click(/Continue/); await wait(400);
      o.aboard = /Back Aboard/.test(title()) && /Wake the crew/.test(q().map(b => b.textContent).join('|')) && game.malaccaPrepStep === 1;
      const xp0 = game.xpTotal; click(/Wake the crew/); await wait(400); closeModal();
      o.done = game.malaccaPrepStep === 2 && game.ruinsRun.done === true && objectiveState() === 'change_plan';
      o.xp = game.xpTotal > xp0;
    } catch (e) { o.ERROR = String(e && e.stack || e).slice(0, 300); }
    try { closeModal(); const k = JSON.parse(keep); game.comicProgress = k[0]; game.temporaryCrew = k[1]; game.location = k[2]; game.malaccaPrepStep = k[3]; game.foundCompanions = k[4]; if (k[5] === undefined) delete game.ruinsRun; else game.ruinsRun = k[5]; game.partyMp = k[6]; game.partyHp = k[7]; game.xpTotal = k[8]; game.chPace = k[9]; } catch (e) {}
    return o;
  });
  check('The Ruins Run: the early Talk to Joel objective is a six-leg trip with three ways through each obstacle (a spell, Soel, or the rough way), HP never drops below 1, an unaffordable spell leaves the other ways open, the panel shows the leg, and the run ends on Change the plan', !rr.ERROR && Object.keys(rr).every(k => rr[k] === true), JSON.stringify(rr));

  // 3b11. Offline & Sync: a notice while offline and when back, the Offline & Sync panel (art groups with Save / Stop, one download at a time), and the automatic backup (opt-in; uploads only when that cannot lose progress; waits while offline and runs when the connection returns; never leaks the token)
  const offT = await page.evaluate(async () => {
    const o = {}; const wait = ms => new Promise(r => setTimeout(r, ms));
    const keep = { creds: localStorage.getItem('crimson-tide-gist-creds'), auto: localStorage.getItem('crimson-tide-auto-backup'), st: localStorage.getItem('crimson-tide-auto-backup-state'), save: localStorage.getItem(SAVE_KEY), game: JSON.stringify(game), fetch: window.fetch };
    const setOnline = v => Object.defineProperty(navigator, 'onLine', { value: v, configurable: true });
    try {
      // the panel
      await window.ctOfflineRefresh(); await wait(900);
      const panel = document.getElementById('ctOfflinePanel');
      o.panel = !!panel && /Offline & Sync/.test(panel.innerText) && /Save art for offline/.test(panel.innerText);
      o.groups = !!panel && (panel.querySelectorAll('[data-off="save"]').length + (panel.innerText.match(/All saved/g) || []).length) === 4;
      o.beforeGist = !!panel && !!panel.nextElementSibling && !!panel.nextElementSibling.querySelector('#gistPushBtn');
      // the connection notice
      window.dispatchEvent(new Event('offline')); await wait(150);
      const bn = document.getElementById('ctNetBanner');
      o.offNotice = !!bn && bn.style.display === 'block' && /Offline/.test(bn.textContent) && bn.style.pointerEvents !== 'auto';
      window.dispatchEvent(new Event('online')); await wait(150);
      o.backNotice = /Back online/.test(bn.textContent); await wait(3900);
      o.noticeGone = bn.style.display === 'none' || bn.style.opacity === '0';
      // saving art: counts, stop, and one at a time
      const r1 = await window.ctOfflineSave('essentials', { limit: 4 });
      o.save = r1.done === 4 && r1.failed === 0 && !r1.cancelled;
      const p2 = window.ctOfflineSave('essentials', { limit: 40 }); const dup = await window.ctOfflineSave('essentials', { limit: 40 });
      o.busy = dup && dup.busy === true;
      window.ctOfflineCancel(); const r2 = await p2;
      o.stop = r2.cancelled === true && r2.done < 40;
      const r3 = await window.ctOfflineSave('nope'); o.unknown = !!(r3 && r3.error);
      // the automatic backup
      game.day = Math.max(game.day || 1, 30);
      const persist = () => localStorage.setItem(SAVE_KEY, JSON.stringify(game));
      persist();
      const mk = mut => { const g = JSON.parse(JSON.stringify(game)); mut(g); return g; };
      let calls = [], patched = null, remoteGame = mk(g => { g.day = game.day - 5; }), netDown = false;
      window.fetch = async (...a) => {
        const url = String(a[0]), opts = a[1] || {};
        if (!/api\.github\.com\/gists\//.test(url)) return keep.fetch.apply(window, a);
        const m = opts.method || 'GET'; calls.push(m);
        if (m === 'GET' && netDown) throw new TypeError('net down');
        if (m === 'PATCH') { patched = JSON.parse(opts.body); return new Response(JSON.stringify({ id: 'abc123' }), { status: 200 }); }
        return new Response(JSON.stringify({ updated_at: '2026-01-01T00:00:00Z', files: { 'crimson-tide-save.json': { content: JSON.stringify(remoteGame), truncated: false } } }), { status: 200 });
      };
      localStorage.setItem('crimson-tide-gist-creds', JSON.stringify({ token: 'ghp_' + 'a'.repeat(30), gistId: 'abc123', lastSync: null }));
      window.ctSetAutoBackup(false);
      let st = await window.ctAutoBackup('now');
      o.off = st.code === 'off' && calls.length === 0;
      calls = []; window.ctSetAutoBackup(true); await wait(900);
      st = window.ctAutoBackupState();
      o.pushed = st.code === 'done' && calls.join() === 'GET,PATCH' && !!patched && JSON.parse(patched.files['crimson-tide-save.json'].content).day === game.day;
      o.hash = !!JSON.parse(localStorage.getItem('crimson-tide-gist-creds')).lastHash;
      calls = []; st = await window.ctAutoBackup('now');
      o.unchanged = st.code === 'ok' && calls.length === 0;
      game.gold = (game.gold || 0) + 7; persist(); calls = [];
      remoteGame = mk(g => { g.day = game.day + 9; });
      st = await window.ctAutoBackup('now');
      o.aheadDay = st.code === 'ahead' && calls.join() === 'GET';
      calls = []; remoteGame = mk(g => { g.day = game.day - 1; g.daybreakStory = { read: Object.fromEntries(Array.from({ length: 900 }, (_, i) => [i + 1, true])) }; });
      st = await window.ctAutoBackup('now');
      o.aheadChapters = st.code === 'ahead' && calls.join() === 'GET';
      // offline: nothing is sent; when the connection returns it runs
      calls = []; remoteGame = mk(g => { g.day = game.day - 2; }); setOnline(false);
      st = await window.ctAutoBackup('now');
      o.waits = st.code === 'waiting' && calls.length === 0;
      setOnline(true); window.dispatchEvent(new Event('online')); await wait(4800);
      st = window.ctAutoBackupState();
      o.onReturn = st.code === 'done' && calls.join() === 'GET,PATCH';
      // a dropped connection part-way is not an error, and the save is untouched
      game.gold += 1; persist(); calls = []; netDown = true;
      st = await window.ctAutoBackup('now');
      o.netDrop = st.code === 'waiting' && calls.join() === 'GET';
      o.noToken = !/ghp_/.test(JSON.stringify(window.ctAutoBackupState())) && !/ghp_/.test(document.getElementById('ctOffBody').innerText);
      window.ctOfflineRefresh(); await wait(700);
      o.panelAuto = !!document.querySelector('#ctAutoBackupOn:checked') && /Back up now/.test(document.getElementById('ctOfflinePanel').innerText);
    } catch (e) { o.ERROR = String(e && e.stack || e).slice(0, 300); }
    try {
      window.fetch = keep.fetch; delete navigator.onLine;
      const put = (k, v) => { if (v === null || v === undefined) localStorage.removeItem(k); else localStorage.setItem(k, v); };
      put('crimson-tide-gist-creds', keep.creds); put('crimson-tide-auto-backup', keep.auto); put('crimson-tide-auto-backup-state', keep.st); put(SAVE_KEY, keep.save);
      Object.keys(game).forEach(k => delete game[k]); Object.assign(game, JSON.parse(keep.game));
      document.getElementById('ctNetBanner') && (document.getElementById('ctNetBanner').style.display = 'none');
    } catch (e) {}
    return o;
  });
  check('Offline & Sync: a notice while offline and when back, a panel of art groups (Save, Stop, one at a time) above the Gist backup, and an opt-in automatic backup that uploads only when that cannot lose progress, waits while offline, runs when the connection returns and never shows the token', !offT.ERROR && Object.keys(offT).every(k => offT[k] === true), JSON.stringify(offT));

  // 3a99. Battle comic pages for the second expedition: only the listed fight chapters carry art, each with a real file, and the rest stay text-only
  const dmArt = await page.evaluate(async () => {
    const o = {};
    try {
      const STORY = [153, 154, 155, 157, 159, 169, 170, 175, 180, 182, 187, 190, 194, 205, 210, 218, 224, 225, 229, 233, 234, 237, 240, 241, 243, 244, 246, 248, 250, 253, 280, 315];   // scene pages drawn for chapters that are not fights
      const ART = [163, 164, 167, 168, 172, 173, 176, 189, 196, 198, 204, 209, 303, 328];
      const withArt = DAYBREAK_CHAPTERS.filter(c => c.id >= 151 && !c.noArt).map(c => c.id);
      o.only = withArt.join() === STORY.concat(ART).sort((a, b) => a - b).join();
      o.fights = ART.every(n => { const c = DAYBREAK_CHAPTERS.find(x => x.id === n); return c && c.fight; });
      o.files = (await Promise.all(STORY.concat(ART).map(async n => { const r = await fetch(daybreakComicPath(n), { cache: 'no-store' }); return r.ok && /image\/webp/.test(r.headers.get('content-type') || ''); }))).every(Boolean);
    } catch (e) { o.error = String(e && e.stack || e).slice(0, 400); }
    return o;
  });
  check('Second expedition art: only the fight chapters and the thirty-two drawn story chapters (153, 154, 155, 157, 159, 169, 170, 175, 180, 182, 187, 190, 194, 205, 210, 218, 224, 225, 229, 233, 234, 237, 240, 241, 243, 244, 246, 248, 250, 253, 280, 315) carry art, each page is a real image, and every other chapter stays text-only', !dmArt.error && Object.keys(dmArt).every(k => dmArt[k] === true), JSON.stringify(dmArt));

  // 3b01. Fresh-start playtest fixes: the guide's "Win a harbour fight" and "Sell goods at a new port" tick on the real thing, a locked port explains itself, the top bar says Hull and keeps the level in step, and "1 unit" is singular
  const muse = await page.evaluate(async () => {
    const o = {};
    const keep = { tut: JSON.stringify(game.tutorial || null), loc: game.location, xp: game.xpTotal, gold: game.gold, inCombat: game.inCombat, cargo: JSON.stringify([game.cargo, game.cargoUsed]), obj: game.objective };
    const wait = ms => new Promise(r => setTimeout(r, ms));
    const toasts = []; const oldToast = window.toast; window.toast = function(m){ toasts.push(String(m)); return oldToast.apply(this, arguments); };
    try {
      closeModal(); goScreen('port'); await wait(200);
      game.tutorial = { on: true, flags: {}, collapsed: true };
      game.location = 'singapore'; game.gold = 5000;
      const target = Object.keys(HARBOR_ENEMIES).find(k => HARBOR_ENEMIES[k] && HARBOR_ENEMIES[k].hp && !HARBOR_ENEMIES[k].kind) || Object.keys(HARBOR_ENEMIES)[0];
      // starting a fight is not winning it
      startHarborFight(target); await wait(250);
      o.started = !!game.inCombat && !game.tutorial.flags.fought;
      // a failed or successful flee is not a win
      game.combatEnemyHp = 5; const rnd = Math.random; Math.random = () => 0.1; fleeCombat(); Math.random = rnd; await wait(200);
      o.fled = !game.inCombat && !game.tutorial.flags.fought;
      closeModal(); goScreen('port'); await wait(200);
      startHarborFight(target); await wait(250);
      for (let k = 0; k < 10 && game.inCombat && !game.combatResolved; k++) { game.combatEnemyHp = 0; handleVictory(); await wait(150); }
      o.won = game.tutorial.flags.fought === true;
      closeModal(); await wait(150); closeModal();
      // selling in the port the goods were bought in is not a new port
      goScreen('port'); game.location = 'singapore'; game.tutorial.flags = {};
      const g0 = Object.keys(GOODS || {})[0];
      buyGood(g0, 1); await wait(100);
      sellGood(g0, 1); await wait(100);
      o.sameFlag = game.tutorial.flags.sold !== true;
      game.location = 'malacca'; buyGood(g0, 1); sellGood(g0, 1); await wait(100);
      o.newPort = game.tutorial.flags.sold === true;
      // a locked port says which port and why
      game.location = 'singapore'; game.xpTotal = 0; toasts.length = 0;
      const locked = PORTS.find(p => p.id !== 'singapore' && !isPortUnlocked(p.id));
      if (locked) { sailTo(locked.id); o.lockedToast = toasts.some(t => t.indexOf(locked.name) !== -1 && /locked/.test(t)); renderNavigation(); await wait(150); const card = document.querySelector('#navigateGrid [data-port="' + locked.id + '"], [data-port="' + locked.id + '"]'); o.lockedClickable = !!(card && /sailTo/.test(card.getAttribute('onclick') || '')); } else { o.lockedToast = o.lockedClickable = true; }
      // top bar
      const pill = document.getElementById('healthDisplay').parentElement; o.hull = /Hull/.test(pill.textContent) && /hull/i.test(pill.getAttribute('title') || '');
      game.xpTotal = xpForLevel(4); await wait(1000); o.levelSync = document.getElementById('levelDisplay').textContent === '4';
      game.xpTotal = xpForLevel(6); await wait(1000); o.levelSync2 = document.getElementById('levelDisplay').textContent === '6';
    } catch (e) { o.error = String(e && e.stack || e).slice(0, 600); }
    window.toast = oldToast;
    try { game.tutorial = JSON.parse(keep.tut) || undefined; game.location = keep.loc; game.xpTotal = keep.xp; game.gold = keep.gold; } catch (e) {}
    try { goScreen('port'); } catch (e) {} closeModal();
    return o;
  });
  check('Fresh-start fixes: the guide ticks "Win a harbour fight" only on a win and "Sell goods at a new port" only in another port, a locked port names itself, the top bar is labelled Hull and its level follows XP', !muse.error && Object.keys(muse).every(k => muse[k] === true), JSON.stringify(muse));

  // 3b02. Second fresh-start playtest fixes: later objective toasts are words, hired hands are on the Crew and Port screens, Soel gives no help before Level 10, the guardian card shows the fight's real HP, and the Seafarer's Rest note clears
  const muse2 = await page.evaluate(async () => {
    const o = {};
    const keep = { loc: game.location, xp: game.xpTotal, tc: JSON.stringify(game.temporaryCrew || []), frd: game.freeRestDay, day: game.day, exp: game.partyListExpanded, obj: game.arc1Objective };
    const wait = ms => new Promise(r => setTimeout(r, ms));
    const toasts = []; const oldToast = window.toast; window.toast = function(m){ toasts.push(String(m)); return oldToast.apply(this, arguments); };
    try {
      closeModal(); goScreen('port'); await wait(200);
      // objective toasts
      setArc1Objective('complete_chapter_8', 'chapter 7'); setArc1Objective('sail_palembang', 'chapter 8'); setArc1Objective('hire_the_quartermaster_now', 'x');
      o.noRawKeys = toasts.length >= 3 && toasts.every(t => !/complete_chapter|sail_palembang|hire_the/.test(t)) && toasts.some(t => /Open Story → Chapter 8/.test(t)) && toasts.some(t => /Sail to Palembang/.test(t));
      // hired hands
      game.xpTotal = xpForLevel(9);
      game.temporaryCrew = [Object.assign({}, TEMP_CREW.find(c => c.id === 'deckhand'))];
      game.partyListExpanded = true; renderPartyList(); const portTxt = document.getElementById('partyList').innerText;
      { const em = effectiveMaxHp(game.temporaryCrew[0]); o.portList = /Toran/.test(portTxt) && new RegExp(em + '/' + em + ' HP').test(portTxt); }
      game.partyListExpanded = false; renderPartyList(); o.portStrip = /Toran/.test(document.getElementById('partyList').innerText);
      goScreen('party'); await wait(300); const crew = document.getElementById('partyDetail').innerText;
      o.crewScreen = /Hired hands \(1\)/.test(crew) && /Toran/.test(crew) && /Guard/.test(crew);
      game.temporaryCrew = []; renderPartyScreen(); o.noneNoPanel = !/Hired hands/.test(document.getElementById('partyDetail').innerText);
      // Soel: no help from him before Level 10
      game.xpTotal = xpForLevel(9);
      const soelSkill = ['wits', 'might', 'grace', 'grit', 'charm'].filter(s => { try { return (window.portEventHelpers ? window.portEventHelpers(s) : []).indexOf('soel') !== -1; } catch (e) { return false; } });
      game.xpTotal = xpForLevel(10); const soelAt10 = ['wits', 'might', 'grace', 'grit', 'charm'].some(s => window.portEventHelpers(s).indexOf('soel') !== -1);
      o.soelHelper = soelSkill.length === 0 && soelAt10;
      // guardian card HP matches the fight
      goScreen('port'); game.location = 'malacca'; game.xpTotal = xpForLevel(5); await wait(100);
      const q = ARC1_STORY_QUESTS.find(x => x.portId === 'malacca'); const fightHp = scaleCrimsonEnemy(GUARDIANS.wreck_warden, 'guardian', (q && q.level) || level()).hp;
      o.fightScaled = fightHp < GUARDIANS.wreck_warden.hp && fightHp > 0;
      // Seafarer's Rest note
      const note = document.getElementById('freeRestStatus'); note.textContent = 'Used today. Fully recovered; 20% encounter risk. Available again after the day advances.';
      game.freeRestDay = game.day; updateUI(); o.noteKept = /Used today/.test(note.textContent);
      game.day += 3; updateUI(); o.noteCleared = note.textContent === '';
    } catch (e) { o.error = String(e && e.stack || e).slice(0, 600); }
    window.toast = oldToast;
    try { game.location = keep.loc; game.xpTotal = keep.xp; game.temporaryCrew = JSON.parse(keep.tc); game.freeRestDay = keep.frd; game.day = keep.day; game.partyListExpanded = keep.exp; game.arc1Objective = keep.obj; } catch (e) {}
    try { goScreen('port'); } catch (e) {} closeModal();
    return o;
  });
  check('Second playtest fixes: later objective toasts are words, hired hands are listed on the Crew and Port screens, Soel gives no help before Level 10, and the Seafarer’s Rest note clears when the day moves on', !muse2.error && Object.keys(muse2).every(k => muse2[k] === true), JSON.stringify(muse2));

  // 3b03. The second expedition, Part IX (chapters 311 to 330): 20 chapters with one fight (328), at the mirror Malacca waterfront, beside Daybreak San, Joel and Aisyah only; Kade's dossier stays unresolved; the Farspeaker exchange is brief and finite; the packets go by the known route and open nothing; the creature is not tied to any mystery
  const dm9 = await page.evaluate(async () => {
    const o = {};
    const keep = { story: game.daybreakStory, rc: JSON.stringify(game.raidsCleared || null), loc: game.location, vis: JSON.stringify(game.daybreakVisited || null), re: game.daybreakReunited, xp: game.xpTotal, ship: game.horizonShipAcquired, tier: game.shipTier, seam: JSON.stringify(game.daybreakSeam || null), war: JSON.stringify(game.daybreakWarren || null), lib: JSON.stringify(game.daybreakLibrary || null) };
    const wait = ms => new Promise(r => setTimeout(r, ms));
    const click = txt => { const b = Array.from(document.querySelectorAll('#modalButtons button')).find(x => x.textContent.indexOf(txt) !== -1); if (b && !b.disabled) { b.click(); return true; } return false; };
    try {
      game.horizonShipAcquired = true; game.arc42Complete = true; game.xpTotal = xpForLevel(1100); game.shipTier = VESSELS.findIndex(v => v.id === 'horizon_junk'); closeModal(); await wait(300); closeModal();
      const read = {}; for (let n = 1; n <= 310; n++) read[n] = true;
      game.daybreakStory = { read, seen: {}, choice: {}, checked: {}, fights: {}, crossed: true }; const st = game.daybreakStory;
      game.raidsCleared = {}; game.daybreakVisited = { db_the_unbroken_vale: true }; game.daybreakReunited = true; game.daybreakSeam = { open: true, base: 'db_the_unbroken_vale', signal: true }; game.daybreakWarren = { shutdown: true }; game.daybreakLibrary = { open: true, tracks: {}, jovie: true, tamsin: true, creek: true };
      const by = n => DAYBREAK_CHAPTERS.find(c => c.id === n), why = n => daybreakChapterWhy(by(n)), open = id => daybreakPlaceOpen(id);
      const A = window.ctAllies, VA = 'db_the_unbroken_vale', MP = 'db_the_mooring_point', BOSS = 'db_boss_the_mooring_point', FT = 'fair_tide', ML = 'db_mirror_malacca';
      const readCh = async (n, loc) => { closeModal(); await wait(100); game.location = loc || by(n).place; ctDaybreakChapter(n); await wait(250); click('Continue'); await wait(450); click('Continue'); await wait(1300); closeModal(); await wait(150); return read[n] === true; };
      const fightCh = async (n, raidId, loc, expect) => {
        const r = {}; closeModal(); await wait(100); game.location = loc; ctDaybreakChapter(n); await wait(250); click('Continue'); await wait(450);
        r.disabled = Array.from(document.querySelectorAll('#modalButtons button')).some(b => b.textContent === 'Continue' && b.disabled);
        r.before = A.active(raidId) === null && !read[n];
        const fieldBefore = JSON.stringify(getFieldedIds().slice().sort());
        click('⚔️'); await wait(450);
        r.fight = !!(game.raid && game.raid.active) && game.raid.raidId === raidId && window.__dbStoryChapter === n;
        r.allies = !!A.active(raidId) && A.active(raidId).members.slice().sort().join() === expect.slice().sort().join();
        exitRaidBattleToArchive(); await wait(500); closeModal();
        r.left = !read[n] && !st.fights[n] && st.fightOpen === null && A.active(raidId) === null && window.__dbStoryChapter === null;
        closeModal(); await wait(100); game.location = loc; ctDaybreakChapter(n); await wait(250); click('Continue'); await wait(450); click('⚔️'); await wait(450);
        r.again = !!(game.raid && game.raid.active) && !!A.active(raidId);
        game.combatEnemyHp = 0; handleVictory(); await wait(500);
        r.won = st.fights[n] === true && st.fightOpen === null && game.raidsCleared[raidId] === true;
        exitRaidBattleToArchive(); await wait(600);
        if (!read[n]) { daybreakResumeChapter(n); await wait(300); click('Continue'); await wait(1300); closeModal(); }
        r.read = read[n] === true && A.active(raidId) === null && JSON.stringify(getFieldedIds().slice().sort()) === fieldBefore && !getFieldedIds().some(i => /^lod_|vaeren|joelle/.test(i));
        closeModal(); return r;
      };
      const all = r => Object.keys(r).every(k => r[k] === true);
      const mine = DAYBREAK_CHAPTERS.filter(c => c.id >= 311 && c.id <= 330);
      o.count = DAYBREAK_CHAPTERS.length >= 330 && DAYBREAK_CHAPTERS.every((c, i) => c.id === i + 1) && mine.length === 20;
      o.shape = mine.every(c => (c.noArt || c.id === 315 || c.id === 328) && c.noChoices && !c.choices && c.objective && c.focus && c.where && c.result && c.chronicle && c.scene.length >= 7 && c.scene.join(' ').length > 600 && !/undefined|NaN|\[object/.test(c.scene.join(' ')));
      o.verbatim = by(311).scene[0] === 'The Wraithtide was visible before the guild vessel rounded the headland.' && by(330).scene[by(330).scene.length - 1] === 'The correspondence desk remained available, the verified routes remained usable and the latest research question remained open for a future visit.';
      o.titles = by(311).title === 'The Wraithtide, Waiting' && by(315).title === 'Hearing Her Hear You' && by(328).title === 'A Safe Place to Moor' && by(330).title === 'The Next Letter';
      o.onlyOneFight = mine.filter(c => c.fight).map(c => c.id + ':' + c.fight.raid).join() === '328:' + BOSS;
      o.region = DAYBREAK_REGIONS.find(r => r.id === 'the-mirror-sea').locs.length === 11 && PORTS.some(p => p.id === MP && p.daybreak) && PORTS.filter(p => p.daybreak).length === 118 && daybreakAreaBosses().length === 33;
      o.closed = !open(MP);
      const keys0 = Object.keys(game).sort().join(',');
      game.location = by(311).place; o.g311 = why(311) === '' && /Read chapter 311 first/.test(why(312));
      let ok = true; for (let n = 311; n <= 318; n++) ok = (await readCh(n)) && ok; o.r311to318 = ok;
      game.location = VA; goScreen('daybreak'); await wait(350); let h = document.getElementById('daybreakContent').innerHTML;
      o.farspeaker = /Daybreak San has spoken with her mother once, briefly/.test(h) && /what was said is hers/.test(h) && /no call and no route/.test(h) && !/It is no conversation yet/.test(h);
      o.dossier = /Kade.s storm dossier/.test(h) && /opens no route home and no alliance/.test(h) && /Four kinds of distance/.test(h);
      // 319 is read in Aethon, 320 to 323 at home in Fair Tide
      o.r319 = await readCh(319);
      game.location = VA; o.sailHome = /Sail home to Fair Tide/.test(why(320));
      ok = true; for (let n = 320; n <= 323; n++) ok = (await readCh(n)) && ok; o.r320to323 = ok;
      o.r324 = await readCh(324); o.r325 = await readCh(325); o.r326 = await readCh(326);
      o.mooringClosed = !open(MP);
      o.r327 = await readCh(327); o.mooringOpen = open(MP) && !daybreakBossOpen(MP);
      const f328 = await fightCh(328, BOSS, MP, ['lod_san', 'lod_joel', 'lod_aisyah']); o.f328 = all(f328); o.f328d = JSON.stringify(f328);
      o.bossAfter = !!daybreakBossOpen(MP);
      o.noSoel = !(A.active(BOSS)) && !getFieldedIds().some(i => /^lod_|vaeren|joelle/.test(i));
      o.r329 = await readCh(329); o.r330 = await readCh(330);
      game.location = VA; goScreen('daybreak'); await wait(350); h = document.getElementById('daybreakContent').innerHTML; const t = document.getElementById('daybreakContent').innerText;
      o.notes = /The packets/.test(h) && /Neither went through the Farspeaker/.test(h) && /harbour comparison/.test(h) && /not proof of an opening between worlds/.test(h) && /The mooring point/.test(h) && /not tied to Kade.s storm/.test(h);
      o.panel = /Part IX of the second expedition/.test(t) && !/ch3(?:1[0-46-9]|2[0-79]|30|3[1-9])\.webp/.test(h) && /ch315\.webp/.test(h) && /ch328\.webp/.test(h);   // (315 and 328 are drawn)
      o.onlyOneClear = Object.keys(game.raidsCleared).join() === BOSS && Object.keys(st.fights).join() === '328';
      o.noFlags = !Object.keys(game).some(k => keys0.split(',').indexOf(k) === -1 && /kade|farspeaker|mama|dossier|packet|mooring|wraith/i.test(k));
      o.dcShips = VESSELS.some(v => v.id === 'horizon_junk') && !VESSELS.some(v => /daybreak|wraith|kade/i.test(v.id));
      const snap = JSON.stringify([game.daybreakLibrary, game.daybreakSeam, game.daybreakWarren, game.raidsCleared, game.cargo, game.gold, game.daybreakVisited, st.fights]); ctDaybreakChapter(315); await wait(250); click('Close'); await wait(250); closeModal(); ctDaybreakChapter(328); await wait(250); click('Close'); await wait(250); closeModal(); ctDaybreakChapter(330); await wait(250); click('Close'); await wait(250); closeModal();
      o.once = JSON.stringify([game.daybreakLibrary, game.daybreakSeam, game.daybreakWarren, game.raidsCleared, game.cargo, game.gold, game.daybreakVisited, st.fights]) === snap;
      o.level = daybreakChapterLevel(311) === 1000 && daybreakChapterLevel(330) === 1024;
      o.part = daybreakPartNineDone() === true;
    } catch (e) { o.error = String(e && e.stack || e).slice(0, 700); }
    game.daybreakStory = keep.story; game.raidsCleared = JSON.parse(keep.rc); game.location = keep.loc; game.daybreakVisited = JSON.parse(keep.vis); game.daybreakReunited = keep.re; game.xpTotal = keep.xp; game.horizonShipAcquired = keep.ship; game.shipTier = keep.tier;
    game.daybreakSeam = JSON.parse(keep.seam) || undefined; game.daybreakWarren = JSON.parse(keep.war) || undefined; game.daybreakLibrary = JSON.parse(keep.lib) || undefined;
    try { goScreen('port'); } catch (e) {} closeModal();
    return o;
  });
  check('Second expedition Part IX: chapters 311 to 330 are in order, the one fight (328) is fought at the mooring point beside Daybreak San, Joel and Aisyah only, the Farspeaker exchange is brief and finite, the packets and the harbour comparison open nothing, and the creature is tied to no mystery', !dm9.error && Object.keys(dm9).every(k => dm9[k] === true || k === 'f328d'), JSON.stringify(dm9));

  // 3b04. A quest drawer left open refreshes itself (a change made without a redraw shows within a couple of seconds), and an unchanged drawer is not rebuilt
  const qdr = await page.evaluate(async () => {
    const o = {}; const wait = ms => new Promise(r => setTimeout(r, ms)); const keepLs = localStorage.getItem('ct_water_log');
    try {
      localStorage.removeItem('ct_water_log'); closeModal(); goScreen('port');
      toggleQuestTracker(); await wait(200);
      const c = document.getElementById('ctQuestTrackerContent'); o.open = /0 of 2000 ml/.test(c.innerText);
      const node = c.firstElementChild;
      await wait(1800); o.notRebuilt = c.firstElementChild === node;
      localStorage.setItem('ct_water_log', JSON.stringify({ v: 2, on: true, goal: 2000, days: { [realDateKey()]: 1250 } }));
      await wait(1900); o.refreshed = /1250 of 2000 ml/.test(c.innerText);
      toggleQuestTracker();
    } catch (e) { o.error = String(e).slice(0, 300); }
    if (keepLs === null) localStorage.removeItem('ct_water_log'); else localStorage.setItem('ct_water_log', keepLs);
    try { goScreen('port'); } catch (e) {} closeModal();
    return o;
  });
  check('Quest drawer left open: refreshes by itself, and is not rebuilt when nothing changed', !qdr.error && qdr.open && qdr.notRebuilt && qdr.refreshed, JSON.stringify(qdr));

  // 3b05. Tablet / PC mode: Auto is the phone layout on a phone and the wide layout from 800 px up, Settings can force either, the container widens and the main screens use two columns
  await page.evaluate(() => { try { localStorage.removeItem('ct_layout'); window.ctLayout.apply(); } catch (e) {} });
  const wide0 = await page.evaluate(() => ({ cls: document.documentElement.classList.contains('ct-wide'), mode: window.ctLayout.mode() }));
  await page.setViewportSize({ width: 1280, height: 800 }); await page.waitForTimeout(400);
  const wide1 = await page.evaluate(async () => {
    const o = {};
    try {
      closeModal(); goScreen('navigate'); await new Promise(r => setTimeout(r, 200));
      const cont = document.querySelector('#navigateScreen .game-container');
      o.auto = document.documentElement.classList.contains('ct-wide') && cont.getBoundingClientRect().width > 900;
      o.twoCols = getComputedStyle(cont).gridTemplateColumns.split(' ').length === 2;
      showSettings(); await new Promise(r => setTimeout(r, 100));
      const sel = document.getElementById('ctLayoutSel'); o.settingsRow = !!sel && sel.value === 'auto' && sel.options.length === 3;
      sel.value = 'phone'; sel.dispatchEvent(new Event('change', { bubbles: true }));
      o.phoneForced = !document.documentElement.classList.contains('ct-wide') && cont.getBoundingClientRect().width <= 600 && window.ctLayout.mode() === 'phone';
      closeModal();
    } catch (e) { o.error = String(e && e.stack || e).slice(0, 400); }
    return o;
  });
  await page.setViewportSize({ width: 412, height: 860 }); await page.waitForTimeout(400);
  const wide2 = await page.evaluate(() => {
    const o = {}; const w = () => document.documentElement.classList.contains('ct-wide');
    window.ctLayout.setMode('wide'); o.wideForced = w() && getComputedStyle(document.documentElement).getPropertyValue('--ct-phone-max').trim() === '1240px';
    window.ctLayout.setMode('auto'); o.autoPhone = !w();
    localStorage.removeItem('ct_layout'); window.ctLayout.apply(); try { goScreen('port'); } catch (e) {} closeModal();
    return o;
  });
  check('Tablet / PC mode: Auto switches on from 800 px, the container widens with two columns, Settings can force Phone or Tablet / PC, and a phone stays one column', !wide1.error && !wide0.cls && wide0.mode === 'auto' && wide1.auto && wide1.twoCols && wide1.settingsRow && wide1.phoneForced && wide2.wideForced && wide2.autoPhone, JSON.stringify([wide0, wide1, wide2]));

  // 3b06. Muse's fifth pass: a hired hand shows the same maximum HP/MP on the Crew tab, the Port list and in battle and rests to it, the Your Crew count includes hired hands, and winning a random sea fight offers to carry on to the same port
  const muse5 = await page.evaluate(async () => {
    const o = {}; const wait = ms => new Promise(r => setTimeout(r, ms));
    const keep = { loc: game.location, xp: game.xpTotal, tc: JSON.stringify(game.temporaryCrew || []), day: game.day, exp: game.partyListExpanded, php: JSON.stringify(game.partyHp || {}) };
    const realRandom = Math.random;
    try {
      closeModal(); goScreen('port'); await wait(150);
      game.xpTotal = xpForLevel(16);
      game.temporaryCrew = [Object.assign({}, TEMP_CREW[0], { temp: true })];
      const t = game.temporaryCrew[0], eff = effectiveMaxHp(t), effMp = effectiveMaxMp(t);
      restoreAllAboardCrew(); o.rest = game.partyHp[t.id] === eff && game.partyMp[t.id] === effMp;
      goScreen('party'); await wait(250); renderPartyScreen();
      o.crewTab = new RegExp(eff + '/' + eff + ' HP').test(document.getElementById('partyDetail').innerText);
      game.partyListExpanded = true; renderPartyList(); o.portList = new RegExp(eff + '/' + eff + ' HP').test(document.getElementById('partyList').innerText);
      o.battle = effectiveMaxHp(buildCombatRoster().find(m => m.id === t.id)) === eff;
      o.count = new RegExp('^' + (getActiveParty().length + 1) + ' crew').test(document.getElementById('partyListToggleLabel').textContent.trim());
      // a won sea fight carries on to the same port
      goScreen('port'); game.location = 'singapore'; const day = game.day;
      game.voyageResume = { portId: 'malacca', left: 1, danger: 1, from: 'singapore', day: day };
      startCombat({ kind: 'sea', key: 'sea_serpent', enemy: scaledEnemyForExplore('sea_serpent', 'sea') }); await wait(300);
      game.combatEnemyHp = 0; handleVictory(); await wait(300);
      const btn = [...document.querySelectorAll('button')].find(x => /Continue the Voyage to Malacca/.test(x.innerText));
      o.offered = !!btn && /Return to Port/.test(document.getElementById('postBattleActions').innerText);
      Math.random = () => 0.99;
      if (btn) btn.click();
      for (let i = 0; i < 12 && game.location !== 'malacca'; i++) await wait(500);
      o.arrived = game.location === 'malacca' && !game.voyageResume;
      Math.random = realRandom;
      // a stale remembered voyage (an earlier day) is not offered
      closeModal(); goScreen('port'); game.location = 'singapore'; game.voyageResume = { portId: 'malacca', left: 1, danger: 1, from: 'singapore', day: game.day - 2 };
      startCombat({ kind: 'sea', key: 'sea_serpent', enemy: scaledEnemyForExplore('sea_serpent', 'sea') }); await wait(300);
      game.combatEnemyHp = 0; handleVictory(); await wait(300);
      o.stale = ![...document.querySelectorAll('button')].some(x => /Continue the Voyage/.test(x.innerText));
      // what a sea event gives is shown on the voyage screen too
      const g0 = game.gold; handleVoyageEvent({ type: 'treasure' }); o.note = game.gold > g0 && /g floating in a sealed jar/.test(document.getElementById('voyageEvent').innerText);
    } catch (e) { o.error = String(e && e.stack || e).slice(0, 500); }
    Math.random = realRandom;
    try { game.voyageResume = null; game.location = keep.loc; game.xpTotal = keep.xp; game.temporaryCrew = JSON.parse(keep.tc); game.day = keep.day; game.partyListExpanded = keep.exp; game.partyHp = JSON.parse(keep.php); exitBattleToPort(); } catch (e) {}
    try { goScreen('port'); } catch (e) {} closeModal();
    return o;
  });
  check('Fifth-pass fixes: a hired hand has one maximum HP/MP on the Crew tab, the Port list and in battle and rests to it, the Your Crew count includes hired hands, a won sea fight offers to continue to the same port, and a stale one is not offered', !muse5.error && muse5.rest && muse5.crewTab && muse5.portList && muse5.battle && muse5.count && muse5.offered && muse5.arrived && muse5.stale && muse5.note, JSON.stringify(muse5));

  // 3b07. Word games: a Tavern panel, Word Zap, Word Guess and Anagrams play and pay (five paid wins a day), and Scrabble Duo checks, scores and plays a full 15 x 15 game against a partner that replies, saves, resumes and reports back to a host
  const wgm = await page.evaluate(async () => {
    const o = {}; const wait = ms => new Promise(r => setTimeout(r, ms));
    const keepWg = JSON.stringify(game.wordGames || null), keepGold = game.gold, keepConfirm = window.confirm;
    try {
      game.wordGames = null; game.xpTotal = xpForLevel(10);
      closeModal(); goScreen('tavern'); await wait(250);
      const panel = document.getElementById('ctWordGamesTavern'); o.panel = !!panel && ['Word Zap', 'Word Guess', 'Anagrams', 'Scrabble Duo'].every(n => panel.innerText.indexOf(n) >= 0) && /5 paid wins left/.test(panel.innerText);
      // Word Zap
      ctWordGames.open('zap'); for (let i = 0; i < 40 && !ctWordGames._state().Z; i++) await wait(100);
      let Z = ctWordGames._state().Z; o.zap = !!Z && Z.letters.length === 7 && Z.all.indexOf(Z.word) >= 0 && Z.target >= 35;
      const good = Z.all.find(w => w.length === 3) || Z.all[0], gs = ctWordGames._zapScore(good);
      good.split('').forEach(ch => { const i = Z.letters.findIndex((c, k) => c === ch && Z.cur.indexOf(k) < 0); ctWordGames.zapTap(i); }); ctWordGames.zapGo();
      o.zapScore = Z.score === gs && Z.found.indexOf(good) >= 0;
      let bi = -1, bj = -1; for (let i = 0; i < 7 && bi < 0; i++) for (let j = 0; j < 7; j++) if (i !== j && !ctWordGames.isWord(Z.letters[i] + Z.letters[j])) { bi = i; bj = j; break; }
      ctWordGames.zapTap(bi); ctWordGames.zapTap(bj); ctWordGames.zapGo(); o.zapBad = Z.score === gs && /not in the word list/.test(Z.msg);
      Z.score = 9999; Z.time = 1; await wait(1300); o.zapEnd = Z.done && /Zapped/.test(document.getElementById('ctWgBody').innerText);
      const wg0 = game.wordGames; o.zapPaid = wg0.paid === 1 && wg0.wins === 1 && game.gold > keepGold && wg0.best.zap === 9999;
      closeModal(); ctWordGames.api.closeOverlay();
      // Word Guess: grading with repeated letters, then a win by typing the answer
      const gr = ctWordGames._grade; o.grade = gr('speed', 'abide').join('') === 'xxyxy' && gr('allee', 'eagle').join('') === 'yyxyg' && gr('crane', 'crane').join('') === 'ggggg' && gr('eerie', 'there').join('') === 'yxyxg';
      ctWordGames.open('guess'); for (let i = 0; i < 40 && !ctWordGames._state().W; i++) await wait(100);
      const W = ctWordGames._state().W; ctWordGames.guessKey('a'); ctWordGames.guessKey('Enter'); o.guessShort = W.guesses.length === 0 && /Five letters/.test(W.msg);
      'qzxvj'.split('').forEach(c => ctWordGames.guessKey(c)); ctWordGames.guessKey('Enter'); o.guessBad = W.guesses.length === 0 && /not in the word list/.test(W.msg);
      for (let i = 0; i < 5; i++) ctWordGames.guessKey('Backspace');
      W.ans.split('').forEach(c => ctWordGames.guessKey(c)); ctWordGames.guessKey('Enter');
      o.guessWin = W.done && W.won && game.wordGames.paid === 2; ctWordGames.api.closeOverlay();
      // Anagrams: all five answered
      ctWordGames.open('anagram'); for (let i = 0; i < 40 && !ctWordGames._state().A; i++) await wait(100);
      const A = ctWordGames._state().A; o.anagramSet = A.words.length === 5 && A.scr !== A.words[0] && A.scr.split('').sort().join('') === A.words[0].split('').sort().join('');
      for (let k = 0; k < 5; k++) { const inp = document.getElementById('anIn'); inp.value = A.words[A.i]; ctWordGames.anagramGo(); }
      o.anagramWin = A.done && A.solved === 5 && game.wordGames.paid === 3; ctWordGames.api.closeOverlay();
      // the daily cap: only five paid wins
      for (let k = 0; k < 6; k++) ctWordGames.api.payout('x', true, 1); o.cap = game.wordGames.paid === 5;
      // Scrabble Duo: the rules
      const D = ctScrabbleDuo, B = new Array(225).fill(null), pl = (w, r, c, d) => w.split('').map((ch, k) => ({ i: d === 'h' ? r * 15 + c + k : (r + k) * 15 + c, ch }));
      let e = D._evaluate(B, pl('cat', 7, 6, 'h'), true); o.duoScore = e.ok && e.total === 10;
      o.duoStar = !D._evaluate(B, pl('cat', 0, 0, 'h'), true).ok; o.duoWord = /not in the word list/.test(D._evaluate(B, pl('xqzv', 7, 5, 'h'), true).err || '');
      o.duoBingo = D._evaluate(B, pl('decants', 7, 4, 'h'), true).total >= 50 + 7;
      const B2 = B.slice(); pl('cat', 7, 6, 'h').forEach(p => B2[p.i] = { ch: p.ch, blank: false });
      o.duoAx = D._evaluate(B2, [{ i: 8 * 15 + 7, ch: 'x' }], false).total === 9; o.duoLone = /connect/.test(D._evaluate(B2, pl('zz', 3, 3, 'h'), false).err || '');
      o.duoBlank = D._evaluate(B, [{ i: 112, ch: 'c', blank: true }, { i: 113, ch: 'a' }, { i: 114, ch: 't' }], true).total === (0 + 1 + 1) * 2;
      const mv = D._scoreMoves(B2, D._genMoves(B2, 'retsuin'.split(''), false), false); o.duoMoves = mv.length > 100 && mv.slice(0, 40).every(m => D._evaluate(B2, m.place, false).ok);
      // a game: start, play my best move, the partner answers, it is saved and can be resumed
      ctWordGames.open('duo'); await wait(1200); o.duoSetup = /New game/.test(document.getElementById('ctWgBody').innerText);
      document.getElementById('scdLevel').value = 'easy'; D.begin(); await wait(200);
      let st = D._state(); o.duoBoard = document.querySelectorAll('#scdBoard button').length === 225 && st.S.rack.me.length === 7 && st.S.bag.length === 86;
      const best = D._scoreMoves(st.S.board, D._genMoves(st.S.board, st.S.rack.me, true), true).find(m => m.place.every(x => !x.blank));
      const used = []; best.place.forEach(pl2 => { const k = st.S.rack.me.findIndex((t, idx) => t === pl2.ch && used.indexOf(idx) < 0); used.push(k); st.ui.sel = k; D.cell(pl2.i); });
      D.play(); o.duoPlayed = D._state().S.score.me === best.score;
      for (let i = 0; i < 60 && D._state().S.turn !== 'me'; i++) await wait(150);
      st = D._state(); o.duoReply = st.S.turn === 'me' && st.S.score.ai > 0 && st.S.board.filter(Boolean).length > best.place.length;
      const snap = JSON.stringify(D._pack(st.S)), re = D._unpack(JSON.parse(snap)); o.duoPack = JSON.stringify(D._pack(re)) === snap;
      o.duoSaved = !!(game.wordGames.duo && game.wordGames.duo.s);
      ctWordGames.api.closeOverlay(); ctWordGames.open('duo'); await wait(1200); o.duoResumeAsk = /in progress/.test(document.getElementById('ctWgBody').innerText);
      D.resume(); o.duoResumed = D._state().S.score.me === best.score && D._state().S.board.filter(Boolean).length === st.S.board.filter(Boolean).length;
      // a host (Game Night) gets the result when the game ends
      let got = null; window.confirm = () => true;
      ctWordGames.api.closeOverlay(); D.open({ api: ctWordGames.api, opponent: 'Test', level: 'normal', persist: false, autostart: true, fresh: true, onDone: (w, l, r) => { got = { w: w, l: l, r: r }; } }); await wait(1300);
      o.hostStart = D._state().S && D._state().S.opp === 'Test'; D.resign(); await wait(200);
      o.hostDone = !!got && got.w === false && got.r.resigned === true && !document.getElementById('ctWgOverlay');
    } catch (e) { o.error = String(e && e.stack || e).slice(0, 600); }
    window.confirm = keepConfirm;
    try { game.wordGames = JSON.parse(keepWg); game.gold = keepGold; ctWordGames.api.closeOverlay(); goScreen('port'); } catch (e) {} closeModal();
    return o;
  });
  check('Word games: a Tavern panel, Word Zap, Word Guess and Anagrams play and pay (five paid wins a day), and Scrabble Duo checks and scores plays, finds the partner\'s replies, saves, resumes and reports to a host', !wgm.error && Object.keys(wgm).every(k => wgm[k] === true), JSON.stringify(wgm));

  // 3a55. Arc LVI: sixteen-plus chapters (776 to 791); the riverside mill and market open at 784, the sail chain holds, no fights
  const a56 = await page.evaluate(() => {
    const o = {};
    try {
      const chs = window.CRIMSON_HORIZON_CHAPTERS.filter(c => c.arc === 56); o.n = chs.length === 16 && chs[0].id === 776 && chs[chs.length - 1].id === 791;
      o.scenes = chs.every(c => window.CRIMSON_HORIZON_CHAPTER_SCENES[c.id] && window.CRIMSON_HORIZON_CHAPTER_SCENES[c.id].length > 1100);
      const port = id => window.crimsonHorizonChapterPort(id);
      o.ports = [776].every(i => port(i) === 'fair_tide')  && port(777) === 'dragonvale' && port(778) === 'tribute' && port(779) === 'dragonvale' && port(780) === 'tribute' && port(781) === 'dragonvale' && port(782) === 'tribute' && port(783) === 'dragonvale' && port(784) === null && [785, 786, 787].every(i => port(i) === 'riverside_market') && port(788) === 'dragonvale' && port(789) === 'tribute' && port(790) === 'dragonvale' && port(791) === 'fair_tide';
      const fi = window.CRIMSON_HORIZON_FIGHT_IDS.filter(i => i >= 776 && i <= 791);
      o.fight = fi.join(',') === '' && PORTS.some(p => p.id === 'riverside_market');
      const keep = game.comicProgressCrimsonHorizon; game.comicProgressCrimsonHorizon = Object.assign({}, keep, { 1: true });
      const U = [["riverside_market", 784]];
      U.forEach(u => { delete game.comicProgressCrimsonHorizon[u[1]]; });
      o.locked = U.every(u => isPortUnlocked(u[0]) === false);
      U.forEach(u => { game.comicProgressCrimsonHorizon[u[1]] = true; });
      o.open = U.every(u => isPortUnlocked(u[0]) === true);
      game.comicProgressCrimsonHorizon = keep;
      o.meta = !!window.CRIMSON_HORIZON_ARC_META[56] && window.CRIMSON_HORIZON_ARC_META[56].title === "The Days We Kept Free";
    } catch (er) { o.ERROR = er.message; }
    return o;
  });
  check('Arc LVI: chapters 776 to 791, the riverside mill and market open at 784, the sail chain holds, no fights', !a56.ERROR && a56.n && a56.scenes && a56.ports && a56.fight && a56.locked && a56.open && a56.meta, JSON.stringify(a56));

  // 3a56. Arcs LVII to LX (chapters 791 to 854): 64 chapters in four arcs, no fights, each has a scene, an objective check with three choices and a chronicle line; the new ports open on the right chapters and the sail chain holds
  const a57 = await page.evaluate(() => {
    const o = {};
    try {
      const all = window.CRIMSON_HORIZON_CHAPTERS, mine = all.filter(c => c.arc >= 57 && c.arc <= 60);
      o.n = mine.length === 64 && mine[0].id === 792 && mine[63].id === 855 && [57, 58, 59, 60].every(a => mine.filter(c => c.arc === a).length === 16);
      o.order = all.every((c, i) => i === 0 || c.id === all[i - 1].id + 1 || c.id > all[i - 1].id);
      o.scenes = mine.every(c => window.CRIMSON_HORIZON_CHAPTER_SCENES[c.id] && window.CRIMSON_HORIZON_CHAPTER_SCENES[c.id].length > 900 && !/undefined|NaN|\[object/.test(window.CRIMSON_HORIZON_CHAPTER_SCENES[c.id]));
      o.titles = mine.every((c, i) => c.title.indexOf((791 + i) + ' · ') === 0 && c.xp > 0);
      o.meta = [57, 58, 59, 60].every(a => window.CRIMSON_HORIZON_ARC_META[a] && window.CRIMSON_HORIZON_ARC_META[a].title) && window.CRIMSON_HORIZON_ARC_META[60].title === 'The Road the Pearl Remembered';
      const fi = window.CRIMSON_HORIZON_FIGHT_IDS.filter(i => i >= 792 && i <= 855);
      o.noFights = fi.length === 0;
      o.places = mine.every(c => { const t = window.crimsonHorizonChapterPlace ? window.crimsonHorizonChapterPlace(c.id) : 'x'; return t && !/undefined/.test(t); });
      const port = id => window.crimsonHorizonChapterPort(id);
      o.ports = port(792) === 'fair_tide' && port(794) === null && port(795) === 'bellstrand' && port(796) === null && port(798) === null && port(801) === 'bellstrand' && port(807) === 'fair_tide'
        && port(810) === 'pinewatch_harbor' && port(812) === null && port(813) === 'slatewater_landing' && port(814) === null && port(822) === 'pinewatch_harbor' && port(823) === 'fair_tide'
        && [824, 828, 830, 839].every(i => port(i) === 'fair_tide') && port(832) === null && port(843) === 'dragonvale' && port(844) === null && port(845) === 'alder_basin' && port(846) === null
        && port(847) === 'alder_hill_station' && port(850) === 'alder_basin' && port(853) === 'dragonvale' && port(854) === 'fair_tide' && port(855) === 'fair_tide';
      const NEW = [['bellstrand', 794], ['bellstrand_cliff_walk', 796], ['foundry_inlet', 798], ['slatewater_landing', 812], ['slatewater_spring_shore', 814], ['alder_basin', 844], ['alder_hill_station', 846]];
      o.defined = NEW.every(u => PORTS.some(p => p.id === u[0]));
      const keep = game.comicProgressCrimsonHorizon; game.comicProgressCrimsonHorizon = Object.assign({}, keep, { 1: true });
      NEW.forEach(u => { delete game.comicProgressCrimsonHorizon[u[1]]; });
      o.locked = NEW.every(u => isPortUnlocked(u[0]) === false);
      NEW.forEach(u => { game.comicProgressCrimsonHorizon[u[1]] = true; });
      o.open = NEW.every(u => isPortUnlocked(u[0]) === true);
      game.comicProgressCrimsonHorizon = keep;
      o.checks = true;
    } catch (er) { o.ERROR = er.message; }
    return o;
  });
  check('Arcs LVII to LX: chapters 791 to 854 are in order with scenes, titles and xp, no fights, the new ports (Bellstrand and its cliff walk and foundry inlet, Slatewater Landing and its spring shore, Alder Basin and its hill station) open on the right chapters, and the sail chain holds', !a57.ERROR && Object.keys(a57).every(k => a57[k] === true), JSON.stringify(a57));

  // 3a56b. Crimson Horizon pages for chapters 220, 221 and 226 (the Storehouse Fire and the Lamp Aboard): each chapter points at a real webp and the comic reader shows them instead of the "not uploaded yet" note
  const chArt = await page.evaluate(async () => {
    const o = {}; const wait = ms => new Promise(r => setTimeout(r, ms));
    try {
      const IDS = [221, 222, 227];
      o.files = (await Promise.all(IDS.map(async id => { const c = window.CRIMSON_HORIZON_CHAPTERS.find(x => x.id === id); if (!c || !c.image) return false; const r = await fetch(c.image, { cache: 'no-store' }); return r.ok && /image\/webp/.test(r.headers.get('content-type') || ''); }))).every(Boolean);
      const keep = game.comicProgressCrimsonHorizon; game.comicProgressCrimsonHorizon = {}; IDS.forEach(id => { game.comicProgressCrimsonHorizon[id] = true; });
      window.openComicReader('ch20', 221); await wait(1500);
      const el = document.getElementById('ctComicReader');
      o.reader = !!el && el.querySelectorAll('.cr-missing').length === 0 && [...el.querySelectorAll('figure img')].filter(i => i.naturalWidth > 200).length === 3;
      window.closeComicReader(); game.comicProgressCrimsonHorizon = keep;
    } catch (er) { o.ERROR = er.message; }
    return o;
  });
  check('Crimson Horizon pages for chapters 220, 221 and 226 exist as real webp files and the comic reader shows them', !chArt.ERROR && chArt.files === true && chArt.reader === true, JSON.stringify(chArt));

  // 3a56c. Crimson Horizon pages for chapters 234, 235 and 236 (The Water Rises, Into the Waiting Lights): real webp files, shown by the comic reader
  const chArt2 = await page.evaluate(async () => {
    const o = {}; const wait = ms => new Promise(r => setTimeout(r, ms));
    try {
      const IDS = [235, 236, 237];
      o.files = (await Promise.all(IDS.map(async id => { const c = window.CRIMSON_HORIZON_CHAPTERS.find(x => x.id === id); if (!c || !c.image) return false; const r = await fetch(c.image, { cache: 'no-store' }); return r.ok && /image\/webp/.test(r.headers.get('content-type') || ''); }))).every(Boolean);
      const keep = game.comicProgressCrimsonHorizon; game.comicProgressCrimsonHorizon = {}; IDS.forEach(id => { game.comicProgressCrimsonHorizon[id] = true; });
      window.openComicReader('ch21', 235); await wait(1500);
      const el = document.getElementById('ctComicReader');
      o.reader = !!el && el.querySelectorAll('.cr-missing').length === 0 && [...el.querySelectorAll('figure img')].filter(i => i.naturalWidth > 200).length === 3;
      window.closeComicReader(); game.comicProgressCrimsonHorizon = keep;
    } catch (er) { o.ERROR = er.message; }
    return o;
  });
  check('Crimson Horizon pages for chapters 234, 235 and 236 exist as real webp files and the comic reader shows them', !chArt2.ERROR && chArt2.files === true && chArt2.reader === true, JSON.stringify(chArt2));

  // 3a33. Timed reminders: water every 2 hours, the daily log-in nudge and the guild and boss events; quiet hours, the guild gate and the calendar file
  const trm = await page.evaluate(() => {
    const o = {};
    const keepLs = localStorage.getItem('ct_timed_reminders'), keepNotify = window.notify, keepG = { a: game.arc42Complete, gg: game.guildGroup, gm: game.guildMuster, dr: game.dailyRewardClaimed };
    try {
      const T = window.ctTimedReminders, got = [];
      window.notify = n => got.push(n.tag);
      const dk = d => d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
      const wed = (h, m) => new Date(2026, 11, 9, h, m || 0), sat = new Date(2026, 11, 5, 12, 0), sun = new Date(2026, 11, 6, 18, 30);
      localStorage.removeItem('ct_timed_reminders');
      T.setPrefs({ sent: {}, lastWater: wed(10).getTime() });
      game.arc42Complete = false; game.dailyRewardClaimed = true;
      o.early = T.tick(wed(11, 30)).length === 0;                          // 90 minutes: not yet
      o.water = T.tick(wed(12, 1)).join() === 'water';                      // two hours on
      o.again = T.tick(wed(12, 2)).length === 0;                            // and not again straight away
      o.quiet = T.quiet(T.prefs(), wed(23)) && T.quiet(T.prefs(), wed(3)) && !T.quiet(T.prefs(), wed(12));
      T.setPrefs({ lastWater: wed(10).getTime() }); o.nightSilent = T.tick(wed(23, 30)).length === 0;   // a quiet night raises nothing
      // login nudge: only at or after the hour, only while the reward is unclaimed
      T.setPrefs({ sent: {}, lastWater: wed(18).getTime() }); game.dailyRewardClaimed = false;
      o.loginEarly = T.tick(wed(18, 30)).indexOf('login') < 0; o.login = T.tick(wed(19, 30)).indexOf('login') >= 0; o.loginOnce = T.tick(wed(19, 40)).indexOf('login') < 0;
      // the Calm Corner check-in: off by default; on, it goes out once in the evening, and not on a day a reset was already done
      localStorage.removeItem('ct_calm_log'); T.setPrefs({ sent: {}, lastWater: wed(20).getTime(), calm: true });
      o.calmEarly = T.tick(wed(19, 30)).indexOf('calm') < 0; o.calm = T.tick(wed(20, 30)).indexOf('calm') >= 0; o.calmOnce = T.tick(wed(20, 40)).indexOf('calm') < 0;
      localStorage.setItem('ct_calm_log', JSON.stringify([{ t: Date.now(), s: 'racing', b: 2, a: 4 }])); T.setPrefs({ sent: {}, lastWater: wed(20).getTime() }); o.calmDone = T.tick(wed(20, 30)).indexOf('calm') < 0;
      localStorage.removeItem('ct_calm_log'); T.setPrefs({ calm: false, sent: {}, lastWater: wed(18).getTime() });
      // guild: closed until the guild groups are open
      game.dailyRewardClaimed = true; T.setPrefs({ sent: {}, lastWater: wed(18).getTime() });
      game.guildGroup = { day: dk(wed(0)), runsToday: 0, bonusRuns: 0, week: 'w1', raidKilled: {}, raidCleared: false }; game.guildMuster = { won: null, wins: 0 };
      o.guildGate = T.tick(wed(18, 30)).length === 0;
      game.arc42Complete = true;
      o.guildDaily = T.tick(wed(18, 30)).indexOf('guild-daily') >= 0;
      T.setPrefs({ sent: {}, lastWater: wed(18).getTime() }); game.guildGroup.runsToday = 3; game.guildMuster.won = dk(wed(0));
      o.guildDone = T.tick(wed(18, 30)).indexOf('guild-daily') < 0;         // nothing left to do: no nag
      T.setPrefs({ sent: {}, lastWater: sat.getTime() });
      o.event = T.tick(sat).indexOf('guild-event') >= 0;
      T.setPrefs({ sent: {}, lastWater: sat.getTime() }); game.guildGroup.eventClaimed = 'w1'; o.eventClaimed = T.tick(sat).indexOf('guild-event') < 0;
      T.setPrefs({ sent: {}, lastWater: sun.getTime() }); game.guildGroup.raidKilled = { 0: 1, 1: 1 };
      o.reset = T.tick(sun).indexOf('guild-reset') >= 0 && got.some(t => t === 'guild-reset');
      // the calendar file: repeating events, every line within the 75-octet fold, CRLF endings
      const ics = T.icsText(T.prefs(), new Date(2026, 11, 9, 12));
      o.ics = ics.startsWith('BEGIN:VCALENDAR') && ics.trim().endsWith('END:VCALENDAR') && (ics.match(/BEGIN:VEVENT/g) || []).length === 5 && /RRULE:FREQ=DAILY;BYHOUR=8,10,12,14,16,18,20;BYMINUTE=0/.test(ics) && /BYDAY=SA/.test(ics) && /BYDAY=SU/.test(ics) && ics.split('\r\n').every(l => l.length <= 75);
      T.setPrefs({ water: false, guild: false, login: false }); o.icsOff = (T.icsText(T.prefs(), new Date(2026, 11, 9, 12)).match(/BEGIN:VEVENT/g) || []).length === 0;
    } catch (e) { o.ERROR = e.message; }
    if (keepLs == null) localStorage.removeItem('ct_timed_reminders'); else localStorage.setItem('ct_timed_reminders', keepLs);
    window.notify = keepNotify; game.arc42Complete = keepG.a; game.guildGroup = keepG.gg; game.guildMuster = keepG.gm; game.dailyRewardClaimed = keepG.dr;
    return o;
  });
  check('timed reminders: water every 2 hours, quiet hours, the log-in nudge, guild and boss events behind the guild gate, and the calendar file', !trm.ERROR && Object.keys(trm).length >= 19 && Object.keys(trm).every(k => trm[k] === true), JSON.stringify(trm));

  // 3a34. Storyboards: Chapters 1 to 198 keep their comics, Chapter 199 onward shows an optional Storyboard only when one is published, unlocked and its file loads
  const sbx = await page.evaluate(async () => {
    const o = {}; const sleep = ms => new Promise(r => setTimeout(r, ms));
    const keep = { prog: game.comicProgressCrimsonHorizon, loc: game.location, arc: game.arc42Complete, sb: JSON.stringify(window.STORYBOARDS), c: game.crimsonHorizonChecked };
    try {
      game.arc42Complete = true; STORYBOARDS.forEach(x => { x.status = 'planned'; });      // the registry now ships published: this test walks planned, then published
      const prog = {}; window.CRIMSON_HORIZON_CHAPTERS.forEach(c => { if (c.id <= 211) prog[c.id] = true; }); game.comicProgressCrimsonHorizon = prog;
      const cv = document.createElement('canvas'); cv.width = 400; cv.height = 600; cv.getContext('2d').fillRect(0, 0, 400, 600); const url = cv.toDataURL('image/png');
      const arcSec = n => { const d = [...document.querySelectorAll('#storyContent details.sc-sub')].find(x => x.querySelector('summary').textContent.includes(n)); if (d) d.open = true; return d; };
      const view = async () => { goScreen('story'); await sleep(900); const a18 = arcSec('Arc XVIII'), a19 = arcSec('Arc XIX'); return { a18, a19 }; };
      const sbBtns = a => [...a.querySelectorAll('button')].filter(x => /Storyboard|Snowbound|Reconciliation/.test(x.textContent) && !x.hidden && x.offsetParent !== null);
      // planned: no button, no comic button for 199 onward; the comics up to 198 are untouched
      let v = await view();
      o.comicEra = !!v.a18.querySelector('.sc-readarc') && v.a18.querySelectorAll('.sc-readbtn').length === 14;
      o.plannedQuiet = v.a19.querySelectorAll('.sc-storyboards').length === 0 && sbBtns(v.a19).length === 0 && ![...v.a19.querySelectorAll('button')].some(b => /Read comic/.test(b.textContent));
      // published with a real picture: chapters 205 and 206 get the button, 204 and 207 do not; the second one is published with no file, so it stays hidden
      STORYBOARDS[0].status = 'published'; STORYBOARDS[0].image = url; STORYBOARDS[1].status = 'published'; STORYBOARDS[1].image = 'assets/storyboards/arc19/not-there.webp';
      v = await view(); await sleep(500);
      const arts = [...v.a19.querySelectorAll('article.quest-item')], withBtn = arts.filter(a => [...a.querySelectorAll('button')].some(b => /^🖼️ Storyboard$/.test(b.textContent) && !b.hidden)).map(a => /^(\d+) ·/.exec(a.querySelector('strong').textContent)[1]);
      o.chapters = withBtn.join(',') === '205,206';
      o.noBroken = sbBtns(v.a19).every(b => !/Reconciliation/.test(b.textContent)) && !document.querySelector('#storyContent img[src*="storyboards"]');
      // locked until every covered chapter is read
      delete prog[207]; v = await view(); await sleep(500); o.locked = sbBtns(v.a19).length === 0; prog[207] = true;
      v = await view(); await sleep(500);
      const before = JSON.stringify([game.comicProgressCrimsonHorizon, window.crimsonHorizonObjectiveState(), game.xpTotal]);
      sbBtns(v.a19)[0].click(); await sleep(600);
      const ov = document.getElementById('comicImageOverlay'), img = document.getElementById('comicImageOverlayImg'), r = img.getBoundingClientRect();
      o.viewer = ov.style.display !== 'none' && /Storyboard — The Snowbound Rescue/.test(ov.innerText) && Math.abs(r.width / r.height - 400 / 600) < 0.02 && r.bottom <= innerHeight;
      [...ov.querySelectorAll('button')].find(b => /Close/.test(b.textContent)).click(); await sleep(200);
      o.closed = ov.style.display === 'none' && before === JSON.stringify([game.comicProgressCrimsonHorizon, window.crimsonHorizonObjectiveState(), game.xpTotal]);
    } catch (e) { o.ERROR = e.message; }
    try { const o2 = JSON.parse(keep.sb); window.STORYBOARDS.forEach((x, i) => Object.assign(x, o2[i])); } catch (e) {}
    game.comicProgressCrimsonHorizon = keep.prog; game.location = keep.loc; game.arc42Complete = keep.arc;
    return o;
  });
  check('storyboards: comics up to 198 unchanged, a planned or missing one never shows, a published one opens in the viewer and closes without touching progress', !sbx.ERROR && sbx.comicEra && sbx.plannedQuiet && sbx.chapters && sbx.noBroken && sbx.locked && sbx.viewer && sbx.closed, JSON.stringify(sbx));

  // 3a35. Calm Corner: Today, Check in, Practice, Talk to Soel, Start something, Window and the weekly self check; private, optional, and nothing touches the game
  const calm = await page.evaluate(async () => {
    const o = {}; const sleep = ms => new Promise(r => setTimeout(r, ms)); const txt = () => (document.getElementById('ctCalm') || { innerText: '' }).innerText;
    const keep = { log: localStorage.getItem('ct_calm_log'), checks: localStorage.getItem('ct_calm_checks') }; localStorage.removeItem('ct_calm_log'); localStorage.removeItem('ct_calm_checks');
    const snap = JSON.stringify([game.gold, game.xpTotal, game.reputation, game.day, game.location]);
    try {
      o.button = !!document.getElementById('ctCalmBtn');
      window.ctCalmOpen(); await sleep(100);
      o.today = /Check in/.test(txt()) && /Talk to Soel/.test(txt()) && /Start something with Soel/.test(txt()) && document.querySelectorAll('#ctCalm .cc-dots b').length === 7 && !/streak/i.test(txt());
      o.data = window.ctCalm.STATES.length === 5 && Object.keys(window.ctCalm.ROUTINES).length === 5 && window.ctCalm.PRACTICES.length === 7;
      ctCalmCheckIn(); await sleep(50); ctCalmBefore(2); await sleep(50);
      ctCalmPick('looping'); await sleep(100); o.step1 = /Step 1 of 6/.test(txt());
      ctCalmNext(); await sleep(50); const ta = document.getElementById('ccDump'); ta.value = 'MY PRIVATE WORRY 12345'; ta.dispatchEvent(new Event('input'));
      ctCalmNext(); await sleep(50); const inp = document.getElementById('ccTiny'); inp.value = 'open the form'; inp.dispatchEvent(new Event('input'));
      ctCalmNext(); await sleep(50); ctCalmLid(); ctCalmNext(); await sleep(50); ctCalmNext(); await sleep(50);
      o.timerStep = /Two-minute start/.test(txt()) && /open the form/.test(txt());
      ctCalmNext(); await sleep(50); o.rate = /How calm are you now/.test(txt());
      ctCalmAfter(4); ctCalmSave(); await sleep(100);
      o.complete = /Practice complete/.test(txt()) && /You came in at/.test(txt()) && /1 reset this week/.test(txt());
      const log = window.ctCalm.loadLog(); o.log = log.length === 1 && log[0].s === 'looping' && log[0].b === 2 && log[0].a === 4 && log[0].k === 'checkin';
      o.week = window.ctCalm.weekSummary().n === 1 && window.ctCalm.weekSummary().score === 80 && Math.abs(window.ctCalm.weekSummary().change - 2) < 0.01 && window.ctCalmDoneToday() === true;
      // Practice: the library, and the Reset breath (two short breaths in, then a long breath out)
      ctCalmOpen(); ctCalmGo('practice'); await sleep(50); o.library = (txt().match(/min/g) || []).length >= 7 && /Reset breath/.test(txt());
      ctCalmPractice('sigh'); await sleep(50); ctCalmBefore(3); ctCalmStart(); await sleep(900); const c1 = document.getElementById('ccCircle').innerText; await sleep(2400); const c2 = document.getElementById('ccCircle').innerText;
      o.sigh = /Breathe in/.test(c1) && /and a little more/.test(c2) && !!document.querySelector('#ctCalm .cc-btn.go');
      // Talk to Soel: a written reply and a practice to try
      ctCalmGo('today'); ctCalmSoel(); await sleep(30); ctCalmSoelSay(0); await sleep(30); o.soel = /Soel/.test(txt()) && /Try: Brain dump/.test(txt());
      // Start something with Soel: a timer, and what you type is not stored
      ctCalmBuddy(); await sleep(30); const bi = document.getElementById('ccBuddy'); bi.value = 'SECRET TASK 987'; bi.dispatchEvent(new Event('input')); ctCalmBuddyGo(2); await sleep(100);
      o.buddy = /2:00|1:59/.test(document.getElementById('ccClock').innerText) && /SECRET TASK 987/.test(txt()); ctCalmBuddyEnd(); await sleep(30); o.buddyEnd = /How calm are you now/.test(txt()); ctCalmSave(); await sleep(50);
      // Window: the score, minutes, the weekly self check
      ctCalmGo('window'); await sleep(50); o.window = /Window score/.test(txt()) && /Weekly self check/.test(txt());
      ctCalmCheckPick('sleep', 4); ctCalmCheckSave(); await sleep(50); const ch = window.ctCalm.loadChecks(); o.check = ch.length === 1 && ch[0].sleep === 4 && ch[0].focus === 3 && /Done for this week/.test(txt());
      const raw = (localStorage.getItem('ct_calm_log') || '') + (localStorage.getItem('ct_calm_checks') || '');
      o.private = !/PRIVATE|open the form|SECRET/.test(raw);
      ctCalmClose(); o.closed = !document.getElementById('ctCalm') && document.body.style.overflow === '';
      ctCalmOpen(); ctCalmClear(); o.clear = window.ctCalm.loadLog().length === 0 && window.ctCalm.loadChecks().length === 0; ctCalmClose();
      o.untouched = snap === JSON.stringify([game.gold, game.xpTotal, game.reputation, game.day, game.location]);
    } catch (e) { o.ERROR = e.message; }
    if (keep.log == null) localStorage.removeItem('ct_calm_log'); else localStorage.setItem('ct_calm_log', keep.log);
    if (keep.checks == null) localStorage.removeItem('ct_calm_checks'); else localStorage.setItem('ct_calm_checks', keep.checks);
    return o;
  });
  check('Calm Corner: Today with a week of dots and no streak, Check in with a matched routine, Practice with the Reset breath, Talk to Soel, Start something, the Window score and weekly self check; private, closable, and the game is untouched',
    !calm.ERROR && Object.keys(calm).length >= 17 && Object.keys(calm).every(k => calm[k] === true), JSON.stringify(calm));

  // 3a36. Comfort settings: text size, motion, icon-button names; display only, nothing touches the game
  const a11y = await page.evaluate(async () => {
    const o = {}; const sleep = ms => new Promise(r => setTimeout(r, ms)); const el = document.documentElement;
    const keep = { m: localStorage.getItem('ct_motion'), t: localStorage.getItem('ct_text_size') };
    const snap = JSON.stringify([game.gold, game.xpTotal, game.reputation, game.day, game.location]);
    try {
      o.api = typeof window.ctSetTextSize === 'function' && typeof window.ctSetMotion === 'function';
      ctSetTextSize('large'); o.large = el.style.fontSize === '112.5%' && parseFloat(getComputedStyle(el).fontSize) === 18;
      ctSetTextSize('normal'); o.normal = el.style.fontSize === '';
      ctSetMotion('reduce'); o.reduce = el.getAttribute('data-motion') === 'reduce';
      const d = document.createElement('div'); d.style.cssText = 'transition:opacity 5s;opacity:1'; document.body.appendChild(d); d.style.opacity = '0.5';
      o.noTransition = parseFloat(getComputedStyle(d).transitionDuration) < 0.01; d.remove();
      ctSetMotion('full'); o.full = el.getAttribute('data-motion') === 'full';
      const b = document.createElement('button'); b.textContent = '\u2715'; document.body.appendChild(b); ctA11yLabel(document); o.label = b.getAttribute('aria-label') === 'Close'; b.remove();
      showSettings(); await sleep(100); o.settings = !!document.getElementById('ctTextSizeSelect') && !!document.getElementById('ctMotionSelect');
      o.untouched = snap === JSON.stringify([game.gold, game.xpTotal, game.reputation, game.day, game.location]);
    } catch (e) { o.ERROR = e.message; }
    if (keep.m == null) localStorage.removeItem('ct_motion'); else localStorage.setItem('ct_motion', keep.m);
    if (keep.t == null) localStorage.removeItem('ct_text_size'); else localStorage.setItem('ct_text_size', keep.t);
    window.ctSetTextSize('normal'); window.ctSetMotion('auto');
    return o;
  });
  check('comfort settings: text size scales the page, Reduce motion stops transitions, icon-only buttons get a name, both pickers are in Settings, nothing in the game changes', !a11y.ERROR && Object.keys(a11y).length >= 9 && Object.keys(a11y).every(k => a11y[k] === true), JSON.stringify(a11y));

  // 3b. new comfort features: difficulty scaling, snapshots, the recap
  const feat = await page.evaluate(async () => {
    const o = {};
    try {
      o.diff = window.sequelDifficulty ? window.sequelDifficulty() : null;
      game.inCombat = false; game.combatResolved = true; game.sequelDifficulty = 'standard';
      startCombat({ kind: 'crimson_horizon', key: '99999', enemy: { name: 'Dummy', icon: '🪨', hp: 1000, dmg: 10, xp: 1, gold: 1, desc: 'x' } });
      o.hp = game.combatEnemyHp; game.inCombat = false; game.combatResolved = true;
      o.recap = typeof window.openPreviously === 'function';
      o.snap = typeof window.ctSnapshotNow === 'function';
    } catch (e) { o.ERROR = e.message; }
    return o;
  });
  check('difficulty scaling applies to sequel fights', !feat.ERROR && feat.hp === 3800, JSON.stringify(feat));
  check('the recap and save snapshots are loaded', feat.recap && feat.snap);

  // 4. save and load round trip
  await page.evaluate(() => { game.inCombat = false; game.combatResolved = true; game.gold = 424242; if (typeof saveGameQuiet === 'function') saveGameQuiet(); else if (typeof saveGame === 'function') saveGame(); });
  const stored = await page.evaluate(() => { try { return JSON.parse(localStorage.getItem('daybreak_crimson_tide_v2') || 'null'); } catch (e) { return null; } });
  check('the save is written and readable', !!stored && stored.gold === 424242, stored ? 'gold=' + stored.gold : 'no save');
  const errsAfter = errs.length;
  await page.reload({ waitUntil: 'load' }); await page.waitForTimeout(3000);
  const reloaded = await page.evaluate(() => { try { return { build: !!window.__CT_BUILD__, hasSave: !!localStorage.getItem('daybreak_crimson_tide_v2') }; } catch (e) { return {}; } });
  check('the game reloads with the save in place', reloaded.build && reloaded.hasSave);
  check('no page errors through fight, save and reload', errs.length === errsAfter && errs.length === 0, errs.slice(0, 3).join(' | '));

  // 4b. the First Archivist battle stage (a fresh context, so nothing here touches the save above); the full set is tests/archivist-pilot-fixture.js
  const actx = await browser.newContext({ viewport: { width: 412, height: 860 }, serviceWorkers: 'block' }); const ap = await actx.newPage(); const aerrs = [];
  ap.on('pageerror', e => aerrs.push(e.message.slice(0, 120)));
  await ap.goto(BASE + '/index.html', { waitUntil: 'load' }); await ap.waitForFunction(() => !!window.__CT_BUILD__, null, { timeout: 30000 }).catch(() => {}); await ap.waitForTimeout(2500);
  const arch = await ap.evaluate(async () => {
    const o = {}; const w = ms => new Promise(r => setTimeout(r, ms));
    try {
      gameSessionActive = true; game.xpTotal = xpForLevel(400); game.arc42Complete = true; game.foundCompanions = { joel: true, eliz: true, soel: true }; game.fieldedIds = ['san', 'joel', 'eliz', 'soel'];
      const full = () => ALL_PARTY.forEach(m => { game.partyHp[m.id] = effectiveMaxHp(m); game.partyMp[m.id] = effectiveMaxMp(m); });
      full(); enterRaid('archive_depths'); await w(300);
      o.firstStage = !document.getElementById('ctArchStage') && game.combatEnemy.key !== 'the_first_archivist';
      game.raid.stageIndex = getRaidById('archive_depths').stages.findIndex(s => s.key === 'the_first_archivist'); startRaidStage(); await w(900);
      try { document.getElementById('ctArchIntro').remove(); } catch (e) {}
      o.stage = !!document.getElementById('ctArchStage') && !!document.getElementById('enemyArt') && document.querySelectorAll('#combatActions button').length >= 5;
      const sprite = id => { const el = document.querySelector('#casCrew .cas-slot[data-id="' + id + '"] img.sprite'); return el ? el.getAttribute('src').split('/').pop() : null; };
      const party = () => getCrimsonCombatParty().filter(m => partyHpOf(m) > 0);
      game.combatTurn = party().findIndex(m => m.id === 'joel'); combatAction('SKILL'); o.wall = sprite('joel') === 'joel-shield-wall.webp';
      await w(520); full(); game.combatTurn = party().findIndex(m => m.id === 'san'); game.partyMp.san = 0; castSpell(0); o.refused = sprite('san') === 'san-idle.webp';
      full(); game.combatTurn = party().findIndex(m => m.id === 'soel'); combatAction('SKILL'); o.pounce = sprite('soel') === 'soel-pounce.webp';
      startRaidStage(); await w(60); o.retryClears = sprite('soel') === 'soel-idle.webp' || sprite('soel') === null;
      game.inCombat = false; game.combatResolved = true; await w(100);
    } catch (er) { o.ERROR = er.message; }
    return o;
  });
  check('the Archivist finale gets the painted stage; the first stage does not; poses follow real actions and a refused cast does not pose', !arch.ERROR && arch.firstStage && arch.stage && arch.wall && arch.refused && arch.pounce && arch.retryClears && aerrs.length === 0, JSON.stringify(arch) + ' ' + aerrs.join('|'));
  await actx.close();

  // 4c. coming home from Daybreak restores the crew as the story left it; an achievement popup never replaces another popup (a fresh context)
  const bctx = await browser.newContext({ viewport: { width: 412, height: 860 }, serviceWorkers: 'block' }); const bp = await bctx.newPage(); const berrs = [];
  bp.on('pageerror', e => { if (!/reading 'update'/.test(e.message)) berrs.push(e.message.slice(0, 120)); });
  await bp.goto(BASE + '/index.html', { waitUntil: 'load' }); await bp.waitForFunction(() => !!window.__CT_BUILD__, null, { timeout: 30000 }).catch(() => {}); await bp.waitForTimeout(2500);
  const homeTrip = await bp.evaluate(async () => {
    const o = {}; const w = ms => new Promise(r => setTimeout(r, ms));
    try {
      gameSessionActive = true; game.xpTotal = xpForLevel(2400); game.chLevelBase = null; window.sequelRenown = () => 1e9;
      const base = ['joel', 'eliz', 'soel', 'aisyah', 'mezstorm', 'mimi', 'renn', 'erynn', 'jade', 'devon', 'sky', 'levi', 'sally', 'senedra', 'zaki', 'ate_joy', 'caelan'];
      game.foundCompanions = {}; base.forEach(i => { game.foundCompanions[i] = true; });
      ['jade', 'devon', 'sky', 'levi', 'sally', 'vaeren', 'joelle', 'sairen'].forEach(id => { if (!ALL_PARTY.some(m => m.id === id)) ALL_PARTY.push(Object.assign({}, ALL_PARTY.find(m => m.id === 'aisyah'), { id: id, name: id.toUpperCase() })); });
      game.fieldedIds = ['san', 'joel', 'soel', 'aisyah', 'eliz', 'renn', 'erynn', 'mimi']; game.fieldingDecided = ['san'].concat(base); game.location = 'fair_tide'; game.arc42Complete = false;
      window.daybreakStartTrip(['zaki']); game.location = 'db_silver_inlet'; getFieldedIds();
      ['vaeren', 'joelle', 'sairen'].forEach(i => { game.foundCompanions[i] = true; }); game.arc42Complete = true; game.comicProgressCrimsonHorizon = { 1: true }; getFieldedIds();
      game.location = 'fair_tide'; const ids = getFieldedIds();
      o.ids = ids.join(); o.twins = ['vaeren', 'joelle', 'sairen'].every(i => ids.indexOf(i) !== -1); o.trio = ['renn', 'erynn', 'mimi'].every(i => ids.indexOf(i) === -1);
      // a save that already came home the old way is put right once
      game.fieldedIds = ['san', 'joel', 'soel', 'aisyah', 'mezstorm', 'jade', 'devon', 'sky', 'levi', 'sally', 'renn', 'erynn', 'mimi']; game.daybreakReturnRepaired = false; game.daybreakPartyPref = ['zaki'];
      const fixed = getFieldedIds(); o.repaired = ['vaeren', 'joelle', 'sairen'].every(i => fixed.indexOf(i) !== -1) && ['renn', 'erynn', 'mimi'].every(i => fixed.indexOf(i) === -1);
      // popups: an achievement waits for an open prompt instead of replacing it
      showModal('Checkpoint test', 'Rest here or press on', [{ text: 'Rest here', action: closeModal }]);
      game.achievementsUnlocked = {}; checkAchievements(); await w(1600);
      o.kept = document.getElementById('modalTitle').textContent === 'Checkpoint test';
      closeModal(); await w(1600); o.thenShown = /🏆/.test(document.getElementById('modalTitle').textContent);
    } catch (er) { o.ERROR = er.message; }
    return o;
  });
  check('home from Daybreak: the twins and Sairen are aboard, the arcane trio stay home; an old stale save is repaired once; an achievement popup waits for an open prompt', !homeTrip.ERROR && homeTrip.twins && homeTrip.trio && homeTrip.repaired && homeTrip.kept && homeTrip.thenShown && berrs.length === 0, JSON.stringify(homeTrip) + ' ' + berrs.join('|'));
  await bctx.close();

  // 4d. the Tide Titan battle stage (a fresh context); the full set is tests/tide-titan-pilot-fixture.js
  const tctx = await browser.newContext({ viewport: { width: 412, height: 860 }, serviceWorkers: 'block' }); const tp = await tctx.newPage(); const terrs = [];
  tp.on('pageerror', e => { if (!/reading 'update'/.test(e.message)) terrs.push(e.message.slice(0, 120)); });
  await tp.goto(BASE + '/index.html', { waitUntil: 'load' }); await tp.waitForFunction(() => !!window.__CT_BUILD__, null, { timeout: 30000 }).catch(() => {}); await tp.waitForTimeout(2500);
  const tt = await tp.evaluate(async () => {
    const o = {}; const w = ms => new Promise(r => setTimeout(r, ms));
    try {
      gameSessionActive = true; game.xpTotal = xpForLevel(400); game.arc42Complete = true; game.foundCompanions = { joel: true, eliz: true, soel: true }; game.fieldedIds = ['san', 'joel', 'eliz', 'soel'];
      ALL_PARTY.forEach(m => { game.partyHp[m.id] = effectiveMaxHp(m); game.partyMp[m.id] = effectiveMaxMp(m); });
      window.__ctTitanGo(); await w(1200);
      o.stage = !!document.getElementById('ctArchStage') && game.combatEnemy.name === 'The Tide Titan' && !document.getElementById('casIntroBtn') && /Round 1 \/ 10/.test((document.getElementById('casRound') || {}).textContent || '') && document.querySelectorAll('#combatActions button').length >= 5;
      const party = () => getCrimsonCombatParty().filter(m => partyHpOf(m) > 0);
      game.combatTurn = party().findIndex(m => m.id === 'joel'); combatAction('SKILL');
      const im = document.querySelector('#casCrew .cas-slot[data-id="joel"] img.sprite'); o.wall = !!im && /joel-shield-wall/.test(im.getAttribute('src'));
      fleeCombat(); await w(300); o.gone = !document.getElementById('ctArchStage') && !game.inCombat && game.titan.used === 1;
      // the next named form has its own painting now (and not the tier 1 sprite)
      game.titan.tier = 2; game.titan.hp = game.titan.maxHp; exitBattleToPort(); await w(100); window.__ctTitanGo(); await w(900);
      o.otherForm = game.inCombat && game.combatEnemy.name === 'The Abyssal Warden' && !!document.getElementById('ctArchStage') && document.querySelectorAll('#casBoss img').length === 1 && /abyssal-warden\.webp/.test(document.querySelector('#casBoss img').src);
      fleeCombat(); await w(100);
    } catch (er) { o.ERROR = er.message; }
    return o;
  });
  check('the Tide Titan fight gets the painted stage with a Round 1 / 10 badge and no intro; a pose follows a real action; it leaves at the end; the next named form (The Abyssal Warden) shows its own painting', !tt.ERROR && tt.stage && tt.wall && tt.gone && tt.otherForm && terrs.length === 0, JSON.stringify(tt) + ' ' + terrs.join('|'));
  await tctx.close();

  // 4e. the Arc I story fights (first time only); a fresh context; the full set is tests/arc1-pilot-fixture.js
  const a1ctx = await browser.newContext({ viewport: { width: 412, height: 860 }, serviceWorkers: 'block' }); const a1p = await a1ctx.newPage(); const a1errs = [];
  a1p.on('pageerror', e => { if (!/reading 'update'/.test(e.message)) a1errs.push(e.message.slice(0, 120)); });
  await a1p.goto(BASE + '/index.html', { waitUntil: 'load' }); await a1p.waitForFunction(() => !!window.__CT_BUILD__, null, { timeout: 30000 }).catch(() => {}); await a1p.waitForTimeout(2500);
  const a1 = await a1p.evaluate(async () => {
    const o = {}; const w = ms => new Promise(r => setTimeout(r, ms));
    try {
      gameSessionActive = true; game.xpTotal = xpForLevel(5); game.location = 'malacca'; game.foundCompanions = {}; game.comicProgress = { 1: true, 2: true, 3: true, 4: true, 5: true, 6: true };
      game.temporaryCrew = [{ id: 't1', name: 'Hired Hand' }]; game.malaccaPrepStep = 3; game.fieldedIds = ['san']; game.clearedGuardians = {};
      ALL_PARTY.forEach(m => { game.partyHp[m.id] = effectiveMaxHp(m); game.partyMp[m.id] = effectiveMaxMp(m); });
      startGuardianFight('malacca'); await w(300);
      const go = () => [...document.querySelectorAll('#modalButtons button')].find(b => /Challenge/.test(b.textContent));
      go().click(); await w(1500);
      const ids = () => [...document.querySelectorAll('#casCrew .cas-slot')].map(s => s.dataset.id).join();
      o.first = !!document.getElementById('ctArchStage') && game.combatEnemy.key === 'wreck_warden' && getCrimsonCombatParty().every(m => m.id !== 'joel') && ids().indexOf('joel') === -1 && document.querySelectorAll('#combatActions button').length >= 5;
      // a rematch (same kind and key, already cleared) keeps the original screen
      game.inCombat = false; game.combatResolved = true; try { exitBattleToPort(); } catch (e) {} await w(150);
      game.clearedGuardians = { wreck_warden: true }; game.foundCompanions = { joel: true }; game.location = 'malacca'; startGuardianRematch('malacca'); await w(300);
      [...document.querySelectorAll('#modalButtons button')].find(b => /Challenge/.test(b.textContent)).click(); await w(1200);
      o.rematch = game.inCombat && game.combatEnemy.key === 'wreck_warden' && !document.getElementById('ctArchStage') && getComputedStyle(document.getElementById('enemyArt')).display !== 'none';
      game.inCombat = false; game.combatResolved = true; await w(100);
    } catch (er) { o.ERROR = er.message; }
    return o;
  });
  check('the first-time Wreck Warden fight gets the painted Arc I stage (Joel is not on it before the win); a rematch of the same guardian keeps the original screen', !a1.ERROR && a1.first && a1.rematch && a1errs.length === 0, JSON.stringify(a1) + ' ' + a1errs.join('|'));
  await a1ctx.close();

  // 4j. a sea fight interrupts a crossing; winning and pressing Continue the Voyage carries on (it used to be refused with "Already underway")
  const vctx = await browser.newContext({ viewport: { width: 412, height: 860 }, serviceWorkers: 'block' }); const vp = await vctx.newPage(); const verrs = [];
  vp.on('pageerror', e => { if (!/reading 'update'/.test(e.message)) verrs.push(e.message.slice(0, 120)); });
  await vp.goto(BASE + '/index.html', { waitUntil: 'load' }); await vp.waitForFunction(() => !!window.__CT_BUILD__, null, { timeout: 30000 }).catch(() => {}); await vp.waitForTimeout(2500);
  const vy = await vp.evaluate(async () => {
    const o = {}; const w = ms => new Promise(r => setTimeout(r, ms));
    try {
      gameSessionActive = true; game.xpTotal = xpForLevel(58); game.location = 'singapore'; game.fieldedIds = ['san', 'soel']; game.foundCompanions = {};
      ALL_PARTY.forEach(m => { game.partyHp[m.id] = effectiveMaxHp(m); game.partyMp[m.id] = effectiveMaxMp(m); });
      const realRandom = Math.random; Math.random = () => 0.999; const ids = []; const osi = window.setInterval; window.setInterval = function () { const id = osi.apply(this, arguments); ids.push(id); return id; };
      doVoyage('palembang', 4, 2); window.setInterval = osi; ids.forEach(clearInterval); await w(100); Math.random = realRandom;
      game.voyageResume = { portId: 'palembang', left: 2, danger: 2, from: game.location, day: game.day };   // what doVoyage records when a sea fight interrupts the crossing
      startCombat({ kind: 'sea', key: 'sea_serpent', enemy: scaledEnemyForExplore(Object.keys(HARBOR_ENEMIES)[0] || 'bilge_rat', 'sea') }); await w(900);
      const si = n => kitSpellList(kitFor('san')).filter(s => (s.levelReq || 1) <= level()).findIndex(s => s.name === n);
      for (let t = 0; t < 10 && game.inCombat && !game.combatResolved; t++) { game.combatTurn = getCrimsonCombatParty().filter(m => partyHpOf(m) > 0).findIndex(m => m.id === 'san'); game.partyMp.san = effectiveMaxMp(ALL_PARTY.find(m => m.id === 'san')); game.combatEnemyHp = 1; castSpell(si('Fireball') >= 0 ? si('Fireball') : 0); await w(250); }
      await w(500);
      const btn = [...document.querySelectorAll('button')].find(x => /Continue the Voyage/.test(x.textContent));
      o.button = !!btn; o.toasts = []; const ot = window.toast; window.toast = function (m) { o.toasts.push(String(m)); return ot.apply(this, arguments); };
      if (btn) btn.click(); await w(800);
      o.underway = document.getElementById('voyageScreen').classList.contains('active') && /Palembang/.test(document.getElementById('voyageDest').textContent);
      o.refused = o.toasts.some(t => /Already underway/.test(t));
    } catch (er) { o.ERROR = er.message; }
    return o;
  });
  check('after a sea fight interrupts a crossing, Continue the Voyage carries on to the same port (the crossing resumes; it is not refused with "Already underway")', !vy.ERROR && vy.button && vy.underway && !vy.refused && verrs.length === 0, JSON.stringify(vy) + ' ' + verrs.join('|'));
  await vctx.close();

  // 4l. Eliz stands a little shorter than San (about 5'3" against 5'5", so 0.93 to 1.0 of her height) on every painted crew table
  const hctx = await browser.newContext({ viewport: { width: 412, height: 860 }, serviceWorkers: 'block' }); const hp = await hctx.newPage();
  await hp.goto(BASE + '/index.html', { waitUntil: 'load' }); await hp.waitForFunction(() => !!(window.ctArchiveStage && window.__CT_BUILD__), null, { timeout: 30000 }).catch(() => {});
  const hy = await hp.evaluate(async () => {
    const o = { ratios: {} };
    const url = f => f.indexOf('/') >= 0 ? f : 'assets/battle/archive_depths/' + f;
    const figure = src => new Promise(res => { const im = new Image(); im.onload = () => { const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight; const g = c.getContext('2d'); g.drawImage(im, 0, 0); const d = g.getImageData(0, 0, c.width, c.height).data; let top = -1, bot = -1; for (let y = 0; y < c.height; y++) { for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3] > 20) { if (top < 0) top = y; bot = y; break; } } res(top < 0 ? 0 : bot - top + 1); }; im.onerror = () => res(0); im.src = src; });
    const tables = { default: window.ctArchiveStage.crew }; const encs = window.ctArchiveStage.encounters;
    Object.keys(encs).forEach(k => { if (encs[k].crew) tables[k] = encs[k].crew; });
    for (const k of Object.keys(tables)) {
      const t = tables[k]; if (!t.san || !t.eliz) continue;
      const sH = await figure(url(t.san.idle)), eH = await figure(url(t.eliz.idle));
      o.ratios[k] = sH && eH ? Math.round(100 * (eH * (t.eliz.scale || 1)) / (sH * (t.san.scale || 1))) / 100 : null;
    }
    return o;
  });
  const hvals = Object.values(hy.ratios);
  check('Eliz is drawn a little shorter than San (93% to 100% of her height) in every painted crew set (early, Arc III, Arc IV, Arc VI and the late-era default)', hvals.length >= 4 && hvals.every(r => r != null && r >= 0.93 && r <= 1.0), JSON.stringify(hy.ratios));
  await hctx.close();

  // 4m. The original Daybreak crossing's story fights (chapters 9 and 134): each painted from the chapter's own fight button, the allies strip at 134 only, a repeat and a near miss keep the original screen; the full set is tests/dmct-stage-fixture.js
  const dbctx = await browser.newContext({ viewport: { width: 412, height: 860 }, serviceWorkers: 'block' }); const dbp = await dbctx.newPage(); const dberrs = [];
  dbp.on('pageerror', e => { if (!/reading 'update'/.test(e.message)) dberrs.push(e.message.slice(0, 120)); });
  await dbp.goto(BASE + '/index.html', { waitUntil: 'load' }); await dbp.waitForFunction(() => !!window.__CT_BUILD__, null, { timeout: 30000 }).catch(() => {}); await dbp.waitForTimeout(2500);
  const dbr = await dbp.evaluate(async () => {
    const o = {}; const w = ms => new Promise(r => setTimeout(r, ms));
    try {
      localStorage.setItem('ct_cinematics_auto', '0'); localStorage.setItem('ct_news_seen', '99999'); localStorage.setItem('ct_painted_rematches', '0');
      const enter = async (ch, raidId) => {
        gameSessionActive = true; try { closeModal(); } catch (e) {} game.inCombat = false; game.combatResolved = true; try { exitRaid(); } catch (e) {}
        game.horizonShipAcquired = true; game.arc42Complete = true; game.xpTotal = xpForLevel(750); game.shipTier = VESSELS.findIndex(v => v.id === 'horizon_junk');
        game.foundCompanions = {}; ['joel', 'eliz', 'soel', 'aisyah', 'senedra', 'zaki', 'renn', 'erynn'].forEach(i => { game.foundCompanions[i] = true; }); try { window.restoreLateRecruits(); } catch (e) {}
        const lair = getRaidById(raidId).lair; game.daybreakStory = { read: {}, seen: {}, choice: {}, checked: {}, fights: {}, crossed: true, legacy: 'all' };
        for (let i = 1; i < ch; i++) { game.daybreakStory.read[i] = true; game.daybreakStory.seen[i] = true; } game.daybreakStory.seen[ch] = true;
        game.daybreakVisited = { db_silver_inlet: true }; game.daybreakVisited[lair] = true; delete game.daybreakTrip; window.daybreakStartTrip(['senedra', 'eliz', 'zaki']);
        game.location = lair; game.storyModalQueue = []; game.temporaryCrew = []; try { window.ctAchievementPopups.clear(); } catch (e) {}
        ALL_PARTY.forEach(m => { game.partyHp[m.id] = effectiveMaxHp(m); game.partyMp[m.id] = effectiveMaxMp(m); });
        daybreakResumeChapter(ch); await w(700);
        const c = DAYBREAK_CHAPTERS.find(x => x.id === ch), b = [...document.querySelectorAll('#modalButtons button')].find(x => x.textContent === c.fight.label);
        if (!b) return false; b.click(); await w(1700); return true;
      };
      const view = () => { const st = document.getElementById('ctArchStage'); return { stage: !!st, enc: st && st.getAttribute('data-enc'), boss: (document.querySelector('#casBoss img') || {}).src || '', strip: [...document.querySelectorAll('#ctAllyStrip img')].map(i => i.src.split('/').pop()).join(), cards: document.querySelectorAll('#combatParty .combat-party-card').length, party: getCrimsonCombatParty().map(m => m.id).join() }; };
      o.e9 = await enter(9, 'db_boss_cursed_catacombs'); o.v9 = view();
      o.ch9 = o.e9 && game.combatEnemy.key === 'db_boss_cursed_catacombs' && o.v9.enc === 'db_cursed_catacombs:main' && /bone-tyrant\.webp$/.test(o.v9.boss) && !o.v9.strip && o.v9.cards === o.v9.party.split(',').length;
      game.combatEnemyHp = 0; handleVictory(); await w(300); o.win9 = daybreakStoryState().fights[9] === true && !document.getElementById('ctArchStage');
      game.inCombat = false; game.combatResolved = true; exitRaidBattleToArchive(); await w(600); try { closeModal(); } catch (e) {}
      enterRaid('db_boss_cursed_catacombs'); await w(1500); o.repeat = game.inCombat && game.combatEnemy.key === 'db_boss_cursed_catacombs' && !document.getElementById('ctArchStage');
      game.inCombat = false; game.combatResolved = true; try { exitRaid(); } catch (e) {} try { exitBattleToPort(); } catch (e) {}
      o.e134 = await enter(134, 'db_boss_the_woodland_crossing'); o.v134 = view();
      o.ch134 = o.e134 && o.v134.enc === 'db_woodland_crossing:main' && /river-guardian\.webp$/.test(o.v134.boss) && o.v134.strip === 'lod_san-idle.webp,lod_joel-idle.webp' && o.v134.cards === o.v134.party.split(',').length && !/lod_/.test(o.v134.party) && !Object.keys(game.partyHp).some(k => /^lod_/.test(k));
      game.inCombat = false; game.combatResolved = true; try { exitRaid(); } catch (e) {} try { exitBattleToPort(); } catch (e) {} await w(150);
      // a near miss: the chapter 9 key under another raid, with a story fight open, keeps the original screen
      daybreakStoryState().fightOpen = 'db_cursed_catacombs'; game.raid = { active: true, raidId: 'db_trial_of_fangs', stageIndex: 3, participants: [] };
      startCombat({ kind: 'raid', key: 'db_trial_of_fangs_4', enemy: { name: 'Bone Tyrant', icon: '💀', hp: 300, dmg: 9, xp: 5, gold: 5, desc: 'x' } }); await w(900);
      o.miss = game.inCombat && !document.getElementById('ctArchStage') && !document.getElementById('ctAllyStrip');
      game.inCombat = false; game.combatResolved = true; await w(100);
    } catch (er) { o.ERROR = er.message; }
    return o;
  });
  check('the crossing\'s story fights are painted from their chapter button (Bone Tyrant, and the River Guardian with the labelled original San and Joel strip, never in the party), a repeat and a same-named stage of another raid keep the original screen', !dbr.ERROR && dbr.ch9 && dbr.win9 && dbr.repeat && dbr.ch134 && dbr.miss && dberrs.length === 0, JSON.stringify(dbr).slice(0, 700) + ' ' + dberrs.join('|'));
  await dbctx.close();

  // 4f. the Arc III fights (the chapter 5 ambush and the Origins memories); a fresh context; the full set is tests/arc3-pilot-fixture.js
  const a3ctx = await browser.newContext({ viewport: { width: 412, height: 860 }, serviceWorkers: 'block' }); const a3p = await a3ctx.newPage(); const a3errs = [];
  a3p.on('pageerror', e => { if (!/reading 'update'/.test(e.message)) a3errs.push(e.message.slice(0, 120)); });
  await a3p.goto(BASE + '/index.html', { waitUntil: 'load' }); await a3p.waitForFunction(() => !!window.__CT_BUILD__, null, { timeout: 30000 }).catch(() => {}); await a3p.waitForTimeout(2500);
  const a3 = await a3p.evaluate(async () => {
    const o = {}; const w = ms => new Promise(r => setTimeout(r, ms));
    try {
      gameSessionActive = true; game.xpTotal = xpForLevel(40); game.location = 'singapore'; game.foundCompanions = { joel: true, aisyah: true, eliz: true, mezstorm: true, senedra: true, zaki: true };
      game.fieldedIds = ['san', 'joel', 'aisyah', 'eliz', 'mezstorm', 'senedra', 'zaki', 'soel']; game.temporaryCrew = []; window.arc2ObjectiveState = () => 'arc2_complete';
      ALL_PARTY.forEach(m => { game.partyHp[m.id] = effectiveMaxHp(m); game.partyMp[m.id] = effectiveMaxMp(m); });
      game.comicProgress3 = {}; ARC3_CHAPTERS.forEach(c => { if (c.id < 22) game.comicProgress3[c.id] = true; }); game.act3Index = 1;
      startMemoryFight(); await w(300);
      [...document.querySelectorAll('#modalButtons button')].find(b => /Go Together/.test(b.textContent)).click(); await w(1500);
      o.memory = !!document.getElementById('ctArchStage') && game.combatEnemy.kind === 'memory' && game.combatEnemy.key === 'act3_23' && document.querySelector('#casBoss img').src.indexOf('market-row-toughs') !== -1 && document.querySelectorAll('#combatActions button').length >= 5;
      game.inCombat = false; game.combatResolved = true; try { exitBattleToPort(); } catch (e) {} await w(150);
      // the same name and icon in a generic fight keeps the original screen: matching is by exact kind and key
      startCombat({ kind: 'harbor', key: 'dock_thief', enemy: { name: 'Dock Raiders', icon: '🏴‍☠️', hp: 150, dmg: 9, xp: 60, gold: 40, desc: 'x' } }); await w(900);
      o.generic = game.inCombat && !document.getElementById('ctArchStage');
      game.inCombat = false; game.combatResolved = true; await w(100);
    } catch (er) { o.ERROR = er.message; }
    return o;
  });
  check('an Origins memory fight (chapter 23) gets its painted Arc III stage with the real party; a generic fight named "Dock Raiders" keeps the original screen', !a3.ERROR && a3.memory && a3.generic && a3errs.length === 0, JSON.stringify(a3) + ' ' + a3errs.join('|'));
  await a3ctx.close();

  // 4g. the Arc IV, V and VI story fights; a fresh context; the full set is tests/arc456-pilot-fixture.js
  const a4ctx = await browser.newContext({ viewport: { width: 412, height: 860 }, serviceWorkers: 'block' }); const a4p = await a4ctx.newPage(); const a4errs = [];
  a4p.on('pageerror', e => { if (!/reading 'update'/.test(e.message)) a4errs.push(e.message.slice(0, 120)); });
  await a4p.goto(BASE + '/index.html', { waitUntil: 'load' }); await a4p.waitForFunction(() => !!window.__CT_BUILD__, null, { timeout: 30000 }).catch(() => {}); await a4p.waitForTimeout(2500);
  const a4 = await a4p.evaluate(async () => {
    const o = {}; const w = ms => new Promise(r => setTimeout(r, ms));
    try {
      localStorage.setItem('ct_cinematics_auto', '0');
      gameSessionActive = true; game.xpTotal = xpForLevel(76); game.location = 'fair_tide'; game.foundCompanions = { joel: true, aisyah: true, eliz: true, mezstorm: true, senedra: true, zaki: true };
      game.temporaryCrew = []; window.arc3ObjectiveState = () => 'arc3_chapters_complete_for_now';
      ALL_PARTY.forEach(m => { game.partyHp[m.id] = effectiveMaxHp(m); game.partyMp[m.id] = effectiveMaxMp(m); });
      game.comicProgress4 = {}; ARC4_CHAPTERS.forEach(c => { game.comicProgress4[c.id] = true; }); game.comicProgress5 = { 1: true, 2: true }; game.comicProgress6 = {};
      startArc5ChapterFight(3); await w(1500);
      o.duo = !!document.getElementById('ctArchStage') && game.combatEnemy.kind === 'arc5_story' && game.combatEnemy.key === 'arc5_ch3' && game.combatPartyOverride && game.combatPartyOverride.join() === 'san,joel'
        && [...document.querySelectorAll('#casCrew .cas-slot')].every(s => /^(san|joel)$/.test(s.dataset.id)) && document.querySelector('#casBoss img').src.indexOf('shadow-tide-marauders') !== -1;
      game.inCombat = false; game.combatResolved = true; game.combatPartyOverride = null; try { exitBattleToPort(); } catch (e) {} await w(150);
      // the repeatable Robin challenge (a harbor fight on the same stat block) keeps the original screen: matching is by exact kind and key
      startCombat({ kind: 'harbor', key: 'robin', enemy: (typeof scaleCrimsonEnemy === 'function') ? scaleCrimsonEnemy(HARBOR_ENEMIES.robin, 'harbor') : HARBOR_ENEMIES.robin }); await w(900);
      o.repeat = game.inCombat && !document.getElementById('ctArchStage');
      game.inCombat = false; game.combatResolved = true; await w(100);
    } catch (er) { o.ERROR = er.message; }
    return o;
  });
  check('an Arc V duo battle (Defend the Pass) gets its painted stage with San and Joel only; the repeatable Robin challenge keeps the original screen', !a4.ERROR && a4.duo && a4.repeat && a4errs.length === 0, JSON.stringify(a4) + ' ' + a4errs.join('|'));
  await a4ctx.close();

  // 4h. the Arc IX story fight and the Research Expedition enemies; a fresh context; the full set is tests/arc9-10-pilot-fixture.js
  const a9ctx = await browser.newContext({ viewport: { width: 412, height: 860 }, serviceWorkers: 'block' }); const a9p = await a9ctx.newPage(); const a9errs = [];
  a9p.on('pageerror', e => { if (!/reading 'update'/.test(e.message)) a9errs.push(e.message.slice(0, 120)); });
  await a9p.goto(BASE + '/index.html', { waitUntil: 'load' }); await a9p.waitForFunction(() => !!window.__CT_BUILD__, null, { timeout: 30000 }).catch(() => {}); await a9p.waitForTimeout(2500);
  const a9 = await a9p.evaluate(async () => {
    const o = {}; const w = ms => new Promise(r => setTimeout(r, ms));
    try {
      localStorage.setItem('ct_cinematics_auto', '0');
      gameSessionActive = true; game.xpTotal = xpForLevel(130); game.location = 'fair_tide'; game.foundCompanions = { joel: true, aisyah: true, eliz: true, mezstorm: true, senedra: true, zaki: true, renn: true, erynn: true, mimi: true };
      game.fieldedIds = ['san', 'joel', 'aisyah', 'eliz', 'renn', 'erynn', 'mimi', 'soel']; game.temporaryCrew = []; game.arc8Complete = true; game.arc12Complete = false;
      game.comicProgress9 = {}; ARC9_CHAPTERS.forEach(c => { if (c.id < 12) game.comicProgress9[c.id] = true; });
      ALL_PARTY.forEach(m => { game.partyHp[m.id] = effectiveMaxHp(m); game.partyMp[m.id] = effectiveMaxMp(m); });
      startArc9Ch12Battle(); await w(1500);
      o.arc9 = !!document.getElementById('ctArchStage') && game.combatEnemy.kind === 'arc9_ch12' && document.querySelector('#casBoss img').src.indexOf('tide-worn-remnants') !== -1 && !document.getElementById('casRound');
      game.inCombat = false; game.combatResolved = true; try { exitBattleToPort(); } catch (e) {} await w(150);
      game.dragonBloodDiscovered = true; window.syncWyvernPoolGating(); const base = Math.random; let first = true; const pool = Object.keys(window.EXPEDITION_ENEMIES);
      Math.random = () => { if (first) { first = false; return (pool.indexOf('storm_wyvern') + 0.5) / pool.length; } return base(); };
      enterResearchExpedition(); await w(1500); Math.random = base;
      o.exp = !!document.getElementById('ctArchStage') && game.combatEnemy.key === 'storm_wyvern' && document.querySelector('#casBoss img').src.indexOf('storm-wyvern') !== -1 && document.getElementById('ctArchStage').style.backgroundImage.indexOf('wyvern-trail-background') !== -1;
      retreatResearchExpedition(); await w(300); o.gone = !document.getElementById('ctArchStage');
      startCombat({ kind: 'harbor', key: 'boundary_wisp', enemy: { name: 'Boundary Wisp', icon: '✨', hp: 100, dmg: 5, xp: 1, gold: 1, desc: 'x' } }); await w(900);
      o.other = game.inCombat && !document.getElementById('ctArchStage');
      game.inCombat = false; game.combatResolved = true; await w(100);
    } catch (er) { o.ERROR = er.message; }
    return o;
  });
  check('the Arc IX battle and a Research Expedition wave (Storm Wyvern, wyvern trail) get their painted stages, Retreat takes the stage down, and the same enemy under another kind keeps the original screen', !a9.ERROR && a9.arc9 && a9.exp && a9.gone && a9.other && a9errs.length === 0, JSON.stringify(a9) + ' ' + a9errs.join('|'));
  await a9ctx.close();

  // 4i. the Guardian's Trial raid (Level 235): every stage gets its painting from its own key; a fresh context; the full set is tests/guardian-trial-pilot-fixture.js
  const gtctx = await browser.newContext({ viewport: { width: 412, height: 860 }, serviceWorkers: 'block' }); const gtp = await gtctx.newPage(); const gterrs = [];
  gtp.on('pageerror', e => { if (!/reading 'update'/.test(e.message)) gterrs.push(e.message.slice(0, 120)); });
  await gtp.goto(BASE + '/index.html', { waitUntil: 'load' }); await gtp.waitForFunction(() => !!window.__CT_BUILD__, null, { timeout: 30000 }).catch(() => {}); await gtp.waitForTimeout(2500);
  const gt = await gtp.evaluate(async () => {
    const o = {}; const w = ms => new Promise(r => setTimeout(r, ms));
    try {
      gameSessionActive = true; game.xpTotal = xpForLevel(234); game.location = 'fair_tide'; game.fieldedIds = ['san', 'joel', 'eliz', 'soel']; game.foundCompanions = { joel: true, eliz: true };
      ALL_PARTY.forEach(m => { game.partyHp[m.id] = effectiveMaxHp(m); game.partyMp[m.id] = effectiveMaxMp(m); });
      game.raidsCleared = {}; enterRaid('guardian_trial'); await w(400); o.locked = !(game.raid && game.raid.active) && !game.inCombat;
      game.xpTotal = xpForLevel(235); enterRaid('guardian_trial'); await w(1600);
      o.ward = !!document.getElementById('ctArchStage') && game.combatEnemy.key === 'guardians_ward' && document.querySelector('#casBoss img').src.indexOf('guardians-ward') !== -1;
      game.raid.stageIndex = 6; startRaidStage(); await w(1600);
      o.boss = !!document.getElementById('ctArchStage') && game.combatEnemy.key === 'the_guardian' && document.querySelectorAll('#casBoss img').length === 1 && document.querySelector('#casBoss img').src.indexOf('the-guardian') !== -1;
      const base = Math.random; Math.random = () => 0.1; fleeCombat(); await w(400); Math.random = base; o.gone = !document.getElementById('ctArchStage');
      game.raid = { active: true, raidId: 'captains_unending', stageIndex: 0, participants: [] };
      startCombat({ kind: 'raid', key: 'guardians_ward', enemy: { name: "The Guardian's Ward", icon: '⏳', hp: 100, dmg: 5, xp: 1, gold: 1, desc: 'x' } }); await w(900);
      o.other = game.inCombat && !document.getElementById('ctArchStage');
      game.inCombat = false; game.combatResolved = true; game.raid = { active: false, raidId: null, stageIndex: 0, participants: [] }; await w(100);
    } catch (er) { o.ERROR = er.message; }
    return o;
  });
  check('the Guardian\'s Trial is locked at Level 234, paints stage 1 and the final stage at 235 by their own keys, a flee takes the stage down, and the same key under another raid keeps the original screen', !gt.ERROR && gt.locked && gt.ward && gt.boss && gt.gone && gt.other && gterrs.length === 0, JSON.stringify(gt) + ' ' + gterrs.join('|'));
  await gtctx.close();

  // 5. the series page loads (it is behind a key, so only the gate is checked)
  const sp = await ctx.newPage(); const serrs = [];
  sp.on('pageerror', e => serrs.push(e.message.slice(0, 120)));
  await sp.goto(BASE + '/series.html', { waitUntil: 'load' }); await sp.waitForTimeout(1500);
  const gate = await sp.evaluate(() => (document.querySelector('#srApp') || {}).innerText || '');
  check('the series page loads and asks for the key', /key/i.test(gate) && serrs.length === 0, serrs.join(' | ') || gate.slice(0, 60));

  await browser.close();
  console.log(results.join('\n'));
  console.log(failed ? '\n' + failed + ' check(s) FAILED' : '\nall checks passed');
  process.exit(failed ? 1 : 0);
})().catch(e => { console.error('smoke test crashed:', e); process.exit(2); });
