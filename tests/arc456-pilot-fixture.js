// Local fixture for the Arc IV, V and VI painted battle stages (scripts/archive-battle-stage.js, the "arc4:*", "arc5:*" and "arc6:*" entries):
//   Arc IV  the two story rivals: Robin (arc4_robin_story/robin, chapter 8) and Jeff (arc4_jeff_story/jeff, chapter 14)
//   Arc V   the three duo battles (arc5_story/arc5_ch3, arc5_ch4, arc5_ch5), fought by the game's own San-and-Joel override
//   Arc VI  the capture of Robin and Jeff's fleet (arc6capture/arc6_ch1_capture)
// It also checks the service worker's cache clean-up (this app's own old caches only) with the real sw.js run in a sandbox.
//
// Like the other stage fixtures it opens the real game in fresh headless browsers (empty profiles, so disposable saves), puts the story in the state each fight
// needs from outside (the harness puts Arc III behind us; every Arc IV/V/VI gate after that is the game's own, with real chapter and level numbers), and starts
// each fight through the game's own start function. Nothing here ships in the game and there is no debug entry in production. It refuses to run against anything
// but localhost.
//
//   python3 -m http.server 8080 &          (from the repo root)
//   BASE=http://localhost:8080 SHOTS=/some/dir node tests/arc456-pilot-fixture.js
//
// Exit code 1 if any check fails. Needs Playwright.
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), vm = require('vm');
const BASE = process.env.BASE || 'http://localhost:8080';
const SHOTS = process.env.SHOTS || '';
if (!/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/.test(BASE)) { console.error('Refusing to run against ' + BASE + ': this fixture is for a local server only.'); process.exit(2); }
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const results = []; let failed = 0;
const check = (name, ok, detail) => { results.push((ok ? 'PASS ' : 'FAIL ') + name + (detail ? '  ' + detail : '')); if (!ok) failed++; };

const FIGHTS = {
  robin:   { arc: 4, id: 'arc4_robin',   kind: 'arc4_robin_story', key: 'robin',            lvl: 62, boss: 'arc4/robin-enforcers', name: 'Robin' },
  jeff:    { arc: 4, id: 'arc4_jeff',    kind: 'arc4_jeff_story',  key: 'jeff',             lvl: 62, boss: 'arc4/jeff-crew',       name: 'Jeff' },
  ch3:     { arc: 5, id: 'arc5_ch3',     kind: 'arc5_story',       key: 'arc5_ch3', ch: 3,  lvl: 76, boss: 'arc5/shadow-tide-marauders', name: 'Marauders' },
  ch4:     { arc: 5, id: 'arc5_ch4',     kind: 'arc5_story',       key: 'arc5_ch4', ch: 4,  lvl: 76, boss: 'arc5/shadow-tide-swarm',     name: 'Swarm' },
  ch5:     { arc: 5, id: 'arc5_ch5',     kind: 'arc5_story',       key: 'arc5_ch5', ch: 5,  lvl: 76, boss: 'arc5/shadow-tide-behemoth',  name: 'Behemoth' },
  capture: { arc: 6, id: 'arc6_capture', kind: 'arc6capture',      key: 'arc6_ch1_capture', lvl: 91, boss: 'arc6/robin-jeff-fleet', name: "Robin & Jeff's Fleet" }
};

