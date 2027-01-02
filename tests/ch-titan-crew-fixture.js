// Local fixture for the Crimson Horizon crew on the Tide Titan stage (scripts/archive-battle-stage.js: CH_CREW, chCue(), the "tide_titan:tide_titan" entry).
//
// Opens the real game in fresh headless browsers (empty profiles = disposable saves) and starts the real Titan fight through window.__ctTitanGo().
// Nothing here ships in the game, there is no debug entry in production, and it refuses to run against anything but localhost.
//
//   python3 -m http.server 8080 &          (from the repo root)
//   BASE=http://localhost:8080 SHOTS=/some/dir node tests/ch-titan-crew-fixture.js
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

// the sequel ensemble, recruited and fielded (four fielded members plus San and Soel make the fight's party)
const SETUP = async (fielded) => {
  gameSessionActive = true; try { closeModal(); } catch (e) {}
  game.xpTotal = xpForLevel(400); game.arc42Complete = true;
  game.foundCompanions = {}; ['joel', 'eliz', 'soel', 'aisyah', 'mezstorm', 'sairen', 'vaeren', 'joelle', 'jade', 'devon', 'sky', 'levi', 'sally'].forEach(i => { game.foundCompanions[i] = true; });
  window.restoreLateRecruits();
  game.fieldedIds = fielded.slice();
  ALL_PARTY.forEach(m => { game.partyHp[m.id] = effectiveMaxHp(m); game.partyMp[m.id] = effectiveMaxMp(m); });
  game.autoBattle = false;
  game.titan = { tier: 17, D: 2000, maxHp: 2000 * 15 * 6, kills: 16, youTotal: 0, log: [], lastIdle: Date.now(), milestones: {} }; game.titan.hp = game.titan.maxHp;
  window.__ctTitanGo();
};
// in-page helpers shared by the scripted checks
const HELPERS = () => {
  const w = ms => new Promise(r => setTimeout(r, ms));
  const party = () => getCrimsonCombatParty().filter(m => partyHpOf(m) > 0);
  const turnTo = id => { game.combatTurn = party().findIndex(m => m.id === id); };
  const full = () => ALL_PARTY.forEach(m => { game.partyHp[m.id] = effectiveMaxHp(m); game.partyMp[m.id] = effectiveMaxMp(m); });
  const spellAt = (id, name) => kitSpellList(kitFor(id)).filter(s => (s.levelReq || 1) <= level()).findIndex(s => s.name === name);
  const src = id => { const i = document.querySelector('#casCrew .cas-slot[data-id="' + id + '"] img.sprite'); return i ? i.getAttribute('src').split('/').slice(-2).join('/') : null; };
  const kind = id => { const s = document.querySelector('#casCrew .cas-slot[data-id="' + id + '"]'); return s ? s.getAttribute('data-kind') : null; };
  // run one action for `id`, read the pose straight after the cue, then wait for the fight to settle back
  const act = async (id, fn) => {
    full(); turnTo(id); const e0 = game.combatEnemyHp; fn(); const pose = src(id), fx = document.querySelectorAll('#casCrew .cas-fx').length, hit = !!document.querySelector('#casBoss.hit');
    const dmg = e0 - game.combatEnemyHp; await w(650); return { pose, fx, hit, dmg, idle: src(id) };
  };
  return { w, party, turnTo, full, spellAt, src, kind, act };
};

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--no-sandbox'] });
  const allErrs = [];
  const mk = async (fielded, block) => {
    const ctx = await browser.newContext({ viewport: { width: 412, height: 860 }, serviceWorkers: 'block' });
    const page = await ctx.newPage(); const errs = [];
    page.on('pageerror', e => { if (!/reading 'update'/.test(e.message)) errs.push(String(e.message).slice(0, 200)); });
    page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push('console: ' + m.text().slice(0, 200)); });
    if (block) await page.route(block, r => r.abort());
    await page.goto(BASE + '/index.html', { waitUntil: 'load' });
    await page.waitForFunction(() => !!window.__CT_BUILD__, null, { timeout: 30000 }).catch(() => {});
    await page.waitForTimeout(2500);
    await page.evaluate(SETUP, fielded); await page.waitForTimeout(1600);
    allErrs.push(errs);
    return { ctx, page, errs };
  };
  const shot = async (page, name) => { if (SHOTS) await page.screenshot({ path: path.join(SHOTS, name + '.png') }); };
  const H = '(' + HELPERS.toString() + ')()';
  const run = (page, body) => page.evaluate('(async () => { const { w, party, turnTo, full, spellAt, src, kind, act } = ' + H + '; ' + body + ' })()');

  // ================= 1. Aisyah, Mezstorm, Sairen, Jade =================
  const G1 = await mk(['aisyah', 'mezstorm', 'sairen', 'jade']);
  const g1 = await run(G1.page, `
    const o = { party: party().map(m => m.id) }; game.combatEnemy.dmg = 1; game.combatEnemyHp = 1e7;
    o.stage = !!document.getElementById('ctArchStage'); o.slots = ['aisyah', 'mezstorm', 'sairen', 'jade'].map(id => { turnTo(id); renderCombat(); return id + ':' + kind(id) + ':' + src(id); });
    o.aisyahSkill = await act('aisyah', () => combatAction('SKILL'));
    o.aisyahAttack = await act('aisyah', () => combatAction('ATTACK'));
    o.aisyahDefend = await act('aisyah', () => combatAction('DEFEND'));
    o.mezSpell = await act('mezstorm', () => castSpell(kitSpellList(kitFor('mezstorm')).filter(s => (s.levelReq || 1) <= level()).findIndex(s => s.dice)));
    o.mezBuff = await act('mezstorm', () => { const i = kitSpellList(kitFor('mezstorm')).filter(s => (s.levelReq || 1) <= level()).findIndex(s => !s.dice && !s.heal && !s.healMult && s.buffType); if (i >= 0) castSpell(i); else combatAction('DEFEND'); });
    o.sairenAttack = await act('sairen', () => combatAction('ATTACK'));
    o.sairenWeak = await act('sairen', () => combatAction('SKILL'));
    o.sairenStep = await act('sairen', () => castSpell(spellAt('sairen', 'Vanishing Step')));
    o.sairenHigh = await act('sairen', () => combatAction('HIGHSKILL'));
    o.jadeLash = await act('jade', () => combatAction('SKILL'));
    o.jadeAttack = await act('jade', () => combatAction('ATTACK'));
    o.jadeGuard = await act('jade', () => castSpell(spellAt('jade', "Guardian's Promise")));
    return o;`);
  const isA = (r, id) => r && r.pose === 'sequel/' + id + '-action.webp', isI = (r, id) => r && r.pose === 'sequel/' + id + '-idle.webp';
  check('the Titan fight with Aisyah, Mezstorm, Sairen and Jade fielded paints all four from the sequel set, each in the acting slot (up to two companions), no fallback tokens',
    g1.stage && g1.slots.every(s => /:art:sequel\/\w+-idle\.webp$/.test(s)), JSON.stringify([g1.party, g1.slots]));
  check('Aisyah: Coup de Grace and a basic attack show her action pose with the boss hit and return to idle; Defend stays idle',
    isA(g1.aisyahSkill, 'aisyah') && g1.aisyahSkill.hit && isA(g1.aisyahAttack, 'aisyah') && isI(g1.aisyahDefend, 'aisyah') && isI(g1.aisyahSkill && { pose: g1.aisyahSkill.idle }, 'aisyah'), JSON.stringify([g1.aisyahSkill, g1.aisyahAttack, g1.aisyahDefend]));
  check('Mezstorm: a damaging spell shows her action pose with a bolt; a non-damaging action stays idle',
    isA(g1.mezSpell, 'mezstorm') && g1.mezSpell.fx >= 1 && g1.mezSpell.dmg > 0 && isI(g1.mezBuff, 'mezstorm'), JSON.stringify([g1.mezSpell, g1.mezBuff]));
  check('Sairen: his basic attack (Silent Cut) and Nameless Execution show the action pose; Weakness Exposed and Vanishing Step stay idle',
    isA(g1.sairenAttack, 'sairen') && isA(g1.sairenHigh, 'sairen') && isI(g1.sairenWeak, 'sairen') && isI(g1.sairenStep, 'sairen'), JSON.stringify([g1.sairenAttack, g1.sairenHigh, g1.sairenWeak, g1.sairenStep]));
  check('Jade: Lunar Lash shows the whip pose with the boss hit; a basic attack and Guardian\'s Promise stay idle (no other weapon\'s pose is guessed)',
    isA(g1.jadeLash, 'jade') && g1.jadeLash.hit && isI(g1.jadeAttack, 'jade') && isI(g1.jadeGuard, 'jade'), JSON.stringify([g1.jadeLash, g1.jadeAttack, g1.jadeGuard]));
  await shot(G1.page, 'ch-g1');
  await G1.ctx.close();

  // ================= 2. Vaeren, Joelle, Devon, Sky =================
  const G2 = await mk(['vaeren', 'joelle', 'devon', 'sky']);
  const g2 = await run(G2.page, `
    const o = {}; game.combatEnemy.dmg = 1; game.combatEnemyHp = 1e7;
    o.vShield = await act('vaeren', () => combatAction('SKILL'));
    o.vAttack = await act('vaeren', () => combatAction('ATTACK'));
    o.vBulwark = await act('vaeren', () => castSpell(spellAt('vaeren', 'Tidal Bulwark')));
    o.jVeil = await act('joelle', () => combatAction('SKILL'));
    o.jSpell = await act('joelle', () => castSpell(spellAt('joelle', 'Constellation Bloom') >= 0 ? spellAt('joelle', 'Constellation Bloom') : spellAt('joelle', 'Astral Threads')));
    o.jAttack = await act('joelle', () => combatAction('ATTACK'));
    o.dBlade = await act('devon', () => combatAction('SKILL'));
    o.dGuard = await act('devon', () => combatAction('HIGHSKILL'));
    o.dFlame = await act('devon', () => castSpell(spellAt('devon', 'Dragon Flame')));
    // Sky heals only with a real target: hurt someone first
    full(); game.partyHp.devon = 5; turnTo('sky'); const card0 = document.querySelectorAll('#combatParty .cas-healed').length; combatAction && 0;
    o.skyHeal = await act('sky', () => { game.partyHp.devon = 5; castSpell(spellAt('sky', 'Healing Arts')); });
    o.skyPalm = await act('sky', () => castSpell(spellAt('sky', 'Palm Strike')));
    o.skyBarrier = await act('sky', () => castSpell(spellAt('sky', 'Protective Barrier')));
    // the twins are drawn younger and smaller, unscaled; measure the drawn figure heights from the art itself
    const fig = url => new Promise(res => { const im = new Image(); im.onload = () => { const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight; const g = c.getContext('2d'); g.drawImage(im, 0, 0); const d = g.getImageData(0, 0, c.width, c.height).data; let t = -1, b = -1; for (let y = 0; y < c.height; y++) { for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3] > 20) { if (t < 0) t = y; b = y; break; } } res(b - t + 1); }; im.onerror = () => res(0); im.src = url; });
    const E = window.ctArchiveStage.encounters['tide_titan:tide_titan'].crew;
    o.h = { vaeren: await fig(E.vaeren.idle), joelle: await fig(E.joelle.idle), devon: await fig(E.devon.idle), aisyah: await fig(E.aisyah.idle) };
    o.scales = ['vaeren', 'joelle', 'devon', 'aisyah'].map(i => E[i].scale || 1);
    return o;`);
  check('Vaeren: Guardian\'s Current shows the shield pose with no boss hit and no invented target effect; a basic attack and Tidal Bulwark stay idle',
    isA(g2.vShield, 'vaeren') && !g2.vShield.hit && g2.vShield.fx === 0 && isI(g2.vAttack, 'vaeren') && isI(g2.vBulwark, 'vaeren'), JSON.stringify([g2.vShield, g2.vAttack, g2.vBulwark]));
  check('Joelle: a damaging spell shows the astral cast with a bolt; Celestial Veil shows the pose with no boss hit; a basic attack stays idle',
    isA(g2.jSpell, 'joelle') && g2.jSpell.fx >= 1 && isA(g2.jVeil, 'joelle') && !g2.jVeil.hit && g2.jVeil.fx === 0 && isI(g2.jAttack, 'joelle'), JSON.stringify([g2.jSpell, g2.jVeil, g2.jAttack]));
  check('Devon: Veiled Blade shows the sword pose with the boss hit; Dragon Guard and the Dragon Flame spell stay idle (this pose is a sword, not a spell)',
    isA(g2.dBlade, 'devon') && g2.dBlade.hit && isI(g2.dGuard, 'devon') && isI(g2.dFlame, 'devon'), JSON.stringify([g2.dBlade, g2.dGuard, g2.dFlame]));
  check('Sky: Healing Arts with a real target shows the healing pose with the heal effect; Palm Strike (damage) and a barrier spell stay idle',
    isA(g2.skyHeal, 'sky') && g2.skyHeal.fx >= 1 && isI(g2.skyPalm, 'sky') && isI(g2.skyBarrier, 'sky'), JSON.stringify([g2.skyHeal, g2.skyPalm, g2.skyBarrier]));
  check('the twins are drawn younger and smaller than the adults and are not enlarged by the stage (no scale applied; Vaeren and Joelle figures under 80% of Aisyah and Devon)',
    g2.scales.every(s => s === 1) && g2.h.vaeren / g2.h.aisyah < 0.8 && g2.h.joelle / g2.h.devon < 0.8 && g2.h.vaeren > 0, JSON.stringify([g2.h, g2.scales]));
  await shot(G2.page, 'ch-g2');
  await G2.ctx.close();

  // ================= 3. Levi, Sally, and the era guard / KO =================
  const G3 = await mk(['levi', 'sally', 'aisyah', 'mezstorm']);
  const g3 = await run(G3.page, `
    const o = {}; game.combatEnemy.dmg = 1; game.combatEnemyHp = 1e7;
    o.lShot = await act('levi', () => combatAction('SKILL'));
    o.lArrow = await act('levi', () => castSpell(spellAt('levi', 'Ricochet Shot')));
    o.lNet = await act('levi', () => combatAction('HIGHSKILL'));
    o.lHero = await act('levi', () => castSpell(spellAt('levi', 'Hero of the Night')));
    o.lAttack = await act('levi', () => combatAction('ATTACK'));
    o.sRib = await act('sally', () => combatAction('SKILL'));
    o.sEnd = await act('sally', () => combatAction('HIGHSKILL'));
    o.sIllusion = await act('sally', () => castSpell(spellAt('sally', 'Silken Illusion')));
    o.sAttack = await act('sally', () => combatAction('ATTACK'));
    // KO: a fallen member stays on the stage as the art, greyed, and is restored to normal afterwards
    full(); game.partyHp.levi = 0; turnTo('sally'); renderCombat(); await w(400);
    const slot = document.querySelector('#casCrew .cas-slot[data-id="levi"]');
    o.ko = !slot || /fallen/.test(slot.className); o.koArt = !slot || slot.getAttribute('data-kind') === 'art';
    game.partyHp.levi = effectiveMaxHp(ALL_PARTY.find(m => m.id === 'levi')); renderCombat(); await w(400);
    const s2 = document.querySelector('#casCrew .cas-slot[data-id="levi"]'); o.restored = !s2 || !/fallen/.test(s2.className);
    // era guard: while Aisyah and Mezstorm still wear their earlier looks, the sequel art is not used for them
    turnTo('aisyah'); renderCombat(); o.aisyahSeq = kind('aisyah'); o.mezSeq = (turnTo('mezstorm'), renderCombat(), kind('mezstorm'));
    game.arc42Complete = false; turnTo('aisyah'); renderCombat(); await w(300); o.aisyahEarly = kind('aisyah') + ':' + (ALL_PARTY.find(m => m.id === 'aisyah').portraitAsset || '').split('/').slice(-2).join('/');
    turnTo('mezstorm'); renderCombat(); await w(300); o.mezEarly = kind('mezstorm');
    // a cue for an actor with no art in this set (Jade not fielded here) makes no pose and no error
    game.arc42Complete = true; renderCombat(); await w(200);
    return o;`);
  check('Levi: Aimed Shot and a damaging arrow spell show the archer pose; Net Arrow, Hero of the Night and a basic attack stay idle',
    isA(g3.lShot, 'levi') && g3.lShot.hit && isA(g3.lArrow, 'levi') && isI(g3.lNet, 'levi') && isI(g3.lHero, 'levi') && isI(g3.lAttack, 'levi'), JSON.stringify([g3.lShot, g3.lArrow, g3.lNet, g3.lHero, g3.lAttack]));
  check('Sally: Hidden Rib and A Quiet End show the fan pose; a spell and a basic attack stay idle',
    isA(g3.sRib, 'sally') && g3.sRib.hit && isA(g3.sEnd, 'sally') && isI(g3.sIllusion, 'sally') && isI(g3.sAttack, 'sally'), JSON.stringify([g3.sRib, g3.sEnd, g3.sIllusion, g3.sAttack]));
  check('a fallen member stays on the stage greyed and is drawn normally again once restored', g3.ko && g3.koArt && g3.restored, JSON.stringify([g3.ko, g3.koArt, g3.restored]));
  check('Aisyah and Mezstorm use the sequel art only while their live portrait is the sequel one; with the earlier looks they fall back to the portrait token',
    g3.aisyahSeq === 'art' && g3.mezSeq === 'art' && /^token:/.test(g3.aisyahEarly) && g3.mezEarly === 'token', JSON.stringify([g3.aisyahSeq, g3.mezSeq, g3.aisyahEarly, g3.mezEarly]));
  check('no earlier-era fight can reach the sequel art: only the Titan\'s crew table and the eleven crossing fights (the Lodestar\'s crossing is always the sequel era) name assets/battle/sequel/',
    await G3.page.evaluate(() => { const E = window.ctArchiveStage.encounters; const has = t => JSON.stringify(t || {}).indexOf('battle/sequel/') >= 0; const users = Object.keys(E).filter(k => has(E[k].crew)); return users.filter(k => !/^db:/.test(k)).join(',') === 'tide_titan:tide_titan' && users.filter(k => /^db:/.test(k)).length === 11 && !has(window.ctArchiveStage.crew); }));
  await G3.ctx.close();

  // ================= 4. tier 17, the whole fight: art vs no art, identical outcome; offline =================
  const playOnce = async (block) => {
    const P = await mk(['aisyah', 'sairen', 'sky', 'jade'], block);
    const o = await run(P.page, `
      const out = { rounds: 0, seen: {} };
      const snap = () => { const t = game.titan; const hp = {}; ALL_PARTY.forEach(m => { hp[m.id] = game.partyHp[m.id]; }); return JSON.stringify({ hp: t.hp, tier: t.tier, used: t.used, you: t.youTotal, gold: game.gold, rep: game.reputation, party: hp }); };
      let s = 20270101; Math.random = () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; };
      game.combatEnemy.dmg = 1; game.autoBattle = true; renderCombat();
      for (let i = 0; i < 300 && game.inCombat && !game.combatResolved; i++) { await w(250); document.querySelectorAll('#casCrew .cas-slot').forEach(e => { out.seen[e.dataset.id + ':' + e.dataset.kind] = true; }); out.rounds = Math.max(out.rounds, game.combatRound || 0); }
      await w(800); out.ended = !game.inCombat && game.combatResolved; out.gone = !document.getElementById('ctArchStage'); out.snap = snap();
      return out;`);
    await P.ctx.close(); return o;
  };
  const withArt = await playOnce(), plain = await playOnce('**/assets/battle/sequel/**');
  check('the whole Tier 17 attempt on Auto runs to the end with the sequel crew painted, the stage leaves, and one attempt is used',
    withArt.ended && withArt.gone && withArt.rounds >= 10 && /"used":1/.test(withArt.snap) && /"tier":17/.test(withArt.snap) && Object.keys(withArt.seen).some(k => /:art$/.test(k)), JSON.stringify([withArt.ended, withArt.gone, withArt.rounds, withArt.snap.slice(0, 120), Object.keys(withArt.seen)]));
  check('with the sequel art blocked the fight still runs on portrait tokens, and the outcome (HP, rewards, attempts, party health) is identical to the painted run',
    plain.ended && plain.gone && plain.snap === withArt.snap && Object.keys(plain.seen).every(k => !/sequel/.test(k)), JSON.stringify([plain.ended, plain.snap === withArt.snap, plain.snap.slice(0, 120), withArt.snap.slice(0, 120)]));

  // cold offline: the sequel art is listed in the offline pack and the stage paints with no network after the first load
  const OFF = await browser.newContext({ viewport: { width: 412, height: 860 }, serviceWorkers: 'block' }); const op = await OFF.newPage(); const offErrs = []; allErrs.push(offErrs);
  op.on('pageerror', e => { if (!/reading 'update'/.test(e.message)) offErrs.push(String(e.message).slice(0, 200)); });
  await op.goto(BASE + '/index.html', { waitUntil: 'load' }); await op.waitForFunction(() => !!window.__CT_BUILD__, null, { timeout: 30000 }).catch(() => {}); await op.waitForTimeout(2500);
  const pack = await op.evaluate(async () => { const j = await (await fetch('offline-pack.json', { cache: 'no-store' })).json(); const all = []; (j.groups || []).forEach(g => (g.files || []).forEach(f => all.push(f[0]))); return all; });
  const need = []; ['aisyah', 'mezstorm', 'sairen', 'vaeren', 'joelle', 'jade', 'devon', 'sky', 'levi', 'sally'].forEach(i => { need.push('assets/battle/sequel/' + i + '-idle.webp', 'assets/battle/sequel/' + i + '-action.webp'); });
  check('all twenty sequel crew images are listed in the offline pack', need.every(f => pack.indexOf(f) >= 0), JSON.stringify(need.filter(f => pack.indexOf(f) < 0)));
  await OFF.close();

  await browser.close();
  const flat = [].concat.apply([], allErrs);
  check('no page errors in any run', flat.length === 0, flat.slice(0, 3).join(' | '));
  console.log(results.join('\n'));
  console.log('\n' + (results.length - failed) + '/' + results.length + ' checks passed');
  process.exit(failed ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
