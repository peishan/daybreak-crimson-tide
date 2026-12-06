(function(){
  // -------------------------------------------------------------------
  // SAIL SECTIONS -- the Sail screen's destinations in three groups instead of one long list:
  //   🏠 Home waters       the first campaign's ports, Kota Batu and Fair Tide
  //   🏔️ Lunareth side     the Arrival Shore, Dragonvale (and its Pavilion and Cavern), Altan, Tribute, Moonveil Temple and the Sunken Kingdom
  //   🌅 Crimson Horizon   every other port of the sequel's voyages, in the order you opened them
  // Each group has a header with a count and can be folded (the choice is remembered on this device). The group that holds your current port starts open.
  // The chart's trail colours Lunareth-side ports teal. Nothing here changes where you can sail. To move a port between groups, edit LUNARETH below.
  // -------------------------------------------------------------------
  const LUNARETH = ['lunareth_shore', 'dragonvale', 'royal_pavilion', 'cavern_fireflies', 'altan', 'tribute', 'moonveil_temple', 'sunken_kingdom'];
  const SECTIONS = [
    { id: 'home',     icon: '🏠', name: 'Home waters',     note: 'The first campaign’s ports, Kota Batu and Fair Tide' },
    { id: 'lunareth', icon: '🏔️', name: 'Lunareth side',   note: 'The Arrival Shore, Dragonvale, Altan, Tribute and the places around them' },
    { id: 'horizon',  icon: '🌅', name: 'Crimson Horizon', note: 'The sequel’s voyages, in the order you opened them' }
  ];
  const KEY = 'ct_nav_folded';
  window.CT_LUNARETH_PORTS = LUNARETH;
  window.ctPortRegion = function(id){
    if (LUNARETH.indexOf(id) >= 0) return 'lunareth';
    return (window.CRIMSON_HORIZON_PORTS || []).some(function(p){ return p.id === id; }) ? 'horizon' : 'home';
  };
  function folded(){ try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { return {}; } }
  function setFolded(o){ try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) {} }

  function arrange(){
    const grid = document.getElementById('navPortGrid'); if (!grid) return;
    const cards = Array.prototype.slice.call(grid.querySelectorAll('.port-card[data-port]'));
    if (!cards.length) return;
    const groups = { home: [], lunareth: [], horizon: [] };
    cards.forEach(function(c){ groups[window.ctPortRegion(c.getAttribute('data-port'))].push(c); });
    const fold = folded(), here = window.ctPortRegion(typeof game !== 'undefined' && game ? game.location : '');
    Array.prototype.slice.call(grid.querySelectorAll('.ct-nav-sec')).forEach(function(h){ h.remove(); });
    SECTIONS.forEach(function(sec){
      const list = groups[sec.id]; if (!list.length) return;
      const closed = fold[sec.id] === undefined ? false : !!fold[sec.id];
      const h = document.createElement('button');
      h.className = 'ct-nav-sec'; h.type = 'button';
      h.style.cssText = 'grid-column:1/-1;width:100%;text-align:left;display:flex;align-items:center;gap:8px;margin:' + (sec.id === 'home' ? '0' : '10px') + ' 0 2px;padding:7px 10px;border-radius:8px;cursor:pointer;color:var(--gold);background:rgba(255,255,255,.05);border:1px solid rgba(232,197,71,.28);font:inherit;font-size:.85rem;';
      h.innerHTML = '<span>' + sec.icon + '</span><span style="flex:1;"><strong>' + sec.name + '</strong> <span style="opacity:.7;font-size:.74rem;">· ' + list.length + (sec.id === here ? ' · you are here' : '') + '</span><br><span style="opacity:.65;font-size:.7rem;">' + sec.note + '</span></span><span class="ct-caret">' + (closed ? '▸' : '▾') + '</span>';
      grid.appendChild(h);
      list.forEach(function(c){ c.classList.add('ct-sec-' + sec.id); c.style.display = closed ? 'none' : ''; grid.appendChild(c); });
      h.onclick = function(){
        const f = folded(), now = !(f[sec.id] === undefined ? false : f[sec.id]);
        f[sec.id] = now; setFolded(f);
        list.forEach(function(c){ c.style.display = now ? 'none' : ''; });
        h.querySelector('.ct-caret').textContent = now ? '▸' : '▾';
      };
    });
  }
  const prevNav = window.renderNavigation;
  if (typeof prevNav === 'function') window.renderNavigation = function(){ const r = prevNav.apply(this, arguments); try { arrange(); } catch (e) {} return r; };
})();
