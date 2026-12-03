(function(){
  // -------------------------------------------------------------------
  // JOEL: SWORD AND SHIELD, THEN SHIELD WALL.
  //
  // Joel starts with a sword and a shield, and his shield gear gives him defence and health. Once Shield Wall is unlocked (Arc V, Chapter 3 read) he no longer
  // needs a physical shield: the wall comes from him. From then on, whenever his weapon is not a shield-type item, Joel gets the shield's worth of protection
  // himself (SHIELD_WALL_DEF defence and SHIELD_WALL_HP health), so a sword in his hand costs him nothing. A shield item still counts for its own stats,
  // and the passive does not stack on top of one. His crew-screen label reflects which of the two he is using.
  // Tune: SHIELD_WALL_DEF, SHIELD_WALL_HP.
  // -------------------------------------------------------------------
  const SHIELD_WALL_DEF = 10, SHIELD_WALL_HP = 20;
  function unlocked(){ try { return !!(game.comicProgress5 && game.comicProgress5[3]); } catch (e) { return false; } }
  function isShield(item){
    if (!item) return false;
    return item.shield === true || item.family === 'shield' || item.family === 'sword_shield' || /bulwark|aegis|shield/i.test(String(item.name || ''));
  }
  function passive(){
    if (!unlocked()) return false;
    const w = game.equippedGear && game.equippedGear.joel && game.equippedGear.joel.weapon;
    return !isShield(w);
  }
  window.joelShieldWallPassive = passive;

  const oldBonuses = window.gearBonuses;
  if (typeof oldBonuses === 'function') window.gearBonuses = function(memberId){
    const out = oldBonuses.apply(this, arguments);
    try { if (memberId === 'joel' && passive()) { out.defense = (out.defense || 0) + SHIELD_WALL_DEF; out.hp = (out.hp || 0) + SHIELD_WALL_HP; } } catch (e) {}
    return out;
  };
  const oldRules = window.gearMemberRules;
  if (typeof oldRules === 'function') window.gearMemberRules = function(memberId){
    const r = oldRules.apply(this, arguments);
    try {
      if (memberId === 'joel' && unlocked()) return Object.assign({}, r, { label: passive() ? 'Sword · Shield Wall / Heavy Armor' : 'Sword & Shield / Heavy Armor' });
    } catch (e) {}
    return r;
  };
})();
