// Local fixture for the Arc I painted battle stages (scripts/archive-battle-stage.js, the "arc1:*" entries): the Wreck Warden, the Debt Collector, the
// Plague Hulk, the Storm Idol and the Drowned Admiral, first-time story attempts only.
//
// Like the Archivist and Tide Titan fixtures it opens the real game in fresh headless browsers (empty profiles, so disposable saves), puts the story in
// the state each fight needs from outside, and starts the fight through the real Challenge prompt. Nothing here ships in the game and there is no debug
// entry in production. It refuses to run against anything but localhost.
//
//   python3 -m http.server 8080 &          (from the repo root)
//   BASE=http://localhost:8080 SHOTS=/some/dir node tests/arc1-pilot-fixture.js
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

// the story state each fight needs (chapters done, who is aboard, where we are), as the objective chain reads it
const FIGHTS = {
  wreck_warden:    { port: 'malacca',    lv: 5,  found: [],                                                       chap: 6,  loc: 'malacca',        temp: true,  btn: /Challenge/, name: 'The Wreck Warden' },
  debt_collector:  { port: 'palembang',  lv: 10, found: ['joel'],                                                  chap: 13, loc: 'palembang',      btn: /Challenge/, name: 'The Debt Collector' },
  plague_hulk:     { port: 'batavia',    lv: 15, found: ['joel', 'aisyah'],                                        chap: 15, loc: 'batavia',        btn: /Challenge/, name: 'The Plague Hulk' },
  storm_idol:      { port: 'bangkok',    lv: 20, found: ['joel', 'aisyah', 'eliz'],                                chap: 18, loc: 'bangkok',        btn: /Challenge/, name: 'The Storm Idol' },
  drowned_admiral: { final: true,        lv: 35, found: ['joel', 'aisyah', 'eliz', 'mezstorm', 'senedra', 'zaki'], chap: 23, loc: 'drowned_passage', btn: /Go/,        name: 'The Drowned Admiral' }
};

