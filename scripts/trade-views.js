(function(){
  // -------------------------------------------------------------------
  // TRADE VIEWS -- three ways of seeing the trading half of the game at a glance (the Tradewinds side of Crimson Tide).
  //
  //  A. PRICE TREND (Market). Under the good you have selected, a small line chart of its price at this port over the last 14 days, with the usual
  //     level marked and a plain-language line ("12% below the usual: a good day to buy"). It is drawn from the same steady-price formula the market
  //     uses (price-book.js steadyMarketPrice), so it shows the port's own pattern and moves with its events; today's actual price is the dot.
  //  B. BEST DEALS (Market Intelligence). From the goods this port sells and what your price book remembers of other open ports, the five best
  //     trades from here: what to buy, where to sell, the profit per unit, what your hold and gold would earn, the days at sea and the danger on the way, ranked by
  //     profit a day. Only open ports, only goods you have actually seen a price for there, and it says how old each note is. A "Sail there" button
  //     goes straight to the normal "Set Sail?" step.
  //  C. CHART MAP (Sail). A chart of the home waters above the port cards: the nine home ports at their real places on the map, routes drawn from
  //     where you are with the sailing time on each, a ring on every port showing its danger, and a coin tag on the ports that are a good trade from
  //     here. Tap a port to sail. Ports beyond the home charts (the Crimson Horizon voyage) are on a winding trail underneath, in the order you
  //     opened them. The port cards below stay exactly as they were.
  //
  // Nothing here changes prices, saves or the rules; it only reads. Tune: TREND_DAYS, DEAL_COUNT.
  // -------------------------------------------------------------------
  const TREND_DAYS = 14, DEAL_COUNT = 5;
  function esc(s){ return String(s == null ? '' : s).replace(/[&<>"]/g, function(c){ return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function stp(portId, goodId, day){ return typeof window.steadyMarketPrice === 'function' ? window.steadyMarketPrice(portId, goodId, day) : 0; }
  function portOf(id){ return PORTS.find(function(p){ return p.id === id; }); }
  function sailDays(from, toId){
    const d = from && from.distances ? from.distances[toId] : null;
    if (!d) return null;
    const days = Math.max(1, d - ((game.ship && game.ship.sails >= 3) ? 1 : 0));
    return typeof window.ctTalentDays === 'function' ? window.ctTalentDays(days) : days;
  }
  function dangerRing(n){ return n <= 1 ? '#3fa66b' : n === 2 ? '#d6b04a' : '#d9663a'; }

  // ---- A. price trend ----
  function trendHtml(goodId){
    const g = GOODS[goodId]; if (!g || goodId === 'contraband') return '';
    const loc = game.location, day = game.day || 1;
    const first = Math.max(1, day - TREND_DAYS), pts = [];
    for (let d = first; d <= day; d++) { const p = stp(loc, goodId, d); if (p > 0) pts.push({ d: d, p: p }); }
    const wrap = function(inner){ return '<div id="ctTrend" style="margin-top:12px;border-top:1px solid rgba(205,163,55,.25);padding-top:8px;"><div style="font-size:.8rem;color:var(--gold);">📈 Price Trend — ' + esc(g.name) + '</div>' + inner + '</div>'; };
    if (pts.length < 4) return wrap('<div style="font-size:.74rem;opacity:.65;margin-top:4px;">Too early to show a trend. Check back in a few days.</div>');
    const W = 300, H = 74, padX = 6, padT = 8, padB = 14;
    const ps = pts.map(function(x){ return x.p; });
    const lo = Math.min.apply(null, ps), hi = Math.max.apply(null, ps), span = Math.max(1, hi - lo);
    const avg = ps.reduce(function(a, b){ return a + b; }, 0) / ps.length;
    const X = function(i){ return padX + (W - 2 * padX) * (pts.length === 1 ? 1 : i / (pts.length - 1)); };
    const Y = function(v){ return padT + (H - padT - padB) * (1 - (v - lo) / span); };
    const line = pts.map(function(x, i){ return (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(x.p).toFixed(1); }).join(' ');
    const area = line + ' L' + X(pts.length - 1).toFixed(1) + ' ' + (H - padB) + ' L' + X(0).toFixed(1) + ' ' + (H - padB) + ' Z';
    const today = game.marketPrices && game.marketPrices[loc] ? game.marketPrices[loc][goodId] : ps[ps.length - 1];
    const dot = today > 0 ? today : ps[ps.length - 1];
    const dotY = Math.min(H - padB, Math.max(padT, Y(dot)));
    const pct = Math.round((dot / avg - 1) * 100);
    const word = Math.abs(pct) < 5 ? 'about the usual price here' : pct < 0 ? Math.abs(pct) + '% below the usual: a good day to buy' : pct + '% above the usual: a good day to sell';
    const svg = '<svg viewBox="0 0 ' + W + ' ' + H + '" width="100%" role="img" aria-label="Price of ' + esc(g.name) + ' over the last ' + TREND_DAYS + ' days" style="display:block;margin-top:4px;">' +
      '<path d="' + area + '" fill="rgba(232,197,71,.13)"/>' +
      '<line x1="' + padX + '" x2="' + (W - padX) + '" y1="' + Y(avg).toFixed(1) + '" y2="' + Y(avg).toFixed(1) + '" stroke="rgba(255,255,255,.35)" stroke-dasharray="3 3"/>' +
      '<path d="' + line + '" fill="none" stroke="var(--gold)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>' +
      '<circle cx="' + X(pts.length - 1).toFixed(1) + '" cy="' + dotY.toFixed(1) + '" r="4" fill="#5aa9e6" stroke="#fff" stroke-width="1"/>' +
      '<text x="' + padX + '" y="' + (H - 2) + '" font-size="9" fill="currentColor" opacity=".6">day ' + pts[0].d + '</text>' +
      '<text x="' + (W - padX) + '" y="' + (H - 2) + '" font-size="9" fill="currentColor" opacity=".6" text-anchor="end">today</text>' +
      '</svg>';
    return wrap(svg + '<div style="font-size:.76rem;margin-top:2px;">Today <strong>' + dot + 'g</strong> is ' + word + '. <span style="opacity:.65;">(High ' + hi + 'g · low ' + lo + 'g · usual ~' + Math.round(avg) + 'g)</span></div>' +
      '<div style="font-size:.68rem;opacity:.55;margin-top:2px;">The line is the port’s usual pattern and its events; the blue dot is today’s price, which your own buying and selling can push off the line.</div>');
  }

  // ---- B. best deals ----
  function deals(limit){
    const out = [];
    try {
      const loc = game.location, here = game.marketPrices && game.marketPrices[loc];
      if (!here) return out;
      const cur = portOf(loc), book = game.priceBook || {}, cap = Math.max(0, Number(game.cargoCapacity) || 0);
      Object.keys(book).forEach(function(pid){
        if (pid === loc) return;
        if (typeof isPortUnlocked === 'function' && !isPortUnlocked(pid)) return;
        const port = portOf(pid); if (!port) return;
        const days = sailDays(cur, pid); if (!days) return;
        Object.keys(book[pid] || {}).forEach(function(gid){
          const e = book[pid][gid], buy = here[gid], gd = GOODS[gid];
          if (!e || !e.price || !buy || buy <= 0 || !gd || gid === 'contraband') return;
          if (typeof goodShownInMarket === 'function' && !goodShownInMarket(gid)) return;
          const profit = e.price - buy; if (profit <= 0) return;
          const qty = Math.max(1, Math.min(Math.floor(cap / (gd.weight || 1)), Math.floor((Number(game.gold) || 0) / buy)));   // what your hold and your purse would carry
          out.push({ good: gid, name: gd.name, icon: gd.icon, to: pid, toName: port.name, toIcon: port.icon, buy: buy, sell: e.price, profit: profit, qty: qty,
            gain: profit * qty, days: days, perDay: Math.round(profit * qty / days), age: Math.max(0, (game.day || 1) - (e.day || 0)), danger: port.danger || 1 });
        });
      });
      out.sort(function(a, b){ return b.perDay - a.perDay; });
      const picked = [], perPort = {};
      out.forEach(function(d){ if (picked.length >= (limit || DEAL_COUNT)) return; if ((perPort[d.to] || 0) >= 2) return; perPort[d.to] = (perPort[d.to] || 0) + 1; picked.push(d); });
      return picked;
    } catch (e) { return []; }
  }
  window.ctBestDeals = deals;
  function dealsHtml(){
    const list = deals(DEAL_COUNT);
    let h = '<div id="ctDeals" style="margin-top:10px;border-top:1px solid rgba(205,163,55,.25);padding-top:8px;"><strong style="color:var(--gold);">📊 Best deals from here</strong>';
    if (!list.length) return h + '<div style="font-size:.74rem;opacity:.65;margin-top:4px;">Nothing worth the sail yet. Visit other ports and the price book learns where the profit is.</div></div>';
    h += '<div style="font-size:.68rem;opacity:.6;margin:2px 0 4px;">Ranked by profit a day for what your hold and gold can carry, from the prices your book remembers.</div>';
    list.forEach(function(d){
      h += '<div style="padding:5px 0;border-top:1px solid rgba(255,255,255,.07);font-size:.78rem;">' +
        '<div>' + d.icon + ' <strong>' + esc(d.name) + '</strong> · buy <strong>' + d.buy + 'g</strong> here → sell at ' + d.toIcon + ' ' + esc(d.toName) + ' <strong>' + d.sell + 'g</strong> <span style="color:var(--success);">(+' + d.profit + ' each)</span></div>' +
        '<div style="opacity:.75;font-size:.72rem;">With your hold and purse ≈ <strong>+' + d.gain.toLocaleString() + 'g</strong> · ' + d.days + ' day' + (d.days === 1 ? '' : 's') + ' at sea · ~' + d.perDay.toLocaleString() + 'g a day · ' + '⚔️'.repeat(Math.min(5, d.danger)) +
        ' · note ' + (d.age === 0 ? 'from today' : d.age + ' day' + (d.age === 1 ? '' : 's') + ' old') + (d.age > 10 ? ' (may be out of date)' : '') +
        ' <button class="btn btn-small" style="margin-left:6px;" onclick="sailTo(\'' + d.to + '\')">⛵ Sail there</button></div></div>';
    });
    return h + '</div>';
  }

  // ---- C. chart map ----
  const HOME = {   // [longitude, latitude] of the home ports; Fair Tide is placed in the open water between Borneo and Java
    singapore: [103.8, 1.35], malacca: [102.25, 2.2], palembang: [104.75, -3.0], batavia: [106.85, -6.2], bangkok: [100.5, 13.75],
    hanoi: [105.85, 21.0], manila: [121.0, 14.6], kota_batu: [114.9, 4.9], fair_tide: [110.5, -1.5]
  };
  const LABEL = {   // [dx, dy, anchor] so neighbouring names do not collide
    singapore: [10, 14, 'start'], malacca: [-10, -6, 'end'], palembang: [-10, 4, 'end'], batavia: [10, 4, 'start'], bangkok: [10, 3, 'start'],
    hanoi: [10, 4, 'start'], manila: [-10, 4, 'end'], kota_batu: [10, 4, 'start'], fair_tide: [10, 4, 'start']
  };
  const LAND = [   // rough outlines [lon, lat], only to give the chart some shape
    [[98.3,16],[98.5,12],[99.2,9],[100,6.5],[101.5,3.5],[103.3,1.5],[104.2,1.4],[103.5,3],[102.8,6],[101,6.9],[100.3,8.5],[99.8,11],[100.1,12.8],[101.5,12.7],[102.6,11.5],[103.5,10.5],[105.2,8.7],[106.8,10.3],[108.8,11.3],[109.4,13],[108.7,15.5],[107,17.3],[106,19.3],[105.8,21],[106.7,21.3],[107.5,20.7],[108,21.5],[104,22.5],[102,22],[100.5,21.5],[99,20]],
    [[95.3,5.6],[97.5,5.2],[100.2,2.8],[103.3,0.4],[104.8,-1.4],[106,-3.3],[105.8,-5.8],[104.5,-5.9],[102.3,-4],[100.5,-1.5],[98.5,1.7],[96.3,3.7]],
    [[105.2,-6.8],[108.5,-6.4],[111.2,-6.5],[114.5,-7.8],[114.4,-8.6],[111,-8.3],[108,-7.8],[105.3,-6.9]],
    [[109,1.8],[110,1.5],[111.4,2.7],[113.5,3.6],[115.3,5.1],[117,6.9],[118.2,5.8],[119.2,5.2],[118,3.5],[117.7,1.2],[116.5,-1.5],[116.2,-3.6],[114.3,-4],[111.8,-3.2],[110.2,-2.8],[109,-0.5]],
    [[119.8,16],[120.5,18.5],[122.2,18.5],[122.3,16.5],[121.6,14.2],[124,13.2],[123.5,12.5],[121,13.7],[120.5,14.5]],
    [[122,7.2],[124,8.6],[126.5,7.5],[126,6.2],[125.2,6.1],[123,7]]
  ];
  const MW = 380, MH = 300, LON0 = 97, LON1 = 124, LAT0 = -9, LAT1 = 23;
  function mx(lon){ return (lon - LON0) / (LON1 - LON0) * MW; }
  function my(lat){ return (LAT1 - lat) / (LAT1 - LAT0) * MH; }
  function mapHtml(){
    const cur = portOf(game.location), list = deals(10), dealAt = {};
    list.forEach(function(d){ if (!dealAt[d.to] || d.profit > dealAt[d.to]) dealAt[d.to] = d.profit; });
    const top3 = {}; list.slice(0, 3).forEach(function(d){ top3[d.to] = true; });
    let s = '<svg viewBox="0 0 ' + MW + ' ' + MH + '" width="100%" role="img" aria-label="Chart of the home waters" style="display:block;border-radius:10px;background:radial-gradient(ellipse at 50% 40%, rgba(40,95,140,.38), rgba(12,30,52,.55));border:1px solid rgba(205,163,55,.3);">';
    LAND.forEach(function(poly){ s += '<path d="M' + poly.map(function(p){ return mx(p[0]).toFixed(1) + ' ' + my(p[1]).toFixed(1); }).join(' L') + ' Z" fill="rgba(176,150,92,.22)" stroke="rgba(232,197,71,.3)" stroke-width="1"/>'; });
    // routes from where you are
    const here = HOME[game.location];
    Object.keys(HOME).forEach(function(id){
      if (id === game.location || !here) return;
      if (typeof isPortUnlocked === 'function' && !isPortUnlocked(id)) return;
      const t = HOME[id], dd = sailDays(cur, id);
      const x1 = mx(here[0]), y1 = my(here[1]), x2 = mx(t[0]), y2 = my(t[1]);
      s += '<line x1="' + x1.toFixed(1) + '" y1="' + y1.toFixed(1) + '" x2="' + x2.toFixed(1) + '" y2="' + y2.toFixed(1) + '" stroke="rgba(232,197,71,.5)" stroke-width="1.2" stroke-dasharray="4 4"/>';
      if (dd) s += '<text x="' + ((x1 + x2) / 2).toFixed(1) + '" y="' + ((y1 + y2) / 2 - 2).toFixed(1) + '" font-size="9" fill="#f4e3a0" text-anchor="middle" stroke="rgba(10,25,45,.8)" stroke-width="2.5" paint-order="stroke">' + dd + 'd</text>';
    });
    Object.keys(HOME).forEach(function(id){
      const port = portOf(id); if (!port) return;
      const x = mx(HOME[id][0]), y = my(HOME[id][1]), lb = LABEL[id] || [10, 4, 'start'];
      const isCur = id === game.location, open = isCur || (typeof isPortUnlocked !== 'function') || isPortUnlocked(id);
      const click = (!isCur && open) ? ' onclick="sailTo(\'' + id + '\')" style="cursor:pointer;"' : '';
      const dd = sailDays(cur, id);
      s += '<g' + click + '><title>' + esc(port.name) + (isCur ? ' — you are here' : open ? ' — ' + (dd || '?') + ' day' + (dd === 1 ? '' : 's') + ' · danger ' + (port.danger || 1) : ' — locked') + '</title>';
      if (isCur) s += '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="9" fill="none" stroke="#5aa9e6" stroke-width="2"><animate attributeName="r" values="9;15;9" dur="2.4s" repeatCount="indefinite"/><animate attributeName="opacity" values="1;.1;1" dur="2.4s" repeatCount="indefinite"/></circle>';
      if (top3[id]) s += '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="12" fill="rgba(232,197,71,.18)" stroke="rgba(232,197,71,.6)" stroke-width="1"/>';
      s += '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="7" fill="' + (open ? 'rgba(12,30,52,.9)' : 'rgba(40,40,50,.8)') + '" stroke="' + (open ? dangerRing(port.danger || 1) : 'rgba(150,150,150,.6)') + '" stroke-width="2.4"/>' +
        '<text x="' + x.toFixed(1) + '" y="' + (y + 3.6).toFixed(1) + '" font-size="9.5" text-anchor="middle">' + (open ? port.icon : '🔒') + '</text>' +
        '<text x="' + (x + lb[0]).toFixed(1) + '" y="' + (y + lb[1]).toFixed(1) + '" font-size="10" fill="' + (isCur ? '#9fd0f5' : open ? '#f1e6bd' : 'rgba(210,210,210,.55)') + '" text-anchor="' + lb[2] + '" stroke="rgba(10,25,45,.85)" stroke-width="2.6" paint-order="stroke" font-family="Cinzel, serif">' + esc(port.name) + '</text>';
      if (dealAt[id]) s += '<text x="' + (x + lb[0]).toFixed(1) + '" y="' + (y + lb[1] + 10).toFixed(1) + '" font-size="8.5" fill="#ffd966" text-anchor="' + lb[2] + '" stroke="rgba(10,25,45,.85)" stroke-width="2.4" paint-order="stroke">💰 +' + dealAt[id] + ' each</text>';
      s += '</g>';
    });
    s += '</svg>';
    const wx = typeof window.seaWeatherLine === 'function' ? window.seaWeatherLine() : '';
    return s + '<div style="display:flex;flex-wrap:wrap;gap:4px 12px;font-size:.7rem;opacity:.75;margin:5px 2px 0;">' +
      '<span><span style="color:#3fa66b;">●</span> calm</span><span><span style="color:#d6b04a;">●</span> some risk</span><span><span style="color:#d9663a;">●</span> dangerous</span>' +
      '<span>💰 a good trade from here</span><span>Tap a port to sail</span></div>' + (wx ? '<div style="font-size:.74rem;margin:4px 2px 0;">' + wx + '</div>' : '');
  }
  function trailHtml(){
    const ids = (window.CRIMSON_HORIZON_PORTS || []).map(function(p){ return p.id; }).filter(function(id){ return portOf(id) && typeof isPortUnlocked === 'function' && isPortUnlocked(id); });
    if (!ids.length) return '';
    const cur = portOf(game.location), COLS = 4, DX = 92, DY = 66, X0 = 48, Y0 = 30;
    const pos = ids.map(function(id, i){ const r = Math.floor(i / COLS), c = i % COLS; return { id: id, x: X0 + (r % 2 ? COLS - 1 - c : c) * DX, y: Y0 + r * DY }; });
    const H = Y0 + (Math.ceil(ids.length / COLS) - 1) * DY + 44;
    let s = '<svg viewBox="0 0 380 ' + H + '" width="100%" role="img" aria-label="Trail of ports beyond the home charts" style="display:block;border-radius:10px;background:linear-gradient(rgba(12,30,52,.5),rgba(20,50,80,.35));border:1px solid rgba(205,163,55,.25);">';
    s += '<path d="M' + pos.map(function(p){ return p.x + ' ' + p.y; }).join(' L') + '" fill="none" stroke="rgba(232,197,71,.35)" stroke-width="1.6" stroke-dasharray="5 5"/>';
    pos.forEach(function(p){
      const port = portOf(p.id), isCur = p.id === game.location, dd = sailDays(cur, p.id);
      const name = port.name.length > 15 ? port.name.slice(0, 14) + '…' : port.name;
      s += '<g' + (isCur ? '' : ' onclick="sailTo(\'' + p.id + '\')" style="cursor:pointer;"') + '><title>' + esc(port.name) + (isCur ? ' — you are here' : '') + '</title>' +
        (isCur ? '<circle cx="' + p.x + '" cy="' + p.y + '" r="10" fill="none" stroke="#5aa9e6" stroke-width="2"><animate attributeName="r" values="10;16;10" dur="2.4s" repeatCount="indefinite"/><animate attributeName="opacity" values="1;.1;1" dur="2.4s" repeatCount="indefinite"/></circle>' : '') +
        '<circle cx="' + p.x + '" cy="' + p.y + '" r="9" fill="' + (window.ctPortRegion && window.ctPortRegion(p.id) === 'lunareth' ? 'rgba(18,96,102,.95)' : 'rgba(12,30,52,.92)') + '" stroke="' + dangerRing(port.danger || 1) + '" stroke-width="2.4"/>' +
        '<text x="' + p.x + '" y="' + (p.y + 4) + '" font-size="11" text-anchor="middle">' + port.icon + '</text>' +
        '<text x="' + p.x + '" y="' + (p.y + 22) + '" font-size="8.8" fill="' + (isCur ? '#9fd0f5' : '#f1e6bd') + '" text-anchor="middle" stroke="rgba(10,25,45,.85)" stroke-width="2.4" paint-order="stroke">' + esc(name) + '</text></g>';
    });
    s += '</svg>';
    return '<details id="ctTrail" style="margin-top:10px;"><summary style="cursor:pointer;font-size:.85rem;color:var(--gold);">🌊 Beyond the home charts — ' + ids.length + ' port' + (ids.length === 1 ? '' : 's') + ' on your trail</summary>' +
      '<div style="font-size:.7rem;opacity:.7;margin:4px 0;">In the order you opened them. Tap a port to sail. <span style="color:#6fd6d0;">● Lunareth side</span> · <span style="color:#9db8d8;">● Crimson Horizon</span></div>' + s + '</details>';
  }
  function chartPanel(){
    return '<div id="ctChart" style="margin-bottom:14px;">' + mapHtml() + trailHtml() + '</div>';
  }

  // ---- hooks ----
  const oldMarket = window.renderMarket;
  if (typeof oldMarket === 'function') window.renderMarket = function(){
    const r = oldMarket.apply(this, arguments);
    try {
      const detail = document.getElementById('marketDetail');
      if (detail && game.marketSelectedGood) { const old = document.getElementById('ctTrend'); if (old) old.remove(); detail.insertAdjacentHTML('beforeend', trendHtml(game.marketSelectedGood)); }
    } catch (e) { if (window.console) console.warn('price trend failed', e); }
    return r;
  };
  const oldIntel = window.renderIntel;
  if (typeof oldIntel === 'function') window.renderIntel = function(){
    const r = oldIntel.apply(this, arguments);
    try { const el = document.getElementById('marketIntel'); if (el) { const old = document.getElementById('ctDeals'); if (old) old.remove(); el.insertAdjacentHTML('beforeend', dealsHtml()); } } catch (e) { if (window.console) console.warn('best deals failed', e); }
    return r;
  };
  const oldNav = window.renderNavigation;
  if (typeof oldNav === 'function') window.renderNavigation = function(){
    const r = oldNav.apply(this, arguments);
    try {
      const grid = document.getElementById('navPortGrid');
      if (grid) { const old = document.getElementById('ctChart'); if (old) old.remove(); grid.insertAdjacentHTML('beforebegin', chartPanel()); }
    } catch (e) { if (window.console) console.warn('chart map failed', e); }
    return r;
  };
})();
