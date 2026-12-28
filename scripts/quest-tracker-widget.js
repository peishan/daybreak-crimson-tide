(function(){
  // -------------------------------------------------------------------
  // QUEST TRACKER WIDGET — a small collapsible side panel, always
  // reachable regardless of which screen is active (San's report:
  // checking Tavern's Quest Board or the Explore tab's Bounty Board
  // meant navigating all the way back to a regular Port, which isn't
  // even possible without first leaving Pirate Cove/Inter-World's own
  // screen). Sits outside every .screen div (appended directly near
  // </body>, not inside any of them), so toggling between screens never
  // hides it — it's the one piece of UI that's genuinely always there.
  //
  // Purely a read-only mirror of the exact same questBoardHTML()/
  // bountyBoardHTML() output already used by the Tavern and Explore tabs
  // — same data, same markup, nothing new invented, nothing duplicated
  // or re-tracked. Both boards are already fully passive displays (no
  // buttons of their own — progress is driven entirely by
  // checkQuestProgress()/checkBountyProgress() elsewhere), so reusing
  // their markup here carries no interactivity risk.
  // -------------------------------------------------------------------

  let open = false, lastHtml = '';

  function renderQuestTrackerContent(){
    const content = document.getElementById('ctQuestTrackerContent');
    if (!content) return;
    let html = '';
    // Captain's Rewards first — the most time-sensitive item (claiming
    // resets once a real day), and San's whole reason for this addition:
    // claiming a daily reward used to mean a trip to the Tavern first.
    // Reuses loginRewardsHTML() verbatim (core-engine.js) — same markup,
    // same claimDailyReward() button, nothing duplicated.
    try {
      html += '<div class="panel"><div class="panel-title">🎁 Captain\'s Rewards</div>' + loginRewardsHTML() + '</div>';
    } catch(e) {}
    try { if (typeof window.ctWaterWrapHTML === 'function') html += window.ctWaterWrapHTML(); } catch(e) {}
    try {
      html += '<div class="panel"><div class="panel-title">🎯 Quest Board</div>' + questBoardHTML() + '</div>';
    } catch(e) {}
    try {
      html += '<div class="panel">' + bountyBoardHTML() + '</div>';
    } catch(e) {}
    html = html || '<p style="font-size:.85rem;opacity:.6;">Nothing to report yet.</p>';
    // Quest progress can change without a screen redraw (a sale, a fight), so a drawer left open goes stale: it is rebuilt by a timer too.
    // Nothing is touched when the markup is the same, or while a box inside the drawer has the cursor (typing an amount), so nothing blinks or loses text.
    if (html === lastHtml) return;
    if (content.contains(document.activeElement) && /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName)) return;
    lastHtml = html;
    content.innerHTML = html;
  }
  window.renderQuestTrackerWidget = renderQuestTrackerContent;

  window.toggleQuestTracker = function(){
    open = !open;
    const panel = document.getElementById('ctQuestTrackerPanel');
    if (panel) panel.classList.toggle('open', open);
    if (open) { lastHtml = ''; renderQuestTrackerContent(); }
  };

  // Small badge on the collapsed tab itself when a daily reward is ready
  // to claim, so it's noticeable without opening the panel at all.
  function refreshQuestTrackerBadge(){
    const badge = document.getElementById('ctQuestTrackerBadge');
    if (!badge) return;
    try {
      prepareLoginRewards();
      badge.style.display = game.dailyRewardClaimed ? 'none' : 'block';
    } catch(e) {}
  }

  // Keeps the panel's contents live while it's left open (e.g. a Bounty
  // ticking up mid-session) without paying the cost of rebuilding it on
  // every single updateUI() call while collapsed. The badge, being cheap,
  // is still checked every time either way.
  const oldUpdateUIForQuestTracker = window.updateUI;
  window.updateUI = function(){
    const result = oldUpdateUIForQuestTracker.apply(this, arguments);
    if (open) renderQuestTrackerContent();
    refreshQuestTrackerBadge();
    return result;
  };
  setInterval(function(){ if (open) { try { renderQuestTrackerContent(); } catch (e) {} } }, 1500);
})();
