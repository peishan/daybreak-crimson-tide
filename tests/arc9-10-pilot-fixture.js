// Local fixture for the Arc IX story battle and the Research Expedition painted stages (scripts/archive-battle-stage.js, the "arc9:*" and "exp:*" entries):
//   Arc IX       the one story battle, chapter 12 "The Price of a Blessing" (arc9_ch12/arc9_ch12, the Tide-Worn Remnants)
//   Expedition   the repeatable Research Expedition (kind 'expedition', keyed by the wave enemy): six base enemies on the boundary site, Young and Storm
//                Wyvern on the wyvern trail once Dragon Blood is discovered (Arc X chapter 8)
//
// Like the other stage fixtures it opens the real game in fresh headless browsers (empty profiles, so disposable saves), puts the story in the state each fight
// needs from outside (real gates: Arc VIII complete, level 125, chapters 1 to 11 read; Expedition unlocked by Arc VIII), and starts each fight through the game's
// own entry (startArc9Ch12Battle, enterResearchExpedition / continueResearchExpedition). The one thing the harness steers is the Expedition's own first random
// draw (which enemy the wave picks), by a test-only stub of Math.random; nothing here ships in the game and there is no debug entry in production. It refuses to
// run against anything but localhost.
//
//   python3 -m http.server 8080 &          (from the repo root)
//   BASE=http://localhost:8080 SHOTS=/some/dir node tests/arc9-10-pilot-fixture.js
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

const EXP = {
  boundary_wisp:     { boss: 'boundary-wisp',     bg: 'boundary-site-background' },
  drifting_anomaly:  { boss: 'drifting-anomaly',  bg: 'boundary-site-background' },
  farseer_construct: { boss: 'farseer-construct', bg: 'boundary-site-background' },
  veyren_echo:       { boss: 'veyren-echo',       bg: 'boundary-site-background' },
  residue_wraith:    { boss: 'residue-wraith',    bg: 'boundary-site-background' },
  marker_guardian:   { boss: 'marker-guardian',   bg: 'boundary-site-background' },
  young_wyvern:      { boss: 'young-wyvern',      bg: 'wyvern-trail-background', wyvern: true },
  storm_wyvern:      { boss: 'storm-wyvern',      bg: 'wyvern-trail-background', wyvern: true }
};

