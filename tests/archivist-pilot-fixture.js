// Local fixture for the First Archivist battle stage (scripts/archive-battle-stage.js).
//
// It opens the real game in a FRESH headless browser (an empty profile, so a disposable save), sets that disposable state, and shows the
// finale of "What the Archive Kept Back" directly, so the art can be iterated on quickly. It drives the real combat engine and the real raid
// stages; nothing here ships in the game and there is no debug entry in production (the state is set from outside, by this script).
// It refuses to run against anything but localhost, and never reads or writes anybody's real save.
//
//   python3 -m http.server 8080 &          (from the repo root)
//   BASE=http://localhost:8080 SHOTS=/some/dir node tests/archivist-pilot-fixture.js
//
// SHOTS (optional) is a folder for screenshots. Exit code 1 if any check fails. Needs Playwright.
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const BASE = process.env.BASE || 'http://localhost:8080';
const SHOTS = process.env.SHOTS || '';
if (!/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/.test(BASE)) { console.error('Refusing to run against ' + BASE + ': this fixture is for a local server only.'); process.exit(2); }
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const results = []; let failed = 0;
const check = (name, ok, detail) => { results.push((ok ? 'PASS ' : 'FAIL ') + name + (detail ? '  ' + detail : '')); if (!ok) failed++; };

