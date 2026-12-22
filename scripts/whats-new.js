(function(){
  // -------------------------------------------------------------------
  // WHAT'S NEW -- the recent additions in one place, so they can be found. It opens once after an update (on the first visit to the Port screen) and
  // any time from the Log screen. Add an entry to NEWS and raise NEWS_VERSION to show it again. "Seen" is a per-device note (localStorage).
  // -------------------------------------------------------------------
  const NEWS_VERSION = 55;
  const NEWS = [
    ['🥣', 'Winter Solstice (冬至)', 'A small optional festival, 22 to 28 December (GMT+8), with exchanges open through 31 December. Fights and voyages can drop tang yuan (the first completion each day always does, up to 12 a day). At Fair Tide, trade 5 for Warm Bowls (the crew recover fully, plus potions) or 15 for the once-a-year Reunion Feast, with a Codex memory and a short XP and gold boost. Nothing is required, and no story voyage is interrupted.'],
    ['🌌', 'Daybreak in Known Worlds', 'After you read chapter 150, the places of the first expedition (the Silver Inlet, the Ridge Waystation, Varel’s Boundary Watch and the Woodland Crossing) appear in Known Worlds beside Lunareth. Each is a repeatable trip from Fair Tide with its own supplies and three discoveries. The ship in the Daybreak chapters is the Crimson Tide again (the Lodestar is the hull that makes the crossing).'],
    ['🧭', 'Sea risk and smarter choices', 'The Set Sail popup now shows the chance of an event each day (Calm, Chancy or Dangerous, with the percentage), from the same numbers the voyage rolls. Sea choices no longer interrupt story voyages, a quiet route brings more survivors and pilgrims, the rival trader’s bargain is a Charm check, helping earns a little reputation (and refusing a pilgrim costs some), and a wreck during Arc I hints at the next lost companion’s port.'],
    ['📶', 'Daybreak chapter levels', 'Each Daybreak chapter now asks for a level, climbing in a straight line from 455 at chapter 001 (the crossing itself) to 600 at chapter 150, so the story keeps pace with your captain. An unread chapter above your level is held back, with the level it needs shown on it. Chapters you have already read can always be replayed, and a save that is already past a chapter’s level never notices.'],
    ['🌊', 'Choices at sea', 'The quiet events of a voyage now ask you something: drifting survivors, a rival trader, a shrine pilgrim, a customs inspection, a storm remnant or a wreck, each with two ways to answer. The voyage waits while you decide. What you win or lose (gold, XP, goods, hull, a day, Fair Tide Mood) is sized from your level. Fights, calm days and treasure are unchanged, and voyages to Daybreak are not affected yet. The title screen also shows the Daybreak splash when your save is in Aethon.'],
    ['🏠', 'The Bearing Home', 'Daybreak chapters 141 to 150: the return from the woodland crossing, a last look at the ridge waystation and Varel’s station, the shield’s bearing home and the crossing back, then the homecoming at Fair Tide. Sail home with Voyage to read 149 and 150. Chapter 150 completes the first expedition: the Bridge and Crimson Horizon continue as they were, and Aethon stays open to return to. No new places and no new fights.'],
    ['🏰', 'Ate Joy and Caelan keep the guild', 'While the crew are in Daybreak, Ate Joy and Caelan stay at Fair Tide and run the guild: the daily Muster and three Tide Titan attempts for each full day away (up to three days). When you are back, a popup and a card in the Titan and Group tabs show what was done. The twins and Sairen also stay at Fair Tide now (the twins write the letters), so they are no longer in the Daybreak party.'],
    ['🤝', 'Two Paths, One Aethon', 'Daybreak chapters 121 to 140: the reply is left in the drawer at Widow’s Watch, a woodland trail inland from the inlet, the first meeting with the original Daybreak party at the woodland crossing, and a parting at the fork. The river guardian at 134 is fought beside the original San and Joel, for that fight only, and a clearing at the crossing becomes a rest and resupply stop. Two new places, the Woodland Trail and the Woodland Crossing, and an optional route test with the other party.'],
    ['🧭', 'Renn and Erynn always cross', 'On the trip to Daybreak, Renn and Erynn now always come along, even if you have started Crimson Horizon, since they are part of the story. They take no party slot. Mezstorm and Mimi stay on the ship to guard it, so they are no longer in the Daybreak party list. Senedra, Eliz and Zaki are still the suggested picks.'],
    ['⚖️', 'Market: sell price and a limit on buy discounts', 'The market now shows what a good sells for under its buy price. Stacked buy discounts (Aisyah, the Trading Post, standing, talents and the rest) can no longer take more than 30% off, so buying low and selling high at one port can no longer be worth more than about 40% on the discounts alone.'],
    ['🌄', 'Daybreak opens earlier', 'The Daybreak crossing now opens when you own the Lodestar (Level 455, just before the Bridge to Arc XLII) instead of Level 700, so it leads on into Crimson Horizon. Daybreak’s places, raids and bosses are levelled to your group. The old Level 700 floor is gone. In the story the crossing comes before the Bridge, but you can start the Bridge and Crimson Horizon first.'],
    ['🪨', 'Road to the Breaking', 'Daybreak chapters 101 to 120: the ridge road above the Upper Landing, a keeper’s waystation (a rest and resupply stop from 105), the Stonecutters’ Terrace and its guardian (an area boss), the Boundary Watch and young Varel, a reply to Fair Tide that waits to be posted at Widow’s Watch, and, in 120, a reader-only look at the original Daybreak side. Comic pages 099 to 102 are in.'],
    ['📒', 'The Drowned Ledger', 'Daybreak chapters 091 to 100: the low-tide path from Widow’s Watch, the flooded counting-house, the floodgate fight (and an area boss, the Pale Lurker), a dry storehouse that becomes a rest and resupply stop (097) with optional dock crew requests (099), a second reply from Fair Tide in the Watch drawer (098), and the Upper Landing, charted at 100.'],
    ['🎬', 'More Daybreak clips', 'Chapters 060 (the Gatehouse courtyard) and 078 (the bearing home) open with a clip, once, with Skip. Watch them again from the chapter or the journal. Comic pages 083 to 090 are in, so the journal now has every page up to 090.'],
    ['🔒', 'Locked area-boss slots', 'In the Verdant Reach, two places have no area boss yet and now say so in the Daybreak tab with a locked slot. They open when Daybreak’s own San and Joel arrive in the story.'],
    ['💧', 'Water tracker', 'Tavern, and the quest tracker drawer on every screen. Tap a glass to log it: a row of glasses for today, a litre total, a goal and glass size you can change, and the last seven days. Kept on this device only. The water reminder now says how many you have had.'],
    ['🗓️', 'Check-in popup, more clips', 'Continue Voyage now opens the weekly check-in calendar when today is unclaimed. Daybreak chapters 003, 009, 015 and 022 have clips (003 opens the chapter; the others play after it, or after the fight), and all six clips are brought up to the same volume. Comic pages 063 to 071 are in. The Tribute House can now only be opened at Fair Tide itself.'],
    ['🔄', 'Update banner', 'When a new version is ready, a banner now says so and lets you Refresh now (it saves first) or choose Later, instead of the page reloading by itself in the middle of what you were doing.'],
    ['🎬', 'Daybreak chapter 002 clip', 'Chapter 002, The Bearing That Held, plays a short clip of the Lodestar crossing into the inlet, once, after you choose who sails. Watch it again from the chapter or the journal.'],
    ['🎬', 'Daybreak chapter 001 clip', 'Chapter 001, The Shield in the Hold, now opens with a short clip the first time you read it (Skip any time). Watch it again from the chapter or the journal. Comic pages 055 to 062 are in, so the journal has pages up to 062.'],
    ['🏰', 'Guild deputy', 'While the crew are in Aethon, someone keeps the guild automatically: the best-geared crew member left on the bench. Each full day away (up to 3) they keep the daily Muster for half the reward, handed over when you are back in Fair Tide. Members you take with you are off the Muster for the trip.'],
    ['🗓️', 'Weekly check-in', 'The daily reward is now a seven-day calendar (Tavern and the quest tracker). Tap Check in to claim: a coin purse, a lesson, potions, a strongbox, a shield, and on Day 7 the Captain’s Chest. Rewards grow 15% each week you keep the streak.'],
    ['🏰', 'Aethon: strongholds, Voyage and letters', 'Chapters 071 to 090 open three strongholds (the Gatehouse, Ashfall Market, Rustbound Docks) with rest, trade, supplies, repair and optional requests, and Voyage at chapter 078: the Lodestar can sail home to Fair Tide (the campaigns are open there) and back to Aethon, where the journal waits. Widow’s Watch becomes a letter stop. The old departure chapter is gone.'],
    ['🛤️', 'Exploring Aethon', 'Every Daybreak place has regional monsters, a two-notice board, a roadside event each day, optional bosses that open with the journal and Hardened rematches of the story bosses.'],
    ['📖', 'When Daybreak meets Crimson Tide', 'The Daybreak crossing is now a story: chapters 001 to 150 are in the Daybreak tab, with a View comic button (comic pages 001 to 150, every chapter so far). Chapters 001 and 002 start at Fair Tide once you own the Lodestar and reach Level 700, and 002 is the crossing itself (choose your party first). Each chapter charts the next place: the Silver Inlet, Whispering Woods, the Cursed Catacombs (and the Bone Tyrant), Frostspire Ruins, the Abyssal Depths (and the Abyssal Leviathan), Starlight Spire, the Astral Maelstrom, the Infernal Crucible, the Shattered Veil, the Elder Dragon’s ridge, a wayside camp, the Gatehouse Stronghold and Ashfall Market. Places and bosses are now levelled to your group.'],
    ['🌄', 'Aethon keeps its guests', 'While the crew are in Aethon, Fair Tide, every place of Veyren, the main campaign and Crimson Horizon are out of reach. In Legends of Daybreak the sea voyage comes late, so the crew need a chapter, The Way Back to Veyren (Daybreak tab), to leave: reach the Unbroken Vale and explore 20 places. Reading it opens the campaigns and the voyage home. Saving and loading in Aethon keeps you there.'],
    ['⚔️', 'Daybreak raids and area bosses', 'Six raids and 20 area bosses wait in Daybreak, fought from the Daybreak tab. Before you sail there you choose the party: your ship sets how many go, San, Joel, Aisyah and Soel always go (and your Helmsman, if you sail as one), the twins, Sairen and the Arcane Trio take no slot, and the crew comes back when you sail home. The Daybreak tab also has a new splash.'],
    ['🌄', 'Daybreak crossover', 'A 🌄 Daybreak tab, once you own the Lodestar (Level 455, just before the Bridge to Arc XLII). Sail San and Joel to 63 places of Legends of Daybreak across five maps: a what-if, not a story chapter, and no Crimson Horizon chapters needed. Each place is a port with its own goods.'],
    ['🧺', 'Trade categories', 'Market: a row of chips (Food & Drink, Cloth, Ship & Hardware, and more) filters the goods list. Cargo hold: goods are grouped by type.'],
    ['📖', 'Reading days', 'Log screen, from Chapter 200. On a free day, open a longer reading day: up to 20 or 30 chapters instead of 10, with a small reward of potions and Repair Kits for each tier you reach. Level, Renown and trade gates still apply.'],
    ['🧭', 'Sail sections', 'The Sail screen now groups destinations: Home waters, the Lunareth side, and Crimson Horizon. Tap a heading to fold a group. The chart trail colours Lunareth-side ports teal.'],
    ['🏛️', 'Harbour Underwriters', 'Tavern screen. Thirty-day Hull Cover and Trade Cover policies (storm damage and sales below cost are partly paid back), a no-claims discount and optional auto-renew, beside the one-off Voyage Insurance.'],
    ['📍', 'Port at a glance', 'When you arrive somewhere, a short popup lists what you can do there: the story chapter, deliveries and hunts for that port, the quay event, and anything in your hold that sells high. The same list stays on the Port screen.'],
    ['🌅', 'Crimson Horizon, Arcs XXXVI to LVI', 'Twenty-one Arcs, the newest being The Days We Kept Free: family visits, a riverside mill and a market where the children have a stall of their own.'],
    ['🏰', 'Guild Muster', 'Fair Tide, Group Content tab. A boss the whole guild fights, not just your crew. Gear the crew members you are not sailing with: a geared benched crew member strikes up to three times as hard there.'],
    ['⭐', 'Captain’s Talents', 'Crew screen. Fifteen perks in three branches (Trade, Sea, Command), nine picks as you level, a free first respec.'],
    ['💠', 'Runes & Sockets', 'Equipment screen. Runes drop from victories, fuse three-to-one and set into the sockets of better gear. New gear can roll a small affix.'],
    ['🎲', 'Port events', 'Explore. One small choice-and-gamble at the quay each day, resolved by your crew’s skills.'],
    ['📈', 'Trade views', 'Market: a price trend under each good and the best deals. Sail: a chart map you can tap.'],
    ['⚔️', 'Longer, firmer raids', 'Every raid has seven stages, the Drowned Vault five bosses and the Tide Court six. Standard difficulty now takes what Hard used to, and the optional bosses that were still easy are firmer.'],
    ['⛵', 'Sail actions', 'When the story asks you to sail somewhere, pirates and sea monsters leave the crossing alone. The Memory Archive now needs Kota Batu, and Senedra’s tower chapters need Hanoi.'],
    ['🎨', 'Colour themes', 'Log screen or Settings. Eleven themes, from Emerald Lagoon to High Contrast.']
  ];
  const KEY = 'ct_news_seen';
  function seen(){ try { return Number(localStorage.getItem(KEY) || 0) >= NEWS_VERSION; } catch (e) { return true; } }
  function mark(){ try { localStorage.setItem(KEY, String(NEWS_VERSION)); } catch (e) {} }
  window.ctWhatsNew = function(){
    if (typeof showModal !== 'function') return;
    mark();
    const html = NEWS.map(function(n){ return '<b>' + n[0] + ' ' + n[1] + '</b><br><span style="opacity:.9">' + n[2] + '</span>'; }).join('<br><br>');
    showModal('🆕 What’s new (' + (window.__CT_BUILD__ || '').split(' ')[0] + ')', html, [{ text: 'Got it', action: function(){ if (typeof closeModal === 'function') closeModal(); } }]);
  };

  // once, on the first visit to the Port screen after an update (not on a brand-new game's first screens)
  let shown = false;
  const oldGo = window.goScreen;
  if (typeof oldGo === 'function') window.goScreen = function(name){
    const r = oldGo.apply(this, arguments);
    try {
      if (!shown && name === 'port' && !seen() && typeof game !== 'undefined' && game && game.arc42Complete) { shown = true; setTimeout(function(){ if (!game.inCombat) window.ctWhatsNew(); }, 900); }
    } catch (e) {}
    if (name === 'log') { try { mountButton(); } catch (e) {} }
    return r;
  };
  function mountButton(){
    const anchor = document.getElementById('ctThemePanel') || document.getElementById('ctDifficultyPanel');
    if (!anchor || document.getElementById('ctNewsBtn')) return;
    const d = document.createElement('div'); d.className = 'panel'; d.id = 'ctNewsBtn';
    d.innerHTML = '<div class="panel-title">🆕 What’s new</div><p style="font-size:.78rem;opacity:.8;margin-bottom:8px;">The recent additions, and where to find them.</p><button class="btn btn-small btn-success" onclick="ctWhatsNew()">Show what’s new</button>';
    anchor.insertAdjacentElement('beforebegin', d);
  }
})();
