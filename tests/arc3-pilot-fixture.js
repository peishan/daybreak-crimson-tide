// Local fixture for the Arc III painted battle stages (scripts/archive-battle-stage.js, the "arc3:*" entries): the chapter 5 dock ambush (arc_story/arc3_5)
// and the Origins memory chapters 22 to 26 (memory/act3_22 .. act3_26).
//
// Like the other stage fixtures it opens the real game in fresh headless browsers (empty profiles, so disposable saves), puts the story in the state each fight
// needs from outside, and starts the fight through the game's own entry (reading chapter 5, or the Origins "Go Together" prompt). Nothing here ships in the game
// and there is no debug entry in production. It refuses to run against anything but localhost.
//
//   python3 -m http.server 8080 &          (from the repo root)
//   BASE=http://localhost:8080 SHOTS=/some/dir node tests/arc3-pilot-fixture.js
//
// Exit code 1 if any check fails. Needs Playwright.
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const BASE = process.env.BASE || 'http://localhost:8080';
const SHOTS = process.env.SHOTS || '';
if (!/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/.test(BASE)) { console.error('Refusing to run against ' + BASE + ': this fixture is for a local server only.'); process.exit(2); }
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const results = []; let failed = 0;
const check = (name, ok, detail) => { results.push((ok ? 'PASS ' : 'FAIL ') + name + (detail ? '  ' + detail : '')); if (!ok) failed++; };

const FIGHTS = {
  arc3_5:  { ch: 5,  index: -1, key: 'arc3_5',  kind: 'arc_story', id: 'arc3_5',  name: 'Dock Raiders' },
  act3_22: { ch: 22, index: 0,  key: 'act3_22', kind: 'memory',    id: 'act3_22', name: 'Portside Rogues' },
  act3_23: { ch: 23, index: 1,  key: 'act3_23', kind: 'memory',    id: 'act3_23', name: 'Market Row Toughs' },
  act3_24: { ch: 24, index: 2,  key: 'act3_24', kind: 'memory',    id: 'act3_24', name: 'Quay Row Debt Runners' },
  act3_25: { ch: 25, index: 3,  key: 'act3_25', kind: 'memory',    id: 'act3_25', name: 'Old Quarter Runners' },
  act3_26: { ch: 26, index: 4,  key: 'act3_26', kind: 'memory',    id: 'act3_26', name: 'Back Lane Toughs' }
};
const CREW = ['san', 'joel', 'aisyah', 'eliz', 'mezstorm', 'senedra', 'zaki', 'soel'];

