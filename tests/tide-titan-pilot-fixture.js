// Local fixture for the Tide Titan painted stage (scripts/archive-battle-stage.js, the "tide_titan:tide_titan" entry).
//
// Like tests/archivist-pilot-fixture.js it opens the real game in fresh headless browsers (empty profiles, so disposable saves) and starts the real
// fight through the real entry path, window.__ctTitanGo() (Fair Tide > Tide Titan). Nothing here ships in the game: there is no debug entry in
// production, and it refuses to run against anything but localhost. The state it sets (level, arc42Complete, a roster) is set from outside.
//
//   python3 -m http.server 8080 &          (from the repo root)
//   BASE=http://localhost:8080 SHOTS=/some/dir node tests/tide-titan-pilot-fixture.js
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

const SETUP = async (opts) => {
  opts = opts || {};
  gameSessionActive = true; try { closeModal(); } catch (e) {}
  game.xpTotal = xpForLevel(400); game.arc42Complete = true;
  game.foundCompanions = Object.assign(game.foundCompanions || {}, { joel: true, eliz: true, soel: true, aisyah: true });
  (opts.extra || []).forEach(i => { game.foundCompanions[i] = true; });
  game.fieldedIds = opts.fielded || ['san', 'joel', 'eliz', 'soel', 'aisyah'];
  ALL_PARTY.forEach(m => { game.partyHp[m.id] = effectiveMaxHp(m); game.partyMp[m.id] = effectiveMaxMp(m); });
  game.autoBattle = false;
};
// seeded randomness, so two runs of the same scripted attempt can be compared exactly
const SEED = () => { let s = 20270101; Math.random = () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; }; };
// a scripted attempt: every turn the acting member does the sensible thing; the crew is topped up each turn so the fight really reaches round 10
const PLAY = async (opts) => {
  opts = opts || {};
  const w = ms => new Promise(r => setTimeout(r, ms));
  const o = { maxRoundActed: 0, actions: 0, shots: [] };
  const spellIdx = (id, name) => kitSpellList(kitFor(id)).filter(s => (s.levelReq || 1) <= level()).findIndex(s => s.name === name);
  for (let guard = 0; guard < 400 && game.inCombat && !game.combatResolved; guard++) {
    const party = getCrimsonCombatParty().filter(m => partyHpOf(m) > 0);
    const actor = party[game.combatTurn]; if (!actor) break;
    if (!opts.noTopUp) ALL_PARTY.forEach(m => { game.partyHp[m.id] = Math.max(game.partyHp[m.id], Math.round(effectiveMaxHp(m) * 0.9)); game.partyMp[m.id] = effectiveMaxMp(m); });
    if ((game.combatRound || 1) > o.maxRoundActed) { o.maxRoundActed = game.combatRound || 1; if (opts.onRound) await opts.onRound(o.maxRoundActed); }
    o.actions++;
    if (actor.id === 'san') castSpell(spellIdx('san', 'Fireball'));
    else if (actor.id === 'joel') combatAction('SKILL');
    else if (actor.id === 'eliz') castSpell(spellIdx('eliz', 'Heal'));
    else if (actor.id === 'soel') combatAction('SKILL');
    else combatAction('ATTACK');
    await w(3);
  }
  return o;
};
const SNAP = () => {
  const t = game.titan, strip = l => (l || []).map(x => x.text);
  const hp = {}, mp = {}; ALL_PARTY.forEach(m => { hp[m.id] = game.partyHp[m.id]; mp[m.id] = game.partyMp[m.id]; });
  return { hp: t.hp, maxHp: t.maxHp, tier: t.tier, used: t.used, youTotal: t.youTotal, todayDmg: t.todayDmg, kills: t.kills, milestones: t.milestones, log: strip(t.log),
    gold: game.gold, rep: game.reputation, round: game.combatRound, partyHp: hp, partyMp: mp, inCombat: game.inCombat, resolved: game.combatResolved };
};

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

  // ================= 1. the real entry path, first round =================
  const A = await mk(); const page = A.page; allErrs.push(A.errs);
  await page.evaluate(SETUP);
  await page.evaluate(() => { window.__ctTitanGo(); });
  await page.waitForTimeout(1300);
  const first = await page.evaluate(() => {
    const e = game.combatEnemy, de = document.documentElement, st = document.getElementById('ctArchStage');
    const s = st && st.getBoundingClientRect(), party = document.getElementById('combatParty').getBoundingClientRect(), actions = document.getElementById('combatActions').getBoundingClientRect();
    return { kind: e.kind, key: e.key, name: e.name, stage: !!st, enc: st && st.getAttribute('data-enc'), round: (document.getElementById('casRound') || {}).textContent, intro: !!document.getElementById('ctArchIntro') || !!document.getElementById('casIntroBtn'),
      ratio: s ? +(s.width / s.height).toFixed(2) : 0, noX: de.scrollWidth <= window.innerWidth, inView: !!s && s.left >= 0 && s.right <= window.innerWidth, above: !!s && s.bottom <= party.top + 1 && party.bottom <= actions.top + 1,
      slots: document.querySelectorAll('#casCrew .cas-slot').length, roster: document.querySelectorAll('#combatParty .combat-party-card').length === getCrimsonCombatParty().length, buttons: document.querySelectorAll('#combatActions button').length,
      art: !!document.getElementById('enemyArt'), used: game.titan.used };
  });
  check('the real entry (__ctTitanGo after arc42Complete) starts the fight and the Titan stage shows, matched by kind, key and the enemy\'s own name', first.kind === 'tide_titan' && first.key === 'tide_titan' && first.name === 'The Tide Titan' && first.stage && first.enc === 'titan:The Tide Titan', JSON.stringify(first));
  check('no introduction picture and no Intro button for the daily Titan; the round shows as "Round 1 / 10"', !first.intro && first.round === 'Round 1 / 10', JSON.stringify(first));
  check('Android portrait 412x860: a 16:9 stage, no sideways scrolling, above the roster and controls; the roster and every button are still there', first.ratio > 1.7 && first.ratio < 1.85 && first.noX && first.inView && first.above && first.slots === 3 && first.roster && first.buttons >= 5 && first.art, JSON.stringify(first));
  await shot(page, 'T1-round-1');

  // ---- poses on the Titan stage ----
  const P = await page.evaluate(async () => {
    const o = {}; const w = ms => new Promise(r => setTimeout(r, ms));
    const party = () => getCrimsonCombatParty().filter(m => partyHpOf(m) > 0);
    const turnTo = id => { game.combatTurn = party().findIndex(m => m.id === id); };
    const sprite = id => { const el = document.querySelector('#casCrew .cas-slot[data-id="' + id + '"] img.sprite'); return el ? el.getAttribute('src').split('/').pop() : null; };
    const fx = () => document.querySelector('#casCrew .cas-fx') ? document.querySelector('#casCrew .cas-fx').className : '';
    const si = (id, n) => kitSpellList(kitFor(id)).filter(s => (s.levelReq || 1) <= level()).findIndex(s => s.name === n);
    const full = () => ALL_PARTY.forEach(m => { game.partyHp[m.id] = effectiveMaxHp(m); game.partyMp[m.id] = effectiveMaxMp(m); });
    full(); turnTo('san'); const hp0 = game.combatEnemyHp; castSpell(si('san', 'Fireball')); o.san = sprite('san') === 'san-cast.webp' && /bolt fire/.test(fx()) && game.combatEnemyHp < hp0;
    await w(520); o.sanBack = sprite('san') === 'san-idle.webp' && fx() === '';
    full(); turnTo('san'); game.partyMp.san = 0; castSpell(si('san', 'Magic Missile')); o.refused = sprite('san') === 'san-idle.webp';
    await w(60); full(); turnTo('joel'); combatAction('SKILL'); o.joel = sprite('joel') === 'joel-shield-wall.webp' && /barrier/.test(fx());
    await w(520); full(); turnTo('soel'); combatAction('SKILL'); o.soel = sprite('soel') === 'soel-pounce.webp';
    await w(520); full(); game.partyHp.joel = 100; turnTo('eliz'); let tgt = null; const oc = window.ctCombatCue; window.ctCombatCue = function (c) { if (c && c.actorId === 'eliz') tgt = c.healTargetId; return oc.apply(this, arguments); };
    castSpell(si('eliz', 'Heal')); window.ctCombatCue = oc; const glow = document.querySelector('#casCrew .cas-fx.heal'), slot = tgt && document.querySelector('#casCrew .cas-slot[data-id="' + tgt + '"]');
    o.eliz = sprite('eliz') === 'eliz-heal.webp' && tgt === 'joel' && !!glow && !!slot && slot.contains(glow); o.tgt = tgt;
    await w(520); return o;
  });
  check('poses work on the Titan stage: San cast (fire bolt) and not when refused, Joel Shield Wall, Soel Lucky Pounce, Eliz heal with the glow on the member the engine healed', P.san && P.sanBack && P.refused && P.joel && P.soel && P.eliz, JSON.stringify(P));
  await A.ctx.close();

  // ================= 2. a whole attempt: painted vs baseline (deterministic) =================
  const run = async (block) => {
    const X = await mk({}, block); allErrs.push(X.errs);
    await X.page.evaluate(SETUP); await X.page.evaluate(SEED);
    await X.page.evaluate(() => { window.__ctTitanGo(); });
    await X.page.waitForTimeout(1200);
    const res = await X.page.evaluate(async (wantShots) => {
      const seen = { rounds: [], badge: [], stageRounds: 0, lingerAfter: null };
      const out = await (async () => {
        const w = ms => new Promise(r => setTimeout(r, ms));
        const o = { maxRoundActed: 0, actions: 0 };
        const spellIdx = (id, name) => kitSpellList(kitFor(id)).filter(s => (s.levelReq || 1) <= level()).findIndex(s => s.name === name);
        for (let guard = 0; guard < 400 && game.inCombat && !game.combatResolved; guard++) {
          const party = getCrimsonCombatParty().filter(m => partyHpOf(m) > 0), actor = party[game.combatTurn]; if (!actor) break;
          ALL_PARTY.forEach(m => { game.partyHp[m.id] = Math.max(game.partyHp[m.id], Math.round(effectiveMaxHp(m) * 0.9)); game.partyMp[m.id] = effectiveMaxMp(m); });
          const r = game.combatRound || 1; if (r > o.maxRoundActed) { o.maxRoundActed = r; const b = document.getElementById('casRound'); seen.badge.push(b ? b.textContent : null); if (r === 10) seen.tenth = true; }
          o.actions++;
          if (actor.id === 'san') castSpell(spellIdx('san', 'Fireball')); else if (actor.id === 'joel') combatAction('SKILL'); else if (actor.id === 'eliz') castSpell(spellIdx('eliz', 'Heal'));
          else if (actor.id === 'soel') combatAction('SKILL'); else combatAction('ATTACK');
          await w(3);
        }
        return o;
      })();
      const t = game.titan, strip = l => (l || []).map(x => x.text);
      const hp = {}, mp = {}; ALL_PARTY.forEach(m => { hp[m.id] = game.partyHp[m.id]; mp[m.id] = game.partyMp[m.id]; });
      const snap = { hp: t.hp, tier: t.tier, used: t.used, youTotal: t.youTotal, todayDmg: t.todayDmg, kills: t.kills, milestones: t.milestones, log: strip(t.log), gold: game.gold, rep: game.reputation, partyHp: hp, partyMp: mp, inCombat: game.inCombat, resolved: game.combatResolved };
      return { out, seen, snap, stageGone: !document.getElementById('ctArchStage'), post: !!game.pendingPostBattle };
    });
    return { X, res };
  };
  const painted = await run(null);
  const base = await run('**/archive-battle-stage.js');
  const a = painted.res, b = base.res;
  check('a full attempt (manual actions, seeded, 10 rounds): the painted stage and the plain screen give identical damage, rounds, remaining pool HP, attempts used, gold, reputation, log and HP/MP restoration', JSON.stringify(a.snap) === JSON.stringify(b.snap) && a.out.actions === b.out.actions, 'painted=' + JSON.stringify(a.snap).slice(0, 300) + ' | plain=' + JSON.stringify(b.snap).slice(0, 300));
  check('the attempt ends at the 10th round: no action is ever taken in an 11th, the badge read Round 1..10 / 10, and it settles once (1 attempt used, the stage gone, the result screen up)', a.out.maxRoundActed === 10 && a.seen.badge[0] === 'Round 1 / 10' && a.seen.badge[a.seen.badge.length - 1] === 'Round 10 / 10' && a.seen.badge.length === 10 && a.snap.used === 1 && !a.snap.inCombat && a.snap.resolved && a.stageGone && a.post, JSON.stringify({ max: a.out.maxRoundActed, badges: a.seen.badge.length, used: a.snap.used, gone: a.stageGone, post: a.post }));
  check('the baseline (plain screen, stage script blocked) never shows a stage, as a control', b.stageGone && b.seen.badge.every(x => x === null), '');
  await painted.X.ctx.close(); await base.X.ctx.close();

  // ================= 3. first round, tenth round, settlement screenshots =================
  const S = await mk(); allErrs.push(S.errs);
  await S.page.evaluate(SETUP); await S.page.evaluate(SEED); await S.page.evaluate(() => { window.__ctTitanGo(); }); await S.page.waitForTimeout(1200);
  const tenth = await S.page.evaluate(async () => {
    const w = ms => new Promise(r => setTimeout(r, ms)); const o = {};
    const spellIdx = (id, name) => kitSpellList(kitFor(id)).filter(s => (s.levelReq || 1) <= level()).findIndex(s => s.name === name);
    for (let guard = 0; guard < 400 && game.inCombat && !game.combatResolved; guard++) {
      if ((game.combatRound || 1) >= 10) break;
      const party = getCrimsonCombatParty().filter(m => partyHpOf(m) > 0), actor = party[game.combatTurn]; if (!actor) break;
      ALL_PARTY.forEach(m => { game.partyHp[m.id] = Math.max(game.partyHp[m.id], Math.round(effectiveMaxHp(m) * 0.9)); game.partyMp[m.id] = effectiveMaxMp(m); });
      if (actor.id === 'san') castSpell(spellIdx('san', 'Fireball')); else if (actor.id === 'joel') combatAction('SKILL'); else combatAction('ATTACK');
      await w(3);
    }
    await w(500); o.round = (document.getElementById('casRound') || {}).textContent; o.surge = parseFloat((document.getElementById('casSurge') || { style: {} }).style.opacity || '0');
    return o;
  });
  await shot(S.page, 'T2-round-10');
  await S.page.evaluate(async () => { const w = ms => new Promise(r => setTimeout(r, ms)); const spellIdx = (id, name) => kitSpellList(kitFor(id)).filter(s => (s.levelReq || 1) <= level()).findIndex(s => s.name === name);
    for (let guard = 0; guard < 100 && game.inCombat && !game.combatResolved; guard++) { const party = getCrimsonCombatParty().filter(m => partyHpOf(m) > 0), actor = party[game.combatTurn]; if (!actor) break; ALL_PARTY.forEach(m => { game.partyHp[m.id] = Math.max(game.partyHp[m.id], Math.round(effectiveMaxHp(m) * 0.9)); }); combatAction('ATTACK'); await w(3); } await w(600); });
  // (the disposable Level 400 save earns level and achievement popups on the way; clear them so the result screen can be seen)
  for (let i = 0; i < 6; i++) { await S.page.evaluate(() => { try { window.ctAchievementPopups && window.ctAchievementPopups.clear(); } catch (e) {} try { closeModal(); } catch (e) {} document.querySelectorAll('#ctNotifyStack > *, .toast, #toast').forEach(n => n.remove()); }); await S.page.waitForTimeout(250); }
  await shot(S.page, 'T3-settlement');
  check('tenth round: the badge reads "Round 10 / 10" with the rising-tide tint at its strongest', tenth.round === 'Round 10 / 10' && tenth.surge > 0.3, JSON.stringify(tenth));
  await S.ctx.close();

  // ================= 4. Auto Battle through to the timeout =================
  const U = await mk(); allErrs.push(U.errs);
  await U.page.evaluate(SETUP); await U.page.evaluate(() => { window.__ctTitanGo(); }); await U.page.waitForTimeout(1200);
  const auto = await U.page.evaluate(async () => {
    const w = ms => new Promise(r => setTimeout(r, ms)); const o = { rounds: [] }; let last = 0;
    game.autoBattle = true; renderCombat();
    for (let i = 0; i < 160 && game.inCombat && !game.combatResolved; i++) {
      ALL_PARTY.forEach(m => { game.partyHp[m.id] = Math.max(game.partyHp[m.id], Math.round(effectiveMaxHp(m) * 0.9)); });
      const r = game.combatRound || 1; if (r !== last) { last = r; o.rounds.push(r); }
      await w(250);
    }
    await w(800);
    o.used = game.titan.used; o.ended = !game.inCombat && game.combatResolved; o.gone = !document.getElementById('ctArchStage'); o.maxRound = Math.max.apply(null, o.rounds); o.auto = game.autoBattle;
    return o;
  });
  check('Auto Battle runs the attempt to the timeout: rounds 1 to 10, never an 11th active round, settles once, the stage leaves', auto.ended && auto.gone && auto.used === 1 && auto.maxRound <= 11 && auto.rounds.filter(r => r <= 10).length === 10, JSON.stringify(auto));
  await U.ctx.close();

  // ================= 5. early kill -> next tier: no old sprite bleeds through =================
  const K = await mk(); allErrs.push(K.errs);
  await K.page.evaluate(SETUP);
  const kill = await K.page.evaluate(async () => {
    const w = ms => new Promise(r => setTimeout(r, ms)); const o = {};
    window.__ctTitanGo(); await w(300); game.titan.hp = 60; game.titan.attemptStart = 60; game.combatEnemyHp = 60;   // the shared bar is nearly down
    const party = getCrimsonCombatParty().filter(m => partyHpOf(m) > 0); game.combatTurn = party.findIndex(m => m.id === 'san');
    const spellIdx = (id, name) => kitSpellList(kitFor(id)).filter(s => (s.levelReq || 1) <= level()).findIndex(s => s.name === name);
    for (let i = 0; i < 12 && game.inCombat && !game.combatResolved; i++) { const p2 = getCrimsonCombatParty().filter(m => partyHpOf(m) > 0); game.combatTurn = p2.findIndex(m => m.id === 'san'); ALL_PARTY.forEach(m => { game.partyHp[m.id] = effectiveMaxHp(m); game.partyMp[m.id] = effectiveMaxMp(m); }); castSpell(spellIdx('san', 'Fireball')); await w(30); }
    await w(600);
    o.fell = game.titan.tier === 2 && game.titan.kills === 1; o.stageGone = !document.getElementById('ctArchStage'); o.goldOnce = game.titanTrophies && game.titanTrophies[1] === true;
    // the next attempt is the next named form: The Abyssal Warden, which now has its own painted form (and the tier 1 sprite must not linger)
    try { closeModal(); } catch (e) {}
    exitBattleToPort(); await w(200);
    window.__ctTitanGo(); await w(1200);
    o.nextName = game.combatEnemy && game.combatEnemy.name; o.nextStage = !!document.getElementById('ctArchStage'); o.bossImgs = [...document.querySelectorAll('#casBoss img')].map(i => i.src.split('/').pop()); o.nextArt = getComputedStyle(document.getElementById('enemyArt')).display !== 'none'; o.fighting = game.inCombat === true;
    o.enemyPanelName = document.getElementById('enemyName').textContent;
    return o;
  });
  check('an early kill spawns the next tier; the next attempt is The Abyssal Warden on the Titan stage with its own painting (exactly one boss image, and it is not the tier 1 sprite), and the fight runs', kill.fell && kill.stageGone && kill.nextName === 'The Abyssal Warden' && kill.nextStage && kill.bossImgs.length === 1 && kill.bossImgs[0] === 'abyssal-warden.webp' && kill.fighting, JSON.stringify(kill));
  await K.ctx.close();

  // ================= 5b. every named form through the normal entry: tiers 1, 2, 3, 4, 5, 17 and a higher one =================
  const TS = await mk(); allErrs.push(TS.errs);
  const forms = { 1: ['The Tide Titan', 'tide-titan.webp'], 2: ['The Abyssal Warden', 'abyssal-warden.webp'], 3: ['The Drowned Colossus', 'drowned-colossus.webp'], 4: ['The Leviathan Mother', 'leviathan-mother.webp'],
    5: ['The Sunken Sovereign', 'sunken-sovereign.webp'], 17: ['The Sunken Sovereign', 'sunken-sovereign.webp'], 40: ['The Sunken Sovereign', 'sunken-sovereign.webp'] };
  const sweep = {};
  for (const T of Object.keys(forms)) {
    await TS.page.evaluate(SETUP);
    sweep[T] = await TS.page.evaluate(async (T) => {
      const w = ms => new Promise(r => setTimeout(r, ms)); const o = {};
      try { exitBattleToPort(); } catch (e) {} await w(150);
      // a disposable save that has reached this tier (the same fields a kill sets up); the fight starts through the game's own entry
      const D = 2000; game.titan = { tier: Number(T), D: D, maxHp: Math.round(D * 15 * (1 + 0.3 * (Number(T) - 1))), kills: Number(T) - 1, youTotal: 0, log: [], lastIdle: Date.now(), milestones: {} }; game.titan.hp = game.titan.maxHp;
      window.__ctTitanGo(); await w(1400);
      const st = document.getElementById('ctArchStage'), e = game.combatEnemy || {};
      o.name = e.name; o.kind = e.kind; o.key = e.key; o.tier = game.titan.tier; o.stage = !!st; o.enc = st && st.getAttribute('data-enc');
      o.bossImgs = [...document.querySelectorAll('#casBoss img')].map(i => i.src.split('/').pop()); o.bossLoaded = !!document.querySelector('#casBoss img') && document.querySelector('#casBoss img').naturalWidth > 100;
      o.round = (document.getElementById('casRound') || {}).textContent; o.intro = !!document.getElementById('casIntroBtn') || !!document.getElementById('ctArchIntro');
      o.slots = document.querySelectorAll('#casCrew .cas-slot').length; o.cards = document.querySelectorAll('#combatParty .combat-party-card').length === getCrimsonCombatParty().length; o.buttons = document.querySelectorAll('#combatActions button').length;
      const de = document.documentElement; o.noX = de.scrollWidth <= window.innerWidth;
      return o;
    }, T);
    if (T === '17') await shot(TS.page, 'T5b-tier-17');
    try { await TS.page.evaluate(() => { game.inCombat = false; game.combatResolved = true; try { exitBattleToPort(); } catch (e) {} }); } catch (e) {}
  }
  Object.keys(forms).forEach(T => {
    const f = sweep[T], want = forms[T];
    check('tier ' + T + ': the normal entry starts ' + want[0] + ', the Titan stage shows with ' + want[1] + ' (one boss image, loaded), "Round 1 / 10", no intro, the crew, every roster card and control, no sideways scroll',
      f.kind === 'tide_titan' && f.key === 'tide_titan' && f.name === want[0] && f.tier === Number(T) && f.stage && f.enc === 'titan:' + want[0] && f.bossImgs.length === 1 && f.bossImgs[0] === want[1] && f.bossLoaded && f.round === 'Round 1 / 10' && !f.intro && f.slots >= 1 && f.cards && f.buttons >= 5 && f.noX, JSON.stringify(f));
  });
  await TS.ctx.close();
  // tier 4 -> 5 by a kill, and repeated tier 17 attempts (and a kill at 17): the numeric tier is never capped, the art follows the name the fight started with
  const TK = await mk(); allErrs.push(TK.errs);
  await TK.page.evaluate(SETUP);
  const tk = await TK.page.evaluate(async () => {
    const w = ms => new Promise(r => setTimeout(r, ms)); const o = {};
    const go = async () => { try { closeModal(); } catch (e) {} try { exitBattleToPort(); } catch (e) {} await w(200); window.__ctTitanGo(); await w(1300); return { name: game.combatEnemy && game.combatEnemy.name, img: (document.querySelector('#casBoss img') || {}).src ? document.querySelector('#casBoss img').src.split('/').pop() : null, stage: !!document.getElementById('ctArchStage'), tier: game.titan.tier, n: document.querySelectorAll('#casBoss img').length }; };
    const killIt = async () => {
      game.titan.hp = 60; game.titan.attemptStart = 60; game.combatEnemyHp = 60;
      const si = (id, n) => kitSpellList(kitFor(id)).filter(s => (s.levelReq || 1) <= level()).findIndex(s => s.name === n);
      for (let i = 0; i < 12 && game.inCombat && !game.combatResolved; i++) { const p2 = getCrimsonCombatParty().filter(m => partyHpOf(m) > 0); game.combatTurn = p2.findIndex(m => m.id === 'san'); ALL_PARTY.forEach(m => { game.partyHp[m.id] = effectiveMaxHp(m); game.partyMp[m.id] = effectiveMaxMp(m); }); castSpell(si('san', 'Fireball')); await w(250); }
      await w(700);
    };
    const D = 2000, mk4 = T => { game.titan = { tier: T, D: D, maxHp: D * 15, kills: T - 1, youTotal: 0, log: [], lastIdle: Date.now(), milestones: {} }; game.titan.hp = game.titan.maxHp; };
    mk4(4); o.t4 = await go(); await killIt(); o.after4 = { tier: game.titan.tier, kills: game.titan.kills }; o.t5 = await go();
    mk4(17); o.a17 = await go(); game.inCombat = false; game.combatResolved = true; game.titan.used = 0; o.b17 = await go(); o.still17 = game.titan.tier;
    game.titan.used = 0; await killIt(); o.after17 = { tier: game.titan.tier }; o.t18 = await go();
    return o;
  });
  check('a kill at tier 4 moves to tier 5: the next fight is The Sunken Sovereign with its own painting (no lingering Leviathan Mother)', tk.t4.name === 'The Leviathan Mother' && tk.t4.img === 'leviathan-mother.webp' && tk.after4.tier === 5 && tk.t5.name === 'The Sunken Sovereign' && tk.t5.img === 'sunken-sovereign.webp' && tk.t5.n === 1 && tk.t5.stage, JSON.stringify([tk.t4, tk.after4, tk.t5]));
  check('repeated attempts at tier 17 stay tier 17 with the Sovereign art; a kill there moves to tier 18 (the numeric tier is not capped) and the next fight is still the Sovereign', tk.a17.name === 'The Sunken Sovereign' && tk.a17.img === 'sunken-sovereign.webp' && tk.b17.img === 'sunken-sovereign.webp' && tk.still17 === 17 && tk.after17.tier === 18 && tk.t18.tier === 18 && tk.t18.name === 'The Sunken Sovereign' && tk.t18.img === 'sunken-sovereign.webp' && tk.t18.n === 1, JSON.stringify([tk.a17, tk.b17, tk.still17, tk.after17, tk.t18]));
  await TK.ctx.close();
  // Auto Battle on a later form: to the timeout, settles once, the stage leaves
  const TA = await mk(); allErrs.push(TA.errs);
  await TA.page.evaluate(SETUP);
  const ta = await TA.page.evaluate(async () => {
    const w = ms => new Promise(r => setTimeout(r, ms)); const o = {};
    const D = 2000; game.titan = { tier: 17, D: D, maxHp: D * 15 * 6, kills: 16, youTotal: 0, log: [], lastIdle: Date.now(), milestones: {} }; game.titan.hp = game.titan.maxHp;
    window.__ctTitanGo(); await w(1300); o.start = document.querySelector('#casBoss img') ? document.querySelector('#casBoss img').src.split('/').pop() : null;
    // the harness keeps the crew standing by lowering the enemy's damage (this check is about the stage and the settlement, not the fight's difficulty; reviving fallen members mid-round would disturb the turn order)
    game.combatEnemy.dmg = 1; game.autoBattle = true; renderCombat();
    for (let i = 0; i < 300 && game.inCombat && !game.combatResolved; i++) { await w(250); }
    await w(800);
    o.ended = !game.inCombat && game.combatResolved; o.gone = !document.getElementById('ctArchStage'); o.used = game.titan.used; o.tier = game.titan.tier; o.round = game.combatRound;
    return o;
  });
  check('Auto Battle at tier 17 plays the attempt to the end on the Sovereign stage: it settles once (one attempt used), the stage leaves, the tier is still 17', ta.start === 'sunken-sovereign.webp' && ta.ended && ta.gone && ta.used === 1 && ta.tier === 17, JSON.stringify(ta));
  await TA.ctx.close();
  // a later form whose image is missing: the original enemy panel and controls, the fight runs; the other forms are unaffected
  const TM = await mk({}, '**/tide_titan/drowned-colossus.webp'); allErrs.push(TM.errs);
  await TM.page.evaluate(SETUP);
  const tm = await TM.page.evaluate(async () => {
    const w = ms => new Promise(r => setTimeout(r, ms)); const o = {}; const D = 2000;
    const at = async T => { try { exitBattleToPort(); } catch (e) {} await w(150); game.titan = { tier: T, D: D, maxHp: D * 15, kills: T - 1, youTotal: 0, log: [], lastIdle: Date.now(), milestones: {} }; game.titan.hp = game.titan.maxHp; window.__ctTitanGo(); await w(1300);
      return { stage: !!document.getElementById('ctArchStage'), art: getComputedStyle(document.getElementById('enemyArt')).display !== 'none', fighting: game.inCombat === true, buttons: document.querySelectorAll('#combatActions button').length >= 5 }; };
    o.t3 = await at(3); o.t2 = await at(2);
    return o;
  });
  check('if one form\'s image is missing (the Drowned Colossus), that tier keeps the original enemy panel and controls and the fight runs; another form (tier 2) still shows its stage', !tm.t3.stage && tm.t3.art && tm.t3.fighting && tm.t3.buttons && tm.t2.stage && tm.t2.fighting, JSON.stringify(tm));
  await TM.ctx.close();

  // ================= 6. retreat, defeat, daily maximum and bonus, payout once, reload =================
  const R = await mk(); allErrs.push(R.errs);
  await R.page.evaluate(SETUP);
  const rd = await R.page.evaluate(async () => {
    const w = ms => new Promise(r => setTimeout(r, ms)); const o = {};
    // retreat
    window.__ctTitanGo(); await w(1100); const g0 = game.gold; const sess = game.combatSessionId;
    fleeCombat(); await w(300);
    o.retreatGone = !document.getElementById('ctArchStage') && !game.inCombat; const g1 = game.gold; o.retreatPaidOnce = g1 > g0;
    for (let i = 0; i < 4; i++) { renderCombat(); updateUI(); await w(20); }   // redraws never pay again
    o.noRepay = game.gold === g1 && game.titan.used === 1;
    try { exitBattleToPort(); } catch (e) {} await w(100);
    // defeat
    window.__ctTitanGo(); await w(1100); const g2 = game.gold; ALL_PARTY.forEach(m => { game.partyHp[m.id] = 0; }); renderCombat(); await w(500);
    o.defeatGone = !document.getElementById('ctArchStage') && !game.inCombat; o.defeatUsed = game.titan.used === 2; o.defeatPaidOnce = game.gold > g2;
    const g3 = game.gold; for (let i = 0; i < 3; i++) { renderCombat(); await w(20); } o.defeatNoRepay = game.gold === g3;
    try { exitBattleToPort(); } catch (e) {} await w(100);
    // up to the daily maximum (6) and the bonus attempt
    for (let i = 2; i < 6; i++) { window.__ctTitanGo(); await w(400); fleeCombat(); await w(100); try { exitBattleToPort(); } catch (e) {} await w(50); }
    o.sixUsed = game.titan.used === 6;
    window.__ctTitanGo(); await w(400); o.seventhRefused = !game.inCombat && !document.getElementById('ctArchStage') && game.titan.used === 6;
    game.titan.bonus = 1; window.__ctTitanGo(); await w(1000); o.bonusAllowed = game.inCombat && game.titan.used === 7 && !!document.getElementById('ctArchStage'); fleeCombat(); await w(100); try { exitBattleToPort(); } catch (e) {} await w(50);
    window.__ctTitanGo(); await w(400); o.eighthRefused = !game.inCombat && game.titan.used === 7;
    o.gold = game.gold; o.used = game.titan.used; saveGameQuiet();
    return o;
  });
  check('retreat and defeat end the attempt once each (the stage leaves, one payout, redraws never pay again); six attempts a day, the seventh refused; a bonus attempt allowed, the eighth refused', rd.retreatGone && rd.retreatPaidOnce && rd.noRepay && rd.defeatGone && rd.defeatUsed && rd.defeatPaidOnce && rd.defeatNoRepay && rd.sixUsed && rd.seventhRefused && rd.bonusAllowed && rd.eighthRefused, JSON.stringify(rd));
  await R.page.reload({ waitUntil: 'load' }); await R.page.waitForFunction(() => !!window.__CT_BUILD__, null, { timeout: 30000 }).catch(() => {}); await R.page.waitForTimeout(2500);
  await R.page.evaluate(() => { loadGame(); });
  await R.page.waitForTimeout(800);
  const after = await R.page.evaluate(() => ({ gold: game.gold, used: game.titan ? game.titan.used : null, inCombat: !!game.inCombat, stage: !!document.getElementById('ctArchStage') }));
  check('after a reload the gold and attempts used are as they were (one payout, nothing re-applied) and no stage is left behind', after.gold === rd.gold && after.used === rd.used && !after.stage, JSON.stringify({ rd: { g: rd.gold, u: rd.used }, after }));
  await R.ctx.close();

  // ================= 7. KO / Soel alone, off-stage heal recipient, unsupported actor, reduced motion =================
  const M = await mk(); allErrs.push(M.errs);
  await M.page.evaluate(SETUP, { fielded: ['san', 'joel', 'eliz', 'soel', 'senedra'], extra: ['senedra'] });
  await M.page.evaluate(() => { window.__ctTitanGo(); }); await M.page.waitForTimeout(1200);
  const misc = await M.page.evaluate(async () => {
    const w = ms => new Promise(r => setTimeout(r, ms)); const o = {};
    const party = () => getCrimsonCombatParty().filter(m => partyHpOf(m) > 0);
    const full = () => ALL_PARTY.forEach(m => { game.partyHp[m.id] = effectiveMaxHp(m); game.partyMp[m.id] = effectiveMaxMp(m); });
    const si = (id, n) => kitSpellList(kitFor(id)).filter(s => (s.levelReq || 1) <= level()).findIndex(s => s.name === n);
    // unsupported actor: Senedra has no Titan art (Aisyah has, in the sequel era), so she is her portrait token when she acts
    full(); game.combatTurn = party().findIndex(m => m.id === 'senedra'); renderCombat(); await w(60);
    const ai = document.querySelector('#casCrew .cas-slot[data-id="senedra"]'); o.token = !!ai && ai.getAttribute('data-kind') === 'token' && /acting/.test(ai.className) && ai.innerText.trim().length > 0;
    // an off-stage heal recipient: Aisyah is hurt most, Eliz heals her, and she shows (glow on her slot or her roster card)
    full(); game.partyHp.san = effectiveMaxHp(ALL_PARTY.find(m => m.id === 'san')); game.partyHp.senedra = 50; game.combatTurn = party().findIndex(m => m.id === 'eliz'); renderCombat(); await w(60);
    let tgt = null; const oc = window.ctCombatCue; window.ctCombatCue = function (c) { if (c && c.actorId === 'eliz') tgt = c.healTargetId; return oc.apply(this, arguments); };
    castSpell(si('eliz', 'Heal')); window.ctCombatCue = oc;
    const onStage = !!document.querySelector('#casCrew .cas-slot[data-id="' + tgt + '"] .cas-fx.heal'), onCard = !!document.querySelector('#combatParty .cas-healed');
    o.heal = tgt === 'senedra' && (onStage || onCard); o.healWhere = onStage ? 'stage' : onCard ? 'card' : 'none';
    await w(520);
    // KO: everyone but Soel is down; the fight and stage carry on with Soel, who cannot fall
    full(); ALL_PARTY.forEach(m => { if (m.id !== 'soel') game.partyHp[m.id] = 0; }); renderCombat(); await w(100);
    const ids = [...document.querySelectorAll('#casCrew .cas-slot')].map(s => s.getAttribute('data-id')); o.soelAlone = ids.join() === 'soel' && game.inCombat && !!document.getElementById('ctArchStage');
    for (let i = 0; i < 6 && game.inCombat && !game.combatResolved; i++) { const p2 = party(); game.combatTurn = Math.max(0, p2.findIndex(m => m.id === 'soel')); combatAction('ATTACK'); await w(20); }
    o.soelStays = game.partyHp.soel >= 1;
    // a member comes back (a revive): the stage shows them again
    game.partyHp.san = 200; renderCombat(); await w(60); o.revived = !!document.querySelector('#casCrew .cas-slot[data-id="san"]');
    return o;
  });
  check('an unpainted actor (Senedra) is a portrait token; a heal on a member who was not on the stage shows (' + misc.healWhere + '); with everyone but Soel down the stage and fight carry on and Soel is never below 1; a revived member returns to the stage', misc.token && misc.heal && misc.soelAlone && misc.soelStays && misc.revived, JSON.stringify(misc));
  await M.page.evaluate(() => { window.ctSetMotion('reduce'); ALL_PARTY.forEach(m => { game.partyHp[m.id] = effectiveMaxHp(m); game.partyMp[m.id] = effectiveMaxMp(m); }); });
  const rm = await M.page.evaluate(async () => {
    const w = ms => new Promise(r => setTimeout(r, ms)); const o = {};
    if (!game.inCombat) { window.__ctTitanGo(); await w(1000); }
    const party = () => getCrimsonCombatParty().filter(m => partyHpOf(m) > 0);
    game.combatTurn = party().findIndex(m => m.id === 'soel'); combatAction('SKILL');
    const im = document.querySelector('#casCrew .cas-slot[data-id="soel"] img.sprite'); o.pose = !!im && im.getAttribute('src').indexOf('soel-pounce') !== -1; o.still = !!im && getComputedStyle(im).animationName === 'none';
    o.surgeStatic = getComputedStyle(document.getElementById('casSurge')).animationName === 'none';
    window.ctSetMotion('auto'); return o;
  });
  check('reduced motion keeps the pose and drops the hop; the tide tint never animates', rm.pose && rm.still && rm.surgeStatic, JSON.stringify(rm));
  await M.ctx.close();

  // ================= 8. missing art =================
  const B1 = await mk({}, '**/tide_titan/tide-titan.webp'); allErrs.push(B1.errs);
  await B1.page.evaluate(SETUP); await B1.page.evaluate(() => { window.__ctTitanGo(); }); await B1.page.waitForTimeout(1200);
  const m1 = await B1.page.evaluate(() => ({ stage: !!document.getElementById('ctArchStage'), art: getComputedStyle(document.getElementById('enemyArt')).display !== 'none', fighting: game.inCombat === true, buttons: document.querySelectorAll('#combatActions button').length >= 5 }));
  check('if the Titan image is missing, the original enemy panel and controls stay and the fight runs', !m1.stage && m1.art && m1.fighting && m1.buttons, JSON.stringify(m1));
  const B2 = await mk({}, '**/tide_titan/fair-tide-titan-background.webp'); allErrs.push(B2.errs);
  await B2.page.evaluate(SETUP); await B2.page.evaluate(() => { window.__ctTitanGo(); }); await B2.page.waitForTimeout(1200);
  const m2 = await B2.page.evaluate(() => ({ stage: !!document.getElementById('ctArchStage'), fighting: game.inCombat === true }));
  check('if the arena background is missing, no stage and the fight runs', !m2.stage && m2.fighting, JSON.stringify(m2));
  const B3 = await mk({}, '**/archive_depths/joel-idle.webp'); allErrs.push(B3.errs);
  await B3.page.evaluate(SETUP); await B3.page.evaluate(() => { window.__ctTitanGo(); }); await B3.page.waitForTimeout(1200);
  await B3.page.evaluate(() => { const p = getCrimsonCombatParty().filter(m => partyHpOf(m) > 0); game.combatTurn = p.findIndex(m => m.id === 'joel'); renderCombat(); }); await B3.page.waitForTimeout(200);
  const m3 = await B3.page.evaluate(() => { const s = document.querySelector('#casCrew .cas-slot[data-id="joel"]'); return { stage: !!document.getElementById('ctArchStage'), joelToken: !!s && s.getAttribute('data-kind') === 'token' }; });
  check('if one crew sprite is missing, that member is a portrait token and the stage stays', m3.stage && m3.joelToken, JSON.stringify(m3));
  await B1.ctx.close(); await B2.ctx.close(); await B3.ctx.close();

  // ================= 9. offline =================
  const O = await mk(); allErrs.push(O.errs); await O.ctx.setOffline(true);
  await O.page.evaluate(SETUP); await O.page.evaluate(() => { window.__ctTitanGo(); }); await O.page.waitForTimeout(1200);
  const off1 = await O.page.evaluate(() => ({ stage: !!document.getElementById('ctArchStage'), art: getComputedStyle(document.getElementById('enemyArt')).display !== 'none', fighting: game.inCombat === true }));
  check('offline before the art was ever seen: the original screen, the fight runs, no errors', !off1.stage && off1.art && off1.fighting && O.errs.length === 0, JSON.stringify(off1) + ' ' + O.errs.join('|'));
  await O.ctx.close();
  const Pk = await mk(); allErrs.push(Pk.errs);
  const pk = await Pk.page.evaluate(async () => {
    const p = await (await fetch('offline-pack.json')).json(); const all = new Set(); p.groups.forEach(g => g.files.forEach(f => all.add(f[0])));
    const enc = window.ctArchiveStage.encounters['tide_titan:tide_titan'], crew = window.ctArchiveStage.crew;
    const need = [enc.dir + enc.bg].concat(Object.keys(enc.bosses).map(k => enc.dir + enc.bosses[k]));
    Object.keys(crew).forEach(id => Object.keys(crew[id]).forEach(k => { if (typeof crew[id][k] === 'string') need.push('assets/battle/archive_depths/' + crew[id][k]); }));
    return { need: need.length, missing: need.filter(f => !all.has(f)) };
  });
  check('every image the Titan stage uses is in the Offline & Sync pack (the essentials group)', pk.need === 14 && pk.missing.length === 0, JSON.stringify(pk));
  await Pk.ctx.close();
  const F = await mk({ serviceWorkers: 'allow' }); allErrs.push(F.errs);
  await F.page.reload({ waitUntil: 'load' }); await F.page.waitForTimeout(3500);
  const ctl = await F.page.evaluate(() => !!navigator.serviceWorker.controller);
  const sv = await F.page.evaluate(() => window.ctOfflineSave('essentials'));
  await F.ctx.setOffline(true);
  await F.page.reload({ waitUntil: 'load' }); await F.page.waitForFunction(() => !!window.__CT_BUILD__, null, { timeout: 30000 }).catch(() => {}); await F.page.waitForTimeout(2500);
  await F.page.evaluate(SETUP); await F.page.evaluate(() => { window.__ctTitanGo(); }); await F.page.waitForTimeout(1500);
  const off2 = await F.page.evaluate(() => ({ stage: !!document.getElementById('ctArchStage'), boss: !!document.querySelector('#casBoss img') && document.querySelector('#casBoss img').naturalWidth > 100, fighting: game.inCombat === true }));
  await shot(F.page, 'T4-offline-after-pack');
  check('after an Offline & Sync download, with no connection and across a reload, the Titan stage shows (worker in control: ' + ctl + ', saved ' + (sv && sv.done) + ')', ctl && sv && sv.failed === 0 && off2.stage && off2.boss && off2.fighting && F.errs.length === 0, JSON.stringify(off2) + ' ' + F.errs.join('|'));
  await F.ctx.close();

  // ================= 10. the Archivist fixture's own checks still stand; no errors anywhere =================
  const flat = [].concat.apply([], allErrs);
  check('no page errors or console errors across the fixture', flat.length === 0, flat.slice(0, 4).join(' | '));

  await browser.close();
  console.log(results.join('\n'));
  console.log('\n' + (results.length - failed) + '/' + results.length + ' checks passed');
  process.exit(failed ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