// the disposable save. mode 'arc9': the chapter 12 battle is the next thing the story offers. mode 'exp': Arc VIII is complete; a.wyverns puts Arc X chapter 8 behind us.
const OPEN = async (a) => {
  const w = ms => new Promise(r => setTimeout(r, ms));
  try { closeModal(); } catch (e) {}
  try { localStorage.setItem('ct_cinematics_auto', '0'); } catch (e) {}   // the player's own setting: no automatic clips, so the tests are about the battle
  gameSessionActive = true; game.inCombat = false; game.combatResolved = true; game.combatPartyOverride = null; try { exitBattleToPort(); } catch (e) {} await w(150);
  game.xpTotal = xpForLevel(a.lvl || 130); game.location = 'fair_tide'; game.foundCompanions = {};
  ['joel', 'aisyah', 'eliz', 'mezstorm', 'senedra', 'zaki', 'renn'].concat(a.found === undefined ? ['erynn', 'mimi'] : a.found).forEach(i => { game.foundCompanions[i] = true; });
  game.fieldedIds = a.fielded || ['san', 'joel', 'aisyah', 'eliz', 'renn', 'erynn', 'mimi', 'soel'].filter(i => a.found === undefined || i === 'san' || i === 'soel' || i === 'joel' || i === 'aisyah' || i === 'eliz' || i === 'renn' || a.found.indexOf(i) !== -1);   // the player's own selection
  game.temporaryCrew = []; game.arc8Complete = a.arc8 === false ? false : true; game.arc12Complete = false;
  game.comicProgress9 = {}; if (a.mode === 'arc9') ARC9_CHAPTERS.forEach(c => { if (c.id < 12) game.comicProgress9[c.id] = true; });
  game.comicProgress5 = {}; game.aegisUsedDay = undefined; game.aegisArmed = false;
  game.dragonBloodDiscovered = !!a.wyverns; try { window.syncWyvernPoolGating(); } catch (e) {}
  game.expedition = { active: false, wave: 0, totalKills: 0, totalKnowledge: 0, totalResidue: 0 }; game.horizonEngine = { knowledge: 0, residue: 0, dragonBlood: 0 };
  ALL_PARTY.forEach(m => { game.partyHp[m.id] = effectiveMaxHp(m); game.partyMp[m.id] = effectiveMaxMp(m); });
  game.autoBattle = false; try { window.ctAchievementPopups && window.ctAchievementPopups.clear(); } catch (e) {}
  return { lvl: level(), a9: window.arc9ObjectiveState(), pool: Object.keys(window.EXPEDITION_ENEMIES) };
};
// the game's own entries. For an Expedition wave the harness steers only the first random draw (the pick from the pool); everything else is the game's own RNG.
const FORCE = (key) => {
  const pool = Object.keys(window.EXPEDITION_ENEMIES), idx = pool.indexOf(key), base = Math.random; let first = true;
  Math.random = () => { if (first) { first = false; return (idx + 0.5) / pool.length; } return base(); };
};
const START9 = async () => { const w = ms => new Promise(r => setTimeout(r, ms)); startArc9Ch12Battle(); await w(1500); try { window.ctAchievementPopups && window.ctAchievementPopups.clear(); closeModal(); } catch (e) {} return { inCombat: game.inCombat }; };
const STARTX = async (a) => {
  const w = ms => new Promise(r => setTimeout(r, ms)); const FORCE = new Function('return ' + a.force)();
  FORCE(a.key); if (a.cont) continueResearchExpedition(); else enterResearchExpedition();
  await w(1500); try { window.ctAchievementPopups && window.ctAchievementPopups.clear(); closeModal(); } catch (e) {}
  return { inCombat: game.inCombat, key: game.combatEnemy && game.combatEnemy.key };
};
const SEED = () => { let s = 20270103; Math.random = () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; }; };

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
  const FORCEsrc = FORCE.toString();
  const enter9 = async (page, extra) => { const o = await page.evaluate(OPEN, Object.assign({ mode: 'arc9' }, extra || {})); await page.evaluate(START9); return o; };
  const enterX = async (page, key, extra, cont) => { let o = null; if (!cont) o = await page.evaluate(OPEN, Object.assign({ mode: 'exp', wyverns: !!EXP[key].wyvern }, extra || {})); const r = await page.evaluate(STARTX, { key: key, force: FORCEsrc, cont: !!cont }); return { o: o, r: r }; };
  const LAYOUT = () => {
    const e = game.combatEnemy || {}, de = document.documentElement, st = document.getElementById('ctArchStage');
    const s = st && st.getBoundingClientRect(), party = document.getElementById('combatParty').getBoundingClientRect(), actions = document.getElementById('combatActions').getBoundingClientRect();
    const cp = getCrimsonCombatParty();
    return { kind: e.kind, key: e.key, name: e.name, inCombat: game.inCombat, stage: !!st, enc: st && st.getAttribute('data-enc'), bg: st ? st.style.backgroundImage : '', ratio: s ? +(s.width / s.height).toFixed(2) : 0,
      noX: de.scrollWidth <= window.innerWidth, inView: !!s && s.left >= 0 && s.right <= window.innerWidth, above: !!s && s.bottom <= party.top + 1 && party.bottom <= actions.top + 1,
      party: cp.map(m => m.id + (m.temp ? '(t)' : '')).join(), slots: [...document.querySelectorAll('#casCrew .cas-slot')].map(x => x.dataset.id + ':' + x.dataset.kind).join(),
      cards: document.querySelectorAll('#combatParty .combat-party-card').length === cp.length, buttons: document.querySelectorAll('#combatActions button').length, art: !!document.getElementById('enemyArt'),
      bossSrc: (document.querySelector('#casBoss img') || {}).src || '', intro: !!document.getElementById('ctArchIntro') || !!document.getElementById('casIntroBtn'), round: !!document.getElementById('casRound') };
  };

  // ================= 1. Arc IX chapter 12 through the game's own gates =================
  const A = await mk(); allErrs.push(A.errs);
  const low = await A.page.evaluate(async () => {   // the level gate holds: one level short, the battle is refused
    const w = ms => new Promise(r => setTimeout(r, ms));
    gameSessionActive = true; game.arc8Complete = true; game.xpTotal = xpForLevel(124); game.comicProgress9 = {}; ARC9_CHAPTERS.forEach(c => { if (c.id < 12) game.comicProgress9[c.id] = true; });
    startArc9Ch12Battle(); await w(400); return { lvl: level(), state: window.arc9ObjectiveState(), inCombat: game.inCombat === true };
  });
  check('the game\'s own gate holds: one level short of 125 the chapter 12 battle is refused (no fight, no stage)', low.lvl < 125 && low.state === null && !low.inCombat, JSON.stringify(low));
  const o9 = await enter9(A.page);
  const f9 = await A.page.evaluate(LAYOUT);
  await shot(A.page, 'E1-arc9-ch12');
  check('Arc IX chapter 12 (objective ' + JSON.stringify(o9.a9) + ', level ' + o9.lvl + '): through startArc9Ch12Battle the fight starts (Tide-Worn Remnants) and the painted stage shows (16:9, above the roster and controls, no sideways scrolling, every control and roster card still there, no intro, no round badge)',
    f9.inCombat && f9.kind === 'arc9_ch12' && f9.key === 'arc9_ch12' && f9.stage && f9.enc === 'arc9_ch12:main' && /ruined-coastal-site-background/.test(f9.bg) && f9.bossSrc.indexOf('/arc9/tide-worn-remnants.webp') !== -1 && f9.ratio > 1.7 && f9.ratio < 1.85 && f9.noX && f9.inView && f9.above && f9.cards && f9.buttons >= 5 && f9.art && !f9.intro && !f9.round, JSON.stringify(f9));
  check('the stage shows exactly the party the game fields, nothing forced or hidden (Erynn and Mimi only because they are really in the crew)', f9.slots.split(',').every(s => f9.party.split(',').indexOf(s.split(':')[0]) !== -1) && /erynn/.test(f9.party) && /mimi/.test(f9.party), JSON.stringify([f9.party, f9.slots]));
  const no9 = await A.page.evaluate(async () => {   // exact matching: the same name, another kind or key
    const w = ms => new Promise(r => setTimeout(r, ms)); const o = {};
    const e = (n) => ({ name: n, icon: '👻', hp: 200, dmg: 9, xp: 5, gold: 5, desc: 'x' });
    const done = async () => { game.inCombat = false; game.combatResolved = true; try { exitBattleToPort(); } catch (er) {} await w(120); };
    await done();
    startCombat({ kind: 'guardian', key: 'tide_worn', enemy: e('Tide-Worn Remnants') }); await w(900); o.a = game.inCombat && !document.getElementById('ctArchStage'); await done();
    startCombat({ kind: 'arc9_ch12', key: 'arc9_ch13', enemy: e('Tide-Worn Remnants') }); await w(900); o.b = game.inCombat && !document.getElementById('ctArchStage'); await done();
    startCombat({ kind: 'uncharted', key: 'boundary_wisp', enemy: e('Boundary Wisp') }); await w(900); o.c = game.inCombat && !document.getElementById('ctArchStage'); await done();
    startCombat({ kind: 'harbor', key: 'young_wyvern', enemy: e('Young Wyvern') }); await w(900); o.d = game.inCombat && !document.getElementById('ctArchStage'); await done();
    return o;
  });
  check('matching is by exact kind and key only: the same name under another kind (guardian, uncharted, harbor) or another key keeps the original screen', no9.a && no9.b && no9.c && no9.d, JSON.stringify(no9));
  await A.ctx.close();

  // ================= 2. Arc IX: a whole fight, painted vs plain; the victory consequences exactly as before =================
  const run9 = async (block, defeat) => {
    const X = await mk({}, block); allErrs.push(X.errs);
    await X.page.evaluate(OPEN, { mode: 'arc9' }); await X.page.evaluate(SEED);
    await X.page.evaluate(() => { game.partyHp.soel = Math.round(effectiveMaxHp(ALL_PARTY.find(m => m.id === 'soel')) * 0.9); });
    await X.page.evaluate(START9);
    const res = await X.page.evaluate(async (defeat) => {
      const w = ms => new Promise(r => setTimeout(r, ms));
      const si = (id, name) => kitSpellList(kitFor(id)).filter(s => (s.levelReq || 1) <= level()).findIndex(s => s.name === name);
      let actions = 0, sawStage = false, sawPose = false; const soel0 = game.partyHp.soel;
      if (defeat) { ALL_PARTY.forEach(m => { game.partyHp[m.id] = 0; }); renderCombat(); await w(800); }
      else for (let guard = 0; guard < 500 && game.inCombat && !game.combatResolved; guard++) {
        const party = getCrimsonCombatParty().filter(m => partyHpOf(m) > 0), actor = party[game.combatTurn]; if (!actor) break;
        ALL_PARTY.forEach(m => { if (m.id !== 'soel') game.partyHp[m.id] = Math.max(game.partyHp[m.id], Math.round(effectiveMaxHp(m) * 0.9)); game.partyMp[m.id] = effectiveMaxMp(m); });
        if (document.getElementById('ctArchStage')) sawStage = true;
        actions++;
        if (actor.id === 'san') castSpell(si('san', 'Magic Missile') >= 0 ? si('san', 'Magic Missile') : 0);
        else if (actor.id === 'eliz') castSpell(si('eliz', 'Heal') >= 0 ? si('eliz', 'Heal') : 0);
        else if (actor.id === 'renn') castSpell(si('renn', 'Gale Dart') >= 0 ? si('renn', 'Gale Dart') : 0);
        else if (actor.id === 'mimi') castSpell(si('mimi', 'Tide Sight') >= 0 ? si('mimi', 'Tide Sight') : 0);
        else if (actor.id === 'erynn') castSpell(0);
        else if (/^(joel|aisyah|zaki|soel)$/.test(actor.id)) combatAction('SKILL');
        else combatAction('ATTACK');
        if (document.querySelector('#casCrew .cas-slot img.sprite[src*="action"], #casCrew .cas-slot img.sprite[src*="shield"]')) sawPose = true;
        await w(3);
      }
      await w(700);
      const hp = {}, mp = {}; ALL_PARTY.forEach(m => { hp[m.id] = game.partyHp[m.id]; mp[m.id] = game.partyMp[m.id]; });
      const snap = { gold: game.gold, xp: game.xpTotal, lvl: level(), rep: game.reputation, c9: JSON.stringify(game.comicProgress9 || {}), soel0: soel0, soelAfter: game.partyHp.soel, hp: hp, mp: mp, round: game.combatRound,
        queue: (game.storyModalQueue || []).length, inCombat: game.inCombat, resolved: game.combatResolved, inv: (game.inventory || []).length };
      const stageGone = !document.getElementById('ctArchStage');
      try { window.ctAchievementPopups && window.ctAchievementPopups.clear(); closeModal(); } catch (e) {}
      return { actions, sawStage, sawPose, snap, stageGone, post: !!game.pendingPostBattle };
    }, !!defeat);
    const again = await X.page.evaluate(async () => { const w = ms => new Promise(r => setTimeout(r, ms)); const g0 = game.gold; game.inCombat = false; startArc9Ch12Battle(); await w(300); return { restarted: game.inCombat && !game.combatResolved, gold: game.gold === g0 }; });
    res.again = again;
    try { await shot(X.page, 'E2-arc9' + (defeat ? '-defeat' : '') + (block ? '-plain' : '-painted-end')); } catch (e) {}
    await X.ctx.close();
    return res;
  };
  const w9p = await run9(null, false), w9b = await run9('**/archive-battle-stage.js', false);
  check('Arc IX chapter 12, a whole fight (manual, seeded): painted and plain give the same rounds, rewards, gold, XP, renown, HP/MP and chapter flag (' + w9p.actions + ' actions)', JSON.stringify(w9p.snap) === JSON.stringify(w9b.snap) && w9p.actions === w9b.actions && w9p.snap.resolved && !w9p.snap.inCombat && /"12":true/.test(w9p.snap.c9), 'painted=' + JSON.stringify(w9p.snap).slice(0, 300) + ' | plain=' + JSON.stringify(w9b.snap).slice(0, 300));
  check('Arc IX victory keeps its consequence exactly: Soel is left at a sliver of his health (8%, at least 1) as the plain game does, the chapter is marked once and the fight cannot be started again; the stage was up, and gone at the end', w9p.snap.soelAfter === w9b.snap.soelAfter && w9p.snap.soelAfter < w9p.snap.soel0 && w9p.sawStage && w9p.stageGone && !w9b.sawStage && !w9p.again.restarted && w9p.again.gold, JSON.stringify({ soel0: w9p.snap.soel0, soelAfter: w9p.snap.soelAfter, stage: w9p.sawStage, pose: w9p.sawPose, gone: w9p.stageGone, again: w9p.again }));
  const d9p = await run9(null, true), d9b = await run9('**/archive-battle-stage.js', true);
  check('Arc IX defeat: the same as with the stage off (the chapter is not marked, no payout, no extra HP drain beyond the defeat itself), the fight ends and the stage leaves', JSON.stringify(d9p.snap) === JSON.stringify(d9b.snap) && !/"12":true/.test(d9p.snap.c9) && d9p.snap.soelAfter === 0, JSON.stringify(d9p.snap).slice(0, 260) + ' | ' + JSON.stringify(d9b.snap).slice(0, 260));
  check('Arc IX defeat, then retry: the stage leaves and comes back once', d9p.stageGone, JSON.stringify({ gone: d9p.stageGone }));
  const Rt = await mk(); allErrs.push(Rt.errs);
  await enter9(Rt.page);
  await Rt.page.evaluate(async () => { const w = ms => new Promise(r => setTimeout(r, ms)); ALL_PARTY.forEach(m => { game.partyHp[m.id] = 0; }); renderCombat(); await w(700); try { window.ctAchievementPopups && window.ctAchievementPopups.clear(); closeModal(); } catch (e) {} });
  await Rt.page.evaluate(() => { ALL_PARTY.forEach(m => { game.partyHp[m.id] = effectiveMaxHp(m); game.partyMp[m.id] = effectiveMaxMp(m); }); });   // the crew rests or heals first, as a player must (a defeated party cannot start a fight)
  await Rt.page.evaluate(START9);
  const retry9 = await Rt.page.evaluate(() => ({ inCombat: game.inCombat, stages: document.querySelectorAll('#ctArchStage').length, notWon: !(game.comicProgress9 && game.comicProgress9[12]) }));
  check('after a defeat the battle can be fought again: the stage comes back, once, and nothing was won', retry9.inCombat && retry9.stages === 1 && retry9.notWon, JSON.stringify(retry9));
  await Rt.ctx.close();

  // ================= 3. Arc IX poses: Soel's ward, Erynn's support, Mimi and Renn's casts =================
  const poseKit = `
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
  const P9 = await mk(); allErrs.push(P9.errs);
  await enter9(P9.page); await P9.page.evaluate(SEED);
  const p9 = await P9.page.evaluate(new Function('return (async () => {' + poseKit + `
    // Soel's Nine Lives' Ward: the art only on a real heal, with the glow on the member the engine healed; Lucky Pounce is his own pounce art
    full(); game.partyHp.joel = Math.round(effectiveMaxHp(getCrimsonCombatParty().find(m => m.id === 'joel')) * 0.3); turnTo('soel'); let tgt = null; const oc = window.ctCombatCue; window.ctCombatCue = function (c) { if (c && c.actorId === 'soel') tgt = c.healTargetId; return oc.apply(this, arguments); };
    const hp0 = game.partyHp.joel; castSpell(0); window.ctCombatCue = oc; const glow = document.querySelector('#casCrew .cas-fx.heal'), slot = tgt && document.querySelector('#casCrew .cas-slot[data-id="' + tgt + '"]');
    o.ward = isAct('soel', 'arc9/soel-ward') && !!tgt && !!glow && !!slot && slot.contains(glow); o.wardTarget = tgt; o.healed = game.partyHp.joel > hp0 || tgt !== 'joel'; await back();
    o.soelBack = isAct('soel', 'archive_depths/soel-idle');
    full(); turnTo('soel'); combatAction('SKILL'); o.pounce = isAct('soel', 'archive_depths/soel-pounce') && !isAct('soel', 'soel-ward'); await back();
    full(); turnTo('soel'); renderCombat(); await w(80); o.soelSize = (() => { const a = document.querySelector('#casCrew .cas-slot[data-id="soel"]'), b = document.querySelector('#casCrew .cas-slot[data-id="san"]'); return !a || !b || Math.abs(a.getBoundingClientRect().height - b.getBoundingClientRect().height) < 3; })();
    // Erynn: a support pose on an expose spell, on his MP restoration and on his expose skill; none on a defence buff, none when refused
    full(); turnTo('erynn'); castSpell(si('erynn', "Varel's Ledger")); o.exp = isAct('erynn', 'arc9/erynn-action') && !/bolt/.test(fx()); await back();
    o.erynnBack = isAct('erynn', 'arc9/erynn-idle');
    full(); turnTo('erynn'); game.partyMp.erynn = 0; castSpell(si('erynn', "Varel's Ledger")); o.erynnRefused = isAct('erynn', 'arc9/erynn-idle'); await back();
    full(); turnTo('erynn'); const qi = si('erynn', 'A Quiet Word'); if (qi >= 0) { castSpell(qi); o.mpRestore = isAct('erynn', 'arc9/erynn-action'); } else o.mpRestore = null; await back();
    full(); turnTo('erynn'); const di = si('erynn', 'What the Farseers Kept'); if (di >= 0) { castSpell(di); o.defBuff = isAct('erynn', 'arc9/erynn-idle'); } else o.defBuff = null; await back();
    full(); turnTo('erynn'); combatAction('SKILL'); o.erynnSkill = isAct('erynn', 'arc9/erynn-action'); await back();
    // Mimi: her divination strike, not her defence spell
    full(); turnTo('mimi'); const e0 = game.combatEnemyHp; castSpell(si('mimi', 'Tide Sight')); o.mimi = isAct('mimi', 'arc9/mimi-action') && /bolt/.test(fx()) && game.combatEnemyHp < e0; await back();
    full(); turnTo('mimi'); const wi = si('mimi', 'Warded Glimpse'); if (wi >= 0) { castSpell(wi); o.mimiDef = isAct('mimi', 'arc9/mimi-idle') && !/bolt/.test(fx()); } else o.mimiDef = null; await back();
    full(); turnTo('mimi'); game.partyMp.mimi = 0; castSpell(si('mimi', 'Tide Sight')); o.mimiRefused = isAct('mimi', 'arc9/mimi-idle'); await back();
    // the rest of the crew, in the right era's art
    full(); turnTo('renn'); castSpell(si('renn', 'Gale Dart')); o.renn = isAct('renn', 'arc6/renn-action'); await back();
    full(); turnTo('san'); castSpell(si('san', 'Magic Missile') >= 0 ? si('san', 'Magic Missile') : 0); o.san = isAct('san', 'arc5/san-action'); await back();
    full(); turnTo('joel'); combatAction('SKILL'); o.joel = isAct('joel', 'arc5/joel-shield-wall'); await back();
    full(); turnTo('aisyah'); combatAction('DEFEND'); o.defend = !document.querySelector('#casCrew img.sprite[src*="-action"], #casCrew img.sprite[src*="pounce"], #casCrew img.sprite[src*="ward"]') && !document.querySelector('#casCrew .cas-fx'); await back();
    return o;})()`));
  check('Arc IX poses: Soel\'s ward only on a real heal (glow on the member the engine healed, art at Soel\'s own size), his pounce is the pounce art; Erynn\'s support pose on an expose spell, his MP restoration and his expose skill; Mimi and Renn on a damaging cast (with a bolt)',
    p9.ward && p9.healed && p9.soelBack && p9.pounce && p9.soelSize && p9.exp && p9.erynnBack && p9.mpRestore !== false && p9.erynnSkill && p9.mimi && p9.renn, JSON.stringify(p9));
  check('no pose on a refused cast, a defence buff (Erynn\'s or Mimi\'s) or Defend; Arc V San and Joel, Arc VI Renn', p9.erynnRefused && p9.defBuff !== false && p9.mimiDef !== false && p9.mimiRefused && p9.defend && p9.san && p9.joel, JSON.stringify(p9));
  await P9.ctx.close();
  const Nf = await mk(); allErrs.push(Nf.errs);
  await Nf.page.evaluate(OPEN, { mode: 'arc9', found: [] }); await Nf.page.evaluate(START9);
  const noEM = await Nf.page.evaluate(() => ({ party: getCrimsonCombatParty().map(m => m.id).join(), slots: [...document.querySelectorAll('#casCrew .cas-slot')].map(x => x.dataset.id).join(), stage: !!document.getElementById('ctArchStage') }));
  check('without Erynn or Mimi in the crew they are not on the stage and nobody is forced in', noEM.stage && !/erynn|mimi/.test(noEM.party) && !/erynn|mimi/.test(noEM.slots), JSON.stringify(noEM));
  await Nf.ctx.close();

  // ================= 4. the Research Expedition: locked, then every enemy through the game's own entry =================
  const Lk = await mk(); allErrs.push(Lk.errs);
  const locked = await Lk.page.evaluate(OPEN, { mode: 'exp', arc8: false });
  const lk = await Lk.page.evaluate(async () => { const w = ms => new Promise(r => setTimeout(r, ms)); enterResearchExpedition(); await w(500); return { inCombat: game.inCombat === true, stage: !!document.getElementById('ctArchStage'), unlocked: isExpeditionUnlocked() }; });
  check('before Arc VIII is complete the Expedition is locked: no fight, no stage', !lk.inCombat && !lk.stage && !lk.unlocked, JSON.stringify(lk));
  await Lk.ctx.close();
  const X = await mk(); allErrs.push(X.errs);
  const xs = {}, pools = {};
  for (const k of Object.keys(EXP)) {
    const e = await enterX(X.page, k);
    pools[k] = e.o.pool.join();
    xs[k] = await X.page.evaluate(LAYOUT);
    xs[k].wave = await X.page.evaluate(() => game.expedition.wave);
    await shot(X.page, 'E4-' + k);
  }
  const base6 = Object.keys(EXP).filter(k => !EXP[k].wyvern);
  check('before Arc X chapter 8 the random pool is the six base enemies (no wyverns); after it (Dragon Blood discovered) both wyverns are in it', base6.every(k => pools[k] === base6.join()) && pools.young_wyvern === Object.keys(EXP).join() && pools.storm_wyvern === Object.keys(EXP).join(), JSON.stringify([pools.boundary_wisp, pools.young_wyvern]));
  Object.keys(EXP).forEach(k => {
    const f = xs[k], want = EXP[k];
    check('Expedition ' + k + ': through enterResearchExpedition the wave is that enemy and the stage shows ' + want.boss + ' on ' + want.bg + ' (16:9, above the roster and controls, no sideways scrolling, every control and roster card, no intro, no round badge)',
      f.inCombat && f.kind === 'expedition' && f.key === k && f.stage && f.enc === 'exp_' + k + ':main' && f.bg.indexOf(want.bg) !== -1 && f.bossSrc.indexOf('/expedition/' + want.boss + '.webp') !== -1 && f.ratio > 1.7 && f.ratio < 1.85 && f.noX && f.inView && f.above && f.cards && f.buttons >= 5 && f.art && !f.intro && !f.round && f.wave === 1, JSON.stringify(f));
  });
  await X.ctx.close();

  // ================= 5. Expedition: a whole wave, continue, retreat; painted vs plain =================
  const runX = async (key, block) => {
    const Z = await mk({}, block); allErrs.push(Z.errs);
    await Z.page.evaluate(OPEN, { mode: 'exp', wyverns: !!EXP[key].wyvern }); await Z.page.evaluate(SEED);
    await Z.page.evaluate(STARTX, { key: key, force: FORCEsrc, cont: false });
    const play = async () => Z.page.evaluate(async () => {
      const w = ms => new Promise(r => setTimeout(r, ms));
      const si = (id, name) => kitSpellList(kitFor(id)).filter(s => (s.levelReq || 1) <= level()).findIndex(s => s.name === name);
      let actions = 0, sawStage = false;
      for (let guard = 0; guard < 500 && game.inCombat && !game.combatResolved; guard++) {
        const party = getCrimsonCombatParty().filter(m => partyHpOf(m) > 0), actor = party[game.combatTurn]; if (!actor) break;
        ALL_PARTY.forEach(m => { game.partyHp[m.id] = Math.max(game.partyHp[m.id], Math.round(effectiveMaxHp(m) * 0.9)); game.partyMp[m.id] = effectiveMaxMp(m); });
        if (document.getElementById('ctArchStage')) sawStage = true;
        actions++;
        if (actor.id === 'san') castSpell(si('san', 'Magic Missile') >= 0 ? si('san', 'Magic Missile') : 0);
        else if (actor.id === 'eliz') castSpell(si('eliz', 'Heal') >= 0 ? si('eliz', 'Heal') : 0);
        else if (actor.id === 'renn') castSpell(si('renn', 'Gale Dart') >= 0 ? si('renn', 'Gale Dart') : 0);
        else if (actor.id === 'mimi') castSpell(si('mimi', 'Tide Sight') >= 0 ? si('mimi', 'Tide Sight') : 0);
        else if (actor.id === 'erynn') castSpell(0);
        else if (/^(joel|aisyah|zaki|soel)$/.test(actor.id)) combatAction('SKILL');
        else combatAction('ATTACK');
        await w(3);
      }
      await w(700);
      try { window.ctAchievementPopups && window.ctAchievementPopups.clear(); closeModal(); } catch (e) {}
      const es = game.expedition, he = game.horizonEngine, hp = {}; ALL_PARTY.forEach(m => { hp[m.id] = game.partyHp[m.id]; });
      return { actions, sawStage, gone: !document.getElementById('ctArchStage'), snap: { gold: game.gold, xp: game.xpTotal, rep: game.reputation, es: JSON.stringify(es), he: JSON.stringify(he), inv: (game.inventory || []).length, hp: hp, resolved: game.combatResolved, inCombat: game.inCombat, round: game.combatRound, enemyHp: game.combatEnemy && game.combatEnemy.hp, enemyDmg: game.combatEnemy && game.combatEnemy.dmg, xpReward: game.combatEnemy && game.combatEnemy.xp } };
    });
    const r1 = await play();
    // continue: the next wave is 5% tougher and is painted again; then retreat keeps everything and ends the run
    await Z.page.evaluate(STARTX, { key: key, force: FORCEsrc, cont: true });
    const w2 = await Z.page.evaluate(() => ({ wave: game.expedition.wave, inCombat: game.inCombat, stage: !!document.getElementById('ctArchStage'), hp: game.combatEnemy && game.combatEnemy.hp, dmg: game.combatEnemy && game.combatEnemy.dmg, key: game.combatEnemy && game.combatEnemy.key, sessions: document.querySelectorAll('#ctArchStage').length }));
    await Z.page.evaluate(async () => { const w = ms => new Promise(r => setTimeout(r, ms)); retreatResearchExpedition(); await w(500); });
    const rt = await Z.page.evaluate(() => ({ active: game.expedition.active, stage: !!document.getElementById('ctArchStage'), inCombat: game.inCombat, kills: game.expedition.totalKills, know: game.expedition.totalKnowledge, gold: game.gold }));
    await Z.ctx.close();
    return { r1: r1, w2: w2, rt: rt };
  };
  for (const key of ['farseer_construct', 'storm_wyvern']) {
    const P = await runX(key, null), B = await runX(key, '**/archive-battle-stage.js');
    check('Expedition ' + key + ', a whole wave (manual, seeded): painted and plain give the same rounds, rewards, XP, Knowledge and Residue, Dragon Blood under the existing RNG, totals and HP; the stage is up, and gone at the end (' + P.r1.actions + ' actions)',
      JSON.stringify(P.r1.snap) === JSON.stringify(B.r1.snap) && P.r1.actions === B.r1.actions && P.r1.snap.resolved && !P.r1.snap.inCombat && P.r1.sawStage && P.r1.gone && !B.r1.sawStage, 'painted=' + JSON.stringify(P.r1.snap).slice(0, 300) + ' | plain=' + JSON.stringify(B.r1.snap).slice(0, 300));
    check('Expedition ' + key + ': Continue starts wave 2 (+5% tougher, the same as with the stage off), painted once; Retreat keeps what was gathered, ends the run and removes the stage',
      P.w2.wave === 2 && P.w2.inCombat && P.w2.stage && P.w2.sessions === 1 && P.w2.hp === B.w2.hp && P.w2.dmg === B.w2.dmg && P.w2.key === key && !P.rt.active && !P.rt.stage && !P.rt.inCombat && JSON.stringify(P.rt) === JSON.stringify(B.rt), JSON.stringify([P.w2, P.rt]));
  }
  // defeat in a wave, then a retry
  const Xd = await mk(); allErrs.push(Xd.errs);
  await enterX(Xd.page, 'residue_wraith');
  const xdef = await Xd.page.evaluate(async () => { const w = ms => new Promise(r => setTimeout(r, ms)); const o = {}; ALL_PARTY.forEach(m => { game.partyHp[m.id] = 0; }); renderCombat(); await w(700); o.over = !game.inCombat && game.combatResolved; o.gone = !document.getElementById('ctArchStage'); try { window.ctAchievementPopups && window.ctAchievementPopups.clear(); closeModal(); } catch (e) {} return o; });
  await Xd.page.evaluate(() => { ALL_PARTY.forEach(m => { game.partyHp[m.id] = effectiveMaxHp(m); }); });
  await Xd.page.evaluate(STARTX, { key: 'residue_wraith', force: FORCEsrc, cont: true });
  const xret = await Xd.page.evaluate(() => ({ inCombat: game.inCombat, stages: document.querySelectorAll('#ctArchStage').length }));
  check('defeat in an Expedition wave ends the fight and the stage leaves; starting a wave again brings the stage back, once', xdef.over && xdef.gone && xret.inCombat && xret.stages === 1, JSON.stringify([xdef, xret]));
  await Xd.ctx.close();

  // ================= 6. exact kind and key; First Mate's Aegis is real in the Expedition =================
  const Ex = await mk(); allErrs.push(Ex.errs);
  await Ex.page.evaluate(OPEN, { mode: 'exp' });
  const otherX = await Ex.page.evaluate(async () => {
    const w = ms => new Promise(r => setTimeout(r, ms)); const o = {};
    const e = (n) => ({ name: n, icon: '✨', hp: 200, dmg: 9, xp: 5, gold: 5, desc: 'x' });
    const done = async () => { game.inCombat = false; game.combatResolved = true; try { exitBattleToPort(); } catch (er) {} await w(120); };
    startCombat({ kind: 'expedition', key: 'unknown_thing', enemy: e('Boundary Wisp') }); await w(900); o.key = game.inCombat && !document.getElementById('ctArchStage'); await done();
    startCombat({ kind: 'harbor', key: 'boundary_wisp', enemy: e('Boundary Wisp') }); await w(900); o.harbor = game.inCombat && !document.getElementById('ctArchStage'); await done();
    startCombat({ kind: 'sea', key: 'storm_wyvern', enemy: e('Storm Wyvern') }); await w(900); o.sea = game.inCombat && !document.getElementById('ctArchStage'); await done();
    startCombat({ kind: 'raid', key: 'farseer_construct', enemy: e('Farseer Construct') }); await w(900); o.raid = game.inCombat && !document.getElementById('ctArchStage'); await done();
    return o;
  });
  check('matching is by exact kind and key only: an unknown Expedition key, and the same enemy names under harbor, sea or raid, keep the original screen', otherX.key && otherX.harbor && otherX.sea && otherX.raid, JSON.stringify(otherX));
  await Ex.ctx.close();
  const Ag = await mk(); allErrs.push(Ag.errs);
  await enterX(Ag.page, 'marker_guardian'); await Ag.page.evaluate(SEED);
  const ag = await Ag.page.evaluate(new Function('return (async () => {' + poseKit + `
    const aegisImg = () => !!document.querySelector('#casCrew img[src*="joel-aegis"]');
    full(); turnTo('joel'); const day0 = game.aegisUsedDay; useFirstMatesAegis(); o.early = game.aegisUsedDay === day0 && !aegisImg(); await back();
    game.comicProgress5[5] = true; full(); turnTo('joel'); const ok = aegisAvailable(getCrimsonCombatParty().filter(m => partyHpOf(m) > 0)[game.combatTurn]);
    useFirstMatesAegis(); o.offered = ok; o.drawn = aegisImg() && game.aegisUsedDay === game.day; await back(); o.back = !aegisImg();
    game.aegisArmed = false; full(); turnTo('joel'); useFirstMatesAegis(); o.second = !aegisImg(); await back();
    return o;})()`));
  check('First Mate\'s Aegis in the Expedition: refused before it is unlocked (nothing drawn); after unlock a real activation draws the gold art once; a second try the same day is refused and not drawn', ag.early && ag.offered && ag.drawn && ag.back && ag.second, JSON.stringify(ag));
  await Ag.ctx.close();

  // ================= 7. Auto Battle, reduced motion, KO =================
  const Au = await mk(); allErrs.push(Au.errs);
  await enter9(Au.page);
  const auto = await Au.page.evaluate(async () => {
    const w = ms => new Promise(r => setTimeout(r, ms)); const o = {};
    game.autoBattle = true; renderCombat();
    for (let i = 0; i < 200 && game.inCombat && !game.combatResolved; i++) { ALL_PARTY.forEach(m => { if (m.id !== 'soel') game.partyHp[m.id] = Math.max(game.partyHp[m.id], Math.round(effectiveMaxHp(m) * 0.9)); }); await w(250); }
    await w(900);
    o.ended = !game.inCombat && game.combatResolved; o.gone = !document.getElementById('ctArchStage'); o.once = Object.keys(game.comicProgress9).filter(k => game.comicProgress9[k]).length === 12;
    return o;
  });
  check('Auto Battle plays the Arc IX battle through under the stage: it ends once, the stage leaves, chapter 12 is marked once', auto.ended && auto.gone && auto.once, JSON.stringify(auto));
  await Au.ctx.close();
  const Rm = await mk(); allErrs.push(Rm.errs);
  await enter9(Rm.page);
  const rm = await Rm.page.evaluate(async () => {
    const o = {}; document.documentElement.setAttribute('data-motion', 'reduce');
    game.combatTurn = getCrimsonCombatParty().filter(m => partyHpOf(m) > 0).findIndex(m => m.id === 'mimi'); game.combatEnemyHp = game.combatEnemy.hp;
    castSpell(kitSpellList(kitFor('mimi')).filter(s => (s.levelReq || 1) <= level()).findIndex(s => s.name === 'Tide Sight'));
    const a = document.querySelector('#casCrew .cas-slot[data-id="mimi"] img.sprite'); o.pose = !!a && /arc9\/mimi-action/.test(a.getAttribute('src')); o.noHit = !document.querySelector('#casBoss.hit');
    document.documentElement.removeAttribute('data-motion'); return o;
  });
  check('reduced motion: the pose still shows on a real action, but the boss does not shake', rm.pose && rm.noHit, JSON.stringify(rm));
  await Rm.ctx.close();

  // ================= 8. missing art =================
  const miss = async (pattern, run) => { const M0 = await mk({}, pattern); allErrs.push(M0.errs); const r = await run(M0.page); await M0.ctx.close(); return r; };
  const STG = () => ({ stage: !!document.getElementById('ctArchStage'), art: getComputedStyle(document.getElementById('enemyArt')).display !== 'none', fighting: game.inCombat === true, buttons: document.querySelectorAll('#combatActions button').length >= 5 });
  const M = [];
  M.push(await miss('**/expedition/boundary-wisp.webp', async p => { await enterX(p, 'boundary_wisp'); return p.evaluate(STG); }));
  M.push(await miss('**/expedition/wyvern-trail-background.webp', async p => { await enterX(p, 'young_wyvern'); const a = await p.evaluate(STG); await enterX(p, 'farseer_construct'); const b = await p.evaluate(STG); return { wyvern: a, base: b }; }));
  M.push(await miss('**/arc9/tide-worn-remnants.webp', async p => { await enter9(p); return p.evaluate(STG); }));
  M.push(await miss('**/arc9/mimi-idle.webp', async p => { await enter9(p); return p.evaluate(() => { const s = document.querySelector('#casCrew .cas-slot[data-id="mimi"]'); return { stage: !!document.getElementById('ctArchStage'), fighting: game.inCombat === true, mimiArt: !!s && s.getAttribute('data-kind') === 'art' }; }); }));
  check('if an Expedition enemy or arena image is missing, only that wave keeps the original enemy panel and controls and the fight runs; another enemy still gets its stage', !M[0].stage && M[0].art && M[0].fighting && M[0].buttons && !M[1].wyvern.stage && M[1].wyvern.fighting && M[1].base.stage, JSON.stringify([M[0], M[1]]));
  check('if the Arc IX enemy image is missing, the original screen and the fight run; if Mimi\'s sprite is missing she is a portrait token and the stage stays', !M[2].stage && M[2].art && M[2].fighting && M[2].buttons && M[3].stage && M[3].fighting && !M[3].mimiArt, JSON.stringify([M[2], M[3]]));

  // ================= 9. offline =================
  const O = await mk(); allErrs.push(O.errs); await O.ctx.setOffline(true);
  await enter9(O.page);
  const off1 = await O.page.evaluate(() => ({ stage: !!document.getElementById('ctArchStage'), art: getComputedStyle(document.getElementById('enemyArt')).display !== 'none', fighting: game.inCombat === true }));
  check('offline before the art was ever seen: the original screen, the fight runs, no errors', !off1.stage && off1.art && off1.fighting && O.errs.length === 0, JSON.stringify(off1) + ' ' + O.errs.join('|'));
  await O.ctx.close();
  const Pk = await mk(); allErrs.push(Pk.errs);
  const pk = await Pk.page.evaluate(async () => {
    const p = await (await fetch('offline-pack.json')).json(); const all = new Set(); p.groups.forEach(g => g.files.forEach(f => all.add(f[0])));
    const E = window.ctArchiveStage.encounters, need = new Set();
    Object.keys(E).filter(k => /^(arc9|exp):/.test(k)).forEach(k => {
      const e = E[k]; need.add(e.dir + e.bg); Object.keys(e.bosses).forEach(b => need.add(e.dir + e.bosses[b]));
      Object.keys(e.crew).forEach(id => Object.keys(e.crew[id]).forEach(x => { if (typeof e.crew[id][x] === 'string') need.add(e.crew[id][x].indexOf('/') !== -1 ? e.crew[id][x] : 'assets/battle/archive_depths/' + e.crew[id][x]); }));
    });
    const l = [...need]; return { need: l.length, missing: l.filter(f => !all.has(f)) };
  });
  check('every image the Arc IX and Expedition stages use is in the Offline & Sync pack (the essentials group)', pk.need > 30 && pk.missing.length === 0, JSON.stringify(pk));
  await Pk.ctx.close();
  const F2 = await mk({ serviceWorkers: 'allow' }); allErrs.push(F2.errs);
  await F2.page.reload({ waitUntil: 'load' }); await F2.page.waitForTimeout(3500);
  const ctl = await F2.page.evaluate(() => !!navigator.serviceWorker.controller);
  const sv = await F2.page.evaluate(() => window.ctOfflineSave('essentials'));
  await F2.ctx.setOffline(true);
  await F2.page.reload({ waitUntil: 'load' }); await F2.page.waitForFunction(() => !!window.__CT_BUILD__, null, { timeout: 30000 }).catch(() => {}); await F2.page.waitForTimeout(2500);
  const offAll = {};
  await enter9(F2.page); offAll.arc9 = await F2.page.evaluate(() => ({ stage: !!document.getElementById('ctArchStage'), boss: !!document.querySelector('#casBoss img') && document.querySelector('#casBoss img').naturalWidth > 100, fighting: game.inCombat === true }));
  for (const k of Object.keys(EXP)) { await enterX(F2.page, k); offAll[k] = await F2.page.evaluate(() => ({ stage: !!document.getElementById('ctArchStage'), boss: !!document.querySelector('#casBoss img') && document.querySelector('#casBoss img').naturalWidth > 100, fighting: game.inCombat === true })); }
  await shot(F2.page, 'E5-offline-after-pack');
  check('after an Offline & Sync download, with no connection and across a reload, the Arc IX stage and all eight Expedition stages load (worker in control: ' + ctl + ', saved ' + (sv && sv.done) + ')', ctl && sv && sv.failed === 0 && Object.keys(offAll).every(n => offAll[n].stage && offAll[n].boss && offAll[n].fighting) && F2.errs.length === 0, JSON.stringify(offAll) + ' ' + F2.errs.join('|'));
  await F2.ctx.close();

  // ================= 10. no errors anywhere =================
  const flat = [].concat.apply([], allErrs);
  check('no page errors or console errors across the fixture', flat.length === 0, flat.slice(0, 4).join(' | '));

  await browser.close();
  console.log(results.join('\n'));
  console.log('\n' + (results.length - failed) + '/' + results.length + ' checks passed');
  process.exit(failed ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
