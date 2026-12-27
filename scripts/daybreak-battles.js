(function(){
  // -------------------------------------------------------------------
  // DAYBREAK RAIDS AND AREA BOSSES. The fights of the Daybreak crossover (scripts/daybreak-crossover.js), fought by the travelling party chosen in
  // scripts/daybreak-party.js (the ship's size, with San, Joel, Aisyah, Soel and any Helmsman always aboard).
  //
  // Both are ordinary Raid Mode entries (scripts/raid-mode.js), so combat, stage recovery, checkpoints, first-clear and repeat rewards, the threat
  // readout and the balance simulator all work unchanged:
  //   * RAIDS: six gauntlets of elite packs and bosses, one or two per region, from the raids of Legends of Daybreak. A region raid needs you to be in
  //     Daybreak with three of that region's places visited, and a minimum Level (the crossing's own gate, 455, and up, scaled to your group).
  //   * AREA BOSSES: a single boss that lives in one place. Sail there (and visit it) and the challenge appears in the Daybreak tab; it can be fought
  //     again for a quarter of the reward. Level needed: set from your own level and the place's Daybreak level (see liveLevel below), never below the crossing's gate.
  // They are listed in the Daybreak tab, not on the Archive's raid list. A first clear also brings home Daybreak goods (a repeat, a few).
  // Tune: RAID_DEFS (the stages and the boss stats), AREA_BOSSES, and the three formulas under "stats".
  // -------------------------------------------------------------------
  const RAIDS = window.RAIDS;
  if (!Array.isArray(RAIDS) || typeof window.isDaybreakPort !== 'function') return;
  const LOCS = window.daybreakLocs ? window.daybreakLocs() : [];
  const LOC = {}; LOCS.forEach(function(l){ LOC[l.id] = l; });
  const GOODS = window.DAYBREAK_GOODS || {};
  const isOpen = function(){ try { return !!window.daybreakOpen(); } catch (e) { return false; } };
  const here = function(){ return !!game && window.isDaybreakPort(game.location); };
  function visitedIn(region){ const v = game.daybreakVisited || {}; return LOCS.filter(function(l){ return l.region === region && v[l.id]; }).length; }

  // ---- stats ----
  // A raid is defined by its last boss; earlier stages climb towards it (every stage a little above the one before), the boss stages a touch harder
  // than the elite packs around them.
  const DMG = 0.8;   // damage tuning for every Daybreak fight
  function ramp(n, boss, types){
    return types.map(function(type, i){
      const t = (i + 1) / n, r = (0.5 + 0.5 * t) * (type === 'boss' && i < n - 1 ? 1.1 : 1);
      return { hp: Math.round(boss.hp * Math.min(1, r)), dmg: Math.round(boss.dmg * DMG * Math.min(1, 0.7 + 0.3 * t) * (type === 'boss' && i < n - 1 ? 1.04 : 1)),
        xp: Math.round(boss.xp * (0.35 + 0.65 * t)), gold: Math.round(boss.xp * 0.55 * (0.35 + 0.65 * t)) };
    });
  }
  const bossHp = function(lv){ return 4200 + 18 * lv; };
  const bossDmg = function(lv){ return Math.round((60 + 0.45 * lv) * DMG); };
  const bossXp = function(lv){ return 4000 + 160 * lv; };

  // ---- the raids ----
  // [id, name, icon, region, unlock level, desc, boss stats, reward good, stages: [type, key, name, art, desc]]
  const RAID_DEFS = [
    ['db_trial_of_fangs', 'Trial of Fangs', '🐺', 'starting-lands', 700,
      'Three early tyrants of the Starting Lands, with an elite pack between each fight. In Daybreak it was a first test. For a crew that has crossed a world it is still a real gauntlet.',
      { hp: 1900, dmg: 82, xp: 26000 }, 'db_crystal', 3, [
        ['elite', 'Void Beast and Shadow Demon', '🌑', 'Two things that were never meant to share a hallway, sharing one.'],
        ['boss', 'Goblin King', '👑', 'He has a crown, a court and an opinion about trespassers. All three are heavy.'],
        ['elite', 'Star Sentinel and Celestial Knight', '⭐', 'The old guard of a sky that no longer needs one.'],
        ['boss', 'Bone Tyrant', '💀', 'Whatever it rules, it is a very patient ruler.'],
        ['elite', 'Planar Wisp and Rift Stalker', '🌀', 'They come out of the walls, and then out of the places the walls were.'],
        ['boss', 'Crystal Leviathan', '💎', 'It has been growing in the dark for longer than anyone has been looking for it.']]],
    ['db_elemental_gauntlet', 'The Elemental Gauntlet', '🌪️', 'arcane-ascent', 720,
      'Fire, storm, frost and depth: four elements, four trials, and an elite pack on every threshold between them.',
      { hp: 2000, dmg: 88, xp: 28500 }, 'db_essence', [3, 6], [
        ['elite', 'Aether Bloom and Mana Leviathan', '🌸', 'The stair is alive, and it has noticed the crew’s magic.'],
        ['boss', 'Ember Dragon', '🐲', 'The first element, and the hottest argument.'],
        ['elite', 'Convergence Avatar and Planar Chimera', '🌈', 'Several things trying to be one thing, none of them agreeing how.'],
        ['boss', 'Storm Tyrant', '⛈️', 'Joel plants his feet. The wind finds them anyway.'],
        ['elite', 'Nexus Guardian and Planar Titan', '🗿', 'Doorkeepers, and very large ones.'],
        ['boss', 'Frost Queen', '❄️', 'Cold, courteous, and entirely unwilling to let anyone leave warm.'],
        ['elite', 'Veil Wraith and Shardling', '👻', 'What is left of a crossing that broke twice.'],
        ['boss', 'Abyssal Leviathan', '🌊', 'The deep end of the gauntlet, and it is not shallow.']]],
    ['db_dragons_reckoning', 'Dragon’s Reckoning', '🐲', 'elemental-wars', 740,
      'An Elder Dragon, an astral lord and a Planarch: three of the hardest lessons the old world taught, with elite guardians between each.',
      { hp: 2150, dmg: 94, xp: 31000 }, 'db_scale', 3, [
        ['elite', 'Ember Wraith and Ash Phantom', '🔥', 'Soot with a grudge.'],
        ['boss', 'Elder Dragon', '🐉', 'It is older than the maps, and unimpressed by them.'],
        ['elite', 'Frozen Kraken and Pressure Golem', '🐙', 'A war of the elements, left to run for a thousand years.'],
        ['boss', 'Starlord', '✨', 'It judges the crew by the light they carry. Soel hisses.'],
        ['elite', 'Throne Keeper and Hollow Knight', '🛡️', 'They keep a throne no one has sat on since the Wars.'],
        ['boss', 'The Planarch', '🌌', 'A truth the old world could not carry, now standing in front of the crew.']]],
    ['db_fractured_passage', 'The Fractured Passage', '🌀', 'aftermath-roads', 760,
      'The last guardian of the old world, the wound that broke it, and the first thing you meet on the other side: the crossing, as a gauntlet.',
      { hp: 2300, dmg: 100, xp: 33500 }, 'db_ledgers', 3, [
        ['elite', 'Market Looter and Burnt Enforcer', '🪙', 'The Aftermath’s first customers. Neither has paid in years.'],
        ['boss', 'The Apex Arbiter', '⚖️', 'It weighs the crew. The crew does not come out evenly.'],
        ['elite', 'Ledger Wraith and Debt Collector', '📒', 'Every debt ever written down, collected at once.'],
        ['boss', 'The Fracture', '💔', 'Not a creature. A wound that learned to hit back.'],
        ['elite', 'Rust Automaton and Dockhand Wraith', '⚙️', 'The harbour’s own machinery, still working a shift that ended.'],
        ['boss', 'The Last Guard', '🚪', 'The final thing between the old world and the new, and it has not been relieved.']]],
    ['db_the_shattered_now', 'The Shattered Now', '🕯️', 'aftermath-roads', 780,
      'The Aftermath Roads at their loneliest: a scavenger king, a debt that walks and a foreman who never clocked off.',
      { hp: 2400, dmg: 106, xp: 36000 }, 'db_relics', 3, [
        ['elite', 'Watching Echo and Silent Mourner', '🕯️', 'They do not attack. They stand where the crew must pass, and it is worse.'],
        ['boss', 'Scavenger King', '🪙', 'He has taken everything that was left, and he has a use for the crew.'],
        ['elite', 'Road Wraith and Pack Beast Husk', '🛤️', 'The roads remember the last caravan. They want a reply.'],
        ['boss', 'Debt Wraith', '📜', 'It does not want gold. It wants a promise someone made.'],
        ['elite', 'Nursery Wraith and Uncaught Echo', '🧸', 'Joel stops in the doorway for a long moment. Then he goes in.'],
        ['boss', 'The Foreman', '🏗️', 'The shift never ended. It would like the crew to join it.']]],
    ['db_the_verdant_heart', 'The Verdant Reach’s Heart', '🌳', 'verdant-reach', 800,
      'A vale, a field and a heart: the Verdant Reach asks the crew what it came to protect, and then asks them to prove it.',
      { hp: 2500, dmg: 112, xp: 39000 }, 'db_seeds', 3, [
        ['elite', 'Vale Thorns and Hollow Retainers', '🌿', 'Green, and not at all gentle about it.'],
        ['boss', 'The Vale Warden', '🛡️', 'He has held the vale since before it needed holding.'],
        ['elite', 'Sunreach Reapers', '🌾', 'The harvest wants a harvest.'],
        ['boss', 'The Sunreach Elder', '☀️', 'Fields as far as a person can see, and every one of them on her side.'],
        ['elite', 'Rootbound Wardens', '🪵', 'They do not move fast. They do not need to.'],
        ['boss', 'The Verdant Heart', '💚', 'The centre of the Reach, and it has been waiting for company for a very long time.']]]
  ];

  // ---- the area bosses ----
  // [lair place id, name, icon, desc]
  const AREA_BOSSES = [
    ['db_whispering_woods', 'Goblin King', '👑', 'A king of the Whispering Woods. The trees whisper his name, and then thoughtfully stop.'],
    ['db_cursed_catacombs', 'Bone Tyrant', '💀', 'The catacombs belong to it. It has been waiting for someone to say otherwise.'],
    ['db_ember_peak', 'Ember Dragon', '🐲', 'The peak is warm, and then it is not a peak.'],
    ['db_dragon_s_maw', 'Elder Dragon', '🐉', 'The Maw is a mouth. The thing inside is older than the idea.'],
    ['db_abyssal_depths', 'Abyssal Leviathan', '🐋', 'The Depths are drawn down by something vast, and the water follows it.'],
    ['db_gatehouse_stronghold', 'The Last Guard', '🛡️', 'He holds a gate whose stair has fallen, and has never been relieved.'],
    ['db_starlight_spire', 'Starlord', '✨', 'The Spire’s light all comes from one place, and it has noticed the crew.'],
    ['db_the_shattered_veil', 'The Veilshaper', '🎭', 'It rewrites the Veil as it walks, and asks the crew to hold still.'],
    ['db_the_nexus', 'The Nexus Planarch', '🌀', 'Every road in the Ascent meets here, and so does everything that uses them.'],
    ['db_the_astral_maelstrom', 'The Astral Devourer', '🌌', 'The Maelstrom is not weather. It is an appetite.'],
    ['db_infernal_crucible', 'The Infernal Tyrant', '🔥', 'The Crucible has one master, and he has just been interrupted.'],
    ['db_the_apex', 'The Apex Arbiter', '⚖️', 'At the top of the Wars, a judge. The verdict is already in.'],
    ['db_ashfall_market', 'Scavenger King', '🪙', 'He runs the market, and everything on the stalls was someone else’s.'],
    ['db_the_breaking', 'The Fracture', '💔', 'Where the world broke, the break is still there, and it is not quiet.'],
    ['db_the_architect_s_chamber', 'The Draft That Kept Drawing', '📐', 'A plan that outlived its architect, and has not stopped revising.'],
    ['db_the_drowned_ledger', 'The Pale Lurker', '🐟', 'Something pale and flat-headed that tests the floodgate bars from outside, and has been waiting for them to lift.'],
    ['db_the_stonecutters_terrace', 'The Terrace Guardian', '🗿', 'A stone shape that rises from the rubble beside the bench, scattering old tools, and steps into the only clear way out.'],
    ['db_the_woodland_crossing', 'The River Guardian', '🌊', 'It rises beside the fallen support and sends the river across the stones, and it does not mean to be talked out of it.'],
    ['db_the_unbroken_vale', 'The Vale Warden', '🌿', 'He keeps the vale unbroken. He does not distinguish between visitors and damage.'],
    ['db_sunreach_fields', 'The Sunreach Elder', '☀️', 'The fields are hers, and she has opinions about everything that crosses them.'],
    ['db_the_rootbound_sanctuary', 'The Verdant Heart', '💚', 'The deepest place in the Reach, and it is awake.'],
    ['db_the_retainer_s_hollow', 'Robin C.', '💼', 'An office where no office belongs, and a man who talks about work, obligations and who is responsible when something goes wrong. (The second expedition, Chapter 163.)'],
    ['db_the_thinning', 'The Unmade', '🌫️', 'Where the ground loses its shape, something pale comes out of the distortion. It is not hostile so much as an absence that has begun spreading into the things around it. (The second expedition, Chapter 172.)'],
    ['db_the_held_line', 'What Alone Becomes', '🌑', 'A defender worn nearly through by holding the line for too long. Its exhausted magic lashes out at anyone who approaches the boundary. (The second expedition, Chapter 173.)'],
    ['db_the_farthest_kindling', 'The Line Neither Could Hold Alone', '🔥', 'A creature at the centre of a disturbance that no single group can contain along the whole of the boundary. (The second expedition, Chapter 176.)'],
    ['db_the_system_that_won_t_stop', 'The Order That Never Stood Down', '🚨', 'A core and its defenders, still carrying out an emergency order that nobody has renewed. It is a machine obeying an obsolete directive, not a creature that chose to attack. (The second expedition, Chapter 189.)'],
    ['db_what_it_was_becoming', 'An Unwritten Thing', '🌫️', 'It holds several possible forms at once and answers whatever it is shown. Meeting it with restraint, and not with force, lets it settle into a place of its own. (The second expedition, Chapter 196.)'],
    ['db_what_the_architect_was_actually_drawing', 'The Draft That Kept Drawing', '✏️', 'An unattended drafting process drawing toward a door that nobody has chosen to open. It does not understand the wishes of the people standing in front of it. (The second expedition, Chapter 198.)'],
    ['db_the_last_page_of_the_index', 'The Warning Nobody Heeded Yet', '🗝️', 'The last guard of the Architect’s final warning. It is not a plea to stop exploring, but the thing that keeps the warning safe until it is read. (The second expedition, Chapter 204.)'],
    ['db_proof_it_can_be_done_gently', 'The Last Roadwarden', '🛤️', 'The guardian of the method the Roadwardens completed. It was placed to keep careless visitors out, not to make the road impossible to use. (The second expedition, Chapter 209.)'],
    ['db_the_mooring_point', 'The Thing at the Mooring', '🦀', 'A creature that has taken a mooring point on the waterfront and is keeping the workers from it. It can be driven off, and nobody has said what it is. (The second expedition, Chapter 328.)'],
    ['db_the_open_water', 'The Thing in the Water', '🌊', 'A large creature of the deep that has a damaged ship in its reach. Nobody knows what it is, and it can be driven off but not understood. (The second expedition, Chapter 303.)'],
    ['db_the_treeline_detail', 'Jeff, the SK* Son-in-Law', '🪵', 'He remembers the employee who made the long shifts bearable, right up until that employee began to ask questions. (The second expedition, Chapter 164.)']
  ];

  // Places that are meant to have NO area boss yet. The Daybreak tab shows a locked slot for each, so it is clear it is deliberate. They stay locked until
  // Daybreak's own San and Joel arrive in the story (not planned yet): when that chapter is decided, add the bosses (AREA_BOSSES, or daybreakAddBoss) and
  // a boss registered at the same lair replaces the slot automatically. [place id, icon]
  const LOCKED_SLOTS = [];   // the Retainer's Hollow and the Treeline Detail were the two slots; their bosses (Robin C., Jeff) came with the second expedition
  window.DAYBREAK_LOCKED_SLOTS = LOCKED_SLOTS;

  // ---- the Dragon Hunt ----
  // Named dragons that are hunted, not found in a place (as in the original Daybreak): each opens when its chapter is read and is entered from anywhere in
  // Daybreak, like a raid. [id, name, icon, desc, chapter that opens it, level in the journal's scale, the quest part it gives]
  const HUNTS = [
    ['db_hunt_skarrowyn', 'Skarrowyn, the Split Horizon', '🐲', 'Its divided scales hold two incompatible skies, and every turn of its head makes the difference harder to follow. Varel needs one splinter of its scale. (The second expedition, Chapter 167.)', 166, 85, 'Horizon Splinter'],
    ['db_hunt_nyxathorne', 'Nyxathorne, the Unmended Wound', '🐉', 'The ground feels unfinished around it, as though a tear had been left open so long that the land learned to grow around the absence. Varel needs one thread of its magic. (The second expedition, Chapter 168.)', 166, 90, 'Unmended Thread']
  ];
  const huntChapterRead = function(n){ try { return !!(window.daybreakChapterRead && window.daybreakChapterRead(n)); } catch (e) { return false; } };

  // ---- register ----
  const DLV = { db_trial_of_fangs: 9, db_elemental_gauntlet: 22, db_dragons_reckoning: 29, db_fractured_passage: 36, db_the_shattered_now: 44, db_the_verdant_heart: 95 };
  const SPECS = {};   // raid id -> {region, reward good, qty (first clear), kind}
  RAID_DEFS.forEach(function(d){
    if (RAIDS.some(function(r){ return r.id === d[0]; })) return;
    const types = d[9].map(function(s){ return s[0]; }), n = types.length, st = ramp(n, d[6], types);
    const region = d[3];
    SPECS[d[0]] = { region: region, good: d[7], kind: 'raid' };
    RAIDS.push({
      id: d[0], name: d[1], icon: d[2], unlockLevel: d[4], dlv: DLV[d[0]], daybreak: true, region: region,
      requires: function(){ return isOpen() && here() && visitedIn(region) >= 3 && raidCharted(this); },
      requiresText: 'Be in Daybreak and visit three places in this region',
      desc: d[5], checkpointAfter: d[8],
      stages: d[9].map(function(s, i){ return { id: i + 1, type: s[0], key: d[0] + '_' + (i + 1), name: s[1], art: s[2], desc: s[3], hp: st[i].hp, dmg: st[i].dmg, xp: st[i].xp, gold: st[i].gold }; })
    });
  });
  AREA_BOSSES.forEach(function(b, i){
    const L = LOC[b[0]]; if (!L) return;
    const id = 'db_boss_' + b[0].replace(/^db_/, '');
    if (RAIDS.some(function(r){ return r.id === id; })) return;
    SPECS[id] = { region: L.region, good: L.goods[0], kind: 'boss', loc: L.id };
    RAIDS.push({
      id: id, name: b[1], icon: b[2], unlockLevel: 700 + Math.round(L.lv * 1.1), dlv: L.lv, daybreak: true, areaBoss: true, region: L.region, lair: L.id,
      requires: function(){ return isOpen() && game.location === L.id && !!(window.daybreakBossOpen ? window.daybreakBossOpen(L.id) : true); },
      requiresText: 'Be at ' + L.n,
      desc: b[3] + ' (Area boss of ' + L.n + '.)',
      stages: [{ id: 1, type: 'boss', key: id, name: b[1], art: b[2], desc: b[3], hp: bossHp(L.lv), dmg: bossDmg(L.lv), xp: bossXp(L.lv), gold: Math.round(bossXp(L.lv) * 0.55) }]
    });
  });
  HUNTS.forEach(function(h){
    if (RAIDS.some(function(r){ return r.id === h[0]; })) return;
    SPECS[h[0]] = { region: 'dragon-hunt', good: 'db_scale', kind: 'boss', first: 4, repeat: 1 };
    const lv = h[5];
    RAIDS.push({
      id: h[0], name: h[1], icon: h[2], dlv: lv, daybreak: true, hunt: true, dragon: true, region: 'dragon-hunt', part: h[6], openFn: function(){ return huntChapterRead(h[4]); },
      requires: function(){ return isOpen() && here() && huntChapterRead(h[4]); },
      requiresText: 'Be in Daybreak, once the journal has reached the hunt',
      desc: h[3],
      stages: [{ id: 1, type: 'boss', key: h[0], name: h[1], art: h[2], desc: h[3], hp: Math.round(bossHp(lv) * 1.15), dmg: Math.round(bossDmg(lv) * 1.1), xp: Math.round(bossXp(lv) * 1.1), gold: Math.round(bossXp(lv) * 0.6) }]
    });
  });
  // Levels follow the group: a raid or boss is scaled to your level plus an offset that climbs through the story (see daybreak-story.js), never below
  // the crossing's gate (455), and never above your own level for the purpose of the scale (so it is always open to you at the gate).
  function liveLevel(dlv){ const gate = Number(window.daybreakGateLevel) || 455; let l = gate; try { const L = level(); l = Math.max(gate, Math.min(L, L + (window.daybreakLevelOffset ? window.daybreakLevelOffset(dlv) : 0))); } catch (e) {} return l; }
  RAIDS.forEach(function(r){
    if (!r.daybreak || r.__lvl) return;
    const dlv = r.dlv; r.__lvl = true;
    Object.defineProperty(r, 'unlockLevel', { get: function(){ return liveLevel(dlv); }, enumerable: true, configurable: true });
  });
  // Extra bosses (scripts/daybreak-explore.js): optional bosses and Hardened rematches. def: {id, name, icon, desc, lair, tier:'optional'|'rematch', open:function, hpMult, dmgMult, xpMult, good, first, repeat}
  window.daybreakAddBoss = function(def){
    const L = LOC[def.lair]; if (!L || RAIDS.some(function(r){ return r.id === def.id; })) return null;
    const hp = Math.round(bossHp(L.lv) * (def.hpMult || 1)), dmg = Math.round(bossDmg(L.lv) * (def.dmgMult || 1)), xp = Math.round(bossXp(L.lv) * (def.xpMult || 1));
    SPECS[def.id] = { region: L.region, good: def.good || L.goods[0], kind: 'boss', loc: L.id, first: def.first, repeat: def.repeat };
    const r = {
      id: def.id, name: def.name, icon: def.icon, dlv: L.lv, daybreak: true, areaBoss: true, tier: def.tier, region: L.region, lair: L.id, openFn: def.open,
      requires: function(){ return isOpen() && game.location === L.id && !!(def.open ? def.open() : true); },
      requiresText: def.needText || ('Be at ' + L.n),
      desc: def.desc + ' (' + (def.tier === 'rematch' ? 'Hardened rematch' : 'Optional boss') + ' at ' + L.n + '.)',
      stages: [{ id: 1, type: 'boss', key: def.id, name: def.name, art: def.icon, desc: def.desc, hp: hp, dmg: dmg, xp: xp, gold: Math.round(xp * 0.55) }]
    };
    Object.defineProperty(r, 'unlockLevel', { get: function(){ return liveLevel(L.lv); }, enumerable: true, configurable: true });
    RAIDS.push(r); return r;
  };
  // Raids open when the journal charts them (none yet); a save made before the journal, or a test, can open them all.
  const RAID_CH = {};
  function raidCharted(r){
    try { const st = window.daybreakStoryState ? window.daybreakStoryState() : null; if (st && st.legacy === 'all') return true; } catch (e) {}
    return !!(RAID_CH[r.id] && window.daybreakChapterRead && window.daybreakChapterRead(RAID_CH[r.id]));
  }
  const isDbRaid = function(r){ return !!(r && r.daybreak); };
  window.daybreakRaids = function(){ return RAIDS.filter(function(r){ return isDbRaid(r) && !r.areaBoss && !r.hunt; }); };
  window.daybreakHunts = function(){ return RAIDS.filter(function(r){ return isDbRaid(r) && r.hunt; }); };
  // The two parts Varel's Vision Machine needs: derived from the clears, so they are given once and never again
  window.daybreakHorizonSplinter = function(){ return !!(game.raidsCleared && game.raidsCleared.db_hunt_skarrowyn); };
  window.daybreakUnmendedThread = function(){ return !!(game.raidsCleared && game.raidsCleared.db_hunt_nyxathorne); };
  window.daybreakAreaBosses = function(){ return RAIDS.filter(function(r){ return isDbRaid(r) && r.areaBoss && !r.tier; }); };
  window.daybreakExtraBosses = function(){ return RAIDS.filter(function(r){ return isDbRaid(r) && r.areaBoss && !!r.tier; }); };

  // ---- entering: the party stands in, and the fight returns to the Daybreak tab ----
  const oldEnter = window.enterRaid;
  window.enterRaid = function(id){
    const r = window.getRaidById ? window.getRaidById(id) : null;
    if (isDbRaid(r)) {
      try { if (typeof window.syncDaybreakTrip === 'function') window.syncDaybreakTrip(); if (typeof window.getFieldedIds === 'function') window.getFieldedIds(); } catch (e) {}
      window.__dbReturn = true;
    }
    return oldEnter.apply(this, arguments);
  };
  const oldExit = window.exitRaidBattleToArchive;
  window.exitRaidBattleToArchive = function(){
    const back = !!window.__dbReturn, chapter = window.__dbStoryChapter;
    window.__dbReturn = false; window.__dbStoryChapter = null;
    if (chapter) { try { const st = window.daybreakStoryState && window.daybreakStoryState(); if (st) st.fightOpen = null; } catch (e) {} }   // leaving a story fight unwon closes its lair again
    const r = oldExit ? oldExit.apply(this, arguments) : undefined;
    if (back) { try { goScreen(chapter ? 'port' : 'daybreak'); if (chapter && window.daybreakResumeChapter) setTimeout(function(){ window.daybreakResumeChapter(chapter); }, 400); } catch (e) {} }
    return r;
  };
  if (typeof exitRaidBattleToArchive !== 'undefined') { try { exitRaidBattleToArchive = window.exitRaidBattleToArchive; } catch (e) {} }
  // A lost raid ends the Daybreak run too.
  const oldDefeat = window.handleDefeat;
  window.handleDefeat = function(){ window.__dbReturn = false; window.__dbStoryChapter = null; try { const st = window.daybreakStoryState && window.daybreakStoryState(); if (st) st.fightOpen = null; } catch (e) {} return oldDefeat.apply(this, arguments); };

  // ---- rewards: Daybreak goods on a clear ----
  function giveGoods(id, qty){
    try {
      if (!GOODS[id] || !qty) return 0;
      const space = Math.floor(((Number(game.cargoCapacity) || 0) - (Number(game.cargoUsed) || 0)) / (GOODS[id].weight || 1));
      const q = Math.max(0, Math.min(qty, space));
      if (!q) return 0;
      game.cargo = game.cargo || {};
      game.cargo[id] = (game.cargo[id] || 0) + q; game.cargoUsed = (Number(game.cargoUsed) || 0) + (GOODS[id].weight || 1) * q;
      return q;
    } catch (e) { return 0; }
  }
  const oldVictory = window.handleVictory;
  window.handleVictory = function(){
    const run = game.raid, e = game.combatEnemy;
    const raid = (run && run.active && e && e.kind === 'raid' && window.getRaidById) ? window.getRaidById(run.raidId) : null;
    const final = !!(isDbRaid(raid) && run.stageIndex === raid.stages.length - 1);
    const first = !!(final && !(game.raidsCleared && game.raidsCleared[raid.id]));
    const r = oldVictory.apply(this, arguments);
    if (final) { try { if (window.daybreakStoryFightWon) window.daybreakStoryFightWon(raid.id); } catch (e) {} }
    if (final) {
      try {
        const spec = SPECS[raid.id] || {};
        const qty = giveGoods(spec.good, first ? (spec.first || (spec.kind === 'boss' ? 4 : 8)) : (spec.repeat || (spec.kind === 'boss' ? 1 : 3)));
        game.daybreakClears = game.daybreakClears || {}; game.daybreakClears[raid.id] = (game.daybreakClears[raid.id] || 0) + 1;
        if (typeof window.notify === 'function') window.notify({ icon: raid.icon, title: (first ? 'Cleared: ' : 'Cleared again: ') + raid.name,
          text: (first ? 'A first clear for the Daybreak crossing.' : 'Training complete.') + (qty ? ' ' + qty + ' × ' + GOODS[spec.good].name + ' come home with the crew.' : ' (The hold was full, so no goods came home.)'), kind: 'info', duration: 6000 });
        if (typeof saveGameQuiet === 'function') saveGameQuiet();
      } catch (er) {}
    }
    return r;
  };

  // ---- keep them off the Archive's raid list and the "coming up" list ----
  const names = {}; RAIDS.forEach(function(r){ if (isDbRaid(r)) names[r.name] = true; });
  const oldArchive = window.renderArchiveScreen;
  window.renderArchiveScreen = function(){
    const r = oldArchive ? oldArchive.apply(this, arguments) : undefined;
    try { document.querySelectorAll('#raidModePanelWrap article.quest-item').forEach(function(a){ const s = a.querySelector('strong'); if (s && names[s.textContent]) a.remove(); }); } catch (e) {}
    return r;
  };
  const oldComing = window.getComingUp;
  if (typeof oldComing === 'function') window.getComingUp = function(){
    let rows = oldComing.apply(this, arguments);
    try { if (!isOpen()) rows = rows.filter(function(x){ return !(x && /^Raid: /.test(x.text) && names[String(x.text).slice(6)]); }); } catch (e) {}
    return rows;
  };

  // ---- the Daybreak tab: party, raids and the area boss of the place picked ----
  function esc(s){ return String(s == null ? '' : s).replace(/[&<>"]/g, function(c){ return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function status(r){
    const L = level();
    if (L < r.unlockLevel) return { ok: false, text: '🔒 Level ' + r.unlockLevel };
    if (r.hunt) { if (!r.openFn()) return { ok: false, text: '🔒 The journal has not reached it' }; if (!here()) return { ok: false, text: '📍 Be in Daybreak' }; return { ok: true, text: '' }; }
    if (r.areaBoss && (r.openFn ? !r.openFn() : (window.daybreakBossOpen && !window.daybreakBossOpen(r.lair)))) return { ok: false, text: r.tier === 'rematch' ? '🔒 Defeat it first' : '🔒 The journal has not reached it' };
    if (!r.areaBoss && !raidCharted(r)) return { ok: false, text: '🔒 Not yet charted' };
    if (r.areaBoss) { const v = (game.daybreakVisited || {})[r.lair]; if (!v) return { ok: false, text: '🔒 Visit ' + LOC[r.lair].n }; if (game.location !== r.lair) return { ok: false, text: '📍 Sail to ' + LOC[r.lair].n }; return { ok: true, text: '' }; }
    if (!here()) return { ok: false, text: '📍 Be in Daybreak' };
    if (visitedIn(r.region) < 3) return { ok: false, text: '🔒 Visit ' + (3 - visitedIn(r.region)) + ' more place' + (3 - visitedIn(r.region) === 1 ? '' : 's') + ' in this region' };
    return { ok: true, text: '' };
  }
  function threat(r){
    try {
      const t = window.raidThreat ? window.raidThreat(r) : null; if (!t) return '';
      const lb = { manageable: '🟢 Manageable', risky: '🟡 Risky', deadly: '🔴 Deadly' }[t.tag];
      return '<div style="font-size:.74rem;margin-top:3px;"><strong>' + lb + '</strong> for your party<span style="opacity:.7;"> · hardest: ' + esc(t.stageName) + '</span></div>';
    } catch (e) { return ''; }
  }
  function card(r){
    const s = status(r), cleared = !!(game.raidsCleared && game.raidsCleared[r.id]);
    return '<article class="quest-item" style="' + (s.ok ? '' : 'opacity:.62;') + '"><div style="display:flex;gap:10px;align-items:center;"><div style="font-size:1.4rem;">' + r.icon + '</div>' +
      '<div style="flex:1;min-width:0;"><strong>' + esc(r.name) + '</strong>' + (cleared ? ' <span class="story-chip">✓ Cleared</span>' : '') + '<br>' +
      '<span style="font-size:.72rem;opacity:.65;">' + (r.hunt ? 'Dragon hunt · gives the ' + esc(r.part) : r.areaBoss ? 'Area boss · ' + esc(LOC[r.lair].n) : r.stages.length + ' stages' + (window.raidCheckpoints && window.raidCheckpoints(r).length ? ' · checkpoint after stage ' + window.raidCheckpoints(r).join(' and ') : '')) + ' · Lv. ' + window.daybreakLevelOf(r.dlv) + '</span>' +
      (s.ok ? threat(r) : '') + '</div>' +
      (s.ok ? '<button class="btn btn-small" onclick="enterRaid(\'' + r.id + '\')">' + (cleared ? '🔁 Again' : '⚔️ Enter') + '</button>' : '<div style="font-size:.72rem;opacity:.75;text-align:right;max-width:34%;">' + esc(s.text) + '</div>') + '</div>' +
      '<details style="margin-top:4px;"><summary style="font-size:.72rem;opacity:.7;cursor:pointer;">About</summary><div style="font-size:.78rem;opacity:.85;margin-top:4px;line-height:1.4;">' + esc(r.desc) + '</div></details></article>';
  }
  window.daybreakCardHtml = function(r){ return card(r); };
  // the area bosses of the region in level order, with a locked slot for each place that has no boss yet
  function lockedCard(id){
    const L = LOC[id], ic = (LOCKED_SLOTS.find(function(s){ return s[0] === id; }) || [])[1] || '🔒';
    return '<article class="quest-item ct-locked-slot" style="opacity:.62;"><div style="display:flex;gap:10px;align-items:center;"><div style="font-size:1.4rem;">' + ic + '</div>' +
      '<div style="flex:1;min-width:0;"><strong>🔒 No area boss yet</strong><br><span style="font-size:.72rem;opacity:.65;">Area boss · ' + esc(L.n) + ' · Lv. ' + L.lv + '</span></div>' +
      '<div style="font-size:.72rem;opacity:.75;text-align:right;max-width:34%;">🔒 Not yet</div></div>' +
      '<details style="margin-top:4px;"><summary style="font-size:.72rem;opacity:.7;cursor:pointer;">About</summary><div style="font-size:.78rem;opacity:.85;margin-top:4px;line-height:1.4;">Nothing waits in ' + esc(L.n) + ' yet. That changes when Daybreak’s own San and Joel arrive.</div></details></article>';
  }
  function areaList(rb, R){
    const have = {}; window.daybreakAreaBosses().forEach(function(b){ have[b.lair] = true; });
    const items = rb.map(function(b){ return { lv: (LOC[b.lair] || {}).lv || 0, html: card(b) }; });
    LOCKED_SLOTS.forEach(function(s){ const L = LOC[s[0]]; if (L && !have[s[0]] && (!R || L.region === R.id)) items.push({ lv: L.lv, html: lockedCard(s[0]) }); });
    items.sort(function(a, b){ return a.lv - b.lv; });
    return items.map(function(x){ return x.html; }).join('');
  }
  function panels(){
    const regs = window.daybreakRegions ? window.daybreakRegions() : [];
    const rid = window.daybreakRegionId ? window.daybreakRegionId() : null;
    const R = regs.find(function(x){ return x.id === rid; }) || regs[0];
    const raids = window.daybreakRaids(), bosses = window.daybreakAreaBosses();
    const clearedR = raids.filter(function(r){ return game.raidsCleared && game.raidsCleared[r.id]; }).length;
    const clearedB = bosses.filter(function(r){ return game.raidsCleared && game.raidsCleared[r.id]; }).length;
    const trip = !!game.daybreakTrip, names = window.daybreakPartyNames ? window.daybreakPartyNames() : [];
    let h = '<div class="panel" style="margin-top:10px;"><div class="panel-title">🧳 Travelling party</div>' +
      '<div style="font-size:.84rem;line-height:1.5;">' + esc(names.join(', ')) + '</div>' +
      '<div style="font-size:.76rem;opacity:.75;margin:4px 0 8px;">Your ship carries ' + (window.getShipFieldCap ? window.getShipFieldCap() : 4) + ' in the fielded party. San, Joel, Aisyah and Soel always go' + (window.helmsmanActive && window.helmsmanActive() ? ', and so does your helmsman' : '') + '. ' + (trip ? 'This party fights every battle in Daybreak.' : 'You choose the party when you set sail for Daybreak.') + '</div>' +
      '<button class="btn btn-small btn-magic" onclick="ctDaybreakParty()">' + (trip ? '🔁 Change party' : '🧳 Choose party') + '</button></div>';
    h += '<div class="panel" style="margin-top:10px;"><div class="panel-title">⚔️ Raids <span style="font-size:.74rem;opacity:.7;font-weight:400;">· ' + clearedR + ' of ' + raids.length + ' cleared</span></div>' +
      '<div style="font-size:.76rem;opacity:.75;margin-bottom:6px;">Gauntlets of elite packs and bosses, one region at a time. Enter from any place in Daybreak once you have visited three places in the region.</div>' +
      raids.filter(function(r){ return !R || r.region === R.id; }).map(card).join('') +
      '</div>';
    const rb = bosses.filter(function(r){ return !R || r.region === R.id; });
    h += '<div class="panel" style="margin-top:10px;"><div class="panel-title">👑 Area bosses <span style="font-size:.74rem;opacity:.7;font-weight:400;">· ' + clearedB + ' of ' + bosses.length + ' defeated</span></div>' +
      '<div style="font-size:.76rem;opacity:.75;margin-bottom:6px;">One boss in each of these places of ' + esc(R ? R.name : 'Daybreak') + '. Sail to its lair, then challenge it from here. A repeat fight pays a quarter.</div>' + areaList(rb, R) + '</div>';
    const hunts = window.daybreakHunts(), huntsOpen = hunts.some(function(r){ return r.openFn(); });
    if (huntsOpen) {
      const clearedH = hunts.filter(function(r){ return game.raidsCleared && game.raidsCleared[r.id]; }).length;
      h += '<div class="panel" style="margin-top:10px;"><div class="panel-title">🐉 Dragon Hunt <span style="font-size:.74rem;opacity:.7;font-weight:400;">· ' + clearedH + ' of ' + hunts.length + ' hunted</span></div>' +
        '<div style="font-size:.76rem;opacity:.75;margin-bottom:6px;">Named dragons, hunted rather than found. Take the hunt from any place in Daybreak. A repeat hunt pays a quarter, and the part it gives is given once.</div>' + hunts.map(card).join('') + '</div>';
    }
    return h;
  }
  const oldRender = window.renderDaybreak;
  window.renderDaybreak = function(){
    const r = oldRender ? oldRender.apply(this, arguments) : undefined;
    try { const el = document.getElementById('daybreakContent'); if (el && isOpen()) el.insertAdjacentHTML('beforeend', panels()); } catch (e) { console.error('daybreak panels', e); }
    return r;
  };
})();
