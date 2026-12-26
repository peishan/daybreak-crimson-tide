(function(){
  // -------------------------------------------------------------------
  // DAYBREAK MUSIC. Aethon (every Daybreak place) has its own soundtrack, picked by situation, and nothing changes anywhere else. It follows the pattern of
  // scripts/crimson-horizon-music.js: every key falls back to the existing track until its file exists (each file is probed once per session), and the
  // Crimson Horizon module asks daybreakMusicKey(base) first, so inside Aethon these tracks win over the sequel's.
  //
  //   db_keep           assets/audio/db-keep.mp3            The Forgotten Keep (night): sailing in Aethon, a place's port screen, the tavern, strongholds
  //   db_battle_upbeat  assets/audio/db-battle-upbeat.mp3   ordinary fights in Aethon (the three battle tracks take turns, one per fight)
  //   db_battle_mountain assets/audio/db-battle-mountain.mp3
  //   db_battle_chiptune assets/audio/db-battle-chiptune.mp3
  //   db_boss_dragons   assets/audio/db-boss-dragons.mp3    an area boss that is a dragon
  //   db_boss_abyss     assets/audio/db-boss-abyss.mp3      every other area boss
  //   db_boss_last_stand assets/audio/db-boss-last-stand.mp3  optional bosses and Hardened rematches
  //   db_raid_siege     assets/audio/db-raid-siege.mp3      the raids (the long gauntlets)
  // Credits: assets/audio/CREDITS.md. Tune: ROLES.
  // -------------------------------------------------------------------
  const FILES = {
    db_keep: 'db-keep', db_battle_upbeat: 'db-battle-upbeat', db_battle_mountain: 'db-battle-mountain', db_battle_chiptune: 'db-battle-chiptune',
    db_boss_dragons: 'db-boss-dragons', db_boss_abyss: 'db-boss-abyss', db_boss_last_stand: 'db-boss-last-stand', db_raid_siege: 'db-raid-siege'
  };
  const ROLES = { regular: ['db_battle_upbeat', 'db_battle_mountain', 'db_battle_chiptune'] };
  const isDb = function(id){ return typeof window.isDaybreakPort === 'function' && window.isDaybreakPort(id); };
  const inAethon = function(){ try { return !!(game && isDb(game.location)); } catch (e) { return false; } };
  const available = window.__dbMusicAvail = window.__dbMusicAvail || {};
  let lastBase = null;

  // ordinary fights: one track per fight (ctPlayMusic('combat') is called many times in a fight and must not restart it), the next fight the next track
  let turn = Math.floor(Math.random() * 3), seenEnc = null, seenKey = null;
  function regularKey(){
    const enc = window.__ctLastEncounter || null;
    if (enc !== seenEnc || !seenKey) {
      seenEnc = enc;
      const list = ROLES.regular.filter(function(k){ return available[k] === true; });
      seenKey = list.length ? list[turn++ % list.length] : null;
    }
    return seenKey;
  }
  function raidOf(){
    try { const run = game.raid; return (run && run.active && window.getRaidById) ? window.getRaidById(run.raidId) : null; } catch (e) { return null; }
  }
  function combatWanted(){
    const e = window.__ctLastEncounter || {};
    if (e.kind === 'raid') {
      const r = raidOf();
      if (r && r.hunt) return 'db_boss_dragons';   // the Dragon Hunt
      if (r && r.areaBoss) { if (r.tier) return 'db_boss_last_stand'; return /dragon/i.test(String(r.name)) ? 'db_boss_dragons' : 'db_boss_abyss'; }
      return 'db_raid_siege';
    }
    return regularKey();
  }
  function wanted(base){
    if (!inAethon()) return null;
    if (base === 'explore' || base === 'port' || base === 'tavern') return 'db_keep';
    if (base === 'combat') return combatWanted();
    return null;
  }
  // the key to play for this base key, or null (the caller then goes on as before)
  window.daybreakMusicKey = function(base){
    const w = wanted(base);
    return (w && available[w] === true) ? w : null;
  };

  function register(key, url){ if (typeof CT_AUDIO_TRACKS !== 'undefined') CT_AUDIO_TRACKS[key] = url; }
  function probe(key){
    const url = 'assets/audio/' + FILES[key] + '.mp3';
    let cached = null;
    try { cached = sessionStorage.getItem('dbm_' + key); } catch (e) {}
    if (cached === '1' || cached === '0') { available[key] = cached === '1'; if (available[key]) register(key, url); return Promise.resolve(); }
    return fetch(url, { method: 'HEAD' }).then(function(r){
      available[key] = !!r.ok;
      try { sessionStorage.setItem('dbm_' + key, r.ok ? '1' : '0'); } catch (e) {}
      if (r.ok) { register(key, url); if (lastBase && inAethon() && typeof window.ctPlayMusic === 'function') window.ctPlayMusic(lastBase); }
    }).catch(function(){ available[key] = false; });
  }

  // remember the base key (outermost wrapper, so it also sees what the sequel module is asked), and keep Aethon's music in step when the crew arrive or leave
  const oldPlay = window.ctPlayMusic;
  if (typeof oldPlay === 'function') window.ctPlayMusic = function(key){
    if (!FILES[key]) lastBase = key;
    return oldPlay.apply(this, arguments);
  };
  const oldArrive = window.triggerArrivalStory;
  if (typeof oldArrive === 'function') window.triggerArrivalStory = function(){
    const r = oldArrive.apply(this, arguments);
    try { if (lastBase === 'port' || lastBase === 'explore') window.ctPlayMusic(lastBase); } catch (e) {}
    return r;
  };
  if (typeof triggerArrivalStory !== 'undefined') { try { triggerArrivalStory = window.triggerArrivalStory; } catch (e) {} }

  Object.keys(FILES).forEach(function(k){ probe(k); });
})();
