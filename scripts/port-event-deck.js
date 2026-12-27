(function(){
  // -------------------------------------------------------------------
  // PORT EVENT DECK -- one small encounter at the quay each day, at every port you visit. Adapted from Legends of Daybreak's daily event deck.
  //
  // Each day at a port the Explore panel shows one event drawn from the deck (the draw is worked out from the day and the port, so it is the
  // same after a reload and a different port shows a different one). You choose:
  //   * the SAFE choice: a small, certain reward; or
  //   * the GAMBLE: a skill check (d20 + a bonus from the crew aboard who are good at that skill, against a difficulty set by the event and the
  //     port's danger). A success pays about twice the safe reward and sometimes goods; a miss still pays a little (about a third), so a gamble
  //     never costs you anything: it is worth taking when the crew is good at it and less so when it is not. The panel shows the odds.
  // Skills and who helps (anyone aboard counts; the first helper gives +2, each further one +1, up to +5):
  //   Wits (Mimi, Renn, Erynn, Soel)  Might (Joel, Devon, Zaki)  Grace (Jade, Levi, Eliz, Sally)  Grit (Joel, Devon, Sky, Aisyah)  Charm (Aisyah, San, Sally, Mez)
  // Rewards scale with your level and the port's danger. Nothing here changes prices, saves of other systems, or the story.
  // State: game.portEvents = { done: { 'port:day': { choice, win, text } } }. Tune: SKILLS, GOLD_BASE/GOLD_PER_LEVEL, SUCCESS_MULT, FAIL_MULT, EVENTS.
  // -------------------------------------------------------------------
  const GOLD_BASE = 100, GOLD_PER_LEVEL = 4, XP_BASE = 60, XP_PER_LEVEL = 3, SUCCESS_MULT = 2.2, FAIL_MULT = 0.35;
  const SKILLS = {
    wits:  { name: 'Wits',  icon: '🧠', crew: ['mimi', 'renn', 'erynn', 'soel'] },
    might: { name: 'Might', icon: '💪', crew: ['joel', 'devon', 'zaki'] },
    grace: { name: 'Grace', icon: '🏹', crew: ['jade', 'levi', 'eliz', 'sally'] },
    grit:  { name: 'Grit',  icon: '🛡️', crew: ['joel', 'devon', 'sky', 'aisyah'] },
    charm: { name: 'Charm', icon: '🗣️', crew: ['aisyah', 'san', 'sally', 'mezstorm'] }
  };
  // [id, title, scene, safe label, safe text, gamble label, skill, DC, success text, miss text]
  const EVENTS = [
    ['wager', "The Peddler's Wager", "A peddler at the end of the quay shuffles three cups over a coin and grins. \"Double or nothing?\"", 'Buy the carved trinket', 'You buy a trinket you do not need. The peddler throws in a second one out of sheer surprise.', 'Call the cup', 'wits', 13, 'You watch his wrists, not the cups, and call it before he finishes. He pays up, muttering about people who pay attention.', 'The coin was in his sleeve all along. He is impressed you tried, and tosses you a trinket for the effort.'],
    ['letter', 'A Stray Letter', 'A courier\'s satchel has spilled: one soaked letter, the address smudged past reading.', 'Hand it in at the harbor office', 'The clerk takes it with a sigh and a stamp, and a small reward for honesty.', 'Track down who sent it', 'wits', 12, 'The handwriting matches a name in a trader\'s ledger. You deliver it in person, and the relief on their face is worth a good deal more than thanks.', 'The trail goes cold at a burned-out warehouse. You leave the letter with the scribe and hope.'],
    ['wrong_crate', 'The Wrong Crate', 'A crate stamped for a ship that sailed yesterday has been left on the quay, and a dockhand is about to push it into the sea.', 'Send it back to the chandler', 'The chandler is very grateful and pays the carriage.', 'Negotiate a finder\'s fee', 'charm', 13, 'You point out, politely and at length, what the carriage and the storage are worth. The owner pays up and thanks you for the education.', 'The owner will not be moved, but takes pity on you and presses a few coins into your hand.'],
    ['arm_wrestle', 'Arms on the Barrel', 'Two dockhands are arm-wrestling on a barrel-head for a pot of coin, and the crowd wants a third.', 'Cheer and take a small cut of the bets', 'You shout the loudest. A grateful bookmaker passes you a few coins.', 'Take on the winner', 'might', 14, 'The barrel creaks, the crowd roars, and the winner\'s arm goes down. The pot is yours.', 'Your arm holds for a very long time, which is more than anyone expected. The winner buys you a drink.'],
    ['fishmongers', 'The Fishmongers\' Feud', 'Two stalls, one fish, and a quarrel about whose it is that is blocking half the market.', 'Buy from both and keep the peace', 'Both are mollified, and both give you a fish.', 'Settle it', 'charm', 12, 'You find the one fact both of them agree on, and build the whole settlement on it. The whole market applauds.', 'They stop arguing, in order to agree that you are the problem. They compensate you for the trouble anyway.'],
    ['storm_glass', 'A Barometer for Sale', 'A sailor with a brass glass swears it has never once been wrong, which is a suspicious thing to swear.', 'Pass, and buy him a drink', 'He tells you a very good story for the price.', 'Test it before you buy', 'wits', 13, 'The glass is accurate, and he has badly underpriced it. You buy it, and sell it on within the hour.', 'The glass is perfectly ordinary, but the sailor, impressed by your caution, pays you to keep quiet.'],
    ['pilot', 'The Tipsy Pilot', 'A harbor pilot offers a shortcut across the shoals, in a voice that has clearly been at the rum.', 'Decline politely and tip him for the thought', 'He weeps, a little, and presses a coin on you in return.', 'Follow his shortcut', 'grace', 13, 'He is right. The shortcut is a gift, and the whole crew agrees to say nothing about the rum.', 'He is wrong about one rock in particular. Nobody is hurt, and he feels dreadful enough to pay for the paint.'],
    ['lanterns', 'Lantern Night', 'Children have strung lanterns along the mole, and the grown-ups have started dancing.', 'Watch from the wall', 'Someone hands you a paper cup of something warm, and a coin for holding the ladder.', 'Join the dance', 'charm', 11, 'You are, to everyone\'s surprise, quite good. The whole mole cheers, and a merchant slips you a token of thanks.', 'You are, to everyone\'s surprise, very bad. The children are delighted, and a few of them pass the hat.'],
    ['damp_rope', 'A Very Cheap Rope', 'A chandler has rope at half the price, and an expression that says you should not ask why.', 'Buy a short length', 'It is a little damp, but it will do.', 'Inspect every fathom', 'wits', 12, 'You find the rot, name it, and watch the price drop further. The chandler gives you the good length for what the bad length was worth.', 'The rope is sound, as it happens, and he is relieved. He gives you a discount to show it.'],
    ['nets', 'The Tangled Nets', 'A fishing fleet\'s nets are knotted across the quay, and the tide is turning.', 'Lend a hand with the easy ones', 'You clear a few of the easy knots. The skipper tips you for it.', 'Untangle the worst of it', 'grace', 13, 'Your fingers find the one loop that frees the rest, and the whole fleet cheers as the net runs loose.', 'You get most of it, and a good deal of net on yourself. The skipper pays you in sympathy and a little coin.'],
    ['cat', 'The Harbor Cat', 'A large ginger cat has knocked a crate of preserves into the shallows and sits on the next one, looking guilty.', 'Fish out what you can', 'You rescue four jars. The cat takes the credit.', 'Catch the cat', 'grace', 14, 'She goes over your shoulder in one smooth motion. The owner, overjoyed, rewards you handsomely.', 'She is gone before you finish reaching. The owner, laughing, pays you for the effort.'],
    ['chart_seller', 'Old Charts', 'A man spreads a roll of yellowed charts on a barrel and says each is a certain way to a fortune.', 'Buy the cheapest', 'It is a map of this harbor, from forty years ago. You can see how much has changed.', 'Pick out the genuine one', 'wits', 14, 'One of them has a mark that belongs to a real surveyor. You haggle it down and know it is worth more.', 'They are all copies of one chart. He is embarrassed, and refunds part of what you paid.'],
    ['brawl', 'A Dockside Brawl', 'It starts as a quarrel over a seat and has now spread to three tables and a parrot.', 'Step aside and wait it out', 'You keep your head down. The innkeeper rewards the few who did.', 'Wade in and end it', 'grit', 13, 'You take a plate to the shoulder, say something calm, and the whole thing deflates. The innkeeper pays for your peace.', 'You take a few knocks, and a chair, and then it stops of its own accord. The innkeeper pays you for the trouble.'],
    ['parrot', 'The Lost Parrot', 'A very loud parrot has escaped from a trader\'s stall and is delivering opinions from a mast.', 'Point the owner to it', 'The owner climbs up, swearing fondly, and tips you a coin.', 'Coax it down yourself', 'charm', 12, 'You offer it a ship\'s biscuit and a compliment, and it lands on your shoulder to say so. The owner is thrilled.', 'It lands on your head instead and says something unrepeatable. The owner, laughing helplessly, pays you.'],
    ['salvage', 'Unclaimed Salvage', 'A pile of salvage on the end of the mole has the harbor master\'s chalk mark: unclaimed, take what you can carry.', 'Take what is easy to carry', 'A few things of modest worth, in a sack.', 'Haul the heavy crate', 'grit', 13, 'It takes three of you and a rope. Inside, wrapped in wax, are goods that someone clearly meant to come back for.', 'The crate does not move, but a smaller one under it does, and it is not empty.'],
    ['musician', 'The Street Musician', 'An old man plays a fiddle on an upturned bucket, and nobody has put anything in the hat.', 'Drop a coin in the hat', 'He plays a little tune for you, and a coin comes back out of the hat a few minutes later.', 'Ask for a song from home', 'charm', 11, 'He plays it from memory, flawlessly, and by the second verse the whole quay is singing. The hat fills.', 'He does not know it. He plays something similar, and it is lovely, and the hat fills anyway.'],
    ['tide_table', 'A Wrong Tide Table', 'The harbor\'s tide table has been printed wrong, and a small fleet is about to ground.', 'Warn the nearest skipper', 'He changes course and thanks you with a small coin.', 'Work out the right times', 'wits', 13, 'You do the sums on a barrel-head. When the tide turns, it turns exactly when you said, and the harbor master is delighted.', 'You are an hour out, which is better than the table was. The harbor master is relieved all the same.'],
    ['spice_stall', 'The Hot Sample', 'A stallholder offers a free taste of her hottest blend, and a bet that nobody can finish a spoonful.', 'Decline and buy a pinch', 'She tells you it was the wise choice, and the pinch is excellent.', 'Take the spoonful', 'grit', 13, 'Your eyes water, your ears ring, and you keep your face perfectly still. The whole stall applauds, and she pays the bet.', 'You last two seconds and a great deal of water. She laughs until she cries and gives you a free jar.'],
    ['customs', 'Customs Shuffle', 'A clerk has three forms and four stamps and will not tell you which goes where.', 'Fill them in as asked', 'It takes an hour. The clerk, impressed by your patience, waives a small fee.', 'Find the faster way', 'charm', 13, 'You ask him which form he likes least, and he shows you the shortcut. The whole queue behind you thanks you.', 'He explains, slowly and with enormous satisfaction, why there is no shortcut. You leave with a small refund for the delay.'],
    ['regatta', 'The Quay Regatta', 'A dozen dinghies are lined up for a race round the harbor buoys, with a purse for the winner.', 'Sell refreshments from the quay', 'It is a hot day, and you are the only one with lemonade.', 'Take an oar', 'grace', 14, 'You take the first buoy in the lead and the last one by a nose. The purse is yours, and so is the cheering.', 'You come in third, with the wind against you. The organizer gives you a ribbon, and a small coin for sportsmanship.'],
    ['inspector', 'The Curious Inspector', 'An inspector in a very clean coat would like to see the inside of your hold, just to be sure.', 'Show him the hold', 'It takes a while, and he leaves a small tip for the tidy work.', 'Talk him out of it', 'charm', 14, 'You have never been so warm, so reasonable, or so obviously in the right. He leaves with a bow, and a gift for your trouble.', 'He is not to be moved, but finds nothing, and is so embarrassed that he apologizes with a few coins.'],
    ['story', "The Old Sailor's Story", 'An old sailor on a bollard says he has a story that has never been told, and a thirst.', 'Buy him a drink and listen', 'It is a very good story. He tips his hat to you.', 'Ask the question behind the story', 'wits', 13, 'He goes quiet. Then he tells you where the true thing is buried, and you write it down. It is worth far more than the drink.', 'He laughs, and says you have a sharp mind, and that he does not remember any more. He pays you for the company.'],
    ['porters', 'The Porters\' Strike', 'The quay porters have put down their loads in the middle of the road, and a hundred crates are stranded.', 'Carry a few crates yourself', 'You carry four. The merchants are grateful, in the way that merchants are.', 'Broker a deal', 'charm', 14, 'You find the one thing each side is willing to lose, and the strike is over in an hour. The merchants pay you a finder\'s fee.', 'Neither side budges, but both are grateful for the chance to be heard. You are paid for your time.'],
    ['lantern_keeper', 'The Lighthouse Keeper', 'The keeper at the harbor light is stuck on the stair with a bad knee and a basket of oil.', 'Carry the oil up for him', 'It is a lot of stairs. He pays you with a good deal of conversation and a little coin.', 'Take his place for the night', 'grit', 12, 'You keep the lamp lit until dawn, and the keeper, rested and moved, pays you in full. A passing captain adds a tip.', 'The lamp gutters twice, and you never quite stop being afraid of it. The keeper, touched, pays you anyway.'],
    ['shell_game', 'The Pearl Vendor', 'A vendor offers a pearl "of the finest water", and a sharp look that says she would like you to doubt it.', 'Buy the small one', 'It is a perfectly honest little pearl.', 'Test the big one', 'wits', 14, 'It is real. You buy it at her price, and it is worth twice that to the next buyer.', 'It is real, but the price is fair, and she respects you more for asking. She gives you a small discount on the little one.'],
    ['storm_bell', 'The Storm Bell', 'The harbor bell begins to ring a storm warning, and a great many people are still on the water.', 'Help to haul in the small boats', 'You haul in a dozen before the first rain. The harbor master thanks you.', 'Row out to the stragglers', 'might', 14, 'You reach them just in time, and bring all three back. The whole harbor turns out, and the reward is considerable.', 'You reach one of them, and the others make it in on their own. The harbor master gives you a share of the thanks.']
  ];

  function lvl(){ try { return Math.max(1, level()); } catch (e) { return 1; } }
  function hash(n){ let x = Math.imul((n | 0) ^ 0x9e3779b9, 0x85ebca6b); x ^= x >>> 13; x = Math.imul(x, 0xc2b2ae35); x ^= x >>> 16; return (x >>> 0) / 4294967296; }
  function strHash(s){ let h = 7; for (let i = 0; i < s.length; i++) h = (h * 33 + s.charCodeAt(i)) | 0; return h; }
  function esc(s){ return String(s == null ? '' : s).replace(/[&<>"]/g, function(c){ return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function state(){ game.portEvents = game.portEvents || { done: {} }; game.portEvents.done = game.portEvents.done || {}; return game.portEvents; }
  function keyNow(){ return game.location + ':' + game.day; }
  function pick(){
    const i = Math.floor(hash(strHash(String(game.location)) + (game.day || 1) * 7919) * EVENTS.length) % EVENTS.length;
    return EVENTS[i];
  }
  function portDanger(){ const p = (typeof PORTS !== 'undefined') ? PORTS.find(function(x){ return x.id === game.location; }) : null; return p ? (p.danger || 1) : 1; }
  function scale(){ return 1 + 0.15 * (portDanger() - 1); }
  function talentPct(){ try { return 1 + (typeof window.ctTalentEventPct === 'function' ? window.ctTalentEventPct() : 0); } catch (e) { return 1; } }   // Silver Tongue (scripts/talents.js)
  function baseGold(){ return Math.round((GOLD_BASE + GOLD_PER_LEVEL * lvl()) * scale() * talentPct()); }
  function baseXp(){ return Math.round((XP_BASE + XP_PER_LEVEL * lvl()) * scale() * talentPct()); }

  function aboard(id){
    try {
      if (id === 'san') return true;
      if (id === 'soel') return typeof level === 'function' ? level() >= 10 : false;   // Soel joins at Level 10, so no help before then
      return typeof window.isFielded === 'function' ? !!window.isFielded(id) : false;
    } catch (e) { return false; }
  }
  function helpers(skill){ return SKILLS[skill].crew.filter(aboard); }
  function bonus(skill){
    const n = helpers(skill).length;
    let b = n ? Math.min(5, 2 + (n - 1)) : 0;
    try { if (typeof window.ctTalentCheckBonus === 'function') b += window.ctTalentCheckBonus(skill) || 0; } catch (e) {}
    return b;
  }
  function dcFor(ev){ return ev[7] + (portDanger() >= 3 ? 1 : 0); }
  function chance(ev){ const need = dcFor(ev) - bonus(ev[6]); return Math.max(5, Math.min(95, Math.round((21 - need) / 20 * 100))); }
  window.portEventChance = function(){ return chance(pick()); };
  window.portEventHelpers = helpers;   // who aboard helps with a skill (used by the smoke test)
  window.ctSkillBonus = bonus;   // the crew's bonus for a skill (wits, might, grace, grit, charm); the sea choices (scripts/sea-choices.js) use it too

  function addGoods(portSpecs){
    const ids = (portSpecs || []).filter(function(g){ return typeof GOODS !== 'undefined' && GOODS[g] && (typeof goodShownInMarket !== 'function' || goodShownInMarket(g)); });
    if (!ids.length) return null;
    const g = ids[Math.floor(Math.random() * ids.length)], n = 3 + Math.floor(lvl() / 150) + Math.floor(Math.random() * 3);
    const w = GOODS[g].weight || 1, free = Math.max(0, (game.cargoCapacity || 0) - (game.cargoUsed || 0)), take = Math.min(n, Math.floor(free / w));
    if (take <= 0) { const gold = Math.round(n * GOODS[g].basePrice * 0.5); game.gold = (game.gold || 0) + gold; return { text: ' (and no room in the hold, so ' + gold + 'g in lieu of ' + n + ' ' + GOODS[g].name + ')' }; }
    game.cargo = game.cargo || {}; game.cargo[g] = (game.cargo[g] || 0) + take; game.cargoUsed = (game.cargoUsed || 0) + take * w;
    return { text: ' and ' + take + ' ' + GOODS[g].icon + ' ' + GOODS[g].name + ' for the hold' };
  }

  window.resolvePortEvent = function(choice){
    const st = state(), k = keyNow();
    if (st.done[k]) return;
    const ev = pick(); if (!ev) return;
    let gold = baseGold(), xp = baseXp(), text = '', win = null, extra = '', roll = null;
    if (choice === 'safe') {
      text = ev[4];
    } else {
      const dc = dcFor(ev), b = bonus(ev[6]);
      roll = 1 + Math.floor(Math.random() * 20); win = roll + b >= dc;
      if (win) { gold = Math.round(gold * SUCCESS_MULT); xp = Math.round(xp * SUCCESS_MULT); text = ev[8];
        if (Math.random() < 0.5) { const p = (typeof PORTS !== 'undefined') ? PORTS.find(function(x){ return x.id === game.location; }) : null; const r = addGoods(p ? p.specialties : []); if (r) extra = r.text; } }
      else { gold = Math.round(gold * FAIL_MULT); xp = Math.round(xp * FAIL_MULT); text = ev[9]; }
    }
    game.gold = (game.gold || 0) + gold;
    if (typeof gainXP === 'function') gainXP(xp);
    const summary = (choice === 'safe' ? '' : (win ? '🎲 ' + roll + ' + ' + bonus(ev[6]) + ' against ' + dcFor(ev) + ': success. ' : '🎲 ' + roll + ' + ' + bonus(ev[6]) + ' against ' + dcFor(ev) + ': a miss. ')) + '+' + gold + 'g, +' + xp + ' XP' + extra + '.';
    st.done[k] = { id: ev[0], choice: choice, win: win, text: text, summary: summary };
    const keys = Object.keys(st.done); if (keys.length > 60) keys.slice(0, keys.length - 60).forEach(function(x){ delete st.done[x]; });
    try { logEvent('🏮 ' + ev[1] + ': ' + summary, 'good'); } catch (e) {}
    if (typeof showModal === 'function') showModal('🏮 ' + ev[1], esc(text) + '<br><br><strong>' + esc(summary) + '</strong>', [{ text: 'Continue', action: function(){ if (typeof closeModal === 'function') closeModal(); } }]);
    if (typeof updateUI === 'function') { try { updateUI(); } catch (e) {} }
    if (typeof saveGameQuiet === 'function') { try { saveGameQuiet(); } catch (e) {} }
    if (typeof renderExplore === 'function') { try { renderExplore(); } catch (e) {} }
  };

  function cardHtml(){
    const ev = pick(), st = state(), done = st.done[keyNow()], sk = SKILLS[ev[6]];
    let h = '<article class="quest-item" id="ctPortEvent" style="border-left-color:var(--gold);"><strong>🏮 At the Quay: ' + esc(ev[1]) + '</strong><br>' +
      '<span style="font-size:.84rem;opacity:.9;">' + esc(ev[2]) + '</span><br>';
    if (done) {
      h += '<div style="margin-top:6px;font-size:.8rem;"><em>' + esc(done.text) + '</em><br><span style="opacity:.8;">' + esc(done.summary) + '</span></div>' +
        '<div style="font-size:.72rem;opacity:.6;margin-top:4px;">Done for today at this port. Another port, another day, another encounter.</div>';
    } else {
      const hp = helpers(ev[6]), b = bonus(ev[6]);
      h += '<div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:8px;">' +
        '<button class="btn btn-small" onclick="resolvePortEvent(\'safe\')">🤝 ' + esc(ev[3]) + '</button>' +
        '<button class="btn btn-small btn-success" onclick="resolvePortEvent(\'risk\')">🎲 ' + esc(ev[5]) + '</button></div>' +
        '<div style="font-size:.72rem;opacity:.7;margin-top:5px;">' + sk.icon + ' ' + sk.name + ' check, difficulty ' + dcFor(ev) + ' · your crew gives you +' + b +
        (hp.length ? ' (' + hp.map(function(i){ return i.charAt(0).toUpperCase() + i.slice(1); }).join(', ') + ')' : ' (no one aboard is especially good at this)') + ' · about ' + chance(ev) + '% to succeed. The safe choice pays a little for certain; a gamble pays about twice as much on a success and a little less on a miss.</div>';
    }
    return h + '</article>';
  }

  const oldExplore = window.renderExplore;
  if (typeof oldExplore === 'function') window.renderExplore = function(){
    const r = oldExplore.apply(this, arguments);
    try {
      const container = document.getElementById('exploreContent');
      if (container && game.location) { const old = document.getElementById('ctPortEvent'); if (old) old.remove(); container.insertAdjacentHTML('afterbegin', cardHtml()); }
    } catch (e) { if (window.console) console.warn('port event failed', e); }
    return r;
  };
  window.PORT_EVENT_DECK = EVENTS;
})();
