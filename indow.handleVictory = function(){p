(function(){
  // -------------------------------------------------------------------
  // RUNE SOCKETS AND GEAR AFFIXES -- a second layer on gear, adapted from Legends of Daybreak's item system.
  //
  //   Affixes  New gear that drops, is rewarded or is crafted (tier 2 and up) may roll one small bonus, e.g. "Keen +7 ATK". It is fixed at the
  //            level you found the piece. Shop gear never rolls one, and taking a piece off and putting it back never re-rolls it.
  //   Sockets  Better gear has sockets: weapon and armour 1 at tier 2, 2 at tier 3, 3 at tier 4+; head, hands, feet, rings and amulet 1 at tier 3+.
  //   Runes    Six kinds (Ember ATK, Tide MAG, Bulwark DEF, Vital HP, Gale SPD, Spring MP) in three tiers. A rune's strength follows YOUR level
  //            (a small fraction of it), so a socketed rune keeps up as you grow. They drop from victories (12%, bosses 50%), are cut at the Rune
  //            Cutter (gold, tier I only), and three of a kind fuse into the next tier. Socketing is free and a rune can be taken out again.
  //
  // The panel is on the Equipment screen under Craft Gear. State: game.runes = { ember1: 3, ... } (stock) and, on each gear piece, runes: ['ember1'],
  // affix: { id, stat, val }, affixRolled: true. Tune: PER_LEVEL, TIER_MULT, DROP_CHANCE, AFFIXES.
  // -------------------------------------------------------------------
  const TYPES = {
    ember:   { name: 'Ember',   icon: '🔥', stat: 'atk',     label: 'ATK' },
    tide:    { name: 'Tide',    icon: '🌊', stat: 'magic',   label: 'MAG' },
    bulwark: { name: 'Bulwark', icon: '🛡️', stat: 'defense', label: 'DEF' },
    vital:   { name: 'Vital',   icon: '❤️', stat: 'hp',      label: 'HP' },
    gale:    { name: 'Gale',    icon: '💨', stat: 'spd',     label: 'SPD' },
    spring:  { name: 'Spring',  icon: '💧', stat: 'mp',      label: 'MP' }
  };
  const TYPE_IDS = Object.keys(TYPES);
  const ROMAN = ['', 'I', 'II', 'III'];
  const PER_LEVEL = { atk: 0.01, magic: 0.01, defense: 0.003, hp: 0.05, spd: 0.002, mp: 0.02 };   // at tier mult 1, per player level. A full set of tier III runes is worth about half of what typical gear gives (see tests/balance-sim.js, preset `built`)
  const TIER_MULT = [0, 0.35, 0.7, 1.2];
  const DROP_CHANCE = 0.12, BOSS_DROP_CHANCE = 0.5, FUSE = 3;
  const CUT_BASE = 60, CUT_PER_LEVEL = 2;
  const AFFIXES = [
    { id: 'keen',   name: 'Keen',   stat: 'atk',     label: 'ATK', mult: 1,   slots: ['weapon', 'ring1', 'ring2', 'amulet'] },
    { id: 'arcane', name: 'Arcane', stat: 'magic',   label: 'MAG', mult: 1,   slots: ['weapon', 'ring1', 'ring2', 'amulet'] },
    { id: 'sturdy', name: 'Sturdy', stat: 'defense', label: 'DEF', mult: 1,   slots: ['armor', 'head', 'hands', 'feet', 'ring1', 'ring2', 'amulet'] },
    { id: 'hale',   name: 'Hale',   stat: 'hp',      label: 'HP',  mult: 5,   slots: ['armor', 'head', 'hands', 'feet', 'ring1', 'ring2', 'amulet'] },
    { id: 'swift',  name: 'Swift',  stat: 'spd',     label: 'SPD', mult: 0.4, slots: ['weapon', 'armor', 'head', 'hands', 'feet', 'ring1', 'ring2', 'amulet'] },
    { id: 'wise',   name: 'Wise',   stat: 'mp',      label: 'MP',  mult: 2,   slots: ['armor', 'head', 'hands', 'ring1', 'ring2', 'amulet'] }
  ];
  window.CT_RUNE_TYPES = TYPES;

  function lvl(){ try { return Math.max(1, level()); } catch (e) { return 1; } }
  function esc(s){ return String(s == null ? '' : s).replace(/[&<>"]/g, function(c){ return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function stock(){ game.runes = game.runes || {}; return game.runes; }
  function parse(id){ const m = /^([a-z]+)([1-3])$/.exec(id || ''); return m && TYPES[m[1]] ? { type: m[1], tier: +m[2] } : null; }
  function runeName(id){ const r = parse(id); return r ? TYPES[r.type].icon + ' ' + TYPES[r.type].name + ' ' + ROMAN[r.tier] : id; }
  function runeValue(id, L){ const r = parse(id); if (!r) return 0; const T = TYPES[r.type]; return Math.max(1, Math.round(PER_LEVEL[T.stat] * TIER_MULT[r.tier] * (L || lvl()))); }
  function runeText(id){ const r = parse(id); return r ? '+' + runeValue(id) + ' ' + TYPES[r.type].label : ''; }
  window.ctRuneName = runeName; window.ctRuneValue = runeValue;

  function giveRune(id, n){ const s = stock(); s[id] = (s[id] || 0) + (n || 1); }
  window.ctGiveRune = giveRune;

  // ---------- sockets ----------
  function socketCount(item){
    if (!item) return 0;
    const t = Number(item.tier || 1), slot = item.slot;
    if (slot === 'weapon' || slot === 'armor') return t >= 4 ? 3 : t >= 3 ? 2 : t >= 2 ? 1 : 0;
    return t >= 3 ? 1 : 0;
  }
  window.ctSocketCount = socketCount;
  function runesOf(item){ return item && Array.isArray(item.runes) ? item.runes.filter(parse) : []; }

  // ---------- affixes ----------
  function rollAffix(item, chance){
    const slot = item.slot, pool = AFFIXES.filter(function(a){ return a.slots.indexOf(slot) >= 0; });
    if (!pool.length || Math.random() >= chance) return null;
    const a = pool[Math.floor(Math.random() * pool.length)];
    const base = 1 + lvl() * 0.04, jitter = 0.7 + Math.random() * 0.6;
    return { id: a.id, stat: a.stat, val: Math.max(1, Math.round(base * a.mult * jitter)) };
  }
  function affixText(item){
    if (!item || !item.affix) return '';
    const a = AFFIXES.find(function(x){ return x.id === item.affix.id; });
    return a ? a.name + ' +' + item.affix.val + ' ' + a.label : '';
  }

  const prevAdd = window.addGearToInventory;
  window.addGearToInventory = function(item){
    if (item && typeof item === 'object' && !item.affixRolled) {
      item = Object.assign({}, item, { affixRolled: true });
      const tier = Number(item.tier || 1);
      if (!window.__ctNoAffix && tier >= 2 && !item.forCompanion && !item.noAffix && item.slot) {
        const af = rollAffix(item, item.crafted ? 0.8 : 0.4);
        if (af) item.affix = af;
      }
    }
    return prevAdd.call(this, item);
  };
  function quiet(name){
    const f = window[name]; if (typeof f !== 'function') return;
    window[name] = function(){ const was = window.__ctNoAffix; window.__ctNoAffix = true; try { return f.apply(this, arguments); } finally { window.__ctNoAffix = was; } };
  }
  ['buyEquipment', 'unequipGear', 'equipGear'].forEach(quiet);

  // ---------- numbers ----------
  const prevBonuses = window.gearBonuses;
  window.gearBonuses = function(memberId){
    const out = prevBonuses.apply(this, arguments);
    const eq = (game.equippedGear && game.equippedGear[memberId]) || {};
    const L = lvl();
    Object.keys(eq).forEach(function(slot){
      const it = eq[slot]; if (!it) return;
      if (it.affix && out[it.affix.stat] !== undefined) out[it.affix.stat] += Number(it.affix.val || 0);
      const n = socketCount(it);
      runesOf(it).slice(0, n).forEach(function(id){ const r = parse(id); out[TYPES[r.type].stat] += runeValue(id, L); });
    });
    return out;
  };

  const prevStats = window.gearItemStats;
  window.gearItemStats = function(item){
    let s = prevStats.apply(this, arguments);
    if (!item) return s;
    const bits = [];
    const aff = affixText(item); if (aff) bits.push('✨ ' + aff);
    const n = socketCount(item);
    if (n) {
      const rs = runesOf(item).slice(0, n); let g = '';
      for (let i = 0; i < n; i++) g += rs[i] ? TYPES[parse(rs[i]).type].icon : '◇';
      bits.push(g);
    }
    return bits.length ? s + ' · ' + bits.join(' · ') : s;
  };
  // items that differ by affix or runes must not collapse into one stack
  window.ctGearSig = function(item){
    if (!item) return '';
    const bits = [];
    if (item.affix) bits.push(item.affix.id + item.affix.val);
    const rs = runesOf(item); if (rs.length) bits.push(rs.join(','));
    return bits.length ? '|' + bits.join('|') : '';
  };

  // selling a socketed piece returns its runes
  function refundRunes(item){ runesOf(item).forEach(function(id){ giveRune(id, 1); }); }
  const prevSell = window.sellGearItem;
  if (typeof prevSell === 'function') window.sellGearItem = function(i){
    const raw = (game.equipmentInventory || [])[i]; if (raw) refundRunes(raw);
    return prevSell.apply(this, arguments);
  };
  const prevSellAll = window.sellAllOfGearItem;
  if (typeof prevSellAll === 'function') window.sellAllOfGearItem = function(i){
    const ref = (game.equipmentInventory || [])[i];
    if (ref) {
      const key = window.ctGearSig(ref) + '#' + (ref.id || ref.name);
      (game.equipmentInventory || []).forEach(function(it){ if ((window.ctGearSig(it) + '#' + (it.id || it.name)) === key) refundRunes(it); });
    }
    return prevSellAll.apply(this, arguments);
  };

  // ---------- drops ----------
  function dropTier(L){
    const r = Math.random();
    if (L >= 150) return r < 0.1 ? 3 : r < 0.5 ? 2 : 1;
    if (L >= 60) return r < 0.3 ? 2 : 1;
    return 1;
  }
  const prevVictory = window.handleVictory;
  window.handleVictory = function(){
    const live = !!(game.inCombat && !game.combatResolved);
    const enemy = game.combatEnemy;
    const out = prevVictory.apply(this, arguments);
    try {
      if (live && game.combatResolved && enemy && enemy.kind !== 'training') {
        const boss = !!(enemy.boss || /boss|guardian|titan/.test(String(enemy.kind || '')));
        if (Math.random() < (boss ? BOSS_DROP_CHANCE : DROP_CHANCE)) {
          const id = TYPE_IDS[Math.floor(Math.random() * TYPE_IDS.length)] + dropTier(lvl());
          giveRune(id, 1);
          if (typeof logEvent === 'function') logEvent('💠 The fight left a rune behind: ' + runeName(id) + ' (' + runeText(id) + ').', 'good');
          if (typeof toast === 'function') toast('💠 Found ' + runeName(id), 3200);
        }
      }
    } catch (e) {}
    return out;
  };

  // ---------- actions ----------
  function refresh(){
    try { if (typeof saveGameQuiet === 'function') saveGameQuiet(); else if (typeof saveGame === 'function') saveGame(); } catch (e) {}
    try { if (typeof renderEquipment === 'function') renderEquipment(); } catch (e) {}
    try { if (typeof updateUI === 'function') updateUI(); } catch (e) {}
  }
  window.ctSocketRune = function(memberId, slot, runeId){
    const it = game.equippedGear && game.equippedGear[memberId] && game.equippedGear[memberId][slot];
    if (!it || !parse(runeId)) return false;
    const n = socketCount(it), rs = runesOf(it);
    if (rs.length >= n) { toast('No empty socket on that piece.'); return false; }
    if (!(stock()[runeId] > 0)) { toast('You do not have that rune.'); return false; }
    stock()[runeId]--; if (!stock()[runeId]) delete stock()[runeId];
    it.runes = rs.concat([runeId]);
    toast('💠 ' + runeName(runeId) + ' set in ' + it.name + '.', 2400);
    refresh(); return true;
  };
  window.ctUnsocketRune = function(memberId, slot, idx){
    const it = game.equippedGear && game.equippedGear[memberId] && game.equippedGear[memberId][slot];
    const rs = runesOf(it); if (!it || !rs[idx]) return false;
    giveRune(rs[idx], 1); rs.splice(idx, 1); it.runes = rs;
    toast('Rune taken out and kept.', 2000); refresh(); return true;
  };
  window.ctFuseRune = function(id){
    const r = parse(id); if (!r || r.tier >= 3) return false;
    if ((stock()[id] || 0) < FUSE) { toast('Needs ' + FUSE + ' of the same rune.'); return false; }
    stock()[id] -= FUSE; if (!stock()[id]) delete stock()[id];
    const up = r.type + (r.tier + 1); giveRune(up, 1);
    toast('💠 Fused into ' + runeName(up) + '.', 2600); refresh(); return true;
  };
  function cutCost(){ return CUT_BASE + CUT_PER_LEVEL * lvl(); }
  window.ctCutRune = function(type){
    if (!TYPES[type]) return false;
    const c = cutCost();
    if ((game.gold || 0) < c) { toast('Needs ' + c.toLocaleString() + ' gold.'); return false; }
    game.gold -= c; giveRune(type + '1', 1);
    toast('💠 Cut a ' + runeName(type + '1') + '.', 2200); refresh(); return true;
  };

  // ---------- panel ----------
  function panelHtml(){
    let h = '<div class="panel-title">💠 Runes &amp; Sockets</div>';
    h += '<p style="font-size:.82rem;opacity:.8;margin-bottom:10px;">Runes drop from victories (more often from bosses). Set them in the sockets of better gear (tier 2 and up). A rune grows with your level, and three of a kind fuse into the next tier. You can always take one back out.</p>';
    const s = stock(), ids = Object.keys(s).filter(function(k){ return s[k] > 0 && parse(k); }).sort();
    h += '<div style="margin-bottom:10px;"><strong style="font-size:.85rem;">Your runes</strong><br>';
    if (!ids.length) h += '<span style="font-size:.8rem;opacity:.65;">None yet.</span>';
    ids.forEach(function(id){
      const r = parse(id);
      h += '<span class="story-chip" style="margin:2px 6px 2px 0;display:inline-block;">' + esc(runeName(id)) + ' ×' + s[id] + ' · ' + runeText(id) +
        (r.tier < 3 ? ' <button class="btn btn-small" style="padding:0 6px;margin-left:4px;" onclick="ctFuseRune(\'' + id + '\')"' + (s[id] >= FUSE ? '' : ' disabled') + '>Fuse ' + FUSE + '</button>' : '') + '</span>';
    });
    h += '</div>';
    h += '<div style="margin-bottom:12px;"><strong style="font-size:.85rem;">Rune Cutter</strong> <span style="font-size:.78rem;opacity:.75;">(tier I, ' + cutCost().toLocaleString() + 'g each)</span><br>';
    TYPE_IDS.forEach(function(t){ h += '<button class="btn btn-small" style="margin:3px 4px 0 0;" onclick="ctCutRune(\'' + t + '\')"' + ((game.gold || 0) >= cutCost() ? '' : ' disabled') + '>' + TYPES[t].icon + ' ' + TYPES[t].name + ' (' + TYPES[t].label + ')</button>'; });
    h += '</div>';
    const party = (typeof getActiveParty === 'function') ? getActiveParty() : [];
    let any = false;
    party.forEach(function(m){
      const eq = (game.equippedGear && game.equippedGear[m.id]) || {};
      const rows = Object.keys(eq).filter(function(sl){ return eq[sl] && socketCount(eq[sl]) > 0; });
      if (!rows.length) return;
      any = true;
      h += '<div style="margin:8px 0 2px;font-weight:700;font-size:.85rem;">' + esc(m.name) + '</div>';
      rows.forEach(function(sl){
        const it = eq[sl], n = socketCount(it), rs = runesOf(it).slice(0, n);
        h += '<div style="font-size:.8rem;margin:3px 0 6px;padding:5px 7px;background:rgba(255,255,255,.04);border-radius:6px;">' + esc(it.icon || '✦') + ' <strong>' + esc(it.name) + '</strong>' + (affixText(it) ? ' <span style="color:#f0d27a;">✨ ' + esc(affixText(it)) + '</span>' : '') + '<br>';
        for (let i = 0; i < n; i++) {
          if (rs[i]) h += '<button class="btn btn-small" style="margin:2px 4px 0 0;" onclick="ctUnsocketRune(\'' + m.id + '\',\'' + sl + '\',' + i + ')" title="Take out">' + esc(runeName(rs[i])) + ' ' + runeText(rs[i]) + ' ✖</button>';
          else {
            const opts = ids.map(function(id){ return '<option value="' + id + '">' + esc(runeName(id)) + ' (' + runeText(id) + ') ×' + s[id] + '</option>'; }).join('');
            h += '<span style="display:inline-block;margin:2px 4px 0 0;">◇ ' + (ids.length ? '<select id="ctSock_' + m.id + '_' + sl + '_' + i + '" style="font-size:.75rem;max-width:150px;">' + opts + '</select> <button class="btn btn-small" onclick="ctSocketRune(\'' + m.id + '\',\'' + sl + '\',document.getElementById(\'ctSock_' + m.id + '_' + sl + '_' + i + '\').value)">Set</button>' : '<span style="opacity:.55">empty — no runes</span>') + '</span>';
          }
        }
        h += '</div>';
      });
    });
    if (!any) h += '<div style="font-size:.8rem;opacity:.65;">No equipped piece has a socket yet. Tier 2 weapons and armour, and tier 3 everything else, do.</div>';
    return h;
  }
  const prevRender = window.renderEquipment;
  window.renderEquipment = function(){
    if (prevRender) prevRender.apply(this, arguments);
    try {
      const craft = document.getElementById('craftingContent'); if (!craft) return;
      const host = craft.parentElement; if (!host || !host.parentElement) return;
      let p = document.getElementById('ctRunePanel');
      if (!p) { p = document.createElement('div'); p.className = 'panel'; p.id = 'ctRunePanel'; host.insertAdjacentElement('afterend', p); }
      p.innerHTML = panelHtml();
    } catch (e) {}
  };
})();
