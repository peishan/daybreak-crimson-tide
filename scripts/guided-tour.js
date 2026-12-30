(function(){
  // -------------------------------------------------------------------
  // GUIDED TOUR. A spotlight walk-through of the main screen: the screen dims, the real button or panel is lit
  // up, and a small card says what it is ("3 of 8", Back / Next / Skip tour). It complements the First Voyage
  // Guide checklist (scripts/tutorial.js), which stays as the thing that ticks off as you play.
  //
  //   * Starts from the welcome popup ("Show me the ropes") and from a button in the Guide checklist;
  //     window.ctTourStart() opens it any time.
  //   * Each step names the element it lights up. A step whose element is not on screen is skipped.
  //   * Back / Next buttons, arrow keys and Enter move along; Escape or Skip tour closes it.
  //   * Nothing behind the dim layer can be tapped while it is open. Nothing is saved except a flag in
  //     game.tutorial.tourDone, so the checklist knows the tour has been seen.
  // -------------------------------------------------------------------
  function toPort(tab){
    try { if (typeof goScreen === 'function' && !(document.getElementById('portScreen') || {}).classList.contains('active')) goScreen('port'); } catch(e) {}
    try { if (tab && typeof switchPortTab === 'function') switchPortTab(tab); } catch(e) {}
  }
  const STEPS = [
    { sel:'#portScreen .stats-bar', pre:function(){ toPort(); }, title:'Your numbers',
      text:'Gold, hull, cargo, the day, your level and your XP are all along the top. Voyages take days, so keep an eye on the day counter.' },
    { sel:'#mainGoalPanel', pre:function(){ toPort(); }, title:'The Current Objective',
      text:'This yellow box always says what the story needs next. If you are ever lost, read it first.' },
    { sel:'#portScreen .nav-btn[onclick*="\'story\'"]', pre:function(){ toPort(); }, title:'Story',
      text:'The chapters live here. Start with Chapter 1; the story and the level gates both move the game along.' },
    { sel:'#portScreen .tab-btn[onclick*="\'market\'"]', pre:function(){ toPort('market'); }, title:'Market',
      text:'Each port is cheapest in the goods it makes. Buy cheap here, sell dear somewhere else.' },
    { sel:'#portScreen .tab-btn[onclick*="\'explore\'"]', pre:function(){ toPort('explore'); }, title:'Explore',
      text:'Harbour fights and the daily Bounty Board give XP and loot. You need levels to open the next port, so this is where you earn them.' },
    { sel:'#portScreen .nav-btn[onclick*="\'navigate\'"]', pre:function(){ toPort(); }, title:'Sail',
      text:'Pick a port on the chart and set sail. Voyages take days and can bring encounters, and a faster ship gets there sooner.' },
    { sel:'#portScreen .nav-btn[onclick*="\'tavern\'"]', pre:function(){ toPort(); }, title:'Tavern',
      text:'Quests and contracts, a rest when you are hurt, and crew to hire once you are Level 5 and have read Chapter 2.' },
    { sel:'.ct-guide-shortcut', pre:function(){ toPort(); }, title:'The Guide',
      text:'The checklist ticks off as you play. This button brings it back whenever you want it, and the tour lives inside it.' }
  ];

  let S = null;   // the open tour: { i, layer, spot, card, raf, onKey, onResize }

  function visible(el){ if (!el) return false; const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; }
  function find(sel){
    let list; try { list = Array.prototype.slice.call(document.querySelectorAll(sel)); } catch(e) { return null; }
    return list.filter(visible)[0] || null;
  }
  function esc(s){ return String(s).replace(/[&<>"]/g, function(c){ return ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'})[c]; }); }

  function ensureStyle(){
    if (document.getElementById('ctTourStyle')) return;
    const s = document.createElement('style'); s.id = 'ctTourStyle';
    s.textContent =
      '#ctTour{position:fixed;inset:0;z-index:1000000;}' +
      '#ctTour .tour-block{position:absolute;inset:0;background:transparent;}' +
      '#ctTour .tour-spot{position:fixed;border-radius:14px;box-shadow:0 0 0 100vmax rgba(8,5,22,.76);outline:3px solid #9bd36a;outline-offset:0;pointer-events:none;transition:left .22s ease,top .22s ease,width .22s ease,height .22s ease;}' +
      '#ctTour .tour-card{position:fixed;box-sizing:border-box;width:min(360px,calc(100vw - 24px));background:#fbf6ea;color:#1b1630;border-radius:18px;padding:16px 18px 14px;box-shadow:0 10px 36px rgba(0,0,0,.5);font-family:system-ui,-apple-system,Segoe UI,sans-serif;}' +
      '#ctTour .tour-arrow{position:absolute;width:18px;height:18px;background:#fbf6ea;transform:rotate(45deg);border-radius:3px;}' +
      '#ctTour .tour-top{display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:.82rem;color:#5b5570;}' +
      '#ctTour .tour-top button{background:none;border:0;color:#5b5570;font:inherit;cursor:pointer;padding:6px 2px;}' +
      '#ctTour .tour-title{font-size:1.2rem;font-weight:700;margin:6px 0 6px;color:#14102a;}' +
      '#ctTour .tour-text{font-size:.95rem;line-height:1.5;color:#3a3450;margin-bottom:14px;}' +
      '#ctTour .tour-foot{display:flex;align-items:center;justify-content:space-between;gap:10px;}' +
      '#ctTour .tour-dots{display:flex;align-items:center;gap:5px;flex-wrap:wrap;}' +
      '#ctTour .tour-dots i{display:block;width:8px;height:8px;border-radius:4px;background:#4a1fa8;opacity:.9;}' +
      '#ctTour .tour-dots i.todo{background:#d9d3ea;opacity:1;}' +
      '#ctTour .tour-dots i.cur{width:22px;}' +
      '#ctTour .tour-btns{display:flex;gap:8px;}' +
      '#ctTour .tour-btns button{min-width:64px;padding:10px 16px;border-radius:999px;font:inherit;font-weight:600;cursor:pointer;border:2px solid #d9d3ea;background:#fff;color:#4a1fa8;}' +
      '#ctTour .tour-btns button.next{background:#4a1fa8;border-color:#4a1fa8;color:#fff;}';
    document.head.appendChild(s);
  }

  function place(){
    if (!S) return;
    const st = STEPS[S.list[S.i]];
    const el = find(st.sel);
    if (!el) { return; }
    const pad = 6, vw = window.innerWidth, vh = window.innerHeight;
    const r = el.getBoundingClientRect();
    const sp = S.spot;
    sp.style.left = Math.max(2, r.left - pad) + 'px'; sp.style.top = Math.max(2, r.top - pad) + 'px';
    sp.style.width = Math.min(vw - 4, r.width + pad * 2) + 'px'; sp.style.height = (r.height + pad * 2) + 'px';
    const card = S.card, arrow = S.arrow;
    const ch = card.offsetHeight, cw = card.offsetWidth, gap = 16;
    const spotBottom = r.bottom + pad, spotTop = r.top - pad;
    let top, below = true;
    if (spotBottom + gap + ch <= vh - 8) top = spotBottom + gap;
    else if (spotTop - gap - ch >= 8) { top = spotTop - gap - ch; below = false; }
    else { top = Math.max(8, vh - ch - 8); below = spotBottom < top; }
    let left = r.left + r.width / 2 - cw / 2;
    left = Math.max(12, Math.min(vw - cw - 12, left));
    card.style.left = left + 'px'; card.style.top = top + 'px';
    const ax = Math.max(22, Math.min(cw - 22, r.left + r.width / 2 - left));
    arrow.style.left = (ax - 9) + 'px';
    arrow.style.top = below ? '-7px' : '';
    arrow.style.bottom = below ? '' : '-7px';
    arrow.style.display = (top >= spotBottom || top + ch <= spotTop) ? 'block' : 'none';
  }
  function schedule(){ if (!S || S.raf) return; S.raf = requestAnimationFrame(function(){ if (S) { S.raf = 0; place(); } }); }

  function show(i){
    if (!S) return;
    S.i = i;
    const idx = S.list[i], st = STEPS[idx];
    try { if (st.pre) st.pre(); } catch(e) {}
    const total = S.list.length;
    let dots = ''; for (let k = 0; k < total; k++) dots += '<i class="' + (k < i ? '' : k === i ? 'cur' : 'todo') + '"></i>';
    S.card.innerHTML =
      '<div class="tour-arrow"></div>' +
      '<div class="tour-top"><span class="tour-count">' + (i + 1) + ' of ' + total + '</span><button type="button" class="tour-skip">Skip tour</button></div>' +
      '<div class="tour-title" id="ctTourTitle">' + esc(st.title) + '</div>' +
      '<div class="tour-text">' + esc(st.text) + '</div>' +
      '<div class="tour-foot"><div class="tour-dots">' + dots + '</div><div class="tour-btns">' +
      (i > 0 ? '<button type="button" class="back">Back</button>' : '') +
      '<button type="button" class="next">' + (i === total - 1 ? 'Done' : 'Next') + '</button></div></div>';
    S.arrow = S.card.querySelector('.tour-arrow');
    S.card.querySelector('.tour-skip').onclick = function(){ close(); };
    const back = S.card.querySelector('.back'); if (back) back.onclick = function(){ show(S.i - 1); };
    const next = S.card.querySelector('.next'); next.onclick = function(){ if (S.i >= S.list.length - 1) close(); else show(S.i + 1); };
    // let a screen or tab switch settle, then bring the target into view and light it up
    setTimeout(function(){
      if (!S || S.i !== i) return;
      const el = find(st.sel);
      if (el && el.scrollIntoView) { try { el.scrollIntoView({ block:'center', inline:'center' }); } catch(e) {} }
      place();
      setTimeout(place, 120);
      try { next.focus({ preventScroll:true }); } catch(e) {}
    }, 90);
  }

  function close(){
    if (!S) return;
    const s = S; S = null;
    if (s.raf) cancelAnimationFrame(s.raf);
    window.removeEventListener('keydown', s.onKey, true);
    window.removeEventListener('resize', s.onResize);
    window.removeEventListener('scroll', s.onResize, true);
    if (s.layer && s.layer.parentNode) s.layer.parentNode.removeChild(s.layer);
    try { if (game.tutorial) game.tutorial.tourDone = true; if (typeof saveGameQuiet === 'function') saveGameQuiet(); } catch(e) {}
  }

  window.ctTourClose = close;
  window.ctTourStart = function(){
    if (S) return;
    if (typeof gameSessionActive !== 'undefined' && !gameSessionActive) return;
    try { if (typeof closeModal === 'function') closeModal(); } catch(e) {}
    ensureStyle();
    // work out which steps can actually be shown from here (some screens may not carry every element)
    toPort();
    const layer = document.createElement('div'); layer.id = 'ctTour'; layer.setAttribute('role', 'dialog'); layer.setAttribute('aria-modal', 'true'); layer.setAttribute('aria-labelledby', 'ctTourTitle');
    layer.innerHTML = '<div class="tour-block"></div><div class="tour-spot"></div><div class="tour-card"></div>';
    document.body.appendChild(layer);
    S = { i:0, list:[], layer:layer, spot:layer.querySelector('.tour-spot'), card:layer.querySelector('.tour-card'), arrow:null, raf:0 };
    S.list = STEPS.map(function(s, i){ return i; }).filter(function(i){ return !!find(STEPS[i].sel); });
    if (!S.list.length) { S.layer = layer; close(); return; }
    S.onKey = function(ev){
      if (!S) return;
      if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); close(); }
      else if (ev.key === 'ArrowRight' || ev.key === 'Enter') { ev.preventDefault(); ev.stopPropagation(); const n = S.card.querySelector('.next'); if (n) n.click(); }
      else if (ev.key === 'ArrowLeft') { ev.preventDefault(); ev.stopPropagation(); const b = S.card.querySelector('.back'); if (b) b.click(); }
    };
    S.onResize = schedule;
    window.addEventListener('keydown', S.onKey, true);
    window.addEventListener('resize', S.onResize);
    window.addEventListener('scroll', S.onResize, true);
    show(0);
  };
  window.ctTourOpen = function(){ return !!S; };
})();
