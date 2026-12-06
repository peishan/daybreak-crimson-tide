(function(){
  // -------------------------------------------------------------------
  // ARC XXXIX -- SAIREN AND JOVIE'S SHARED HOME (a milestone, not a new system).
  //
  // Crimson Horizon Ch.498 (id 499, "One Home Between Voyages"): Sairen asks Jovie to share a home at Fair Tide and she agrees. Ch.499 (id 500): the
  // crew helps them move into the house at the top of Net-Mender's Lane. Both keep their roles: Jovie runs the Medical House, Sairen sails with the
  // Crimson Tide. State is derived from game.comicProgressCrimsonHorizon, so older saves that already read the chapters are brought up to date.
  //
  //   window.sairenJovieHome()  -> { planned, settled }
  //   Sairen's resident record (if he has one) gets his relationship line; the Medical House tab gets a line about the shared house.
  // -------------------------------------------------------------------
  function cp(n){ return !!(game.comicProgressCrimsonHorizon && game.comicProgressCrimsonHorizon[n]); }
  window.sairenJovieHome = function(){ return { planned: cp(499), settled: cp(500) }; };

  function sync(){
    try {
      const h = window.sairenJovieHome();
      game.sharedHomes = game.sharedHomes || {};
      game.sharedHomes.sairen_jovie = h.settled ? 'settled' : h.planned ? 'planned' : null;
      if (!h.planned || typeof window.fairTideResidentsState !== 'function') return;
      const r = window.fairTideResidentsState().sairen;
      if (r) r.relationship = h.settled ? 'Jovie’s partner · shares a home on Net-Mender’s Lane' : 'Jovie’s partner · planning a shared home';
    } catch (e) {}
  }

  const prevSync = window.syncArc1StoryQuestProgress;
  window.syncArc1StoryQuestProgress = function(){
    const out = typeof prevSync === 'function' ? prevSync.apply(this, arguments) : undefined;
    sync();
    return out;
  };

  const prevHub = window.renderFairTideHub;
  window.renderFairTideHub = function(){
    if (typeof prevHub === 'function') prevHub.apply(this, arguments);
    try {
      const h = window.sairenJovieHome(), el = document.getElementById('ft-tab-clinic');
      if (!h.planned || !el || (game.fairTideActiveTab || 'buildings') !== 'clinic' || el.querySelector('#ctSharedHome')) return;
      const art = el.querySelector('article'); if (!art) return;
      const d = document.createElement('div'); d.id = 'ctSharedHome'; d.style.cssText = 'font-size:.85rem;opacity:.85;margin-top:6px;';
      d.textContent = h.settled
        ? 'Jovie goes home to the blue door on Net-Mender’s Lane now, where Sairen’s boots live by the back step. When a ship is due, there is a lamp in the window.'
        : 'Jovie and Sairen are planning a house of their own, somewhere near the infirmary.';
      art.insertBefore(d, art.lastElementChild);
    } catch (e) {}
  };
  sync();
})();
