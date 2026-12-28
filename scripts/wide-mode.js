(function(){
  // -------------------------------------------------------------------
  // TABLET / PC MODE: on a wide screen the game uses the width instead of staying in a phone-sized column. The panels on the main screens flow
  // into two columns, the header, stat pills and tab bar stay full width, and the text size and the touch-sized buttons ease back for a mouse.
  // Setting "Screen layout" (Settings): Auto (wide from 800 px up, so a tablet or a PC, not a phone), Phone, or Tablet / PC.
  // Per-device preference (localStorage 'ct_layout'), not part of the save. All the work is a class on <html>: html.ct-wide.
  // Tune: AUTO_MIN, MAX_WIDTH and the CSS below.
  // -------------------------------------------------------------------
  const KEY = 'ct_layout', AUTO_MIN = 800, MAX_WIDTH = 1240;
  const MODES = ['auto', 'phone', 'wide'];

  function mode(){ let m = 'auto'; try { m = localStorage.getItem(KEY) || 'auto'; } catch (e) {} return MODES.indexOf(m) < 0 ? 'auto' : m; }
  function setMode(m){ if (MODES.indexOf(m) < 0) m = 'auto'; try { localStorage.setItem(KEY, m); } catch (e) {} apply(); return m; }
  function isWide(){ const m = mode(); return m === 'wide' || (m === 'auto' && window.innerWidth >= AUTO_MIN); }
  function apply(){ const w = isWide(); document.documentElement.classList.toggle('ct-wide', w); return w; }

  const css = `
html.ct-wide{--ct-phone-max:${MAX_WIDTH}px;}
html.ct-wide body{font-size:15px;}
html.ct-wide button,html.ct-wide .btn,html.ct-wide .action-btn{min-height:0;}
html.ct-wide .game-container{width:min(100%,var(--ct-phone-max));max-width:var(--ct-phone-max);padding:10px 22px;box-sizing:border-box;}
/* the main screens: header, pills and tab bar across the top, then the panels in two columns */
html.ct-wide #portScreen .game-container,html.ct-wide #navigateScreen .game-container,html.ct-wide #logScreen .game-container,
html.ct-wide #shipyardScreen .game-container,html.ct-wide #equipmentScreen .game-container,html.ct-wide #achievementsScreen .game-container,
html.ct-wide #bestiaryScreen .game-container{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));column-gap:18px;align-items:start;}
html.ct-wide .screen .game-container>.header,html.ct-wide .screen .game-container>.stats-bar,html.ct-wide .screen .game-container>.nav-bar,
html.ct-wide .screen .game-container>.ct-bottom-settings,html.ct-wide .screen .game-container>.main-grid{grid-column:1/-1;order:-2;}
html.ct-wide #portScreen .game-container>#mainGoalPanel,html.ct-wide #portScreen .game-container>#objectiveActionPanel{grid-column:1/-1;order:-1;}
html.ct-wide #portScreen .game-container>.main-grid{order:0;}
html.ct-wide .game-container>.panel{margin:0 0 16px;min-width:0;}
html.ct-wide .main-grid{grid-template-columns:minmax(280px,340px) minmax(0,1fr);}
/* crew, story and the tavern/inventory grids: keep them readable at width */
html.ct-wide #partyDetail{max-width:1000px;margin-left:auto;margin-right:auto;}
html.ct-wide .story-journal,html.ct-wide #storyScreen .panel{max-width:1000px;margin-left:auto;margin-right:auto;}
html.ct-wide .modal,html.ct-wide .modal-content{max-width:640px;}
/* the title picture is portrait art: show it whole and centred, with a soft fill at the sides, not stretched */
html.ct-wide .crimson-landing{max-width:min(100%,900px);margin:0 auto;}
`;
  const style = document.createElement('style'); style.id = 'ctWideModeCss'; style.textContent = css; (document.head || document.documentElement).appendChild(style);

  apply();
  let t = null; window.addEventListener('resize', function(){ clearTimeout(t); t = setTimeout(apply, 120); });

  // ---- settings ----
  const oldSettings = window.showSettings;
  if (typeof oldSettings === 'function') {
    window.showSettings = function(){
      const r = oldSettings.apply(this, arguments);
      try {
        const diff = document.getElementById('landingDifficultyEdit');
        if (diff && !document.getElementById('ctLayoutRow')) {
          const wrap = document.createElement('div'); wrap.id = 'ctLayoutRow'; wrap.style.cssText = 'display:grid;gap:7px;min-width:0;';
          const sel = 'padding:10px;border:1px solid var(--sand);border-radius:7px;background:rgba(0,0,0,.35);color:var(--parchment);';
          const cur = mode();
          wrap.innerHTML = '<label for="ctLayoutSel" style="font-size:.8rem;color:var(--gold);">Screen layout</label>' +
            '<select id="ctLayoutSel" style="' + sel + '">' +
            [['auto', 'Auto (wide on a tablet or a PC)'], ['phone', 'Phone (one narrow column)'], ['wide', 'Tablet / PC (use the full width)']].map(function(o){ return '<option value="' + o[0] + '"' + (o[0] === cur ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select>' +
            '<div style="font-size:.74rem;opacity:.8;line-height:1.4;">Applies at once and is remembered on this device. Wide layout puts the panels in two columns.</div>';
          wrap.querySelector('#ctLayoutSel').addEventListener('change', function(e){ setMode(e.target.value); });
          const timed = document.getElementById('ctWaterSettingRow') || document.getElementById('ctTimedRemRow');
          diff.parentNode.insertBefore(wrap, timed || diff.previousElementSibling || diff);
        }
      } catch (e) {}
      return r;
    };
  }

  window.ctLayout = { mode: mode, setMode: setMode, isWide: isWide, apply: apply, AUTO_MIN: AUTO_MIN };
})();
