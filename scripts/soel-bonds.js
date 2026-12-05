(function(){
  // -------------------------------------------------------------------
  // SOEL'S BONDS: seeding. The three tracks themselves (San & Soel, Joel & Soel, Soel & Nala) live in hang-out-companions.js next to the others.
  // San & Soel and Joel & Soel were built through Arc IX, so when they appear (Arc IX complete) they do not start at zero: San & Soel begins at
  // "The Cat Who Chose" and Joel & Soel at "A Warm Spot on the Watch". The seed is given once per save and never lowers points already earned.
  // Soel & Nala starts from zero on purpose: it grows with the time they spend together at Fair Tide. Story only (no combat bonus), like every
  // individual bond. Tune: SEED.
  // -------------------------------------------------------------------
  const SEED = { san_soel: 300, joel_soel: 150 };
  function seed(){
    try {
      if (!game.arc9Complete || typeof window.bondState !== 'function') return;
      game.soelBondsSeeded = game.soelBondsSeeded || {};
      const st = window.bondState();
      Object.keys(SEED).forEach(function(k){
        if (game.soelBondsSeeded[k] || !st[k]) return;
        game.soelBondsSeeded[k] = true;
        if (st[k].points < SEED[k]) st[k].points = SEED[k];
      });
    } catch (e) {}
  }
  window.seedSoelBonds = seed;
  const oldRender = window.renderBondsTab;
  if (typeof oldRender === 'function') window.renderBondsTab = function(){ seed(); return oldRender.apply(this, arguments); };
  const oldSpend = window.spendTimeWithBond;
  if (typeof oldSpend === 'function') window.spendTimeWithBond = function(){ seed(); return oldSpend.apply(this, arguments); };
})();
