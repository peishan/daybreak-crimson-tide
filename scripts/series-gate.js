(function(){
  // -------------------------------------------------------------------
  // THE ANIMATED SERIES IS FOR EXPERIENCED CREWS: the landing-screen "Animated Series" button only appears once the voyage has reached level SERIES_MIN_LEVEL.
  // On the landing screen the level comes from the saved voyage (no save, or a new one, means the button stays hidden); in a running game it is the live level.
  // This only controls the button. series.html itself is still protected by its own key (series/config.json), which is handed out separately.
  // Tune: SERIES_MIN_LEVEL.
  // -------------------------------------------------------------------
  const SERIES_MIN_LEVEL = 50, KEY = 'daybreak_crimson_tide_v2';
  function levelNow(){
    try {
      if (typeof gameSessionActive !== 'undefined' && gameSessionActive && typeof level === 'function') return level();
      const raw = localStorage.getItem(KEY); if (!raw) return 1;
      const g = JSON.parse(raw), xp = Number(g.xpTotal != null ? g.xpTotal : g.xp) || 0;
      let l = 1; while (50 * l * (l + 1) <= xp && l < 100000) l++;
      return l;
    } catch (e) { return 1; }
  }
  function apply(){
    const b = document.getElementById('landingSeriesButton');
    if (b) b.style.display = levelNow() >= SERIES_MIN_LEVEL ? '' : 'none';
  }
  window.seriesUnlocked = function(){ return levelNow() >= SERIES_MIN_LEVEL; };
  ['renderLandingSaveState', 'loadGame', 'startGame', 'saveGame', 'renderLanding'].forEach(function(n){
    const old = window[n];
    if (typeof old === 'function') window[n] = function(){ const r = old.apply(this, arguments); try { apply(); } catch (e) {} return r; };
  });
  apply();
  window.addEventListener('load', function(){ apply(); setTimeout(apply, 800); });
})();
