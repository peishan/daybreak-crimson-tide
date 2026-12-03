(function(){
  // -------------------------------------------------------------------
  // TIP: THE ANIMATED SERIES OPENS AT LEVEL 50. One banner per voyage the first time the voyage is at level 50 or higher (a save that is already past 50
  // sees it once too). Opening the series from the title screen is remembered ('ct_series_opened') so the First Voyage Guide can tick that step off.
  // State: game.seriesTipShown. Tune: SERIES_TIP_LEVEL (keep in step with SERIES_MIN_LEVEL in series-gate.js).
  // -------------------------------------------------------------------
  const SERIES_TIP_LEVEL = 50;
  function check(){
    try {
      if (typeof gameSessionActive === 'undefined' || !gameSessionActive || !game || game.seriesTipShown) return;
      if (level() < SERIES_TIP_LEVEL) return;
      game.seriesTipShown = true;
      if (typeof window.notify === 'function') window.notify({ icon: '🎞️', title: 'The animated series is open', text: 'You have reached Level ' + SERIES_TIP_LEVEL + '. Find the Animated Series button on the title screen. The first three episodes are free; the rest open as you read the matching chapters.', kind: 'info', duration: 9000 });
      else if (typeof toast === 'function') toast('🎞️ The animated series is open: find the button on the title screen.', 6000);
      if (typeof saveGameQuiet === 'function') saveGameQuiet();
    } catch (e) {}
  }
  window.checkSeriesTip = check;
  const old = window.updateUI;
  if (typeof old === 'function') window.updateUI = function(){ const r = old.apply(this, arguments); check(); return r; };
  document.addEventListener('click', function(e){
    try { if (e.target && e.target.closest && e.target.closest('#landingSeriesButton')) localStorage.setItem('ct_series_opened', '1'); } catch (er) {}
  }, true);
})();
