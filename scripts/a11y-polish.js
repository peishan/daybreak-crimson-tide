(function(){
  // -------------------------------------------------------------------
  // COMFORT AND ACCESSIBILITY. Three small things, all per-device display preferences (localStorage):
  //   Text size  Normal, Large or Larger. Scales the page text; layout is unchanged.
  //   Motion     Auto (follow the device's "reduce motion" setting), Reduce or Full. Reduce turns off
  //              animations and transitions; it never touches video, audio or the game itself.
  //   Labels     Icon-only buttons (the home button, the objectives button, close crosses) get a name a
  //              screen reader can read.
  // Nothing here changes gameplay, saves or story. Settings gets a Text size and a Motion picker.
  // -------------------------------------------------------------------
  var KM = 'ct_motion', KT = 'ct_text_size';
  var SIZES = { normal: ['Normal', 100], large: ['Large', 112.5], larger: ['Larger', 125] };
  var MOTION = { auto: 'Auto (follow my device)', reduce: 'Reduce motion', full: 'Full motion' };
  function get(k, d){ try { return localStorage.getItem(k) || d; } catch(e) { return d; } }
  function put(k, v){ try { localStorage.setItem(k, v); } catch(e) {} }
  function sizePref(){ var v = get(KT, 'normal'); return SIZES[v] ? v : 'normal'; }
  function motionPref(){ var v = get(KM, 'auto'); return MOTION[v] ? v : 'auto'; }
  function deviceReduces(){ try { return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch(e) { return false; } }
  function motionOn(){ var p = motionPref(); return p === 'reduce' || (p === 'auto' && deviceReduces()) ? 'reduce' : 'full'; }

  var st = document.createElement('style');
  st.textContent = 'html[data-motion="reduce"] *, html[data-motion="reduce"] *::before, html[data-motion="reduce"] *::after { animation-duration: .01ms !important; animation-iteration-count: 1 !important; animation-delay: 0s !important; transition-duration: .01ms !important; transition-delay: 0s !important; scroll-behavior: auto !important; }';
  (document.head || document.documentElement).appendChild(st);

  function apply(){
    var el = document.documentElement;
    el.style.fontSize = sizePref() === 'normal' ? '' : SIZES[sizePref()][1] + '%';
    el.setAttribute('data-motion', motionOn());
  }
  apply();
  try { var mq = window.matchMedia('(prefers-reduced-motion: reduce)'); (mq.addEventListener || mq.addListener).call(mq, 'change', apply); } catch(e) {}
  window.ctSetTextSize = function(v){ if (SIZES[v]) put(KT, v); apply(); return sizePref(); };
  window.ctSetMotion = function(v){ if (MOTION[v]) put(KM, v); apply(); return motionPref(); };

  // Names for icon-only buttons.
  var NAMES = { '✕': 'Close', '✖': 'Close', '×': 'Close', '🏠': 'Home', '🎯': 'Objectives, rewards and bounties', '🔊': 'Sound', '🔇': 'Sound off', '🎵': 'Music' };
  function label(root){
    try {
      (root || document).querySelectorAll('button:not([aria-label]), [role="button"]:not([aria-label])').forEach(function(b){
        var t = (b.textContent || '').trim();
        if (/[A-Za-z0-9]/.test(t)) return;
        var n = b.getAttribute('title') || NAMES[t] || (t && NAMES[Array.from(t)[0]]);
        if (n) b.setAttribute('aria-label', n);
      });
    } catch(e) {}
  }
  var timer = 0;
  function later(){ clearTimeout(timer); timer = setTimeout(function(){ label(document); }, 400); }
  function watch(){ label(document); try { new MutationObserver(later).observe(document.body, { childList: true, subtree: true }); } catch(e) {} }
  if (document.body) watch(); else window.addEventListener('DOMContentLoaded', watch);
  window.ctA11yLabel = label;

  // Settings: Text size and Motion, under the colour theme.
  var oldSettings = window.showSettings;
  if (typeof oldSettings === 'function') {
    window.showSettings = function(){
      var r = oldSettings.apply(this, arguments);
      try {
        var anchor = document.getElementById('ctThemeSelect') || document.getElementById('landingDifficultyEdit');
        if (anchor && !document.getElementById('ctTextSizeSelect')) {
          var add = function(id, text, opts, cur, fn){
            var lab = document.createElement('label'); lab.style.cssText = 'font-size:.8rem;color:var(--gold);'; lab.textContent = text; lab.setAttribute('for', id);
            var sel = document.createElement('select'); sel.id = id; sel.style.cssText = anchor.style.cssText;
            Object.keys(opts).forEach(function(k){ var o = document.createElement('option'); o.value = k; o.textContent = Array.isArray(opts[k]) ? opts[k][0] : opts[k]; if (k === cur) o.selected = true; sel.appendChild(o); });
            sel.onchange = function(){ fn(sel.value); };
            anchor.insertAdjacentElement('afterend', sel); anchor.insertAdjacentElement('afterend', lab); anchor = sel;
          };
          add('ctTextSizeSelect', 'Text size', SIZES, sizePref(), window.ctSetTextSize);
          add('ctMotionSelect', 'Motion', MOTION, motionPref(), window.ctSetMotion);
        }
        label(document);
      } catch(e) {}
      return r;
    };
  }
})();
