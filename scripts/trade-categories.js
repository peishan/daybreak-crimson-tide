(function(){
  // -------------------------------------------------------------------
  // TRADE CATEGORIES. The market and the cargo hold list every good in one long run. This groups them by type:
  //   * Market: a row of category chips above the goods strip (All, Food & Drink, Cloth & Clothing, ...). Picking one shows only that type.
  //   * Cargo hold: the goods you carry are grouped under a heading for each type.
  // Display only: prices, stock, quests and saves are untouched, and a good that has no category here is shown under Household & Crafts.
  // To place a new good, add it to MAP below (or give it good.category in the GOODS table). The chosen chip is a per-device preference.
  // -------------------------------------------------------------------
  const CATS = [
    { id: 'food',   icon: '🍽️', name: 'Food & Drink' },
    { id: 'cloth',  icon: '🧵', name: 'Cloth & Clothing' },
    { id: 'ship',   icon: '⚓', name: 'Ship & Hardware' },
    { id: 'home',   icon: '🏠', name: 'Household & Crafts' },
    { id: 'ore',    icon: '⛏️', name: 'Materials & Metals' },
    { id: 'lux',    icon: '💎', name: 'Luxuries & Gems' },
    { id: 'herb',   icon: '🌿', name: 'Medicine & Herbs' },
    { id: 'sacred', icon: '🏛️', name: 'Antiquities & Sacred' },
    { id: 'daybreak', icon: '🌅', name: 'Daybreak Finds' }
  ];
  const MAP = {
    food: ['rice','spices','rum','tea','coffee','nutmeg','fruits','pepper','dried_fruit','smoked_fish','salt','preserves','cider','moonleaf_tea','highland_cheese','mountain_tea','cliff_honey','spice_blend','island_grain'],
    cloth: ['silk','textiles','sailcloth','wool','woven_cloth','felt_blankets'],
    ship: ['rope','net_twine','boat_fittings','lamp_oil','timber','saddle_leather'],
    home: ['crockery','reed_mats','baskets','glass_lamps','wooden_toys','ochre_pottery','porcelain','handmade_paper','bound_notebooks'],
    ore: ['silver','gold_dust','river_slate','barrier_glass','camphor','ivory'],
    lux: ['pearls','shell_beads','bezoar'],
    herb: ['forest_herbs','moon_tonic'],
    sacred: ['antiquities','artifacts','contraband','temple_incense','school_scrolls']
  };
  const OF = {};
  Object.keys(MAP).forEach(function(c){ MAP[c].forEach(function(g){ OF[g] = c; }); });
  function catOf(id){
    const g = (typeof GOODS !== 'undefined') ? GOODS[id] : null;
    return (g && g.category) || OF[id] || 'home';
  }
  window.ctGoodCategory = catOf;
  window.CT_TRADE_CATEGORIES = CATS;
  const KEY = 'ct_market_cat';
  let cat = 'all';
  try { cat = localStorage.getItem(KEY) || 'all'; } catch (e) {}
  function setCat(c){ cat = c; try { localStorage.setItem(KEY, c); } catch (e) {} }

  // ---- Market ----
  const origShown = window.goodShownInMarket;
  let filtering = false;
  if (typeof origShown === 'function') {
    window.goodShownInMarket = function(g){
      const r = origShown.apply(this, arguments);
      return (filtering && cat !== 'all') ? (r && catOf(g) === cat) : r;
    };
  }
  function validGoods(){
    return Object.keys(GOODS).filter(function(g){
      try { if (!origShown(g)) return false; return Math.round(game.marketPrices[game.location][g] * (typeof haggleMultiplier === 'function' ? haggleMultiplier() : 1)) !== 0; } catch (e) { return false; }
    });
  }
  function drawChips(valid){
    const strip = document.getElementById('marketStrip'); if (!strip || !strip.parentNode) return;
    let row = document.getElementById('marketCats');
    if (!row) { row = document.createElement('div'); row.id = 'marketCats'; row.style.cssText = 'display:flex;gap:6px;overflow-x:auto;padding:2px 0 8px;'; strip.parentNode.insertBefore(row, strip); }
    const counts = {}; valid.forEach(function(g){ const c = catOf(g); counts[c] = (counts[c] || 0) + 1; });
    const chip = function(id, label, n){
      const on = cat === id;
      return '<button type="button" class="btn btn-small' + (on ? ' btn-success' : '') + '" data-mcat="' + id + '" style="white-space:nowrap;flex:0 0 auto;" aria-pressed="' + on + '">' + label + ' · ' + n + '</button>';
    };
    row.innerHTML = chip('all', 'All', valid.length) + CATS.filter(function(c){ return counts[c.id]; }).map(function(c){ return chip(c.id, c.icon + ' ' + c.name, counts[c.id]); }).join('');
    row.querySelectorAll('button[data-mcat]').forEach(function(b){ b.onclick = function(){ setCat(b.getAttribute('data-mcat')); window.renderMarket(); }; });
  }
  const origMarket = window.renderMarket;
  if (typeof origMarket === 'function') {
    window.renderMarket = function(){
      let valid = [];
      try { valid = validGoods(); } catch (e) {}
      if (cat !== 'all' && !valid.some(function(g){ return catOf(g) === cat; })) setCat('all');   // nothing of this type here: show everything
      filtering = true;
      try { origMarket.apply(this, arguments); } finally { filtering = false; }
      try { drawChips(valid); } catch (e) {}
    };
  }

  // ---- Cargo hold ----
  const origCargo = window.renderCargo;
  if (typeof origCargo === 'function') {
    window.renderCargo = function(){
      const r = origCargo.apply(this, arguments);
      try {
        const grid = document.getElementById('cargoGrid'); if (!grid) return r;
        const byName = {}; Object.keys(GOODS).forEach(function(g){ byName[GOODS[g].name] = g; });
        const items = Array.prototype.slice.call(grid.querySelectorAll('.cargo-item')); if (!items.length) return r;
        const groups = {};
        items.forEach(function(el){ const n = el.querySelector('.cargo-name'); const g = n ? byName[n.textContent.trim()] : null; const c = g ? catOf(g) : 'home'; (groups[c] = groups[c] || []).push(el); });
        grid.innerHTML = '';
        CATS.forEach(function(c){
          if (!groups[c.id]) return;
          const h = document.createElement('div'); h.className = 'ct-cargo-cat'; h.style.cssText = 'grid-column:1/-1;font-size:.8rem;opacity:.8;margin:6px 0 0;border-bottom:1px solid rgba(255,255,255,.15);padding-bottom:2px;';
          h.textContent = c.icon + ' ' + c.name + ' · ' + groups[c.id].length; grid.appendChild(h);
          groups[c.id].forEach(function(el){ grid.appendChild(el); });
        });
      } catch (e) {}
      return r;
    };
  }
})();
