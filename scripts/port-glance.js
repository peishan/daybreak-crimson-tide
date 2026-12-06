(function(){
  // -------------------------------------------------------------------
  // PORT AT A GLANCE -- what you can do at the port you are in, drawn from what you already have on the go.
  //
  //   📖 the story continues here (a chapter waits at this port, or a story trade task is open here)
  //   📜 a delivery contract is for this port (how many you still owe, and how many you carry)
  //   ⚔️ a quest or bounty target can be found here
  //   🎲 today's port event is still waiting on the quay
  //   💰 something in your hold sells well here, against the usual price
  //   🧺 the local goods
  //
  // It shows as a card at the top of the Port screen, and as a short popup when you arrive if anything in it is something to act on (not for the local
  // goods alone). Nothing here changes any rules; it only reads. Tune: SELL_HIGH, MAX_CARD.
  // -------------------------------------------------------------------
  const SELL_HIGH = 1.12, MAX_CARD = 8, TREND_DAYS = 14;
  function esc2(s){ return typeof esc === 'function' ? esc(s) : String(s == null ? '' : s); }
  function portOf(id){ return (typeof PORTS !== 'undefined') ? PORTS.find(function(p){ return p.id === id; }) : null; }
  function goodName(id){ try { return GOODS[id] ? GOODS[id].icon + ' ' + GOODS[id].name : id; } catch (e) { return id; } }
  function held(id){ try { return Number((game.cargo || {})[id] || 0); } catch (e) { return 0; } }

  function items(portId){
    const out = [], port = portOf(portId); if (!port) return out;
    // the story
    try {
      const so = typeof window.crimsonHorizonObjectiveState === 'function' && game.arc42Complete ? String(window.crimsonHorizonObjectiveState()) : '';
      const m = /^complete_crimson_horizon_chapter_(\d+)$/.exec(so);
      if (m && typeof window.crimsonHorizonChapterPort === 'function' && window.crimsonHorizonChapterPort(Number(m[1])) === portId) {
        const ch = (window.CRIMSON_HORIZON_CHAPTERS || []).find(function(c){ return c.id === Number(m[1]); });
        out.push({ act: true, icon: '📖', text: 'The story continues here: <b>' + esc2(ch ? ch.title : 'the next chapter') + '</b>', btn: ['📖 Open Story', "goScreen('story')"] });
      }
      (window.STORY_PLACE_RULES || []).forEach(function(r){
        if (r.port !== portId) return;
        const fn = r.name === 'Memory Archive' ? window.memoryArchiveObjectiveState : window.arc9ObjectiveState, mm = r.re.exec(String(typeof fn === 'function' ? fn() : ''));
        if (mm && r.ids.indexOf(Number(mm[1])) >= 0) out.push({ act: true, icon: '📖', text: 'A chapter of the <b>' + esc2(r.name) + '</b> story waits here.', btn: ['📖 Open Story', "goScreen('story')"] });
      });
      const t = typeof window.storyTaskGate === 'function' ? window.storyTaskGate() : null;
      if (t && t.kind === 'trade' && (t.gate.tasks || []).some(function(k){ return k.port === portId; })) {
        out.push({ act: true, icon: '📖', text: 'Story trade task: ' + esc2((t.progress || []).filter(function(p){ return p.have < p.need; }).map(function(p){ return p.label + ' (' + p.have + '/' + p.need + ')'; }).join(' · ')), btn: ['🏪 Market', "switchPortTab('market')"] });
      }
    } catch (e) {}
    // deliveries and hunts
    try {
      (game.activeQuests || []).forEach(function(q){
        if (q.done) return;
        if (q.type === 'deliver' && (q.portId || q.port) === portId) {
          const left = Math.max(0, q.need - (q.c || 0)), have = held(q.good);
          out.push({ act: true, icon: '📜', text: '<b>' + esc2(q.name) + '</b>: ' + (q.c || 0) + '/' + q.need + ' delivered. ' + (have >= left ? '✓ You carry enough: sell it here.' : 'You carry ' + have + ' of the ' + left + ' still owed.'), btn: ['🏪 Market', "switchPortTab('market')"] });
        }
      });
      const hunts = [];
      [].concat(game.activeQuests || [], game.activeTempleQuests || [], game.bounties || []).forEach(function(q){
        if (!q || q.done || q.type !== 'kill' || !q.target || typeof window.enemyLocationText !== 'function') return;
        const where = window.enemyLocationText(q.target);
        if (where && where.toLowerCase().indexOf(port.name.toLowerCase()) >= 0) hunts.push(q.name + ' (' + (q.c || 0) + '/' + q.need + ')');
      });
      if (hunts.length) out.push({ act: true, icon: '⚔️', text: 'Your hunt is on in this port: ' + esc2(hunts.slice(0, 3).join(' · ')), btn: ['⚔️ Explore', "switchPortTab('explore')"] });
    } catch (e) {}
    // the quay event
    try {
      const st = game.portEvents, k = portId + ':' + (game.day || 1);
      if (Array.isArray(window.PORT_EVENT_DECK) && !(st && st.done && st.done[k])) out.push({ act: true, icon: '🎲', text: 'Something is happening on the quay today.', btn: ['⚔️ Explore', "switchPortTab('explore')"] });
    } catch (e) {}
    // something in the hold that sells high
    try {
      const today = (game.marketPrices || {})[portId] || {}, day = game.day || 1, hi = [];
      Object.keys(game.cargo || {}).forEach(function(g){
        if (!(held(g) > 0) || g === 'contraband' || !(today[g] > 0) || typeof window.steadyMarketPrice !== 'function') return;
        let sum = 0, n = 0; for (let d = Math.max(1, day - TREND_DAYS); d < day; d++) { const p = window.steadyMarketPrice(portId, g, d); if (p > 0) { sum += p; n++; } }
        if (n < 3) return; const avg = sum / n; if (today[g] >= avg * SELL_HIGH) hi.push({ g: g, p: today[g], pct: Math.round((today[g] / avg - 1) * 100) });
      });
      hi.sort(function(a, b){ return b.pct - a.pct; }).slice(0, 2).forEach(function(x){ out.push({ act: true, icon: '💰', text: goodName(x.g) + ' sells high here: <b>' + x.p + 'g</b> (+' + x.pct + '% on the usual), and you hold ' + held(x.g) + '.', btn: ['🏪 Market', "switchPortTab('market')"] }); });
    } catch (e) {}
    // local goods
    try {
      if ((port.specialties || []).length) out.push({ act: false, icon: '🧺', text: 'Local goods: ' + port.specialties.map(goodName).join(', ') + ' (cheapest here).' });
    } catch (e) {}
    return out;
  }
  window.ctPortGlance = items;

  function cardHtml(list){
    let h = '<div class="panel-title" style="font-size:.95rem;">📍 Here at a glance</div>';
    list.slice(0, MAX_CARD).forEach(function(it){
      h += '<div style="font-size:.8rem;margin:5px 0;display:flex;gap:8px;align-items:center;"><span>' + it.icon + '</span><span style="flex:1;">' + it.text + '</span>' +
        (it.btn ? '<button class="btn btn-small" onclick="' + it.btn[1] + '">' + it.btn[0] + '</button>' : '') + '</div>';
    });
    return h;
  }
  function mountCard(){
    try {
      const host = document.getElementById('portContent'), scr = document.getElementById('portScreen');
      if (!host || !scr || !scr.classList.contains('active') || typeof game === 'undefined' || !game || !game.location) return;
      const list = items(game.location);
      let el = document.getElementById('ctPortGlance');
      if (!list.length) { if (el) el.remove(); return; }
      if (!el) { el = document.createElement('div'); el.className = 'panel'; el.id = 'ctPortGlance'; el.style.cssText = 'margin-bottom:10px;border-color:rgba(232,197,71,.35);'; host.insertAdjacentElement('afterbegin', el); }
      el.innerHTML = cardHtml(list);
    } catch (e) {}
  }
  const prevMarket = window.renderMarket;
  if (typeof prevMarket === 'function') window.renderMarket = function(){ const r = prevMarket.apply(this, arguments); mountCard(); return r; };
  const prevUI = window.updateUI;
  if (typeof prevUI === 'function') window.updateUI = function(){ const r = prevUI.apply(this, arguments); mountCard(); return r; };

  // the popup on arrival: waits for any arrival story or fight to finish first
  let waiting = null;
  function popup(portId, tries){
    const ov = document.getElementById('modalOverlay');
    if ((game.inCombat || (ov && ov.classList.contains('active')) || (game.storyModalQueue && game.storyModalQueue.length)) && tries < 20) { waiting = setTimeout(function(){ popup(portId, tries + 1); }, 700); return; }
    waiting = null;
    if (game.inCombat || game.location !== portId || (ov && ov.classList.contains('active'))) return;
    const acts = items(portId).filter(function(it){ return it.act; });
    if (!acts.length) return;
    const port = portOf(portId), seen = {}, buttons = [];
    acts.forEach(function(it){ if (it.btn && !seen[it.btn[1]] && buttons.length < 2) { seen[it.btn[1]] = 1; buttons.push({ text: it.btn[0], action: function(){ closeModal(); try { new Function(it.btn[1])(); } catch (e) {} } }); } });
    buttons.push({ text: 'Close', action: function(){ closeModal(); } });
    showModal('📍 ' + (port ? port.name : 'Port') + ' at a glance', acts.slice(0, 6).map(function(it){ return it.icon + ' ' + it.text; }).join('<br><br>'), buttons);
  }
  window.ctPortArrival = function(portId){ if (waiting) clearTimeout(waiting); waiting = setTimeout(function(){ popup(portId, 0); }, 900); };
  const prevArrive = window.triggerArrivalStory;
  if (typeof prevArrive === 'function') window.triggerArrivalStory = function(portId){ const r = prevArrive.apply(this, arguments); try { window.ctPortArrival(portId); } catch (e) {} return r; };
})();