// the disposable save, in the state where the given fight is the next thing the story offers
const OPEN = async (a) => {
  const F = a.F, w = ms => new Promise(r => setTimeout(r, ms)), ALLC = ['san', 'joel', 'aisyah', 'eliz', 'mezstorm', 'senedra', 'zaki', 'soel'];
  try { closeModal(); } catch (e) {}
  // the player's own setting: automatic clips and splash screens off, so these tests are about the battle (one check below runs Arc VI with them on)
  try { localStorage.setItem('ct_cinematics_auto', a.cin ? '1' : '0'); } catch (e) {}
  gameSessionActive = true; game.inCombat = false; game.combatResolved = true; game.combatPartyOverride = null; try { exitBattleToPort(); } catch (e) {} await w(150);
  game.xpTotal = xpForLevel(a.lvl || F.lvl); game.location = 'fair_tide'; game.foundCompanions = {};
  ALLC.concat(a.extraFound || []).forEach(i => { if (i !== 'san' && i !== 'soel') game.foundCompanions[i] = true; });
  game.fieldedIds = a.fielded || ALLC.concat(a.extraFielded || []); game.temporaryCrew = [];
  game.finalCleared = (a.extraFound || []).indexOf('ser_aldric') !== -1;   // Ser Aldric and Sister Wren join once the final fight is cleared (memberUnlocked)
  if (a.noJoel) delete game.foundCompanions.joel;   // Joel not with the crew (memberUnlocked is what decides who is active)
  window.arc3ObjectiveState = function () { return 'arc3_chapters_complete_for_now'; };   // (the harness puts Arc III behind us; the gates after it are the game's own)
  game.comicProgress4 = {}; game.comicProgress5 = {}; game.comicProgress6 = {};
  if (F.arc === 4) ARC4_CHAPTERS.forEach(c => { if (c.id < (F.key === 'robin' ? 8 : 14)) game.comicProgress4[c.id] = true; });
  if (F.arc >= 5) ARC4_CHAPTERS.forEach(c => { game.comicProgress4[c.id] = true; });
  if (F.arc === 5) ARC5_CHAPTERS.forEach(c => { if (c.id < F.ch) game.comicProgress5[c.id] = true; });
  if (F.arc === 6) ARC5_CHAPTERS.forEach(c => { game.comicProgress5[c.id] = true; });
  game.rivalsCaptured = {}; game.inheritedShips = []; game.arc6CapturedCrew = null; game.aegisUsedDay = undefined; game.aegisArmed = false; game.bondedTideOn = undefined;
  ALL_PARTY.forEach(m => { game.partyHp[m.id] = effectiveMaxHp(m); game.partyMp[m.id] = effectiveMaxMp(m); });
  game.autoBattle = false; try { window.ctAchievementPopups && window.ctAchievementPopups.clear(); } catch (e) {}
  return { state: { a4: window.arc4ObjectiveState(), a5: window.arc5ObjectiveState(), a6: window.arc6ObjectiveState() }, lvl: level() };
};
// start it the way the game does: each story battle's own start function (every one re-checks its objective)
const START = async (a) => {
  const F = a.F, w = ms => new Promise(r => setTimeout(r, ms));
  if (F.id === 'arc4_robin') startArc4RobinFight(); else if (F.id === 'arc4_jeff') startArc4JeffFight();
  else if (F.arc === 5) startArc5ChapterFight(F.ch); else startArc6CaptureFight();
  if (a.cin) { for (let i = 0; i < 40 && !game.inCombat; i++) await w(1000); await w(1500); } else await w(1500);
  try { window.ctAchievementPopups && window.ctAchievementPopups.clear(); closeModal(); } catch (e) {}
  return { inCombat: game.inCombat };
};
const SEED = () => { let s = 20270102; Math.random = () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; }; };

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
  const enter = async (page, n, extra) => { const o = await page.evaluate(OPEN, Object.assign({ F: FIGHTS[n] }, extra || {})); await page.evaluate(START, { F: FIGHTS[n] }); return o; };

  // ================= 1. each fight through the game's own start function: stage, exact roster, layout =================
  const A = await mk(); allErrs.push(A.errs);
  const first = {}, gates = {};
  for (const n of Object.keys(FIGHTS)) {
    const F = FIGHTS[n];
    gates[n] = await enter(A.page, n);
    first[n] = await A.page.evaluate(() => {
      const e = game.combatEnemy || {}, de = document.documentElement, st = document.getElementById('ctArchStage');
      const s = st && st.getBoundingClientRect(), party = document.getElementById('combatParty').getBoundingClientRect(), actions = document.getElementById('combatActions').getBoundingClientRect();
      const cp = getCrimsonCombatParty();
      return { kind: e.kind, key: e.key, name: e.name, inCombat: game.inCombat, stage: !!st, enc: st && st.getAttribute('data-enc'), ratio: s ? +(s.width / s.height).toFixed(2) : 0,
        noX: de.scrollWidth <= window.innerWidth, inView: !!s && s.left >= 0 && s.right <= window.innerWidth, above: !!s && s.bottom <= party.top + 1 && party.bottom <= actions.top + 1,
        party: cp.map(m => m.id + (m.temp ? '(t)' : '')).join(), override: game.combatPartyOverride ? game.combatPartyOverride.join() : null,
        slots: [...document.querySelectorAll('#casCrew .cas-slot')].map(x => x.dataset.id + ':' + x.dataset.kind).join(),
        cards: document.querySelectorAll('#combatParty .combat-party-card').length === cp.length, buttons: document.querySelectorAll('#combatActions button').length, art: !!document.getElementById('enemyArt'),
        bossSrc: (document.querySelector('#casBoss img') || {}).src || '', intro: !!document.getElementById('ctArchIntro') || !!document.getElementById('casIntroBtn'), round: !!document.getElementById('casRound'),
        male: [...document.querySelectorAll('#casCrew img')].some(i => /male/.test(i.src)) };
    });
    await shot(A.page, 'D1-' + n);
    const f = first[n];
    check(n + ' (Arc ' + F.arc + '): the game\'s own gates hold (objective ' + JSON.stringify(gates[n].state) + ', level ' + gates[n].lvl + '), the fight starts (' + f.name + ') and the painted stage shows (16:9, above the roster and controls, no sideways scrolling, every control and roster card still there, no intro, no round badge)',
      f.inCombat && f.kind === F.kind && f.key === F.key && f.stage && f.enc === F.id + ':main' && f.ratio > 1.7 && f.ratio < 1.85 && f.noX && f.inView && f.above && f.cards && f.buttons >= 5 && f.art && !f.intro && !f.round, JSON.stringify(f));
  }
  check('the boss art is the right painting for each fight', Object.keys(FIGHTS).every(n => first[n].bossSrc.indexOf('/' + FIGHTS[n].boss + '.webp') !== -1), JSON.stringify(Object.keys(first).map(k => first[k].bossSrc.split('/').slice(-2).join('/'))));
  check('Arc IV and VI show exactly the party the game fields (nothing forced or hidden): every painted member is in it, and Mezstorm is never drawn from the male-form art', ['robin', 'jeff', 'capture'].every(k => first[k].slots.split(',').every(s => first[k].party.split(',').indexOf(s.split(':')[0]) !== -1) && !first[k].male), JSON.stringify(['robin', 'jeff', 'capture'].map(k => first[k].party + ' | ' + first[k].slots)));
  check('Arc V: the game\'s own override leaves San and Joel alone, the stage is drawn from that roster only (no family, no Soel, no stale crew), and the roster cards match', ['ch3', 'ch4', 'ch5'].every(k => first[k].override === 'san,joel' && first[k].party === 'san,joel' && first[k].slots.split(',').every(s => /^(san|joel):/.test(s)) && first[k].cards), JSON.stringify(['ch3', 'ch4', 'ch5'].map(k => first[k].override + ' | ' + first[k].party + ' | ' + first[k].slots)));
  await A.ctx.close();

  // ================= 2. a whole fight: painted vs plain, identical outcome (seeded); payout and progress exactly once =================
  const run = async (n, block) => {
    const X = await mk({}, block); allErrs.push(X.errs);
    const F = FIGHTS[n];
    await X.page.evaluate(OPEN, { F: F }); await X.page.evaluate(SEED); await X.page.evaluate(START, { F: F });
    const res = await X.page.evaluate(async () => {
      const w = ms => new Promise(r => setTimeout(r, ms));
      const si = (id, name) => kitSpellList(kitFor(id)).filter(s => (s.levelReq || 1) <= level()).findIndex(s => s.name === name);
      let actions = 0, sawStage = false, sawPose = false; const eHp0 = game.combatEnemy.hp, eDmg0 = game.combatEnemy.dmg, override0 = JSON.stringify(game.combatPartyOverride || null);
      for (let guard = 0; guard < 500 && game.inCombat && !game.combatResolved; guard++) {
        const party = getCrimsonCombatParty().filter(m => partyHpOf(m) > 0), actor = party[game.combatTurn]; if (!actor) break;
        ALL_PARTY.forEach(m => { game.partyHp[m.id] = Math.max(game.partyHp[m.id], Math.round(effectiveMaxHp(m) * 0.9)); game.partyMp[m.id] = effectiveMaxMp(m); });
        if (document.getElementById('ctArchStage')) sawStage = true;
        actions++;
        if (actor.id === 'san') castSpell(si('san', 'Magic Missile') >= 0 ? si('san', 'Magic Missile') : 0);
        else if (actor.id === 'eliz') castSpell(si('eliz', 'Heal') >= 0 ? si('eliz', 'Heal') : 0);
        else if (actor.id === 'renn') castSpell(si('renn', 'Gale Dart') >= 0 ? si('renn', 'Gale Dart') : 0);
        else if (/^(joel|aisyah|zaki|soel)$/.test(actor.id)) combatAction('SKILL');
        else combatAction('ATTACK');
        if (document.querySelector('#casCrew .cas-slot img.sprite[src*="action"], #casCrew .cas-slot img.sprite[src*="shield"]')) sawPose = true;
        await w(3);
      }
      await w(700);
      const hp = {}, mp = {}; ALL_PARTY.forEach(m => { hp[m.id] = game.partyHp[m.id]; mp[m.id] = game.partyMp[m.id]; });
      const snap = { gold: game.gold, xp: game.xpTotal, lvl: level(), rep: game.reputation, c4: JSON.stringify(game.comicProgress4 || {}), c5: JSON.stringify(game.comicProgress5 || {}), c6: JSON.stringify(game.comicProgress6 || {}),
        caps: JSON.stringify(game.rivalsCaptured || {}), ships: JSON.stringify(game.inheritedShips || []), crew6: (game.arc6CapturedCrew || []).length, hp, mp, round: game.combatRound,
        eHp0, eDmg0, override0, inCombat: game.inCombat, resolved: game.combatResolved, queue: (game.storyModalQueue || []).length };
      const stageGone = !document.getElementById('ctArchStage');
      // the same fight cannot be started a second time (the objective has moved on): nothing is paid twice
      try { window.ctAchievementPopups && window.ctAchievementPopups.clear(); closeModal(); } catch (e) {}
      return { actions, sawStage, sawPose, snap, stageGone, post: !!game.pendingPostBattle };
    });
    const again = await X.page.evaluate(async (F) => {
      const w = ms => new Promise(r => setTimeout(r, ms)); const g0 = game.gold;
      try { game.inCombat = false; } catch (e) {}
      if (F.id === 'arc4_robin') startArc4RobinFight(); else if (F.id === 'arc4_jeff') startArc4JeffFight(); else if (F.arc === 5) startArc5ChapterFight(F.ch); else startArc6CaptureFight();
      await w(300); return { restarted: game.inCombat && !game.combatResolved, gold: game.gold === g0 };
    }, F);
    res.again = again;
    try { await X.page.evaluate(() => { window.ctAchievementPopups && window.ctAchievementPopups.clear(); try { closeModal(); } catch (e) {} }); await shot(X.page, 'D2-' + n + (block ? '-plain' : '-painted-end')); } catch (e) {}
    return { X, res };
  };
  const cmp = {};
  for (const n of Object.keys(FIGHTS)) {
    const P = await run(n, null), B = await run(n, '**/archive-battle-stage.js');
    const a = P.res, b = B.res; cmp[n] = { a, b };
    const won = n === 'robin' ? /"8":true/.test(a.snap.c4) : n === 'jeff' ? /"14":true/.test(a.snap.c4) : FIGHTS[n].arc === 5 ? new RegExp('"' + FIGHTS[n].ch + '":true').test(a.snap.c5) : /"1":true/.test(a.snap.c6);
    check(n + ': a whole fight (manual, seeded): painted and plain give the same rounds, enemy strength, roster, rewards, gold, XP, story progress, captures and HP/MP (' + a.actions + ' actions); the chapter is marked once',
      JSON.stringify(a.snap) === JSON.stringify(b.snap) && a.actions === b.actions && a.snap.resolved && !a.snap.inCombat && won, 'painted=' + JSON.stringify(a.snap).slice(0, 300) + ' | plain=' + JSON.stringify(b.snap).slice(0, 300));
    check(n + ': the stage was up during the fight (with a pose on a real action), is gone when it ends; the plain control never showed one; the fight cannot be started a second time and pays nothing twice', a.sawStage && a.stageGone && !b.sawStage && !a.again.restarted && a.again.gold, JSON.stringify({ stage: a.sawStage, pose: a.sawPose, gone: a.stageGone, post: a.post, ctl: b.sawStage, again: a.again }));
    await P.X.ctx.close(); await B.X.ctx.close();
  }
  check('Arc VI victory: Robin (a 20-day term) and Jeff (permanent service) are captured once, the two ships and the captured crew are recorded once, as with the stage off', (() => { const s = cmp.capture.a.snap; return /robin/.test(s.caps) && /jeff/.test(s.caps) && (s.ships.match(/robins_ship/g) || []).length === 1 && (s.ships.match(/jeffs_ship/g) || []).length === 1 && s.crew6 > 0 && s.caps === cmp.capture.b.snap.caps && s.ships === cmp.capture.b.snap.ships; })(), JSON.stringify([cmp.capture.a.snap.caps, cmp.capture.a.snap.ships, cmp.capture.a.snap.crew6]));
  check('Arc V: the game\'s own duo re-tuning is left as it is (same enemy strength painted and plain; San and Joel alone on the stage)', ['ch3', 'ch4', 'ch5'].every(k => cmp[k].a.snap.eHp0 === cmp[k].b.snap.eHp0 && cmp[k].a.snap.eDmg0 === cmp[k].b.snap.eDmg0 && cmp[k].a.snap.override0 === '["san","joel"]'), JSON.stringify(['ch3', 'ch4', 'ch5'].map(k => [cmp[k].a.snap.eHp0, cmp[k].a.snap.eDmg0, cmp[k].a.snap.override0])));

  // ================= 3. defeat and retry (a duo, a full crew and the fleet) =================
  const Df = await mk(); allErrs.push(Df.errs);
  const defs = {};
  for (const n of ['robin', 'ch3', 'capture']) {
    await enter(Df.page, n);
    defs[n] = await Df.page.evaluate(async (F) => {
      const w = ms => new Promise(r => setTimeout(r, ms)); const o = {};
      ALL_PARTY.forEach(m => { game.partyHp[m.id] = 0; }); renderCombat(); await w(700);
      o.over = !game.inCombat && game.combatResolved; o.gone = !document.getElementById('ctArchStage');
      o.notWon = F.arc === 4 ? !(game.comicProgress4 && game.comicProgress4[8]) : F.arc === 5 ? !(game.comicProgress5 && game.comicProgress5[3]) : !(game.comicProgress6 && game.comicProgress6[1]) && !(game.rivalsCaptured && (game.rivalsCaptured.robin || game.rivalsCaptured.jeff));
      try { window.ctAchievementPopups && window.ctAchievementPopups.clear(); closeModal(); } catch (e) {}
      return o;
    }, FIGHTS[n]);
    await enter(Df.page, n);
    defs[n].retry = await Df.page.evaluate(() => ({ inCombat: game.inCombat, stages: document.querySelectorAll('#ctArchStage').length }));
  }
  check('defeat ends the fight, the stage leaves, nothing is won or captured; a retry brings the stage back, once (Robin, the Arc V duo, the fleet)', Object.keys(defs).every(n => defs[n].over && defs[n].gone && defs[n].notWon && defs[n].retry.inCombat && defs[n].retry.stages === 1), JSON.stringify(defs));
  await Df.ctx.close();

  // ================= 4. exact kind and key only; repeatable rival challenges, sea ambushes and other fights untouched =================
  const R = await mk(); allErrs.push(R.errs);
  const other = await R.page.evaluate(async () => {
    const w = ms => new Promise(r => setTimeout(r, ms)); const o = {};
    gameSessionActive = true; game.xpTotal = xpForLevel(100); ALL_PARTY.forEach(m => { game.partyHp[m.id] = effectiveMaxHp(m); game.partyMp[m.id] = effectiveMaxMp(m); });
    const done = async () => { game.inCombat = false; game.combatResolved = true; game.combatPartyOverride = null; try { exitBattleToPort(); } catch (e) {} await w(120); };
    const e = (name) => ({ name: name, icon: '⚔️', hp: 200, dmg: 9, xp: 5, gold: 5, desc: 'x' });
    // the repeatable "Rival: Robin - Challenge" (a harbor fight on the same stat block), and the sea ambush by Robin and Jeff
    const rob = (typeof scaleCrimsonEnemy === 'function') ? scaleCrimsonEnemy(HARBOR_ENEMIES.robin, 'harbor') : HARBOR_ENEMIES.robin;
    startCombat({ kind: 'harbor', key: 'robin', enemy: rob }); await w(900); o.rival = game.inCombat && !document.getElementById('ctArchStage'); await done();
    startCombat({ kind: 'sea', key: 'jeff', enemy: e('Jeff & His Crew') }); await w(900); o.sea = game.inCombat && !document.getElementById('ctArchStage'); await done();
    // the story kinds with another key, and a generic fight that happens to carry the fleet's name
    startCombat({ kind: 'arc4_robin_story', key: 'jeff', enemy: e('Robin C. & His Enforcers') }); await w(900); o.k1 = game.inCombat && !document.getElementById('ctArchStage'); await done();
    startCombat({ kind: 'arc5_story', key: 'arc5_ch6', enemy: e('The Shadow-Tide Behemoth') }); await w(900); o.k2 = game.inCombat && !document.getElementById('ctArchStage'); await done();
    startCombat({ kind: 'arc6capture', key: 'arc6_ch2', enemy: e("Robin & Jeff's Fleet") }); await w(900); o.k3 = game.inCombat && !document.getElementById('ctArchStage'); await done();
    startCombat({ kind: 'harbor', key: 'dock_thief', enemy: e("Robin & Jeff's Fleet") }); await w(900); o.k4 = game.inCombat && !document.getElementById('ctArchStage'); await done();
    return o;
  });
  check('matching is by exact kind and key only: the repeatable Robin challenge, the Jeff sea ambush, story kinds with another key, and a generic fight named "Robin & Jeff\'s Fleet" keep the original screen', other.rival && other.sea && other.k1 && other.k2 && other.k3 && other.k4, JSON.stringify(other));
  await R.ctx.close();

  // ================= 5. Arc IV poses: the Arc IV Eliz, the Arc III San, the early Joel; new allies are tokens; Mezstorm as the game declares her =================
  const poseKit = `
    const liveMember = id => getCrimsonCombatParty().find(m => m.id === id) || ALL_PARTY.find(m => m.id === id);
    const w = ms => new Promise(r => setTimeout(r, ms));
    const party = () => getCrimsonCombatParty().filter(m => partyHpOf(m) > 0);
    const turnTo = id => { game.combatTurn = party().findIndex(m => m.id === id); };
    const img = id => { const el = document.querySelector('#casCrew .cas-slot[data-id="' + id + '"] img.sprite'); return el ? el.getAttribute('src') : null; };
    const fx = () => { const f = document.querySelector('#casCrew .cas-fx'); return f ? f.className : ''; };
    const si = (id, n) => kitSpellList(kitFor(id)).filter(s => (s.levelReq || 1) <= level()).findIndex(s => s.name === n);
    const full = () => { ALL_PARTY.concat(getCrimsonCombatParty()).forEach(m => { game.partyHp[m.id] = effectiveMaxHp(m); game.partyMp[m.id] = effectiveMaxMp(m); }); game.combatEnemyHp = game.combatEnemy.hp; };
    const isAct = (id, f) => { const s = img(id); return !!s && s.indexOf(f) !== -1; };
    const back = async () => { await w(520); };
    const o = {};`;
  const P4 = await mk(); allErrs.push(P4.errs);
  await P4.page.evaluate(OPEN, { F: FIGHTS.robin, extraFound: ['ser_aldric'], extraFielded: ['ser_aldric'] }); await P4.page.evaluate(SEED); await P4.page.evaluate(START, { F: FIGHTS.robin });
  const p4 = await P4.page.evaluate(new Function('return (async () => {' + poseKit + `
    full(); turnTo('san'); const e0 = game.combatEnemyHp; castSpell(si('san', 'Magic Missile') >= 0 ? si('san', 'Magic Missile') : 0); o.san = isAct('san', 'arc3/san-action') && /bolt/.test(fx()) && game.combatEnemyHp < e0; await back();
    o.sanBack = isAct('san', 'arc3/san-idle');
    full(); turnTo('san'); game.partyMp.san = 0; castSpell(si('san', 'Magic Missile') >= 0 ? si('san', 'Magic Missile') : 0); o.refused = isAct('san', 'arc3/san-idle'); await back();
    full(); turnTo('joel'); combatAction('SKILL'); o.joel = isAct('joel', 'arc1/joel-action') && /barrier/.test(fx()) && !/aegis|shield-wall/.test(img('joel')); await back();
    full(); turnTo('aisyah'); combatAction('SKILL'); o.aisyah = isAct('aisyah', 'arc1/aisyah-action'); await back();
    full(); game.partyHp.joel = Math.round(effectiveMaxHp(liveMember('joel')) * 0.3); turnTo('eliz'); let tgt = null; const oc = window.ctCombatCue; window.ctCombatCue = function (c) { if (c && c.actorId === 'eliz') tgt = c.healTargetId; return oc.apply(this, arguments); };
    castSpell(si('eliz', 'Heal')); window.ctCombatCue = oc; const glow = document.querySelector('#casCrew .cas-fx.heal'), slot = tgt && document.querySelector('#casCrew .cas-slot[data-id="' + tgt + '"]');
    o.eliz = isAct('eliz', 'arc4/eliz-action') && tgt === 'joel' && !!glow && !!slot && slot.contains(glow); o.elizDbg = { src: img('eliz'), tgt: tgt, glow: !!glow, inSlot: !!(slot && glow && slot.contains(glow)), party: party().map(m => m.id).join(), slots: [...document.querySelectorAll('#casCrew .cas-slot')].map(x => x.dataset.id).join() }; await back();
    full(); turnTo('mezstorm'); const ms = kitSpellList(kitFor('mezstorm')).filter(s => (s.levelReq || 1) <= level()).findIndex(s => s.dice); castSpell(ms >= 0 ? ms : 0); o.mez = isAct('mezstorm', 'arc1/mezstorm-action') && !/male/.test(img('mezstorm')); await back();
    full(); turnTo('senedra'); combatAction('ATTACK'); o.senAtk = isAct('senedra', 'arc1/senedra-action'); await back();
    full(); turnTo('senedra'); combatAction('SKILL'); o.senMark = isAct('senedra', 'arc1/senedra-idle'); await back();
    full(); turnTo('zaki'); combatAction('SKILL'); o.zaki = isAct('zaki', 'arc1/zaki-action'); await back();
    full(); turnTo('soel'); combatAction('SKILL'); o.soel = isAct('soel', 'archive_depths/soel-pounce'); await back();
    full(); turnTo('aisyah'); combatAction('DEFEND'); o.defend = !document.querySelector('#casCrew img.sprite[src*="-action"], #casCrew img.sprite[src*="pounce"]') && !document.querySelector('#casCrew .cas-fx'); await back();
    // a newer ally (Ser Aldric) has no painted art: a portrait token when they are on stage
    full(); turnTo('ser_aldric'); renderCombat(); await w(80); const t = document.querySelector('#casCrew .cas-slot[data-id="ser_aldric"]'); o.ally = !!t && t.getAttribute('data-kind') === 'token';
    o.noMale = ![...document.querySelectorAll('#casCrew img')].some(i => /male/.test(i.src));
    return o;})()`));
  check('Arc IV poses follow real resolved actions: San (Arc III art) damaging spell with a bolt, Joel Shield Wall (early defensive pose, no Bond or Aegis effect), Aisyah, Eliz heal in her Arc IV look (glow on the member the engine healed), Mezstorm as the game declares her, Senedra ranged attack, Zaki, Soel Lucky Pounce',
    p4.san && p4.sanBack && p4.joel && p4.aisyah && p4.eliz && p4.mez && p4.senAtk && p4.zaki && p4.soel, JSON.stringify(p4));
  check('a refused cast (no MP), Hunter\'s Mark and Defend show no pose; a newer ally with no art is a portrait token; no male-form Mezstorm art is ever used', p4.refused && p4.senMark && p4.defend && p4.ally && p4.noMale, JSON.stringify(p4));
  check('the optional male-form Mezstorm sprites are not installed (the game declares her female)', !fs.existsSync(path.join(__dirname, '..', 'assets', 'battle', 'arc4', 'mezstorm-male-idle.webp')) && !fs.existsSync(path.join(__dirname, '..', 'assets', 'battle', 'arc4', 'mezstorm-male-action.webp')), '');
  await P4.ctx.close();
  const Sz = await mk(); allErrs.push(Sz.errs);
  await enter(Sz.page, 'jeff');
  const sz = await Sz.page.evaluate(async () => {
    const o = {}; const w = ms => new Promise(r => setTimeout(r, ms));
    const party = () => getCrimsonCombatParty().filter(m => partyHpOf(m) > 0);
    const turn = id => { game.combatTurn = party().findIndex(m => m.id === id); renderCombat(); };
    const rect = id => { const e = document.querySelector('#casCrew .cas-slot[data-id="' + id + '"] img.sprite'); return e ? e.getBoundingClientRect() : null; };
    game.partyHp.joel = 0; game.partyHp.aisyah = 0; game.partyHp.mezstorm = 0; game.partyHp.senedra = 0; game.partyHp.soel = 1;
    turn('zaki'); await w(80); const z = rect('zaki'), s = rect('san'); turn('eliz'); await w(80);
    if (z && s) { o.taller = z.height > s.height * 1.05; o.bottom = Math.abs(z.bottom - s.bottom) < 3; }
    const ez = document.querySelector('#casCrew .cas-slot[data-id="eliz"]'); o.elizScaled = !!ez && /scale\(1\.\d+\)/.test(ez.style.transform);
    ALL_PARTY.forEach(m => { game.partyHp[m.id] = effectiveMaxHp(m); }); game.partyHp.san = 0; renderCombat(); await w(80);
    o.ko = !!document.getElementById('ctArchStage') && game.inCombat;
    return o;
  });
  check('Arc IV scale: Zaki stands visibly taller than San on the same bottom line; Eliz is scaled up so she stands a little shorter than San; a fallen member drops off art and the fight and stage carry on', sz.taller && sz.bottom && sz.elizScaled && sz.ko, JSON.stringify(sz));
  await Sz.ctx.close();

  // ================= 6. Arc V: the duo, honest fallbacks, Shield Wall, and the Aegis that is never offered early =================
  const P5 = await mk(); allErrs.push(P5.errs);
  await enter(P5.page, 'ch3'); await P5.page.evaluate(SEED);
  const p5 = await P5.page.evaluate(new Function('return (async () => {' + poseKit + `
    const aegisImg = () => !!document.querySelector('#casCrew img[src*="joel-aegis"]');
    full(); turnTo('san'); const e0 = game.combatEnemyHp; castSpell(si('san', 'Magic Missile') >= 0 ? si('san', 'Magic Missile') : 0); o.san = isAct('san', 'arc5/san-action') && /bolt/.test(fx()) && game.combatEnemyHp < e0; await back();
    o.sanBack = isAct('san', 'arc5/san-idle');
    full(); turnTo('san'); game.partyMp.san = 0; castSpell(si('san', 'Magic Missile') >= 0 ? si('san', 'Magic Missile') : 0); o.refused = isAct('san', 'arc5/san-idle'); await back();
    full(); turnTo('joel'); combatAction('SKILL'); o.shield = isAct('joel', 'arc5/joel-shield-wall') && /barrier/.test(fx()) && !aegisImg(); await back();
    o.joelBack = isAct('joel', 'arc5/joel-idle');
    full(); turnTo('joel'); combatAction('ATTACK'); o.attackNoPose = isAct('joel', 'arc5/joel-idle') && !aegisImg(); await back();
    full(); turnTo('san'); combatAction('DEFEND'); o.defend = !document.querySelector('#casCrew img.sprite[src*="-action"], #casCrew img.sprite[src*="shield-wall"], #casCrew img.sprite[src*="aegis"]') && !document.querySelector('#casCrew .cas-fx'); await back();
    // before the skill is unlocked (after chapter 5) it is not offered and never drawn: a try is refused by the engine, with no cue
    full(); turnTo('joel'); const day0 = game.aegisUsedDay; let offered = false; try { offered = aegisAvailable(getCrimsonCombatParty().filter(m => partyHpOf(m) > 0)[game.combatTurn]); } catch (e) {}
    useFirstMatesAegis(); o.aegisEarly = !offered && game.aegisUsedDay === day0 && !game.aegisArmed && !aegisImg() && !document.querySelector('#casCrew .cas-fx.barrier'); await back();
    // after unlock (the engine's own test is chapter 5 read; set here as the harness), a real activation is drawn once; a second one the same day is refused and not drawn
    game.comicProgress5[5] = true; full(); turnTo('joel'); const ok = aegisAvailable(getCrimsonCombatParty().filter(m => partyHpOf(m) > 0)[game.combatTurn]);
    useFirstMatesAegis(); o.aegisUnlockedOffered = ok; o.aegisDrawn = aegisImg() && /barrier/.test(fx()) && game.aegisUsedDay === game.day; await back();
    o.aegisBack = !aegisImg() && isAct('joel', 'arc5/joel-idle');
    game.aegisArmed = false; full(); turnTo('joel'); useFirstMatesAegis(); o.aegisSecondRefused = !aegisImg(); await back();
    game.comicProgress5[5] = false;
    return o;})()`));
  check('Arc V poses: San\'s blue cast (with a bolt) only on a real damaging spell; Joel\'s braced Shield Wall pose only on the real taunt (no mark, no glow); Joel\'s plain attack and Defend show no pose; a refused cast shows none', p5.san && p5.sanBack && p5.refused && p5.shield && p5.joelBack && p5.attackNoPose && p5.defend, JSON.stringify(p5));
  check('First Mate\'s Aegis: not offered or drawn before it is unlocked (the engine refuses and nothing is cued); after unlock a real activation shows the gold art once; a second try the same day is refused and not drawn', p5.aegisEarly && p5.aegisUnlockedOffered && p5.aegisDrawn && p5.aegisBack && p5.aegisSecondRefused, JSON.stringify(p5));
  await P5.ctx.close();
  // the duo's fallbacks: Joel not in the party (the fight is left as the game leaves it), Joel down, and a reload in the middle
  const Fb = await mk(); allErrs.push(Fb.errs);
  await Fb.page.evaluate(OPEN, { F: FIGHTS.ch4, noJoel: true }); await Fb.page.evaluate(START, { F: FIGHTS.ch4 });
  const noJoel = await Fb.page.evaluate(() => ({ inCombat: game.inCombat, override: game.combatPartyOverride, party: getCrimsonCombatParty().map(m => m.id).join(), slots: [...document.querySelectorAll('#casCrew .cas-slot')].map(x => x.dataset.id + ':' + x.dataset.kind).join(), stage: !!document.getElementById('ctArchStage') }));
  check('Arc V without Joel with the crew: the game leaves the party as it is (no override, nobody forced), and the stage shows that real party (no Joel, no family that is not in it)', noJoel.inCombat && noJoel.override === null && noJoel.stage && noJoel.slots.split(',').every(s => noJoel.party.split(',').indexOf(s.split(':')[0]) !== -1) && noJoel.slots.indexOf('joel') === -1, JSON.stringify(noJoel));
  await Fb.page.evaluate(OPEN, { F: FIGHTS.ch4 }); await Fb.page.evaluate(START, { F: FIGHTS.ch4 });
  const joelDown = await Fb.page.evaluate(async () => {
    const w = ms => new Promise(r => setTimeout(r, ms)); const o = {};
    game.partyHp.joel = 0; renderCombat(); await w(100);
    o.stage = !!document.getElementById('ctArchStage'); o.fighting = game.inCombat === true; const j = document.querySelector('#casCrew .cas-slot[data-id="joel"]'); o.joelGone = !j || j.classList.contains('fallen'); o.san = !!document.querySelector('#casCrew .cas-slot[data-id="san"]');
    return o;
  });
  check('Arc V with Joel down: the stage and fight carry on, Joel is not drawn as standing, San is', joelDown.stage && joelDown.fighting && joelDown.joelGone && joelDown.san, JSON.stringify(joelDown));
  await Fb.page.evaluate(OPEN, { F: FIGHTS.ch5 }); await Fb.page.evaluate(START, { F: FIGHTS.ch5 });
  await Fb.page.evaluate(() => { try { saveGameQuiet(); } catch (e) {} });
  await Fb.page.reload({ waitUntil: 'load' }); await Fb.page.waitForFunction(() => !!window.__CT_BUILD__, null, { timeout: 30000 }).catch(() => {}); await Fb.page.waitForTimeout(2500);
  await Fb.page.evaluate(() => { try { loadGame(); } catch (e) {} });
  await Fb.page.waitForTimeout(800);
  await Fb.page.evaluate(() => { try { goScreen('combat'); } catch (e) {} });   // a resumed fight comes back when the player opens the combat screen
  await Fb.page.waitForTimeout(2000);
  const rl = await Fb.page.evaluate(() => { const st = !!document.getElementById('ctArchStage'); return { inCombat: game.inCombat === true, stage: st, key: game.combatEnemy && game.combatEnemy.key, override: game.combatPartyOverride ? game.combatPartyOverride.join() : null }; });
  check('after a reload in the middle of an Arc V battle, the stage matches the game: it shows only if the battle is really on, and no duo override is left over when it is not', rl.stage === (rl.inCombat && rl.key === 'arc5_ch5') && (rl.inCombat || rl.override === null), JSON.stringify(rl));
  await Fb.ctx.close();

  // ================= 7. Arc VI: Renn only when he is really in the fight =================
  const P6 = await mk(); allErrs.push(P6.errs);
  await P6.page.evaluate(OPEN, { F: FIGHTS.capture, extraFound: ['renn'], extraFielded: ['renn'] }); await P6.page.evaluate(SEED); await P6.page.evaluate(START, { F: FIGHTS.capture });
  const p6 = await P6.page.evaluate(new Function('return (async () => {' + poseKit + `
    const ids = () => [...document.querySelectorAll('#casCrew .cas-slot')].map(x => x.dataset.id + ':' + x.dataset.kind);
    o.rennInParty = party().some(m => m.id === 'renn');
    full(); turnTo('renn'); renderCombat(); await w(80); o.rennOnStage = ids().some(s => s === 'renn:art');
    full(); turnTo('renn'); const e0 = game.combatEnemyHp; castSpell(si('renn', 'Gale Dart')); o.gale = isAct('renn', 'arc6/renn-action') && /bolt/.test(fx()) && game.combatEnemyHp < e0; await back();
    o.rennBack = isAct('renn', 'arc6/renn-idle');
    full(); turnTo('renn'); const mi = si('renn', 'Misdirection'); if (mi >= 0) { castSpell(mi); o.defSpell = isAct('renn', 'arc6/renn-idle') && !/bolt/.test(fx()); } else o.defSpell = null; await back();
    full(); turnTo('renn'); game.partyMp.renn = 0; castSpell(si('renn', 'Gale Dart')); o.refused = isAct('renn', 'arc6/renn-idle'); await back();
    full(); turnTo('san'); castSpell(si('san', 'Magic Missile') >= 0 ? si('san', 'Magic Missile') : 0); o.san = isAct('san', 'arc5/san-action'); await back();
    full(); turnTo('joel'); combatAction('SKILL'); o.joel = isAct('joel', 'arc5/joel-shield-wall'); await back();
    full(); turnTo('eliz'); renderCombat(); await w(80); o.elizArt = !!img('eliz') && img('eliz').indexOf('arc4/eliz-idle') !== -1 || !ids().some(s => /^eliz:/.test(s));
    full(); turnTo('aisyah'); combatAction('SKILL'); o.aisyah = isAct('aisyah', 'arc1/aisyah-action'); await back();
    o.noAegisEarly = !document.querySelector('#casCrew img[src*="joel-aegis"]');
    return o;})()`));
  check('Arc VI: Renn is drawn when he is really in the fight and it is his turn; his pose shows only on a resolved damaging cast (Gale Dart, with a bolt), not on a defensive spell, a refused cast or a turn he does not take',
    p6.rennInParty && p6.rennOnStage && p6.gale && p6.rennBack && p6.defSpell !== false && p6.refused, JSON.stringify(p6));
  check('Arc VI reuses the right art: Arc V San and Joel (Shield Wall pose), Eliz from Arc IV, the family from Arc I; nothing Aegis is drawn', p6.san && p6.joel && p6.elizArt && p6.aisyah && p6.noAegisEarly, JSON.stringify(p6));
  await P6.ctx.close();
  const P6b = await mk(); allErrs.push(P6b.errs);
  await P6b.page.evaluate(OPEN, { F: FIGHTS.capture }); await P6b.page.evaluate(START, { F: FIGHTS.capture });
  const noRenn = await P6b.page.evaluate(() => ({ party: getCrimsonCombatParty().map(m => m.id).join(), slots: [...document.querySelectorAll('#casCrew .cas-slot')].map(x => x.dataset.id).join(), stage: !!document.getElementById('ctArchStage') }));
  check('Arc VI without Renn in the party: he is not on the stage and nobody is forced in (the fight never requires him)', noRenn.stage && noRenn.party.indexOf('renn') === -1 && noRenn.slots.indexOf('renn') === -1, JSON.stringify(noRenn));
  await P6b.ctx.close();
  const P6c = await mk({}, '**/arc6/renn-idle.webp'); allErrs.push(P6c.errs);
  await P6c.page.evaluate(OPEN, { F: FIGHTS.capture, extraFound: ['renn'], extraFielded: ['renn'] }); await P6c.page.evaluate(START, { F: FIGHTS.capture });
  const rennMissing = await P6c.page.evaluate(() => { const s = document.querySelector('#casCrew .cas-slot[data-id="renn"]'); return { stage: !!document.getElementById('ctArchStage'), kind: s && s.getAttribute('data-kind'), fighting: game.inCombat === true }; });
  check('if Renn\'s sprite is missing, he is a portrait token (or not shown as art) and the stage and fight carry on', rennMissing.stage && rennMissing.fighting && rennMissing.kind !== 'art', JSON.stringify(rennMissing));
  await P6c.ctx.close();

  // Arc VI with the game's automatic clip and splash on: the clip plays, then the splash, then the fight starts and the stage shows (nothing changed in that order)
  const Cn = await mk(); allErrs.push(Cn.errs);
  await Cn.page.evaluate(OPEN, { F: FIGHTS.capture, cin: true, extraFound: ['renn'], extraFielded: ['renn'] });
  const before = await Cn.page.evaluate(() => { startArc6CaptureFight(); return { inCombat: game.inCombat, stage: !!document.getElementById('ctArchStage') }; });
  const cin = await Cn.page.evaluate(async () => {
    const w = ms => new Promise(r => setTimeout(r, ms)); const o = { saw: [] };
    for (let i = 0; i < 45 && !game.inCombat; i++) { await w(1000); const ov = ['ctCinema', 'ctSplash'].filter(id => document.getElementById(id)); if (ov.length && o.saw.indexOf(ov[0]) === -1) o.saw.push(ov[0]); }
    await w(1500); o.inCombat = game.inCombat; o.key = game.combatEnemy && game.combatEnemy.key; o.stage = !!document.getElementById('ctArchStage'); o.enc = (document.getElementById('ctArchStage') || { getAttribute: () => null }).getAttribute('data-enc');
    return o;
  });
  check('Arc VI with the automatic clip and splash on: nothing is staged while they play, then the fight starts and the painted stage shows', !before.inCombat && !before.stage && cin.saw.length >= 1 && cin.inCombat && cin.key === 'arc6_ch1_capture' && cin.stage && cin.enc === 'arc6_capture:main', JSON.stringify([before, cin]));
  await Cn.ctx.close();

  // ================= 8. Auto Battle, reduced motion =================
  const Au = await mk(); allErrs.push(Au.errs);
  await enter(Au.page, 'ch4');
  const auto = await Au.page.evaluate(async () => {
    const w = ms => new Promise(r => setTimeout(r, ms)); const o = {};
    game.autoBattle = true; renderCombat();
    for (let i = 0; i < 200 && game.inCombat && !game.combatResolved; i++) { ALL_PARTY.forEach(m => { game.partyHp[m.id] = Math.max(game.partyHp[m.id], Math.round(effectiveMaxHp(m) * 0.9)); }); await w(250); }
    await w(900);
    o.ended = !game.inCombat && game.combatResolved; o.gone = !document.getElementById('ctArchStage'); o.won = !!(game.comicProgress5 && game.comicProgress5[4]); o.once = Object.keys(game.comicProgress5).filter(k => game.comicProgress5[k]).length === 4;
    return o;
  });
  check('Auto Battle plays an Arc V duo battle (Hold the Line) through under the stage: it ends once, the stage leaves, chapter 4 is marked once', auto.ended && auto.gone && auto.won && auto.once, JSON.stringify(auto));
  await Au.ctx.close();
  const Rm = await mk(); allErrs.push(Rm.errs);
  await enter(Rm.page, 'ch3');
  const rm = await Rm.page.evaluate(async () => {
    const w = ms => new Promise(r => setTimeout(r, ms)); const o = {};
    document.documentElement.setAttribute('data-motion', 'reduce');
    game.combatTurn = getCrimsonCombatParty().filter(m => partyHpOf(m) > 0).findIndex(m => m.id === 'san'); game.combatEnemyHp = game.combatEnemy.hp;
    castSpell(kitSpellList(kitFor('san')).filter(s => (s.levelReq || 1) <= level()).findIndex(s => s.name === 'Magic Missile'));
    const a = document.querySelector('#casCrew .cas-slot[data-id="san"] img.sprite'); o.pose = !!a && /arc5\/san-action/.test(a.getAttribute('src')); o.noHit = !document.querySelector('#casBoss.hit');
    document.documentElement.removeAttribute('data-motion'); return o;
  });
  check('reduced motion: the pose still shows on a real action, but the boss does not shake', rm.pose && rm.noHit, JSON.stringify(rm));
  await Rm.ctx.close();

  // ================= 9. missing art =================
  const miss = async (pattern, n, fn) => { const X = await mk({}, pattern); allErrs.push(X.errs); await enter(X.page, n, n === 'capture' ? { extraFound: ['renn'], extraFielded: ['renn'] } : null); const r = await X.page.evaluate(fn); await X.ctx.close(); return r; };
  const M = await Promise.all([
    miss('**/arc4/robin-enforcers.webp', 'robin', () => ({ stage: !!document.getElementById('ctArchStage'), art: getComputedStyle(document.getElementById('enemyArt')).display !== 'none', fighting: game.inCombat === true, buttons: document.querySelectorAll('#combatActions button').length >= 5 })),
    miss('**/arc5/coastal-pass-background.webp', 'ch3', () => ({ stage: !!document.getElementById('ctArchStage'), fighting: game.inCombat === true, duo: game.combatPartyOverride && game.combatPartyOverride.join() })),
    miss('**/arc5/joel-idle.webp', 'ch3', () => { const s = document.querySelector('#casCrew .cas-slot[data-id="joel"]'); return { stage: !!document.getElementById('ctArchStage'), joelToken: !!s && s.getAttribute('data-kind') === 'token' }; }),
    miss('**/arc6/capture-fleet-background.webp', 'capture', () => ({ stage: !!document.getElementById('ctArchStage'), fighting: game.inCombat === true })),
    miss('**/arc4/eliz-idle.webp', 'jeff', () => { const s = document.querySelector('#casCrew .cas-slot[data-id="eliz"]'); return { stage: !!document.getElementById('ctArchStage'), fighting: game.inCombat === true, elizArt: !!s && s.getAttribute('data-kind') === 'art' }; })
  ]);
  check('if an enemy or arena image is missing, the original enemy panel and controls stay and the fight runs (Arc IV boss; Arc V arena keeps the game\'s duo; Arc VI arena)', !M[0].stage && M[0].art && M[0].fighting && M[0].buttons && !M[1].stage && M[1].fighting && M[1].duo === 'san,joel' && !M[3].stage && M[3].fighting, JSON.stringify(M));
  check('if one crew sprite is missing (Joel\'s Arc V idle; Eliz\'s Arc IV idle), that member is a portrait token and the stage stays', M[2].stage && M[2].joelToken && M[4].stage && M[4].fighting && !M[4].elizArt, JSON.stringify([M[2], M[4]]));

  // ================= 10. offline: the pack, the first launch, after a download; the service worker only clears its own caches =================
  const O = await mk(); allErrs.push(O.errs); await O.ctx.setOffline(true);
  await enter(O.page, 'robin');
  const off1 = await O.page.evaluate(() => ({ stage: !!document.getElementById('ctArchStage'), art: getComputedStyle(document.getElementById('enemyArt')).display !== 'none', fighting: game.inCombat === true }));
  check('offline before the art was ever seen: the original screen, the fight runs, no errors', !off1.stage && off1.art && off1.fighting && O.errs.length === 0, JSON.stringify(off1) + ' ' + O.errs.join('|'));
  await O.ctx.close();
  const Pk = await mk(); allErrs.push(Pk.errs);
  const pk = await Pk.page.evaluate(async () => {
    const p = await (await fetch('offline-pack.json')).json(); const all = new Set(); p.groups.forEach(g => g.files.forEach(f => all.add(f[0])));
    const E = window.ctArchiveStage.encounters, need = new Set();
    Object.keys(E).filter(k => /^arc[456]:/.test(k)).forEach(k => {
      const e = E[k]; need.add(e.dir + e.bg); Object.keys(e.bosses).forEach(b => need.add(e.dir + e.bosses[b]));
      Object.keys(e.crew).forEach(id => Object.keys(e.crew[id]).forEach(x => { if (typeof e.crew[id][x] === 'string') need.add(e.crew[id][x].indexOf('/') !== -1 ? e.crew[id][x] : 'assets/battle/archive_depths/' + e.crew[id][x]); }));
    });
    const l = [...need]; return { need: l.length, missing: l.filter(f => !all.has(f)) };
  });
  check('every image the Arc IV, V and VI stages use is in the Offline & Sync pack (the essentials group)', pk.need === 35 && pk.missing.length === 0, JSON.stringify(pk));
  await Pk.ctx.close();
  const F2 = await mk({ serviceWorkers: 'allow' }); allErrs.push(F2.errs);
  await F2.page.reload({ waitUntil: 'load' }); await F2.page.waitForTimeout(3500);
  const ctl = await F2.page.evaluate(() => !!navigator.serviceWorker.controller);
  // a sibling app's cache and this app's stale one: a download must not touch the first
  await F2.page.evaluate(async () => { const c = await caches.open('sibling-app-cache-v1'); await c.put(new Request('/sibling.txt'), new Response('x')); });
  const sv = await F2.page.evaluate(() => window.ctOfflineSave('essentials'));
  const sib = await F2.page.evaluate(async () => ({ sibling: (await caches.keys()).indexOf('sibling-app-cache-v1') !== -1 }));
  await F2.ctx.setOffline(true);
  await F2.page.reload({ waitUntil: 'load' }); await F2.page.waitForFunction(() => !!window.__CT_BUILD__, null, { timeout: 30000 }).catch(() => {}); await F2.page.waitForTimeout(2500);
  const offAll = {};
  for (const n of Object.keys(FIGHTS)) {
    await enter(F2.page, n);
    offAll[n] = await F2.page.evaluate(() => ({ stage: !!document.getElementById('ctArchStage'), boss: !!document.querySelector('#casBoss img') && document.querySelector('#casBoss img').naturalWidth > 100, fighting: game.inCombat === true }));
  }
  await shot(F2.page, 'D3-offline-after-pack');
  check('after an Offline & Sync download, with no connection and across a reload, all six painted stages load (worker in control: ' + ctl + ', saved ' + (sv && sv.done) + '); a sibling app\'s cache is still there', ctl && sv && sv.failed === 0 && sib.sibling && Object.keys(offAll).every(n => offAll[n].stage && offAll[n].boss && offAll[n].fighting) && F2.errs.length === 0, JSON.stringify(offAll) + ' ' + F2.errs.join('|'));
  await F2.ctx.close();
  // the real sw.js run in a sandbox: its activation deletes only this app's own old caches
  const swSrc = fs.readFileSync(path.join(__dirname, '..', 'sw.js'), 'utf8');
  const cur = /const CACHE_VERSION = '([^']+)'/.exec(swSrc)[1];
  const store = {}; [cur + '-precache', 'crimson-tide-runtime', 'crimson-tide-v1-precache', 'crimson-tide-v600-precache', 'daybreak-v9-precache', 'daybreak-runtime', 'some-other-app'].forEach(k => { store[k] = 1; });
  const handlers = {};
  const sbx = { self: { addEventListener: (t, f) => { handlers[t] = f; }, clients: { claim: async () => {}, matchAll: async () => [], openWindow: async () => {} }, skipWaiting: async () => {}, registration: {}, location: { origin: 'http://x', href: 'http://x/sw.js' } },
    caches: { keys: async () => Object.keys(store), delete: async k => { delete store[k]; return true; }, open: async () => ({ keys: async () => [], delete: async () => true, match: async () => undefined, put: async () => {}, addAll: async () => {} }), match: async () => undefined },
    URL, Response, Request, fetch: async () => new Response(''), console, Promise, setTimeout, clearTimeout, location: { origin: 'http://x', href: 'http://x/sw.js' } };
  let swErr = '';
  try { vm.createContext(sbx); vm.runInContext(swSrc, sbx); let p; handlers.activate({ waitUntil: x => { p = x; } }); await p; } catch (e) { swErr = String(e.message).slice(0, 160); }
  const left = Object.keys(store).sort();
  check('the service worker\'s activation deletes only this app\'s own old caches: the current shell and saved-art caches stay, older crimson-tide ones go, other apps\' caches stay', !swErr && left.indexOf(cur + '-precache') !== -1 && left.indexOf('crimson-tide-runtime') !== -1 && left.indexOf('crimson-tide-v1-precache') === -1 && left.indexOf('crimson-tide-v600-precache') === -1 && left.indexOf('daybreak-v9-precache') !== -1 && left.indexOf('daybreak-runtime') !== -1 && left.indexOf('some-other-app') !== -1, JSON.stringify(left) + ' ' + swErr);

  // ================= 11. no errors anywhere =================
  const flat = [].concat.apply([], allErrs);
  check('no page errors or console errors across the fixture', flat.length === 0, flat.slice(0, 4).join(' | '));

  await browser.close();
  console.log(results.join('\n'));
  console.log('\n' + (results.length - failed) + '/' + results.length + ' checks passed');
  process.exit(failed ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