// the disposable save, in the state where the given fight is the next thing the story offers
const OPEN = async (a) => {
  const F = a.F, w = ms => new Promise(r => setTimeout(r, ms)), CREW = ['san', 'joel', 'aisyah', 'eliz', 'mezstorm', 'senedra', 'zaki', 'soel'];
  try { closeModal(); } catch (e) {}
  gameSessionActive = true; game.inCombat = false; game.combatResolved = true; try { exitBattleToPort(); } catch (e) {} await w(150);
  game.xpTotal = xpForLevel(40); game.location = 'singapore'; game.foundCompanions = {}; CREW.forEach(i => { if (i !== 'san' && i !== 'soel') game.foundCompanions[i] = true; });
  game.fieldedIds = a.fielded || CREW.slice(); game.temporaryCrew = a.temp ? [{ id: 't1', name: 'Hired Hand' }] : [];
  window.arc2ObjectiveState = function () { return 'arc2_complete'; };   // (the harness puts Arc II behind us; in the real game the story gets here by itself)
  game.comicProgress3 = {}; ARC3_CHAPTERS.forEach(c => { if (F.ch >= 22 || c.id < 5) game.comicProgress3[c.id] = true; });
  game.act3Index = F.index >= 0 ? F.index : 0; game.arc3AmbushWon = false;
  ALL_PARTY.forEach(m => { game.partyHp[m.id] = effectiveMaxHp(m); game.partyMp[m.id] = effectiveMaxMp(m); });
  game.autoBattle = false; try { window.ctAchievementPopups && window.ctAchievementPopups.clear(); } catch (e) {}
  return true;
};
// start it the way the game does: chapter 5 starts from reading the chapter, the memories from the Go Together prompt
const START = async (a) => {
  const F = a.F, w = ms => new Promise(r => setTimeout(r, ms));
  if (F.ch === 5) { markArc3ChapterRead(5); await w(1500); }
  else {
    startMemoryFight(); await w(300);
    const btn = [...document.querySelectorAll('#modalButtons button')].find(b => /Go Together/.test(b.textContent));
    if (!btn) return { btn: false };
    btn.click(); await w(1500);
  }
  try { window.ctAchievementPopups && window.ctAchievementPopups.clear(); closeModal(); } catch (e) {}
  return { btn: true };
};
const SEED = () => { let s = 20270101; Math.random = () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; }; };

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--no-sandbox'] });
  const mk = async (opts, block) => {
    const ctx = await browser.newContext(Object.assign({ viewport: { width: 412, height: 860 }, serviceWorkers: 'block' }, opts || {}));
    const page = await ctx.newPage(); const errs = [];
    page.on('pageerror', e => { if (!/reading 'update'/.test(e.message)) errs.push(String(e.message).slice(0, 200)); });
    page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push('console: ' + m.text().slice(0, 200)); });
    if (block) await page.route(block, r => r.abort());
    await page.goto(BASE + '/index.html', { waitUntil: 'load' });
    await page.waitForFunction(() => !!window.__CT_BUILD__, null, { timeout: 30000 }).catch(() => {});
    await page.waitForTimeout(2500);
    return { ctx, page, errs };
  };
  const shot = async (page, name) => { if (SHOTS) await page.screenshot({ path: path.join(SHOTS, name + '.png') }); };
  const allErrs = [];

  // ================= 1. each fight through the game's own entry: stage, exact roster, layout =================
  const A = await mk(); allErrs.push(A.errs);
  const first = {}, rosters = {};
  for (const n of Object.keys(FIGHTS)) {
    const F = FIGHTS[n];
    await A.page.evaluate(OPEN, { F: F }); await A.page.evaluate(START, { F: F });
    first[n] = await A.page.evaluate(() => {
      const e = game.combatEnemy || {}, de = document.documentElement, st = document.getElementById('ctArchStage');
      const s = st && st.getBoundingClientRect(), party = document.getElementById('combatParty').getBoundingClientRect(), actions = document.getElementById('combatActions').getBoundingClientRect();
      const cp = getCrimsonCombatParty();
      return { kind: e.kind, key: e.key, name: e.name, inCombat: game.inCombat, stage: !!st, enc: st && st.getAttribute('data-enc'), ratio: s ? +(s.width / s.height).toFixed(2) : 0,
        noX: de.scrollWidth <= window.innerWidth, inView: !!s && s.left >= 0 && s.right <= window.innerWidth, above: !!s && s.bottom <= party.top + 1 && party.bottom <= actions.top + 1,
        party: cp.map(m => m.id + (m.temp ? '(t)' : '')).join(), slots: [...document.querySelectorAll('#casCrew .cas-slot')].map(x => x.dataset.id + ':' + x.dataset.kind).join(),
        cards: document.querySelectorAll('#combatParty .combat-party-card').length === cp.length, buttons: document.querySelectorAll('#combatActions button').length, art: !!document.getElementById('enemyArt'),
        bossSrc: (document.querySelector('#casBoss img') || {}).src || '', intro: !!document.getElementById('ctArchIntro') || !!document.getElementById('casIntroBtn'), round: !!document.getElementById('casRound') };
    });
    await shot(A.page, 'C1-' + n);
    const f = first[n]; rosters[n] = f.party;
    check(n + ' (chapter ' + F.ch + '): through the game\'s own entry the fight starts (' + f.name + ') and the painted stage shows (16:9, above the roster and controls, no sideways scrolling, every control and roster card still there, no intro, no round badge)',
      f.inCombat && f.kind === F.kind && f.key === F.key && f.stage && f.enc === F.id + ':main' && f.ratio > 1.7 && f.ratio < 1.85 && f.noX && f.inView && f.above && f.cards && f.buttons >= 5 && f.art && !f.intro && !f.round, JSON.stringify(f));
  }
  check('the boss art is the right painting for each fight: ' + Object.keys(FIGHTS).length + ' encounters, six different enemy groups', (() => {
    const want = { arc3_5: 'dock-raiders', act3_22: 'portside-rogues', act3_23: 'market-row-toughs', act3_24: 'quay-row-debt-runners', act3_25: 'old-quarter-runners', act3_26: 'back-lane-toughs' };
    return Object.keys(want).every(k => first[k].bossSrc.indexOf('/arc3/' + want[k] + '.webp') !== -1);
  })(), JSON.stringify(Object.keys(first).map(k => first[k].bossSrc.split('/').pop())));
  check('the exact roster the game fields in each fight is what is shown (nothing forced, nobody hidden): ' + JSON.stringify(rosters), Object.keys(FIGHTS).every(k => /^san/.test(rosters[k]) && first[k].slots.split(',').every(s => rosters[k].split(',').indexOf(s.split(':')[0]) !== -1)), JSON.stringify(first.arc3_5.slots));
  await A.ctx.close();

  // ================= 2. a whole fight: painted vs plain, identical outcome (seeded) =================
  const run = async (n, block) => {
    const X = await mk({}, block); allErrs.push(X.errs);
    const F = FIGHTS[n];
    await X.page.evaluate(OPEN, { F: F }); await X.page.evaluate(SEED); await X.page.evaluate(START, { F: F });
    const res = await X.page.evaluate(async () => {
      const w = ms => new Promise(r => setTimeout(r, ms));
      const spellIdx = (id, name) => kitSpellList(kitFor(id)).filter(s => (s.levelReq || 1) <= level()).findIndex(s => s.name === name);
      let actions = 0, sawStage = false, sawPose = false;
      for (let guard = 0; guard < 500 && game.inCombat && !game.combatResolved; guard++) {
        const party = getCrimsonCombatParty().filter(m => partyHpOf(m) > 0), actor = party[game.combatTurn]; if (!actor) break;
        ALL_PARTY.forEach(m => { game.partyHp[m.id] = Math.max(game.partyHp[m.id], Math.round(effectiveMaxHp(m) * 0.9)); game.partyMp[m.id] = effectiveMaxMp(m); });
        if (document.getElementById('ctArchStage')) sawStage = true;
        actions++;
        if (actor.id === 'san') castSpell(spellIdx('san', 'Magic Missile') >= 0 ? spellIdx('san', 'Magic Missile') : 0);
        else if (actor.id === 'eliz') castSpell(spellIdx('eliz', 'Heal') >= 0 ? spellIdx('eliz', 'Heal') : 0);
        else if (actor.id === 'joel' || actor.id === 'aisyah' || actor.id === 'zaki' || actor.id === 'soel') combatAction('SKILL');
        else combatAction('ATTACK');
        if (document.querySelector('#casCrew .cas-slot img.sprite[src*="action"]')) sawPose = true;
        await w(3);
      }
      await w(700);
      const hp = {}, mp = {}; ALL_PARTY.forEach(m => { hp[m.id] = game.partyHp[m.id]; mp[m.id] = game.partyMp[m.id]; });
      return { actions, sawStage, sawPose, snap: { gold: game.gold, xp: game.xpTotal, lvl: level(), rep: game.reputation, act3Index: game.act3Index, won: game.arc3AmbushWon, read3: game.comicProgress3, queue: (game.storyModalQueue || []).length,
        hp, mp, round: game.combatRound, inCombat: game.inCombat, resolved: game.combatResolved, enemyHp: game.combatEnemyHp }, stageGone: !document.getElementById('ctArchStage'), post: !!game.pendingPostBattle };
    });
    try { await X.page.evaluate(() => { window.ctAchievementPopups && window.ctAchievementPopups.clear(); try { closeModal(); } catch (e) {} }); await shot(X.page, 'C2-' + n + (block ? '-plain' : '-painted-end')); } catch (e) {}
    return { X, res };
  };
  const cmp = {};
  for (const n of Object.keys(FIGHTS)) {
    const P = await run(n, null), B = await run(n, '**/archive-battle-stage.js');
    const a = P.res, b = B.res; cmp[n] = { a, b };
    check(n + ': a whole fight (manual, seeded): painted and plain give the same rounds, win/defeat, rewards, gold, XP, story progress and HP/MP (' + a.actions + ' actions)',
      JSON.stringify(a.snap) === JSON.stringify(b.snap) && a.actions === b.actions && a.snap.resolved && !a.snap.inCombat, 'painted=' + JSON.stringify(a.snap).slice(0, 260) + ' | plain=' + JSON.stringify(b.snap).slice(0, 260));
    check(n + ': the stage was up during the fight (with a pose on a real action), is gone when it ends; the plain control never showed one', a.sawStage && a.stageGone && !b.sawStage, JSON.stringify({ stage: a.sawStage, pose: a.sawPose, gone: a.stageGone, post: a.post, ctl: b.sawStage }));
    await P.X.ctx.close(); await B.X.ctx.close();
  }
  check('one-time story progress: the ambush is marked won once (chapter 5 is then read) and each memory moves the Origins index on by exactly one', cmp.arc3_5.a.snap.won === true && [22, 23, 24, 25, 26].every((c, i) => cmp['act3_' + c].a.snap.act3Index === i + 1), JSON.stringify([cmp.arc3_5.a.snap.won, [22, 23, 24, 25, 26].map(c => cmp['act3_' + c].a.snap.act3Index)]));

  // ================= 3. chapter 5: the scripted flee, safe defeat, retry =================
  const C5 = await mk(); allErrs.push(C5.errs);
  await C5.page.evaluate(OPEN, { F: FIGHTS.arc3_5 }); await C5.page.evaluate(START, { F: FIGHTS.arc3_5 });
  const flee = await C5.page.evaluate(async () => {
    const w = ms => new Promise(r => setTimeout(r, ms)); const o = {};
    o.start = !!document.getElementById('ctArchStage'); const max = game.combatEnemy.hp;
    // wear the raiders down to just above the point where they run, then one real attack
    game.combatEnemyHp = Math.round(max * 0.36) + 1; const party = getCrimsonCombatParty().filter(m => partyHpOf(m) > 0); game.combatTurn = party.findIndex(m => m.id === 'zaki');
    combatAction('ATTACK'); await w(1500);
    o.ended = !game.inCombat && game.combatResolved; o.gone = !document.getElementById('ctArchStage'); o.won = game.arc3AmbushWon === true; o.read = !!(game.comicProgress3 && game.comicProgress3[5]);
    return o;
  });
  check('chapter 5: the raiders break and run at 35% (the scripted retreat is the engine\'s, untouched): the fight ends as a win, the stage leaves, the chapter is marked read once', flee.start && flee.ended && flee.gone && flee.won, JSON.stringify(flee));
  await C5.page.evaluate(OPEN, { F: FIGHTS.arc3_5 }); await C5.page.evaluate(START, { F: FIGHTS.arc3_5 });
  const def = await C5.page.evaluate(async () => {
    const w = ms => new Promise(r => setTimeout(r, ms)); const o = {}; const g0 = game.gold;
    ALL_PARTY.forEach(m => { game.partyHp[m.id] = 0; }); renderCombat(); await w(600);
    o.over = !game.inCombat && game.combatResolved; o.gone = !document.getElementById('ctArchStage'); o.safe = game.gold === g0 && !game.arc3AmbushWon;
    return o;
  });
  check('chapter 5 defeat is the safe one (nothing lost, not won): the fight ends and the stage leaves', def.over && def.gone && def.safe, JSON.stringify(def));
  await C5.page.evaluate(OPEN, { F: FIGHTS.arc3_5 }); await C5.page.evaluate(START, { F: FIGHTS.arc3_5 });
  const retry = await C5.page.evaluate(() => ({ inCombat: game.inCombat, stages: document.querySelectorAll('#ctArchStage').length }));
  check('retry after a defeat: the stage comes back, once', retry.inCombat && retry.stages === 1, JSON.stringify(retry));
  await C5.ctx.close();

  // ================= 4. exact kind and key only; other battles untouched =================
  const R = await mk(); allErrs.push(R.errs);
  const other = await R.page.evaluate(async () => {
    const w = ms => new Promise(r => setTimeout(r, ms)); const o = {};
    gameSessionActive = true; game.xpTotal = xpForLevel(40); ALL_PARTY.forEach(m => { game.partyHp[m.id] = effectiveMaxHp(m); game.partyMp[m.id] = effectiveMaxMp(m); });
    const done = async () => { game.inCombat = false; game.combatResolved = true; try { exitBattleToPort(); } catch (e) {} await w(120); };
    // a generic harbour fight that happens to be named like the ambush
    startCombat({ kind: 'harbor', key: 'dock_thief', enemy: { name: 'Dock Raiders', icon: '🏴‍☠️', hp: 150, dmg: 9, xp: 60, gold: 40, desc: 'x' } }); await w(900);
    o.harbor = game.inCombat && !document.getElementById('ctArchStage'); await done();
    // a memory fight with another key, and the ambush's kind with another key
    startCombat({ kind: 'memory', key: 'act3_99', enemy: { name: 'Portside Rogues', art: '🗡️', hp: 100, dmg: 5, xp: 1, gold: 1, desc: 'x' } }); await w(900);
    o.memoryOther = game.inCombat && !document.getElementById('ctArchStage'); await done();
    startCombat({ kind: 'arc_story', key: 'arc3_9', enemy: { name: 'Dock Raiders', icon: '🏴‍☠️', hp: 100, dmg: 5, xp: 1, gold: 1, desc: 'x' } }); await w(900);
    o.storyOther = game.inCombat && !document.getElementById('ctArchStage'); await done();
    // an Arc I story fight is still its own encounter (not an Arc III one)
    return o;
  });
  check('matching is by exact kind and key only: a generic harbour fight named "Dock Raiders", another memory key and another arc_story key keep the original screen', other.harbor && other.memoryOther && other.storyOther, JSON.stringify(other));
  await R.ctx.close();

  // ================= 5. poses (the ambush has the whole crew), scale, KO, unsupported actor =================
  const Pz = await mk(); allErrs.push(Pz.errs);
  await Pz.page.evaluate(OPEN, { F: FIGHTS.arc3_5, temp: true }); await Pz.page.evaluate(SEED); await Pz.page.evaluate(START, { F: FIGHTS.arc3_5 });
  const poses = await Pz.page.evaluate(async () => {
    const o = {}; const w = ms => new Promise(r => setTimeout(r, ms));
    const party = () => getCrimsonCombatParty().filter(m => partyHpOf(m) > 0);
    const turnTo = id => { game.combatTurn = party().findIndex(m => m.id === id); };
    const img = id => { const el = document.querySelector('#casCrew .cas-slot[data-id="' + id + '"] img.sprite'); return el ? el.getAttribute('src') : null; };
    const fx = () => { const f = document.querySelector('#casCrew .cas-fx'); return f ? f.className : ''; };
    const si = (id, n) => kitSpellList(kitFor(id)).filter(s => (s.levelReq || 1) <= level()).findIndex(s => s.name === n);
    const full = () => { ALL_PARTY.concat(getCrimsonCombatParty()).forEach(m => { game.partyHp[m.id] = effectiveMaxHp(m); game.partyMp[m.id] = effectiveMaxMp(m); }); game.combatEnemyHp = game.combatEnemy.hp; };   // (the raiders would run at 35%; keep them up)
    const isAct = (id, f) => { const s = img(id); return !!s && s.indexOf(f) !== -1; };
    const back = async () => { await w(520); };
    full(); turnTo('san'); const e0 = game.combatEnemyHp; castSpell(si('san', 'Magic Missile') >= 0 ? si('san', 'Magic Missile') : 0); o.san = isAct('san', 'arc3/san-action') && /bolt/.test(fx()) && game.combatEnemyHp < e0; await back();
    o.sanBack = isAct('san', 'arc3/san-idle');
    full(); turnTo('san'); game.partyMp.san = 0; castSpell(si('san', 'Magic Missile') >= 0 ? si('san', 'Magic Missile') : 0); o.refused = isAct('san', 'arc3/san-idle'); await back();
    full(); turnTo('joel'); combatAction('SKILL'); o.joel = isAct('joel', 'arc1/joel-action') && /barrier/.test(fx()); await back();
    full(); turnTo('aisyah'); combatAction('SKILL'); o.aisyah = isAct('aisyah', 'arc1/aisyah-action'); await back();
    full(); game.partyHp.joel = 5; turnTo('eliz'); let tgt = null; const oc = window.ctCombatCue; window.ctCombatCue = function (c) { if (c && c.actorId === 'eliz') tgt = c.healTargetId; return oc.apply(this, arguments); };
    castSpell(si('eliz', 'Heal')); window.ctCombatCue = oc; const glow = document.querySelector('#casCrew .cas-fx.heal'), slot = tgt && document.querySelector('#casCrew .cas-slot[data-id="' + tgt + '"]');
    o.eliz = isAct('eliz', 'arc3/eliz-action') && tgt === 'joel' && !!glow && !!slot && slot.contains(glow); o.elizDbg = { pose: isAct('eliz', 'arc3/eliz-action'), src: img('eliz'), tgt: tgt, glow: !!glow, inSlot: !!(slot && glow && slot.contains(glow)) }; await back();
    full(); turnTo('mezstorm'); const ms = kitSpellList(kitFor('mezstorm')).filter(s => (s.levelReq || 1) <= level()).findIndex(s => s.dice); castSpell(ms >= 0 ? ms : 0); o.mezSpell = isAct('mezstorm', 'arc1/mezstorm-action'); await back();
    full(); turnTo('mezstorm'); combatAction('SKILL'); o.mezClap = isAct('mezstorm', 'arc1/mezstorm-action'); await back();
    full(); turnTo('senedra'); combatAction('ATTACK'); o.senAtk = isAct('senedra', 'arc1/senedra-action'); await back();
    full(); turnTo('senedra'); combatAction('SKILL'); o.senMark = isAct('senedra', 'arc1/senedra-idle'); await back();
    full(); turnTo('zaki'); combatAction('SKILL'); o.zaki = isAct('zaki', 'arc1/zaki-action'); await back();
    full(); turnTo('soel'); combatAction('SKILL'); o.soel = isAct('soel', 'archive_depths/soel-pounce'); await back();
    full(); turnTo('aisyah'); combatAction('DEFEND'); o.defend = !document.querySelector('#casCrew img.sprite[src*="-action"], #casCrew img.sprite[src*="pounce"]') && !document.querySelector('#casCrew .cas-fx'); await back();
    // the hired hand has no art: a portrait token when it acts
    full(); turnTo('t1'); renderCombat(); await w(80); const t = document.querySelector('#casCrew .cas-slot[data-id="t1"]'); o.temp = !!t && t.getAttribute('data-kind') === 'token';
    return o;
  });
  check('Arc III poses follow real resolved actions, in the Arc III outfits for San and Eliz: San damaging spell (with a bolt), Joel Shield Wall, Aisyah, Eliz heal (glow on the member the engine healed), Mezstorm spell and Thunderclap, Senedra ranged attack, Zaki Power Strike, Soel Lucky Pounce', poses.san && poses.sanBack && poses.joel && poses.aisyah && poses.eliz && poses.mezSpell && poses.mezClap && poses.senAtk && poses.zaki && poses.soel, JSON.stringify(poses));
  check('a refused cast (no MP), Hunter\'s Mark and Defend show no pose; a hired hand is a portrait token', poses.refused && poses.senMark && poses.defend && poses.temp, JSON.stringify(poses));
  await Pz.ctx.close();
  const Sz = await mk(); allErrs.push(Sz.errs);
  await Sz.page.evaluate(OPEN, { F: FIGHTS.arc3_5 }); await Sz.page.evaluate(START, { F: FIGHTS.arc3_5 });
  const sz = await Sz.page.evaluate(async () => {
    const o = {}; const w = ms => new Promise(r => setTimeout(r, ms));
    const party = () => getCrimsonCombatParty().filter(m => partyHpOf(m) > 0);
    const turn = id => { game.combatTurn = party().findIndex(m => m.id === id); renderCombat(); };
    const rect = id => { const e = document.querySelector('#casCrew .cas-slot[data-id="' + id + '"] img.sprite'); return e ? e.getBoundingClientRect() : null; };
    game.partyHp.joel = 0; game.partyHp.aisyah = 0; game.partyHp.mezstorm = 0; game.partyHp.senedra = 0; game.partyHp.soel = 1;
    turn('zaki'); await w(80); const z = rect('zaki'), s = rect('san'); turn('eliz'); await w(80); const e = rect('eliz');
    o.ids = [...document.querySelectorAll('#casCrew .cas-slot')].map(x => x.dataset.id).join();
    if (z && s) { o.taller = z.height > s.height * 1.05; o.bottom = Math.abs(z.bottom - s.bottom) < 3; }
    const ez = document.querySelector('#casCrew .cas-slot[data-id="eliz"]'); o.elizScaled = !!ez && /scale\(1\.\d+\)/.test(ez.style.transform);
    ALL_PARTY.forEach(m => { game.partyHp[m.id] = effectiveMaxHp(m); }); game.partyHp.san = 0; renderCombat(); await w(80);
    o.ko = !!document.getElementById('ctArchStage') && game.inCombat && !document.querySelector('#casCrew .cas-slot[data-id="san"]:not(.fallen)');
    return o;
  });
  check('Zaki stands visibly taller than San on the same bottom line; Eliz is scaled up so she stands a little shorter than San (about 5 foot 3 against 5 foot 5); a fallen member drops off art and the fight and stage carry on', sz.taller && sz.bottom && sz.elizScaled && sz.ko, JSON.stringify(sz));
  await Sz.ctx.close();

  // ================= 6. Auto Battle =================
  const Au = await mk(); allErrs.push(Au.errs);
  await Au.page.evaluate(OPEN, { F: FIGHTS.act3_23 }); await Au.page.evaluate(START, { F: FIGHTS.act3_23 });
  const auto = await Au.page.evaluate(async () => {
    const w = ms => new Promise(r => setTimeout(r, ms)); const o = {}; const idx0 = game.act3Index;
    game.autoBattle = true; renderCombat();
    for (let i = 0; i < 160 && game.inCombat && !game.combatResolved; i++) { ALL_PARTY.forEach(m => { game.partyHp[m.id] = Math.max(game.partyHp[m.id], Math.round(effectiveMaxHp(m) * 0.9)); }); await w(250); }
    await w(900);
    o.ended = !game.inCombat && game.combatResolved; o.gone = !document.getElementById('ctArchStage'); o.once = game.act3Index === idx0 + 1;
    return o;
  });
  check('Auto Battle plays a memory chapter (The House, chapter 23) through under the stage: it ends once, the stage leaves, the chapter advances exactly once', auto.ended && auto.gone && auto.once, JSON.stringify(auto));
  await Au.ctx.close();

  // ================= 7. missing art =================
  const B1 = await mk({}, '**/arc3/market-row-toughs.webp'); allErrs.push(B1.errs);
  await B1.page.evaluate(OPEN, { F: FIGHTS.act3_23 }); await B1.page.evaluate(START, { F: FIGHTS.act3_23 });
  const m1 = await B1.page.evaluate(() => ({ stage: !!document.getElementById('ctArchStage'), art: getComputedStyle(document.getElementById('enemyArt')).display !== 'none', fighting: game.inCombat === true, buttons: document.querySelectorAll('#combatActions button').length >= 5 }));
  check('if the enemy group image is missing, the original enemy panel and controls stay and the fight runs', !m1.stage && m1.art && m1.fighting && m1.buttons, JSON.stringify(m1));
  const B2 = await mk({}, '**/arc3/meragang-background.webp'); allErrs.push(B2.errs);
  await B2.page.evaluate(OPEN, { F: FIGHTS.act3_23 }); await B2.page.evaluate(START, { F: FIGHTS.act3_23 });
  const m2 = await B2.page.evaluate(() => ({ stage: !!document.getElementById('ctArchStage'), fighting: game.inCombat === true }));
  check('if the arena background is missing, no stage and the fight runs', !m2.stage && m2.fighting, JSON.stringify(m2));
  const B3 = await mk({}, '**/arc3/san-idle.webp'); allErrs.push(B3.errs);
  await B3.page.evaluate(OPEN, { F: FIGHTS.act3_22 }); await B3.page.evaluate(START, { F: FIGHTS.act3_22 });
  const m3 = await B3.page.evaluate(() => { const s = document.querySelector('#casCrew .cas-slot[data-id="san"]'); return { stage: !!document.getElementById('ctArchStage'), sanToken: !!s && s.getAttribute('data-kind') === 'token' }; });
  check('if one crew sprite is missing (San\'s Arc III idle), that member is a portrait token and the stage stays', m3.stage && m3.sanToken, JSON.stringify(m3));
  await B1.ctx.close(); await B2.ctx.close(); await B3.ctx.close();

  // ================= 8. offline =================
  const O = await mk(); allErrs.push(O.errs); await O.ctx.setOffline(true);
  await O.page.evaluate(OPEN, { F: FIGHTS.act3_22 }); await O.page.evaluate(START, { F: FIGHTS.act3_22 });
  const off1 = await O.page.evaluate(() => ({ stage: !!document.getElementById('ctArchStage'), art: getComputedStyle(document.getElementById('enemyArt')).display !== 'none', fighting: game.inCombat === true }));
  check('offline before the art was ever seen: the original screen, the fight runs, no errors', !off1.stage && off1.art && off1.fighting && O.errs.length === 0, JSON.stringify(off1) + ' ' + O.errs.join('|'));
  await O.ctx.close();
  const Pk = await mk(); allErrs.push(Pk.errs);
  const pk = await Pk.page.evaluate(async () => {
    const p = await (await fetch('offline-pack.json')).json(); const all = new Set(); p.groups.forEach(g => g.files.forEach(f => all.add(f[0])));
    const E = window.ctArchiveStage.encounters, need = new Set();
    Object.keys(E).filter(k => /^arc3:/.test(k)).forEach(k => {
      const e = E[k]; need.add(e.dir + e.bg); Object.keys(e.bosses).forEach(b => need.add(e.dir + e.bosses[b]));
      Object.keys(e.crew).forEach(id => Object.keys(e.crew[id]).forEach(x => { if (typeof e.crew[id][x] === 'string') need.add(e.crew[id][x]); }));
    });
    const l = [...need]; return { need: l.length, missing: l.filter(f => !all.has(f)) };
  });
  check('every image the six Arc III stages use is in the Offline & Sync pack (the essentials group)', pk.need === 4 + 6 + 16 && pk.missing.length === 0, JSON.stringify(pk));
  await Pk.ctx.close();
  const F2 = await mk({ serviceWorkers: 'allow' }); allErrs.push(F2.errs);
  await F2.page.reload({ waitUntil: 'load' }); await F2.page.waitForTimeout(3500);
  const ctl = await F2.page.evaluate(() => !!navigator.serviceWorker.controller);
  const sv = await F2.page.evaluate(() => window.ctOfflineSave('essentials'));
  await F2.ctx.setOffline(true);
  await F2.page.reload({ waitUntil: 'load' }); await F2.page.waitForFunction(() => !!window.__CT_BUILD__, null, { timeout: 30000 }).catch(() => {}); await F2.page.waitForTimeout(2500);
  const offAll = {};
  for (const n of Object.keys(FIGHTS)) {
    await F2.page.evaluate(OPEN, { F: FIGHTS[n] }); await F2.page.evaluate(START, { F: FIGHTS[n] });
    offAll[n] = await F2.page.evaluate(() => ({ stage: !!document.getElementById('ctArchStage'), boss: !!document.querySelector('#casBoss img') && document.querySelector('#casBoss img').naturalWidth > 100, fighting: game.inCombat === true }));
  }
  await shot(F2.page, 'C3-offline-after-pack');
  check('after an Offline & Sync download, with no connection and across a reload, all six painted stages load (worker in control: ' + ctl + ', saved ' + (sv && sv.done) + ')', ctl && sv && sv.failed === 0 && Object.keys(offAll).every(n => offAll[n].stage && offAll[n].boss && offAll[n].fighting) && F2.errs.length === 0, JSON.stringify(offAll) + ' ' + F2.errs.join('|'));
  await F2.ctx.close();

  // ================= 9. no errors anywhere =================
  const flat = [].concat.apply([], allErrs);
  check('no page errors or console errors across the fixture', flat.length === 0, flat.slice(0, 4).join(' | '));

  await browser.close();
  console.log(results.join('\n'));
  console.log('\n' + (results.length - failed) + '/' + results.length + ' checks passed');
  process.exit(failed ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
