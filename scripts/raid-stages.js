(function(){
  // -------------------------------------------------------------------
  // RAID STAGES, SEVEN: per San, every raid needed more stages. The nine raids (raid-mode.js, raid-depth.js) go from five stages to seven by adding
  // one new elite after the second stage and one just before the boss. Checkpoints (a full rest for Fair Tide Food, or press on with a quarter
  // recovered) now fall after stages 3 and 5, so a run is three short legs, 3 + 2 + 2 stages, instead of 3 + 2.
  //
  // Stats: the boss is untouched (raid-retune.js sets it). Every other stage is read off the raid's own five-stage curve at seven evenly spaced
  // points, so the climb keeps the shape each raid already had and no stage is harder than the old stage next to it; the stages the crew already
  // knew keep their names, and the new ones sit between them. Rewards are read off the same curve, so a raid pays about 40% more for the extra two
  // stages. Names and descriptions of the new stages are provisional flavor, like raid-depth.js's: themes, not canon characters.
  // Tune: NEW (names), CHECKPOINTS.
  // -------------------------------------------------------------------
  const CHECKPOINTS = [3, 5];
  const NEW = {   // [after the second stage, just before the boss]
    guardian_trial: [
      { key: 'trial_of_restraint', name: 'Trial of Restraint', art: '⛓️', desc: "The Guardian asks the crew to stop short of what it could do, and watches closely to see whether it can." },
      { key: 'trial_of_memory', name: 'Trial of Memory', art: '🪞', desc: "Whatever the crew would rather not carry, set down in front of it to see whether it will pick it up." }
    ],
    captains_unending: [
      { key: 'the_captain_who_remembered', name: 'The Captain Who Remembered', art: '🧑‍✈️', desc: "One of them still has a crew's name on a list. It is not a list Aisyah would ever have kept." },
      { key: 'ten_more_behind_her', name: 'Ten More Behind Her', art: '⚓', desc: "Whatever the last one was, the next ten are already coming over the horizon." }
    ],
    archive_depths: [
      { key: 'the_index_of_things_not_written', name: 'The Index of Things Not Written', art: '📚', desc: "A catalogue of entries that were never made. It runs longer than the Archive does." },
      { key: 'the_reading_room_below', name: 'The Reading Room Below', art: '🕯️', desc: "A very long way down, a lamp is lit and a chair has been pulled out." }
    ],
    five_harbours_reckoning: [
      { key: 'five_debts_counted', name: 'Five Debts, Counted', art: '🧾', desc: "Every harbour kept a ledger of what it did for the crew. All five are presented at once." },
      { key: 'the_harbour_that_wasnt_asked', name: 'The Harbour That Wasn’t Asked', art: '🏯', desc: "A sixth that never had the chance to trust anyone, and has noticed." }
    ],
    beyond_every_door: [
      { key: 'a_hinge_in_nothing', name: 'A Hinge in Nothing', art: '🔩', desc: "A door needs something to turn on. This one has found something it should not have." },
      { key: 'the_hall_of_almost_rooms', name: 'The Hall of Almost Rooms', art: '🧱', desc: "Every room the crew nearly stepped into, all at once, none of them finished." }
    ],
    where_every_tide_meets: [
      { key: 'the_shape_of_what_came_before', name: 'The Shape of What Came Before', art: '🪞', desc: "Not a memory. A rehearsal, performed by something that has been watching for a long time." },
      { key: 'the_tide_going_out', name: 'The Tide Going Out', art: '🌫️', desc: "Every thread pulled, and the water draws back to see what the crew will do next." }
    ],
    the_light_that_isnt: [
      { key: 'the_lantern_keepers_boat', name: 'The Lantern Keeper’s Boat', art: '🛶', desc: "A small boat, a trimmed wick, and a keeper who has never once been ashore." },
      { key: 'a_convoy_of_almost', name: 'A Convoy of Almost', art: '🚢', desc: "Ships in a line that was never given, following a light that was never lit." }
    ],
    the_passage_in_the_cliff: [
      { key: 'the_hawser_hung_with_bells', name: 'The Hawser Hung with Bells', art: '🔔', desc: "Every knot rings if it is touched. Everything on the line is listening." },
      { key: 'the_hall_behind_the_water', name: 'The Hall Behind the Water', art: '🌊', desc: "A long dry gallery that should not be dry, lined with berths for ships that never came." }
    ],
    what_answered_first: [
      { key: 'a_second_marker_closer', name: 'A Second Marker, Closer', art: '🗿', desc: "Further along than the first, and recently cleaned." },
      { key: 'the_reply_in_waiting', name: 'The Reply in Waiting', art: '📡', desc: "It has been composing something for the crew, and it is not finished yet." }
    ]
  };
  if (!Array.isArray(window.RAIDS)) return;
  function lerp(a, b, t){ return a + (b - a) * t; }
  window.RAIDS.forEach(function(raid){
    const add = NEW[raid.id];
    if (!add || raid.__sevenStages || !raid.stages || raid.stages.length !== 5) return;
    const old = raid.stages;
    const at = function(field, x){ const lo = Math.min(3, Math.floor(x)), t = x - lo; return Math.round(lerp(old[lo][field], old[lo + 1][field], t)); };
    // new order: s1, s2, NEW[0], old[2], old[3], NEW[1], boss
    const order = [old[0], old[1], Object.assign({ type: 'elite' }, add[0]), old[2], old[3], Object.assign({ type: 'elite' }, add[1]), old[4]];
    raid.stages = order.map(function(st, i){
      const x = i * 4 / 6, out = Object.assign({}, st);
      if (i === 6) { out.hp = old[4].hp; out.dmg = old[4].dmg; out.xp = old[4].xp; out.gold = old[4].gold; }
      else ['hp', 'dmg', 'xp', 'gold'].forEach(function(f){ out[f] = Math.max(1, at(f, x)); });
      out.id = i + 1; out.type = i === 6 ? 'boss' : 'elite';
      return out;
    });
    raid.checkpointAfter = CHECKPOINTS.slice();
    raid.__sevenStages = true;
  });
})();
