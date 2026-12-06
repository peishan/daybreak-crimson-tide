(function(){
  // -------------------------------------------------------------------
  // ARC XLI -- HUGH AND SERA'S ENGAGEMENT (a milestone, not a new system).
  //
  // Crimson Horizon Ch.530 (id 531, "A Question Without an Audience"): Hugh asks; Sera asks for time. Ch.532 (id 533, "Yes, with a Life Attached"): she accepts, and
  // they are engaged. The wedding, any queenship and where they live later are separate milestones for later arcs. State derives from game.comicProgressCrimsonHorizon.
  //   window.hughSeraEngagement() -> { proposed, engaged }
  // Their resident cards (Fair Tide Residents) get their new relationship line.
  // -------------------------------------------------------------------
  function cp(n){ return !!(game.comicProgressCrimsonHorizon && game.comicProgressCrimsonHorizon[n]); }
  window.hughSeraEngagement = function(){ return { proposed: cp(531), engaged: cp(533) }; };
  function sync(){
    try {
      const e = window.hughSeraEngagement(); game.engagements = game.engagements || {};
      game.engagements.hugh_sera = e.engaged ? 'engaged' : e.proposed ? 'proposed' : null;
      if (!e.engaged || typeof window.fairTideResidentsState !== 'function') return;
      const r = window.fairTideResidentsState();
      if (r.hugh) r.relationship = 'Sera’s fiancé · Eve’s brother';
      if (r.sera) r.relationship = 'Hugh’s fiancée · Rheon’s younger sister';
    } catch (er) {}
  }
  const prevVisitors = window.syncArc42Visitors;
  if (typeof prevVisitors === 'function') window.syncArc42Visitors = function(){ const out = prevVisitors.apply(this, arguments); sync(); return out; };
  const prevSync = window.syncArc1StoryQuestProgress;
  window.syncArc1StoryQuestProgress = function(){ const out = typeof prevSync === 'function' ? prevSync.apply(this, arguments) : undefined; sync(); return out; };
  sync();
})();
