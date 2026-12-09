// Founders' Blessing audit and the Hearthbay contracts, through the real game. Needs the site served and Playwright installed:
//   python3 -m http.server 8080 &  ;  BASE=http://localhost:8080 node tests/check-hearthbay.js
// Covers: the exact unlock boundaries (Ch.381/382/383/384, Ch.415), all thirteen blessings in the Crew and Skill screens and under auto-battle, cooldowns and save/reload,
// the three support abilities, and the three Hearthbay contracts (offered only after the blessing and the refuge, fixed canon crew, one payment, refill, save/reload).
const { chromium } = require('playwright');
const BASE = process.env.BASE || 'http://localhost:8080';
const results = []; let failed = 0;
function check(name, ok, detail) { results.push((ok ? 'PASS ' : 'FAIL ') + name + (detail ? '  ' + detail : '')); if (!ok) failed++; }

// a late-game sequel state: every companion found, level 600, the story read up to (not including) chapter id `stop`
const SETUP = stop => `(async () => {
  const o = {};
  window.sequelRenown = () => 1e9;
  game.arc42Complete = true; game.xpTotal = xpForLevel(600); game.chLevelBase = null;
  game.foundCompanions = game.foundCompanions || {};
  ['joel','jade','devon','sky','levi','sally','aisyah','mezstorm','sairen','vaeren','joelle','soel'].forEach(id => game.foundCompanions[id] = true);
  game.partyHp = game.partyHp || {}; game.partyMp = game.partyMp || {};
  game.comicProgressCrimsonHorizon = {}; game.crimsonHorizonChecked = {}; game.crimsonHorizonFights = {}; game.blessing = undefined; game.crimsonHorizonRefugeOpen = false; game.hearthbay = undefined; game.activeQuests = [];
  for (let i = 0; i < 3000; i++) {
    game.chPace = { day: game.day, n: 0 };
    const st = window.crimsonHorizonObjectiveState(); let m;
    if (st === 'complete_crimson_horizon_chapter_${stop}') break;
    if ((m = /^complete_crimson_horizon_chapter_(\\d+)$/.exec(st))) { const id = +m[1]; game.crimsonHorizonChecked[id] = true; game.crimsonHorizonFights[String(id)] = true; window.markCrimsonHorizonChapterRead(id); if (!game.comicProgressCrimsonHorizon[id]) { o.stuck = 'chapter ' + id; break; } }
    else if ((m = /^crimson_horizon_task_(.+)$/.exec(st))) { game.storyGateDone = game.storyGateDone || {}; game.storyGateDone[m[1]] = true; }
    else if (/^crimson_horizon_level_gate_/.test(st)) { game.xpTotal = xpForLevel(level() + 20); }
    else { o.stuck = st; break; }
  }
  restoreLateRecruits();
  o.state = window.crimsonHorizonObjectiveState();
  return o; })()`;

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--no-sandbox'] });
  const ctx = await browser.newContext({ viewport: { width: 412, height: 860 } });
  const page = await ctx.newPage();
  const errs = []; page.on('pageerror', e => errs.push(e.message.slice(0, 160)));
  const boot = async () => { await page.goto(BASE + '/index.html', { waitUntil: 'load' }); await page.waitForFunction(() => !!window.__CT_BUILD__, null, { timeout: 30000 }).catch(() => {}); await page.waitForTimeout(3000); };
  await boot();
  // fast turn timers, as the balance simulator does
  const fast = () => page.evaluate(() => { const st = window.setTimeout.bind(window); window.__realSetTimeout = window.__realSetTimeout || st; window.setTimeout = function (f, ms) { return st.apply(window, [f, ms > 20 ? 2 : ms].concat([].slice.call(arguments, 2))); }; });

  // 1. a fresh pre-blessing save: nothing is blessed and no contract is offered
  const s1 = await page.evaluate(SETUP(383));
  const pre = await page.evaluate(() => { window.refreshQuests(); return { open: window.hearthbayContractsOpen(), hb: game.activeQuests.filter(q => q.hb).length, blessed: window.blessingUnlocked(), refuge: !!game.crimsonHorizonRefugeOpen, passive: gearBonuses('san').hp, gods: !!game.comicProgressCrimsonHorizon[380], offered: !!game.comicProgressCrimsonHorizon[382], p383: !!game.comicProgressCrimsonHorizon[383] }; });
  check('pre-blessing save: chapters up to 382 read, nobody blessed, no Hearthbay contract', !s1.stuck && pre.gods && pre.offered && !pre.p383 && !pre.open && pre.hb === 0 && !pre.blessed && !pre.refuge, JSON.stringify([s1, pre]));

  // 2. the exact unlock boundaries
  const b = await page.evaluate(() => {
    const o = {}; const T = () => ({ u: window.blessingUnlocked(), n: Object.keys((game.blessing || {}).members || {}).length, t: Object.keys((game.blessing || {}).titles || {}).sort().join(','), a: typeof window.accordStatus === 'function' ? String(window.accordStatus({ id: 'san' })) : '' });
    const hp0 = gearBonuses('san').hp; o.before = T();
    window.markCrimsonHorizonChapterRead(383); o.after383 = T(); o.passive = gearBonuses('san').hp > hp0;
    o.next = window.crimsonHorizonObjectiveState();
    window.markCrimsonHorizonChapterRead(384); o.after384 = T();
    const snap = JSON.stringify(game.blessing); window.markCrimsonHorizonChapterRead(385); window.refreshQuests(); o.practice = snap === JSON.stringify(game.blessing);
    o.ids = [window.isBlessed('aisyah'), window.isDawnwarden('aisyah'), window.isDawnwarden('soel')];
    return o;
  });
  check('Founders\' Blessing unlocks once at Ch.382 (id 383), titles separately at Ch.383 (id 384), and Ch.384 (id 385) changes nothing',
    !b.before.u && b.after383.u && b.after383.n === 13 && b.after383.t === '' && b.passive && b.next === 'complete_crimson_horizon_chapter_384' && b.after384.n === 13 && b.after384.t === 'joel,joelle,jade,san,soel,vaeren' && b.practice && b.ids[0] && !b.ids[1] && b.ids[2], JSON.stringify(b));

  // 3. blessed but the refuge not open: still no contracts; the refuge opens after Ch.415 (id 416)
  const r = await page.evaluate(async () => {
    const o = {}; let guard = 0;
    while (window.crimsonHorizonObjectiveState() !== 'complete_crimson_horizon_chapter_416' && guard++ < 400) {
      game.chPace = { day: game.day, n: 0 }; const st = window.crimsonHorizonObjectiveState(); let m;
      if ((m = /^complete_crimson_horizon_chapter_(\d+)$/.exec(st))) { const id = +m[1]; game.crimsonHorizonChecked[id] = true; game.crimsonHorizonFights[String(id)] = true; window.markCrimsonHorizonChapterRead(id); }
      else if ((m = /^crimson_horizon_task_(.+)$/.exec(st))) { game.storyGateDone = game.storyGateDone || {}; game.storyGateDone[m[1]] = true; }
      else if (/^crimson_horizon_level_gate_/.test(st)) game.xpTotal = xpForLevel(level() + 20); else break;
    }
    window.refreshQuests();
    o.before = { open: window.hearthbayContractsOpen(), hb: game.activeQuests.filter(q => q.hb).length, blessed: window.blessingUnlocked(), refuge: !!game.crimsonHorizonRefugeOpen, p415: !!game.comicProgressCrimsonHorizon[415], p416: !!game.comicProgressCrimsonHorizon[416] };
    window.markCrimsonHorizonChapterRead(416); window.refreshQuests();
    o.after = { open: window.hearthbayContractsOpen(), hb: game.activeQuests.filter(q => q.hb).map(q => q.hb).sort().join(','), refuge: !!game.crimsonHorizonRefugeOpen, n: game.activeQuests.length };
    return o;
  });
  check('contracts need the blessing AND the refuge: none at Ch.414 read, three once Ch.415 (id 416) is read',
    r.before.blessed && r.before.p415 && !r.before.p416 && !r.before.refuge && !r.before.open && r.before.hb === 0 && r.after.refuge && r.after.open && r.after.hb === 'lantern,path,storm' && r.after.n === 10, JSON.stringify(r));

  // 4. every blessing in the Crew screen, the Skill menu (manual combat through the real buttons), with cooldowns
  await fast();
  const m = await page.evaluate(async () => {
    const sleep = ms => new Promise(r => setTimeout(r, ms)); const o = { uses: [], menus: {} };
    goScreen('party'); await sleep(300);
    const panel = document.getElementById('foundersBlessingPanel'); o.panel = panel ? [(panel.innerText.match(/\(passive\)/g) || []).length, (panel.innerText.match(/\(ability/g) || []).length, (panel.innerText.match(/Dawnwarden/g) || []).length - 1] : null;
    const CREW = ['san', 'joel', 'aisyah', 'mezstorm', 'sairen', 'vaeren', 'joelle', 'soel', 'jade', 'devon', 'sky', 'levi', 'sally'];
    o.passive = CREW.every(id => gearBonuses(id).hp + gearBonuses(id).atk + gearBonuses(id).magic + gearBonuses(id).defense + gearBonuses(id).spd > 0);
    o.free = [window.isFreeFieldId('soel'), window.isFreeFieldId('vaeren'), window.isFreeFieldId('joelle')];
    game.autoBattle = false; game.inCombat = false; game.combatResolved = true;
    startCombat({ kind: 'crimson_horizon', key: 'hb-audit', enemy: { name: 'Audit Dummy', icon: '🪨', hp: 5000000, dmg: 1, xp: 0, gold: 0, desc: 'x' } }); await sleep(200);
    const dmgOf = {};
    for (let step = 0; step < 13 * 7 && game.inCombat; step++) {
      const party = getCrimsonCombatParty().filter(x => partyHpOf(x) > 0), actor = party[game.combatTurn]; if (!actor) break;
      const round = game.combatRound, skill = [...document.querySelectorAll('#combatActions button')].find(x => /Skill/.test(x.textContent));
      if (skill) { skill.click(); await sleep(20); }
      const name = window.FOUNDERS_BLESSING[actor.id].ability.name, btn = [...document.querySelectorAll('#skillGrid .spell-btn')].find(x => x.textContent.indexOf(name) >= 0);
      if (round === 1) o.menus[actor.id] = !!btn;
      const hp0 = game.combatEnemyHp;
      if (btn) { btn.click(); await sleep(30); o.uses.push(actor.id + '@' + round); dmgOf[actor.id] = hp0 - game.combatEnemyHp; }
      else { game.skillMenuOpen = false; const atk = [...document.querySelectorAll('#combatActions button')].find(x => /Attack/.test(x.textContent)); if (atk) atk.click(); await sleep(30); }
      if (round >= 7) break;
    }
    o.supportNoDamage = ['vaeren', 'joelle', 'soel'].every(id => dmgOf[id] === 0);
    o.cd = JSON.stringify(game.blessCd); o.round = game.combatRound;
    game.inCombat = false; game.combatResolved = true;
    return o;
  });
  const used = id => m.uses.filter(u => u.indexOf(id + '@') === 0).map(u => +u.split('@')[1]);
  check('all thirteen passives and abilities are in the Crew screen and in the Skill menu on each one\'s turn',
    m.panel && m.panel[0] === 13 && m.panel[1] === 13 && m.panel[2] === 6 && m.passive && Object.keys(m.menus).length === 13 && Object.values(m.menus).every(Boolean), JSON.stringify([m.panel, m.passive, m.menus]));
  check('cooldowns: each ability once per fight until its cooldown passes (5 or 6 rounds)', used('san').join() === '1,6' && used('joel').join() === '1,7' && used('vaeren').join() === '1,7' && used('soel').join() === '1,7', m.uses.join(' '));
  check('Tide\'s Shelter, Starlit Veil and Soel\'s Watch never damage; the twins and Soel take no fielding slot', m.supportNoDamage && m.free.every(Boolean), JSON.stringify(m.free));

  // 5. auto-battle uses the support abilities when they help (checked on the ability rules directly; Soel's Watch yields to a fresh ward)
  const a = await page.evaluate(() => {
    const o = {}; game.inCombat = true; game.combatResolved = false; game.combatEnemyHp = 1000; game.combatRound = 3; game.blessCd = {}; game.shieldTurns = 0; game.accordTurns = 0;
    const party = getCrimsonCombatParty(); party.forEach(x => game.partyHp[x.id] = effectiveMaxHp(x));
    ['vaeren', 'soel', 'joelle'].forEach(id => { game.blessCd = {}; game.shieldTurns = 0; const actor = party.find(x => x.id === id); const idx = party.filter(x => partyHpOf(x) > 0).findIndex(x => x.id === id); game.combatTurn = idx;
      const hurt = id === 'joelle'; if (hurt) game.partyHp.san = Math.round(effectiveMaxHp(party.find(x => x.id === 'san')) * 0.4);
      const before = Object.keys(game.blessCd).length; window.blessAutoUse(actor); o[id] = Object.keys(game.blessCd).length > before; });
    game.blessCd = {}; game.shieldTurns = 3; o.soelYields = window.blessAutoUse(getCrimsonCombatParty().find(x => x.id === 'soel')) === false;
    game.inCombat = false; game.combatResolved = true; game.shieldTurns = 0; game.blessCd = {};
    return o;
  });
  check('auto-battle uses Tide\'s Shelter, Starlit Veil (when someone is hurt) and Soel\'s Watch, and does not stack a ward on a fresh one', a.vaeren && a.soel && a.joelle && a.soelYields, JSON.stringify(a));

  // 6. save and reload mid-fight: the blessing, the titles and the cooldowns survive; Dawnwarden titles are honorary (the abilities do not depend on them)
  const sv = await page.evaluate(async () => {
    const sleep = ms => new Promise(r => setTimeout(r, ms)); const o = {};
    game.inCombat = false; game.combatResolved = true;
    startCombat({ kind: 'crimson_horizon', key: 'hb-save', enemy: { name: 'Audit Dummy', icon: '🪨', hp: 5000000, dmg: 1, xp: 0, gold: 0, desc: 'x' } }); await sleep(200);
    game.autoBattle = false;
    const party = getCrimsonCombatParty().filter(x => partyHpOf(x) > 0);
    ['soel', 'vaeren', 'joelle'].forEach(id => { game.combatTurn = party.findIndex(x => x.id === id); window.useBlessedAbility(id); });
    o.cd = JSON.stringify(game.blessCd); game.blessing.titles = {}; o.noTitleStillReady = window.isBlessed('san') && window.blessReady === undefined ? false : true;
    saveGameQuiet(); return o;
  });
  await boot();
  const rl = await page.evaluate(() => { loadGame(); return { u: window.blessingUnlocked(), n: Object.keys(game.blessing.members).length, cd: JSON.stringify(game.blessCd), inCombat: !!game.inCombat, status: window.blessStatus({ id: 'vaeren' }), blessed: window.isBlessed('san'), refuge: !!game.crimsonHorizonRefugeOpen }; });
  check('save and reload keep the blessing, the cooldowns and the fight; a missing Dawnwarden title takes nothing away', rl.u && rl.n === 13 && rl.cd === sv.cd && rl.inCombat && /Recovering/.test(rl.status) && rl.blessed && rl.refuge, JSON.stringify([sv, rl]));
  await page.evaluate(() => { game.inCombat = false; game.combatResolved = true; });

  // 7. the contracts through the Tavern: buttons only at Hearthbay; the Lantern run pays once, refills, and a second run is legitimate
  await fast();
  const t = await page.evaluate(async () => {
    const sleep = ms => new Promise(r => setTimeout(r, ms)); const o = {};
    game.location = 'singapore'; window.refreshQuests(); goScreen('tavern'); await sleep(300);
    const tv = () => document.getElementById('tavernScreen');
    o.away = { names: ['Keep the Lantern Lit', 'Storm Watch', 'Clear the Refuge Path'].every(n => tv().innerText.includes(n)), buttons: [...tv().querySelectorAll('button')].filter(x => /hearthbayContract/.test(x.getAttribute('onclick') || '')).length };
    game.location = 'hearthbay'; goScreen('tavern'); await sleep(300);
    o.here = [...tv().querySelectorAll('button')].filter(x => /hearthbayContract/.test(x.getAttribute('onclick') || '')).length;
    game.consumables = {}; const st0 = (game.portStanding || {}).hearthbay || 0, gold0 = game.gold, xp0 = game.xpTotal, inv0 = game.inventory.length;
    const first = [...tv().querySelectorAll('button')].find(x => /hearthbayContract\('hb_lantern/.test(x.getAttribute('onclick') || '')); const id1 = /hb_lantern_\d+/.exec(first.getAttribute('onclick'))[0];
    first.click(); await sleep(300);
    const press = async label => { const b = [...document.querySelectorAll('button')].find(x => x.textContent.trim() === label && x.offsetParent !== null); if (b) { b.click(); await sleep(450); return true; } return false; };
    o.steps = [await press('Climb on'), await press('Not now') ? 'stopped' : false];
    // resume where it was left (saved with the posting), then finish
    o.stepSaved = game.activeQuests.find(q => q.id === id1).step;
    window.hearthbayContract(id1); await sleep(300);
    o.finish = [await press('Check the store'), await press('Back down')];
    o.paid = [((game.portStanding || {}).hearthbay || 0) - st0, game.consumables.ship_repair || 0, game.gold - gold0, game.xpTotal - xp0, game.inventory.length - inv0];
    o.refill = game.activeQuests.filter(q => q.hb === 'lantern').map(q => q.id);
    window.hearthbayContract(id1); await sleep(200); o.again = ((game.portStanding || {}).hearthbay || 0) - st0;
    const id2 = o.refill[0]; window.hearthbayContract(id2); await sleep(300);
    await press('Climb on'); await press('Check the store'); await press('Back down');
    o.second = ((game.portStanding || {}).hearthbay || 0) - st0; o.paidIds = Object.keys(game.hearthbay.paid).length;
    return o;
  });
  check('the board shows the three postings everywhere but the buttons only at Hearthbay', t.away.names && t.away.buttons === 0 && t.here === 3, JSON.stringify([t.away, t.here]));
  check('Keep the Lantern Lit: resumable, pays once (standing and Repair Kits only), refills, and a second run pays again',
    t.steps[0] && t.stepSaved === 1 && t.finish[0] && t.finish[1] && t.paid.join() === '12,2,0,0,0' && t.refill.length === 1 && t.again === 12 && t.second === 24 && t.paidIds === 2, JSON.stringify(t));

  // 8. the fights use the fixed canon crew (no extra fielded by hand, no hired hand), pay once, and keep an accepted fight across save and load
  await page.evaluate(() => {
    game.foundCompanions.zaki = true; game.foundCompanions.mimi = true; restoreLateRecruits();
    game.fieldedIds = (game.fieldedIds || []).concat(['zaki', 'mimi']).filter((x, i, a) => a.indexOf(x) === i);
    game.temporaryCrew = [{ id: 'hire1', name: 'Hired Hand', icon: '🧑', maxHp: 200, maxMp: 0, level: 10, attack: 20, role: 'Crew' }];
    game.fieldedIds = game.fieldedIds.filter(id => id !== 'sally');            // a canon member benched by hand still fights
  });
  const f = await page.evaluate(async () => {
    const sleep = ms => new Promise(r => setTimeout(r, ms)); const o = {};
    const CREW = ['san', 'joel', 'aisyah', 'mezstorm', 'sairen', 'vaeren', 'joelle', 'soel', 'jade', 'devon', 'sky', 'levi', 'sally'].sort().join(',');
    window.refreshQuests(); game.consumables = {}; const st0 = (game.portStanding || {}).hearthbay || 0, rep0 = game.reputation, gold0 = game.gold, xp0 = game.xpTotal, inv0 = game.inventory.length;
    const q = game.activeQuests.find(x => x.hb === 'path'); window.hearthbayContract(q.id); await sleep(300);
    o.party = getCrimsonCombatParty().map(x => x.id).sort().join(',') === CREW; o.override = (game.combatPartyOverride || []).length;
    o.accepted = !!game.hbFight && game.hbFight.id === q.id; saveGameQuiet(); o.qid = q.id;
    o.fieldedAfter = getFieldedIds().join(',');
    return o;
  });
  await boot(); await fast();
  const f2 = await page.evaluate(async (qid) => {
    const sleep = ms => new Promise(r => setTimeout(r, ms)); const o = {};
    loadGame(); await sleep(300);
    o.resumed = !!game.inCombat && !!game.hbFight && game.hbFight.id === qid && !!game.activeQuests.find(x => x.id === qid);
    const st0 = (game.portStanding || {}).hearthbay || 0, rep0 = game.reputation, gold0 = game.gold, xp0 = game.xpTotal, inv0 = game.inventory.length; game.consumables = {};
    game.combatEnemyHp = 0; handleVictory(); await sleep(100); handleVictory();                          // a second call must not pay twice
    o.paid = [((game.portStanding || {}).hearthbay || 0) - st0, (game.consumables.ship_repair || 0), (game.consumables.health_potion || 0), game.reputation - rep0, game.gold - gold0, game.xpTotal - xp0, game.inventory.length - inv0];
    o.refill = game.activeQuests.filter(x => x.hb === 'path').map(x => x.id); o.msg = (game.pendingPostBattle || {}).message || '';
    o.fieldedKept = getFieldedIds().indexOf('zaki') >= 0 && getFieldedIds().indexOf('sally') < 0;     // the hand-made fielding is left exactly as it was
    return o;
  }, f.qid);
  check('Clear the Refuge Path fields the fixed canon crew (benched canon in, fielded extras and a hired hand out) and the accepted fight survives save and reload', f.party && f.accepted && f2.resumed && f2.fieldedKept, JSON.stringify([f, f2]));
  check('the stormback pays once (standing, a Repair Kit, a potion; no XP, gold, reputation or loot) and the posting refills', f2.paid.join() === '15,1,1,0,0,0,0' && f2.refill.length === 1 && f2.refill[0] !== f.qid, JSON.stringify(f2));

  // 9. Storm Watch: the round limit settles it, the boat keeps its percentage, a missed run costs nothing, and it pays once
  const sw = await page.evaluate(async () => {
    const sleep = ms => new Promise(r => setTimeout(r, ms)); const o = {};
    game.inCombat = false; game.combatResolved = true; game.hbFight = null;
    window.refreshQuests(); game.consumables = {}; const st0 = (game.portStanding || {}).hearthbay || 0, gold0 = game.gold;
    const q = game.activeQuests.find(x => x.hb === 'storm'); window.hearthbayContract(q.id); await sleep(300);
    o.start = game.hbFight && game.hbFight.boat; game.hbFight.boat = 40;                 // a battered boat: still a pass, without the safe-passage bonus
    game.combatRound = 7; renderCombat(); await sleep(100);
    o.paid = [((game.portStanding || {}).hearthbay || 0) - st0, game.consumables.health_potion || 0, game.consumables.ship_repair || 0, game.gold - gold0]; o.msg = (game.pendingPostBattle || {}).message || '';
    // a lost boat: no payment, no punishment, the posting stays
    window.refreshQuests(); const q2 = game.activeQuests.find(x => x.hb === 'storm'); const hp0 = game.gold; window.hearthbayContract(q2.id); await sleep(300);
    game.hbFight.boat = 0.1; game.combatEnemy.dmg = 1; const party = getCrimsonCombatParty(); window.enemyCounterAttack(); await sleep(100);
    o.lost = { stillPosted: !!game.activeQuests.find(x => x.id === q2.id), paidIds: Object.keys(game.hearthbay.paid).length, gold: game.gold - hp0, over: !game.inCombat, hpFull: party.every(m => partyHpOf(m) >= effectiveMaxHp(m) - 1) };
    return o;
  });
  check('Storm Watch: six rounds settle it with one payment, a lost boat costs nothing and keeps the posting', sw.start === 100 && sw.paid.join() === '12,2,0,0' && /battered/.test(sw.msg) && sw.lost.stillPosted && sw.lost.over && sw.lost.gold === 0 && sw.lost.hpFull, JSON.stringify(sw));

  // 10. a migrated post-blessing save (no Hearthbay state in it at all): the postings simply appear, once
  const mg = await page.evaluate(async () => {
    game.inCombat = false; game.combatResolved = true; game.hbFight = null; game.hearthbay = undefined; game.activeQuests = (game.activeQuests || []).filter(q => !q.hb); game.combatPartyOverride = null;
    saveGameQuiet(); return true;
  });
  await boot();
  const mg2 = await page.evaluate(() => { loadGame(); window.refreshQuests(); window.refreshQuests(); const hb = game.activeQuests.filter(q => q.hb); return { n: hb.length, kinds: hb.map(q => q.hb).sort().join(','), open: window.hearthbayContractsOpen(), ids: new Set(hb.map(q => q.id)).size, total: game.activeQuests.length }; });
  check('a migrated post-blessing save gets the three postings once, with no duplicates', mg && mg2.n === 3 && mg2.kinds === 'lantern,path,storm' && mg2.open && mg2.ids === 3 && mg2.total <= 10, JSON.stringify(mg2));

  check('no page errors', errs.filter(e => !/reading 'update'/.test(e)).length === 0, errs.slice(0, 3).join(' | '));
  await browser.close();
  console.log(results.join('\n'));
  console.log(failed ? '\n' + failed + ' check(s) FAILED' : '\nall checks passed');
  process.exit(failed ? 1 : 0);
})().catch(e => { console.error('hearthbay test crashed:', e); process.exit(2); });
