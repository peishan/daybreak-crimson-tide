(function(){
  // -------------------------------------------------------------------
  // ARC XLI -- HUGH AND SERA'S ENGAGEMENT (a milestone, not a new system).
  //
  // Crimson Horizon Ch.530 (id 531, "A Question Without an Audience"): Hugh asks; Sera asks for time. Ch.532 (id 533, "Yes, with a Life Attached"): she accepts, and
  // they are engaged. Ch.572 (id 573, "The Promise They Make", Arc XLIII): they marry. Sera keeps living at Fair Tide; any queenship is a separate later milestone and nothing here triggers one. State derives from game.comicProgressCrimsonHorizon.
  //   window.hughSeraEngagement() -> { proposed, engaged, married }
  // Their resident cards (Fair Tide Residents) get their new relationship line.
  // -------------------------------------------------------------------
  function cp(n){ return !!(game.comicProgressCrimsonHorizon && game.comicProgressCrimsonHorizon[n]); }
  window.hughSeraEngagement = function(){ return { proposed: cp(531), engaged: cp(533), married: cp(573) }; };
  function sync(){
    try {
      const e = window.hughSeraEngagement(); game.engagements = game.engagements || {};
      game.engagements.hugh_sera = e.married ? 'married' : e.engaged ? 'engaged' : e.proposed ? 'proposed' : null;
      if (!e.engaged || typeof window.fairTideResidentsState !== 'function') return;
      const r = window.fairTideResidentsState();
      if (r.hugh) r.relationship = e.married ? 'Sera’s husband · Eve’s brother' : 'Sera’s fiancé · Eve’s brother';
      if (r.sera) r.relationship = e.married ? 'Hugh’s wife · Rheon’s younger sister' : 'Hugh’s fiancée · Rheon’s younger sister';
    } catch (er) {}
  }
  const prevVisitors = window.syncArc42Visitors;
  if (typeof prevVisitors === 'function') window.syncArc42Visitors = function(){ const out = prevVisitors.apply(this, arguments); sync(); return out; };
  const prevSync = window.syncArc1StoryQuestProgress;
  window.syncArc1StoryQuestProgress = function(){ const out = typeof prevSync === 'function' ? prevSync.apply(this, arguments) : undefined; sync(); return out; };
  sync();
})();
