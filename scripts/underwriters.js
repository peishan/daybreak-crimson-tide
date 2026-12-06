(function(){
  // -------------------------------------------------------------------
  // THE HARBOUR UNDERWRITERS -- term insurance beside the one-off Voyage Insurance on the Tavern screen (scripts/voyage-insurance.js stays as it is).
  //
  //   🚢 Hull Cover     30 days. Whenever the hull takes damage (a storm, a lost fight at sea) 60% of it is made good again.
  //   📦 Trade Cover    30 days. Sell goods for less than they cost you and 70% of the shortfall is paid back, on every sale, up to a cap of ten times the premium.
  //   ⭐ No-claims      Every term that ends with no claim takes 10% off the next premiums (up to 30%). A claim wipes it.
  //   🔁 Auto-renew     Optional: a policy that runs out is bought again if you can afford it.
  //
  // Premiums rise with your level and ship. State: game.underwriters = { until: {hull, trade}, ncb, claims, paid, premiums, autoRenew, termClaims: {hull, trade}, tradeClaimed }.
  // Tune: POLICIES, NCB_STEP, NCB_MAX.
  // -------------------------------------------------------------------
  const TERM = 30, NCB_STEP = 0.1, NCB_MAX = 3;
  const POLICIES = {
    hull:  { icon: '🚢', name: 'Hull Cover',  rate: 0.60, text: 'When the hull takes damage, 60% of it is made good again.' },
    trade: { icon: '📦', name: 'Trade Cover', rate: 0.70, text: 'Sell goods for less than they cost you and 70% of the shortfall is paid back.' }
  };
  const LINES = [
    'The broker taps the ledger. “The sea keeps its own accounts, Captain. We only keep ours.”',
    'A clerk blots a page. “Nobody has ever been sorry to have been covered. Several have been sorry otherwise.”',
    'The broker smiles. “A good policy is one you never need and always renew.”',
    '“No claims this term? The Underwriters note it, and the Underwriters remember.”',
    'A wall of old policies, each stamped PAID. The broker points at the thinnest one. “That captain read the small print.”'
  ];
  function lvl(){ try { return Math.max(1, level()); } catch (e) { return 1; } }
  function st(){
    const u = game.underwriters = game.underwriters || {};
    u.until = u.until || {}; u.termClaims = u.termClaims || {}; u.ncb = u.ncb || 0; u.claims = u.claims || 0; u.paid = u.paid || 0; u.premiums = u.premiums || 0; u.tradeClaimed = u.tradeClaimed || 0;
    return u;
  }
  function active(k){ return (st().until[k] || 0) >= (game.day || 1); }
  function discount(){ return Math.min(NCB_MAX, st().ncb) * NCB_STEP; }
  function premium(k){
    const tier = (function(){ try { return Math.max(0, VESSELS.findIndex(function(v){ return v.id === currentVessel().id; })); } catch (e) { return 0; } })();
    const base = k === 'hull' ? 120 + 55 * tier + 4 * lvl() : 100 + 6 * lvl();
    return Math.max(20, Math.round(base * (1 - discount())));
  }
  window.ctUnderwriters = { state: st, premium: premium, active: active };

  function claim(k, amount, note){
    const u = st(); amount = Math.round(amount); if (amount <= 0) return 0;
    u.claims += 1; u.paid += amount; u.termClaims[k] = (u.termClaims[k] || 0) + 1; u.ncb = 0;
    if (typeof logEvent === 'function') logEvent('📜 Underwriters: ' + POLICIES[k].name + ' claim. ' + note, 'gold');
    return amount;
  }

  // ---- buying and renewing ----
  function buy(k, quiet){
    const u = st(), cost = premium(k);
    if ((game.gold || 0) < cost) { if (!quiet && typeof toast === 'function') toast('Needs ' + cost.toLocaleString() + ' gold.'); return false; }
    game.gold -= cost; u.premiums += cost;
    const from = active(k) ? u.until[k] : (game.day || 1); u.until[k] = from + TERM; u.termClaims[k] = 0;
    if (!quiet && typeof toast === 'function') toast(POLICIES[k].icon + ' ' + POLICIES[k].name + ' bought for ' + TERM + ' days (' + cost.toLocaleString() + 'g).', 3200);
    save(); return true;
  }
  window.ctBuyCover = function(k){ if (POLICIES[k]) { buy(k, false); redraw(); } };
  window.ctToggleAutoRenew = function(){ const u = st(); u.autoRenew = !u.autoRenew; save(); redraw(); };
  function save(){ try { if (typeof saveGameQuiet === 'function') saveGameQuiet(); } catch (e) {} try { if (typeof updateUI === 'function') updateUI(); } catch (e) {} }

  // each day: terms end (a clean one earns a no-claims step), and a lapsed policy may renew itself
  function checkTerms(){
    const u = st(), day = game.day || 1;
    Object.keys(POLICIES).forEach(function(k){
      if (u.until[k] && u.until[k] < day && !u['done_' + k + '_' + u.until[k]]) {
        u['done_' + k + '_' + u.until[k]] = true;
        if (!(u.termClaims[k] > 0)) { u.ncb = Math.min(NCB_MAX, u.ncb + 1); if (typeof toast === 'function') toast('⭐ ' + POLICIES[k].name + ' ended with no claims: a no-claims discount (' + Math.round(discount() * 100) + '%).', 3600); }
        const keys = Object.keys(u).filter(function(x){ return x.indexOf('done_') === 0; }); if (keys.length > 12) keys.slice(0, keys.length - 12).forEach(function(x){ delete u[x]; });
        if (u.autoRenew) buy(k, true);
      }
    });
  }
  const prevUI = window.updateUI;
  if (typeof prevUI === 'function') window.updateUI = function(){ const r = prevUI.apply(this, arguments); try { checkTerms(); } catch (e) {} return r; };

  // ---- hull cover: whatever the hull loses in a storm or a lost fight is partly made good ----
  function wrapHull(name){
    const f = window[name]; if (typeof f !== 'function') return;
    window[name] = function(){
      const before = Number(game.health);
      const r = f.apply(this, arguments);
      try {
        if (active('hull') && isFinite(before) && Number(game.health) < before) {
          const lost = before - Number(game.health), back = Math.round(lost * POLICIES.hull.rate * 10) / 10;
          game.health = Math.min(before, Number(game.health) + back);
          claim('hull', Math.max(1, back * 10), 'The hull lost ' + Math.round(lost) + '%; ' + Math.round(back) + '% is made good.');
          if (typeof toast === 'function') toast('🚢 Hull Cover: ' + Math.round(back) + '% of the damage is made good.', 3600);
          if (typeof updateUI === 'function') updateUI();
        }
      } catch (e) {}
      return r;
    };
  }
  wrapHull('handleVoyageEvent'); wrapHull('handleDefeat');

  // ---- trade cover: a sale below what the goods cost you is partly paid back ----
  const prevSell = window.sellGood;
  if (typeof prevSell === 'function') window.sellGood = function(goodId, qty){
    let short = 0, premiumCap = 0;
    try {
      if (active('trade') && goodId !== 'contraband') {
        const avail = Math.min(Number(qty) || 0, Number((game.cargo || {})[goodId] || 0)), avg = Number((game.cargoPurchaseCost || {})[goodId] || 0), price = Number((((game.marketPrices || {})[game.location]) || {})[goodId] || 0);
        if (avail > 0 && avg > 0 && price > 0 && price < avg) { short = (avg - price) * avail; premiumCap = premium('trade') * 10 - st().tradeClaimed; }
      }
    } catch (e) {}
    const r = prevSell.apply(this, arguments);
    try {
      if (short > 0 && premiumCap > 0) {
        const pay = Math.min(Math.round(short * POLICIES.trade.rate), premiumCap);
        if (pay > 0) {
          game.gold += pay; st().tradeClaimed += pay;
          claim('trade', pay, 'Sold ' + goodId.replace(/_/g, ' ') + ' at a loss of ' + Math.round(short) + 'g; ' + pay + 'g is paid back.');
          if (typeof toast === 'function') toast('📦 Trade Cover pays back ' + pay + 'g on that sale.', 3600);
          if (typeof updateUI === 'function') updateUI();
        }
      }
    } catch (e) {}
    return r;
  };
  // the trade cap resets with each new policy term
  const prevBuy = buy; // (kept for clarity: buying a new term resets the cap below)
  function resetCap(k){ if (k === 'trade') st().tradeClaimed = 0; }
  const origBuy = window.ctBuyCover;
  window.ctBuyCover = function(k){ const had = active(k); origBuy(k); if (!had && active(k)) resetCap(k); };

  // ---- the panel on the Tavern screen ----
  function panelHtml(){
    const u = st(), disc = Math.round(discount() * 100);
    let h = '<div class="panel-title">🏛️ Harbour Underwriters</div><p style="font-size:.82rem;margin-bottom:8px;opacity:.9;">' + LINES[Math.abs((game.day || 1)) % LINES.length] + '</p>';
    Object.keys(POLICIES).forEach(function(k){
      const p = POLICIES[k], on = active(k), left = on ? u.until[k] - (game.day || 1) + 1 : 0, cost = premium(k);
      h += '<div style="margin:8px 0;padding:6px 8px;border-radius:6px;background:rgba(255,255,255,.04);"><strong>' + p.icon + ' ' + p.name + '</strong> ' + (on ? '<span class="story-chip">✓ ' + left + ' day' + (left === 1 ? '' : 's') + ' left</span>' : '') +
        '<br><span style="font-size:.78rem;opacity:.85;">' + p.text + '</span><br><button class="btn btn-small ' + ((game.gold || 0) >= cost ? 'btn-success' : '') + '" style="margin-top:4px;" onclick="ctBuyCover(\'' + k + '\')">' + (on ? 'Extend 30 days' : 'Buy 30 days') + ' (' + cost.toLocaleString() + 'g)</button></div>';
    });
    h += '<div style="font-size:.76rem;opacity:.85;margin-top:6px;">⭐ No-claims discount: <b>' + disc + '%</b> (' + Math.min(NCB_MAX, u.ncb) + ' of ' + NCB_MAX + ' steps)' +
      ' · <label style="cursor:pointer;"><input type="checkbox" ' + (u.autoRenew ? 'checked ' : '') + 'onchange="ctToggleAutoRenew()"> Auto-renew</label></div>';
    h += '<div style="font-size:.72rem;opacity:.65;margin-top:4px;">Ledger: premiums ' + u.premiums.toLocaleString() + 'g · claims paid ' + u.paid.toLocaleString() + 'g (' + u.claims + ' claim' + (u.claims === 1 ? '' : 's') + ')</div>';
    return h;
  }
  function redraw(){ try { mount(); } catch (e) {} }
  function mount(){
    const anchor = document.getElementById('voyageInsuranceStatus'); if (!anchor) return;
    const host = anchor.closest('.panel'); if (!host) return;
    let p = document.getElementById('ctUnderwriters');
    if (!p) { p = document.createElement('div'); p.className = 'panel'; p.id = 'ctUnderwriters'; host.insertAdjacentElement('afterend', p); }
    p.innerHTML = panelHtml();
  }
  const prevTavern = window.renderTavern;
  if (typeof prevTavern === 'function') window.renderTavern = function(){ const r = prevTavern.apply(this, arguments); redraw(); return r; };
})();