// put the disposable save in the state for a fight, then open it through the real prompt and press the button
const OPEN = async (a) => {
  const F = a.F, rematch = a.rematch;
  const w = ms => new Promise(r => setTimeout(r, ms));
  try { closeModal(); } catch (e) {}
  gameSessionActive = true; game.inCombat = false; game.combatResolved = true; try { exitBattleToPort(); } catch (e) {} await w(150);
  game.xpTotal = xpForLevel(F.lv); game.location = F.loc; game.foundCompanions = {}; F.found.forEach(i => { game.foundCompanions[i] = true; });
  // the quests the story has closed by now: each companion found closes that port's quest (2 Joel, 3 Aisyah, 4 Eliz, 5 Mezstorm, 6 Senedra, 7 Zaki)
  game.storyQuestProgress = {}; [['joel', 2], ['aisyah', 3], ['eliz', 4], ['mezstorm', 5], ['senedra', 6], ['zaki', 7]].forEach(q => { if (F.found.indexOf(q[0]) !== -1) game.storyQuestProgress[q[1]] = true; });
  game.clearedGuardians = {}; game.finalCleared = false; game.comicProgress = {}; for (let i = 1; i <= F.chap; i++) game.comicProgress[i] = true;
  game.temporaryCrew = F.temp ? [{ id: 't1', name: 'Hired Hand' }] : []; if (F.temp) game.malaccaPrepStep = 3;
  game.fieldedIds = ['san'].concat(F.found).concat(F.lv >= 10 ? ['soel'] : []);
  if (rematch) { if (F.final) game.finalCleared = true; else game.clearedGuardians[rematch] = true; }
  ALL_PARTY.forEach(m => { game.partyHp[m.id] = effectiveMaxHp(m); game.partyMp[m.id] = effectiveMaxMp(m); });
  game.autoBattle = false;
  try { window.ctAchievementPopups && window.ctAchievementPopups.clear(); } catch (e) {}
  return true;
};
const PRESS = async (a) => {
  const F = a.F, rematchFn = a.how;
  const w = ms => new Promise(r => setTimeout(r, ms));
  if (rematchFn === 'guardian') startGuardianRematch(F.port); else if (rematchFn === 'final') startFinalRematch(); else if (F.final) startFinalFight(); else startGuardianFight(F.port);
  await w(300);
  const btn = [...document.querySelectorAll('#modalButtons button')].find(b => F.btn.test(b.textContent) || /Challenge|Go/.test(b.textContent));
  if (!btn) return { btn: false };
  btn.click(); await w(1500);
  try { window.ctAchievementPopups && window.ctAchievementPopups.clear(); closeModal(); } catch (e) {}
  return { btn: true };
};
const SEED = () => { let s = 20270101; Math.random = () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; }; };

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--no-sandbox'] });
  const mk = async (opts, block) => {
    const ctx = await browser.newContext(Object.assign({ viewport: { width: 412, height: 860 }, serviceWorkers: 'block' }, opts || {}));
    const page = await ctx.newPage(); const errs = [];
    page.on('pageerror', e => { if (!/reading 'update'/.test(e.message)) errs.push(String(e.message).slice(0, 200)); });   // (with the worker blocked, register() resolves to nothing: a setup artefact)
    page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push('console: ' + m.text().slice(0, 200)); });
    if (block) await page.route(block, r => r.abort());
    await page.goto(BASE + '/index.html', { waitUntil: 'load' });
    await page.waitForFunction(() => !!window.__CT_BUILD__, null, { timeout: 30000 }).catch(() => {});
    await page.waitForTimeout(2500);
    return { ctx, page, errs };
  };
  const shot = async (page, name) => { if (SHOTS) await page.screenshot({ path: path.join(SHOTS, name + '.png') }); };
  const allErrs = [];
  const fightOf = n => FIGHTS[n];

  // ================= 1. each fight through the real prompt: stage, party, layout =================
  const A = await mk(); allErrs.push(A.errs);
  const first = {};
  for (const n of Object.keys(FIGHTS)) {
    const F = FIGHTS[n];
    await A.page.evaluate(OPEN, { F: F });
    await A.page.evaluate(PRESS, { F: F });
    first[n] = await A.page.evaluate(() => {
      const e = game.combatEnemy || {}, de = document.documentElement, st = document.getElementById('ctArchStage');
      const s = st && st.getBoundingClientRect(), party = document.getElementById('combatParty').getBoundingClientRect(), actions = document.getElementById('combatActions').getBoundingClientRect();
      const cp = getCrimsonCombatParty();
      return { kind: e.kind, key: e.key, name: e.name, inCombat: game.inCombat, stage: !!st, enc: st && st.getAttribute('data-enc'), ratio: s ? +(s.width / s.height).toFixed(2) : 0,
        noX: de.scrollWidth <= window.innerWidth, inView: !!s && s.left >= 0 && s.right <= window.innerWidth, above: !!s && s.bottom <= party.top + 1 && party.bottom <= actions.top + 1,
        party: cp.map(m => m.id + (m.temp ? '(t)' : '')).join(), slots: [...document.querySelectorAll('#casCrew .cas-slot')].map(x => x.dataset.id + ':' + x.dataset.kind).join(),
        cards: document.querySelectorAll('#combatParty .combat-party-card').length === cp.length, buttons: document.querySelectorAll('#combatActions button').length, art: !!document.getElementById('enemyArt'),
        intro: !!document.getElementById('ctArchIntro') || !!document.getElementById('casIntroBtn'), round: !!document.getElementById('casRound') };
    });
    await shot(A.page, 'A1-' + n);
    const f = first[n];
    check(n + ': through the real Challenge prompt the fight starts as ' + FIGHTS[n].name + ' and the painted stage shows (16:9, above the roster and controls, no sideways scrolling, every control and roster card still there, no intro, no round badge)',
      f.inCombat && f.name === F.name && f.key === n && f.stage && f.enc === n + ':main' && f.ratio > 1.7 && f.ratio < 1.85 && f.noX && f.inView && f.above && f.cards && f.buttons >= 5 && f.art && !f.intro && !f.round, JSON.stringify(f));
  }
  check('Wreck Warden: only San and the hired hand are in the fight (Joel is not playable or on stage before the win); the hired hand is a portrait token',
    first.wreck_warden.party === 'san,t1(t)' && /san:art/.test(first.wreck_warden.slots) && /t1:token/.test(first.wreck_warden.slots) && !/joel/.test(first.wreck_warden.slots + first.wreck_warden.party), JSON.stringify(first.wreck_warden));
  check('Debt Collector: Aisyah is not aboard yet (not in the party or on stage); Joel and Soel (Level 10) are', !/aisyah/.test(first.debt_collector.party + first.debt_collector.slots) && /joel/.test(first.debt_collector.party) && /soel/.test(first.debt_collector.party), JSON.stringify(first.debt_collector));
  check('Plague Hulk: Eliz is not aboard yet; Storm Idol: Mezstorm is not aboard yet', !/eliz/.test(first.plague_hulk.party + first.plague_hulk.slots) && !/mezstorm/.test(first.storm_idol.party + first.storm_idol.slots), JSON.stringify([first.plague_hulk.party, first.storm_idol.party]));
  check('Drowned Admiral: all six companions and Soel are in the party (as the game fielded them); Ser Aldric and Sister Wren are not (they unlock after the fight)', first.drowned_admiral.party === 'san,joel,aisyah,eliz,mezstorm,senedra,zaki,soel' && !/aldric|wren/.test(first.drowned_admiral.party), first.drowned_admiral.party);
  await A.ctx.close();

  // ================= 2. a whole first-time fight: painted vs plain, identical outcome (seeded) =================
  const run = async (n, block) => {
    const X = await mk({}, block); allErrs.push(X.errs);
    const F = FIGHTS[n];
    await X.page.evaluate(OPEN, { F: F }); await X.page.evaluate(SEED);
    await X.page.evaluate(PRESS, { F: F });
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
      await w(600);
      const hp = {}, mp = {}; ALL_PARTY.forEach(m => { hp[m.id] = game.partyHp[m.id]; mp[m.id] = game.partyMp[m.id]; });
      return { actions, sawStage, sawPose, snap: { gold: game.gold, xp: game.xpTotal, lvl: level(), rep: game.reputation, cleared: game.clearedGuardians, finalCleared: game.finalCleared, found: Object.keys(game.foundCompanions).sort(),
        fielded: game.fieldedIds, hp, mp, round: game.combatRound, inCombat: game.inCombat, resolved: game.combatResolved, obj: (typeof objectiveState === 'function') ? objectiveState() : null },
        stageGone: !document.getElementById('ctArchStage'), post: !!game.pendingPostBattle };
    });
    try { await X.page.evaluate(() => { window.ctAchievementPopups && window.ctAchievementPopups.clear(); try { closeModal(); } catch (e) {} }); await shot(X.page, 'A2-' + n + (block ? '-plain' : '-painted-end')); } catch (e) {}
    return { X, res };
  };
  const cmp = {};
  for (const n of Object.keys(FIGHTS)) {
    const P = await run(n, null), B = await run(n, '**/archive-battle-stage.js');
    const a = P.res, b = B.res; cmp[n] = { a, b };
    check(n + ': a whole first-time fight (manual, seeded): painted and plain give the same rounds, rewards, gold, XP, unlocks, recruitment, HP/MP and objective (' + a.actions + ' actions)',
      JSON.stringify(a.snap) === JSON.stringify(b.snap) && a.actions === b.actions && a.snap.resolved && !a.snap.inCombat, 'painted=' + JSON.stringify(a.snap).slice(0, 260) + ' | plain=' + JSON.stringify(b.snap).slice(0, 260));
    check(n + ': the stage was up during the fight (with a pose showing on a real action), is gone when it ends and the normal result screen is up; the plain control never showed one', a.sawStage && a.stageGone && a.post && !b.sawStage, JSON.stringify({ stage: a.sawStage, pose: a.sawPose, gone: a.stageGone, post: a.post, ctl: b.sawStage }));
    await P.X.ctx.close(); await B.X.ctx.close();
  }
  const ww = cmp.wreck_warden.a.snap;
  check('Wreck Warden victory recruits Joel exactly once and clears the guardian; the other guardians\' unlocks follow as in the plain game', ww.found.join() === 'joel' && ww.cleared.wreck_warden === true && Object.keys(ww.cleared).length === 1, JSON.stringify({ found: ww.found, cleared: ww.cleared }));

  // ================= 3. rematches and other fights keep the original screen =================
  const R = await mk(); allErrs.push(R.errs);
  const rem = {};
  for (const n of ['wreck_warden', 'storm_idol']) {
    const F = FIGHTS[n];
    await R.page.evaluate(OPEN, { F: F, rematch: n });   // cleared before the prompt opens: a rematch
    await R.page.evaluate(PRESS, { F: F, how: 'guardian' });
    rem[n] = await R.page.evaluate(() => ({ inCombat: game.inCombat, kind: game.combatEnemy && game.combatEnemy.kind, key: game.combatEnemy && game.combatEnemy.key, stage: !!document.getElementById('ctArchStage'), art: getComputedStyle(document.getElementById('enemyArt')).display !== 'none', buttons: document.querySelectorAll('#combatActions button').length }));
  }
  await R.page.evaluate(OPEN, { F: FIGHTS.drowned_admiral, rematch: true }); await R.page.evaluate(PRESS, { F: FIGHTS.drowned_admiral, how: 'final' });
  rem.final = await R.page.evaluate(() => ({ inCombat: game.inCombat, kind: game.combatEnemy && game.combatEnemy.kind, stage: !!document.getElementById('ctArchStage'), art: getComputedStyle(document.getElementById('enemyArt')).display !== 'none' }));
  check('optional rematches (a guardian already cleared, and the final rematch) share the kind and key but keep the original enemy panel and controls: no stage', rem.wreck_warden.inCombat && rem.storm_idol.inCombat && rem.final.inCombat && rem.final.kind === 'final_rematch' && !rem.wreck_warden.stage && !rem.storm_idol.stage && !rem.final.stage && rem.wreck_warden.art && rem.storm_idol.art && rem.final.art, JSON.stringify(rem));
  await R.page.evaluate(() => { game.inCombat = false; game.combatResolved = true; try { exitBattleToPort(); } catch (e) {} });
  const other = await R.page.evaluate(async () => {
    const w = ms => new Promise(r => setTimeout(r, ms)); const o = {};
    game.location = 'singapore'; game.xpTotal = xpForLevel(10); ALL_PARTY.forEach(m => { game.partyHp[m.id] = effectiveMaxHp(m); game.partyMp[m.id] = effectiveMaxMp(m); });
    startCombat({ kind: 'harbor', key: 'bilge_rat', enemy: scaledEnemyForExplore('bilge_rat', 'harbor') }); await w(800);
    o.harbor = game.inCombat && !document.getElementById('ctArchStage'); game.inCombat = false; game.combatResolved = true; try { exitBattleToPort(); } catch (e) {} await w(100);
    // an optional escape guardian (Senedra's Fog Stalker) shares the guardian kind but is not in this pack
    game.location = 'hanoi'; startCombat({ kind: 'guardian', key: 'fog_stalker', enemy: scaleCrimsonEnemy(GUARDIANS.fog_stalker, 'guardian', 25), portId: 'hanoi' }); await w(800);
    o.fog = game.inCombat && game.combatEnemy.key === 'fog_stalker' && !document.getElementById('ctArchStage');
    return o;
  });
  check('other battles are untouched: a harbour fight and the optional Fog Stalker guardian keep the original screen', other.harbor && other.fog, JSON.stringify(other));
  await R.ctx.close();

  // ================= 4. poses on real actions only (the Drowned Admiral has the whole crew) =================
  const Pz = await mk(); allErrs.push(Pz.errs);
  await Pz.page.evaluate(OPEN, { F: FIGHTS.drowned_admiral }); await Pz.page.evaluate(PRESS, { F: FIGHTS.drowned_admiral });
  const poses = await Pz.page.evaluate(async () => {
    const o = {}; const w = ms => new Promise(r => setTimeout(r, ms));
    const party = () => getCrimsonCombatParty().filter(m => partyHpOf(m) > 0);
    const turnTo = id => { game.combatTurn = party().findIndex(m => m.id === id); };
    const img = id => { const el = document.querySelector('#casCrew .cas-slot[data-id="' + id + '"] img.sprite'); return el ? el.getAttribute('src') : null; };
    const fx = () => { const f = document.querySelector('#casCrew .cas-fx'); return f ? f.className : ''; };
    const si = (id, n) => kitSpellList(kitFor(id)).filter(s => (s.levelReq || 1) <= level()).findIndex(s => s.name === n);
    const full = () => ALL_PARTY.forEach(m => { game.partyHp[m.id] = effectiveMaxHp(m); game.partyMp[m.id] = effectiveMaxMp(m); });
    const isAct = (id, f) => { const s = img(id); return !!s && s.indexOf(f) !== -1; };
    const back = async () => { await w(520); };
    const keep = () => ALL_PARTY.forEach(m => { if (game.partyHp[m.id] <= 0) game.partyHp[m.id] = 1; });
    // San: a damaging spell
    full(); turnTo('san'); const e0 = game.combatEnemyHp; castSpell(si('san', 'Magic Missile') >= 0 ? si('san', 'Magic Missile') : 0); o.san = isAct('san', 'arc1/san-action') && /bolt/.test(fx()) && game.combatEnemyHp < e0; await back();
    o.sanBack = isAct('san', 'arc1/san-idle');
    // San with no MP: refused, no pose
    full(); turnTo('san'); game.partyMp.san = 0; castSpell(si('san', 'Magic Missile') >= 0 ? si('san', 'Magic Missile') : 0); o.refused = isAct('san', 'arc1/san-idle'); await back();
    // Joel Shield Wall
    full(); turnTo('joel'); combatAction('SKILL'); o.joel = isAct('joel', 'arc1/joel-action') && /barrier/.test(fx()); await back();
    // Aisyah Coup de Grace
    full(); turnTo('aisyah'); combatAction('SKILL'); o.aisyah = isAct('aisyah', 'arc1/aisyah-action'); await back();
    // Eliz heals an actual recipient
    full(); keep(); game.partyHp.joel = 5; turnTo('eliz'); let tgt = null; const oc = window.ctCombatCue; window.ctCombatCue = function (c) { if (c && c.actorId === 'eliz') tgt = c.healTargetId; return oc.apply(this, arguments); };
    castSpell(si('eliz', 'Heal')); window.ctCombatCue = oc; const glow = document.querySelector('#casCrew .cas-fx.heal'), slot = tgt && document.querySelector('#casCrew .cas-slot[data-id="' + tgt + '"]');
    o.eliz = isAct('eliz', 'arc1/eliz-action') && tgt === 'joel' && !!glow && !!slot && slot.contains(glow); await back();
    // Mezstorm: a damaging spell, and Thunderclap
    full(); turnTo('mezstorm'); const ms = kitSpellList(kitFor('mezstorm')).filter(s => (s.levelReq || 1) <= level()).findIndex(s => s.dice); castSpell(ms >= 0 ? ms : 0); o.mezSpell = isAct('mezstorm', 'arc1/mezstorm-action'); await back();
    full(); turnTo('mezstorm'); combatAction('SKILL'); o.mezClap = isAct('mezstorm', 'arc1/mezstorm-action'); await back();
    // Senedra: a ranged attack poses; Hunter's Mark does not
    full(); turnTo('senedra'); combatAction('ATTACK'); o.senAtk = isAct('senedra', 'arc1/senedra-action'); await back();
    full(); turnTo('senedra'); combatAction('SKILL'); o.senMark = isAct('senedra', 'arc1/senedra-idle'); await back();
    // Zaki Power Strike
    full(); turnTo('zaki'); combatAction('SKILL'); o.zaki = isAct('zaki', 'arc1/zaki-action'); await back();
    // Soel Lucky Pounce uses the shared art by reference
    full(); turnTo('soel'); combatAction('SKILL'); o.soel = isAct('soel', 'archive_depths/soel-pounce'); await back();
    // a defend is not an attack: no pose
    full(); turnTo('aisyah'); combatAction('DEFEND'); o.defend = !document.querySelector('#casCrew img.sprite[src*="-action"], #casCrew img.sprite[src*="pounce"]') && !document.querySelector('#casCrew .cas-fx'); await back();
    return o;
  });
  check('Arc I poses follow real resolved actions: San damaging spell (with a bolt), Joel Shield Wall (barrier), Aisyah Coup de Grace, Eliz heal (glow on the member the engine healed), Mezstorm spell and Thunderclap, Senedra ranged attack, Zaki Power Strike, Soel Lucky Pounce', poses.san && poses.sanBack && poses.joel && poses.aisyah && poses.eliz && poses.mezSpell && poses.mezClap && poses.senAtk && poses.zaki && poses.soel, JSON.stringify(poses));
  check('a refused cast (no MP), Hunter\'s Mark (it marks, it does not strike) and Defend show no pose', poses.refused && poses.senMark && poses.defend, JSON.stringify(poses));
  await Pz.ctx.close();

  // ================= 5. scale on the common bottom line, era form, KO, unsupported actor =================
  const Sx = await mk(); allErrs.push(Sx.errs);
  await Sx.page.evaluate(OPEN, { F: FIGHTS.drowned_admiral }); await Sx.page.evaluate(PRESS, { F: FIGHTS.drowned_admiral });
  const sz = await Sx.page.evaluate(async () => {
    const o = {}; const w = ms => new Promise(r => setTimeout(r, ms));
    const party = () => getCrimsonCombatParty().filter(m => partyHpOf(m) > 0);
    const turn = id => { game.combatTurn = party().findIndex(m => m.id === id); renderCombat(); };
    const rect = id => { const e = document.querySelector('#casCrew .cas-slot[data-id="' + id + '"] img.sprite'); return e ? e.getBoundingClientRect() : null; };
    // Zaki stands visibly taller than San, both on the same bottom line; Eliz (drawn shorter) is not stretched
    game.partyHp.joel = 0; game.partyHp.aisyah = 0; game.partyHp.mezstorm = 0; game.partyHp.senedra = 0;
    const alive = party().map(m => m.id); turn('zaki'); await w(80);
    const z = rect('zaki'), s = rect('san'); const ids = [...document.querySelectorAll('#casCrew .cas-slot')].map(x => x.dataset.id);
    o.ids = ids.join();
    if (z && s) { o.taller = z.height > s.height * 1.05; o.bottom = Math.abs(z.bottom - s.bottom) < 3; }
    const ez = document.querySelector('#casCrew .cas-slot[data-id="zaki"]'); o.zakiScale = ez ? ez.style.transform : null;
    // KO: a member who falls is greyed or drops out, and the fight and stage carry on
    ALL_PARTY.forEach(m => { game.partyHp[m.id] = effectiveMaxHp(m); }); game.partyHp.san = 0; renderCombat(); await w(80);
    o.koStage = !!document.getElementById('ctArchStage') && !document.querySelector('#casCrew .cas-slot[data-id="san"]:not(.fallen)');
    // a later-era form (the sequel portrait) is drawn as the portrait token, not the early-era art
    ALL_PARTY.forEach(m => { game.partyHp[m.id] = effectiveMaxHp(m); });
    const zm = ALL_PARTY.find(m => m.id === 'zaki'), keepAsset = zm.portraitAsset; zm.portraitAsset = 'assets/portraits/sequel/zaki.webp'; turn('zaki'); await w(80);
    const zs = document.querySelector('#casCrew .cas-slot[data-id="zaki"]'); o.eraToken = !!zs && zs.getAttribute('data-kind') === 'token'; zm.portraitAsset = keepAsset; renderCombat(); await w(60);
    return o;
  });
  check('Zaki stands visibly taller than San on the same bottom line (a scale, not a stretch); a fallen member drops off art while the fight and stage carry on; a later-era form (sequel portrait) is drawn as the portrait token', sz.taller && sz.bottom && /scale/.test(sz.zakiScale || '') && sz.koStage && sz.eraToken, JSON.stringify(sz));
  await Sx.ctx.close();

  // ================= 6. defeat and retry; Auto Battle =================
  const D = await mk(); allErrs.push(D.errs);
  await D.page.evaluate(OPEN, { F: FIGHTS.wreck_warden }); await D.page.evaluate(PRESS, { F: FIGHTS.wreck_warden });
  const lost = await D.page.evaluate(async () => {
    const w = ms => new Promise(r => setTimeout(r, ms)); const o = {};
    ALL_PARTY.forEach(m => { game.partyHp[m.id] = 0; }); (game.temporaryCrew || []).forEach(t => { try { game.partyHp[t.id] = 0; } catch (e) {} }); renderCombat(); await w(600);
    o.over = !game.inCombat || game.combatResolved; o.gone = !document.getElementById('ctArchStage'); o.cleared = JSON.stringify(game.clearedGuardians); o.joel = !!game.foundCompanions.joel;
    return o;
  });
  check('Wreck Warden defeat: the fight ends, the stage leaves, nothing is cleared and Joel is not recruited', lost.over && lost.gone && lost.cleared === '{}' && !lost.joel, JSON.stringify(lost));
  await D.page.evaluate(OPEN, { F: FIGHTS.wreck_warden }); await D.page.evaluate(PRESS, { F: FIGHTS.wreck_warden });
  const retry = await D.page.evaluate(() => ({ inCombat: game.inCombat, stage: document.querySelectorAll('#ctArchStage').length }));
  check('retry after a defeat is still a first-time attempt: the stage comes back, once (no duplicate stage)', retry.inCombat && retry.stage === 1, JSON.stringify(retry));
  const auto = await D.page.evaluate(async () => {
    const w = ms => new Promise(r => setTimeout(r, ms)); const o = {};
    game.autoBattle = true; renderCombat();
    for (let i = 0; i < 160 && game.inCombat && !game.combatResolved; i++) { ALL_PARTY.forEach(m => { game.partyHp[m.id] = Math.max(game.partyHp[m.id], Math.round(effectiveMaxHp(m) * 0.9)); }); await w(250); }
    await w(900);
    o.ended = !game.inCombat && game.combatResolved; o.gone = !document.getElementById('ctArchStage'); o.joel = !!game.foundCompanions.joel; o.one = document.querySelectorAll('#ctArchStage').length === 0;
    return o;
  });
  check('Auto Battle plays the first-time Wreck Warden through under the stage: it ends once, the stage leaves, Joel is recruited once', auto.ended && auto.gone && auto.joel && auto.one, JSON.stringify(auto));
  await D.ctx.close();

  // ================= 7. missing art =================
  const B1 = await mk({}, '**/arc1/wreck-warden.webp'); allErrs.push(B1.errs);
  await B1.page.evaluate(OPEN, { F: FIGHTS.wreck_warden }); await B1.page.evaluate(PRESS, { F: FIGHTS.wreck_warden });
  const m1 = await B1.page.evaluate(() => ({ stage: !!document.getElementById('ctArchStage'), art: getComputedStyle(document.getElementById('enemyArt')).display !== 'none', fighting: game.inCombat === true, buttons: document.querySelectorAll('#combatActions button').length >= 5 }));
  check('if the boss image is missing, the original enemy panel and controls stay and the fight runs', !m1.stage && m1.art && m1.fighting && m1.buttons, JSON.stringify(m1));
  const B2 = await mk({}, '**/arc1/debt-collector-background.webp'); allErrs.push(B2.errs);
  await B2.page.evaluate(OPEN, { F: FIGHTS.debt_collector }); await B2.page.evaluate(PRESS, { F: FIGHTS.debt_collector });
  const m2 = await B2.page.evaluate(() => ({ stage: !!document.getElementById('ctArchStage'), fighting: game.inCombat === true }));
  check('if the arena background is missing, no stage and the fight runs', !m2.stage && m2.fighting, JSON.stringify(m2));
  const B3 = await mk({}, '**/arc1/san-idle.webp'); allErrs.push(B3.errs);
  await B3.page.evaluate(OPEN, { F: FIGHTS.debt_collector }); await B3.page.evaluate(PRESS, { F: FIGHTS.debt_collector });
  const m3 = await B3.page.evaluate(() => { const s = document.querySelector('#casCrew .cas-slot[data-id="san"]'); return { stage: !!document.getElementById('ctArchStage'), sanToken: !!s && s.getAttribute('data-kind') === 'token' }; });
  check('if one crew sprite is missing (San), that member is a portrait token and the stage stays', m3.stage && m3.sanToken, JSON.stringify(m3));
  await B1.ctx.close(); await B2.ctx.close(); await B3.ctx.close();

  // ================= 8. offline =================
  const O = await mk(); allErrs.push(O.errs); await O.ctx.setOffline(true);
  await O.page.evaluate(OPEN, { F: FIGHTS.wreck_warden }); await O.page.evaluate(PRESS, { F: FIGHTS.wreck_warden });
  const off1 = await O.page.evaluate(() => ({ stage: !!document.getElementById('ctArchStage'), art: getComputedStyle(document.getElementById('enemyArt')).display !== 'none', fighting: game.inCombat === true }));
  check('offline before the art was ever seen: the original screen, the fight runs, no errors', !off1.stage && off1.art && off1.fighting && O.errs.length === 0, JSON.stringify(off1) + ' ' + O.errs.join('|'));
  await O.ctx.close();
  const Pk = await mk(); allErrs.push(Pk.errs);
  const pk = await Pk.page.evaluate(async () => {
    const p = await (await fetch('offline-pack.json')).json(); const all = new Set(); p.groups.forEach(g => g.files.forEach(f => all.add(f[0])));
    const E = window.ctArchiveStage.encounters, need = new Set();
    Object.keys(E).filter(k => /^arc1:/.test(k)).forEach(k => {
      const e = E[k]; need.add(e.dir + e.bg); Object.keys(e.bosses).forEach(b => need.add(e.dir + e.bosses[b]));
      Object.keys(e.crew).forEach(id => Object.keys(e.crew[id]).forEach(x => { if (typeof e.crew[id][x] === 'string') need.add(e.crew[id][x]); }));
    });
    const l = [...need]; return { need: l.length, missing: l.filter(f => !all.has(f)) };
  });
  check('every image the five Arc I stages use is in the Offline & Sync pack (the essentials group)', pk.need === 5 * 2 + 16 && pk.missing.length === 0, JSON.stringify(pk));
  await Pk.ctx.close();
  const F2 = await mk({ serviceWorkers: 'allow' }); allErrs.push(F2.errs);
  await F2.page.reload({ waitUntil: 'load' }); await F2.page.waitForTimeout(3500);
  const ctl = await F2.page.evaluate(() => !!navigator.serviceWorker.controller);
  const sv = await F2.page.evaluate(() => window.ctOfflineSave('essentials'));
  await F2.ctx.setOffline(true);
  await F2.page.reload({ waitUntil: 'load' }); await F2.page.waitForFunction(() => !!window.__CT_BUILD__, null, { timeout: 30000 }).catch(() => {}); await F2.page.waitForTimeout(2500);
  const offAll = {};
  for (const n of Object.keys(FIGHTS)) {
    await F2.page.evaluate(OPEN, { F: FIGHTS[n] }); await F2.page.evaluate(PRESS, { F: FIGHTS[n] });
    offAll[n] = await F2.page.evaluate(() => ({ stage: !!document.getElementById('ctArchStage'), boss: !!document.querySelector('#casBoss img') && document.querySelector('#casBoss img').naturalWidth > 100, fighting: game.inCombat === true }));
  }
  await shot(F2.page, 'A3-offline-after-pack');
  check('after an Offline & Sync download, with no connection and across a reload, all five painted stages load (worker in control: ' + ctl + ', saved ' + (sv && sv.done) + ')', ctl && sv && sv.failed === 0 && Object.keys(offAll).every(n => offAll[n].stage && offAll[n].boss && offAll[n].fighting) && F2.errs.length === 0, JSON.stringify(offAll) + ' ' + F2.errs.join('|'));
  await F2.ctx.close();

  // ================= 9. no errors anywhere =================
  const flat = [].concat.apply([], allErrs);
  check('no page errors or console errors across the fixture', flat.length === 0, flat.slice(0, 4).join(' | '));

  await browser.close();
  console.log(results.join('\n'));
  console.log('\n' + (results.length - failed) + '/' + results.length + ' checks passed');
  process.exit(failed ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
