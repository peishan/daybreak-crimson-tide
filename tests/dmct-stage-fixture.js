// Local fixture for the painted stages of the original Daybreak crossing (scripts/archive-battle-stage.js, the 'db:*' entries and the chapter 134 allies strip;
// scripts/daybreak-allies.js for the ally cue).
//
// It opens the real game in fresh headless browsers (empty profiles, so disposable saves) and enters each of the eleven story fights the way a player does: the
// chapter's objective window and its fight button (scripts/daybreak-story.js), the real raid entry and combat engine, the real victory bookkeeping. The harness
// only does what a player does with time: it sets the save up (level, ship, crew, the story read up to the chapter) and lowers the enemy's HP so the engine resolves
// the win. Nothing here ships in the game, there is no debug entry in production, it refuses to run against anything but localhost and never reads or writes
// anybody's real save or Gist.
//
//   python3 -m http.server 8080 &          (from the repo root)
//   BASE=http://localhost:8080 SHOTS=/some/dir node tests/dmct-stage-fixture.js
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

// chapter, raid id (also the enemy key), encounter id, arena, boss
const FIGHTS = [
  [9,   'db_boss_cursed_catacombs',        'db_cursed_catacombs',  'catacombs-background.webp',            'bone-tyrant.webp'],
  [22,  'db_boss_abyssal_depths',          'db_abyssal_depths',    'abyssal-depths-background.webp',       'abyssal-leviathan.webp'],
  [31,  'db_boss_the_astral_maelstrom',    'db_astral_maelstrom',  'astral-verge-background.webp',         'astral-devourer.webp'],
  [37,  'db_boss_infernal_crucible',       'db_infernal_crucible', 'crucible-background.webp',             'infernal-tyrant.webp'],
  [43,  'db_boss_the_shattered_veil',      'db_shattered_veil',    'shattered-veil-background.webp',       'veilshaper.webp'],
  [48,  'db_boss_dragon_s_maw',            'db_dragons_maw',       'dragons-maw-background.webp',          'elder-dragon.webp'],
  [59,  'db_boss_gatehouse_stronghold',    'db_gatehouse',         'gatehouse-background.webp',            'last-guard.webp'],
  [67,  'db_boss_ashfall_market',          'db_ashfall_market',    'ashfall-market-background.webp',       'scavenger-king.webp'],
  [96,  'db_boss_the_drowned_ledger',      'db_drowned_ledger',    'drowned-ledger-background.webp',       'pale-lurker.webp'],
  [107, 'db_boss_the_stonecutters_terrace', 'db_stonecutters',     'stonecutters-terrace-background.webp', 'terrace-guardian.webp'],
  [134, 'db_boss_the_woodland_crossing',   'db_woodland_crossing', 'woodland-crossing-background.webp',    'river-guardian.webp']
];
const ALLY_FILES = ['lod_san-idle.webp', 'lod_san-action.webp', 'lod_joel-idle.webp', 'lod_joel-action.webp'];

// a disposable save at the chapter: the Lodestar, a level past the gate, the crossing party aboard, the story read up to the chapter and the boss's lair reached.
// a.fielded: extra crew chosen for the crossing; a.rematch: the per-device "painted rematches" setting
const SETUP = async (a) => {
  gameSessionActive = true; try { closeModal(); } catch (e) {}
  try { localStorage.setItem('ct_cinematics_auto', '0'); localStorage.setItem('ct_news_seen', '99999'); localStorage.setItem('ct_painted_rematches', a.rematch ? '1' : '0'); } catch (e) {}
  try { window.ctAchievementPopups && window.ctAchievementPopups.clear(); } catch (e) {}
  game.inCombat = false; game.combatResolved = true; game.combatPartyOverride = null; try { exitRaid(); } catch (e) {}
  game.horizonShipAcquired = true; game.arc42Complete = true; game.xpTotal = xpForLevel(a.lvl || 750); game.shipTier = VESSELS.findIndex(v => v.id === 'horizon_junk');
  game.foundCompanions = {}; ['joel', 'eliz', 'soel', 'aisyah', 'senedra', 'zaki', 'renn', 'erynn', 'sairen', 'vaeren', 'joelle', 'jade', 'devon', 'mezstorm', 'mimi'].forEach(i => { game.foundCompanions[i] = true; });
  try { window.restoreLateRecruits(); } catch (e) {}
  const raid = getRaidById(a.raid), lair = raid.lair;
  game.daybreakStory = { read: {}, seen: {}, choice: {}, checked: {}, fights: {}, crossed: true, legacy: 'all' };
  for (let i = 1; i < a.ch; i++) { game.daybreakStory.read[i] = true; game.daybreakStory.seen[i] = true; }
  game.daybreakStory.seen[a.ch] = true;
  game.daybreakVisited = { db_silver_inlet: true }; game.daybreakVisited[lair] = true;
  delete game.daybreakTrip; window.daybreakStartTrip(a.fielded || ['senedra', 'eliz', 'zaki']);
  game.location = lair; game.daybreakDeparture = false; game.daybreakSailing = false; game.storyModalQueue = []; game.temporaryCrew = [];
  ALL_PARTY.forEach(m => { game.partyHp[m.id] = effectiveMaxHp(m); game.partyMp[m.id] = effectiveMaxMp(m); });
  game.autoBattle = false; game.raidsCleared = {};
  return { lvl: level(), open: daybreakOpen(), lair: lair, party: getFieldedIds().join() };
};
const SEED = () => { let s = 20270105; Math.random = () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; }; };

// start the story fight through the chapter's own objective window (the real button), and read what is on screen
const ENTER = async (ch) => {
  const w = ms => new Promise(r => setTimeout(r, ms));
  daybreakResumeChapter(ch); await w(700);
  const c = DAYBREAK_CHAPTERS.find(x => x.id === ch), btns = [...document.querySelectorAll('#modalButtons button')];
  const fightBtn = btns.find(b => b.textContent === c.fight.label);
  if (!fightBtn) return { noButton: true, labels: btns.map(b => b.textContent), raid: c.fight.raid };
  fightBtn.click(); await w(1700);
  return { raid: c.fight.raid, label: c.fight.label };
};

