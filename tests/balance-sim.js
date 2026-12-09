// Balance simulator: runs every sequel fight (story, optional, group bosses) through the REAL combat engine under auto-battle, with a typical
// party at the level a player usually has at that point, and reports win rate, rounds and how much health the party has left.
//   BASE=http://localhost:8080 node tests/balance-sim.js            (all fights, 3 trials, two power presets)
//   TRIALS=8 FILTER=arc30 PRESETS=plain node tests/balance-sim.js
// It writes tests/balance-report.md. It is a guide for tuning, not a verdict: players equip gear, choose spells and pick their party differently.
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const BASE = process.env.BASE || 'http://localhost:8080';
const TRIALS = Number(process.env.TRIALS || 3), FILTER = (process.env.FILTER || '').toLowerCase();
const PRESETS = (process.env.PRESETS || 'plain,typical,strong').split(',');
// Extra attack/magic/health/defence per level, standing in for equipment. `typical` is calibrated to a real late-game party (about 540 HP on Jade at
// level 1384, from a player screenshot); `plain` is no equipment at all; `strong` is twice the typical gear.
const GEAR = { plain: 0, typical: 0.25, strong: 0.5, built: 0.325 };   // `built` = typical gear + about 60% of a full set of runes (+0.075) + five combat talents
const BASE_LEVEL = 600, LEVELS_PER_ARC = 6;

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--no-sandbox'] });
  const page = await (await browser.newContext({ viewport: { width: 412, height: 860 } })).newPage();
  const errs = []; page.on('pageerror', e => errs.push(e.message.slice(0, 120)));
  await page.goto(BASE + '/index.html', { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__CT_BUILD__, null, { timeout: 30000 }).catch(() => {});
  await page.waitForTimeout(3500);

  // make the engine's turn timers near-instant, and add the gear stand-in
  await page.evaluate(() => {
    window.__simMuster = 12;   // the Guild Muster: a fixed crowd of guild volunteers beside the benched crew
    const st = window.setTimeout.bind(window); window.__realSetTimeout = st;
    window.setTimeout = function (f, ms) { return st.apply(window, [f, ms > 20 ? 2 : ms].concat([].slice.call(arguments, 2))); };
    window.__simGear = 0; const og = window.gearBonuses;
    window.gearBonuses = function (id) { const o = og.apply(this, arguments), g = window.__simGear || 0; if (g) { const L = level(); o.atk += Math.round(L * g); o.magic += Math.round(L * g); o.hp += Math.round(L * g * 1.2); o.defense += Math.round(L * g * 0.3); } return o; };
  });
  const fights = await page.evaluate(() => [].concat(window.chSimFights ? window.chSimFights() : [], window.ggSimBosses ? window.ggSimBosses() : [], window.raidSimFights ? window.raidSimFights() : [], window.musterSimBosses ? window.musterSimBosses() : [], window.hearthbaySimFights ? window.hearthbaySimFights() : [])
    .map(f => ({ kind: f.kind, key: f.key, label: String(f.label || '').replace(/^\S+\s/, ''), arc: f.arc, level: f.level, checkpoints: f.checkpoints, enemies: f.enemies })));
  const todo = fights.filter(f => !FILTER || ('arc' + f.arc + ' ' + f.kind + ' ' + f.key + ' ' + f.label).toLowerCase().includes(FILTER));
  console.log('fights: ' + todo.length + ' of ' + fights.length + ', presets: ' + PRESETS.join('/') + ', trials: ' + TRIALS);

  const rows = [];
  for (const f of todo) {
    const L = process.env.LEVEL ? Number(process.env.LEVEL) : f.level ? f.level : (f.arc ? BASE_LEVEL + LEVELS_PER_ARC * (f.arc - 1) + 10 : BASE_LEVEL + 100);
    const row = { f, L, res: {} };
    for (const preset of PRESETS) {
      let wins = 0, rounds = 0, hp = 0, partySize = 0;
      for (let t = 0; t < TRIALS; t++) {
        const r = await Promise.race([page.evaluate(async (args) => {
          const { enemies, L, arc, gear, checkpoints, built, simKey } = args, wait = ms => new Promise(r => window.__realSetTimeout(r, ms));
          game.arc42Complete = true; game.xpTotal = xpForLevel(L); window.__simGear = gear;
          game.talents = { picked: built ? { sea_legs: true, steady_aim: true, rally: true, second_wind: true, steel_nerve: true } : {}, respecs: 0 };
          let tier = 0; VESSELS.forEach((v, i) => { if (v.minLevel <= L) tier = i; }); game.shipTier = tier;
          game.pearlAccord = { unlocked: !!(arc && arc >= 29) };
          game.blessing = { unlocked: false, members: {}, titles: {} }; if (arc && arc >= 31 && window.unlockBlessedProgression) window.unlockBlessedProgression();
          const slot = ['jade', 'devon', 'sky', 'levi', 'sally', 'aisyah', 'mezstorm'], free = ['joel', 'sairen', 'vaeren', 'joelle', 'soel'];
          game.comicProgressCrimsonHorizon = Object.assign({ 1: true }, game.comicProgressCrimsonHorizon || {});
          game.foundCompanions = game.foundCompanions || {}; slot.concat(free).forEach(i => game.foundCompanions[i] = true);
          window.grantCanonFiveIfDue(); window.restoreLateRecruits();
          const cap = (window.getShipFieldCap ? window.getShipFieldCap() : 4);
          game.fieldedIds = ['san'].concat(free, slot.slice(0, cap)); game.fieldingDecided = game.fieldedIds.slice();
          game.partyHp = {}; game.partyMp = {}; game.inCombat = false; game.combatResolved = true;
          let rounds = 0, win = true, size = 0;
          for (let i = 0; i < enemies.length && win; i++) {
            startCombat({ kind: 'crimson_horizon', key: 'sim' + i, simKey: simKey, enemy: JSON.parse(JSON.stringify(enemies[i])) });
            game.autoBattle = true; renderCombat(); size = getCrimsonCombatParty().length;
            for (let k = 0; k < 4000 && !game.combatResolved && (game.combatRound || 1) <= 60; k++) await wait(3);
            rounds += game.combatRound || 1;
            win = !!game.combatResolved && game.combatEnemyHp <= 0;
            if (win && i < enemies.length - 1) { const rest = (checkpoints || []).indexOf(i + 1) !== -1; getCrimsonCombatParty().forEach(m => { const mx = effectiveMaxHp(m), cur = partyHpOf(m); game.partyHp[m.id] = rest ? mx : Math.min(mx, cur + Math.round(mx * 0.25)); if (rest) game.partyMp[m.id] = effectiveMaxMp(m); }); }
            try { closeModal(); } catch (e) {}
            game.inCombat = false; game.pendingPostBattle = null;
          }
          const party = getCrimsonCombatParty(), tot = party.reduce((a, m) => a + effectiveMaxHp(m), 0), left = party.reduce((a, m) => a + Math.max(0, partyHpOf(m)), 0);
          return { win, rounds, hp: tot ? left / tot : 0, size };
        }, { enemies: f.enemies, L, arc: f.arc, gear: GEAR[preset] || 0, built: preset === 'built', simKey: String(f.key), checkpoints: f.checkpoints || [] }), new Promise(r => setTimeout(() => r({ win: false, rounds: 99, hp: 0, size: 0, timeout: true }), 60000))]);
        wins += r.win ? 1 : 0; rounds += r.rounds; hp += r.hp; partySize = r.size;
      }
      row.res[preset] = { win: wins / TRIALS, rounds: rounds / TRIALS, hp: hp / TRIALS, size: partySize };
    }
    rows.push(row);
    process.stdout.write('.');
  }
  console.log('');
  const pct = x => Math.round(x * 100) + '%';
  // Flags use the `typical` preset (calibrated to a real party); the others are shown for context.
  const flag = r => { const x = r.res.typical || r.res[PRESETS[PRESETS.length - 1]]; if (x.win < 0.5) return 'TOO HARD'; if (x.win < 0.8) return 'hard'; if (x.win === 1 && x.rounds <= 3.5 && x.hp > 0.5) return 'easy'; return ''; };
  let md = '# Balance report\n\nGenerated by `tests/balance-sim.js` on build ' + (await page.evaluate(() => window.__CT_BUILD__)) + '. ' + TRIALS + ' trial(s) per fight and preset, auto-battle, party at level ' + BASE_LEVEL + ' + ' + LEVELS_PER_ARC + ' per arc. `plain` = no equipment, `typical` = equipment calibrated to a real late-game party, `strong` = twice that, `built` = typical plus runes and talents. A guide for tuning, not a verdict.\n\n';
  md += '| Fight | Arc | Level | ' + PRESETS.map(p => p + ' win / rounds / HP left').join(' | ') + ' | Note |\n|---|---|---|' + PRESETS.map(() => '---').join('|') + '|---|\n';
  rows.forEach(r => { md += '| ' + r.f.label.replace(/\|/g, '/') + ' (' + r.f.kind + ' ' + r.f.key + ') | ' + (r.f.arc || '?') + ' | ' + r.L + ' | ' + PRESETS.map(p => pct(r.res[p].win) + ' / ' + r.res[p].rounds.toFixed(1) + ' / ' + pct(r.res[p].hp)).join(' | ') + ' | ' + flag(r) + ' |\n'; });
  const sum = { hard: rows.filter(r => /hard/i.test(flag(r))).length, trivial: rows.filter(r => flag(r) === 'easy').length };
  md += '\n' + rows.length + ' fights: ' + sum.hard + ' flagged hard, ' + sum.trivial + ' flagged easy (won in about 3 rounds or fewer with plenty of health left).\n';
  if (FILTER && !process.env.WRITE) console.log('(filtered run: tests/balance-report.md left as it is; set WRITE=1 to overwrite)'); else fs.writeFileSync(path.join(__dirname, 'balance-report.md'), md);
  console.log(md.split('\n').slice(4).join('\n'));
  if (errs.length) console.log('page errors: ' + errs.slice(0, 3).join(' | '));
  await browser.close();
})().catch(e => { console.error('simulator crashed:', e); process.exit(2); });
