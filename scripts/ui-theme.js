(function(){
  // -------------------------------------------------------------------
  // UI THEME. assets/ui-theme.css holds the colours; this picks which one
  // is on, by setting <html data-theme="deep|horizon"> (no attribute = Classic).
  //
  //   auto     (default) Deep Tide, switching to Crimson Horizon once the sequel begins
  //   deep     Deep Tide always
  //   horizon  Crimson Horizon always
  //   classic  the original colours
  //
  // The choice is a per-device display preference (localStorage), picked in Settings.
  // -------------------------------------------------------------------
  const KEY = 'ct_theme';
  const CHOICES = [
    ['auto', 'Auto (Deep Tide, Crimson Horizon in the sequel)'],
    ['deep', 'Deep Tide'],
    ['horizon', 'Crimson Horizon'],
    ['classic', 'Classic'],
    ['emerald', 'Emerald Lagoon'],
    ['amber', 'Amber Dusk'],
    ['violet', 'Violet Night'],
    ['rose', 'Coral Rose'],
    ['forest', 'Forest Green'],
    ['slate', 'Midnight Slate'],
    ['contrast', 'High Contrast']
  ];
  function pref(){
    let v = null;
    try { v = localStorage.getItem(KEY); } catch(e) {}
    return CHOICES.some(function(c){ return c[0] === v; }) ? v : 'auto';
  }
  function sequelOn(){
    return typeof game !== 'undefined' && !!(game && game.arc42Complete && game.comicProgressCrimsonHorizon && game.comicProgressCrimsonHorizon[1]);
  }
  function effective(){
    const p = pref();
    if (p === 'auto') return sequelOn() ? 'horizon' : 'deep';
    return p;
  }
  function apply(){
    const t = effective(), el = document.documentElement;
    if (t === 'classic') el.removeAttribute('data-theme');
    else if (el.getAttribute('data-theme') !== t) el.setAttribute('data-theme', t);
    setBar(t);
    return t;
  }
  window.ctApplyTheme = apply;
  window.ctSetTheme = function(v){
    try { localStorage.setItem(KEY, v); } catch(e) {}
    return apply();
  };
  window.ctThemeChoices = CHOICES;
  // swatches: [background, accent, gold]
  const SWATCH = { auto: ['#08192a', '#b3283f', '#f2c95c'], deep: ['#08192a', '#b3283f', '#f2c95c'], horizon: ['#0b0e26', '#cf3b45', '#f5c76a'], classic: ['#1a3a52', '#8b0000', '#e8c547'],
    emerald: ['#08231f', '#1fa37a', '#f0d27a'],
    amber: ['#1c1008', '#d9822b', '#ffcf6b'],
    violet: ['#150d2c', '#b24ac2', '#f2d27c'],
    rose: ['#230d17', '#e0556f', '#ffd08a'],
    forest: ['#0c1d0f', '#5aa05a', '#e8d27a'],
    slate: ['#10161d', '#6f8aa8', '#e6c36a'],
    contrast: ['#000814', '#ff4d6a', '#ffe14d'] };
  const BAR = { classic: '#0d1f2d', deep: '#08192a', horizon: '#0b0e26' };
  function setBar(t){ try { const m = document.querySelector('meta[name="theme-color"]'); if (m) m.setAttribute('content', BAR[t] || (SWATCH[t] || [])[0] || '#0d1f2d'); } catch(e) {} }
  window.ctEffectiveTheme = effective;
  apply();

  // The sequel can begin (or a different save can load) at any refresh.
  const oldUpdateUI = window.updateUI;
  if (typeof oldUpdateUI === 'function') {
    window.updateUI = function(){
      const r = oldUpdateUI.apply(this, arguments);
      try { apply(); } catch(e) {}
      return r;
    };
  }

  // Log screen: a row of swatches, so a theme can be picked at a glance during play.
  function drawPanel(p){
    const cur = pref();
    p.innerHTML = '<div class="panel-title">🎨 Colour theme</div><div style="display:flex;gap:6px;flex-wrap:wrap;">' + CHOICES.map(function(c){
      const s = SWATCH[c[0]] || SWATCH.deep, name = c[0] === 'auto' ? 'Auto' : c[1];
      return '<button class="btn btn-small ' + (c[0] === cur ? 'btn-success' : '') + '" data-th="' + c[0] + '" title="' + c[1] + '" style="display:inline-flex;align-items:center;gap:6px;">' +
        '<span style="display:inline-flex;border-radius:50%;overflow:hidden;width:18px;height:18px;border:1px solid rgba(255,255,255,.5);"><span style="flex:2;background:' + s[0] + '"></span><span style="flex:1;background:' + s[1] + '"></span><span style="flex:1;background:' + s[2] + '"></span></span>' + name + '</button>';
    }).join('') + '</div><p style="font-size:.76rem;opacity:.75;margin-top:8px;">Colour only. It is kept on this device. Auto is Deep Tide, and Crimson Horizon once the sequel begins.</p>';
    p.querySelectorAll('button[data-th]').forEach(function(b){ b.onclick = function(){ window.ctSetTheme(b.dataset.th); drawPanel(p); }; });
  }
  function mountPanel(){
    const btn = document.querySelector('button[onclick="exportSave()"]'), anchor = document.getElementById('ctDifficultyPanel') || document.getElementById('ctSnapshotsPanel') || (btn && btn.closest('.panel'));
    if (!anchor) return;
    let p = document.getElementById('ctThemePanel');
    if (!p) { p = document.createElement('div'); p.className = 'panel'; p.id = 'ctThemePanel'; anchor.insertAdjacentElement('beforebegin', p); }
    drawPanel(p);
  }
  window.addEventListener('load', function(){ setTimeout(function(){
    mountPanel();
    const oldGo = window.goScreen;
    if (typeof oldGo === 'function' && !oldGo.__theme) { const g = function(name){ const r = oldGo.apply(this, arguments); if (name === 'log') mountPanel(); return r; }; g.__theme = true; window.goScreen = g; }
  }, 450); });

  // Settings: a Theme picker above Difficulty.
  const oldSettings = window.showSettings;
  if (typeof oldSettings === 'function') {
    window.showSettings = function(){
      const r = oldSettings.apply(this, arguments);
      try {
        const diff = document.getElementById('landingDifficultyEdit');
        if (diff && !document.getElementById('ctThemeSelect')) {
          const label = document.createElement('label');
          label.style.cssText = 'font-size:.8rem;color:var(--gold);';
          label.textContent = 'Colour theme';
          const sel = document.createElement('select');
          sel.id = 'ctThemeSelect';
          sel.style.cssText = diff.style.cssText;
          const cur = pref();
          CHOICES.forEach(function(c){
            const o = document.createElement('option'); o.value = c[0]; o.textContent = c[1]; if (c[0] === cur) o.selected = true; sel.appendChild(o);
          });
          sel.onchange = function(){ window.ctSetTheme(sel.value); };
          const diffLabel = diff.previousElementSibling;
          diff.parentNode.insertBefore(label, diffLabel || diff);
          diff.parentNode.insertBefore(sel, diffLabel || diff);
        }
      } catch(e) {}
      return r;
    };
  }
})();
