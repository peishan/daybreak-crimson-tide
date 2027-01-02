// Painted battle stage (pilot): a painted stage for a short list of fights, each an entry in the registry below:
//   1. the First Archivist (finale of "What the Archive Kept Back");  2. the Tide Titan (the daily world boss at Fair Tide), tier 1 form only for now;
//   3. the five story battles of Arc I, first time only: the Wreck Warden (Malacca), the Debt Collector (Palembang), the Plague Hulk (Batavia),
//      the Storm Idol (Bangkok) and the Drowned Admiral (the final fight). They use the early-era crew art; a rematch keeps the original screen.
//   4. the six Arc III "Origins" fights: the dock ambush (chapter 5, arc_story/arc3_5) and the memory chapters 22 to 26 (memory/act3_22..26), matched by
//      exact kind and key. San and Eliz wear their Arc III outfits; everyone else reuses the Arc I art. The crew shown is always the game's real party.
//   5. Arc IV: the two story rivals, Robin (arc4_robin_story/robin) and Jeff (arc4_jeff_story/jeff). Arc V: the three duo battles (arc5_story/arc5_ch3,
//      ch4, ch5), fought by the game's own San-and-Joel override, drawn from the party that override leaves. Arc VI: the capture of Robin and Jeff's fleet
//      (arc6capture/arc6_ch1_capture). All matched by exact kind and key; the repeatable rival challenges, sea fights and everything else keep the original screen.
//   7. Rematches, only when Settings > Painted battle stages is set to "Also on rematches" (per device): the Arc I guardians and the final fight again, and the Arc IV rival
//      challenges against Robin and Jeff (the same art as their story fights). By default the story fights are painted the first time only.
//   6. Arc IX's one story battle (arc9_ch12/arc9_ch12, the Tide-Worn Remnants) and the repeatable Research Expedition: one entry per wave enemy, matched by
//      kind 'expedition' and the enemy's own key (the six base enemies on the boundary site, Young and Storm Wyvern on the wyvern trail).
//   8. The eleven story fights of the original Daybreak crossing (chapters 9, 22, 31, 37, 43, 48, 59, 67, 96, 107, 134), the area bosses of "When Daybreak Meets Crimson Tide":
//      matched by the exact raid id AND the same enemy key while that raid is really running (never by name, chapter or another raid's stage). They are painted when the
//      journal's own story fight is on (the lair is open), and on a repeat only with painted rematches on. Optional bosses and hardened rematches are not mapped.
//      The crew is the game's real crossing party (the late-era set, the sequel ensemble, Senedra/Zaki, Renn/Erynn); nobody else is invented. Chapter 134 also shows the
//      original Legends San and Joel in a small labelled strip beside the stage, only while scripts/daybreak-allies.js says they are there, with a brief cosmetic pose
//      when its resolver really applies their strike or guard (window.ctAllyCue). They are never in the roster, the party or the HP table.
// (The Archivist notes follow; the Titan is the same stage with its own arena, its own boss art per named form, no introduction picture and a
//  "Round X / 10" badge. A named Titan form without art yet keeps the normal combat screen.)
//
//
// It is presentation only. The fight itself (damage, MP, turns, Auto Battle, rewards, saves) is the normal combat engine; this reads it and
// draws on top. It never writes to `game`, never calls a combat function, and never delays a turn.
//
//  - Where: only when game.inCombat, game.combatEnemy.kind === 'raid', game.raid.raidId === 'archive_depths' and game.combatEnemy.key ===
//    'the_first_archivist' (the finale is stage 7 after the raid stage expansions; it is matched by those ids, never by stage number).
//    Every other fight keeps the original combat screen untouched, and the stage tears itself down the moment the fight is not that one.
//  - What: a 16:9 stage between the enemy panel and the party roster: the Archive hall behind, the acting member plus up to two eligible
//    companions on the left facing right, the Archivist on the right. The original enemy art, party cards, actions and log stay where they
//    were (the roster and controls are not replaced). Members without painted art are drawn as their normal portrait token, never hidden.
//  - Poses (the engine calls window.ctCombatCue once an action has really resolved, just before endTurn; refusals never reach it):
//      San cast a damaging spell -> san-cast with a bolt to the Archivist (fire gold/orange, shock/frost cool blue, poison green, else violet);
//      Joel Shield Wall (taunt) -> joel-shield-wall with a translucent blue/gold barrier;
//      Eliz healed HP -> eliz-heal with a soft green/gold glow over whoever the engine healed;
//      Soel Lucky Pounce -> soel-pounce with a short hop (not his Nine Lives' Ward heal).
//    Each lasts about 380 ms (Auto Battle waits 700 ms), is tied to the fight's session id, and is dropped if the fight ends, is retried or
//    abandoned, or another fight starts. Reduced motion (Settings, or the device) keeps the pose but drops the movement.
//  - Introduction: the encounter illustration, once per device at the finale's entry, dismissible, never per turn (a small button on the
//    stage opens it again). It shows the example crew, not necessarily yours. Nothing is implied about the result.
//  - If the background or the Archivist art cannot load, the stage is simply not shown. A missing crew sprite becomes that member's portrait.
(function () {
  'use strict';
  const CREW_DIR = 'assets/battle/archive_depths/';   // the crew's battle art, shared by every encounter
  const POSE_MS = 380;

  // The crew (art keyed by member id). Anyone not listed is drawn as their normal portrait token.
  const CREW = {
    san:  { idle: 'san-idle.webp',  cast: 'san-cast.webp' },
    joel: { idle: 'joel-idle.webp', shield: 'joel-shield-wall.webp' },
    eliz: { idle: 'eliz-idle.webp', heal: 'eliz-heal.webp', scale: 1.11 },   // drawn a little short of San; 1.11 stands her at about 5'3" against San's 5'5" (0.97)
    soel: { idle: 'soel-idle.webp', pounce: 'soel-pounce.webp' }
  };
  // Arc I (the first voyage) uses the early-era crew art. An entry's file is a name inside CREW_DIR, or a full path when it lives elsewhere.
  // `action` is the one pose these characters have; `scale` stands a member taller or shorter on the common bottom line (never stretched).
  const A1 = 'assets/battle/arc1/';
  const ARC1_CREW = {
    san:      { idle: A1 + 'san-idle.webp',      action: A1 + 'san-action.webp' },
    joel:     { idle: CREW_DIR + 'joel-idle.webp', action: A1 + 'joel-action.webp' },   // Joel's idle is the shared art, by reference
    aisyah:   { idle: A1 + 'aisyah-idle.webp',   action: A1 + 'aisyah-action.webp' },
    eliz:     { idle: A1 + 'eliz-idle.webp',     action: A1 + 'eliz-action.webp', scale: 1.25 },   // drawn small; 1.25 stands her at about 5'3" against San's 5'5"
    mezstorm: { idle: A1 + 'mezstorm-idle.webp', action: A1 + 'mezstorm-action.webp' },
    senedra:  { idle: A1 + 'senedra-idle.webp',  action: A1 + 'senedra-action.webp' },
    zaki:     { idle: A1 + 'zaki-idle.webp',     action: A1 + 'zaki-action.webp', scale: 1.1 },   // stands visibly taller than San
    soel:     { idle: CREW_DIR + 'soel-idle.webp', pounce: CREW_DIR + 'soel-pounce.webp' }
  };
  // Arc III (the Origins chapters): San and Eliz in their Arc III outfits, everyone else from the Arc I set (no copies of those files).
  const A3 = 'assets/battle/arc3/';
  const ARC3_CREW = Object.assign({}, ARC1_CREW, {
    san:  { idle: A3 + 'san-idle.webp',  action: A3 + 'san-action.webp' },
    eliz: { idle: A3 + 'eliz-idle.webp', action: A3 + 'eliz-action.webp', scale: 1.35 }   // drawn small; 1.35 stands her at about 5'3" against San's 5'5" (San just draws taller here)
  });
  // Arc IV: Arc III's San, Eliz in her Arc IV look, the rest as in Arc I. (Mezstorm is drawn as the game declares her, PARTY_GENDER says female; the optional
  // male-form sprites from the chapter 8 comic are not used, as nothing in the live game says she has that form.)
  const A4 = 'assets/battle/arc4/';
  const ARC4_CREW = Object.assign({}, ARC3_CREW, { eliz: { idle: A4 + 'eliz-idle.webp', action: A4 + 'eliz-action.webp', scale: 1.4 } });   // 1.4 beside Arc III's San (same 5'3" against 5'5")
  // Arc V (The Bond): San and Joel only. Joel's shield pose is the Shield Wall cue; the Aegis art is only ever used on the engine's own real activation.
  const A5 = 'assets/battle/arc5/';
  const ARC5_CREW = {
    san:  { idle: A5 + 'san-idle.webp',  action: A5 + 'san-action.webp' },
    joel: { idle: A5 + 'joel-idle.webp', shield: A5 + 'joel-shield-wall.webp', aegis: A5 + 'joel-aegis.webp' }
  };
  // Arc VI (The Captives): Arc V's San and Joel, Eliz from Arc IV, Renn (only if he is really in the fight), the family from Arc I, Soel from the Archive
  const A6 = 'assets/battle/arc6/';
  const ARC6_CREW = Object.assign({}, ARC1_CREW, { san: ARC5_CREW.san, joel: ARC5_CREW.joel, eliz: Object.assign({}, ARC4_CREW.eliz, { scale: 1.32 }), renn: { idle: A6 + 'renn-idle.webp', action: A6 + 'renn-action.webp' } });
  // Arc IX (the price of a blessing) and the Research Expedition: the Arc VI crew plus Erynn and Mimi (Arc IX art) and Soel's Nine Lives' Ward pose
  const A9 = 'assets/battle/arc9/';
  const ARC9_CREW = Object.assign({}, ARC6_CREW, {
    erynn: { idle: A9 + 'erynn-idle.webp', action: A9 + 'erynn-action.webp' },
    mimi:  { idle: A9 + 'mimi-idle.webp',  action: A9 + 'mimi-action.webp' },
    soel:  { idle: CREW_DIR + 'soel-idle.webp', pounce: CREW_DIR + 'soel-pounce.webp', ward: A9 + 'soel-ward.webp' }
  });
  const AX = 'assets/battle/expedition/';
  // The five Arc I story fights are matched by the game's own keys, and only when the fight was a FIRST-TIME story attempt when it started
  // (the cleared state is captured in startCombat below). Rematches share the same kind and key, so they are told apart by that capture;
  // a fight whose start was not seen (or is not first-time) keeps the original screen.
  let firstFight = { id: null, first: false };
  // Settings > "Painted battle stages": by default only the first time a story fight is fought; a per-device choice (localStorage, never the save) extends the
  // stage to the fights that can be fought again (the Arc I guardians and the final fight, and the Arc IV rival challenges against Robin and Jeff).
  const KR = 'ct_painted_rematches';
  function rematchOn() { try { return localStorage.getItem(KR) === '1'; } catch (e) { return false; } }
  window.ctSetPaintedRematches = function (on) { try { localStorage.setItem(KR, on ? '1' : '0'); } catch (e) {} };
  function arc1Match(kind, key) {
    return function (G) {
      const e = G.combatEnemy;
      return (G.inCombat && !G.combatResolved && e && e.kind === kind && e.key === key && firstFight.id === G.combatSessionId && (firstFight.first || rematchOn())) ? 'main' : null;
    };
  }
  function arc1Warm(kind, key) { return function (enc) { return !!(enc && enc.kind === kind && enc.key === key); }; }
  // Arc III: exact kind and key only (never by enemy name); each fight is a one-time story scene, so there is no first-time capture to make
  function arc3(id, kind, key, name, bg, boss) { return story(A3, ARC3_CREW, id, kind, key, name + ' face the crew', bg, boss); }
  function story(dir, crew, id, kind, key, label, bg, boss) {
    return { id: id, dir: dir, crew: crew, attackPose: true, label: label, bg: bg, bosses: { main: boss }, intro: null, rounds: 0,
      match: function (G) { const e = G.combatEnemy; return (G.inCombat && !G.combatResolved && e && e.kind === kind && e.key === key) ? 'main' : null; },
      warm: function (enc) { return !!(enc && enc.kind === kind && enc.key === key); } };
  }
  // a fight that can be fought again (same enemy, a different kind): painted only when the player has asked for painted rematches
  function rematch(dir, crew, id, kind, key, label, bg, boss) {
    const e = story(dir, crew, id, kind, key, label, bg, boss), m = e.match, w = e.warm;
    e.match = function (G) { return rematchOn() ? m(G) : null; };
    e.warm = function (enc) { return rematchOn() && w(enc); };
    return e;
  }
  function arc1(id, key, kind, name, bg, boss) {
    return { id: id, dir: A1, crew: ARC1_CREW, attackPose: true, label: name + ' faces the crew', bg: bg, bosses: { main: boss }, intro: null, rounds: 0,
      match: arc1Match(kind, key), warm: arc1Warm(kind, key) };
  }
  // The registry: one entry per encounter. match(game) says whether this fight is it and returns the boss's named form (or null);
  // `bosses` maps a named form to its art, so another form is an asset plus one line. A form with no art keeps the original screen.
  // The Tide Titan in the Crimson Horizon (Arc XLII onward): the late-era crew plus the sequel-era ensemble, in assets/battle/sequel/. Only the Titan uses it, so no
  // early encounter and no ordinary Archive fight can reach this art. All figures are drawn at one shared scale on a common foot line and are NOT resized
  // here (the twins are drawn younger and shorter on purpose; do not enlarge them by their outline). `later` art is drawn only while the member's live portrait is
  // the sequel one (Aisyah and Mezstorm also have earlier looks, see scripts/sequel-portraits.js).
  const SQ = 'assets/battle/sequel/';
  const sq = function (id, extra) { return Object.assign({ idle: SQ + id + '-idle.webp', action: SQ + id + '-action.webp' }, extra || {}); };
  const CH_CREW = Object.assign({}, CREW, {
    aisyah: sq('aisyah', { later: true }), mezstorm: sq('mezstorm', { later: true }), sairen: sq('sairen'), vaeren: sq('vaeren'), joelle: sq('joelle'),
    jade: sq('jade'), devon: sq('devon'), sky: sq('sky'), levi: sq('levi'), sally: sq('sally')
  });
  // When Daybreak Meets Crimson Tide: the eleven story fights of the original crossing (the area bosses of chapters 9 to 134). The crossing is sailed in the Lodestar, so it
  // is always the sequel era: the late-era crew art and the sequel-era ensemble (Aisyah, Vaeren, Joelle, Sairen, Jade, Devon) as on the Titan stage, Senedra and Zaki from
  // the Arc I art, Renn and Erynn from Arc VI and IX. Mezstorm and Mimi guard the ship and Sky, Levi and Sally stay home, so none of them has art here; anyone else
  // the game really fields is drawn as their portrait token.
  const DB = 'assets/battle/daybreak/';
  const DB_CREW = Object.assign({}, CH_CREW, { senedra: ARC1_CREW.senedra, zaki: ARC1_CREW.zaki, renn: ARC6_CREW.renn, erynn: ARC9_CREW.erynn });
  ['mezstorm', 'mimi', 'sky', 'levi', 'sally'].forEach(function (id) { delete DB_CREW[id]; });
  // The original Legends San and Joel: a labelled cameo beside the stage for chapter 134 only, drawn only while the allies engine (scripts/daybreak-allies.js) says they are there
  const DB_ALLIES = {
    lod_san:  { idle: DB + 'allies/lod_san-idle.webp',  action: DB + 'allies/lod_san-action.webp' },
    lod_joel: { idle: DB + 'allies/lod_joel-idle.webp', action: DB + 'allies/lod_joel-action.webp' }
  };
  const DB_ALLY_FILES = Object.keys(DB_ALLIES).reduce(function (l, id) { return l.concat([DB_ALLIES[id].idle, DB_ALLIES[id].action]); }, []);
  // the story fight is running when the journal has opened this boss's lair (it is cleared on a win, a defeat and an exit); otherwise it is an ordinary repeat
  function dbStoryFight(raidId) {
    try { const r = window.getRaidById && window.getRaidById(raidId), st = window.daybreakStoryState && window.daybreakStoryState(); return !!(r && r.lair && st && st.fightOpen === r.lair); } catch (e) { return false; }
  }
  // exact raid id AND exact enemy key (never a name, a chapter number or a later stage of another raid). The story fight is painted; a repeat only when the player asked for painted rematches.
  function dbBoss(id, raidId, label, bg, boss, allies) {
    return { id: id, dir: DB, crew: DB_CREW, dbCrew: true, raidId: raidId, allies: !!allies, extra: allies ? DB_ALLY_FILES : [], label: label, bg: bg, bosses: { main: boss }, intro: null, rounds: 0,
      match: function (G) {
        if (!(G.inCombat && !G.combatResolved && G.combatEnemy && G.combatEnemy.kind === 'raid' && G.raid && G.raid.active && G.raid.raidId === raidId && G.combatEnemy.key === raidId)) return null;
        return (dbStoryFight(raidId) || rematchOn()) ? 'main' : null;
      },
      warm: function (enc) { return !!(enc && enc.kind === 'raid' && enc.key === raidId && g().raid && g().raid.raidId === raidId && (dbStoryFight(raidId) || rematchOn())); } };
  }
  const ENCOUNTERS = {
    'archive_depths:the_first_archivist': {
      id: 'archivist', dir: 'assets/battle/archive_depths/', label: 'The First Archivist faces the crew in the Archive hall',
      bg: 'archive-depths-background.webp', bosses: { main: 'the-first-archivist.webp' },
      intro: 'first-archivist-encounter.webp', introKey: 'ct-archivist-intro-seen', introCaption: 'The First Archivist', introAlt: 'The First Archivist stands at the heart of the Archive',
      match: function (G) { return (G.inCombat && G.combatEnemy && G.combatEnemy.kind === 'raid' && G.combatEnemy.key === 'the_first_archivist' && G.raid && G.raid.raidId === 'archive_depths') ? 'main' : null; },
      warm: function (enc) { return !!(enc && enc.kind === 'raid' && g().raid && g().raid.raidId === 'archive_depths'); },
      rounds: 0
    },
    // The Guardian's Trial (raid, Level 235): seven stages, one arena. The stage's own key (not its place in the run, not its name) picks the painting,
    // and only while the raid is really running (game.raid.active and raidId) so nothing else that carries one of these keys is ever matched.
    'guardian_trial': {
      id: 'guardian_trial', dir: 'assets/battle/guardian_trial/', label: "The Guardian's Trial at the Fountain",
      bg: 'fountain-trial-background.webp',
      bosses: {
        guardians_ward: 'guardians-ward.webp', trial_of_vitality: 'trial-of-vitality.webp', trial_of_restraint: 'trial-of-restraint.webp', trial_of_patience: 'trial-of-patience.webp',
        trial_of_resolve: 'trial-of-resolve.webp', trial_of_memory: 'trial-of-memory.webp', the_guardian: 'the-guardian.webp'
      },
      intro: null, rounds: 0,
      match: function (G) {
        if (!(G.inCombat && !G.combatResolved && G.combatEnemy && G.combatEnemy.kind === 'raid' && G.raid && G.raid.active && G.raid.raidId === 'guardian_trial')) return null;
        const k = String(G.combatEnemy.key || '');
        return Object.prototype.hasOwnProperty.call(ENCOUNTERS.guardian_trial.bosses, k) ? k : null;
      },
      warm: function (enc) { return !!(enc && enc.kind === 'raid' && g().raid && g().raid.raidId === 'guardian_trial'); }
    },
    'tide_titan:tide_titan': {
      id: 'titan', dir: 'assets/battle/tide_titan/', label: 'The Tide Titan rises from the sea before the crew',
      bg: 'fair-tide-titan-background.webp',
      // keyed by the name the fight was created with (fair-tide-titan-dailies.js startAttempt), never by a later tier
      bosses: {
        'The Tide Titan': 'tide-titan.webp',               // tier 1
        'The Abyssal Warden': 'abyssal-warden.webp',       // tier 2
        'The Drowned Colossus': 'drowned-colossus.webp',   // tier 3
        'The Leviathan Mother': 'leviathan-mother.webp',   // tier 4
        'The Sunken Sovereign': 'sunken-sovereign.webp'    // tier 5 and every tier after it (the game's nameFor() holds the last name from tier 5 on)
      },
      crew: CH_CREW, chCrew: true,   // the sequel-era ensemble on top of the late-era crew; their poses are read from real cues by chCue() below
      intro: null, rounds: 10,
      match: function (G) { return (G.inCombat && !G.combatResolved && G.combatEnemy && G.combatEnemy.kind === 'tide_titan' && G.combatEnemy.key === 'tide_titan') ? String(G.combatEnemy.name || '') : null; },
      warm: function (enc) { return !!(enc && enc.kind === 'tide_titan'); }
    },
    'arc1:wreck_warden':    arc1('wreck_warden', 'wreck_warden', 'guardian', 'The Wreck Warden', 'wreck-warden-background.webp', 'wreck-warden.webp'),
    'arc1:debt_collector':  arc1('debt_collector', 'debt_collector', 'guardian', 'The Debt Collector', 'debt-collector-background.webp', 'debt-collector.webp'),
    'arc1:plague_hulk':     arc1('plague_hulk', 'plague_hulk', 'guardian', 'The Plague Hulk', 'plague-hulk-background.webp', 'plague-hulk.webp'),
    'arc1:storm_idol':      arc1('storm_idol', 'storm_idol', 'guardian', 'The Storm Idol', 'storm-idol-background.webp', 'storm-idol.webp'),
    'arc1:drowned_admiral': arc1('drowned_admiral', 'drowned_admiral', 'final', 'The Drowned Admiral', 'drowned-admiral-background.webp', 'drowned-admiral.webp'),
    'arc1:drowned_admiral_rematch': rematch(A1, ARC1_CREW, 'drowned_admiral_rematch', 'final_rematch', 'drowned_admiral', 'The Drowned Admiral, again, faces the crew', 'drowned-admiral-background.webp', 'drowned-admiral.webp'),
    'arc3:arc3_5':  arc3('arc3_5',  'arc_story', 'arc3_5',  'The dock raiders',       'dock-background.webp',               'dock-raiders.webp'),
    'arc3:act3_22': arc3('act3_22', 'memory',    'act3_22', 'The portside rogues',    'bsb-illusion-background.webp',       'portside-rogues.webp'),
    'arc3:act3_23': arc3('act3_23', 'memory',    'act3_23', 'The market row toughs',  'meragang-background.webp',           'market-row-toughs.webp'),
    'arc3:act3_24': arc3('act3_24', 'memory',    'act3_24', 'The quay row debt runners', 'singapore-illusion-background.webp', 'quay-row-debt-runners.webp'),
    'arc3:act3_25': arc3('act3_25', 'memory',    'act3_25', 'The old quarter runners', 'bsb-illusion-background.webp',       'old-quarter-runners.webp'),
    'arc3:act3_26': arc3('act3_26', 'memory',    'act3_26', 'The back lane toughs',   'singapore-illusion-background.webp', 'back-lane-toughs.webp'),
    'arc4:robin': story(A4, ARC4_CREW, 'arc4_robin', 'arc4_robin_story', 'robin', 'Robin and his enforcers on the Crimson Tide deck', 'contract-deck-background.webp', 'robin-enforcers.webp'),
    'arc4:jeff':  story(A4, ARC4_CREW, 'arc4_jeff',  'arc4_jeff_story',  'jeff',  'Jeff and his crew at the night raid', 'night-raid-shore-background.webp', 'jeff-crew.webp'),
    'arc4:robin_rematch': rematch(A4, ARC4_CREW, 'arc4_robin_rematch', 'harbor', 'robin', 'Robin and his enforcers, again, on the Crimson Tide deck', 'contract-deck-background.webp', 'robin-enforcers.webp'),
    'arc4:jeff_rematch':  rematch(A4, ARC4_CREW, 'arc4_jeff_rematch',  'harbor', 'jeff',  'Jeff and his crew, again, at the night raid', 'night-raid-shore-background.webp', 'jeff-crew.webp'),
    'arc5:ch3': story(A5, ARC5_CREW, 'arc5_ch3', 'arc5_story', 'arc5_ch3', 'The shadow-tide marauders in the coastal pass', 'coastal-pass-background.webp', 'shadow-tide-marauders.webp'),
    'arc5:ch4': story(A5, ARC5_CREW, 'arc5_ch4', 'arc5_story', 'arc5_ch4', 'The shadow-tide swarm on the shore', 'shadow-tide-shore-background.webp', 'shadow-tide-swarm.webp'),
    'arc5:ch5': story(A5, ARC5_CREW, 'arc5_ch5', 'arc5_story', 'arc5_ch5', 'The shadow-tide behemoth at sea', 'behemoth-voyage-background.webp', 'shadow-tide-behemoth.webp'),
    'arc9:ch12': story(A9, ARC9_CREW, 'arc9_ch12', 'arc9_ch12', 'arc9_ch12', 'The Tide-Worn Remnants on the ruined coast', 'ruined-coastal-site-background.webp', 'tide-worn-remnants.webp'),
    'exp:boundary_wisp':     story(AX, ARC9_CREW, 'exp_boundary_wisp',     'expedition', 'boundary_wisp',     'A Boundary Wisp on the boundary site',     'boundary-site-background.webp', 'boundary-wisp.webp'),
    'exp:drifting_anomaly':  story(AX, ARC9_CREW, 'exp_drifting_anomaly',  'expedition', 'drifting_anomaly',  'A Drifting Anomaly on the boundary site',  'boundary-site-background.webp', 'drifting-anomaly.webp'),
    'exp:farseer_construct': story(AX, ARC9_CREW, 'exp_farseer_construct', 'expedition', 'farseer_construct', 'A Farseer Construct on the boundary site', 'boundary-site-background.webp', 'farseer-construct.webp'),
    'exp:veyren_echo':       story(AX, ARC9_CREW, 'exp_veyren_echo',       'expedition', 'veyren_echo',       'A Veyren Echo on the boundary site',       'boundary-site-background.webp', 'veyren-echo.webp'),
    'exp:residue_wraith':    story(AX, ARC9_CREW, 'exp_residue_wraith',    'expedition', 'residue_wraith',    'A Residue Wraith on the boundary site',    'boundary-site-background.webp', 'residue-wraith.webp'),
    'exp:marker_guardian':   story(AX, ARC9_CREW, 'exp_marker_guardian',   'expedition', 'marker_guardian',   'A Marker Guardian on the boundary site',   'boundary-site-background.webp', 'marker-guardian.webp'),
    'exp:young_wyvern':      story(AX, ARC9_CREW, 'exp_young_wyvern',      'expedition', 'young_wyvern',      'A Young Wyvern on the wyvern trail',       'wyvern-trail-background.webp', 'young-wyvern.webp'),
    'exp:storm_wyvern':      story(AX, ARC9_CREW, 'exp_storm_wyvern',      'expedition', 'storm_wyvern',      'A Storm Wyvern on the wyvern trail',       'wyvern-trail-background.webp', 'storm-wyvern.webp'),
    'arc6:capture': story(A6, ARC6_CREW, 'arc6_capture', 'arc6capture', 'arc6_ch1_capture', "Robin and Jeff's fleet on the boarding deck", 'capture-fleet-background.webp', 'robin-jeff-fleet.webp'),
    // the original crossing (Daybreak): chapters 9, 22, 31, 37 / 43, 48, 59, 67 / 96, 107, 134
    'db:cursed_catacombs':  dbBoss('db_cursed_catacombs',  'db_boss_cursed_catacombs',        'The Bone Tyrant holds the platform in the Cursed Catacombs',   'catacombs-background.webp',             'bone-tyrant.webp'),
    'db:abyssal_depths':    dbBoss('db_abyssal_depths',    'db_boss_abyssal_depths',          'The Abyssal Leviathan fights its chain in the Abyssal Depths', 'abyssal-depths-background.webp',        'abyssal-leviathan.webp'),
    'db:astral_maelstrom':  dbBoss('db_astral_maelstrom',  'db_boss_the_astral_maelstrom',    'The Astral Devourer crosses the Astral Verge',                 'astral-verge-background.webp',          'astral-devourer.webp'),
    'db:infernal_crucible': dbBoss('db_infernal_crucible', 'db_boss_infernal_crucible',       'The Infernal Tyrant at the Infernal Crucible',                 'crucible-background.webp',              'infernal-tyrant.webp'),
    'db:shattered_veil':    dbBoss('db_shattered_veil',    'db_boss_the_shattered_veil',      'The Veilshaper in the Shattered Veil',                         'shattered-veil-background.webp',        'veilshaper.webp'),
    'db:dragons_maw':       dbBoss('db_dragons_maw',       'db_boss_dragon_s_maw',            "The Elder Dragon on the ledge of the Dragon's Maw",            'dragons-maw-background.webp',           'elder-dragon.webp'),
    'db:gatehouse':         dbBoss('db_gatehouse',         'db_boss_gatehouse_stronghold',    'The Last Guard at the Gatehouse Stronghold',                   'gatehouse-background.webp',             'last-guard.webp'),
    'db:ashfall_market':    dbBoss('db_ashfall_market',    'db_boss_ashfall_market',          'The Scavenger King in the Ashfall Market',                     'ashfall-market-background.webp',        'scavenger-king.webp'),
    'db:drowned_ledger':    dbBoss('db_drowned_ledger',    'db_boss_the_drowned_ledger',      'The Pale Lurker at the Drowned Ledger',                        'drowned-ledger-background.webp',        'pale-lurker.webp'),
    'db:stonecutters':      dbBoss('db_stonecutters',      'db_boss_the_stonecutters_terrace', "The Terrace Guardian on the Stonecutter's Terrace",         'stonecutters-terrace-background.webp',  'terrace-guardian.webp'),
    'db:woodland_crossing': dbBoss('db_woodland_crossing', 'db_boss_the_woodland_crossing',   'The River Guardian floods the Woodland Crossing',              'woodland-crossing-background.webp',     'river-guardian.webp', true)
  };
  const ENC_LIST = Object.keys(ENCOUNTERS).map(function (k) { return ENCOUNTERS[k]; });
  const ARCH = ENCOUNTERS['archive_depths:the_first_archivist'];

  const g = function () { return (typeof game !== 'undefined') ? game : null; };   // `game` is a global binding, not a property of window
  // the encounter being fought right now, with its boss form and art ({enc, form, boss}), or null
  function current() {
    const G = g(); if (!G) return null;
    for (let i = 0; i < ENC_LIST.length; i++) {
      const enc = ENC_LIST[i], form = enc.match(G);
      if (form !== null && form !== undefined && enc.bosses[form]) return { enc: enc, form: form, boss: enc.bosses[form] };
    }
    return null;
  }
  function active() { return !!current(); }
  function reduced() { return document.documentElement.getAttribute('data-motion') === 'reduce'; }
  const esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };

  // ---- image loading: nothing is drawn from art that has not loaded ----
  const loaded = {};   // url -> 'ok' | 'fail' | 'wait'
  function urlOf(dir, f) { return dir + f; }
  // a crew entry's file is a name inside CREW_DIR, or a full path
  const crewUrl = function (f) { return (typeof f === 'string' && f.indexOf('/') !== -1) ? f : CREW_DIR + f; };
  const crewOf = function (enc) { return (enc && enc.crew) || CREW; };
  function crewFiles(enc) { const t = crewOf(enc), l = []; Object.keys(t).forEach(function (id) { Object.keys(t[id]).forEach(function (k) { if (typeof t[id][k] === 'string') l.push(crewUrl(t[id][k])); }); }); return l; }
  function preload(enc) {
    enc = enc || ARCH;
    const files = [urlOf(enc.dir, enc.bg)].concat(Object.keys(enc.bosses).map(function (k) { return urlOf(enc.dir, enc.bosses[k]); }), crewFiles(enc), enc.extra || []);
    files.forEach(function (u) {
      if (loaded[u]) return;
      loaded[u] = 'wait';
      const im = new Image();
      im.onload = function () { loaded[u] = 'ok'; if (active()) update(); };
      im.onerror = function () { loaded[u] = 'fail'; if (active()) update(); };
      im.src = u;
    });
  }
  const ok = function (u) { return loaded[u] === 'ok'; };
  // Ready when the arena and the boss are in, and every crew sprite has either loaded or failed (so who stands where is decided with the art known, not
  // while it is still arriving; a failed one is simply drawn as that member's portrait).
  function crewSettled(enc) { const t = crewOf(enc); return Object.keys(t).every(function (id) { const l = loaded[crewUrl(t[id].idle)]; return l === 'ok' || l === 'fail'; }); }
  function stageReady(c) { c = c || current(); return !!c && ok(urlOf(c.enc.dir, c.enc.bg)) && ok(urlOf(c.enc.dir, c.boss)) && crewSettled(c.enc); }

  // ---- state of the transient cue (cosmetic, never saved) ----
  let cue = null;        // { token, sessionId, actorId, pose, fx, until }
  let allyCue = null, allyTimer = null;   // the chapter 134 allies' cosmetic pose: { token, sessionId, ids: { allyId: true } } (every ally that acted in the enemy's turn)
  let timer = null, tokenSeq = 0, slotIds = [], slotSession = null;
  function dropCue() { cue = null; if (timer) { clearTimeout(timer); timer = null; } allyCue = null; if (allyTimer) { clearTimeout(allyTimer); allyTimer = null; } }

  // ---- styles ----
  function style() {
    if (document.getElementById('ctArchStyle')) return;
    const st = document.createElement('style'); st.id = 'ctArchStyle';
    st.textContent =
      '#combatEnemy.cas-on #enemyArt{display:none}' +
      '.cas-stage{position:relative;width:100%;aspect-ratio:16/9;margin:6px 0 10px;border-radius:10px;overflow:hidden;border:1px solid rgba(232,197,71,.5);background:#0b1430 center/cover no-repeat;box-shadow:0 4px 18px rgba(0,0,0,.55);contain:layout paint;user-select:none;-webkit-user-select:none}' +
      '.cas-stage *{box-sizing:border-box}' +
      '.cas-crew{position:absolute;inset:0;pointer-events:none}' +
      '.cas-slot{position:absolute;bottom:7%;height:64%;aspect-ratio:512/768;transform-origin:50% 100%;transition:filter .2s,transform .2s}' +
      '.cas-slot .shadow{position:absolute;left:14%;right:14%;bottom:0;height:5%;background:radial-gradient(ellipse at center,rgba(0,0,0,.55),rgba(0,0,0,0) 70%);transform:translateY(40%)}' +
      '.cas-slot img.sprite{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;object-position:50% 100%;display:block}' +
      '.cas-slot.idle{filter:brightness(.86) saturate(.92)}' +
      '.cas-slot.acting{filter:drop-shadow(0 0 7px rgba(232,197,71,.75)) brightness(1.04);z-index:3}' +
      '.cas-slot.fallen{filter:grayscale(1) brightness(.5);opacity:.7}' +
      '.cas-slot.pounce img.sprite{animation:casHop .38s ease-out both}' +
      '.cas-token{position:absolute;left:50%;bottom:6%;width:62%;transform:translateX(-50%);text-align:center;color:#f3e7c2;font-size:.66rem;line-height:1.2;text-shadow:0 1px 3px #000}' +
      '.cas-token .combat-portrait-frame{margin:0 auto 3px;width:56%!important;aspect-ratio:1;height:auto!important;display:flex;align-items:center;justify-content:center;border-radius:50%;overflow:hidden;border:2px solid rgba(232,197,71,.7);background:rgba(0,0,0,.35);font-size:1.6rem}' +
      '.cas-token .combat-portrait-frame img{width:100%;height:100%;object-fit:cover}' +
      '.cas-boss{position:absolute;right:2%;bottom:5%;height:90%;aspect-ratio:768/1024;pointer-events:none;transform-origin:50% 100%}' +
      '.cas-boss img{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;object-position:50% 100%;display:block}' +
      '.cas-boss .shadow{position:absolute;left:8%;right:8%;bottom:1%;height:4%;background:radial-gradient(ellipse at center,rgba(0,0,0,.6),rgba(0,0,0,0) 70%)}' +
      '.cas-boss.hit img{animation:casHit .26s ease-out both}' +
      '.cas-fx{position:absolute;pointer-events:none;opacity:0}' +
      '.cas-fx.bolt{left:66%;top:22%;width:46%;aspect-ratio:1;border-radius:50%;animation:casBolt .34s ease-in both;mix-blend-mode:screen;z-index:4}' +
      '.cas-fx.bolt.fire{background:radial-gradient(circle,#fff6c8 0,#ffc94a 30%,#ff7a1a 58%,rgba(255,90,0,0) 72%)}' +
      '.cas-fx.bolt.shock{background:radial-gradient(circle,#ffffff 0,#bfe8ff 30%,#52b6ff 58%,rgba(60,150,255,0) 72%)}' +
      '.cas-fx.bolt.poison{background:radial-gradient(circle,#f1ffd0 0,#9be86a 30%,#3da35a 58%,rgba(40,150,70,0) 72%)}' +
      '.cas-fx.bolt.arcane{background:radial-gradient(circle,#fff3ff 0,#d9a8ff 30%,#8a5cff 58%,rgba(120,80,255,0) 72%)}' +
      '.cas-fx.barrier{left:50%;top:2%;width:96%;height:86%;z-index:4;border-radius:50%;border:2px solid rgba(255,214,102,.9);background:radial-gradient(ellipse at 40% 50%,rgba(120,190,255,.5),rgba(70,130,255,.22) 60%,rgba(70,130,255,0) 74%),repeating-conic-gradient(from 0deg,rgba(255,214,102,.18) 0 10deg,rgba(255,214,102,0) 10deg 20deg);box-shadow:0 0 14px rgba(120,190,255,.7),inset 0 0 16px rgba(255,214,102,.45);animation:casBarrier .38s ease-out both}' +
      '.cas-fx.heal{left:4%;top:14%;width:92%;aspect-ratio:1;z-index:4;border-radius:50%;background:radial-gradient(circle,rgba(220,255,200,.75) 0,rgba(120,230,150,.42) 38%,rgba(255,214,102,.22) 62%,rgba(120,230,150,0) 74%);animation:casHeal .38s ease-out both;mix-blend-mode:screen}' +
      '.cas-round{position:absolute;left:6px;top:6px;z-index:6;padding:2px 9px;font-size:.68rem;border-radius:999px;border:1px solid rgba(120,200,220,.6);background:rgba(6,16,34,.72);color:#d7f1f5;pointer-events:none}' +
      '.cas-surge{position:absolute;inset:0;z-index:5;pointer-events:none;background:linear-gradient(to top,rgba(30,170,200,.55),rgba(30,170,200,0) 70%);opacity:0;transition:opacity .4s}' +
      '.cas-intro-btn{position:absolute;right:6px;top:6px;z-index:6;pointer-events:auto;padding:2px 8px;font-size:.66rem;border-radius:999px;border:1px solid rgba(232,197,71,.6);background:rgba(8,14,34,.7);color:#f3e7c2;cursor:pointer}' +
      '.cas-allies{display:flex;align-items:flex-end;gap:10px;margin:-4px 0 10px;padding:5px 9px;border:1px solid rgba(232,197,71,.35);border-radius:8px;background:rgba(8,14,34,.6);color:#f3e7c2;font-size:.68rem;line-height:1.3}' +
      '.cas-allies .lab{flex:1 1 auto;align-self:center;opacity:.9}' +
      '.cas-allies .lab b{display:block;font-size:.72rem;color:#e8c547}' +
      '.cas-ally{display:flex;flex-direction:column;align-items:center;gap:2px;text-align:center}' +
      '.cas-ally img{height:58px;width:auto;display:block;filter:brightness(.9)}' +
      '.cas-ally.acting img{filter:drop-shadow(0 0 6px rgba(232,197,71,.85)) brightness(1.06)}' +
      '.combat-party-card.cas-healed{animation:casCardHeal .38s ease-out}' +
      '@keyframes casHop{0%{transform:translate(0,0)}45%{transform:translate(34%,-16%)}100%{transform:translate(0,0)}}' +
      '@keyframes casHit{0%{transform:translateX(0);filter:brightness(1)}30%{transform:translateX(-1.6%);filter:brightness(1.5)}100%{transform:translateX(0);filter:brightness(1)}}' +
      '@keyframes casBolt{0%{opacity:0;transform:scale(.5)}15%{opacity:1}100%{opacity:.95;transform:translate(var(--dx,300%),var(--dy,0)) scale(1.15)}}' +
      '@keyframes casBarrier{0%{opacity:0;transform:scale(.6)}30%{opacity:1}100%{opacity:0;transform:scale(1.08)}}' +
      '@keyframes casHeal{0%{opacity:0;transform:scale(.6)}35%{opacity:1}100%{opacity:0;transform:scale(1.25) translateY(-12%)}}' +
      '@keyframes casCardHeal{0%{box-shadow:0 0 0 0 rgba(120,230,150,.0)}40%{box-shadow:0 0 14px 4px rgba(120,230,150,.7)}100%{box-shadow:0 0 0 0 rgba(120,230,150,0)}}' +
      'html[data-motion="reduce"] .cas-slot.pounce img.sprite,html[data-motion="reduce"] .cas-boss.hit img{animation:none!important}' +
      'html[data-motion="reduce"] .cas-fx{animation:none!important;opacity:.85}' +
      '#ctArchIntro{position:fixed;inset:0;z-index:99995;background:rgba(3,6,16,.9);display:flex;flex-direction:column;align-items:center;justify-content:center;padding:14px;gap:10px}' +
      '#ctArchIntro img{max-width:100%;max-height:70vh;border-radius:10px;border:1px solid rgba(232,197,71,.6);box-shadow:0 6px 30px rgba(0,0,0,.7)}' +
      '#ctArchIntro .cap{color:#f3e7c2;font-size:.8rem;text-align:center;max-width:34em;line-height:1.45}' +
      '#ctArchIntro button{padding:8px 22px;border-radius:8px;border:1px solid rgba(232,197,71,.7);background:rgba(20,32,70,.9);color:#f3e7c2;font-size:.9rem;cursor:pointer}';
    document.head.appendChild(st);
  }

  // ---- who is on the stage: the acting member and up to two companions, steady from turn to turn ----
  // The acting member is always shown. While a pose is playing, its actor (and whoever a heal landed on) stay shown even though the turn has
  // moved on. The other places go to eligible companions who have painted art first, then to the rest in party order; they only change when
  // someone must come on (or a member falls), so the line-up does not shuffle every turn.
  function pickSlots(party, aliveIds, actorId, session, pins) {
    const partyById = {}; party.forEach(function (m) { partyById[m.id] = m; });
    if (slotSession !== session) { slotSession = session; slotIds = []; }
    const must = [];
    [actorId].concat(pins || []).forEach(function (id) { if (id && aliveIds.indexOf(id) !== -1 && must.indexOf(id) === -1) must.push(id); });
    slotIds = slotIds.filter(function (id) { return aliveIds.indexOf(id) !== -1; });
    const has = function (id) { return hasArt(id, partyById[id]); };
    const prefer = aliveIds.filter(has).concat(aliveIds.filter(function (id) { return !has(id); }));
    prefer.forEach(function (id) { if (slotIds.length < 3 && slotIds.indexOf(id) === -1) slotIds.push(id); });
    must.slice(0, 3).forEach(function (id) {
      if (slotIds.indexOf(id) !== -1) return;
      for (let i = slotIds.length - 1; i >= 0; i--) { if (must.indexOf(slotIds[i]) === -1) { slotIds.splice(i, 1); break; } }
      slotIds.push(id);
    });
    const order = party.map(function (m) { return m.id; });
    return slotIds.slice().sort(function (a, b) { return order.indexOf(a) - order.indexOf(b); });
  }

  const X = [3, 22, 41];   // left edge of each crew slot, % of the stage width
  let CUR = null;   // the encounter being drawn (set by update), so the lookups below use its crew table
  const LATER_FORM = /\/sequel\//;
  // a member is drawn from the art only if that art is this character in this era: not a temporary hand, and not a later-era form (their live portrait says so)
  function eraOk(m) { return !!m && !m.temp && !(CUR && CUR.attackPose && LATER_FORM.test(String(m.portraitAsset || ''))); }
  function hasArt(id, m) { const a = crewOf(CUR)[id]; return !!(a && ok(crewUrl(a.idle)) && (m === undefined || eraOk(m)) && (!a.later || (!!m && LATER_FORM.test(String(m.portraitAsset || ''))))); }
  function spriteFor(id, pose) { const a = crewOf(CUR)[id]; if (!a) return null; const f = (pose && (a[pose] || a.action) && ok(crewUrl(a[pose] || a.action))) ? (a[pose] || a.action) : a.idle; return ok(crewUrl(f)) ? crewUrl(f) : null; }

  function ensureStage(c) {
    const key = c.enc.id + ':' + c.form;
    let st = document.getElementById('ctArchStage');
    if (st && st.isConnected && st.getAttribute('data-enc') === key) return st;
    if (st) st.remove();
    const anchor = document.getElementById('combatEnemy'); if (!anchor || !anchor.parentNode) return null;
    st = document.createElement('div'); st.id = 'ctArchStage'; st.className = 'cas-stage'; st.setAttribute('data-enc', key);
    st.setAttribute('role', 'img'); st.setAttribute('aria-label', c.enc.label);
    st.style.backgroundImage = 'url(' + urlOf(c.enc.dir, c.enc.bg) + ')';
    st.innerHTML = '<div class="cas-boss" id="casBoss"><div class="shadow"></div><img alt="" src="' + urlOf(c.enc.dir, c.boss) + '"></div><div class="cas-surge" id="casSurge"></div><div class="cas-crew" id="casCrew"></div>' +
      (c.enc.rounds ? '<div class="cas-round" id="casRound"></div>' : '') +
      (c.enc.intro ? '<button type="button" class="cas-intro-btn" id="casIntroBtn" aria-label="Show the introduction picture">🖼️ Intro</button>' : '');
    anchor.parentNode.insertBefore(st, anchor.nextSibling);
    const ib = st.querySelector('#casIntroBtn'); if (ib) ib.addEventListener('click', function () { showIntro(c.enc, true); });
    anchor.classList.add('cas-on');
    return st;
  }
  function teardown() {
    dropCue();
    const st = document.getElementById('ctArchStage'); if (st) st.remove();
    const al = document.getElementById('ctAllyStrip'); if (al) al.remove();
    const e = document.getElementById('combatEnemy'); if (e) e.classList.remove('cas-on');
  }

  // ---- drawing ----
  function update() {
    const c = current();
    // a fight that is live but whose art is not in yet (for instance one resumed after a reload): fetch it now; the stage appears as soon as it has loaded
    if (c && !stageReady(c)) preload(c.enc);
    if (!c || !stageReady(c)) { teardown(); return; }
    style();
    CUR = c.enc;
    const G = g();
    if (cue && (cue.sessionId !== G.combatSessionId || !G.inCombat || G.combatResolved)) dropCue();
    let party = [];
    try { party = (typeof getCrimsonCombatParty === 'function') ? getCrimsonCombatParty() : []; } catch (e) { party = []; }
    const hpOf = function (m) { return (typeof partyHpOf === 'function') ? partyHpOf(m) : (m.hp || 0); };
    const alive = party.filter(function (m) { return hpOf(m) > 0; });
    const actor = alive[G.combatTurn] || null;
    const st = ensureStage(c); if (!st) return;
    const crew = st.querySelector('#casCrew');
    const pins = cue ? [cue.actorId].concat(cue.fx && cue.fx.targetId ? [cue.fx.targetId] : []) : [];
    const ids = pickSlots(party, alive.map(function (m) { return m.id; }), actor ? actor.id : null, G.combatSessionId, pins);
    // keep each slot's element between renders (no flicker); only change what differs
    Array.prototype.slice.call(crew.children).forEach(function (n) { if (ids.indexOf(n.getAttribute('data-id')) === -1) n.remove(); });
    ids.forEach(function (id, i) {
      const m = party.find(function (x) { return x.id === id; }) || { id: id, name: id };
      const isActor = !!actor && actor.id === id, down = hpOf(m) <= 0;
      const pose = (cue && cue.actorId === id) ? cue.pose : null;
      const src = hasArt(id, m) ? spriteFor(id, pose) : null;
      const cls = 'cas-slot ' + (down ? 'fallen' : isActor ? 'acting' : 'idle') + (pose === 'pounce' ? ' pounce' : '');
      let slot = crew.querySelector('.cas-slot[data-id="' + id + '"]');
      const kind = src ? 'art' : 'token';
      if (slot && slot.getAttribute('data-kind') !== kind) { slot.remove(); slot = null; }
      if (!slot) {
        slot = document.createElement('div'); slot.setAttribute('data-id', id); slot.setAttribute('data-kind', kind);
        if (src) slot.innerHTML = '<div class="shadow"></div><img class="sprite" alt="' + esc(m.name || id) + '" src="' + src + '">';
        else {
          let tok = '';
          try { tok = (typeof portraitMarkup === 'function') ? portraitMarkup(m, 'combat') : '<div class="combat-portrait-frame">' + esc(m.icon || '⚓') + '</div>'; } catch (e) { tok = ''; }
          slot.innerHTML = '<div class="shadow"></div><div class="cas-token">' + tok + '<div>' + esc(m.name || id) + '</div></div>';
        }
        crew.appendChild(slot);
      }
      if (slot.className !== cls) {
        const wasPounce = /\bpounce\b/.test(slot.className);
        slot.className = cls;
        if (pose === 'pounce' && !wasPounce) { const im = slot.querySelector('img.sprite'); if (im) { im.style.animation = 'none'; void im.offsetWidth; im.style.animation = ''; } }
      }
      slot.style.left = X[Math.min(i, X.length - 1)] + '%';
      const sc = (crewOf(c.enc)[id] || {}).scale; slot.style.transform = (src && sc && sc !== 1) ? 'scale(' + sc + ')' : '';
      const img = slot.querySelector('img.sprite');
      if (img && src && img.getAttribute('src') !== src) img.setAttribute('src', src);
    });
    // the Titan's fight is up to 10 rounds: show the round, clamped at 10, and a quiet rising tide tint (no flashing, no motion)
    if (c.enc.rounds) {
      const r = Math.min(c.enc.rounds, Math.max(1, G.combatRound || 1));
      const rb = st.querySelector('#casRound'); if (rb) { const t = 'Round ' + r + ' / ' + c.enc.rounds; if (rb.textContent !== t) rb.textContent = t; }
      const sg = st.querySelector('#casSurge'); if (sg) sg.style.opacity = String(((r - 1) / (c.enc.rounds - 1) * 0.42).toFixed(2));
    }
    const boss = st.querySelector('#casBoss');
    boss.classList.toggle('hit', !!(cue && cue.fx && cue.fx.hitsBoss) && !reduced());
    // effects live inside the slot they belong to, so they move with it if the line-up changes between the cue and the next render
    st.querySelectorAll('.cas-fx').forEach(function (n) { if (!cue || !cue.fx || n.getAttribute('data-token') !== String(cue.token)) n.remove(); });
    if (cue && cue.fx && cue.fx.type) {
      const f = cue.fx, hostId = f.type === 'heal' ? f.targetId : cue.actorId;
      const host = hostId ? crew.querySelector('.cas-slot[data-id="' + hostId + '"]') : null;
      if (host && !host.querySelector('.cas-fx[data-token="' + cue.token + '"]')) {
        const el = document.createElement('div'); el.setAttribute('data-token', String(cue.token));
        if (f.type === 'bolt') {
          el.className = 'cas-fx bolt ' + f.palette; host.appendChild(el);
          const r = el.getBoundingClientRect(), b = st.querySelector('#casBoss').getBoundingClientRect();
          const dx = (b.left + b.width * 0.42) - (r.left + r.width / 2), dy = (b.top + b.height * 0.34) - (r.top + r.height / 2);
          el.style.setProperty('--dx', Math.round(dx / Math.max(1, r.width) * 100) + '%'); el.style.setProperty('--dy', Math.round(dy / Math.max(1, r.width) * 100) + '%');
        } else { el.className = 'cas-fx ' + f.type; host.appendChild(el); }
      }
    }
    // a heal on someone who is not on the stage still shows on their roster card
    if (cue && cue.fx && cue.fx.type === 'heal' && cue.fx.targetId && !crew.querySelector('.cas-slot[data-id="' + cue.fx.targetId + '"]')) {
      const idx = party.findIndex(function (m) { return m.id === cue.fx.targetId; });
      const card = idx >= 0 ? document.querySelectorAll('#combatParty .combat-party-card')[idx] : null;
      if (card) card.classList.add('cas-healed');
    }
    allyStrip(c, st, G);
  }
  // Chapter 134: the original Legends San and Joel stand beside your crew for this fight only. They are drawn here, apart from the stage and the crew slots,
  // and only while the allies engine reports its group active for this raid; they are never in the roster. Static idle art, with a brief action pose when the
  // engine's own ally resolver reports a strike or a guard (ctAllyCue below). Nothing here changes who acts or what happens.
  function allyStrip(c, st, G) {
    let el = document.getElementById('ctAllyStrip');
    let enc = null, grp = null;
    try { if (c.enc.allies && window.ctAllies && G.raid && G.raid.active) { enc = window.ctAllies.active(G.raid.raidId); grp = enc ? window.ctAllies.groups[enc.group] : null; } } catch (e) { enc = null; }
    const list = (enc && grp) ? enc.members.filter(function (id) { return DB_ALLIES[id] && grp.members[id] && ok(DB_ALLIES[id].idle); }) : [];
    if (!list.length) { if (el) el.remove(); return; }
    if (!el || !el.isConnected) {
      el = document.createElement('div'); el.id = 'ctAllyStrip'; el.className = 'cas-allies'; el.setAttribute('role', 'group');
      el.setAttribute('aria-label', 'Allies from the original Daybreak party, with your crew for this fight only');
      st.parentNode.insertBefore(el, st.nextSibling);
    } else if (el.previousSibling !== st) st.parentNode.insertBefore(el, st.nextSibling);
    const key = list.join(',');
    if (el.getAttribute('data-ids') !== key) {
      el.setAttribute('data-ids', key);
      el.innerHTML = '<div class="lab"><b>Allied for this fight</b>The original Daybreak party. Not in your crew or roster.</div>' +
        list.map(function (id) { return '<div class="cas-ally" data-ally="' + esc(id) + '"><img alt="' + esc(grp.members[id].name) + '" src="' + DB_ALLIES[id].idle + '"><span>' + esc(grp.members[id].name) + '</span></div>'; }).join('');
    }
    list.forEach(function (id) {
      const node = el.querySelector('.cas-ally[data-ally="' + id + '"]'), im = node && node.querySelector('img'); if (!node) return;
      const acting = !!(allyCue && allyCue.sessionId === G.combatSessionId && allyCue.ids[id]);
      const f = (acting && ok(DB_ALLIES[id].action)) ? DB_ALLIES[id].action : DB_ALLIES[id].idle;
      node.classList.toggle('acting', acting);
      if (im && im.getAttribute('src') !== f) im.setAttribute('src', f);
    });
  }
  // the allies engine calls this after its own resolver has really applied an ally's strike or guard (cosmetic only, tied to the fight's session, never saved)
  window.ctAllyCue = function (c) {
    try {
      const cc = current();
      if (!cc || !cc.enc.allies || !c || !DB_ALLIES[c.allyId] || c.sessionId !== g().combatSessionId) return;
      if (allyTimer) clearTimeout(allyTimer);
      const token = ++tokenSeq;
      if (!allyCue || allyCue.sessionId !== c.sessionId) allyCue = { token: token, sessionId: c.sessionId, ids: {} };
      allyCue.token = token; allyCue.ids[c.allyId] = true;   // San's strike and Joel's guard come in the same enemy turn: both show
      update();
      allyTimer = setTimeout(function () { if (!allyCue || allyCue.token !== token) return; allyCue = null; allyTimer = null; if (active()) update(); }, POSE_MS);
    } catch (e) { /* cosmetic only */ }
  };

  // ---- cues from the engine ----
  function palette(sp) {
    const n = (sp.name || '') + ' ' + (sp.icon || ''), t = sp.status || '';
    if (t === 'burn' || /🔥|fire|flame|meteor|sunburst|incendiary/i.test(n)) return 'fire';
    if (t === 'poison' || /☠|🥀|🧪|acid|wither|death|vampiric/i.test(n)) return 'poison';
    if (t === 'shock' || /⚡|❄|frost|lightning|storm/i.test(n)) return 'shock';
    return 'arcane';
  }
  function spellDef(id, name) { try { return kitSpellList(kitFor(id)).find(function (s) { return s.name === name; }) || null; } catch (e) { return null; } }
  function liveMember(id) { try { return getCrimsonCombatParty().find(function (m) { return m.id === id; }) || { id: id }; } catch (e) { return { id: id }; } }
  // The Crimson Horizon ensemble: one action pose each, drawn only for an action the engine really resolved (its cue is sent after every refusal has returned), named exactly.
  // Anything else (a different skill, a buff, a denied or failed move) stays idle; no effect is invented (a shield shows no target because the cue names none).
  function chCue(c) {
    const id = c.actorId, k = c.kind, nm = (c.skill && c.skill.name) || '', ef = (c.skill && c.skill.effect) || '', a = crewOf(CUR)[id];
    if (!a || !a.action || !hasArt(id, liveMember(id))) return null;
    const hit = { hitsBoss: true }, dmg = k === 'SPELL' && c.spell && c.spell.damaging, spell = c.spell || {};
    const bolt = function () { return { type: 'bolt', palette: palette(spell), hitsBoss: true }; };
    const P = function (fx) { return { pose: 'action', fx: fx || null }; };
    switch (id) {
      case 'aisyah':   return ((k === 'SKILL' && nm === 'Coup de Grace') || k === 'ATTACK') ? P(hit) : null;                        // a basic attack always deals damage
      case 'mezstorm': return dmg ? P(bolt()) : (k === 'SKILL' && nm === 'Thunderclap') ? P(hit) : null;
      case 'sairen':   return (k === 'ATTACK' || (k === 'HIGHSKILL' && nm === 'Nameless Execution')) ? P(hit) : null;               // Silent Cut is his basic attack; not Weakness Exposed or Vanishing Step
      case 'vaeren':   return (k === 'SKILL' && ef === 'guardAlly') ? P(null) : null;                                              // Guardian's Current: no enemy hit, no invented target
      case 'joelle':   return dmg ? P(bolt()) : (k === 'SKILL' && ef === 'guardAlly') ? P(null) : null;                            // a damaging spell, or a Celestial Veil guard (no boss hit)
      case 'jade':     return (k === 'SKILL' && nm === 'Lunar Lash') ? P(hit) : null;
      case 'devon':    return (k === 'SKILL' && nm === 'Veiled Blade') ? P(hit) : null;
      case 'sky':      return (k === 'SPELL' && c.healTargetId && /^(Healing Arts|Purification|Spirit Flow)$/.test(spell.name || '')) ? P({ type: 'heal', targetId: c.healTargetId }) : null;
      case 'levi':     return ((k === 'SKILL' && nm === 'Aimed Shot') || (dmg && /^(Poisoned Arrow|Pinning Arrow|Ricochet Shot|Silencing Arrow)$/.test(spell.name || ''))) ? P(hit) : null;
      case 'sally':    return ((k === 'SKILL' && nm === 'Hidden Rib') || (k === 'HIGHSKILL' && nm === 'A Quiet End')) ? P(hit) : null;
    }
    return null;
  }
  // The crossing's crew: the sequel ensemble as on the Titan stage, plus Renn, Erynn, Senedra and Zaki. A pose only for an action that really resolved.
  function dbCue(c) {
    const r = chCue(c); if (r) return r;
    const id = c.actorId, k = c.kind, nm = (c.skill && c.skill.name) || '', a = crewOf(CUR)[id];
    if (!a || !a.action || !hasArt(id, liveMember(id))) return null;
    const P = function (fx) { return { pose: 'action', fx: fx || null }; }, hit = { hitsBoss: true };
    if (id === 'renn') return (k === 'SPELL' && c.spell && c.spell.damaging) ? P({ type: 'bolt', palette: palette(c.spell), hitsBoss: true }) : null;
    if (id === 'erynn') {
      const def = k === 'SPELL' && c.spell ? spellDef('erynn', c.spell.name) : null;   // supports rather than strikes: a resolved expose spell, his MP restoration or his expose skill
      return ((def && (def.buffType === 'expose' || def.effect === 'restoreMp')) || (k === 'SKILL' && c.skill && c.skill.effect === 'exposeTrio')) ? P(null) : null;
    }
    if (id === 'zaki') return ((k === 'SKILL' && nm === 'Power Strike') || k === 'ATTACK') ? P(hit) : null;
    if (id === 'senedra') return k === 'ATTACK' ? P(hit) : null;   // Hunter's Mark marks; it does not strike
    return null;
  }
  window.ctCombatCue = function (c) {
    try {
      const cc = current();
      if (!cc || !c || c.sessionId !== g().combatSessionId) return;
      CUR = cc.enc;
      let pose = null, fx = null;
      if (c.actorId === 'san' && c.kind === 'SPELL' && c.spell && c.spell.damaging) { pose = 'cast'; fx = { type: 'bolt', palette: palette(c.spell), hitsBoss: true }; }
      else if (c.actorId === 'joel' && c.kind === 'AEGIS') { if (crewOf(CUR).joel && crewOf(CUR).joel.aegis && hasArt('joel', liveMember('joel'))) { pose = 'aegis'; fx = { type: 'barrier' }; } }   // the engine's real First Mate's Aegis activation only (see the wrapper below)
      else if (c.actorId === 'joel' && c.kind === 'SKILL' && c.skill && c.skill.effect === 'taunt') { pose = 'shield'; fx = { type: 'barrier' }; }
      else if (c.actorId === 'eliz' && c.kind === 'SPELL' && c.healTargetId) { pose = 'heal'; fx = { type: 'heal', targetId: c.healTargetId }; }
      else if (c.actorId === 'soel' && c.kind === 'SKILL' && c.skill && c.skill.name === 'Lucky Pounce') { pose = 'pounce'; fx = { hitsBoss: true }; }
      else if (c.actorId === 'soel' && c.kind === 'SPELL' && c.healTargetId && crewOf(CUR).soel && crewOf(CUR).soel.ward) { pose = 'ward'; fx = { type: 'heal', targetId: c.healTargetId }; }   // Nine Lives' Ward, only when it really healed someone, and only where the art exists
      else if (CUR.chCrew && chCue(c)) { const r = chCue(c); pose = r.pose; fx = r.fx; }
      else if (CUR.dbCrew) { const r = dbCue(c); if (r) { pose = r.pose; fx = r.fx; } }
      else if (CUR.attackPose && hasArt(c.actorId, liveMember(c.actorId))) {
        // Arc I crew: a pose only for an action that really resolved, with nothing invented (no effect that the engine did not make)
        const k = c.kind, nm = (c.skill && c.skill.name) || '';
        if (c.actorId === 'erynn') {
          // Erynn supports rather than strikes: a pose only on a resolved expose spell, his MP restoration, or his expose skill (read from his own kit by name; the cue does not carry it)
          const def = k === 'SPELL' && c.spell ? spellDef('erynn', c.spell.name) : null;
          if (def && (def.buffType === 'expose' || def.effect === 'restoreMp')) pose = 'action';
          else if (k === 'SKILL' && c.skill && c.skill.effect === 'exposeTrio') pose = 'action';
        }
        else if ((c.actorId === 'mezstorm' || c.actorId === 'renn' || c.actorId === 'mimi') && k === 'SPELL' && c.spell && c.spell.damaging) { pose = 'action'; fx = { type: 'bolt', palette: palette(c.spell), hitsBoss: true }; }
        else if (c.actorId === 'mezstorm' && k === 'SKILL' && nm === 'Thunderclap') pose = 'action';
        else if (c.actorId === 'senedra' && k === 'SKILL') pose = null;   // Hunter's Mark marks; it does not strike
        else if (c.actorId === 'aisyah' && k === 'SKILL' && nm === 'Coup de Grace') { pose = 'action'; fx = { hitsBoss: true }; }
        else if (c.actorId === 'zaki' && k === 'SKILL' && nm === 'Power Strike') { pose = 'action'; fx = { hitsBoss: true }; }
        else if (k === 'ATTACK' && /^(joel|aisyah|senedra|zaki)$/.test(c.actorId) && crewOf(CUR)[c.actorId].action) { pose = 'action'; fx = { hitsBoss: true }; }   // a plain attack, by those whose action art is a strike (Arc V's Joel has none)
      }
      if (!pose) return;
      dropCue();
      const token = ++tokenSeq;
      cue = { token: token, sessionId: c.sessionId, actorId: c.actorId, pose: pose, fx: fx };
      update();
      timer = setTimeout(function () {
        if (!cue || cue.token !== token) return;
        cue = null; timer = null;
        document.querySelectorAll('#combatParty .cas-healed').forEach(function (n) { n.classList.remove('cas-healed'); });
        if (active()) update();
      }, POSE_MS);
    } catch (e) { /* cosmetic only */ }
  };

  // ---- the introduction picture (the encounters that have one) ----
  function showIntro(enc, manual) {
    if (!enc || !enc.intro || document.getElementById('ctArchIntro')) return;
    let seen = false; try { seen = localStorage.getItem(enc.introKey) === '1'; } catch (e) {}
    if (!manual && seen) return;
    const im = new Image();
    im.onload = function () {
      if (document.getElementById('ctArchIntro') || !(manual || active())) return;
      style();
      const el = document.createElement('div'); el.id = 'ctArchIntro'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', enc.introCaption + ', introduction');
      el.innerHTML = '<img alt="' + esc(enc.introAlt) + '" src="' + urlOf(enc.dir, enc.intro) + '"><div class="cap">' + esc(enc.introCaption) + '. An illustration of the example crew; your own party may differ.</div><button type="button">Continue</button>';
      const close = function () { try { localStorage.setItem(enc.introKey, '1'); } catch (e) {} el.remove(); document.removeEventListener('keydown', onKey, true); };
      const onKey = function (ev) { if (ev.key === 'Escape' || ev.key === 'Enter') { ev.stopPropagation(); close(); } };
      el.addEventListener('click', function (ev) { if (ev.target === el || ev.target.tagName === 'BUTTON') close(); });
      document.addEventListener('keydown', onKey, true);
      document.body.appendChild(el);
    };
    im.src = urlOf(enc.dir, enc.intro);   // if it cannot load, nothing happens and the fight goes on
  }

  // ---- hooks: draw after the normal render; start-up of a fight ----
  const oldRender = window.renderCombat;
  if (typeof oldRender === 'function') window.renderCombat = function () {
    const r = oldRender.apply(this, arguments);
    try { update(); } catch (e) { try { teardown(); } catch (e2) {} }
    return r;
  };
  const oldStart = window.startCombat;
  if (typeof oldStart === 'function') window.startCombat = function (enc) {
    const sessionBefore = g() && g().combatSessionId;
    // Arc I story fights: was this the first-time story attempt? (read before the fight can change anything)
    let first = false;
    try { const G0 = g(); if (enc && enc.kind === 'guardian') first = !(G0.clearedGuardians && G0.clearedGuardians[enc.key]); else if (enc && enc.kind === 'final') first = !G0.finalCleared; } catch (e0) {}
    dropCue();
    const r = oldStart.apply(this, arguments);
    try {
      firstFight = { id: g().combatSessionId, first: first && g().combatSessionId !== sessionBefore };
      ENC_LIST.forEach(function (e) { if (e.warm(enc)) preload(e); });   // any fight of an encounter: have its art ready (the Archivist raid: by its finale)
      const c = current();
      if (c && g().combatSessionId !== sessionBefore) { showIntro(c.enc, false); update(); }
      else if (!c) teardown();
    } catch (e) {}
    return r;
  };
  // leaving the combat screen for any other screen (a successful flee goes straight to the port without drawing combat again) takes the stage down with the fight
  const oldGo = window.goScreen;
  if (typeof oldGo === 'function') window.goScreen = function () { const r = oldGo.apply(this, arguments); try { if (!active()) teardown(); } catch (e) {} return r; };
  // Settings: the painted-stage choice, under the Motion picker
  const oldSettings = window.showSettings;
  if (typeof oldSettings === 'function') window.showSettings = function () {
    const r = oldSettings.apply(this, arguments);
    try {
      let anchor = document.getElementById('ctMotionSelect') || document.getElementById('ctThemeSelect') || document.getElementById('landingDifficultyEdit');
      if (anchor && !document.getElementById('ctPaintedStageSelect')) {
        const lab = document.createElement('label'); lab.style.cssText = 'font-size:.8rem;color:var(--gold);'; lab.textContent = 'Painted battle stages'; lab.setAttribute('for', 'ctPaintedStageSelect');
        const sel = document.createElement('select'); sel.id = 'ctPaintedStageSelect'; sel.style.cssText = anchor.style.cssText;
        [['0', 'First time only (story fights)'], ['1', 'Also on rematches']].forEach(function (o) { const op = document.createElement('option'); op.value = o[0]; op.textContent = o[1]; if ((rematchOn() ? '1' : '0') === o[0]) op.selected = true; sel.appendChild(op); });
        sel.onchange = function () { window.ctSetPaintedRematches(sel.value === '1'); };
        const note = document.createElement('div'); note.style.cssText = 'font-size:.72rem;opacity:.75;margin:2px 0 8px;'; note.textContent = 'Rematches: the Arc I guardians and the final fight, the Robin and Jeff rival challenges, and the Daybreak crossing\'s area bosses. Only changes how the fight looks, on this device.';
        anchor.insertAdjacentElement('afterend', note); anchor.insertAdjacentElement('afterend', sel); anchor.insertAdjacentElement('afterend', lab);
      }
    } catch (e) {}
    return r;
  };
  // the Research Expedition's Retreat ends the fight and leaves for the Fair Tide screen without drawing the combat screen again, so the stage is taken down here
  const oldRetreat = window.retreatResearchExpedition;
  if (typeof oldRetreat === 'function') window.retreatResearchExpedition = function () { const r = oldRetreat.apply(this, arguments); try { teardown(); } catch (e) {} return r; };
  // entering the raid also warms the art, so the finale never waits on it
  const oldEnter = window.enterRaid;
  if (typeof oldEnter === 'function') window.enterRaid = function (id) { try { if (id === 'archive_depths') preload(ARCH); else if (id === 'guardian_trial') preload(ENCOUNTERS.guardian_trial); else ENC_LIST.forEach(function (e) { if (e.raidId === id && (dbStoryFight(id) || rematchOn())) preload(e); }); } catch (e) {} return oldEnter.apply(this, arguments); };
  // opening a story fight's Challenge prompt warms its art as well (the guardian of a port, or the final fight), so the fight does not begin on the plain screen
  const oldGuard = window.startGuardianFight;
  if (typeof oldGuard === 'function') window.startGuardianFight = function (portId) {
    try { const port = (typeof PORTS !== 'undefined') ? PORTS.find(function (p) { return p.id === portId; }) : null; if (port && ENCOUNTERS['arc1:' + port.guardian]) preload(ENCOUNTERS['arc1:' + port.guardian]); } catch (e) {}
    return oldGuard.apply(this, arguments);
  };
  const oldFinal = window.startFinalFight;
  if (typeof oldFinal === 'function') window.startFinalFight = function () { try { preload(ENCOUNTERS['arc1:drowned_admiral']); } catch (e) {} return oldFinal.apply(this, arguments); };
  // opening an Origins memory prompt warms that chapter's art; the chapter 5 ambush starts straight from reading the chapter, so it is warmed there
  const oldMemory = window.startMemoryFight;
  if (typeof oldMemory === 'function') window.startMemoryFight = function () {
    try { const ch = (typeof currentAct3Chapter === 'function') ? currentAct3Chapter() : null; if (ch && ENCOUNTERS['arc3:act3_' + ch.id]) preload(ENCOUNTERS['arc3:act3_' + ch.id]); } catch (e) {}
    return oldMemory.apply(this, arguments);
  };
  const oldMark3 = window.markArc3ChapterRead;
  if (typeof oldMark3 === 'function') window.markArc3ChapterRead = function (id) { try { if (Number(id) === 5) preload(ENCOUNTERS['arc3:arc3_5']); } catch (e) {} return oldMark3.apply(this, arguments); };
  // First Mate's Aegis: the cue is made only when the engine really armed it (useFirstMatesAegis sets aegisUsedDay to today), never on a refused attempt, and the
  // stage only has the art in encounters that carry it. The skill unlocks after Arc V chapter 5, so the three Arc V battles never reach it.
  const oldAegis = window.useFirstMatesAegis;
  if (typeof oldAegis === 'function') window.useFirstMatesAegis = function () {
    const G = g(), before = G && G.aegisUsedDay, sid = G && G.combatSessionId;
    const r = oldAegis.apply(this, arguments);
    try { if (G && active() && G.aegisUsedDay === G.day && before !== G.day) window.ctCombatCue({ actorId: 'joel', kind: 'AEGIS', sessionId: sid }); } catch (e) {}
    return r;
  };
  // opening the Tide Titan tab warms the Titan's art too, so the fight does not start on the plain screen
  const oldTab = window.switchFairTideTab;
  if (typeof oldTab === 'function') window.switchFairTideTab = function (tab) { try { if (tab === 'titan') preload(ENCOUNTERS['tide_titan:tide_titan']); } catch (e) {} return oldTab.apply(this, arguments); };

  window.ctArchiveStage = { active: active, current: current, ready: function () { return stageReady(); }, encounters: ENCOUNTERS, crew: CREW, preload: preload, update: update };
})();
