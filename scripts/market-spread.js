(function(){
  // -------------------------------------------------------------------
  // MARKET SPREAD: the market now shows what a good SELLS for, and the stacked buy discounts have a floor.
  //
  // Why: the market screen only showed the buy price. Every buy discount (Aisyah, the Fair Tide Trading Post, Hedda, the Sharp Bargain talents and a port's
  // standing) multiplies the raw price, but selling pays the raw price, so at Fair Tide with everything stacked a good could cost about 60% of what it sold
  // for, and nothing on screen said so.
  //   * BUY_FLOOR: however many discounts stack, a good never costs less than 70% of the raw price (at most 30% off).
  //   * A "Sell here" line under the price in the market's good detail: the raw price a sale starts at, with the small sale bonuses (the Fair Dealer and
  //     Market Legend talents, and half a port's standing discount) worked out. A big sale still moves the price (scripts/market-economy.js).
  // Must load after every script that wraps haggleMultiplier (talents.js is the last).
  // -------------------------------------------------------------------
  const BUY_FLOOR = 0.70;
  window.ctBuyFloor = BUY_FLOOR;
  const oldHaggle = window.haggleMultiplier;
  if (typeof oldHaggle === 'function') {
    window.ctUncappedHaggle = function(){ return oldHaggle.apply(this, arguments); };
    window.haggleMultiplier = function(){ const m = oldHaggle.apply(this, arguments); return Math.max(BUY_FLOOR, m); };
  }
  function saleBonus(goodId){
    let b = 0;
    try { if (typeof window.ctTalentFx === 'function') b += window.ctTalentFx('sellEdge') || 0; } catch (e) {}
    try { const t = (typeof window.portStandingTier === 'function') ? window.portStandingTier(game.location) : null; if (t && goodId !== 'contraband') b += (t.discount || 0) * 0.5; } catch (e) {}
    return b;
  }
  window.ctSellPriceInfo = function(goodId){
    const row = game.marketPrices && game.marketPrices[game.location];
    const raw = row ? Number(row[goodId]) : 0; if (!(raw > 0)) return null;
    const b = saleBonus(goodId);
    return { raw: raw, bonus: b, each: Math.round(raw * (1 + b)) };
  };
  const oldRender = window.renderMarket;
  if (typeof oldRender === 'function') window.renderMarket = function(){
    const r = oldRender.apply(this, arguments);
    try {
      const det = document.getElementById('marketDetail'); if (!det) return r;
      const old = det.querySelector('.ct-sell-line'); if (old) old.remove();
      const strong = det.querySelector('strong'); const sel = game.marketSelectedGood;
      if (!strong || !sel) return r;
      const info = window.ctSellPriceInfo(sel); if (!info) return r;
      const holder = strong.parentElement && strong.parentElement.parentElement ? strong.parentElement : null; if (!holder) return r;
      const capped = typeof window.ctUncappedHaggle === 'function' && window.ctUncappedHaggle() < BUY_FLOOR;
      const note = (info.bonus > 0 ? ' (about ' + info.each + 'g with your sale bonuses)' : '') + (capped ? ' · buy discounts are at their ' + Math.round((1 - BUY_FLOOR) * 100) + '% limit' : '');
      holder.insertAdjacentHTML('afterend', '<div class="ct-sell-line" style="font-size:.78rem;opacity:.85;margin-top:-4px;margin-bottom:6px;">Sell here: <strong>' + info.raw + 'g</strong> each' + note + '</div>');
    } catch (e) {}
    return r;
  };
})();
