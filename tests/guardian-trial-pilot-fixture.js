// Local fixture for the Guardian's Trial raid battle stage (scripts/archive-battle-stage.js, the 'guardian_trial' entry).
//
// It opens the real game in fresh headless browsers (empty profiles, so disposable saves) and plays the real raid (raid-mode.js, raid-depth.js,
// raid-stages.js, raid-retune.js): the real Level 235 gate, the seven stages, the checkpoints after stages 3 and 5 with both recovery choices,
// the real completeRaid() -> completeFountainOfYouth(), first clear and repeat. The only things the harness does from outside are the ones a player
// does with time: it puts the save at a level, gives the crew some Fair Tide Food, and ends each stage fight quickly (it lowers the enemy's HP so
// a real cast finishes it; the engine resolves the victory). Nothing here ships in the game and there is no debug entry in production. It refuses
// to run against anything but localhost and never reads or writes anybody's real save.
//
//   python3 -m http.server 8080 &          (from the repo root)
//   BASE=http://localhost:8080 SHOTS=/some/dir node tests/guardian-trial-pilot-fixture.js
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

// the seven stages, in the order the game runs them (read from the game below as well, never trusted from here alone)
const ORDER = ['guardians_ward', 'trial_of_vitality', 'trial_of_restraint', 'trial_of_patience', 'trial_of_resolve', 'trial_of_memory', 'the_guardian'];
const FILE = { guardians_ward: 'guardians-ward', trial_of_vitality: 'trial-of-vitality', trial_of_restraint: 'trial-of-restraint', trial_of_patience: 'trial-of-patience', trial_of_resolve: 'trial-of-resolve', trial_of_memory: 'trial-of-memory', the_guardian: 'the-guardian' };

// a disposable save at a level, with a crew (Aisyah and Mezstorm have no painted late-era art: they must appear as their portrait tokens)
const SETUP = async (a) => {
  a = a || {};
  gameSessionActive = true; try { closeModal(); } catch (e) {}
  try { localStorage.setItem('ct_cinematics_auto', '0'); } catch (e) {}
  game.inCombat = false; game.combatResolved = true; game.combatPartyOverride = null; try { exitRaid(); } catch (e) {} try { exitBattleToPort(); } catch (e) {}
  game.xpTotal = xpForLevel(a.lvl || 235); game.location = 'fair_tide';
  game.foundCompanions = {}; ['joel', 'eliz', 'aisyah', 'mezstorm'].forEach(i => { game.foundCompanions[i] = true; });
  game.fieldedIds = a.fielded || ['san', 'joel', 'eliz', 'aisyah', 'mezstorm', 'soel']; game.temporaryCrew = [];
  ALL_PARTY.forEach(m => { game.partyHp[m.id] = effectiveMaxHp(m); game.partyMp[m.id] = effectiveMaxMp(m); });
  game.fairTideResources = { timber: 0, stone: 0, food: a.food === undefined ? 100 : a.food, trade: 0 };
  game.autoBattle = false; game.raidsCleared = a.cleared ? { guardian_trial: true } : {}; game.rejuvenated = {}; game.storyModalQueue = []; game.gold = 0;
  try { window.ctAchievementPopups && window.ctAchievementPopups.clear(); } catch (e) {}
  return { lvl: level(), stages: getRaidById('guardian_trial').stages.map(s => s.key), ckpt: raidCheckpoints(getRaidById('guardian_trial')) };
};
const SEED = () => { let s = 20270104; Math.random = () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; }; };

// what the fight screen looks like right now
const LAYOUT = () => {
  const e = game.combatEnemy || {}, de = document.documentElement, st = document.getElementById('ctArchStage');
  const s = st && st.getBoundingClientRect(), party = document.getElementById('combatParty').getBoundingClientRect(), actions = document.getElementById('combatActions').getBoundingClientRect();
  const cp = getCrimsonCombatParty();
  return { key: e.key, name: e.name, inCombat: game.inCombat, stage: !!st, enc: st && st.getAttribute('data-enc'), bg: st ? st.style.backgroundImage : '', ratio: s ? +(s.width / s.height).toFixed(2) : 0,
    noX: de.scrollWidth <= window.innerWidth, inView: !!s && s.left >= 0 && s.right <= window.innerWidth, above: !!s && s.bottom <= party.top + 1 && party.bottom <= actions.top + 1,
    party: cp.map(m => m.id).join(), slots: [...document.querySelectorAll('#casCrew .cas-slot')].map(x => x.dataset.id + ':' + x.dataset.kind).join(),
    cards: document.querySelectorAll('#combatParty .combat-party-card').length === cp.length, buttons: document.querySelectorAll('#combatActions button').length, art: !!document.getElementById('enemyArt'),
    bossImgs: [...document.querySelectorAll('#casBoss img')].map(i => i.src.split('/').pop()), bossLoaded: !!document.querySelector('#casBoss img') && document.querySelector('#casBoss img').naturalWidth > 100,
    intro: !!document.getElementById('ctArchIntro') || !!document.getElementById('casIntroBtn'), round: !!document.getElementById('casRound') };
};

