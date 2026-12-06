(function(){
  // -------------------------------------------------------------------
  // STORY PLACES -- some earlier chapters happen somewhere in particular, and now have a sail action like the Crimson Horizon chapters do.
  // While the current chapter has a place and the crew is somewhere else, the chapter cannot be marked read, its button becomes "Sail to ...",
  // the Current Objective banner says where to sail, and that crossing is never interrupted by pirates or sea monsters (window.ctStorySail).
  //
  //   Memory Archive 1-13   San and Joel's life before the ship, in Brunei and around it       -> Kota Batu
  //   Arc IX 5, 7, 15, 19   Senedra's tower (5, 7, 19) and the old warehouse dormitory (15)    -> Hanoi (5, 7, 19), Kota Batu (15)
  //
  // A rule applies only once its port is open (Kota Batu needs Arc III finished and Level 50), so no save is ever stuck. Add a rule to RULES to
  // give another chapter a place. State derives from the arcs' own objective states; nothing new is saved.
  // -------------------------------------------------------------------
  const RULES = [
    { name: 'Memory Archive', re: /^complete_memoryarchive_chapter_(\d+)$/, ids: [1,2,3,4,5,6,7,8,9,10,11,12,13], port: 'kota_batu', reader: 'markMemoryArchiveChapterRead',
      why: 'These memories are from home. Sail to Kota Batu to go back to them.' },
    { name: 'Arc IX', re: /^complete_arc9_chapter_(\d+)$/, ids: [5,7,19], port: 'hanoi', reader: 'markArc9ChapterRead',
      why: 'Senedra’s tower stands in Hanoi. Sail there to continue.' },
    { name: 'Arc IX', re: /^complete_arc9_chapter_(\d+)$/, ids: [15], port: 'kota_batu', reader: 'markArc9ChapterRead',
      why: 'The old warehouse dormitory is in Brunei. Sail to Kota Batu to go back to it.' }
  ];
  window.STORY_PLACE_RULES = RULES;

  function portName(id){ const p = (typeof PORTS !== 'undefined') ? PORTS.find(function(x){ return x.id === id; }) : null; return p ? p.name : id; }
  function portOpen(id){ try { return typeof isPortUnlocked === 'function' && !!isPortUnlocked(id); } catch (e) { return false; } }
  function stateOf(rule){
    const fn = rule.name === 'Memory Archive' ? window.memoryArchiveObjectiveState : window.arc9ObjectiveState;
    try { return typeof fn === 'function' ? fn() : null; } catch (e) { return null; }
  }
  // the rule that applies to the current chapter of one arc, if the crew is not at its place
  function pendingFor(rule){
    const m = rule.re.exec(String(stateOf(rule) || ''));
    if (!m || rule.ids.indexOf(Number(m[1])) < 0) return null;
    if (game.location === rule.port || !portOpen(rule.port)) return null;
    return { rule: rule, id: Number(m[1]) };
  }
  function pending(){ for (let i = 0; i < RULES.length; i++) { const p = pendingFor(RULES[i]); if (p) return p; } return null; }
  window.ctStoryPlacePending = pending;

  // the sail itself is safe from raiders
  const prevSafe = window.ctStorySail;
  window.ctStorySail = function(portId){
    try { if (typeof prevSafe === 'function' && prevSafe(portId)) return true; } catch (e) {}
    const p = pending(); return !!(p && p.rule.port === portId);
  };

  // block reading from the wrong port
  const wrapped = {};
  RULES.forEach(function(rule){
    if (wrapped[rule.reader]) return; wrapped[rule.reader] = true;
    const prev = window[rule.reader];
    if (typeof prev !== 'function') return;
    window[rule.reader] = function(id){
      const p = RULES.map(pendingFor).find(function(x){ return x && x.rule.reader === rule.reader && x.id === Number(id); });
      if (p) { toast('⛵ ' + p.rule.why, 3600); return; }
      return prev.apply(this, arguments);
    };
  });

  // the button on the story screen
  const prevStory = window.renderStory;
  window.renderStory = function(){
    if (typeof prevStory === 'function') prevStory.apply(this, arguments);
    try {
      const p = pending(); if (!p) return;
      const sel = 'button[onclick="' + p.rule.reader + '(' + p.id + ')"]';
      document.querySelectorAll(sel).forEach(function(b){
        b.className = 'btn btn-small btn-magic';
        b.setAttribute('onclick', "sailTo('" + p.rule.port + "')");
        b.textContent = '⛵ Sail to ' + portName(p.rule.port);
      });
    } catch (e) {}
  };

  // the Current Objective banner
  const prevGoal = window.renderMainGoal;
  window.renderMainGoal = function(){
    if (typeof prevGoal === 'function') prevGoal.apply(this, arguments);
    try {
      const p = pending(), el = document.getElementById('mainGoalPanel'); if (!p || !el) return;
      const eff = typeof window.effectiveObjectiveState === 'function' ? window.effectiveObjectiveState() : null;
      if (eff !== stateOf(p.rule)) return;
      const name = portName(p.rule.port);
      el.innerHTML = '<div class="ct-goal-kicker">Current Objective</div><div class="ct-goal-title">🎯 Sail to ' + esc(name) + '</div><div class="ct-goal-text">' + esc(p.rule.why) + '</div>' +
        '<div style="margin-top:6px;"><button class="btn btn-small btn-magic" onclick="sailTo(\'' + p.rule.port + '\')">⛵ Sail to ' + esc(name) + '</button></div><div class="ct-goal-optional">Optional: complete bounties for extra XP and gold.</div>';
    } catch (e) {}
  };
})();
