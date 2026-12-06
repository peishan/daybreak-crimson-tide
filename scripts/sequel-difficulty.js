(function(){
  // -------------------------------------------------------------------
  // SEQUEL COMBAT DIFFICULTY (Story / Standard / Hard), and a fix for fights that could never end.
  //
  // Found with the balance simulator (tests/balance-sim.js): with a sensible party most sequel fights were won in two or three rounds, because enemy
  // health did not keep up with a late-game party. Every Crimson Horizon fight (story, optional and group bosses) now has its enemy's health and damage
  // multiplied by the chosen difficulty when the fight starts. Standard is the default (raised once, after talents, runes and a longer raid made the crew stronger: it now takes what Hard used to); Story is a little easier than the fights used to be.
  // The three practice bouts (Ch.348, 391 to 393) are left alone. Change it on the Log screen. State: game.sequelDifficulty.
  //
  // The fix: Soel (cannot fall below 1 HP) and the twins (protected while they are still growing) can never be knocked out. With only those three left
  // standing the party could not lose, so a fight the crew could not win just ran on for ever. In a sequel fight the party now loses when every crew
  // member who CAN fall is down, as raids already did.
  // All numbers are first guesses: tune LEVELS below.
  // -------------------------------------------------------------------
  // `hp` / `dmg` scale ordinary fights; `rhp` / `rdmg` scale the rule bosses (the ones with a round rule or stages: the mending Hollow Elk, the cold
  // Counsel, the beat-keeping Cantor...). Those are already tuned as puzzles, and the simulator showed they flip from winnable to unwinnable with small
  // changes, so they move by smaller steps.
  const LEVELS = {
    story:    { label: 'Story',    hp: 1.0, dmg: 0.85, rhp: 0.8, rdmg: 0.8, text: 'Quick and forgiving fights, a little gentler than they used to be.' },
    standard: { label: 'Standard', hp: 3.8, dmg: 1.15, rhp: 1.4, rdmg: 1.05, text: 'Longer fights where healing, buffs and abilities matter.' },
    hard:     { label: 'Hard',     hp: 5.5, dmg: 1.3, rhp: 1.8, rdmg: 1.15, text: 'Tough bosses that punish a careless party.' }
  };
  const SKIP_KEYS = ['349', '392', '393', '394'];   // friendly practice bouts
  // Fights the simulator found already marginal for a typical party (the Wagon Line stampede, The Keeping): they keep the earlier, gentler numbers.
  const SOFT_KEYS = ['307', 'opt_keeping'];
  const SOFT = { standard: { hp: 1.6, dmg: 1.0, rhp: 1.25, rdmg: 1.0 }, hard: { hp: 2.4, dmg: 1.15, rhp: 1.6, rdmg: 1.1 } };
  // The full number is for the ordinary story fights (a numbered chapter key), which were over in two rounds. Optional bosses, group bosses and three multi-wave story
  // fights (Ch.96, 263, 363) were each tuned on their own and take the earlier Standard and Hard instead.
  const MID_KEYS = ['97', '264', '364'];
  // OPTIONAL BOSS TIER: the optional bosses the simulator still found easy (over in about two rounds with most of the party's health left) get a further
  // multiplier on top of their own numbers. Tuned per boss in tests/balance-sim.js (FILTER=optional); the rest of the optional bosses were already firm.
  const OPT_TIER = { opt_rope_cutters: 1.9, opt_quay_smugglers: 1.9, opt_beam_thieves: 1.7, opt_nerith: 1.35, opt_signal_eater: 2.2, opt_unpaid_oath: 1.6, opt_hedda: 3.2,
    opt_low_tide_hermits: 1.9, opt_amber_drifters: 1.7, opt_ridgeback_drake: 1.15, opt_ashk: 1.15 };
  const OPT_DMG = 1.08;
  const MID = { standard: { hp: 2.4, dmg: 1.15, rhp: 1.4, rdmg: 1.05 }, hard: { hp: 3.4, dmg: 1.3, rhp: 1.8, rdmg: 1.15 } };
  window.SEQUEL_DIFFICULTY = LEVELS;
  window.sequelDifficulty = function(){ const d = game && game.sequelDifficulty; return LEVELS[d] ? d : 'standard'; };

  const oldStart = window.startCombat;
  if (typeof oldStart === 'function') window.startCombat = function(enc){
    try {
      const e = enc && enc.kind === 'crimson_horizon' && game.arc42Complete ? enc.enemy : null;
      if (e && !e._diffApplied && SKIP_KEYS.indexOf(String(enc.simKey || enc.key).replace(/:w\d+$/, '')) === -1) {
        const dk = window.sequelDifficulty(), kk = String(enc.simKey || enc.key).replace(/:w\d+$/, ''), story = /^\d+$/.test(kk), m = (SOFT_KEYS.indexOf(kk) >= 0 && SOFT[dk]) || ((MID_KEYS.indexOf(kk) >= 0 || !story) && MID[dk]) || LEVELS[dk], special = !!(e.rule || (e.phases && e.phases.length));
        const fh0 = special ? m.rhp : m.hp, fd0 = special ? m.rdmg : m.dmg, tier = OPT_TIER[kk] && window.sequelDifficulty() !== 'story' ? OPT_TIER[kk] : 1, fh = fh0 * tier, fd = fd0 * (tier > 1 ? OPT_DMG : 1);
        e.hp = Math.round(e.hp * fh); if (e.maxHp) e.maxHp = Math.round(e.maxHp * fh);
        e.dmg = Math.round(e.dmg * fd); if (e.baseDmg) e.baseDmg = Math.round(e.baseDmg * fd);
        e._diffApplied = true;
      }
    } catch (er) { if (window.console) console.warn('difficulty', er); }
    return oldStart.apply(this, arguments);
  };

  // a sequel fight is lost once everyone who can fall is down
  const oldWiped = window.isPartyWiped;
  if (typeof oldWiped === 'function') window.isPartyWiped = function(party){
    const r = oldWiped.apply(this, arguments);
    if (r) return r;
    try {
      const e = game.combatEnemy;
      if (e && e.kind === 'crimson_horizon' && game.arc42Complete && game.inCombat) {
        const killable = party.filter(function(m){ return !UNKILLABLE_IDS.has(m.id) && !(typeof isProtectedFromTargeting === 'function' && isProtectedFromTargeting(m.id)); });
        if (killable.length && killable.every(function(m){ return partyHpOf(m) <= 0; })) return true;
      }
    } catch (er) {}
    return false;
  };

  // ---- the setting, on the Log screen ----
  function panel(){
    const btn = document.querySelector('button[onclick="exportSave()"]'), anchor = document.getElementById('ctSnapshotsPanel') || (btn && btn.closest('.panel'));
    if (!anchor || document.getElementById('ctDifficultyPanel')) return;
    const p = document.createElement('div'); p.className = 'panel'; p.id = 'ctDifficultyPanel';
    anchor.insertAdjacentElement('beforebegin', p); draw(p);
  }
  function draw(p){
    const cur = window.sequelDifficulty();
    p.innerHTML = '<div class="panel-title">⚔️ Combat difficulty</div><p style="font-size:.78rem;opacity:.8;margin-bottom:8px;">For Crimson Horizon fights (story, optional and group bosses). You can change it at any time, even mid-campaign.</p>' +
      '<div style="display:flex;gap:6px;flex-wrap:wrap;">' + Object.keys(LEVELS).map(function(k){ return '<button class="btn btn-small ' + (k === cur ? 'btn-success' : '') + '" data-d="' + k + '">' + LEVELS[k].label + '</button>'; }).join('') + '</div>' +
      '<p style="font-size:.78rem;margin-top:8px;">' + LEVELS[cur].text + '</p>';
    p.querySelectorAll('button[data-d]').forEach(function(b){ b.onclick = function(){ game.sequelDifficulty = b.dataset.d; if (typeof saveGameQuiet === 'function') saveGameQuiet(); draw(p); if (typeof toast === 'function') toast('⚔️ Combat difficulty: ' + LEVELS[b.dataset.d].label); }; });
  }
  window.addEventListener('load', function(){ setTimeout(function(){
    panel();
    const oldGo = window.goScreen;
    if (typeof oldGo === 'function' && !oldGo.__diff) { window.goScreen = function(name){ const r = oldGo.apply(this, arguments); if (name === 'log') { const p = document.getElementById('ctDifficultyPanel'); if (p) draw(p); } return r; }; window.goScreen.__diff = true; }
  }, 300); });
})();