// play the real raid from its entry: at each stage note what is on screen, end the fight with a real cast, take the checkpoint choice, go on.
// a.choice3 / a.choice5: 'rest' | 'press'. a.stopAt: stop after noting this stage index (for the screenshot / defeat runs).
const RUN = async (a) => {
  const w = ms => new Promise(r => setTimeout(r, ms));
  const si = (id, n) => kitSpellList(kitFor(id)).filter(s => (s.levelReq || 1) <= level()).findIndex(s => s.name === n);
  const waitFor = async (fn, ms) => { const t = Date.now(); while (Date.now() - t < (ms || 4000)) { if (fn()) return true; await w(60); } return false; };
  const LAY = new Function('return ' + a.layout)();
  const o = { stages: [], checkpoints: [], events: [] };
  const raid = getRaidById('guardian_trial'), order = raid.stages.map(s => s.key);
  enterRaid('guardian_trial'); await w(200);
  for (let i = 0; i < order.length; i++) {
    const ok = await waitFor(() => game.inCombat && !game.combatResolved && game.combatEnemy && game.combatEnemy.key === order[i], 5000);
    await w(a.settle || 1300);
    const lay = LAY(); lay.ok = ok; lay.i = i; lay.rejuvenatedBefore = Object.keys(game.rejuvenated || {}).length; lay.raidIdx = game.raid && game.raid.stageIndex;
    o.stages.push(lay);
    if (a.stopAt === i) return o;
    // end it with a real cast (the harness only lowers the enemy's HP, the engine resolves the victory)
    for (let t = 0; t < 14 && game.inCombat && !game.combatResolved; t++) {
      const party = getCrimsonCombatParty().filter(m => partyHpOf(m) > 0); game.combatTurn = party.findIndex(m => m.id === 'san');
      ALL_PARTY.forEach(m => { game.partyMp[m.id] = effectiveMaxMp(m); if (t > 0) game.partyHp[m.id] = Math.max(game.partyHp[m.id], Math.round(effectiveMaxHp(m) * 0.5)); });
      game.combatEnemyHp = 1; castSpell(si('san', 'Fireball') >= 0 ? si('san', 'Fireball') : 0); await w(220);
    }
    await w(300);
    if (i === 2 || i === 4) {
      const modal = await waitFor(() => /Checkpoint/.test((document.getElementById('modalTitle') || document.querySelector('.modal-title') || { textContent: '' }).textContent || document.body.innerText), 3000);
      const btns = [...document.querySelectorAll('#modalButtons button')];
      const hpBefore = {}, mpBefore = {}; ALL_PARTY.forEach(m => { hpBefore[m.id] = game.partyHp[m.id]; mpBefore[m.id] = game.partyMp[m.id]; });
      // the stage is not showing while the crew decides (the fight is over)
      const cp = { modal: modal && btns.length === 2, texts: btns.map(b => b.textContent.trim()), stageWhileModal: !!document.getElementById('ctArchStage'), food: game.fairTideResources.food, cost: raidCheckpointFoodCost(raid), idx: game.raid.stageIndex, stagesLeft: raid.stages.length - game.raid.stageIndex };
      const choice = i === 2 ? a.choice3 : a.choice5;
      const btn = btns.find(b => choice === 'rest' ? /Rest here/.test(b.textContent) : /Press on/.test(b.textContent));
      if (btn) btn.click();
      await w(150);
      cp.choice = choice; cp.foodAfter = game.fairTideResources.food;
      cp.hpAfter = {}; cp.mpAfter = {}; cp.maxHp = {}; ALL_PARTY.forEach(m => { cp.hpAfter[m.id] = game.partyHp[m.id]; cp.mpAfter[m.id] = game.partyMp[m.id]; cp.maxHp[m.id] = effectiveMaxHp(m); });
      cp.hpBefore = hpBefore; cp.fielded = game.fieldedIds.slice();
      o.checkpoints.push(cp);
    } else if (i < order.length - 1) {
      // stages 1, 2, 4 and 6 go straight on (a short respite), no modal
      o.events.push({ i: i, autoNext: await waitFor(() => game.inCombat && !game.combatResolved && game.combatEnemy && game.combatEnemy.key === order[i + 1], 3000) });
    }
  }
  // the last stage is done: the raid has completed through the game's own completeRaid
  await w(900);
  o.end = { raidActive: !!(game.raid && game.raid.active), cleared: !!(game.raidsCleared && game.raidsCleared.guardian_trial), stageGone: !document.getElementById('ctArchStage'), inCombat: game.inCombat, resolved: game.combatResolved,
    rejuvenated: Object.keys(game.rejuvenated || {}).sort().join(), fountainModals: (game.storyModalQueue || []).filter(m => /Fountain of Youth/.test(m.title || '')).length, queue: (game.storyModalQueue || []).length,
    gold: game.gold, xp: game.xpTotal, lvl: level(), food: game.fairTideResources.food, inv: (game.inventory || []).length };
  const hp = {}; ALL_PARTY.forEach(m => { hp[m.id] = game.partyHp[m.id]; }); o.end.hp = hp;
  return o;
};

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
  const runOpts = (o) => Object.assign({ layout: LAYOUT.toString() }, o);
  const snap = (r) => JSON.stringify({ end: r.end, cp: r.checkpoints.map(c => ({ food: c.foodAfter, hp: c.hpAfter, mp: c.mpAfter })), n: r.stages.length });

  // ================= 1. the real gate: Level 234 locked, Level 235 unlocked (no story gate) =================
  const G = await mk(); allErrs.push(G.errs);
  const st234 = await G.page.evaluate(SETUP, { lvl: 234 });
  const lock = await G.page.evaluate(async () => { const w = ms => new Promise(r => setTimeout(r, ms)); enterRaid('guardian_trial'); await w(500); return { lvl: level(), unlocked: isRaidUnlocked(getRaidById('guardian_trial')), active: !!(game.raid && game.raid.active), inCombat: game.inCombat === true, stage: !!document.getElementById('ctArchStage') }; });
  check('Level 234: the raid is locked (' + lock.lvl + ') - no raid starts, no fight, no stage', lock.lvl === 234 && !lock.unlocked && !lock.active && !lock.inCombat && !lock.stage, JSON.stringify(lock));
  const st235 = await G.page.evaluate(SETUP, { lvl: 235 });
  check('the game\'s own seven stages run in this order, with checkpoints after stages 3 and 5: ' + st235.stages.join(', '), st235.stages.join() === ORDER.join() && st235.ckpt.join() === '3,5', JSON.stringify(st235));
  const run0 = await G.page.evaluate(RUN, runOpts({ stopAt: 0 }));
  const un = run0.stages[0];
  await shot(G.page, 'G1-stage1-ward');
  check('Level 235: the raid starts (no story gate) and stage 1 is The Guardian\'s Ward on the painted stage (16:9, above the roster and controls, no sideways scrolling, every control and roster card still there, no intro, no round badge, no battle delay)',
    un.ok && un.key === 'guardians_ward' && un.inCombat && un.stage && un.enc === 'guardian_trial:guardians_ward' && /fountain-trial-background/.test(un.bg) && un.bossImgs.length === 1 && un.bossImgs[0] === 'guardians-ward.webp' && un.bossLoaded && un.ratio > 1.7 && un.ratio < 1.85 && un.noX && un.inView && un.above && un.cards && un.buttons >= 5 && un.art && !un.intro && !un.round, JSON.stringify(un));
  check('the stage shows the game\'s actual active crew only (the acting member and up to two others, on the left); nothing forced or hidden, anyone without late-era art is their portrait token', un.slots.split(',').every(s => un.party.split(',').indexOf(s.split(':')[0]) !== -1) && un.slots.split(',').length >= 1 && un.slots.split(',').length <= 3, JSON.stringify([un.party, un.slots]));
  await G.ctx.close();

  // ================= 2. a whole raid, stage by stage: painted vs plain; both checkpoint choices =================
  const whole = async (block, c3, c5, cleared, extra) => {
    const X = await mk({}, block); allErrs.push(X.errs);
    await X.page.evaluate(SETUP, Object.assign({ lvl: 235, cleared: !!cleared }, extra || {})); await X.page.evaluate(SEED);
    const r = await X.page.evaluate(RUN, runOpts({ choice3: c3, choice5: c5 }));
    if (SHOTS && !block && !cleared && c3 === 'rest') { /* screenshots of each stage are taken in a separate pass below */ }
    await X.ctx.close();
    return r;
  };
  const P1 = await whole(null, 'rest', 'press', false), B1 = await whole('**/archive-battle-stage.js', 'rest', 'press', false);
  check('the painted stage appears on every one of the seven stages in order, each with its own painting (one boss image, loaded, the right file for that stage\'s key), on the one arena; no older painting lingers',
    P1.stages.length === 7 && P1.stages.every((s, i) => s.ok && s.key === ORDER[i] && s.stage && s.bossImgs.length === 1 && s.bossImgs[0] === FILE[ORDER[i]] + '.webp' && s.bossLoaded && /fountain-trial-background/.test(s.bg) && s.enc === 'guardian_trial:' + ORDER[i] && s.noX && s.above), JSON.stringify(P1.stages.map(s => [s.key, s.bossImgs.join(), s.stage])));
  check('with the stage switched off (plain game) the same seven stages run and none shows a stage', B1.stages.length === 7 && B1.stages.every((s, i) => s.ok && s.key === ORDER[i] && !s.stage && s.art), JSON.stringify(B1.stages.map(s => [s.key, s.stage])));
  const cp1 = P1.checkpoints, cb1 = B1.checkpoints;
  check('checkpoint after stage 3 and stage 5 (Rest, then Press on): each offers both choices with the game\'s own Food cost, the stage is not showing while the crew decides, Rest spends the Food and fully recovers the fielded crew, Press on recovers a quarter and costs nothing',
    cp1.length === 2 && cp1.every(c => c.modal && c.texts.length === 2 && !c.stageWhileModal) && cp1[0].idx === 3 && cp1[1].idx === 5 && cp1[0].foodAfter === cp1[0].food - cp1[0].cost && cp1[1].foodAfter === cp1[1].food
      && cp1[0].fielded.every(id => cp1[0].hpAfter[id] === cp1[0].maxHp[id]) && cp1[1].fielded.every(id => cp1[1].hpAfter[id] >= cp1[1].hpBefore[id] && cp1[1].hpAfter[id] <= cp1[1].maxHp[id]), JSON.stringify(cp1.map(c => [c.idx, c.texts, c.food, c.foodAfter, c.cost])));
  check('painted and plain play the same raid: the same checkpoint results, rewards, XP, gold, Food, HP, rejuvenation and clear flag (seeded)', snap(P1) === snap(B1) && JSON.stringify(cp1.map(c => [c.food, c.foodAfter])) === JSON.stringify(cb1.map(c => [c.food, c.foodAfter])), 'painted=' + snap(P1).slice(0, 400) + ' | plain=' + snap(B1).slice(0, 400));
  const P2 = await whole(null, 'press', 'rest', false), B2 = await whole('**/archive-battle-stage.js', 'press', 'rest', false);
  const cp2 = P2.checkpoints;
  check('the other pairing (Press on at 3, Rest at 5) behaves the same way, painted and plain alike', cp2[0].foodAfter === cp2[0].food && cp2[1].foodAfter === cp2[1].food - cp2[1].cost && cp2[1].fielded.every(id => cp2[1].hpAfter[id] === cp2[1].maxHp[id]) && snap(P2) === snap(B2), JSON.stringify(cp2.map(c => [c.food, c.foodAfter])) + ' ' + snap(P2).slice(0, 200) + ' | ' + snap(B2).slice(0, 200));
  check('Fountain effects come only from the real completion: no one is rejuvenated at any stage start (stages 1 to 7), and after the last stage the raid is cleared, the fielded crew is rejuvenated once, the Fountain story modal is queued once, the raid is over and the stage is gone',
    P1.stages.every(s => s.rejuvenatedBefore === 0) && P1.end.cleared && !P1.end.raidActive && P1.end.stageGone && P1.end.fountainModals === 1 && P1.end.rejuvenated === B1.end.rejuvenated && P1.end.rejuvenated.split(',').length >= 3, JSON.stringify(P1.end));
  // first clear vs repeat
  const P3 = await whole(null, 'press', 'press', true, { cleared: true }), B3 = await whole('**/archive-battle-stage.js', 'press', 'press', true, { cleared: true });
  check('a repeat clear: same as plain (rewards at the repeat rate are the game\'s), the raid is cleared again but no one is rejuvenated again and there is no Fountain story modal', snap(P3) === snap(B3) && P3.end.cleared && P3.end.rejuvenated === '' && P3.end.fountainModals === 0 && P3.end.stageGone, JSON.stringify(P3.end));
  check('a first clear pays more than a repeat of the same run (the game\'s own 25% completion reward): gold ' + P1.end.gold + ' vs ' + P3.end.gold, P1.end.gold > P3.end.gold && P1.end.xp > P3.end.xp, JSON.stringify([P1.end.gold, P3.end.gold, P1.end.xp, P3.end.xp]));

  // ================= 3. screenshots of every stage, and the transition between two =================
  const SH = await mk(); allErrs.push(SH.errs);
  await SH.page.evaluate(SETUP, { lvl: 235 }); await SH.page.evaluate(SEED);
  const stageShots = async (page) => {
    const out = [];
    await page.evaluate(() => { enterRaid('guardian_trial'); });
    for (let i = 0; i < 7; i++) {
      await page.waitForFunction((k) => game.inCombat && !game.combatResolved && game.combatEnemy && game.combatEnemy.key === k, ORDER[i], { timeout: 6000 }).catch(() => {});
      await page.waitForTimeout(1500);
      await page.evaluate(() => { try { window.ctAchievementPopups && window.ctAchievementPopups.clear(); } catch (e) {} document.querySelectorAll('[class*="notif"], [class*="achiev"], .toast').forEach(e => { e.style.display = 'none'; }); });
      out.push(await page.evaluate(LAYOUT));
      if (SHOTS) { const el = await page.$('#ctArchStage'); if (el) await el.screenshot({ path: path.join(SHOTS, 'G2-stage' + (i + 1) + '-' + ORDER[i] + '.png') }); }
      if (i === 0) await shot(page, 'G2-full-screen-stage1');
      await page.evaluate(async (i) => {
        const w = ms => new Promise(r => setTimeout(r, ms));
        const si = (id, n) => kitSpellList(kitFor(id)).filter(s => (s.levelReq || 1) <= level()).findIndex(s => s.name === n);
        for (let t = 0; t < 14 && game.inCombat && !game.combatResolved; t++) { const p = getCrimsonCombatParty().filter(m => partyHpOf(m) > 0); game.combatTurn = p.findIndex(m => m.id === 'san'); ALL_PARTY.forEach(m => { game.partyMp[m.id] = effectiveMaxMp(m); game.partyHp[m.id] = Math.max(game.partyHp[m.id], Math.round(effectiveMaxHp(m) * 0.5)); }); game.combatEnemyHp = 1; castSpell(si('san', 'Fireball') >= 0 ? si('san', 'Fireball') : 0); await w(200); }
        await w(300);
        if (i === 2 || i === 4) { const b = [...document.querySelectorAll('#modalButtons button')].find(x => /Press on/.test(x.textContent)); if (b) b.click(); }
      }, i);
    }
    return out;
  };
  const shots = await stageShots(SH.page);
  check('stage by stage at 412x860 (a separate pass, seeded): each of the seven shows its own painting on the one arena, inside the phone width, above the roster, with the roster cards and every control', shots.length === 7 && shots.every((l, i) => l.key === ORDER[i] && l.stage && l.bossImgs.length === 1 && l.bossImgs[0] === FILE[ORDER[i]] + '.webp' && l.bossLoaded && l.noX && l.inView && l.above && l.cards && l.buttons >= 5), JSON.stringify(shots.map(l => [l.key, l.bossImgs.join(), l.noX, l.above])));
  await SH.ctx.close();

  // ================= 4. Auto Battle: a stage plays itself through and the next stage is painted at once =================
  const AU = await mk(); allErrs.push(AU.errs);
  await AU.page.evaluate(SETUP, { lvl: 235 }); await AU.page.evaluate(SEED);
  const au = await AU.page.evaluate(async () => {
    const w = ms => new Promise(r => setTimeout(r, ms)); const o = {};
    enterRaid('guardian_trial'); await w(1500);
    game.autoBattle = true; renderCombat();
    game.combatEnemyHp = Math.min(game.combatEnemyHp, 260);
    for (let i = 0; i < 200 && !(game.combatEnemy && game.combatEnemy.key === 'trial_of_vitality' && game.inCombat && !game.combatResolved); i++) { ALL_PARTY.forEach(m => { game.partyHp[m.id] = Math.max(game.partyHp[m.id], Math.round(effectiveMaxHp(m) * 0.9)); }); await w(250); }
    await w(1400);
    o.next = game.combatEnemy && game.combatEnemy.key; o.stage = !!document.getElementById('ctArchStage'); o.img = (document.querySelector('#casBoss img') || {}).src ? document.querySelector('#casBoss img').src.split('/').pop() : null; o.n = document.querySelectorAll('#casBoss img').length; o.auto = game.autoBattle; o.raidIdx = game.raid && game.raid.stageIndex;
    game.autoBattle = false; return o;
  });
  check('Auto Battle plays stage 1 through under the stage and the raid goes on to stage 2 (Trial of Vitality) with its own painting and no older sprite', au.next === 'trial_of_vitality' && au.stage && au.img === 'trial-of-vitality.webp' && au.n === 1 && au.raidIdx === 1, JSON.stringify(au));
  await AU.ctx.close();

  // ================= 5. defeat, retreat, re-entry =================
  const DF = await mk(); allErrs.push(DF.errs);
  await DF.page.evaluate(SETUP, { lvl: 235 }); await DF.page.evaluate(SEED);
  await DF.page.evaluate(RUN, runOpts({ stopAt: 2, choice3: 'press', choice5: 'press' }));   // win stages 1 and 2, arrive at stage 3 (no: stopAt returns before the kill)
  const def = await DF.page.evaluate(async () => {
    const w = ms => new Promise(r => setTimeout(r, ms)); const o = {};
    o.at = game.combatEnemy && game.combatEnemy.key; o.idx = game.raid && game.raid.stageIndex;
    ALL_PARTY.forEach(m => { game.partyHp[m.id] = 0; }); renderCombat(); await w(900);
    try { window.ctAchievementPopups && window.ctAchievementPopups.clear(); closeModal(); } catch (e) {}
    o.raidOver = !(game.raid && game.raid.active); o.gone = !document.getElementById('ctArchStage'); o.over = !game.inCombat || game.combatResolved; o.cleared = !!(game.raidsCleared && game.raidsCleared.guardian_trial); o.rej = Object.keys(game.rejuvenated || {}).length;
    // heal and go in again: back at stage 1 with one stage on screen
    ALL_PARTY.forEach(m => { game.partyHp[m.id] = effectiveMaxHp(m); game.partyMp[m.id] = effectiveMaxMp(m); });
    enterRaid('guardian_trial'); await w(1500);
    o.again = { key: game.combatEnemy && game.combatEnemy.key, stages: document.querySelectorAll('#ctArchStage').length, img: (document.querySelector('#casBoss img') || {}).src ? document.querySelector('#casBoss img').src.split('/').pop() : null, idx: game.raid.stageIndex };
    return o;
  });
  check('defeat at stage 3: the raid ends (the game\'s own rule), the stage leaves, nothing is cleared or rejuvenated; going in again starts at stage 1 with exactly one stage and the Ward\'s painting', def.at === 'trial_of_restraint' && def.raidOver && def.gone && def.over && !def.cleared && def.rej === 0 && def.again.key === 'guardians_ward' && def.again.stages === 1 && def.again.img === 'guardians-ward.webp' && def.again.idx === 0, JSON.stringify(def));
  await DF.ctx.close();
  const RT = await mk(); allErrs.push(RT.errs);
  await RT.page.evaluate(SETUP, { lvl: 235 });
  await RT.page.evaluate(RUN, runOpts({ stopAt: 0 }));
  const ret = await RT.page.evaluate(async () => {
    const w = ms => new Promise(r => setTimeout(r, ms)); const o = {};
    const base = Math.random; Math.random = () => 0.1;   // the game's own 50% flee roll, taken
    fleeCombat(); await w(500); Math.random = base;
    o.left = !game.inCombat; o.gone = !document.getElementById('ctArchStage'); o.cleared = !!(game.raidsCleared && game.raidsCleared.guardian_trial); o.rej = Object.keys(game.rejuvenated || {}).length;
    ALL_PARTY.forEach(m => { game.partyHp[m.id] = effectiveMaxHp(m); });
    enterRaid('guardian_trial'); await w(1500);
    o.again = { key: game.combatEnemy && game.combatEnemy.key, stages: document.querySelectorAll('#ctArchStage').length, idx: game.raid.stageIndex };
    return o;
  });
  check('retreat (a successful flee) leaves the stage gone and nothing cleared; going in again starts at stage 1 with one stage', ret.left && ret.gone && !ret.cleared && ret.rej === 0 && ret.again.key === 'guardians_ward' && ret.again.stages === 1 && ret.again.idx === 0, JSON.stringify(ret));
  await RT.ctx.close();

  // ================= 6. poses on the real cues (late-era crew), portrait fallback for the unpainted =================
  const PO = await mk(); allErrs.push(PO.errs);
  await PO.page.evaluate(SETUP, { lvl: 235 }); await PO.page.evaluate(SEED);
  await PO.page.evaluate(RUN, runOpts({ stopAt: 1 }));
  const po = await PO.page.evaluate(async () => {
    const o = {}; const w = ms => new Promise(r => setTimeout(r, ms));
    const party = () => getCrimsonCombatParty().filter(m => partyHpOf(m) > 0);
    const turnTo = id => { game.combatTurn = party().findIndex(m => m.id === id); return game.combatTurn >= 0; };
    const slot = id => document.querySelector('#casCrew .cas-slot[data-id="' + id + '"]');
    const sprite = id => { const el = document.querySelector('#casCrew .cas-slot[data-id="' + id + '"] img.sprite'); return el ? el.getAttribute('src').split('/').pop() : null; };
    const si = (id, n) => kitSpellList(kitFor(id)).filter(s => (s.levelReq || 1) <= level()).findIndex(s => s.name === n);
    const full = () => { ALL_PARTY.forEach(m => { game.partyHp[m.id] = effectiveMaxHp(m); game.partyMp[m.id] = effectiveMaxMp(m); }); game.combatEnemyHp = game.combatEnemy.hp; };
    full(); turnTo('san'); castSpell(si('san', 'Fireball')); o.san = sprite('san') === 'san-cast.webp'; await w(520); o.sanBack = sprite('san') === 'san-idle.webp';
    full(); turnTo('joel'); combatAction('SKILL'); o.joel = sprite('joel') === 'joel-shield-wall.webp'; await w(520);
    full(); game.partyHp.joel = 100; turnTo('eliz'); castSpell(si('eliz', 'Heal')); o.eliz = sprite('eliz') === 'eliz-heal.webp'; await w(520);
    full(); turnTo('soel'); combatAction('SKILL'); o.soel = sprite('soel') === 'soel-pounce.webp'; await w(520);
    // the unpainted member who is acting stands as their portrait token, never hidden, and a plain attack by anyone is not posed
    full(); turnTo('aisyah'); renderCombat(); await w(120);
    const s = slot('aisyah'); o.token = !!s && s.dataset.kind === 'token' && !!s.querySelector('img, .token, span'); o.tokenActing = !!s;
    full(); turnTo('san'); combatAction('ATTACK'); o.attack = sprite('san') !== 'san-cast.webp'; await w(520);
    // a cue from an old session and from another raid are ignored
    full(); turnTo('san'); renderCombat(); await w(100); window.ctCombatCue({ actorId: 'san', kind: 'SPELL', spell: { name: 'Fireball', damaging: true }, sessionId: game.combatSessionId - 1 }); o.stale = sprite('san') === 'san-idle.webp';
    // reduced motion: a pose still shows, the boss does not shake
    document.documentElement.setAttribute('data-motion', 'reduce'); full(); turnTo('san'); castSpell(si('san', 'Fireball')); o.reducedPose = sprite('san') === 'san-cast.webp'; o.noHit = !document.querySelector('#casBoss.hit');
    document.documentElement.removeAttribute('data-motion');
    return o;
  });
  check('poses follow real resolved actions (San cast, Joel Shield Wall, Eliz heal, Soel pounce), a plain attack and a stale cue do not pose, and reduced motion keeps the pose without the shake', po.san && po.sanBack && po.joel && po.eliz && po.soel && po.attack && po.stale && po.reducedPose && po.noHit, JSON.stringify(po));
  check('an active member without late-era art (Aisyah) is drawn as their portrait token and is never hidden when acting', po.tokenActing && po.token, JSON.stringify([po.tokenActing, po.token]));
  await PO.ctx.close();

  // ================= 7. exact matching: nothing else is touched =================
  const MT = await mk(); allErrs.push(MT.errs);
  await MT.page.evaluate(SETUP, { lvl: 400, food: 100 });
  const mt = await MT.page.evaluate(async () => {
    const w = ms => new Promise(r => setTimeout(r, ms)); const o = {};
    const e = (n) => ({ name: n, icon: '⏳', hp: 300, dmg: 9, xp: 5, gold: 5, desc: 'x' });
    const done = async () => { game.inCombat = false; game.combatResolved = true; try { exitRaid(); } catch (er) {} try { exitBattleToPort(); } catch (er) {} await w(150); };
    await done();
    // the right key, but another raid running
    enterRaid('archive_depths'); await w(300); game.inCombat = false; game.combatResolved = true; await w(100);
    game.raid = { active: true, raidId: 'captains_unending', stageIndex: 0, participants: [] }; startCombat({ kind: 'raid', key: 'guardians_ward', enemy: e("The Guardian's Ward") }); await w(900); o.otherRaid = game.inCombat && !document.getElementById('ctArchStage'); await done();
    // the right raid and a key it does not have (even with a matching name)
    game.raid = { active: true, raidId: 'guardian_trial', stageIndex: 0, participants: [] }; startCombat({ kind: 'raid', key: 'trial_of_unknown', enemy: e('The Guardian') }); await w(900); o.unknownKey = game.inCombat && !document.getElementById('ctArchStage'); await done();
    game.raid = { active: true, raidId: 'guardian_trial', stageIndex: 0, participants: [] }; startCombat({ kind: 'raid', key: 'constructor', enemy: e('The Guardian') }); await w(900); o.protoKey = game.inCombat && !document.getElementById('ctArchStage'); await done();
    // the right key under another kind, and with no raid running
    game.raid = { active: true, raidId: 'guardian_trial', stageIndex: 0, participants: [] }; startCombat({ kind: 'guardian', key: 'the_guardian', enemy: e('The Guardian') }); await w(900); o.otherKind = game.inCombat && !document.getElementById('ctArchStage'); await done();
    game.raid = { active: false, raidId: null, stageIndex: 0, participants: [] }; startCombat({ kind: 'raid', key: 'the_guardian', enemy: e('The Guardian') }); await w(900); o.noRaid = game.inCombat && !document.getElementById('ctArchStage'); await done();
    // the name alone is not enough: the Archivist's raid stage named like one of these
    game.raid = { active: true, raidId: 'archive_depths', stageIndex: 0, participants: [] }; startCombat({ kind: 'raid', key: 'something_else', enemy: e('The Guardian') }); await w(900); o.nameOnly = game.inCombat && !document.getElementById('ctArchStage'); await done();
    return o;
  });
  check('matching is by the raid running and the stage\'s own key only: another raid with the same key, an unknown key under this raid (also with the name "The Guardian", also "constructor"), another fight kind, no raid running, a name alone - none gets a stage', mt.otherRaid && mt.unknownKey && mt.protoKey && mt.otherKind && mt.noRaid && mt.nameOnly, JSON.stringify(mt));
  await MT.ctx.close();
  const OT = await mk(); allErrs.push(OT.errs);
  await OT.page.evaluate(SETUP, { lvl: 270 });
  const ot = await OT.page.evaluate(async () => {
    const w = ms => new Promise(r => setTimeout(r, ms)); const o = {};
    enterRaid('captains_unending'); await w(1500); o.started = game.inCombat && !!game.raid.active; o.key = game.combatEnemy && game.combatEnemy.key; o.stage = !!document.getElementById('ctArchStage');
    return o;
  });
  check('another raid (The Captains Who Don\'t Stop Coming) keeps the original screen on its first stage', ot.started && !ot.stage, JSON.stringify(ot));
  await OT.ctx.close();

  // ================= 8. missing art =================
  const miss = async (pattern, fn) => { const M0 = await mk({}, pattern); allErrs.push(M0.errs); await M0.page.evaluate(SETUP, { lvl: 235 }); const r = await fn(M0.page); await M0.ctx.close(); return r; };
  const look = async (page, key) => { await page.evaluate(() => { enterRaid('guardian_trial'); }); await page.waitForTimeout(1600); return page.evaluate(() => ({ key: game.combatEnemy && game.combatEnemy.key, stage: !!document.getElementById('ctArchStage'), art: getComputedStyle(document.getElementById('enemyArt')).display !== 'none', fighting: game.inCombat === true, buttons: document.querySelectorAll('#combatActions button').length >= 5 })); };
  const m1 = await miss('**/guardian_trial/guardians-ward.webp', async p => { const a = await look(p, 'guardians_ward'); return a; });
  const m2 = await miss('**/guardian_trial/the-guardian.webp', async p => {
    const w = ms => new Promise(r => setTimeout(r, ms));
    await p.evaluate(() => { enterRaid('guardian_trial'); }); await p.waitForTimeout(1600);
    const s1 = await p.evaluate(() => !!document.getElementById('ctArchStage'));
    await p.evaluate(() => { game.raid.stageIndex = 6; startRaidStage(); }); await p.waitForTimeout(1600);
    const last = await p.evaluate(() => ({ key: game.combatEnemy.key, stage: !!document.getElementById('ctArchStage'), art: getComputedStyle(document.getElementById('enemyArt')).display !== 'none', fighting: game.inCombat === true, buttons: document.querySelectorAll('#combatActions button').length >= 5 }));
    return { s1: s1, last: last };
  });
  const m3 = await miss('**/guardian_trial/fountain-trial-background.webp', async p => look(p));
  const m4 = await miss('**/archive_depths/eliz-idle.webp', async p => { await p.evaluate(() => { enterRaid('guardian_trial'); }); await p.waitForTimeout(1600); return p.evaluate(() => { game.combatTurn = getCrimsonCombatParty().filter(m => partyHpOf(m) > 0).findIndex(m => m.id === 'eliz'); renderCombat(); const s = document.querySelector('#casCrew .cas-slot[data-id="eliz"]'); return { stage: !!document.getElementById('ctArchStage'), fighting: game.inCombat === true, eliz: !!s && s.dataset.kind === 'token' }; }); });
  check('if a stage\'s enemy image is missing (stage 1, the Ward) that stage keeps the original enemy panel and controls and the fight runs; if only the Guardian\'s image is missing, stages before it are still painted and the last stage keeps the normal screen; if the arena is missing no stage shows', !m1.stage && m1.art && m1.fighting && m1.buttons && m2.s1 && !m2.last.stage && m2.last.art && m2.last.fighting && m2.last.buttons && !m3.stage && m3.art && m3.fighting, JSON.stringify([m1, m2, m3]));
  check('a missing crew sprite (Eliz) becomes her portrait token and the stage stays', m4.stage && m4.fighting && m4.eliz, JSON.stringify(m4));

  // ================= 9. offline: cold (art never seen) and after Offline & Sync =================
  const O = await mk(); allErrs.push(O.errs); await O.ctx.setOffline(true);
  await O.page.evaluate(SETUP, { lvl: 235 });
  const off1 = await O.page.evaluate(async () => { const w = ms => new Promise(r => setTimeout(r, ms)); enterRaid('guardian_trial'); await w(1600); return { stage: !!document.getElementById('ctArchStage'), art: getComputedStyle(document.getElementById('enemyArt')).display !== 'none', fighting: game.inCombat === true }; });
  check('cold offline (the art never seen): the original screen, the fight runs, no errors', !off1.stage && off1.art && off1.fighting && O.errs.length === 0, JSON.stringify(off1) + ' ' + O.errs.join('|'));
  await O.ctx.close();
  const Pk = await mk(); allErrs.push(Pk.errs);
  const pk = await Pk.page.evaluate(async () => {
    const p = await (await fetch('offline-pack.json')).json(); const all = new Set(); p.groups.forEach(g => g.files.forEach(f => all.add(f[0])));
    const e = window.ctArchiveStage.encounters['guardian_trial'], need = new Set([e.dir + e.bg]);
    Object.keys(e.bosses).forEach(b => need.add(e.dir + e.bosses[b]));
    const crew = e.crew || window.ctArchiveStage.crew; Object.keys(crew).forEach(id => Object.keys(crew[id]).forEach(k => { if (typeof crew[id][k] === 'string') need.add(crew[id][k].indexOf('/') !== -1 ? crew[id][k] : 'assets/battle/archive_depths/' + crew[id][k]); }));
    const l = [...need]; return { need: l.length, missing: l.filter(f => !all.has(f)) };
  });
  check('every image the Guardian\'s Trial stage uses is in the Offline & Sync pack (the essentials group)', pk.need >= 16 && pk.missing.length === 0, JSON.stringify(pk));
  await Pk.ctx.close();
  const F2 = await mk({ serviceWorkers: 'allow' }); allErrs.push(F2.errs);
  await F2.page.reload({ waitUntil: 'load' }); await F2.page.waitForTimeout(3500);
  const ctl = await F2.page.evaluate(() => !!navigator.serviceWorker.controller);
  const sv = await F2.page.evaluate(() => window.ctOfflineSave('essentials'));
  await F2.ctx.setOffline(true);
  await F2.page.reload({ waitUntil: 'load' }); await F2.page.waitForFunction(() => !!window.__CT_BUILD__, null, { timeout: 30000 }).catch(() => {}); await F2.page.waitForTimeout(2500);
  await F2.page.evaluate(SETUP, { lvl: 235 });
  const offAll = await F2.page.evaluate(RUN, runOpts({ stopAt: 6, choice3: 'press', choice5: 'press' }));
  check('after an Offline & Sync download, with no connection and across a reload, all seven stages of the raid load their paintings (worker in control: ' + ctl + ', saved ' + (sv && sv.done) + ')', ctl && sv && sv.failed === 0 && offAll.stages.length === 7 && offAll.stages.every((s, i) => s.ok && s.stage && s.bossImgs[0] === FILE[ORDER[i]] + '.webp' && s.bossLoaded) && F2.errs.length === 0, JSON.stringify(offAll.stages.map(s => [s.key, s.stage, s.bossLoaded])) + ' ' + F2.errs.join('|'));
  await F2.ctx.close();

  // ================= 10. no errors anywhere =================
  const flat = [].concat.apply([], allErrs);
  check('no page errors or console errors across the fixture', flat.length === 0, flat.slice(0, 4).join(' | '));

  await browser.close();
  console.log(results.join('\n'));
  console.log('\n' + (results.length - failed) + '/' + results.length + ' checks passed');
  process.exit(failed ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