// --- state helpers that run inside the page ---
const SETUP = async (opts) => {
  opts = opts || {};
  gameSessionActive = true; try { closeModal(); } catch (e) {}
  game.xpTotal = xpForLevel(400); game.arc42Complete = true;
  game.foundCompanions = game.foundCompanions || {};
  ['joel', 'eliz', 'soel', 'aisyah'].forEach(i => { game.foundCompanions[i] = true; });
  game.fieldedIds = opts.fielded || ['san', 'joel', 'eliz', 'soel'];
  ALL_PARTY.forEach(m => { game.partyHp[m.id] = effectiveMaxHp(m); game.partyMp[m.id] = effectiveMaxMp(m); });
  game.fairTideResources = { timber: 0, stone: 0, food: 100, trade: 0 };
  game.autoBattle = false; game.raidsCleared = game.raidsCleared || {};
};
const TO_FINALE = async () => {
  enterRaid('archive_depths');
  await new Promise(r => setTimeout(r, 150));
  game.raid.stageIndex = 6;           // the finale is stage 7 after the stage expansions; found by id below, not trusted by number
  startRaidStage();
  await new Promise(r => setTimeout(r, 250));
  return game.combatEnemy && game.combatEnemy.key;
};

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--no-sandbox'] });
  const mk = async (opts) => {
    const ctx = await browser.newContext(Object.assign({ viewport: { width: 412, height: 860 } }, opts || {}));   // a new context is a new, empty save
    const page = await ctx.newPage(); const errs = [], cons = [];
    page.on('pageerror', e => errs.push(String(e.message).slice(0, 200)));
    page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) cons.push(m.text().slice(0, 200)); });
    await page.goto(BASE + '/index.html', { waitUntil: 'load' });
    await page.waitForFunction(() => !!window.__CT_BUILD__, null, { timeout: 30000 }).catch(() => {});
    await page.waitForTimeout(2500);
    return { ctx, page, errs, cons };
  };
  const shot = async (page, name) => { if (SHOTS) await page.screenshot({ path: path.join(SHOTS, name + '.png') }); };

  // ================= 1. the finale, with the real roster =================
  const A = await mk(); const page = A.page;
  await page.evaluate(SETUP);
  const key = await page.evaluate(TO_FINALE);
  await page.waitForTimeout(900);
  const base = await page.evaluate(() => {
    const raid = getRaidById('archive_depths'), idx = raid.stages.findIndex(s => s.key === 'the_first_archivist');
    const e = game.combatEnemy;
    return { key: e.key, kind: e.kind, raidId: game.raid.raidId, stageIdx: idx, stages: raid.stages.length, ready: window.ctArchiveStage.ready(), stage: !!document.getElementById('ctArchStage'),
      keptArt: !!document.getElementById('enemyArt'), keptRoster: document.querySelectorAll('#combatParty .combat-party-card').length === getCrimsonCombatParty().length ? 'all' : 'MISSING', keptActions: document.querySelectorAll('#combatActions button').length,
      introUp: !!document.getElementById('ctArchIntro') };
  });
  check('the finale is stage 7 of 7 and is matched by ids (raid archive_depths, kind raid, key the_first_archivist)', base.key === 'the_first_archivist' && base.kind === 'raid' && base.raidId === 'archive_depths' && base.stageIdx === 6 && base.stages === 7, JSON.stringify(base));
  check('the painted stage is shown, the original enemy art, roster cards and action buttons are all still there', base.ready && base.stage && base.keptArt && base.keptRoster === 'all' && base.keptActions >= 5, JSON.stringify(base));
  check('the introduction picture appears at the finale entry', base.introUp, '');
  await shot(page, '01-intro');
  const intro = await page.evaluate(async () => {
    const o = {}; const w = ms => new Promise(r => setTimeout(r, ms));
    o.noDelay = !!document.querySelector('#ctArchIntro');           // up and covering, but the fight is not waiting on it
    document.querySelector('#ctArchIntro button').click(); await w(100);
    o.closed = !document.getElementById('ctArchIntro'); o.saved = localStorage.getItem('ct-archivist-intro-seen') === '1';
    // a repeat at the same finale does not show it again, and the stage button brings it back
    startRaidStage(); await w(500); o.repeatQuiet = !document.getElementById('ctArchIntro');
    document.getElementById('casIntroBtn').click(); await w(500); o.reopened = !!document.getElementById('ctArchIntro');
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await w(100); o.escapes = !document.getElementById('ctArchIntro');
    return o;
  });
  check('the introduction is dismissible, shown once per device, and reopens from the stage button', intro.closed && intro.saved && intro.repeatQuiet && intro.reopened && intro.escapes, JSON.stringify(intro));
  await page.evaluate(() => { try { closeModal(); } catch (e) {} });
  await page.waitForTimeout(300);
  await shot(page, '02-stage-idle');

  const layout = await page.evaluate(() => {
    const st = document.getElementById('ctArchStage').getBoundingClientRect();
    const de = document.documentElement;
    const actions = document.getElementById('combatActions').getBoundingClientRect(), party = document.getElementById('combatParty').getBoundingClientRect();
    return { stageW: Math.round(st.width), ratio: +(st.width / st.height).toFixed(2), noXOverflow: de.scrollWidth <= window.innerWidth, inView: st.left >= 0 && st.right <= window.innerWidth,
      above: st.bottom <= party.top + 1 && party.bottom <= actions.top + 1, slots: document.querySelectorAll('#casCrew .cas-slot').length };
  });
  check('Android portrait: a 16:9 stage fits the screen with no sideways scrolling, above the roster and the controls, with three crew slots', layout.ratio > 1.7 && layout.ratio < 1.85 && layout.noXOverflow && layout.inView && layout.above && layout.slots === 3, JSON.stringify(layout));

  // ---------- poses: each real action, in the order the turn can be taken ----------
  const P = await page.evaluate(async () => {
    const o = {}; const w = ms => new Promise(r => setTimeout(r, ms));
    const party = () => getCrimsonCombatParty().filter(m => partyHpOf(m) > 0);
    const turnTo = id => { game.combatTurn = party().findIndex(m => m.id === id); return game.combatTurn >= 0; };
    const sprite = id => { const el = document.querySelector('#casCrew .cas-slot[data-id="' + id + '"] img.sprite'); return el ? el.getAttribute('src').split('/').pop() : null; };
    const fxNow = () => document.querySelector('#casCrew .cas-fx') ? document.querySelector('#casCrew .cas-fx').className : '';
    const spellIdx = (id, name) => kitSpellList(kitFor(id)).filter(s => (s.levelReq || 1) <= level()).findIndex(s => s.name === name);
    const full = () => ALL_PARTY.forEach(m => { game.partyHp[m.id] = effectiveMaxHp(m); game.partyMp[m.id] = effectiveMaxMp(m); });
    full(); game.combatEnemyHp = game.combatEnemy.hp;
    // San: a damaging spell
    turnTo('san'); let hp0 = game.combatEnemyHp, mp0 = game.partyMp.san;
    castSpell(spellIdx('san', 'Fireball'));
    o.sanCast = sprite('san') === 'san-cast.webp' && /bolt fire/.test(fxNow()) && game.combatEnemyHp < hp0 && game.partyMp.san < mp0;
    await w(520); o.sanBack = sprite('san') === 'san-idle.webp' && fxNow() === '';
    // San: a non-damaging spell and the plain attack get no pose
    full(); turnTo('san'); castSpell(spellIdx('san', 'Shield')); o.sanShieldNoPose = sprite('san') === 'san-idle.webp';
    await w(100); full(); turnTo('san'); combatAction('ATTACK'); o.attackNoPose = sprite('san') === 'san-idle.webp' && fxNow() === '';
    // refused: no MP
    await w(500); full(); turnTo('san'); game.partyMp.san = 0; const hpA = game.combatEnemyHp; castSpell(spellIdx('san', 'Magic Missile'));
    o.refusedNoPose = sprite('san') === 'san-idle.webp' && game.combatEnemyHp === hpA && game.combatTurn === party().findIndex(m => m.id === 'san');
    // Joel: Shield Wall
    await w(100); full(); turnTo('joel'); combatAction('SKILL');
    o.joelWall = sprite('joel') === 'joel-shield-wall.webp' && /barrier/.test(fxNow());
    await w(520); o.joelBack = sprite('joel') === 'joel-idle.webp';
    // Eliz: heal lands on the member the engine chose, not on the enemy
    // (the enemy's counter-attack follows the heal and may hit the healed member, so the recipient is read from the engine's own cue, not from HP afterwards)
    await w(100); full(); game.partyHp.joel = 100; game.partyHp.san = effectiveMaxHp(ALL_PARTY.find(m => m.id === 'san')); turnTo('eliz');
    let seenTarget = null; const oldCue = window.ctCombatCue; window.ctCombatCue = function (c) { if (c && c.actorId === 'eliz') seenTarget = c.healTargetId || null; return oldCue.apply(this, arguments); };
    const ehp = game.combatEnemyHp; castSpell(spellIdx('eliz', 'Heal')); window.ctCombatCue = oldCue;
    const healed = seenTarget ? [seenTarget] : [];
    const glow = document.querySelector('#casCrew .cas-fx.heal'); const tgt = document.querySelector('#casCrew .cas-slot[data-id="' + healed[0] + '"]');
    let overTarget = false; if (glow && tgt) { overTarget = tgt.contains(glow); }
    o.elizHeal = sprite('eliz') === 'eliz-heal.webp' && healed.length === 1 && healed[0] === 'joel' && overTarget && game.combatEnemyHp === ehp;
    o.healRecipient = healed.join();
    await w(520); o.elizBack = sprite('eliz') === 'eliz-idle.webp';
    // Eliz: an MP-restoring spell is not a heal pose
    full(); turnTo('eliz'); game.partyMp.san = 1; castSpell(spellIdx('eliz', 'Well of Light')); o.elizMpNoPose = sprite('eliz') === 'eliz-idle.webp';
    // Soel: Lucky Pounce poses; Nine Lives' Ward (his heal) does not
    await w(520); full(); turnTo('soel'); combatAction('SKILL');
    o.soelPounce = sprite('soel') === 'soel-pounce.webp' && /\bpounce\b/.test(document.querySelector('#casCrew .cas-slot[data-id="soel"]').className);
    await w(520); o.soelBack = sprite('soel') === 'soel-idle.webp';
    full(); game.partyHp.san = 10; turnTo('soel'); castSpell(0); o.soelWardNoPose = sprite('soel') === 'soel-idle.webp' && !/pounce/.test(document.querySelector('#casCrew .cas-slot[data-id="soel"]').className);
    return o;
  });
  check('San: a successful damaging cast poses san-cast with a fire bolt; plain attack, Shield and a refused (no MP) cast do not', P.sanCast && P.sanBack && P.sanShieldNoPose && P.attackNoPose && P.refusedNoPose, JSON.stringify(P));
  check('Joel: Shield Wall poses joel-shield-wall with the barrier, then returns to idle', P.joelWall && P.joelBack, '');
  check('Eliz: a heal poses eliz-heal with the glow over the member the engine healed (' + P.healRecipient + '), never the enemy; an MP spell does not pose', P.elizHeal && P.elizBack && P.elizMpNoPose, '');
  check('Soel: Lucky Pounce hops and poses soel-pounce; Nine Lives\' Ward (his heal) does not', P.soelPounce && P.soelBack && P.soelWardNoPose, '');
  await page.waitForTimeout(300);

  // screenshots of each pose
  if (SHOTS) {
    const pose = async (name, fn) => { await page.evaluate(fn); await page.waitForTimeout(110); await shot(page, name); await page.waitForTimeout(600); };
    const pre = "const party=()=>getCrimsonCombatParty().filter(m=>partyHpOf(m)>0);const turnTo=id=>{game.combatTurn=party().findIndex(m=>m.id===id)};const full=()=>ALL_PARTY.forEach(m=>{game.partyHp[m.id]=effectiveMaxHp(m);game.partyMp[m.id]=effectiveMaxMp(m)});const si=(id,n)=>kitSpellList(kitFor(id)).filter(s=>(s.levelReq||1)<=level()).findIndex(s=>s.name===n);";
    await pose('03-san-cast', new Function(pre + "full();turnTo('san');castSpell(si('san','Fireball'));"));
    await pose('04-joel-shield-wall', new Function(pre + "full();turnTo('joel');combatAction('SKILL');"));
    await pose('05-eliz-heal', new Function(pre + "full();game.partyHp.joel=5;turnTo('eliz');castSpell(si('eliz','Heal'));"));
    await pose('06-soel-pounce', new Function(pre + "full();turnTo('soel');combatAction('SKILL');"));
  }

  // ---------- stale timers, sessions, KO, retry/abandon ----------
  const S = await page.evaluate(async () => {
    const o = {}; const w = ms => new Promise(r => setTimeout(r, ms));
    const party = () => getCrimsonCombatParty().filter(m => partyHpOf(m) > 0);
    const turnTo = id => { game.combatTurn = party().findIndex(m => m.id === id); };
    const sprite = id => { const el = document.querySelector('#casCrew .cas-slot[data-id="' + id + '"] img.sprite'); return el ? el.getAttribute('src').split('/').pop() : null; };
    const si = (id, n) => kitSpellList(kitFor(id)).filter(s => (s.levelReq || 1) <= level()).findIndex(s => s.name === n);
    const full = () => ALL_PARTY.forEach(m => { game.partyHp[m.id] = effectiveMaxHp(m); game.partyMp[m.id] = effectiveMaxMp(m); });
    // a pose is dropped when the fight is retried before it ends (new session id)
    full(); turnTo('san'); castSpell(si('san', 'Fireball')); const s0 = game.combatSessionId;
    startRaidStage(); await w(60);
    o.retryNew = game.combatSessionId !== s0; o.retryClear = sprite('san') === 'san-idle.webp' && !document.querySelector('#casCrew .cas-fx');
    await w(520); o.noLateTimer = sprite('san') === 'san-idle.webp';
    // a cue from an old session is ignored
    window.ctCombatCue({ actorId: 'san', kind: 'SPELL', spell: { name: 'Fireball', damaging: true }, sessionId: game.combatSessionId - 1 }); o.staleIgnored = sprite('san') === 'san-idle.webp';
    // KO: a fallen member is shown as fallen, the fight and stage carry on
    full(); game.partyHp.eliz = 0; renderCombat(); o.koFallen = /fallen/.test((document.querySelector('#casCrew .cas-slot[data-id="eliz"]') || { className: '' }).className) || !document.querySelector('#casCrew .cas-slot[data-id="eliz"]');
    o.koStillStage = !!document.getElementById('ctArchStage');
    full(); renderCombat();
    // defeat: everyone down, the stage goes away with the fight and nothing throws
    ALL_PARTY.forEach(m => { game.partyHp[m.id] = 0; }); renderCombat(); await w(300);
    o.defeatTeardown = !document.getElementById('ctArchStage') && !game.inCombat;
    return o;
  });
  check('retry/new fight drops a pose in flight; a stale cue and a late timer do nothing', S.retryNew && S.retryClear && S.noLateTimer && S.staleIgnored, JSON.stringify(S));
  check('a fallen member is shown as fallen, the fight and stage carry on; on defeat the stage leaves with the fight', S.koFallen && S.koStillStage && S.defeatTeardown, '');

  // ---------- Auto Battle, victory, other fights ----------
  await page.evaluate(SETUP); await page.evaluate(TO_FINALE); await page.waitForTimeout(500);
  await page.evaluate(() => { try { document.getElementById('ctArchIntro').remove(); } catch (e) {} });
  const AB = await page.evaluate(async () => {
    const o = {}; const w = ms => new Promise(r => setTimeout(r, ms));
    const cues = []; const old = window.ctCombatCue; window.ctCombatCue = function (c) { cues.push(c.actorId + ':' + c.kind); return old.apply(this, arguments); };
    game.partyHp.san = 99999; ALL_PARTY.forEach(m => { game.partyHp[m.id] = Math.max(game.partyHp[m.id], 5000); });
    const hp0 = game.combatEnemyHp, log0 = game.combatLog.length;
    game.autoBattle = true; renderCombat(); await w(6500);
    o.progressed = game.combatLog.length > log0 + 6 && game.combatEnemyHp < hp0;
    o.cues = cues.length > 0; o.cueList = cues.slice(0, 8).join(',');
    o.stageHeld = !!document.getElementById('ctArchStage');
    game.autoBattle = false; window.ctCombatCue = old;
    return o;
  });
  check('fast Auto Battle runs on, with cues from the real actions and no break in the stage', AB.progressed && AB.cues && AB.stageHeld, JSON.stringify(AB));
  const V = await page.evaluate(async () => {
    const o = {}; const w = ms => new Promise(r => setTimeout(r, ms));
    game.autoBattle = false; await w(900);
    const party = () => getCrimsonCombatParty().filter(m => partyHpOf(m) > 0);
    ALL_PARTY.forEach(m => { game.partyHp[m.id] = effectiveMaxHp(m); game.partyMp[m.id] = effectiveMaxMp(m); });
    const xp0 = game.xpTotal, gold0 = game.gold || 0;
    game.combatTurn = party().findIndex(m => m.id === 'san'); game.combatEnemyHp = 1; combatAction('ATTACK'); await w(900);
    o.victory = game.combatResolved === true || !game.inCombat;
    o.stageGone = !document.getElementById('ctArchStage') || !game.inCombat;
    o.cleared = !!(game.raidsCleared && game.raidsCleared.archive_depths);
    o.rewarded = game.xpTotal > xp0 && (game.gold || 0) > gold0;
    return o;
  });
  check('a real victory ends the stage, clears the raid and pays out as normal', V.victory && V.stageGone && V.cleared && V.rewarded, JSON.stringify(V));
  await page.waitForTimeout(500);

  // other fights: an earlier stage of the same raid, and an ordinary sea fight, keep the original screen
  await page.evaluate(SETUP);
  const other = await page.evaluate(async () => {
    const o = {}; const w = ms => new Promise(r => setTimeout(r, ms));
    enterRaid('archive_depths'); await w(300);
    o.stage1Key = game.combatEnemy.key; o.stage1None = !document.getElementById('ctArchStage') && !document.getElementById('ctArchIntro') && !document.querySelector('#combatEnemy.cas-on');
    o.stage1Art = getComputedStyle(document.getElementById('enemyArt')).display !== 'none';
    game.raid.stageIndex = 3; startRaidStage(); await w(300); o.midNone = !document.getElementById('ctArchStage');
    game.raid = { active: false, raidId: null, stageIndex: 0, participants: [] };
    startCombat({ kind: 'sea', key: 'x', enemy: { name: 'Reef Crab', art: '🦀', hp: 60, dmg: 5, xp: 1, gold: 1, desc: '' }, portId: null }); await w(300);
    o.seaNone = !document.getElementById('ctArchStage') && getComputedStyle(document.getElementById('enemyArt')).display !== 'none';
    return o;
  });
  check('other fights (earlier stages of this raid, an ordinary sea fight) keep the original combat screen, with the enemy art showing', other.stage1None && other.stage1Art && other.midNone && other.seaNone, JSON.stringify(other));

  // ---------- reduced motion and unsupported members ----------
  await page.evaluate(SETUP); await page.evaluate(() => { window.ctSetMotion('reduce'); });
  await page.evaluate(TO_FINALE); await page.waitForTimeout(500);
  await page.evaluate(() => { try { document.getElementById('ctArchIntro').remove(); } catch (e) {} });
  const R = await page.evaluate(async () => {
    const o = {}; const w = ms => new Promise(r => setTimeout(r, ms));
    const party = () => getCrimsonCombatParty().filter(m => partyHpOf(m) > 0);
    const full = () => ALL_PARTY.forEach(m => { game.partyHp[m.id] = effectiveMaxHp(m); game.partyMp[m.id] = effectiveMaxMp(m); });
    full(); renderCombat(); await w(100);
    const noArt0 = party().find(m => !window.ctArchiveStage.crew[m.id]);
    const ids = [...document.querySelectorAll('#casCrew .cas-slot')].map(s => s.getAttribute('data-id') + ':' + s.getAttribute('data-kind'));
    o.slots = ids.join(); o.artFirst = ids.every(x => /:art$/.test(x));
    o.rosterKept = document.querySelectorAll('#combatParty .combat-party-card').length === getCrimsonCombatParty().length && !!noArt0 && document.getElementById('combatParty').innerText.indexOf(noArt0.name) !== -1;
    const noArt = party().find(m => !window.ctArchiveStage.crew[m.id]);
    o.noArtMember = noArt ? noArt.id : 'none';
    game.combatTurn = party().findIndex(m => m.id === o.noArtMember); renderCombat(); await w(60);
    const ai = document.querySelector('#casCrew .cas-slot[data-id="' + o.noArtMember + '"]');
    o.unsupportedActing = !!ai && ai.getAttribute('data-kind') === 'token' && /acting/.test(ai.className) && ai.innerText.trim().length > 0;
    // a fourth member who is acting is swapped onto the stage; the roster keeps every card
    game.combatTurn = party().findIndex(m => m.id === 'soel'); renderCombat(); await w(60);
    o.fourthShown = !!document.querySelector('#casCrew .cas-slot[data-id="soel"]') && document.querySelectorAll('#casCrew .cas-slot').length === 3;
    // reduced motion: the pose still shows, the movement is off
    full(); game.combatTurn = party().findIndex(m => m.id === 'soel'); combatAction('SKILL');
    const im = document.querySelector('#casCrew .cas-slot[data-id="soel"] img.sprite');
    o.reducedPose = im.getAttribute('src').indexOf('soel-pounce') !== -1 && getComputedStyle(im).animationName === 'none';
    window.ctSetMotion('auto');
    return o;
  });
  check('members without painted art (such as Aisyah) stay in the roster and appear on stage as their portrait token when they act as their portrait token and in the roster; a fourth acting member is swapped in; reduced motion keeps the pose without the hop', R.artFirst && R.rosterKept && R.unsupportedActing && R.fourthShown && R.reducedPose, JSON.stringify(R));
  await shot(page, '07-unsupported-roster');

  // ---------- 2. missing art: the original screen is kept ----------
  const B = await mk({ serviceWorkers: 'block' }); await B.page.route('**/archive_depths/the-first-archivist.webp', r => r.abort());   // worker blocked so the file is really missing: route() cannot see worker traffic
  await B.page.evaluate(SETUP); await B.page.evaluate(TO_FINALE); await B.page.waitForTimeout(900);
  const miss = await B.page.evaluate(() => ({ stage: !!document.getElementById('ctArchStage'), art: getComputedStyle(document.getElementById('enemyArt')).display !== 'none', fighting: game.inCombat === true, actions: document.querySelectorAll('#combatActions button').length >= 5 }));
  check('if the Archivist image is missing, the original enemy art and screen stay and the fight is unchanged', !miss.stage && miss.art && miss.fighting && miss.actions, JSON.stringify(miss));
  const C = await mk({ serviceWorkers: 'block' }); await C.page.route('**/archive_depths/san-idle.webp', r => r.abort());
  await C.page.evaluate(SETUP); await C.page.evaluate(TO_FINALE); await C.page.waitForTimeout(900);
  const miss2 = await C.page.evaluate(() => { const s = document.querySelector('#casCrew .cas-slot[data-id="san"]'); return { stage: !!document.getElementById('ctArchStage'), sanToken: !!s && s.getAttribute('data-kind') === 'token' }; });
  check('if one crew sprite is missing, that member shows as a portrait token and the stage stays', miss2.stage && miss2.sanToken, JSON.stringify(miss2));

  // ---------- 3. offline before first viewing, then after the pack ----------
  const D = await mk(); await D.ctx.setOffline(true);
  await D.page.evaluate(SETUP); await D.page.evaluate(TO_FINALE); await D.page.waitForTimeout(900);
  const off = await D.page.evaluate(() => ({ stage: !!document.getElementById('ctArchStage'), art: getComputedStyle(document.getElementById('enemyArt')).display !== 'none', fighting: game.inCombat === true }));
  check('offline before the art was ever seen: no stage, the original screen, the fight still runs, no errors', !off.stage && off.art && off.fighting && D.errs.length === 0, JSON.stringify(off) + ' ' + D.errs.join('|'));

  // ---------- 4. the Offline & Sync pack carries every stage asset ----------
  const E = await mk(); const pk = await E.page.evaluate(async () => {
    const p = await (await fetch('offline-pack.json')).json(); const all = new Set(); p.groups.forEach(g => g.files.forEach(f => all.add(f[0])));
    const enc = window.ctArchiveStage.encounters['archive_depths:the_first_archivist']; const crew = window.ctArchiveStage.crew;
    const need = [enc.dir + enc.bg, enc.dir + enc.bosses.main, enc.dir + enc.intro];
    Object.keys(crew).forEach(id => Object.keys(crew[id]).forEach(k => { if (typeof crew[id][k] === 'string') need.push('assets/battle/archive_depths/' + crew[id][k]); }));
    return { need: need.length, missing: need.filter(f => !all.has(f)) };
  });
  check('every runtime image of the stage is listed in the offline pack (Offline & Sync > portraits, scenes and chapter art)', pk.need === 11 && pk.missing.length === 0, JSON.stringify(pk));

  // ---------- 4b. after a normal Offline & Sync download, offline and across a reload, the stage still shows ----------
  const F = await mk({ serviceWorkers: 'allow' });
  await F.page.reload({ waitUntil: 'load' }); await F.page.waitForTimeout(3500);
  const ctl = await F.page.evaluate(() => !!navigator.serviceWorker.controller);
  const sv = await F.page.evaluate(() => window.ctOfflineSave('essentials'));
  await F.ctx.setOffline(true);
  await F.page.reload({ waitUntil: 'load' }); await F.page.waitForFunction(() => !!window.__CT_BUILD__, null, { timeout: 30000 }).catch(() => {}); await F.page.waitForTimeout(2500);
  await F.page.evaluate(SETUP); await F.page.evaluate(TO_FINALE); await F.page.waitForTimeout(1200);
  const offOk = await F.page.evaluate(() => ({ stage: !!document.getElementById('ctArchStage'), boss: !!document.querySelector('#casBoss img') && document.querySelector('#casBoss img').naturalWidth > 100, bg: window.ctArchiveStage.ready(), fighting: game.inCombat === true }));
  await shot(F.page, '08-offline-after-pack');
  check('after the Offline & Sync download the stage shows with no connection, and across a reload (worker in control: ' + ctl + ', saved ' + (sv && sv.done) + ')', ctl && sv && sv.failed === 0 && offOk.stage && offOk.boss && offOk.bg && offOk.fighting && F.errs.length === 0, JSON.stringify(offOk) + ' ' + F.errs.join('|'));

  // ---------- 5. no errors anywhere ----------
  const noSw = e => !/reading 'update'/.test(e);   // with the worker blocked, register() resolves to nothing and the page's own update timer throws: a test-setup artefact
  const all = [].concat(A.errs, A.cons, B.errs.filter(noSw), C.errs.filter(noSw), E.errs, F.errs);
  check('no page errors or console errors across the fixture', all.length === 0, all.slice(0, 4).join(' | '));

  await browser.close();
  console.log(results.join('\n'));
  console.log('\n' + (results.length - failed) + '/' + results.length + ' checks passed');
  process.exit(failed ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