const LAYOUT = () => {
  const e = game.combatEnemy || {}, de = document.documentElement, st = document.getElementById('ctArchStage');
  const s = st && st.getBoundingClientRect(), party = document.getElementById('combatParty').getBoundingClientRect(), actions = document.getElementById('combatActions').getBoundingClientRect();
  const al = document.getElementById('ctAllyStrip'), ar = al && al.getBoundingClientRect(), cp = getCrimsonCombatParty();
  const imgs = [...document.querySelectorAll('#casBoss img')];
  return { key: e.key, name: e.name, kind: e.kind, raidId: game.raid && game.raid.raidId, inCombat: game.inCombat, stage: !!st, enc: st && st.getAttribute('data-enc'), bg: st ? st.style.backgroundImage : '',
    ratio: s ? +(s.width / s.height).toFixed(2) : 0, noX: de.scrollWidth <= window.innerWidth, inView: !!s && s.left >= 0 && s.right <= window.innerWidth,
    above: !!s && s.bottom <= party.top + 1 && party.bottom <= actions.top + 1, party: cp.map(m => m.id).join(), cards: document.querySelectorAll('#combatParty .combat-party-card').length === cp.length,
    slots: [...document.querySelectorAll('#casCrew .cas-slot')].map(x => x.dataset.id + ':' + x.dataset.kind + ':' + ((x.querySelector('img.sprite') || {}).src || '').split('/').slice(-2).join('/')),
    buttons: document.querySelectorAll('#combatActions button').length, origArt: !!document.getElementById('enemyArt') && getComputedStyle(document.getElementById('enemyArt')).display !== 'none',
    bossImg: imgs.map(i => i.src.split('/').pop()).join(), bossLoaded: !!imgs[0] && imgs[0].naturalWidth > 100, intro: !!document.getElementById('ctArchIntro') || !!document.getElementById('casIntroBtn'), round: !!document.getElementById('casRound'),
    strip: !!al, stripInView: !!ar && ar.left >= 0 && ar.right <= window.innerWidth, stripBelowStage: !!(ar && s) && ar.top >= s.bottom - 1 && ar.bottom <= party.top + 1,
    stripH: ar ? Math.round(ar.height) : 0, stripImgs: al ? [...al.querySelectorAll('img')].map(i => i.src.split('/').pop()).join() : '', stripText: al ? al.innerText.replace(/\s+/g, ' ').trim() : '' };
};

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--no-sandbox'] });
  const allErrs = [];
  const mk = async (opts, block) => {
    const ctx = await browser.newContext(Object.assign({ viewport: { width: 412, height: 860 }, serviceWorkers: 'block' }, opts || {}));
    const page = await ctx.newPage(); const errs = [];
    page.on('pageerror', e => { if (!/reading 'update'/.test(e.message)) errs.push(String(e.message).slice(0, 200)); });
    page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push('console: ' + m.text().slice(0, 200)); });
    if (block) await page.route(block, r => r.abort());
    await page.goto(BASE + '/index.html', { waitUntil: 'load' });
    await page.waitForFunction(() => !!window.__CT_BUILD__, null, { timeout: 30000 }).catch(() => {});
    await page.waitForTimeout(2500);
    allErrs.push(errs);
    return { ctx, page, errs };
  };
  const shot = async (page, name) => { if (SHOTS) await page.screenshot({ path: path.join(SHOTS, name + '.png') }); };
  const setup = (page, f, extra) => page.evaluate(SETUP, Object.assign({ ch: f[0], raid: f[1] }, extra || {}));
  const enter = (page, f) => page.evaluate(ENTER, f[0]);
  const look = (page) => page.evaluate(LAYOUT);

  // ================= 1. all eleven story fights, entered through the chapter's own objective window =================
  const A = await mk();
  const entries = [];
  for (const f of FIGHTS) {
    const su = await setup(A.page, f); const en = await enter(A.page, f); const l = await look(A.page);
    const expectStrip = f[0] === 134;
    const art = l.slots.filter(s => /:art:/.test(s)).length;
    const good = !en.noButton && en.raid === f[1] && l.kind === 'raid' && l.raidId === f[1] && l.key === f[1] && l.stage && l.enc === f[2] + ':main' && l.bg.indexOf('assets/battle/daybreak/' + f[3]) !== -1 && l.bossImg === f[4] && l.bossLoaded &&
      l.ratio > 1.7 && l.ratio < 1.8 && l.noX && l.inView && l.above && l.cards && !l.origArt && !l.intro && !l.round && l.buttons >= 4 && art >= 2 && l.strip === expectStrip;
    entries.push({ ch: f[0], good: good, su: su.open && su.lvl >= 455, en: en.noButton ? en : undefined, l: good ? undefined : l });
    if (f[0] === 9) await shot(A.page, 'D1-ch009-bone-tyrant');
    if (f[0] === 48) await shot(A.page, 'D1-ch048-elder-dragon');
    if (f[0] === 134) await shot(A.page, 'D1-ch134-river-guardian-allies');
    // win it the way the engine does, then carry on with the story: the fight is marked once and the chapter is read
    const win = await A.page.evaluate(async (ch) => {
      const w = ms => new Promise(r => setTimeout(r, ms)); const o = {}, st = daybreakStoryState();
      o.before = { fights: !!st.fights[ch], read: !!st.read[ch] };
      game.combatEnemyHp = 0; handleVictory(); await w(300);
      o.after = { fights: st.fights[ch] === true, read: !!st.read[ch], open: st.fightOpen, stage: !!document.getElementById('ctArchStage'), strip: !!document.getElementById('ctAllyStrip') };
      game.inCombat = false; game.combatResolved = true; exitRaidBattleToArchive(); await w(700);
      // what a player does: dismiss the achievement popup and skip the chapter's clip until the objective window is back
      for (let i = 0; i < 10; i++) {
        const t = (document.getElementById('modalTitle') || {}).textContent || '', on = document.getElementById('modalOverlay') && document.getElementById('modalOverlay').classList.contains('active');
        if (on && /^Objective/.test(t)) break;
        if (document.getElementById('ctDbClipVideo')) document.querySelector('#modalButtons button').click();
        else if (on) { const b = document.querySelector('#modalButtons button'); if (b) b.click(); }
        await w(450);
      }
      const cont = [...document.querySelectorAll('#modalButtons button')].find(b => /^Continue$/.test(b.textContent));
      o.cont = !!cont && !cont.disabled; if (cont && !cont.disabled) { cont.click(); await w(400); }
      o.read = st.read[ch] === true; o.fights = Object.keys(st.fights).filter(k => st.fights[k]).join();
      try { closeModal(); } catch (e) {}
      return o;
    }, f[0]);
    entries[entries.length - 1].win = win;
    entries[entries.length - 1].winGood = !win.before.fights && !win.before.read && win.after.fights && !win.after.read && win.after.open === null && !win.after.stage && !win.after.strip && win.cont && win.read && win.fights === String(f[0]);
  }
  check('all eleven story fights (chapters 9, 22, 31, 37, 43, 48, 59, 67, 96, 107, 134) entered from their objective window: the painted arena and boss for exactly that raid and enemy key, the normal party cards and controls, no introduction or round badge, the stage 16:9 and inside 412 px, above the party (the strip only for 134)',
    entries.every(e => e.good && e.su), JSON.stringify(entries.filter(e => !e.good || !e.su)));
  check('winning each one marks only that chapter\'s fight, once (the lair closes again, the stage comes down), and Continue then reads the chapter and moves the story on',
    entries.every(e => e.winGood), JSON.stringify(entries.filter(e => !e.winGood).map(e => ({ ch: e.ch, win: e.win }))));
  await A.ctx.close();

  // ================= 2. the crew: real party, real eras, real cues =================
  const C = await mk();
  const f9 = FIGHTS[0];
  await setup(C.page, f9, { fielded: ['senedra', 'eliz', 'zaki', 'sairen', 'vaeren', 'joelle', 'jade', 'devon'] }); await enter(C.page, f9);
  const crew = await C.page.evaluate(async () => {
    const w = ms => new Promise(r => setTimeout(r, ms)); const o = {};
    const party = () => getCrimsonCombatParty().filter(m => partyHpOf(m) > 0);
    const turnTo = id => { game.combatTurn = party().findIndex(m => m.id === id); };
    const kind = id => { const s = document.querySelector('#casCrew .cas-slot[data-id="' + id + '"]'); return s ? s.getAttribute('data-kind') : null; };
    const src = id => { const i = document.querySelector('#casCrew .cas-slot[data-id="' + id + '"] img.sprite'); return i ? i.getAttribute('src').split('/').slice(-2).join('/') : null; };
    game.combatEnemy.dmg = 1; game.combatEnemyHp = 1e7;
    o.party = party().map(m => m.id).join();
    o.slots = {}; party().forEach(m => { turnTo(m.id); renderCombat(); o.slots[m.id] = kind(m.id) + ':' + src(m.id); });
    return o;
  });
  const want = { san: 'art:archive_depths/san-idle.webp', joel: 'art:archive_depths/joel-idle.webp', eliz: 'art:archive_depths/eliz-idle.webp', soel: 'art:archive_depths/soel-idle.webp', aisyah: 'art:sequel/aisyah-idle.webp',
    renn: 'art:arc6/renn-idle.webp', erynn: 'art:arc9/erynn-idle.webp', senedra: 'art:arc1/senedra-idle.webp', zaki: 'art:arc1/zaki-idle.webp', sairen: 'art:sequel/sairen-idle.webp', vaeren: 'art:sequel/vaeren-idle.webp',
    joelle: 'art:sequel/joelle-idle.webp', jade: 'art:sequel/jade-idle.webp', devon: 'art:sequel/devon-idle.webp' };
  const crewBad = Object.keys(want).filter(id => crew.slots[id] !== want[id]);
  check('the crossing\'s real party is drawn from the right era art when it acts: San, Joel, Eliz, Soel (late-era set), Aisyah and the sequel ensemble (sequel set), Renn, Erynn, Senedra and Zaki (their own sets); nobody is invented (Mezstorm and Mimi are not in the fight)',
    crewBad.length === 0 && !/mezstorm|mimi/.test(crew.party) && Object.keys(crew.slots).every(id => want[id]), JSON.stringify({ bad: crewBad, slots: crew.slots, party: crew.party }));
  const cues = await C.page.evaluate(async () => {
    const w = ms => new Promise(r => setTimeout(r, ms)); const o = {};
    const party = () => getCrimsonCombatParty().filter(m => partyHpOf(m) > 0);
    const full = () => ALL_PARTY.forEach(m => { game.partyHp[m.id] = effectiveMaxHp(m); game.partyMp[m.id] = effectiveMaxMp(m); });
    const turnTo = id => { game.combatTurn = party().findIndex(m => m.id === id); };
    const src = id => { const i = document.querySelector('#casCrew .cas-slot[data-id="' + id + '"] img.sprite'); return i ? i.getAttribute('src').split('/').slice(-2).join('/') : null; };
    const si = (id, n) => kitSpellList(kitFor(id)).filter(s => (s.levelReq || 1) <= level()).findIndex(s => s.name === n);
    const act = async (id, fn) => { full(); turnTo(id); const e0 = game.combatEnemyHp; fn(); const pose = src(id), fx = document.querySelectorAll('#casCrew .cas-fx').length, hit = !!document.querySelector('#casBoss.hit'); const dmg = e0 - game.combatEnemyHp; await w(650); return { pose: pose, fx: fx, hit: hit, dmg: dmg, idle: src(id) }; };
    game.combatEnemy.dmg = 1; game.combatEnemyHp = 1e7;
    o.sanCast = await act('san', () => castSpell(si('san', 'Magic Missile')));
    o.sanAttack = await act('san', () => combatAction('ATTACK'));
    o.joelWall = await act('joel', () => combatAction('SKILL'));
    o.aisyahSkill = await act('aisyah', () => combatAction('SKILL'));
    o.aisyahDefend = await act('aisyah', () => combatAction('DEFEND'));
    o.zakiAttack = await act('zaki', () => combatAction('ATTACK'));
    o.senedraAttack = await act('senedra', () => combatAction('ATTACK'));
    o.senedraMark = await act('senedra', () => combatAction('SKILL'));
    o.sairenAttack = await act('sairen', () => combatAction('ATTACK'));
    // a cue for a refused action never reaches the stage: a spell without the mana
    full(); turnTo('san'); game.partyMp.san = 0; const before = src('san'); castSpell(si('san', 'Magic Missile')); o.refused = { pose: src('san'), same: src('san') === before, turn: game.combatTurn };
    return o;
  });
  const P = (r, file) => r && r.pose === file, I = (r, file) => r && r.pose === file;
  check('San\'s damaging cast shows her cast pose with a bolt and the boss hit; Joel\'s Shield Wall shows his shield pose; a basic attack by San has no painted pose',
    P(cues.sanCast, 'archive_depths/san-cast.webp') && cues.sanCast.fx >= 1 && cues.sanCast.hit && I(cues.sanCast && { pose: cues.sanCast.idle }, 'archive_depths/san-idle.webp') && P(cues.joelWall, 'archive_depths/joel-shield-wall.webp') && P({ pose: cues.sanAttack.pose }, 'archive_depths/san-idle.webp'), JSON.stringify([cues.sanCast, cues.joelWall, cues.sanAttack]));
  check('Aisyah\'s Coup de Grace, Zaki\'s and Senedra\'s basic attacks and Sairen\'s Silent Cut show the action pose on the real action and return to idle; Aisyah\'s Defend and Senedra\'s Hunter\'s Mark stay idle; a refused cast shows nothing',
    P(cues.aisyahSkill, 'sequel/aisyah-action.webp') && I({ pose: cues.aisyahDefend.pose }, 'sequel/aisyah-idle.webp') && P(cues.zakiAttack, 'arc1/zaki-action.webp') && P(cues.senedraAttack, 'arc1/senedra-action.webp') && I({ pose: cues.senedraMark.pose }, 'arc1/senedra-idle.webp') &&
    P(cues.sairenAttack, 'sequel/sairen-action.webp') && cues.refused.same, JSON.stringify(cues));
  await shot(C.page, 'D2-crew-cue');
  await C.ctx.close();

  // ================= 3. exact matching: only the listed raid ids with their own key, in a running raid =================
  const M = await mk();
  await setup(M.page, f9);
  const neg = await M.page.evaluate(async () => {
    const w = ms => new Promise(r => setTimeout(r, ms)); const o = {};
    const e = (n) => ({ name: n, icon: '💀', hp: 300, dmg: 9, xp: 5, gold: 5, desc: 'x' });
    const done = async () => { game.inCombat = false; game.combatResolved = true; try { exitRaid(); } catch (er) {} try { exitBattleToPort(); } catch (er) {} await w(150); };
    const lone = () => !document.getElementById('ctArchStage') && game.inCombat;
    // a story fight is open for the catacombs, so anything matching would be painted: the near misses must not be
    daybreakStoryState().fightOpen = 'db_cursed_catacombs';
    game.raid = { active: true, raidId: 'db_trial_of_fangs', stageIndex: 3, participants: [] }; startCombat({ kind: 'raid', key: 'db_trial_of_fangs_4', enemy: e('Bone Tyrant') }); await w(1000); o.otherRaidSameName = lone(); await done();
    daybreakStoryState().fightOpen = 'db_cursed_catacombs';
    game.raid = { active: true, raidId: 'db_boss_cursed_catacombs', stageIndex: 0, participants: [] }; startCombat({ kind: 'raid', key: 'db_boss_cursed_catacombs_2', enemy: e('Bone Tyrant') }); await w(1000); o.rightRaidOtherKey = lone(); await done();
    daybreakStoryState().fightOpen = 'db_cursed_catacombs';
    game.raid = { active: true, raidId: 'db_boss_cursed_catacombs', stageIndex: 0, participants: [] }; startCombat({ kind: 'guardian', key: 'db_boss_cursed_catacombs', enemy: e('Bone Tyrant') }); await w(1000); o.otherKind = lone(); await done();
    daybreakStoryState().fightOpen = 'db_cursed_catacombs';
    game.raid = { active: false, raidId: null, stageIndex: 0, participants: [] }; startCombat({ kind: 'raid', key: 'db_boss_cursed_catacombs', enemy: e('Bone Tyrant') }); await w(1000); o.noRaid = lone(); await done();
    daybreakStoryState().fightOpen = 'db_cursed_catacombs';
    game.raid = { active: true, raidId: 'archive_depths', stageIndex: 0, participants: [] }; startCombat({ kind: 'raid', key: 'something_else', enemy: e('The Bone Tyrant') }); await w(1000); o.nameOnly = lone(); await done();
    // the chapter's boss key under a different chapter's raid (never mapped by chapter or by name)
    daybreakStoryState().fightOpen = 'db_abyssal_depths';
    game.raid = { active: true, raidId: 'db_boss_abyssal_depths', stageIndex: 0, participants: [] }; startCombat({ kind: 'raid', key: 'db_boss_cursed_catacombs', enemy: e('Abyssal Leviathan') }); await w(1000); o.wrongPairing = lone(); await done();
    // every optional boss and hardened rematch the game registers (the same lairs): none is painted, story fight open or not, painted rematches on or not
    const extra = (window.daybreakExtraBosses ? window.daybreakExtraBosses() : []); o.extraCount = extra.length; o.extraPainted = [];
    for (const on of [false, true]) {
      try { localStorage.setItem('ct_painted_rematches', on ? '1' : '0'); } catch (er) {}
      for (const r of extra) {
        daybreakStoryState().fightOpen = r.lair; game.raid = { active: true, raidId: r.id, stageIndex: 0, participants: [] };
        startCombat({ kind: 'raid', key: r.stages[0].key, enemy: e(r.name) }); await w(260); if (document.getElementById('ctArchStage')) o.extraPainted.push(r.id + (on ? '*' : '')); await done();
      }
    }
    try { localStorage.setItem('ct_painted_rematches', '0'); } catch (er) {}
    // the raids' own stages (elite packs and bosses with similar names) are never painted by this
    const raids = (window.daybreakRaids ? window.daybreakRaids() : []); o.raidCount = raids.length; o.raidPainted = [];
    for (const r of raids) { daybreakStoryState().fightOpen = r.lair || null; game.raid = { active: true, raidId: r.id, stageIndex: 0, participants: [] }; startCombat({ kind: 'raid', key: r.stages[0].key, enemy: e(r.stages[0].name) }); await w(200); if (document.getElementById('ctArchStage')) o.raidPainted.push(r.id); await done(); }
    return o;
  });
  check('near misses keep the original screen even with a story fight open: another raid\'s stage with the same name, the right raid with another key, the right key under another fight kind or with no raid running, a name alone, a chapter\'s key under another chapter\'s raid',
    neg.otherRaidSameName && neg.rightRaidOtherKey && neg.otherKind && neg.noRaid && neg.nameOnly && neg.wrongPairing, JSON.stringify(neg));
  check('none of the game\'s optional bosses, hardened rematches or region raids is painted by these mappings (' + neg.extraCount + ' optional/rematch bosses with painted rematches off and on, ' + neg.raidCount + ' raids)',
    neg.extraCount >= 1 && neg.extraPainted.length === 0 && neg.raidCount >= 1 && neg.raidPainted.length === 0, JSON.stringify([neg.extraPainted, neg.raidPainted]));
  await M.ctx.close();

  // ================= 4. a repeat of the area boss: the story is not awarded again; painted only when rematches are painted =================
  const R = await mk();
  const rep = await (async () => {
    const o = {};
    await setup(R.page, f9); await enter(R.page, f9);
    await R.page.evaluate(async () => { const w = ms => new Promise(r => setTimeout(r, ms)); game.combatEnemyHp = 0; handleVictory(); await w(300); game.inCombat = false; game.combatResolved = true; exitRaidBattleToArchive(); await w(1100); try { closeModal(); } catch (e) {} });
    const snap = () => R.page.evaluate(() => { const st = daybreakStoryState(); return { fights: Object.keys(st.fights).join(), read: Object.keys(st.read).length, open: st.fightOpen, ch: window.__dbStoryChapter || null, cleared: JSON.stringify(game.raidsCleared || {}), cargo: JSON.stringify(game.cargo || {}) }; });
    o.afterStory = await snap();
    for (const on of [false, true]) {
      await R.page.evaluate((on) => { try { localStorage.setItem('ct_painted_rematches', on ? '1' : '0'); } catch (e) {} }, on);
      await R.page.evaluate(() => { enterRaid('db_boss_cursed_catacombs'); }); await R.page.waitForTimeout(1600);
      const l = await look(R.page); o['stage' + on] = { stage: l.stage, key: l.key, enc: l.enc, slots: l.slots.length };
      if (on) await shot(R.page, 'D4-repeat-painted');
      const win = await R.page.evaluate(async () => { const w = ms => new Promise(r => setTimeout(r, ms)); game.combatEnemyHp = 0; handleVictory(); await w(300); const r = { resolved: game.combatResolved, stage: !!document.getElementById('ctArchStage') }; game.inCombat = false; game.combatResolved = true; exitRaidBattleToArchive(); await w(900); try { closeModal(); } catch (e) {} return r; });
      o['win' + on] = win;
    }
    o.afterRepeat = await snap();
    return o;
  })();
  check('a repeat of the Bone Tyrant after the story fight keeps the original screen by default, is painted when painted rematches are on, and never touches the story (no chapter marked or read again, no story fight opened)',
    rep.stagefalse.stage === false && rep.stagefalse.key === 'db_boss_cursed_catacombs' && rep.stagetrue.stage === true && rep.stagetrue.enc === 'db_cursed_catacombs:main' && rep.winfalse.resolved && rep.wintrue.resolved && !rep.wintrue.stage &&
    rep.afterStory.fights === '9' && rep.afterRepeat.fights === '9' && rep.afterRepeat.read === rep.afterStory.read && rep.afterRepeat.open === null && rep.afterRepeat.ch === null, JSON.stringify(rep));
  await R.ctx.close();

  // ================= 5. defeat, retreat and retry =================
  const D = await mk();
  const dr = await (async () => {
    const o = {};
    await setup(D.page, f9); await enter(D.page, f9);
    o.start = await look(D.page);
    o.defeat = await D.page.evaluate(async () => { const w = ms => new Promise(r => setTimeout(r, ms)); ALL_PARTY.forEach(m => { game.partyHp[m.id] = 0; }); renderCombat(); await w(700); const st = daybreakStoryState(); return { stage: !!document.getElementById('ctArchStage'), inCombat: game.inCombat, open: st.fightOpen, fights: !!st.fights[9], read: !!st.read[9] }; });
    // back to the chapter and try again: the same fight, painted again
    await D.page.evaluate(() => { try { closeModal(); } catch (e) {} });
    await setup(D.page, f9); await enter(D.page, f9); o.retry = await look(D.page);
    // retreat
    o.flee = await D.page.evaluate(async () => { const w = ms => new Promise(r => setTimeout(r, ms)); fleeCombat(); await w(500); const st = daybreakStoryState(); return { stage: !!document.getElementById('ctArchStage'), inCombat: game.inCombat, open: st.fightOpen, fights: !!st.fights[9] }; });
    await D.page.evaluate(() => { try { closeModal(); } catch (e) {} });
    await setup(D.page, f9); await enter(D.page, f9); o.retry2 = await look(D.page);
    return o;
  })();
  check('a defeat takes the stage down, closes the lair and marks nothing; trying again is the same painted fight; a retreat takes the stage down and marks nothing, and the next try is painted again',
    dr.start.stage && !dr.defeat.stage && !dr.defeat.inCombat && dr.defeat.open === null && !dr.defeat.fights && !dr.defeat.read && dr.retry.stage && dr.retry.enc === 'db_cursed_catacombs:main' &&
    !dr.flee.stage && !dr.flee.inCombat && !dr.flee.fights && dr.retry2.stage && dr.retry2.enc === 'db_cursed_catacombs:main', JSON.stringify(dr));
  await D.ctx.close();

  // ================= 6. chapter 134: the original Legends San and Joel =================
  const f134 = FIGHTS[10], f107 = FIGHTS[9], f96 = FIGHTS[8];
  const L = await mk();
  await setup(L.page, f134); await enter(L.page, f134);
  const lo = await look(L.page);
  const ally = await L.page.evaluate(async () => {
    const w = ms => new Promise(r => setTimeout(r, ms)); const o = {};
    const enc = window.ctAllies.active(game.raid.raidId); o.active = !!enc && enc.group === 'lod_original' && enc.members.join() === 'lod_san,lod_joel';
    o.rosterBefore = getCrimsonCombatParty().map(m => m.id).join(); o.hpKeysBefore = Object.keys(game.partyHp).length; o.cardsBefore = document.querySelectorAll('#combatParty .combat-party-card').length;
    o.targetsBefore = document.querySelectorAll('#combatTargets button, .combat-target').length;
    game.combatEnemy.dmg = 1; game.combatEnemyHp = 1e7; game.combatEnemyMaxHp = 1e7;
    // the enemy's turn: the real ally resolver runs once; read the pose straight after the cue and the log
    let cues = []; const oc = window.ctAllyCue; window.ctAllyCue = function (c) { cues.push(c.allyId + ':' + (c.sessionId === game.combatSessionId)); const r = oc.apply(this, arguments); cues.push('pose:' + [...document.querySelectorAll('#ctAllyStrip .cas-ally.acting img')].map(i => i.src.split('/').pop()).join('+')); return r; };
    const hp0 = game.combatEnemyHp; combatAction('ATTACK'); await w(50);
    o.cues = cues.slice(); o.poseNow = [...document.querySelectorAll('#ctAllyStrip .cas-ally.acting img')].map(i => i.src.split('/').pop()).join('+');
    await w(700); o.poseLater = [...document.querySelectorAll('#ctAllyStrip .cas-ally.acting')].length; o.idleLater = [...document.querySelectorAll('#ctAllyStrip img')].map(i => i.src.split('/').pop()).join();
    window.ctAllyCue = oc;
    o.log = (document.getElementById('combatLog') || document.body).innerText.replace(/\s+/g, ' ');
    o.allyRound = game.ctAlly && game.ctAlly.round; o.rosterAfter = getCrimsonCombatParty().map(m => m.id).join(); o.hpKeysAfter = Object.keys(game.partyHp).length; o.cardsAfter = document.querySelectorAll('#combatParty .combat-party-card').length;
    o.lodInParty = getCrimsonCombatParty().some(m => /^lod_/.test(m.id)) || Object.keys(game.partyHp).some(k => /^lod_/.test(k)) || (game.fieldedIds || []).some(k => /^lod_/.test(k));
    return o;
  });
  check('chapter 134: the allies strip shows the original Legends San and Joel (idle art, named "(original)", labelled as allied for this fight and not in the crew or roster), below the stage and inside the screen',
    lo.strip && lo.stripInView && lo.stripBelowStage && lo.stripH > 40 && lo.stripH < 110 && lo.stripImgs === 'lod_san-idle.webp,lod_joel-idle.webp' && /San \(original\)/.test(lo.stripText) && /Joel \(original\)/.test(lo.stripText) && /Allied for this fight/.test(lo.stripText) && /Not in your crew or roster/.test(lo.stripText) &&
    lo.noX && lo.above && ally.active, JSON.stringify([lo, ally.active]));
  check('at the enemy\'s turn the engine\'s own resolver runs once and reports San\'s strike and Joel\'s guard: San shows her cast pose and Joel his shield pose for a moment, then both return to idle; the log lines are the engine\'s; nobody joins the party, HP table or cards',
    /lod_san:true,pose:lod_san-action\.webp/.test(ally.cues.join()) && /lod_joel:true,pose:lod_san-action\.webp\+lod_joel-action\.webp/.test(ally.cues.join()) && ally.poseNow === 'lod_san-action.webp+lod_joel-action.webp' && ally.cues.filter(c => /^lod_/.test(c)).length === 2, JSON.stringify(ally.cues));
  check('the cast and guard poses are cosmetic: the roster, the HP table, the target list and the cards are exactly as before; no ally is ever in the party or the fielded list; the resolver ran for one round only',
    ally.rosterBefore === ally.rosterAfter && ally.hpKeysBefore === ally.hpKeysAfter && ally.cardsBefore === ally.cardsAfter && ally.cardsAfter === lo.party.split(',').length && !ally.lodInParty && ally.allyRound === 1 &&
    /stand with the crew for this fight/.test(ally.log) && /holds its attention with a burst of magic/.test(ally.log) && /braces behind his shield/.test(ally.log), JSON.stringify({ a: ally.rosterBefore === ally.rosterAfter, hp: [ally.hpKeysBefore, ally.hpKeysAfter], cards: [ally.cardsBefore, ally.cardsAfter], lod: ally.lodInParty, round: ally.allyRound, pose: [ally.poseNow, ally.poseLater, ally.idleLater] }));
  check('each pose lasts a moment and the strip returns to the idle art (San and Joel idle files)', ally.poseLater === 0 && ally.idleLater === 'lod_san-idle.webp,lod_joel-idle.webp' && /lod_san-action/.test(ally.cues.join()) && /lod_joel-action/.test(ally.cues.join()), JSON.stringify([ally.poseNow, ally.poseLater, ally.idleLater, ally.cues]));
  await L.page.evaluate(() => { window.ctSetMotion && window.ctSetMotion('reduce'); renderCombat(); });
  const rm = await L.page.evaluate(() => { const a = [...document.querySelectorAll('#ctAllyStrip, #ctAllyStrip *')].map(n => getComputedStyle(n).animationName + '/' + getComputedStyle(n).transitionDuration); return { reduced: document.documentElement.getAttribute('data-motion'), anim: a.filter(x => !/^none\/(0s|1e-05s)$/.test(x)) }; });
  check('with reduced motion the strip has no animation or transition of its own', rm.reduced === 'reduce' && rm.anim.length === 0, JSON.stringify(rm));
  await L.page.evaluate(() => { window.ctSetMotion && window.ctSetMotion('full'); });
  // defeat takes the strip with the stage; a retry brings the same allies back
  const ld = await L.page.evaluate(async () => { const w = ms => new Promise(r => setTimeout(r, ms)); ALL_PARTY.forEach(m => { game.partyHp[m.id] = 0; }); renderCombat(); await w(700); return { stage: !!document.getElementById('ctArchStage'), strip: !!document.getElementById('ctAllyStrip'), allies: !!(window.ctAllies.active('db_boss_the_woodland_crossing')) }; });
  await L.page.evaluate(() => { try { closeModal(); } catch (e) {} });
  await setup(L.page, f134); await enter(L.page, f134); const lr = await look(L.page);
  check('a defeat takes the strip down with the stage (and the allies are not active outside the story fight); the retry brings the same allies back', !ld.stage && !ld.strip && !ld.allies && lr.strip && lr.stripImgs === 'lod_san-idle.webp,lod_joel-idle.webp', JSON.stringify([ld, lr.strip, lr.stripImgs]));
  // victory and leaving clean up
  const lw = await L.page.evaluate(async () => { const w = ms => new Promise(r => setTimeout(r, ms)); game.combatEnemyHp = 0; handleVictory(); await w(300); const r = { stage: !!document.getElementById('ctArchStage'), strip: !!document.getElementById('ctAllyStrip') }; game.inCombat = false; game.combatResolved = true; exitRaidBattleToArchive(); await w(800); try { closeModal(); } catch (e) {} r.after = !!document.getElementById('ctAllyStrip'); return r; });
  check('victory takes the stage and the strip down, and the strip is not left on any screen afterwards', !lw.stage && !lw.strip && !lw.after, JSON.stringify(lw));
  // a later ordinary repeat of the River Guardian: painted only with painted rematches, and never with the allies
  await L.page.evaluate(() => { try { localStorage.setItem('ct_painted_rematches', '1'); } catch (e) {} });
  await L.page.evaluate(() => { enterRaid('db_boss_the_woodland_crossing'); }); await L.page.waitForTimeout(1600);
  const lrep = await look(L.page);
  const lrepA = await L.page.evaluate(() => ({ active: !!window.ctAllies.active('db_boss_the_woodland_crossing'), round: game.ctAlly && game.ctAlly.round }));
  check('a later repeat of the River Guardian (painted rematches on) is painted but has no allies strip and no allies', lrep.stage && lrep.enc === 'db_woodland_crossing:main' && !lrep.strip && !lrepA.active, JSON.stringify([lrep.stage, lrep.enc, lrep.strip, lrepA]));
  await L.ctx.close();
  // chapters 96 and 107 never show the allies
  const N = await mk();
  const nb = {};
  for (const f of [f96, f107]) { await setup(N.page, f); await enter(N.page, f); const l = await look(N.page); nb[f[0]] = { stage: l.stage, strip: l.strip }; }
  check('chapters 96 and 107 are painted with no allies strip', nb[96].stage && !nb[96].strip && nb[107].stage && !nb[107].strip, JSON.stringify(nb));
  await N.ctx.close();

  // ================= 7. the fight itself is unchanged: the same seeded rounds, painted and with the art blocked =================
  const play = async (page, f) => page.evaluate(async () => {
    const w = ms => new Promise(r => setTimeout(r, ms)); const trace = [];
    game.combatEnemy.dmg = Math.max(1, Math.floor(game.combatEnemy.dmg / 40)); game.combatEnemyHp = 5e7;
    for (let i = 0; i < 14 && game.inCombat && !game.combatResolved; i++) {
      const p = getCrimsonCombatParty().filter(m => partyHpOf(m) > 0); const a = p[game.combatTurn]; if (!a) break;
      combatAction('ATTACK'); await w(30);
      trace.push([a.id, game.combatEnemyHp, p.map(m => game.partyHp[m.id]).join('/'), game.combatRound || 0].join(':'));
    }
    return { trace: trace, stage: !!document.getElementById('ctArchStage'), ally: JSON.stringify(game.daybreakAllies || {}), allyRound: game.ctAlly && game.ctAlly.round };
  });
  const seedRun = async (block, f) => { const X = await mk({}, block); await setup(X.page, f); await X.page.evaluate(SEED); await enter(X.page, f); const r = await play(X.page, f); await X.ctx.close(); return r; };
  const painted = await seedRun(null, f134), plain = await seedRun('**/daybreak/river-guardian.webp', f134);
  check('mechanical baseline (chapter 134 with the allies): 14 seeded rounds play out identically painted and on the original screen - same damage, same HP, same ally rounds and ability counters', painted.stage && !plain.stage && painted.trace.length >= 10 && JSON.stringify(painted.trace) === JSON.stringify(plain.trace) && painted.ally === plain.ally && painted.allyRound === plain.allyRound, JSON.stringify([painted.trace.slice(0, 3), plain.trace.slice(0, 3), painted.ally, plain.ally]));
  const painted9 = await seedRun(null, f9), plain9 = await seedRun('**/daybreak/bone-tyrant.webp', f9);
  check('mechanical baseline (chapter 9): the same seeded rounds, painted and with the art blocked, are identical', painted9.stage && !plain9.stage && painted9.trace.length >= 10 && JSON.stringify(painted9.trace) === JSON.stringify(plain9.trace), JSON.stringify([painted9.trace.slice(0, 3), plain9.trace.slice(0, 3)]));

  // ================= 8. Auto Battle =================
  const U = await mk();
  await setup(U.page, f134); await enter(U.page, f134);
  const au = await U.page.evaluate(async () => {
    const w = ms => new Promise(r => setTimeout(r, ms)); const o = {};
    game.combatEnemy.dmg = 1; game.combatEnemyHp = 3e6; game.combatEnemyMaxHp = 3e6; const r0 = game.ctAlly ? game.ctAlly.round : 0;
    game.autoBattle = true; renderCombat();
    for (let i = 0; i < 40 && (!game.ctAlly || game.ctAlly.round < r0 + 3); i++) await w(300);
    o.rounds = (game.ctAlly ? game.ctAlly.round : 0) - r0; o.stage = !!document.getElementById('ctArchStage'); o.strip = !!document.getElementById('ctAllyStrip'); o.inCombat = game.inCombat;
    game.autoBattle = false; return o;
  });
  check('Auto Battle plays rounds on the painted stage with the allies (three enemy turns seen), the stage and strip stay up, no errors', au.rounds >= 3 && au.stage && au.strip && au.inCombat, JSON.stringify(au));
  await U.ctx.close();

  // ================= 9. missing art =================
  const miss = async (pattern, f, fn) => { const X = await mk({}, pattern); await setup(X.page, f); await enter(X.page, f); const r = await fn(X.page); await X.ctx.close(); return r; };
  const state = (p) => p.evaluate(() => ({ stage: !!document.getElementById('ctArchStage'), strip: !!document.getElementById('ctAllyStrip'), art: !!document.getElementById('enemyArt') && getComputedStyle(document.getElementById('enemyArt')).display !== 'none', fighting: game.inCombat === true, buttons: document.querySelectorAll('#combatActions button').length, cards: document.querySelectorAll('#combatParty .combat-party-card').length, stripImgs: [...document.querySelectorAll('#ctAllyStrip img')].map(i => i.src.split('/').pop()).join() }));
  const m1 = await miss('**/daybreak/bone-tyrant.webp', f9, state);
  const m2 = await miss('**/daybreak/catacombs-background.webp', f9, state);
  const m3 = await miss('**/daybreak/allies/lod_san-idle.webp', f134, state);
  const m4 = await miss('**/daybreak/allies/*', f134, state);
  const m5 = await miss('**/battle/sequel/aisyah-idle.webp', f9, (p) => p.evaluate(async () => { const w = ms => new Promise(r => setTimeout(r, ms)); const party = () => getCrimsonCombatParty().filter(m => partyHpOf(m) > 0); game.combatTurn = party().findIndex(m => m.id === 'aisyah'); renderCombat(); await w(80); const s = document.querySelector('#casCrew .cas-slot[data-id="aisyah"]'); return { stage: !!document.getElementById('ctArchStage'), kind: s && s.getAttribute('data-kind'), text: s && s.innerText.trim().length > 0, fighting: game.inCombat }; }));
  check('a missing boss image or arena keeps the original enemy panel and controls and the fight runs', !m1.stage && m1.art && m1.fighting && m1.buttons >= 4 && !m2.stage && m2.art && m2.fighting && m2.buttons >= 4, JSON.stringify([m1, m2]));
  check('chapter 134 with one or both ally sprites missing: the stage stays, the strip shows only the allies whose art loaded (none if neither), and the fight carries on', m3.stage && m3.strip && m3.stripImgs === 'lod_joel-idle.webp' && m3.fighting && m4.stage && !m4.strip && m4.fighting && m4.buttons >= 4, JSON.stringify([m3, m4]));
  check('a missing crew sprite (Aisyah) becomes her portrait token and the stage stays', m5.stage && m5.fighting && m5.kind === 'token' && m5.text, JSON.stringify(m5));

  // ================= 10. offline: cold (art never seen) and after Offline & Sync =================
  const O = await mk(); await O.ctx.setOffline(true);
  await setup(O.page, f9);
  const off1 = await O.page.evaluate(ENTER, 9).then(() => O.page.evaluate(() => ({ stage: !!document.getElementById('ctArchStage'), art: !!document.getElementById('enemyArt') && getComputedStyle(document.getElementById('enemyArt')).display !== 'none', fighting: game.inCombat === true })));
  check('cold offline (the art never seen): the original screen, the fight runs, no errors', !off1.stage && off1.art && off1.fighting && O.errs.length === 0, JSON.stringify(off1) + ' ' + O.errs.join('|'));
  await O.ctx.close();
  const Pk = await mk();
  const pk = await Pk.page.evaluate(async (allyFiles) => {
    const p = await (await fetch('offline-pack.json')).json(); const all = new Set(); p.groups.forEach(g => g.files.forEach(f => all.add(f[0])));
    const need = new Set(); let n = 0;
    Object.keys(window.ctArchiveStage.encounters).filter(k => /^db:/.test(k)).forEach(k => { const e = window.ctArchiveStage.encounters[k]; n++; need.add(e.dir + e.bg); Object.keys(e.bosses).forEach(b => need.add(e.dir + e.bosses[b])); (e.extra || []).forEach(x => need.add(x)); const crew = e.crew; Object.keys(crew).forEach(id => Object.keys(crew[id]).forEach(kk => { if (typeof crew[id][kk] === 'string') need.add(crew[id][kk].indexOf('/') !== -1 ? crew[id][kk] : 'assets/battle/archive_depths/' + crew[id][kk]); })); });
    allyFiles.forEach(f => need.add('assets/battle/daybreak/allies/' + f));
    const l = [...need]; return { encounters: n, need: l.length, daybreak: l.filter(x => /battle\/daybreak\//.test(x)).length, missing: l.filter(f => !all.has(f)) };
  }, ALLY_FILES);
  check('every image the eleven stages and the allies strip use (26 new files plus the reused crew art) is in the Offline & Sync pack (the essentials group)', pk.encounters === 11 && pk.daybreak === 26 && pk.missing.length === 0, JSON.stringify(pk));
  await Pk.ctx.close();
  const F2 = await mk({ serviceWorkers: 'allow' });
  await F2.page.reload({ waitUntil: 'load' }); await F2.page.waitForTimeout(3500);
  const ctl = await F2.page.evaluate(() => !!navigator.serviceWorker.controller);
  const sv = await F2.page.evaluate(() => window.ctOfflineSave('essentials'));
  await F2.ctx.setOffline(true);
  await F2.page.reload({ waitUntil: 'load' }); await F2.page.waitForFunction(() => !!window.__CT_BUILD__, null, { timeout: 30000 }).catch(() => {}); await F2.page.waitForTimeout(2500);
  await setup(F2.page, f134); await enter(F2.page, f134); const offL = await look(F2.page);
  check('after an Offline & Sync download, with no connection and across a reload, the chapter 134 stage, boss and both allies load (worker in control: ' + ctl + ', saved ' + (sv && sv.done) + ')', ctl && sv && sv.failed === 0 && offL.stage && offL.bossLoaded && offL.strip && offL.stripImgs === 'lod_san-idle.webp,lod_joel-idle.webp', JSON.stringify([offL.stage, offL.bossLoaded, offL.strip, sv && sv.failed]));
  await F2.ctx.close();

  // ================= 11. no errors anywhere =================
  const flat = [].concat.apply([], allErrs);
  check('no page errors or console errors across the fixture', flat.length === 0, flat.slice(0, 4).join(' | '));

  await browser.close();
  console.log(results.join('\n'));
  console.log('\n' + (results.length - failed) + '/' + results.length + ' checks passed');
  process.exit(failed ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
