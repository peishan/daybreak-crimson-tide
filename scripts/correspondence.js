(function(){
  // -------------------------------------------------------------------
  // CORRESPONDENCE. An optional system of the player's own letters, kept apart from the story's canonical letters (scripts/daybreak-strongholds.js: the
  // chapters 079, 084, 088, 089, 090, 098, 117 and 122 and their spoon drawings). Those are never replaced or repeated here; the journal only links to them.
  //
  //   A. LETTERS HOME (in Aethon). From chapter 079 the Daybreak tab can write a letter: writer (San, Joel or both) -> recipient (Vaeren and Joelle, Joy, or
  //      the family at Fair Tide) -> topic (We're safe, Missing home, What we discovered, A message for the twins, Reply to a received letter) -> preview ->
  //      Seal Letter, Save Draft or Cancel. A sealed letter waits in the packet. The packet is POSTED at Widow's Watch once it is a letter stop (090), and the
  //      drawer there is collected on a later stop. Before 090 a sealed packet simply waits; if the crew sail home with it, it is carried by hand to Fair Tide.
  //   B. LETTERS ACROSS WORLDS (from Fair Tide, once chapter 150 is read). The Correspondence Desk at Fair Tide: DCT San writes to Daybreak San, DCT Joel to
  //      Daybreak Joel, and both write jointly to the other couple (We made it home, The twins, Your own journey, News from Fair Tide, What we learned,
  //      Reply to your letter). A letter is QUEUED at Fair Tide until the crew are at Widow's Watch, where it is left in the drawer (posted). It counts as
  //      RECEIVED only on a later stop there, when the packet has been taken. The first letter gets a first reply that confirms the drawer works, and
  //      the passage is never explained. No phone, no instant message, no Horizon Engine power.
  //   C. THE JOURNAL: Inbox, Write, Drafts and Sent in one place (Sent holds what is on its way and what was received). A reply is unread until opened, and the notice is a quiet toast that waits while a fight or
  //      a voyage is on. Replies come only from a valid stop (a later stop at Widow's Watch, or the packet carried home), never from refreshing, and no
  //      letter blocks anything or waits on the real clock. Rewards are small and optional: opening a reply lifts Fair Tide Mood by 1, at most twice a day.
  //   D. Authored text: the letters take the writer's voice and the chapters read so far (never ahead of them), and replies rotate so the same one is not used twice in a row.
  //
  //   E. THE QUEST CHAIN (optional, outside the comic progression): four authored letters, each carrying one request, in order: A Letter Across Worlds (Joy, write across and read the
  //      reply), Something from Home (supply delivery to the Ridge Waystation), A Road Worth Revisiting (investigate the Woodland Crossing), The Next Letter (a report across, and
  //      the reply). A letter arrives only when the quest before it is completed. Opening a letter from the other San or Joel plays the Aethon counterpart scene once (Skip, Replay),
  //      then the reply on parchment, then Accept or Decline. An accepted request shows Current Objective, destination, required cargo or action and the reward preview, appears on
  //      the Set Sail popup and in Known Worlds, and is reported at Fair Tide. States: locked, available, accepted, outbound, fulfilled, completed (declined can be reconsidered).
  //      Types: letter, deliver, gather, travel, investigate, combat. More requests are one more entry in QUESTS, or correspondenceQuests.register(def). Rewards are small, paid once,
  //      saved before they are paid. The other San and Joel are letters and a picture, never party members.
  //   F. THE SCENE: above the letter UI, a 16:9 picture with a slow camera drift, a lantern glow and a little ambient light (CSS only, no video). It is still when the device or the
  //      game's Motion setting asks for reduced motion (html[data-motion="reduce"], scripts/a11y-polish.js), and when the picture is missing. Assets: assets/correspondence/
  //      DMCT-Correspondence-01-Letters-Home.webp (Aethon, until the homecoming at 149), 02-Letters-Across-Worlds.webp (Fair Tide, after 150) and 03-A-Reply-from-Aethon.webp (the counterpart view).
  // Nothing here touches the party, the roster, either San or Joel, or an original Daybreak save. State: game.correspondence = { v, n, letters: [...], replies: [...],
  // visits: { port: stops }, used: { key: count }, mood: { day, n }, quests: { id: { s: state, ... } } }. Tune: HOME, ACROSS, REPLIES, NEWS, MOOD.
  // -------------------------------------------------------------------
  const WW = 'db_the_widow_s_watch', FT = 'fair_tide', MOOD_CAP = 2;
  const read = function(n){ try { return !!(window.daybreakChapterRead && window.daybreakChapterRead(n)); } catch (e) { return false; } };
  const inAethon = function(){ try { return !!(window.daybreakInAethon && window.daybreakInAethon()); } catch (e) { return false; } };
  const esc = function(s){ return String(s == null ? '' : s).replace(/[&<>"]/g, function(c){ return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  const day = function(){ return Number(game.day) || 0; };

  const WRITERS = { san: { name: 'San' }, joel: { name: 'Joel' }, both: { name: 'San and Joel' } };
  const HOME_TO = { twins: { name: 'Vaeren and Joelle', icon: '🌊' }, joy: { name: 'Joy', icon: '🛡️' }, family: { name: 'the family at Fair Tide', icon: '🏮' } };
  const ACROSS_TO = { dsan: { name: 'San of Daybreak', icon: '🔮', writer: 'san' }, djoel: { name: 'Joel of Daybreak', icon: '🛡️', writer: 'joel' }, couple: { name: 'San and Joel of Daybreak', icon: '🌅', writer: 'both' } };
  const HOME_TOPICS = { safe: 'We’re safe', miss: 'Missing home', found: 'What we discovered', twins: 'A message for the twins', reply: 'Reply to a received letter' };
  const ACROSS_TOPICS = { home: 'We made it home', twins: 'The twins', journey: 'Your own journey', news: 'News from Fair Tide', learned: 'What we learned', reply: 'Reply to your letter' };

  // topic gates (chapters read) so a letter never says more than the player has read
  const HOME_GATE = { safe: 79, miss: 79, found: 79, twins: 79, reply: 79 };
  const ACROSS_GATE = { home: 150, twins: 150, journey: 150, news: 150, learned: 150, reply: 150 };
  const ACROSS_READ = { dsan: 130, djoel: 130, couple: 130 };   // the other couple has been met

  // ---- the letters' words ----
  // tiered: the highest chapter key that has been read
  function tiered(map){ let best = null; Object.keys(map).map(Number).sort(function(a, b){ return a - b; }).forEach(function(k){ if (read(k)) best = map[k]; }); return best || map[Object.keys(map).map(Number).sort(function(a, b){ return a - b; })[0]]; }
  const HOME_BODY = {
    safe: { 79: 'We are safe. The ship is sound, the crew is fed, and there is a lighthouse here kept by people who are kind about drawers.', 100: 'We are safe, and a little higher than before: a flooded counting-house behind us, a dry storehouse beside it, and a road going up towards a ridge.', 127: 'We are safe. We have been walking inland on a woodland trail, and the Crimson Tide waits for us at the inlet.', 130: 'We are safe, and we have met some travellers on the trail who were kind to us. We will tell you about them properly when we are home.' },
    miss: { 79: 'We miss home. We miss the harbour, the tide tables, and the sound of someone arguing about whose turn it is to set the table.', 111: 'We miss home. The ridge is beautiful, and the watcher up there keeps good records, but it is not the harbour.' },
    found: { 79: 'Here is what we have found: a way home recorded in the shield’s bearing, a lighthouse watch with a letter drawer, and a great deal of silver grass.', 100: 'Here is what we have found: a flooded counting-house, a storehouse above it that stays dry, and a road that climbs to a ridge.', 111: 'Here is what we have found: a watcher on a ridge with a book of readings, and a mark on old stone that Renn says is related to our pendants and nothing more.', 127: 'Here is what we have found: a woodland trail running inland from the inlet, with an old river crossing at the end of it.' },
    twins: { 79: 'Please tell the twins that we are thinking of them, that the second spoon was a very good idea, and that Soel has been told to behave.', 111: 'Please tell the twins that we think of them every day, that the second spoon is still the best idea we have heard here, and that Soel has not behaved.' }
  };
  const REPLY_ACK = { safe: 'We are glad all is as it should be at home.', miss: 'We were glad to be missed, and to miss you back.', found: 'We read what you wrote about the place twice.', twins: 'We were glad the message got through to the children.', reply: 'We are glad to be answered.' };
  const ACROSS_BODY = {
    home: 'We made it home. The ship came through safely, and the children were waiting on the quay with a drawing. The way we came back is a real one, and we have noted that we left a message about the drawer at Widow’s Watch, so you know where to look.',
    twins: 'We have two small children, Vaeren and Joelle. They are too little to ask about anyone yet, so we tell them about you anyway, and say you are very like us, only in different robes.',
    journey: 'We hope your road has been kind. We spoke of you on the way back, and wondered how far you went after the fork.',
    news: 'Some news from Fair Tide: the harbour is busy, the workshop has grown by another room, and somebody has started a second row of spoons.',
    learned: 'We wrote our findings down: the shield, the pendants and a mark on old stone. We do not know what any of it means, and we wrote that down too. If you have learned anything, we would like to hear it.',
    reply: 'Thank you for writing back. We read it at the harbour, twice, and we are keeping it with the others.'
  };
  const ACROSS_ACK = { home: 'It is good to be answered.', twins: 'We were glad to hear about the twins.', journey: 'We were glad to hear about the road.', news: 'We were glad of the news.', learned: 'We were glad to compare notes.', reply: 'We are glad to be answered.' };

  // ---- the replies (two of each, rotated) ----
  const REPLIES = {
    // Vaeren and Joelle are toddlers. They can read and understand San and Joel's letters, but they answer with DRAWINGS (as in the story chapters), and the
    // game describes each drawing, with a word from Joy added.
    twins: {
      safe: ['A drawing: a big blue boat with a great many sails, and two small figures waving from the quay. Underneath, in wobbly letters, “SAFE”.', 'A drawing of the sea, which is one long blue line, with a boat on it and a very large sun. Joelle has put a cat in the corner, just in case.'],
      miss: ['A drawing: the two chairs by the door, with a blanket on each. Someone has drawn a tiny face on each blanket, so that neither will be lonely.', 'A drawing of a house with every window lit, and four stick figures at the door, two of them very small and one holding a spoon. Beside it, an arrow pointing out to sea.'],
      found: ['A drawing of a lighthouse with a drawer in the middle, and a spoon inside the drawer. Joy has written underneath, “it is for letters, not spoons”. The spoon stays.', 'A drawing of tall silver grass, scribbled in grey, with two stick figures lost in it and one very large cat.'],
      twins: ['A drawing of two spoons, one big and one small, side by side. Both have faces.', 'A drawing of two stick figures holding hands, one of them very pleased with itself.'],
      reply: ['A drawing: a wall covered in papers, with an arrow to the newest one. In the corner, a thumbprint in what looks like jam.', 'A drawing of your letter, which is the best compliment a letter can get. It has a smile.']
    },
    joy: {
      safe: ['The harbour is well, and the children are fed, rested and very opinionated. Come home safe, and take the road slowly.', 'We are all well. The twins fight over one spoon at least once a day, which means everything is normal.'],
      miss: ['Home will be here. The kettle is on whenever you are.', 'We miss you as well. The twins point at your chairs at breakfast, and I answer as truthfully as I can.'],
      found: ['Thank you for telling us. I put your letter where the twins can see it, and read it out twice, with voices.', 'A great deal of silver grass, then. Joelle has already tried to eat the picture of it.'],
      twins: ['I read it to them over breakfast. Vaeren listened with great seriousness. Joelle clapped and wanted it again, in her own way.', 'They cannot say the words yet, but they know where your names are on the page, and they point.'],
      reply: ['Thank you. Keep writing, and do not worry about us.', 'I am keeping them all in order. You will have a stack to read when you are home.']
    },
    family: {
      safe: ['The whole house read it at once. The twins were not worried, as far as anyone can tell, because they were busy with a spoon.', 'Everyone here is glad. The kettle was on before the letter was finished.'],
      miss: ['We miss you too, all of us, and the harbour has been quieter for it.', 'Every one of us said it differently, and Joy wrote them all down.'],
      found: ['We marked it on the map in the harbour office, and one of the twins has drawn on it since.', 'We read it aloud. There were a great many questions, and Joy wrote them down for next time.'],
      twins: ['The message has been passed on, and returned with commentary.', 'The twins have eaten the corner of it, so please make the next one longer.'],
      reply: ['Thank you for writing back. We will keep the porch light on.', 'It was good to hear from you again. The table is set the same as ever.']
    },
    dsan: {
      home: ['I am glad you are home safe. It is odd and rather lovely to know that someone with my name is sitting at a harbour, reading this by lantern light.', 'We have not forgotten the crossing. I hope the shield is somewhere you can find it.'],
      twins: ['Twins. I hope they take after their father in the useful ways and their mother in the stubborn ones.', 'Tell them we said hello. A cat who is not yours is asleep on my feet as I write.'],
      journey: ['Our road has been long, and not always kind, but we are together and it goes on. I will not say more than that.', 'We went the way we meant to go. It is further than I expected, and I expect more.'],
      news: ['A second row of spoons is the best news I have had all week.', 'A harbour office that pins maps to its walls: I would like to see that.'],
      learned: ['What you learned sounds like what we learned: very little, written down carefully. Keep the list.', 'We found nothing that matches your mark, but we will look. If we do, we will write it down.'],
      reply: ['It is good to be answered. We will keep writing for as long as the drawer lets us.', 'Thank you for the second letter. Joel read it aloud twice, and refused to say which part he liked.']
    },
    djoel: {
      home: ['Good. A safe crossing is the only kind worth having.', 'Home is where the tide table is right. I am glad you found yours.'],
      twins: ['Two spoons, you said. Sensible.', 'Tell them there is a man with a shield who thinks they are in good hands.'],
      journey: ['We are walking. That is most of it.', 'The shield is heavy and the road is long. Both are as expected.'],
      news: ['A mended mooring post is better news than most I hear.', 'Spoons, a workshop, a harbour. It sounds like a place worth coming home to.'],
      learned: ['Write down what you do not know as carefully as what you do. We have started doing it.', 'No answers on our side, but I will keep your list beside ours.'],
      reply: ['Thank you. I will say little, but I read it all.', 'It was good to hear from you. Keep it short next time, or do not.']
    },
    couple: {
      home: ['We read your note in the drawer together, and decided we were glad of it. Welcome home.', 'You made it. We hoped you would, and now we know.'],
      twins: ['Please give the twins our regards. We have not met them, but we have heard a great deal.', 'Children who set a second spoon on principle: we are fond of them already.'],
      journey: ['Our road is ours, and we are walking it together. We will tell you more when we know more.', 'It has been long and strange. We are well.'],
      news: ['Thank you for the harbour news. We read it aloud to one another, with voices.', 'Your Fair Tide sounds like a place with its own weather. We are glad of it.'],
      learned: ['Your findings and ours sit side by side, and neither explains the other. That seems right.', 'We have added a page to our own list in your honour.'],
      reply: ['It is good to be answered. We will write again when the road lets us.', 'Another letter, and another reason to look at the drawer. Thank you.']
    }
  };
  // the first exchange: it only says the drawer works, and does not say how
  const FIRST_REPLY = {
    dsan: 'We found your packet in the drawer at Widow’s Watch, folded in with a note about where to look. We do not know how a drawer on your side can be a drawer on ours, only that it is the same drawer, and that it works. San to San: thank you for writing.',
    djoel: 'The packet was in the drawer. I do not know how, and have decided not to ask. It works, and I am glad of it.',
    couple: 'We found your packet in the drawer at Widow’s Watch. We do not know how it got there, only that the drawer is the same drawer. It works, and we will look whenever we pass. Thank you for writing.'
  };
  // The twins' own notes end with what the little ones did (told by Joy), not with harbour news.
  const KID_NEWS = [
    'They splashed in every puddle today, and one boot is still missing.',
    'There is a new row of spoons in the workshop, and Joelle has counted them to three, over and over.',
    'A gull sat on the harbour office roof all morning, and both of them waved at it.',
    'Vaeren has learned a new word, which is “no”, and is using it on everything.',
    'Joelle fell asleep on the porch in the sun with a spoon in each hand.',
    'They each carried one apple to the quay, which took a long time.'
  ];
  // Fair Tide news, added to the end of a letter home. Each line is told by one voice, so a line that talks ABOUT the twins is never put in a reply FROM the twins,
  // and no two recent replies end alike (see newsFor).
  const NEWS = [
    { t: 'The mooring post that came loose is mended, and the twins have decided it was never crooked.', about: 'twins' },
    { t: 'The workshop has a new shelf, and somehow a new row of spoons.' },
    { t: 'The harbour office has pinned your last map to the wall.' },
    { t: 'It rained all week, and the twins were very pleased about it.', about: 'twins' },
    { t: 'The blanket by the door is exactly where it was left.' },
    { t: 'The lamp at the end of the quay was lit early twice this week, and nobody will say who did it.' },
    { t: 'Someone left a basket of apples on the porch with a note that said only “for the crew”.' },
    { t: 'A gull has taken to sitting on the harbour office roof every morning, and the clerk has stopped shooing it.' },
    { t: 'The market had a second row of pears, and a third row of arguments about them.' },
    { t: 'The washing line behind the workshop has gone up again, and so far it holds.' }
  ];
  function newsFor(to){
    const c = C(), pool = to === 'twins' ? KID_NEWS.map(function(t){ return { t: t }; }) : NEWS.filter(function(n){ return !(to === 'twins' && n.about === 'twins'); });
    const recent = Array.isArray(c.recentNews) ? c.recentNews : (c.recentNews = []);
    const start = (c.used.newsN = (c.used.newsN || 0) + 1) - 1;
    let pick = null;
    for (let k = 0; k < pool.length && !pick; k++) { const n = pool[(start + k) % pool.length]; if (recent.indexOf(n.t) === -1) pick = n; }
    if (!pick) pick = pool[start % pool.length];
    recent.push(pick.t); while (recent.length > 4) recent.shift();
    return pick.t;
  }
  window.CORRESPONDENCE_DATA = { writers: WRITERS, homeTo: HOME_TO, acrossTo: ACROSS_TO, homeTopics: HOME_TOPICS, acrossTopics: ACROSS_TOPICS };

  // ---- state ----
  function C(){
    let c = game.correspondence;
    if (!c || typeof c !== 'object') c = game.correspondence = { v: 1, n: 0, letters: [], replies: [], visits: {}, used: {}, mood: { day: -1, n: 0 }, quests: {} };
    if (!Array.isArray(c.letters)) c.letters = []; if (!Array.isArray(c.replies)) c.replies = []; if (!c.visits) c.visits = {}; if (!c.used) c.used = {}; if (!c.mood) c.mood = { day: -1, n: 0 }; if (!c.quests) c.quests = {};
    if (!c.toddlers) {   // replies that were written as if the toddlers had written them become drawings, with a word from Joy
      c.toddlers = 1;
      try { c.replies.forEach(function(r){ const set = r.kind === 'home' && r.from === 'twins' && REPLIES.twins[r.topic]; if (set) r.text = set[r.id % set.length] + ' Joy adds: ' + KID_NEWS[r.id % KID_NEWS.length]; }); } catch (e) {}
    }
    return c;
  }
  window.correspondenceState = C;
  const save = function(){ try { if (typeof saveGameQuiet === 'function') saveGameQuiet(); } catch (e) {} };
  const byId = function(id){ return C().letters.find(function(l){ return l.id === id; }); };
  const replyById = function(id){ return C().replies.find(function(r){ return r.id === id; }); };

  // ---- who can write what, and when ----
  const twinsAboard = function(){ try { return !!(window.daybreakTwinsAboard && window.daybreakTwinsAboard()); } catch (e) { return false; } };
  function writerOk(kind, w){ return !!WRITERS[w]; }
  function recipients(kind, writer){
    if (kind === 'home') return Object.keys(HOME_TO).filter(function(k){ return !(k === 'twins' && twinsAboard()); });   // on the second expedition the twins are with the crew, not at Fair Tide
    return Object.keys(ACROSS_TO).filter(function(k){ return ACROSS_TO[k].writer === writer && read(ACROSS_READ[k]); });
  }
  function unanswered(kind, to){
    return C().replies.filter(function(r){ return r.kind === kind && r.state === 'inbox' && !r.unread && !r.answered && (!to || r.from === to); });
  }
  function topicsFor(kind, to){
    const gate = kind === 'home' ? HOME_GATE : ACROSS_GATE, labels = kind === 'home' ? HOME_TOPICS : ACROSS_TOPICS, out = [];
    Object.keys(labels).forEach(function(t){
      if (!read(gate[t])) return;
      if (kind === 'home' && t === 'twins' && (to === 'twins' || twinsAboard())) return;                 // the twins are the recipient already
      if (kind === 'across' && t === 'journey' && !read(140)) return;                  // the road after the fork has to have been walked
      if (kind === 'across' && t === 'learned' && !read(142)) return;                  // the findings have to have been written
      if (t === 'reply' && !unanswered(kind, to).length) return;
      out.push(t);
    });
    return out;
  }
  function availability(kind){
    if (kind === 'home') return inAethon() && read(79) ? { ok: true } : { ok: false, why: 'Letters home are written in Aethon, from chapter 079.' };
    return !inAethon() && read(150) ? { ok: true } : { ok: false, why: 'Letters across worlds are written at Fair Tide, once chapter 150 is read.' };
  }
  window.correspondenceAvailable = availability;
  window.correspondenceTopics = topicsFor;
  window.correspondenceRecipients = recipients;

  // ---- composing ----
  // A letter to the twins is short and plain: they can read and understand it, and they answer with a drawing.
  const TWIN_BODY = {
    safe: 'We are safe! The ship is big, the sea is big, and there is a lighthouse here with a drawer for letters. We are looking after each other.',
    miss: 'We miss you! We miss the harbour, and the table, and the spoons. We are coming home, and we will tell you everything.',
    found: 'We found a lighthouse with a drawer, and silver grass that goes on and on. Joel says it was very big. Perhaps you can draw it for us.',
    reply: 'Thank you for the drawing! We love it, and we are keeping it. We will write again soon.'
  };
  function compose(l){
    const w = l.writer, whoName = WRITERS[w].name;
    const toName = l.kind === 'home' ? HOME_TO[l.to].name : ACROSS_TO[l.to].name;
    let greet = l.to === 'family' ? 'Dear everyone at Fair Tide,' : 'Dear ' + toName + ',';
    if (l.kind === 'across') greet = l.to === 'couple' ? 'Dear San and Joel,' : (l.to === 'dsan' ? 'Dear San,' : 'Joel,');
    let body;
    if (l.topic === 'reply') {
      const re = replyById(l.re), ack = re ? ((l.kind === 'home' ? REPLY_ACK : ACROSS_ACK)[re.topic] || '') : '';
      body = (l.kind === 'home' && l.to === 'twins') ? TWIN_BODY.reply : (l.kind === 'home' ? 'Thank you for writing back. ' + ack + ' We will write again as soon as we can.' : ACROSS_BODY.reply + ' ' + ack);
    } else body = (l.kind === 'home' && l.to === 'twins' && TWIN_BODY[l.topic]) ? TWIN_BODY[l.topic] : (l.kind === 'home' ? tiered(HOME_BODY[l.topic]) : ACROSS_BODY[l.topic]);
    let sign;
    if (l.kind === 'home') sign = w === 'san' ? 'With love, San' : w === 'joel' ? 'Love, Joel (and Soel, who has stepped on this)' : 'With love, San and Joel (and Soel, who has stepped on this)';
    else sign = w === 'san' ? 'San' : w === 'joel' ? 'Joel' : 'San and Joel';
    if (l.kind === 'home' && w !== 'san' && l.topic === 'found') body += ' (Joel adds: it was very big.)';
    if (l.kind === 'home' && w === 'joel' && l.topic === 'twins') body += ' I would also like it noted that the larger spoon was my idea.';
    return greet + '\n\n' + body + '\n\n' + sign;
  }
  window.correspondenceCompose = compose;

  // ---- creating, saving and sealing ----
  function validate(d){
    if (!writerOk(d.kind, d.writer)) return 'That writer is not available.';
    if (recipients(d.kind, d.writer).indexOf(d.to) === -1) return 'That recipient is not available for this writer.';
    if (topicsFor(d.kind, d.to).indexOf(d.topic) === -1) return 'That topic is not open yet.';
    if (d.topic === 'reply' && !replyById(d.re)) return 'There is no letter to answer.';
    return '';
  }
  function saveDraft(d){
    const err = validate(d); if (err) return null;
    const c = C(); let l = d.id ? byId(d.id) : null;
    if (!l) { l = { id: ++c.n, kind: d.kind, status: 'draft' }; c.letters.push(l); }
    if (l.status !== 'draft') return l;
    l.writer = d.writer; l.to = d.to; l.topic = d.topic; l.re = d.re || null; l.day = day();
    save(); return l;
  }
  function seal(d){
    const av = availability(d.kind); if (!av.ok) { toast(av.why, 3600); return null; }
    const err = validate(d); if (err) { toast(err, 3000); return null; }
    const c = C(), open = c.letters.filter(function(l){ return l.kind === d.kind && l.to === d.to && (l.status === 'sealed' || l.status === 'posted'); }).length;
    if (open >= 3) { toast('✉️ Three letters to them are already on their way. Wait for a reply first.', 3600); return null; }
    let l = d.id ? byId(d.id) : null;
    if (!l) { l = { id: ++c.n, kind: d.kind }; c.letters.push(l); }
    l.writer = d.writer; l.to = d.to; l.topic = d.topic; l.re = d.re || null; l.day = day(); l.status = 'sealed'; l.sealedDay = day();
    l.text = compose(l);
    if (l.topic === 'reply') { const r = replyById(l.re); if (r) r.answered = true; }
    if (d.kind === 'across' && !c.letters.some(function(x){ return x.kind === 'across' && x.first; })) l.first = true;   // the first exchange
    try { QUESTS.forEach(function(q){ if (q.type === 'letter' && q.topic && d.kind === 'across' && d.topic === q.topic && qs(q.id) === 'accepted' && !c.letters.some(function(x){ return x.quest === q.id; })) { l.quest = q.id; qset(q.id, 'outbound'); } }); } catch (e) {}
    save();
    if (typeof logEvent === 'function') logEvent('✉️ A letter to ' + (l.kind === 'home' ? HOME_TO[l.to].name : ACROSS_TO[l.to].name) + ' is sealed and waits in the packet.', 'neutral');
    return l;
  }
  window.correspondenceSeal = function(d){ return seal(d); };
  window.correspondenceSaveDraft = function(d){ return saveDraft(d); };

  // ---- the writing modal ----
  const ui = {};
  function modal(title, html, btns){ if (typeof showModal === 'function') showModal(title, html, btns); }
  window.correspondenceWrite = function(kind){
    const av = availability(kind); if (!av.ok) { if (typeof toast === 'function') toast('✉️ ' + av.why, 3600); return; }
    step1({ kind: kind });
  };
  function step1(d){
    const btns = Object.keys(WRITERS).map(function(w){ return { text: WRITERS[w].name, action: function(){ closeModal(); d.writer = w; step2(d); } }; });
    btns.push({ text: 'Cancel', action: closeModal });
    modal('✍️ Who is writing?', sceneHtml(d.kind) + '<p style="line-height:1.5;margin:0;">' + (d.kind === 'home' ? 'A letter home, from Aethon.' : 'A letter across worlds, from Fair Tide.') + '</p>', btns);
  }
  function step2(d){
    const ids = recipients(d.kind, d.writer);
    if (!ids.length) { modal('✍️ No one to write to yet', '<p style="line-height:1.5;margin:0;">There is no one this writer can write to yet. The other couple has to have been met first.</p>', [{ text: 'Back', action: function(){ closeModal(); step1(d); } }]); return; }
    const btns = ids.map(function(to){ const t = d.kind === 'home' ? HOME_TO[to] : ACROSS_TO[to]; return { text: t.icon + ' ' + t.name, action: function(){ closeModal(); d.to = to; step3(d); } }; });
    btns.push({ text: 'Back', action: function(){ closeModal(); step1(d); } }, { text: 'Cancel', action: closeModal });
    modal('✍️ Writing as ' + WRITERS[d.writer].name, '<p style="line-height:1.5;margin:0;">Who is the letter for?</p>', btns);
  }
  function step3(d){
    const ts = topicsFor(d.kind, d.to), labels = d.kind === 'home' ? HOME_TOPICS : ACROSS_TOPICS;
    const btns = ts.map(function(t){ return { text: labels[t], action: function(){ closeModal(); d.topic = t; d.re = null; if (t === 'reply') return pickReply(d); step4(d); } }; });
    btns.push({ text: 'Back', action: function(){ closeModal(); step2(d); } }, { text: 'Cancel', action: closeModal });
    modal('✍️ What is it about?', '<p style="line-height:1.5;margin:0;">Topics open as the chapters are read.</p>', btns);
  }
  function pickReply(d){
    const list = unanswered(d.kind, d.to);
    const btns = list.slice(0, 4).map(function(r){ return { text: 'Answer: ' + (d.kind === 'home' ? HOME_TOPICS : ACROSS_TOPICS)[r.topic], action: function(){ closeModal(); d.re = r.id; step4(d); } }; });
    btns.push({ text: 'Back', action: function(){ closeModal(); step3(d); } });
    modal('✍️ Which letter?', '<p style="line-height:1.5;margin:0;">Choose the letter you are answering.</p>', btns);
  }
  function step4(d){
    const err = validate(d); if (err) { toast(err, 3000); return; }
    const tmp = { kind: d.kind, writer: d.writer, to: d.to, topic: d.topic, re: d.re }, text = compose(tmp);
    const btns = [{ text: '✉️ Seal Letter', action: function(){ closeModal(); const l = seal(d); if (l) { sealedNote(l); refresh(); } } },
      { text: '📝 Save Draft', action: function(){ closeModal(); const l = saveDraft(d); if (l && typeof toast === 'function') toast('📝 Draft saved. Find it in the journal.', 2800); refresh(); } },
      { text: 'Back', action: function(){ closeModal(); step3(d); } }, { text: 'Cancel', action: closeModal }];
    modal('✉️ Preview', '<p style="white-space:pre-line;line-height:1.5;margin:0 0 8px;">' + esc(text) + '</p>', btns);
  }
  function sealedNote(l){
    const where = l.kind === 'home' ? (read(90) ? 'It is posted at Widow’s Watch.' : 'It waits in a sealed packet until the drawer at Widow’s Watch is set up, or until the crew carry it home.') : 'It is queued at Fair Tide, and is left in the drawer at Widow’s Watch on your next stop there.';
    if (typeof toast === 'function') toast('✉️ Sealed. ' + where, 4200);
  }
  // reopen a draft from the journal
  window.correspondenceOpenDraft = function(id){
    const l = byId(id); if (!l || l.status !== 'draft') return;
    closeModal(); const av = availability(l.kind);
    const d = { id: l.id, kind: l.kind, writer: l.writer, to: l.to, topic: l.topic, re: l.re };
    const err = validate(d);
    if (err) { modal('✉️ Draft', '<p style="line-height:1.5;margin:0;">' + esc(err) + '</p>', [{ text: 'Close', action: closeModal }]); return; }
    if (!av.ok) { modal('✉️ Draft', '<p style="line-height:1.5;margin:0;">' + esc(av.why) + ' The draft is kept.</p>', [{ text: 'Close', action: closeModal }]); return; }
    step4(d);
  };
  window.correspondenceDeleteDraft = function(id){ const c = C(); const i = c.letters.findIndex(function(l){ return l.id === id && l.status === 'draft'; }); if (i >= 0) { c.letters.splice(i, 1); save(); } journal('drafts'); };

  // ---- posting, collecting, and arrivals ----
  const sealed = function(){ return C().letters.filter(function(l){ return l.status === 'sealed'; }); };
  const drawer = function(){ return C().replies.filter(function(r){ return r.state === 'drawer'; }); };
  const inboxUnread = function(){ return C().replies.filter(function(r){ return r.state === 'inbox' && r.unread; }); };
  function atStop(){ return inAethon() && game.location === WW && read(90); }
  window.correspondencePostCollect = function(){
    if (!atStop()) { if (typeof toast === 'function') toast('📮 Letters are posted and collected at Widow’s Watch, once the drawer is set up.', 3600); return { posted: 0, collected: 0 }; }
    const c = C(), v = (c.visits[WW] || 0);
    const toPost = sealed(); toPost.forEach(function(l){ l.status = 'posted'; l.postedVisit = v; l.postedDay = day(); });
    const got = drawer(); got.forEach(function(r){ r.state = 'inbox'; r.unread = true; });
    save();
    if (toPost.length && typeof logEvent === 'function') logEvent('📮 ' + toPost.length + ' letter' + (toPost.length === 1 ? '' : 's') + ' left in the drawer at Widow’s Watch.', 'good');
    if (got.length) notify(got.length);
    if (typeof toast === 'function' && toPost.length) toast('📮 ' + toPost.length + ' letter' + (toPost.length === 1 ? '' : 's') + ' left in the drawer. They count as received on a later stop.', 4200);
    refresh();
    return { posted: toPost.length, collected: got.length };
  };
  function pickReplyText(l){
    const c = C(), key = l.to + ':' + l.topic, set = (REPLIES[l.to] || {})[l.topic] || ['A short note, folded small.'];
    c.used[key] = (c.used[key] || 0) + 1;
    let t = set[(c.used[key] - 1) % set.length];
    if (l.kind === 'home') t += (l.to === 'twins' ? ' Joy adds: ' : ' ') + newsFor(l.to);
    return t;
  }
  function makeReply(l, state){
    const c = C(), r = { id: ++c.n, kind: l.kind, re: l.id, from: l.to, topic: l.topic, state: state, unread: true, day: day() };
    r.text = (l.first && l.kind === 'across') ? FIRST_REPLY[l.to] : pickReplyText(l);
    r.first = !!(l.first && l.kind === 'across');
    l.status = 'received'; l.receivedDay = day(); l.replyId = r.id;
    c.replies.push(r); return r;
  }
  function onArrive(portId){
    const c = C(); c.visits[portId] = (c.visits[portId] || 0) + 1;
    let made = 0, hand = 0;
    if (portId === FT) {
      // a sealed packet carried home by hand is delivered, and the answer is at the desk
      c.letters.filter(function(l){ return l.kind === 'home' && l.status === 'sealed'; }).forEach(function(l){ const r = makeReply(l, 'inbox'); r.byHand = true; made++; hand++; });
    }
    if (portId === WW) {
      // the packet left in the drawer on an earlier stop has been taken, and the answer is in the drawer
      c.letters.filter(function(l){ return l.status === 'posted' && (c.visits[WW] || 0) > (l.postedVisit || 0); }).forEach(function(l){ makeReply(l, 'drawer'); made++; });
    }
    questsOnArrive(portId);
    if (made) save();
    if (hand) notify(hand);
    else if (made) notifyQuiet('📮 The packet has been taken from the drawer, and a reply is waiting there.');
  }
  const oldArrive = window.triggerArrivalStory;
  if (typeof oldArrive === 'function') window.triggerArrivalStory = function(portId){
    const out = oldArrive.apply(this, arguments);
    try { onArrive(portId); } catch (e) { if (window.console) console.warn('correspondence arrive', e); }
    return out;
  };
  if (typeof triggerArrivalStory !== 'undefined') { try { triggerArrivalStory = window.triggerArrivalStory; } catch (e) {} }

  // ---- gentle notices (never during a fight or a voyage) ----
  let queued = [];
  const busy = function(){ try { if (game.inCombat && !game.combatResolved) return true; const v = document.getElementById('voyageScreen'); return !!(v && v.classList.contains('active')); } catch (e) { return false; } };
  function notifyQuiet(text){ queued.push(text); flush(); }
  function notify(n){ queued.push('✉️ ' + n + ' new repl' + (n === 1 ? 'y' : 'ies') + ' in the journal.'); flush(); }
  function flush(){ if (!queued.length || busy()) return; const t = queued.join(' '); queued = []; if (typeof toast === 'function') toast(t, 4200); }
  const oldUpdate = window.updateUI;
  if (typeof oldUpdate === 'function') window.updateUI = function(){ const r = oldUpdate.apply(this, arguments); try { if (read(150) && game.correspondence) questsRefresh(); flush(); } catch (e) {} return r; };
  window.correspondenceQueued = function(){ return queued.slice(); };

  // ---- reading ----
  function addMood(){
    const m = C().mood;
    if (m.day !== day()) { m.day = day(); m.n = 0; }
    if (m.n >= MOOD_CAP) return false;
    m.n++; if (typeof window.addFairTideMood === 'function') window.addFairTideMood(1); return true;
  }
  const parchment = function(t, drawing){ try { injectCss(); } catch (e) {} return '<div class="ct-parchment" style="white-space:pre-line;' + (drawing ? 'font-style:italic;' : '') + '">' + esc(t) + '</div>'; };
  const reduced = function(){ return document.documentElement.getAttribute('data-motion') === 'reduce'; };
  const fromCounterpart = function(r){ return !!ACROSS_TO[r.from] && read(150); };
  let sceneTok = 0;
  // the counterpart view: the other San and Joel in Aethon with your letter between them. Plays once per letter, can be skipped, and replayed from the letter.
  function sceneStep(r){
    const tok = ++sceneTok, who = r.kind === 'offer' ? 'a letter' : 'a reply';
    const btns = [{ text: 'Skip', action: function(){ sceneTok++; letterStep(r); } }, { text: 'Replay', action: function(){ sceneTok++; sceneStep(r); } }];
    modal('🌅 Meanwhile, in Aethon', sceneHtml('counter', true) + '<p style="font-size:.8rem;opacity:.8;margin:0;">San and Joel of Daybreak have ' + who + ' between them.' + (reduced() ? ' Press Skip to read it.' : '') + '</p>', btns);
    if (!reduced()) setTimeout(function(){ if (sceneTok === tok && document.querySelector('#modalText .ct-corr-scene.once')) { sceneTok++; letterStep(r); } }, 7600);
  }
  function letterStep(r, note){
    const p = person(r), q = r.kind === 'offer' ? QBY[r.quest] : null, btns = [];
    let foot = '';
    if (q) {
      const s = qs(q.id), rec = qrec(q.id);
      if (s === 'available') { btns.push({ text: 'Accept', action: function(){ closeModal(); const x = questDo('accept', q.id); if (x.ok) { refresh(); if (x.state === 'completed') { modal('✉️ ' + q.title, '<p style="margin:0;line-height:1.5;">Already done: the reply you read counts. +' + (qrec(q.id).gold || q.gold) + ' gold.</p>', [{ text: 'Close', action: closeModal }]); } else modal('📌 Request accepted', objectiveHtml(q, true), [{ text: 'Journal', action: function(){ closeModal(); journal('inbox'); } }, { text: 'Close', action: closeModal }]); } } }, { text: 'Decline', action: function(){ closeModal(); questDo('decline', q.id); refresh(); journal('inbox'); } }); foot = '<div style="font-size:.76rem;opacity:.75;margin-top:8px;">🎁 Preview: +' + goldFor(q) + ' gold, +' + q.mood + ' Fair Tide Mood, once. Declining costs nothing.</div>' + (q.where ? '<div style="font-size:.76rem;opacity:.75;">📍 ' + esc(q.whereName) + ', Aethon · 📦 ' + esc(questRequired(q)) + '</div>' : ''); }
      else if (s === 'declined') { btns.push({ text: 'Reconsider', action: function(){ closeModal(); questDo('reconsider', q.id); refresh(); letterStep(r); } }); foot = '<div style="font-size:.76rem;opacity:.75;margin-top:8px;">Declined. No cost.</div>'; }
      else if (s === 'completed') foot = '<div style="font-size:.76rem;opacity:.75;margin-top:8px;">✓ Completed. Nothing more to claim.</div>';
      else foot = objectiveHtml(q);
    } else if (note) foot = '<div style="font-size:.76rem;opacity:.7;margin-top:8px;">' + note + '</div>';
    if (fromCounterpart(r)) btns.push({ text: 'Replay scene', action: function(){ sceneStep(r); } });
    btns.push({ text: 'Journal', action: function(){ closeModal(); journal('inbox'); } }, { text: 'Close', action: closeModal });
    modal(isDrawing(r) ? '✏️ A drawing from ' + p.name : '✉️ From ' + p.name, parchment(r.text, isDrawing(r)) + foot, btns);
  }
  window.correspondenceRead = function(id){
    const r = replyById(id); if (!r || r.state !== 'inbox') return false;
    const first = r.unread; r.unread = false; save();   // saved before the reward
    let reward = false; if (first && r.kind !== 'offer') reward = addMood(); save();
    const from = person(r);
    if (first && r.kind !== 'offer' && typeof logEvent === 'function') logEvent('✉️ A reply from ' + from.name + ' is read.' + (reward ? ' +1 Fair Tide Mood.' : ''), 'good');
    const note = (r.first ? 'The first reply: the drawer works. ' : '') + (first ? (reward ? '+1 Fair Tide Mood' : 'Nothing more today') : 'Re-reading a letter changes nothing.');
    if (first) questsAfterRead(r);
    refresh();   // before the letter opens, so a hub popup can never cover it
    if (fromCounterpart(r) && !r.sceneSeen) { r.sceneSeen = true; save(); sceneStep(r); }
    else letterStep(r, r.kind === 'offer' ? '' : note);
    return true;
  };
  window.correspondenceReread = function(id){
    const l = byId(id); if (!l) return;
    modal('✉️ Sent letter', '<p style="white-space:pre-line;line-height:1.5;margin:0;">' + esc(l.text || compose(l)) + '</p>', [{ text: 'Back', action: function(){ closeModal(); journal('sent'); } }, { text: 'Close', action: closeModal }]);
  };

  // ---- the scene: a 16:9 picture with a slow drift, a lantern glow and a little ambient light (CSS only) ----
  const SCENES = { home: 'assets/correspondence/DMCT-Correspondence-01-Letters-Home.webp', across: 'assets/correspondence/DMCT-Correspondence-02-Letters-Across-Worlds.webp', counter: 'assets/correspondence/DMCT-Correspondence-03-A-Reply-from-Aethon.webp' };
  function sceneFor(kind){
    // the letters-home picture belongs to Aethon before the homecoming; the across-worlds one to Fair Tide after the first expedition
    if (kind === 'home') return (inAethon() && !read(149)) ? 'home' : '';
    if (kind === 'across') return (!inAethon() && read(150)) ? 'across' : '';
    if (kind === 'counter') return read(150) ? 'counter' : '';   // Aethon, the other San and Joel with the letter between them
    return inAethon() ? sceneFor('home') : sceneFor('across');
  }
  function injectCss(){
    if (document.getElementById('ctCorrCss')) return;
    const st = document.createElement('style'); st.id = 'ctCorrCss';
    st.textContent = '.ct-corr-scene{position:relative;width:100%;aspect-ratio:16/9;overflow:hidden;border-radius:10px;margin:0 0 10px;background:#1b1410}' +
      '.ct-corr-scene img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;transform-origin:62% 58%;animation:ctCorrDrift 8s ease-in-out infinite alternate}' +
      '.ct-corr-scene .glow{position:absolute;left:91%;top:68%;width:34%;height:44%;transform:translate(-50%,-50%);background:radial-gradient(circle,rgba(255,196,110,.55),rgba(255,160,70,0) 68%);mix-blend-mode:screen;pointer-events:none;animation:ctCorrGlow 4s ease-in-out infinite alternate}' +
      '.ct-corr-scene .amb{position:absolute;inset:0;background:linear-gradient(115deg,rgba(255,214,150,.0) 20%,rgba(255,214,150,.16) 50%,rgba(255,214,150,0) 80%);mix-blend-mode:screen;pointer-events:none;animation:ctCorrAmb 10s ease-in-out infinite alternate}' +
      '.ct-corr-scene[data-scene="across"] .glow{left:93%;top:62%}.ct-corr-scene[data-scene="quest"] .glow{left:10%;top:72%}' +
      '.ct-corr-scene.once img{animation:ctCorrOnce 7.5s ease-out 1 forwards}.ct-corr-scene.once .glow{animation:ctCorrGlow 2.5s ease-in-out 3 alternate forwards}' +
      '.ct-parchment{background:linear-gradient(#f1e3bd,#e6d3a0);color:#3a2a14;border:1px solid #b79a5e;border-radius:6px;padding:14px 16px;line-height:1.55;font-family:Georgia,"Times New Roman",serif;box-shadow:inset 0 0 18px rgba(120,84,30,.25)}' +
      '@keyframes ctCorrOnce{from{transform:scale(1.0)}to{transform:scale(1.09) translate(-1%,-.5%)}}' +
      '@keyframes ctCorrDrift{from{transform:scale(1.02) translate(0,0)}to{transform:scale(1.08) translate(-1.2%,-.6%)}}' +
      '@keyframes ctCorrGlow{from{opacity:.35}to{opacity:.8}}' +
      '@keyframes ctCorrAmb{from{opacity:.25;transform:translateX(-4%)}to{opacity:.9;transform:translateX(4%)}}' +
      'html[data-motion="reduce"] .ct-corr-scene img,html[data-motion="reduce"] .ct-corr-scene .glow,html[data-motion="reduce"] .ct-corr-scene .amb{animation:none!important}' +
      'html[data-motion="reduce"] .ct-corr-scene .amb{opacity:.4}';
    (document.head || document.documentElement).appendChild(st);
  }
  function sceneHtml(kind, once){
    const which = (kind === 'home' || kind === 'across' || kind === 'counter') ? sceneFor(kind) : sceneFor();
    if (!which) return '';
    try { injectCss(); } catch (e) {}
    return '<div class="ct-corr-scene' + (once ? ' once' : '') + '" data-scene="' + which + '"><img src="' + SCENES[which] + '" alt="" decoding="async" onerror="var p=this.parentNode;if(p)p.remove()"><span class="glow"></span><span class="amb"></span></div>';
  }
  window.correspondenceScene = function(kind){ return sceneHtml(kind); };

  // ---- the quest chain (optional; outside the comic progression) ----
  // A quest is DATA (see QUESTS): an authored letter, a type, and what it asks. States: locked -> available (its letter is in the Inbox) -> accepted -> outbound
  // (the crew are in Aethon with the work) -> fulfilled -> completed (reported at Fair Tide). declined is a side step that can be reconsidered. The next letter
  // is delivered only when the quest before it is completed. Types: letter (write across, read the reply), deliver (hand cargo over at a place), gather (hold cargo,
  // report it), travel (arrive at a place), investigate (look at a place), combat (win an existing Daybreak raid or area boss). More requests are one more entry,
  // added here or at run time with correspondenceQuests.register(def).
  const QUESTS = [
    { id: 'q1', type: 'letter', title: 'A Letter Across Worlds', from: 'joy', gate: function(){ return read(150); },
      offer: 'Dear San and Joel,\n\nI have kept your first letter flat inside a book, and I have been thinking about the people who answered it. You have written home from Aethon. Now write the other way: to San and Joel of Daybreak, across the water that is not water. You do not have to say it well. You only have to say it.\n\nWrite to either of them, or to both, and find out whether the drawer answers.\n\nJoy',
      obj: 'Write a letter across worlds from the Correspondence Desk, and read the reply.', gold: 400, mood: 2 },
    { id: 'q2', type: 'deliver', title: 'Something from Home', from: 'dsan',
      offer: 'To the Crimson Tide,\n\nThe nights at the Ridge Waystation have turned, and the keeper there will not ask for anything. Two felt blankets and two measures of lamp oil would settle it. I would send for them myself, but the road is long and your hold is closer to the things that are made well.\n\nHand them over in person if you can, and tell Fair Tide how the waystation looked.\n\nSan',
      obj: 'Carry 2 felt blankets and 2 lamp oil to the Ridge Waystation in Aethon and hand them over, then report at Fair Tide.',
      where: 'db_the_ridge_waystation', whereName: 'Ridge Waystation', goods: { felt_blankets: 2, lamp_oil: 2 }, act: 'Hand over the supplies', gold: 400, mood: 2,
      actText: 'The keeper takes the blankets, weighs the oil in one hand and sets everything by the stove with a tag that reads Daybreak’s San. “It will be here when they come through. We do not lose things.”',
      done: 'The waystation is warm, and the other San will hear of it.' },
    { id: 'q3', type: 'investigate', title: 'A Road Worth Revisiting', from: 'djoel',
      offer: 'To the Crimson Tide,\n\nThe Woodland Crossing is on my mind. We passed it quickly the first time, and I would like a second pair of eyes on it: the boards, the water, who has been using it. Not a fight. A look.\n\nTell Fair Tide what you see, and I will read it in your next letter.\n\nJoel',
      obj: 'Look over the Woodland Crossing in Aethon, then bring what you found back to Fair Tide.',
      where: 'db_the_woodland_crossing', whereName: 'Woodland Crossing', act: 'Investigate the crossing', gold: 500, mood: 2,
      actText: 'The boards are weathered but sound. Short stakes mark the firm path through the mud, and the rope rail has been re-tied by someone careful. Nobody is in sight. You note the stakes, the rope and the line the water has left on the posts.',
      done: 'The notes go on the chart table. The road is kept, and now Joel will know it.' },
    { id: 'q4', type: 'letter', title: 'The Next Letter', from: 'couple', topic: 'learned',
      offer: 'To the Crimson Tide,\n\nThere is more to say than one letter holds, and we would like to hear what you have learned: about the crossing, about the road, about us. Write it down plainly. We will answer.\n\nSan and Joel',
      obj: 'Write a letter across worlds about “What we learned”, then read the reply.', gold: 500, mood: 2 }
  ];
  const QBY = {}; QUESTS.forEach(function(q){ QBY[q.id] = q; });
  const isDrawing = function(r){ return r.from === 'twins' && r.kind === 'home'; };
  const person = function(r){ return HOME_TO[r.from] || ACROSS_TO[r.from] || { name: 'Someone', icon: '✉️' }; };
  const qs = function(id){ const q = C().quests[id]; return (q && q.s) || 'locked'; };
  const qrec = function(id){ const c = C(); if (!c.quests[id]) c.quests[id] = {}; return c.quests[id]; };
  const qset = function(id, s){ qrec(id).s = s; };
  const goodName = function(g){ try { return (GOODS[g] && GOODS[g].name) || g; } catch (e) { return g; } };
  const haveGood = function(g){ return Number(((game.cargo || {})[g]) || 0); };
  const hasGoods = function(goods){ return Object.keys(goods || {}).every(function(g){ return haveGood(g) >= goods[g]; }); };
  function takeGoods(goods){
    if (!hasGoods(goods)) return false;
    Object.keys(goods).forEach(function(g){ game.cargo[g] -= goods[g]; game.cargoUsed = Math.max(0, (Number(game.cargoUsed) || 0) - ((GOODS[g] && GOODS[g].weight) || 1) * goods[g]); if (game.cargo[g] <= 0) delete game.cargo[g]; });
    return true;
  }
  const goodsLine = function(goods){ return Object.keys(goods).map(function(g){ return goods[g] + '× ' + goodName(g) + ' (have ' + Math.min(haveGood(g), 99) + ')'; }).join(', '); };
  const fightOf = function(q){ try { return (window.daybreakRaids().concat(window.daybreakAreaBosses())).find(function(r){ return r.id === q.fight; }); } catch (e) { return null; } };
  const clears = function(id){ return Number((game.daybreakClears || {})[id] || 0); };
  function makeOffer(q){
    const c = C(); if (c.replies.some(function(r){ return r.kind === 'offer' && r.quest === q.id; })) return;
    c.replies.push({ id: ++c.n, kind: 'offer', quest: q.id, from: q.from, topic: q.id, state: 'inbox', unread: true, day: day(), text: q.offer });
    notifyQuiet('✉️ A letter has arrived from ' + person({ from: q.from }).name + '.');
  }
  function questsRefresh(){
    let ch = false;
    for (let i = 0; i < QUESTS.length; i++) {
      const q = QUESTS[i];
      if (qs(q.id) !== 'locked') continue;
      if ((!q.gate || q.gate()) && (i === 0 || qs(QUESTS[i - 1].id) === 'completed')) { qset(q.id, 'available'); ch = true; }
      break;
    }
    QUESTS.forEach(function(q){
      const s = qs(q.id);
      if (s === 'available') makeOffer(q);
      if (s !== 'accepted' && s !== 'outbound') return;
      if (q.where && s === 'accepted' && inAethon()) { qset(q.id, 'outbound'); ch = true; }
      let done = false;
      if (q.type === 'gather') done = hasGoods(q.goods);
      else if (q.type === 'combat') done = clears(q.fight) > ((C().quests[q.id] || {}).base || 0);
      else if (q.type === 'travel') done = inAethon() && game.location === q.where;
      if (done) { qset(q.id, 'fulfilled'); ch = true; notifyQuiet('📌 ' + q.title + ': objective complete. Report at Fair Tide.'); }
    });
    if (ch) save();
    return ch;
  }
  function questsOnArrive(portId){ questsRefresh(); }
  function questActive(){ for (let i = 0; i < QUESTS.length; i++) { const s = qs(QUESTS[i].id); if (s === 'accepted' || s === 'outbound' || s === 'fulfilled') return QUESTS[i]; } return null; }
  function questObjective(q){
    const s = qs(q.id);
    if (s === 'fulfilled') return 'Return to Fair Tide and report at the Correspondence Desk.';
    if (q.type === 'letter') {
      const sent = q.topic ? C().letters.some(function(l){ return l.quest === q.id; }) : C().letters.some(function(l){ return l.kind === 'across'; });
      return sent ? 'Your letter is on its way. Collect the reply at Widow’s Watch and read it.' : q.obj;
    }
    if (q.where && s === 'accepted') return 'Sail to Aethon. Destination: ' + q.whereName + '. ' + q.obj;
    return q.obj;
  }
  function questRequired(q){
    if (q.type === 'deliver' || q.type === 'gather') return goodsLine(q.goods);
    if (q.type === 'combat') { const f = fightOf(q); return 'Win: ' + (f ? f.name : q.fight) + ' (Daybreak tab)'; }
    if (q.type === 'letter') return q.topic ? 'A letter on “What we learned”' : 'A letter across worlds';
    return q.act || 'Arrive';
  }
  function questDest(q){ return qs(q.id) === 'fulfilled' ? 'Fair Tide (Correspondence Desk)' : (q.where ? q.whereName + ', Aethon' : (q.type === 'letter' ? 'Fair Tide (Correspondence Desk)' : 'Aethon')); }
  function goldFor(q){ let b = 0; try { b = Number(window.getReputationBonus ? window.getReputationBonus('goldBonus') : 0) || 0; } catch (e) {} return Math.round(q.gold * (1 + Math.max(0, b))); }
  function questPay(q){
    const rec = qrec(q.id); if (rec.rewarded) return false;
    rec.rewarded = true; save();   // saved before it is paid
    game.gold = (Number(game.gold) || 0) + (rec.gold || q.gold);
    if (typeof window.addFairTideMood === 'function') window.addFairTideMood(rec.mood || q.mood);
    save(); return true;
  }
  function questComplete(id){
    const q = QBY[id]; if (!q || qs(id) === 'completed') return false;
    qset(id, 'completed'); const paid = questPay(q), rec = qrec(id);
    if (typeof logEvent === 'function') logEvent('✉️ “' + q.title + '” is done.' + (paid ? ' +' + (rec.gold || q.gold) + ' gold, +' + (rec.mood || q.mood) + ' Fair Tide Mood.' : ''), 'good');
    questsRefresh(); save(); try { if (typeof updateUI === 'function') updateUI(); } catch (e) {}
    return true;
  }
  function questsAfterRead(r){
    const c = C();
    if (r.kind !== 'across') return;
    QUESTS.forEach(function(q){
      if (q.type !== 'letter') return;
      const s = qs(q.id);
      if (q.topic) { const l = c.letters.find(function(x){ return x.id === r.re; }); if (l && l.quest === q.id && s === 'outbound') questComplete(q.id); }
      else if (r.first && s === 'accepted') questComplete(q.id);
    });
  }
  // transitions: accept, decline, reconsider, act (at the place), report (at Fair Tide)
  function questDo(what, id){
    const q = QBY[id]; if (!q) return { ok: false, why: 'unknown' };
    questsRefresh(); const s = qs(id);
    if (what === 'accept') {
      if (s !== 'available') return { ok: false, why: 'not available' };
      const rec = qrec(id); rec.s = 'accepted'; rec.gold = goldFor(q); rec.mood = q.mood;
      if (q.type === 'combat') rec.base = clears(q.fight);
      if (q.type === 'letter' && !q.topic && C().replies.some(function(r){ return r.first && r.state === 'inbox' && !r.unread; })) { save(); questComplete(id); return { ok: true, state: 'completed' }; }
      save(); questsRefresh(); save(); return { ok: true, state: qs(id) };
    }
    if (what === 'decline') { if (s !== 'available') return { ok: false, why: 'not available' }; qset(id, 'declined'); save(); return { ok: true, state: 'declined' }; }
    if (what === 'reconsider') { if (s !== 'declined') return { ok: false, why: 'not declined' }; qset(id, 'available'); save(); return { ok: true, state: 'available' }; }
    if (what === 'act') {
      if (q.type !== 'deliver' && q.type !== 'investigate') return { ok: false, why: 'nothing to do here' };
      if (s !== 'outbound') return { ok: false, why: 'not outbound' };
      if (!inAethon() || game.location !== q.where) return { ok: false, why: 'wrong place' };
      if (q.type === 'deliver' && !hasGoods(q.goods)) return { ok: false, why: 'missing cargo: ' + goodsLine(q.goods) };
      if (q.type === 'deliver') takeGoods(q.goods);
      qset(id, 'fulfilled'); save();
      return { ok: true, state: 'fulfilled', text: q.actText };
    }
    if (what === 'report') {
      if (s !== 'fulfilled') return { ok: false, why: 'not fulfilled' };
      if (inAethon() || game.location !== FT) return { ok: false, why: 'report at Fair Tide' };
      if (q.type === 'gather') { if (!takeGoods(q.goods)) { qset(id, 'outbound'); save(); return { ok: false, why: 'missing cargo: ' + goodsLine(q.goods) }; } }
      questComplete(id); return { ok: true, state: 'completed', text: q.done };
    }
    return { ok: false, why: 'unknown action' };
  }
  function objectiveHtml(q, bare){
    const rec = qrec(q.id), s = qs(q.id);
    return '<div style="' + (bare ? '' : 'margin-top:8px;padding:8px;border:1px solid rgba(255,214,150,.35);border-radius:8px;') + 'font-size:.84rem;line-height:1.45;"><div style="font-size:.76rem;opacity:.8;">Current Objective</div><strong>' + esc(q.title) + '</strong>' +
      '<div style="margin-top:2px;">' + esc(questObjective(q)) + '</div>' +
      '<div style="font-size:.78rem;opacity:.85;margin-top:4px;">📍 ' + esc(questDest(q)) + '<br>📦 ' + esc(s === 'fulfilled' ? 'Report in person' : questRequired(q)) + '<br>🎁 +' + (rec.gold || goldFor(q)) + ' gold, +' + (rec.mood || q.mood) + ' Fair Tide Mood, once</div></div>';
  }
  window.correspondenceQuestDo = function(what, id){
    const r = questDo(what, id);
    if (!r.ok) { if (typeof toast === 'function') toast('✉️ ' + (r.why === 'wrong place' ? 'Not here. Destination: ' + (QBY[id].whereName || '') : r.why), 3400); return r; }
    const q = QBY[id], rec = qrec(id); refresh();
    if (what === 'act') modal('✉️ ' + q.title, '<p style="line-height:1.5;margin:0;">' + esc(r.text) + '</p><p style="font-size:.8rem;opacity:.75;margin:8px 0 0;">Return to Fair Tide and report at the Correspondence Desk.</p>', [{ text: 'Close', action: closeModal }]);
    else if (what === 'report') modal('✉️ ' + q.title, '<p style="line-height:1.5;margin:0;">' + esc(r.text) + '</p><p style="font-size:.8rem;opacity:.75;margin:8px 0 0;">+' + (rec.gold || q.gold) + ' gold · +' + (rec.mood || q.mood) + ' Fair Tide Mood</p>', [{ text: 'Close', action: closeModal }]);
    return r;
  };
  window.correspondenceQuests = {
    list: function(){ questsRefresh(); return QUESTS.map(function(q){ return { id: q.id, type: q.type, title: q.title, state: qs(q.id), rewarded: !!(C().quests[q.id] || {}).rewarded }; }); },
    state: qs, refresh: questsRefresh, def: QBY,
    active: function(){ questsRefresh(); const q = questActive(); return q ? { id: q.id, type: q.type, title: q.title, state: qs(q.id), objective: questObjective(q), destination: questDest(q), required: questRequired(q), where: q.where || '', whereName: q.whereName || '', reward: { gold: qrec(q.id).gold || goldFor(q), mood: qrec(q.id).mood || q.mood } } : null; },
    register: function(def){ if (!def || !def.id || QBY[def.id] || !def.type || !def.title || !def.offer || !def.from) return false; QUESTS.push(def); QBY[def.id] = def; questsRefresh(); return true; }
  };
  function questBlock(){
    questsRefresh();
    const act = questActive(); if (!act) return '';
    const s = qs(act.id), here = act.where && inAethon() && game.location === act.where, report = s === 'fulfilled' && !inAethon() && game.location === FT;
    let h = objectiveHtml(act);
    if (here && s === 'outbound' && (act.type === 'deliver' || act.type === 'investigate')) h = h.replace(/<\/div>$/, '<button class="btn btn-small btn-magic" style="margin-top:6px;" onclick="correspondenceQuestDo(\'act\',\'' + act.id + '\')">' + esc(act.act) + '</button></div>');
    if (report) h = h.replace(/<\/div>$/, '<button class="btn btn-small btn-success" style="margin-top:6px;" onclick="correspondenceQuestDo(\'report\',\'' + act.id + '\')">Report back</button></div>');
    return h;
  }
  window.correspondenceOffers = function(){ questsRefresh(); return QUESTS.filter(function(q){ return qs(q.id) === 'available'; }).map(function(q){ return q.id; }); };

  // ---- Voyage and Known Worlds: the objective is shown where the player already travels ----
  const oldRisk = window.seaRiskLine;
  if (typeof oldRisk === 'function') window.seaRiskLine = function(portId){
    let out = oldRisk.apply(this, arguments) || '';
    try { const a = questActive(), s = a && qs(a.id); if (a && a.where && portId === a.where && (s === 'accepted' || s === 'outbound')) out += '<br>📌 Correspondence request: ' + esc(a.title); else if (a && s === 'fulfilled' && portId === FT) out += '<br>📌 Report back: ' + esc(a.title); } catch (e) {}
    return out;
  };
  const oldKW = window.renderInterworldScreen;
  if (typeof oldKW === 'function') window.renderInterworldScreen = function(){
    const r = oldKW.apply(this, arguments);
    try { const el = document.getElementById('interworldContent'), act = read(150) && questActive(); if (el && act) el.insertAdjacentHTML('afterbegin', '<div class="panel" id="correspondenceKnownWorlds"><div class="panel-title">📌 Correspondence request</div>' + objectiveHtml(act, true) + '</div>'); } catch (e) {}
    return r;
  };
  if (typeof renderInterworldScreen !== 'undefined') { try { renderInterworldScreen = window.renderInterworldScreen; } catch (e) {} }
  const oldVictory = window.handleVictory;
  if (typeof oldVictory === 'function') window.handleVictory = function(){
    const out = oldVictory.apply(this, arguments);
    try { if (read(150)) questsRefresh(); } catch (e) {}
    return out;
  };
  if (typeof handleVictory !== 'undefined') { try { handleVictory = window.handleVictory; } catch (e) {} }

  // ---- the journal: Inbox / Write / Drafts / Sent ----
  const STATUS = { draft: 'Draft', sealed: 'Sealed in the packet', posted: 'Posted at Widow’s Watch, not yet received', received: 'Received' };
  const nameOf = function(l){ return l.kind === 'home' ? HOME_TO[l.to].name : ACROSS_TO[l.to].name; };
  const topicOf = function(l){ return (l.kind === 'home' ? HOME_TOPICS : ACROSS_TOPICS)[l.topic]; };
  const row = 'padding:6px 0;border-bottom:1px solid rgba(255,255,255,.1);';
  function counts(){
    const c = C(), offers = window.correspondenceOffers().length;
    return { inbox: c.replies.filter(function(r){ return r.state === 'inbox'; }).length, unread: inboxUnread().length + offers, offers: offers, drafts: c.letters.filter(function(l){ return l.status === 'draft'; }).length, out: c.letters.filter(function(l){ return l.status === 'sealed' || l.status === 'posted'; }).length, sent: c.letters.filter(function(l){ return l.status === 'received'; }).length, drawer: drawer().length };
  }
  window.correspondenceCounts = counts;
  function journal(tab){
    tab = (tab === 'outbox') ? 'sent' : (tab || 'inbox');
    const c = C(), n = counts();
    let h = sceneHtml();
    if (tab === 'inbox') {
      h += questBlock();
      const list = c.replies.filter(function(r){ return r.state === 'inbox'; }).sort(function(a, b){ return (b.unread - a.unread) || (b.id - a.id); });
      h += list.length ? list.map(function(r){ const f = person(r), qq = r.kind === 'offer' ? QBY[r.quest] : null; return '<div style="' + row + '">' + (r.unread ? '🔵 ' : '') + '<strong>' + esc(f.name) + '</strong> · <span style="opacity:.8;">' + esc(qq ? qq.title + ' · ' + ({ available: 'awaiting your answer', declined: 'declined', accepted: 'accepted', outbound: 'accepted', fulfilled: 'report back', completed: 'completed' })[qs(qq.id)] : (r.kind === 'home' ? HOME_TOPICS : ACROSS_TOPICS)[r.topic]) + (isDrawing(r) ? ' · drawing' : '') + '</span> <button class="btn btn-small" onclick="correspondenceRead(' + r.id + ')">' + (r.unread ? 'Read' : 'Re-read') + '</button></div>'; }).join('') : '<p style="opacity:.75;margin:8px 0 0;">No replies yet.</p>';
      if (n.drawer) h += '<p style="font-size:.8rem;opacity:.8;margin:8px 0 0;">' + n.drawer + ' reply waiting in the drawer at Widow’s Watch.</p>';
    } else if (tab === 'write') {
      ['home', 'across'].forEach(function(k){
        const av = availability(k);
        h += '<div style="' + row + '"><strong>' + (k === 'home' ? '✍️ Letters home' : '✍️ Letters across worlds') + '</strong><div style="font-size:.78rem;opacity:.8;margin:2px 0 4px;">' + (av.ok ? (k === 'home' ? 'To the twins, Joy or the family. Written in Aethon.' : 'To the San and Joel of Daybreak. Written at Fair Tide.') : esc(av.why)) + '</div>' + (av.ok ? '<button class="btn btn-small btn-magic" onclick="closeModal();correspondenceWrite(\'' + k + '\')">Write</button>' : '') + '</div>';
      });
    } else if (tab === 'drafts') {
      const list = c.letters.filter(function(l){ return l.status === 'draft'; });
      h += list.length ? list.map(function(l){ return '<div style="' + row + '">To <strong>' + esc(nameOf(l)) + '</strong> · ' + esc(topicOf(l)) + ' <button class="btn btn-small" onclick="correspondenceOpenDraft(' + l.id + ')">Open</button> <button class="btn btn-small" onclick="correspondenceDeleteDraft(' + l.id + ')">Delete</button></div>'; }).join('') : '<p style="opacity:.75;margin:0;">No drafts.</p>';
    } else {
      const out = c.letters.filter(function(l){ return l.status === 'sealed' || l.status === 'posted'; });
      if (out.length) h += '<div style="font-size:.78rem;opacity:.8;margin:0 0 2px;">On its way</div>' + out.map(function(l){ return '<div style="' + row + '">To <strong>' + esc(nameOf(l)) + '</strong> · ' + esc(topicOf(l)) + '<br><span style="font-size:.78rem;opacity:.8;">' + esc(l.status === 'sealed' && l.kind === 'across' ? 'Queued at Fair Tide, until the next stop at Widow’s Watch' : STATUS[l.status]) + '</span></div>'; }).join('');
      const list = c.letters.filter(function(l){ return l.status === 'received'; });
      h += (out.length ? '<div style="font-size:.78rem;opacity:.8;margin:8px 0 2px;">Received</div>' : '') + (list.length ? list.map(function(l){ return '<div style="' + row + '">To <strong>' + esc(nameOf(l)) + '</strong> · ' + esc(topicOf(l)) + ' <span style="font-size:.76rem;opacity:.75;">· received</span> <button class="btn btn-small" onclick="correspondenceReread(' + l.id + ')">Re-read</button></div>'; }).join('') : (out.length ? '' : '<p style="opacity:.75;margin:0;">Nothing sent yet.</p>'));
    }
    // the story's own letters, linked and never copied
    if (tab === 'sent' || tab === 'inbox') {
      const s = typeof window.daybreakLetterState === 'function' ? window.daybreakLetterState() : {};
      const links = [['sent', s.posted, 'The first letter'], ['reply', s.reply, 'The first reply'], ['second', s.second, 'Our second letter'], ['third', s.third, 'The second reply'], ['deposited', s.deposited, 'The reply in the drawer']].filter(function(x){ return x[1] && typeof window.ctDaybreakLetter === 'function'; });
      if (links.length) h += '<details style="margin-top:10px;"><summary style="cursor:pointer;font-size:.8rem;opacity:.85;">The story’s letters</summary><div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:6px;">' + links.map(function(x){ return '<button class="btn btn-small" onclick="closeModal();ctDaybreakLetter(\'' + x[0] + '\')">' + x[2] + '</button>'; }).join('') + '</div></details>';
    }
    const tabs = [['inbox', 'Inbox' + (n.unread ? ' (' + n.unread + ' new)' : '')], ['write', 'Write'], ['drafts', 'Drafts' + (n.drafts ? ' (' + n.drafts + ')' : '')], ['sent', 'Sent' + (n.out + n.sent ? ' (' + (n.out + n.sent) + ')' : '')]];
    const btns = tabs.map(function(t){ return { text: (t[0] === tab ? '▸ ' : '') + t[1], action: function(){ closeModal(); journal(t[0]); } }; });
    btns.push({ text: 'Close', action: closeModal });
    modal('📬 Correspondence', h, btns);
  }
  window.correspondenceJournal = journal;
  function refresh(){ try { if (typeof window.renderDaybreak === 'function' && inAethon()) window.renderDaybreak(); if (typeof window.renderFairTideHub === 'function') window.renderFairTideHub(); } catch (e) {} }

  // ---- the panels: Aethon, and the desk at Fair Tide ----
  function aethonPanel(){
    if (!inAethon() || !read(79)) return '';
    const n = counts(), here = atStop();
    let h = '<div class="panel" id="correspondenceAethon" style="margin-top:10px;"><div class="panel-title">✍️ Correspondence' + (n.unread ? ' <span class="story-chip">' + n.unread + ' new</span>' : '') + '</div>' + sceneHtml('home') + '<div style="font-size:.84rem;line-height:1.5;">Write to Vaeren and Joelle, Joy or the family. A sealed letter waits in the packet; it is posted at Widow’s Watch' + (read(90) ? '' : ' once the drawer is set up (until then it waits, or the crew can carry it home)') + '.</div>';
    h += '<div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:8px;"><button class="btn btn-small btn-magic" onclick="correspondenceWrite(\'home\')">✍️ Write a letter</button><button class="btn btn-small" onclick="correspondenceJournal()">📬 Journal</button>';
    if (here) h += '<button class="btn btn-small btn-success" ' + ((sealed().length || drawer().length) ? '' : 'disabled') + ' onclick="correspondencePostCollect()">📮 Post and collect' + (sealed().length || drawer().length ? ' (' + sealed().length + ' to post, ' + drawer().length + ' waiting)' : '') + '</button>';
    h += '</div>';
    if (read(90) && !here) h += '<div style="font-size:.74rem;opacity:.7;margin-top:6px;">Widow’s Watch is the stop for posting and collecting' + (n.out ? ' (' + n.out + ' letter' + (n.out === 1 ? '' : 's') + ' in the outbox)' : '') + '.</div>';
    h += questBlock();
    return h + '</div>';
  }
  const oldDaybreak = window.renderDaybreak;
  window.renderDaybreak = function(){
    const r = oldDaybreak ? oldDaybreak.apply(this, arguments) : undefined;
    try { const el = document.getElementById('daybreakContent'); const p = aethonPanel(); if (el && p && window.daybreakOpen && window.daybreakOpen()) { const d = el.querySelector('details'); if (d) d.insertAdjacentHTML('beforebegin', p); else el.insertAdjacentHTML('beforeend', p); } } catch (e) { console.error('correspondence', e); }
    return r;
  };
  function deskCard(){
    if (inAethon() || !read(79)) return '';
    const n = counts(), across = read(150);
    let h = '<div id="correspondenceDesk" class="panel" style="margin:10px 0;"><div class="panel-title">✉️ Correspondence Desk' + (n.unread ? ' <span class="story-chip">' + n.unread + ' new</span>' : '') + '</div>' + sceneHtml('across') + '<div style="font-size:.82rem;line-height:1.45;">';
    h += across ? 'Write to the other San and Joel. A letter is queued here and left in the drawer at Widow’s Watch on your next stop there; it is received only when the packet has been taken.' : 'Replies to your letters from Aethon are answered here when the packet is carried home or collected at Widow’s Watch. Letters across worlds open once the first expedition is complete.';
    h += '</div><div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:6px;">';
    if (across) h += '<button class="btn btn-small btn-magic" onclick="correspondenceWrite(\'across\')">✍️ Write across worlds</button>';
    h += '<button class="btn btn-small" onclick="correspondenceJournal()">📬 Journal</button></div>';
    if (n.out) h += '<div style="font-size:.74rem;opacity:.7;margin-top:6px;">' + n.out + ' letter' + (n.out === 1 ? '' : 's') + ' in the outbox.</div>';
    if (n.offers) h += '<div style="font-size:.8rem;margin-top:6px;">🔵 A request is waiting in the Inbox.</div>';
    h += questBlock();
    return h + '</div>';
  }
  window.correspondenceDeskHtml = deskCard;
  function mountDesk(){
    try {
      const screen = document.getElementById('fairTideScreen'); if (!screen) return;
      const old = document.getElementById('correspondenceDesk'), html = deskCard();
      if (!html) { if (old) old.remove(); return; }
      const tabs = screen.querySelector('.tabs'); if (!tabs) return;
      const tmp = document.createElement('div'); tmp.innerHTML = html;
      if (old) old.replaceWith(tmp.firstChild); else tabs.parentNode.insertBefore(tmp.firstChild, tabs);
    } catch (e) { if (window.console) console.warn('correspondence desk', e); }
  }
  const oldHub = window.renderFairTideHub;
  if (typeof oldHub === 'function') window.renderFairTideHub = function(){ const out = oldHub.apply(this, arguments); mountDesk(); return out; };
  if (typeof renderFairTideHub !== 'undefined') { try { renderFairTideHub = window.renderFairTideHub; } catch (e) {} }
})();
