// Local fixture for Settings > "Painted battle stages" (scripts/archive-battle-stage.js): by default the Arc I story fights are painted the first time only;
// set to "Also on rematches" (a per-device choice, never in the save) the stage also shows on the fights that can be fought again:
//   the Arc I guardian rematches, the final fight's rematch (its own kind, final_rematch), and the Arc IV rival challenges against Robin and Jeff (harbor fights).
//
// It opens the real game in fresh headless browsers (empty profiles, disposable saves) and starts each fight through the game's own entries
// (startGuardianRematch / startFinalRematch / startHarborFight + the Challenge button). Nothing here ships in the game and there is no debug entry in
// production. It refuses to run against anything but localhost.
//
//   python3 -m http.server 8080 &          (from the repo root)
//   BASE=http://localhost:8080 SHOTS=/some/dir node tests/painted-rematch-fixture.js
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
  wreck_warden:    { port: 'malacca',   lv: 5,  found: [],                                                       chap: 6,  loc: 'malacca',        temp: true,  boss: 'wreck-warden.webp',    bg: 'wreck-warden-background' },
  storm_idol:      { port: 'bangkok',   lv: 20, found: ['joel', 'aisyah', 'eliz'],                                chap: 18, loc: 'bangkok',                        boss: 'storm-idol.webp',      bg: 'storm-idol-background' },
  drowned_admiral: { final: true,       lv: 35, found: ['joel', 'aisyah', 'eliz', 'mezstorm', 'senedra', 'zaki'], chap: 23, loc: 'drowned_passage',                boss: 'drowned-admiral.webp', bg: 'drowned-admiral-background' }
};
// the save for an Arc I fight (copied from the Arc I fixture): a.rematch true = the guardian / the final fight has been cleared before
const OPEN = async (a) => {
  const F = a.F, w = ms => new Promise(r => setTimeout(r, ms));
  try { closeModal(); } catch (e) {}
  gameSessionActive = true; game.inCombat = false; game.combatResolved = true; game.combatPartyOverride = null; try { exitBattleToPort(); } catch (e) {} await w(150);
  game.xpTotal = xpForLevel(F.lv); game.location = F.loc; game.foundCompanions = {}; F.found.forEach(i => { game.foundCompanions[i] = true; });
  game.storyQuestProgress = {}; [['joel', 2], ['aisyah', 3], ['eliz', 4], ['mezstorm', 5], ['senedra', 6], ['zaki', 7]].forEach(q => { if (F.found.indexOf(q[0]) !== -1) game.storyQuestProgress[q[1]] = true; });
  game.clearedGuardians = {}; game.finalCleared = false; game.comicProgress = {}; for (let i = 1; i <= F.chap; i++) game.comicProgress[i] = true;
  game.temporaryCrew = F.temp ? [{ id: 't1', name: 'Hired Hand' }] : []; if (F.temp) game.malaccaPrepStep = 3;
  game.fieldedIds = ['san'].concat(F.found).concat(F.lv >= 10 ? ['soel'] : []);
  if (a.rematch) { if (F.final) game.finalCleared = true; else game.clearedGuardians[F.key] = true; }
  ALL_PARTY.forEach(m => { game.partyHp[m.id] = effectiveMaxHp(m); game.partyMp[m.id] = effectiveMaxMp(m); });
  game.autoBattle = false; try { window.ctAchievementPopups && window.ctAchievementPopups.clear(); } catch (e) {}
  return true;
};
const PRESS = async (a) => {
  const F = a.F, w = ms => new Promise(r => setTimeout(r, ms));
  if (a.rematch) { if (F.final) startFinalRematch(); else startGuardianRematch(F.port); } else if (F.final) startFinalFight(); else startGuardianFight(F.port);
  await w(300);
  const btn = [...document.querySelectorAll('#modalButtons button')].find(b => /Challenge|Go/.test(b.textContent));
  if (!btn) return { btn: false };
  btn.click(); await w(1500);
  try { window.ctAchievementPopups && window.ctAchievementPopups.clear(); closeModal(); } catch (e) {}
  return { btn: true };
};
// the Arc IV rival challenge (Robin or Jeff), through the game's own harbor fight entry; Arc IV chapter 19 read, rival not captured
const RIVAL = async (a) => {
  const w = ms => new Promise(r => setTimeout(r, ms));
  try { closeModal(); } catch (e) {}
  gameSessionActive = true; game.inCombat = false; game.combatResolved = true; try { exitBattleToPort(); } catch (e) {} await w(150);
  game.xpTotal = xpForLevel(70); game.location = 'fair_tide'; game.foundCompanions = { joel: true, aisyah: true, eliz: true, mezstorm: true }; game.temporaryCrew = [];
  game.fieldedIds = ['san', 'joel', 'aisyah', 'eliz', 'soel']; game.comicProgress4 = { 19: true };
  ALL_PARTY.forEach(m => { game.partyHp[m.id] = effectiveMaxHp(m); game.partyMp[m.id] = effectiveMaxMp(m); });
  try { window.ctAchievementPopups && window.ctAchievementPopups.clear(); } catch (e) {}
  startHarborFight(a.key); await w(1500);
  return { inCombat: game.inCombat };
};
const LAYOUT = () => {
  const e = game.combatEnemy || {}, de = document.documentElement, st = document.getElementById('ctArchStage');
  const s = st && st.getBoundingClientRect(), party = document.getElementById('combatParty').getBoundingClientRect(), actions = document.getElementById('combatActions').getBoundingClientRect();
  return { kind: e.kind, key: e.key, inCombat: game.inCombat, stage: !!st, bg: st ? st.style.backgroundImage : '', ratio: s ? +(s.width / s.height).toFixed(2) : 0, noX: de.scrollWidth <= window.innerWidth,
    above: !!s && s.bottom <= party.top + 1 && party.bottom <= actions.top + 1, buttons: document.querySelectorAll('#combatActions button').length, art: !!document.getElementById('enemyArt'),
    boss: (document.querySelector('#casBoss img') || {}).src ? document.querySelector('#casBoss img').src.split('/').pop() : null, n: document.querySelectorAll('#casBoss img').length, stages: document.querySelectorAll('#ctArchStage').length };
};
const SEED = () => { let s = 20270105; Math.random = () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; }; };
const SETTING = (on) => { localStorage.setItem('ct_painted_rematches', on ? '1' : '0'); };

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
  const fight = async (page, name, rematch) => { const F = Object.assign({ key: name }, FIGHTS[name]); await page.evaluate(OPEN, { F: F, rematch: rematch }); await page.evaluate(PRESS, { F: F, rematch: rematch }); return page.evaluate(LAYOUT); };

  // ================= 1. the default: story fights the first time only; rematches keep the original screen =================
  const D = await mk(); allErrs.push(D.errs);
  const def = {};
  def.first = await fight(D.page, 'wreck_warden', false);
  def.ww = await fight(D.page, 'wreck_warden', true);
  def.si = await fight(D.page, 'storm_idol', true);
  def.fin = await fight(D.page, 'drowned_admiral', true);
  await D.page.evaluate(RIVAL, { key: 'robin' }); def.robin = await D.page.evaluate(LAYOUT);
  await D.page.evaluate(RIVAL, { key: 'jeff' }); def.jeff = await D.page.evaluate(LAYOUT);
  const sel0 = await D.page.evaluate(() => ({ stored: localStorage.getItem('ct_painted_rematches') }));
  check('default (nothing chosen): the first Wreck Warden fight is painted; its rematch, the Storm Idol rematch, the final rematch and the Robin and Jeff rival challenges keep the original screen (fights run)',
    def.first.stage && def.first.boss === 'wreck-warden.webp' && sel0.stored === null && [def.ww, def.si, def.fin, def.robin, def.jeff].every(l => l.inCombat && !l.stage && l.art) && def.fin.kind === 'final_rematch' && def.robin.kind === 'harbor' && def.robin.key === 'robin', JSON.stringify(def));
  await D.ctx.close();

  // ================= 2. the Settings control, and its choice taking effect without a reload =================
  const S = await mk(); allErrs.push(S.errs);
  const ui = await S.page.evaluate(async () => {
    const w = ms => new Promise(r => setTimeout(r, ms)); const o = {};
    gameSessionActive = true; showSettings(); await w(300);
    const sel = document.getElementById('ctPaintedStageSelect'), motion = document.getElementById('ctMotionSelect');
    o.present = !!sel; o.label = !!document.querySelector('label[for="ctPaintedStageSelect"]'); o.value0 = sel && sel.value; o.options = sel ? [...sel.options].map(x => x.textContent) : [];
    o.afterMotion = !!(sel && motion && (function () { let n = motion.nextElementSibling; for (let i = 0; i < 4 && n; i++, n = n.nextElementSibling) if (n === sel) return true; return false; })());
    o.once = document.querySelectorAll('#ctPaintedStageSelect').length === 1;
    showSettings(); await w(200); o.stillOnce = document.querySelectorAll('#ctPaintedStageSelect').length === 1;   // opening Settings again does not add a second one
    const s2 = document.getElementById('ctPaintedStageSelect'); s2.value = '1'; s2.dispatchEvent(new Event('change')); o.stored1 = localStorage.getItem('ct_painted_rematches');
    showSettings(); await w(200); o.value1 = document.getElementById('ctPaintedStageSelect').value;
    return o;
  });
  check('Settings shows "Painted battle stages" (default: first time only) under Motion, once even if Settings is opened again; choosing "Also on rematches" stores 1 on this device and the picker shows it when Settings is opened again',
    ui.present && ui.label && ui.value0 === '0' && ui.options.length === 2 && ui.afterMotion && ui.once && ui.stillOnce && ui.stored1 === '1' && ui.value1 === '1', JSON.stringify(ui));
  await shot(S.page, 'R1-settings');
  const on = {};
  on.ww = await fight(S.page, 'wreck_warden', true); await shot(S.page, 'R2-wreck-warden-rematch');
  on.si = await fight(S.page, 'storm_idol', true);
  on.fin = await fight(S.page, 'drowned_admiral', true); await shot(S.page, 'R3-final-rematch');
  await S.page.evaluate(RIVAL, { key: 'robin' }); on.robin = await S.page.evaluate(LAYOUT); await shot(S.page, 'R4-robin-challenge');
  await S.page.evaluate(RIVAL, { key: 'jeff' }); on.jeff = await S.page.evaluate(LAYOUT);
  const lay = (l, boss, bg) => l.inCombat && l.stage && l.stages === 1 && l.n === 1 && l.boss === boss && (!bg || l.bg.indexOf(bg) !== -1) && l.ratio > 1.7 && l.ratio < 1.85 && l.noX && l.above && l.buttons >= 5 && l.art;
  check('with "Also on rematches": the Wreck Warden and Storm Idol rematches, the final rematch and the Robin and Jeff rival challenges show their painted stages (their own painting and arena, 16:9, above the roster and controls, every control there, no sideways scroll, one stage only)',
    lay(on.ww, 'wreck-warden.webp', 'wreck-warden-background') && lay(on.si, 'storm-idol.webp', 'storm-idol-background') && lay(on.fin, 'drowned-admiral.webp', 'drowned-admiral-background') && on.fin.kind === 'final_rematch'
    && lay(on.robin, 'robin-enforcers.webp', 'contract-deck-background') && lay(on.jeff, 'jeff-crew.webp', 'night-raid-shore-background'), JSON.stringify(on));
  // the first-time fight is still painted, and other fights are not
  const more = await S.page.evaluate(async () => {
    const w = ms => new Promise(r => setTimeout(r, ms)); const o = {};
    const e = (n) => ({ name: n, icon: '⚔️', hp: 200, dmg: 9, xp: 5, gold: 5, desc: 'x' });
    const done = async () => { game.inCombat = false; game.combatResolved = true; try { exitBattleToPort(); } catch (er) {} await w(150); };
    await done();
    startCombat({ kind: 'harbor', key: 'bilge_rat', enemy: e('Bilge Rat') }); await w(900); o.mob = game.inCombat && !document.getElementById('ctArchStage'); await done();
    startCombat({ kind: 'harbor', key: 'dock_thief', enemy: e('Dock Thief') }); await w(900); o.thief = game.inCombat && !document.getElementById('ctArchStage'); await done();
    startCombat({ kind: 'final_rematch', key: 'someone_else', enemy: e('The Drowned Admiral') }); await w(900); o.otherFinal = game.inCombat && !document.getElementById('ctArchStage'); await done();
    startCombat({ kind: 'guardian', key: 'not_a_guardian', enemy: e('The Wreck Warden') }); await w(900); o.otherGuardian = game.inCombat && !document.getElementById('ctArchStage'); await done();
    startCombat({ kind: 'harbor', key: 'robin_2', enemy: e('Robin C. & His Enforcers') }); await w(900); o.nameOnly = game.inCombat && !document.getElementById('ctArchStage'); await done();
    return o;
  });
  check('with the option on, nothing else changes: ordinary harbor fights (Bilge Rat, Dock Thief), another final-rematch key, an unknown guardian key and a look-alike Robin key keep the original screen', more.mob && more.thief && more.otherFinal && more.otherGuardian && more.nameOnly, JSON.stringify(more));
  // turned off again, with no reload: the rematches go back to the original screen
  await S.page.evaluate(() => { const s = document.getElementById('ctPaintedStageSelect') || (showSettings(), document.getElementById('ctPaintedStageSelect')); s.value = '0'; s.dispatchEvent(new Event('change')); });
  const off = {}; off.ww = await fight(S.page, 'wreck_warden', true); await S.page.evaluate(RIVAL, { key: 'robin' }); off.robin = await S.page.evaluate(LAYOUT); off.first = await fight(S.page, 'wreck_warden', false);
  check('switched back to "First time only" (no reload): the rematch and the Robin challenge keep the original screen again, and the first-time Wreck Warden fight is still painted', !off.ww.stage && off.ww.inCombat && !off.robin.stage && off.robin.inCombat && off.first.stage && off.first.boss === 'wreck-warden.webp', JSON.stringify(off));
  // the choice survives a reload, and lives on the device, not in the save
  await S.page.evaluate(() => { localStorage.setItem('ct_painted_rematches', '1'); });
  await S.page.reload({ waitUntil: 'load' }); await S.page.waitForFunction(() => !!window.__CT_BUILD__, null, { timeout: 30000 }).catch(() => {}); await S.page.waitForTimeout(2500);
  const rl = await fight(S.page, 'wreck_warden', true);
  const inSave = await S.page.evaluate(() => { let leak = false; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k !== 'ct_painted_rematches' && /painted_rematches|ctPaintedStage/.test(String(localStorage.getItem(k)))) leak = true; } try { saveGameQuiet(); } catch (e) {} for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k !== 'ct_painted_rematches' && /painted_rematches|ctPaintedStage/.test(String(localStorage.getItem(k)))) leak = true; } return { leak: leak, inGame: /painted_rematches|ctPaintedStage/.test(JSON.stringify(game)) }; });
  check('the choice survives a reload (a rematch is painted right after) and is a per-device preference: nothing about it is in the save or the game state', rl.stage && rl.boss === 'wreck-warden.webp' && !inSave.leak && !inSave.inGame, JSON.stringify([rl.stage, inSave]));
  await S.ctx.close();

  // ================= 3. a rematch plays the same with or without the stage; missing art; poses =================
  const run = async (block) => {
    const X = await mk({}, block); allErrs.push(X.errs);
    await X.page.evaluate(SETTING, true);
    const F = Object.assign({ key: 'wreck_warden' }, FIGHTS.wreck_warden);
    await X.page.evaluate(OPEN, { F: F, rematch: true }); await X.page.evaluate(SEED); await X.page.evaluate(PRESS, { F: F, rematch: true });
    const r = await X.page.evaluate(async () => {
      const w = ms => new Promise(r => setTimeout(r, ms));
      let actions = 0, saw = false; const si = (id, n) => kitSpellList(kitFor(id)).filter(s => (s.levelReq || 1) <= level()).findIndex(s => s.name === n);
      for (let g = 0; g < 400 && game.inCombat && !game.combatResolved; g++) {
        const party = getCrimsonCombatParty().filter(m => partyHpOf(m) > 0), actor = party[game.combatTurn]; if (!actor) break;
        if (document.getElementById('ctArchStage')) saw = true;
        ALL_PARTY.forEach(m => { game.partyHp[m.id] = Math.max(game.partyHp[m.id], Math.round(effectiveMaxHp(m) * 0.9)); game.partyMp[m.id] = effectiveMaxMp(m); });
        actions++; if (actor.id === 'san') castSpell(si('san', 'Magic Missile') >= 0 ? si('san', 'Magic Missile') : 0); else combatAction('ATTACK'); await w(3);
      }
      await w(700); try { window.ctAchievementPopups && window.ctAchievementPopups.clear(); closeModal(); } catch (e) {}
      return { actions: actions, saw: saw, gone: !document.getElementById('ctArchStage'), snap: { gold: game.gold, xp: game.xpTotal, rep: game.reputation, cl: JSON.stringify(game.clearedGuardians), found: Object.keys(game.foundCompanions).sort().join(), resolved: game.combatResolved, inCombat: game.inCombat, round: game.combatRound } };
    });
    await X.ctx.close(); return r;
  };
  const rp = await run(null), rb = await run('**/archive-battle-stage.js');
  check('a painted Wreck Warden rematch plays exactly like the plain one (same actions, rewards, XP, renown, cleared flags; seeded); the stage was up and is gone at the end (' + rp.actions + ' actions)', JSON.stringify(rp.snap) === JSON.stringify(rb.snap) && rp.actions === rb.actions && rp.snap.resolved && rp.saw && rp.gone && !rb.saw, 'painted=' + JSON.stringify(rp.snap) + ' | plain=' + JSON.stringify(rb.snap));
  const Mi = await mk({}, '**/arc1/wreck-warden.webp'); allErrs.push(Mi.errs);
  await Mi.page.evaluate(SETTING, true);
  const mi = await fight(Mi.page, 'wreck_warden', true);
  check('if a rematch\'s painting is missing the original screen and controls stay and the fight runs', mi.inCombat && !mi.stage && mi.art && mi.buttons >= 5, JSON.stringify(mi));
  await Mi.ctx.close();
  const Po = await mk(); allErrs.push(Po.errs);
  await Po.page.evaluate(SETTING, true);
  await fight(Po.page, 'storm_idol', true);
  const po = await Po.page.evaluate(async () => {
    const w = ms => new Promise(r => setTimeout(r, ms)); const o = {};
    const party = () => getCrimsonCombatParty().filter(m => partyHpOf(m) > 0); game.combatTurn = party().findIndex(m => m.id === 'san'); ALL_PARTY.forEach(m => { game.partyMp[m.id] = effectiveMaxMp(m); game.partyHp[m.id] = effectiveMaxHp(m); }); const si = n => kitSpellList(kitFor('san')).filter(x => (x.levelReq || 1) <= level()).findIndex(x => x.name === n); castSpell(si('Magic Missile') >= 0 ? si('Magic Missile') : 0);
    const el = document.querySelector('#casCrew .cas-slot[data-id="san"] img.sprite'); o.pose = !!el && /arc1\/san-action/.test(el.getAttribute('src'));
    await w(520); o.back = (document.querySelector('#casCrew .cas-slot[data-id="san"] img.sprite') || { getAttribute: () => '' }).getAttribute('src').indexOf('san-idle') !== -1;
    return o;
  });
  check('a rematch pose follows a real action just like the first fight (San\'s damaging cast, early-era art), then returns to idle', po.pose && po.back, JSON.stringify(po));
  await Po.ctx.close();

  const flat = [].concat.apply([], allErrs);
  check('no page errors or console errors across the fixture', flat.length === 0, flat.slice(0, 4).join(' | '));
  await browser.close();
  console.log(results.join('\n'));
  console.log('\n' + (results.length - failed) + '/' + results.length + ' checks passed');
  process.exit(failed ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
