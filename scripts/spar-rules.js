(function(){
  // -------------------------------------------------------------------
  // SPARRING RULES: BASIC ATTACKS ONLY, AND SENSIBLE PARTNERS.
  //
  // A spar (the Training Room at Fair Tide and the Sparring Deck on the Crew screen) is a friendly bout, so it is basic attacks only: no spells,
  // skills, items or blessed abilities, and Auto just attacks. Attack, Defend and Flee stay. And nobody wants to spar with the cat or the little
  // ones, so Soel, Vaeren and Joelle are no longer offered as partners (NOT_SPARRING_PARTNERS; the two partner lists read it).
  // A spar is a combat whose enemy kind is 'training'; the story's friendly practice scenes and every other fight are not affected.
  // -------------------------------------------------------------------
  window.NOT_SPARRING_PARTNERS = ['soel', 'vaeren', 'joelle'];
  function spar(){ try { return !!(game && game.inCombat && !game.combatResolved && game.combatEnemy && game.combatEnemy.kind === 'training'); } catch (e) { return false; } }
  function say(){ if (typeof toast === 'function') toast('⚔️ A spar is basic attacks only.', 2400); }

  const oldAction = window.combatAction;
  if (typeof oldAction === 'function') window.combatAction = function(action){
    if (spar() && action !== 'ATTACK' && action !== 'DEFEND') { say(); action = 'ATTACK'; }
    return oldAction.call(this, action);
  };
  ['castSpell', 'handleSkillButton', 'toggleSpellMenu', 'toggleItemMenu', 'useBlessedAbility', 'useItem'].forEach(function(name){
    const old = window[name];
    if (typeof old === 'function') window[name] = function(){
      if (spar()) { say(); return; }
      return old.apply(this, arguments);
    };
  });
  const oldAuto = window.autoBattleAction;
  if (typeof oldAuto === 'function') window.autoBattleAction = function(){
    if (spar()) return window.combatAction('ATTACK');
    return oldAuto.apply(this, arguments);
  };
  const oldRender = window.renderCombat;
  if (typeof oldRender === 'function') window.renderCombat = function(){
    const r = oldRender.apply(this, arguments);
    try {
      if (spar()) {
        const box = document.getElementById('combatActions');
        if (box && box.querySelector('button[onclick^="toggleSpellMenu"]')) {
          box.innerHTML = '<button class="btn btn-combat" onclick="combatAction(\'ATTACK\')">⚔️ Attack</button>' +
            '<button class="btn" onclick="combatAction(\'DEFEND\')">🛡️ Defend</button>' +
            '<button class="btn btn-danger" onclick="fleeCombat()">🏃 Flee</button>';
        }
        ['spellMenu', 'itemMenu', 'skillMenu'].forEach(function(id){ const m = document.getElementById(id); if (m) m.style.display = 'none'; });
      }
    } catch (e) {}
    return r;
  };
})();
