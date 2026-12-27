(function(){
  // -------------------------------------------------------------------
  // DAYBREAK EXPLORE. What there is to do at a Daybreak place, besides the story, in the voice of Daybreak: Crimson Tide (a crew with a ledger and a ship,
  // not a party of adventurers): the Explore tab of every Daybreak port now has
  //   * REGULAR MONSTERS: four per region (goblins that charge a toll, bone gleaners, lamp wisps, road looters...). Repeatable harbour-style fights
  //     (HARBOR_ENEMIES, so they count for the bounty board and the Bestiary), a few of the region's goods drop now and then;
  //   * THE NOTICE BOARD: two notices a day at each place, a hunt (beat N of a local monster) and a haul (bring N Daybreak goods from the hold);
  //   * AETHON AT THE ROADSIDE: one small event a day, the same skill-check deck as the quay events (Wits, Might, Grace, Grit, Charm) with the party's
  //     skills counting, but all in Aethon;
  //   * OPTIONAL BOSSES and HARDENED REMATCHES, in the Daybreak tab: optional bosses open as the journal reaches their place; every story boss
  //     (the Bone Tyrant, the Leviathan...) can be fought again, Hardened, once beaten. Both are Raid Mode entries (scripts/daybreak-battles.js).
  // Nothing here needs the journal beyond the places being open. State: game.daybreakNotices = {day, byPlace}, game.daybreakEvents = {done:{key:{...}}}.
  // Tune: MONSTERS (stats are before harbour scaling, which tops out around level 19), HUNT_*/HAUL_*, EVENTS, OPTIONAL, REMATCH.
  // -------------------------------------------------------------------
  const isDb = function(id){ return typeof window.isDaybreakPort === 'function' && window.isDaybreakPort(id); };
  const LOCS = window.daybreakLocs ? window.daybreakLocs() : [];
  const LOC = {}; LOCS.forEach(function(l){ LOC[l.id] = l; });
  const GOODS_DEF = window.DAYBREAK_GOODS || {};
  const open = function(){ try { return !!window.daybreakOpen(); } catch (e) { return false; } };
  const lvl = function(){ try { return Math.max(1, level()); } catch (e) { return 1; } };
  const esc = function(s){ return String(s == null ? '' : s).replace(/[&<>"]/g, function(c){ return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  function hash(n){ let x = Math.imul((n | 0) ^ 0x9e3779b9, 0x85ebca6b); x ^= x >>> 13; x = Math.imul(x, 0xc2b2ae35); x ^= x >>> 16; return (x >>> 0) / 4294967296; }
  function strHash(s){ let h = 7; for (let i = 0; i < s.length; i++) h = (h * 33 + s.charCodeAt(i)) | 0; return h; }
  const chapterRead = function(n){ try { return !!(window.daybreakChapterRead && window.daybreakChapterRead(n)); } catch (e) { return false; } };

  // ---- regular monsters ----  [key, name, icon, hp, dmg, xp, gold, desc, good]
  const MONSTERS = {
    'starting-lands': [
      ['db_m_toll_goblins', 'Toll Goblins', '👺', 250, 22, 260, 100, 'They have a stick, a ledger and a very firm view of the going rate.', 'db_herbs'],
      ['db_m_bone_gleaners', 'Bone Gleaners', '🦴', 270, 23, 270, 105, 'They tidy the catacombs, and have opinions about anyone who undoes it.', 'db_relics'],
      ['db_m_ember_hatchlings', 'Ember Hatchlings', '🐲', 290, 25, 290, 115, 'Small, hot, and certain the ship is a nest.', 'db_embers'],
      ['db_m_crystal_creepers', 'Crystal Creepers', '💎', 280, 24, 280, 110, 'The caverns grow them. The caverns do not take returns.', 'db_crystal']
    ],
    'arcane-ascent': [
      ['db_m_lamp_wisps', 'Lamp Wisps', '🕯️', 320, 27, 320, 125, 'They follow lanterns, and are very put out when you carry one.', 'db_essence'],
      ['db_m_veil_moths', 'Veil Moths', '🦋', 330, 28, 330, 130, 'They eat the edges off things. Usually only the edges.', 'db_void'],
      ['db_m_stair_wardens', 'Stair Wardens', '🗿', 350, 30, 345, 135, 'Still on duty at a stair nobody has climbed in a century.', 'db_crystal'],
      ['db_m_aether_bloomlings', 'Aether Bloomlings', '🌸', 340, 29, 335, 132, 'Pretty, rooted, and fond of mana in a way that is not mutual.', 'db_essence']
    ],
    'elemental-wars': [
      ['db_m_slag_crawlers', 'Slag Crawlers', '🔥', 370, 31, 360, 145, 'They follow the heat, which is to say the foundry, which is to say you.', 'db_embers'],
      ['db_m_brine_reavers', 'Brine Reavers', '🌊', 380, 32, 370, 150, 'Raiders of a sea that has gone, still raiding.', 'db_pearls'],
      ['db_m_storm_kites', 'Storm Kites', '⚡', 400, 33, 380, 155, 'They ride the same wind as the Starlord’s road and argue with it.', 'db_storm'],
      ['db_m_crown_shards', 'Crown Shards', '👑', 410, 34, 390, 160, 'What is left of a crown when nobody is left to wear it.', 'db_scale']
    ],
    'aftermath-roads': [
      ['db_m_road_looters', 'Road Looters', '🪙', 420, 35, 400, 165, 'They take what the road leaves. The road leaves very little.', 'db_ledgers'],
      ['db_m_ledger_wraiths', 'Ledger Wraiths', '📒', 440, 36, 415, 170, 'Small debts, left unpaid, with a long memory.', 'db_ledgers'],
      ['db_m_rust_haulers', 'Rust Haulers', '⚙️', 450, 37, 425, 175, 'Dock machinery still working a shift that ended.', 'db_ore'],
      ['db_m_shift_echoes', 'Shift Echoes', '🔔', 460, 38, 435, 180, 'The bell rang once. They are still waiting for the second.', 'db_relics']
    ],
    'the-thinning': [
      ['db_m_fading_echoes', 'Fading Echoes', '🔊', 540, 46, 520, 215, 'Sounds that reach you late, from a place that is no longer there.', 'db_void'],
      ['db_m_colourless_wisps', 'Colourless Wisps', '🌫️', 550, 47, 530, 220, 'They take the colour from what they touch, and do not seem to notice.', 'db_essence'],
      ['db_m_misplaced_stones', 'Misplaced Stones', '🪨', 570, 48, 540, 225, 'They are not where the map put them. They are certain it is the map that is wrong.', 'db_relics'],
      ['db_m_thinning_remnants', 'Thinning Remnants', '👤', 580, 49, 550, 230, 'What is left of a path once nothing is keeping it warm.', 'db_void']
    ],
    'the-portal-world': [
      ['db_m_patrol_sentries', 'Patrol Sentries', '🤖', 600, 50, 570, 235, 'They enforce rules that nobody is left to change.', 'db_ore'],
      ['db_m_looping_announcers', 'Looping Announcers', '📢', 620, 51, 580, 240, 'The same instruction, over and over, to a street with nobody in it.', 'db_storm'],
      ['db_m_idle_terminals', 'Idle Terminals', '🏧', 640, 52, 590, 245, 'Empty shops that go on processing sales for people who are not there.', 'db_ledgers'],
      ['db_m_relay_drones', 'Relay Drones', '📡', 660, 53, 600, 250, 'They carry an emergency signal from one failing system to the next.', 'db_storm']
    ],
    'the-wider-aethon': [
      ['db_m_loose_draft_lines', 'Loose Draft-Lines', '✏️', 680, 54, 610, 255, 'Lines of light that go on drawing with nobody holding the pen.', 'db_essence'],
      ['db_m_unfinished_sentries', 'Unfinished Sentries', '🗿', 700, 55, 620, 260, 'Wardens drawn but never quite completed, still standing guard.', 'db_relics'],
      ['db_m_stray_copyists', 'Stray Copyists', '📜', 720, 56, 630, 265, 'Copies of a page, without the cautions that came with it.', 'db_ledgers'],
      ['db_m_threshold_remnants', 'Threshold Remnants', '🚪', 740, 57, 640, 270, 'What is left of an opening that was forced and never closed.', 'db_void']
    ],
    'the-mirror-sea': [
      ['db_m_echo_stevedores', 'Echo Stevedores', '⚓', 820, 62, 690, 295, 'Dockworkers of an earlier world, still loading a ship that is not there.', 'db_ore'],
      ['db_m_salt_glass_crabs', 'Salt-Glass Crabs', '🦀', 840, 63, 700, 300, 'They are made of the sea’s reflection, and they pinch.', 'db_pearls'],
      ['db_m_tide_wisps', 'Tide Wisps', '🌊', 860, 64, 710, 305, 'They follow a current that only they can feel.', 'db_essence'],
      ['db_m_ledger_gulls', 'Ledger Gulls', '🕊️', 880, 65, 720, 310, 'They count the ships, and are not satisfied with the number.', 'db_ledgers']
    ],
    'the-further-worlds': [
      ['db_m_undecided_shapes', 'Undecided Shapes', '🌫️', 760, 58, 650, 275, 'They are still working out what to be, and are not hurried by visitors.', 'db_essence'],
      ['db_m_roadway_wards', 'Roadway Wards', '🛤️', 780, 59, 660, 280, 'Guards of a road that was built to be used more than once.', 'db_ore'],
      ['db_m_archive_dust', 'Archive Dust', '📚', 800, 60, 670, 285, 'The dust of a library, restless where it is disturbed.', 'db_relics'],
      ['db_m_garden_wanderers', 'Garden Wanderers', '🌿', 820, 61, 680, 290, 'The garden that remembers every path also remembers who walked them.', 'db_herbs']
    ],
    'verdant-reach': [
      ['db_m_thorn_vagrants', 'Thorn Vagrants', '🌿', 470, 39, 450, 190, 'Green, thin, and not at all gentle about it.', 'db_seeds'],
      ['db_m_hollow_retainers', 'Hollow Retainers', '🛡️', 490, 40, 465, 195, 'They served a house that is gone, and serve it still.', 'db_relics'],
      ['db_m_sunreach_reapers', 'Sunreach Reapers', '🌾', 500, 41, 475, 200, 'The harvest wants a harvest.', 'db_seeds'],
      ['db_m_rootbound_wardens', 'Rootbound Wardens', '🪵', 520, 43, 490, 205, 'They do not move fast. They do not need to.', 'db_herbs']
    ]
  };
  const MON = {};
  Object.keys(MONSTERS).forEach(function(r){
    MONSTERS[r].forEach(function(m){
      MON[m[0]] = { region: r, good: m[8] };
      if (typeof HARBOR_ENEMIES !== 'undefined' && !HARBOR_ENEMIES[m[0]]) HARBOR_ENEMIES[m[0]] = { name: m[1], icon: m[2], hp: m[3], dmg: m[4], xp: m[5], gold: m[6], desc: m[7] };
    });
  });
  // Every Daybreak port gets three of its region's four monsters (a different three from place to place).
  function assignHarbours(){
    if (typeof PORTS === 'undefined') return;
    PORTS.forEach(function(p){
      if (!isDb(p.id) || p.__dbHarbour) return;
      const L = LOC[p.id], list = MONSTERS[L.region]; if (!list) return;
      const skip = Math.floor(hash(strHash(p.id)) * list.length);
      p.harbor = list.filter(function(m, i){ return i !== skip; }).map(function(m){ return m[0]; });
      p.__dbHarbour = true;
    });
  }
  assignHarbours();
  window.daybreakAssignHarbours = assignHarbours;

  // The bounty board's kill bounties draw on every harbour enemy: keep Aethon's off it until the crew have crossed.
  const oldPool = window.bountyPool;
  if (typeof oldPool === 'function') {
    window.bountyPool = function(){
      let pool = oldPool.apply(this, arguments);
      try {
        const st = window.daybreakStoryState ? window.daybreakStoryState() : null, seen = game.daybreakVisited || {};
        pool = pool.filter(function(b){
          const m = MON[b.target]; if (!m) return true;
          if (!(st && st.crossed)) return false;
          return LOCS.some(function(l){ return l.region === m.region && seen[l.id]; });   // only the regions the crew have set foot in
        });
      } catch (e) {}
      return pool;
    };
    try { bountyPool = window.bountyPool; } catch (e) {}
  }

  // ---- notices and drops, on a win ----
  function board(){
    const day = game.day || 1;
    if (!game.daybreakNotices || game.daybreakNotices.day !== day) game.daybreakNotices = { day: day, byPlace: {} };
    return game.daybreakNotices;
  }
  function baseGold(){ return 100 + 4 * lvl(); }
  function baseXp(){ return 60 + 3 * lvl(); }
  function make(place){
    const L = LOC[place]; if (!L) return [];
    const b = board(); if (b.byPlace[place]) return b.byPlace[place];
    const seed = strHash(place) + (game.day || 1) * 7919;
    const mons = MONSTERS[L.region], m = mons[Math.floor(hash(seed) * mons.length) % mons.length];
    const need = 3 + Math.floor(hash(seed + 1) * 3);
    const hunt = { id: 'hunt', type: 'hunt', target: m[0], name: m[1], icon: m[2], need: need, c: 0, done: false, gold: Math.round(baseGold() * 0.5 * need), xp: Math.round(baseXp() * 0.35 * need) };
    const others = Object.keys(GOODS_DEF).filter(function(g){ return L.goods.indexOf(g) === -1; });
    const g = others[Math.floor(hash(seed + 2) * others.length) % others.length], haulNeed = 4 + Math.floor(hash(seed + 3) * 4);
    const price = GOODS_DEF[g] ? GOODS_DEF[g].basePrice : 50;
    const haul = { id: 'haul', type: 'haul', good: g, need: haulNeed, done: false, gold: Math.round(haulNeed * price * 1.6), xp: Math.round(baseXp() * 0.25 * haulNeed / 2) };
    b.byPlace[place] = [hunt, haul];
    return b.byPlace[place];
  }
  function pay(n, txt){
    game.gold = (game.gold || 0) + n.gold;
    if (typeof gainXP === 'function') gainXP(n.xp);
    n.done = true;
    if (typeof window.notify === 'function') window.notify({ icon: '📌', title: 'Notice done', text: txt + ' +' + n.gold + 'g, +' + n.xp + ' XP.', kind: 'info', duration: 5000 });
    if (typeof updateUI === 'function') { try { updateUI(); } catch (e) {} }
    if (typeof saveGameQuiet === 'function') { try { saveGameQuiet(); } catch (e) {} }
    if (typeof renderExplore === 'function') { try { renderExplore(); } catch (e) {} }
  }
  window.ctDaybreakHaul = function(){
    const n = make(game.location)[1]; if (!n || n.done) return;
    const have = (game.cargo && game.cargo[n.good]) || 0;
    if (have < n.need) { if (typeof toast === 'function') toast('📌 You need ' + n.need + ' ' + GOODS_DEF[n.good].name + ' in the hold (you have ' + have + ').', 3200); return; }
    game.cargo[n.good] = have - n.need; game.cargoUsed = Math.max(0, (game.cargoUsed || 0) - n.need * (GOODS_DEF[n.good].weight || 1));
    pay(n, 'Delivered ' + n.need + ' ' + GOODS_DEF[n.good].name + '.');
  };
  window.ctDaybreakHuntClaim = function(){
    const n = make(game.location)[0]; if (!n || n.done || n.c < n.need) return;
    pay(n, n.name + ' seen off.');
  };
  function noticeCard(){
    const L = LOC[game.location], ns = make(game.location);
    let h = '<article class="quest-item" id="dbNotices" style="border-left-color:#e8c547;"><strong>📌 Notice board · ' + esc(L.n) + '</strong><div style="font-size:.74rem;opacity:.7;margin-bottom:4px;">Two notices a day. They change with the day.</div>';
    const hunt = ns[0], haul = ns[1];
    h += '<div style="margin-top:6px;font-size:.86rem;">' + hunt.icon + ' <strong>Hunt: ' + esc(hunt.name) + '</strong> (' + Math.min(hunt.c, hunt.need) + '/' + hunt.need + ') · ' + hunt.gold + 'g, ' + hunt.xp + ' XP ' +
      (hunt.done ? '✓' : (hunt.c >= hunt.need ? '<button class="btn btn-small btn-success" onclick="ctDaybreakHuntClaim()">Claim</button>' : '<span style="opacity:.7;">fight them in the harbour list above</span>')) + '</div>';
    const g = GOODS_DEF[haul.good], have = (game.cargo && game.cargo[haul.good]) || 0;
    h += '<div style="margin-top:6px;font-size:.86rem;">' + g.icon + ' <strong>Haul: ' + haul.need + ' ' + esc(g.name) + '</strong> (you have ' + have + ') · ' + haul.gold + 'g, ' + haul.xp + ' XP ' +
      (haul.done ? '✓' : '<button class="btn btn-small' + (have >= haul.need ? ' btn-success' : '') + '" onclick="ctDaybreakHaul()">Deliver</button>') + '</div></article>';
    return h;
  }

  // ---- the roadside event (one a day per place) ----
  const SKILLS = {
    wits:  { name: 'Wits',  icon: '🧠', crew: ['mimi', 'renn', 'erynn', 'soel'] },
    might: { name: 'Might', icon: '💪', crew: ['joel', 'devon', 'zaki'] },
    grace: { name: 'Grace', icon: '🏹', crew: ['jade', 'levi', 'eliz', 'sally', 'senedra'] },
    grit:  { name: 'Grit',  icon: '🛡️', crew: ['joel', 'devon', 'sky', 'aisyah'] },
    charm: { name: 'Charm', icon: '🗣️', crew: ['aisyah', 'san', 'sally', 'mezstorm'] }
  };
  // [id, title, scene, safe label, safe text, gamble label, skill, DC, success text, miss text]
  const EVENTS = [
    ['toll_stick', 'The Toll Stick', 'A man with a stick across the road says there is a toll. He seems as surprised as you are that anyone is still collecting it.', 'Pay the toll', 'You pay. He gives you a receipt, written very carefully, and a coin back for the trouble of reading it.', 'Argue the old schedule', 'charm', 11, 'The schedule, it turns out, has not been updated since before the toll. He lets you through with an apology and a pie.', 'He consults the schedule, and then another, and lets you through eventually, tired.'],
    ['borrowed_boots', 'The Borrowed Boots', 'A carter sits by the road in his socks. His boots, he says, were borrowed by the road itself, in a stretch of mud.', 'Lend him a pair of spare boots', 'He is very grateful, and pays you in the only way he can: a bundle of the apples he was carrying.', 'Pull the boots out of the mud', 'might', 12, 'It takes three of you and a rope. The boots come out, and so does a handsome tip.', 'You pull out one boot, and a good deal of mud.'],
    ['lamp_dispute', 'A Dispute Over Lamp Oil', 'Two lamp-keepers have each measured the same barrel and arrived at different numbers, and neither will let the other lift it.', 'Split the difference', 'Both are mildly insulted and entirely satisfied. You are thanked in the way of people who will tell the story later.', 'Re-measure it properly', 'wits', 12, 'The barrel, it turns out, has a false bottom. Both are delighted, and share what was under it.', 'You re-measure and get a third number. The keepers are now both annoyed with you.'],
    ['stuck_mule', 'The Stuck Mule', 'A mule has stopped at the foot of a stair, and its owner has run out of ways to ask nicely.', 'Take the load off her back', 'You carry the load up. The mule follows, as if it had meant to all along.', 'Coax her up the stair', 'charm', 11, 'You sing, badly. She climbs. The owner offers a good price for the song.', 'She regards you for a long time. Then she sits.'],
    ['sluice_gate', 'A Sticking Sluice', 'A village sluice has stuck half open, and a field is about to be wetter than it wants.', 'Fetch the sluice keeper', 'He arrives with an oilcan and a very small hammer, and pays you for your trouble.', 'Free the gate yourselves', 'might', 12, 'It gives with a groan. The field is saved, and so is the harvest, and you are given a share of both.', 'It gives one inch and then it sticks again. You are splashed, thanked and sent away.'],
    ['compass_pedlar', 'The Compass Pedlar', 'A pedlar lays out compasses on a cloth and says every one of them points to something. He does not say what.', 'Buy a small one', 'It points, steadily, at the nearest pie shop. A fair purchase.', 'Test them all against the sun', 'wits', 13, 'One of them is true. He is as surprised as you are, and gives it to you at cost.', 'They disagree with the sun, each other and themselves. You leave with a headache.'],
    ['lost_weight', 'A Child’s Lost Weight', 'A child at the roadside has lost the brass weight from a family scale, and the family will not eat until it is found.', 'Help look along the verge', 'You find it in a ditch, under a surprised frog. The family gives you what it can.', 'Work out where it rolled', 'grace', 12, 'You follow the slope and the slow roll of a round thing. It is exactly where you said. They feed you, too.', 'It rolled somewhere else. You find a different weight. They are grateful anyway.'],
    ['second_bell', 'A Bell Rung Twice', 'A bell somewhere near rings twice, which the locals say it has not done in years, and a crowd begins to gather to see who is ringing it.', 'Stay with the crowd', 'It is a child with a stick. Everyone laughs, and the baker hands round the day’s unsold bread.', 'Find out who rang it', 'grit', 13, 'It is an old man who wanted to be sure it still worked. He tips you for noticing.', 'It is nobody. You are told so, kindly, by several people, at length.'],
    ['bread_line', 'The Bread Line', 'A queue for the baker winds round the corner, and the baker is out of flour, and nobody has gone home.', 'Share a loaf from the hold', 'It goes round the queue three times. The baker thanks you with a rare smile.', 'Find the baker some flour', 'charm', 12, 'A word to the right stall, and flour arrives by cart. The baker pays you in advance for the next day’s bread.', 'You find a stall, but it has already sold. The queue is patient about it.'],
    ['ledger_slip', 'A Slip in the Ledger', 'A clerk at a roadside stall has added a column wrong, and the whole day’s takings are three coins short.', 'Pay the three coins', 'He insists on repaying you in goods, which is a better rate than coin.', 'Find the slip', 'wits', 11, 'The slip is in the second line. He weeps, a little, and presses a reward on you.', 'The slip is in a different place every time you add it up.'],
    ['echo_crossing', 'An Echo at the Crossroads', 'A faint figure waits at the crossroads, as if for someone late, and looks hopefully at everyone who passes.', 'Sit with it for a moment', 'It does not speak. After a while it is not there, and something left on the ground is for you.', 'Ask whose turn it is', 'grit', 13, 'It names a name, and a road, and thanks you. What it leaves is generous.', 'It listens, and then it is gone. You leave with the sense of having said it wrong.'],
    ['wet_tents', 'The Wet Tents', 'A travelling family’s tents have been taken by a flood, and the family is drying everything on the nearest wall.', 'Lend a dry blanket', 'They are grateful. The youngest offers you a handful of something carefully dried.', 'Help them move the whole camp', 'grace', 12, 'By evening it is up on dry ground. They give you everything they can spare.', 'You move most of it. The rest is rained on again. They thank you anyway.']
  ];
  function evState(){ game.daybreakEvents = game.daybreakEvents || { done: {} }; game.daybreakEvents.done = game.daybreakEvents.done || {}; return game.daybreakEvents; }
  function evKey(){ return game.location + ':' + (game.day || 1); }
  function pick(){ return EVENTS[Math.floor(hash(strHash(String(game.location)) + (game.day || 1) * 6151) * EVENTS.length) % EVENTS.length]; }
  function aboard(id){ try { if (id === 'san' || id === 'soel') return true; return typeof window.isFielded === 'function' ? !!window.isFielded(id) : false; } catch (e) { return false; } }
  function bonus(skill){ const n = SKILLS[skill].crew.filter(aboard).length; return n ? Math.min(5, 1 + n) : 0; }
  const dcFor = function(ev){ return ev[7]; };
  function chance(ev){ return Math.max(5, Math.min(95, Math.round((21 - (dcFor(ev) - bonus(ev[6]))) / 20 * 100))); }
  window.ctDaybreakEvent = function(choice){
    const st = evState(), k = evKey(); if (st.done[k]) return;
    const ev = pick();
    let gold = Math.round((100 + 4 * lvl()) * 1.2), xp = Math.round((60 + 3 * lvl()) * 1.2), text = '', summary = '', win = null;
    if (choice === 'safe') text = ev[4];
    else {
      const roll = 1 + Math.floor(Math.random() * 20), b = bonus(ev[6]); win = roll + b >= dcFor(ev);
      if (win) { gold = Math.round(gold * 2.2); xp = Math.round(xp * 2.2); text = ev[8]; } else { gold = Math.round(gold * 0.35); xp = Math.round(xp * 0.35); text = ev[9]; }
      summary = '🎲 ' + roll + ' + ' + b + ' against ' + dcFor(ev) + ': ' + (win ? 'success. ' : 'a miss. ');
    }
    game.gold = (game.gold || 0) + gold; if (typeof gainXP === 'function') gainXP(xp);
    summary += '+' + gold + 'g, +' + xp + ' XP';
    st.done[k] = { id: ev[0], text: text, summary: summary };
    const keys = Object.keys(st.done); if (keys.length > 80) keys.slice(0, keys.length - 80).forEach(function(x){ delete st.done[x]; });
    if (typeof showModal === 'function') showModal('🛤️ ' + ev[1], esc(text) + '<br><br><strong>' + esc(summary) + '</strong>', [{ text: 'Continue', action: function(){ closeModal(); } }]);
    if (typeof updateUI === 'function') { try { updateUI(); } catch (e) {} }
    if (typeof saveGameQuiet === 'function') { try { saveGameQuiet(); } catch (e) {} }
    if (typeof renderExplore === 'function') { try { renderExplore(); } catch (e) {} }
  };
  function eventCard(){
    const ev = pick(), done = evState().done[evKey()], sk = SKILLS[ev[6]];
    let h = '<article class="quest-item" id="dbEvent" style="border-left-color:var(--gold);"><strong>🛤️ On the road: ' + esc(ev[1]) + '</strong><br><span style="font-size:.84rem;opacity:.9;">' + esc(ev[2]) + '</span><br>';
    if (done) h += '<div style="margin-top:6px;font-size:.8rem;"><em>' + esc(done.text) + '</em><br><span style="opacity:.8;">' + esc(done.summary) + '</span></div><div style="font-size:.72rem;opacity:.6;margin-top:4px;">Done for today at this place.</div>';
    else h += '<div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:8px;"><button class="btn btn-small" onclick="ctDaybreakEvent(\'safe\')">🤝 ' + esc(ev[3]) + '</button><button class="btn btn-small btn-success" onclick="ctDaybreakEvent(\'risk\')">🎲 ' + esc(ev[5]) + '</button></div>' +
      '<div style="font-size:.72rem;opacity:.7;margin-top:5px;">' + sk.icon + ' ' + sk.name + ' check, difficulty ' + dcFor(ev) + ' · your party gives +' + bonus(ev[6]) + ' · about ' + chance(ev) + '% to succeed. A miss still pays a little.</div>';
    return h + '</article>';
  }
  window.DAYBREAK_EVENTS = EVENTS;

  // ---- the Explore tab ----
  const oldExplore = window.renderExplore;
  if (typeof oldExplore === 'function') window.renderExplore = function(){
    const r = oldExplore.apply(this, arguments);
    try {
      if (isDb(game.location) && open()) {
        assignHarbours();
        const el = document.getElementById('exploreContent');
        if (el) {
          const p = el.querySelector('p'); if (p && /harbor/.test(p.textContent)) p.textContent = 'Pick a fight on the road. Repeatable, low risk, decent coin, and now and then a few of the local goods.';
          ['dbEvent', 'dbNotices', 'ctPortEvent'].forEach(function(id){ const x = document.getElementById(id); if (x) x.remove(); });
          el.insertAdjacentHTML('afterbegin', eventCard());
          const grid = el.querySelector('.chapter-grid');
          const html = noticeCard();
          if (grid) grid.insertAdjacentHTML('afterend', html); else el.insertAdjacentHTML('beforeend', html);
        }
      }
    } catch (e) { if (window.console) console.warn('daybreak explore failed', e); }
    return r;
  };

  // ---- fights: a win counts for the notice and may drop a local good ----
  const oldVictory = window.handleVictory;
  window.handleVictory = function(){
    const e = game.combatEnemy;
    const r = oldVictory.apply(this, arguments);
    try {
      if (e && e.kind === 'harbor' && MON[e.key] && isDb(game.location)) {
        make(game.location).forEach(function(n){ if (n.type === 'hunt' && n.target === e.key && !n.done) n.c = Math.min(n.need, n.c + 1); });
        // also count at the other places' notices posted today
        const b = board(); Object.keys(b.byPlace).forEach(function(pl){ if (pl === game.location) return; b.byPlace[pl].forEach(function(n){ if (n.type === 'hunt' && n.target === e.key && !n.done) n.c = Math.min(n.need, n.c + 1); }); });
        if (Math.random() < 0.4) {
          const g = MON[e.key].good, G = GOODS_DEF[g], q = 1 + Math.floor(Math.random() * 3);
          const free = Math.floor(((game.cargoCapacity || 0) - (game.cargoUsed || 0)) / ((G && G.weight) || 1)), take = Math.min(q, Math.max(0, free));
          if (G && take > 0) { game.cargo = game.cargo || {}; game.cargo[g] = (game.cargo[g] || 0) + take; game.cargoUsed = (game.cargoUsed || 0) + take * (G.weight || 1); if (typeof toast === 'function') toast('🎒 ' + take + ' × ' + G.name + ' from the fight.', 2600); }
        }
      }
    } catch (er) {}
    return r;
  };

  // ---- optional bosses and Hardened rematches ----
  // [id, name, icon, desc, lair, opens when chapter n is read, hpMult, dmgMult, xpMult, good]
  const OPTIONAL = [
    ['db_opt_toll_keeper', 'The Toll-Keeper of the Whispering Road', '🪙', 'The goblin who kept the ledger for the whole road, long after the road stopped paying. He would like a word about the arrears.', 'db_whispering_woods', 10, 1.05, 1.0, 1.1, 'db_herbs'],
    ['db_opt_lamplighter', 'The Lamplighter’s Shade', '🏮', 'The Spire’s old lamplighter, who is still making his rounds and has noticed that someone has lit his lamp without asking.', 'db_starlight_spire', 27, 1.1, 1.05, 1.15, 'db_essence'],
    ['db_opt_slag_matron', 'The Slag Matron', '🔥', 'She keeps the Crucible’s cooling trench and does not care for guests who borrow the water.', 'db_infernal_crucible', 38, 1.15, 1.1, 1.2, 'db_embers'],
    ['db_opt_ledger_eater', 'The Ledger-Eater', '📒', 'A thing that grew in the Ashfall arcade on every unpaid sack. It would like the market to go back to one scale.', 'db_ashfall_market', 68, 1.2, 1.15, 1.25, 'db_ledgers']
  ];
  const REMATCH = [   // base boss lair, the journal chapter that is the first fight (for the gate text)
    ['db_boss_cursed_catacombs', 'db_cursed_catacombs'], ['db_boss_abyssal_depths', 'db_abyssal_depths'], ['db_boss_the_astral_maelstrom', 'db_the_astral_maelstrom'],
    ['db_boss_infernal_crucible', 'db_infernal_crucible'], ['db_boss_the_shattered_veil', 'db_the_shattered_veil'], ['db_boss_dragon_s_maw', 'db_dragon_s_maw'],
    ['db_boss_gatehouse_stronghold', 'db_gatehouse_stronghold'], ['db_boss_ashfall_market', 'db_ashfall_market'], ['db_boss_the_drowned_ledger', 'db_the_drowned_ledger'], ['db_boss_the_stonecutters_terrace', 'db_the_stonecutters_terrace']
  ];
  function registerBosses(){
    if (typeof window.daybreakAddBoss !== 'function' || typeof window.getRaidById !== 'function') return;
    OPTIONAL.forEach(function(o){
      window.daybreakAddBoss({ id: o[0], name: o[1], icon: o[2], desc: o[3], lair: o[4], tier: 'optional', hpMult: o[6], dmgMult: o[7], xpMult: o[8], good: o[9], first: 6, repeat: 2,
        open: function(){ return chapterRead(o[5]); }, needText: 'Be at ' + LOC[o[4]].n + ' after the journal has reached it' });
    });
    REMATCH.forEach(function(rm){
      const base = window.getRaidById(rm[0]); if (!base) return;
      window.daybreakAddBoss({ id: rm[0].replace('db_boss_', 'db_hard_'), name: base.name + ' (Hardened)', icon: '🔥', desc: 'The same fight, the day after, with everyone who was there remembering how it went. ' + base.stages[0].desc, lair: rm[1], tier: 'rematch', hpMult: 1.4, dmgMult: 1.1, xpMult: 1.6, good: (window.DAYBREAK_GOODS && LOC[rm[1]].goods[1]) || undefined, first: 6, repeat: 2,
        open: function(){ return !!(game.raidsCleared && game.raidsCleared[rm[0]]); }, needText: 'Defeat ' + base.name + ' first' });
    });
  }
  registerBosses();

  function extraPanel(){
    const regs = window.daybreakRegions ? window.daybreakRegions() : [], rid = window.daybreakRegionId ? window.daybreakRegionId() : null;
    const R = regs.find(function(x){ return x.id === rid; }) || regs[0];
    const list = (window.daybreakExtraBosses ? window.daybreakExtraBosses() : []).filter(function(r){ return !R || r.region === R.id; });
    if (!list.length || typeof window.daybreakCardHtml !== 'function') return '';
    const cleared = list.filter(function(r){ return game.raidsCleared && game.raidsCleared[r.id]; }).length;
    return '<div class="panel" style="margin-top:10px;"><div class="panel-title">🗡️ Optional bosses and rematches <span style="font-size:.74rem;opacity:.7;font-weight:400;">· ' + cleared + ' of ' + list.length + ' done in ' + esc(R ? R.name : 'Daybreak') + '</span></div>' +
      '<div style="font-size:.76rem;opacity:.75;margin-bottom:6px;">Optional bosses open as the journal reaches their place. Once a story boss is beaten, a Hardened version waits at the same place: more health, harder hits, a better reward.</div>' +
      list.map(function(r){ return window.daybreakCardHtml(r); }).join('') + '</div>';
  }
  const oldRender = window.renderDaybreak;
  window.renderDaybreak = function(){
    const r = oldRender ? oldRender.apply(this, arguments) : undefined;
    try { const el = document.getElementById('daybreakContent'); if (el && open()) el.insertAdjacentHTML('beforeend', extraPanel()); } catch (e) { console.error('daybreak extras', e); }
    return r;
  };
})();
