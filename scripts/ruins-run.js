(function(){
  // -------------------------------------------------------------------
  // THE RUINS RUN. Early in Arc I the objective "Talk to Joel" used to be one button and one popup. San goes to the wreck coast
  // with Soel, so it is now a short trip with a way out, obstacles on the way and a way back:
  //
  //   1 Push off       2 The salvagers' watch   3 The drowned causeway   4 The dusk patrol   5 A voice behind the wall   6 The way back
  //
  // Each obstacle has three ways through. Spells cost San's MP (Invisibility, plus the Magic Missile and Shield she already
  // has), Soel's help is free, and the rough way costs a few HP. Nothing can fail and HP never drops below 1, so the run
  // cannot get stuck; an option she cannot pay for just says so and the others stay open. When it is done the objective
  // moves on to "Change the plan", exactly as before (game.malaccaPrepStep 1 -> 2).
  //
  // State: game.ruinsRun = { leg, spells, bruises, done }. Objective key stays 'talk_to_joel', so saves and the other
  // scripts that read it are untouched.
  // -------------------------------------------------------------------
  const LEGS = [
    { short:'Push off from the Crimson Tide', title:'Out to the Wreck Coast',
      text:'The plan is on the table and the crew is asleep below deck. San does not wake them. A captain who asks others to risk the ruins ought to have seen them first.<br><br>She takes the skiff, a lantern she does not mean to light, and Soel, who is in the bow before she has untied the rope and has made it plain that he is coming. The wreck lies a mile down the coast, and the dusk is already on the water.',
      choices:[ { label:'🌊 Push off', result:'The Crimson Tide’s lamps shrink behind them. The oars are muffled with rag, and the only sounds are water on the hull and Soel’s tail thumping the plank, which San tells him twice to stop.' } ] },
    { short:'The salvagers’ watch', title:'The Salvagers’ Watch',
      text:'Between the skiff and the ruins lies a stretch of shingle where salvagers keep a night watch. Three lanterns: one on the old wall, two on the beach, and a man who walks between them every few minutes. The skiff will pass within a stone’s throw.',
      choices:[
        { label:'🫥 Cast Invisibility', cost:{ mp:10 }, result:'San breathes the words into her cupped hands and the dusk folds round her and the skiff like a cloak. The watchman looks straight at the place where they are, yawns, and turns to walk the other way. Soel, who is not fooled in the least, keeps perfectly silent for once in his life, and looks very pleased with himself.' },
        { label:'🐾 Send Soel up the beach', result:'Soel pads ashore, tips a basket of fish across the shingle and lets himself be chased. By the time the lanterns have come back, the skiff is past, and Soel rejoins them half a mile on, wet, muddy and entirely unrepentant.' },
        { label:'🌑 Drift past with the oars shipped', cost:{ hp:6 }, result:'San lies flat in the bottom of the skiff and lets the current take them. It takes the best part of an hour, and the cold of the planks gets into her bones, but no one on the shore ever looks up.' } ] },
    { short:'The drowned causeway', title:'The Drowned Causeway',
      text:'The only dry way to the wall is a stone causeway, and the tide drowns it twice a day. It is knee-deep already and rising, weed-slick, and at the far end an old sluice-gate has rotted half shut and holds the water back across the lowest stones.',
      choices:[
        { label:'🐾 Follow Soel along the dry stones', result:'Soel tests each stone with one paw and then the next, and finds the old line of the road under the water. San steps where he steps. It is slow, and twice he turns back and chooses again, but her boots stay dry to the knee.' },
        { label:'✨ Cast Magic Missile at the sluice', cost:{ mp:8 }, result:'A dart of light cracks the rotten gate and the held water drains off the lower stones in a rush. San crosses the bared road at a trot, with Soel running ahead of the flood.' },
        { label:'🌊 Wade it now', cost:{ hp:8 }, result:'She wades. The stones are slick, the current pulls at her knees, and she goes down once, hard, on her elbow. She comes up on the far side cold and bruised, and does not complain, because Soel is watching.' } ] },
    { short:'The dusk patrol', title:'The Dusk Patrol',
      text:'Dusk, and the ruins wake. Something large comes up out of the water-gate, and the whole wall shivers with every step it takes. It walks the length of the broken parapet slowly, the way a sentry walks, and where it passes the gulls go up in a cloud.<br><br>San and Soel are flat against the foot of the wall. The only cover is a slumped slab of stone, and the patrol is coming their way.',
      choices:[
        { label:'🫥 Cast Invisibility and hold still', cost:{ mp:14 }, result:'The dusk gathers round her again, thinner this time, with the weight of the thing so near. San does not breathe. The great head passes over the place where she lies, and the gaze goes through her as though through glass. Soel hisses once, very softly, when it has gone, and she lets her breath out.' },
        { label:'🛡️ Cast Shield behind the slab', cost:{ mp:8 }, result:'San throws a wall of force up behind the fallen slab as the patrol reaches them. The guardian’s tail comes down on the stone like a mallet and the Shield holds, and rings, and holds again. It does not stop to wonder what it has hit. It walks on.' },
        { label:'🪨 Press into the rubble and wait', cost:{ hp:8 }, result:'She drags Soel into the rubble and pulls the stones over them both. The patrol passes within a body’s length. A block shifts and takes her across the ribs, and she bites back the sound. When it has gone she crawls out bruised and gritty and alive.' } ] },
    { short:'The gap in the wall', title:'A Voice Behind the Wall',
      text:'At the foot of the north wall the stones have slumped and left a gap no wider than a door. San leans to it and says her name, softly, because she cannot think what else to say.<br><br>A voice answers from the other side, low and careful and guarded. <i>“Then you are the one the salvagers are afraid of.”</i> She cannot see him. She finds she is not sure she wants to yet; something in the voice pulls at her like a half-remembered tune. When she asks what they call him, there is a pause. <i>“Joel.”</i><br><br><i>“You should not take your people in the way you planned,”</i> he says. <i>“It watches the gate. It always has. Draw it out, make an opening, and come by the cliff. Do not come through the front, and do not come alone.”</i><br><br>He does not say why he is so sure. San listens anyway.',
      choices:[ { label:'🤝 “I will come for you.”', result:'There is a long silence on the other side of the wall. <i>“Then go,”</i> says the voice. <i>“Before it turns.”</i><br><br>San goes. She does not look back, so Soel does it for her.' } ] },
    { short:'The way back', title:'The Way Back',
      text:'The tide has turned while they talked, and on the beach behind the causeway there are four lanterns now where there were three. The watch has changed, and whoever is on it has heard the guardian walk and is looking for the cause.<br><br>The skiff is a hundred yards off. So is the Crimson Tide’s anchor light, small and warm and a long way out.',
      choices:[
        { label:'🫥 Cast Invisibility', cost:{ mp:10 }, result:'San lets the dusk fall over them for the last time that night. Four lanterns sweep the water and find nothing, and the skiff slides out between them like a thought nobody has had yet.' },
        { label:'🐾 Let Soel pick a way through the reeds', result:'Soel takes the bow and chooses a path through the reeds, where the water is too shallow for a boat and just deep enough for this one. The lanterns pass overhead. Not one of them is lowered.' },
        { label:'🚣 Row hard for open water', cost:{ hp:6 }, result:'She puts her back into the oars. Someone shouts from the beach, and the shouting stops when the dark closes round them. San rows until her shoulders burn, and the anchor light is a lamp, and then a window, and then a ship.' } ] }
  ];

  function R(){
    if (!game.ruinsRun || typeof game.ruinsRun.leg !== 'number') game.ruinsRun = { leg:0, spells:0, bruises:0, done:false };
    return game.ruinsRun;
  }
  function isActive(){ try { return typeof objectiveState === 'function' && objectiveState() === 'talk_to_joel'; } catch(e) { return false; } }
  function sanMp(){ return Number((game.partyMp || {}).san) || 0; }
  function sanHp(){ return Number((game.partyHp || {}).san) || 0; }
  function costText(c){ return c && c.cost ? (c.cost.mp ? ' (' + c.cost.mp + ' MP)' : ' (−' + c.cost.hp + ' HP)') : ''; }
  function refresh(){
    try { if (typeof renderMainGoal === 'function') renderMainGoal(); } catch(e) {}
    try { if (typeof updateUI === 'function') updateUI(); } catch(e) {}
    try { if (typeof saveGameQuiet === 'function') saveGameQuiet(); } catch(e) {}
  }

  function showLeg(){
    const r = R(), L = LEGS[r.leg];
    if (!L) { finish(); return; }
    const n = LEGS.length;
    const buttons = L.choices.map(function(c){ return { text: c.label + costText(c), action: function(){ choose(c); } }; });
    buttons.push({ text:'Not Yet', action: function(){ if (typeof closeModal === 'function') closeModal(); } });
    showModal(L.title + ' · ' + (r.leg + 1) + ' of ' + n,
      L.text + '<br><br><i>San · HP ' + Math.round(sanHp()) + ' · MP ' + Math.round(sanMp()) + '</i>', buttons);
  }

  function choose(c){
    const r = R(), cost = c.cost || {};
    if (cost.mp && sanMp() < cost.mp) { if (typeof toast === 'function') toast('San does not have the MP for that. Pick another way.', 3200); return; }
    if (cost.mp) { game.partyMp.san = sanMp() - cost.mp; r.spells++; }
    if (cost.hp) { game.partyHp.san = Math.max(1, sanHp() - cost.hp); r.bruises++; }
    const title = LEGS[r.leg].title;
    r.leg++;
    refresh();
    showModal(title, c.result, [ { text:'Continue ▸', action: function(){ if (typeof closeModal === 'function') closeModal(); setTimeout(r.leg >= LEGS.length ? finish : showLeg, 120); } } ]);
  }

  function finish(){
    const r = R();
    if (!isActive()) return;
    const spent = r.spells === 0 ? 'She cast no spells tonight.' : r.spells === 1 ? 'She cast one spell tonight.' : 'She cast ' + r.spells + ' spells tonight.';
    const hurt = r.bruises ? ' She has ' + (r.bruises === 1 ? 'a bruise' : 'a few bruises') + ' to show for it.' : '';
    showModal('Back Aboard',
      'The Crimson Tide takes them in without a sound. Joel’s warning has come home with them, and San sits with it a long while at the empty table before she wakes the crew.<br><br><i>The front gate is wrong. It watches the gate. Draw it out, make an opening, and come by the cliff.</i><br><br>' + spent + hurt + ' She will want a rest before the rescue.',
      [ { text:'🗺️ Wake the crew and change the plan', action: function(){
          if (typeof closeModal === 'function') closeModal();
          r.done = true; game.malaccaPrepStep = 2;
          try { if (typeof gainXP === 'function') gainXP(40); } catch(e) {}
          if (typeof completeObjectiveAndRefresh === 'function') completeObjectiveAndRefresh('change_plan', 'scouted the ruins and spoke to Joel');
        } } ]);
  }

  window.ctRuinsRun = function(){
    if (!isActive()) { if (typeof toast === 'function') toast('Follow the current Objective first.'); return; }
    const r = R();
    if (r.leg >= LEGS.length) finish(); else showLeg();
  };
  window.talkToJoel = window.ctRuinsRun;   // the old objective button calls this
  window.ctRuinsRunLegs = function(){ return LEGS.length; };

  // The objective panels say where San is on the run.
  function legLine(){
    const r = R();
    if (r.leg <= 0) return 'Take the skiff to the wreck with Soel, get past the watch and the guardian, and speak with Joel. Then come home.';
    if (r.leg >= LEGS.length) return 'Back at the ship: wake the crew and change the plan.';
    return 'Leg ' + (r.leg + 1) + ' of ' + LEGS.length + ': ' + LEGS[r.leg].short + '.';
  }
  const oldPanel = window.renderObjectiveActionPanel;
  if (typeof oldPanel === 'function') {
    window.renderObjectiveActionPanel = function(){
      const out = oldPanel.apply(this, arguments);
      try {
        if (isActive()) {
          const el = document.getElementById('objectiveActionPanel'); if (!el) return out;
          const r = R();
          el.style.display = 'block';
          el.innerHTML = '<div class="ct-goal-kicker">Objective Action</div><div class="ct-goal-title">🛶 ' + (r.leg <= 0 ? 'Slip into the ruins' : r.leg >= LEGS.length ? 'Back aboard' : 'Continue the run') + '</div>' +
            '<div class="ct-goal-text">' + legLine() + '</div><button class="btn btn-success" onclick="ctRuinsRun()">' + (r.leg <= 0 ? '🌊 Set out' : '▶ Continue') + '</button>';
        }
      } catch(e) {}
      return out;
    };
  }
  const oldGoal = window.renderMainGoal;
  if (typeof oldGoal === 'function') {
    window.renderMainGoal = function(){
      const out = oldGoal.apply(this, arguments);
      try {
        if (isActive()) {
          const el = document.getElementById('mainGoalPanel');
          const t = el && el.querySelector('.ct-goal-title'), x = el && el.querySelector('.ct-goal-text');
          if (t) t.textContent = '🎯 Slip into the ruins and speak to Joel';
          if (x) x.textContent = legLine();
        }
      } catch(e) {}
      return out;
    };
  }
})();
