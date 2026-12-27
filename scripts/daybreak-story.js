(function(){
  // -------------------------------------------------------------------
  // WHEN DAYBREAK MEETS CRIMSON TIDE: the Daybreak journal for the DCT crew (chapters 001 onward).
  //
  // The crossing is a story, not a button. Chapters 001-002 are read at Fair Tide once the crew own (or have outgrown) the Lodestar and reach Level 455 (the Lodestar's own level);
  // chapter 002 is the crossing itself (the party is chosen first), and from then on the crew are in Aethon (scripts/aethon-lock.js). Every chapter opens
  // the next place on the map, so the Daybreak map is charted by reading, not all at once. A first defeat of the Bone Tyrant is the fight at the end of
  // chapter 009; after that it is a repeatable area boss (scripts/daybreak-battles.js).
  //
  // Cast: the scenes are written for the four who are always aboard (San, Joel, Aisyah, Soel). A few lines belong to Senedra, Eliz, Zaki and Renn
  // (Fair Tide's own people, not Jade's group): they take part when they are in the party, and a crew member who is aboard takes the line when they are not.
  // Writing a chapter: add an object to CHAPTERS. `scene` is a list of paragraphs; a paragraph may be a function of the cast `c` (c.S Senedra, c.E Eliz,
  // c.Z Zaki, c.R Renn) returning text. `opens` charts places, `fight` makes the objective a fight, `after` runs once when the chapter is read.
  //
  // State: game.daybreakStory = { read:{id:true}, seen:{id:true}, choice:{id:n}, checked:{id:true}, fights:{id:true}, crossed:bool, legacy:'all'|'visited'|undefined }.
  // Places: a place is open when a chapter has opened it (GATES) or you have already been there. `legacy:'all'` (tests, and anyone who asks) opens every place.
  // -------------------------------------------------------------------
  const isDb = function(id){ return typeof window.isDaybreakPort === 'function' && window.isDaybreakPort(id); };
  const XP = 3400;

  // place id -> the chapter whose reading opens it
  const GATES = { db_silver_inlet: 2, db_whispering_woods: 3, db_cursed_catacombs: 4, db_frostspire_ruins: 10, db_abyssal_depths: 16, db_starlight_spire: 22, db_the_astral_maelstrom: 27, db_infernal_crucible: 32, db_the_shattered_veil: 38, db_dragon_s_maw: 43, db_wayside_camp: 50, db_gatehouse_stronghold: 55, db_ashfall_market: 61, db_rustbound_docks: 70, db_the_widow_s_watch: 79, db_the_drowned_ledger: 91, db_the_upper_landing: 100, db_the_ridge_waystation: 103, db_the_stonecutters_terrace: 104, db_the_boundary_watch: 110, db_the_woodland_trail: 125, db_the_woodland_crossing: 127, db_the_static_fields: 156, db_the_unbroken_vale: 161, db_the_retainer_s_hollow: 162, db_the_treeline_detail: 163, db_the_thinning: 171, db_the_held_line: 172, db_where_others_still_hold: 173, db_someone_else_s_watch: 173, db_the_farthest_kindling: 174, db_the_threshold_district: 184, db_the_unpaid_ledger: 185, db_the_signal_dark: 185, db_where_the_bunnies_ran: 185, db_the_last_warren: 186, db_the_system_that_won_t_stop: 188, db_the_first_uncertainty: 191, db_where_the_map_gives_up: 191, db_the_half_finished_hall: 191, db_the_architect_s_former_chamber: 192, db_every_door_it_ever_drew: 193, db_the_waiting_shape: 194, db_what_it_was_becoming: 195, db_the_scaffold_behind_everything: 196, db_what_the_architect_was_actually_drawing: 197, db_what_the_index_now_draws: 199, db_someone_else_s_careful_door: 200, db_a_door_forced_open_wrong: 201, db_what_patience_actually_costs: 202, db_the_last_page_of_the_index: 203, db_a_door_that_knew_it_was_a_door: 204, db_the_garden_that_remembers_every_path: 204, db_where_they_practiced_leaving_gently: 205, db_the_toll_they_chose_to_pay: 206, db_the_last_working_threshold: 207, db_proof_it_can_be_done_gently: 208, db_the_library: 209, db_the_waystation: 215, db_where_the_water_runs_clear: 229, db_the_drowned_world: 247, db_the_shipyard_coast: 251, db_mirror_singapore: 252, db_mirror_malacca: 254, db_mirror_palembang: 254, db_mirror_manila: 254, db_mirror_hanoi: 254, db_the_southern_landing: 257, db_mirror_bangkok: 259, db_mirror_batavia: 289, db_the_open_water: 301, db_the_mooring_point: 327 };
  // boss lair id -> the chapter that must be read before the area boss can be fought from the Daybreak tab
  const BOSS_GATES = { db_the_mooring_point: 328, db_the_open_water: 303, db_whispering_woods: 4, db_cursed_catacombs: 9, db_abyssal_depths: 22, db_the_astral_maelstrom: 31, db_infernal_crucible: 37, db_the_shattered_veil: 43, db_dragon_s_maw: 48, db_gatehouse_stronghold: 59, db_ashfall_market: 67, db_the_drowned_ledger: 96, db_the_stonecutters_terrace: 107, db_the_woodland_crossing: 134, db_the_retainer_s_hollow: 163, db_the_treeline_detail: 164, db_the_unbroken_vale: 165, db_the_thinning: 172, db_the_held_line: 173, db_the_farthest_kindling: 176, db_the_system_that_won_t_stop: 189, db_what_it_was_becoming: 196, db_what_the_architect_was_actually_drawing: 198, db_the_last_page_of_the_index: 204, db_proof_it_can_be_done_gently: 209 };

  const CHAPTERS = [
    { id: 1, title: 'The Shield in the Hold', place: 'fair_tide', where: '⚓ Fair Tide · Aboard the Lodestar, in the hold',
      focus: 'Joel finds the old shield from the Malacca search, and something in its crest begins to move.',
      scene: [
        `Joel found the old shield beneath a roll of spare canvas in the Lodestar’s hold. One of the hand straps had gone stiff enough to hold its curve after he pulled it free. He set the shield across his knees and wiped the dust from the crest.`,
        `San came down with the inventory ledger. “Is that the shield we searched Malacca for?”`,
        `“You asked me what the mark meant.”`,
        `“You said you didn’t remember.”`,
        `“I barely remembered my own name.”`,
        `She set the lantern beside him. That search had come after she’d found him at the ruins, when both of them were still piecing together what the storm had taken. Joel had put the shield away. There had been other shields since, and after he mastered Shield Wall, he could cover an entire doorway with an empty hand.`,
        `San had meant to go back upstairs. Instead, she sat beside him and tilted the lantern to see where the star’s rays met the ring.`,
        `A fine thread of light crept along one of the star’s rays. San lowered the lantern. The thread kept moving.`,
        `Renn called from the deck. “Captain? Fair Tide’s picking up a bearing.”`,
        `Joel lifted the shield. The light gathered at one edge, then ran back toward the centre as he turned it.`,
        `Renn called down again. “Did you just move something?”`,
        `Joel looked at San. She closed the ledger. “Take it up.”`
      ],
      objective: 'Bring the old shield to Renn on deck.',
      choices: [
        ['🛡️ Carry the shield up the ladder', 'Joel keeps both hands on it. (+3 Fair Tide Mood.)', { mood: 3 }],
        ['🏮 Light the way with the lantern', 'The thread of light follows it. (+3 lamp oil in the hold.)', { goods: { lamp_oil: 3 } }],
        ['📒 Log the time in the ledger', 'San writes down when it began. (+3 handmade paper in the hold.)', { goods: { handmade_paper: 3 } }]
      ],
      result: 'The old shield is on deck, and Fair Tide’s instruments have a bearing that did not exist an hour ago.',
      chronicle: ['Joel finds the old shield in the Lodestar’s hold, and a thread of light begins to move along its crest.', '🛡️'] },

    { id: 2, title: 'The Bearing That Held', place: 'fair_tide', where: '⚓ Fair Tide · The Lodestar’s deck', chooseParty: true,
      focus: 'The bearing holds steady. The crew cross on a short reconnaissance, and lose the way back.',
      scene: [
        `Renn asked Joel to turn the shield while Erynn watched the bearing. Each time Joel turned it, the line shifted. When he levelled the shield, the line settled.`,
        `Fair Tide confirmed the Horizon Engine had a destination. The reading was steady enough for a crossing, but the researchers couldn’t give them a place name. San authorized a short reconnaissance. They would take soundings on the other side and turn back if they couldn’t find safe water.`,
        `For a few breaths there were two horizons beyond the bow. The familiar one narrowed to a strip, then vanished. Ahead was a quiet inlet between wooded headlands. Pale grass ran down one bank almost to the water.`,
        `Joel dropped the sounding line. By the time he called the depth, the old shield had gone dark.`,
        function(c){ return c.R ? `“I’ve still got our position in the inlet,” Renn said. He ran a finger down the chart to the empty margin. “I’ve lost the return bearing.”` : `“I’ve still got our position in the inlet,” Aisyah said. She ran a finger down the chart to the empty margin. “I’ve lost the return bearing.”`; },
        `They hailed Fair Tide twice. Aisyah opened the ship’s log and wrote down the time of their last answer.`,
        `San studied the sheltered water behind the headland. “We’ll anchor here. Give the instruments time to settle while we find out where we are.”`
      ],
      objective: 'Secure the Lodestar in the inlet.',
      choices: [
        ['⚓ Drop the anchor in the sheltered water', 'Holding ground, first try. (+3 Fair Tide Mood.)', { mood: 3 }],
        ['📏 Take soundings along the headland', 'Joel calls the depths and Aisyah writes them down. (+3 rope in the hold.)', { goods: { rope: 3 } }],
        ['📒 Log the last answer from Fair Tide', 'The time is in the book. (+3 handmade paper in the hold.)', { goods: { handmade_paper: 3 } }]
      ],
      result: 'The Lodestar rides at anchor in a sheltered inlet in Aethon. The way back to Veyren has gone quiet, and the main campaign and Crimson Horizon are locked until the crew find a way home.',
      chronicle: ['The Lodestar crosses on a short reconnaissance and anchors in a quiet inlet, with no return bearing.', '🧭'],
      after: 'cross' },

    { id: 3, title: 'Silver Grass, Two Moons', place: 'db_silver_inlet', where: '🌄 The Silver Inlet · The silver grass',
      focus: 'A narrow path leads from the shore into silver grass under two moons.',
      scene: [
        function(c){ return `${c.S ? 'Senedra' : 'Joel'} found a narrow path above the tide line. It climbed into a field of silver grass that caught the last daylight long after the hills had gone dark. Soel bounded ahead and reappeared with pale blades stuck to his whiskers.`; },
        function(c){ return `${c.E ? 'Eliz' : 'San'} crouched to brush them off. Then she looked up.`; },
        `“Joel. How many moons do you see?”`,
        `He came up beside her. A white moon hung over the trees. A red one sat lower, half caught in the branches.`,
        `“Two.”`,
        `“Good. I was about to ask you to check my eyes.”`,
        function(c){ return `At the far edge of the field, ${c.S ? 'Senedra' : 'Joel'} found wheel ruts worn deep into the ground. One track ran into the woods. The other curved behind the headland, out of sight of the ship. San marked the junction before they followed the inland track. If they had to come back after dark, she wanted to make the turn on the first try.`; }
      ],
      objective: 'Mark the way back to the ship and follow the inland road.',
      choices: [
        ['🌾 Walk the silver grass', 'It catches the last light. (+3 Aethon Herbs in the hold.)', { goods: { db_herbs: 3 } }],
        ['🖍️ Chalk the junction', 'The turn will be easy in the dark. (+3 Fair Tide Mood.)', { mood: 3 }],
        ['🌙 Count the moons again', 'Two, still. (+3 Fair Tide Mood.)', { mood: 3 }]
      ],
      result: 'The crew have marked the way back to the ship and found the inland road, with two moons overhead.',
      chronicle: ['Two moons rise over a field of silver grass, and San chalks the junction on the way inland.', '🌙'],
      charts: 'Whispering Woods are on the map.' },

    { id: 4, title: 'The Road Through Whispering Woods', place: 'db_whispering_woods', where: '🌲 Whispering Woods · The cart road',
      focus: 'A carter with a broken axle names the woods, the country and the road to avoid.',
      scene: [
        `The first person they met had a broken cart axle and strong opinions about where strangers should stand while he worked.`,
        `“Uphill,” he told Joel. “If she rolls, I’d rather only lose the apples.”`,
        function(c){ return `Joel braced the cart, ${c.Z ? 'Zaki' : 'San'} wedged a stone behind the wheel, and Aisyah found a spare pin in the man’s toolbox. While he slid it into place, he told them the woods were called Whispering Woods.`; },
        `“And what do you call the country?” San asked.`,
        `He glanced at her boots, still wet from the landing. “Aethon. How far did you come?”`,
        `“We’re still working that out.”`,
        `He drew a fork in the mud. The broad road led to the nearest settlement. The shortcut had been closed since a stretch of road gave way and exposed an old stair into the Cursed Catacombs.`,
        `“Someone keeps dragging the barrier down there,” he said. “We put it back every morning. People still try the shortcut when they’re in a hurry.”`,
        `As Joel shifted the old shield on his shoulder, the carter caught sight of the crest.`,
        `“There’s a cut like that on one of the blocks by the stair,” he said. “I can’t tell you what it means. I pass it with a cart.”`,
        `San let him get well ahead before they turned toward the old road.`
      ],
      objective: 'Find the barrier at the old road fork and look for the carving.',
      choices: [
        ['🍎 Help the carter with his apples', 'He is less worried about the cart. (+3 Aethon Herbs in the hold.)', { goods: { db_herbs: 3 } }],
        ['🗺️ Copy the fork he drew in the mud', 'Aisyah sketches it onto the chart. (+3 handmade paper in the hold.)', { goods: { handmade_paper: 3 } }],
        ['🛡️ Keep the shield turned away', 'Nobody else needs to see the crest. (+3 Fair Tide Mood.)', { mood: 3 }]
      ],
      result: 'The crew have the name of the woods and the country, and a lead on a carving that matches the shield.',
      chronicle: ['A carter with a broken axle tells the crew the country is called Aethon, and mentions a carving like the shield’s.', '🌲'],
      charts: 'The Cursed Catacombs are on the map.' },

    { id: 5, title: 'The Steps Below the Road', place: 'db_cursed_catacombs', where: '💀 The Cursed Catacombs · The stair',
      focus: 'The old stair runs down to the Catacombs, and something has been dragging the barrier deeper.',
      scene: [
        `The barrier lay halfway down the stair. Aisyah knelt at the top, brushed loose dirt from the edge of the road, and found a crack running beneath it.`,
        `“Single file,” she said. “Stay on the stone.”`,
        `Joel held the shield beside the block the carter had described. The carving shared a ray and a stretch of the ring with the crest, but the corner that would have settled it had chipped away.`,
        `“Close?” San asked.`,
        `“Close enough to look for another.”`,
        function(c){ return `From below came a scrape of wood against stone. The barrier jerked down a step, knocking a loose slab from the stair wall over ${c.E ? 'Eliz' : 'San'}.`; },
        function(c){ return `Joel lifted his free hand. Shield Wall caught the slab before it reached ${c.E ? 'her' : 'San'}. ${c.E ? 'Eliz backed onto the landing' : 'San stepped back onto the landing'}, and Joel lowered the stone onto the empty steps. The old shield was still in his other hand. He strapped it across his back.`; },
        function(c){ return `${c.S ? 'Senedra' : 'Aisyah'} swept a lantern across the stair. Just below the barrier, a scrape cut through a fresh layer of dust. Something had been dragging it deeper each time someone put it back.`; },
        function(c){ return c.Z ? `San asked Zaki to warn anyone coming down the shortcut. Then she waited for Aisyah to test the first intact step and followed her into the Cursed Catacombs.` : `San left a marker at the top of the stair to warn anyone coming down the shortcut. Then she waited for Aisyah to test the first intact step and followed her into the Cursed Catacombs.`; }
      ],
      objective: 'Enter the Cursed Catacombs and find what is pulling the barrier below.',
      choices: [
        ['🪨 Test each step with Aisyah', 'Single file, on the stone. (+3 Ruin Relics in the hold.)', { goods: { db_relics: 3 } }],
        ['🛡️ Hold the Wall for the landing', 'The slab stops short. (+3 Fair Tide Mood.)', { mood: 3 }],
        ['🏮 Sweep the lantern along the dust', 'The scrape runs deeper. (+3 lamp oil in the hold.)', { goods: { lamp_oil: 3 } }]
      ],
      result: 'The crew are inside the Cursed Catacombs, following whatever is dragging the barrier into the dark.',
      chronicle: ['Joel catches a falling slab with Shield Wall, and the crew go down into the Cursed Catacombs.', '💀'] },

    { id: 6, title: 'The Other Side of the Barrier', place: 'db_cursed_catacombs', where: '💀 The Cursed Catacombs · The flooded chamber',
      focus: 'Water stands at the burial niches, and something on the far side of the grille is lifting it.',
      scene: [
        function(c){ return `${c.S ? 'Senedra' : 'Aisyah'} went down first, testing each step with the heel of her boot. San followed with the lantern. The drag marks began outside as two straight lines. At the foot of the stair, they turned sharply toward an iron grille.`; },
        `The road barrier was wedged across it. Beyond the grille, water stood high enough to lap at the bottom of a row of burial niches.`,
        `Aisyah held the lantern close to the bars. “Someone’s been trying to lift this from below.”`,
        `“Same someone who keeps taking the barrier?” San asked.`,
        `“Look how it’s jammed. Every time the grille comes down, the barrier slides a little deeper.”`,
        `Joel eased one end free. The grille rose a finger’s width by itself. From the other side, a pale hand reached into the gap and grabbed the timber.`,
        `Joel let go. The grille slammed shut. The hand withdrew, and something on the far side began striking the iron at regular intervals.`,
        function(c){ return `${c.S ? 'Senedra' : 'Aisyah'} had already found a dry passage running alongside the flooded chamber. San marked the fork with chalk. If there was a way to raise the grille safely, it would be easier to find from the dry side.`; }
      ],
      objective: 'Follow the dry passage and find where the grille is operated.',
      choices: [
        ['🏮 Hold the lantern to the bars', 'The jammed barrier shows how deep it has slid. (+3 lamp oil in the hold.)', { goods: { lamp_oil: 3 } }],
        ['🖍️ Chalk the fork', 'The way back is marked. (+3 Fair Tide Mood.)', { mood: 3 }],
        ['🕯️ Follow the dry passage', 'It runs alongside the flooded chamber. (+3 Ruin Relics in the hold.)', { goods: { db_relics: 3 } }]
      ],
      result: 'The crew have found a dry passage beside the flooded chamber, and the grille is the thing to reach.',
      chronicle: ['Beyond a jammed grille, something pale begins to strike the iron, and the crew take the dry passage.', '⛓️'] },

    { id: 7, title: 'The Marks Beneath the Road', place: 'db_cursed_catacombs', where: '💀 The Cursed Catacombs · The keeper’s room',
      focus: 'A keeper’s crank with a snapped pin, and a carved block that shares a stroke with the shield.',
      scene: [
        `The passage rose into a keeper’s room with a pulley set into its ceiling. Aisyah followed the chain to a hand crank. Its retaining pin had snapped. A broken length of it lay beside an oil flask, right where the keeper would have reached for it.`,
        `Joel had come in behind her with the shield wrapped across his back. He set it down when San found a carved block beneath the crank. The weather had spared this one. In the shield’s crest and on the stone, one long ray of the star ended at the same break in the outer ring.`,
        `“That part’s the same,” Joel said, putting a finger over the rest of the shield.`,
        `The stone had two additional marks beside it. One resembled a narrow gate. The other was too worn to make out. Aisyah took a rubbing with paper and the side of a piece of charcoal.`,
        `Joel turned the shield over in his hands. It had lit up aboard the Lodestar. It had stayed dark since they crossed, and it stayed dark now.`,
        `Below them the striking stopped. Then a chain ran through the wall so fast that Aisyah caught San by the sleeve and pulled her clear of the crank.`,
        `“We’ll need the grille for the way back,” Joel said. “Hand me that spare pin.”`
      ],
      objective: 'Take a rubbing of the stone mark and secure the grille mechanism.',
      choices: [
        ['📜 Take the rubbing', 'Paper and the side of a piece of charcoal. (+3 handmade paper in the hold.)', { goods: { handmade_paper: 3 } }],
        ['🔧 Fit the spare pin', 'The crank turns true. (+3 boat fittings in the hold.)', { goods: { boat_fittings: 3 } }],
        ['🛡️ Compare the stroke with the shield', 'The same diagonal, the same split. (+3 Fair Tide Mood.)', { mood: 3 }]
      ],
      result: 'The crew have a rubbing of the marks and a crank that will hold, and the shield remains dark.',
      chronicle: ['In a keeper’s room, a carved block shares a stroke with the shield, and Aisyah takes a rubbing.', '🧱'] },

    { id: 8, title: 'The Keeper’s Walk', place: 'db_cursed_catacombs', where: '💀 The Cursed Catacombs · The keeper’s walk',
      focus: 'With the grille raised, the bones in the water begin to move, and something heavy answers the chain.',
      scene: [
        function(c){ return `Once the replacement pin was in, Joel worked the crank until the grille stood clear of the water. ${c.S ? 'Senedra' : 'Aisyah'} pointed out a narrow maintenance walk along the far wall. It led toward the road supports and a low opening through which they could hear the stream.`; },
        function(c){ return `${c.E ? 'Eliz' : 'San'} leaned over the rail. Loose bones lay in a drift where the current struck one of the support columns. When the grille’s chain rattled, a hand assembled itself out of the drift and reached up for the sound.`; },
        `Farther in, something much heavier answered. A tall figure stepped into the lantern light with iron rings hanging from its ribs. Each time it took a step, the scattered bones in the water pulled toward its feet.`,
        `The figure seized the loose end of the chain and hauled. The support column shifted. Overhead, dust sifted from a seam beneath the road.`,
        `“Everyone off the walk,” San said.`,
        function(c){ return `${c.S ? 'Senedra' : 'Aisyah'} pointed to a sluice on the far side. Open it, and the stream would drain out of the burial chamber through its old channel. The stone platform at the base of the stairs was broad enough to draw the figure away from the supports.`; },
        function(c){
          const who = c.S ? 'Senedra' : 'Aisyah';
          return `San waited until the others were back on solid ground. “${who}, ${c.E ? 'take Eliz to the sluice' : 'take the sluice'}. Joel and I will give you time.”`;
        }
      ],
      objective: 'Reach the sluice and draw the Bone Tyrant away from the road supports.',
      choices: [
        ['⛓️ Watch the bones gather', 'A hand assembles itself out of the drift. (+3 Fair Tide Mood.)', { mood: 3 }],
        ['🕯️ Clear the walk', 'Everyone back on solid ground. (+3 lamp oil in the hold.)', { goods: { lamp_oil: 3 } }],
        ['🚰 Point out the sluice', 'The old channel will drain the chamber. (+3 Ruin Relics in the hold.)', { goods: { db_relics: 3 } }]
      ],
      result: 'The crew have a plan: draw the Bone Tyrant to the platform while the sluice drains the chamber.',
      chronicle: ['The bones in the flooded chamber begin to move, and the crew prepare to draw the Bone Tyrant from the road supports.', '🦴'] },

    { id: 9, title: 'The Bone Tyrant', place: 'db_cursed_catacombs', where: '💀 The Cursed Catacombs · The burial chamber',
      focus: 'The sluice lever sticks, the chain holds, and the Bone Tyrant is drawn onto the platform.',
      fight: { raid: 'db_boss_cursed_catacombs', label: '⚔️ Face the Bone Tyrant', text: 'The Bone Tyrant holds the platform while the water falls. Beat it.' },
      scene: [
        function(c){ return `San struck a ring of light against the far end of the platform. The Bone Tyrant turned toward it, dragging the chain behind him. When he passed the last support column, ${c.S ? 'Aisyah' : 'Joel'} pulled the chain tight around the stone stair rail. It held long enough for San to get between him and the walk.`; },
        function(c){
          const who = c.S ? 'Senedra' : 'Aisyah';
          return c.E
            ? `At the sluice, ${who} put her shoulder into the lever. It shifted halfway and stuck. Eliz knelt beside the hinge and fished a length of snapped chain out of the teeth. The lever dropped. Water rushed toward the outlet.`
            : `At the sluice, ${who} put her shoulder into the lever. It shifted halfway and stuck. She crouched beside the hinge, fished a length of snapped chain out of the teeth, and tried again. The lever dropped. Water rushed toward the outlet.`;
        },
        function(c){
          const team = c.S && c.E ? 'Senedra and Eliz' : (c.S ? 'Senedra' : (c.E ? 'Aisyah and Eliz' : 'Aisyah'));
          return `The Bone Tyrant tore the chain free and swung it across the chamber. Joel raised Shield Wall across the mouth of the walk. The impact rang through the stone, but ${team} made it down the steps.`;
        },
        `As the water fell, the loose bones caught in the old channel instead of rising. The Tyrant reached for another handful and came up with mud. San struck the iron ring still holding his ribs together. It split. The rest of him settled into the shallows.`,
        `Aisyah listened for a moment. The road above them was quiet.`,
        function(c){ return `Joel kept the Wall up until ${c.E ? 'Eliz' : (c.S ? 'Senedra' : 'Aisyah')} ${c.E ? 'said she’d' : 'called that she’d'} reached the landing. Only then did he lower his hand.`; }
      ],
      objective: 'Defeat the Bone Tyrant and return to the road.',
      result: 'The Bone Tyrant is down, the chamber is draining, and the road above is quiet.',
      chronicle: ['Joel holds Shield Wall at the mouth of the walk while the sluice drains the chamber, and the Bone Tyrant comes apart.', '🦴'] },

    { id: 10, title: 'The Northern Road', place: 'db_cursed_catacombs', where: '💀 The Cursed Catacombs · The road above',
      focus: 'The road is mended, a stranger recognizes the gate mark, and the first lead that does not end at the water points north.',
      scene: [
        `The carter came back at first light with two neighbours and a load of planks. They were relieved the dragging had stopped. They were less pleased to hear what had been happening to the road.`,
        `Aisyah showed them where the ground had moved. Together they shifted the barrier clear of the stair and put it across the damaged stretch. The carter scratched a detour on the back of a delivery slip so travellers could keep using the road while the supports were repaired.`,
        `When Aisyah unfolded her rubbing, one of the neighbours recognized the gate beside the circular mark.`,
        `“I’ve seen that gate on the old roadstones north of here,” she said. “Follow the river upstream until the road starts to climb. You’ll want warmer coats by then. Locals call the place Frostspire.”`,
        `Joel looked at the rubbing again. “Have you seen the other mark?”`,
        `She shook her head and handed it back. “That’s the one you’ll have to ask about up there.”`,
        function(c){ return `San had ${c.Z ? 'Zaki' : 'Aisyah'} take the route back to the ship with a note${c.R ? ' for Renn' : ' for the ship’s log'}. Fair Tide was still out of reach, and the north road was the first lead that didn’t end at the water. They would resupply at the inlet, then take the river road in the morning.`; }
      ],
      objective: 'Return to the inlet to resupply. Unlock the northern road to Frostspire Ruins.',
      choices: [
        ['🪵 Help shift the barrier', 'It goes across the damaged stretch. (+3 Aethon Ore in the hold.)', { goods: { db_ore: 3 } }],
        ['🧥 Ask about warmer coats', 'You will want them by Frostspire. (+3 felt blankets in the hold.)', { goods: { felt_blankets: 3 } }],
        ['📜 Unfold the rubbing', 'The gate is on the old roadstones north of here. (+3 handmade paper in the hold.)', { goods: { handmade_paper: 3 } }]
      ],
      result: 'The road is mended, the crew have resupplied, and the northern road to Frostspire Ruins is open.',
      chronicle: ['The road is mended, a neighbour names the gate mark’s place, and the crew resupply for the river road north.', '🧭'],
      charts: 'The northern road to Frostspire Ruins is open.' },

    { id: 11, title: 'Where the River Climbs', place: 'db_frostspire_ruins', where: '❄️ Frostspire Ruins · The river road',
      focus: 'The northern roadstones lead uphill, past a sled stranded by ice that is working its way down the river.',
      scene: [
        `By the time the crew set out from the inlet again, Aisyah had found enough wool to make everyone look like they were wearing part of the ship’s bedding. Joel took two blankets anyway. Soel climbed into the pack containing the thicker one.`,
        function(c){ return `The river road rose above the trees. At a bend where the water broke white over the stones, ${c.S ? 'Senedra' : 'Aisyah'} found the first northern roadstone. The carved gate matched the one on Aisyah’s rubbing from the Catacombs. Here it appeared beside a worn arrow pointing uphill.`; },
        `Joel unwrapped the old shield. The crest stayed dark.`,
        `“Worth checking,” he said, and did it up again.`,
        `A sled stood crooked across the road ahead. Its runners had struck ice, and its driver was unloading sacks to get it upright. She told them the road usually stayed clear until the high bridge. This week the ice was working its way downhill.`,
        `“What’s at the top?” San asked.`,
        `“Frostspire. Where the river used to run under the old castle.”`,
        `“Used to?”`,
        `The driver looked down at the ice beneath her boots. “Well. It’s running somewhere.”`,
        `The crew helped her right the sled and followed its tracks back toward the bridge.`
      ],
      objective: 'Follow the northern roadstones to the high bridge.',
      choices: [
        ['🧶 Share out the wool', 'Everyone looks like part of the ship’s bedding. (+3 felt blankets in the hold.)', { goods: { felt_blankets: 3 } }],
        ['🪨 Check the first roadstone', 'The gate matches Aisyah’s rubbing. (+3 handmade paper in the hold.)', { goods: { handmade_paper: 3 } }],
        ['🛷 Help right the sled', 'The driver is grateful, and a little worried. (+3 Frostglass in the hold.)', { goods: { db_frost: 3 } }]
      ],
      result: 'The crew are on the river road north, with the ice working its way down from Frostspire ahead of them.',
      chronicle: ['The crew follow the northern roadstones up the river, and a sled driver says the ice is working downhill.', '🛷'] },

    { id: 12, title: 'The Cold Side of the Bridge', place: 'db_frostspire_ruins', where: '❄️ Frostspire Ruins · The high bridge and the mill',
      focus: 'A frozen millwheel and a map of the castle waterways, with the gate mark beside the bypass.',
      scene: [
        `The last houses stood beside the bridge. Their millwheel had frozen with one paddle deep in the water. Out beyond it, the river was running so low that Joel could see the old stakes in its bed.`,
        `A millkeeper brought them a kettle and a rough map of the castle waterways. A gate under Frostspire used to divert part of the river through a stone bypass. Since the freezing began, the keeper had sent two people to open it. Both had turned back when the upper steps iced over beneath them.`,
        `Aisyah held the paper toward the window. Someone had drawn the familiar gate mark beside the bypass.`,
        `“Who made this map?”`,
        `“My grandmother copied it from the wall inside the castle.” The millkeeper tapped a blank corner. “There’s a part she never copied. Said the ink was too dear for roads nobody used.”`,
        function(c){ return `Outside, ${c.E ? 'Eliz' : 'Joel'} crouched beside the wheel. “Do you hear that?”`; },
        `Under the frozen paddle came a thin, steady knocking. Water was still moving beneath the crust and looking for a way through.`,
        `San asked the millkeeper how long they could manage at this level.`,
        `“Until the stores run out,” she said. “Unless the ice takes the bridge first.”`
      ],
      objective: 'Take the millkeeper’s map and locate the bypass entrance at Frostspire.',
      choices: [
        ['🫖 Take the millkeeper’s kettle', 'Warm hands for the climb. (+3 moonleaf tea in the hold.)', { goods: { moonleaf_tea: 3 } }],
        ['🗺️ Study the waterways map', 'The gate mark sits beside the bypass. (+3 handmade paper in the hold.)', { goods: { handmade_paper: 3 } }],
        ['👂 Listen under the frozen paddle', 'Water, still looking for a way through. (+3 Fair Tide Mood.)', { mood: 3 }]
      ],
      result: 'The crew have the millkeeper’s map and a heading for the bypass entrance under Frostspire.',
      chronicle: ['A millkeeper hands over a map of the castle waterways, and the gate mark is drawn beside the bypass.', '🗺️'] },

    { id: 13, title: 'The Hall That Still Turns', place: 'db_frostspire_ruins', where: '❄️ Frostspire Ruins · The great hall',
      focus: 'A woman in a frost-white gown turns alone in the great hall, and holds a door shut against something.',
      scene: [
        function(c){ return `${c.S ? 'Senedra' : 'Aisyah'} brought them in by the servants’ stairs, where the ice was thin enough to break under a boot. Inside, scattered chairs stood upside down on long tables. A strip of cloth still hung above the doorway where someone had once tied back the curtains.`; },
        `From the great hall came the dry scrape of a shoe turning on stone. San looked through the doors and saw a woman in a frost-white gown cross the floor alone. She completed the same turn twice before stopping to look at them.`,
        `“You came up from the river,” the Frost Queen said.`,
        `“We came to look at the bypass,” San said. “The mill below has stopped.”`,
        `The Queen glanced toward the windows. “How far down has the ice reached?”`,
        `“The bridge. It wasn’t there when the sled came up.”`,
        `At that, she looked properly at San. Then she crossed to a side door and laid one hand on the latch. The iron whitened under her fingers. Something behind the door struck hard enough to rattle it in the frame.`,
        `“Go home by the stairs you used,” she said. “Tell the millkeeper to move everyone above the river.”`,
        `“Before what?”`,
        `The Queen held the latch until the noise stopped. “Before I have to let it through.”`
      ],
      objective: 'Find a safe route from the great hall to the lower waterworks.',
      choices: [
        ['🪑 Pick a way between the chairs', 'Upside down on long tables, left as they were. (+3 Fair Tide Mood.)', { mood: 3 }],
        ['🥶 Watch the iron whiten under her hand', 'Something behind the door strikes it. (+3 Frostglass in the hold.)', { goods: { db_frost: 3 } }],
        ['🧭 Look for the waterworks stairs', 'A route that is not through her door. (+3 rope in the hold.)', { goods: { rope: 3 } }]
      ],
      result: 'The Frost Queen is holding something back, and the crew need another way down to the lower waterworks.',
      chronicle: ['The Frost Queen holds a door shut against something, and asks the crew to move the mill above the river.', '👑'] },

    { id: 14, title: 'The Gate Under Frostspire', place: 'db_frostspire_ruins', where: '❄️ Frostspire Ruins · The gallery above the gate',
      focus: 'Frozen braces are buckling the gate, and a fallen beam is jammed under the lift wheel.',
      scene: [
        `Aisyah found a passage behind a row of disused ovens. It descended to a gallery overlooking the gate. From above they could see why the Queen was holding it shut. Frozen braces had buckled inward, and each new surge pushed the gate farther out of its track.`,
        `Joel put his ear to the stair rail. The next surge came while he was still counting under his breath.`,
        `“Less time between them,” he said.`,
        function(c){ return `${c.S ? 'Senedra' : 'Aisyah'} edged along the gallery to the bypass mouth. Its stone channel was sound. A fallen beam lay wedged beneath the lift wheel where the ice had broken it loose. If they freed the wheel, the bypass could carry water away from the gate a little at a time.`; },
        `On the wall by the wheel was the same carved gate mark. A second mark pointed to a short ledge beside the beam. It was a place to stand while freeing the wheel, clear of the channel below. Aisyah set the rubbing against the wall long enough to compare the lines.`,
        `“The carter’s stone was broken here,” she said, touching the edge of the paper.`,
        `Joel eyed the ledge. “I’ll climb down.”`,
        `“After we tell her what we’re doing,” San said. “She’s holding the other end.”`
      ],
      objective: 'Inspect the bypass wheel and take the repair plan to the Frost Queen.',
      choices: [
        ['🔢 Count the surges', 'Less time between them each time. (+3 Fair Tide Mood.)', { mood: 3 }],
        ['⚙️ Inspect the lift wheel', 'The beam is wedged beneath it. (+3 boat fittings in the hold.)', { goods: { boat_fittings: 3 } }],
        ['📜 Compare the rubbing with the wall', 'The carter’s stone was broken here. (+3 handmade paper in the hold.)', { goods: { handmade_paper: 3 } }]
      ],
      result: 'The crew have a plan for the bypass wheel, and must tell the Frost Queen before they climb down.',
      chronicle: ['Under Frostspire, a beam is jammed beneath the lift wheel, and the gate mark points to a ledge beside it.', '⚙️'] },

    { id: 15, title: 'What the Queen Held', place: 'db_frostspire_ruins', where: '❄️ Frostspire Ruins · The gate and the bypass',
      focus: 'The Queen hears the plan, shows them a bell rope, and Joel holds a shard of ice off with Shield Wall.',
      scene: [
        `The Frost Queen heard them out while facing the door. One hand remained on the latch. San could see a tremor run through it whenever the water struck below.`,
        function(c){ return `“The beam can be moved from the ledge,” San said. “${c.S ? 'Senedra' : 'Aisyah'} can work the wheel once it’s clear. We’ll tell you when we have a flow.”`; },
        `“And if the ledge goes?”`,
        `Joel glanced at the floor. “Then you’ll hear me before you hear the water.”`,
        `The Queen almost smiled. She took them down herself and showed them a bell rope that ran between the gate and the wheel. Two pulls would tell her the bypass was open.`,
        function(c){ return `Joel crossed the ledge while ${c.S ? 'Senedra' : 'Aisyah'} kept tension on the lift. A shard of ice sheared away from the braces above him. He caught it with Shield Wall, waited until the spray settled, and pried the beam clear. The wheel turned a quarter of a revolution. Water took the new channel in a thin rush.`; },
        `Aisyah pulled the bell rope twice.`,
        `Only when the flow had steadied did the Queen ease her hand away. A section of frost cracked off the gate. It fell into moving water and went straight through the bypass.`
      ],
      objective: 'Clear the bypass, open it gradually, and signal the Frost Queen.',
      choices: [
        ['🛡️ Hold the Wall over the ledge', 'The shard of ice stops short. (+3 Frostglass in the hold.)', { goods: { db_frost: 3 } }],
        ['🔔 Pull the bell rope twice', 'The Queen will know the bypass is open. (+3 Fair Tide Mood.)', { mood: 3 }],
        ['⚙️ Turn the lift wheel', 'A quarter of a revolution, and the water takes the new channel. (+3 boat fittings in the hold.)', { goods: { boat_fittings: 3 } }]
      ],
      result: 'The beam is clear, the bypass is open, and the Frost Queen has taken her hand from the latch.',
      chronicle: ['Joel catches a shard of ice with Shield Wall, frees the beam, and the bypass carries the water away from the gate.', '🔔'] },

    { id: 16, title: 'When the Mill Turned', place: 'db_frostspire_ruins', where: '❄️ Frostspire Ruins · The mill by the bridge',
      focus: 'The mill turns again, and the Queen hands over a map that leads down into the Abyssal Depths.',
      scene: [
        `The first clean turn of the millwheel lifted the old paddle out of the water and dropped a sheet of ice onto the bank. The millkeeper laughed at the noise. She’d spent days listening for it.`,
        `The Queen had walked down as far as the bridge. She stood aside while the millkeeper’s children came out to watch, then gave Aisyah a small fold of oilcloth from the castle map case.`,
        `Inside, the old river ran in a sweeping line past a dark cleft. Someone had written **Abyssal Depths** along the edge, then drawn a short series of numbered stops beside it.`,
        `“We used to lower weights to see how strong the draw was,” the Queen said. “The last one never came back. Our bells began ringing under the water on the same night.”`,
        `San looked back at the river. The wheel was turning now, but floating chips of ice were already beginning to collect on the downstream side of the bridge.`,
        `The millkeeper offered them a boat for the first stretch. San accepted the lift as far as the old sounding post. From there, they would walk.`
      ],
      objective: 'Check the restored mill and unlock the route to the Abyssal Depths.',
      choices: [
        ['⚙️ Watch the wheel turn', 'A sheet of ice drops onto the bank. (+3 Fair Tide Mood.)', { mood: 3 }],
        ['🧵 Take the oilcloth map', 'Numbered stops beside the cleft. (+3 handmade paper in the hold.)', { goods: { handmade_paper: 3 } }],
        ['🚣 Accept the millkeeper’s boat', 'As far as the old sounding post. (+3 rope in the hold.)', { goods: { rope: 3 } }]
      ],
      result: 'The mill is turning, and the Queen’s map opens the route down to the Abyssal Depths.',
      chronicle: ['The mill turns again, and the Frost Queen gives Aisyah a map of numbered stops beside the Abyssal Depths.', '🗺️'],
      charts: 'The route to the Abyssal Depths is open.' },

    { id: 17, title: 'The Last Sounding Post', place: 'db_abyssal_depths', where: '🌊 Abyssal Depths · The sounding quay',
      focus: 'Iron posts for sounding lines lead to a cleft, and a weight comes back frayed with a bell tongue in its strands.',
      scene: [
        `The millkeeper put them ashore beside a stone quay just wide enough for a boat. Against the current, it took her two attempts to turn back upriver. Joel watched until she had cleared the bend.`,
        `From the quay, the numbered stops on the Queen’s chart made sense. Each was an iron post where observers had tied off a sounding line. The first still had a hook and a turn of rope. The third leaned out over the cleft.`,
        function(c){ return `${c.S ? 'Senedra' : 'Aisyah'} checked the path ahead. “We can get as far as the third. After that the road’s under water.”`; },
        function(c){ return `${c.R ? 'San had Renn note the time. Then she' : 'San noted the time. Then she'} tied off a weight at the nearest post and lowered it. Before it reached the bottom, the line swung away from the quay and pulled sideways toward the cleft.`; },
        `The weight came up with its rope frayed and a rusted bell tongue caught in the loose strands.`,
        function(c){ return `${c.E ? 'Eliz' : 'San'} turned it over in ${c.E ? 'her' : 'her'} palm. Farther down, from a place the crew could no longer see from the quay, a bell rang once.`; }
      ],
      objective: 'Reach the last standing sounding post and test the current toward the cleft.',
      choices: [
        ['⚓ Count the iron posts', 'Hook and a turn of rope on the first. (+3 Aethon Ore in the hold.)', { goods: { db_ore: 3 } }],
        ['⚖️ Lower the weight', 'The line swings sideways toward the cleft. (+3 rope in the hold.)', { goods: { rope: 3 } }],
        ['🔔 Listen for the bell', 'Once, from somewhere down below. (+3 Fair Tide Mood.)', { mood: 3 }]
      ],
      result: 'The crew have reached the third post and the line has told them which way the water pulls.',
      chronicle: ['A weight comes up from the cleft with a rusted bell tongue in its rope, and a bell rings below.', '🔔'] },

    { id: 18, title: 'A Bell Under Water', place: 'db_abyssal_depths', where: '🌊 Abyssal Depths · The third post and the ledge',
      focus: 'Something under the cleft moves the water in pulses, and the old shield glows for a moment.',
      scene: [
        function(c){ return c.R
          ? `Renn waited by the third post until the current eased. The bell sounded again. A moment later the rope on the post pulled tight, though they had already brought the weight up.`
          : `Aisyah waited by the third post until the current eased. The bell sounded again. A moment later the rope on the post pulled tight, though they had already brought the weight up.`; },
        function(c){ return `“Something down there is moving the water in pulses,” ${c.R ? 'he' : 'she'} said. “The bell lets us count them.”`; },
        function(c){ return `The edge of the road had slipped into the cleft. Beneath it, a stone ledge reappeared for a few breaths between surges. ${c.S ? 'Senedra' : 'Aisyah'} crossed during the lull and found a dry shelf beyond it, with room for the rest of them if they came in pairs.`; },
        function(c){ return c.R
          ? `Joel was lashing a guide rope to the post when San noticed a thread of light move across his pack. He unwrapped the shield. The glow ran along the crest and settled toward the cleft. Renn checked the instrument he’d carried from the ship. It gave him a tremor too small to plot.`
          : `Joel was lashing a guide rope to the post when San noticed a thread of light move across his pack. He unwrapped the shield. The glow ran along the crest and settled toward the cleft. Aisyah checked the compass from the ship. It gave her a tremor too small to plot.`; },
        `“Any bearing?” San asked.`,
        `“Nothing I could follow out to sea.”`,
        function(c){ return `Joel watched until the light faded, then wrapped the shield where he stood. ${c.S ? 'Senedra' : 'Aisyah'} signalled from the far shelf. The water had started to fall again.`; }
      ],
      objective: 'Cross the exposed ledge during the lull and secure the guide rope on the far shelf.',
      choices: [
        ['🔔 Count the bell pulses', 'The water moves in a rhythm. (+3 Fair Tide Mood.)', { mood: 3 }],
        ['🪢 Lash the guide rope to the post', 'Joel pulls it taut. (+3 rope in the hold.)', { goods: { rope: 3 } }],
        ['🛡️ Unwrap the shield', 'A thread of light, and then nothing. (+3 Crystal Shards in the hold.)', { goods: { db_crystal: 3 } }]
      ],
      result: 'The guide rope is secured on the dry shelf, and the shield has glowed once more without giving a bearing.',
      chronicle: ['The shield glows toward the cleft for a moment and gives no bearing, and the crew cross the ledge in the lull.', '🛡️'] },

    { id: 19, title: 'The Steps Above the Deep', place: 'db_abyssal_depths', where: '🌊 Abyssal Depths · The chamber of bells',
      focus: 'A chamber of steps and a bell with no clapper, and the last stop on the Queen’s chart.',
      scene: [
        `The dry shelf led to a chamber with steps cut into both walls. The upper steps climbed out of sight toward a slit of daylight. The lower ones ended in black water. A bell hung above them from a beam furred with old mineral deposits. Its clapper was gone.`,
        function(c){ return `${c.E ? 'Eliz' : 'San'} held up the bell tongue from the sounding line. It was about half the size of the opening.`; },
        `“There’s at least one more bell lower down,” she said.`,
        function(c){ return `${c.R ? 'Renn' : 'Aisyah'} laid the Queen’s chart flat against a step. The last numbered stop matched the beam above them. Past that, the map gave way to a sketch of a narrow stair and a mark like a star above a tower. San had ${c.R ? 'him' : 'her'} copy it before they went any farther.`; },
        `Then the water receded through the lower chamber and something pale turned beneath it. Joel saw a long curve pass under the foot of the stair. It kept moving after he’d lost sight of where it began.`,
        `San waved the others up. From the dry landing they heard the next bell ring, lower and farther away.`
      ],
      objective: 'Survey the dry landing and mark the upper stair as a way back.',
      choices: [
        ['🔔 Match the bell tongue to the opening', 'About half the size. (+3 Aethon Ore in the hold.)', { goods: { db_ore: 3 } }],
        ['⭐ Copy the star above the tower', 'A mark for a later leg. (+3 handmade paper in the hold.)', { goods: { handmade_paper: 3 } }],
        ['🪜 Mark the upper stair', 'A way back toward the slit of daylight. (+3 Fair Tide Mood.)', { mood: 3 }]
      ],
      result: 'The crew have the chart copied, the upper stair marked, and a long curve of something pale beneath the lower steps.',
      chronicle: ['In a chamber of bells, the Queen’s chart shows a star above a tower, and something long passes beneath the stair.', '🔔'] },

    { id: 20, title: 'When the Water Drew Away', place: 'db_abyssal_depths', where: '🌊 Abyssal Depths · The upper landing',
      focus: 'The Abyssal Leviathan rises below the arch, and its pull is what floods and uncovers the causeway.',
      scene: [
        `From the upper landing, they could see the remains of the downstream road. Water covered it right up to an arch in the opposite wall. Then the bell rang again. The water began to draw away from the arch, uncovering an intact causeway a few stones at a time.`,
        function(c){ return `“The road’s still there,” ${c.S ? 'Senedra' : 'Aisyah'} said.`; },
        `San watched long enough to see what had been taking it from them. The Abyssal Leviathan rose well below the arch, turned on its side, and pulled the water down with it. One eye came briefly level with the stranded road before gliding back into the dark. When it descended, a fresh surge followed and the causeway vanished again.`,
        `Joel was already looking at the guide rope behind them. Its lowest stretch had gone slack.`,
        `“We have time to get everyone back up?” San asked.`,
        `“Up, yes. Across that road, I wouldn’t try it.”`,
        function(c){
          const carry = c.R && c.E ? 'Renn and Eliz' : (c.R ? 'Renn' : (c.E ? 'Eliz' : 'Aisyah'));
          const stair = c.S ? ` and put Senedra on the upper stair to see where it emerged` : (carry !== 'Aisyah' ? ` and had Aisyah see where the upper stair emerged` : `, asking her to see where the upper stair emerged on the way`);
          return `She sent ${carry} back to the dry landing with the chart${stair}. Then she waited with Joel through one more surge. They had a way out on foot and a better idea of what was keeping the downstream road closed. Before they took anyone across it, she wanted to know how long it stayed clear.`;
        }
      ],
      objective: 'Fall back to the dry landing and observe the Leviathan’s next pass from above the waterline.',
      choices: [
        ['👁️ Watch the eye rise', 'It comes level with the stranded road, then glides away. (+3 Fair Tide Mood.)', { mood: 3 }],
        ['⏱️ Time the surges', 'How long the causeway stays clear. (+3 Tidal Pearls in the hold.)', { goods: { db_pearls: 3 } }],
        ['🪢 Check the guide rope', 'Its lowest stretch has gone slack. (+3 rope in the hold.)', { goods: { rope: 3 } }]
      ],
      result: 'The Abyssal Leviathan’s pull floods and uncovers the causeway, and the crew have a safe way out and the time to learn its pattern.',
      chronicle: ['The Abyssal Leviathan rises below the arch and its pull floods the causeway, and the crew fall back to watch.', '🌊'] },

    { id: 21, title: 'The Bell Below the Bell', place: 'db_abyssal_depths', where: '🌊 Abyssal Depths · The upper landing',
      focus: 'A chain with a rusted bell runs through a notch in the Leviathan’s fin, and every turn it tries is pulled back.',
      scene: [
        function(c){ return `${c.S ? 'Senedra' : 'Aisyah'} came back from the upper stair with daylight on ${c.S ? 'her' : 'her'} shoulders. It opened onto a path above the river. From there ${c.S ? 'she' : 'she'} could see where the causeway ought to emerge, though the far arch was still under water.`; },
        function(c){ return `“I can reach the other end from above,” she told San. “It takes a while. There’s a place where the path is down to one boot’s width.”`; },
        function(c){ return `${c.R ? 'Renn' : 'Joel'} had used the time to count the intervals between bells. ${c.R ? 'He' : 'He'} read back four numbers. Each was shorter than the one before.`; },
        function(c){ return `${c.E ? 'Eliz' : 'San'} leaned over the landing. On the next draw, water slipped away from a stone pier and revealed a chain running down into the cleft. A rusted bell hung from it. Beneath it, a great pale fin broke the surface. The chain slid through a deep notch in its edge. The Leviathan turned, the bell swung, and the current pulled hard enough to take ${c.R ? 'Renn’s' : 'the'} chart off the step. ${c.E ? 'Eliz' : 'San'} caught it against ${c.E ? 'her' : 'her'} boot.`; },
        `“It’s been trying to turn out of the channel,” she said.`,
        `Joel looked toward the bell. “Every time it tries, that chain pulls it back.”`,
        function(c){ return `The next surge struck the underside of the landing. San waited for ${c.R ? 'Renn' : 'Joel'} to call the lull, then pointed out a narrow shelf behind the pier. From there they could reach the chain where it passed through the stone.`; },
        function(c){ return `“${c.S ? 'Senedra' : 'Aisyah'}, take the upper path. Tell us when you can see the far end. I want a clear route before we go down.”`; }
      ],
      objective: 'Reach the overlook and locate the chain holding the Leviathan.',
      choices: [
        ['🔢 Count the bell intervals', 'Each shorter than the one before. (+3 Fair Tide Mood.)', { mood: 3 }],
        ['⛓️ Study the chain through the notch', 'It pulls the Leviathan back each time it turns. (+3 Aethon Ore in the hold.)', { goods: { db_ore: 3 } }],
        ['🗺️ Catch the chart', 'It was nearly gone with the current. (+3 handmade paper in the hold.)', { goods: { handmade_paper: 3 } }]
      ],
      result: 'The crew know what is holding the Leviathan and where to reach the chain, once the upper path is scouted.',
      chronicle: ['A rusted bell on a chain pulls the Abyssal Leviathan back each time it tries to turn out of the channel.', '⛓️'] },

    { id: 22, title: 'The Width of the Causeway', place: 'db_abyssal_depths', where: '🌊 Abyssal Depths · The pier and the causeway',
      focus: 'Joel holds the Wall against the surge while San strikes the old fastening, and the Leviathan is freed.',
      fight: { raid: 'db_boss_abyssal_depths', label: '⚔️ Free the Leviathan', text: 'The Abyssal Leviathan fights the chain, and the crew. Hold the pier until the fastening gives.' },
      scene: [
        function(c){ return `${c.S ? 'Senedra' : 'Aisyah'} waved from above the far arch. San could see ${c.S ? 'her' : 'her'} in the daylight through the cleft. The high path ran all the way through.`; },
        `When the bell rang, Joel took the lower steps two at a time. San reached the pier beside him. The first wash came across the shelf before they could put a hand on the chain. Joel spread Shield Wall across the opening. Water burst along its edge and ran back into the cleft.`,
        function(c){ return c.E ? `From the dry landing Eliz called, “It’s turning!”` : `From the high path, ${c.S ? 'Senedra' : 'Aisyah'} called down, “It’s turning!”`; },
        `The chain rose taut. San struck the old fastening where it was sunk into the stone. The first blow loosened the ring. A second took it out of the pier.`,
        `The bell fell into the water and rang once on its way down. For a moment the Leviathan rose high enough that Joel could see its eye from the shelf. It rolled, pulled the chain clear of its fin, and moved through the deepest part of the cleft. One last wave came over the causeway. Then the stones began to show, and stayed above water.`,
        function(c){ return `${c.S ? 'Senedra' : 'Aisyah'} came down from the far arch to meet them. ${c.S ? 'She' : 'She'} had crossed half the causeway before she realized she was walking at an ordinary pace.`; },
        `Beyond the arch, the road curved uphill. Cut into the first milestone was the star above a tower from the Frost Queen’s chart.`
      ],
      objective: 'Resolve the Abyssal Leviathan encounter and cross the exposed causeway.',
      result: 'The chain is out of the pier, the Leviathan has gone down into deep water, and the causeway stays above the waterline.',
      chronicle: ['Joel holds Shield Wall against the surge while San breaks the old fastening, and the Abyssal Leviathan goes free.', '🐋'],
      charts: 'The upland road to Starlight Spire is open.' },

    { id: 23, title: 'The Star Above the Road', place: 'db_starlight_spire', where: '⭐ Starlight Spire · The upland road',
      focus: 'The star above a tower appears again on a shepherd’s gate, and a woman points the way to a pale spire between two peaks.',
      scene: [
        function(c){ return `They found the same star again on a shepherd’s gate, where the road separated from the river. A woman carrying a sack of salt stopped to let them through. When ${c.R ? 'Renn' : 'Aisyah'} showed her the mark, she looked over ${c.R ? 'his' : 'her'} shoulder and pointed with her chin.`; },
        `“There. Between those peaks.”`,
        `San had taken the Spire for a narrow bank of cloud. Now she could make out its stonework, pale above the dark shoulder of the mountain.`,
        `“Can you reach it from this road?” she asked.`,
        `“You can reach the foot of it. People used to go higher when the lamps were kept.”`,
        `The woman was headed for a hamlet above the treeline. Aisyah bought bread and lamp oil from her and carried the salt the rest of the climb. By the time they parted, the woman had shown them a path around a fallen section of the main road. It would get them to the Spire before dark if they kept moving.`,
        `Joel unwrapped the shield at the gate. The star was new to him. He wrapped it up again before following San through.`
      ],
      objective: 'Follow the marked upland road to the base of Starlight Spire.',
      choices: [
        ['🧂 Carry the salt for the climb', 'Aisyah takes the sack the rest of the way. (+3 salt in the hold.)', { goods: { salt: 3 } }],
        ['🍞 Buy bread and lamp oil', 'Supplies for the foot of the Spire. (+3 lamp oil in the hold.)', { goods: { lamp_oil: 3 } }],
        ['⭐ Compare the star on the gate', 'The same mark as on the Queen’s chart. (+3 Fair Tide Mood.)', { mood: 3 }]
      ],
      result: 'The crew are on the upland road with the Spire in sight, and a way round the fallen stretch.',
      chronicle: ['A woman with a sack of salt points out Starlight Spire between two peaks, and shows a way round the fallen road.', '⭐'] },

    { id: 24, title: 'The Unlit Stair', place: 'db_starlight_spire', where: '⭐ Starlight Spire · The first terrace',
      focus: 'An empty lantern, a fork between an inner and an outer stair, and a thin line of light that Soel follows.',
      scene: [
        `The first stair was wide enough for two people and worn smooth down the middle. Halfway up, it opened onto a terrace with an empty wall lantern and a fork. One stair curled back inside. The other climbed the outside of the Spire.`,
        function(c){ return c.R ? `Renn stepped onto the outside stair, looked down, and stepped back.` : `Aisyah stepped onto the outside stair, looked down, and stepped back.`; },
        function(c){ return `“Several fine reasons to go inside,” ${c.R ? 'he' : 'she'} said.`; },
        function(c){ return `${c.E ? 'Eliz' : 'San'} crouched at the foot of the wall. Narrow brass strips ran from the lantern bracket into the stone. Above them, a thin line of light appeared, traced three steps, and went out.`; },
        `“Did you see that?” she asked.`,
        `Soel had. He put one paw on the first step and waited for the line to come back. When it did, he followed it to a recess under the railing, where the draft from inside barely stirred the dust.`,
        function(c){ return `${c.S ? 'Senedra' : 'Aisyah'} checked beyond it. The inside stair climbed past an old lamp room and opened onto a sheltered balcony. It was slow going, but they could climb it with their packs on.`; },
        `San left one of the new lamps burning in the terrace bracket for anyone who might come down after them.`
      ],
      objective: 'Light the terrace lamp and climb the sheltered interior stair.',
      choices: [
        ['🏮 Light the terrace lamp', 'For anyone who comes up after. (+3 lamp oil in the hold.)', { goods: { lamp_oil: 3 } }],
        ['🐾 Follow Soel’s paw', 'The line of light finds the recess. (+3 Fair Tide Mood.)', { mood: 3 }],
        ['🪜 Test the inside stair', 'Slow going, but sheltered. (+3 rope in the hold.)', { goods: { rope: 3 } }]
      ],
      result: 'The terrace lamp is burning, and the crew are on the sheltered inner stair.',
      chronicle: ['San leaves a lamp burning on the Spire’s terrace, and Soel finds the way to the inside stair.', '🏮'] },

    { id: 25, title: 'A Light for the Late', place: 'db_starlight_spire', where: '⭐ Starlight Spire · The sheltered balcony',
      focus: 'A workbench of lamp chimneys and a reflector in the wall, and two walkers on the road below.',
      scene: [
        `On the balcony, Aisyah found a workbench with lamp chimneys laid out in order of size. One had cracked down the seam. Someone had wrapped it in cloth and left it with a pile of good ones.`,
        `Joel was looking across the valley at another light, much lower down. It came and went behind a stand of trees.`,
        `“Someone with a lantern?” he asked.`,
        function(c){ return `${c.S ? 'Senedra' : 'Aisyah'} watched through two turns of the road. “Two people. They’ll take the outside steps if they miss the terrace.”`; },
        function(c){ return `San took an intact chimney from the bench. The balcony had a reflector set high in the wall, angled toward the foot of the Spire. ${c.R ? 'Renn' : 'Joel'} wiped the dust from it. Aisyah fitted the chimney to their spare lamp, and Joel held it in place while she fastened the catch.`; },
        `The reflected light reached the lower path. One of the walkers stopped and raised a lantern in reply. Both turned toward the sheltered stair.`,
        `By the time San turned back to the workbench, she could see white light coming through an opening above it. The steps to the summit had lit up, from the balcony to the final arch.`
      ],
      objective: 'Restore the balcony light and follow the lit steps to the summit.',
      choices: [
        ['🔍 Pick out an intact chimney', 'One of the good ones. (+3 glass lamps in the hold.)', { goods: { glass_lamps: 3 } }],
        ['🪞 Wipe the reflector', 'Angled toward the foot of the Spire. (+3 Crystal Shards in the hold.)', { goods: { db_crystal: 3 } }],
        ['🔦 Signal the walkers below', 'One of them raises a lantern in reply. (+3 Fair Tide Mood.)', { mood: 3 }]
      ],
      result: 'The balcony light is burning, the walkers are on their way up, and the steps to the summit are lit.',
      chronicle: ['Aisyah fits a lamp chimney, the reflector throws light down the valley, and the steps to the summit light up.', '💡'] },

    { id: 26, title: 'The Astral Lord', place: 'db_starlight_spire', where: '⭐ Starlight Spire · The summit',
      focus: 'A man at the parapet, whose stars move when the clouds do, asks who lit the lower lamp.',
      scene: [
        `The man waiting at the summit was standing close to the parapet, where the wind blew the ends of his coat straight behind him. San would have taken him for another traveller if the stars above him had moved when the clouds did.`,
        `“Who lit the lower lamp?” he asked.`,
        `“Aisyah got it working,” San said. “We saw people on the road.”`,
        `“Did they reach the stair?”`,
        function(c){ return `${c.S ? 'Senedra' : 'Aisyah'} went to the parapet. Past the mouth of the stair, just inside the terrace, two lights had come to rest. She waved down. One of the lights went up and down twice.`; },
        `The man moved aside. The summit opened onto a broad viewing floor that had been hidden behind him. When he introduced himself as the Astral Lord, Joel looked down at the terrace again, then back at the man.`,
        `“Do you watch the lower road every night?”`,
        `“Whenever I can see it.” The Astral Lord pointed east. “Come. There’s a stretch I haven’t been able to see clearly for some time. Perhaps you’ll recognize where it begins.”`
      ],
      objective: 'Meet the Astral Lord and reach the summit overlook.',
      choices: [
        ['🌠 Watch the stars move with the clouds', 'They do not belong to the sky. (+3 Planar Essence in the hold.)', { goods: { db_essence: 3 } }],
        ['🤝 Answer for Aisyah’s lamp', 'He was watching the lower road. (+3 Fair Tide Mood.)', { mood: 3 }],
        ['👀 Look back at the terrace', 'Two lights, and then a wave. (+3 lamp oil in the hold.)', { goods: { lamp_oil: 3 } }]
      ],
      result: 'The Astral Lord is a watcher, not a threat, and he is showing the crew a stretch of road he cannot see.',
      chronicle: ['At the top of the Spire, the Astral Lord asks who lit the lower lamp, and invites the crew to look east.', '🌠'] },

    { id: 27, title: 'What the Summit Shows', place: 'db_starlight_spire', where: '⭐ Starlight Spire · The summit overlook',
      focus: 'From the top, the whole road can be charted, and two routes lead to the Astral Maelstrom.',
      scene: [
        function(c){
          const tracer = c.S ? 'Senedra' : 'Aisyah';
          if (c.R) return `${tracer} traced the river all the way back to the cleft from the summit. Renn set the Frost Queen’s chart against the stone rail and turned it to match the bends. For the first time since they’d landed, he could draw the road they’d walked without leaving a gap.`;
          if (c.S) return `Senedra traced the river all the way back to the cleft. Aisyah set the Frost Queen’s chart against the stone rail and turned it to match the bends. For the first time since they’d landed, she could draw the road they’d walked without leaving a gap.`;
          return `Aisyah traced the river all the way back to the cleft from the summit, then set the Frost Queen’s chart against the stone rail and turned it to match the bends. For the first time since they’d landed, she could draw the road they’d walked without leaving a gap.`;
        },
        `Beyond the eastern ridge, a pale band lay across a saddle between two peaks. Below it were the remains of a road. San could see one section on the near slope and another much higher on the far side, apparently ending in empty air.`,
        `“Astral Maelstrom,” said the Astral Lord. “If you’re going that way, take the lower road as far as the ridge shelter. From there you can see both sides before you cross.”`,
        `Joel pointed farther out. “Is there a way around it?”`,
        `“There’s a southern road. From here you can see why it takes longer.”`,
        `They could. The road doubled back around the mountain and dropped into a valley they hadn’t known was there. Aisyah drew that route on the chart too. If the saddle proved impassable, she wanted them to have another direction to take.`
      ],
      objective: 'Chart the two routes from the summit. Unlock the approach to the Astral Maelstrom.',
      choices: [
        ['🗺️ Trace the river back to the cleft', 'The road walked, without a gap. (+3 handmade paper in the hold.)', { goods: { handmade_paper: 3 } }],
        ['🌉 Look at the broken saddle road', 'One section near, another ending in empty air. (+3 Fair Tide Mood.)', { mood: 3 }],
        ['🧭 Draw the southern road', 'A fallback, if the saddle fails. (+3 Planar Essence in the hold.)', { goods: { db_essence: 3 } }]
      ],
      result: 'The crew have both routes on the chart: the lower road to the ridge shelter, and the southern road as a fallback.',
      chronicle: ['From the summit of the Spire, the crew chart the road to the Astral Maelstrom and a southern fallback.', '🗺️'],
      charts: 'The approach to the Astral Maelstrom is charted.' },

    { id: 28, title: 'The Ridge Shelter', place: 'db_the_astral_maelstrom', where: '🌌 Astral Maelstrom · The ridge shelter',
      focus: 'A shelter window faces a saddle where two lines of posts lean at the same angle, and something hums through the sill.',
      scene: [
        `On the way down, they met the two walkers from the night before. One had a basket with a cracked handle. The other had borrowed a strip from her own sleeve to tie it together. Between them they were carrying fresh lamp wicks up to the workbench.`,
        `“The lower light works,” Aisyah told them.`,
        `“We know.” The woman with the basket lifted it a little. “We thought we’d bring enough for next time.”`,
        function(c){ return `The crew took the ridge path as far as the shelter. Inside, ${c.S ? 'Senedra' : 'Aisyah'} found a narrow window facing the saddle. Through it ${c.S ? 'she' : 'she'} saw a line of stone posts marking the road as it climbed toward the pale band.`; },
        function(c){ return `Then ${c.S ? 'she' : 'she'} heard the hum. It was low enough to mistake for wind until ${c.S ? 'she' : 'she'} shut the window and could still feel it through the sill.`; },
        `Soel had gone rigid on the bench. He was looking past the window, at a second line of posts on the opposite side of the saddle. San followed his gaze. One of the far posts leaned at exactly the same angle as the nearest one.`
      ],
      objective: 'Reach the ridge shelter and locate the marked route into the Maelstrom.',
      choices: [
        ['🧺 Take the walkers’ spare wicks', 'Enough for next time. (+3 lamp oil in the hold.)', { goods: { lamp_oil: 3 } }],
        ['🪟 Look through the shelter window', 'Two lines of posts, one on each side. (+3 Fair Tide Mood.)', { mood: 3 }],
        ['🐾 Follow Soel’s stare', 'The far post leans the same way. (+3 Storm Cores in the hold.)', { goods: { db_storm: 3 } }]
      ],
      result: 'The crew are at the ridge shelter, with a hum in the sill and a road that seems to be on both sides of the saddle.',
      chronicle: ['At the ridge shelter, a low hum comes through the sill and two lines of posts lean at the same angle.', '🌫️'] },

    { id: 29, title: 'The Road Twice Seen', place: 'db_the_astral_maelstrom', where: '🌌 Astral Maelstrom · The leaning post',
      focus: 'A pebble that taps twice, a needle that points both ways, and grass that bends toward a road that is not there.',
      scene: [
        function(c){ return `${c.S ? 'Senedra' : 'Aisyah'} took them out as far as the leaning post. There was a deep chip near the foot. Through the haze ${c.S ? 'she' : 'she'} could see the same chip on the post across the saddle.`; },
        `Joel tossed a pebble onto the road between them. It struck the paving once. A second tap came from uphill, where they hadn’t seen it land.`,
        function(c){ return c.R
          ? `Renn set his instrument on the leaning post. The needle swung east. A moment later it swung directly west and stopped there too.`
          : `Aisyah set the ship’s compass on the leaning post. The needle swung east. A moment later it swung directly west and stopped there too.`; },
        `“Could you plot that?” San asked.`,
        function(c){ return c.R ? `“I could draw both readings. I wouldn’t know which one to hand you.”` : `“I could draw both readings. I wouldn’t know which one to hand you.”`; },
        function(c){ return `${c.E ? 'Eliz' : 'San'} watched the grass at the edge of the road. Every time the hum fell, the blades bent toward the higher posts. When it rose, the far grass turned first and the near grass followed. ${c.E ? 'She' : 'She'} waited through another cycle to be sure.`; },
        function(c){ return `${c.S ? 'Senedra' : 'Aisyah'} tied a strip of plain cloth to the near post and took them along the verge, where they could keep the grass in sight. Behind them the two taps came again. Joel looked down at his hand. He still held the only other pebble he’d picked up.`; }
      ],
      objective: 'Follow Senedra along the marked verge and find the next sound stretch of road.',
      choices: [
        ['🪨 Toss the pebble', 'Once here, and once uphill. (+3 Ruin Relics in the hold.)', { goods: { db_relics: 3 } }],
        ['🧭 Check the needle', 'East, and then west. (+3 Storm Cores in the hold.)', { goods: { db_storm: 3 } }],
        ['🌾 Watch the grass bend', 'The far grass turns first. (+3 Fair Tide Mood.)', { mood: 3 }]
      ],
      result: 'The crew are on the verge, with a cloth marker on the near post, and one pebble that still has not landed twice.',
      chronicle: ['A pebble taps twice, the needle points both ways, and the crew follow the grass along the verge.', '🌾'] },

    { id: 30, title: 'What the Devourer Took', place: 'db_the_astral_maelstrom', where: '🌌 Astral Maelstrom · The broken road',
      focus: 'The far road looks close, a paving stone gives way, and something tall takes the edges off the slope.',
      scene: [
        function(c){ return `At the next bend, the far stretch of road looked close enough to step onto. ${c.S ? 'Senedra' : 'Aisyah'} put ${c.S ? 'her' : 'her'} boot on a paving stone and it gave under ${c.S ? 'her' : 'her'}. Joel caught ${c.S ? 'her' : 'her'} elbow. The stone dropped through a gap that had looked solid a moment before.`; },
        `On the far slope, their cloth marker fluttered from a post they hadn’t reached. Something passed in front of it, tall enough to hide nearly the whole slope. Where it moved, edges disappeared first. The marker went white, then vanished. A section of road disappeared with it.`,
        `“The Devourer,” Aisyah said. The name had been carved beneath the window at the shelter. She’d read it aloud once and then gone back to checking the packs.`,
        `San heard the next low hum begin under her boots. She looked down and saw dust lifting from the join between two paving stones.`,
        `“Back to the post. One at a time.”`,
        function(c){ return `Joel turned to help ${c.S ? 'Senedra' : 'Aisyah'} over the gap. The hum came a second time, much closer. Up on the verge behind them, Soel hissed at a stretch of road that still looked empty.`; }
      ],
      objective: 'Regroup at the marked post before the Astral Devourer reaches the near road.',
      choices: [
        ['🤝 Catch the elbow', 'Joel gets there first. (+3 Fair Tide Mood.)', { mood: 3 }],
        ['🌫️ Watch the edges vanish', 'The marker goes white, then goes. (+3 Voidglass in the hold.)', { goods: { db_void: 3 } }],
        ['🐾 Heed Soel’s hiss', 'At a road that still looks empty. (+3 Planar Essence in the hold.)', { goods: { db_essence: 3 } }]
      ],
      result: 'The crew are falling back to the marked post, with the Astral Devourer’s hum closing on the near road.',
      chronicle: ['The Astral Devourer takes the edges off the far slope, and the crew fall back to the marked post.', '🌌'] },

    { id: 31, title: 'The Verge That Held', place: 'db_the_astral_maelstrom', where: '🌌 Astral Maelstrom · The leaning post and the verge',
      focus: 'The Devourer sweeps the bend, and the crew follow the grass, not the paving, to firm ground.',
      fight: { raid: 'db_boss_the_astral_maelstrom', label: '⚔️ Hold the verge', text: 'The Astral Devourer comes back across the slope. Hold the verge until the crew are over the saddle.' },
      scene: [
        function(c){ return `The hum moved up the road. ${c.S ? 'Senedra' : 'Aisyah'} got her boot onto the grass just as the stone beneath her other foot went white. Joel pulled her the rest of the way. The Astral Devourer swept through the bend they had just left, and the paving disappeared behind it.`; },
        function(c){ return `At the leaning post, the strip ${c.S ? 'Senedra' : 'Aisyah'} had tied was gone. Two strands were still caught in the knot. She touched them, then looked across the saddle at the bare copy of the post.`; },
        `“Here,” she said. “It’s this one.”`,
        function(c){ return c.E ? `Eliz watched the grass. When it bent uphill, San could see the gravel move with it. A line of gravel on the far road went through the same motions a beat later.` : `San watched the grass. When it bent uphill, she could see the gravel move with it. A line of gravel on the far road went through the same motions a beat later.`; },
        `“Follow the grass when it moves first,” San called. “Leave the paving.”`,
        `The Devourer came back across the slope. Joel set Shield Wall across the mouth of the verge. The impact put him on one knee. Aisyah took his arm when the last of the crew passed, and they backed together onto exposed bedrock. The hum fell away behind them. From the far rise, all San could see of the saddle was one broken road.`
      ],
      objective: 'Regroup at the leaning post and clear the Astral Devourer encounter by reaching the far ridge.',
      result: 'The crew are over the saddle and on firm ground, and the Devourer has not followed.',
      chronicle: ['Joel holds Shield Wall at the verge while the crew follow the grass over the saddle, and the Astral Devourer falls away behind them.', '🌌'] },

    { id: 32, title: 'Over the Ridge', place: 'db_the_astral_maelstrom', where: '🌌 Astral Maelstrom · The far ridge',
      focus: 'Carriers with iron fittings are bound for the Crucible, and the southern road junction is marked.',
      scene: [
        function(c){ return `${c.S ? 'Senedra' : 'Aisyah'} could see a shelf all the way down the far side. ${c.R ? 'Renn' : 'Joel'} struck ${c.R ? 'his' : 'his'} walking stick once against a boulder. ${c.R ? 'He' : 'He'} waited. The wind was the only answer.`; },
        `At the first bend they found fresh wheel tracks, deep on one side where a wagon had braked. Farther along, two carriers were doing the same descent on foot with baskets of iron fittings. Aisyah asked them where they were bound.`,
        `“The Crucible,” one said. “We can get you to the upper yard. After that, ask where the smoke goes.”`,
        function(c){ return `Aisyah helped him retie a basket strap. The other carrier showed ${c.R ? 'Renn' : 'Joel'} where their track joined the southern road the Astral Lord had pointed out. ${c.R ? 'Renn' : 'Joel'} marked the junction while San took one last look at the saddle. If they had to return this way, she wanted the crew to know where to turn for the long road.`; }
      ],
      objective: 'Mark the southern road junction and follow the carriers to the Infernal Crucible.',
      choices: [
        ['🪨 Test the ridge with a walking stick', 'The wind is the only answer. (+3 Storm Cores in the hold.)', { goods: { db_storm: 3 } }],
        ['🧺 Help retie the basket strap', 'Iron fittings for the Crucible. (+3 Aethon Ore in the hold.)', { goods: { db_ore: 3 } }],
        ['🗺️ Mark the southern junction', 'Where to turn for the long road. (+3 handmade paper in the hold.)', { goods: { handmade_paper: 3 } }]
      ],
      result: 'The crew are on the carriers’ track to the Infernal Crucible, with the southern junction marked on the chart.',
      chronicle: ['Carriers with iron fittings lead the crew down from the saddle, and the southern road junction is marked.', '🧺'],
      charts: 'The Infernal Crucible is on the map.' },

    { id: 33, title: 'Where the Smoke Went', place: 'db_infernal_crucible', where: '🔥 Infernal Crucible · The upper yard',
      focus: 'Smoke lies flat over the roofs, and the trough’s feed pipe is dry.',
      scene: [
        `The upper yard smelled of wet iron. There was no wind at ground level, but smoke lay flat above the roofs, all of it going in the same direction.`,
        `At the public trough, a yard keeper took the iron fittings from the carriers and set half aside. She said the lower yard had asked for them three days running. Nobody had come up to collect.`,
        `“Do they have enough water down there?” Aisyah asked.`,
        `The keeper tipped her chin at the trough. Its feed pipe was dry. What water remained had been carried up in buckets.`,
        `Joel looked through the gate. There were stairs straight down to the foundry floor and a narrow walk running above it. Smoke covered the bottom half of the stairs.`,
        `“Take us around by the high walk,” San told the keeper. “Show us where the water ought to come through.”`
      ],
      objective: 'Reach the Crucible’s upper yard and survey the high walk with the yard keeper.',
      choices: [
        ['🪣 Look at the bucket line', 'Water carried up by hand. (+3 Frostglass in the hold.)', { goods: { db_frost: 3 } }],
        ['🔥 Watch the smoke all go one way', 'Flat above the roofs. (+3 Fair Tide Mood.)', { mood: 3 }],
        ['🚪 Look through the gate', 'Stairs to the foundry floor, and a high walk. (+3 Ember Glass in the hold.)', { goods: { db_embers: 3 } }]
      ],
      result: 'The crew are in the Crucible’s upper yard, with a keeper who will take them along the high walk.',
      chronicle: ['In the Crucible’s upper yard the smoke all runs one way, and the trough’s feed pipe is dry.', '🔥'] },

    { id: 34, title: 'The Pipe Under the Walk', place: 'db_infernal_crucible', where: '🔥 Infernal Crucible · The high walk',
      focus: 'A pipe is sweating at the rock and dry beyond the first joint, and something hammers in the lower yard.',
      scene: [
        `The pipe crossed beneath the gangway at shoulder height. It was sweating where it came out of the rock and dry from the first joint onward.`,
        `Joel put a hand on the railing. Something knocked beneath it, then a rush of heat sent him a step back. Through the slats he saw a loose length of pipe lift and settle.`,
        `“There’s water behind it,” he said. “Something’s closed the feed.”`,
        `The keeper showed Aisyah where the intake handle used to be. The fitting beside it was empty. The new parts in the carriers’ basket were meant for that very joint.`,
        `A sound like a hammer striking an anvil came from the lower yard. At the same time a red seam appeared under the closed doors. The keeper pulled everyone back behind the stone pier.`,
        `“That’s the Tyrant,” she said. “When it comes through, stay above the floor.”`
      ],
      objective: 'Locate the blocked water feed and identify a sheltered route to the intake.',
      choices: [
        ['🔧 Find the empty fitting', 'The carriers’ parts were meant for that joint. (+3 boat fittings in the hold.)', { goods: { boat_fittings: 3 } }],
        ['🌡️ Feel the heat through the railing', 'Something knocks beneath it. (+3 Ember Glass in the hold.)', { goods: { db_embers: 3 } }],
        ['🧱 Shelter behind the stone pier', 'Stay above the floor. (+3 Fair Tide Mood.)', { mood: 3 }]
      ],
      result: 'The crew know where the feed is blocked, and that the Infernal Tyrant is behind it.',
      chronicle: ['Under the high walk, a closed water feed and a red seam under the doors point to the Infernal Tyrant.', '🔧'] },

    { id: 35, title: 'Those Still Below', place: 'db_infernal_crucible', where: '🔥 Infernal Crucible · The high walk and the lower yard',
      focus: 'Three workers are sheltering in a brick recess, and the landing to the service stair is shining with heat.',
      scene: [
        function(c){ return `${c.E ? 'Eliz' : 'Aisyah'} heard somebody cough from the far end of the walk. ${c.E ? 'She' : 'She'} called down and got three answers from a brick recess beside the lower yard.`; },
        function(c){ return `A worker inside held up a lantern. From above, ${c.S ? 'Senedra' : 'Joel'} could see a service stair on the far wall. The landing between it and the recess was already shining with heat.`; },
        function(c){ return `Aisyah took stock of their water and sent two bottles down on a rope. The worker caught the first and gave it to someone ${c.E ? 'Eliz' : 'she'} couldn’t see.`; },
        `Joel watched another red line run across the yard. It reached the service stair before the lantern below stopped shaking.`,
        `“I can cover that distance,” he told San. “I need to know where they’ll come out.”`,
        function(c){ return `${c.S ? 'Senedra' : 'San'} made for the other end of the high walk. ${c.E ? 'Eliz' : 'Aisyah'} stayed on the rope so the workers could hear ${c.E ? 'her' : 'her'} when it was time.`; }
      ],
      objective: 'Locate the stranded workers and mark their exit at the service stair.',
      choices: [
        ['🍶 Send water down on the rope', 'The worker passes the first bottle on. (+3 Frostglass in the hold.)', { goods: { db_frost: 3 } }],
        ['🏮 Answer the lantern', 'Three voices from the recess. (+3 Fair Tide Mood.)', { mood: 3 }],
        ['🪜 Mark the service stair', 'Their way out. (+3 rope in the hold.)', { goods: { rope: 3 } }]
      ],
      result: 'The workers are found and their exit at the service stair is marked, if Joel can hold the distance.',
      chronicle: ['Three workers shelter in a brick recess beside the lower yard, and the crew mark their way out by the service stair.', '🏮'] },

    { id: 36, title: 'Across the Foundry Floor', place: 'db_infernal_crucible', where: '🔥 Infernal Crucible · The foundry floor',
      focus: 'The Tyrant comes through the doors, and Joel opens Shield Wall across the floor to cover the workers’ crossing.',
      scene: [
        `The Infernal Tyrant came through the doors while Joel was halfway down. Its shoulders caught on the lintel and the iron bent out around it. The first sweep of heat struck the steps.`,
        function(c){ return `Joel opened Shield Wall from the support pier to the mouth of the recess. ${c.E ? 'Eliz' : 'Aisyah'} called the workers out, one at a time. As the first two reached the service stair, the third stopped to look back for her tool bag.`; },
        `“I’ll go with you tomorrow,” said the worker beside her. He held out a hand. She took it.`,
        `Joel held the Wall until all three were on the stair. When the Tyrant turned, San called him up to the intake ledge. Behind him, the first iron tread softened at the bolts and dropped flat onto the foundry floor.`
      ],
      objective: 'Escort the three foundry workers to the service stair under Joel’s Shield Wall.',
      choices: [
        ['🛡️ Hold the Wall across the floor', 'From the support pier to the recess. (+3 Ember Glass in the hold.)', { goods: { db_embers: 3 } }],
        ['🤝 Take the worker’s hand', 'Tomorrow, then. (+3 Fair Tide Mood.)', { mood: 3 }],
        ['⏫ Call Joel up to the ledge', 'Before the tread falls. (+3 Aethon Ore in the hold.)', { goods: { db_ore: 3 } }]
      ],
      result: 'All three workers are on the service stair, and Joel is back on the intake ledge.',
      chronicle: ['Joel’s Shield Wall covers the foundry floor while the three workers are led to the service stair.', '🛡️'] },

    { id: 37, title: 'Heart of the Crucible', place: 'db_infernal_crucible', where: '🔥 Infernal Crucible · The intake ledge',
      focus: 'The new fitting goes into the intake, and the cooling water finds the trench.',
      fight: { raid: 'db_boss_infernal_crucible', label: '⚔️ Hold the intake', text: 'The Infernal Tyrant pulls heat through the open doors. Keep it off the intake until the water runs.' },
      scene: [
        `From the intake ledge, San could see the Tyrant returning to the same glowing trench in the floor. With every pass it drew more heat through the open doors.`,
        `The yard keeper set a new fitting into the intake. It slipped out before she could seat it. San held it square while Aisyah braced the feed pipe against the stone. Joel kept the heat off them from the head of the stair.`,
        `When the handle finally moved, the pipe filled with a sound like loose stones. Water ran down the cooling channel along the side of the trench. Steam hid the Tyrant. For a while they could still hear it striking the floor. The blows went deeper into the foundry until the last one was barely audible from the ledge.`,
        `The keeper put her palm against the wall. “Give it a while. It’s going to stay hot.”`
      ],
      objective: 'Resolve the Infernal Tyrant encounter and restore the Crucible’s cooling water.',
      result: 'The cooling water is running, the Infernal Tyrant has gone deep into the foundry, and the yard keeper says it will stay hot for a while.',
      chronicle: ['San holds the fitting, Aisyah braces the pipe and Joel holds off the heat, and cooling water returns to the Crucible.', '💧'] },

    { id: 38, title: 'The Road the Carriers Used', place: 'db_infernal_crucible', where: '🔥 Infernal Crucible · The upper yard',
      focus: 'The workers are back on the stair, the keeper pays for the water, and an old slate marks an arch called the Shattered Veil.',
      scene: [
        `They waited in the upper yard until the service stair was cool enough for boots. One worker was already walking up and down the first few steps, testing them with the heel of her boot. She kept looking at the tool bag lying where she had left it.`,
        `The keeper paid Aisyah for the two bottles and packed fresh water for the crew. She asked whether they were headed for the arch the old carriers used.`,
        `“Is there still a road through it?” Aisyah asked.`,
        `“There’s a road to it. The last two loads came back by the long way.”`,
        `On the old delivery slate, the arch was marked Shattered Veil. Aisyah copied the carrier marks beside it before they left. Two of the marks stood for places to set a loaded pack down. She guessed someone had put them there for good reason.`
      ],
      objective: 'Resupply in the upper yard and take the old carrier road to the Shattered Veil.',
      choices: [
        ['💧 Take the packed fresh water', 'The keeper paid for the bottles. (+3 Frostglass in the hold.)', { goods: { db_frost: 3 } }],
        ['📜 Copy the carrier marks', 'Two for setting a load down. (+3 handmade paper in the hold.)', { goods: { handmade_paper: 3 } }],
        ['🥾 Watch the worker test the stair', 'Heel first, one step at a time. (+3 Fair Tide Mood.)', { mood: 3 }]
      ],
      result: 'The crew are resupplied and have the carrier marks for the road to the Shattered Veil.',
      chronicle: ['The keeper pays for the water, and Aisyah copies the carrier marks for the old road to the Shattered Veil.', '📜'],
      charts: 'The old carrier road to the Shattered Veil is open.' },

    { id: 39, title: 'One Track Through the Arch', place: 'db_the_shattered_veil', where: '🎭 Shattered Veil · The first resting place',
      focus: 'Two grooves cross the arch, and a second bench shows the pack they have just left.',
      scene: [
        function(c){ return `They reached the first resting place late in the day. A stone bench crossed the width of the path. The hillside beyond it was thick with low brush. ${c.S ? 'Senedra' : 'Joel'} found a cart groove running straight under the brush, through an arch ${c.S ? 'she' : 'he'} could barely see.`; },
        `Aisyah brushed dirt out of the groove with a boot. Above it, a second groove crossed the arch at knee height. Through the opening she could see the same bench they had just left, with a pack resting on it.`,
        `Joel looked back. Their own bench was empty.`,
        `Soel crept forward until he could see both benches. The tip of his tail flicked every time the pack in the arch blurred. He kept his paws on the near side.`,
        `Aisyah set her canteen in the cart groove. They watched it roll a handspan across the line and come to rest against the real bench on the far side.`
      ],
      objective: 'Test the two tracks at the arch and enter the Shattered Veil along the lower groove.',
      choices: [
        ['🪵 Brush the dirt from the groove', 'A cart groove runs straight under the brush. (+3 Ruin Relics in the hold.)', { goods: { db_relics: 3 } }],
        ['🐾 Watch Soel’s tail', 'It flicks every time the pack blurs. (+3 Fair Tide Mood.)', { mood: 3 }],
        ['🥤 Roll the canteen', 'It rests against the real bench. (+3 Voidglass in the hold.)', { goods: { db_void: 3 } }]
      ],
      result: 'The crew have found the lower groove, the one the canteen followed, and are entering the Shattered Veil by it.',
      chronicle: ['At the arch, a canteen shows which of the two grooves is real, and Soel keeps his paws on the near side.', '🥤'] },

    { id: 40, title: 'The Carrier’s Marks', place: 'db_the_shattered_veil', where: '🎭 Shattered Veil · The bright road',
      focus: 'Chalked carrier marks stay steady while the wall behind them flickers.',
      scene: [
        function(c){ return `Inside the Veil, the space between two walls opened onto a bright road. ${c.R ? 'Renn' : 'Joel'} could see carts on it from one angle. From another ${c.R ? 'he' : 'he'} saw the same road empty, with grass growing through the middle.`; },
        `Aisyah found three shallow cuts on the left-hand wall. The middle one curved like the mark on the delivery slate. She rubbed it with chalk, and the white stayed steady even while the wall behind it flickered.`,
        `“The carriers had a way of telling which road they were on,” she said.`,
        function(c){ return c.S
          ? `Senedra went ahead to the next mark. From there she called back that the near path led down to a platform. She could hear a cart wheel ticking above her, though she had passed nothing on the way down.`
          : `Joel went ahead to the next mark. From there he called back that the near path led down to a platform. He could hear a cart wheel ticking above him, though he had passed nothing on the way down.`; },
        `Aisyah took the chalk with her. By the time they reached the platform, there was a clean mark at every turning they had actually made.`
      ],
      objective: 'Follow Aisyah’s carrier marks and establish a return route to the arch.',
      choices: [
        ['🖍️ Chalk the middle cut', 'The white stays steady. (+3 handmade paper in the hold.)', { goods: { handmade_paper: 3 } }],
        ['👂 Listen for the cart wheel', 'Ticking above, with nothing passed. (+3 Fair Tide Mood.)', { mood: 3 }],
        ['🧭 Mark every turning', 'A clean mark where they actually turned. (+3 Planar Essence in the hold.)', { goods: { db_essence: 3 } }]
      ],
      result: 'The crew have a chalked route through the Veil and a way back to the arch.',
      chronicle: ['Aisyah chalks the carriers’ marks through the Veil, and every turning the crew make is marked clean.', '🖍️'] },

    { id: 41, title: 'The Room With Two Doors', place: 'db_the_shattered_veil', where: '🎭 Shattered Veil · The weighing room',
      focus: 'Two doors show the same stair, one dusty and one in warm light, and the warm one creaks like their own ship.',
      scene: [
        `The platform led into an old weighing room. One door beyond the scales stood open on a dusty staircase. The other showed the same staircase with a shaft of late sun across it.`,
        `Joel stood between the doors. From the warm one came the creak of tackle taking weight. For a moment it sounded exactly like the deck of their ship.`,
        `San came up beside him. She could hear the same creak. Then a pulley gave its little squeal twice, exactly alike.`,
        `Aisyah knelt at the dusty threshold. She found a carrier’s mark low on the jamb, where a person with a full load could touch it without bending. The door with the warm light had one too. It ran across a hinge without a break.`,
        `San took the dusty stair down. The creaking above them carried on at the same interval after Joel shut the door.`
      ],
      objective: 'Identify the original weighing-room exit and descend to the lower passage.',
      choices: [
        ['⚖️ Look over the old scales', 'A weighing room, left as it was. (+3 Ruin Relics in the hold.)', { goods: { db_relics: 3 } }],
        ['⚓ Listen to the tackle creak', 'For a moment, the deck of their ship. (+3 Fair Tide Mood.)', { mood: 3 }],
        ['🖍️ Read the mark on the jamb', 'Low, where a full load could touch it. (+3 Voidglass in the hold.)', { goods: { db_void: 3 } }]
      ],
      result: 'The crew have found the real exit by its carrier’s mark, and gone down the dusty stair.',
      chronicle: ['In a weighing room with two doors, the carrier’s mark shows the real way out, and the warm one creaks like the Lodestar.', '🚪'] },

    { id: 42, title: 'Where the Light Bent', place: 'db_the_shattered_veil', where: '🎭 Shattered Veil · The loading court',
      focus: 'The Veilshaper turns the court into folded walls, and the true passage shows at the join with the blue line.',
      scene: [
        `The lower passage let out onto an old loading court. In the middle stood the Veilshaper. Facets turned across its body, each catching a different angle of the court. As it moved, walls folded between the crew and the stair they had come down.`,
        `Aisyah watched the light crawl across the paving. One join cut through a carrier’s mark. Each time the join reached the blue line in the stone, she saw the true passage behind it for the length of a breath.`,
        `“Next time it reaches here,” she told San. “I’ll call it.”`,
        function(c){ const who = c.S && c.E ? 'Senedra and Eliz' : (c.S ? 'Senedra' : (c.E ? 'Eliz' : 'the others')); return `Joel held the space by the stair with Shield Wall while ${who} got clear of the court. On Aisyah’s call, San struck the join. The Veilshaper lurched and the false wall slipped sideways. In that opening Aisyah saw another carrier’s mark, this one high on an exit post at the far side.`; }
      ],
      objective: 'Find the Veilshaper’s exposed seam and clear the route to the far exit post.',
      choices: [
        ['🔷 Follow the join to the blue line', 'The true passage shows for a breath. (+3 Voidglass in the hold.)', { goods: { db_void: 3 } }],
        ['🛡️ Hold the stair with the Wall', 'While the others clear the court. (+3 Fair Tide Mood.)', { mood: 3 }],
        ['⚡ Strike the join on Aisyah’s call', 'The false wall slips sideways. (+3 Planar Essence in the hold.)', { goods: { db_essence: 3 } }]
      ],
      result: 'The seam is found, the false wall has slipped, and the far exit post is in sight.',
      chronicle: ['Aisyah calls the moment the join meets the blue line, and San’s strike opens the Veilshaper’s court.', '🔷'] },

    { id: 43, title: 'The Door That Stayed Open', place: 'db_the_shattered_veil', where: '🎭 Shattered Veil · The far exit post',
      focus: 'Aisyah wedges the door open, and a second strike at the blue line tears the Veilshaper apart.',
      fight: { raid: 'db_boss_the_shattered_veil', label: '⚔️ Break the Veilshaper at the blue line', text: 'The Veilshaper turns the whole court. Strike on Aisyah’s call, when the join meets the blue line.' },
      scene: [
        function(c){ const who = c.R && c.E ? 'Renn and Eliz' : (c.R ? 'Renn' : (c.E ? 'Eliz' : 'the others')); return `Aisyah crossed to the far post first. Its door had dropped on one hinge. She pushed it open with her shoulder and wedged it on a stone while ${who} came through.`; },
        `The Veilshaper turned the whole court. San saw the stair to the weighing room swing past in the wrong wall. She kept her eyes on Aisyah’s chalk instead. It stayed level with the floor.`,
        `“Again,” Aisyah called. “At the blue line.”`,
        `San waited until the join broke across the paving. Her second strike opened it from wall to wall. The Veilshaper folded along the tear and scattered across the court in fragments too thin to hold a reflection. In the quiet that followed, Joel walked through the wedged door under his own shadow.`,
        `On the outside of the jamb Aisyah found the marks for loaded carts and fresh water. She could hear running water beyond the trees.`
      ],
      objective: 'Resolve the Veilshaper encounter and open the carrier route beyond the court.',
      result: 'The Veilshaper is scattered, the door stays open, and the carrier route runs on past the trees towards water.',
      chronicle: ['San’s second strike at the blue line tears the Veilshaper apart, and Joel walks out through the wedged door.', '🚪'],
      charts: 'The carrier road to the Elder Dragon’s ridge is open.' },

    { id: 44, title: 'A Road for Loaded Carts', place: 'db_dragon_s_maw', where: '🐉 Dragon’s Maw · The spillway and the lay-by',
      focus: 'A spillway, a pair of boot prints with a hole in the heel, and a carrier hiding behind a low wall.',
      scene: [
        `The water came from a spillway above a little lay-by. In the mud below it ran a pair of fresh boot prints. The left one had a hole through the heel.`,
        function(c){ return `Beyond the lay-by, the road broadened and the wheel ruts deepened. ${c.S ? 'Senedra' : 'Joel'} found the prints again where they left the road abruptly. Whoever had made them had dragged something heavy into the brush.`; },
        `Aisyah followed the drag marks while Joel went round on the uphill side. Behind a low wall they found a carrier and a broken cart with a load of meal wrapped in oilcloth. The carrier had spent the night there waiting for the air on the road to clear.`,
        `“Did you see what blocked it?” San asked.`,
        `“I heard wings. Big enough to clear the smoke right off the slope. After that I heard stone come down.”`
      ],
      objective: 'Find the stranded carrier and inspect the road beyond the spillway.',
      choices: [
        ['👢 Follow the boot prints', 'The left one has a hole in the heel. (+3 Ruin Relics in the hold.)', { goods: { db_relics: 3 } }],
        ['🌾 Check the load of meal', 'Wrapped in oilcloth. (+3 island grain in the hold.)', { goods: { island_grain: 3 } }],
        ['👂 Hear what the carrier heard', 'Wings, then stone. (+3 Fair Tide Mood.)', { mood: 3 }]
      ],
      result: 'The carrier is found, and the road beyond the spillway has been blocked by something with wings.',
      chronicle: ['The crew find a carrier hiding behind a low wall, who heard wings and then stone come down on the road.', '🧺'] },

    { id: 45, title: 'A Place to Set the Load Down', place: 'db_dragon_s_maw', where: '🐉 Dragon’s Maw · The storehouse and the gully',
      focus: 'The carrier’s meal is stored, and a dry gully leads up past a burnt hitching ring.',
      scene: [
        function(c){ return `The carrier could walk once ${c.E ? 'Eliz' : 'San'} bound his ankle. He knew a storehouse on the lee side of the ridge where they could leave the meal out of the weather. Aisyah and Joel made two trips with it while ${c.S ? 'Senedra' : 'San'} scouted ahead.`; },
        function(c){ return `${c.S ? 'Senedra' : 'San'} came back with ash on ${c.S ? 'her' : 'her'} sleeves. The main road ended in a fall of black stone. Beyond it, a dry gully led up toward a cavern. An iron hitching ring sat halfway up the slope, its shadow burned into the rock.`; },
        function(c){ return `The carrier watched her draw the gully for ${c.R ? 'Renn' : 'Aisyah'}. “That’s the Elder Dragon’s side of the ridge,” he said. “We used to keep to the road and leave it the high ground.”`; },
        `San looked over the map with him. He showed her a shoulder of rock where they could see the blockage from the other side.`
      ],
      objective: 'Bring the cargo to the storehouse and follow the gully toward the Elder Dragon’s ridge.',
      choices: [
        ['🩹 Bind the carrier’s ankle', 'He can walk on it now. (+3 Aethon Herbs in the hold.)', { goods: { db_herbs: 3 } }],
        ['📦 Carry the meal to the storehouse', 'Two trips, out of the weather. (+3 island grain in the hold.)', { goods: { island_grain: 3 } }],
        ['🔥 Look at the burned hitching ring', 'Its shadow burned into the rock. (+3 Dragon Scale in the hold.)', { goods: { db_scale: 3 } }]
      ],
      result: 'The meal is safe in the storehouse, and the crew know where to watch the blockage from the other side.',
      chronicle: ['The carrier’s meal goes into a lee-side storehouse, and a gully leads up towards the Elder Dragon’s ridge.', '🏚️'] },

    { id: 46, title: 'Where the Ash Lay', place: 'db_dragon_s_maw', where: '🐉 Dragon’s Maw · The shoulder above the rockfall',
      focus: 'A spur has fallen across the road, ash lies over claw marks, and a dragon with a dragging wing passes overhead.',
      scene: [
        `From the shoulder, Joel saw where the fall had started. A long spur of rock had cracked away and dropped across the road. Fresh ash lay over the fracture, with a trail of deep claw marks leading uphill.`,
        function(c){ return `${c.S ? 'Senedra' : 'Aisyah'} tested the bank below. ${c.S ? 'She' : 'She'} found an old footpath beside the main road, pinched at the point where the fall met the cliff.`; },
        `Then the wind stopped. Ash lifted off the ground as the Elder Dragon passed over them. Its right wing dragged low. A torn length of old chain struck the ridge after it went by.`,
        `San and Joel watched it circle back toward the cavern. The slack chain swung close enough to the footpath to knock a shower of stone across it.`,
        `“That path would get people through,” Joel said. “Once we know where it’ll land.”`
      ],
      objective: 'Scout the footpath around the rockfall and track the Elder Dragon to its cavern.',
      choices: [
        ['🪨 Study the fallen spur', 'A long crack, and fresh ash. (+3 Ruin Relics in the hold.)', { goods: { db_relics: 3 } }],
        ['🥾 Test the old footpath', 'Pinched where the fall met the cliff. (+3 rope in the hold.)', { goods: { rope: 3 } }],
        ['🐉 Watch the dragon circle', 'Its right wing drags low. (+3 Dragon Scale in the hold.)', { goods: { db_scale: 3 } }]
      ],
      result: 'The crew have an old footpath around the fall, and a dragon with a torn chain trailing from it.',
      chronicle: ['The Elder Dragon passes overhead with a torn length of chain trailing from its wing, and the crew find a footpath round the fall.', '🐉'] },

    { id: 47, title: 'The Chain on the Ridge', place: 'db_dragon_s_maw', where: '🐉 Dragon’s Maw · The ridge above the hitching ring',
      focus: 'The chain is wedged under the fallen rock, and Joel can reach the trapped link only while the dragon is above its cavern.',
      scene: [
        function(c){ return `${c.S ? 'Senedra' : 'Aisyah'} climbed past the hitching ring and found the other end of the chain. It was wedged under the rock that had split off the spur. Each time the dragon circled, it dragged a little more stone down onto the road.`; },
        `Joel watched one full pass from behind the shoulder. He could get to the trapped link while the dragon was above the cavern. Getting back out would be slower.`,
        function(c){ return c.S ? `Aisyah and Senedra took a rope up the gully to mark the way back to cover. San went with Joel as far as the rockfall. She took one look at the gap above the link and moved to the side where she could see his hands.` : `Aisyah took a rope up the gully to mark the way back to cover. San went with Joel as far as the rockfall. She took one look at the gap above the link and moved to the side where she could see his hands.`; },
        `“If I tell you to come away, leave it where it is.”`,
        `Joel counted the wingbeats. “I know.”`
      ],
      objective: 'Reach the trapped link and prepare a covered withdrawal before the dragon circles back.',
      choices: [
        ['🪢 Mark the way back with a rope', 'To cover, up the gully. (+3 rope in the hold.)', { goods: { rope: 3 } }],
        ['🔢 Count the wingbeats', 'Joel knows how long he has. (+3 Fair Tide Mood.)', { mood: 3 }],
        ['⛓️ Look at the trapped link', 'Wedged under the split rock. (+3 Aethon Ore in the hold.)', { goods: { db_ore: 3 } }]
      ],
      result: 'The crew know where the link is trapped, and the way back to cover is roped.',
      chronicle: ['Joel counts the dragon’s wingbeats and San watches his hands, with a rope marking the way back to cover.', '⛓️'] },

    { id: 48, title: 'The Elder Dragon', place: 'db_dragon_s_maw', where: '🐉 Dragon’s Maw · The ledge above the trapped link',
      focus: 'San splits the rock beside the link, and the Elder Dragon pitches forward and catches itself on both wings.',
      fight: { raid: 'db_boss_dragon_s_maw', label: '⚔️ Hold the ledge', text: 'The chain draws tight as the Elder Dragon drops. Hold the ledge while the rock is split and the link slips free.' },
      scene: [
        `The chain drew tight as Joel reached it. He pulled his hand back before the link jumped. Above him the Elder Dragon dropped toward the ridge, and the beat of its wings took the ash off the stone in one sweep.`,
        `Joel raised Shield Wall over the ledge. San struck the cracked rock beside the trapped link. It split where she had aimed. The chain slipped through, dragging the smaller stones with it. The dragon pitched forward and caught itself on both wings.`,
        `They took cover until the air cleared. Farther up the ridge the dragon landed, lifted its injured wing once, then folded it close. The cut end of the old chain lay slack beside the road.`,
        function(c){ return `Joel waited until ${c.S ? 'Senedra' : 'Aisyah'} called down from the shoulder. Her voice came clearly. They could hear the running water again.`; }
      ],
      objective: 'Resolve the Elder Dragon encounter and clear the footpath around the fall.',
      result: 'The chain is out, the Elder Dragon has landed and folded its wing, and the footpath is clear.',
      chronicle: ['Joel holds Shield Wall and San splits the rock beside the trapped link, and the Elder Dragon is freed of its chain.', '🐲'] },

    { id: 49, title: 'The First Cart Through', place: 'db_dragon_s_maw', where: '🐉 Dragon’s Maw · The footpath around the fall',
      focus: 'An empty handcart tests the footpath, and a dated route note goes to travellers from the inlet.',
      scene: [
        function(c){ return `Aisyah went back to the storehouse for the carrier. By the time she returned, ` + (c.S ? `Senedra had flagged the narrowest part of the footpath and Joel had levered the worst stones out of the wheel ruts at the far end.` : `Joel had flagged the narrowest part of the footpath and levered the worst stones out of the wheel ruts at the far end.`); },
        `The carrier looked at the passage. “A small cart would make it if we carried the load past the pinch first.”`,
        function(c){ return `They tried it with an empty handcart from the storehouse. At the tight bend the wheel caught once. ${c.S ? 'Senedra' : 'San'} shifted a marker the width of ${c.S ? 'her' : 'her'} hand, and the carrier made the turn.`; },
        `He offered to take a message as far as the next staffed shelter. San wrote for anyone travelling down from the inlet. She put their route and the fork by the ridge on one side, and the date on the other. Aisyah made a copy for their own chart case.`
      ],
      objective: 'Test the reopened route with the carrier and leave a dated route note for travellers from the inlet.',
      choices: [
        ['🛒 Push the empty handcart through', 'The wheel catches once at the bend. (+3 boat fittings in the hold.)', { goods: { boat_fittings: 3 } }],
        ['📝 Write the route note', 'The route and the fork on one side, the date on the other. (+3 handmade paper in the hold.)', { goods: { handmade_paper: 3 } }],
        ['📒 Copy it for the chart case', 'Aisyah keeps a copy. (+3 Old Ledgers in the hold.)', { goods: { db_ledgers: 3 } }]
      ],
      result: 'The footpath is open to carts, and a dated note will go to travellers from the inlet.',
      chronicle: ['The first handcart passes the rockfall, and San leaves a dated route note for travellers coming up from the inlet.', '📝'] },

    { id: 50, title: 'Below the Survey Door', place: 'db_dragon_s_maw', where: '🐉 Dragon’s Maw · The survey door',
      focus: 'A stair of old distance marks ends at a sealed door with a star above a tower and a circle with a square at its centre.',
      scene: [
        `Beyond the first shelter, they found a cut stone stair with old distance marks. The newest marks stopped at a door set deep into the hillside.`,
        function(c){ return `${c.R ? 'Renn' : 'San'} laid the Queen’s chart beside an etching on the jamb. The stair and the star above a tower were both there. A line ran from the tower down to a circular mark with a square at its centre. Someone had gone over that last mark often enough to wear the stone smooth around it.`; },
        `Aisyah called from the far side of the landing. A second path continued along the slope. This one had fresh footprints and a board pointing to a wayside camp.`,
        function(c){ return c.R
          ? `San put a hand against the survey door. Cool air moved under it, carrying the sound of water. Renn set his instrument down beside her. Its needle trembled once and settled.`
          : `San put a hand against the survey door. Cool air moved under it, carrying the sound of water. Joel stood beside her, listening. The sound carried on, steady.`; },
        function(c){ return `“Copy the door,” she told ${c.R ? 'him' : 'Aisyah'}. “Then let’s see who’s at the camp.”`; }
      ],
      objective: 'Record the survey-door markings and unlock the nearby wayside camp.',
      choices: [
        ['🚪 Put a hand to the survey door', 'Cool air moves under it. (+3 Planar Essence in the hold.)', { goods: { db_essence: 3 } }],
        ['⭐ Compare the star above the tower', 'It matches the Queen’s chart. (+3 handmade paper in the hold.)', { goods: { handmade_paper: 3 } }],
        ['⛺ Read the board to the camp', 'Fresh footprints lead that way. (+3 Fair Tide Mood.)', { mood: 3 }]
      ],
      result: 'The survey door is recorded as a lead, and the way to the wayside camp is open.',
      chronicle: ['Below a survey door marked with a star above a tower, a board points the crew to a wayside camp.', '🚪'],
      charts: 'The Wayside Camp is on the map.' },

    { id: 51, title: 'The Lantern Below the Gate', place: 'db_wayside_camp', where: '⛺ The Wayside Camp · The lower slope',
      focus: 'Renn copies the survey door, and the crew reach a camp on a wet slope with a lantern hung where the path bends.',
      scene: [
        function(c){ return c.R
          ? `Renn finished copying the survey door and slid the paper into the chart case. By the time he caught up, Aisyah was on the other side of the landing, following the fresh prints down through the scrub.`
          : `Joel finished copying the survey door and slid the paper into the chart case. By the time he caught up, Aisyah was on the other side of the landing, following the fresh prints down through the scrub.`; },
        `Wayside Camp occupied the dry half of a slope. The wet half had taken two tents and was working on a third. A woman in a patched coat carried a lit lantern above the tents and hung it where the path bent.`,
        `“Is anyone still coming?” San asked.`,
        `“A family from the lower road. They said they’d walk after dark if they had to.” The woman looked past San at the people coming down the trail. “You’ve got room by the fire if you don’t mind sitting close.”`,
        `Straight above them, a second lantern burned over a stone gate. Nothing moved behind it.`
      ],
      objective: 'Reach Wayside Camp before nightfall.',
      choices: [
        ['🏮 Watch her hang the lantern', 'Where the path bends. (+3 lamp oil in the hold.)', { goods: { lamp_oil: 3 } }],
        ['⛺ Count the tents on the dry half', 'The wet half has taken two. (+3 felt blankets in the hold.)', { goods: { felt_blankets: 3 } }],
        ['🔥 Take a place by the fire', 'Sitting close. (+3 Fair Tide Mood.)', { mood: 3 }]
      ],
      result: 'The crew are at Wayside Camp, with a family still expected from the lower road and a second lantern burning over a gate above.',
      chronicle: ['At Wayside Camp a woman hangs a lantern where the path bends, and another burns over a gate above.', '🏮'] },

    { id: 52, title: 'The Dry Half', place: 'db_wayside_camp', where: '⛺ The Wayside Camp · The fire',
      focus: 'San’s route note is pinned under the lantern with a line added below it, and the campkeeper sleeps under the awning.',
      scene: [
        function(c){ return `The carrier from the ridge had reached camp ahead of them. He was sitting with his ankle on a folded blanket, arguing that it was perfectly good enough to stand on. ${c.E ? 'Eliz' : 'Aisyah'} put a cup into his hands before he could prove it.`; },
        `Aisyah noticed the paper tucked under the lantern bracket. It was San’s route note, soft along the folds. Someone had written below the fork she’d drawn: The little cart made it.`,
        `“The next people will know, then,” Aisyah said.`,
        `San counted the bedrolls nearest the fire. The campkeeper had left a whole dry platform bare for the family. She was sleeping under the awning herself.`,
        `Across the slope Joel tried to light a second fire. Soel walked off with the driest piece of kindling.`
      ],
      objective: 'Spend the evening at Wayside Camp.',
      choices: [
        ['📝 Read the line under the fork', 'The little cart made it. (+3 handmade paper in the hold.)', { goods: { handmade_paper: 3 } }],
        ['🛏️ Count the bedrolls', 'A dry platform, left bare for the family. (+3 felt blankets in the hold.)', { goods: { felt_blankets: 3 } }],
        ['🐾 Chase Soel and the kindling', 'He has the driest piece. (+3 Fair Tide Mood.)', { mood: 3 }]
      ],
      result: 'The route note has done its work, and a dry platform waits by the fire for a family still on the road.',
      chronicle: ['San’s route note hangs at Wayside Camp with a line added: the little cart made it.', '📝'] },

    { id: 53, title: 'The Last Guard', place: 'db_wayside_camp', where: '🛡️ Above the Wayside Camp · The ruined gate',
      focus: 'A guard stands at a gate whose west stair has fallen, and still admits people by it until the last bell.',
      scene: [
        function(c){ return `In the morning ${c.S ? 'Senedra' : 'Aisyah'} led them up to the gate. One shutter in the watchroom had fallen in. Along the wall, runoff poured through a stone mouth and out over the slope below. There was room inside for the whole camp.`; },
        `The guard came out carrying a shield with a dent at its lower edge. His boots had worn two shallow hollows into the threshold.`,
        `“We’re asking for shelter,” Joel said. “For the people below.”`,
        `“Admission by the west stair until the last bell,” the guard said. He pointed past them. The stair ended twelve feet down, at an old break in the cliff.`,
        `Joel looked at the missing stair and back at the man. “Who relieves you?”`,
        `The guard lowered his pointing hand. “The watch changes at dawn.”`,
        `Morning light lay across both their boots.`
      ],
      objective: 'Meet the Last Guard at the ruined gate.',
      choices: [
        ['🛡️ Look at the dent in his shield', 'At its lower edge. (+3 Ruin Relics in the hold.)', { goods: { db_relics: 3 } }],
        ['🪜 Look at where the stair ends', 'Twelve feet down, at a break in the cliff. (+3 rope in the hold.)', { goods: { rope: 3 } }],
        ['❓ Ask who relieves him', 'The watch changes at dawn. (+3 Fair Tide Mood.)', { mood: 3 }]
      ],
      result: 'The Last Guard is holding a gate whose stair has fallen, and says his watch changes at dawn, which it already has.',
      chronicle: ['At a ruined gate the Last Guard still admits people by a stair that has fallen, and says his watch changes at dawn.', '🛡️'] },

    { id: 54, title: 'Three at the Fire', place: 'db_wayside_camp', where: '⛺ The Wayside Camp · The fire and the lantern',
      focus: 'Soel hears the family before anyone, and the youngest holds one end of a rope.',
      scene: [
        `Soel heard them first. He was under Aisyah’s coat until he wasn’t, and then his tail was vanishing around the bend beneath the lantern.`,
        function(c){ return `The family came in single file. The youngest held one end of a rope. His mother held the other, and his older brother walked between them with someone else’s arm around his shoulders. ${c.E ? 'Eliz' : 'The campkeeper'} went out to meet them.`; },
        `“Was that your map?” the mother asked San later. “I thought the fork meant we’d gone wrong. Then I saw where you’d drawn the ridge.”`,
        `There was enough room on the dry platform for the three of them. By then the water was lapping at the legs beneath it.`
      ],
      objective: 'Help the family reach the campfire.',
      choices: [
        ['🐾 Follow Soel’s tail', 'He heard them first. (+3 Fair Tide Mood.)', { mood: 3 }],
        ['🪢 Take the rope from the youngest', 'One end held, one end given. (+3 rope in the hold.)', { goods: { rope: 3 } }],
        ['🗺️ Show the mother the ridge', 'Where the fork had been drawn. (+3 handmade paper in the hold.)', { goods: { handmade_paper: 3 } }]
      ],
      result: 'The family are at the fire on the dry platform, with the water already lapping at its legs.',
      chronicle: ['A family walks into Wayside Camp in single file on a rope, and the water is already lapping at the dry platform.', '🪢'] },

    { id: 55, title: 'Before the Bell', place: 'db_wayside_camp', where: '⛺ The Wayside Camp · The foot of the climb',
      focus: 'The camp rises and takes to the hill, and a mother stops to look at a small wooden chest.',
      scene: [
        `The campkeeper asked everyone who could walk to put their boots back on. Nobody argued. One of the tent poles had already lifted out of the ground.`,
        `At the foot of the climb, water was running over the first stones. The mother tried to bring a small wooden chest as well as her youngest. When she put it down to help him across, she stood looking at it for a moment.`,
        `Aisyah picked it up. “I’ll have it when you get there.”`,
        `Above them the gate bell rang once. The Guard began to pull the gate across.`,
        `“Up,” San said. “Everyone up.”`
      ],
      objective: 'Lead the camp uphill before the lower path floods.',
      choices: [
        ['🥾 Put your boots back on', 'Nobody argues. (+3 Fair Tide Mood.)', { mood: 3 }],
        ['📦 Pick up the wooden chest', 'Aisyah will have it when they get there. (+3 baskets in the hold.)', { goods: { baskets: 3 } }],
        ['🔔 Listen for the gate bell', 'Once, above them. (+3 lamp oil in the hold.)', { goods: { lamp_oil: 3 } }]
      ],
      result: 'The camp is climbing, with Aisyah carrying the chest, and the gate is closing above them.',
      chronicle: ['The camp climbs from the rising water with Aisyah carrying a small wooden chest, and the gate bell rings above them.', '🔔'],
      charts: 'The ruined gate above the camp, the Gatehouse, is on the map.' },

    { id: 56, title: 'Room Behind the Wall', place: 'db_gatehouse_stronghold', where: '🛡️ The Gatehouse · The approach to the gate',
      focus: 'Joel sees an empty courtyard through the closing gap, and the Guard says the lower entrance is shut after the bell.',
      scene: [
        `Joel reached the top first. He could see the empty courtyard through the gap. There was a pump, a covered passage beside the wall, and a row of hooks with nothing hanging from them.`,
        `“The west stair is gone,” he called. “Open this one.”`,
        `The Last Guard put his shoulder to the gate. “The lower entrance is closed after the bell.”`,
        `The youngest boy was near enough to hear him. He put his foot back onto the step below, as if he’d been told he’d walked into the wrong room.`,
        `San brought him up beside her. “You’re in the right place.”`,
        function(c){ return c.S && c.E
          ? `Senedra saw a recess outside the wall where she and Eliz could get the others clear of the gate. San waited for her signal before stepping onto the threshold.`
          : `The campkeeper saw a recess outside the wall where the others could be got clear of the gate. San waited for her signal before stepping onto the threshold.`; }
      ],
      objective: 'Get the camp residents clear of the gate approach.',
      choices: [
        ['🚪 Look through the gap', 'A pump, a covered passage and empty hooks. (+3 Ruin Relics in the hold.)', { goods: { db_relics: 3 } }],
        ['🧒 Bring the boy up beside you', 'You’re in the right place. (+3 Fair Tide Mood.)', { mood: 3 }],
        ['🪨 Mark the recess outside the wall', 'Clear of the gate. (+3 rope in the hold.)', { goods: { rope: 3 } }]
      ],
      result: 'The residents are in a recess clear of the gate, and San is about to step onto the threshold.',
      chronicle: ['The Last Guard says the lower entrance is closed after the bell, and the residents wait in a recess outside the wall.', '🚪'] },

    { id: 57, title: 'A Watch with No Relief', place: 'db_gatehouse_stronghold', where: '🛡️ The Gatehouse · The threshold',
      focus: 'Joel sees how a watch with no relief could go on, and draws his sword.',
      scene: [
        `Joel looked through the narrowing gap.`,
        `“Have you been here since the stair fell?”`,
        `The Guard kept his eyes on the approach. “I was told to hold it until the next watch.”`,
        `For a moment Joel could imagine how that might happen. One night nobody comes. The next night you’ve already done it once. After that, the people who count on you start to think you don’t get tired.`,
        function(c){ return `He glanced back. ${c.E ? 'Eliz' : 'The campkeeper'} had reached the recess. The older boy was trying to stand up so he could see what his mother was seeing.`; },
        `Joel drew his sword. “San. I’m ready.”`
      ],
      objective: 'Face the Last Guard at the threshold.',
      choices: [
        ['❓ Ask how long he has held it', 'Since the stair fell. (+3 Fair Tide Mood.)', { mood: 3 }],
        ['🛡️ Read the worn threshold', 'Two shallow hollows for his boots. (+3 Ruin Relics in the hold.)', { goods: { db_relics: 3 } }],
        ['⚔️ Draw the sword', 'San, I’m ready. (+3 boat fittings in the hold.)', { goods: { boat_fittings: 3 } }]
      ],
      result: 'Joel understands how the watch went on, and is ready to face the Guard at the threshold.',
      chronicle: ['Joel understands how a watch with no relief could go on for years, and draws his sword.', '⚔️'] },

    { id: 58, title: 'Against the Gate', place: 'db_gatehouse_stronghold', where: '🛡️ The Gatehouse · The steps',
      focus: 'The Guard strikes Joel back two steps while Aisyah slips through the closing gate and looks for its track.',
      scene: [
        `The Last Guard came out fast. The first strike caught Joel across the flat of his blade and drove him back two steps. San sent light across the paving. The Guard turned into it, shield up, and caught her next cast square on.`,
        `Behind him the gate began to slide. Aisyah laid the wooden chest in the recess and slipped through before the opening could close. From inside she could see where the gate ran into a track cut into the ground.`,
        function(c){ return `The Guard heard her boots and turned. Joel raised Shield Wall across the steps, closing off the drop behind them. ${c.S ? 'Senedra' : 'The campkeeper'} called from the recess. The residents were clear.`; },
        `The Guard’s next strike shook grit out of the wall above Joel’s head.`
      ],
      objective: 'Hold the approach while Aisyah secures the gate from inside.',
      choices: [
        ['🛡️ Raise the Wall across the steps', 'Closing off the drop behind them. (+3 Ember Glass in the hold.)', { goods: { db_embers: 3 } }],
        ['🚪 Slip through before it closes', 'Aisyah sees the track in the ground. (+3 boat fittings in the hold.)', { goods: { boat_fittings: 3 } }],
        ['✨ Send light across the paving', 'He turns into it, shield up. (+3 Crystal Shards in the hold.)', { goods: { db_crystal: 3 } }]
      ],
      result: 'The residents are clear, the gate is sliding, and Aisyah is inside looking for the counterweight.',
      chronicle: ['Joel raises Shield Wall across the steps while Aisyah slips through the closing gate to find its track.', '🛡️'] },

    { id: 59, title: 'The Gate Stays Open', place: 'db_gatehouse_stronghold', where: '🛡️ The Gatehouse · The gate',
      focus: 'Aisyah finds the counterweight, and the Guard, disarmed, asks Joel if he is the relief.',
      fight: { raid: 'db_boss_gatehouse_stronghold', label: '⚔️ Face the Last Guard', text: 'The gate is starting back. Take the Last Guard down, gently, while Aisyah holds the counterweight.' },
      scene: [
        `The gate started back. Aisyah had found the counterweight and put the whole movement behind one hard pull. The guard looked over his shoulder at the sound. When he looked back, San was inside the reach of his shield.`,
        `Her strike knocked him against the stonework. He came down on one knee. Joel caught his sword on the next swing, and it slid across the paving into the open courtyard.`,
        `For a few breaths the man tried to push himself up. Then he sat with his back to the wall. His eyes went to the boy waiting in the recess.`,
        `“Are you the relief?” he asked Joel.`,
        `Joel set the sword within his sight and out of the doorway. “There are enough of us to take a watch.”`,
        `The Guard closed his eyes. Aisyah waved the first people through.`
      ],
      objective: 'Defeat the Last Guard and bring the camp inside.',
      result: 'The Last Guard sits against the wall, the gate stays open, and Aisyah is waving the first of the camp through.',
      chronicle: ['The Last Guard is defeated, asks Joel if he is the relief, and Joel says there are enough of them to take a watch.', '🛡️'] },

    { id: 60, title: 'From the Inside', place: 'db_gatehouse_stronghold', where: '🛡️ The Gatehouse Stronghold · The courtyard and the wall',
      focus: 'Blankets dry in the courtyard, the route note is pinned at the entrance, and Joel takes his first watch with tea.',
      scene: [
        `By morning there were blankets drying in the courtyard and a cooking pot in the watchroom. The boy had set his mother’s chest on the highest shelf he could reach. When Aisyah passed, he made her come back and check it for him.`,
        `The campkeeper pinned San’s route note beside the entrance. Under it she left space for travellers to write what they’d found along the way. A woman with a torn pack was the first to add something.`,
        `Joel came up to the wall to take his watch. The carrier was already there, sitting with his ankle up and an extra cup beside him.`,
        `“Breakfast?” Joel asked.`,
        `“After your tea,” the carrier said. “I’ve just put it down.”`,
        `Joel sat.`
      ],
      objective: 'Settle the rescued camp at the Gatehouse Stronghold.',
      choices: [
        ['📦 Check the chest on the shelf', 'The boy made Aisyah come back for it. (+3 baskets in the hold.)', { goods: { baskets: 3 } }],
        ['📝 Add to the route note', 'Space for travellers to write what they’ve found. (+3 handmade paper in the hold.)', { goods: { handmade_paper: 3 } }],
        ['🍵 Take the cup on the wall', 'Joel sits. (+3 moonleaf tea in the hold.)', { goods: { moonleaf_tea: 3 } }]
      ],
      result: 'The camp is settled inside the Gatehouse, and Joel has his first watch on its wall. The Gatehouse is now a stronghold the crew can shelter at.',
      chronicle: ['The rescued camp settles inside the Gatehouse, and Joel takes his first watch on the wall with an extra cup beside him.', '🏰'],
      charts: 'The Gatehouse Stronghold is open as a shelter.' },

    { id: 61, title: 'The Smoke from Ashfall', place: 'db_gatehouse_stronghold', where: '🛡️ The Gatehouse Stronghold · The valley road',
      focus: 'Smoke rises along the valley floor, and the crew leave the last of the bread for those still inside.',
      scene: [
        `By the third morning, the people at the Gatehouse could see smoke rising along the valley floor. The campkeeper said that was Ashfall Market. On a clear day you could smell bread when the wind came up from it.`,
        `“I can smell it,” Joel said.`,
        `There was one heel of bread left beside the cooking pot. He cut it into thin slices and left them there before he went down to the road.`,
        `They walked under trees pale with dust. Long before they saw the market, they heard a hammer striking a metal plate, and heard the hammer stop between each customer.`
      ],
      objective: 'Follow the valley road to Ashfall Market.',
      choices: [
        ['🍞 Slice the last heel of bread', 'Left beside the pot. (+3 preserves in the hold.)', { goods: { preserves: 3 } }],
        ['👃 Follow the smell', 'Bread, when the wind comes up. (+3 Fair Tide Mood.)', { mood: 3 }],
        ['🔨 Listen to the hammer', 'It stops between each customer. (+3 Aethon Ore in the hold.)', { goods: { db_ore: 3 } }]
      ],
      result: 'The crew are on the valley road to Ashfall Market, walking towards the sound of a hammer on a plate.',
      chronicle: ['Smoke rises from Ashfall Market, and the crew leave the last of the bread at the Gatehouse before taking the valley road.', '🍞'],
      charts: 'Ashfall Market is on the map.' },

    { id: 62, title: 'The Price of a Coat', place: 'db_ashfall_market', where: '🪙 Ashfall Market · The entrance',
      focus: 'A trader offers a patched coat for a bag so small it would fit in one of its pockets.',
      scene: [
        `At the entrance to the market a trader held a winter coat over one arm. She had sewn a fresh patch over each elbow. She was offering it for a bag so small Aisyah could have put it inside one of the coat pockets.`,
        `“Does that buy enough for everyone?” Aisyah asked.`,
        `“It buys tonight.”`,
        `The man at the scale set the bag down. “Coat first.”`,
        `Aisyah paid with her own bread. She waited until the trader had put the coat back on to ask her name. Mara had kept a stall in Ashfall since she was old enough to stand behind one.`,
        `“Whose scale is it?” Aisyah asked.`,
        `Mara rubbed the sleeve where the patch was still stiff. “These days? His.”`
      ],
      objective: 'Enter Ashfall Market with Aisyah.',
      choices: [
        ['🧥 Look at the patched coat', 'A fresh patch over each elbow. (+3 woven cloth in the hold.)', { goods: { woven_cloth: 3 } }],
        ['🍞 Pay with Aisyah’s bread', 'It buys tonight. (+3 Fair Tide Mood.)', { mood: 3 }],
        ['⚖️ Ask whose scale it is', 'These days, his. (+3 Old Ledgers in the hold.)', { goods: { db_ledgers: 3 } }]
      ],
      result: 'The crew have met Mara, who has kept a stall here all her life, and learned the scale in Ashfall belongs to one man.',
      chronicle: ['At Ashfall Market a trader named Mara offers a patched coat for a bag of meal, and says the scale belongs to him these days.', '🧥'] },

    { id: 63, title: 'A Market with One Scale', place: 'db_ashfall_market', where: '🪙 Ashfall Market · The square',
      focus: 'Scales hang from empty stalls, and everyone waits at one counter under the Scavenger King’s people.',
      scene: [
        `There were plenty of scales in Ashfall. Most hung by their chains from empty stalls. People who had once weighed grain on both sides of the street now waited at one counter.`,
        `The Scavenger King’s people rolled a full grain cart into a locked arcade. A man asked whether he could buy from that cart. The woman at the counter pointed to the little bag already in front of him.`,
        `Aisyah watched him lift it by the neck. She could see the bottom of the bag through the cloth.`,
        `“What happens to the rest?” San asked.`,
        `“It waits,” Mara said. “People offer more tomorrow.”`,
        `Across the square someone put both hands on a shutter and tried to open his old stall. One of the guards shoved the shutter shut from the other side.`
      ],
      objective: 'Reach the market square and witness the levy.',
      choices: [
        ['⚖️ Count the scales on their chains', 'Most hang from empty stalls. (+3 Old Ledgers in the hold.)', { goods: { db_ledgers: 3 } }],
        ['🌾 Watch the grain cart roll into the arcade', 'Locked, and full. (+3 island grain in the hold.)', { goods: { island_grain: 3 } }],
        ['🚪 See the old stall’s shutter shoved shut', 'From the other side. (+3 Fair Tide Mood.)', { mood: 3 }]
      ],
      result: 'The crew have seen the levy: one counter, one little bag, and the rest waiting in a locked arcade.',
      chronicle: ['In Ashfall Market everyone waits at one counter while the Scavenger King’s people lock the grain in an arcade.', '⚖️'] },

    { id: 64, title: 'After the Shutters Close', place: 'db_ashfall_market', where: '🪙 Ashfall Market · The loading yard',
      focus: 'Mara shows them a yard behind the cloth stalls, and asks for help opening the market.',
      scene: [
        `Mara brought them to a loading yard behind the cloth stalls. There was a well, a sheltered bench and a painted door where the traders used to keep their spare weights. Years ago, she said, the yard had opened straight onto the square. People still knew how to get there through their own shops.`,
        `Aisyah showed her the Gatehouse on the chart.`,
        `“We can take anyone who wants to go uphill.”`,
        `Mara studied the road. “Will you help us open here?”`,
        `Aisyah let her finish. Mara put her finger back on the market. Her daughter was due down from the farms in two days. She wanted to be behind her stall when she came.`,
        `“All right,” Aisyah said. “Tell me where you want people when the shutters go up.”`
      ],
      objective: 'Join the traders in the loading yard before the square opens.',
      choices: [
        ['🚰 Look at the yard’s well', 'And a sheltered bench. (+3 Frostglass in the hold.)', { goods: { db_frost: 3 } }],
        ['🗺️ Show Mara the Gatehouse', 'We can take anyone who wants to go uphill. (+3 handmade paper in the hold.)', { goods: { handmade_paper: 3 } }],
        ['📍 Ask where she wants people', 'When the shutters go up. (+3 Fair Tide Mood.)', { mood: 3 }]
      ],
      result: 'The traders have a plan for opening the market, and Aisyah has said she will help.',
      chronicle: ['Mara shows the crew a loading yard behind the cloth stalls, and Aisyah agrees to help the traders open the market.', '🚪'] },

    { id: 65, title: 'What You Were Carrying', place: 'db_ashfall_market', where: '🪙 Ashfall Market · Outside the yard',
      focus: 'San and Aisyah share half a biscuit and what they have been carrying since the last answer from Fair Tide.',
      scene: [
        `San found Aisyah outside the yard, eating half a biscuit she’d been carrying since the ridge.`,
        `“I keep thinking about the last answer from Fair Tide,” San said. “I was going to tell them we’d found somewhere to anchor. I thought I’d have time.”`,
        `“I heard you hail them twice.”`,
        `“I figured you thought I should try again.”`,
        `Aisyah broke the biscuit and gave her the larger piece. “I was trying to think who’d tell the twins. Then I went down to count the drinking water because I could finish that.”`,
        `San leaned her shoulder against hers. They stayed there until Mara opened the yard door. Aisyah put the rest of the biscuit in San’s hand and went in with her.`
      ],
      objective: 'Speak with Aisyah before dawn.',
      choices: [
        ['🍪 Take the larger piece', 'Half a biscuit, carried since the ridge. (+3 preserves in the hold.)', { goods: { preserves: 3 } }],
        ['📒 Say what you were going to say', 'That they’d found somewhere to anchor. (+3 Fair Tide Mood.)', { mood: 3 }],
        ['🤝 Lean your shoulder against hers', 'Until the yard door opens. (+3 Fair Tide Mood.)', { mood: 3 }]
      ],
      result: 'San and Aisyah have said what they were carrying, and gone into the yard together.',
      chronicle: ['Outside the loading yard, San and Aisyah share half a biscuit and say what neither could say to Fair Tide.', '🍪'] },

    { id: 66, title: 'The Stalls Open', place: 'db_ashfall_market', where: '🪙 Ashfall Market · The square at first light',
      focus: 'The traders open their stalls, and the Scavenger King tips Mara’s scale off its table.',
      scene: [
        `At first light Mara carried an old set of brass weights into the square. The man whose shutter had been forced closed brought out his own scale. A third trader set down two baskets of onions and asked who was first.`,
        `The Scavenger King came through the arcade in a coat lined with pieces of other people’s armour. He looked at Mara’s scale and tipped it off the table with a gloved hand.`,
        `Mara picked it up. One of the bowls had folded at the rim. She set it flat anyway.`,
        `San saw Aisyah move into the space between them. At either end of the square, the King’s people started closing the grilles.`
      ],
      objective: 'Stand with the traders as the market opens.',
      choices: [
        ['⚖️ Set out the brass weights', 'An old set, from the yard. (+3 Old Ledgers in the hold.)', { goods: { db_ledgers: 3 } }],
        ['🧅 Set down the onions', 'And ask who is first. (+3 preserves in the hold.)', { goods: { preserves: 3 } }],
        ['🛡️ Watch Aisyah step between them', 'At either end the grilles are closing. (+3 Fair Tide Mood.)', { mood: 3 }]
      ],
      result: 'The market has opened, the Scavenger King has tipped Mara’s scale, and Aisyah is between them.',
      chronicle: ['The traders open their stalls at first light, and the Scavenger King tips Mara’s scale off its table.', '⚖️'] },

    { id: 67, title: 'The Scavenger King', place: 'db_ashfall_market', where: '🪙 Ashfall Market · The square',
      focus: 'The King’s cudgel breaks the table, Aisyah cuts a strap on his borrowed armour, and San strikes the paving at his feet.',
      fight: { raid: 'db_boss_ashfall_market', label: '⚔️ Face the Scavenger King', text: 'The Scavenger King swings his cudgel. Protect the traders and take him down.' },
      scene: [
        `The King swung his iron cudgel at the table. Aisyah shoved Mara out of its reach. The table broke, and the brass weights scattered across the stones.`,
        function(c){ return `Joel caught the next swing with Shield Wall. Beyond it, ${c.S ? 'Senedra' : 'two of the traders'} opened the way into the yard while ${c.E ? 'Eliz' : 'another'} got a fallen trader back on his feet. The King saw the square emptying and went for the passage.`; },
        `Aisyah slipped under his arm and cut the strap holding one side of his borrowed shoulder armour. It shifted when he lifted the cudgel, dragging his swing wide. San struck the paving at his feet. He came down hard, tried to rise, and found Joel and Aisyah already between him and the yard.`,
        function(c){ return `Mara came out when ${c.S ? 'Senedra' : 'the traders'} called. She found three of her weights before she looked at the man on the ground.`; }
      ],
      objective: 'Defeat the Scavenger King and protect the traders.',
      result: 'The Scavenger King is down, the square is clear, and Mara has found three of her weights.',
      chronicle: ['Aisyah cuts a strap on the Scavenger King’s borrowed armour, San strikes the paving, and the King comes down.', '⚔️'] },

    { id: 68, title: 'The First Full Measure', place: 'db_ashfall_market', where: '🪙 Ashfall Market Stronghold · The arcade',
      focus: 'The grain is lifted from the arcade, Mara weighs the first full bag, and the injured trader gets a cot.',
      scene: [
        `Inside the arcade, the grain smelled warm. Some sacks had been there long enough for their bottom corners to darken. The traders made room on the floor and started lifting the good ones out.`,
        `Aisyah waited while Mara weighed the first bag herself. The scale bowl sat unevenly after the fall. Mara steadied it, waited for the beam, then shook another handful into the bag.`,
        `The woman who bought it offered a little more. Mara closed her fingers around the woman’s hand and pushed the extra coin back.`,
        `By evening buyers had a place to sit, and the injured trader had a cot behind his stall. He kept propping himself up to tell people which shops would be open in the morning.`
      ],
      objective: 'Reopen Ashfall Market and unlock the Market Stronghold.',
      choices: [
        ['🌾 Lift the good sacks out', 'The bottom corners have darkened. (+3 island grain in the hold.)', { goods: { island_grain: 3 } }],
        ['⚖️ Watch Mara weigh the first bag', 'Then shake another handful in. (+3 Old Ledgers in the hold.)', { goods: { db_ledgers: 3 } }],
        ['🪙 See the extra coin pushed back', 'A full measure, and no more. (+3 Fair Tide Mood.)', { mood: 3 }]
      ],
      result: 'Ashfall Market is open, with full measures and a place to sit. The Market Stronghold is open for resupply and trade.',
      chronicle: ['The grain comes out of the arcade, Mara weighs the first full measure, and Ashfall Market opens again.', '🌾'],
      charts: 'Ashfall Market Stronghold is open for resupply.' },

    { id: 69, title: 'Anyone Heading Downriver', place: 'db_ashfall_market', where: '🪙 Ashfall Market · The loading yard door',
      focus: 'Mara’s daughter arrives, and a board on the yard door asks: anyone heading downriver?',
      scene: [
        `Mara’s daughter arrived a day early with soil on her boots. She walked past the crew to the stall, set down her bundle and put both arms around her mother. Aisyah turned back toward the others and found San watching her. They took their breakfast out into the square.`,
        `On the door to the loading yard someone had started a board for travellers. One note offered coin to anyone who could clear the animals out of the old lime shed. Another asked for company on the Gatehouse road. Aisyah left a small list of goods the Gatehouse could use, and Mara promised to send them when the next cart went up.`,
        `At the bottom of the board was a rough waterline and three words: Anyone heading downriver?`
      ],
      objective: 'Visit the reopened market and meet the downriver traveller.',
      choices: [
        ['🤱 Watch the daughter reach the stall', 'Soil on her boots, a day early. (+3 Fair Tide Mood.)', { mood: 3 }],
        ['📋 Read the traveller’s board', 'The old lime shed, and the Gatehouse road. (+3 handmade paper in the hold.)', { goods: { handmade_paper: 3 } }],
        ['📦 Leave a list for the Gatehouse', 'Mara promises to send it up. (+3 preserves in the hold.)', { goods: { preserves: 3 } }]
      ],
      result: 'The market is busy and a board on the yard door has started: someone is asking for anyone heading downriver.',
      chronicle: ['Mara’s daughter arrives a day early, and a board on the yard door asks: anyone heading downriver?', '📋'] },

    { id: 70, title: 'The Shift Bell Downriver', place: 'db_ashfall_market', where: '🪙 Ashfall Market · The market fire',
      focus: 'A traveller from the docks says the new crews come in, and she has never seen an old crew walk out.',
      scene: [
        `The traveller had come upriver with a barge crew. She’d left the docks to get meal for her brother. His shift should have ended while she was gone. She’d heard the bell twice on the walk back and still found him on the same platform when she called across.`,
        `“The new crews come in,” she said. “I haven’t seen an old crew walk out.”`,
        `She showed Joel the river road. From the last rise he could see cranes moving above the roofs of Rustbound Docks. A bell carried across the water. Below it, the same line of workers bent to the next load.`,
        `Aisyah gave the traveller a place by the market fire and took the meal sack when she offered it. Joel waited for the bell to finish. Then he and San started down toward the water.`
      ],
      objective: 'Reach the approach to Rustbound Docks.',
      choices: [
        ['🔔 Count the shift bells', 'The traveller heard it twice on the walk back. (+3 Fair Tide Mood.)', { mood: 3 }],
        ['🗺️ Take the river road', 'From the last rise, the cranes. (+3 handmade paper in the hold.)', { goods: { handmade_paper: 3 } }],
        ['🔥 Give the traveller a place by the fire', 'And take her meal sack. (+3 island grain in the hold.)', { goods: { island_grain: 3 } }]
      ],
      result: 'The crew are on the river road, in sight of the cranes of Rustbound Docks and a bell that never seems to end a shift.',
      chronicle: ['A traveller says no old crew has ever walked out of Rustbound Docks, and Joel and San take the river road towards the cranes.', '🔔'],
      charts: 'Rustbound Docks is on the map.' },

    { id: 71, title: 'The Shift That Kept Going', place: 'db_rustbound_docks', where: '⚓ Rustbound Docks · The rail above the platform',
      focus: 'The traveller finds her brother in a faded blue shirt, still bent to the next load, while a fresh crew files down the ramp.',
      scene: [
        `Aisyah came down from the rise with the meal sack. The traveller hurried ahead of her. At the water she took the sack and called across to a man in a faded blue shirt.`,
        `He lifted one hand. Just then the bell rang. A fresh crew filed down the ramp, and the men already on the platform bent to the next load.`,
        `“That’s him,” she told Joel. “He still thinks I’m going back to the market.”`,
        `There was a rail between them and the platform, its paint worn off where hands had held it. Joel waited for the crane to stop swinging before he called to the man. By the time his voice carried, the man was back under the beam.`
      ],
      objective: 'Find the traveller’s brother at Rustbound Docks.',
      choices: [
        ['🙋 Watch him lift one hand', 'Then the bell rings. (+3 Fair Tide Mood.)', { mood: 3 }],
        ['🏗️ Wait for the crane to stop swinging', 'By the time Joel calls, he is back under the beam. (+3 boat fittings in the hold.)', { goods: { boat_fittings: 3 } }],
        ['🔔 Count the crew on the ramp', 'A fresh one, filing down. (+3 Rust Haulers’ ore in the hold.)', { goods: { db_ore: 3 } }]
      ],
      result: 'The crew have found the traveller’s brother, who is still at his post at the rail and cannot hear them.',
      chronicle: ['At Rustbound Docks the traveller finds her brother in a faded blue shirt, still bent to the next load.', '🏗️'] },

    { id: 72, title: 'A Meal at the Rail', place: 'db_rustbound_docks', where: '⚓ Rustbound Docks · The rail',
      focus: 'Joel passes the meal across the rail while the crane returns empty, and the brother eats two mouthfuls before the hook comes back.',
      scene: [
        `Joel took the sack as far as the rail. The brother came over while the crane was returning empty. He ate two mouthfuls and folded the cloth.`,
        `“Tell her I got it.”`,
        `“She’s right there,” Joel said.`,
        `The man looked up. His sister lifted a hand from the far side of the rail. He smiled at her and took one more bite. Then the hook came rattling back over the platform.`,
        function(c){ return `${c.E ? 'Eliz' : 'Aisyah'} noticed that his hand shook when he tried to wrap the food. ${c.E ? 'She' : 'She'} held the cloth still for him. He tucked the bundle inside his shirt, where it would stay warm a little longer.`; }
      ],
      objective: 'Bring the meal to the rail.',
      choices: [
        ['🍞 Pass the sack across the rail', 'As the crane returns empty. (+3 island grain in the hold.)', { goods: { island_grain: 3 } }],
        ['👋 Wave to the sister', 'He smiles at her and takes one more bite. (+3 Fair Tide Mood.)', { mood: 3 }],
        ['🧣 Hold the cloth still', 'His hand shakes. (+3 woven cloth in the hold.)', { goods: { woven_cloth: 3 } }]
      ],
      result: 'The brother has eaten what he could, and put the rest inside his shirt where it will stay warm.',
      chronicle: ['Joel passes a meal over the rail to the traveller’s brother, who eats two mouthfuls before the hook comes back.', '🍞'] },

    { id: 73, title: 'The Foreman’s Ledger', place: 'db_rustbound_docks', where: '⚓ Rustbound Docks · The Foreman’s desk',
      focus: 'Every worker has a time beside their name, and the space for the closing signature is blank.',
      scene: [
        `The Foreman worked at a low desk under the lifting platform. Every time a load went overhead, dust fell beside his inkpot. He brushed it away with the edge of his hand.`,
        `San could see the names in the ledger. Each worker had a time beside their name. Across the fold, the space for the closing signature was blank.`,
        `“What time did the first crew start?” Joel asked.`,
        `“Yesterday,” the Foreman said. He turned the ledger around to show him.`,
        `Joel ran his eye down the page. There was another sheet under it, drawn up the same way, with the same blank space. The Foreman straightened the two pages and set the inkpot back on the corner.`
      ],
      objective: 'Speak to the Foreman and read the shift ledger.',
      choices: [
        ['📒 Read the names and times', 'Each with a start, and none with an end. (+3 Old Ledgers in the hold.)', { goods: { db_ledgers: 3 } }],
        ['🖋️ Look at the blank closing line', 'Across the fold. (+3 handmade paper in the hold.)', { goods: { handmade_paper: 3 } }],
        ['❓ Ask when the first crew started', 'Yesterday. (+3 Fair Tide Mood.)', { mood: 3 }]
      ],
      result: 'The crew have read the ledger: every shift has a start and a name, and not one has a signature to close it.',
      chronicle: ['The Foreman’s ledger lists every worker’s start time, and the space for the closing signature is blank on every page.', '📒'] },

    { id: 74, title: 'Who Takes the Next Shift', place: 'db_rustbound_docks', where: '⚓ Rustbound Docks · The rail and the platform',
      focus: 'The Foreman asks Joel to stand in for one turn, and Joel, with his scarf half off, asks what about the man behind.',
      scene: [
        `The Foreman looked at Joel’s hands. “You could stand in for him. One turn. He might eat the rest of his meal.”`,
        `Joel had his scarf half off before he caught himself. He’d been about to ask where to stand.`,
        `From the rail the brother said, “What about the man behind me?”`,
        `That man had found a place against a post to rest his head. When the hook creaked, he stood up before he was fully awake.`,
        `Joel put his scarf back on. He walked along the rail and asked the waiting crew when they’d last been home. One of them started to answer. Another quietly corrected the day.`
      ],
      objective: 'Hear from the workers waiting to come off shift.',
      choices: [
        ['🧣 Put the scarf back on', 'He caught himself. (+3 Fair Tide Mood.)', { mood: 3 }],
        ['🙋 Ask the waiting crew when they were last home', 'One starts to answer, another corrects the day. (+3 Old Ledgers in the hold.)', { goods: { db_ledgers: 3 } }],
        ['🪨 Look at the man asleep on his feet', 'He stands before he is awake. (+3 felt blankets in the hold.)', { goods: { felt_blankets: 3 } }]
      ],
      result: 'Joel has heard from the workers waiting to come off shift, and knows now there is no one just behind the first man, only a line.',
      chronicle: ['Joel is asked to stand in for one turn and catches himself with his scarf half off, then asks the waiting crew when they last went home.', '🧣'] },

    { id: 75, title: 'Put My Name There', place: 'db_rustbound_docks', where: '⚓ Rustbound Docks · The Foreman’s desk and the platform',
      focus: 'Joel asks what happens if the book is closed, and puts his own name against the last load.',
      scene: [
        `“What happens if you close the book?” Joel asked.`,
        `“The next watch opens it. Someone has to sign this load off first.”`,
        `The hook hung above the platform. The workers had already brought the load down. It was sitting squarely on the boards while everyone waited for another order.`,
        `“Put my name there,” Joel said.`,
        `The Foreman turned the book. Joel signed across from the whole crew, then waited while the Foreman checked the platform. The man took the bell rope and pulled once.`,
        `For a moment the brother stayed where he was. Then he stepped across the rail, still holding the meal against his chest. His sister met him at the foot of the ramp with the coat he’d left with her.`
      ],
      objective: 'End the shift at the ledger and see the workers off the platform.',
      result: 'The shift is closed with Joel’s name, the bell has rung once, and the workers are stepping across the rail.',
      chronicle: ['Joel signs the last load into the Foreman’s ledger, the bell rings once, and the brother steps across the rail to his sister.', '✍️'],
      noChoices: true },

    { id: 76, title: 'The Docks at Rest', place: 'db_rustbound_docks', where: '⚓ Rustbound Docks · The first berth',
      focus: 'The cranes are still and the water taps the ramp, and the docks hang a shift sheet with a closing time written in.',
      scene: [
        `The first sound after the cranes stopped was water tapping the underside of the ramp. A worker sat down on the planks to listen. He said he hadn’t noticed it in years.`,
        `By the afternoon some of the crew had come back for their things. They decided which berth could open first and hung a new shift sheet at the entrance. It had a closing time written in before the first name went down.`,
        `Aisyah found someone to patch torn sailcloth and a storekeeper willing to open the riverside room for supplies. On the door, workers put up requests for things they could use a hand with. The Foreman ate on the bench outside while the ink dried.`
      ],
      objective: 'Reopen the first berth and unlock Rustbound Docks Stronghold.',
      choices: [
        ['🌊 Listen to the water on the ramp', 'He hadn’t noticed it in years. (+3 Fair Tide Mood.)', { mood: 3 }],
        ['📋 Hang the new shift sheet', 'A closing time, before the first name. (+3 handmade paper in the hold.)', { goods: { handmade_paper: 3 } }],
        ['⛵ Patch the torn sailcloth', 'A berth can open first. (+3 sailcloth in the hold.)', { goods: { sailcloth: 3 } }]
      ],
      result: 'The first berth is open and the docks are keeping hours. Rustbound Docks Stronghold is open for repair, supply and requests.',
      chronicle: ['The cranes stop, the docks hang a shift sheet with a closing time, and the first berth reopens.', '⚓'],
      charts: 'Rustbound Docks Stronghold is open: repair, supply, and requests.' },

    { id: 77, title: 'Water Beyond the Inlet', place: 'db_rustbound_docks', where: '⚓ Rustbound Docks · A skiff to the inlet',
      focus: 'A pilot hears how the return bearing was lost, and takes the crew out past the headlands to the mouth of the original inlet.',
      scene: [
        function(c){ return `A pilot at the reopened berth listened while ${c.R ? 'Renn' : 'Aisyah'} described how they’d lost the return bearing. Then she tapped the inlet on ${c.R ? 'his' : 'the'} chart.`; },
        `“You’ve been taking that reading from inside the headland?”`,
        `She lent them a skiff and took them downstream herself. They followed the river out to the wooded headlands where the Lodestar had first taken soundings. Beyond the mouth she let the boat drift until the cliffs no longer overlapped.`,
        function(c){ return `${c.R ? 'Renn' : 'Aisyah'}’s bearing settled. ${c.R ? 'He' : 'She'} waited for the boat to swing, then took it again.`; },
        `Joel looked toward the sheltered anchorage. They’d been close enough to row there all along, if only they’d known where to look.`
      ],
      objective: 'Follow the pilot to the mouth of the original inlet and take a return bearing.',
      choices: [
        ['🛶 Take the pilot’s skiff', 'Downstream to the wooded headlands. (+3 rope in the hold.)', { goods: { rope: 3 } }],
        ['📐 Take the bearing again', 'The boat swings, and it settles. (+3 handmade paper in the hold.)', { goods: { handmade_paper: 3 } }],
        ['⚓ Look at the sheltered anchorage', 'Close enough to row to. (+3 Fair Tide Mood.)', { mood: 3 }]
      ],
      result: 'The crew are at the mouth of the original inlet with a steady bearing, taken from the right side of the headlands.',
      chronicle: ['A river pilot takes the crew out past the headlands, and the return bearing settles for the first time since the crossing.', '🧭'] },

    { id: 78, title: 'The Bearing Home', place: 'db_silver_inlet', where: '🧭 The Silver Inlet · Aboard the Lodestar',
      focus: 'The bearing holds, a second horizon comes up with the light over Veyren on it, and San chooses to stay a while.',
      scene: [
        function(c){ return `Aboard the Lodestar, ${c.R ? 'Renn' : 'Aisyah'} passed the reading to the ship’s link with the Horizon Engine. The bearing held as the ship moved beyond the headlands. From the bow, San saw a second horizon come into view. She recognized the shape of the light over Veyren.`; },
        `Joel stood beside her for a while. “We could go.”`,
        `San had thought about hearing those words every day since they’d anchored. She let herself look at the other horizon a little longer.`,
        `“I want them to know we can,” she said. “And that we’ve decided to stay a while.”`,
        function(c){ return `Joel went to tell ${c.R ? 'Renn' : 'Aisyah'} to write down exactly where they were. Then he came back to stand with her as the ship turned toward Aethon.`; }
      ],
      objective: 'Record the route to Veyren and unlock Voyage.',
      choices: [
        ['🌅 Look at the second horizon', 'The light over Veyren. (+3 Fair Tide Mood.)', { mood: 3 }],
        ['📝 Write down exactly where they are', 'Latitude, headland and hour. (+3 handmade paper in the hold.)', { goods: { handmade_paper: 3 } }],
        ['🤝 Stay beside her', 'As the ship turns toward Aethon. (+3 Fair Tide Mood.)', { mood: 3 }]
      ],
      result: 'The route to Veyren is recorded. Voyage is open: the Lodestar can sail between Aethon and the crew’s other campaigns, and San and Joel have chosen to stay a while.',
      chronicle: ['A second horizon shows the light over Veyren. San and Joel record the way home, and decide to stay in Aethon a while.', '🌅'],
      charts: 'Voyage is open: the Lodestar can now sail between Aethon and Veyren.' },

    { id: 79, title: 'What We’d Tell Them', place: 'db_silver_inlet', where: '🧭 The Silver Inlet · The captain’s cabin',
      focus: 'Both phones are dead on the cabin table, and San writes a letter that begins We’re safe.',
      scene: [
        `San laid both phones on the cabin table before she went looking for paper. Neither screen came on.`,
        `She tried the letter three times. On the third sheet she began with We’re safe. That much could go down without any crossing out.`,
        `“What do we tell the twins when they ask when?” Joel said.`,
        `“Tell them we’re thinking about them. We’ll write again as soon as we can.”`,
        `At the bottom Joel added a question about the small thing one of the twins always insisted on bringing to breakfast. Whoever read the letter at home would know the answer. San folded the sheet while he warmed a little wax over the lamp. She put it in her coat when it was ready.`
      ],
      objective: 'Write the letter to Fair Tide.',
      choices: [
        ['📱 Lay the phones on the table', 'Neither screen comes on. (+3 Fair Tide Mood.)', { mood: 3 }],
        ['✍️ Begin with We’re safe', 'It goes down without crossing out. (+3 handmade paper in the hold.)', { goods: { handmade_paper: 3 } }],
        ['🕯️ Warm the wax over the lamp', 'Joel’s question goes in at the bottom. (+3 lamp oil in the hold.)', { goods: { lamp_oil: 3 } }]
      ],
      result: 'The letter to Fair Tide is written and sealed, with one question at the bottom that only someone at home will know how to answer.',
      chronicle: ['San writes to Fair Tide, beginning We’re safe, and Joel adds a question only someone at breakfast could answer.', '✉️'],
      charts: 'The Widow’s Watch is on the map, on the outer headland.' },

    { id: 80, title: 'A Light Out of Place', place: 'db_the_widow_s_watch', where: '🏮 Widow’s Watch · The outer headland',
      focus: 'A light at dusk beyond the bare rock the pilot drew, old mooring rings, slick steps and a board that says Widow’s Watch.',
      scene: [
        `The pilot had told them where the outer headland ended. At dusk there was a light beyond it, high enough that its reflection broke across several lines of waves.`,
        function(c){ return `“I thought you said there was bare rock out there,” Joel called to ${c.R ? 'Renn' : 'Aisyah'}.`; },
        `“That’s what she drew.”`,
        `They followed the light far enough to find old mooring rings below a flight of steps. The steps were slick, but there were fresh marks in the moss where someone had been putting a foot of late.`,
        `At the top San found a small board turned toward the water. She wiped it with her sleeve until she could read Widow’s Watch.`,
        `Above them a chair scraped across a floor.`
      ],
      objective: 'Land at the outer headland and climb to Widow’s Watch.',
      choices: [
        ['🏮 Follow the light', 'High enough to break across the waves. (+3 lamp oil in the hold.)', { goods: { lamp_oil: 3 } }],
        ['🪜 Climb the slick steps', 'Fresh marks in the moss. (+3 rope in the hold.)', { goods: { rope: 3 } }],
        ['🪧 Wipe the board with a sleeve', 'Widow’s Watch. (+3 Fair Tide Mood.)', { mood: 3 }]
      ],
      result: 'The crew are on the outer headland below a lit window, with a chair scraping across a floor above them.',
      chronicle: ['A light beyond the outer headland leads the crew up slick steps to a board that reads Widow’s Watch.', '🏮'] },

    { id: 81, title: 'The Man at the Window', place: 'db_the_widow_s_watch', where: '🏮 Widow’s Watch · The watchroom',
      focus: 'The man at the top has hung his scarf away from the damp, and Joel knows the knot.',
      scene: [
        `The man at the top had hung his scarf away from the damp. Joel recognized the knot before the man turned.`,
        `From the window the water looked grey all the way out. The other Joel had brought the chair so close to the glass that his boots knocked the sill whenever he stood.`,
        `“Was there anyone on the stairs?” he asked.`,
        `“Just us.”`,
        `“Sometimes someone comes with a letter. You can hear them stop at the first landing while they decide which way.”`,
        `The Echo stood anyway. For a moment Joel thought he would go and look for himself. He sat back down, pulling the chair an inch closer to the window.`
      ],
      objective: 'Meet Joel’s Echo in the watchroom.',
      choices: [
        ['🧣 Look at the knot in the scarf', 'Joel knows it. (+3 Fair Tide Mood.)', { mood: 3 }],
        ['🪑 Watch the chair move an inch', 'Closer to the window. (+3 Ruin Relics in the hold.)', { goods: { db_relics: 3 } }],
        ['✉️ Ask about the letters', 'You can hear them stop at the first landing. (+3 handmade paper in the hold.)', { goods: { handmade_paper: 3 } }]
      ],
      result: 'The crew have met the figure at the window: a Joel who stayed, waiting for letters that stop at the first landing.',
      chronicle: ['In the watchroom at Widow’s Watch, an Echo of Joel sits at the window, waiting for someone who comes with a letter.', '🪑'] },

    { id: 82, title: 'Breakfast?', place: 'db_the_widow_s_watch', where: '🏮 Widow’s Watch · The watchroom',
      focus: 'Joel offers the Echo breakfast, and stays by the second chair until the lamp has turned.',
      scene: [
        `Joel looked around the room. There was a cup by the window and another on the table, turned upside down.`,
        `“Breakfast?”`,
        `The Echo looked at him. “You came all the way up here to ask me that?”`,
        `“I came up to see who was keeping the light. Have you eaten?”`,
        `The Echo lowered his eyes to the overturned cup. “What have you got?”`,
        `“Bread. There might be a little jam left, if Soel didn’t get into the basket.”`,
        `The man’s mouth had just begun to turn up at one side. In the next breath, the light came through his fingers. His outline thinned into the air, and the chair stood empty. Joel pulled the second chair up beside it and stayed there until the lamp turned again.`
      ],
      objective: 'Speak with the Echo and stay until it dissipates.',
      result: 'The Echo has gone out on the turn of the lamp, with breakfast offered, and Joel is sitting beside the empty chair.',
      chronicle: ['Joel offers the Echo breakfast, and sits by the empty second chair until the lamp has turned again.', '🍞'],
      noChoices: true },

    { id: 83, title: 'The Shelf Beneath the Slot', place: 'db_the_widow_s_watch', where: '🏮 Widow’s Watch · The lower landing',
      focus: 'A narrow slot in the wall at hand height, a stone shelf beneath it, and a crumb of sealing wax.',
      scene: [
        `San came down to the lower landing while Joel was still upstairs. In the wall beside the entrance there was a narrow slot, set at about the height of her hand. A shallow stone shelf ran underneath it.`,
        `She leaned close enough to see scratches across the lip where paper had gone in. On the shelf was an old crumb of sealing wax. It was soft enough to lift on a fingertip.`,
        `Joel came down and saw the letter in her hand.`,
        `“You think it takes one?”`,
        `“I think somebody used to leave one here.”`,
        `They read the address once more before going back to the wall.`
      ],
      objective: 'Examine the letter slot beneath the lighthouse stairs.',
      choices: [
        ['🔍 Look at the scratches on the lip', 'Where paper has gone in. (+3 Ruin Relics in the hold.)', { goods: { db_relics: 3 } }],
        ['🕯️ Lift the crumb of wax', 'Soft enough for a fingertip. (+3 lamp oil in the hold.)', { goods: { lamp_oil: 3 } }],
        ['📜 Read the address again', 'Fair Tide. (+3 Fair Tide Mood.)', { mood: 3 }]
      ],
      result: 'The crew have found a letter slot with a shelf, still soft with wax, that somebody used to leave letters in.',
      chronicle: ['Beneath the stairs at Widow’s Watch, San finds a slot in the wall and a crumb of sealing wax that is still soft.', '📮'] },

    { id: 84, title: 'Where the Letter Went', place: 'db_the_widow_s_watch', where: '🏮 Widow’s Watch · The lower landing',
      focus: 'San feeds the letter through the slot, and neither of them hears it land.',
      scene: [
        `San fed the letter through by one corner. Joel crouched so he could see whether it fell onto the shelf.`,
        `The paper slid under her thumb. Then the remaining fold was gone. Neither of them heard it hit stone.`,
        `They stayed on the landing until the light on the floor moved from one side of the stairs to the other. Joel slid his fingers along the front of the shelf one more time. It was smooth and empty.`,
        function(c){ return `Outside, ${c.S ? 'Senedra' : 'Aisyah'} called them to look at the coast while there was still light. San rested a hand on the wall before she went.`; }
      ],
      objective: 'Post the Fair Tide letter at Widow’s Watch.',
      result: 'The first letter is posted. There is nothing to do now but wait for a reply, if one is coming.',
      chronicle: ['San posts the first letter to Fair Tide through the slot at Widow’s Watch, and nobody hears it land.', '✉️'],
      noChoices: true },

    { id: 85, title: 'The Other Side of the Headland', place: 'db_the_widow_s_watch', where: '🏮 Widow’s Watch · The sheltered landing',
      focus: 'A cut in the headland with flat stones laid above the waterline, and a footpath behind it.',
      scene: [
        `From the deck they found a cut in the headland wide enough for a boat and sheltered from the swell. Inside it there were flat stones laid just above the waterline. Someone had set them so a person could step ashore without climbing over the bow.`,
        function(c){ return `${c.S ? 'Senedra' : 'Aisyah'} found a footpath at the back of the landing. It kept the cliff between them and the wind. In the mud were older prints, and above them a stone worn smooth where people put their hands on the turn.`; },
        function(c){ return `The path led halfway toward the road they’d taken to Rustbound Docks. ${c.R ? 'Renn' : 'Joel'} drew in the junction as ${c.S ? 'Senedra' : 'Aisyah'} went ahead to see what lay beyond it.`; }
      ],
      objective: 'Find the sheltered landing and follow the headland footpath.',
      choices: [
        ['⚓ Look at the flat stones', 'Set so a person can step ashore. (+3 Ruin Relics in the hold.)', { goods: { db_relics: 3 } }],
        ['🤚 Find the stone worn smooth', 'Where people put their hands on the turn. (+3 Fair Tide Mood.)', { mood: 3 }],
        ['🗺️ Draw in the junction', 'Halfway to the Docks road. (+3 handmade paper in the hold.)', { goods: { handmade_paper: 3 } }]
      ],
      result: 'The crew have a sheltered landing and a footpath that reaches halfway to the road they took to Rustbound Docks.',
      chronicle: ['A sheltered landing and a footpath behind Widow’s Watch join the headland to the road to Rustbound Docks.', '🥾'] },

    { id: 86, title: 'A Bench Out of the Wind', place: 'db_the_widow_s_watch', where: '🏮 Widow’s Watch · The bench in the landward wall',
      focus: 'San and Aisyah sit out of the wind and try lines of a second letter on each other.',
      scene: [
        `Aisyah found San at a bench let into the landward wall. From there they could hear the sea and sit without having to lean into the wind.`,
        `“Who do you think opened it?” San asked.`,
        `“Whoever was nearest when it came in. Then they’ll spend half an hour deciding how to tell everyone else.”`,
        `San laughed. She’d been thinking of a single pair of hands all morning. Now she could see somebody getting up too fast and leaving a chair in the middle of the room.`,
        `“I should’ve said they needn’t come looking,” she said.`,
        `Aisyah sat beside her. “I’ve been writing a second letter in my head since breakfast.”`,
        `They tried out a few lines on the walk back. Most of them started with somebody’s name.`
      ],
      objective: 'Rest with Aisyah at the sheltered bench.',
      choices: [
        ['🪑 Sit out of the wind', 'You can hear the sea. (+3 Fair Tide Mood.)', { mood: 3 }],
        ['😂 Picture the chair left in the middle of the room', 'Somebody getting up too fast. (+3 preserves in the hold.)', { goods: { preserves: 3 } }],
        ['✍️ Try a few lines of the second letter', 'Most start with a name. (+3 handmade paper in the hold.)', { goods: { handmade_paper: 3 } }]
      ],
      result: 'San and Aisyah have rested out of the wind, and have the first lines of a second letter, most of them starting with somebody’s name.',
      chronicle: ['On a bench out of the wind San and Aisyah picture who opened the letter at home, and begin a second one.', '🪑'] },

    { id: 87, title: 'Back Before Dark', place: 'db_the_widow_s_watch', where: '🏮 Widow’s Watch · The watchroom',
      focus: 'A carter remembers when someone still came down from the watch to meet the carts, and the crew stay the night.',
      scene: [
        `They let a cart pass at the junction before taking the path back. The driver had come from the docks and knew the headland by its old footpath. He could remember when someone still came down from the watch to meet the carts.`,
        function(c){ return `On the way up, ${c.S ? 'Senedra' : 'Aisyah'} showed him the turn to the sheltered landing. He stood there long enough to see exactly where it came out.`; },
        function(c){ return `The letter shelf was empty when San reached the door. She put the kettle on in the watchroom. Joel set out two cups and found a third for ${c.S ? 'Senedra when she came in with wet cuffs' : 'Aisyah when she came in with wet cuffs'}. They ate while the light turned above them, then stayed the night.`; }
      ],
      objective: 'Return to Widow’s Watch by the footpath and stay the night.',
      choices: [
        ['🛒 Let the cart pass at the junction', 'The driver remembers the watch. (+3 baskets in the hold.)', { goods: { baskets: 3 } }],
        ['🫖 Put the kettle on', 'In the watchroom. (+3 moonleaf tea in the hold.)', { goods: { moonleaf_tea: 3 } }],
        ['💡 Watch the light turn', 'Then stay the night. (+3 Fair Tide Mood.)', { mood: 3 }]
      ],
      result: 'The crew are back at Widow’s Watch for the night, with the kettle on and the light turning overhead.',
      chronicle: ['A carter remembers someone coming down from the watch to meet the carts, and the crew stay the night in the watchroom.', '🫖'] },

    { id: 88, title: 'Fair Tide Paper', place: 'db_the_widow_s_watch', where: '🏮 Widow’s Watch · The lower landing',
      focus: 'A reply on harbour-book paper with faint blue lines, and a crooked mooring post drawn in the margin.',
      scene: [
        `Joel came down first in the morning. The paper on the shelf had the faint blue lines Fair Tide used for its harbour books. He knew the handwriting before he saw his own name.`,
        `“San,” he called.`,
        `He waited until she reached the landing to open it. The first lines said they were glad the two of them were safe. Then came the answer to Joel’s question about breakfast, followed by a note that one of the mooring posts had come loose after the last rain. Someone had drawn the crooked post in the margin.`,
        `San put her thumb on the drawing. “They got it.”`,
        `Joel turned the sheet over to see if there was more. There was another line at the bottom, squeezed in sideways to fit.`
      ],
      objective: 'Read the first reply and confirm contact with Fair Tide.',
      result: 'The first reply is in hand, in Fair Tide handwriting. Contact is confirmed.',
      chronicle: ['A reply on Fair Tide harbour paper waits on the shelf at Widow’s Watch, with a crooked mooring post drawn in the margin.', '📨'],
      noChoices: true },

    { id: 89, title: 'Breakfast for Two', place: 'db_the_widow_s_watch', where: '🏮 Widow’s Watch · The window',
      focus: 'The twins have been laying a second spoon at breakfast, and San tells Joel to begin their reply with: we got your letter.',
      scene: [
        `Joel brought the last of the bread to the window. San was reading the breakfast bit again. The twins had started setting a second spoon beside the first, even on mornings when nobody needed it. The person writing the letter had asked what the extra one was for. The twins had looked at each other and refused to say.`,
        `San managed one bite before she put the bread down.`,
        `“Tell them we got their letter,” she said. “Start there.”`,
        `Joel set the ink between their cups. He wrote slowly so there would be room for San to add her own lines. By the time they folded the reply, the jam had gone sticky at the edges and neither of them had finished eating.`
      ],
      objective: 'Write back to Fair Tide over breakfast.',
      choices: [
        ['🥄 Read about the second spoon', 'The twins refuse to say what it is for. (+3 Fair Tide Mood.)', { mood: 3 }],
        ['🖋️ Set the ink between the cups', 'Slowly, so there is room for her lines. (+3 handmade paper in the hold.)', { goods: { handmade_paper: 3 } }],
        ['🍯 Leave the jam sticky', 'Neither finishes eating. (+3 preserves in the hold.)', { goods: { preserves: 3 } }]
      ],
      result: 'The reply to Fair Tide is written and folded, beginning with: we got your letter.',
      chronicle: ['Over breakfast San and Joel answer Fair Tide, starting with: we got your letter.', '🥄'] },

    { id: 90, title: 'The Watch We Leave Lit', place: 'db_the_widow_s_watch', where: '🏮 Widow’s Watch · The path and the lamp',
      focus: 'The dock crews bring oil and a spare pane, and the crew post the reply and leave the watch lit.',
      scene: [
        `The dockworkers sent two people up the footpath with lamp oil and a spare pane. One of them had been following the light since before she was old enough to take a boat out. She said the dock crews could take turns keeping it, now that they knew the road.`,
        `San showed them the shelf. The letters sometimes needed time, she said. If one came for the Crimson Tide while they were out, there was a dry drawer upstairs where it could wait.`,
        `Joel posted their reply on the way out. Then he took the steps down to the landing with San. Halfway along the headland he looked back. Someone had wiped the watchroom glass, and the light was already turning behind it.`
      ],
      objective: 'Post the reply and unlock Widow’s Watch as a returnable letter stop.',
      choices: [
        ['🛢️ Take the lamp oil and spare pane', 'From the dock crews. (+3 lamp oil in the hold.)', { goods: { lamp_oil: 3 } }],
        ['🗄️ Show them the dry drawer', 'For letters that need time. (+3 handmade paper in the hold.)', { goods: { handmade_paper: 3 } }],
        ['✉️ Post the reply on the way out', 'Through the slot. (+3 Fair Tide Mood.)', { mood: 3 }]
      ],
      result: 'The reply is posted and the watch is left lit, with the dock crews taking turns to keep it. Widow’s Watch is a letter stop the crew can return to.',
      chronicle: ['The dock crews take turns keeping the light, and San and Joel post their reply and leave the Watch lit.', '🏮'],
      charts: 'Widow’s Watch is now a letter stop you can return to.' },
    { id: 91, title: 'On the Ebb', place: 'db_the_widow_s_watch', where: '🏮 Widow’s Watch · The low-tide stair',
      focus: 'The ebb uncovers a fourth step, and Aisyah ties a cord where the path drops out of sight.',
      scene: [
        `Below Widow’s Watch, the ebb uncovered three steps in the rock. Aisyah waited until the wash slid off the lowest one. There was a fourth underneath it, a little farther out than she’d expected.`,
        `One of the dockworkers from the Watch came down to see what she was looking at. “That was the way to the counting-house. My mother used to take it on foot.”`,
        `“Would she take it today?”`,
        `“At this tide, yes. She’d have come back by the road, though. That part’s gone.”`,
        `Aisyah took a length of cord from her bag and tied it where the path dropped out of sight. On the way back, they’d be looking up at the steps with the sun in their eyes.`,
        `San waited for her at the first step. “How far?”`,
        `“As far as we can walk back from,” Aisyah said, and went first.`
      ],
      objective: 'Follow the low-tide path to the Drowned Ledger.',
      choices: [
        ['🪢 Tie the cord at the drop', 'Aisyah’s cord will be there on the way back. (+3 rope in the hold.)', { goods: { rope: 3 } }],
        ['🗣️ Ask about the old road', 'The dockworker’s mother walked it. (+3 Fair Tide Mood.)', { mood: 3 }],
        ['🧭 Check the tide first', 'Before anyone goes down. (+3 handmade paper in the hold.)', { goods: { handmade_paper: 3 } }]
      ],
      result: 'The cord is tied where the path drops out of sight, and the crew are on the low-tide path to the Drowned Ledger.',
      chronicle: ['Aisyah ties a cord where the low-tide path drops out of sight, and the crew follow it towards the Drowned Ledger.', '🪢'],
      charts: 'The low-tide path to the Drowned Ledger is open.' },
    { id: 92, title: 'The Numbers Underwater', place: 'db_the_drowned_ledger', where: '📒 The Drowned Ledger · The counting-house',
      focus: 'A flooded counting-house, three swollen books, and a voice below the floor carrying forty-two forward.',
      scene: [
        `The counting-house had two doors. One stood open at water level. The other, narrow enough for one person at a time, led into a hall where people had once waited to be paid.`,
        `Aisyah held the lamp over the counter. Three books lay beside a set of scales. Their covers had curled up and the pages inside had swollen together.`,
        `“Forty-two,” someone said below the floor.`,
        `They stood still. Water moved through a gap between the boards.`,
        `“Forty-two carried forward.”`,
        `Joel bent to see into the dark. There was just enough room beneath them for the water to run the length of the hall. At the far end, something scraped as if someone had pulled a chair up to a desk.`,
        `Aisyah set the lamp down. “There’s a higher door past the counter. Let’s see where it goes.”`
      ],
      objective: 'Explore the flooded counting-house and locate the high doorway.',
      choices: [
        ['🪔 Hold the lamp over the counter', 'The three books can be looked at, if not read. (+3 lamp oil in the hold.)', { goods: { lamp_oil: 3 } }],
        ['📚 Take a look at the books', 'Swollen shut, but the covers can be read. (+3 Old Ledgers in the hold.)', { goods: { db_ledgers: 3 } }],
        ['🤫 Listen at the gap in the boards', 'Forty-two, carried forward. (+3 Fair Tide Mood.)', { mood: 3 }]
      ],
      result: 'The crew have found the higher door past the counter.',
      chronicle: ['The crew explore the flooded counting-house and find a higher door past the counter.', '📒'] },
    { id: 93, title: 'Across the Sill', place: 'db_the_drowned_ledger', where: '📒 The Drowned Ledger · The high doorway',
      focus: 'A surge takes the lamp, and Joel holds Shield Wall while the crew cross the sill.',
      scene: [
        `They were halfway back from the high doorway when a surge ran through the lower entrance. The first wave took the lamp off the counter. The second covered the bottom of the stair they’d come down.`,
        `“Through here,” Aisyah called, pushing the high door the rest of the way open.`,
        `Joel planted his feet between the crew and the water. Shield Wall rose in front of him. The surge broke around it and came through at both edges, but the water behind him slowed enough for people to cross.`,
        `Aisyah reached back over the sill for the last person. San stayed beside the door with a hand on the frame.`,
        `“You can let it come now,” she told Joel.`,
        `He stepped through and the water struck the wall behind him. For a little while they could hear it reaching for the sill. Then it began to go down.`
      ],
      objective: 'Get the crew onto higher ground while Joel holds the surge.',
      choices: [
        ['🛡️ Hold the surge with Shield Wall', 'Joel plants his feet between the crew and the water. (+3 Fair Tide Mood.)', { mood: 3 }],
        ['🤝 Reach back over the sill', 'For the last person across. (+3 preserves in the hold.)', { goods: { preserves: 3 } }],
        ['🚪 Push the high door all the way open', 'So the crew have a way through. (+3 rope in the hold.)', { goods: { rope: 3 } }]
      ],
      result: 'The crew are on higher ground, and the surge has gone down behind them.',
      chronicle: ['Joel holds the surge with Shield Wall while the crew cross the sill to higher ground.', '🛡️'] },
    { id: 94, title: 'Aisyah’s Share', place: 'db_the_drowned_ledger', where: '📒 The Drowned Ledger · The upper passage',
      focus: 'The crew wait out the water, and San splits her meal with Aisyah.',
      scene: [
        `They sat on the floor of the upper passage and waited for the water to drop. San opened the meal sack. Each bundle had been tied with a different scrap of string so Aisyah could tell them apart in the dark.`,
        `There was one for Joel. One for San. Enough for everyone else, down to the last bundle.`,
        `“Where’s yours?” San asked.`,
        `“I thought I’d eat when we got back.”`,
        `San split hers and put half down beside Aisyah’s hand. Aisyah finished checking the buckle on her wet boot before she picked it up.`,
        `“What do you need for the next crossing?” San asked.`,
        `“Someone to carry the lamp. I want both hands free.”`,
        `“I can do that.”`,
        `Aisyah ate while San went to see whose lamp was still dry. When she came back, Aisyah had left a little room for her on the step.`
      ],
      objective: 'Rest with Aisyah and plan the next crossing.',
      choices: [
        ['🥣 Split the meal with Aisyah', 'Half beside her hand. (+3 preserves in the hold.)', { goods: { preserves: 3 } }],
        ['🪔 Offer to carry the lamp', 'So Aisyah has both hands free. (+3 lamp oil in the hold.)', { goods: { lamp_oil: 3 } }],
        ['🥾 Check whose boots are dry', 'Before the next crossing. (+3 felt blankets in the hold.)', { goods: { felt_blankets: 3 } }]
      ],
      result: 'The crew have eaten and rested, and the next crossing is planned.',
      chronicle: ['San splits her meal with Aisyah and offers to carry the lamp on the next crossing.', '🥣'] },
    { id: 95, title: 'The Debt Wraith', place: 'db_the_drowned_ledger', where: '📒 The Drowned Ledger · The counting room',
      focus: 'A figure behind the desk keeps asking who will cover the shortfall, until Aisyah closes the book.',
      scene: [
        `The water had dropped below the narrow sill. San held the lamp high while Aisyah went into the counting room.`,
        `A figure stood behind the desk, its sleeves dripping onto a book that lay open before it. The sound of each drop was followed by a number.`,
        `“Who’ll cover the shortfall?” it asked.`,
        `“I can cover it if you tell me what’s—”`,
        `“Who’ll cover the shortfall?”`,
        `Aisyah looked down. The same figure was entered on every line, although the dates beside it had changed. Halfway down the page a pen had gone through the paper from pressing too hard.`,
        `“Who’ll cover the shortfall?”`,
        `Aisyah put her hand on the cover and closed the book.`,
        `For a moment the figure kept its hands poised above the desk. Then the sound of dripping stopped. The wet outline of its sleeves thinned and dispersed in the lamplight.`,
        `From the passage outside, Joel called that he’d found the gate.`
      ],
      objective: 'Face the Debt Wraith and close its ledger.',
      noChoices: true,
      result: 'The Debt Wraith has faded, and its ledger is closed. Joel has found the gate.',
      chronicle: ['Aisyah closes the Debt Wraith’s ledger, and the wet outline of its sleeves thins and fades.', '📒'] },
    { id: 96, title: 'Hold the Gate', place: 'db_the_drowned_ledger', where: '📒 The Drowned Ledger · The floodgate',
      focus: 'The floodgate wheel sticks, and something pale and flat-headed comes at the platform.',
      scene: [
        `The wheel turned a quarter of the way and stuck. Beyond the bars, the narrow channel led out to open water. On their side, the surge was beginning to fill the lower passage again.`,
        `Joel took the strain on the wheel while a crew member worked the latch free. Aisyah climbed onto the gate platform to see where the current was coming from.`,
        `Something struck the bars from outside. When the gate lifted a little, a pale, flat head slid beneath it.`,
        `“Keep the wheel,” Aisyah told Joel. “San, left of the post. It’s coming around.”`,
        `The creature lunged for the platform. San drove it back from the steps, and Aisyah called its turn as it swung through the flooded passage again. By the time the latch cleared, the crew had forced it back past the gate.`,
        `The wheel moved. Water ran beneath the raised bars, and the crew held the platform until the last person was through.`
      ],
      objective: 'Win the floodgate encounter and open the channel.',
      fight: { raid: 'db_boss_the_drowned_ledger', label: '⚔️ Hold the gate', text: 'The wheel has stuck and the surge is rising. Hold the platform until the latch clears and the gate lifts.' },
      result: 'The floodgate is open, and the channel runs out to open water.',
      chronicle: ['Joel holds the wheel, San holds the post, and the crew force the creature back past the gate and raise it.', '⚔️'],
      charts: 'The floodgate is open.' },
    { id: 97, title: 'The First Dry Room', place: 'db_the_drowned_ledger', where: '🏚️ The Drowned Ledger · The storehouse above the vaults',
      focus: 'A dry storehouse above the vaults becomes a place to rest and resupply.',
      scene: [
        `There was still water in the lower vaults. In the old storehouse above them, Aisyah pushed back a shutter and found a dry floor, two shelves, and a bench long enough for someone to sleep on.`,
        `The dockworkers came in by the channel with a lamp and a small sack of supplies. One left a water jug by the door. The other tried the shutter and wedged it open with a chip of wood.`,
        `“We can keep a few things here,” she said. “Somewhere to wait if the water comes up before you’re across.”`,
        `Aisyah tested the shelf nearest the window and took her hand away when it shifted. She moved the jug to the floor under the bench. Then she sat for a minute with the door open. From there she could see the gate and the boats beyond it.`
      ],
      objective: 'Open the storehouse as a rest and resupply stop.',
      choices: [
        ['🪟 Wedge the shutter open', 'With a chip of wood, as the dockworker did. (+3 lamp oil in the hold.)', { goods: { lamp_oil: 3 } }],
        ['🛏️ Try the bench', 'Long enough for someone to sleep on. (+3 felt blankets in the hold.)', { goods: { felt_blankets: 3 } }],
        ['🫙 Move the jug to the floor', 'Under the bench, where the shelf cannot drop it. (+3 preserves in the hold.)', { goods: { preserves: 3 } }]
      ],
      result: 'The counting-house storehouse is open as a rest and resupply stop.',
      chronicle: ['Aisyah finds a dry floor, two shelves and a bench above the vaults, and the storehouse becomes a place to rest.', '🏚️'],
      charts: 'The counting-house storehouse is open as a rest and resupply stop.' },
    { id: 98, title: 'A Letter in the Drawer', place: 'db_the_widow_s_watch', where: '🏮 Widow’s Watch · The drawer upstairs',
      focus: 'The reply from Fair Tide is waiting in the drawer, with two spoons drawn in the margin.',
      scene: [
        `The dockworker at Widow’s Watch saw San on the path and held up the key to the upstairs drawer.`,
        `“It came while you were down there. I put it where you said.”`,
        `The fold in the letter was still sharp. San opened it at the window with Joel. Fair Tide had received their reply. At the bottom of the sheet were two spoons drawn in different hands. One was about the length of a thumb. The other curved up the margin and nearly reached the fold.`,
        `“Someone’s expecting a lot of breakfast,” Joel said.`,
        `San laughed before she could look away. She read the short note again, then folded it along its old creases so neither drawing would get caught in a new one.`
      ],
      objective: 'Collect the new Fair Tide reply at Widow’s Watch.',
      choices: [
        ['🥄 Look at the two spoons', 'One thumb-length, one nearly to the fold. (+3 Fair Tide Mood.)', { mood: 3 }],
        ['🗝️ Thank the dockworker for the key', 'For putting it where San said. (+3 handmade paper in the hold.)', { goods: { handmade_paper: 3 } }],
        ['✉️ Fold it along its old creases', 'So neither drawing is caught in a new one. (+3 Fair Tide Mood.)', { mood: 3 }]
      ],
      result: 'The new reply from Fair Tide is collected at Widow’s Watch.',
      chronicle: ['San and Joel collect Fair Tide’s new reply from the drawer at Widow’s Watch.', '✉️'],
      charts: 'The new reply is kept with the Widow’s Watch letters.' },
    { id: 99, title: 'The Work We Leave Here', place: 'db_the_drowned_ledger', where: '🏚️ The Drowned Ledger · The storehouse',
      focus: 'The keys go to the dockworkers, and Aisyah finds there is room at the bench.',
      scene: [
        `Back at the storehouse, Aisyah set the keys down on the bench between the dockworkers. They tried the lock, agreed who would open up on the early shift, and pinned a bit of sailcloth to the wall for requests. The shelf by the window went on the list first.`,
        `Aisyah had one foot out the door when someone asked whether she’d eaten.`,
        `“I was going to wait for the boat,” she said. Then she looked at the bowl they’d already set out. “Is there room?”`,
        `They moved along the bench. When Aisyah reached the landing later, she was still brushing crumbs from her sleeve. San had kept the boat tied up.`,
        `“Ready?” San asked.`,
        `Aisyah stepped in and took the line. “Now I am.”`
      ],
      objective: 'Hand over the storehouse and unlock optional dock crew requests.',
      choices: [
        ['🔑 Set the keys on the bench', 'Between the dockworkers. (+3 rope in the hold.)', { goods: { rope: 3 } }],
        ['🧵 Pin up the sailcloth', 'For requests. (+3 handmade paper in the hold.)', { goods: { handmade_paper: 3 } }],
        ['🍲 Take the place at the bench', 'They moved along. (+3 preserves in the hold.)', { goods: { preserves: 3 } }]
      ],
      result: 'The storehouse is in the dockworkers’ hands, and optional dock crew requests are posted there.',
      chronicle: ['Aisyah hands the storehouse keys to the dockworkers, and requests go up on a bit of sailcloth.', '🏚️'],
      charts: 'Optional dock crew requests are now posted at the storehouse.' },
    { id: 100, title: 'Beyond the Floodmarks', place: 'db_the_drowned_ledger', where: '⛵ The Drowned Ledger · The channel and the upper landing',
      focus: 'The boat goes out through the opened channel to an upper landing with two paths above it.',
      scene: [
        `At the ebb they took the boat through the opened channel. Joel could see the old floodmarks on either side long after the counting-house passed out of sight.`,
        `At the upper landing, there was a ring to tie to and a run of steps worn hollow in the middle. Aisyah went up far enough to see two paths. One followed the water. The other climbed out of sight above the bank.`,
        `San marked the landing on the chart. She left the space beyond it blank and brought the chart up to where Aisyah was standing.`,
        `“Where do you want to go first?”`,
        `Aisyah looked down at the boat, then back up the higher path. There was still a good stretch of daylight.`,
        `“Let’s see what we can see from up there.”`
      ],
      objective: 'Chart the upper landing and open the onward route.',
      choices: [
        ['🗺️ Mark the landing on the chart', 'And leave the space beyond it blank. (+3 handmade paper in the hold.)', { goods: { handmade_paper: 3 } }],
        ['🪢 Tie up at the ring', 'Before anyone climbs. (+3 rope in the hold.)', { goods: { rope: 3 } }],
        ['⛰️ Climb the higher path first', 'To see what can be seen from up there. (+3 Fair Tide Mood.)', { mood: 3 }]
      ],
      result: 'The upper landing is charted, and the onward route is open.',
      chronicle: ['San marks the upper landing on the chart, and Aisyah looks up the higher path.', '⛵'],
      charts: 'The upper landing is charted, and the onward route is open.' },
    { id: 101, title: 'Above the Floodmarks', place: 'db_the_upper_landing', where: '⛵ The Upper Landing · The higher path',
      focus: 'Aisyah takes the higher path and finds a carved marker on an old ridge road.',
      scene: [
        `Aisyah took the higher path. By the time San caught up, the boat had become a small patch of brown against the water below. Joel came up behind them, carrying the bag with the charts.`,
        `The steps ended at an old road running along the ridge. Aisyah brushed grass away from a stone marker and found a carving of two curved lines meeting around an empty circle.`,
        `San knelt beside it. The shape looked familiar, but she could not immediately place it.`,
        `“Bring the rubbing from the Catacombs,” she told Joel.`,
        `Aisyah looked along the ridge. Someone had cleared the road farther ahead. Freshly cut branches lay beside the old stones.`
      ],
      objective: 'Follow the higher path and examine the ridge marker.',
      choices: [
        ['🗺️ Check the chart against the road', 'The ridge road is not on it. (+3 handmade paper in the hold.)', { goods: { handmade_paper: 3 } }],
        ['🌿 Look at the freshly cut branches', 'Someone has cleared the road ahead. (+3 Fair Tide Mood.)', { mood: 3 }],
        ['📜 Send for the Catacombs rubbing', 'Joel has it in the bag. (+3 handmade paper in the hold.)', { goods: { handmade_paper: 3 } }]
      ],
      result: 'The crew are on the ridge road, and the marker has been examined.',
      chronicle: ['Aisyah takes the higher path and finds a carved marker on an old ridge road above the landing.', '🪨'] },
    { id: 102, title: 'The Mark Between Them', place: 'db_the_upper_landing', where: '⛵ The Upper Landing · The ridge marker',
      focus: 'The ridge carving shares part of the design from the Catacombs rubbing, and the two pendants sit beside it.',
      scene: [
        `Joel spread the old rubbing on a flat stone. The ridge carving shared part of the design they had seen during their first days in Aethon. The outer lines, however, were different.`,
        `San leaned forward, and her blue pendant slipped from beneath her collar. Aisyah glanced between the pendant and the carving.`,
        `“Hold that there a moment.”`,
        `Joel took out his own pendant. Beside one another, their settings resembled the two curved lines around the empty circle.`,
        `“Did we ever find out who made these?” San asked.`,
        `Joel shook his head. They had carried the pendants for years. Neither could supply a reliable account of their maker.`,
        `Aisyah copied the marker rather than removing anything from it.`
      ],
      objective: 'Record the resemblance between the ridge carving and the matching pendants.',
      choices: [
        ['✍️ Copy the marker', 'Aisyah copies it rather than removing anything. (+3 handmade paper in the hold.)', { goods: { handmade_paper: 3 } }],
        ['📿 Hold the pendants beside the carving', 'Their settings resemble the two curved lines. (+3 Fair Tide Mood.)', { mood: 3 }],
        ['🤔 Ask who made the pendants', 'Neither of them can say. (+3 Fair Tide Mood.)', { mood: 3 }]
      ],
      result: 'The resemblance between the ridge carving and the matching pendants is recorded.',
      chronicle: ['San and Joel hold their pendants beside the ridge carving, and Aisyah copies the marker.', '📿'] },
    { id: 103, title: 'The Road Above the Road', place: 'db_the_upper_landing', where: '🛤️ The Upper Landing · The ridge road',
      focus: 'Senedra reports the water path is gone, and a porter points them to a waystation up the road.',
      scene: [
        `Senedra joined them at the ridge with a report from the water path. It followed the bank for a while, then disappeared beneath a fallen section of cliff. The high road was the better route for travellers.`,
        `A porter passed with a basket of tools. He told them that an old waystation stood beyond the next rise. Stonecutters still used it when they worked along the ridge.`,
        `Aisyah asked whether anyone there might know the old markers.`,
        `“Ask the woman who keeps the place. She has more old bits of stone than chairs.”`,
        `They followed him uphill. San put the new rubbing beside the first one in her chart case.`
      ],
      objective: 'Reach the ridge waystation.',
      choices: [
        ['🧺 Ask the porter about the waystation', 'He says the keeper has more old stone than chairs. (+3 Fair Tide Mood.)', { mood: 3 }],
        ['🗺️ Mark the high road on the chart', 'The better route for travellers. (+3 handmade paper in the hold.)', { goods: { handmade_paper: 3 } }],
        ['📄 Set the rubbings side by side', 'In San’s chart case. (+3 handmade paper in the hold.)', { goods: { handmade_paper: 3 } }]
      ],
      result: 'The crew are climbing the high road to the ridge waystation.',
      chronicle: ['Senedra reports the water path gone, and the crew take the high road to the ridge waystation.', '🛤️'],
      charts: 'The ridge waystation is charted.' },
    { id: 104, title: 'A Room of Old Things', place: 'db_the_ridge_waystation', where: '🪨 The Ridge Waystation · The keeper’s room',
      focus: 'The keeper recognises the marker from a lintel at an abandoned terrace.',
      scene: [
        `The waystation keeper had indeed collected more stone than furniture. Small fragments stood along the windowsill, each with a scrap of paper recording where it had been found.`,
        `Renn turned one of the fragments toward the light. Erynn examined a second piece without touching its worn surface.`,
        `The keeper recognized the marker on Aisyah’s rubbing. A similar design had been cut into a lintel at an abandoned terrace farther inland.`,
        `“People used to bring broken fittings down from there,” she said. “Before the steps fell.”`,
        `Joel asked whether those fittings included jewellery.`,
        `“Some were small enough. I never saw anyone wear them.”`
      ],
      objective: 'Obtain directions to the old stonecutters’ terrace.',
      choices: [
        ['🪟 Look at the fragments on the sill', 'Each with a paper saying where it was found. (+3 handmade paper in the hold.)', { goods: { handmade_paper: 3 } }],
        ['💍 Ask about jewellery', 'Some were small enough. (+3 Fair Tide Mood.)', { mood: 3 }],
        ['🧭 Ask the way to the terrace', 'Farther inland, before the steps fell. (+3 rope in the hold.)', { goods: { rope: 3 } }]
      ],
      result: 'The keeper has given directions to the old stonecutters’ terrace.',
      chronicle: ['The waystation keeper recognises the marker and points the crew towards the old stonecutters’ terrace.', '🪨'],
      charts: 'The old stonecutters’ terrace is charted.' },
    { id: 105, title: 'A Place to Sit', place: 'db_the_ridge_waystation', where: '🪨 The Ridge Waystation · The bench by the window',
      focus: 'Tea, a copied set of fragments, and the waystation joins the chart as a return stop.',
      scene: [
        `The keeper brought tea while Renn copied the fragments. Soel claimed the patch of sunlight nearest the window.`,
        `Aisyah watched San take out the Fair Tide letter. Its folds had softened since Widow’s Watch, but the two little spoons remained intact.`,
        `“You’ve read that enough times to know it by heart,” Aisyah said.`,
        `“I know.”`,
        `San folded it again. Joel set a fresh cup beside her.`,
        `The keeper showed Aisyah where she kept spare blankets and supplies for travellers. Before they left, Aisyah bought provisions for the next climb and marked the waystation on the chart.`
      ],
      objective: 'Resupply and register the ridge waystation as a return stop.',
      choices: [
        ['🍵 Take the tea', 'Soel has the sunlit patch. (+3 Fair Tide Mood.)', { mood: 3 }],
        ['🛏️ Look at the spare blankets', 'Kept for travellers. (+3 felt blankets in the hold.)', { goods: { felt_blankets: 3 } }],
        ['🥫 Buy provisions for the next climb', 'And mark the waystation on the chart. (+3 preserves in the hold.)', { goods: { preserves: 3 } }]
      ],
      result: 'The ridge waystation is registered as a return stop, with a place to rest and supplies for travellers.',
      chronicle: ['Aisyah buys provisions and marks the ridge waystation on the chart as a place to return to.', '🍵'],
      charts: 'The ridge waystation is now a rest and resupply stop.' },
    { id: 106, title: 'The Broken Terrace', place: 'db_the_stonecutters_terrace', where: '🧱 The Stonecutters’ Terrace · The broken steps',
      focus: 'The crew cross the slid terrace to a workshop under the same carved lintel.',
      scene: [
        `Senedra found the missing steps. A section of the terrace had slid into a hollow, leaving a gap between the upper path and the old workshop.`,
        `Joel crossed first by the intact outer ledge and secured a line. San followed. Aisyah waited until the footing was clear before sending the others over.`,
        `The workshop door stood beneath a lintel that carried the same two curved lines. Inside lay broken stone moulds, metal scraps and a shallow basin filled with rainwater.`,
        `Renn started toward the bench. Erynn stopped him with a hand on his sleeve.`,
        `“There is something moving behind it.”`
      ],
      objective: 'Cross the damaged terrace and reach the abandoned workshop.',
      choices: [
        ['🪢 Secure the line', 'Joel crosses first by the outer ledge. (+3 rope in the hold.)', { goods: { rope: 3 } }],
        ['👣 Wait for clear footing', 'Aisyah sends the others over only when it is safe. (+3 Fair Tide Mood.)', { mood: 3 }],
        ['🚪 Look at the lintel', 'The same two curved lines. (+3 handmade paper in the hold.)', { goods: { handmade_paper: 3 } }]
      ],
      result: 'The crew are across the damaged terrace and at the workshop door.',
      chronicle: ['The crew cross the slid terrace by the outer ledge and reach the abandoned workshop.', '🧱'] },
    { id: 107, title: 'The Terrace Guardian', place: 'db_the_stonecutters_terrace', where: '🧱 The Stonecutters’ Terrace · The workshop',
      focus: 'A stone guardian rises from the rubble and blocks the only clear way out.',
      scene: [
        `A shape rose from the rubble beside the bench, scattering old tools as it straightened. The stone guardian stepped toward the doorway, blocking the only clear way out.`,
        `Senedra drew the others back from the unstable floor. Joel raised Shield Wall across the doorway as the guardian struck. San drove it away from the passage with a burst of magic.`,
        `Aisyah called out the sound of shifting stone behind it. The crew drew the guardian onto solid ground before engaging it again.`,
        `When it finally fell still, the roof held. Renn waited for Aisyah’s signal before approaching the bench.`
      ],
      objective: 'Defeat the terrace guardian and secure the workshop.',
      fight: { raid: 'db_boss_the_stonecutters_terrace', label: '⚔️ Face the terrace guardian', text: 'The guardian blocks the doorway and the floor is unsafe. Hold the doorway, draw it onto solid ground and bring it down.' },
      result: 'The terrace guardian is down, and the workshop is secure.',
      chronicle: ['The crew draw the terrace guardian onto solid ground and bring it down, and the workshop is secure.', '🗿'] },
    { id: 108, title: 'Two Impressions', place: 'db_the_stonecutters_terrace', where: '🧱 The Stonecutters’ Terrace · The workshop',
      focus: 'A paired stone mould, two recesses, and an extra mark with a short outward line.',
      scene: [
        `Renn cleared loose dust from a shallow stone mould. Two recesses lay side by side, each framed by an arrangement of curved lines.`,
        `San held her pendant above one recess. Joel did the same with the other. The resemblance was close, although the fittings were not identical and neither pendant sat neatly inside.`,
        `“Related work, perhaps,” Renn said. “Not proof these were made here.”`,
        `Erynn noticed a small mark beside the recesses. It resembled the mark on the ridge stone but included a short line pointing outward.`,
        `He copied it separately. San and Joel put their pendants back on.`
      ],
      objective: 'Record the paired mould and its additional mark.',
      choices: [
        ['📿 Hold the pendants over the recesses', 'Close, but neither sits neatly. (+3 Fair Tide Mood.)', { mood: 3 }],
        ['✍️ Copy the extra mark separately', 'Erynn’s copy of the outward line. (+3 handmade paper in the hold.)', { goods: { handmade_paper: 3 } }],
        ['📝 Note it as related work, not proof', 'Renn’s caution. (+3 Fair Tide Mood.)', { mood: 3 }]
      ],
      result: 'The paired mould and its additional mark are recorded.',
      chronicle: ['Renn and Erynn record a paired stone mould and a mark with a short outward line.', '📐'] },
    { id: 109, title: 'What We Already Have', place: 'db_the_stonecutters_terrace', where: '🧱 The Stonecutters’ Terrace · The terrace wall',
      focus: 'Joel and San rest on the wall, and Aisyah finds a direction stone pointing up a trail.',
      scene: [
        `They rested on the terrace wall while Renn finished his notes. Joel turned his pendant over in his hand.`,
        `“Strange, carrying something this long and still knowing so little about it.”`,
        `San touched hers. “We know what it means to us.”`,
        `He smiled and let the chain fall back against his shirt.`,
        `Aisyah called from the workshop. She had found an old direction stone among the fallen pieces. Its mark matched Erynn’s copy, and an arrow pointed along a trail above the terrace.`,
        `San stood and offered Joel her hand.`
      ],
      objective: 'Identify the onward trail from the workshop.',
      choices: [
        ['📿 Turn the pendant over', 'Strange, carrying it so long. (+3 Fair Tide Mood.)', { mood: 3 }],
        ['🪨 Look at the direction stone', 'Its mark matches Erynn’s copy. (+3 handmade paper in the hold.)', { goods: { handmade_paper: 3 } }],
        ['🤝 Offer a hand up', 'San to Joel. (+3 Fair Tide Mood.)', { mood: 3 }]
      ],
      result: 'The onward trail from the workshop is identified.',
      chronicle: ['Aisyah finds a direction stone whose mark matches Erynn’s copy, with an arrow along a trail above the terrace.', '➡️'] },
    { id: 110, title: 'Where the Watchers Went', place: 'db_the_stonecutters_terrace', where: '🧱 The Stonecutters’ Terrace · The trail above',
      focus: 'The little outward line appears again beside a narrow opening, and a traveller speaks of a watcher at the boundary station.',
      scene: [
        `The trail climbed past a row of low stone posts. Erynn stopped at the last one. The little outward line from the workshop appeared again, this time beside a narrow opening cut through the stone.`,
        `A traveller approaching from the other direction told them that someone still watched the ridge from the old boundary station.`,
        `“Quiet fellow. Always writing down what the sky does.”`,
        `Renn asked whether the watcher studied the carvings.`,
        `“Take him your drawings. He might be glad of something else to look at.”`,
        `San marked the junction, then sent word back to the ship by the established route. They would visit the station before moving on.`
      ],
      objective: 'Open the path to the boundary watch.',
      choices: [
        ['🪧 Look at the last stone post', 'The outward line again. (+3 handmade paper in the hold.)', { goods: { handmade_paper: 3 } }],
        ['🧳 Ask the traveller about the watcher', 'Always writing down what the sky does. (+3 Fair Tide Mood.)', { mood: 3 }],
        ['📬 Send word back to the ship', 'By the established route. (+3 rope in the hold.)', { goods: { rope: 3 } }]
      ],
      result: 'The path to the boundary watch is open.',
      chronicle: ['The crew follow the outward line to a narrow opening and learn of a watcher at the old boundary station.', '🔭'],
      charts: 'The path to the boundary watch is open.' },
    { id: 111, title: 'The Watcher on the Ridge', place: 'db_the_boundary_watch', where: '🔭 The Boundary Watch · The platform',
      focus: 'A young watcher at a sighting frame has a face Erynn knows, younger than he remembers.',
      scene: [
        `The boundary station was smaller than Renn expected: a stone room, a covered table and an open platform facing the hills.`,
        `A young man stood at the rail, adjusting the position of a simple sighting frame. He looked up when Aisyah called a greeting.`,
        `Erynn stopped halfway across the platform.`,
        `The man’s face was younger than the one Erynn knew, but the concentration in his eyes and the way he paused before answering were unmistakable.`,
        `“Can I help you?” the watcher asked.`,
        `Erynn took a breath before stepping forward.`
      ],
      objective: 'Meet the watcher at the boundary station.',
      choices: [
        ['👋 Call a greeting', 'Aisyah’s hail. (+3 Fair Tide Mood.)', { mood: 3 }],
        ['🔭 Look at the sighting frame', 'A simple frame on the rail. (+3 handmade paper in the hold.)', { goods: { handmade_paper: 3 } }],
        ['🫁 Give Erynn a moment', 'He takes a breath before he steps forward. (+3 Fair Tide Mood.)', { mood: 3 }]
      ],
      result: 'The watcher at the boundary station has been met.',
      chronicle: ['The crew reach the boundary station, and Erynn stops short at the sight of the young watcher.', '🔭'] },
    { id: 112, title: 'A Familiar Name', place: 'db_the_boundary_watch', where: '🔭 The Boundary Watch · The covered table',
      focus: 'The watcher is called Varel, and he has marks of his own to compare.',
      scene: [
        `Renn showed the watcher their drawings and introduced the group. The young man set his pencil down.`,
        `“Varel,” he said when it was his turn.`,
        `Erynn looked at San. She had already noticed his reaction.`,
        `Varel studied the two curved lines on the rubbing and asked where they had found them. Aisyah explained the route from the landing to the terrace.`,
        `He fetched a sheet of his own. It carried several variations of the same mark, all labelled with places rather than explanations.`,
        `“You’ve brought me one I haven’t seen.”`
      ],
      objective: 'Compare the expedition’s rubbings with Varel’s records.',
      choices: [
        ['📜 Show him the drawings', 'Renn does the introductions. (+3 handmade paper in the hold.)', { goods: { handmade_paper: 3 } }],
        ['🗺️ Explain the route', 'From the landing to the terrace. (+3 Fair Tide Mood.)', { mood: 3 }],
        ['📄 Look at his sheet of marks', 'Labelled with places, not explanations. (+3 handmade paper in the hold.)', { goods: { handmade_paper: 3 } }]
      ],
      result: 'The expedition’s rubbings are compared with Varel’s records.',
      chronicle: ['Varel compares the crew’s rubbings with his own sheet of marks, all labelled with places.', '📄'] },
    { id: 113, title: 'Someone Erynn Knows', place: 'db_the_boundary_watch', where: '🔭 The Boundary Watch · Outside the door',
      focus: 'Erynn recognises the name and the face, and the crew agree not to tell him what he might become.',
      scene: [
        `Erynn asked San and Joel to step outside with him.`,
        `“I know that name. And that face.”`,
        `Joel glanced through the doorway. “You’re sure?”`,
        `“Enough to be careful.” Erynn looked back toward Varel, who was arguing with a loose sheet in the wind. “The man I remember has had considerably more years to learn his work.”`,
        `San asked whether Varel had shown any sign of knowing him.`,
        `“None.”`,
        `They agreed that Erynn would not tell him what he might become. They could learn from the young man without treating him as the person he might one day be.`
      ],
      objective: 'Discuss Erynn’s recognition privately with San and Joel.',
      choices: [
        ['🤫 Agree to say nothing', 'Erynn will not tell him what he might become. (+3 Fair Tide Mood.)', { mood: 3 }],
        ['👀 Ask whether Varel knew him', 'None. (+3 Fair Tide Mood.)', { mood: 3 }],
        ['📖 Agree to learn from him', 'Without treating him as the man he might one day be. (+3 handmade paper in the hold.)', { goods: { handmade_paper: 3 } }]
      ],
      result: 'Erynn’s recognition is shared with San and Joel, and the crew agree how to treat Varel.',
      chronicle: ['Erynn tells San and Joel privately that he knows Varel, and the three agree to say nothing of it.', '🤫'] },
    { id: 114, title: 'Watching the Boundary', place: 'db_the_boundary_watch', where: '🔭 The Boundary Watch · The observation platform',
      focus: 'Varel shows how he records the light through the sighting frame, blanks included.',
      scene: [
        `Varel showed them how he recorded the direction of light through the sighting frame. Most evenings it pointed toward the same distant ridge. On certain nights it shifted without the frame moving.`,
        `Renn asked what happened if he followed the light.`,
        `“I haven’t found a road that goes there.”`,
        `Erynn examined the dated observations. There were gaps in the records where cloud or rain had hidden the horizon. Varel had left those entries blank.`,
        `San liked that. He had not written down an answer merely because he wanted one.`,
        `They agreed to help take an additional reading that evening.`
      ],
      objective: 'Assist Varel with a boundary observation.',
      choices: [
        ['📓 Read the dated observations', 'Blank where cloud hid the horizon. (+3 handmade paper in the hold.)', { goods: { handmade_paper: 3 } }],
        ['💡 Ask about following the light', 'He has found no road there. (+3 Fair Tide Mood.)', { mood: 3 }],
        ['🕯️ Offer to help with tonight’s reading', 'An additional observation. (+3 lamp oil in the hold.)', { goods: { lamp_oil: 3 } }]
      ],
      result: 'The crew have agreed to help with an evening boundary observation.',
      chronicle: ['Varel shows the crew how he records the light, and they agree to help take a reading that evening.', '🌅'] },
    { id: 115, title: 'A Shield and Two Pendants', place: 'db_the_boundary_watch', where: '🔭 The Boundary Watch · The covered table',
      focus: 'Varel sketches the shield and the pendants, and nothing answers.',
      scene: [
        `Joel brought out the old shield after the evening reading. Varel recognized part of its crest from his collection of drawings, although he could not identify the maker.`,
        `San showed him the pendants. Their paired design drew his attention to the workshop mark.`,
        `“May I draw them?” he asked.`,
        `She agreed. He made a careful sketch while Joel held the shield upright. No passage opened. No familiar voice came from the horizon.`,
        `Renn recorded the lack of a response as carefully as he would have recorded a successful one.`
      ],
      objective: 'Allow Varel to document the shield and the matching pendants.',
      choices: [
        ['🛡️ Hold the shield upright', 'While Varel draws. (+3 Fair Tide Mood.)', { mood: 3 }],
        ['📿 Show him the pendants', 'Their paired design draws his eye to the workshop mark. (+3 handmade paper in the hold.)', { goods: { handmade_paper: 3 } }],
        ['📝 Record that nothing happened', 'As carefully as a success. (+3 handmade paper in the hold.)', { goods: { handmade_paper: 3 } }]
      ],
      result: 'Varel has documented the shield and the matching pendants, and no passage opened.',
      chronicle: ['Varel sketches the shield and the matching pendants, and Renn records that nothing answered.', '🛡️'] },
    { id: 116, title: 'The Empty Page', place: 'db_the_boundary_watch', where: '🔭 The Boundary Watch · The map table',
      focus: 'Varel’s map has blank spaces, and only confirmed roads are copied.',
      scene: [
        `Varel spread a map of his observation sites on the table. Some of the roads were familiar to the crew. Others ended at spaces where nothing had been drawn.`,
        `Renn asked about the gaps.`,
        `“I haven’t been there.”`,
        `Erynn looked at the map for a long time. There was no reason to expect every place he remembered to exist in precisely the same form today.`,
        `San asked Aisyah to copy only the roads Varel could confirm. Whatever had brought them to Aethon, they would not send anyone down a route on the strength of a guess.`
      ],
      objective: 'Exchange verified route information with Varel.',
      choices: [
        ['🗺️ Copy only the confirmed roads', 'Aisyah copies what Varel can confirm. (+3 handmade paper in the hold.)', { goods: { handmade_paper: 3 } }],
        ['❓ Ask about the blank spaces', '“I haven’t been there.” (+3 Fair Tide Mood.)', { mood: 3 }],
        ['🤝 Share the roads the crew know', 'Verified routes only. (+3 rope in the hold.)', { goods: { rope: 3 } }]
      ],
      result: 'Verified route information has been exchanged with Varel.',
      chronicle: ['San has Aisyah copy only the roads Varel can confirm, and no one is sent down a route on a guess.', '🗺️'] },
    { id: 117, title: 'A Letter for Home', place: 'db_the_boundary_watch', where: '🔭 The Boundary Watch · The corner of Varel’s table',
      focus: 'San writes a short reply to Fair Tide, and Joel draws two spoons.',
      scene: [
        `At the watch station, San used a corner of Varel’s table to write a short reply to Fair Tide. She told the twins that she had seen a road above the sea and that Aisyah had found them a place to rest along it.`,
        `Joel leaned over her shoulder and drew two spoons in the margin, one noticeably larger than the other.`,
        `“That’s not fair,” San said, laughing.`,
        `Aisyah placed the letter in the outgoing packet for Widow’s Watch. The next time they returned by the established route, they would leave it where the earlier messages had passed.`,
        `Varel did not see the letter leave, and no one tried to use his instruments to send it.`
      ],
      objective: 'Prepare the next Fair Tide letter for delivery at Widow’s Watch.',
      choices: [
        ['✉️ Write the reply', 'A road above the sea, and a place to rest. (+3 handmade paper in the hold.)', { goods: { handmade_paper: 3 } }],
        ['🥄 Draw the second spoon', 'The larger one. (+3 Fair Tide Mood.)', { mood: 3 }],
        ['📦 Put it in the outgoing packet', 'For Widow’s Watch. (+3 Fair Tide Mood.)', { mood: 3 }]
      ],
      result: 'A reply to Fair Tide is written and waits in the outgoing packet for Widow’s Watch. It has not been posted yet.',
      chronicle: ['San writes a reply to Fair Tide, Joel draws two spoons in the margin, and Aisyah puts it in the packet for Widow’s Watch.', '✉️'],
      charts: 'A reply to Fair Tide is waiting to be posted at Widow’s Watch.' },
    { id: 118, title: 'The Light That Moved', place: 'db_the_boundary_watch', where: '🔭 The Boundary Watch · The platform before dawn',
      focus: 'A pale band of light lies farther east than any earlier reading, and nothing answers the shield.',
      scene: [
        `Before dawn, Varel called them to the platform. His sighting frame was fixed in the same position as before, but a pale band of light lay farther east than his earlier readings.`,
        `Renn checked the joints. Nothing had slipped.`,
        `Erynn watched the horizon while Joel took out the shield. A faint thread passed along one groove and disappeared before Renn could establish a bearing. The pendants stayed with their owners.`,
        `Varel wrote down what each person had seen. None of them could say whether the light had crossed the ridge or merely appeared beyond it.`
      ],
      objective: 'Observe and record the unexpected boundary light.',
      choices: [
        ['🔧 Check the frame’s joints', 'Renn: nothing slipped. (+3 Fair Tide Mood.)', { mood: 3 }],
        ['🛡️ Watch the groove in the shield', 'A faint thread that vanished. (+3 Fair Tide Mood.)', { mood: 3 }],
        ['📝 Write down what each person saw', 'Varel keeps the record. (+3 handmade paper in the hold.)', { goods: { handmade_paper: 3 } }]
      ],
      result: 'The unexpected boundary light is observed and recorded.',
      chronicle: ['Before dawn a pale band of light lies farther east than Varel’s earlier readings, and each person’s account is written down.', '🌅'] },
    { id: 119, title: 'Before the Sky Changed', place: 'db_the_boundary_watch', where: '🔭 The Boundary Watch · The ridge lookout',
      focus: 'The lookout is quiet, the light has gone, and the road is safe for now.',
      scene: [
        `Senedra reached the lookout above the station and signalled that the path was clear. San, Joel and Aisyah joined her there while Renn and Erynn remained with Varel’s notes.`,
        `The hills were quiet. Far below, a boat was moving along the coast. The pale line of light had vanished, leaving an ordinary morning sky.`,
        `San asked Joel whether the shield had responded again.`,
        `“Nothing since the station.”`,
        `She put her hand over his. For now, they had a safe road, a new acquaintance and drawings they could bring back to Fair Tide.`,
        `Beyond the ridge, the light began to gather again, out of sight of the people on the lookout.`
      ],
      objective: 'Secure the ridge lookout and complete the boundary survey.',
      choices: [
        ['🚩 Wait for Senedra’s signal', 'The path is clear. (+3 Fair Tide Mood.)', { mood: 3 }],
        ['🌊 Watch the boat on the coast', 'Far below. (+3 rope in the hold.)', { goods: { rope: 3 } }],
        ['🤝 Put a hand over Joel’s', 'Nothing from the shield since the station. (+3 Fair Tide Mood.)', { mood: 3 }]
      ],
      result: 'The ridge lookout is secure and the boundary survey is complete.',
      chronicle: ['San, Joel and Aisyah reach the ridge lookout, with a safe road, a new acquaintance and drawings to bring back to Fair Tide.', '⛰️'] },
    { id: 120, title: 'The Breaking', place: 'db_the_boundary_watch', where: '📖 Interlude · The original Daybreak',
      focus: 'The original Daybreak journey begins, told from the original side.',
      scene: [
        `Reader-only interlude — the original Legends of Daybreak continuity, beginning in a parallel Brunei.`,
        `Rain fell over familiar streets. Somewhere, a light reflected in the wet road and stretched farther than the street itself. The familiar world gave way in a single impossible moment.`,
        `Then there was silver grass.`,
        `San opened her eyes beneath a sky she did not recognize. Two moons hung overhead, one tinged with red. A silver mark pulsed at her wrist. Soel curled close to her feet.`,
        `Elsewhere, Joel opened his eyes in Aethon. He had not yet found San. The others had crossed in the same Breaking, although their whereabouts were still unknown to one another.`,
        `San lifted her hand toward the unfamiliar sky. There was something different about it that she had no words for yet.`,
        `Soel stirred. She looked down at him, then toward the trees.`,
        `The original Daybreak journey had begun.`
      ],
      objective: 'Witness the Breaking and open the next crossover chapter.',
      noChoices: true,
      result: 'The Breaking is told from the original Daybreak side. The Crimson Tide expedition does not witness it, and the next crossover chapter is open.' },
    { id: 121, title: 'A Reading Worth Keeping', place: 'db_the_boundary_watch', where: '🔭 The Boundary Watch · Varel’s desk',
      focus: 'A second line lies farther east than the first, and Renn leaves the destination blank.',
      scene: [
        `Varel had left the last reading open on his desk. Beside the pale line he had drawn on the previous morning was a second line, farther east.`,
        `Renn copied both into his notebook. He left the space for a destination empty.`,
        `“Will you keep watching it?” San asked.`,
        `“Until it gives me something I can use,” Varel said. He put a weight on the corner of the page before the wind could lift it again.`,
        `Erynn lingered over the drawings. There were things he wanted to ask this man, but he could not be certain what Varel already knew. He settled for asking permission to copy the dates.`,
        `Varel handed him the book. Joel helped Aisyah collect their belongings while San marked the station as a place to revisit.`
      ],
      objective: 'Finish documenting the boundary readings and register the return route.',
      choices: [
        ['✏️ Copy both lines into the notebook', 'Renn leaves the space for a destination empty. (+3 handmade paper in the hold.)', { goods: { handmade_paper: 3 } }],
        ['📖 Ask to copy the dates', 'Erynn asks permission, and Varel hands him the book. (+3 Fair Tide Mood.)', { mood: 3 }],
        ['📍 Mark the station as a place to revisit', 'San marks it on the chart. (+3 Fair Tide Mood.)', { mood: 3 }]
      ],
      result: 'The boundary readings are documented, and the Boundary Watch is registered as a place to return to.',
      chronicle: ['Renn copies Varel’s two readings, Erynn copies the dates, and San marks the Boundary Watch as a place to return to.', '🔭'],
      charts: 'The Boundary Watch is surveyed and registered as a place to return to.' },
    { id: 122, title: 'The Letter Finds Its Way', place: 'db_the_widow_s_watch', where: '🏮 Widow’s Watch · The upstairs drawer',
      focus: 'San leaves the reply from the Boundary Watch in the drawer at Widow’s Watch.',
      scene: [
        `The return down the ridge took them past the waystation. Aisyah stopped to thank its keeper before the crew took the known route back to Widow’s Watch.`,
        `The dockworker recognized San’s folded packet. She unlocked the upstairs drawer and moved the unused paper aside.`,
        `“Another one for home?”`,
        `San nodded. “The children sent us two spoons last time. Their father decided to send two back.”`,
        `Joel looked out of the window with an expression of complete innocence.`,
        `The dockworker laughed. San put the packet in the agreed place and closed the drawer. There was no new reply waiting for them this time.`
      ],
      objective: 'Leave the Chapter 117 letter at the established Widow’s Watch correspondence point.',
      choices: [
        ['🪨 Thank the waystation keeper', 'Aisyah stops on the way down the ridge. (+3 Fair Tide Mood.)', { mood: 3 }],
        ['✉️ Leave the packet in the agreed place', 'San closes the drawer. (+3 Fair Tide Mood.)', { mood: 3 }],
        ['🥄 Say nothing about the spoons', 'Joel looks out of the window with complete innocence. (+3 rope in the hold.)', { goods: { rope: 3 } }]
      ],
      result: 'The reply from the Boundary Watch is left in the upstairs drawer at Widow’s Watch. No answer has come back yet.',
      chronicle: ['San leaves the Fair Tide reply in the drawer at Widow’s Watch. There is no new reply waiting this time.', '✉️'],
      charts: 'The reply to Fair Tide is left in the Widow’s Watch drawer.' },
    { id: 123, title: 'A Shield in the Woods', place: 'db_the_widow_s_watch', where: '📖 Interlude · The original Daybreak, after Journal Chapter 3',
      focus: 'Reader-only: the original San and Joel leave the woods together.',
      scene: [
        `The path out of the Whispering Woods was wet from the previous rain. San had found Joel among the old stone walls, wearing armour neither of them would have expected to own in Brunei.`,
        `He walked ahead where the undergrowth was thick, checking that the branches would not catch her robes. Soel followed between them, pausing whenever something moved in the grass.`,
        `At a ruined arch, Joel stopped to wait for her.`,
        `San looked at the shield on his arm. “That looks heavy.”`,
        `“It is.”`,
        `He took her hand with the one that was free. Together they followed the path beyond the arch.`
      ],
      objective: 'Witness the original San and Joel continuing together.',
      noChoices: true,
      result: 'A look at the original Daybreak side. The Crimson Tide expedition is not there, and nothing about your crew changes.' },
    { id: 124, title: 'A Sister on the Road', place: 'db_the_widow_s_watch', where: '📖 Interlude · The original Daybreak, after Journal Chapter 4',
      focus: 'Reader-only: the original Aisyah finds her sister.',
      scene: [
        `Aisyah had found them. She now sat on a fallen stone wall, cleaning the mud from one of her daggers while San tried to explain which direction they had come from.`,
        `“You went through the woods twice?” Aisyah asked.`,
        `“Once in each direction,” San said.`,
        `“That's twice.”`,
        `Joel looked away, smiling. Soel rubbed against Aisyah’s boot and she reached down to scratch his head.`,
        `The three of them shared what food they had before setting out again. San was grateful to have her sister beside her. There were still people they had not found.`
      ],
      objective: 'Witness the reunion of the original Daybreak sisters.',
      noChoices: true,
      result: 'A look at the original Daybreak side. The Crimson Tide expedition is not there, and nothing about your crew changes.' },
    { id: 125, title: 'Inland Again', place: 'db_silver_inlet', where: '⚓ The Silver Inlet · Aboard the Crimson Tide',
      focus: 'Varel’s readings lie beside the old charts, and a woodland path runs inland from a familiar road.',
      scene: [
        `Back aboard the Crimson Tide at the established anchorage, San laid Varel’s copied observations beside the charts the crew had made on their first journey into Aethon.`,
        `Renn pointed out a woodland path that ran inland from a familiar road. Neither set of notes covered its full length.`,
        `“The ship can stay here,” Joel said. “We can look at it on foot.”`,
        `Aisyah checked their provisions. Senedra went ahead as far as the first fork, where she found a trail recently cleared by local travellers.`,
        `San folded the chart along the known road rather than the blank space beyond it.`,
        `“Let's see where it takes us.”`
      ],
      objective: 'Chart the entrance to the inland woodland trail.',
      choices: [
        ['🗺️ Lay Varel’s readings beside the charts', 'Neither set of notes covers the path’s full length. (+3 handmade paper in the hold.)', { goods: { handmade_paper: 3 } }],
        ['🥾 Leave the ship and look at it on foot', 'The ship can stay at the anchorage. (+3 Fair Tide Mood.)', { mood: 3 }],
        ['🍞 Check the provisions', 'Aisyah counts what they have. (+3 Fair Tide Mood.)', { mood: 3 }]
      ],
      result: 'The entrance to the inland woodland trail is charted.',
      chronicle: ['Back at the inlet, San lays Varel’s readings beside the first charts, and Renn finds a woodland path inland that neither set of notes covers.', '🌲'],
      charts: 'The woodland trail is charted.' },
    { id: 126, title: 'More Than Three', place: 'db_the_woodland_trail', where: '📖 Interlude · The original Daybreak, after Journal Chapters 6 and 7',
      focus: 'Reader-only: more cups around the original family’s fire.',
      scene: [
        `By the time San’s family next rested together, there were more cups around their fire. Eliz was with them now. A soft light lingered around her fingers as she checked a small scrape on Joel’s hand.`,
        `Mezstorm sat a little farther from the flames. A spark escaped his sleeve when he reached for his tea.`,
        `San moved the spare cup away from the edge of the stone.`,
        `“You can put it here.”`,
        `He did. Eliz finished tending Joel’s hand, and Aisyah passed a piece of bread across the fire. Soel settled between the two sisters.`,
        `They still had a great deal to work out, but for this evening there was a place for each of them.`
      ],
      objective: 'Witness the growing original Daybreak party.',
      noChoices: true,
      result: 'A look at the original Daybreak side. The Crimson Tide expedition is not there, and nothing about your crew changes.' },
    { id: 127, title: 'A Road Someone Uses', place: 'db_the_woodland_trail', where: '🌲 The Woodland Trail · The mended fence',
      focus: 'A repaired fence, and a carrier who knows the old crossing.',
      scene: [
        `Senedra found a repaired fence at the edge of the trees. The fresh cord on its gate suggested that someone still cared whether the animals got through.`,
        `A carrier was resting nearby with a basket at his feet. He told them the path led to an old crossing used by woodcutters, pilgrims and people travelling between settlements.`,
        `“Anyone can use it?” Aisyah asked.`,
        `“If the river lets you.”`,
        `He showed her where a side path kept clear of the muddy bank. San asked whether there was somewhere they could refill their water before continuing.`,
        `The carrier pointed towards the sound of a stream. Soel was already looking in that direction.`
      ],
      objective: 'Locate the woodland crossing and the safe approach to it.',
      choices: [
        ['🧵 Look at the repaired fence', 'Fresh cord on the gate. (+3 rope in the hold.)', { goods: { rope: 3 } }],
        ['🧺 Ask the carrier about the path', 'Woodcutters, pilgrims and people between settlements. (+3 Fair Tide Mood.)', { mood: 3 }],
        ['💧 Follow the sound of the stream', 'Soel is already looking that way. (+3 Fair Tide Mood.)', { mood: 3 }]
      ],
      result: 'The woodland crossing and the safe approach to it are located.',
      chronicle: ['A carrier tells the crew of an old crossing at the end of the trail, and shows Aisyah the side path that keeps clear of the muddy bank.', '🌲'],
      charts: 'The woodland crossing is charted.' },
    { id: 128, title: 'The Family on the Trail', place: 'db_the_woodland_trail', where: '📖 Interlude · The original Daybreak, after Journal Chapter 11',
      focus: 'Reader-only: the original family travels together.',
      scene: [
        `Senedra returned from the trees and told the others where the trail narrowed. Zaki shifted the heaviest pack onto his shoulder before following her.`,
        `They were both with the group now. Eliz walked near Aisyah, and Mezstorm paused to study a faint movement of magic in the air before catching up.`,
        `Joel noticed that San had stopped beside a patch of silver grass.`,
        `“Something wrong?”`,
        `She shook her head. “I was just counting.”`,
        `Ahead of them walked the people they had been searching for. At her feet, Soel was already impatient to move on.`
      ],
      objective: 'Witness the original family travelling together after its established reunions.',
      noChoices: true,
      result: 'A look at the original Daybreak side. The Crimson Tide expedition is not there, and nothing about your crew changes.' },
    { id: 129, title: 'Two Cats at the Stream', place: 'db_the_woodland_crossing', where: '🌊 The Woodland Crossing · The stream',
      focus: 'Two cats stop at the same moment on opposite banks.',
      scene: [
        `Soel stopped beside the stream. On the opposite bank, a grey-and-white cat with amber eyes had stopped at exactly the same moment.`,
        `San crouched beside her familiar. The other cat watched them without moving.`,
        `“That's unusual,” Renn said, closing his notebook.`,
        `A woman in midnight-blue robes emerged from the trees and called to the cat across the stream.`,
        `“Soel?”`,
        `DCT San looked up. The woman did too. Behind her, a dark-haired man in plate armour stepped into view.`,
        `Joel lowered the water flask he had been holding. For a moment nobody on either bank knew quite what to say.`
      ],
      objective: 'Approach the unfamiliar travellers at the stream.',
      choices: [
        ['🐈 Watch the other cat', 'It does not move. (+3 Fair Tide Mood.)', { mood: 3 }],
        ['📓 Close the notebook', 'Renn: “That’s unusual.” (+3 Fair Tide Mood.)', { mood: 3 }],
        ['🤝 Go to meet the travellers', 'Nobody on either bank knows quite what to say. (+3 Fair Tide Mood.)', { mood: 3 }]
      ],
      result: 'The crew approach the unfamiliar travellers at the stream.',
      chronicle: ['At the stream, a grey-and-white cat stops at the same moment as Soel, and a woman in midnight-blue robes calls it across the water.', '🐈'] },
    { id: 130, title: 'The Same Names', place: 'db_the_woodland_crossing', where: '🌊 The Woodland Crossing · The stepping stones',
      focus: 'The two Sans and the two Joels introduce themselves by the same names.',
      scene: [
        `The armoured man crossed first, using the broad stones near the bank. He kept his shield lowered. Joel stepped forward to meet him, leaving room for the others behind him.`,
        `“Joel,” the man introduced himself.`,
        `DCT Joel took a moment before answering. “So am I.”`,
        `The two women looked at one another. Their robes were different, but their faces were familiar in a way neither could explain away.`,
        `“San,” said the woman from the woods.`,
        `“Yes,” the captain replied. “That's my name too.”`,
        `Aisyah came up behind her sister, then stopped when a short-haired woman in dark green stepped out on the other bank.`
      ],
      objective: 'Introduce the two groups and confirm their shared names.',
      choices: [
        ['🛡️ Step forward to meet him', 'Joel leaves room for the others behind him. (+3 Fair Tide Mood.)', { mood: 3 }],
        ['🧭 Give her name too', '“That’s my name too.” (+3 Fair Tide Mood.)', { mood: 3 }],
        ['👭 Stand behind her sister', 'Aisyah stops when the other bank answers. (+3 Fair Tide Mood.)', { mood: 3 }]
      ],
      result: 'The two groups are introduced, and their shared names are confirmed.',
      chronicle: ['The armoured man crosses first and says his name is Joel. So does DCT’s first mate. The two Sans say the same of each other.', '🤝'] },
    { id: 131, title: 'Sisters Twice Over', place: 'db_the_woodland_crossing', where: '🌊 The Woodland Crossing · The rest clearing',
      focus: 'Two Aisyahs, sitting opposite each other, check the exits at the same time.',
      scene: [
        `Aisyah found herself sitting opposite a woman who introduced herself with her own name. The other Aisyah had short dark hair, two daggers and a familiar way of checking the exits before sitting down.`,
        `“She's always doing that,” DCT San told Joel.`,
        `Both Aisyahs turned towards her.`,
        `“So are you,” they said almost together.`,
        `The silence broke. One of them laughed first; the other followed a moment later.`,
        c => { const who = [c.E ? 'Eliz' : '', 'Senedra', c.Z ? 'Zaki' : ''].filter(Boolean); const names = who.length === 1 ? who[0] : who.slice(0, -1).join(', ') + ' and ' + who[who.length - 1]; return names + (who.length === 1 ? ' made her introduction in her own time. ' : ' made their introductions in their own time. ') + `The original Daybreak party's male Mezstorm remained with his own group. None of the travellers mistook the gathering for a recruitment ceremony.`; }
      ],
      objective: 'Meet the counterpart family members without changing either party.',
      choices: [
        ['🗡️ Sit opposite the other Aisyah', 'Two daggers, and a familiar way of checking the exits. (+3 Fair Tide Mood.)', { mood: 3 }],
        ['😄 Laugh first', 'The other follows a moment later. (+3 Fair Tide Mood.)', { mood: 3 }],
        ['🍵 Let the introductions take their time', 'Nobody mistakes it for a recruitment ceremony. (+3 Fair Tide Mood.)', { mood: 3 }]
      ],
      result: 'The two groups meet, and neither party changes.',
      chronicle: ['Two Aisyahs sit opposite each other in the clearing, and the others make their introductions in their own time.', '👭'] },
    { id: 132, title: 'A Place We Both Remember', place: 'db_the_woodland_crossing', where: '🌊 The Woodland Crossing · The clearing',
      focus: 'The two groups compare what they remember of home.',
      scene: [
        `The original San drew a simple outline of a road she remembered from Brunei. DCT San recognized the name she wrote beside it.`,
        `Joel listened as his counterpart spoke of the life he had lived before arriving in Aethon. Some things sounded familiar. Other details did not fit the life DCT Joel and San had recovered from their memories.`,
        `“Maybe we came from different versions of home,” the captain said.`,
        `Renn wrote the suggestion down as a possibility, not a conclusion. Erynn asked whether the other group had ever heard of Veyren or Fair Tide.`,
        `They had not.`,
        `The two groups were standing in the same clearing, yet had taken very different roads to reach it.`
      ],
      objective: 'Compare the two groups\' memories and record the parallel-origin hypothesis.',
      choices: [
        ['🗺️ Look at the outline of a road', 'DCT San knows the name beside it. (+3 Fair Tide Mood.)', { mood: 3 }],
        ['📝 Write it down as a possibility', 'Renn records it as a possibility, not a conclusion. (+3 handmade paper in the hold.)', { goods: { handmade_paper: 3 } }],
        ['❓ Ask about Veyren and Fair Tide', 'They have not heard of either. (+3 Fair Tide Mood.)', { mood: 3 }]
      ],
      result: 'The two groups compare their memories, and the parallel-origin possibility is recorded.',
      chronicle: ['The two groups compare memories of home, and Renn writes down that they may have come from different versions of it.', '📝'] },
    { id: 133, title: 'The Crossing Beyond the Trees', place: 'db_the_woodland_crossing', where: '🌊 The Woodland Crossing · The approach',
      focus: 'Part of the old crossing has collapsed, and something is moving beneath the broken stones.',
      scene: [
        `Senedra and her counterpart returned from the river with matching reports. Part of the old crossing had collapsed, and a fallen branch lay wedged against the remaining supports.`,
        `A pair of local carriers waited on the path with supplies. They had been told not to go near the water because something had begun moving beneath the broken stones.`,
        `Both groups went to look. Aisyah asked the carriers to stay on the higher bank while the crew assessed the route.`,
        `Joel noticed a disturbance in the river. The armoured Joel had noticed it too.`,
        `“Same problem?” the paladin asked.`,
        `“Looks like it.”`
      ],
      objective: 'Survey the damaged woodland crossing and locate the threat.',
      choices: [
        ['🔍 Survey the collapsed supports', 'A fallen branch is wedged against what is left. (+3 rope in the hold.)', { goods: { rope: 3 } }],
        ['🧺 Keep the carriers on the higher bank', 'Aisyah asks them to wait. (+3 Fair Tide Mood.)', { mood: 3 }],
        ['🌊 Watch the disturbance in the river', 'Both Joels have noticed it. (+3 Fair Tide Mood.)', { mood: 3 }]
      ],
      result: 'The damaged crossing is surveyed, and the threat beneath it is located.',
      chronicle: ['Both groups find the old crossing collapsed in part, and something moving beneath the broken stones. The carriers wait on the higher bank.', '🌉'] },
    { id: 134, title: 'Two Shields, One Crossing', place: 'db_the_woodland_crossing', where: '🌊 The Woodland Crossing · The broken span',
      focus: 'A river guardian rises beside the fallen support, and the two groups hold the crossing together.',
      scene: [
        `A river guardian rose beside the fallen support, sending water across the stones. One of the carriers stumbled backwards as the current broke against the bank.`,
        `DCT Joel raised Shield Wall across the exposed approach. On the higher side, the original Joel braced behind his own shield, keeping the waiting travellers clear of the disturbance.`,
        `The two Sans worked on opposite sides of the crossing. The captain drove the guardian away from the damaged support while the original sorceress held its attention with a burst of magic from the bank.`,
        `Senedra called when the last carrier was safely out of reach. The DCT crew forced the guardian away from the crossing and onto the exposed shallows, where it finally stopped attacking.`,
        `The other group stayed with the travellers until the water settled.`
      ],
      objective: 'Defeat the river guardian and protect the travellers at the crossing.',
      fight: { raid: 'db_boss_the_woodland_crossing', label: '⚔️ Face the river guardian', text: 'The river guardian floods the crossing. The original San and Joel fight beside your party for this fight only: they do not join your crew or your roster, and they cannot be called on again.' },
      result: 'The river guardian is driven off the crossing, and the travellers are safe.',
      chronicle: ['Two Joels hold the crossing, two Sans work its banks, and the river guardian is forced onto the shallows. The travellers are safe.', '🛡️'] },
    { id: 135, title: 'A Meal for More Than One Crew', place: 'db_the_woodland_crossing', where: '🌊 The Woodland Crossing · The rest clearing',
      focus: 'Two crews share one meal, and two bowls are claimed at once.',
      scene: [
        `The carriers thanked them and offered what food they could spare. Aisyah combined it with supplies from the Crimson Tide, and the other Aisyah found enough flat stones for everyone to sit on.`,
        `Joel placed two bowls beside the fire. His counterpart reached for one at the same time.`,
        `“That's mine,” they both said.`,
        `San covered her smile with her cup. The original San was laughing too.`,
        `The two Soels had settled at opposite ends of a fallen log. Neither seemed particularly interested in explaining himself to the other. When Eliz set out food, however, both cats appeared at once.`,
        `For a while, there were no questions about worlds or time.`
      ],
      objective: 'Share a meal with the original Daybreak family.',
      choices: [
        ['🍲 Combine the carriers’ food with the ship’s', 'Aisyah adds supplies from the ship. (+3 preserves in the hold.)', { goods: { preserves: 3 } }],
        ['🥣 Take a bowl', '“That’s mine,” they both say. (+3 Fair Tide Mood.)', { mood: 3 }],
        ['🐈 Set out food for both cats', 'Both appear at once. (+3 Fair Tide Mood.)', { mood: 3 }]
      ],
      result: 'The carriers are thanked, and the two crews share a meal.',
      chronicle: ['The carriers thank the two groups and share what food they can spare. For a while there are no questions about worlds or time.', '🍲'] },
    { id: 136, title: 'The Letter We Sent Home', place: 'db_the_woodland_crossing', where: '🌊 The Woodland Crossing · By the fire',
      focus: 'San tells her counterpart about Fair Tide and the twins.',
      scene: [
        `The original San asked what Fair Tide was like. DCT San described the harbour, their house and the way the crew kept finding excuses to expand the workshop.`,
        `Joel added that their twins, Vaeren and Joelle, would probably ask for a full account of the journey before breakfast.`,
        `“Twins?” the other San asked.`,
        `The captain smiled. She told them about the drawings the children had sent and the two spoons Joel had drawn in reply.`,
        `The original Joel glanced at the woman beside him. Neither of them had a child together at this point in their own journey.`,
        `“Sounds like a good reason to get home,” he said.`,
        `“It is,” DCT Joel replied.`
      ],
      objective: 'Share the story of Fair Tide and the twins with the Daybreak counterparts.',
      choices: [
        ['🏠 Describe the harbour and the house', 'The workshop keeps getting bigger. (+3 Fair Tide Mood.)', { mood: 3 }],
        ['👧 Tell them about the children’s drawings', 'Two spoons drawn in reply. (+3 handmade paper in the hold.)', { goods: { handmade_paper: 3 } }],
        ['💬 Say it is a good reason to get home', '“It is,” Joel says. (+3 Fair Tide Mood.)', { mood: 3 }]
      ],
      result: 'The story of Fair Tide and the twins is shared with the Daybreak counterparts.',
      chronicle: ['San tells her counterpart about Fair Tide, the twins and the two spoons, and the other Joel says it sounds like a good reason to get home.', '🥄'] },
    { id: 137, title: 'What a Shield Carries', place: 'db_the_woodland_crossing', where: '🌊 The Woodland Crossing · The equipment',
      focus: 'Two shields, set side by side. They are not the same shield.',
      scene: [
        `The original Joel had been looking at the round shield among the Crimson Tide equipment. DCT Joel took it out and set it where they could both examine it.`,
        `Its crimson face carried the golden compass, the sailing ship and the words Daybreak and Crimson Tide.`,
        `The paladin turned his own shield so the other man could see its heraldic face.`,
        `“Not the same shield,” he said.`,
        `“No. This one helped us find our way here.”`,
        `Renn waited while they examined the two pieces, then recorded their differences. Nothing in the original paladin’s shield answered the old Crimson Tide crest.`,
        `Both men picked up their own shields when they were finished.`
      ],
      objective: 'Document the distinct shields without transferring either artifact.',
      choices: [
        ['🛡️ Set the crimson shield where both can see', 'The golden compass, the ship and the old words. (+3 Fair Tide Mood.)', { mood: 3 }],
        ['📝 Record the differences', 'Renn waits, then writes. (+3 handmade paper in the hold.)', { goods: { handmade_paper: 3 } }],
        ['🤝 Pick up their own shields again', 'Neither artifact changes hands. (+3 Fair Tide Mood.)', { mood: 3 }]
      ],
      result: 'The two shields are documented, and neither artifact changes hands.',
      chronicle: ['Two Joels compare their shields. They are not the same, and each takes his own back.', '🛡️'] },
    { id: 138, title: 'The Life We Chose', place: 'db_the_woodland_crossing', where: '🌊 The Woodland Crossing · A little way from the others',
      focus: 'The two couples walk a little way from the others, and talk about how they found each other.',
      scene: [
        `The two couples walked a little way from the others. The original San asked how the captain and her first mate had found one another in Veyren.`,
        `“Neither of us remembered much at first,” DCT San said. “But we got to know each other again.”`,
        `The original Joel listened quietly. His own San had known him when he found her in Aethon.`,
        `“So you chose each other twice,” she said.`,
        `DCT Joel smiled. “I suppose we did.”`,
        `The captain did not tell her counterpart what her future ought to be. Their lives had already proved that the same people could arrive at different places by different roads.`
      ],
      objective: 'Learn how the two couples\' relationships developed differently.',
      choices: [
        ['🚶 Walk a little way from the others', 'The two couples talk alone. (+3 Fair Tide Mood.)', { mood: 3 }],
        ['💬 “So you chose each other twice.”', 'Joel smiles. “I suppose we did.” (+3 Fair Tide Mood.)', { mood: 3 }],
        ['🌅 Do not tell her what her future ought to be', 'The same people can arrive at different places. (+3 Fair Tide Mood.)', { mood: 3 }]
      ],
      result: 'The two couples talk about how their lives went, and neither tells the other what to do.',
      chronicle: ['The two couples walk a little way from the others, and the captain does not tell her counterpart what her future ought to be.', '🌅'] },
    { id: 139, title: 'Roads We Can Leave Open', place: 'db_the_woodland_crossing', where: '🌊 The Woodland Crossing · The route exchange',
      focus: 'Two sets of routes are exchanged, and the clearing is marked as a place to return to.',
      scene: [
        `Renn drew the crossing and the safe approaches onto two separate sheets. The original group had travelled farther along one of the inland paths than the Crimson Tide expedition had.`,
        `Senedra and her counterpart compared what they had actually seen. Where neither could confirm a road, they left the paper blank.`,
        `Aisyah passed one of the copies to the other Aisyah. “If you have to come back this way, at least you won't be starting from nothing.”`,
        `Erynn kept Varel’s private observations separate from the route exchange. The original group had its own questions to answer, and he was not going to supply answers he could not place in time.`,
        `San marked the clearing as a returnable stop on the DCT chart.`
      ],
      objective: 'Exchange verified local routes and register the shared clearing.',
      choices: [
        ['🗺️ Draw the crossing onto two sheets', 'Renn copies the safe approaches. (+3 handmade paper in the hold.)', { goods: { handmade_paper: 3 } }],
        ['📄 Leave unconfirmed roads blank', 'Where neither could confirm a road. (+3 handmade paper in the hold.)', { goods: { handmade_paper: 3 } }],
        ['📍 Mark the clearing as a returnable stop', 'On the Crimson Tide chart. (+3 Fair Tide Mood.)', { mood: 3 }]
      ],
      result: 'Verified local routes are exchanged, and the clearing is a rest and resupply stop. An optional route test with the other party is open in the Daybreak tab until you part.',
      chronicle: ['The two groups exchange the routes they have verified and leave the rest blank. San marks the clearing as a stop to return to.', '📍'],
      charts: 'The woodland clearing is now a rest and resupply stop.' },
    { id: 140, title: 'The Other Road', place: 'db_the_woodland_crossing', where: '🌊 The Woodland Crossing · The woodland fork',
      focus: 'The two parties set out in different directions beneath the same sky.',
      scene: [
        `At the fork, the original party turned towards the road it had intended to follow before reaching the stream. The Crimson Tide expedition’s return path ran the other way, towards the familiar inlet.`,
        `The original Aisyah waved to her counterpart. Zaki adjusted his pack, and Eliz called Soel away from a patch of grass. The two cats paused to watch one another before following their own families.`,
        `The original Joel stood beside San in his dark armour. DCT Joel stood beside his captain, his crimson scarf moving in the wind.`,
        `“Perhaps we'll meet again,” the original San said.`,
        `“I'd like that,” the captain replied.`,
        `The two parties set out in different directions beneath the same sky. San left the crossing on the chart. Their exploration of Aethon was not finished yet.`
      ],
      objective: 'Complete the encounter with the original Daybreak party and return towards the established inlet.',
      choices: [
        ['👋 Wave to the other Aisyah', 'Zaki adjusts his pack, and Eliz calls Soel away. (+3 Fair Tide Mood.)', { mood: 3 }],
        ['🐈 Watch the two cats part', 'They follow their own families. (+3 Fair Tide Mood.)', { mood: 3 }],
        ['🧭 Leave the crossing on the chart', 'The exploration of Aethon is not finished. (+3 handmade paper in the hold.)', { goods: { handmade_paper: 3 } }]
      ],
      result: 'The original party goes its own way, and the Crimson Tide expedition turns back towards the inlet. The next crossover chapter is open.',
      chronicle: ['At the woodland fork the two parties part, with a hope to meet again. San leaves the crossing on the chart.', '🌲'] },
    { id: 141, title: 'Back to the Crimson Tide', place: 'db_silver_inlet', where: '⚓ The Silver Inlet · Aboard the Crimson Tide',
      focus: 'The crew come back to the inlet and the ship with a route that leads farther inland than they have been.',
      scene: [
        `By the time the trees opened onto the inlet, the tide had turned. The Crimson Tide lay where they had left her, her red sails furled above the quiet water.`,
        `Senedra went ahead to check the landing. Aisyah followed with the provisions ledger tucked beneath her arm. Joel carried the old shield aboard and set it down beside the chart table.`,
        `San unfolded the route they had exchanged with the other family. There were two sets of familiar names in Renn's notes now, and a road leading farther inland than they had travelled.`,
        `“Strange, isn't it?” Joel said. “Leaving ourselves behind.”`,
        `San smiled. “They have their own road.”`,
        `Soel made straight for his usual place aboard the ship. Renn began unloading the notebooks before the evening damp could reach them.`
      ],
      objective: 'Return to the Crimson Tide at the established inlet.',
      choices: [
        ['🛡️ Set the old shield beside the chart table', 'Joel carries it aboard. (+3 Fair Tide Mood.)', { mood: 3 }],
        ['📜 Unfold the route exchanged with the other family', 'Two sets of familiar names in Renn’s notes. (+3 handmade paper in the hold.)', { goods: { handmade_paper: 3 } }],
        ['🐈 Let Soel take his usual place', 'He makes straight for it. (+3 Fair Tide Mood.)', { mood: 3 }]
      ],
      result: 'The crew are back aboard at the inlet, and the exchanged route is on the chart table.',
      chronicle: ['The crew return to the inlet and the ship. San unfolds the route exchanged with the other family, and Joel sets the old shield beside the chart table.', '⚓'] },
    { id: 142, title: 'Everything We Learned', place: 'db_silver_inlet', where: '🧭 The Silver Inlet · The chart room',
      focus: 'Renn and Erynn set out the evidence and name three questions that are still open.',
      scene: [
        `Renn spread the observations across the chart table. He set the rubbings from the Catacombs beside the terrace impressions and Varel's dated records. Erynn placed the accounts of the other family in a separate folder.`,
        `“Three questions,” Renn said. “Where the objects came from, why the shield gave us a bearing, and how both families ended up in Aethon.”`,
        `“And we haven't answered all three,” Erynn replied.`,
        `San asked them to mark what they could prove. Aisyah began a second list for the places where they might find more evidence on another journey.`,
        `Joel looked at the growing pile of paper. “The twins are going to ask what all this means.”`,
        `“Then we'll have to explain it properly,” San said.`
      ],
      objective: 'Consolidate the expedition\'s research into verified findings and unresolved questions.',
      choices: [
        ['🗂️ Keep the other family’s accounts in a separate folder', 'Erynn’s folder. (+3 Fair Tide Mood.)', { mood: 3 }],
        ['✅ Mark what can be proved', 'San asks them to. (+3 handmade paper in the hold.)', { goods: { handmade_paper: 3 } }],
        ['📝 Start a list of places with more to find', 'Aisyah’s second list. (+3 Fair Tide Mood.)', { mood: 3 }]
      ],
      result: 'The expedition’s research is consolidated into verified findings and unresolved questions.',
      chronicle: ['Renn and Erynn lay out the expedition’s research and mark what can be proved. Three questions are still open.', '📚'] },
    { id: 143, title: 'The Mark We Followed', place: 'db_silver_inlet', where: '🧭 The Silver Inlet · The chart room',
      focus: 'The shield and the pendants lie side by side, and the research stops where the evidence does.',
      scene: [
        `Joel laid the round shield on a folded cloth. San and Joel placed their matching blue pendants beside it, taking care not to scratch the stones against the metal.`,
        `Renn compared the recurring mark on the old rubbings with the corresponding details in the terrace impressions. The familiar stroke and divided circle appeared in more than one record. Other parts of the designs differed.`,
        `“Related work,” Renn said. “That is still as far as I would go.”`,
        `San turned her pendant in the light. Neither stone responded to the shield.`,
        `“Then we won't make it say more than it does.”`,
        `Erynn suggested checking the old waystation record once more before they left the coast. San agreed to one final visit to the boundary station along their known route.`
      ],
      objective: 'Compare the matching pendants, shield and existing artifact records.',
      choices: [
        ['🔍 Compare the recurring mark', 'Related work, and no further. (+3 handmade paper in the hold.)', { goods: { handmade_paper: 3 } }],
        ['💎 Hold the pendant to the light', 'Neither stone responds to the shield. (+3 Fair Tide Mood.)', { mood: 3 }],
        ['🗺️ Plan one last visit along the known route', 'To the boundary station. (+3 Fair Tide Mood.)', { mood: 3 }]
      ],
      result: 'The pendants, the shield and the artifact records are compared, and nothing is made to say more than it does.',
      chronicle: ['Renn compares the recurring mark across the records. It is related work, and as far as he will go. Neither pendant answers the shield.', '🔍'] },
    { id: 144, title: 'A Familiar Inscription', place: 'db_the_ridge_waystation', where: '🪨 The Ridge Waystation · The carved stone',
      focus: 'A worn line beside the familiar mark is easier to see in the afternoon light.',
      scene: [
        `The waystation keeper recognized Aisyah when she returned. Erynn asked permission to examine the old carved stone they had passed on their earlier survey.`,
        `In the angled afternoon light, a worn line beside the familiar mark was easier to see. Renn compared it with the earlier rubbing. It was not a full name, but the spacing and shape of the marks resembled part of the terrace record.`,
        `“Someone here knew the same way of marking their work,” he said.`,
        `“Can you tell who?” San asked.`,
        `“Not from this.”`,
        `He made a new rubbing and labelled its location. Erynn noted which portions were readable and which had been lost to weather. They thanked the keeper and continued up the ridge, leaving the stone where it belonged.`
      ],
      objective: 'Record the surviving inscription and add it to the artifact evidence.',
      choices: [
        ['🪨 Greet the keeper', 'She recognizes Aisyah. (+3 Fair Tide Mood.)', { mood: 3 }],
        ['🖋️ Take a new rubbing', 'Renn labels its location. (+3 handmade paper in the hold.)', { goods: { handmade_paper: 3 } }],
        ['📝 Note what the weather has taken', 'Erynn marks the readable portions. (+3 Fair Tide Mood.)', { mood: 3 }]
      ],
      result: 'The surviving inscription is recorded and added to the artifact evidence. It names no maker.',
      chronicle: ['At the waystation, Renn takes a rubbing of a worn line beside the familiar mark. It resembles part of the terrace record, and names no one.', '🪨'] },
    { id: 145, title: 'The Watcher\'s Last Reading', place: 'db_the_boundary_watch', where: '🔭 The Boundary Watch · Varel’s desk',
      focus: 'Varel opens a fresh page, and says to bring him a better question.',
      scene: [
        `Varel was at his desk when they reached the station. The wooden sighting frame still faced the distant horizon.`,
        `He opened the observation book to a fresh page. There had been another brief displacement of the light since their last visit, but it had faded before he could establish a destination.`,
        `Renn copied the reading. Erynn checked the date against the earlier entries and asked whether Varel intended to remain at the station.`,
        `“For as long as the readings are worth keeping.”`,
        `San told him they were preparing to return home.`,
        `Varel closed the book. “Then bring me a better question when you come back.”`,
        `Erynn smiled at that. He had more questions than he could safely ask, but there was no need to ask them all today.`
      ],
      objective: 'Collect Varel\'s latest observation and complete the first boundary survey.',
      choices: [
        ['📖 Copy the latest reading', 'Another brief displacement, gone before a destination. (+3 handmade paper in the hold.)', { goods: { handmade_paper: 3 } }],
        ['📅 Check the date against the earlier entries', 'Erynn does. (+3 Fair Tide Mood.)', { mood: 3 }],
        ['🤝 Tell him they are going home', '“Bring me a better question when you come back.” (+3 Fair Tide Mood.)', { mood: 3 }]
      ],
      result: 'Varel’s latest observation is collected, and the first boundary survey is complete.',
      chronicle: ['Varel records one more brief displacement of the light, and asks San to bring him a better question when they come back.', '🔭'] },
    { id: 146, title: 'The Unfinished Map', place: 'db_the_boundary_watch', where: '⛰️ The Boundary Watch · The ridge overlooking Aethon',
      focus: 'The known roads are marked, and the rest of the map is left blank.',
      scene: [
        `Before descending, Senedra took one more look at the roads beyond the ridge. The route towards the woodland crossing was clear in places, but the hills beyond it disappeared into the distance.`,
        `Renn spread the chart over a flat stone. Aisyah checked the list of settlements, rest stops and people who had helped them. Erynn kept the uncertain routes separate from the verified ones.`,
        `Joel pointed at the blank portion beyond the inland trail. “We haven't been there.”`,
        `“No,” San said. “Not yet.”`,
        `She marked the known landing and left the rest of the paper untouched. The other family might have travelled much farther by the time they returned. They would discover that for themselves, when the time came.`,
        `The crew took the familiar road back towards the inlet.`
      ],
      objective: 'Register verified return locations and preserve unexplored routes for a future expedition.',
      choices: [
        ['⛰️ Look at the roads beyond the ridge', 'Clear in places, then lost in the distance. (+3 Fair Tide Mood.)', { mood: 3 }],
        ['✅ List the places and people who helped', 'Aisyah’s list. (+3 handmade paper in the hold.)', { goods: { handmade_paper: 3 } }],
        ['📍 Mark the known landing and leave the rest', '“No. Not yet.” (+3 Fair Tide Mood.)', { mood: 3 }]
      ],
      result: 'The verified return locations are registered, and the unexplored routes are kept for a future expedition.',
      chronicle: ['From the ridge, San marks the known landing and leaves the rest of the map untouched. The crew take the familiar road back to the inlet.', '🗺️'] },
    { id: 147, title: 'A Bearing Restored', place: 'db_silver_inlet', where: '⚓ The Silver Inlet · On deck',
      focus: 'A thread of light finds the groove in the shield and settles on the way home.',
      scene: [
        `Joel brought the old shield onto the deck as Renn prepared the same bearing checks they had used before the first crossing. Erynn compared the readings with their departure records from Fair Tide.`,
        `A fine thread of light appeared along the familiar groove. It slipped towards the edge as Joel turned the shield, then steadied.`,
        `“Hold it there,” Renn said.`,
        `San watched the reading settle. The bearing was consistent with their recorded homeward route, but Renn repeated the measurement before trusting it.`,
        `“Fair Tide?” Joel asked.`,
        `“That's the route we're testing,” Erynn answered.`,
        `Aisyah secured the research cases while Senedra checked the water outside the inlet. San authorized the return preparations. The shield had given them a useful bearing again; it had not told them who made it.`
      ],
      objective: 'Confirm the homeward bearing and prepare the existing Horizon Engine return route.',
      choices: [
        ['🛡️ Hold the shield steady', 'The thread slips, then steadies. (+3 Fair Tide Mood.)', { mood: 3 }],
        ['📏 Repeat the measurement', 'Renn does not trust it the first time. (+3 handmade paper in the hold.)', { goods: { handmade_paper: 3 } }],
        ['📦 Secure the research cases', 'Aisyah does. (+3 rope in the hold.)', { goods: { rope: 3 } }]
      ],
      result: 'The homeward bearing is confirmed, and the return is ready.',
      chronicle: ['Joel holds the shield on deck, and a thread of light settles in the groove. Renn repeats the measurement before San authorizes the return.', '🧭'] },
    { id: 148, title: 'Across the Horizon', place: 'db_silver_inlet', where: '🌊 The Silver Inlet · The crossing home',
      focus: 'The Crimson Tide clears the inlet, and a familiar coastline appears beyond the bow.',
      scene: [
        `The Crimson Tide cleared the inlet before San gave the signal for the crossing. Renn watched the bearing while Erynn monitored the established Horizon Engine route. Joel kept the old shield steady until the passage was confirmed.`,
        `For a moment, the sea ahead seemed to carry two different horizons. Then the wooded Aethon headlands slipped from view.`,
        `A familiar coastline appeared beyond the bow. Senedra recognized the approach to Fair Tide and called the bearing from her lookout.`,
        `Aisyah let out a long breath. Soel rose from his place on the deck and stretched.`,
        `“Home,” Joel said.`,
        `San took his hand. Behind them lay a road they now knew how to find again. Ahead lay the harbour they had built together.`
      ],
      objective: 'Complete the homeward crossing to Veyren and retain the verified Aethon voyage route.',
      choices: [
        ['🌊 Give the signal for the crossing', 'San does. (+3 Fair Tide Mood.)', { mood: 3 }],
        ['🛡️ Keep the shield steady', 'Joel holds it until the passage is confirmed. (+3 Fair Tide Mood.)', { mood: 3 }],
        ['🔭 Call the bearing from the lookout', 'Senedra recognizes the approach. (+3 Fair Tide Mood.)', { mood: 3 }]
      ],
      result: 'The crossing home is made, in the story. Sail home to Fair Tide with Voyage to read the homecoming. Aethon stays open to return to.',
      chronicle: ['The Crimson Tide crosses home. Senedra recognizes the approach to Fair Tide, and Joel says: “Home.”', '🌅'],
      charts: 'The way home is confirmed. Sail home with Voyage to read the homecoming at Fair Tide.' },
    { id: 149, title: 'The Harbour Waiting', place: 'fair_tide', where: '⚓ Fair Tide · The quay',
      focus: 'Joy, Vaeren and Joelle are waiting on the quay.',
      scene: [
        `The Crimson Tide came alongside the familiar quay. Joy was there with Vaeren and Joelle, waiting for the gangplank to be lowered safely.`,
        `San barely had time to put down her bag before both children reached her. Joel crouched to greet them, laughing as they tried to ask their questions over one another.`,
        `“Did you get our drawing?” one of them asked.`,
        `“We did,” San said. “And your father sent you a drawing of his own.”`,
        `Joel held up two fingers. “Two very good spoons.”`,
        `Joy smiled as Soel trotted past them towards home. Aisyah began arranging the unloading while Renn and Erynn carried the research cases towards the workshop.`,
        `For the moment, San and Joel stayed with their children.`
      ],
      objective: 'Reunite with the twins at Fair Tide and deliver the expedition\'s research to the workshop.',
      choices: [
        ['🤗 Greet the twins', 'They ask their questions over one another. (+3 Fair Tide Mood.)', { mood: 3 }],
        ['🥄 Hold up two fingers', '“Two very good spoons.” (+3 Fair Tide Mood.)', { mood: 3 }],
        ['📦 Carry the research cases to the workshop', 'Renn and Erynn do. (+3 handmade paper in the hold.)', { goods: { handmade_paper: 3 } }]
      ],
      result: 'San and Joel are home with the twins, and the research is on its way to the workshop.',
      chronicle: ['The Crimson Tide comes alongside the quay. Joy waits with Vaeren and Joelle, and San and Joel stay with their children.', '🏠'] },
    { id: 150, title: 'Until Daybreak Again', place: 'fair_tide', where: '🏠 Fair Tide · The workshop and the harbour',
      focus: 'The research is filed, the shield is kept where it can be found, and San looks out over the harbour with Joel.',
      scene: [
        `The research had been filed by the time San and Joel returned to the workshop. Renn showed them the completed record of the first expedition, with the unanswered questions preserved alongside the findings.`,
        `Erynn placed the Aethon chart with the other verified inter-world routes. The woodland crossing was marked, as was Varel's station. The rest of the inland map remained open.`,
        `“Should we put it away?” Joel asked, looking at the old crimson shield.`,
        `San shook her head. “Keep it somewhere we can find it.”`,
        `Later, the two stood at the harbour overlooking the Crimson Tide. The twins were home, their crew was safe, and the road to Aethon had not been lost.`,
        `Somewhere beyond that horizon, another San and Joel were following a journey of their own.`,
        `San slipped her hand into Joel's.`,
        `“Until next time.”`
      ],
      objective: 'Complete the first DMCT expedition and make the established Bridge continuation available.',
      choices: [
        ['📁 Read the record of the first expedition', 'The unanswered questions are kept beside the findings. (+3 handmade paper in the hold.)', { goods: { handmade_paper: 3 } }],
        ['🛡️ Keep the shield somewhere it can be found', '“Keep it somewhere we can find it.” (+3 Fair Tide Mood.)', { mood: 3 }],
        ['🌅 Look out over the harbour', '“Until next time.” (+3 Fair Tide Mood.)', { mood: 3 }]
      ],
      result: 'The first expedition is complete. The Bridge and Crimson Horizon continue as they were, and Aethon stays open to return to.',
      chronicle: ['San and Joel look out over the harbour. The twins are home, the crew is safe, and the road to Aethon has not been lost.', '🌅'],
      charts: 'The first expedition is complete.' },

    // ---- The second expedition, Part I: The Window Between Worlds (chapters 151 to 170). Text scenes only: no chapter art is needed (noArt). ----
    { id: 151, title: 'The Smallest Passengers', place: 'fair_tide', where: '⚓ Fair Tide · Before departure',
      noChoices: true, noArt: true,
      focus: 'Two small travelling bags sit beside the chart of Aethon, and the crew settle who looks after the twins at every halt.',
      scene: [
        `The map of Aethon was back on the chart table. This time, there were also two small travelling bags beside it.`,
        `Joel counted the supplies, then counted the bags again.`,
        `“Are we certain they need all of this?”`,
        `San watched Vaeren point at the bag as if he had a very important opinion about its contents. Joelle was far more interested in the rolled chart.`,
        `“Yes,” she said. “And we're taking the extra blanket.”`,
        `Joy brought over the things the children usually needed before bed. Aisyah checked their provisions. Mez, who had heard quite enough about the other version of their family without ever having met them, made certain there was a place for her own bag on board.`,
        `Mimi joined Renn and Erynn at the research table. She had stayed aboard during their previous visit to Aethon; this time, there would be places she meant to see for herself.`,
        `San gathered the crew before they left. The twins would be part of the voyage, but they would not be taken into dangerous ruins or battlefields. A safe place and a responsible adult had to be arranged before every inland excursion.`,
        `Joel lifted Vaeren onto his hip. Joelle reached for San.`,
        `“All right,” San said, looking down at the map. “Let's see how far our friends have travelled.”`
      ],
      objective: 'Prepare the second Aethon expedition, including the twins\' safety arrangements.',
      onRead: 'second',
      result: 'The second Aethon expedition is prepared. Vaeren and Joelle travel with their parents as supervised story companions: a safe place and a responsible adult are arranged before every inland excursion, and the children never go into a fight.',
      chronicle: ['The second Aethon expedition is prepared. Vaeren and Joelle will travel with San and Joel, and a safe place and a responsible adult will be arranged before every inland excursion.', '🧳'] },
    { id: 152, title: 'The Road We Kept', place: 'db_silver_inlet', where: '🌄 Aethon · The crossing and the Silver Inlet',
      noChoices: true, noArt: true,
      focus: 'The bearing is already recorded, so there is no need to find the way again.',
      scene: [
        `The Crimson Tide followed the bearing they had recorded on the first expedition. Joel held the old crimson shield while Renn confirmed the readings and Erynn monitored the return anchor. Mimi watched the boundary settle into the familiar pattern.`,
        `There was no need to rediscover the way.`,
        `The Aethon headlands appeared ahead. Aisyah recognized the anchorage, and Senedra checked the landing before anyone stepped onto the gangplank.`,
        `Vaeren stared at the unfamiliar trees. Joelle noticed Soel had already gone to investigate the dock and promptly tried to follow.`,
        `“Not without us,” Joel said, scooping her back.`,
        `San smiled at the sight of the coast. The first time they had arrived, they had not known whether there would be a route home. Now their own harbour was a place they knew how to return to.`,
        `They secured the ship, checked the known inland route and left word with the landing keeper that they were looking for the Daybreak family.`
      ],
      objective: 'Sail the established route to Aethon and restore the expedition checkpoint.',
      onRead: 'checkpoint',
      result: 'The established route is sailed and the Silver Inlet is the expedition’s checkpoint again. No second anchor is set and the old shield is not used up.',
      chronicle: ['The Crimson Tide follows the recorded bearing back to the Aethon headlands. The landing keeper is told the crew are looking for the Daybreak family.', '🌄'] },
    { id: 153, title: 'Two Families, Four Parents', place: 'db_the_woodland_crossing', where: '🌉 The Woodland Crossing · The Daybreak camp',
      noChoices: true, noArt: true,
      focus: 'The two families meet, and Vaeren and Joelle meet the other San and Joel.',
      scene: [
        `It was the armoured Joel who recognized them first. He waved from the road above the crossing, and the other San turned at the sound.`,
        `The reunion was considerably less awkward than the first one.`,
        `“Your captain came back,” Daybreak Joel told his counterpart.`,
        `“Apparently, she brought the whole household this time,” DCT Joel answered.`,
        `The two Daybreak travellers stopped when they saw the children.`,
        `“This is Vaeren,” DCT San explained. “And this is Joelle.”`,
        `Daybreak San smiled, then looked at her own Joel. They had discussed having children before, but had not built their lives around that possibility.`,
        `Vaeren looked from one Joel to the other. Joelle hid her face against her mother, peeked out again and studied the other San very seriously.`,
        `“That's going to take some explaining,” DCT Joel said.`,
        `The Daybreak woman laughed. “I thought meeting another version of myself was strange enough.”`,
        `The two Soels, meanwhile, had rediscovered each other and were inspecting the same pile of provisions with remarkably little interest in the adults' conversation.`
      ],
      objective: 'Reunite the two parties and introduce Vaeren and Joelle to the Daybreak family.',
      onRead: 'reunion',
      result: 'The two parties are reunited at the Daybreak camp, the twins are introduced, and the Daybreak party is registered as allies for the fights ahead.',
      chronicle: ['The two parties reunite at the Daybreak camp. Vaeren and Joelle meet the other San and Joel, and the two Soels find each other first.', '🌅'] },
    { id: 154, title: 'My Sister, Your Storm', place: 'db_the_woodland_crossing', where: '🌉 The Woodland Crossing · The Daybreak camp',
      noChoices: true, noArt: true,
      focus: 'Mez meets the male stormsinger who is her counterpart.',
      scene: [
        `Mez had listened patiently through the initial greetings. Then the male stormsinger came back from scouting with Eliz.`,
        `San watched her sister recognize something about him before she recognized who he was.`,
        `“That's me?”`,
        `“More or less,” Mezstorm replied, after a moment. “Apparently.”`,
        `Mez looked him over. “What happened to your hair? And the rest of you?”`,
        `He laughed, to everyone's surprise.`,
        `The conversation that followed was less dramatic than San had expected. Thunder magic was not the only thing that had changed between their lives. They remembered different versions of the same family arguments, and understood some of the same jokes without needing an explanation.`,
        `Eliz joined them. The original stormsinger explained that his transformation belonged to his own journey through Aethon; it had not happened to Mez in Veyren.`,
        `Mez tried one more question.`,
        `“Do you still talk too much?”`,
        `“Depends who's asking.”`,
        `Aisyah, from the other side of the fire, said, “Both of you do.”`,
        `For once, neither counterpart disagreed.`
      ],
      objective: 'Introduce DCT Mez to Daybreak Mezstorm and distinguish their personal histories.',
      result: 'Mez and Mezstorm have met. Their histories are their own: his transformation belongs to his road through Aethon, and it did not happen to Mez in Veyren.',
      chronicle: ['Mez meets Mezstorm, her Daybreak counterpart. Their lives differ, and some of the family arguments are the same.', '⚡'] },
    { id: 155, title: 'The Other Woman in the Painting', place: 'db_the_woodland_crossing', where: '🌉 The Woodland Crossing · The Farseer records',
      noChoices: true, noArt: true,
      focus: 'Erynn’s portrait of a woman called Mimi, and the other Mimi who sat for it.',
      scene: [
        `Mimi had seen the two Sans already. Seeing another version of herself was different.`,
        `The woman introduced herself simply as Mimi. She described dreams that sometimes showed her things beyond the place where she stood. In Veyren, such a gift would have been interpreted through the work of a Diviner; here her own path had made her a Dream Walker.`,
        `Erynn took a familiar sketch from his notebook.`,
        `“Years ago, I saw a painting in the Farseer archives. The woman was called Mimi. It was old enough that I could not understand why the person in front of me looked exactly like her.”`,
        `He showed both women the copied face and the little detail at its edge: a pendant set to one side, where the painter had been asked to move it out of the way.`,
        `Daybreak Mimi took the sketch. She remembered sitting for that likeness during an earlier stay in Aethon. She remembered moving the pendant herself and laughing when the painter included it anyway.`,
        `DCT Mimi looked at Erynn. “So it wasn't me you recognized.”`,
        `“Not precisely,” he said, looking at the other woman. “It was her.”`,
        `They could account for the likeness now. They could not yet account for how an Aethon portrait had entered a Veyren archive with a record that appeared generations old. Erynn closed the notebook rather than forcing a date onto it.`,
        `“Then you can stop looking at me as if I've forgotten an entire lifetime,” DCT Mimi said.`,
        `He laughed, and for once the question did not follow him out of the room.`
      ],
      objective: 'Compare the Farseer portrait with Daybreak Mimi and resolve Erynn\'s recognition of DCT Mimi.',
      result: 'Erynn’s recognition is explained: the portrait is of the Daybreak Mimi, who sat for it in an earlier stay in Aethon. How the likeness came to Veyren’s archive, and when, stays open.',
      chronicle: ['Daybreak Mimi recognizes the Farseer portrait and its pendant. It was her Erynn recognized in DCT Mimi. How the portrait reached Veyren’s archive is still open.', '🖼️'] },
    { id: 156, title: 'An Object From Before', place: 'db_the_woodland_crossing', where: '🌉 The Woodland Crossing · The road to The Static Fields',
      noChoices: true, noArt: true,
      focus: 'Daybreak San has brought a damaged cellphone from the old world, and the traders know a mechanic.',
      scene: [
        `Daybreak San had found something among the old-world wreckage. She took it out of her pack when the captain asked what they were carrying so carefully.`,
        `A cellphone.`,
        `DCT San recognized it straight away. Joel turned it over, keeping his fingers clear of the damaged screen.`,
        `“We might actually be able to fix that,” he said.`,
        `“Finding someone who understands what it is would be a good start,” Daybreak San replied.`,
        `Renn was fascinated by the little object. Erynn reminded him that the device belonged to the other San; nothing should be opened or tested without her consent.`,
        `Mezstorm studied the electrical residue in the surrounding ground.`,
        `“There's power in this region. Getting the right amount of it into that thing is another question.”`,
        `The local traders knew a mechanic who worked with recovered technology. Daybreak San put the phone away and asked them for directions.`
      ],
      objective: 'Investigate the recovered Daybreak cellphone and open the route into The Static Fields.',
      result: 'Daybreak San’s recovered cellphone is looked at, with her consent, and the road into The Static Fields is open.',
      chronicle: ['Daybreak San shows the crew a recovered cellphone. The traders know a mechanic who works with recovered technology, in The Static Fields.', '📱'],
      charts: 'The Static Fields are charted.' },
    { id: 157, title: 'Different World, Same Jorvin', place: 'db_the_static_fields', where: '🔧 The Static Fields · The workshop',
      noChoices: true, noArt: true,
      focus: 'Jorvin, Dudin and Wahyu, and a mechanic with a puzzle to take apart.',
      scene: [
        `The mechanic was halfway inside a piece of machinery when the group arrived.`,
        `“Jorvin?”`,
        `He emerged, wiped his hands and looked directly at Daybreak San.`,
        `“Finally, someone I can be appropriately rude to.”`,
        `Then he noticed the other San standing beside her.`,
        `He looked at Joel. Then at the other Joel.`,
        `“No. Absolutely not. I haven't had enough sleep for whatever this is.”`,
        `DCT San laughed. “Different world, same Jorvin.”`,
        `“I'm going to need someone to explain why there are two of you.”`,
        `“Long story,” DCT Joel said.`,
        `Jorvin glanced at the armoured Joel, the first mate, and the captain's coat. “I can see that.”`,
        `Dudin and Wahyu came out from the back of the workshop. There were further greetings and much explaining, especially when Dudin noticed two Soels. Jorvin, however, became considerably less distracted as soon as Daybreak San set the phone on the workbench.`,
        `“Now that's something I know how to start on.”`,
        `Renn and Erynn offered to help if he needed them. Jorvin accepted a magnifying lens from Renn and got to work. He was no different where it mattered: give him a puzzle he could take apart, and the rest of the world could wait.`
      ],
      objective: 'Meet Daybreak Jorvin, Dudin and Wahyu and leave the cellphone for Jorvin\'s repair assessment.',
      result: 'Jorvin has met both Sans and both Joels, and the phone is on his workbench for repair.',
      chronicle: ['Jorvin, Dudin and Wahyu meet the second San and Joel. Jorvin takes the phone, and the rest of the world can wait.', '🔧'] },
    { id: 158, title: 'Zul Knows a Way', place: 'db_the_static_fields', where: '🚐 The Static Fields · The transport stop',
      noChoices: true, noArt: true,
      focus: 'Zul runs the routes between regions, and says plainly what his help does not cover.',
      scene: [
        `While Jorvin worked, he sent them to find Zul.`,
        `They found him overseeing a vehicle and a remarkably tidy collection of route records. The explanation about the two groups took considerably less time this time.`,
        `“More passengers,” Zul concluded. “Same problem.”`,
        `DCT San smiled at that. She remembered his talent for getting things where they needed to go, no matter how many steps were involved.`,
        `Zul knew the routes between regions better than many people who had spent their whole lives in Aethon. He pointed out roads the parties had not been able to access before, as well as a few he would not take anyone down without checking the conditions first.`,
        `“There are places you can reach with my help,” he explained. “But that doesn't mean you can ignore what's waiting there.”`,
        `Senedra marked the safe staging points on the shared chart. Aisyah asked about the rates for a group of their size. Zul looked at the numbers, then at the two families.`,
        `“I'm going to need a bigger manifest.”`
      ],
      objective: 'Register Zul\'s transport service and survey the onward routes without bypassing their story or safety gates.',
      onRead: 'zul',
      result: 'Zul’s transport is registered. He shows the roads the parties could not reach before, and the safe staging points, without bypassing any story or safety gate.',
      chronicle: ['Zul takes the crew on as passengers. The routes and safe staging points are marked on the shared chart, and the dangers are not waved away.', '🚐'] },
    { id: 159, title: 'A Charge Small Enough', place: 'db_the_static_fields', where: '🔧 The Static Fields · Jorvin’s workshop',
      noChoices: true, noArt: true,
      focus: 'The phone needs a very particular, very small charge.',
      scene: [
        `Jorvin returned the phone with its screen repaired and the damaged connections restored.`,
        `“It needs power,” he said. “Not an impressive amount of it. A very particular amount of it.”`,
        `Daybreak San could summon lightning, but the scale of a battle spell was quite different from the delicate requirement in front of her. Mezstorm offered to help her control the magical output. Renn and Erynn helped Jorvin examine the arcane isolation arrangement without replacing his work.`,
        `The two Mimis watched from a little distance.`,
        `“Ready?” Jorvin asked.`,
        `Mezstorm steadied the magic. Daybreak San directed a carefully contained spark into the prepared charging device. Renn watched the reading, and Jorvin signalled when the phone had enough charge to attempt a start.`,
        `The screen lit up.`,
        `For a few seconds no one said anything.`,
        `Then the familiar lock screen appeared.`,
        `“It's working,” Daybreak Joel said.`,
        `Jorvin let out his breath. “See? Still my job, even in another world.”`,
        `DCT San grinned. “We never doubted it.”`
      ],
      objective: 'Complete Jorvin\'s repair and restore the recovered phone using the Daybreak party\'s controlled lightning magic.',
      onRead: 'phone',
      result: 'The phone is repaired and starts once. Daybreak San’s own lightning, held steady by Mezstorm, gave the charge.',
      chronicle: ['Jorvin repairs the phone. Mezstorm steadies the magic, Daybreak San sends a contained spark, and the lock screen lights.', '⚡'] },
    { id: 160, title: 'No Service, Still Something', place: 'db_the_static_fields', where: '🔧 The Static Fields · The workshop rest area',
      noChoices: true, noArt: true,
      focus: 'The phone works, but its network does not.',
      scene: [
        `The phone worked. Its network did not.`,
        `Daybreak San looked at the empty signal indicator for a long time before opening her saved messages. Old photographs followed, and familiar faces frozen in moments that had seemed ordinary when they were taken.`,
        `DCT San sat beside her, careful not to read more than her counterpart chose to show.`,
        `A message from their other mother reminded Daybreak San that not everything she had wanted to give her family had been measured in money. Her old life had not ceased to matter just because she could carry none of its obligations here.`,
        `DCT Joel watched his counterpart's face when a photograph of the Philippines appeared.`,
        `“Some things are the same,” he said quietly.`,
        `“Some,” Daybreak Joel agreed.`,
        `But these were the other family's records. They could not establish what had happened to anyone in DCT's own Brunei.`,
        `Vaeren and Joelle were fascinated by the softly illuminated screen when their parents later showed them how it worked, and equally puzzled when neither cat paid it much attention.`,
        `The phone was carefully put away. It had recovered memories, not a road home.`
      ],
      objective: 'Review the recovered local cellphone records and record that the old-world network remains unreachable.',
      onRead: 'phone2',
      result: 'The phone shows its saved photographs and messages and nothing else: no signal, no calls, no way home. It belongs to Daybreak San, and it is put away.',
      chronicle: ['The saved photographs and messages on Daybreak San’s phone are looked at. There is no signal. They are memories, not a road home.', '📷'] },
    { id: 161, title: 'Same Firm, Another Shore', place: 'db_the_static_fields', where: '🌿 The Unbroken Vale · The staging point',
      noChoices: true, noArt: true,
      focus: 'Dr. AA is setting up in the Vale, and the traders’ accounts mention a name.',
      scene: [
        `Zul brought the groups as far as the next safe staging point. From there, the travelling adults went into the Vale while the children remained under agreed supervision at the safe camp.`,
        `Daybreak San recognized the physician setting up his supplies. Dr. AA recognized her in return.`,
        `His expression changed when he noticed the second San.`,
        `“I thought one of you was enough to keep me busy.”`,
        `DCT San knew the joke immediately. The Crimson Tide crew knew a version of the same physician, even though his life had taken a different route.`,
        `The Daybreak doctor told them about the settlement beyond the Vale. A familiar name had appeared in the traders' accounts: Robin. The former employer had apparently found a new way to establish himself in the region.`,
        `Daybreak San became quiet.`,
        `DCT San understood without needing the whole story repeated.`,
        `“We can find out what's actually there,” she said. “Together. We don't have to assume it is exactly the same.”`
      ],
      objective: 'Meet Daybreak Dr. AA in The Unbroken Vale and investigate the report about Robin.',
      result: 'Dr. AA is met, and the report of Robin is followed up. The twins stay at the safe camp under agreed supervision.',
      chronicle: ['Daybreak’s Dr. AA greets both Sans. The traders have mentioned Robin, and San says they will find out what is actually there.', '🩺'],
      charts: 'The Unbroken Vale is charted.' },
    { id: 162, title: 'The Sanctum That Stayed', place: 'db_the_unbroken_vale', where: '🌿 The Unbroken Vale · Mended Grove and the Mended Sanctum',
      noChoices: true, noArt: true,
      focus: 'The small sanctum the Daybreak party helped restore.',
      scene: [
        `Before taking the road farther into the Vale, the Daybreak party brought their visitors to the small sanctum they had helped restore.`,
        `Ser Aldric greeted the Crimson Tide crew. Wren was there as well, arranging supplies for people passing through the grove.`,
        `They explained that the Closed Eye had left more than dangerous creatures behind. It had left people struggling to decide what to do with the beliefs and duties that had once defined them. The Last Vigil and the restoration of the Sanctum belonged to the Daybreak party's road before this meeting.`,
        `DCT San listened. Her crew had encountered related signs of the old conflicts during its first expedition, but this was no reason to claim the other party's experiences as their own.`,
        `Wren offered a quiet place for the children and the travelling crew to rest. Aisyah accepted, with the understanding that they would remain safely away from the next encounters.`,
        `Daybreak Joel sat beside the other first mate.`,
        `“There are some old names we still have to face,” he said.`,
        `“I know,” DCT Joel answered.`
      ],
      objective: 'Establish the Mended Sanctum as a safe staging point and learn the Daybreak party\'s intervening story.',
      result: 'The Mended Sanctum is a safe place to rest. The children and travelling crew can stay there while the others face the next encounters.',
      chronicle: ['Ser Aldric and Wren welcome the crew to the Mended Sanctum. It is a safe place to rest, away from the encounters ahead.', '🕯️'],
      charts: 'The Retainer’s Hollow is charted.' },
    { id: 163, title: 'The Retainer\'s Hollow', place: 'db_the_retainer_s_hollow', where: '💼 The Retainer’s Hollow · The office in the clearing',
      noChoices: true,
      focus: 'An office where no office belongs, and the person Daybreak San has to answer.',
      scene: [
        `The clearing contained an office where no office belonged. The familiar arrangement of its corridors was enough to make both Sans pause.`,
        `Robin was there.`,
        `He barely recognized the Daybreak San when she addressed him. He spoke instead about work, obligations and who was responsible when something went wrong.`,
        `DCT San heard the familiar tone. She did not need to tell her counterpart how to answer.`,
        `Daybreak San stepped forward. “I don't work for you.”`,
        `Her Joel stayed beside her. The captain and first mate held the outer approach while the Daybreak party confronted the operation at its centre. When the Hollow's hostile magic and its enforcers rose against them, both parties moved together.`,
        `The two Joels guarded opposite sides of the route. The two Sans directed their own allies. Nobody confused the other party's fight with a claim over it.`,
        `When the encounter ended, Daybreak San spoke once more. She did not need Robin to recognize what the years had cost her for those years to be over.`,
        `DCT San waited until her counterpart was ready to leave.`,
        `“Come on,” she said. “There's a road outside this place.”`
      ],
      objective: 'Defeat the Retainer\'s Hollow encounter alongside the Daybreak party and open the next route.',
      fight: { raid: 'db_boss_the_retainer_s_hollow', label: '⚔️ Face the Retainer’s Hollow', text: 'The Hollow’s enforcers rise against the two parties. The Daybreak San, Joel, Aisyah and Soel fight beside your party for this fight only: they do not join your crew or your roster, and they cannot be called on again. The twins are at the safe camp.' },
      result: 'The Retainer’s Hollow is overcome, and the road out of it is open. Daybreak San said what she came to say.',
      chronicle: ['At the Retainer’s Hollow, Daybreak San answers Robin and the two parties fight side by side. Then there is a road outside.', '💼'],
      charts: 'The Treeline Detail is charted.' },
    { id: 164, title: 'The Treeline Detail', place: 'db_the_treeline_detail', where: '🪵 The Treeline Detail · The loading area',
      noChoices: true,
      focus: 'A loading area that reminds both Joels of somewhere, and a man who remembers one of them.',
      scene: [
        `The loading area at the edge of the Vale reminded both Joels of a place they had once known.`,
        `Jeff recognized Daybreak Joel readily enough. He remembered the employee who had made the long shifts bearable, right up until that employee became someone who would question him.`,
        `The recognition was less comforting than Joel had hoped it would be.`,
        `DCT Joel stayed close but allowed his counterpart to speak. He had no desire to turn the meeting into a competition over whose old life had been more difficult.`,
        `When the Detail's enforcers attacked, the Crimson Tide crew entered the encounter alongside the Daybreak party. Daybreak Joel led his own defence. DCT Joel held Shield Wall against the pressure on the outer line while the allied group secured the workers' route out.`,
        `Jeff's operation lost its hold on the clearing.`,
        `Daybreak Joel had said what he had come to say. The first mate understood his relief without needing any additional explanation.`,
        `“Ready?” DCT Joel asked.`,
        `His counterpart nodded.`
      ],
      objective: 'Overcome the Treeline Detail encounter with the Daybreak party and register its resolution.',
      fight: { raid: 'db_boss_the_treeline_detail', label: '⚔️ Face the Treeline Detail', text: 'The Detail’s enforcers attack. The Daybreak San, Joel, Aisyah and Soel fight beside your party for this fight only: they do not join your crew or your roster, and they cannot be called on again. The twins are at the safe camp.' },
      result: 'The Treeline Detail is overcome, and the workers’ route out is secure. Daybreak Joel said what he had come to say.',
      chronicle: ['At the Treeline Detail, Daybreak Joel speaks for himself while DCT Joel holds the outer line. The Detail loses its hold on the clearing.', '🪵'] },
    { id: 165, title: 'Neither World Owns Us', place: 'db_the_unbroken_vale', where: '🌿 The Unbroken Vale · Return to the Mended Grove',
      noChoices: true, noArt: true,
      focus: 'The aftermath, a low wall, and the question Mimi wants to investigate.',
      scene: [
        `The groups returned to the grove without bringing Robin or Jeff with them.`,
        `San found her counterpart sitting on a low wall, watching the road. The two women spoke about what it meant to meet someone familiar who had made many of the same choices in a different world.`,
        `“Did it change anything for you?” Daybreak San asked.`,
        `“It reminded me that I have a life that doesn't belong to them anymore,” the captain replied.`,
        `Both Joels came looking for them, with almost identical timing.`,
        `At the camp, Joelle reached for her mother and Vaeren presented Joel with a polished stone he had found while playing. That brought the conversation back to something wonderfully immediate.`,
        `Daybreak San watched the family settle in together. She did not ask whether a similar future waited for her. She and Joel had their own decisions to make, and they were entitled to make them at their own pace.`,
        `Mimi joined the researchers. There was something she wanted to investigate before the visitors went any farther inland: a way to see across the boundary without actually crossing it.`
      ],
      objective: 'Complete the Vale\'s shared aftermath and prepare the Farseer\'s next investigation.',
      result: 'The Vale’s business is finished and the Farseer’s next investigation is ready: a way to see across the boundary without crossing it. Varel can be consulted.',
      chronicle: ['The groups return to the grove. Both Sans talk it through, Vaeren gives Joel a polished stone, and Mimi has something she wants to investigate.', '🪨'] },
    { id: 166, title: 'Two Gifts, One Window', place: 'db_the_unbroken_vale', where: '🔭 The Unbroken Vale · Varel’s work area',
      noChoices: true, noArt: true,
      focus: 'A fixed window to see across the boundary, and two things Varel needs for it.',
      scene: [
        `Varel received the travellers with the same calm curiosity the Crimson Tide researchers remembered.`,
        `“Your notebook is considerably thicker,” he told Erynn.`,
        `“Your questions haven't become any easier.”`,
        `The two Mimis described their abilities. Daybreak Mimi's Dreamsight could reach beyond her immediate surroundings, but she had never been able to direct it reliably toward the people they had left behind. DCT Mimi recognized the feeling, even though her training as a Diviner and her experience with the Horizon Engine were different.`,
        `Varel proposed a fixed visual aperture. Not a voyage, not an open passage: a means of observing a place across the boundary.`,
        `Renn and Erynn recognized the contrast immediately. The Horizon Engine was designed to support travel and return. A Vision Machine would be designed not to permit crossing at all.`,
        `The Farseer named the required materials: a splinter of scale from Skarrowyn, the Split Horizon, and a thread from Nyxathorne, the Unmended Wound.`,
        `Daybreak Mimi would learn to hold her own sight steady. The Crimson Tide researchers could help with containment and safe observation, but the gift and the work of learning to direct it would remain hers.`
      ],
      objective: 'Accept Varel\'s Vision Machine research request and unlock the two required guardian encounters.',
      result: 'Varel’s request is accepted: one Horizon Splinter and one Unmended Thread. Skarrowyn and Nyxathorne are open in the Dragon Hunt.',
      chronicle: ['Varel proposes a Vision Machine: an aperture for seeing across the boundary, not for crossing it. It needs a splinter of Skarrowyn’s scale and a thread of Nyxathorne.', '🔭'],
      charts: 'The Dragon Hunt is open: Skarrowyn and Nyxathorne.' },
    { id: 167, title: 'The Split Horizon', place: 'db_the_unbroken_vale', where: '🐲 The Dragon Hunt · The Split Horizon',
      noChoices: true,
      focus: 'A dragon whose divided scales hold two incompatible skies.',
      scene: [
        `The travelling children stayed at the secure camp, well away from the guardian's domain.`,
        `Skarrowyn's divided scales seemed to hold two incompatible skies. Each time the dragon turned, the distinction between the two became difficult to follow.`,
        `Renn called the changes in the boundary readings. Erynn and DCT Mimi kept watch on the stability of the terrain from the agreed observation point.`,
        `The two Sans exchanged a look and moved to their own positions. Daybreak Joel braced with his paladin's shield while the first mate caught the other side of the attack behind Shield Wall.`,
        `The allied parties kept the fight away from the exposed route. When the dragon was finally overcome, Daybreak Mimi identified the stable fragment of scale Varel had described.`,
        `Renn prepared a protected case. They recorded where the fragment had come from, what they had observed, and nothing more than that.`,
        `It was only the first of the two things the window needed.`
      ],
      objective: 'Defeat Skarrowyn, the Split Horizon, and recover one Horizon Splinter for Varel.',
      fight: { raid: 'db_hunt_skarrowyn', label: '⚔️ Hunt Skarrowyn', text: 'Skarrowyn’s divided scales hold two skies at once. The Daybreak San, Joel, Aisyah and Soel fight beside your party for this fight only: they do not join your crew or your roster, and they cannot be called on again. The twins are at the secure camp.' },
      result: 'Skarrowyn is overcome, and one Horizon Splinter is recovered for Varel. It is the first of the two things the window needs.',
      chronicle: ['Skarrowyn, the Split Horizon, is overcome and one stable splinter of its scale is recovered. The children stayed at the secure camp.', '🐲'] },
    { id: 168, title: 'The Unmended Wound', place: 'db_the_unbroken_vale', where: '🐉 The Dragon Hunt · The Unmended Wound',
      noChoices: true,
      focus: 'A creature the land has learned to grow around.',
      scene: [
        `Nyxathorne's presence was different. The ground felt unfinished around it, as though a tear had been left open for so long that the land had learned to grow around the absence.`,
        `The research team kept the recovered scale secured. DCT San signalled for the combat group to move, and Daybreak San followed with her own party.`,
        `The creature's magic pulled at the boundary. DCT Mimi warned the researchers when the disturbance reached the edge of their agreed limits. Daybreak Mimi helped identify the line where the two parties could hold together.`,
        `Neither group needed to sacrifice its own defensive position to support the other.`,
        `When the threat subsided, a single strand remained where the creature's magic had been concentrated. Varel had described exactly that property: something that remembered the shape of what was absent.`,
        `Erynn sealed the thread separately from the scale.`,
        `“Let's take them back before either has an argument with the other.”`,
        `Renn agreed, rather more quickly than usual.`
      ],
      objective: 'Defeat Nyxathorne, the Unmended Wound, and recover one Unmended Thread for Varel.',
      fight: { raid: 'db_hunt_nyxathorne', label: '⚔️ Hunt Nyxathorne', text: 'Nyxathorne’s magic pulls at the boundary. The Daybreak San, Joel, Aisyah and Soel fight beside your party for this fight only: they do not join your crew or your roster, and they cannot be called on again. The twins are at the secure camp.' },
      result: 'Nyxathorne is overcome, and one Unmended Thread is recovered and sealed apart from the scale.',
      chronicle: ['Nyxathorne, the Unmended Wound, is overcome and one thread of its magic is recovered and sealed separately.', '🐉'] },
    { id: 169, title: 'Their First Vision', place: 'db_the_unbroken_vale', where: '🔮 The Mended Grove · The Vision Machine',
      noChoices: true, noArt: true,
      focus: 'Varel places the two materials in the frame.',
      scene: [
        `Varel placed the two materials within the frame. Renn and Erynn confirmed that its stabilisation did not depend on any part of the Crimson Tide's return anchor. DCT Mimi watched for changes at the boundary while her counterpart learned to direct the sight.`,
        `The opening was smaller than any of the Horizon Engine's passages. That was intentional.`,
        `Daybreak Joel brought a letter for his mother. His San stood beside him, trying not to hope for too much.`,
        `The frame gradually filled with a quiet, familiar place. Daybreak San’s mother was going about an ordinary task. Nothing dramatic happened; nobody on the other side knew they were being watched.`,
        `Daybreak San's eyes filled. Aisyah stepped closer when invited. Daybreak Joel held his letter.`,
        `For the first time, there was something to see where previously they had had only saved photographs and unanswered questions.`,
        `Varel reminded them gently that a glimpse was not the same as a conversation, nor did it tell them everything about the person they saw.`,
        `The window closed. Daybreak Mimi sat back, exhausted but pleased with what she had managed.`,
        `DCT Mimi offered her a hand.`,
        `“You did it.”`
      ],
      objective: 'Complete Varel\'s Vision Machine and witness the original Daybreak family\'s first successful vision.',
      requires: function(){ return !!(window.daybreakHorizonSplinter && window.daybreakHorizonSplinter() && window.daybreakUnmendedThread && window.daybreakUnmendedThread()); }, requiresText: 'Varel needs both the Horizon Splinter (Skarrowyn) and the Unmended Thread (Nyxathorne) before the Vision Machine can be built.',
      onRead: 'vision',
      result: 'The Vision Machine is built, once: the Splinter and the Thread are used. Daybreak San’s family has its first glimpse of the home it left. The window is a view and nothing else.',
      chronicle: ['The Vision Machine is built. The first vision shows Daybreak San’s mother going about an ordinary task, and nobody on the other side knows they were watched.', '🔮'] },
    { id: 170, title: 'A Harbour in the Glass', place: 'db_the_unbroken_vale', where: '🔮 The Mended Grove · The Vision Machine',
      noChoices: true, noArt: true,
      focus: 'DCT’s test of the window, aimed at a harbour the crew knows well.',
      scene: [
        `When the frame was ready again, DCT San and Joel asked whether it could be directed toward a place the Crimson Tide crew knew very well.`,
        `Renn suggested a controlled test first. If they chose Fair Tide, there was an established destination they could recognize from the expedition records.`,
        `Varel agreed. DCT Mimi helped define the desired bearing through her familiar knowledge of Veyren, while Daybreak Mimi worked with him to direct the window. The device did not connect to the Horizon Engine. It opened its own brief view.`,
        `The familiar harbour appeared: its stone quays, the workshop roof, people moving through the afternoon. Joelle pointed excitedly. Vaeren recognized the lighthouse and looked at his father.`,
        `“Home,” Joel said.`,
        `The children could see home without the ship being there. To them, the idea was magnificent.`,
        `Afterwards, the adults considered a harder question: could the same machine show their own Earth, the one they remembered before the storm?`,
        `For an instant San saw the familiar outline of an ordinary kitchen. She knew the shape of it, but the view was too brief and the resemblance between their origins too close for Varel to certify whose Earth it was. She could not call to anyone through it.`,
        `DCT Joel took her hand.`,
        `“We can come back when we know what to ask.”`,
        `San nodded. This experiment had shown them a little of what Daybreak's machine could do, and reminded them why the two worlds' research was worth sharing.`,
        `The window returned to its empty frame. The map on the table still had roads left to explore.`
      ],
      objective: 'Observe Fair Tide through the Vision Machine, record its limits, and complete the first joint Daybreak research phase.',
      onRead: 'fairtide',
      result: 'The window shows Fair Tide for a moment, and one brief, uncertain glimpse of a kitchen that could not be identified. It is a window only: no road, no message, no passage. The way home is the Voyage, as before.',
      chronicle: ['Through the Vision Machine the crew see Fair Tide, and for an instant an ordinary kitchen that no one can name. It is a view, not a road. The map still has roads left to explore.', '🌅'] },

    // ---- The second expedition, Part II: The Roads That Held (chapters 171 to 190). Text scenes only (noArt). ----
    { id: 171, title: 'Beyond the Grove', place: 'db_the_unbroken_vale', where: '🌿 The Mended Grove · The approach to The Thinning',
      noChoices: true, noArt: true,
      focus: 'The land beyond the grove is becoming hard to make sense of, and the twins stay at the grove with supervision.',
      scene: [
        `The map beyond the Mended Grove looked very different from the one San had brought from Fair Tide.`,
        `Daybreak San explained that the region ahead was not simply an old ruin. The land itself was becoming difficult to make sense of. Travellers reported colours fading, sounds reaching them late and paths that no longer seemed to agree with where the maps had placed them.`,
        `Renn wanted to see the boundary of the disturbance. Erynn wanted to know whether it resembled anything they had observed in Veyren. The two Mimis agreed to compare their impressions.`,
        `Before leaving, DCT San made the usual arrangements for Vaeren and Joelle. They would remain in the safety of the grove with designated adult supervision. Sister Wren had already shown them a place to play well away from the research equipment. Soel, unfortunately, was much more interesting to them than the toys.`,
        `Joel checked the travelling party's supplies.`,
        `“We can always come back and look again,” he said.`,
        `“That is rather the point of this place,” Daybreak Joel answered.`,
        `At the edge of the trees, both parties stopped. Beyond the last ordinary stretch of ground, the landscape looked as though someone had begun erasing it.`
      ],
      objective: 'Chart the approach to The Thinning and establish the safe expedition staging point at the Mended Grove.',
      result: 'The approach to The Thinning is charted, and the Mended Grove is the safe staging point for the expedition. The twins stay there under designated adult supervision, and the Vision Machine and the Grove stay as they were.',
      chronicle: ['Beyond the Mended Grove the land looks as though someone has begun erasing it. The twins stay at the grove with designated adult supervision while both parties go to look.', '🌫️'],
      charts: 'The Thinning is charted.' },
    { id: 172, title: 'The Unmade', place: 'db_the_thinning', where: '🌫️ The Thinning · The first crossing',
      noChoices: true, noArt: true,
      focus: 'The ground ahead is losing its shape, and something pale is coming out of the distortion.',
      scene: [
        `Senedra raised her hand. The sound of her warning came a moment after the gesture.`,
        `Renn marked the discrepancy. DCT Mimi could feel the disturbance even where the instruments produced no reading. Her Daybreak counterpart described it as an absence that had begun spreading into the things around it.`,
        `Daybreak San looked toward their Soel.`,
        `“It's like nothing is keeping this place warm anymore.”`,
        `Before anyone could answer, the ground in front of them began to lose its shape. From the pale distortion, the Unmade emerged.`,
        `The two parties moved together. Daybreak Joel took the nearer approach, and DCT Joel raised Shield Wall where the fading terrain threatened to separate the fighters. For now, only the two expedition groups were there to keep the route secure.`,
        `When the Unmade fell back, colour returned to the nearest stones. Further away, the land remained uncertain.`,
        `“Have we fixed it?” DCT San asked.`,
        `“Part of it,” her counterpart replied. “For now.”`,
        `They marked the restored stretch and agreed to check it again on their next passage.`
      ],
      objective: 'Defeat the Unmade with Daybreak allied support and stabilise the first crossing through The Thinning.',
      fight: { raid: 'db_boss_the_thinning', label: '⚔️ Face the Unmade', text: 'The ground ahead loses its shape and the Unmade comes out of the pale distortion. The Daybreak San, Joel, Aisyah and Soel fight beside your party for this fight only: they do not join your crew or your roster, and they cannot be called on again. The twins stay at the supervised camp.' },
      result: 'The Unmade falls back and colour returns to the nearest stones. The first stretch of The Thinning is steadied for now, and the rest is still uncertain.',
      chronicle: ['The two parties drive back the Unmade and steady the first stretch of The Thinning. Part of it is fixed, for now.', '🌫️'],
      charts: 'The Held Line is charted.' },
    { id: 173, title: 'A Line Held Too Long', place: 'db_the_held_line', where: '🛡️ The Held Line',
      noChoices: true, noArt: true,
      focus: 'Something has defended this ground for a very long time, and nearly worn itself through.',
      scene: [
        `Farther along, the landscape bore the signs of a struggle that had continued for a very long time.`,
        `Something had defended this ground. It had not been abandoned like other parts of The Thinning, but the effort of holding it had nearly worn the defender through.`,
        `Daybreak Soel grew unusually still. His San told the visitors about the spirit that had come before him and the part of his own journey they had not witnessed.`,
        `DCT San listened without assuming her Soel shared the exact same inheritance. Both cats had chosen their respective families; that did not make their histories identical.`,
        `When What Alone Becomes rose at the defended boundary, its exhausted magic lashed out at the approaching parties. DCT Joel held a stable line while the Daybreak paladin worked his way toward the centre. The others supported them until the hostile pressure finally subsided.`,
        `They did not destroy the place they had come to protect.`,
        `Aisyah marked where supplies could be left for future visitors. Daybreak San looked back at the exhausted ground.`,
        `“Someone needs to come back before it gets this bad again.”`,
        `DCT San nodded. “Then let's make sure somebody can.”`
      ],
      objective: 'Defeat What Alone Becomes and establish a supported watch at The Held Line.',
      fight: { raid: 'db_boss_the_held_line', label: '⚔️ Face What Alone Becomes', text: 'What Alone Becomes lashes out with exhausted magic at anyone who approaches the boundary. The Daybreak San, Joel, Aisyah and Soel fight beside your party for this fight only: they do not join your crew or your roster, and they cannot be called on again. The twins stay at the supervised camp.' },
      result: 'What Alone Becomes is overcome without destroying the place it was defending. A supported watch is set at The Held Line, with supplies left for later visitors.',
      chronicle: ['What Alone Becomes is overcome at The Held Line, and the place it defended is not destroyed. Supplies are left for a supported watch, so that somebody can come back.', '🛡️'],
      charts: 'Where Others Still Hold and Someone Else’s Watch are charted.' },
    { id: 174, title: 'Before the Next Line Breaks', place: 'db_where_others_still_hold', where: '🏕️ Where Others Still Hold · Someone Else’s Watch',
      noChoices: true, noArt: true,
      focus: 'Two failing boundaries, and fresh footprints at the second.',
      scene: [
        `The parties went looking for a failing boundary before it became another Held Line.`,
        `At the first site, there was still fresh grass between the damaged stones. A worn defensive mark remained intact. The group helped push the disturbance back and left supplies at a place where subsequent travellers could reach them.`,
        `At the next site, Senedra found something unexpected: fresh footprints.`,
        `There was a half-filled waterskin beside a tree and the remains of a carefully tended fire. Someone else had been here, recently enough that the embers had not entirely cooled.`,
        `Daybreak Joel smiled.`,
        `“We're not the only ones doing this.”`,
        `The two Soels inspected the same trail. DCT San pointed out the place where the other watch had begun, while the Daybreak party finished securing the exposed ground.`,
        `They did not know who had left the supplies. That did not matter as much as the fact that someone had.`,
        `Senedra copied the trail onto the map. It led farther into the frontier, toward a watch that was still occupied.`
      ],
      objective: 'Survey the two intermediate frontier regions and follow the evidence of another active watch.',
      result: 'Both intermediate sites are surveyed and their supplies left. The trail of another watch, still occupied, is copied onto the map and leads toward the far frontier.',
      chronicle: ['The parties help two failing boundaries and find fresh footprints, a half-filled waterskin and a tended fire. Someone else is doing this work. The trail leads on.', '👣'],
      charts: 'The Farthest Kindling is charted.' },
    { id: 175, title: 'The Scout With the Fox', place: 'db_the_farthest_kindling', where: '🔥 The Farthest Kindling · The camp',
      noChoices: true, noArt: true,
      focus: 'A scout and her fox, and a threat at the boundary that has grown past what they can contain.',
      scene: [
        `The woman at the camp was checking her equipment when the two parties arrived. A fox stepped out from behind her.`,
        `“Iris,” she introduced herself. “And that's Ash.”`,
        `DCT San stopped for a second, then smiled.`,
        `“Of course it is.”`,
        `“We know another Iris and Ash,” DCT Joel explained. “They're part of our crew back in Veyren.”`,
        `Iris glanced from one Joel to the other and decided that explanation could wait until everyone had sat down.`,
        `She told the visitors that Ash had chosen her during a difficult part of her journey. Since then, she had spent her time supporting threatened boundaries, without knowing there were people elsewhere doing the same work.`,
        `Daybreak San introduced their Soel. DCT San introduced their own.`,
        `Ash studied both cats. The cats studied Ash.`,
        `“Right,” Iris said. “Two families, two cats, and apparently another me somewhere.”`,
        `Her expression became more serious as she pointed to the far boundary. A threat had grown beyond what she and Ash could safely contain.`,
        `San offered both parties' help.`
      ],
      objective: 'Meet the original Daybreak Iris and Ash, and accept their request to support the frontier watch.',
      result: 'The original Daybreak Iris and her fox Ash are met, and the parties accept their request to help hold the far boundary. They are not the Iris and Ash of the Crimson Tide crew.',
      chronicle: ['At the Farthest Kindling the parties meet Iris and her fox Ash, who have kept a watch at the boundary alone. San offers both parties’ help.', '🦊'] },
    { id: 176, title: 'The Line Neither Could Hold Alone', place: 'db_the_farthest_kindling', where: '🔥 The Farthest Kindling · The boundary',
      noChoices: true,
      focus: 'The distortion spreads along the exposed boundary, and the two parties join Iris rather than replace her.',
      scene: [
        `The distortion spread along the exposed boundary as Iris and Ash took up their familiar positions.`,
        `The two parties joined her rather than replacing her.`,
        `Daybreak Joel held the nearest approach while DCT Joel guarded the retreat. Iris called out the places where the disturbance was moving, and Senedra relayed the changes to the Crimson Tide fighters.`,
        `Both Sans directed their own groups. Ash and the Daybreak Soel helped the original defenders maintain their footing; DCT Soel stayed with his own family and crew.`,
        `The creature at the centre of the disturbance resisted every attempt to hold back the spreading damage. No single group could contain the whole boundary, but together they had enough room to support one another.`,
        `At last the distortion receded.`,
        `Iris lowered her weapon. Ash pressed close to her side.`,
        `“I was going to keep trying on my own,” she admitted.`,
        `Daybreak San shook her head. “You don't need to do that anymore.”`,
        `DCT San looked along the restored boundary. The frontier was still enormous. There would always be places needing another visit, but they had made it possible for people to share the work.`
      ],
      objective: 'Defeat The Line Neither Could Hold Alone alongside Daybreak Iris, Ash and the allied party.',
      fight: { raid: 'db_boss_the_farthest_kindling', label: '⚔️ Hold the line', text: 'The distortion spreads along the exposed boundary. The Daybreak San, Joel, Aisyah and Soel, with Iris and Ash, fight beside your party for this fight only: they do not join your crew or your roster, and they cannot be called on again. The twins stay at the supervised camp.' },
      result: 'The line is restored. No single group could have held the whole boundary, and the watch can now be shared. Iris and Ash keep their post.',
      chronicle: ['The two parties and Iris and Ash overcome the creature at the heart of the disturbance. The frontier is still enormous, but the work of holding it is shared now.', '🔥'] },
    { id: 177, title: 'Something We Keep Doing', place: 'db_the_unbroken_vale', where: '🌿 The Mended Grove · The frontier watch',
      noChoices: true, noArt: true,
      focus: 'The visits are quieter now, and the watch is kept in routes rather than promises.',
      scene: [
        `The next visits were quieter.`,
        `They returned to the marked sites, checked the supplies and helped repair the places that had begun to weaken again. Iris exchanged notes with Senedra. The two expedition groups agreed on watch routes rather than promising to cover the entire frontier in one journey.`,
        `Renn began recording the difference between an immediate victory and a lasting improvement.`,
        `Back at the Mended Grove, Wren had helped the twins make little grass charms. Vaeren presented his to Joel with great solemnity. Joelle had decided that hers belonged near Soel.`,
        `The Daybreak paladin watched the family for a while.`,
        `“Do they always keep you this busy?”`,
        `DCT Joel laughed. “You should see what happens when both of them decide they've got the same idea.”`,
        `San returned to the chart table once the children were settled. The frontier needed continued care, but it did not need every traveller to remain here forever.`,
        `They left the local watch under Iris's guidance and prepared to investigate new routes once word arrived.`
      ],
      objective: 'Establish the frontier\'s ongoing watch arrangements and make optional Kindling patrols available without requiring them to progress.',
      onRead: 'watch',
      result: 'The frontier’s watch arrangements are set: routes shared between the two groups, the local watch under Iris. Nothing here is required to move the story on, and there are no patrols to grind.',
      chronicle: ['The two expedition groups agree on watch routes rather than promising to cover the whole frontier at once. At the grove, Vaeren gives Joel a grass charm.', '🌱'] },
    { id: 178, title: 'A Signal in Both Directions', place: 'db_the_static_fields', where: '🔧 The Static Fields · Jorvin’s workshop',
      noChoices: true, noArt: true,
      focus: 'Jorvin has an instrument that is doing something new.',
      scene: [
        `Jorvin arrived carrying a salvaged instrument that Renn did not recognise.`,
        `“It's doing something new,” he said.`,
        `“New good or new bad?” DCT Joel asked.`,
        `“New interesting. I haven't decided about the other two.”`,
        `Jorvin had recorded disturbances associated with people arriving in Aethon. Those readings had generally pointed in one direction. This one was different: the instrument detected a stable response from the other side.`,
        `Daybreak Mimi had noticed the same phenomenon independently. DCT Mimi studied the readings alongside her, while Erynn compared them with the Crimson Tide's existing crossing records.`,
        `They were not looking at the Horizon Engine's route to Fair Tide. Nor was it the Vision Machine's deliberate, observation-only aperture.`,
        `It was an opening found within Aethon's own boundary environment.`,
        `“Can someone go through it?” Daybreak San asked.`,
        `“Possibly,” Jorvin replied. “Which is why I would rather we measured it than found out by somebody falling through.”`,
        `He pointed to the region beyond the known frontier.`,
        `The captain ordered the party to prepare a reconnaissance journey. Nobody would cross until they had established how the opening behaved.`
      ],
      objective: 'Investigate Jorvin\'s two-way boundary reading and mark the new seam for reconnaissance.',
      result: 'Jorvin’s reading is registered: a stable response from the other side, found in Aethon’s own boundary and separate from the Horizon Engine and the Vision Machine. The seam is marked for reconnaissance, and nobody crosses yet.',
      chronicle: ['Jorvin’s salvaged instrument picks up a stable response from the other side of an opening in Aethon’s own boundary. Nobody will cross until it has been measured.', '📡'] },
    { id: 179, title: 'Not Earth, Not Veyren', place: 'db_the_farthest_kindling', where: '🌀 The frontier seam · The observation point',
      noChoices: true, noArt: true,
      focus: 'A narrow distortion at the edge of the map, and a destination nobody can name.',
      scene: [
        `At the edge of the mapped region, the air formed a narrow distortion that appeared and faded without entirely disappearing.`,
        `Jorvin checked the instrument. Renn compared the response with his measurements from earlier journeys. Erynn and the two Mimis took independent observations.`,
        `The readings did not match the Crimson Tide's established route home. Nor did they resemble the signatures Jorvin associated with the people who had originally arrived in Aethon.`,
        `“Not the Earth we left,” Daybreak Joel said.`,
        `“Not Fair Tide either,” DCT San added.`,
        `The destination remained unknown. A repeating pattern suggested that the opening might hold in both directions, but nobody could establish its full safety from this side.`,
        `Varel advised them to remain outside until they understood more.`,
        `For once, Renn did not argue.`,
        `The party marked the safe observation point, placed warning signs and prepared to withdraw. Then the opening widened slightly.`,
        `Something fell out of it.`,
        `Then something else.`,
        `Then several rabbits.`
      ],
      objective: 'Establish that the seam leads toward an unidentified world and secure its Aethon-side observation point.',
      result: 'The seam leads toward a world that is not Earth, not Veyren and not Fair Tide, and is not yet identified. Its Aethon-side observation point is marked and secured. Nobody crosses.',
      chronicle: ['At the edge of the map a narrow seam comes and goes. Its far side matches no known route, so the party marks a safe observation point and withdraws. Then several rabbits fall out of it.', '🌀'] },
    { id: 180, title: 'Kaya Kaya', place: 'db_the_farthest_kindling', where: '🌀 The frontier seam · The safe camp',
      noChoices: true, noArt: true,
      focus: 'A stranger lands among a crowd of rabbits and tries to reassure them.',
      scene: [
        `The stranger landed amid a small crowd of rabbits and immediately tried to reassure them that everything was perfectly fine.`,
        `DCT San recognised his voice before she caught a proper look at him.`,
        `“So that's another one.”`,
        `He spotted Daybreak Aisyah.`,
        `“Kaya kaya!”`,
        `Aisyah stared at him. “KW Liang?”`,
        `The stranger stood up very quickly. His pockets were full of salvaged devices and bits of equipment. The rabbits appeared to be keeping a much better eye on the surrounding terrain than he was.`,
        `DCT Aisyah laughed when she heard the familiar nickname. Daybreak Liang, discovering there was another version of the woman he knew, needed a moment to process the situation.`,
        `“Wait. Which Aisyah?”`,
        `“Both,” DCT San told him.`,
        `He looked at the two Sans, then the two Joels.`,
        `“I'm going to need a bit more time for this.”`,
        `They explained their respective journeys. DCT San mentioned the KW Liang she already knew from Veyren and his rabbit Snowball, but did not assume that this stranger and his companions had the same abilities or history.`,
        `They brought him back to the safe camp so the researchers could examine the seam without leaving him stranded.`
      ],
      objective: 'Welcome the original Daybreak KW Liang and his rabbits, and register him as a distinct Daybreak character.',
      result: 'The Daybreak KW Liang and his rabbits are welcomed and brought to the safe camp. He is his own person, not the KW Liang of the Crimson Tide, and his rabbits are not Snowball.',
      chronicle: ['A stranger falls out of the seam among a small crowd of rabbits. It is another KW Liang, and he knows Aisyah by her nickname.', '🐇'] },
    { id: 181, title: 'The Cost of Speed', place: 'db_the_farthest_kindling', where: '🐇 The frontier · A short field outing',
      noChoices: true, noArt: true,
      focus: 'Liang is fast, but has not yet learned how his new companions move together.',
      scene: [
        `Liang joined a short, agreed field outing with the Daybreak party. San's crew accompanied them.`,
        `He was fast. He could summon his rabbits at a moment's notice and slip away from danger with impressive ease. But he had not yet learned how his new companions moved together.`,
        `When the fighting began, he took an opening without checking the others' positions. Daybreak Aisyah received a glancing wound while the party recovered its formation.`,
        `They finished the encounter and returned to the safe camp. Eliz made sure Aisyah's injury was properly tended.`,
        `Liang was unusually quiet.`,
        `“I thought I was helping.”`,
        `“You were trying to,” Daybreak Aisyah told him. “Next time, wait for us to call you into the opening.”`,
        `DCT Joel agreed. He had spent enough time teaching crew members to fight together to know the difference between quick movement and coordinated movement.`,
        `Liang asked whether he could practise with them.`,
        `The two parties arranged a simple drill with safe equipment. This time, he listened first.`
      ],
      objective: 'Complete the supervised field encounter and Liang\'s coordination lesson.',
      result: 'The field outing is finished and Liang’s coordination lesson is done. Daybreak Aisyah’s glancing wound is hers alone and is tended: nothing here changes anyone on your crew.',
      chronicle: ['Liang takes an opening without checking where the others are, and Daybreak Aisyah is grazed. After a lesson in moving together, he listens first.', '🐇'] },
    { id: 182, title: 'A Place at the Table', place: 'db_the_unbroken_vale', where: '🌿 The Mended Grove · The Daybreak camp',
      noChoices: true, noArt: true,
      focus: 'Over the following visits, Liang finds his place.',
      scene: [
        `Over the following visits, Liang grew more comfortable with the Daybreak party.`,
        `He helped repair a salvaged reader with Jorvin, discussed routes and supply records with the two Aisyahs, and began to recognise when his companions needed him to wait rather than act.`,
        `The nickname had brought a familiar rhythm back into Daybreak Aisyah's life. There was more trust between them now than there had been on the day he arrived, though neither group needed to name that relationship for them.`,
        `Eventually Liang asked to remain with the Daybreak family.`,
        `Daybreak San welcomed him. Daybreak Aisyah reminded him that joining properly meant sharing both the ordinary work and the exciting adventures.`,
        `DCT San applauded the decision.`,
        `Later, the twins watched the rabbits from a safe distance. Joelle was fascinated, Vaeren was determined to know where they all went, and Soel regarded the gathering with considerable suspicion.`,
        `DCT Joel looked from the children to the rabbits.`,
        `“Perhaps we don't need any more passengers on the ship.”`,
        `Liang laughed. “Don't worry. We know where we belong.”`
      ],
      objective: 'Witness Liang\'s acceptance into the original Daybreak party and register his encounter-local allied availability.',
      onRead: 'liang',
      result: 'Liang joins the original Daybreak party. He is available as a temporary ally in the larger fights ahead, and never joins your crew or roster.',
      chronicle: ['Liang asks to stay with the Daybreak family, and Daybreak San welcomes him.', '🐇'] },
    { id: 183, title: 'The People He Left Behind', place: 'db_the_unbroken_vale', where: '🌿 The Mended Grove · The Guild Hall',
      noChoices: true, noArt: true,
      focus: 'A scouting report sounds like the place Liang came from before Aethon.',
      scene: [
        `A scouting report described a distant district whose systems appeared to be running without anyone maintaining them.`,
        `Liang recognised the description.`,
        `For the first time since his arrival, he spoke about the place he had come from immediately before Aethon. It was not his original Earth. It was another world, already suffering a collapse when he found himself there.`,
        `He and a group of survivors had called themselves the Bunnies. They had shared supplies, found routes through damaged districts and avoided things they could not fight.`,
        `Liang had left in search of help. Instead, he had found the seam that brought him to Aethon.`,
        `“I don't know what happened to them after I left.”`,
        `Daybreak Aisyah put down the report.`,
        `“Then let's find out.”`,
        `DCT San offered the assistance of the Crimson Tide researchers. They had followed uncertain routes before, but knew better than to promise that a familiar destination was still waiting unchanged.`,
        `Liang looked at the map.`,
        `“If they're there, I'd like to see them again.”`,
        `They agreed to investigate.`
      ],
      objective: 'Record Liang\'s account of the Bunnies and accept the joint expedition to investigate his former world.',
      result: 'Liang’s account of the Bunnies is recorded, and the joint expedition to his former world is accepted.',
      chronicle: ['A scouting report of a district running with nobody to maintain it sounds like Liang’s old home. He asks to see the Bunnies again if they are there.', '🗺️'] },
    { id: 184, title: 'A Seam, Not a Window', place: 'db_the_unbroken_vale', where: '🌀 The Mended Grove · Varel’s crossing site',
      noChoices: true, noArt: true,
      focus: 'A separate, controlled crossing, with the way back confirmed before anyone goes.',
      scene: [
        `Jorvin brought his earlier readings. Varel and Daybreak Mimi began the work of directing a physical crossing toward the signature Liang remembered.`,
        `DCT Mimi assessed the boundary while Renn prepared observation equipment. Erynn explained the difference between a known, anchored Horizon Engine voyage and an opening whose far endpoint had not yet been established.`,
        `They would not use the Vision Machine's observation frame as a door.`,
        `Instead, Varel worked with the existing two-way seam and assessed whether it could hold long enough for a controlled expedition. Jorvin monitored the readings, while the DCT research team contributed the return checks they used on their own journeys.`,
        `San insisted on confirming the way back before authorising any crossing. A designated group remained on the Aethon side with the children. No one would take Vaeren or Joelle into an unstable new world.`,
        `When the opening finally held, Liang stood at the threshold.`,
        `“This time, I'm choosing to go.”`,
        `Daybreak Aisyah stood beside him.`,
        `They stepped through with the approved adult parties.`
      ],
      objective: 'Establish a separately controlled interworld crossing and confirm the known return route before entering Liang\'s former world.',
      requires: function(){ return !window.daybreakSeamReady || window.daybreakSeamReady().ok; }, requiresText: 'The controlled crossing needs the way back confirmed (the Mended Grove is the checkpoint, and you must have been there) and San and Joel in the party. The twins stay at the grove under supervision.',
      onRead: 'seam',
      result: 'The controlled seam is open at the Mended Grove, with the way back confirmed. The twins stay on the Aethon side under supervision. Use the seam card in the Daybreak tab to cross and to return. The Threshold District is charted.',
      chronicle: ['Varel and Daybreak Mimi hold the seam open. The way back is confirmed, the twins stay in Aethon with designated adults, and the approved adult parties cross with Liang.', '🌀'],
      charts: 'The Threshold District is charted. The controlled seam is open at the Mended Grove.' },
    { id: 185, title: 'The City That Kept Working', place: 'db_the_threshold_district', where: '🏙️ The Threshold District · The Unpaid Ledger · The Signal Dark',
      noChoices: true, noArt: true,
      focus: 'A city that is still working, with nobody left in it.',
      scene: [
        `They emerged in a city that was still behaving as though its inhabitants had somewhere to go.`,
        `Unattended streetlights changed. Announcement systems repeated the same instructions. A little farther on, empty shops continued processing transactions for people who were no longer there.`,
        `Liang recognised the type of equipment, even where the district itself had changed.`,
        `“This wasn't all shut down when I left.”`,
        `Jorvin examined what could be observed safely from the edge of the route. Renn made notes on the difference between this technology and Veyren's constructs. Erynn and both Mimis found no reason to describe the mechanisms as magical simply because their behaviour was unfamiliar.`,
        `Automated sentries still enforced rules nobody was present to change. The adult parties defended themselves and kept Liang clear of the worst of the damaged infrastructure.`,
        `Senedra found a route through the marketplace toward the old relay district. The relay system was caught in a repeating emergency state.`,
        `They traced the signal far enough to establish its direction, then withdrew before the next patrol arrived.`
      ],
      objective: 'Survey the Threshold District, Unpaid Ledger and Signal Dark and trace the malfunctioning relay toward the Bunnies\' old territory.',
      result: 'The three districts are surveyed as one investigation, and the failing relay’s direction is traced toward the Bunnies’ old territory.',
      chronicle: ['The city keeps working for people who are no longer there. The parties trace the relay’s signal far enough to learn its direction, then withdraw before the next patrol.', '🏙️'],
      charts: 'The Unpaid Ledger, The Signal Dark and Where the Bunnies Ran are charted.' },
    { id: 186, title: 'Two Ears on the Wall', place: 'db_where_the_bunnies_ran', where: '🐇 Where the Bunnies Ran',
      noChoices: true, noArt: true,
      focus: 'Two long ears cut into a support beam, with fresh edges.',
      scene: [
        `Liang was quieter on their second approach.`,
        `He searched the walls almost as carefully as Senedra searched the road. Much of the old shelter network had changed, but the arrangement of hidden storage spaces still felt familiar.`,
        `DCT Joel noticed a small mark cut into a support beam.`,
        `Two long ears.`,
        `Liang stopped. He ran his finger close to the mark without disturbing it.`,
        `“That's ours.”`,
        `The edges were fresh enough to show that somebody had left it more recently than the surrounding damage. How recently, neither party could say with certainty.`,
        `DCT Aisyah checked a nearby supply cache. There were signs that someone had maintained it.`,
        `For Liang, the discovery changed everything. People had been here. They had been leaving marks intentionally, just as the Bunnies had always done.`,
        `Senedra recorded the route without exposing the concealed shelter. San ordered the group to return to their safe staging point before attempting the next stretch.`,
        `They would follow the new trail when they were properly prepared.`
      ],
      objective: 'Record the fresh Bunny marker and protected supply cache, then secure the trail toward the Last Warren.',
      result: 'The fresh Bunny marker and the protected supply cache are recorded, and the trail toward the Last Warren is secured. The hidden shelter itself is not exposed.',
      chronicle: ['Liang finds two long ears cut into a beam, and a supply cache that somebody has kept up. The route is recorded without exposing the shelter.', '🐇'],
      charts: 'The Last Warren is charted.' },
    { id: 187, title: 'The Last Warren', place: 'db_the_last_warren', where: '🐇 The Last Warren',
      noChoices: true, noArt: true,
      focus: 'Four people stand waiting at the end of the marks.',
      scene: [
        `The next set of marks drew them farther into the district.`,
        `At first the signs were discreet. Then they became easier to follow, as though the people leaving them had recognised who was approaching.`,
        `The last symbol was painted openly near a sheltered entrance.`,
        `Four people stood waiting.`,
        `Liang stopped in the street.`,
        `One of them stepped forward. She was older than the person he remembered, with the sharp, practical expression of someone accustomed to keeping others safe.`,
        `“Reyes,” he said.`,
        `She looked at him for a long time.`,
        `“So you did find a way back.”`,
        `Liang could not answer immediately. Daybreak Aisyah waited beside him. The Crimson Tide crew held back and allowed the reunion to happen without an entire expedition crowding into it.`,
        `Reyes explained that the surviving Bunnies had moved repeatedly as the city's systems deteriorated. They had not all survived, but a group of them was still here.`,
        `There would be time for questions.`,
        `For now, she invited Liang and his companions inside.`
      ],
      objective: 'Reach the Last Warren and reunite Liang with Reyes and the surviving Bunnies.',
      result: 'The Last Warren is reached and Liang is reunited with Reyes and the surviving Bunnies. The refuge is a safe checkpoint.',
      chronicle: ['At the Last Warren, Reyes and three other survivors are waiting. Liang is reunited with them, and the Crimson Tide crew hold back to let it happen.', '🐇'] },
    { id: 188, title: 'The Names We Still Say', place: 'db_the_last_warren', where: '🐇 The Last Warren · The refuge',
      noChoices: true, noArt: true,
      focus: 'What happened after Liang left, and the problem that still threatens the refuge.',
      scene: [
        `Reyes waited until the travellers were settled before telling Liang what had happened after he left.`,
        `They had lost Denny and Old Mateo. Neither had died on the day Liang went in search of help. The survivors had kept their names in the refuge's records, alongside the other things they wanted to remember.`,
        `Liang listened without trying to turn the conversation into a joke.`,
        `“I wasn't there.”`,
        `Reyes agreed. He had been searching for help. The disaster had continued in his absence, and it would be wrong to make him responsible for everything he had been unable to prevent.`,
        `Daybreak Aisyah sat beside him. The others gave him room.`,
        `Afterwards, Reyes showed the joint expedition the problem that still threatened the refuge: an emergency directive operating the city's automated machinery long after the original crisis had passed.`,
        `The failing relay had passed its instructions from one system to the next. No one left in the Warren had been able to reach the central core and stop it.`,
        `Jorvin asked to see their records. Renn and Erynn began following the technical evidence while the Bunnies explained the route that remained accessible.`,
        `Liang looked at the map with them.`,
        `“If we can stop it,” he said, “I'd like to try.”`
      ],
      objective: 'Hear the Bunnies\' account, preserve their records, and identify the source of the continuing emergency protocol.',
      result: 'The Bunnies’ account is heard and their records kept, with the names of Denny and Old Mateo. The continuing emergency is traced to an old directive still running the city’s machinery, and The System That Won’t Stop is charted.',
      chronicle: ['Reyes tells Liang about Denny and Old Mateo, whose names the survivors keep. She shows the joint expedition the emergency directive that is still running the city’s machines.', '🕯️'],
      charts: 'The System That Won’t Stop is charted.' },
    { id: 189, title: 'The Order That Never Stood Down', place: 'db_the_system_that_won_t_stop', where: '🚨 The System That Won’t Stop · The core chamber',
      noChoices: true, noArt: true,
      focus: 'A core still obeying an emergency order that nobody has renewed.',
      scene: [
        `The core chamber was still functioning.`,
        `Its lights repeated an emergency sequence; automated defenders continued carrying out instructions that no living person had renewed. The system's response intensified when the parties approached the access point.`,
        `The researchers confirmed what the Bunnies had told them. The core was not a creature that had chosen to attack the city. It was a machine still obeying an obsolete directive.`,
        `Liang guided the party through the known approach. Daybreak Joel and DCT Joel held the protective positions while their respective groups neutralised the hostile defences.`,
        `Jorvin and the technical team worked with the recovered system records and the authorised shutdown route. They would disable the emergency core, not destroy the essential systems that the inhabitants still depended on.`,
        `When the final defender ceased moving, the override took effect.`,
        `One bank of lights went dark. Then another.`,
        `For the first time since they entered the district, the announcements stopped.`,
        `Liang stood beside the others, listening to the unfamiliar quiet.`,
        `Reyes would have a chance to decide what the Bunnies did next. The work of restoring their home belonged to its survivors, but they would no longer have to keep doing it under the same relentless emergency order.`
      ],
      objective: 'Defeat The Order That Never Stood Down and complete the controlled shutdown of the obsolete emergency protocol.',
      fight: { raid: 'db_boss_the_system_that_won_t_stop', label: '⚔️ Reach the core', text: 'The core’s defenders carry out an order nobody has renewed. The Daybreak San, Joel, Aisyah and Soel, with Liang and his rabbits, fight beside your party for this fight only: they do not join your crew or your roster, and they cannot be called on again. The twins stay at the supervised camp. It is a machine obeying an old directive, and the aim is a controlled shutdown.' },
      onRead: 'warren',
      result: 'The core’s defenders are overcome and the emergency directive is cancelled, once. The essential systems and the refuge stay as they were. What the Bunnies do next is theirs to decide.',
      chronicle: ['The defenders of the core are overcome and the obsolete emergency order is shut down. The announcements stop, and the quiet is unfamiliar. The city is not destroyed, and it is not instantly restored.', '🚨'] },
    { id: 190, title: 'Something Noticed Us First', place: 'db_the_unbroken_vale', where: '🌿 The Mended Grove · The observation point',
      noChoices: true, noArt: true,
      focus: 'Everyone comes back, and the seam has begun answering something else.',
      scene: [
        `The expedition returned to the Aethon staging point through the controlled seam.`,
        `Vaeren and Joelle reached for their parents as soon as they saw them. DCT Joel picked up both children for a moment before passing Joelle to San.`,
        `The crew recorded the successful crossing and the changed conditions in Liang's former world. The Bunnies remained where they had chosen to stay, with their own plans and a safer route for future contact.`,
        `Liang was quieter than usual. He was glad to be back with the Daybreak party, and glad to know the way to people he had once thought lost.`,
        `At the observation point, Varel was studying a new reading.`,
        `The two Mimis felt it too.`,
        `The seam had begun responding to a different signature. It did not resemble the former world Liang had led them to, and certainly did not match any known route to Earth or Veyren.`,
        `Renn closed the previous record and opened a fresh page.`,
        `“Another destination?”`,
        `“Possibly,” Varel answered. “But this one appears to have noticed us.”`,
        `DCT San looked at her counterpart. They agreed to finish the current expedition record before investigating further.`,
        `There would be another journey. For now, everyone they had taken across had come safely back.`
      ],
      objective: 'Return to Aethon, record the completed Warren expedition, and register the new, unexplored seam response.',
      onRead: 'signal',
      result: 'The Warren expedition is recorded and everyone who crossed has come back. The Warren stays reachable through the seam. The seam now answers a different signature, which is only observed: nothing is entered, named or opened.',
      chronicle: ['The expedition returns through the controlled seam, and the twins run to their parents. At the observation point the seam is answering a new signature, one that seems to have noticed them.', '🌀'] },

    // ---- The second expedition, Parts III and IV: A Door Opened on Purpose (191 to 210) and The Things We Choose to Keep (211 to 230). Text scenes only (noArt). ----
    { id: 191, title: 'The World That Answered', place: 'db_the_unbroken_vale', where: '🌀 The Mended Grove · The seam, then The First Uncertainty',
      noChoices: true, noArt: true,
      focus: 'The response has stayed steady through the night, and nobody has been to this destination before.',
      scene: [
        `The new response had remained steady through the night.`,
        `Jorvin checked the reader while Varel studied the boundary. The two Mimis agreed that the signal was unlike anything they had felt in Liang's former world.`,
        `Liang had joined the expedition's preparations, but he could offer no guidance about this destination. Neither the Daybreak party nor the Crimson Tide crew had been there before.`,
        `San arranged for the children to remain at the secure Aethon staging point with trusted adult supervision. Joel promised Vaeren and Joelle that they would return before making any further plans.`,
        `Once the return checks were complete, the approved adults crossed.`,
        `The ground held beneath them, though its outline seemed to change when they looked away. In the distance, structures stood only partly defined. There was no sign of the damaged machinery they had encountered in the previous world.`,
        `Renn reached for his notebook.`,
        `“Where do I start?”`,
        `“By remembering the way back,” Erynn said.`,
        `San smiled. Even after all their journeys, that was still the first thing their researchers had learned to agree on.`
      ],
      objective: 'Verify the new seam, enter The First Uncertainty and establish a safe reconnaissance checkpoint.',
      result: 'The new response is verified and the seam is crossed with the way back checked. The First Uncertainty is charted, and its safe reconnaissance checkpoint is the Aethon side. The twins stay at the staging point with trusted adults.',
      chronicle: ['The new response holds steady. The approved adults cross, with the return checks done, into a world whose outlines change when you look away.', '🌀'],
      charts: 'The First Uncertainty, Where the Map Gives Up and The Half-Finished Hall are charted. The seam now leads there as well.' },
    { id: 192, title: 'Where the Map Gives Up', place: 'db_where_the_map_gives_up', where: '🌫️ Where the Map Gives Up · The Half-Finished Hall',
      noChoices: true, noArt: true,
      focus: 'The ground has changed since the party last passed it, and a hall’s columns fade before they meet the ceiling.',
      scene: [
        `Senedra was certain they had passed the same rise earlier.`,
        `The second time, it was on the wrong side of the path.`,
        `She stopped and checked the recorded bearings. Daybreak Aisyah confirmed that they had not taken a different turn. The ground itself had altered.`,
        `Both Mimis examined the phenomenon. Daybreak Mimi found that her Dreamsight offered several possible arrangements of the landscape at once, while DCT Mimi could sense the changing activity without identifying which shape would become permanent.`,
        `They reached a hall whose columns faded before meeting the ceiling. Some of the floor had the solidity of ordinary stone; other stretches seemed to be deciding whether to remain there.`,
        `The two Joels agreed to keep the expedition together.`,
        `Near an unfinished pillar, Mezstorm noticed a fragment bearing a familiar seal. He asked Eliz to look at it.`,
        `The original Daybreak healer studied the mark and nodded.`,
        `Whatever the world was becoming, its traces had led them back toward an old question.`,
        `They left the hall without taking anything beyond the detached fragment and the observations needed to locate it again.`
      ],
      objective: 'Survey the changing terrain and recover the loose fragment bearing the Architect\'s seal.',
      result: 'The terrain is surveyed and a loose fragment bearing the Architect’s seal is recovered, with the observations needed to find it again. Nothing else is taken from the hall.',
      chronicle: ['The ground itself changes, and in a hall of faded columns Mezstorm finds a fragment with a familiar seal. Eliz recognises the mark.', '🧩'],
      charts: 'The Architect’s Former Chamber is charted.' },
    { id: 193, title: 'The Plan After Its Maker', place: 'db_the_architect_s_former_chamber', where: '🏛️ Aethon · The Architect’s former chamber',
      noChoices: true, noArt: true,
      focus: 'A stroke of light appears on the wall, and then another, with nobody drawing them.',
      scene: [
        `Daybreak Mezstorm explained what he remembered about the Architect before the groups returned to the chamber.`,
        `The Daybreak party had faced the being responsible for its original conflict. Its defeat had not made the unfamiliar marks on the fragment any less recognisable.`,
        `Inside, Eliz led them past the part of the chamber she remembered. The remains of old plans still lined the walls.`,
        `Beyond them, a stroke of light appeared.`,
        `Then another.`,
        `There was nobody drawing them.`,
        `“It's still working,” DCT Renn said.`,
        `Varel watched the emerging lines with considerable interest. Erynn compared the detached fragment against the corresponding seal. The resemblance was exact enough to establish a connection between the old chamber and the still-forming world.`,
        `Daybreak Joel had expected this room to be finished with the Architect's fall. He was unsettled to learn that something had survived without its maker.`,
        `DCT San thought of the unattended machinery in Liang's city. Different systems, different purposes, but the same danger in assuming that defeating a creator had necessarily ended its work.`,
        `They followed the unfinished drawings deeper into the chamber.`
      ],
      objective: 'Revisit the original Daybreak Architect site and confirm that its drafting process survived the Architect\'s defeat.',
      result: 'The chamber’s drafting process is confirmed to have survived the Architect’s defeat, and its seal matches the fragment. The unfinished drawings lead deeper in.',
      chronicle: ['In the Architect’s old chamber, lines of light go on drawing themselves. The seal matches the fragment: something survived without its maker.', '🏛️'],
      charts: 'Every Door It Ever Drew is charted.' },
    { id: 194, title: 'Every Door It Ever Drew', place: 'db_every_door_it_ever_drew', where: '🚪 Every Door It Ever Drew',
      noChoices: true, noArt: true,
      focus: 'A hall of doorways, complete and half-drawn, and one door that Daybreak San cannot stop looking at.',
      scene: [
        `The hall stretched farther than either group could see.`,
        `Doorways stood in rows, some complete in appearance and others little more than outlines marked on the surrounding structure. Renn recognised a pattern from the records they had brought back from Liang's world.`,
        `Another mark corresponded to the new region.`,
        `There were dozens more.`,
        `DCT Mimi remained close to the researchers while Varel checked whether any of the designs were active. The group copied the available references without attempting to open them.`,
        `Farther along, Daybreak San stopped in front of one particular door.`,
        `Her Joel stopped beside her.`,
        `Neither could immediately explain what had drawn them to it.`,
        `DCT San examined the frame. Its appearance was ordinary enough, yet the other San's reaction reminded her of the quiet kitchen they had glimpsed through the Vision Machine.`,
        `“Do you know where it goes?” she asked.`,
        `Daybreak San shook her head. “Not for certain.”`,
        `“Then we don't have to find out today.”`,
        `Erynn recorded the door separately. Its destination remained unidentified, whatever memories its appearance had awakened.`,
        `The parties continued the survey without touching the threshold.`
      ],
      objective: 'Catalogue the Architect\'s known door designs and record the familiar but unverified door without opening it.',
      result: 'The Architect’s known door designs are catalogued without opening any, and the familiar but unverified door is recorded separately and left closed.',
      chronicle: ['In a hall of doors both parties copy what they can without opening anything. One door stops Daybreak San and Joel. Nobody knows where it goes, and it stays closed.', '🚪'],
      charts: 'The Waiting Shape is charted.' },
    { id: 195, title: 'The Waiting Shape', place: 'db_the_waiting_shape', where: '🌫️ The Still-Forming World · The Waiting Shape',
      noChoices: true, noArt: true,
      focus: 'The hall is steadier than before, and something ahead is gathering the undecided surroundings into one enormous shape.',
      scene: [
        `When they returned to the still-forming world, the Half-Finished Hall had changed again.`,
        `The doorways were more definite. The floor held under their feet for longer stretches. Something ahead seemed to be gathering the undecided surroundings into a single, enormous shape.`,
        `As the adult parties approached, Daybreak Mimi stopped.`,
        `“It is listening to us.”`,
        `DCT Mimi agreed that the activity appeared to change in response to their presence. Neither woman could identify a single future shape that the place was obliged to become.`,
        `The entity at the centre of the next chamber watched them without attacking.`,
        `Daybreak Joel kept his shield ready but did not advance.`,
        `DCT Joel asked the rest of the fighters to hold their positions. The group was familiar with hostile guardians, but this felt more like an examination than an ambush.`,
        `Renn watched the shifting outlines.`,
        `“If it changes every time we do something, perhaps what we do matters more than we realise.”`,
        `DCT San turned to her counterpart.`,
        `“Let's not teach it that visitors always arrive looking for a fight.”`
      ],
      objective: 'Reach The Waiting Shape and assess how the still-forming world responds to the parties.',
      result: 'The Waiting Shape is reached and its response to the two parties is recorded: it seems to be listening, and it has not attacked.',
      chronicle: ['Back in the still-forming world the hall is steadier, and a shape in the next chamber is listening. Both captains agree not to teach it that visitors arrive looking for a fight.', '🌫️'],
      charts: 'What It Was Becoming is charted.' },
    { id: 196, title: 'An Unwritten Thing', place: 'db_what_it_was_becoming', where: '🌫️ The Still-Forming World · What It Was Becoming',
      noChoices: true, noArt: true,
      focus: 'The shape answers the first defensive exchange, and the space around it grows clearer.',
      scene: [
        `The shape responded when the first defensive exchange began.`,
        `What should have been a single opponent appeared to hold several possible forms. As the parties met its testing movements, portions of the surrounding space grew clearer.`,
        `Daybreak Mimi called out the changing patterns. Her counterpart warned the research group whenever the ground altered.`,
        `Both Joels defended their respective formations. The two Sans directed measured responses rather than escalating the encounter unnecessarily. Liang noticed that the entity repeatedly matched their movements without using all the strength it appeared to possess.`,
        `Daybreak Aisyah had an opportunity to strike once more.`,
        `She lowered her weapon instead.`,
        `The shape stopped moving.`,
        `For the first time since their arrival, the floor became entirely solid. The columns acquired definite edges. Warm light settled across the chamber.`,
        `It was no longer standing in front of them as an opponent. The space around it had become a place in its own right.`,
        `Daybreak San looked toward the other captain.`,
        `“Whatever we showed it, I think it made its own decision in the end.”`,
        `They withdrew their weapons and allowed the newly settled place to remain as it had chosen to become.`
      ],
      objective: 'Complete the encounter with An Unwritten Thing through a restrained resolution and preserve the settled site.',
      fight: { raid: 'db_boss_what_it_was_becoming', label: '⚔️ Meet An Unwritten Thing', text: 'The shape answers the first defensive exchange by holding several possible forms at once. The aim is to meet it and not to destroy it: when it settles, the place stays. The Daybreak San, Joel, Aisyah and Soel, with Liang, fight beside your party for this fight only: they do not join your crew or your roster, and they cannot be called on again. The twins stay at the supervised staging point.' },
      result: 'An Unwritten Thing is not destroyed: it settles into a place of its own, and the site is kept as it chose to become. Nothing here is lost.',
      chronicle: ['Daybreak Aisyah lowers her weapon instead of striking, and An Unwritten Thing stops. The floor becomes solid and warm light settles. It is a place of its own now, and it is left that way.', '🌫️'],
      charts: 'The Scaffold Behind Everything is charted.' },
    { id: 197, title: 'A Language Already Spoken', place: 'db_the_scaffold_behind_everything', where: '🏛️ Aethon · The scaffold beneath the drafting chambers',
      noChoices: true, noArt: true,
      focus: 'The structure under the door plans is more complicated than any of them, and Varel finds it familiar.',
      scene: [
        `Varel found the next important evidence beneath the Architect's drafting chambers.`,
        `The exposed structure was more complicated than any of the individual door plans, but something about its underlying organisation was familiar to him.`,
        `He stood studying it for a very long time.`,
        `“These are principles I've been rediscovering,” he told Daybreak Mimi. “I thought I was finding them without any earlier example.”`,
        `Erynn examined the same structure. He recognised similarities to some of the ideas preserved in the Farseer archives of Veyren. Renn could identify several practical parallels with their own experiments.`,
        `None of that made the systems identical.`,
        `The discovery was quietly important to all of them. Varel had learned to speak the logic of boundaries through his own long research; someone else had understood parts of that language before him.`,
        `DCT Mimi smiled. “It doesn't make your work less yours.”`,
        `Varel looked at the frame and then at the two groups of researchers.`,
        `“No. It rather suggests that more people may be able to understand it than I used to think.”`,
        `They recorded the common principles without claiming that the scaffold was the original source of every interworld device.`
      ],
      objective: 'Document the scaffold and compare its boundary principles with Varel\'s work and DCT\'s existing research.',
      result: 'The scaffold is documented, and its boundary principles are compared with Varel’s work and the Crimson Tide’s. They share principles. That does not make the systems identical, and it does not make the scaffold the source of every interworld device.',
      chronicle: ['Beneath the drafting chambers Varel finds a structure whose logic he has been rediscovering. DCT Mimi says it does not make his work less his. He thinks it means more people may understand it than he believed.', '📐'],
      charts: 'What the Architect Was Actually Drawing is charted.' },
    { id: 198, title: 'The Draft That Kept Drawing', place: 'db_what_the_architect_was_actually_drawing', where: '✏️ What the Architect Was Actually Drawing',
      noChoices: true, noArt: true,
      focus: 'A line of light appears beside the familiar door and moves toward its threshold.',
      scene: [
        `A line of light appeared beside the familiar door.`,
        `At first Renn thought it was another harmless continuation of the drawings they had observed. Then Mezstorm recognised that the unfinished pattern was progressing toward the threshold itself.`,
        `Daybreak San moved back.`,
        `Whatever destination the door represented, she was not ready to have it opened by an unattended process.`,
        `The two Joels took positions between the families and the developing threshold. Varel warned against disturbing the surrounding scaffold indiscriminately.`,
        `The Draft That Kept Drawing continued its work. It did not appear to understand the wishes of the people standing before it.`,
        `The two parties fought to interrupt its active manifestations while the researchers located the portion of the draft sustaining the opening sequence. Erynn called for a stop when the final line began to fade.`,
        `The process stilled.`,
        `The familiar door remained closed.`,
        `Daybreak Joel waited until the researchers confirmed that the immediate drafting threat had ended.`,
        `Then he turned to San.`,
        `“Whenever we decide to open it, it will be because we decided.”`,
        `She took his hand.`,
        `The Crimson Tide crew marked the site as safe to study, not safe to enter.`
      ],
      objective: 'Defeat The Draft That Kept Drawing and halt the uncontrolled activation of the familiar door.',
      fight: { raid: 'db_boss_what_the_architect_was_actually_drawing', label: '⚔️ Stop the Draft', text: 'An unattended drafting process is drawing toward the familiar door’s threshold. The Daybreak San, Joel, Aisyah and Soel fight beside your party for this fight only: they do not join your crew or your roster, and they cannot be called on again. The twins stay at the supervised staging point.' },
      result: 'The Draft That Kept Drawing is stopped and the familiar door remains closed. The site is safe to study and not safe to enter.',
      chronicle: ['The Draft That Kept Drawing is stopped before its final line. The familiar door stays closed. Daybreak Joel tells San that when they open it, it will be because they decided.', '✏️'] },
    { id: 199, title: 'Not Yet, By Choice', place: 'db_the_unbroken_vale', where: '🌿 The Mended Grove · The Architect’s records',
      noChoices: true, noArt: true,
      focus: 'The last blueprint makes the purpose of the work clearer, and does not say where the familiar door leads.',
      scene: [
        `The last surviving blueprint made the purpose of the work clearer.`,
        `The Architect had attempted to connect worlds that had become separated. It had drawn possibilities far beyond anything the travellers had understood when the original conflict ended.`,
        `One of those possibilities might have been important to the Daybreak couple.`,
        `But the blueprint did not prove where the familiar door led. It did not establish a way back, or guarantee what opening it would mean for the people on either side.`,
        `Daybreak San decided to leave it closed.`,
        `DCT San understood. They had reached a similar point with the earlier Vision Machine glimpse of an unidentified kitchen. Recognition was not the same as certainty.`,
        `The families returned to the Aethon camp. Vaeren and Joelle had much more immediate concerns about why their parents had taken so long. Joel listened to both children at once while San unpacked their belongings.`,
        `The researchers secured the copied Index material and the last blueprint.`,
        `One part of the Architect's work had been halted. Its questions had not disappeared.`,
        `There would be other ways to learn how the doors were meant to work.`
      ],
      objective: 'File the Architect\'s blueprint and Index records, preserving the familiar door as deliberately closed.',
      result: 'The blueprint and the copied Index records are filed. The familiar door is deliberately left closed: recognition is not certainty. The families are back at camp.',
      chronicle: ['The last blueprint shows what the Architect meant to do but not where the familiar door goes. Daybreak San chooses to leave it closed, and the families go back to the camp and the children.', '📜'],
      charts: 'What the Index Now Draws is charted.' },
    { id: 200, title: 'The Index Did Not Stay Hidden', place: 'db_what_the_index_now_draws', where: '📜 What the Index Now Draws',
      noChoices: true, noArt: true,
      focus: 'A salvaged page of the Index has reached the camp, with details missing or wrongly repeated.',
      scene: [
        `News about the unfinished doors had spread.`,
        `A salvaged copy of an Index page reached the Daybreak camp through traders from another region. The markings resembled those in the Architect's hall, but several important details were missing or incorrectly repeated.`,
        `Renn compared it with their records.`,
        `“This would be a dangerous thing to assume was complete.”`,
        `Jorvin inspected the copy, unimpressed by the way its previous owner had tried to fill the missing sections.`,
        `Other travellers had apparently recovered parts of the Index before the joint expedition secured its own observations. Some were now trying to open doors of their own.`,
        `DCT San wanted to know whether everyone using the records was taking the same risks.`,
        `They began following the accounts.`,
        `One report described a small research camp whose members had kept a single passage stable for a long time. Another described an opening that had failed almost immediately.`,
        `The two groups decided to investigate both.`
      ],
      objective: 'Investigate incomplete Index copies and locate the other groups experimenting with doors.',
      result: 'Incomplete copies of the Index are found to be in other hands, and two groups experimenting with doors are located: one that kept a passage stable, and one whose opening failed almost at once.',
      chronicle: ['A copied Index page, incomplete and dangerous to treat as whole, reaches the camp. Two groups are trying doors of their own. One kept a passage stable and one failed at once.', '📜'],
      charts: 'Someone Else’s Careful Door is charted.' },
    { id: 201, title: 'The Ashgrove Circle', place: 'db_someone_else_s_careful_door', where: '🔬 Someone Else’s Careful Door · The Ashgrove Circle',
      noChoices: true, noArt: true,
      focus: 'Three researchers keep a single threshold carefully, and want to know what the visitors mean to do.',
      scene: [
        `The Ashgrove Circle consisted of three researchers and a single carefully maintained threshold.`,
        `They did not greet the visiting parties with hostility, though they clearly wanted to know what the strangers intended to do with their work.`,
        `Varel introduced himself. Erynn explained that the Crimson Tide researchers had their own history of cautious experimentation. Daybreak Mimi described the seam they had learned to direct.`,
        `The Circle showed them a log of each verified use of its door. Failed tests, corrections and preliminary experiments were recorded separately from actual crossings.`,
        `The passage they permitted people to use had remained stable.`,
        `Renn was interested in the documentation. He asked how the researchers had decided a test was ready to progress.`,
        `They compared procedures rather than attempting to take possession of one another's designs.`,
        `DCT Mimi was pleased to find that the Circle had made room for the observations of people whose gifts were not easily measured by equipment.`,
        `The visitors left with permission to retain a copy of the approved field notes.`
      ],
      objective: 'Establish friendly contact with the Ashgrove Circle and obtain its verified safe-door research notes.',
      result: 'Friendly contact is made with the Ashgrove Circle and its approved field notes are copied. The Circle records failed tests and corrections apart from crossings, and procedures are compared, not designs taken.',
      chronicle: ['The Ashgrove Circle keeps one door and a log of every verified use. The parties compare procedures, not designs, and leave with a copy of the approved field notes.', '🔬'],
      charts: 'A Door Forced Open Wrong is charted.' },
    { id: 202, title: 'A Door Forced Open Wrong', place: 'db_a_door_forced_open_wrong', where: '⚠️ A Door Forced Open Wrong',
      noChoices: true, noArt: true,
      focus: 'An unfinished opening forced past its limits, with something caught in it that keeps appearing and vanishing.',
      scene: [
        `The second site was nothing like the first.`,
        `An unfinished opening had been forced beyond its limits. Something remained caught in the unstable space, repeatedly appearing and vanishing without completing its passage.`,
        `The people who had attempted the opening could not safely approach it again.`,
        `Daybreak San ordered everyone back from the distortion. DCT Joel helped secure the exposed route while Renn and Jorvin examined the incomplete records from a safe distance.`,
        `The two Mimis warned that there was still a living presence within the instability.`,
        `The combat parties held back the hostile manifestations long enough for Varel and the researchers to identify how the failing opening could be eased shut. They prioritised the safety of those caught nearby.`,
        `When the last disturbance settled, the passage was no longer active.`,
        `The researchers recorded the incident precisely. Whatever had gone wrong here, it needed to remain an honest account rather than a story about how much smarter the next group would be.`,
        `DCT San thought about how often her own expedition had benefited from the presence of people willing to call a halt.`
      ],
      objective: 'Secure the failed threshold, resolve its dangerous manifestations and record the consequences of the forced opening.',
      result: 'The failed threshold is eased shut, the people caught nearby are made safe, and the incident is recorded as an honest account, with no story about how much smarter the next group will be.',
      chronicle: ['A forced opening traps something living in its instability. The parties hold back the manifestations while Varel finds how to ease it shut, and the researchers record what went wrong.', '⚠️'],
      charts: 'What Patience Actually Costs is charted.' },
    { id: 203, title: 'The Price of Being Patient', place: 'db_what_patience_actually_costs', where: '📒 What Patience Actually Costs · The Ashgrove Ledger',
      noChoices: true, noArt: true,
      focus: 'The Circle agrees to share more of its work, and the real cost of its stable door.',
      scene: [
        `When they returned to the Ashgrove Circle, the researchers agreed to share more of their earlier work.`,
        `Their successful door had cost considerably more than the short record of its stable crossings suggested. There had been abandoned experiments, materials spent without results and stretches when very little progress was visible.`,
        `Daybreak San studied the ledger.`,
        `DCT San thought about the years of work represented by the Horizon Engine. It had become an established part of her crew's journeys, but its successful use had never meant that every new destination should be attempted without preparation.`,
        `The groups compared what they had learned from the failed threshold.`,
        `The Circle did not suggest giving up on new doors. It suggested that the costs and difficulties should be included honestly in the plans, rather than discovered by the first people sent through.`,
        `Varel admitted that there were still things he could not promise about his own seam work.`,
        `That was a useful answer.`,
        `The researchers agreed to look for the final record in the Architect's Index.`
      ],
      objective: 'Record the Ashgrove Ledger and consolidate the lessons from both careful and failed threshold experiments.',
      result: 'The Ashgrove Ledger is recorded and the lessons from the careful door and the failed one are brought together. Costs and difficulties belong in the plans, and Varel admits what he cannot yet promise about his own seam. The last record of the Index is next.',
      chronicle: ['At the Circle the researchers share what their one stable door really cost: abandoned experiments, spent materials, long stretches of nothing. The lesson is to put the cost in the plan.', '📒'],
      charts: 'The Last Page of the Index is charted.' },
    { id: 204, title: 'The Warning Nobody Heeded Yet', place: 'db_the_last_page_of_the_index', where: '🗝️ The Last Page of the Index',
      noChoices: true, noArt: true,
      focus: 'The final part of the Index is kept behind a guarded vault.',
      scene: [
        `The final part of the Index had been preserved behind a guarded vault.`,
        `Erynn identified the surrounding protective marks. Varel confirmed that the ward was keeping people away from the record rather than actively sustaining another unstable door.`,
        `The parties worked through the vault's defences until the final guardian stood between them and the archive.`,
        `The Warning Nobody Heeded Yet was not a plea to stop exploring. It was the last thing protecting a warning that the Architect had understood too late.`,
        `When the encounter was resolved, the researchers gained access to the complete record.`,
        `The final entry made a distinction that mattered: a door could be possible to draw without being safe to use.`,
        `Daybreak San read it twice.`,
        `DCT Mimi placed the approved Ashgrove notes alongside the record of the failed opening. The two accounts had demonstrated precisely why the warning needed to be preserved.`,
        `They secured the complete Index and limited access to dangerous, unverified designs. No one needed another poorly copied page circulating without its accompanying cautions.`,
        `A separate record pointed toward a civilisation that had approached interworld travel differently.`
      ],
      objective: 'Overcome The Warning Nobody Heeded Yet and recover the complete, true Index and its final warning.',
      fight: { raid: 'db_boss_the_last_page_of_the_index', label: '⚔️ Face the vault’s guardian', text: 'The last thing protecting the Architect’s final warning stands between the parties and the archive. The Daybreak San, Joel, Aisyah and Soel fight beside your party for this fight only: they do not join your crew or your roster, and they cannot be called on again. The twins stay at the supervised staging point.' },
      result: 'The Warning Nobody Heeded Yet is overcome and the complete, true Index is recovered with its last warning: a door can be possible to draw without being safe to use. Dangerous unverified designs stay limited, and nothing in the Index is unlocked by it.',
      chronicle: ['The vault’s guardian is overcome and the complete Index recovered, with its last warning: a door can be possible to draw without being safe to use. Access to unverified designs is limited.', '🗝️'],
      charts: 'The Steadfast Roads are charted: a door that knew its purpose. The seam can now be set to the Roads.' },
    { id: 205, title: 'A Door That Knew Its Purpose', place: 'db_a_door_that_knew_it_was_a_door', where: '🛤️ The Steadfast Roads · The threshold and the garden',
      noChoices: true, noArt: true,
      focus: 'An intact threshold with its purpose marked, and a garden laid out so that every return path is recognisable.',
      scene: [
        `The next exploration brought them to something unexpectedly ordinary.`,
        `A threshold stood intact, with its purpose clearly marked. It was neither an unfinished outline nor a structure struggling to remain in existence.`,
        `Varel examined the recorded access conditions with the researchers. The parties advanced only after the route had been verified.`,
        `Beyond it, they found a garden whose paths had been laid out with extraordinary care. Even the seemingly decorative arrangements corresponded to distinct destinations and directions.`,
        `Senedra traced a crossing through the garden. Renn noticed that the pattern was designed to make every return path recognisable.`,
        `DCT San remembered their first successful return to Fair Tide. Someone here had understood the importance of that same principle long before the Crimson Tide had set sail.`,
        `Daybreak San looked along the clearly marked road.`,
        `“Someone finished this.”`,
        `Joel nodded. “And expected people to use it more than once.”`,
        `There was no need to force the next passage. The travellers followed the existing route.`
      ],
      objective: 'Enter the Steadfast Roads and survey their intact threshold and planned garden paths.',
      result: 'The Steadfast Roads are entered along the verified route and surveyed: an intact threshold and a planned garden whose paths all lead home. Nothing is forced.',
      chronicle: ['Past an intact threshold lies a garden whose paths mark every destination and every way back. Daybreak San says someone finished this, and expected it to be used more than once.', '🛤️'],
      charts: 'Where They Practised Leaving Gently is charted.' },
    { id: 206, title: 'Where They Practised Leaving Gently', place: 'db_where_they_practiced_leaving_gently', where: '🛤️ Where They Practised Leaving Gently · A map with nothing missing',
      noChoices: true, noArt: true,
      focus: 'A training station, and a map where every destination has its return bearing.',
      scene: [
        `The next station had once been used for training.`,
        `The marks in the stone bore the evidence of repeated exercises. Written instructions recorded the same procedures at different levels of difficulty.`,
        `The people who learned here had not been trusted to open a real passage simply because they had successfully completed one exercise.`,
        `DCT Joel approved of that.`,
        `“Same as teaching someone to defend a ship.”`,
        `Daybreak Joel laughed. “Or teaching Liang to wait for an opening.”`,
        `Liang accepted the comparison with good humour.`,
        `The researchers found a map farther along the route. Every destination recorded on it had a corresponding return bearing and a defined access procedure.`,
        `Varel examined the record carefully. It demonstrated a degree of consistency he had never encountered in the unfinished designs.`,
        `DCT Renn copied the parts they could interpret. Erynn marked the sections whose language still required study.`,
        `They had found a working precedent, not permission to activate every door shown on the map.`
      ],
      objective: 'Investigate the Roadwarden training station and catalogue the complete mapped return-route system.',
      result: 'The Roadwarden training station is investigated and the mapped return-route system catalogued. It is a working precedent, and not permission to activate every door on the map.',
      chronicle: ['At the Roadwardens’ training station and a map with a return bearing for every destination, the parties find a working precedent, not permission to open every door shown.', '🗺️'],
      charts: 'The Toll They Chose to Pay is charted.' },
    { id: 207, title: 'The Keepers of the Roads', place: 'db_the_toll_they_chose_to_pay', where: '🛤️ The Toll They Chose to Pay · The watch post',
      noChoices: true, noArt: true,
      focus: 'A toll gate whose accounts show the cost of the roads, and a station that names the Roadwardens.',
      scene: [
        `The toll gate still stood beside the road.`,
        `Its records listed what earlier travellers had paid for the use and upkeep of the protected passages. The cost had been made explicit rather than left to some unknown consequence on the other side.`,
        `Aisyah took an immediate interest in the accounts.`,
        `At the next station, a faded inscription named the people responsible for keeping the roads safe: the Roadwardens.`,
        `They had inspected the thresholds, maintained the routes and prevented unsafe passages from being opened. Their surviving watch records made it clear that this had been patient, regular work.`,
        `The two Mimis studied the marks surrounding the station. Jorvin examined several of its inactive instruments. Varel compared the station's purpose with his own years of watching Aethon's boundaries.`,
        `Erynn smiled at him.`,
        `“It appears you would have fitted in rather well.”`,
        `Varel looked at the old records.`,
        `“I think I would have had a great many questions for them.”`,
        `The parties preserved the station and copied the relevant watch notes.`
      ],
      objective: 'Document the Roadwardens\' safety responsibilities, upkeep costs and surviving watch records.',
      result: 'The Roadwardens’ safety duties, upkeep costs and surviving watch records are documented. The roads were kept safe by patient, regular work, with the cost stated in advance.',
      chronicle: ['The toll gate’s accounts make the price of the roads explicit, and a faded inscription names the Roadwardens who kept them safe. The watch notes are copied.', '🛤️'],
      charts: 'The Last Working Threshold is charted.' },
    { id: 208, title: 'The Failures They Left Written Down', place: 'db_the_last_working_threshold', where: '🛤️ The Last Working Threshold · What they learned not to rush',
      noChoices: true, noArt: true,
      focus: 'A threshold at the end of the road that still answers its controls, and which Varel will not activate to prove it.',
      scene: [
        `At the far end of the roads stood a functional threshold.`,
        `The researchers could confirm that it still responded to its proper controls. But Varel refused to activate it simply to prove what the instruments already showed.`,
        `They searched the nearby records instead.`,
        `The Roadwardens had left accounts of unsuccessful attempts from the years before their methods became reliable. They had made many of the same mistakes the travellers had encountered in the Uncatalogued regions.`,
        `Renn studied the corrections. He was particularly interested in the details they had chosen not to erase.`,
        `Daybreak San found the records more reassuring than a perfect history would have been. These people had learned their method; they had not simply possessed it from the beginning.`,
        `DCT Mimi agreed. The failures explained some of the precautions the surviving threshold now required.`,
        `The group returned to the safe station with a much stronger understanding of how the method was supposed to work.`,
        `They still needed the final record before attempting the protected road.`
      ],
      objective: 'Verify the surviving functional threshold and recover the Roadwardens\' recorded failures and corrections.',
      result: 'The surviving threshold is verified without being used, and the Roadwardens’ recorded failures and corrections are recovered. They learned their method, and did not simply have it. The last record is still needed.',
      chronicle: ['The last working threshold still answers its controls, and Varel will not activate it to prove it. The Roadwardens’ written failures show how their method was learned.', '🛤️'],
      charts: 'Proof It Can Be Done Gently is charted.' },
    { id: 209, title: 'The Last Roadwarden', place: 'db_proof_it_can_be_done_gently', where: '🛤️ Proof It Can Be Done Gently',
      noChoices: true, noArt: true,
      focus: 'The last hall guards the method the Roadwardens completed, against careless visitors.',
      scene: [
        `The final hall protected the method the Roadwardens had completed.`,
        `Its guardian tested the party's approach as they advanced. It did not appear to have been placed there to make the road impossible to use; it had been placed there to prevent careless visitors from reaching it.`,
        `Daybreak Joel and his counterpart established a defensive line. The two parties responded to the guardian's ward manifestations while Varel and the researchers kept the recorded access conditions intact.`,
        `They overcame the encounter without damaging the method it had protected.`,
        `The remaining barrier released.`,
        `Inside, the records presented a complete, tested approach to opening a particular road. There were instructions for preparation, verification and retreat, and an account of the conditions under which a passage should not be used.`,
        `Varel began comparing the records with the principles he had learned.`,
        `Renn and Erynn made their own observations. The Daybreak researchers remained central to translating the method for the route they had reached.`,
        `At last, they had a way to open the next door deliberately, rather than merely hoping that it would open.`
      ],
      objective: 'Overcome The Last Roadwarden and recover the complete Roadwarden method for the verified Library route.',
      fight: { raid: 'db_boss_proof_it_can_be_done_gently', label: '⚔️ Meet the Last Roadwarden', text: 'The guardian tests the party as it advances. It was placed to keep careless visitors out, not to make the road impossible. The Daybreak San, Joel, Aisyah and Soel fight beside your party for this fight only: they do not join your crew or your roster, and they cannot be called on again. The twins stay at the supervised staging point.' },
      result: 'The Last Roadwarden is overcome without harming the method it protected, and the complete Roadwarden method for the verified Library route is recovered. It opens one verified route, and nothing more.',
      chronicle: ['The Last Roadwarden is overcome without damaging what it protected, and the full method is recovered: preparation, verification and retreat, and when a passage must not be used.', '🛤️'],
      charts: 'The Library route is charted. The seam can now be set to the Library.' },
    { id: 210, title: 'Two Renns, One Library', place: 'db_the_library', where: '📚 The Library',
      noChoices: true, noArt: true,
      focus: 'A door that opens quietly, onto a library with a lamp still burning.',
      scene: [
        `Varel followed the translated method. Daybreak Mimi watched the threshold while the Crimson Tide researchers checked the return conditions.`,
        `The door opened quietly.`,
        `On the other side stood a library.`,
        `Its shelves were intact. Its ceiling had not needed to be reconstructed. A lamp was burning farther inside, where someone had apparently been working before they arrived.`,
        `A young-looking man sat among the books, turning a small vial in his hands.`,
        `“Visitors,” he said, looking up. “That's unusual.”`,
        `Then he noticed DCT Renn.`,
        `The two men stared at each other.`,
        `DCT San smiled. “I think you should introduce yourselves.”`,
        `“Renn Evergreen,” the stranger said. “Alchemist and archivist.”`,
        `DCT Renn was momentarily lost for words.`,
        `“Renn,” he eventually replied.`,
        `The archivist laughed. “Well. That is new.”`,
        `He explained that his youthful appearance was the unexpected result of an alchemical experiment that had stopped his aging centuries earlier. He had remained here, keeping the Library and continuing his research long after many people he had known had grown old.`,
        `DCT Erynn studied the archive with growing interest. DCT Renn had an entire collection of questions already, and the other Renn appeared equally curious about the Crimson Tide's methods.`,
        `Daybreak San asked whether the Library might help them investigate a safe route toward the world they remembered.`,
        `The archivist indicated an empty reading table.`,
        `“It might. If you're willing to let the research take as long as it needs.”`,
        `The two parties looked at the shelves.`,
        `Their exploration had led them somewhere they could finally begin to study the larger question properly.`
      ],
      objective: 'Open the verified Library route, meet Daybreak Renn Evergreen and establish the shared research hub.',
      onRead: 'library',
      result: 'The verified Library route is open, Daybreak Renn Evergreen is met, and the shared research hub is established. It is a hub for research and not a promise: no route home has been found.',
      chronicle: ['The Roadwarden method opens a quiet door onto a library, and Daybreak Renn Evergreen. DCT Renn and he share a first name and little else. A reading table is waiting, if they are willing to let the research take as long as it needs.', '📚'] },
    { id: 211, title: 'An Honest Answer from the Library', place: 'db_the_library', where: '📚 The Library · Renn Evergreen’s reading room',
      noChoices: true, noArt: true,
      focus: 'Evergreen will not pretend the work will be quick.',
      scene: [
        `Renn Evergreen returned to the reading table with a stack of books so tall that Crimson Tide Joel moved an empty chair out of his way.`,
        `Daybreak San asked the question that had brought them here. If the Library knew enough about the worlds between worlds, how long would a genuine route home take to discover?`,
        `Evergreen did not give her a comforting estimate.`,
        `“A glimpse is one thing. Sending someone through a passage, knowing where they will arrive and knowing whether they can return, is quite another.”`,
        `He explained that the work might outlast an ordinary lifetime. Some of the problems had occupied him for centuries.`,
        `The younger-looking DCT Renn glanced at Erynn, who was already studying the oldest dates on the books.`,
        `“Then you've had a rather long opportunity to discover which approaches don't work,” the captain's scholar said.`,
        `“An excellent description of most of my profession,” Evergreen replied.`,
        `Captain San considered the Lodestar's journeys. The ship had allowed them to travel safely to places they could identify. It had not granted them the ability to choose any world they pleased.`,
        `She told Daybreak San that the Crimson Tide could share its records without promising an answer neither crew possessed.`,
        `Daybreak Joel asked Evergreen why he continued.`,
        `“Because an unanswered question is not necessarily an impossible one.”`,
        `There was no deadline written on the research agreement. There was, however, a table waiting for them.`
      ],
      objective: 'Begin the Library investigation and distinguish a verified passage from an unexplained vision or echo.',
      result: 'The Library investigation is begun, with a clear line between a verified passage and an unexplained vision or echo. There is no deadline on the agreement.',
      chronicle: ['Renn Evergreen tells Daybreak San that the work may outlast an ordinary lifetime. The research agreement has no deadline, and a table is waiting.', '📚'] },
    { id: 212, title: 'Three Questions, Not One', place: 'db_the_library', where: '📚 The Library · The research tables',
      noChoices: true, noArt: true,
      focus: 'Three questions, three tracks, and nobody has to pursue all three.',
      scene: [
        `Evergreen divided the inquiry into three broad lines of work.`,
        `Daybreak San chose to study the structure of the boundaries: what permitted one world to touch another, and how a traveller might identify the correct destination.`,
        `Mezstorm chose the energy sustaining those boundaries. He was especially interested in what happened when two seemingly compatible forces encountered each other.`,
        `Daybreak Eliz took the safety question. A route was of little use if it could be entered but not safely left.`,
        `The Crimson Tide team recognised the value of this separation. DCT Mez sat with Mezstorm as he drew his first diagram, occasionally pointing out similarities to phenomena she had encountered in Veyren.`,
        `Erynn offered copies of their earlier observations. DCT Renn prepared a separate document for the routes they had actually investigated, taking care not to combine results merely because the terminology sounded alike.`,
        `Captain San watched the two Elizes exchange notes.`,
        `“Don't let the excitement of finding an answer get ahead of the question,” she advised.`,
        `The researchers agreed to record unsuccessful experiments alongside successful ones. They would also note the conditions under which each result had been obtained.`,
        `Evergreen placed three labelled folders on the table. There would be shared meetings, but nobody was required to pursue all three questions alone.`
      ],
      objective: 'Establish the Library\'s theory, resonance and safe-passage research tracks; contribute the DCT expedition\'s verified findings.',
      onRead: 'tracks',
      result: 'Three research tracks are set up: boundary theory (Daybreak San), the energy that sustains boundaries (Mezstorm) and safe passage (Daybreak Eliz). The Crimson Tide contributes its verified findings, and failures are recorded with the successes.',
      chronicle: ['Evergreen sets out three tracks: the structure of boundaries, the energy that sustains them and safe passage. Failed experiments will be recorded beside the successes.', '🧪'] },
    { id: 213, title: 'In the Company of Two Renns', place: 'db_the_library', where: '📚 The Library · The archive',
      noChoices: true, noArt: true,
      focus: 'Two scholars called Renn, one archive of annotated diagrams.',
      scene: [
        `DCT Renn and Evergreen discovered that they both disliked finding an interesting reference only to learn that its author had neglected to explain the experiment.`,
        `Their agreement ended rather abruptly when they reached a series of alchemical diagrams.`,
        `“That is a remarkably optimistic interpretation of the word stable,” DCT Renn observed.`,
        `Evergreen looked over his shoulder.`,
        `“That was a remarkably optimistic century.”`,
        `Erynn, who had come to request another volume, found himself invited into the discussion. Evergreen was curious when he learned that Erynn's unusual relationship with age came from the Fountain of Youth rather than an alchemical experiment.`,
        `Erynn explained what he could establish from his own experience. He did not assume that the Fountain's effects and Evergreen's were interchangeable.`,
        `The two men were grateful to have the time to continue their respective studies, though they had arrived at that advantage by very different paths.`,
        `Meanwhile, Captain San found her scholar attempting to organise the archive's cross-references.`,
        `“Renn. Remember that we're visitors.”`,
        `“I haven't rearranged the shelves.”`,
        `“Yet,” Erynn added.`,
        `Evergreen handed him a list of references requiring attention.`,
        `“Perhaps we can make this mutually beneficial.”`,
        `The work resumed, with DCT Renn's annotations signed differently from Evergreen's. Even the Library could not be expected to distinguish two researchers who kept writing the same name.`
      ],
      objective: 'Exchange archival methods and record the two Renns\' distinct identities; retain Erynn\'s separate Fountain of Youth history.',
      result: 'The two Renns’ archival methods are exchanged and their identities kept apart: their annotations are signed differently. Erynn’s history with the Fountain of Youth is his own, and is not Evergreen’s alchemy.',
      chronicle: ['DCT Renn and Evergreen agree about missing explanations and disagree about the word stable. Erynn’s Fountain and Evergreen’s experiment are not assumed to be the same thing.', '📚'] },
    { id: 214, title: 'A Result Worth Keeping', place: 'db_the_library', where: '📚 The Library · The controlled research station',
      noChoices: true, noArt: true,
      focus: 'A deliberately modest first experiment.',
      scene: [
        `The first joint experiment was deliberately modest.`,
        `Daybreak Eliz set the boundaries of the test. Mezstorm applied a small, regulated pulse to an inactive reference instrument while Daybreak San observed the readings.`,
        `Jorvin checked the physical fittings. DCT Renn and Erynn recorded the conditions without attempting to link the instrument to the Horizon Engine or the Lodestar.`,
        `The reaction looked promising at first. A second reading followed the first almost exactly. On the third attempt, however, the response disappeared.`,
        `Mezstorm wanted to try a stronger pulse.`,
        `Daybreak Eliz pointed to the agreed limit, and he stopped.`,
        `Evergreen appeared pleased.`,
        `“We have learned that the first two results are not reliably repeatable,” he said.`,
        `“That feels like learning very little,” Daybreak Joel remarked.`,
        `“It is learning exactly as much as the experiment can support.”`,
        `The DCT scholars compared their notes with the Roadwardens' records. One old account described the danger of treating an irregular response as permission to proceed.`,
        `That was reason enough to preserve the result.`,
        `They returned the equipment to its resting state. The archive entry described what had been tested, what had happened and what remained unknown.`,
        `No door opened that afternoon. Nobody was injured trying to open one, either.`
      ],
      objective: 'Complete a bounded research trial, record its inconclusive result and leave the instrument safely inactive.',
      result: 'A bounded trial is done and its result recorded as inconclusive: the first two readings did not hold. No door opened and nobody was hurt. The instrument is left inactive, and no route is unlocked.',
      chronicle: ['The first joint trial gives two matching readings and then none. Daybreak Eliz keeps the agreed limit. Evergreen records exactly what the experiment can support.', '🧪'] },
    { id: 215, title: 'When Soel Chose the Road', place: 'db_the_library', where: '🐈 Beyond the Library · A narrowing path',
      noChoices: true, noArt: true,
      focus: 'Daybreak Soel gets up and walks, without stopping, toward the entrance.',
      scene: [
        `Daybreak Soel had been sleeping near the reading table when he suddenly rose, stretched and walked towards the entrance.`,
        `He passed Daybreak Joel without stopping.`,
        `Joel watched him go.`,
        `“He's not looking for his food.”`,
        `Daybreak San gathered her things. The cat had a particular confidence in his movements, unlike the casual wandering he usually did around the Guild Hall.`,
        `The two DCT parents had spent enough time with their own Soel to recognise a purposeful departure. Captain San called for the others to finish what they were doing before setting out.`,
        `Daybreak Aisyah joined the small exploratory group. Mimi watched for any change in the surroundings, while the researchers brought the instruments required for an ordinary route assessment.`,
        `The twins remained with the adults at their established safe resting place. They would not accompany the first inspection of an unfamiliar boundary.`,
        `The path gradually narrowed. Its stones were worn, but not by the wheels or the heavy boots that had shaped the Roadwardens' roads.`,
        `Daybreak Soel continued without hesitation.`,
        `Crimson Tide Soel was not sent ahead as a second scout. He stayed with the familiar DCT party.`,
        `For once the travellers were following a cat's destination rather than looking for one of their own.`
      ],
      objective: 'Follow Daybreak Soel\'s familiar route with the scouting group and keep the unverified path closed to the twins.',
      result: 'Daybreak Soel’s familiar route is followed by the scouting group. The unverified path stays closed to the twins, who wait with adults at the safe resting place. DCT Soel stays with the DCT party.',
      chronicle: ['Daybreak Soel leaves the reading table with purpose. A small scouting group follows him along a narrowing path. The twins stay at the safe resting place.', '🐈'],
      charts: 'The Waystation is charted.' },
    { id: 216, title: 'A Place the Cats Remembered', place: 'db_the_waystation', where: '🐈 Soel’s world · The waystation',
      noChoices: true, noArt: true,
      focus: 'A small stone waystation among trees, with a wild garden and a good many cats.',
      scene: [
        `The quiet world beyond the path contained a small stone waystation, sheltered by trees. Its garden had grown wild and several roof tiles were missing.`,
        `Daybreak Eliz was the first to remark that the place did not feel abandoned.`,
        `A cat opened one eye from a low wall. Another emerged between two broken boards. More appeared as the visitors approached, none particularly impressed by the arrival of an expedition.`,
        `Daybreak Soel stepped through a gap in the doorway.`,
        `Daybreak San understood that they had been brought here intentionally. Her cat knew the place, though she could not yet explain how.`,
        `The DCT scouts checked the nearby paths, the structure of the shelter and the return passage. They marked the damaged roof and neglected well as ordinary things requiring attention, not evidence of an active threat.`,
        `On their return, the scholars recorded the world separately from the unexplained seams and the incomplete realm they had previously encountered.`,
        `Crimson Tide Joel looked at the little waystation.`,
        `“We usually reach old buildings because someone wants us to investigate what's beneath them.”`,
        `Daybreak Joel glanced at the cats sleeping in the sun.`,
        `“I think these residents simply want us to mind where we sit.”`,
        `For once, taking care of a place would not require uncovering its secrets.`
      ],
      objective: 'Survey the waystation, verify the return route and identify ordinary repairs before allowing a supervised family visit.',
      result: 'The waystation is surveyed and its return route verified. The broken roof and the neglected well are ordinary repairs and not threats. A supervised family visit may follow.',
      chronicle: ['Past the path stands a small stone waystation with a wild garden and a good many cats. It does not feel abandoned. The return route is checked and the repairs listed.', '🐈'] },
    { id: 217, title: 'A Roof, a Well and Several Supervisors', place: 'db_the_waystation', where: '🐈 Soel’s world · The waystation, repairs',
      noChoices: true, noArt: true,
      focus: 'The roof, the paths and the well all want mending.',
      scene: [
        `The following visit began with a practical decision. The broken roof could be repaired, the garden paths cleared and the well inspected.`,
        `Jorvin examined the roof supports with the two Joels. They made a list of the materials needed and worked on the damaged sections only after the structure was secured.`,
        `Mezstorm and DCT Mez helped clear the access paths. Daybreak Aisyah organised the provisions while Eliz kept the work area free of hazards.`,
        `Several cats chose to supervise from a comfortable distance.`,
        `One took exception to a piece of wood being moved away from its favourite resting position. Crimson Tide Joel stopped, looked at the cat and found another piece.`,
        `Daybreak Joel laughed.`,
        `“You've been trained properly too.”`,
        `The two captains were content to let the afternoon proceed without any great discovery. Captain San helped gather supplies and Daybreak San made room for the cats whose usual corners were temporarily disturbed.`,
        `Before the party left, they cleared the doorway and inspected the repaired shelter. The well was secured rather than assumed safe simply because its water looked clear.`,
        `Evergreen would have received a very short report about this expedition.`,
        `For once, that was exactly how the travellers wanted it.`
      ],
      objective: 'Help restore the waystation\'s shelter and paths; secure the well and complete the peaceful repair visit.',
      result: 'The roof is repaired, the paths cleared and the well secured (not assumed safe). It is a peaceful repair visit with no discovery in it, and nothing here repeats.',
      chronicle: ['The two Joels and Jorvin repair the roof, the paths are cleared and the well secured. The cats supervise from a comfortable distance.', '🔨'] },
    { id: 218, title: 'Four Small Feet and Eight More', place: 'db_the_waystation', where: '🐈 Soel’s world · The verified safe garden',
      noChoices: true, noArt: true,
      focus: 'The twins visit a garden full of cats.',
      scene: [
        `Once the immediate area and the return route had been verified, Captain San brought Vaeren and Joelle to the waystation for a short supervised visit.`,
        `The twins were delighted to discover that the quiet garden contained so many cats.`,
        `Crimson Tide Joel settled beside the children, keeping them well away from the repaired roof and the well. Aisyah helped them watch the cats without crowding them.`,
        `Then the two Soels appeared together.`,
        `Daybreak Soel settled against one of the old stones. DCT Soel sniffed the adjacent patch of grass and found a comfortable place from which to observe the scene.`,
        `Joelle looked from one grey-and-white cat to the other. Vaeren pointed at the cat familiar from home.`,
        `Captain San acknowledged his choice.`,
        `“Yes, that's our Soel.”`,
        `Daybreak San was amused by how naturally the children distinguished the cats when adults were still occasionally confused by their resemblance.`,
        `The two cats had similar faces, solid grey-and-white coats and amber eyes, but their movements and preferences were not identical. Daybreak Soel belonged to this visit in a way his counterpart did not need to.`,
        `When it was time to leave, the twins waved at the cats from the garden path.`,
        `The expedition had given them a quiet afternoon, not another dangerous adventure to remember.`
      ],
      objective: 'Visit the confirmed safe garden with Vaeren and Joelle under adult supervision; preserve both Soels as separate companions.',
      result: 'Vaeren and Joelle visit the confirmed safe garden under adult supervision, well away from the roof and the well. Both Soels are there, separate cats. Vaeren knows his own.',
      chronicle: ['Vaeren and Joelle visit the safe garden with their parents and Aisyah. Both grey-and-white Soels appear. Vaeren points at the one from home.', '🐈'] },
    { id: 219, title: 'A Porch Without an Appointment', place: 'db_the_waystation', where: '🐈 Soel’s world · The porch',
      noChoices: true, noArt: true,
      focus: 'An evening where nothing needs to be solved.',
      scene: [
        `There was a bench outside the waystation that the two Joels had repaired.`,
        `Daybreak San and Joel sat there as the evening grew cooler. Neither of them had an immediate task waiting. The books were back at the Library, the guild could manage a short absence and the cats appeared satisfied with the day's work.`,
        `Daybreak Joel passed San a cup.`,
        `She rested her head against his shoulder and said very little.`,
        `At the other end of the garden, Captain San and Crimson Tide Joel were settling their children before the return journey. Their quiet moment came much later, after Vaeren and Joelle had grown tired of trying to persuade the cats to look at them.`,
        `The two couples met briefly near the doorway.`,
        `“It's strange to have an evening where nothing needs to be solved,” Daybreak San said.`,
        `Captain San smiled.`,
        `“Don't tell Renn. He'll find something.”`,
        `The four laughed, then went back to their own company.`,
        `They had discovered that their similarities did not require them to live every moment alike. Each couple had a relationship shaped by its own journey.`,
        `The Daybreak pair remained on the porch until the cups had cooled. No revelation followed the conversation. No new emergency interrupted it.`,
        `That was enough.`
      ],
      objective: 'Complete the peaceful rest scene; allow each couple its own private moment without merging their relationship histories.',
      result: 'The two couples each have a quiet evening of their own. Nothing is revealed, nothing interrupts, and their histories are not merged.',
      chronicle: ['Daybreak San and Joel share a quiet evening on the repaired bench. The other couple settles their children for the journey. Nothing needs solving.', '🌙'] },
    { id: 220, title: 'Because He Wanted To', place: 'db_the_waystation', where: '🐈 Soel’s world · The sunlit corner',
      noChoices: true, noArt: true,
      focus: 'Daybreak San asks her Soel whether he came from here.',
      scene: [
        `Daybreak San found her Soel in a sunlit corner of the garden.`,
        `She sat beside him and wondered aloud whether he had come from this world before he had found her.`,
        `The cat leaned into her hand.`,
        `There was no answer in words and no record that suddenly appeared to explain all the years she had known him. The waystation simply seemed familiar to him.`,
        `Daybreak Joel joined her. They talked about the cat's decision to stay with them through journeys he could easily have avoided.`,
        `Captain San understood the sentiment. She remembered her own Soel and the particular circumstances that had made him part of their home. She did not need his history to be the same as Daybreak Soel's in order to recognise the bond.`,
        `DCT Soel remained nearby, more interested in a moving leaf than in the conversation.`,
        `“Perhaps that's all we need to know for now,” Daybreak San said.`,
        `The scholars had not discovered a prophecy connecting the cats, nor evidence that one had crossed into the other from another world.`,
        `They noted the significance of the place and left the questions they could not answer open.`,
        `Daybreak Soel followed his people back along the path when he was ready.`
      ],
      objective: 'Establish Daybreak Soel\'s voluntary connection to the waystation and his family; leave his full history open until Tamsin\'s account.',
      result: 'Daybreak Soel’s connection to the waystation, and his choice to stay with his family, is recorded. His full history is left open until Tamsin’s account. DCT Soel’s is his own.',
      chronicle: ['Daybreak San asks her Soel if he came from here. The waystation is simply familiar to him. His history stays open, and so does DCT Soel’s.', '🐈'] },
    { id: 221, title: 'A Third Familiar Face', place: 'db_the_unbroken_vale', where: '🌿 The Mended Grove · The Guild Hall',
      noChoices: true, noArt: true,
      focus: 'A distortion opens beside a wall, with a cottage in it.',
      scene: [
        `The party had returned to the Guild Hall when a distortion appeared beside one of its walls.`,
        `Daybreak Mimi reacted first. DCT Mimi followed her gaze and moved the nearest visitors away from the space.`,
        `The distortion narrowed into a fleeting view of a cottage.`,
        `A man stood at its entrance. Both Joels recognised their own face, although his bearing was different from either of theirs.`,
        `A woman joined him. Her resemblance to both Sans was unmistakable.`,
        `Neither wore the captain's attire of the Crimson Tide, nor the familiar equipment of the Daybreak expedition. They seemed to be occupied with their own home, unaware of the distant observers.`,
        `Daybreak San looked at Captain San.`,
        `“Another one?”`,
        `Captain San could not entirely explain why the sight still surprised her. Meeting her Daybreak counterpart had prepared her for the possibility; seeing another life that neither of them remembered was something else.`,
        `Then the seam vanished.`,
        `The two Mimis recorded its position and brief duration. Jorvin confirmed that no instrument in the Hall had intentionally opened it.`,
        `Nobody tried to reach the cottage.`,
        `The third couple had already disappeared back into a life of their own.`
      ],
      objective: 'Observe and document the spontaneous glimpse of an unfamiliar third-world San and Joel; do not attempt contact or traversal.',
      result: 'A spontaneous glimpse of an unfamiliar San and Joel is observed and documented: a third couple, in a cottage, unaware of watchers. It is not entered and not contacted, and it is gone in moments.',
      chronicle: ['A seam opens briefly beside the Guild Hall wall: a cottage, and a man and a woman who share the Joels’ and Sans’ faces. Nobody tries to reach them. It closes.', '🏡'] },
    { id: 222, title: 'The Question Varel Left Open', place: 'db_the_unbroken_vale', where: '🌿 The Mended Grove · Varel’s consultation',
      noChoices: true, noArt: true,
      focus: 'Varel will not say whether the cottage was an echo.',
      scene: [
        `Varel listened to both accounts of the cottage vision.`,
        `Daybreak Joel asked whether the people they had seen could have been another echo, like some of those encountered earlier in the journey.`,
        `Varel considered the distinction. An echo might preserve a possibility, an event or something reflected across a boundary. They could not yet establish which interpretation applied to the cottage.`,
        `DCT Erynn reminded the others of the old uncertainties surrounding the familiar door in the unfinished world.`,
        `Recognition was not sufficient to identify an entire realm.`,
        `Daybreak San admitted that she was curious. But the fact that someone who resembled her lived somewhere else did not mean she needed to discover every detail of that person's life.`,
        `Captain San agreed. They already had responsibilities to their crews and their families.`,
        `The Crimson Tide had reached this world through an identifiable voyage. The cottage vision had supplied no comparable navigable route.`,
        `Varel filed the account separately from the other verified destinations.`,
        `The researchers agreed that it could remain an open question, even if the opportunity to investigate again eventually arose.`,
        `At the reading table, Evergreen left space for future evidence. He entered no name for the world itself.`
      ],
      objective: 'Consult Varel about echoes and possible parallel worlds; preserve the third world\'s identity and access as unresolved in the characters\' knowledge.',
      result: 'Varel’s view on echoes and parallel worlds is heard. The third world’s identity and access stay unresolved in the characters’ knowledge, filed apart from verified destinations.',
      chronicle: ['Varel cannot say whether the cottage was an echo. The account is filed apart from verified destinations, and Evergreen leaves a space in the Library for it.', '❓'] },
    { id: 223, title: 'A Different Direction for the Vision Machine', place: 'db_the_unbroken_vale', where: '🔮 The Mended Grove · The Vision Machine',
      noChoices: true, noArt: true,
      focus: 'Varel thinks one section of the machine could do more.',
      scene: [
        `Varel called the researchers back to the workshop.`,
        `His investigation of the cottage seam had encouraged him to re-examine the Vision Machine's existing design. The machine had originally been used to observe places across boundaries, but one section of its architecture did not appear necessary for that operation alone.`,
        `Jorvin studied its fittings while Mezstorm examined the energy flow.`,
        `Varel explained his new working hypothesis. The same system might be able to recover views of events that had already occurred, provided a suitable surviving trace could be identified.`,
        `Daybreak San asked if it could show a complete memory.`,
        `“Perhaps a view of part of it,” Varel replied. “I don't yet know how much can be recovered.”`,
        `DCT Renn stressed that a historical view would not be an opportunity to alter the event. Even identifying the correct time and place would need careful verification.`,
        `The groups prepared the additional components using resources already appropriate to their shared investigation. They agreed to preserve the machine's existing safeguards rather than sacrifice them for a clearer view.`,
        `The cost and effort would be substantial, but the work was not intended to produce a new travelling device.`,
        `The Vision Machine would remain what its name promised: an instrument for observing.`
      ],
      objective: 'Help Varel establish the Vision Machine\'s historical-viewing upgrade, with observation-only operation and existing safety controls preserved.',
      onRead: 'history',
      result: 'The Vision Machine’s historical-viewing upgrade is prepared, with observation-only operation and its safety controls kept. It is still a window: not a door, a time machine, a messenger or a way to change anything.',
      chronicle: ['Varel works out that the Vision Machine might recover views of events that have already happened. The safeguards stay as they are. It remains an instrument for observing.', '🔮'] },
    { id: 224, title: 'A Memory With Witnesses', place: 'db_the_unbroken_vale', where: '🔮 The Mended Grove · A controlled viewing',
      noChoices: true, noArt: true,
      focus: 'The first historical test is the repair of Daybreak San’s phone.',
      scene: [
        `The first historical test used a recent, documented event in the Daybreak workshop: the earlier repair of San's cellphone.`,
        `Jorvin laid out the notes from that work. Mezstorm confirmed the conditions under which he had helped regulate the charge. Daybreak San remembered the lightning she had supplied.`,
        `After the upgrade was checked, Varel initiated a short viewing.`,
        `A familiar workshop gradually appeared in the visual field. The observers recognised the table and the damaged phone. The figures in the view moved through part of the repair exactly as the witnesses remembered it.`,
        `Crimson Tide San recognised her own place among the earlier visitors. Her Joel compared what he could see with his recollection.`,
        `Nobody in the image reacted to the present observers.`,
        `When the view began to lose clarity, Varel closed the session.`,
        `The machine had recovered a bounded glimpse of the past of an identified place. It had not granted access to the original world, nor delivered an unrestricted record of anybody's life.`,
        `Daybreak San was grateful for what this capability might eventually allow them to see. The DCT couple considered the parts of their own journeys they had not been able to recover.`,
        `The permission to attempt later viewings would remain a choice, with the privacy of those whose memories might be involved respected.`
      ],
      objective: 'Validate a historical vision against witnessed events; finish the session safely and enable optional bounded memory viewings if supported.',
      result: 'A bounded viewing of the earlier phone repair is checked against what the witnesses remember, and closed safely. It gives no reward and no item, and it is a replay of a known event. Further viewings are optional, authored, and respect the privacy of those involved.',
      chronicle: ['The first historical viewing replays the earlier repair of Daybreak San’s phone, exactly as the witnesses remember it. Varel closes it when it begins to fade.', '🔮'] },
    { id: 225, title: 'The Woman at the Guild Hall', place: 'db_the_unbroken_vale', where: '🌿 The Mended Grove · The Guild Hall',
      noChoices: true, noArt: true,
      focus: 'A woman with a travel-worn medical bag comes in.',
      scene: [
        `Daybreak San was speaking with a guild member when she noticed a woman entering with a travel-worn medical bag.`,
        `The recognition was gradual and then immediate.`,
        `“Jovie?”`,
        `Daybreak Joel turned at the sound of the name. He recognised the old colleague from the same province he had come from long before they reached Aethon.`,
        `Jovie smiled, looking almost equally surprised to find them there.`,
        `They had known her through different parts of their earlier lives, and neither had realised she had survived the Breaking.`,
        `Captain San greeted her with a rather familiar warmth. Crimson Tide Joel found himself having to explain, once again, why someone apparently identical to a person in the room was standing beside him.`,
        `Jovie listened to the abbreviated account of the two expeditions.`,
        `“Two Sans and two Joels,” she repeated.`,
        `Daybreak San nodded.`,
        `“That's the short version.”`,
        `The Crimson Tide visitors had their own history involving Jovie, but they were careful not to assume this woman shared it. They let the Daybreak pair lead the reunion.`,
        `Jovie was offered somewhere to rest and a meal while they spoke.`,
        `For the first time since her arrival in this world, she had a place where she did not have to introduce every part of herself from the beginning.`
      ],
      objective: 'Reunite Daybreak Jovie with her former acquaintances and identify her as the Daybreak version, separate from DCT Jovie.',
      result: 'Daybreak Jovie is reunited with the Daybreak couple. She is the Daybreak version, separate from the Jovie of the Crimson Tide, and nobody assumes she shares that history.',
      chronicle: ['A woman with a medical bag walks into the Guild Hall, and Daybreak San says “Jovie?” She is the Daybreak Jovie, and the Crimson Tide visitors let the Daybreak pair lead the reunion.', '🩺'] },
    { id: 226, title: 'The Medical Bag', place: 'db_the_unbroken_vale', where: '🌿 The Mended Grove · Jovie’s account',
      noChoices: true, noArt: true,
      focus: 'Jovie tells how she arrived.',
      scene: [
        `Once Jovie had rested, she told the Daybreak couple how she had arrived.`,
        `She had last remembered an ordinary, exhausting day connected with her work at a clinic. She woke somewhere she did not recognise, with a medical kit beside her.`,
        `There had been no familiar companion and no guild expecting her.`,
        `She had protected the supplies she had been given, learned the ways the settlements traded and worked out how to support herself. When the supplies became scarce, she sought knowledge of local herbs and healing methods from the people who understood them.`,
        `Daybreak San recognised the uncertainty in this account. Jovie's medical bag reminded her of Dr AA's own experience of arriving with something suited to his profession.`,
        `The DCT crew had encountered similar questions about the items travellers carried between worlds. Jorvin observed that an object being useful after arrival did not necessarily establish who or what had provided it.`,
        `Jovie did not have an answer to that mystery either.`,
        `She was simply relieved that she could now tell someone what she had experienced without having to explain that worlds existed beyond the one outside the Hall.`,
        `Daybreak Joel offered to help her find suitable quarters.`,
        `She accepted.`
      ],
      objective: 'Record Jovie\'s independent survival story and medical background without claiming a proven cause for the kit or the Breaking.',
      result: 'Jovie’s own account is recorded: a clinic day, a medical kit and no companion. The cause of the kit, and of the Breaking, is not claimed.',
      chronicle: ['Jovie remembers a clinic day and waking with a medical kit and no one expecting her. Nobody can say who provided the kit, and she is relieved to be able to tell someone.', '🩺'] },
    { id: 227, title: 'A Welcome Addition to the Infirmary', place: 'db_the_unbroken_vale', where: '🌿 The Mended Grove · The infirmary',
      noChoices: true, noArt: true,
      focus: 'Two medical workers compare supplies.',
      scene: [
        `Dr AA met Jovie in the Guild Hall's medical area.`,
        `They discussed their supplies, the local healers they knew and the practical difficulties of caring for travellers who returned from unfamiliar regions.`,
        `Jovie was interested in the medical equipment he had managed to retain and adapt. He, in turn, welcomed someone who had spent so much of her journey learning to work with the resources available.`,
        `Captain San offered the expedition's existing travel-safety records so that the hosts could prepare for future returning explorers.`,
        `Daybreak Eliz brought over a copy of the Library's safety notes. Some of the material would be useful to the infirmary; other parts concerned research instruments and remained with the scholars.`,
        `Jovie began to establish a place for herself at the Hall.`,
        `The Crimson Tide pair were pleased to see her settling in for her own reasons. They did not speak for the other Jovie, and no relationship that existed in Veyren was presumed to exist here.`,
        `Daybreak Joel returned later to find the two medical workers sorting their equipment.`,
        `It was reassuring to know that someone else would be there when the guild's members needed help.`
      ],
      objective: 'Introduce Jovie to Dr AA and establish her non-controllable medical support role at the Guild Hall.',
      onRead: 'jovie',
      result: 'Jovie is introduced to Dr AA and takes a place in the Guild Hall’s medical area as a non-controllable support. No healer statistics are invented, and no relationship from Veyren is assumed.',
      chronicle: ['Jovie meets Dr AA and finds a place at the Hall’s infirmary. The Crimson Tide visitors do not speak for the other Jovie.', '🩺'] },
    { id: 228, title: 'An Invitation Without Words', place: 'db_the_unbroken_vale', where: '🌿 The Mended Grove · The Guild Hall door',
      noChoices: true, noArt: true,
      focus: 'Daybreak Soel waits at the door, comes back, and goes to the door again.',
      scene: [
        `Daybreak Soel became restless several days after the reunion.`,
        `He would go to the entrance, wait there, return to Daybreak San and then repeat the process.`,
        `Joel offered him a familiar sleeping place. Soel ignored it.`,
        `Daybreak San remembered the confidence with which he had led them towards the waystation.`,
        `“You want to go back, don't you?”`,
        `The cat moved towards the door again.`,
        `The next visit was arranged around the existing research commitments and safe staging arrangements. The DCT expedition could accompany the Daybreak team without taking the twins or either cat into any unverified area.`,
        `Captain San checked that the return passage remained in the condition previously recorded. Daybreak Eliz and the others prepared a short route assessment.`,
        `There was no call for the entire guild to mobilise. This was a familiar, peaceful destination, and a small group would suffice.`,
        `Crimson Tide Joel watched their own Soel investigate the travelling bags.`,
        `“Everyone has opinions about where we're going today.”`,
        `Daybreak Joel smiled.`,
        `“At least one of them knows the way.”`,
        `They left the Hall when ready, allowing Daybreak Soel to lead the final stretch of the familiar path.`
      ],
      objective: 'Arrange the return to Soel\'s world using the verified route and maintain the existing safe-staging arrangements.',
      result: 'A return visit to Soel’s world is arranged along the verified route, with the same safe-staging arrangements. The twins and both cats stay out of any unverified area.',
      chronicle: ['Daybreak Soel keeps going to the door. A small group arranges a return to the waystation on the verified route, with Soel leading the last stretch.', '🐈'] },
    { id: 229, title: 'Tamsin, Keeper of Strays', place: 'db_the_waystation', where: '🐈 Soel’s world · The garden wall',
      noChoices: true, noArt: true,
      focus: 'Someone is waiting at the waystation this time.',
      scene: [
        `This time someone was waiting at the waystation.`,
        `A woman sat on a low wall, with one cat tucked against her side and another sleeping in her lap.`,
        `Daybreak Soel went straight to her.`,
        `“You brought him back,” she said.`,
        `Daybreak San introduced herself and Joel. The woman gave her name as Tamsin and explained that she cared for the cats who passed through this world.`,
        `She knew Daybreak Soel from before his departure. He had left when he was ready, and she had not attempted to prevent him from choosing a life elsewhere.`,
        `When she saw DCT Soel with the visitors, she regarded him kindly but did not pretend to know his history.`,
        `“Another traveller,” she said.`,
        `Captain San smiled and told her his name. The two cats were allowed to approach the garden at their own pace.`,
        `Tamsin explained that the bond between Daybreak Soel and his family had helped his spirit abilities develop. She could assist him further when the time was appropriate, though it was not something she offered as an immediate transformation.`,
        `Her only request was that they continue to bring him back when he wished to visit.`,
        `Daybreak Joel thanked her.`,
        `They left knowing that the waystation had a keeper, and that Soel had chosen them freely.`
      ],
      objective: 'Meet Tamsin, confirm Daybreak Soel\'s connection to her and record her future companion-development offer without unlocking or altering DCT Soel\'s lineage or powers.',
      onRead: 'tamsin',
      result: 'Tamsin is met. She confirms that Daybreak Soel is connected to her and records her offer, for later, to help his spirit abilities. Nothing changes for DCT Soel or for his lineage or powers, and nothing is promised.',
      chronicle: ['Tamsin, keeper of the cats, was waiting at the waystation. She knew Daybreak Soel before he left, and asks only that they bring him back when he wishes. She does not pretend to know the other Soel.', '🐈'],
      charts: 'Where the Water Runs Clear is charted.' },
    { id: 230, title: 'Where the Water Runs Clear', place: 'db_where_the_water_runs_clear', where: '🌲 Where the Water Runs Clear · A quiet creek',
      noChoices: true, noArt: true,
      focus: 'A shallow creek beside a peaceful stretch of road.',
      scene: [
        `On a later journey, the travellers came across a shallow creek beside a peaceful stretch of road.`,
        `Daybreak Joel took one look at the level ground and suggested that they stop for the evening.`,
        `There was no ruined monument to inspect, no unusual reading to investigate and no stranger waiting with a message. The water ran over ordinary stones beneath the trees.`,
        `Daybreak San knelt beside the creek and drank. Joel joined her, and several of their companions stopped to refill their flasks.`,
        `The Crimson Tide expedition set out its own travelling provisions and prepared their meal. Captain San and First Mate Joel divided their attention between the camp and the family's familiar evening routine. Their children remained under the adults' care.`,
        `Aisyah found a comfortable place to sit. The cats settled in sheltered corners while the rest of the travellers talked about the journey.`,
        `As the evening cooled, Daybreak San leaned against Joel.`,
        `They had found a place where they could rest without another demanding encounter.`,
        `The party slept well.`,
        `By morning the bags were packed, the campsite was left tidy and the travellers continued on their way.`,
        `The creek was recorded as an ordinary stopping point along their route.`
      ],
      objective: 'Complete the peaceful creek rest and resume the journey.',
      onRead: 'creek',
      result: 'The creek is an ordinary stop: a meal, a rest, and a tidy campsite left behind. Nothing here is recorded beyond an ordinary story checkpoint.',
      chronicle: ['The travellers stop at a shallow creek, eat, rest and leave the camp tidy. It is recorded as an ordinary stopping point on the route.', '🌲'] },

    // ---- The second expedition, Part V: The Child Who Listens (231 to 250). Text scenes only (noArt). ----
    { id: 231, title: 'Something Different', place: 'db_the_unbroken_vale', where: '🌿 The Mended Grove · The Guild Hall',
      noChoices: true, noArt: true,
      focus: 'Daybreak San is unusually tired, and thinks it is the journeys.',
      scene: [
        `At first, Daybreak San thought the recent journeys had caught up with her.`,
        `She had slept well at the last camp, yet still found herself unusually tired. A familiar meal that she would ordinarily enjoy no longer appealed to her. When Joel asked if anything was wrong, she told him she probably needed a quieter day.`,
        `She tried to return to the Library's work the following morning, but the feeling persisted.`,
        `Captain San encountered her near the Hall's entrance and noticed the hesitation before the Daybreak woman answered an ordinary question.`,
        `“Are you all right?”`,
        `“Just not quite myself,” Daybreak San replied.`,
        `The captain understood what it was like to have a demanding expedition waiting while one's body requested something different. She offered to cover the visiting party's part of the discussion and suggested her counterpart take whatever time she needed. She did not press for an explanation.`,
        `Later, alone, Daybreak San considered a possibility she had long since stopped expecting. It was not an unfamiliar feeling from the life she remembered before the Breaking.`,
        `She and Joel had been careful throughout their years together. Neither had planned this.`,
        `For now she had a suspicion, not an answer.`
      ],
      objective: 'Notice the change in Daybreak San\'s condition and allow her to step back from the latest expedition duties.',
      result: 'Daybreak San’s unexplained change is noticed and she steps back from the latest expedition duties. Captain San covers the visitors’ part of the discussion and does not press for an explanation.',
      chronicle: ['Daybreak San is tired in a way she cannot account for. Captain San offers to cover the visiting party’s part of the work and does not ask why.', '🌿'] },
    { id: 232, title: 'Something They Had Not Expected', place: 'db_the_unbroken_vale', where: '🏠 The Mended Grove · The Daybreak couple’s quarters',
      noChoices: true, noArt: true,
      focus: 'Daybreak San asks Joel to sit down with her.',
      scene: [
        `Daybreak San waited until they were alone.`,
        `Joel was putting away the day's equipment when she asked him to sit with her.`,
        `There was a moment in which she seemed to search for some gentler way of saying what she had been thinking.`,
        `“I think I might be pregnant.”`,
        `He stopped what he was doing entirely.`,
        `For a while he said nothing. Then he reminded her, rather quietly, that they had both been careful. They had long since made peace with the life they were building together without expecting a child.`,
        `“I know,” she said. “That's why I've been trying to find another explanation.”`,
        `Joel came closer and held her hand.`,
        `He was not asking her to prove anything. He simply needed a moment to understand how their expectations might be changing.`,
        `“Do you want us to find out?”`,
        `She nodded.`,
        `They agreed to ask Jovie rather than allow another uncertain week to pass. Neither promised that the possibility would turn out to be true, nor tried to explain something they could not yet establish.`,
        `Outside, the Hall continued with its usual evening bustle.`,
        `For the two of them, the evening had changed completely.`
      ],
      objective: 'Complete Daybreak San and Joel\'s private conversation and arrange a confidential visit with Jovie.',
      result: 'Daybreak San tells Joel privately what she suspects. They agree to ask Jovie, and promise nothing until they know.',
      chronicle: ['Daybreak San tells Joel, privately, what she suspects. They had been careful. They agree to ask Jovie.', '🏠'] },
    { id: 233, title: 'Jovie\'s Confirmation', place: 'db_the_unbroken_vale', where: '🩺 The Mended Grove · The Guild Hall infirmary',
      noChoices: true, noArt: true,
      focus: 'Jovie sees Daybreak San without drawing attention.',
      scene: [
        `Jovie welcomed San into the infirmary without drawing unnecessary attention.`,
        `After a private assessment, she sat down with her and confirmed the news.`,
        `Daybreak San was pregnant.`,
        `The words seemed to make the possibility real in a way her own suspicions never had.`,
        `Jovie congratulated her, then gave her time to absorb the news. The two discussed the ongoing care and support the infirmary could provide.`,
        `Joel was waiting outside.`,
        `San found him standing beside the wall, pretending to be occupied by something on the noticeboard. When their eyes met, he abandoned the pretence.`,
        `“It's true,” she told him.`,
        `He let out a breath and smiled, then looked at her again as though the fact had not quite finished settling in.`,
        `Their surprise did not erase their happiness, and their happiness did not mean all their questions had been answered.`,
        `With San's agreement, Jovie brought Dr AA into the necessary arrangements. There was no need to turn the private confirmation into a public guild announcement.`,
        `The couple left the infirmary together.`,
        `For the first time, they knew that they were expecting a child of their own.`
      ],
      objective: 'Confirm Daybreak San\'s pregnancy through Jovie and establish confidential follow-up support with the Daybreak infirmary.',
      result: 'Jovie confirms the news privately and the couple’s follow-up care at the infirmary is arranged with Dr AA. It is not announced to the Hall.',
      chronicle: ['Jovie confirms it, quietly. Joel is waiting by the noticeboard, and the couple leave the infirmary knowing they are expecting a child.', '🩺'] },
    { id: 234, title: 'Telling the People Who Matter', place: 'db_the_unbroken_vale', where: '🌿 The Mended Grove · The Guild Hall',
      noChoices: true, noArt: true,
      focus: 'Daybreak San chooses whom to tell.',
      scene: [
        `Daybreak San chose whom to tell.`,
        `When the visiting Crimson Tide couple heard the news, Captain San's expression softened immediately.`,
        `She congratulated her counterpart without making a comparison between the pregnancies. Her own experience with the twins had taught her how much each family had to discover for itself.`,
        `Crimson Tide Joel offered his hand to Daybreak Joel, who accepted it with a slightly bewildered grin.`,
        `“Still getting used to it?”`,
        `“Completely.”`,
        `The two men understood one another rather better than either needed to explain.`,
        `The visiting Aisyah and Mez offered to help during the expedition's stays, while Daybreak Aisyah and the others made their own arrangements at the Hall.`,
        `Daybreak San also sent the news to Mama through the contact already available to her in this world. Mama's delighted response was especially moving to receive after so many unexpected turns in their lives.`,
        `The news did not become a reason for the guild to treat San as someone who could no longer make decisions. She remained involved in planning and chose how much she wished to share.`,
        `Vaeren and Joelle were told, in simple terms, that their friends would have a baby in the family.`,
        `There would soon be another little person to welcome.`
      ],
      objective: 'Share the pregnancy news with the family and chosen guild members; keep the Daybreak and DCT family histories separate.',
      result: 'The news is shared with the people she chose, and with Mama. Captain San makes no comparison between the two families, and the two histories stay separate. Daybreak San keeps her place in the guild’s planning.',
      chronicle: ['Daybreak San tells the people she chooses. Captain San does not compare. Vaeren and Joelle are told that their friends will have a baby.', '💬'] },
    { id: 235, title: 'A Chair Beside the Hearth', place: 'db_the_unbroken_vale', where: '🔥 The Mended Grove · A chair by the hearth',
      noChoices: true, noArt: true,
      focus: 'Wren teaches Elian, and the Hall carries on.',
      scene: [
        `Sister Wren had Elian seated near the hearth, patiently guiding him through a simple healing exercise.`,
        `He wanted to perform it with considerably more enthusiasm than the exercise required.`,
        `“Try again,” Wren encouraged. “A careful working is worth more than a powerful one if you're trying to help someone.”`,
        `Ser Aldric watched from a nearby table. He seemed satisfied that the boy was becoming more patient, even if Elian did not appear particularly satisfied himself.`,
        `Daybreak Zaki carried a chair over to San when he noticed she was tired.`,
        `She thanked him, somewhat reluctantly, and continued to follow the discussion from there.`,
        `On this visit, Captain San brought the twins to the safe communal room. First Mate Joel stayed with them while the two Sans compared the Hall's proposed duties for the coming days.`,
        `Daybreak San still had research questions for Evergreen. She could pursue some of them from a comfortable place without joining every field inspection.`,
        `When Elian finally completed his exercise, his delight drew the adults' attention back to him.`,
        `Daybreak San smiled.`,
        `It was reassuring, somehow, to see that the Hall remained itself. People still learned, argued over small things, made mistakes and tried again.`,
        `She was still part of that life.`
      ],
      objective: 'Observe Elian\'s lesson and arrange Daybreak San\'s continued participation in suitable Guild Hall activities.',
      result: 'Elian’s lesson is watched and Daybreak San’s continued part in the Hall’s activities is arranged, from a comfortable chair. The twins are in the safe communal room with First Mate Joel.',
      chronicle: ['Elian finishes his healing exercise at last. Daybreak San sits by the hearth and is still part of the life of the Hall.', '🔥'] },
    { id: 236, title: 'Work That Could Be Shared', place: 'db_the_unbroken_vale', where: '🌿 The Mended Grove · Expedition planning',
      noChoices: true, noArt: true,
      focus: 'The two captains can divide the work.',
      scene: [
        `As the pregnancy progressed, the distinction between the two expedition leaders became particularly useful.`,
        `Captain San could lead the visiting Crimson Tide party while her Daybreak counterpart remained at the Hall or took on tasks appropriate to her circumstances.`,
        `Daybreak Joel helped review the most demanding assignments. Jovie and Dr AA were available for discussions about San's care, and San remained involved in deciding what she could undertake comfortably.`,
        `The arrangement did not mean she had ceased to be a capable adventurer.`,
        `At the reading table, she continued to question the Library's results. Mezstorm brought her a revised resonance chart, and Eliz presented a safer approach to one of the earlier tests.`,
        `DCT Renn and Erynn continued to work with Evergreen on the archive. They took turns carrying the material between the workshop and reading room, rather than making San travel between every location.`,
        `First Mate Joel and Daybreak Joel also reviewed the equipment needed by the active expedition, making no assumption that equipment designed for one world could simply be transferred to the other.`,
        `Captain San remembered how much difference good support had made when her own life had changed.`,
        `Nobody was being replaced. The parties were learning to divide their responsibilities more thoughtfully.`
      ],
      objective: 'Settle the guest expedition\'s field-duty arrangements while preserving Daybreak San\'s leadership and voluntary safe activities.',
      result: 'The guest expedition’s field duties are settled: Captain San leads the visiting party, Daybreak San stays involved and chooses what she takes on, and the researchers carry material to her. Nobody is replaced.',
      chronicle: ['Captain San leads the visiting party while Daybreak San questions the Library’s results from the reading table. Nobody is replaced; the work is shared.', '📋'] },
    { id: 237, title: 'Making Room', place: 'db_the_unbroken_vale', where: '🛏️ The Mended Grove · The Hall, making room',
      noChoices: true, noArt: true,
      focus: 'A corner of the Hall is becoming a nursery.',
      scene: [
        `Over the following period, an unused corner of the Hall began to acquire a new purpose.`,
        `Evergreen arrived one day with a carefully made cradle.`,
        `Daybreak San was surprised that someone who could spend centuries studying difficult questions had put aside so much of his time for such a small piece of furniture.`,
        `He seemed more embarrassed by her thanks than by the work itself.`,
        `Jovie organised the supplies needed for the approaching birth. Dr AA helped make sure that the infirmary remained ready for the ordinary needs of the guild as well.`,
        `During another visit, the Crimson Tide couple offered practical assistance with the room and shared what had been useful when they welcomed Vaeren and Joelle.`,
        `They did not insist that the Daybreak pair follow their choices.`,
        `Elian inspected the cradle with considerable curiosity.`,
        `“Will the baby be smaller than me?”`,
        `“At first, certainly,” Daybreak Joel replied.`,
        `Elian seemed very pleased by the prospect.`,
        `That evening, Daybreak San found Joel looking at the cradle after everyone else had left.`,
        `The expectant parents sat together in their new space, gradually becoming accustomed to the thought that the cradle would not remain empty for long.`
      ],
      objective: 'Prepare the Daybreak family space and infirmary supplies; record Evergreen\'s cradle and the guild\'s preparations.',
      result: 'The family space and the infirmary’s supplies are prepared, and Evergreen’s cradle and the guild’s preparations are recorded. The visitors offer help and do not insist on their own choices.',
      chronicle: ['Renn Evergreen brings a carefully made cradle, and Jovie organises the supplies. Elian asks whether the baby will be smaller than he is.', '🛏️'] },
    { id: 238, title: 'A Visit Before the Arrival', place: 'db_the_unbroken_vale', where: '🌿 The Mended Grove · The secure family lounge',
      noChoices: true, noArt: true,
      focus: 'The visiting family returns before the birth.',
      scene: [
        `When the Lodestar's visiting party next returned, the preparations were further along.`,
        `Vaeren and Joelle had begun to understand that their hosts were expecting a baby, though their understanding of when the baby would appear was less certain.`,
        `One of the twins looked at the cradle, then turned to Captain San with a questioning expression.`,
        `“Not yet,” she answered, smiling.`,
        `Daybreak San found their curiosity delightful.`,
        `The two Joels spoke privately about the approaching birth. First Mate Joel remembered how strange it had felt when the twins were about to arrive. There had been practical decisions to make, but also things he had been unable to prepare for until the moment itself.`,
        `Daybreak Joel admitted that he was excited and nervous in equal measure.`,
        `“Nothing wrong with that,” his counterpart said.`,
        `The Crimson Tide crew finished its planned work and left the necessary contact and travel arrangements in place. Their obligations to Fair Tide had not disappeared simply because another world had welcomed them.`,
        `The Daybreak couple knew that the visitors would return when circumstances allowed.`,
        `For now, their own family and the familiar people of the Hall were close at hand.`
      ],
      objective: 'Complete the pre-birth family visit and preserve the established safe staging and return arrangements for the DCT expedition.',
      result: 'The pre-birth visit is done. Vaeren and Joelle see the cradle, the two Joels talk, and the DCT expedition leaves its contact and travel arrangements in place. Its duties at Fair Tide have not gone away.',
      chronicle: ['The visiting family comes back before the birth. The two Joels talk quietly, and the Crimson Tide leaves its contact arrangements in place.', '🌿'] },
    { id: 239, title: 'The Night the Hall Waited', place: 'db_the_unbroken_vale', where: '🩺 The Mended Grove · The Guild Hall, the night of the birth',
      noChoices: true, noArt: true,
      focus: 'The signs of labour come on an ordinary evening.',
      scene: [
        `The signs of labour arrived during an otherwise unremarkable evening.`,
        `Daybreak San called Joel. This time, unlike the night when she first told him she might be pregnant, there was little need to explain what was happening.`,
        `He stayed with her while Jovie and Dr AA prepared the infirmary.`,
        `The Hall's routines changed around them.`,
        `Sister Wren took Elian to a quieter room, and Ser Aldric helped keep the passage clear. The family members not needed inside respected San's privacy.`,
        `The Crimson Tide visitors, present again for this stage of the journey, offered help with the ordinary duties outside the infirmary. Captain San remained available without assuming that her presence was wanted inside. First Mate Joel settled Vaeren and Joelle in their supervised quarters.`,
        `Daybreak Joel did not pretend he was unaffected. He was anxious, but his attention remained on San.`,
        `“I'm with you,” he told her.`,
        `Jovie's calm presence helped them through the long hours. The medical details remained with the people caring for San rather than becoming a matter for the waiting Hall.`,
        `Then, from inside the infirmary, came the unmistakable sound of a newborn.`,
        `People in the adjoining room looked up.`,
        `Their waiting had changed into something entirely different.`
      ],
      objective: 'Support the Hall\'s labour arrangements, respect the couple\'s privacy and keep all children and visitors safely outside the medical area.',
      result: 'The Hall’s arrangements are carried out and the couple’s privacy respected. The medical details stay with the people caring for Daybreak San. The children and visitors are kept well outside the medical area, and the twins are in their supervised quarters.',
      chronicle: ['Labour begins on an ordinary evening. The Hall rearranges itself around the infirmary, and the Crimson Tide helps with ordinary duties outside it.', '🩺'] },
    { id: 240, title: 'Their Son', place: 'db_the_unbroken_vale', where: '🩺 The Mended Grove · The Guild Hall infirmary',
      noChoices: true, noArt: true,
      focus: 'Jovie tells them they have a healthy boy.',
      scene: [
        `Jovie told them that they had welcomed a healthy boy.`,
        `Daybreak San looked down at the small child in her arms.`,
        `He was not particularly interested in the wonder with which the adults were regarding him. He was a newborn, with all the ordinary needs and indignation that came with being one.`,
        `Joel leaned close.`,
        `“Hello, little one.”`,
        `The words seemed far too small for the occasion, but they were the only ones he immediately found.`,
        `San smiled at him. He smiled back, tears in his eyes.`,
        `Neither had prepared for the exact moment when their son became someone they could hold.`,
        `They had not settled on his name. There were several possibilities, but none had quite become his yet.`,
        `“We can decide together,” San said.`,
        `Joel agreed.`,
        `Jovie allowed them time to rest and become familiar with the baby before receiving visitors.`,
        `Outside, Ser Aldric conveyed the good news to the waiting friends. Their happiness belonged to the couple, and there was no need to crowd into the infirmary to express it.`,
        `That night, the child was simply their son.`,
        `No one saw a prophecy, a spiritual manifestation or an unusual change. He had arrived as an ordinary newborn.`
      ],
      objective: 'Record the birth of Daybreak San and Joel\'s single healthy son; leave his name and later development for subsequent chapters.',
      result: 'Daybreak San and Joel’s one son is born, healthy and ordinary. He has no name yet, and nothing unusual has happened.',
      chronicle: ['A healthy boy is born to Daybreak San and Joel. He is an ordinary newborn, and they have not decided on a name.', '👶'] },
    { id: 241, title: 'The First Congratulations', place: 'db_the_unbroken_vale', where: '🌿 The Mended Grove · A short family visit',
      noChoices: true, noArt: true,
      focus: 'A brief visit, and then rest.',
      scene: [
        `When Jovie said the couple were ready for a short visit, Captain San and First Mate Joel were among those permitted to congratulate them.`,
        `Captain San looked at the baby in Daybreak San's arms and smiled.`,
        `“Congratulations, both of you.”`,
        `Daybreak San was pleased to see the familiar faces. The two women did not need to compare their experiences or decide whether one had been easier than the other.`,
        `Crimson Tide Joel congratulated Daybreak Joel, who had become rather fond of looking at his son every time someone mentioned him.`,
        `Vaeren and Joelle were allowed a brief, supervised introduction with their parents. They were fascinated by the tiny person the adults had spoken about for so long.`,
        `The children did not carry or handle the newborn. They watched him from beside their own father.`,
        `The two Soels remained in their appropriate resting places, without being allowed into the sleeping child's space.`,
        `The visitors left before the couple grew tired.`,
        `Later, Daybreak San and Joel found themselves alone again with the baby.`,
        `They were exhausted, happy and still learning the shape of their new responsibilities.`,
        `The Hall was quiet around them.`
      ],
      objective: 'Welcome the newborn during a short, permitted family visit and allow the Daybreak parents to rest.',
      result: 'Captain San and First Mate Joel congratulate the couple, and Vaeren and Joelle see the baby from beside their father. The children do not carry or touch him, and the Soels stay out of the sleeping child’s space.',
      chronicle: ['A short, supervised visit: Captain San and First Mate Joel congratulate the new parents, and the twins watch from beside their father.', '🌿'] },
    { id: 242, title: 'Soel\'s Quiet Vigil', place: 'db_the_unbroken_vale', where: '🌙 The Mended Grove · The first night',
      noChoices: true, noArt: true,
      focus: 'Soel sits at the cradle, and the room is strangely still.',
      scene: [
        `Daybreak San woke in the night.`,
        `At first there seemed to be no particular reason. Her son was resting, and Joel was beside her.`,
        `When she woke later, she noticed that Soel was sitting attentively near the cradle. He had chosen a place outside it, where he could see the child.`,
        `Something about his manner was unusual.`,
        `“Soel?”`,
        `The cat did not turn away from the cradle.`,
        `San went to look. The baby seemed different in a way she could not immediately identify. The quiet of the room felt unusually complete, as though something was taking place that she did not know how to describe.`,
        `Joel woke and came to stand beside her.`,
        `They called for help when they became concerned. Jovie checked the child and remained available nearby while the parents kept watch. No one attempted to induce or interrupt an unexplained magical process.`,
        `Soel remained close, watching without alarm.`,
        `In the guest quarters, the DCT party and their own Soel were not involved in the event. The Crimson Tide family would learn what had happened later.`,
        `The night passed with the Daybreak parents keeping watch over their son.`,
        `By morning, much more had changed than they could have imagined.`
      ],
      objective: 'Witness the unusual nocturnal change and keep the Daybreak child under the care of his parents and the medical team.',
      result: 'The change in the night is witnessed. The child stays with his parents and the medical team, nobody tries to interrupt an unexplained working, and the DCT party and their own Soel are not involved.',
      chronicle: ['In the night Soel watches the cradle, and the room feels unusually complete. Jovie is close by. Nobody interferes with what is happening.', '🌙'] },
    { id: 243, title: 'A Child in the Cradle', place: 'db_the_unbroken_vale', where: '🌅 The Mended Grove · The family room, morning',
      noChoices: true, noArt: true,
      focus: 'The child in the cradle is the size of a toddler.',
      scene: [
        `San looked into the cradle and did not immediately understand what she saw.`,
        `The child who had been a newborn was now physically the size of a toddler.`,
        `Joel was beside her in an instant.`,
        `The little boy reached towards them, as though he recognised the people who had kept him company all night.`,
        `Jovie and Dr AA returned to assess him. After their examination, Jovie told the parents that the child appeared healthy, despite the extraordinary change. She did not claim that she understood how it had occurred.`,
        `Soel watched from his familiar position near the cradle, remarkably calm.`,
        `The Daybreak couple were relieved, but their questions remained. They arranged a more suitable, secure place for their son and continued to watch his progress.`,
        `When Captain San and First Mate Joel were told what had happened, they were as astonished as everyone else.`,
        `They had encountered many strange effects in Veyren and beyond it. Neither had seen this particular change.`,
        `Captain San offered support rather than a theory. In the absence of an explanation, their friends needed reassurance and practical help, not a new mystery for the scholars to investigate without permission.`,
        `The child was still the same beloved son.`,
        `That much mattered more to the parents than any answer they might find that morning.`
      ],
      objective: 'Document the child\'s unprecedented overnight physical growth, confirm that appropriate care is provided and leave the cause unresolved.',
      result: 'The child’s extraordinary overnight growth is recorded and he is cared for. Jovie finds him healthy, and nobody claims to understand what happened. He is the same beloved son.',
      chronicle: ['By morning the newborn is the size of a toddler. Jovie finds him healthy and cannot explain it. The cause is left open.', '🌅'] },
    { id: 244, title: 'The Name They Chose', place: 'db_the_unbroken_vale', where: '🌊 The Mended Grove · The family quarters',
      noChoices: true, noArt: true,
      focus: 'The name takes a while.',
      scene: [
        `Choosing a name had become more difficult now that the child was looking back at them so attentively.`,
        `The Daybreak couple tried several possibilities over the following period.`,
        `One evening, Joel suggested a name that reminded them of water. Their journeys together had taken them across rivers, coasts and unfamiliar worlds.`,
        `“Kai,” San said.`,
        `Joel repeated it.`,
        `It seemed to fit.`,
        `There was no ceremony required. The decision belonged to them, and they shared it with their family when they were ready.`,
        `By the next permitted visit, Captain San was pleased to hear the little boy finally introduced by name.`,
        `Vaeren and Joelle tried to repeat it, with varying degrees of success.`,
        `Kai watched them curiously.`,
        `The DCT twins were themselves distinct individuals with their own developing personalities. The fact that their friend now appeared closer to them in size did not mean the children shared an age or supernatural condition.`,
        `Daybreak Soel settled on the floor nearby.`,
        `San noticed that the cat and Kai sometimes seemed attentive to the same quiet parts of the room.`,
        `For now, she was content to let her son discover his surroundings.`
      ],
      objective: 'Record the Daybreak child\'s chosen name, Kai, and permit a safe, supervised introduction to the visiting family.',
      result: 'The Daybreak child is named Kai. A supervised introduction to the visiting family follows. The DCT twins are their own children, not a match for Kai’s age or condition.',
      chronicle: ['Joel suggests a name that reminds them of water, and San says it: Kai. The visiting family is introduced to him.', '🌊'] },
    { id: 245, title: 'Looking Beyond the Empty Wall', place: 'db_the_unbroken_vale', where: '🌿 The Mended Grove · A quiet afternoon',
      noChoices: true, noArt: true,
      focus: 'The child smiles at an empty bit of wall.',
      scene: [
        `One afternoon, Daybreak San found Kai watching an apparently empty part of the wall.`,
        `He smiled at something she could not see and reached out.`,
        `She followed his gaze, but found neither a moving shadow nor an object that could explain his interest.`,
        `Daybreak Soel lifted his head in the same direction. After a moment he settled again.`,
        `San observed the two without interrupting.`,
        `During a later conversation, Daybreak Mimi listened carefully to the account. Her experience with unusual perceptions made her interested, though she could not claim to understand what Kai was seeing.`,
        `DCT Mimi and Erynn discussed the possibility of a spiritual presence with her. They agreed that an invisible presence could not simply be assumed from the observations alone.`,
        `The parents gave permission for the scholars to note the incident, not to conduct experiments on Kai.`,
        `He had ordinary activities to enjoy, and time to grow accustomed to his surroundings.`,
        `Captain San found it heartening that her counterpart was able to consider the strange events without allowing them to become the whole of her son's childhood.`,
        `Kai soon turned his attention to something else.`,
        `The two Mimis returned to their work.`,
        `The empty wall remained a small, unexplained detail.`
      ],
      objective: 'Record Kai\'s apparent sensitivity to unseen presences while preserving his privacy and ordinary family life.',
      result: 'Kai’s apparent sensitivity to unseen presences is noted, and not tested: his parents allow the scholars to record what happens, not to experiment on him. His ordinary life comes first.',
      chronicle: ['Kai watches an empty part of the wall and smiles at something nobody can see. The Mimis note it and do not experiment.', '👁️'] },
    { id: 246, title: 'The Spirit That Came Closer', place: 'db_the_unbroken_vale', where: '🌿 The Mended Grove · A courier’s arrival',
      noChoices: true, noArt: true,
      focus: 'A frightened spirit comes closer.',
      scene: [
        `A courier arrived with a small companion spirit that had become frightened on the journey.`,
        `The creature slipped free near the Hall's entrance, scattering a stack of supplies as it tried to find somewhere to hide.`,
        `The adults gave it space.`,
        `Kai, with Daybreak San, watched it from a safe distance. He extended his hand in the spirit's direction, making a small sound of interest.`,
        `The distressed creature stopped.`,
        `Instead of fleeing from the next movement, it approached cautiously. The courier and the adults maintained a quiet environment as the spirit began to settle.`,
        `Daybreak San remained close to Kai. The contact was brief and peaceful, and the creature was soon calm enough to return to its familiar companion.`,
        `Evergreen had observed the encounter. It was not a reaction he would normally expect from a frightened spirit.`,
        `Sister Wren could identify no deliberate spell.`,
        `DCT Mimi, familiar with the need to distinguish perception from interpretation, suggested recording only what they had witnessed.`,
        `Daybreak Joel crouched beside his son.`,
        `“Did you understand what it wanted?”`,
        `Kai had already turned his attention elsewhere.`,
        `The guild now knew that his unusual sensitivity was not limited to one corner of a room. Nobody knew yet what he could ultimately become.`
      ],
      objective: 'Observe Kai\'s first public spirit-calming encounter; return the creature to its courier without creating a combat ability or recruitment mechanic for Kai.',
      result: 'A frightened companion spirit is calmed by Kai’s presence and returned to its courier. No spell was identified, and no ability or recruitment comes of it.',
      chronicle: ['A courier’s frightened spirit calms near Kai and goes back to its companion. Wren finds no deliberate spell. The guild now knows his sensitivity is wider than one corner of a room.', '🕊️'] },
    { id: 247, title: 'The Words He Kept Repeating', place: 'db_the_unbroken_vale', where: '🌿 The Mended Grove · Later visits',
      noChoices: true, noArt: true,
      focus: 'Years have passed in the Daybreak account.',
      scene: [
        `Years passed in the Daybreak account.`,
        `Kai remained physically small after the extraordinary growth of his first night, but his understanding and speech developed. He asked questions, found favourite places in the Hall and developed opinions about the world around him.`,
        `The Crimson Tide family continued its journeys between visits. To them, these were successive reunions with a familiar family; nobody had established how the elapsed time in Daybreak compared with the journeys back to Veyren.`,
        `On one visit, Daybreak San told Captain San what had been troubling her son.`,
        `Kai had repeatedly spoken of something hungry. He pointed towards a place that lay beyond the Hall.`,
        `“It wants to stop,” he explained to his parents. “It doesn't know how.”`,
        `Joel listened instead of dismissing his words.`,
        `Evergreen recognised a similarity to accounts of the drowned world, a region the Daybreak travellers had previously encountered. Its dangers had been described in terms of endless appetite, guardians and warnings against excessive taking.`,
        `He could not be certain of the connection.`,
        `Daybreak San and Joel discussed the possibility of a supervised visit. They were not going to send Kai into an unknown place to test a theory. Any meeting would require a verified route, a protected position and a way to withdraw immediately.`,
        `The DCT captain offered the support of the adults available to undertake the preliminary assessment.`
      ],
      objective: 'Identify a possible connection between Kai\'s repeated words and the drowned-world accounts; prepare an adult-led reconnaissance and safe withdrawal plan.',
      result: 'The passage of years in the Daybreak account is recorded (the visitors’ own time is not established). Kai’s words about something hungry that wants to stop are heard, a possible link to the drowned world is raised, and an adult-led reconnaissance with a safe withdrawal is planned. Kai is not sent anywhere to test a theory.',
      chronicle: ['Years pass in the Daybreak account. Kai speaks of something hungry that wants to stop, and Evergreen is reminded of the drowned world. Any visit will be adult-led, with a way to withdraw.', '🌊'],
      charts: 'The Drowned World’s protected observation point is charted.' },
    { id: 248, title: 'A Return to the Drowned World', place: 'db_the_drowned_world', where: '🌊 The Drowned World · The protected observation point',
      noChoices: true, noArt: true,
      focus: 'Flooded roofs, and something moving beneath the water.',
      scene: [
        `The Daybreak party returned to the flooded region with a purpose different from earlier expeditions.`,
        `The experienced hosts shared the known dangers with the Crimson Tide visitors. The DCT scouts checked the accessible border before anyone proposed taking Kai beyond the secure position.`,
        `The twins remained behind with their adult carers.`,
        `Daybreak Joel carried Kai to the agreed observation point, with San close beside them. The other adults maintained a protective presence and a clear route back.`,
        `Beyond them, waters covered the roofs of an older settlement.`,
        `Kai looked towards the flooded landscape.`,
        `“We came,” he said.`,
        `Something moved beneath the surface.`,
        `The travellers were prepared to retreat if the encounter became hostile. But the shape did not approach as an enemy. It paused, apparently attentive to the child.`,
        `Daybreak Joel asked everyone to remain still. Captain San signalled to her party that they were not to initiate an attack simply because a large, unfamiliar presence had appeared.`,
        `Kai spoke again, very softly.`,
        `The shape stayed where it was.`,
        `The scholars had no explanation for its manner, but they could see that their presence had been acknowledged without hostility.`,
        `They recorded the encounter and withdrew to their safe resting position. It was enough to establish that the world might have something to communicate, not merely something to fight.`
      ],
      objective: 'Verify the Daybreak drowned-world route and resolve a protected, non-hostile observation encounter; maintain the retreat route and keep the DCT twins away from the area.',
      result: 'The adult-led route is verified and a protected, non-hostile encounter is observed. The retreat route is kept and the DCT twins stay away. It is not a boss fight, a kill, or a cleared region.',
      chronicle: ['Daybreak Joel carries Kai to the observation point. Something moves beneath the flooded roofs, pauses, and does not attack. The party records it and withdraws.', '🌊'] },
    { id: 249, title: 'The Same Water', place: 'db_the_drowned_world', where: '🌊 The Drowned World · A second protected visit',
      noChoices: true, noArt: true,
      focus: 'The presence returns, and the child listens.',
      scene: [
        `The presence approached the observation area again on the following day.`,
        `Kai listened with an unusual concentration.`,
        `His words came slowly, as though he was finding a way to repeat something he understood in a form his parents could understand as well.`,
        `Before this world had become hungry, there had been clean water.`,
        `The child spoke of water that remembered being different.`,
        `Daybreak San thought of the quiet creek where the travellers had rested, long before they had discovered she was pregnant.`,
        `“Was that the same water?”`,
        `Kai indicated that it was.`,
        `“Far away. But the same.”`,
        `The two Joels exchanged a look. First Mate Joel remembered the party's rest stop and the Daybreak couple refilling their flasks. None of them had recognised anything extraordinary there at the time.`,
        `DCT Renn and Erynn noted the account without pretending they had identified a physical mechanism. The two Mimis could confirm the significance of what Kai was communicating, but no one proposed using the creek to reproduce the event.`,
        `Daybreak San understood that the water's history and her son's arrival might be connected in ways they had not previously imagined.`,
        `Kai told them that the presence was still hungry, though the feeling seemed less desperate now that it had been heard.`,
        `They did not demand another answer from him.`,
        `The party prepared to return to the Hall when he became tired.`
      ],
      objective: 'Learn of the drowned world\'s connection to the earlier creek through Kai\'s account; document the singular story revelation without turning the water into a usable item or repeatable effect.',
      result: 'Kai’s account of the water, and its link to the creek, is heard. It is a single story revelation: the water is not an item, a repeatable effect or something to drink again. The presence is less desperate now that it has been heard.',
      chronicle: ['The presence returns and Kai listens. He says the creek water was the same water, far away. Nobody tries to use the creek, and the presence is a little less hungry for being heard.', '💧'] },
    { id: 250, title: 'A Bridge, Not a Burden', place: 'db_the_unbroken_vale', where: '🌿 The Mended Grove · The Guild Hall, the return',
      noChoices: true, noArt: true,
      focus: 'The child sleeps on the way back, and the Hall considers what it has heard.',
      scene: [
        `Kai slept on the journey back.`,
        `Daybreak Joel carried him while San remained beside them.`,
        `At the Hall, Evergreen considered what the visitors had reported. Kai appeared to understand things that the scholars had been unable to hear through their usual methods.`,
        `“A bridge,” he suggested at last.`,
        `Sister Wren agreed that the idea held promise, but reminded the others that Kai was first of all a child. He was not a tool for the guild to use whenever a mysterious spirit appeared.`,
        `Captain San understood that distinction immediately.`,
        `Her own children would one day make choices about the lives they wanted to lead. Kai deserved the same freedom, however unusual his connection to the world might be.`,
        `The DCT and Daybreak researchers entered the new account alongside their earlier findings. The hungry presence had been heard, but the drowned world's larger condition had not been conclusively repaired. Nor had the exact nature of Kai's abilities been established.`,
        `Later, Daybreak San and Joel sat with their son while he rested.`,
        `They spoke about the future without expecting to be able to plan all of it.`,
        `Across the Hall, the visiting family prepared to continue its own journey. They could come back, share the news and take part in other adventures without asking either family to become the other.`,
        `Kai woke and found his mother's hand.`,
        `For that evening, there was nothing he was required to explain.`
      ],
      objective: 'Close the current family milestone, preserve Kai\'s distinct spiritual path and record the drowned-world connection without assigning him a combat role or declaring the world fully restored.',
      result: 'This family milestone is closed. Kai’s own path is preserved: he is a child first, a bridge perhaps, and not a tool, a combatant or a recruit. The drowned world’s larger condition is not repaired, and his abilities are not established.',
      chronicle: ['Kai sleeps on the way home. Evergreen calls him a bridge, and Wren reminds everyone that he is a child first. The drowned world is not repaired, and nothing is decided about him.', '🌿'] },

    // ---- The second expedition, Part VI: The Same Current (251 to 270). Text scenes only (noArt). ----
    { id: 251, title: 'The Empty Column', place: 'db_the_unbroken_vale', where: '⚓ The Mended Grove · Ferris’s ledger',
      noChoices: true, noArt: true,
      focus: 'The guild’s ledger has a gap where waterborne requests should be.',
      scene: [
        `Ferris was reviewing the requests the guild had been unable to fulfil when Captain San stopped beside his table.`,
        `Most entries had an explanation. Some places had been too dangerous, others too remote. One particular column remained nearly empty of successes.`,
        `Daybreak San asked him about it.`,
        `“Anything that requires a crossing by sea,” Ferris explained.`,
        `The guild could send people along its established roads and passages. It could sometimes hire someone to carry a small parcel. But a stranded community or a substantial request for supplies was beyond its own means if the road ended at the coast.`,
        `The Crimson Tide visitors understood the problem immediately.`,
        `First Mate Joel pointed out that the Lodestar could help them assess some routes, but it would not be available to carry every guild delivery. The host guild needed a vessel it could operate without depending on travellers from another world.`,
        `Daybreak Joel agreed.`,
        `Daybreak San considered the resources they had accumulated and the people available to them.`,
        `“Then we should build one.”`,
        `Ferris turned the ledger towards her. He had been recording the unsuccessful requests for a long time.`,
        `Bren the Shipwright, working at the coastline near the outer reaches of the drowned region, received the proposal with a degree of satisfaction.`,
        `She had been waiting for the guild to ask her a question worth answering.`
      ],
      objective: 'Review Ferris\'s unresolved maritime requests and agree to build an independent Daybreak guild vessel with Bren.',
      result: 'The guild’s shipbuilding proposal is accepted. It is the Daybreak guild’s own ship for its own seas: nobody gives it the Lodestar or the Crimson Tide, and the DCT visitors advise and do not command.',
      chronicle: ['The Daybreak guild sees a gap in its ledger where waterborne requests should be, and accepts a proposal to build a ship of its own, with the Crimson Tide’s sailors advising.', '⚓'],
      charts: 'Bren’s coastal shipyard is charted.' },
    { id: 252, title: 'Four Stages to the Water', place: 'db_the_shipyard_coast', where: '🔨 Bren’s coastal shipyard',
      noChoices: true, noArt: true,
      focus: 'The hull, the rigging, the fittings and the day it is ready to sail.',
      scene: [
        `Bren wanted to know what the vessel would be expected to do before anyone started discussing its appearance.`,
        `Daybreak San described the guild's needs: supplies, passengers when appropriate, port requests and safe return journeys.`,
        `Captain San and First Mate Joel shared lessons from the Crimson Tide crew's own experience. They spoke about the value of accessible storage, a reliable return route and a crew that understood its duties.`,
        `Bren listened, asked several pointed questions and began her own design.`,
        `The work progressed through the hull, rigging, fittings and final readiness checks. The Daybreak guild contributed its own labour and resources. DCT Joel helped with an inspection when asked, but the decisions about construction remained with the shipwright.`,
        `The two Sans toured the completed deck before the final trial.`,
        `“This is built for their sea,” Captain San observed.`,
        `Daybreak San smiled. The vessel did not need to look like its visiting counterparts in order to be worthy of the same respect.`,
        `From the secure viewing area, the children watched the activity around the shipyard. Elian had a great many questions for Bren, several of which concerned the prospect of sailing very quickly.`,
        `Bren informed him that returning in one piece was the more important accomplishment.`,
        `Once the trial was satisfactory, she authorised the first crossing.`
      ],
      objective: 'Complete or acknowledge Bren\'s hull, rigging, fittings and readiness milestones; commission the Daybreak guild ship without transferring ownership of a DCT vessel.',
      result: 'The host ship is commissioned in four stages (the Hull, the Rigging, the Fittings, Ready to Sail) as the Daybreak guild’s milestones. The Crimson Tide helps inspect it and takes no command, and nothing is deducted from your hold. Elian’s questions come from a safe viewing area.',
      chronicle: ['Bren builds the Daybreak guild’s ship in four stages while the Crimson Tide’s sailors inspect. Elian asks his questions from a safe viewing area.', '🔨'],
      charts: 'The mirror sea is open: Singapore is charted.' },
    { id: 253, title: 'A Skyline That Felt Familiar', place: 'db_mirror_singapore', where: '🌆 The mirror sea · Singapore',
      noChoices: true, noArt: true,
      focus: 'A skyline that feels familiar, in a sea that is not the one they know.',
      scene: [
        `The first voyage carried the new crew towards a busy port.`,
        `As the coastal buildings came into view, Daybreak San stopped speaking in the middle of a sentence.`,
        `The arrangement of the waterfront, the low rooftops and the trading vessels reminded her of a place she knew from an earlier life.`,
        `Captain San recognised the resemblance as well.`,
        `Her association with Singapore was not identical to her counterpart's; the Crimson Tide's own voyages and early flag had given familiar names a significance of their own. She cautioned against assuming that this harbour belonged to either of their previous routes.`,
        `Daybreak Joel joined them at the rail.`,
        `“Is that really Singapore?”`,
        `At the docks they found the name being used quite naturally. The traders, however, were strangers. Their accounts of the port belonged to a different period from the world both couples remembered.`,
        `No one appeared to recognise the visitors.`,
        `Daybreak San struggled briefly with the gap between a familiar-looking city and the people who were absent from it.`,
        `The DCT captain let her have a moment before proposing that they find reliable local charts.`,
        `Near a chart-seller's stall, a man was arguing good-naturedly about a coastline which he insisted he had mapped better himself.`,
        `He turned towards the two parties when they began asking questions.`
      ],
      objective: 'Reach the Singapore mirror port, observe its historical resemblance and identify a local navigator without claiming a return to the original Earth.',
      result: 'The Daybreak ship reaches a mirror Singapore and Parco Molo is met. It is an echo of an earlier world in Aethon’s waters: a living port, not a route to Earth, and nothing here makes it the Singapore of any DCT region.',
      chronicle: ['The two couples reach a port with a familiar skyline, in a sea of echoes. It is a living place of its own, and Parco Molo is waiting.', '🌆'] },
    { id: 254, title: 'A Sea With Its Own People', place: 'db_mirror_singapore', where: '⚓ Singapore · The introductory circuit',
      noChoices: true, noArt: true,
      focus: 'A short circuit of calls, to bring the crew together.',
      scene: [
        `The navigator introduced himself as Parco Molo.`,
        `He understood the question the two Sans were trying to ask. The port resembled an earlier version of a world they remembered, but it did not contain the people they had left behind.`,
        `“The resemblance is real,” he explained. “That doesn't make it your original home.”`,
        `Nor, he added, did the word echo make the people living here any less deserving of consideration.`,
        `Daybreak San thought of Kai and the memory held by the creek. She could not yet explain any connection, but the account seemed worth remembering.`,
        `During the ship's initial familiarisation voyages, the guild began to meet people who knew these seas.`,
        `At Malacca, Bapoleon Nonaparte was already making amendments to a chart. He offered his services as a strategist, with such enthusiasm that the two Joels wondered how anyone had previously kept him away from a map table.`,
        `At Palembang, Parco made his arrangement to sail with the guild official. At Manila, Zheng He examined the hold and offered to organise its provisions. In Hanoi, Sinbad volunteered his knowledge of unusual encounters along the trade routes.`,
        `These were introductory calls rather than completed investigations of the ports.`,
        `The Crimson Tide visitors welcomed the new specialists. They would help Daybreak's ship develop its own character and crew, not become substitutes for the Lodestar's existing people.`
      ],
      objective: 'Learn the mirror ports\' nature from Parco and establish the four host naval companions through the appropriate ports and existing crew rules.',
      result: 'A brief shakedown circuit reconciles the crew’s home ports: Bapoleon at Malacca, Parco at Palembang, Zheng He at Manila and Sinbad at Hanoi. They are introductory calls and not full port stories, and the mirror ports are open to visit.',
      chronicle: ['A short circuit of calls brings the naval crew together: Parco, Bapoleon, Zheng He and Sinbad. The ports’ own stories are for later.', '⚓'],
      charts: 'The mirror ports of Malacca, Palembang, Manila and Hanoi are charted.' },
    { id: 255, title: 'The Request They Could Finally Accept', place: 'db_the_unbroken_vale', where: '🌿 The Mended Grove · The Guild Hall and the ship',
      noChoices: true, noArt: true,
      focus: 'A request the ship can finally accept.',
      scene: [
        `Ferris received a report from a trader concerning a small settlement south of Bangkok.`,
        `Storm damage had interrupted its usual supply route. The inhabitants were running short of food and medical provisions, and the roads alone could not meet the need.`,
        `For the first time, Ferris could offer more than an apology.`,
        `Daybreak San accepted the request.`,
        `Jovie and Dr AA identified the supplies the guild could make available without leaving its own infirmary unprepared. Zheng He supervised the organisation of the hold, placing the different consignments so they could be identified and delivered correctly.`,
        `First Mate Joel appreciated how quickly the new quartermaster brought order to unfamiliar storage.`,
        `Captain San arranged the Crimson Tide party's contribution from resources it had agreed to provide. The relief supplies remained earmarked for the port, not for trade or personal profit.`,
        `Sinbad mentioned that ships with dishonest intentions had been seen along part of the route.`,
        `Daybreak Joel thanked him for the warning. They discussed whether the crossing remained appropriate, with the adult expedition taking responsibility for the decision.`,
        `Vaeren, Joelle and Kai stayed in their respective supervised arrangements at the Hall. Neither family wished to bring children on a voyage with a known risk of pursuit.`,
        `The relief cargo was loaded and the crew completed its departure preparations.`
      ],
      objective: 'Accept Ferris\'s first maritime relief request, prepare the medicine and provisions, and establish adult-only voyage staging before departure.',
      result: 'A maritime relief mission is accepted and prepared. Medicine and provisions are story cargo on the host mission: they are not taken from your hold, not sold, and not counted twice. The twins and Kai are kept in supervised staging.',
      chronicle: ['Ferris has a relief request for a settlement that needs medicine and provisions, and the ship can finally accept it. The children stay behind with adults.', '📦'] },
    { id: 256, title: 'A Sail Behind Them', place: 'db_mirror_singapore', where: '⛵ The relief crossing · Open water',
      noChoices: true, noArt: true,
      focus: 'A sail appears behind them.',
      scene: [
        `Sinbad's warning proved worth remembering.`,
        `A distant vessel appeared behind the relief ship. It altered course in a way that soon made its intention to intercept them apparent.`,
        `Daybreak Joel informed San.`,
        `Their vessel was carrying supplies for people who had been waiting weeks for them. Avoiding damage to the cargo mattered far more than impressing anyone with their strength.`,
        `The DCT visitors knew that an unfamiliar ship was not automatically an enemy. They waited for clear confirmation of its hostile pursuit before preparing to defend themselves.`,
        `When the intention became unmistakable, Captain San helped coordinate the visiting adults while the Daybreak leaders consulted their own crew.`,
        `Bapoleon had been studying the route for much of the morning. He looked unusually delighted to be presented with a problem worthy of his dramatic title.`,
        `Zheng He, considerably less delighted, reminded him of the medicine in the hold.`,
        `The strategist assured him that he had not forgotten.`,
        `Parco examined the chart with Bapoleon while Sinbad watched the approaching vessel. Both Joels helped protect the cargo and the crew.`,
        `They agreed that the priority was to reach safety rather than seek an unnecessary engagement.`
      ],
      objective: 'Identify the hostile pursuit, secure the relief cargo and prepare a coordinated evasion with the host naval crew and visiting adults.',
      result: 'The pursuit is acknowledged and the supplies are protected. It is a chase and not a battle: nobody fights.',
      chronicle: ['On the open water a sail appears behind the relief ship. The crew protect the supplies and keep their heads.', '⛵'] },
    { id: 257, title: 'A Strategist\'s Best Afternoon', place: 'db_mirror_singapore', where: '⛵ The relief crossing · The pursuit',
      noChoices: true, noArt: true,
      focus: 'Bapoleon has the best afternoon of his life.',
      scene: [
        `Bapoleon believed the pursuing captain had misunderstood the waters ahead.`,
        `Parco confirmed that the local chart offered a safer way through the area for a crew familiar with its limits. He and the strategist agreed on a plan that placed the laden relief ship's safety first.`,
        `Daybreak San authorised the manoeuvre.`,
        `Captain San recognised the value of letting a navigator who actually knew these waters guide the crew. First Mate Joel helped maintain order on the deck while Daybreak Joel coordinated with their hosts.`,
        `The pursuing vessel lost its advantage when the relief ship changed its course through the familiar coastal waters. It could no longer maintain the same pursuit.`,
        `No boarding was necessary.`,
        `As the danger receded, Zheng He checked the hold. The medicines and provisions remained intact.`,
        `Daybreak Joel looked towards Bapoleon.`,
        `“That worked.”`,
        `Bapoleon appeared almost offended by the degree of surprise.`,
        `“I have been describing my abilities at considerable length.”`,
        `First Mate Joel laughed.`,
        `“Apparently we should have been taking notes.”`,
        `The strategist was visibly pleased with himself, although Parco reminded him that a plan was only as useful as the chart on which it depended.`,
        `Both crews agreed on the important result: they had escaped without sacrificing the cargo, injuring anyone or turning the delivery into a naval campaign.`
      ],
      objective: 'Resolve the scripted pursuit by safe evasion, verify the crew and cargo are intact, and continue to the relief port.',
      result: 'The pursuit is outrun by seamanship, with no fight, no kill, no loot and no boarding reward. Nothing in it needs a battle.',
      chronicle: ['Bapoleon’s strategy and Parco’s charts carry the relief ship clear of the pursuit. Nobody fights, and the cargo is safe.', '🧭'],
      charts: 'A port south of Bangkok is charted.' },
    { id: 258, title: 'One Word in Ferris\'s Ledger', place: 'db_the_southern_landing', where: '🏚️ A port south of Bangkok · The storm-damaged port',
      noChoices: true, noArt: true,
      focus: 'The settlement’s word for what arrived.',
      scene: [
        `The small port was quieter than Singapore, and the welcome was entirely different.`,
        `People came to meet the guild ship as soon as the crew arrived. Several had been expecting only a message apologising for the continued delay.`,
        `Zheng He supervised the unloading with the local representatives. The medical supplies were handed to those responsible for care, followed by the provisions allocated to the relief request.`,
        `Daybreak San listened while the inhabitants explained what the delivery meant to them.`,
        `She was glad the guild had not allowed uncertainty about the mirror world to prevent it from helping the people who lived there.`,
        `Captain San knew the same feeling from Fair Tide. A harbour was not merely a place to stop between adventures. It was a community whose ability to endure often depended on someone keeping a route open.`,
        `The parties returned to the Hall with the delivery confirmed.`,
        `Ferris found the original request in his ledger.`,
        `Instead of recording another unsuccessful attempt, he entered the completed delivery.`,
        `“First of those,” he said.`,
        `Daybreak Joel smiled.`,
        `“Not the last, hopefully.”`,
        `Ferris had already begun noting the next maritime requests. The new ship had done what the guild had built it to do.`
      ],
      objective: 'Deliver the relief cargo, obtain the host settlement\'s acknowledgement and mark Ferris\'s first maritime request complete exactly once.',
      result: 'The relief delivery is confirmed once and Ferris’s ledger gets its one word. It is a separate port to the south of Bangkok, and not Bangkok.',
      chronicle: ['The relief reaches a storm-damaged port south of Bangkok. The delivery is confirmed, and Ferris’s ledger has one word for it.', '📒'] },
    { id: 259, title: 'Lanterns in Palembang', place: 'db_mirror_palembang', where: '🏮 Palembang · Lanterns on the water',
      noChoices: true, noArt: true,
      focus: 'Lanterns appear on the harbour at night.',
      scene: [
        `The guild soon returned to Palembang for more than a brief acquaintance with its charts.`,
        `The port felt old even compared with the other settlements of the mirror sea. Its waterfront had been shaped by generations of trading activity and was full of stories the dockworkers had inherited.`,
        `Some of those stories had recently become more difficult to dismiss.`,
        `Lanterns near the water had flickered strangely, and the same portion of the harbour remained unusually cold after sunset. Several residents avoided the subject entirely.`,
        `Zheng He initially attributed the reports to the uncertainties of an old port.`,
        `Sinbad was less convinced.`,
        `He had learned that distant stories sometimes described a presence that had never actually gone away.`,
        `The two Mimis compared what could be observed with what the residents reported. DCT Renn and Erynn asked about the timing of the disturbances, without assuming that the cause belonged to the same class of phenomena as the earlier world seams.`,
        `Daybreak San and Captain San listened to the people who worked along the docks.`,
        `They agreed to investigate without treating the port itself as hostile.`,
        `When the adults returned to the waterfront that evening, San sensed something lingering beyond the lantern light.`,
        `The water was still, but she no longer felt quite alone beside it.`
      ],
      objective: 'Revisit Palembang, gather the harbour\'s accounts and investigate the persistent waterfront disturbance without disturbing its residents.',
      result: 'The harbour reports are investigated. Something in the lanterns is remembering.',
      chronicle: ['At Palembang the harbour fills with lanterns at night, and the crew go to ask why.', '🏮'],
      charts: 'Bangkok’s canal market is charted.' },
    { id: 260, title: 'The Presence in the Harbour', place: 'db_mirror_palembang', where: '🌊 Palembang · The waterfront',
      noChoices: true, noArt: true,
      focus: 'A presence in the harbour, and a name.',
      scene: [
        `A shape formed at the edge of the water.`,
        `For an instant the two Joels reacted to its unexpected appearance. Then it became apparent that the presence was watching rather than attacking.`,
        `Daybreak San asked everyone to wait.`,
        `The creature was difficult to separate from the water around it, and its voice seemed to come from the harbour rather than from a familiar mouth.`,
        `It called itself a Shui Gui, a water spirit.`,
        `It had waited a very long time for people who had failed to return. It had begun to recognise how unlikely their arrival was, yet could not abandon the hope.`,
        `Sinbad listened with an unusual lack of interruption.`,
        `Captain San remembered the many occasions when apparent threats turned out to have purposes the travellers had not understood at first. She kept the DCT party at a respectful distance.`,
        `DCT Mimi watched for indications of hostility. Daybreak Mimi concentrated on what the presence was trying to communicate.`,
        `“What are you waiting for?” Daybreak Joel asked.`,
        `The question appeared to surprise the spirit.`,
        `No one had sought the answer from it directly for a long time.`,
        `Daybreak San asked whether the new arrivals could help with what remained unfinished.`,
        `For the first time, the Shui Gui began to explain.`
      ],
      objective: 'Meet the Palembang Shui Gui and discover the nature of its unresolved obligation through a peaceful encounter.',
      result: 'The spirit Shui Gui is spoken with. She is a particular spirit remembering a particular person, and not a monster.',
      chronicle: ['At the waterfront the crew speak with Shui Gui, a spirit who remembers a particular person.', '🌊'] },
    { id: 261, title: 'The Name of Wen', place: 'db_mirror_palembang', where: '🕯️ Palembang · Remembering the lost',
      noChoices: true, noArt: true,
      focus: 'Wen.',
      scene: [
        `The water spirit was waiting for someone to remember a trader named Wen.`,
        `He had drowned on a crossing long ago. Those who survived had promised to ensure he was properly remembered, but the promised acknowledgement never came.`,
        `The Shui Gui did not ask the visiting crews to pay a chest of gold or surrender anything precious.`,
        `It asked them to speak his name.`,
        `Daybreak San did so, plainly.`,
        `“Wen.”`,
        `Captain San bowed her head. Her own years at sea had given her a particular understanding of why the name of a person lost during a crossing should matter.`,
        `The two parties made the acknowledgement with the spirit, allowing the port's own people to decide how they wished to preserve the remembrance.`,
        `There was a visible change in the water. The presence appeared less burdened, and the disturbances gradually ceased over the following visits.`,
        `Sinbad was quiet for a while afterwards.`,
        `Daybreak Joel asked whether he had encountered other old obligations that seemed to endure long after those who made them were gone.`,
        `“Enough to know we should ask before deciding what they want,” he answered.`,
        `The travellers left Palembang with a report of reconciliation.`,
        `It was another experience which reminded them that the mirror sea contained lives and histories of its own.`
      ],
      objective: 'Fulfil the Shui Gui\'s request by remembering Wen and record the peaceful resolution of the Palembang disturbance.',
      result: 'The remembrance is complete: Wen, the trader Shui Gui remembers, is named and remembered. This request is resolved, peacefully. It is not an exorcism, a trophy or a drop.',
      chronicle: ['Wen the trader is named and remembered, and the spirit in the harbour is at peace. The remembrance is all that was asked.', '🕯️'] },
    { id: 262, title: 'The Case of the Moving Teacup', place: 'db_mirror_bangkok', where: '🍵 Bangkok · The canal market',
      noChoices: true, noArt: true,
      focus: 'A teacup moves on its own.',
      scene: [
        `The next curious report came from Bangkok.`,
        `Merchants were arriving at their stalls to find that someone had rearranged their goods. Crates were moved, ropes retied and small household objects placed in surprisingly deliberate positions.`,
        `Nothing had disappeared.`,
        `Bapoleon nonetheless examined the market like the opening stage of a significant campaign.`,
        `Zheng He reminded him that the latest confirmed incident involved a teacup being moved to the centre of a table.`,
        `“Patterns begin somewhere,” Bapoleon replied.`,
        `Captain San was rather amused by the earnestness with which he described the situation. Daybreak San decided that it was worth finding out what was happening, particularly if the merchants were losing time restoring their displays every morning.`,
        `The two parties compared the accounts with the shopkeepers. No one had reported injuries, stolen goods or damage to the market.`,
        `DCT Renn suggested that the situation might be investigated with observation rather than increasingly elaborate theories.`,
        `Bapoleon produced a diagram nonetheless.`,
        `First Mate Joel looked over it.`,
        `“It's an impressive diagram.”`,
        `“Thank you.”`,
        `“Of a teacup.”`,
        `The strategist chose to interpret the remark as praise.`,
        `The adult investigation was arranged with the merchants' permission, while ordinary business at the market continued.`
      ],
      objective: 'Investigate Bangkok\'s rearranged market goods, confirm what has and has not been damaged, and arrange a peaceful observation.',
      result: 'The Bangkok market clues are gathered: something in the market has been moving the stalls’ things about.',
      chronicle: ['At the Bangkok canal market a teacup keeps moving. The crew gather clues.', '🍵'] },
    { id: 263, title: 'Bapoleon\'s Smallest Opponent', place: 'db_mirror_bangkok', where: '🍵 Bangkok · The market after closing',
      noChoices: true, noArt: true,
      focus: 'Bapoleon meets his smallest opponent.',
      scene: [
        `The culprit was finally discovered at a table after the market had closed.`,
        `A small teapot was moving.`,
        `It carefully shifted a spoon, seemed to consider the result and then made a second adjustment.`,
        `Bapoleon approached with the gravity of a man who had been preparing for a much larger adversary.`,
        `The teapot regarded him curiously.`,
        `Daybreak San asked it why it had been moving the merchants' belongings.`,
        `Its lid gave a nervous rattle.`,
        `It was a Yaoguai, an old object which had acquired a consciousness of its own. For a long time it had sat unnoticed on a shelf. Moving things had become its way of persuading someone to acknowledge that it was there.`,
        `Crimson Tide Joel exchanged a smile with his counterpart. Both had experienced the persistence with which Soel could demand attention using entirely different methods.`,
        `The two Mimis found no reason to treat the little spirit as a dangerous entity.`,
        `Bapoleon lowered his notes.`,
        `“I may have anticipated a somewhat more extensive operation.”`,
        `Zheng He assured him that this was an admirably charitable description of events.`,
        `The merchants were informed of what the parties had discovered, and the travellers began discussing a solution that would allow the teapot to be acknowledged without continuing to disrupt the stalls.`
      ],
      objective: 'Identify the animate Yaoguai teapot and resolve the market investigation without fighting, capturing or punishing it.',
      result: 'The Yaoguai is found. It is a willing, animate teapot and not a hostile monster, and nobody fights it.',
      chronicle: ['After the market closes, Bapoleon finds the culprit: a teapot with ideas of its own. It is not hostile.', '🫖'] },
    { id: 264, title: 'A Place on the Shelf', place: 'db_mirror_bangkok', where: '🫖 The Daybreak ship · Bangkok departure',
      noChoices: true, noArt: true,
      focus: 'A place on the shelf.',
      scene: [
        `Daybreak San spent some time speaking to the teapot.`,
        `She told it about the ship, the harbours they had seen and the people who travelled with them. It rattled its lid enthusiastically whenever it wished to contribute.`,
        `The merchants were relieved to learn that their goods would no longer be rearranged and agreed that the spirit could leave with the crew if it wanted to.`,
        `It did.`,
        `Zheng He found an appropriate place for it aboard the guild vessel. The shelf was secure, with space around it, rather than among cargo intended for delivery.`,
        `Bapoleon offered to maintain regular communication with the newly arrived companion.`,
        `Captain San suspected he had taken a greater liking to it than he was prepared to admit. She did not mention that possibility until she and Daybreak San were alone.`,
        `Sinbad pointed out the resemblance to the Shui Gui's situation. The creatures had come from different circumstances, but neither had wanted the conflict the travellers had initially imagined.`,
        `The teapot was content to receive attention in ways that did not trouble the market.`,
        `It was not a weapon, prize or resource for the guild to exploit.`,
        `The visitors bid it farewell before returning to their own arrangements. The little spirit would travel aboard Daybreak's ship, among the people who had welcomed it.`
      ],
      objective: 'Welcome the willing Yaoguai aboard the Daybreak vessel as a narrative resident and complete the Bangkok market resolution.',
      result: 'The teapot is welcomed aboard peacefully as the ship’s narrative resident. It is not a companion, a recruit or an item, and has no combat statistics.',
      chronicle: ['The teapot is given a place on a shelf aboard the Daybreak ship, and the market is quiet again.', '🫖'] },
    { id: 265, title: 'Several Different Lives', place: 'db_mirror_bangkok', where: '🧭 The Daybreak ship · Parco’s chart table',
      noChoices: true, noArt: true,
      focus: 'Parco has lived several different lives, or says he remembers them.',
      scene: [
        `Parco had a favourite way of describing his experience.`,
        `Whenever a sailor doubted the reliability of one of his charts, he claimed to have sailed the same waters in several different lives.`,
        `At first the Crimson Tide visitors regarded it as part of his rather entertaining manner.`,
        `Daybreak San, however, had noticed that he sometimes went quiet after saying it.`,
        `One afternoon she asked what he actually meant.`,
        `Parco looked towards a chest of old charts.`,
        `There were maps in it he recognised as his work, yet some appeared considerably older than the life he remembered living. He could recall the details of drawing certain places without being able to explain when he had done so.`,
        `He normally made a story of the matter. It was easier to be an entertaining navigator than to admit he was confused by his own history.`,
        `Captain San and DCT Erynn listened.`,
        `The Crimson Tide had met people whose longevity or appearances challenged ordinary expectations. Erynn's own history, however, offered no grounds for assuming the same cause applied to Parco.`,
        `Nor did the existence of two versions of San and Joel establish what it meant for one man to remember several lives.`,
        `The navigator agreed to let the researchers examine a selection of his maps.`
      ],
      objective: 'Hear Parco\'s account of recurring memories and obtain his permission to examine his old charts.',
      result: 'Parco’s account is heard. His identity stays unresolved: nobody here claims a reincarnation, an immortality or a connection to Varel.',
      chronicle: ['At the chart table Parco tells of several different lives, as far as he can say. Nobody decides what that means.', '🧭'] },
    { id: 266, title: 'One Hand Across Many Charts', place: 'db_the_unbroken_vale', where: '📜 The Mended Grove · The chart archive',
      noChoices: true, noArt: true,
      focus: 'Maps in many hands show one familiar hand.',
      scene: [
        `The crew laid out Parco's maps over several tables.`,
        `Daybreak San helped organise them by their apparent age. Parco identified the handwriting, and the researchers noted the details they could compare without damaging the paper.`,
        `DCT Renn examined the dated annotations. Erynn and Evergreen considered the variation in materials and chart conventions.`,
        `Some of the documents appeared to come from periods far apart from one another.`,
        `Yet Parco recognised the work as his own. Certain coastline corrections and marginal comments evoked memories rather than mere familiarity.`,
        `Daybreak Joel asked whether he believed he was one person who had lived through all those years, or whether a series of lives had somehow carried the same knowledge.`,
        `Parco admitted that he could not determine which explanation was closer to the truth.`,
        `Captain San thought of the meeting between her and Daybreak San. They shared many recognisable qualities, but neither inherited every experience of the other. Parco's account described a different kind of uncertainty.`,
        `DCT Renn recorded the observations separately from the Library's evidence about world boundaries and Varel's views of echoes.`,
        `The charts were returned to their owner.`,
        `They offered a meaningful reason to continue listening, not a definitive answer about who Parco had been.`
      ],
      objective: 'Compare the chart evidence and distinguish recurring memories from confirmed longevity, reincarnation or counterpart identity.',
      result: 'The maps are examined. The evidence is a study record and nothing more.',
      chronicle: ['In the chart archive the crew compare old maps across many hands and find one hand again and again.', '📜'] },
    { id: 267, title: 'The Navigator in Front of Them', place: 'db_mirror_singapore', where: '🌅 The Daybreak ship · A quiet evening',
      noChoices: true, noArt: true,
      focus: 'The navigator in front of them.',
      scene: [
        `Daybreak San eventually told Parco that the research had not resolved his question.`,
        `The navigator did not appear especially disappointed.`,
        `For a long time he had been accustomed to turning uncertainty into a well-rehearsed tale. Now there were people who understood that he was speaking about something real to him, even if his explanation remained incomplete.`,
        `Captain San told him that he was welcome to continue charting voyages without having to account for every journey he might once have made.`,
        `Daybreak Joel appreciated that distinction. His experience with the mirror world had taught him that proving where a person came from was not a prerequisite for trusting the person standing beside him.`,
        `Sinbad joined them with an offer to exchange stories about inexplicable experiences.`,
        `Parco laughed.`,
        `He resumed his familiar manner during later crossings, and his claims about having visited every port several times continued to provoke the usual scepticism.`,
        `Bapoleon preferred to argue about the charts rather than the memories.`,
        `Zheng He preferred accurate cargo accounts to both topics.`,
        `The teapot rattled from its shelf as if it wished to be included in the discussion.`,
        `For the present, Parco was the guild's navigator. That was a role he could understand, regardless of what answers might eventually be found.`
      ],
      objective: 'Complete Parco\'s personal investigation without forcing an identity explanation or changing his established naval role.',
      result: 'The inquiry into Parco’s identity is closed for now, without an answer. He is the navigator in front of them.',
      chronicle: ['On a quiet evening the crew put the question to Parco directly. The answer is left open, and he remains their navigator.', '🌅'] },
    { id: 268, title: 'Soel at the Rail', place: 'db_mirror_singapore', where: '🐈 The mirror sea · A later voyage',
      noChoices: true, noArt: true,
      focus: 'Soel at the rail.',
      scene: [
        `The following crossing was outwardly uneventful.`,
        `Daybreak San was aboard with members of the naval crew and the visiting Crimson Tide adults. Daybreak Joel had arranged to spend this interval with Kai at the Hall, keeping the family arrangements familiar while San attended to the voyage.`,
        `Daybreak Soel, travelling under her care, suddenly became very still.`,
        `He was watching the water beyond the rail from a secure position on the deck. His attention was unusually intense.`,
        `San crouched beside him.`,
        `The cat placed a paw flat against the deck.`,
        `She remembered the vigil beside Kai's cradle and, much later, Kai's gesture towards the water in the drowned world.`,
        `Captain San had heard both accounts. She called the two Mimis over rather than allowing the observers to crowd the cat.`,
        `DCT Soel was not given the same reaction by assumption. His own place and activities remained separate from the Daybreak cat's.`,
        `Sinbad wondered whether something in these seas resembled the current they had described from Kai's earlier encounter.`,
        `The observers could not identify a visible creature beneath the ship.`,
        `Daybreak San noted the time and place. She wanted to ask Joel and Kai whether the event reminded them of anything at home.`,
        `They would seek an answer rather than send anyone into the water.`
      ],
      objective: 'Observe Daybreak Soel\'s response to the current, record the incident and prepare a message for Daybreak Joel at the Hall.',
      result: 'Daybreak Soel’s unusual response at the rail is recorded. It is only his. Daybreak Joel is at the Hall with Kai, and DCT Joel stays aboard as himself.',
      chronicle: ['Daybreak Soel goes still at the rail, attentive to the current. It is a bounded observation, and Kai is at the Hall with his father.', '🐈'] },
    { id: 269, title: 'A Reply From Home', place: 'db_the_unbroken_vale', where: '✉️ The Daybreak ship and the Guild Hall',
      noChoices: true, noArt: true,
      focus: 'A reply comes from home.',
      scene: [
        `Daybreak San's letter travelled through the guild's established correspondence arrangements.`,
        `At the Hall, Daybreak Joel read her account of Soel's behaviour.`,
        `When he mentioned the incident to Kai, the boy became thoughtful. During a supervised visit to the familiar creek, Kai placed his palm against the water from a safe position on the bank.`,
        `Joel asked him what he thought of the account.`,
        `“Same,” Kai said.`,
        `He had little interest in adding to the explanation.`,
        `Joel wrote back describing the moment, taking care to distinguish what his son had done from what he himself thought it meant.`,
        `On the ship, Daybreak San read the reply beside Captain San. The visiting captain had been there when the two families had first paused along the creek and understood how quietly the connection had begun.`,
        `Sinbad suggested that the mirror sea might belong to a deeper system of waters, like the drowned world to which Kai had responded.`,
        `Parco listened closely. He had his own reasons to be interested in the possibility.`,
        `The researchers stored the two observations alongside the earlier drowned-world account.`,
        `The letter had reached San through an ordinary, verified route, not through the Vision Machine or a new ability to transmit messages between worlds.`
      ],
      objective: 'Complete the correspondence with Daybreak Joel, compare Kai\'s response with Soel\'s observation and retain the evidence for the water-network inquiry.',
      result: 'Joel’s reply is delivered and read as ordinary host correspondence. It is not a message over any network or through the Vision Machine, and nothing is charged for it.',
      chronicle: ['A letter from Daybreak Joel reaches the ship by the ordinary route, and Daybreak San reads it at the rail.', '✉️'] },
    { id: 270, title: 'Far Away, Still the Same', place: 'db_mirror_singapore', where: '🌊 The mirror sea · A shared reflection',
      noChoices: true, noArt: true,
      focus: 'Far away, and still the same.',
      scene: [
        `At the rail, the travellers discussed what their experiences might mean.`,
        `The creek had seemed ordinary when the party first stopped there. The drowned world had later given Kai a way to express its memory of clean water. Now the mirror sea seemed capable of recalling a world which the two Sans and Joels had known in other forms.`,
        `There was no chart that proved how those waters communicated.`,
        `But the stories of the Shui Gui, the unusual manner of Daybreak Soel and the answer conveyed through Joel's letter suggested that these connections deserved consideration.`,
        `Parco wondered whether his own memories belonged to something the sea preserved, rather than to a history he could recover through charts alone.`,
        `He found the possibility comforting.`,
        `Captain San reminded the company that the DCT crew had reached unfamiliar places through routes with their own particular mechanisms. The current offered a new line of inquiry; it did not explain every portal, the Breaking, the Lodestar or the lives of all their counterparts.`,
        `Daybreak San agreed.`,
        `She was content to know a little more about the sea, her son and the people who had welcomed her into their lives.`,
        `The new ship continued towards its destination.`,
        `There were more reflected ports to visit, obligations to fulfil and questions to carry back to the Library.`,
        `The Crimson Tide family would remain free to return to Veyren between such voyages.`,
        `For now, the guild had a ship of its own, and its ledger no longer ended at the coastline.`
      ],
      objective: 'Summarise the mirror-sea connection as a developing hypothesis, preserve Parco\'s unresolved identity and leave further Daybreak exploration open.',
      result: 'A provisional water connection is recorded: the creek, the drowned world, Kai, Soel and the mirror sea may be linked, and nobody knows how. It is not a route to Earth, not a mechanism, and not a way to travel.',
      chronicle: ['The crew look at the water and the old questions. A provisional link between the creek, the drowned world, Kai, Soel and the mirror sea is recorded. It is not an answer.', '🌊'] },

    // ---- The second expedition, Part VII: Whatever Shape We Take (271 to 290). Text scenes only (noArt). ----
    { id: 271, title: 'A Note in the Margin', place: 'db_the_library', where: '📚 The Library · World-boundary theory',
      noChoices: true, noArt: true,
      focus: 'A note in the margin of Daybreak San’s research points somewhere unexpected.',
      scene: [
        `Daybreak San had returned to her work on the conditions necessary for a reliable passage between worlds.`,
        `The latest notes concerned a failure they had encountered earlier in the research: an attempted channel settling into a different configuration from the one its designer intended.`,
        `Renn Evergreen stopped when he read the explanation in the margin.`,
        `“This is more familiar than I expected.”`,
        `He brought out another account for San to examine.`,
        `It described a fictional working which had reached for one form and produced another, then continued to sustain the result as though it had been intended.`,
        `The case did not concern a world boundary at all. It concerned Mezstorm.`,
        `Daybreak San looked from the older record to her notes.`,
        `“Does this mean something could be done about it?”`,
        `Evergreen was careful not to confuse recognising a mechanism with knowing how to change it. He had discovered a possible avenue of research, not established a reliable reversal.`,
        `DCT Renn and Erynn, who had been contributing their own observations to the Library, recognised the importance of keeping those distinctions clear.`,
        `Captain San listened when her counterpart later described the discovery. Both knew that the matter concerned a living member of the Daybreak family, not simply an interesting example in an archive.`,
        `They agreed that the next conversation belonged to Mezstorm.`
      ],
      objective: 'Identify the theoretical connection between a failed magical configuration and Daybreak Mezstorm\'s original transformation, without declaring a reversal ready.',
      result: 'A connection in the boundary theory is discovered, in the margin of the Library’s work. It is a thread in the research and not a route to anywhere.',
      chronicle: ['A margin note in Daybreak San’s boundary research connects to something she had not expected, and she begins to follow it.', '📚'] },
    { id: 272, title: 'Something He Needed to Know', place: 'db_the_unbroken_vale', where: '🌿 The Mended Grove · The Guild Hall grounds',
      noChoices: true, noArt: true,
      focus: 'Something Daybreak Mezstorm needs to know, in private.',
      scene: [
        `Daybreak San found Mezstorm outside the Hall, watching clouds gather beyond the trees.`,
        `She explained what Evergreen had noticed, including the limits of the research.`,
        `He listened without interrupting.`,
        `When she finished, he did not appear nearly as hopeful as she had expected.`,
        `“A possibility,” he repeated.`,
        `San acknowledged the distinction. She had not come to tell him the old spell could definitely be reversed, nor to ask him to make a decision on the spot.`,
        `“I thought you should know.”`,
        `Mezstorm had spent a great deal of his life learning to live with something that had happened without his choosing. He had become a capable stormsinger, built relationships and found his place among the people of the Hall.`,
        `He was reluctant to begin imagining a different future on the strength of an uncertain result.`,
        `San accepted his caution.`,
        `She told him Evergreen could continue to investigate only if he wished to allow it. There was no obligation to proceed merely because the idea had arisen.`,
        `For a while they watched the clouds together.`,
        `Finally, Mezstorm asked her to let the archivist keep looking.`,
        `He was not agreeing to undergo another working. He was simply willing to learn whether the possibility might become something more concrete.`
      ],
      objective: 'Inform Daybreak Mezstorm of the research finding privately and record his permission for further investigation only.',
      result: 'A private disclosure is made and Mezstorm gives his permission to look further. It is his own decision, and nobody else’s.',
      chronicle: ['Daybreak San tells Mezstorm, privately, what the research may mean for him. He permits her to look further, and nothing more.', '🤫'] },
    { id: 273, title: 'The Years Between the Names', place: 'db_the_unbroken_vale', where: '🌿 The Mended Grove · A quiet garden',
      noChoices: true, noArt: true,
      focus: 'Mezstorm and DCT Mez talk about the years.',
      scene: [
        `Mezstorm had been considering what the possible reversal would actually mean.`,
        `When Daybreak San asked about his concerns, he explained that they were not limited to the fear of an unsuccessful working.`,
        `He remembered living as Mez. But he had also lived for a long time as Mezstorm. Those years had changed him in ways that could not necessarily be undone by restoring a former appearance.`,
        `What if the result felt unfamiliar? What if he expected to recover something that belonged as much to the past as to the person he remembered?`,
        `Daybreak San could not promise him an answer.`,
        `During a later visit, Mezstorm chose to raise the subject with his Crimson Tide counterpart.`,
        `DCT Mez listened. Their earlier meeting had confirmed how different two apparently familiar lives could become.`,
        `“I know what it's like to be me,” she said. “I don't know what it feels like to have lived your years.”`,
        `She did not have an instruction for him to follow. Her own appearance was not evidence that there was only one acceptable way for his life to continue.`,
        `Mezstorm appreciated that.`,
        `They spoke instead about things they had learned in their respective worlds, and about memories that differed in surprising ways.`,
        `There was more than one question in front of him. He wanted time to consider all of them.`
      ],
      objective: 'Hear Mezstorm\'s uncertainty about the consequences of reversal and allow the two counterparts to discuss their distinct experiences without pressure.',
      result: 'Mezstorm and DCT Mez are listened to. They are two people: DCT Mez’s part is to listen and to respect the life of the sibling she met, and not to tell him what he should want.',
      chronicle: ['In a quiet garden Mezstorm tells DCT Mez about the years he has lived. She listens, and does not tell him what to want.', '🌿'] },
    { id: 274, title: 'What Would San Want?', place: 'db_the_library', where: '📚 The Library · The reading room',
      noChoices: true, noArt: true,
      focus: 'Daybreak San asks her sibling what he would want, and not what she would.',
      scene: [
        `This time Mezstorm came to Daybreak San.`,
        `He wanted to ask something before the research progressed further.`,
        `If Evergreen did discover a way to restore his former shape, would San actually want him to use it? Or had she accepted him as he was and continued the research merely because she felt obliged to do so?`,
        `San considered the question seriously.`,
        `She told him she had accepted the sibling who stood before her. She would not have asked him to change if the possibility had never been discovered.`,
        `There were aspects of her earlier life that she missed, including the version of Mez she had known. But missing a familiar thing was not the same as rejecting everything that had happened since.`,
        `Mezstorm listened.`,
        `She asked him what he wanted, rather than offering a second answer on his behalf.`,
        `He admitted that he did not know yet.`,
        `The prospect of the reversal had brought back questions he had avoided for years. He thought he would prefer to consider them honestly now, instead of dismissing them before they could be answered.`,
        `San agreed to give him room to do that.`,
        `The research could move forward without deciding the outcome of his choice.`
      ],
      objective: 'Complete the Daybreak siblings\' honest conversation and preserve Mezstorm\'s ability to decide independently of San\'s hopes.',
      result: 'A private conversation between siblings is held. It asks what he wants, and not what Daybreak San wants for him.',
      chronicle: ['Daybreak San asks her sibling a question that is hard to ask: not what she wants, but what he does.', '💬'] },
    { id: 275, title: 'A Path, Not a Promise', place: 'db_the_library', where: '📚 The Library · Weeks of research',
      noChoices: true, noArt: true,
      focus: 'A path, and no promise.',
      scene: [
        `Evergreen and Daybreak San returned to the problem during the following weeks.`,
        `The DCT scholars helped organise previous observations and identify where conclusions from other forms of magic would be unsafe to import. Mezstorm's case remained the responsibility of those who understood the original account.`,
        `DCT Renn found the distinction particularly important when examining a resemblance to one of the Crimson Tide's own boundary studies.`,
        `The resemblance offered a useful question. It did not establish that the same procedure would produce the same result.`,
        `Eventually Evergreen was prepared to describe a possible working.`,
        `The underlying theory had become substantially more convincing. There was a way to approach the old magical configuration without deliberately replacing unrelated parts of Mezstorm's identity or memory.`,
        `But the process would require time, preparation and safeguards. Evergreen wanted Daybreak Eliz to perform a full safety review.`,
        `Erynn agreed with that request. His own experience of the Fountain of Youth made him particularly aware of how easily people could confuse unusual outcomes from different magical histories.`,
        `Daybreak San understood that the discovery was significant.`,
        `She would tell her sibling that there was now a credible possibility, together with the risks and uncertainties that remained.`,
        `It would be information on which he could make a decision, not a guarantee that he ought to proceed.`
      ],
      objective: 'Complete the research milestone and prepare the proposed fictional working for Eliz\'s independent safety review.',
      result: 'A research proposal is prepared that names a credible path and promises nothing. The Library’s other tracks, the DCT scholars’ independent view and the Fountain, the Vision Machine and the Codex are not part of it.',
      chronicle: ['After weeks of research the Library has a path to propose, and no promise. Evergreen and Eliz lead it, and the DCT scholars only offer a second view.', '📋'] },
    { id: 276, title: 'Aisyah\'s Answer', place: 'db_the_unbroken_vale', where: '🌿 The Mended Grove · The Guild Hall',
      noChoices: true, noArt: true,
      focus: 'Aisyah’s answer.',
      scene: [
        `Daybreak San sought Aisyah before taking the final proposal to Mezstorm.`,
        `Her older sister listened to the description, including the work still required and the possible uncertainty surrounding its outcome.`,
        `Aisyah asked what she was actually being asked to decide.`,
        `Whether to offer the option? Whether the research was worth continuing? Or whether their sibling should undergo the working?`,
        `San realised that those were different questions.`,
        `Aisyah was willing to give her opinion about the preparation. The decision about attempting a reversal, however, belonged to the person who would undergo it.`,
        `She reminded San that their family had already endured separation, changed circumstances and reunions far stranger than any of them had expected.`,
        `They had not stopped being related when their lives became difficult to recognise.`,
        `During the visitors' next gathering, DCT Aisyah expressed a similar sentiment when asked about the family's responsibilities. DCT Mez remained her sister; Daybreak Mezstorm remained part of the host family's life.`,
        `Neither woman tried to establish one family as the example the other was required to follow.`,
        `Daybreak San returned to the Library feeling clearer about what she wanted to say.`,
        `She could offer help, share information and stand beside her sibling.`,
        `She did not need to make the choice for him.`
      ],
      objective: 'Consult Aisyah about the family\'s responsibilities and confirm that the final decision belongs exclusively to Daybreak Mezstorm.',
      result: 'The family consultation is held: Daybreak Aisyah and San speak with each other, and DCT Aisyah and Captain San are there as visitors and do not take their relatives’ places.',
      chronicle: ['Daybreak Aisyah gives her answer in a conversation among sisters. The visiting family listen and do not speak for anyone.', '👭'] },
    { id: 277, title: 'His Own Decision', place: 'db_the_unbroken_vale', where: '🌿 The Mended Grove · A private meeting',
      noChoices: true, noArt: true,
      focus: 'The decision is his own.',
      scene: [
        `Daybreak San told Mezstorm that the research had advanced beyond its initial theoretical suggestion.`,
        `She explained Evergreen's proposed approach, the uncertainty that remained and the need for Eliz's review before anything could proceed.`,
        `He asked several questions.`,
        `San answered those she could and made a note of the ones that belonged to the researchers.`,
        `He considered the offer for a long time.`,
        `The possibility of remaining Mezstorm was still available. The family would not withdraw its support if he chose it.`,
        `Eventually he told San that he wanted to attempt the reversal.`,
        `Not because he knew precisely how he would feel afterwards, and not because he believed the family had been waiting for a more acceptable version of him.`,
        `He wanted to make his own decision about the spell that had altered his life.`,
        `San asked whether he was comfortable proceeding only after Eliz had completed her assessment.`,
        `He was.`,
        `They agreed that he could postpone or withdraw his agreement at any point before the working began. If the process proved unsafe, the researchers would not continue simply because so much time had been invested.`,
        `The decision was real.`,
        `It did not need an audience.`
      ],
      objective: 'Record Mezstorm\'s voluntary decision to attempt the reversal, subject to the safety review and his continued consent.',
      result: 'The voluntary decision is acknowledged: it is Mezstorm’s, made by him and not by San, the guild, the player or the Crimson Tide. Nobody asks him to prove anything.',
      chronicle: ['Mezstorm decides, by himself and in private. It is his decision, and everyone around him is told so.', '🤝'] },
    { id: 278, title: 'Eliz Would Not Be Hurried', place: 'db_the_library', where: '📚 The Library · The prepared chamber',
      noChoices: true, noArt: true,
      focus: 'Eliz will not be hurried.',
      scene: [
        `Daybreak Eliz took her responsibilities seriously.`,
        `She examined Evergreen's proposed working, asked him to explain its expected stages and considered where the protective enchantments would need to contain an unforeseen response.`,
        `DCT Renn and Erynn provided the independent research notes they had been asked to prepare. DCT Mimi remained available if a perception needed clarification, without claiming authority over the working itself.`,
        `The chamber was cleared of unrelated equipment.`,
        `Only the necessary people would be present during the process. The children remained safely elsewhere, with the adults responsible for their care. The two Soels were not brought into the chamber as experimental subjects or magical anchors.`,
        `Daybreak Aisyah and Joel agreed to stay nearby as requested.`,
        `Mezstorm asked several final questions of Eliz and Evergreen.`,
        `Eliz made it clear that the preparation was intended to protect him, rather than give the researchers a reason to insist on an outcome. He could still decide that he wanted to wait.`,
        `He appreciated being given that assurance.`,
        `When she was satisfied that the working was appropriately prepared within their fictional magical understanding, Eliz informed him.`,
        `He took some time alone before returning.`,
        `Then he told them he was ready.`
      ],
      objective: 'Complete Daybreak Eliz\'s safety review, establish the protected chamber and reconfirm Mezstorm\'s choice before the working.',
      result: 'The safety review is made and the decision is confirmed a second time. Only the necessary adults and invited support are present, and the children and both Soels are elsewhere.',
      chronicle: ['Daybreak Eliz reviews every safeguard and will not be hurried, and he is asked once more whether he is sure. Only the necessary adults are in the chamber.', '🛡️'] },
    { id: 279, title: 'The Storm Finally Broke', place: 'db_the_library', where: '⚡ The Library · The protected chamber',
      noChoices: true, noArt: true,
      focus: 'The working.',
      scene: [
        `Evergreen began only after Mezstorm confirmed that he wished to proceed.`,
        `Eliz maintained the protective enchantment alongside his work.`,
        `From outside the chamber the process would have appeared remarkably quiet. The people inside could see how much concentration it required.`,
        `Mezstorm found the experience difficult. Daybreak San stayed beside him at his request. When he reached for her hand, she held it.`,
        `“I'm here.”`,
        `The researchers remained focused on his condition and the working's stability. Nobody attempted to accelerate the process for the sake of a more spectacular result.`,
        `A storm which had been gathering outside the Hall finally arrived. Rain ran down the windows, and the people waiting outside heard its thunder.`,
        `Captain San and DCT Mez remained in the adjoining area. They were there to support the family, not to witness something without permission.`,
        `Inside, Evergreen and Eliz completed the fictional working.`,
        `The established magical configuration began to release.`,
        `As it settled, the form which Mezstorm had lived with for years changed. The transformation was complete, and the person before them was still the same sibling, with all the experiences that had brought her to that moment.`,
        `The researchers stopped the working and allowed her time to rest and orient herself.`,
        `There was no applause.`
      ],
      objective: 'Witness the authorised completion of the Daybreak-only fictional reversal under Evergreen and Eliz\'s supervision.',
      result: 'The authored fictional working is carried out and succeeds. It is personal to Daybreak San’s sibling alone, and it is not a general spell, a medical procedure or something for anyone else.',
      chronicle: ['In the protected chamber the long-awaited working is made, led by Evergreen and Eliz. It is personal to one person and it succeeds.', '⚡'] },
    { id: 280, title: 'One Long Breath', place: 'db_the_unbroken_vale', where: '🌿 The Mended Grove · After the working',
      noChoices: true, noArt: true,
      focus: 'One long breath.',
      scene: [
        `The first thing Mez did was let out a long breath.`,
        `San had expected she might cry, laugh or need time to find words for what had happened.`,
        `Instead, her sister examined her hands, looked around the room and said that she felt rather ordinary.`,
        `Aisyah was permitted to join them after the necessary checks.`,
        `“Well?”`,
        `Mez smiled a little.`,
        `“I'm still me.”`,
        `She was glad to have regained her former female appearance by her own decision. But the moment had not erased the years she had spent as Mezstorm. She remembered them perfectly well.`,
        `When she was ready to see the other visitors, DCT Mez greeted her without behaving as though they had never met.`,
        `They had now encountered one another before and after a significant event in the Daybreak woman's life.`,
        `DCT Mez asked how she felt.`,
        `“Like I've finally finished something I've been thinking about for far too long.”`,
        `The two women laughed.`,
        `Captain San was pleased for her. First Mate Joel congratulated the host family quietly, and they gave everyone as much space as they wanted.`,
        `The person who had helped restore the phone, studied resonance and shared so many adventures had not been replaced.`,
        `She had chosen to complete a change in her own life.`
      ],
      objective: 'Acknowledge the successful restoration and confirm Daybreak Mez\'s post-working identity without merging the two Mez counterparts.',
      result: 'Daybreak Mez’s restoration is acknowledged. She is the same person, with the years she lived kept as her own.',
      chronicle: ['Daybreak Mez takes one long breath. The sibling who stood in the chamber is the same person, with every year she lived.', '🌬️'] },
    { id: 281, title: 'Getting Used to Mez Again', place: 'db_the_unbroken_vale', where: '🌿 The Mended Grove · Ordinary days',
      noChoices: true, noArt: true,
      focus: 'Getting used to the name again.',
      scene: [
        `The Hall did not immediately remember every change in its daily habits.`,
        `Daybreak San caught herself starting to use the name Mezstorm several times. Her sister had answered to it for years, and the familiar sound was deeply attached to San's memories of their adventures.`,
        `She corrected herself and continued the conversation.`,
        `Daybreak Joel noticed the hesitation one evening. San told him that the adjustment did not make her any less pleased that her sibling had made the choice.`,
        `It simply reminded her that the years they had shared as Mezstorm were still real.`,
        `There was another small complication for the visitors.`,
        `Now that both sisters were using the name Mez, the two parties occasionally needed to clarify which one they were addressing.`,
        `DCT Mez suggested that people use their group names when there was any possibility of confusion. Neither woman had to adopt an invented nickname just to be distinguishable in another party's records.`,
        `The scholars adjusted the labels in the lists they kept for their joint work. The earlier entries remained as they had been written.`,
        `Daybreak Mez was happy to resume the activities she felt ready for. There was no requirement to demonstrate her powers or redefine her place in the Hall.`,
        `The new habits would take care of themselves.`
      ],
      objective: 'Adopt Daybreak Mez\'s chosen current name, preserve earlier Mezstorm records and distinguish both present-day Mez counterparts.',
      result: 'Daybreak Mez’s current name is adopted and distinct labels are used: Mez (Daybreak) and Mez (DCT) are two people. Nobody calls the years as Mezstorm a mistake.',
      chronicle: ['The Hall gets used to Mez, and Mez gets used to herself. When both sisters are present they are Mez (Daybreak) and Mez (DCT).', '🏷️'] },
    { id: 282, title: 'Family, Before and After', place: 'db_the_unbroken_vale', where: '🌿 The Mended Grove · The Hall terrace',
      noChoices: true, noArt: true,
      focus: 'The family before and after.',
      scene: [
        `Daybreak San wanted to tell Mez something she had considered throughout the research.`,
        `If the reversal had never become possible, or if Mezstorm had decided not to undergo it, their family would still have had a future together.`,
        `Her acceptance had not been a temporary arrangement waiting for a more desirable outcome.`,
        `Mez listened carefully.`,
        `It was reassuring to hear that the decision had not been something she needed to make in order to keep the family's affection.`,
        `Daybreak San remembered Aisyah's practical advice.`,
        `They were siblings. That had been the foundation of their relationship before the old spell, during the years as Mezstorm and after the working.`,
        `She also told Mez that she did not intend to pretend the intervening years had never happened.`,
        `Both of them had learned from those adventures.`,
        `Mez considered the reassurance, then smiled.`,
        `It felt entirely in keeping with Aisyah that a difficult family question had somehow been reduced to something as straightforward as a commitment one simply honoured.`,
        `The two sisters remained together overlooking the grounds for a while.`,
        `There was no further decision to make and no new experiment waiting.`,
        `The conversation belonged to them, and they could return to the ordinary business of the day whenever they wished.`
      ],
      objective: 'Complete the Daybreak siblings\' private reconciliation and affirm the continuity of their family relationship across both forms.',
      result: 'A private family reassurance is given between the siblings. Both lives are hers and neither is denied.',
      chronicle: ['On the terrace the siblings talk about the family before and after. Nothing about either life is called wrong.', '🌿'] },
    { id: 283, title: 'What Had Stayed the Same', place: 'db_the_unbroken_vale', where: '🌿 The Mended Grove · A later visit',
      noChoices: true, noArt: true,
      focus: 'What had stayed the same.',
      scene: [
        `By a later visit, the people at the Daybreak Hall had become accustomed to Mez's current appearance and name.`,
        `She resumed the familiar habits the Crimson Tide visitors remembered from their first encounters with the stormsinger.`,
        `She still liked watching the weather gather. She still noticed the patterns in resonance that had once made her assistance invaluable to Jorvin and Daybreak San during the phone repair.`,
        `The researchers had not assigned her a new magical discipline simply because the reversal had succeeded.`,
        `DCT Mez found it interesting to compare how strangely different their journeys had remained even after some of their outward differences had diminished.`,
        `They were still able to surprise one another with experiences the other had not shared.`,
        `At another table, Captain San and Daybreak San discussed the distinction. Meeting a counterpart was never the same as recovering an earlier version of oneself.`,
        `The two Mez women were each the person who had lived her own story.`,
        `Evergreen closed the formal research account relating to the working. The Library's broader investigation into passages between worlds continued as before.`,
        `The Hall returned to its usual routines.`,
        `Daybreak Mez settled near her family, listening to conversation and watching an approaching shower.`,
        `She did not seem to require any larger celebration than that.`
      ],
      objective: 'Close the completed Daybreak restoration arc and retain the character\'s original continuous identity, skills and history.',
      result: 'The local restoration arc is closed. It was one person’s private journey: it unlocks no route, no spell and no change for anybody else.',
      chronicle: ['Everyone finds out what has stayed the same. The arc is closed quietly, and the Library’s research goes on.', '🌿'] },
    { id: 284, title: 'The Sail They Remembered', place: 'db_mirror_singapore', where: '⛵ The Daybreak ship · The mirror sea',
      noChoices: true, noArt: true,
      focus: 'A sail they remember.',
      scene: [
        `The Daybreak vessel was undertaking another adult expedition when Sinbad recognised the sail of an approaching ship.`,
        `It was the same vessel which had pursued their relief cargo.`,
        `This time its captain appeared familiar with the waters that had allowed the guild ship to escape before.`,
        `Parco drew attention to the change in its approach.`,
        `Bapoleon watched thoughtfully. Whatever else could be said of the rival captain, the person had clearly learned from their previous meeting.`,
        `Captain San and First Mate Joel helped the visiting party prepare to withdraw or defend itself according to what happened next. They did not assume that the earlier escape could simply be repeated.`,
        `Daybreak San asked the host crew to remain alert.`,
        `Zheng He confirmed the ship and its cargo were in order. The children of both families remained at their safe staging locations, far from the encounter.`,
        `The other vessel came near enough for the travellers to distinguish a figure on its deck.`,
        `It did not immediately attack.`,
        `The figure appeared to be watching the Daybreak ship, waiting to see how its crew would respond.`,
        `Sinbad was certain this encounter would be different from their earlier pursuit.`,
        `After a short time, the opposing captain signalled that she wished to speak.`
      ],
      objective: 'Recognise the returning hostile sail, secure the adult expedition and prepare for the requested parley without forcing a new attack.',
      result: 'The pursuit is recognised and a parley is prepared: the sail is the one seen in 256 and 257, and the ships stay apart. The Crimson Tide’s adults assist without commanding the Daybreak ship, and the children stay at their safe places.',
      chronicle: ['The sail from the relief voyage is back. The ships prepare for a parley, and the Crimson Tide’s adults help without taking command.', '⛵'] },
    { id: 285, title: 'Captain Marisol Kade', place: 'db_mirror_singapore', where: '🏴 The mirror sea · A parley with the Wraithtide',
      noChoices: true, noArt: true,
      focus: 'The captain gives her name.',
      scene: [
        `The captain introduced herself as Marisol Kade of the Wraithtide.`,
        `She spoke without the uncertainty the travellers had encountered in some of the mirror sea's inhabitants. To Sinbad, she had always seemed like someone whose life belonged to the current time rather than to a preserved reflection of another era.`,
        `Kade confirmed that she was not native to the reflected world.`,
        `She had reached these waters from elsewhere, and had not found a route back out.`,
        `Daybreak San listened.`,
        `Captain San had been displaced herself, and understood why the admission mattered. But recognising the other woman's circumstances did not make her treatment of the relief ship acceptable.`,
        `Both Joels were attentive to the possibility of an agreement that would avoid renewed conflict.`,
        `Daybreak Joel suggested that seeking help might ultimately serve Kade better than taking it from people who had not volunteered it.`,
        `Kade admitted that she had considered the idea. She remained reluctant to trust anyone else with the problem of her return.`,
        `Captain San did not offer to hand over the Lodestar or promise a route whose destination she could not verify.`,
        `Daybreak San told Kade that the option of discussing the matter peacefully remained open.`,
        `The rival captain made no commitment.`,
        `For now, each ship retained its own course and decision-making.`
      ],
      objective: 'Identify Marisol Kade and the Wraithtide, learn that she is a stranded outsider and offer dialogue without accepting piracy or promising a verified route home.',
      result: 'Captain Marisol Kade is identified and her account heard. She is a stranded outsider and not a resident echo, her original world and route out are unknown, and she is reluctant to trust anyone.',
      chronicle: ['At the parley the captain of the Wraithtide gives her name, Marisol Kade, and an account she does not expect to be believed.', '🏴'] },
    { id: 286, title: 'Neither Victory Nor Defeat', place: 'db_mirror_singapore', where: '⚓ The mirror sea · The end of the encounter',
      noChoices: true, noArt: true,
      focus: 'Neither victory nor defeat.',
      scene: [
        `Kade chose to withdraw after the parley.`,
        `The Daybreak leaders allowed the Wraithtide to depart.`,
        `Bapoleon had mixed feelings about leaving an opponent unresolved, although he agreed that a successful retreat by another crew did not make the guild's own safe passage a failure.`,
        `Zheng He confirmed that there was no need to pursue.`,
        `Captain San considered Kade's account of her displacement.`,
        `The DCT crew had been fortunate to discover people willing to help it establish a new life in Veyren. The sympathy those experiences inspired had limits, particularly when another captain had threatened a relief delivery.`,
        `Still, the meeting had given them information that could matter during a later encounter.`,
        `Daybreak San did not know whether Kade would eventually be willing to accept help or whether the next meeting would again be hostile.`,
        `There was no immediate reason to settle either possibility.`,
        `The ship proceeded towards its intended destination. The guild's report described the contact, its peaceful conclusion and the unresolved question of Kade's original world.`,
        `The Wraithtide had not been captured, sunk or recruited into the Daybreak group.`,
        `It remained somewhere on the mirror sea, under the command of its own captain.`
      ],
      objective: 'Resolve the encounter through mutual disengagement and preserve the Wraithtide as an independent unresolved faction.',
      result: 'Both ships disengage. Nobody wins or is beaten, there is no kill, cargo, gold or ship taken, and Kade stays independent and unresolved.',
      chronicle: ['Both ships draw off. Nobody wins, nobody sinks and nothing is taken. Marisol Kade remains her own captain.', '⚓'] },
    { id: 287, title: 'The Price of a Generous Offer', place: 'db_mirror_singapore', where: '🛍️ Mirror Singapore · The market',
      noChoices: true, noArt: true,
      focus: 'A very generous offer.',
      scene: [
        `The crew's next Singapore visit began with a series of surprisingly favourable offers.`,
        `A silk merchant accepted much less than the quoted price. A spice seller handed over an additional parcel, and a porcelain trader offered something which appeared to cost the crew nothing at all.`,
        `Daybreak San initially regarded the incidents as ordinary good fortune.`,
        `Zheng He was less convinced.`,
        `He had spent enough time managing cargo and trade to recognise when a pattern required another look.`,
        `Captain San and Aisyah helped compare the goods the visitors and the hosts had received with the consignments actually allocated for their own transactions.`,
        `The discrepancies were unusually small. A trivial item which had belonged to a member of the group appeared to be missing after each especially generous offer.`,
        `No one recalled agreeing to exchange those items.`,
        `Daybreak San realised that someone appeared to be carrying out trades without the crew's knowledge.`,
        `The apparent value of what they received was not the only point that mattered. The people whose belongings had been exchanged had not been asked to participate.`,
        `The two Mimis listened to the accounts of the merchants. Parco was interested in how the transactions could have passed so unnoticed.`,
        `They returned to the same row of stalls to find out who was responsible.`
      ],
      objective: 'Compare the suspicious Singapore trade records, identify the pattern of unapproved exchanges and investigate without modifying real player inventory.',
      result: 'Suspicious exchanges are reviewed: the market’s strangely generous offers are looked at before anyone accepts them.',
      chronicle: ['In the Singapore market a generous offer has a price nobody has named, and the crew look at the exchanges one by one.', '🛍️'] },
    { id: 288, title: 'A Fox With Her Own Rules', place: 'db_mirror_singapore', where: '🦊 Mirror Singapore · The silk stall',
      noChoices: true, noArt: true,
      focus: 'A fox with rules of her own.',
      scene: [
        `They found a fox spirit waiting at the stall connected with one of the earlier exchanges.`,
        `The Huli Jing made no particular effort to deny what she had done.`,
        `She believed she had offered the visitors better value than the items she had taken, and was rather pleased that they had caught on so quickly.`,
        `Daybreak San told her that the issue was not whether the exchange could be described as generous. The crew should have been allowed to decide whether they wished to trade at all.`,
        `Captain San agreed. The Crimson Tide's experience of dealing with merchants and unusual beings had not changed the value of an agreed bargain.`,
        `The fox found their objection interesting.`,
        `She offered to challenge the travellers to explain the exchanges. If they could identify what she had traded, she would agree to conduct future business openly.`,
        `Parco stepped forward with considerable enthusiasm.`,
        `He had a fondness for puzzles and had already been examining the unusual records.`,
        `The Huli Jing regarded his claim to have sailed through several different lives with amused curiosity.`,
        `Zheng He provided the relevant records, and Aisyah helped the families distinguish which belongings and offers were involved.`,
        `The participants agreed that the contest would concern the existing incidents only. There would be no wager of personal property, magical powers or people.`
      ],
      objective: 'Meet the Huli Jing and accept Parco\'s bounded, voluntary contest of wits regarding the unapproved exchanges.',
      result: 'Huli Jing is met and the contest agreed. It is a conversation and a review of evidence and not a wager, with nothing staked from anyone’s belongings.',
      chronicle: ['At the silk stall Huli Jing, a fox spirit with her own rules, proposes a contest of wits, and Parco agrees to it.', '🦊'] },
    { id: 289, title: 'A Fair Trade', place: 'db_mirror_singapore', where: '🧵 Mirror Singapore · A contest of wits',
      noChoices: true, noArt: true,
      focus: 'A fair trade.',
      scene: [
        `Parco enjoyed the investigation immensely.`,
        `With the records supplied by Zheng He and the two parties, he described each unusual transaction and identified the small item which had disappeared around the same time.`,
        `The fox countered with her account of what she had offered in return.`,
        `On the final exchange, Parco realised that a broken button from Eliz's coat had become part of the bargain without anyone noticing.`,
        `The Huli Jing acknowledged the answer.`,
        `She had expected him to overlook at least one of the smaller details.`,
        `Daybreak San watched the two of them exchange the pleased expressions of people who had encountered someone capable of appreciating their favourite kind of challenge.`,
        `Aisyah reminded them of the agreed outcome.`,
        `The fox spirit promised to make future offers openly and allow the parties to choose whether they wanted to accept.`,
        `The dispute over the earlier belongings was settled by agreement with their owners.`,
        `Captain San was satisfied that the visitors had been heard. First Mate Joel was more entertained by Parco's obvious pleasure at having completed the contest.`,
        `Sinbad observed that the mirror sea had once again offered a mystery different from what it first appeared to be.`,
        `The crew departed the market without an enemy to fight, and with a considerably better understanding of what the fox valued in a worthy trading partner.`
      ],
      objective: 'Resolve Parco\'s contest, secure the Huli Jing\'s agreement to open and consensual trade, and close the local Singapore mystery.',
      result: 'The contest is resolved and the trade agreed: from now on Huli Jing will deal openly with the merchants and crew who take part. It is not a general trust of fox spirits, a discount, a pet or a recruit, and earlier objects are settled by the agreement.',
      chronicle: ['Parco’s contest with Huli Jing ends in a fair trade: from now on she will deal openly with the merchants and crew who take part.', '🧵'],
      charts: 'Mirror Batavia is charted.' },
    { id: 290, title: 'At the Edge of Batavia', place: 'db_mirror_batavia', where: '🏚️ Mirror Batavia · The colonial waterfront',
      noChoices: true, noArt: true,
      focus: 'A figure in the warehouse district.',
      scene: [
        `The next port the crew reached appeared unusually quiet towards evening.`,
        `Many of Batavia's dockworkers finished their work well before sunset. Shopkeepers closed their shutters and watched the waterfront with the wary attention of people who knew something the visiting crews did not.`,
        `Daybreak San asked about the reason for the early departure.`,
        `The first few people she spoke with offered evasive answers. Eventually one mentioned the old warehouse row.`,
        `The adults investigated from a protected position after obtaining the relevant local information.`,
        `Something moved at the edge of the warehouses.`,
        `Its rigid posture and unnatural gait suggested that it was not an ordinary passer-by.`,
        `Zheng He recognised the kind of being they were witnessing.`,
        `“A jiangshi.”`,
        `He explained that such a presence might be associated with an interrupted burial or an obligation which had never been completed.`,
        `Captain San asked the visiting researchers to record the encounter without approaching the figure unnecessarily. Daybreak San was equally unwilling to provoke it before finding out what the port's inhabitants knew.`,
        `The two Mimis watched its repeated movements. It seemed bound to the same stretch of waterfront, returning to a familiar position again and again.`,
        `That did not establish whether it would be safe to approach.`,
        `The party withdrew to a secure place and arranged to continue the inquiry when they had more information.`,
        `Batavia had offered them the next mystery, but its explanation would have to wait.`
      ],
      objective: 'Open the Batavia waterfront investigation, identify the jiangshi sighting and withdraw safely pending the next inquiry.',
      result: 'A jiangshi is sighted in the warehouse district and the investigation of Batavia is opened. The crew observe from a distance and withdraw. Nothing is resolved, defeated or marked clear.',
      chronicle: ['At the Batavia waterfront a jiangshi is sighted in the warehouse district. The crew watch from a safe distance and withdraw. The investigation is open.', '🏚️'] },

    // ---- The second expedition, Part VIII: The Things That Answer (291 to 310). Text scenes, with one fight (303). ----
    { id: 291, title: 'A Passage That Never Finished', place: 'db_mirror_batavia', where: '🏚️ Mirror Batavia · The warehouse waterfront',
      noChoices: true, noArt: true,
      focus: 'The figure on the waterfront is asked what it is doing there.',
      scene: [
        `The next investigation began with an attempt to understand the jiangshi's repetitive movements.`,
        `Daybreak San and Zheng He approached only after the local dockworkers had explained the places where the figure was usually seen. The two parties maintained a safe position and a clear route away from the warehouse row.`,
        `The being stopped when San addressed it.`,
        `Its first intelligible word was home.`,
        `Through a slow exchange, the travellers learned that it had been awaiting a passage intended to take it back for burial. The vessel had departed without fulfilling the arrangement.`,
        `The spirit had remained at the waterfront, expecting another ship to complete the journey.`,
        `Captain San found the account particularly saddening. For someone who lived by the sea, the promise to carry another person safely to their intended destination was not a small obligation.`,
        `DCT Renn noted the repeated movements and the way the presence returned to its starting point.`,
        `Daybreak San wondered whether the spirit's unfinished passage was related to the peculiar stillness which appeared to linger over this reflected version of Batavia.`,
        `The researchers could not establish that it accounted for the whole city's condition.`,
        `But the jiangshi had told them something definite about its own circumstances.`,
        `It was waiting for a promise to be fulfilled.`,
        `They returned to their quarters to consider how that might still be possible.`
      ],
      objective: 'Learn the jiangshi\'s interrupted burial passage, document its connection to the waterfront and seek a respectful way to fulfil the obligation.',
      result: 'The jiangshi’s interrupted burial passage is learned and documented, and a respectful way to fulfil it is sought. The crew keep a safe distance and a clear way out, and nothing is fought.',
      chronicle: ['The figure at the Batavia waterfront is spoken to. It turns out to be a passage that never finished, and the crew look for a respectful way to complete it.', '🏚️'] },
    { id: 292, title: 'The Promise Was What Mattered', place: 'db_mirror_batavia', where: '🕯️ Mirror Batavia · Completing the passage',
      noChoices: true, noArt: true,
      focus: 'What the promise asked for.',
      scene: [
        `Evergreen considered the account the expedition brought back from Batavia.`,
        `He explained that the original vessel need not be restored for the promise to have meaning. If the people concerned could complete the passage with the intention and respect it had originally been owed, the interrupted obligation might finally settle.`,
        `The two crews consulted the port's records and the people who understood the intended observance.`,
        `Zheng He made the necessary arrangements for a respectful journey. Daybreak San led the participants, with Captain San and the visiting adults assisting where appropriate.`,
        `They followed the documented passage as far as it was possible to establish, carried what the observance required and acknowledged the person who had been left waiting.`,
        `The jiangshi spoke the word home once more.`,
        `This time, its rigid stance eased. It no longer seemed compelled to retrace the same stretch of waterfront.`,
        `The travellers did not treat the change as the defeat of an enemy.`,
        `In the days that followed, the people who worked along the old warehouse row gradually became more comfortable remaining there after sunset.`,
        `Daybreak San remembered Wen in Palembang and the difference it had made simply to acknowledge the promise which had been forgotten.`,
        `Batavia still resembled an earlier era. Its entire nature had not been rewritten.`,
        `But one long-delayed journey had reached its conclusion.`
      ],
      objective: 'Complete the jiangshi\'s promised passage with the local community and record the peaceful resolution of the Batavia waterfront disturbance.',
      result: 'The jiangshi’s promised passage is completed with the local community and the disturbance on the Batavia waterfront is settled. It is not a kill, it names no destination and it opens no route to Earth.',
      chronicle: ['The promised passage is completed with the people of the waterfront. The disturbance is settled quietly, and nothing is fought or taken.', '🕯️'] },
    { id: 293, title: 'Something in the Hanoi Hills', place: 'db_mirror_hanoi', where: '⛰️ Mirror Hanoi · The outer trading paths',
      noChoices: true, noArt: true,
      focus: 'Something in the hills above the trade road.',
      scene: [
        `The guild ship later returned to Hanoi.`,
        `The traders spoke of a presence in the hills beyond the port. It was occasionally seen watching the people who passed through the area, although no one had reported being harmed.`,
        `Daybreak San considered the account in light of their previous visits.`,
        `Perhaps another promise had remained unfulfilled or another spirit had been waiting for someone to notice it.`,
        `Captain San acknowledged how frequently that had been true of their investigations.`,
        `Parco, however, wondered whether they were beginning to expect a particular answer before they had asked the question.`,
        `The adults arranged a visit to an accessible clearing, rather than bringing the children along an unverified hill path.`,
        `They found an immense, ancient figure which appeared almost to be part of the surrounding landscape.`,
        `Zheng He identified it as a Wangliang.`,
        `Neither the presence nor the land around it showed any obvious distress. The figure regarded the visitors with patient curiosity.`,
        `Daybreak San introduced herself and offered to help.`,
        `The Wangliang considered the suggestion.`,
        `“With what?”`,
        `Her carefully prepared account of the previous port investigations suddenly seemed less useful than it had on the journey up the hill.`,
        `She realised she did not know what this particular spirit needed.`,
        `Perhaps it was time to ask a different question.`
      ],
      objective: 'Reach the Wangliang\'s clearing by a verified adult-led route and establish a peaceful first meeting without assuming that it needs to be rescued.',
      result: 'The Wangliang’s clearing is reached by a verified, adult-led route, and a peaceful first meeting is made without assuming it needs rescuing.',
      chronicle: ['The crew follow the outer trading paths into the hills above Hanoi and meet something old and entirely at ease.', '⛰️'] },
    { id: 294, title: 'A Spirit With No Complaint', place: 'db_mirror_hanoi', where: '🌿 Mirror Hanoi · The Wangliang’s clearing',
      noChoices: true, noArt: true,
      focus: 'It has no complaint to make.',
      scene: [
        `Daybreak San asked the Wangliang whether something had happened to it.`,
        `It told her that it had existed in these hills since long before the travellers' ideas about spiritual cultivation.`,
        `It did not have a lost possession, an interrupted passage or an old obligation requiring their assistance.`,
        `Captain San was interested to hear such a straightforward account of an ancient presence. Not everything in the worlds they had visited had originated in a calamity.`,
        `Daybreak San wondered why the spirit had been watching the people who passed through the hills.`,
        `The Wangliang liked their company, it explained. Few travellers stopped to speak to the mountain without expecting something from it.`,
        `Parco smiled.`,
        `DCT Erynn, who had spent considerable time trying to understand extraordinary lifespans, recognised the danger of interpreting every long-lived being through a familiar theory.`,
        `He made no attempt to determine whether this spirit's antiquity resembled his own relationship with age.`,
        `Daybreak San admitted that she was accustomed to arriving somewhere and finding a matter that needed her attention.`,
        `The Wangliang invited her to sit.`,
        `There would be no test, payment or revelation required to justify the invitation.`,
        `The travellers could enjoy the clearing because it was there, and because the presence occupying it was pleased to have visitors.`
      ],
      objective: 'Learn that the Wangliang does not need intervention and decline to manufacture a quest, conflict or spiritual obligation for it.',
      result: 'The Wangliang is learned to need no intervention. No quest, conflict or obligation is made up for it.',
      chronicle: ['The Wangliang asks for nothing. The crew choose not to make a task out of it.', '🌿'] },
    { id: 295, title: 'An Afternoon Without a Task', place: 'db_mirror_hanoi', where: '🍵 Mirror Hanoi · A rest in the hills',
      noChoices: true, noArt: true,
      focus: 'Nothing to do, and a long afternoon to do it in.',
      scene: [
        `The party stayed in the clearing for much of the afternoon.`,
        `Sinbad had stories for nearly every location he visited, but he found himself listening more than speaking this time.`,
        `The Wangliang described the kinds of travellers who had once passed through the hills. It remembered bustling periods and quieter ones, without asking the new arrivals to recover any particular past.`,
        `The two Sans watched the changing light over the landscape.`,
        `They had spent much of their respective journeys taking responsibility for the needs of other people. Sometimes that responsibility had been welcome; at other times it had left them with little opportunity to stop.`,
        `First Mate Joel eventually asked whether anyone intended to make another plan that afternoon.`,
        `“No,” Captain San replied.`,
        `Daybreak Joel was entirely in favour of the decision.`,
        `The researchers left their instruments packed. The spirit was not required to provide evidence for the Library merely because it was old enough to possess memories the scholars did not.`,
        `When the visitors prepared to return, the Wangliang told them they would be welcome to come again.`,
        `There was no reward placed in their hands.`,
        `They walked back towards the trading post with the unusual satisfaction of having made a pleasant visit rather than completed a difficult assignment.`
      ],
      objective: 'Enjoy and close the peaceful Wangliang visit; preserve the clearing as a friendly resting location where existing route rules permit.',
      result: 'The peaceful visit is enjoyed and closed. Nothing is collected, defeated, tamed or gained, and the clearing is a friendly place to rest where the existing route rules allow.',
      chronicle: ['An afternoon in the hills with nothing to be done. The clearing stays a friendly place to rest.', '🍵'] },
    { id: 296, title: 'A Different Hunger in Manila', place: 'db_mirror_manila', where: '🛒 Mirror Manila · The market',
      noChoices: true, noArt: true,
      focus: 'Provisions that keep going missing.',
      scene: [
        `The port in Manila greeted the travellers with a more immediate concern.`,
        `Several market vendors had discovered that their stores were empty. Grain and baskets of fruit disappeared even when no trader had arranged to sell or move them.`,
        `Those reporting the incidents could not identify an ordinary buyer or thief.`,
        `Daybreak San listened to the accounts with Zheng He and Sinbad.`,
        `Sinbad had heard stories about spirits whose appetite had grown beyond the things that might once have satisfied them.`,
        `Zheng He wondered whether an Egui was involved.`,
        `The two Joels reviewed the effect on the vendors, while Captain San and Aisyah discussed what help the visiting expedition could offer without exhausting the guild's own supplies.`,
        `The market needed its everyday provisions protected, whatever the cause of the disturbances.`,
        `Daybreak San remembered Kai's words about the drowned world's hunger. She did not assume that the presence in Manila was the same being or part of the same condition.`,
        `DCT Mimi agreed that their next step should be to understand the particular incident, rather than identify every hungry spirit as an example of one explanation.`,
        `The guild collected the relevant local reports and offered limited practical assistance to the affected vendors.`,
        `An investigation would follow.`
      ],
      objective: 'Investigate the vanished provisions in Manila, support the affected market and identify the possible Egui without treating it as the Taotie or Kai\'s earlier presence.',
      result: 'The vanished provisions in Manila are investigated and the affected market is supported. The Egui is suspected, and it is not the Taotie, the drowned world’s presence or Kai’s creek.',
      chronicle: ['Stalls in the Manila market keep losing their provisions. The crew look into it, and into what might be taking them.', '🛒'] },
    { id: 297, title: 'What It Had Actually Wanted', place: 'db_mirror_manila', where: '🍚 Mirror Manila · The Egui',
      noChoices: true, noArt: true,
      focus: 'Not just any hunger.',
      scene: [
        `The presence they encountered was enormous, yet it could not satisfy its appetite.`,
        `Its attempts to consume what it found brought no relief. The magic sustaining its condition seemed to have altered the relationship between its hunger and the food it sought.`,
        `Daybreak San addressed the spirit from a protected position.`,
        `The Egui repeated that it was hungry.`,
        `It struggled to describe anything more specific. For a very long time, wanting everything had apparently been easier than remembering exactly what it had lost.`,
        `The two parties gave it time to answer.`,
        `Eventually a particular memory returned.`,
        `It had once eaten a simple meal prepared by its mother. The memory of her rice, and of being cared for in that familiar way, had remained after she was gone.`,
        `The longing had grown until the spirit could no longer recognise its original shape.`,
        `Captain San thought of the many ordinary things a traveller could miss when far from home.`,
        `She resisted the temptation to offer an answer on behalf of the spirit.`,
        `Daybreak San asked it about the meal it remembered.`,
        `It could describe only a few details, but those were enough to give Zheng He an idea.`,
        `Rather than supplying an endless quantity of food, perhaps they could honour the specific memory the Egui had finally been able to describe.`
      ],
      objective: 'Discover the Egui\'s remembered meal and distinguish its fictional spiritual longing from ordinary hunger, without attempting to satisfy it through unlimited provisions.',
      result: 'The Egui’s remembered meal is found. Its longing is fictional and spiritual, and it is not ordinary hunger that more food could satisfy.',
      chronicle: ['The Egui does not want food. It wants one particular meal, and the crew find out which.', '🍚'] },
    { id: 298, title: 'A Bowl of Rice', place: 'db_mirror_manila', where: '🍚 Mirror Manila · The remembered meal',
      noChoices: true, noArt: true,
      focus: 'A bowl of rice.',
      scene: [
        `Zheng He volunteered to prepare the plain meal described by the Egui.`,
        `The guild arranged the offering with the local people and used only the agreed provisions. There was no elaborate display required.`,
        `Daybreak San presented it respectfully.`,
        `The spirit's reaction was very different from the earlier attempts to consume the market's stores.`,
        `It recognised something of the meal it had remembered. The magical appearance of its hunger began to settle, and the great figure gradually became quieter.`,
        `The travellers waited while the Egui absorbed what the modest offering meant to it.`,
        `Then its presence faded peacefully.`,
        `Sinbad regarded the quiet market with satisfaction.`,
        `The spirit had not needed the entire port's provisions. It had been trying, in its own extraordinary way, to recover one small piece of a lost life.`,
        `The guild recorded the local disturbance as resolved, and the arrangements for helping vendors recover their ordinary supplies were completed.`,
        `Captain San and the DCT companions knew that the account belonged to this particular fictional spirit and should not be applied indiscriminately to other creatures or people.`,
        `Daybreak San remembered the way the Wangliang had corrected her expectations in Hanoi.`,
        `There was no single answer they could carry to every port.`,
        `Listening would continue to matter more than arriving with an answer already selected.`
      ],
      objective: 'Complete the Egui\'s specific remembrance offering, confirm the local market resolution and do not convert it into a reusable food, hunger or spirit-control mechanic.',
      result: 'The Egui’s remembrance offering is completed and the market’s trouble ends. It is a story offering only: nothing is taken from your provisions, and it is not a recipe, a consumable or a way to control spirits.',
      chronicle: ['The Egui is given the meal it remembered. The market’s trouble ends, and nothing is used up or kept.', '🍚'] },
    { id: 299, title: 'The Strait Bapoleon Remembered', place: 'db_mirror_malacca', where: '⚓ Mirror Malacca · Return voyage',
      noChoices: true, noArt: true,
      focus: 'The strait he remembered.',
      scene: [
        `The crew next returned to Malacca, where Bapoleon had originally joined the Daybreak guild.`,
        `As the strait came into view, Daybreak San noticed something unusual.`,
        `The strategist had not placed a chart on the table, proposed an impressive correction or found a reason to describe their approach as the opening stage of a campaign.`,
        `He stood at the rail in silence.`,
        `First Mate Joel recognised the location from the host party's account of the introductory voyages. He knew that the DCT expedition's own early Malacca history belonged to a different place.`,
        `Daybreak San joined Bapoleon.`,
        `He remarked that this was where the guild had first found him.`,
        `Then he reminded her that he did not discuss the winter crossing he occasionally mentioned in his stories.`,
        `She told him she was not asking for an explanation.`,
        `The captain and her friends had noticed his discomfort, but he did not owe them an account merely because they had returned to a particular port.`,
        `Bapoleon seemed relieved by the distinction.`,
        `After a time, he told San that there was something he might be ready to explain.`,
        `He had spent so long presenting it as an entertaining story that he was not entirely certain how to begin.`,
        `Daybreak San waited.`
      ],
      objective: 'Revisit Malacca and give Bapoleon space to decide whether he wishes to share his private history.',
      result: 'The Daybreak ship returns to Malacca and gives Bapoleon room to decide whether he wants to share his private history.',
      chronicle: ['The ship puts in at Malacca again, and Bapoleon is given room to decide whether to speak.', '⚓'] },
    { id: 300, title: 'The Winter Crossing', place: 'db_mirror_malacca', where: '❄️ Mirror Malacca · A private conversation',
      noChoices: true, noArt: true,
      focus: 'A winter crossing, told once.',
      scene: [
        `Bapoleon told Daybreak San about a crossing he had once led.`,
        `In those days he had been extremely confident in his judgement. He had believed speed mattered more than preparation, and had not taken sufficient account of the possibility that conditions would change.`,
        `The weather became dangerous.`,
        `People who had placed their trust in him did not return from that journey.`,
        `He spoke about it without the exaggerated manner he normally used to entertain the crew.`,
        `His regret was not theatrical. He had lived with the responsibility for a long time.`,
        `Daybreak San understood why the guild's strategist could be so persistent about checking a plan from more than one direction.`,
        `The familiar jokes had disguised a determination not to repeat the mistake.`,
        `She did not try to make the loss sound smaller or tell him that nothing about the earlier decision had mattered.`,
        `He was grateful to be able to speak without being expected to immediately put a better interpretation on what had happened.`,
        `When Bapoleon finished his account, he looked out over the water.`,
        `For once, he did not offer a clever conclusion to the conversation.`,
        `The facts of that journey were enough.`,
        `This was a private memory of the fictional Daybreak navigator's life at another time, and he had shared it because he trusted San to hear it.`
      ],
      objective: 'Hear Bapoleon\'s account of the winter crossing and recognise the reason for his caution without recreating the event or exposing private history without permission.',
      result: 'Bapoleon’s private account of the winter crossing is heard, and the reason for his caution is understood. Nothing is recreated, and nothing is repeated without his leave.',
      chronicle: ['Bapoleon tells the crew about a winter crossing. It is a private account, and it explains his caution.', '❄️'] },
    { id: 301, title: 'A Plan That Brought People Home', place: 'db_mirror_malacca', where: '🧭 Mirror Malacca · The crew reflect',
      noChoices: true, noArt: true,
      focus: 'A plan that brought people home.',
      scene: [
        `Daybreak San later reminded Bapoleon of the guild's first relief voyage.`,
        `He had helped Parco identify a way to escape the pursuing vessel without sacrificing the cargo or turning a delivery into an unnecessary confrontation.`,
        `She understood that his earlier loss still mattered.`,
        `The care he had developed since then mattered too.`,
        `Bapoleon considered the thought.`,
        `For years he had regarded his meticulous preparations primarily as a reminder of an occasion when he had failed people.`,
        `Now San was pointing out an occasion when that same habit had helped a different crew return safely.`,
        `With his agreement, the relevant lessons from the conversation were shared with the ship's officers. His private account did not need to be written in the public ledger.`,
        `Captain San and First Mate Joel appreciated the value of careful plans and crews being able to raise concerns. Zheng He agreed that preparedness was not incompatible with the strategist's more entertaining qualities.`,
        `Before they left Malacca, Bapoleon produced another set of notes.`,
        `Parco asked whether he intended to check the chart for a fourth time.`,
        `“Only if you consider the third inspection satisfactory.”`,
        `Their usual exchange had returned.`,
        `Daybreak San was pleased to see him finding a way to live with both the memory and the person he had become after it.`
      ],
      objective: 'Acknowledge the value of Bapoleon\'s learned caution and preserve his role and private history without assigning a new stat or skill.',
      result: 'The value of Bapoleon’s learned caution is acknowledged and his role is kept as it was. It gives him no new stat or skill.',
      chronicle: ['The crew talk about caution that was learned the hard way. Bapoleon’s role stays exactly as it was.', '🧭'],
      charts: 'A stretch of open water is charted.' },
    { id: 302, title: 'The Wraithtide in Distress', place: 'db_the_open_water', where: '🆘 The mirror sea · Open water',
      noChoices: true, noArt: true,
      focus: 'A ship in trouble.',
      scene: [
        `A familiar sail appeared on the horizon during a later voyage.`,
        `This time the Wraithtide was not approaching them in pursuit.`,
        `Its sails were damaged, and the vessel listed in the water. An enormous creature was moving around it, repeatedly threatening the ship and the crew aboard.`,
        `Parco recognised the danger immediately.`,
        `Sinbad could not identify the creature with certainty, and neither of the researchers proposed giving it the name of a previously encountered monster without evidence.`,
        `Daybreak San remembered the relief cargo threatened by Kade's ship and the conversation they had held during their last meeting.`,
        `She had no reason to believe that helping Kade would bring an immediate alliance.`,
        `Captain San looked at the damaged vessel. The people on it needed assistance, regardless of their captain's earlier decisions.`,
        `First Mate Joel agreed that a rescue was worth attempting if the host ship and its allies could do so without placing their own crew in needless danger.`,
        `The Daybreak leaders authorised an adult-only response with the visiting Crimson Tide party in support. The children had remained at their safe staging locations for the crossing.`,
        `Zheng He coordinated the host crew's readiness while Bapoleon and Parco considered a safe means of approaching.`,
        `Signals of assistance were sent to the Wraithtide.`,
        `Kade's crew recognised the opportunity.`,
        `The two ships were facing the same threat.`
      ],
      objective: 'Assess the damaged Wraithtide and begin the allied adult rescue encounter, protecting both ships and their crews.',
      result: 'The damaged Wraithtide is assessed and the shared threat is understood. The rescue is decided on, with both ships and both crews to be protected.',
      chronicle: ['A damaged ship is sighted, and it is the Wraithtide. The crew decide to go to her aid.', '🆘'] },
    { id: 303, title: 'Fighting the Same Threat', place: 'db_the_open_water', where: '🌊 The mirror sea · The rescue',
      noChoices: true, noArt: true,
      focus: 'Fighting the same threat.',
      scene: [
        `The creature rose beside the Wraithtide, sending water across its damaged deck.`,
        `For a moment the rival crew had to divide its attention between keeping the ship afloat and defending itself.`,
        `Then the Daybreak vessel arrived within supporting distance.`,
        `Daybreak San directed her companions against the common threat. Daybreak Joel took his place beside them, ready to defend the crew.`,
        `Captain San and First Mate Joel brought the Crimson Tide adults into the engagement. The DCT expedition's support was directed towards the hostile creature and the rescue, not towards Kade's ship.`,
        `Zheng He called out the necessary coordination to the host crew. Kade relayed her own orders to the people aboard the Wraithtide.`,
        `Their two crews had never practised fighting together. Despite that, their shared purpose was clear.`,
        `When the creature returned, it met a sustained defence from the allied effort instead of the isolated resistance it had encountered before.`,
        `It eventually broke away and disappeared beneath the water.`,
        `Neither crew pursued it.`,
        `The Wraithtide was still damaged, but it remained afloat. Both parties checked that people were accounted for and that the immediate danger had passed.`,
        `Kade looked across the space between the ships.`,
        `“You didn't have to come.”`,
        `Daybreak San answered that she knew.`,
        `They had come nonetheless.`,
        `The captain of the Wraithtide struggled to express her gratitude, but no one asked her to prove it by making an immediate commitment to the guild.`
      ],
      objective: 'Repel the unidentified sea creature through the allied naval rescue, keep both vessels afloat and end the engagement when the threat withdraws.',
      fight: { raid: 'db_boss_the_open_water', label: '⚔️ Repel the thing in the water', text: 'A large creature of the deep has the damaged Wraithtide in its reach. Daybreak San, Joel and Aisyah fight beside your party for this fight only: they do not join your crew or your roster, and they cannot be called on again. The Wraithtide’s crew help from their own deck, and the aim is to drive it off. The children are not aboard.' },
      result: 'The creature is repelled and the Wraithtide is rescued. Both ships stay afloat and nothing is sunk or captured. No ship, crew or recruit comes of it, and the creature’s nature is left unknown.',
      chronicle: ['The crew and the Wraithtide’s sailors hold off a creature of the deep until it withdraws. Both ships stay afloat.', '🌊'] },
    { id: 304, title: 'One Thing She Chose to Tell Them', place: 'db_the_open_water', where: '⚓ The mirror sea · After the rescue',
      noChoices: true, noArt: true,
      focus: 'What she chose to tell them.',
      scene: [
        `The Wraithtide remained alongside for a while after the rescue.`,
        `Its captain did not invite the visitors aboard or offer the Daybreak guild command of her ship.`,
        `Instead, she chose to tell them something about her arrival.`,
        `She had sailed into a storm. When it ended, her ship had reached a sea she did not recognise, and the way through which she had arrived was no longer apparent.`,
        `Captain San and First Mate Joel listened with particular interest.`,
        `Their own journey to Veyren had also begun with a storm. The resemblance was meaningful to them, but it was not enough to conclude that Kade had travelled along the same route or come from the same world.`,
        `Daybreak San appreciated that Kade had shared the account without being questioned.`,
        `The host guild could offer to listen if she later wanted to explore the possibility of a return route. But neither group had verified such a route for her.`,
        `Kade admitted that the rescue had changed her assessment of the people she had previously regarded as potential adversaries.`,
        `She still wanted time to decide how much she was willing to trust them.`,
        `Parco understood the value of offering a single honest detail after years of keeping an uncertainty to oneself.`,
        `When the Wraithtide was ready to depart towards safety, the two vessels separated.`,
        `The relationship between the crews had changed, although its future remained open.`
      ],
      objective: 'Hear Kade\'s voluntary storm-displacement account, acknowledge the developing trust and preserve the Wraithtide\'s independent status.',
      result: 'Kade’s account of how she came into the mirror sea is heard, by her own choice, and her independence is kept. It is a thought and not an alliance, a recruitment or a promise of return.',
      chronicle: ['After the rescue Marisol Kade tells the crew how she reached the mirror sea. She does not join them, and the Wraithtide stays her own.', '⚓'] },
    { id: 305, title: 'A Shape Only San Could See', place: 'db_the_unbroken_vale', where: '🏛️ The Guild Hall · A later visit',
      noChoices: true, noArt: true,
      focus: 'A shape only San could see.',
      scene: [
        `After the voyage, Daybreak San began to notice a strange presence at the edge of rooms.`,
        `Whenever she attempted to look directly at it, the shape seemed to recede.`,
        `The experience continued for several days before she mentioned it to Joel.`,
        `He looked where she indicated, but could not see what she was describing.`,
        `Daybreak Eliz examined the relevant wards. DCT Mimi, present with the visiting research group, listened to San's account without asserting that she could perceive the same thing.`,
        `None of the observers could establish a danger to the Hall or identify the presence as one of the spirits they had encountered at the mirror ports.`,
        `Captain San understood that a familiar face did not mean an identical emotional or magical history. She did not begin looking for her own counterpart of the disturbance.`,
        `The two parties agreed that San could approach the matter at a pace she found comfortable. Joel remained available, and the researchers could continue to check the surrounding space.`,
        `Daybreak San increasingly suspected that whatever had appeared was connected to a part of her own history.`,
        `She did not yet know what it wanted or whether it could be understood.`,
        `For the present, the experience was hers.`
      ],
      objective: 'Record Daybreak San\'s fictional private wraith sighting, check the Hall\'s protections and preserve voluntary support without treating the DCT counterpart as affected.',
      result: 'Daybreak San’s private sighting is recorded, the Hall’s protections are checked and voluntary support is offered. The DCT counterpart is not affected.',
      chronicle: ['A shape appears in the Guild Hall that only Daybreak San can see. The Hall is checked and she is offered support.', '🏛️'] },
    { id: 306, title: 'A Fear She Recognised', place: 'db_the_unbroken_vale', where: '🚪 The Guild Hall · A secure corridor',
      noChoices: true, noArt: true,
      focus: 'The fear she recognised.',
      scene: [
        `Daybreak San chose to stop avoiding the shape during a quiet interval in the Hall.`,
        `She had arranged for Joel and the others to be available nearby. She did not want a crowd watching something she believed to be personal.`,
        `When the presence approached, it did not resemble the creatures the guild normally faced.`,
        `Its silence reminded her of a difficult period in her former life, when expressing disagreement had sometimes seemed to have consequences she could not easily bear.`,
        `The wraith spoke as though the expectation of those consequences still governed her current life.`,
        `It reminded her of what she had once been afraid to say.`,
        `San recognised the fear.`,
        `She did not pretend that the recollection was easy to confront. She also did not accept that it accurately described the life she was now living.`,
        `“I remember,” she told it. “But I can answer for myself now.”`,
        `The shape remained.`,
        `For a moment she was uncertain whether her words would change anything.`,
        `Then she decided that uncertainty did not require her to fall silent again.`,
        `This was not a vision of a specific real person, nor did the wraith provide new facts about anybody from her previous world.`,
        `It was a presence shaped by an old fear in the fictional Daybreak account.`,
        `She chose to continue speaking.`
      ],
      objective: 'Allow Daybreak San to recognise the personal fear represented by the wraith and confront it through her own words in the safe story scene.',
      result: 'Daybreak San meets the wraith alone and in safety, and answers it in her own words. The scene is hers alone.',
      chronicle: ['In a quiet corridor Daybreak San faces what the wraith stands for, in her own words.', '🚪'] },
    { id: 307, title: 'The Right to Answer', place: 'db_the_unbroken_vale', where: '🏛️ The Guild Hall · Resolution',
      noChoices: true, noArt: true,
      focus: 'The answer was hers to give.',
      scene: [
        `Daybreak San told the wraith that the circumstances of her life were different now.`,
        `She could disagree with the people around her. She could explain what she needed, object to a decision and choose how she wished to respond.`,
        `The fear of an earlier consequence did not have to determine every conversation in the present.`,
        `The wraith remained quiet as she spoke.`,
        `Eventually the particular tension surrounding it began to ease. The corridor no longer appeared to hold the same threatening stillness.`,
        `There was no battle to win and no creature to imprison.`,
        `San allowed the presence to fade without trying to remove every memory to which it had been connected.`,
        `When she returned to the others, Daybreak Joel noticed that she appeared more at ease.`,
        `He did not ask for details she had chosen not to share.`,
        `Captain San and First Mate Joel continued with their own duties, giving their friends room to decide whether they wished to speak about the event.`,
        `Daybreak San later described it simply as an old fear she had finally been able to answer in a different way.`,
        `Her experience remained her own.`,
        `The Hall's ordinary conversations, including the disagreements and affectionate exchanges which filled its days, continued around her.`
      ],
      objective: 'Resolve the Daybreak-only wraith scene through San\'s voluntary response; restore the ordinary Hall scene without combat, memory loss or changes to DCT San.',
      result: 'The Daybreak-only scene is resolved by Daybreak San’s own voluntary reply. There is no combat and no loss of memory, the Hall is as it was, and nothing about DCT San changes. What she shares, and with whom, is her decision.',
      chronicle: ['Daybreak San answers, and the wraith eases. The Hall goes back to the way it was, and she decides what to share.', '🏛️'] },
    { id: 308, title: 'A Reference Older Than the Library\'s Index', place: 'db_the_library', where: '📚 The Library · The ancient margins',
      noChoices: true, noArt: true,
      focus: 'A reference older than the index.',
      scene: [
        `Evergreen had been reviewing some rarely consulted documents when a particular reference caught his attention.`,
        `It described a device intended to address a problem which had occupied the researchers since the beginning of the expedition: the gap separating one world from another.`,
        `The Vision Machine could show a view of a distant place or a surviving image of an earlier event. This device had been designed with a different purpose.`,
        `To speak across the separation.`,
        `Evergreen called it a Farspeaker.`,
        `Daybreak San remembered the occasions on which she had been able to see something familiar through a window, but had been unable to establish meaningful contact with the people she might recognise.`,
        `Captain San felt a similar interest. The Crimson Tide's earlier vision through the machine had left the DCT couple with questions about what, and where, they had actually seen.`,
        `DCT Renn examined the document's origin and Erynn helped compare the terminology with the records preserved in the Library and Roadwarden investigations.`,
        `They found a location associated with the reference.`,
        `Nothing in the document guaranteed that the original structure still existed, or that the device could establish a connection to any particular version of home.`,
        `Nevertheless, Evergreen thought that a carefully planned inspection was warranted.`,
        `The researchers prepared to find the place described in the archive.`
      ],
      objective: 'Discover the ancient Farspeaker reference and distinguish its proposed communication function from the Vision Machine, phone and physical travel routes.',
      result: 'An ancient reference to a device called the Farspeaker is found. It is meant to carry signals across a gap, and it is not the Vision Machine, the phone, or a way to travel.',
      chronicle: ['Daybreak San and Renn Evergreen find a reference in the oldest margins to a device meant to carry a signal across a gap.', '📚'] },
    { id: 309, title: 'What the Chamber Had Preserved', place: 'db_the_library', where: '🗝️ The Library · The sealed chamber',
      noChoices: true, noArt: true,
      focus: 'What the chamber had kept.',
      scene: [
        `Reaching the structure required several days of careful work.`,
        `Evergreen led the examination once the chamber was accessible. DCT Renn and Erynn helped record the condition of the surviving components, while the other adults maintained the agreed safety boundaries.`,
        `The Farspeaker was still there.`,
        `Much of its construction appeared remarkably intact, but the researchers soon identified damaged portions of the old magical working.`,
        `Jorvin was interested in how its components had been arranged, although he did not assume his experience restoring a modern phone would make this device straightforward to repair.`,
        `Daybreak Mez examined an unusual resonance in the surviving structure. Daybreak Eliz reviewed the researchers' precautions.`,
        `Varel was consulted about the differences between the Farspeaker and the existing Vision Machine.`,
        `The groups took care not to connect the device to either ship, the Horizon Engine or the original phone simply to see whether something would happen.`,
        `Evergreen believed that some of the damaged elements could be recovered.`,
        `He did not yet know whether correcting them would make it possible to send a signal to another world.`,
        `The researchers agreed to preserve the device and proceed gradually, using the existing Library arrangements.`,
        `The discovery was important in itself. They had found a real object corresponding to a reference they had previously thought might be purely theoretical.`
      ],
      objective: 'Recover and document the damaged Farspeaker in its protected chamber; prepare a bounded restoration programme without activating an unrestricted channel.',
      result: 'The damaged Farspeaker is recovered in its protected chamber and documented, and a bounded restoration programme is prepared. Nothing is switched on without limits.',
      chronicle: ['In an old sealed chamber the damaged Farspeaker is found, recovered and documented. A careful restoration is planned.', '🗝️'] },
    { id: 310, title: 'One Word, Barely Held', place: 'db_the_library', where: '📡 The Library · The Farspeaker chamber',
      noChoices: true, noArt: true,
      focus: 'One word, barely held.',
      scene: [
        `Weeks of careful work followed.`,
        `The early attempts produced mostly indistinct noise. The researchers closed each session when the readings exceeded the limits they had agreed on, then considered what the results actually showed.`,
        `After further adjustments, Evergreen authorised another short test.`,
        `Daybreak San listened beside him.`,
        `For an instant, the noise changed.`,
        `Something resembling a human word became audible.`,
        `It was too distorted and brief for anyone to establish what had been said, let alone who had spoken. Then the signal disappeared.`,
        `Evergreen stopped the test rather than risk losing the progress by insisting on a second response immediately.`,
        `Captain San looked towards Daybreak San. Both had known the unsettling experience of seeing or hearing something that seemed familiar without establishing its origin.`,
        `The DCT researchers compared their observations with Evergreen's record. The two Mimis could not identify a speaker or confirm a specific world from the fragment.`,
        `Yet the change had contained a structure that the previous noise had lacked.`,
        `Evergreen believed the device had received a response of some kind.`,
        `Whether that response could be repeated, sustained or verified remained to be discovered.`,
        `Daybreak San considered what it might one day mean to hear someone from the world she had left behind.`,
        `The possibility was enough for now.`,
        `They secured the chamber and recorded the result, leaving the next attempt to a later session.`
      ],
      objective: 'Complete the first bounded Farspeaker signal test, record the unidentified fragment and safely close the chamber; no conversation or homeworld connection is confirmed yet.',
      result: 'A first bounded signal test is carried out. One fragment is recorded and nobody can tell its speaker or word. No conversation, home world or route is confirmed.',
      chronicle: ['The first signal test catches a single fragment, too brief and distorted to identify. It is recorded as promising, and nothing more.', '📡'] },

    // ---- The second expedition, Part IX: Across the Distance (311 to 330). Chapters 311 to 316 follow the original journal; 317 to 330 are a proposed continuation awaiting approval. One fight (328). ----
    { id: 311, title: 'The Wraithtide, Waiting', place: 'db_the_open_water', where: '⛵ The mirror sea · Open water',
      noChoices: true, noArt: true,
      focus: 'A ship that has chosen to wait.',
      scene: [
        `The Wraithtide was visible before the guild vessel rounded the headland.`,
        `This time her sails were intact. Marisol Kade stood on the deck without giving an order to pursue or withdraw. Her ship held a waiting position.`,
        `Daybreak Joel checked the familiar colours. Captain San recognised the difference between a captain who had been forced to stop and one who had decided to remain.`,
        `Kade raised a hand.`,
        `“I haven't come to be rescued.”`,
        `Daybreak San smiled. “Then what brings you here?”`,
        `Kade looked at the other vessel, and for a moment appeared to weigh the merits of turning away again. She did neither that nor offer the usual dry deflection.`,
        `“I came to ask for help.”`,
        `The visitors remembered the damage they had helped her survive, and the little she had shared afterward. It was tempting to take her arrival as the beginning of an alliance. Captain San resisted that temptation.`,
        `The rescue had saved lives. This encounter belonged to Kade's decision alone.`,
        `They arranged a safe meeting, giving the Wraithtide space to remain under her own command. No one spoke of payment, loyalty or an obligation to stay.`,
        `When Kade stepped aboard, the conversation began on a very different footing from their earlier meetings.`
      ],
      objective: 'Meet the Wraithtide following Kade\'s voluntary return and arrange a peaceful conversation without treating the ship as an ally or recruit.',
      result: 'Kade’s voluntary return is met and a peaceful conversation is arranged. The Wraithtide is her own ship under her own command, and she is not an ally or a recruit.',
      chronicle: ['The Wraithtide is found waiting. Marisol Kade has come, by her own choice, to ask for help.', '⛵'] },
    { id: 312, title: 'A Question Freely Offered', place: 'db_the_open_water', where: '📜 The guild vessel · The captain’s table',
      noChoices: true, noArt: true,
      focus: 'A request, freely made.',
      scene: [
        `Kade unfolded a worn collection of notes. Some described the sky during her crossing; others were fragments of information gathered in the mirror ports.`,
        `She had spent a very long time searching for a reason why the storm had stranded her. She had sought answers, but had rarely asked anyone to help interpret what she had found.`,
        `“I think your archivist could tell me something I have missed,” she told Daybreak San.`,
        `Renn Evergreen was the name she had decided to approach.`,
        `DCT Renn glanced toward his hosts. The parallels with his own crew's investigations were apparent, but the notes belonged to Kade. He asked whether she would be comfortable allowing the visitors to participate rather than reaching for the papers.`,
        `She agreed to a limited review.`,
        `Parco remarked that admitting one needed another person's perspective was often uncomfortable precisely because it mattered.`,
        `Kade gave him a sceptical look.`,
        `“Does it improve?”`,
        `“A little.”`,
        `“That will do.”`,
        `Daybreak San arranged the consultation at the Library. Captain San offered to carry nothing beyond what Kade wished to share, and left the choice of which papers should accompany them entirely to her.`,
        `They had a concrete task now, one that did not require the captain to explain every part of her former life.`
      ],
      objective: 'Accept Kade\'s specific request for assistance with her storm-crossing evidence and arrange a meeting with Evergreen.',
      result: 'Kade’s specific request is accepted: she wants Renn Evergreen to look at her storm-crossing notes. What she shares is her choice.',
      chronicle: ['Kade asks for help with one specific thing, her notes on the storm, and what she shares is for her to decide.', '📜'] },
    { id: 313, title: 'Company in the Looking', place: 'db_the_library', where: '📚 The Library · A consultation',
      noChoices: true, noArt: true,
      focus: 'Someone else looking too.',
      scene: [
        `Evergreen listened before he examined the pages.`,
        `He separated the captain's own observations from the accounts she had collected after arriving. Several descriptions were compelling, but compelling was not the same as corroborated.`,
        `DCT Renn recognised the importance of making that distinction. Captain San explained that their storm had left them with an equally difficult collection of certainties and gaps.`,
        `“Are you saying that what happened to them happened to me?” Kade asked.`,
        `“Not yet,” Evergreen answered.`,
        `He could offer a careful investigation. He could not promise a return passage, a date or an explanation simply because he now understood how important those things were to her.`,
        `Kade looked at her notes.`,
        `She had been the only person asking these questions for so long that the offer of help seemed almost more unsettling than another failed lead.`,
        `Daybreak San made it clear that an investigation did not require Kade to join their guild or make a declaration of friendship. The Wraithtide would remain hers and she could leave whenever she wished.`,
        `Kade accepted the arrangement.`,
        `Evergreen opened a separate research record. Within it, the captain's unknown crossing remained exactly that: unknown. For the first time, however, there would be more than one person helping her look for an answer.`
      ],
      objective: 'Record Kade\'s evidence in a distinct host research dossier and agree to limited collaborative study; no home route or permanent alliance is unlocked.',
      result: 'Kade’s evidence is recorded in a research dossier of its own and a limited, shared study is agreed. It opens no route home and no alliance, and her crossing stays unexplained.',
      chronicle: ['Evergreen opens a research record of its own for Kade’s crossing. For the first time more than one person is looking for the answer.', '📚'] },
    { id: 314, title: 'A Voice in the Static', place: 'db_the_library', where: '📡 The Library · The Farspeaker chamber',
      noChoices: true, noArt: true,
      focus: 'A voice she knew.',
      scene: [
        `Several weeks passed before Evergreen considered another promising test appropriate.`,
        `The ancient Farspeaker had already produced its first structured fragment. The work since then had been quiet, repetitive and often inconclusive. Daybreak San helped prepare the chamber. The visitors compared observation records without altering the device's original working.`,
        `The noise finally changed again.`,
        `Evergreen had begun to suspect that the response was not wholly random. Perhaps the instrument was drawn toward a connection the Vision Machine had previously shown Daybreak San. That was a hypothesis, not an established rule.`,
        `The next signal persisted for several seconds.`,
        `Daybreak San lifted her head.`,
        `There were no clear words, but something in the cadence reached her before she could explain what it was.`,
        `“I know that voice.”`,
        `Daybreak Joel moved closer. He did not ask her to prove it before she had finished listening.`,
        `Captain San felt a strange mixture of recognition and distance. She knew what it was to long for the people she had left, yet she understood that the memory belonged to the woman beside her.`,
        `Evergreen recorded both the duration and Daybreak San's identification. He distinguished what the instruments had captured from what she recognised personally.`,
        `They ended the session while the chamber remained stable.`
      ],
      objective: 'Conduct the second bounded Farspeaker test and record Daybreak San\'s recognition of a familiar voice without yet claiming an intelligible conversation.',
      result: 'A second bounded Farspeaker test is made. Daybreak San recognises a familiar voice, and no clear words are made out.',
      chronicle: ['In the chamber a longer signal comes through. There are no words, but Daybreak San knows the voice.', '📡'] },
    { id: 315, title: 'Hearing Her Hear You', place: 'db_the_library', where: '📡 The Library · The Farspeaker chamber',
      noChoices: true, noArt: true,
      focus: 'Hearing her hear you.',
      scene: [
        `The next usable connection began as a thin interruption of ordinary static.`,
        `Daybreak San leaned toward the device.`,
        `“Mama?”`,
        `For a few moments there was only the uneven sound of a distant breath.`,
        `Then came the answering voice.`,
        `“San? Is that you?”`,
        `Nothing in the Vision Machine had prepared her for being heard in return. She had watched familiar places before without being able to make herself known to anyone within them.`,
        `This was different.`,
        `Daybreak Joel stood quietly beside her while Evergreen watched the chamber. In the brief time available, San abandoned the questions she had spent weeks preparing.`,
        `“I'm safe,” she said. “I'm well. I wanted you to know.”`,
        `Mama repeated the reassurance as though it were the one piece she needed to hold onto.`,
        `The signal began to break apart before either could finish the next thought. Evergreen did not attempt to force it back.`,
        `The chamber fell quiet.`,
        `Daybreak San could not have explained all that had happened to her, where she now lived or what had become of the world she remembered. But she had spoken, and someone had answered.`,
        `Captain San left her counterpart time to absorb what had occurred. The visitors did not attempt a second call on behalf of their own family.`
      ],
      objective: 'Witness Daybreak San\'s first brief two-way Farspeaker conversation with Mama, then end the session safely once the signal fades.',
      result: 'Daybreak San’s first brief two-way conversation with her mother is witnessed, and the session ends safely when the signal fades. What was said is hers.',
      chronicle: ['For a few moments Daybreak San is heard, and answered. The signal fades before either can say more.', '📡'] },
    { id: 316, title: 'Rarely, But Truly', place: 'db_the_library', where: '🍵 The Library · The next day',
      noChoices: true, noArt: true,
      focus: 'Rarely, but truly.',
      scene: [
        `Evergreen allowed a day to pass before discussing the implications.`,
        `The Farspeaker drew on a finite working whose limits he did not yet fully understand. He cautioned Daybreak San that a dependable daily conversation was beyond what he could offer. The device had not become a doorway, and there was no evidence that it could transport anything.`,
        `She asked how often another conversation might be possible.`,
        `He could not give her a reliable interval.`,
        `That answer might once have felt intolerable. Now she found she could accept it. She had wanted certainty that the silence was not absolute, and she had received exactly that.`,
        `Daybreak Joel brought her a cup of tea after the conversation.`,
        `She asked for a sheet of paper, and began an ordinary letter to Kai. He was still reachable through the familiar arrangements they had used before. There was no reason to turn every act of communication into an arcane experiment.`,
        `Captain San watched her fold the paper. It reminded her of the letters carried between Fair Tide and Aethon and the value of having a reliable means of reaching someone without requiring a miraculous one.`,
        `Evergreen closed the latest chamber record with the working still protected.`,
        `The two crews had learned something remarkable. They had also learned what not to ask of it.`
      ],
      objective: 'Record the finite, rare nature of the Farspeaker connection and continue ordinary family correspondence by the existing routes.',
      result: 'The Farspeaker’s connection is recorded as rare and not dependable, with no interval to count on. Family news still goes by ordinary letter.',
      chronicle: ['The connection is real, rare and unpredictable. Daybreak San writes to Kai the ordinary way.', '🍵'] },
    { id: 317, title: 'The Two Kinds of Distance', place: 'db_the_library', where: '📚 The Library · The courtyard',
      noChoices: true, noArt: true,
      focus: 'Two kinds of distance.',
      scene: [
        `Captain San asked Evergreen whether a response from one familiar person meant the instrument might eventually reach a different world or timeline.`,
        `He shook his head slowly.`,
        `They had evidence of one brief exchange, not a general address book. The relationships between the mirror sea, the remembered world and the visitors' home were still uncertain.`,
        `DCT Erynn drew a simple diagram using separate circles for the known places. He marked the physical journeys with solid lines, ordinary correspondence with another marking and the Farspeaker observation as a single interrupted line. He left the other connections blank.`,
        `Daybreak Joel appreciated the distinction.`,
        `“We know how to get our visitors home. That doesn't mean we know their original home.”`,
        `Captain San nodded. They could be hopeful without assuming their counterparts' experiences would transfer to them.`,
        `She offered to send a summary to Fair Tide's researchers, with Evergreen's approval and without including private family dialogue.`,
        `Evergreen agreed. The summary would contain only the observed milestone and the unresolved technical questions.`,
        `The group left the courtyard with a clearer map, although the number of lines on it had scarcely increased.`
      ],
      objective: 'Separate verified travel, correspondence, observation and Farspeaker communication; prepare an approved research summary for Fair Tide.',
      result: 'Travel, letters, observation and the Farspeaker are kept apart on one diagram, and a summary is prepared for Fair Tide with Evergreen’s approval and without any private family words.',
      chronicle: ['Erynn draws what is known and what is not. A summary for Fair Tide is prepared, with nothing private in it.', '🗺️'] },
    { id: 318, title: 'What a Letter Can Carry', place: 'db_the_unbroken_vale', where: '✉️ The Guild Hall · The correspondence desk',
      noChoices: true, noArt: true,
      focus: 'What a letter can carry.',
      scene: [
        `Daybreak San and Joel wrote a reply to their visitors' home before the next departure.`,
        `They described the restored contact in broad terms and acknowledged the help the DCT researchers had given Evergreen. Joel added a note about the mirror-sea ports and the work being done with Kade.`,
        `Captain San offered space for a personal message, but did not insist on one.`,
        `Daybreak San chose to keep Mama's words private. She was comfortable sharing the discovery, not the conversation itself. The others accepted the distinction immediately.`,
        `At the desk, DCT Joel assembled the accompanying research envelope, a separate packet of route notes and a small bundle of drawings intended for the twins.`,
        `Soel settled beside the chair while the two women compared the seals they would use.`,
        `There was something pleasantly ordinary about the process. The crews had crossed extraordinary distances, yet most of what they could carry safely was still ink, paper, supplies and news.`,
        `They prepared the established homeward route instead of trying to send the envelope through the Farspeaker.`
      ],
      objective: 'Prepare the approved research summary and family letter separately for delivery through the existing correspondence and Voyage arrangements.',
      result: 'The research packet and a private family letter are prepared separately, to go by the ordinary route. Daybreak San chooses to keep her mother’s words to herself.',
      chronicle: ['Two envelopes are prepared, one of research and one of family news. Neither goes through the Farspeaker.', '✉️'] },
    { id: 319, title: 'The Route Already Known', place: 'db_the_unbroken_vale', where: '⛵ The known route home · Aethon to Fair Tide',
      noChoices: true, noArt: true,
      focus: 'The route already known.',
      scene: [
        `The next journey home did not require a new discovery.`,
        `The DCT crew made ready the route established during their earlier expeditions. The separate Daybreak vessel remained with its host crew, and the Wraithtide was not part of the return party.`,
        `Joel checked their supplies while San reviewed what they had agreed to bring back. Renn was particularly careful about the labelled envelopes. None of the host's sensitive chamber notes had been copied without permission.`,
        `The crossing was familiar enough for the crew to settle into their usual work, although the memory of their first difficult passage remained with them.`,
        `San thought of the Farspeaker as they travelled. She did not confuse the brief opening in its silence with the navigable route before them.`,
        `When the known homeward bearing held, the familiar landmarks brought relief.`,
        `The twins were waiting in a safe place in Fair Tide with their carers, not on the crossing.`,
        `The moment the visitors arrived, the crew's first business was checking in at the harbour and returning to their families. Research could wait until everyone had rested.`
      ],
      objective: 'Return through the existing verified voyage route to Fair Tide and deliver the correspondence safely, without unlocking a new destination.',
      result: 'The crew set out home by the verified route, and no new destination is opened. The Daybreak ship and the Wraithtide stay behind.',
      chronicle: ['The Crimson Tide’s crew take the route they already know. It is a familiar crossing, and nothing new is charted.', '⛵'] },
    { id: 320, title: 'At the Family Table', place: 'fair_tide', where: '🏠 Fair Tide · The family table',
      noChoices: true, noArt: true,
      focus: 'Drawings on the table.',
      scene: [
        `Vaeren and Joelle were more interested in the drawings than in the explanation of the expedition.`,
        `Joel placed them on the table, and the children quickly decided which ones belonged to whom. San promised to tell them about the visitors after everyone had had something to eat.`,
        `There was no need to describe the Wraithtide rescue or the dangerous parts of the journey in detail. They spoke instead of a place where people waited for letters, and two friends who had been pleased to receive news from Fair Tide.`,
        `The previous absence had been difficult for the adults and children alike. This time, the family settled back into its familiar rhythm without making a promise about how long every future expedition would last.`,
        `Later, after the evening meal, San read the note from Daybreak San again.`,
        `Joel joined her with a second cup and a smile.`,
        `Their worlds contained similarities, but their homes were distinct. They could care for the people in the other world without making the life in front of them feel like a lesser substitute.`,
        `Together they set aside a quiet moment to write back later.`
      ],
      objective: 'Reunite with Vaeren and Joelle at home and acknowledge the returned drawings and family correspondence.',
      result: 'The family reunion is acknowledged and the returned drawings and letters are shared. The children do not hear the dangerous parts.',
      chronicle: ['Vaeren and Joelle go through the drawings before they hear anything else. The family settles back into its rhythm.', '🏠'] },
    { id: 321, title: 'Notes for the Workshop', place: 'fair_tide', where: '🔬 Fair Tide · The research workshop',
      noChoices: true, noArt: true,
      focus: 'Notes for the workshop.',
      scene: [
        `Renn and Erynn presented the authorised summary to Varel.`,
        `Varel found the distinction between the two ancient devices important. The Vision Machine had offered an observation of a remote scene. The Farspeaker had briefly permitted a reciprocal conversation, at least in the particular circumstances recorded by Evergreen.`,
        `Neither finding established the origin of the matching pendants, the shield or the Horizon Engine.`,
        `Erynn placed the summary beside their earlier correspondence records. He asked whether they should begin an additional research programme.`,
        `Varel suggested something less ambitious first: keep a reliable comparison of the different methods and do not change any of them merely to see whether a new connection could be forced.`,
        `Renn noted the places where the observations agreed and the places where they did not.`,
        `By the end of the meeting, they had a short list of questions Evergreen might be interested in reviewing. None required taking the Farspeaker from its chamber, copying its construction or making a risky experiment.`,
        `Captain San authorised a reply and left the relevant persons to decide how the scholarly collaboration would proceed.`
      ],
      objective: 'Archive the approved Farspeaker summary in Fair Tide\'s research records and prepare specific comparison questions for Evergreen.',
      result: 'The approved summary is filed in Fair Tide’s research records and comparison questions are prepared for Evergreen. Nothing is built, copied or tested.',
      chronicle: ['Renn, Erynn and Varel file the summary and prepare a short list of careful questions.', '🔬'] },
    { id: 322, title: 'A Request from the Other Shore', place: 'fair_tide', where: '✉️ Fair Tide · The correspondence desk',
      noChoices: true, noArt: true,
      focus: 'A request from the other shore.',
      scene: [
        `A subsequent letter arrived through the established arrangements.`,
        `Evergreen had received the questions and had a modest request. The next time the DCT crew returned, he would appreciate a clean copy of their known route observations. He was especially interested in examples where a bearing remained dependable despite inconsistent local signals.`,
        `He did not ask for any valuable device or an attempt to reactivate the Farspeaker.`,
        `The letter included a short note from Kade. She was willing to let the researchers compare some of her storm records with those route observations. Her request was only that the comparison remain between the people involved.`,
        `Captain San checked the ship's schedule with Joel.`,
        `It could be handled on a future voyage without disrupting the work at Fair Tide. They would prepare the documents first, and then decide when it made sense to leave.`,
        `San accepted the request on those terms. The family reply could travel with the same outward voyage if it was ready.`
      ],
      objective: 'Accept the optional correspondence request and prepare a copy of known route observations for Evergreen and Kade.',
      result: 'The optional request is accepted: a clean copy of known route observations for Evergreen and Kade. It asks for nothing valuable and nothing to be reactivated.',
      chronicle: ['A letter arrives with a modest request from Evergreen, and a note from Kade. San says yes, on a future voyage.', '✉️'] },
    { id: 323, title: 'A Packet, Not a Promise', place: 'fair_tide', where: '📦 Fair Tide · The harbour and workshop',
      noChoices: true, noArt: true,
      focus: 'A packet, not a promise.',
      scene: [
        `The crew assembled the requested record from information already held in their archive.`,
        `Renn omitted speculative conclusions while Erynn checked that the documents referred to the appropriate route and expedition. Joel included the ordinary conditions under which the record had been made, without claiming those conditions were universal.`,
        `The packet was not a new chart to the world Kade remembered.`,
        `San made this clear in the accompanying letter. She would not allow another captain to mistake a fragment of information for a safe passage.`,
        `The second envelope was a family letter, written for their Daybreak counterparts. The children added their own scribbles at the table while Joel packed the documents carefully.`,
        `At the harbour, the crew entrusted the packets to the DCT ship's normal cargo arrangements rather than creating a new magical delivery method.`,
        `When they were ready to travel, both letters would arrive together, but be handed to their intended recipients separately.`
      ],
      objective: 'Prepare and secure the research packet and private family letter as separate correspondence items for the next Aethon visit.',
      result: 'The research packet and the family letter are prepared and secured as separate items, to go by the ordinary cargo route. The packet is made clear to be no chart of the world Kade remembers.',
      chronicle: ['The crew prepare a packet of existing records, and a separate family letter with the children’s scribbles.', '📦'] },
    { id: 324, title: 'Back to the Library', place: 'db_the_library', where: '📚 The Library · The receiving desk',
      noChoices: true, noArt: true,
      focus: 'Back to the Library.',
      scene: [
        `The return crossing brought the visitors to a harbour that no longer felt entirely unfamiliar.`,
        `Daybreak San and Joel met them after the arrangements were complete. The two families exchanged their letters, leaving personal news to be read in private.`,
        `Evergreen received the research packet at the Library.`,
        `He recognised the value of the visitors' observations, although much of it lay in their limitations. They could identify where the DCT crew had travelled successfully, not how every possible world might be connected.`,
        `He suggested that Kade review her own notes beside the copies when she next visited. No test in the Farspeaker chamber would be necessary for this comparison.`,
        `DCT Erynn agreed to annotate the documents during their stay, and Renn took responsibility for keeping the provenance of each observation distinct.`,
        `The delivering of the letters and research packet had been an ordinary, successful voyage objective. Nothing remained to be fought or rescued merely to complete it.`
      ],
      objective: 'Deliver the requested packet to Evergreen and the family letter to the Daybreak couple using the established Aethon travel route.',
      result: 'The packet is delivered to Evergreen and the family letter to the Daybreak couple by the known route. Nothing was fought or rescued.',
      chronicle: ['The letters are exchanged and the research packet reaches Evergreen. It is an ordinary, successful voyage.', '📚'] },
    { id: 325, title: 'Kade\'s Own Chart', place: 'db_the_library', where: '📍 The Library · The chart table',
      noChoices: true, noArt: true,
      focus: 'Kade’s own chart.',
      scene: [
        `Kade returned to the Library carrying the pages she had agreed to share.`,
        `The two Renns helped her arrange them by the order in which she had obtained them rather than assuming each belonged to the storm itself.`,
        `Some information had come from conversations in the mirror ports. Some she had recorded personally after her arrival. Only a few marks were as old as the crossing she wished to understand.`,
        `Kade was initially frustrated by the shrinking collection of direct evidence.`,
        `Captain San pointed out that a smaller reliable record was more useful than a detailed chart built from assumptions. She had learned that lesson during her own time at sea.`,
        `Kade considered the pages again.`,
        `One observation could be investigated from a known, safe harbour: a particular discrepancy she had noted in an earlier chart. The precise location involved would be selected from the host's verified mirror-sea records.`,
        `She agreed to revisit it only if the weather and route conditions allowed.`,
        `Evergreen recorded the next step as a comparison of observations, not an attempt to sail through a storm.`
      ],
      objective: 'Help Kade distinguish firsthand records from later accounts and identify one safe host-chart comparison for the next local voyage.',
      result: 'Kade’s firsthand records are told apart from later accounts and one safe harbour comparison is chosen for the next local voyage.',
      chronicle: ['Kade and the two Renns sort her pages by when she got them. One comparison can be made from a safe harbour.', '📍'] },
    { id: 326, title: 'The Harbour That Kept Its Bearings', place: 'db_mirror_malacca', where: '⚓ Mirror Malacca · The harbour',
      noChoices: true, noArt: true,
      focus: 'The harbour that kept its bearings.',
      scene: [
        `The crews selected a harbour already known to the Daybreak expedition.`,
        `The Wraithtide remained under Kade's command. The Daybreak guild ship transported its own people, while the DCT visitors took part according to the agreed local arrangements. No new route was being tested.`,
        `Once ashore, the researchers compared Kade's older notes with the landmarks and records available to them.`,
        `The discrepancy was still present, but it did not prevent ordinary navigation. The two accounts appeared to have been made under different circumstances.`,
        `Evergreen asked that they not interpret a difference in direction as proof of an opening between worlds.`,
        `The researchers documented the observation, the limitations of the comparison and the fact that the return route was unchanged.`,
        `Kade looked disappointed briefly, then nodded.`,
        `They had eliminated one tempting explanation. That was useful work, even if it did not yet bring her any closer to home in the way she had imagined.`,
        `The group prepared to leave before conditions deteriorated.`
      ],
      objective: 'Visit the agreed existing mirror harbour, compare Kade\'s records against its established route markers and return with a bounded observation.',
      result: 'Kade’s older notes are compared with a known mirror harbour’s markers and a bounded observation is recorded. A difference in direction is not proof of an opening, and the return route is unchanged.',
      chronicle: ['Kade’s notes are held against a harbour the guild already knows. The difference is real, and it explains nothing yet.', '⚓'] },
    { id: 327, title: 'The Problem Alongside the Pier', place: 'db_mirror_malacca', where: '🏗️ Mirror Malacca · The waterfront',
      noChoices: true, noArt: true,
      focus: 'A problem alongside the pier.',
      scene: [
        `Before departure, the harbour workers raised an immediate concern unrelated to the storm research.`,
        `A disturbance near a mooring point had made it difficult to move supplies safely. The workers had already kept civilians away from the affected section.`,
        `Daybreak Joel and Captain San helped establish a clear route for the workers to withdraw. The crew waited for a reliable description of what was happening before deciding whether it required combat.`,
        `A hostile creature was eventually identified in the troubled section. If the party left without addressing the danger, the local ships would continue to have trouble loading.`,
        `San agreed to assist through the harbour's existing encounter arrangements. Kade offered to protect her own vessel and keep the passage clear, rather than place the Wraithtide under the command of another captain.`,
        `The two parties checked that the children and uninvolved travellers remained in their safe locations.`,
        `Once the workers were clear, Joel signalled that the group could approach.`
      ],
      objective: 'Accept the local waterfront protection request, secure the affected area and prepare the bounded hostile-creature encounter.',
      result: 'The waterfront protection request is accepted, the affected area is secured and the encounter is prepared. The children and bystanders are kept in safe places, and Kade keeps command of her own ship.',
      chronicle: ['Before leaving, the crew are asked to help clear a mooring point. The workers withdraw to safety first.', '🏗️'],
      charts: 'The mooring point on the waterfront is charted.' },
    { id: 328, title: 'A Safe Place to Moor', place: 'db_the_mooring_point', where: '⚓ Mirror Malacca · The mooring point',
      noChoices: true, noArt: true,
      focus: 'A safe place to moor.',
      scene: [
        `The creature attempted to drive the people away from the affected waterfront.`,
        `Daybreak Joel held the approaching threat away from the workers while the visiting Joel supported the line with his shield. The two Sans coordinated their group's protection and spells without crossing each other's paths.`,
        `The adult companions used their established roles and abilities. Kade's crew maintained the agreed evacuation and mooring arrangements.`,
        `The travellers concentrated on clearing the harbour rather than pursuing the creature beyond the occupied area. Under the combined pressure it withdrew, and the group waited until the path was clear before allowing work to resume.`,
        `The outcome did not explain Kade's storm or reveal a new power at the site. It meant that the local labourers could return safely to their tasks.`,
        `The harbour workers thanked the two crews. Captain San accepted their ordinary hospitality and let the host port record the encounter as settled.`,
        `Kade returned to the Wraithtide on her own terms. The Daybreak group prepared the return journey with the visiting crew.`
      ],
      objective: 'Complete the local allied encounter, protect the waterfront and confirm the harbour is safe for ordinary loading; no new ship, recruit or world unlock.',
      fight: { raid: 'db_boss_the_mooring_point', label: '⚔️ Clear the mooring point', text: 'A creature is keeping the dock workers away from the mooring. Daybreak San, Joel and Aisyah fight beside your party for this fight only: they do not join your crew or your roster, and they cannot be called on again. Kade’s crew keeps the mooring and the evacuation in order from the Wraithtide. The aim is to clear the waterfront, not to hunt the creature. The children are not there.' },
      result: 'The harbour is made safe for ordinary loading. The creature is driven off and not pursued. It is not tied to Kade’s storm or any other mystery, and no ship, recruit or world comes of it.',
      chronicle: ['The creature at the mooring is driven back by the two crews and not chased. Work on the waterfront can start again.', '⚓'] },
    { id: 329, title: 'Something Worth Recording', place: 'db_the_library', where: '📚 The Library · The debrief',
      noChoices: true, noArt: true,
      focus: 'Something worth recording.',
      scene: [
        `Back at the Library, Evergreen reviewed the harbour observation independently of the defence encounter.`,
        `The threat at the waterfront had been a real local problem, but there was no basis for connecting it to the discrepancy in Kade's chart. The two were recorded separately.`,
        `Kade was relieved that the researchers had not turned the rescue into another demand for gratitude.`,
        `She asked whether her remaining notes might eventually be useful.`,
        `“Some might,” Evergreen answered. “And some might tell us which explanations we can stop pursuing.”`,
        `DCT Renn added the crew's own observations with their respective origins clearly marked.`,
        `The latest record did not identify a route home for Kade, a common cause for the storms or a repeatable Farspeaker destination. It did provide something they could share responsibly with the people at Fair Tide.`,
        `Kade chose to keep working with the Library.`,
        `The others accepted this without making it a formal alliance, and arranged for the next agreed question to be sent through ordinary correspondence.`
      ],
      objective: 'Return the harbour findings to Evergreen and Kade, close the local request, and preserve the storm-crossing dossier as unresolved.',
      result: 'The harbour findings are returned and the local request is closed. The creature and Kade’s chart are recorded separately, and her dossier stays unresolved.',
      chronicle: ['Evergreen records the harbour observation and the defence separately. Kade chooses to keep working with the Library.', '📚'] },
    { id: 330, title: 'The Next Letter', place: 'db_the_unbroken_vale', where: '✉️ The Guild Hall · The correspondence table',
      noChoices: true, noArt: true,
      focus: 'The next letter.',
      scene: [
        `Daybreak San and Captain San sat together at the desk before the visitors' next departure.`,
        `One was writing to a family whose letters travelled by familiar means. The other was preparing a note to be read at Fair Tide. Both knew now that extraordinary discoveries did not make the ordinary ways of keeping in touch obsolete.`,
        `The two Joels reviewed the voyage preparations. The next visit would begin when the crews had a reason to make it, not simply because another chapter demanded they leave.`,
        `Evergreen left one open question in the shared research record. Kade's chart had more unexplored details than the latest investigation could settle. The Farspeaker remained protected, available only for rare, authorised story events.`,
        `Captain San sealed the latest packet.`,
        `They had maintained a friendship, helped a harbour and learned what their investigations could and could not establish. Neither home had been replaced by the other.`,
        `Daybreak San smiled.`,
        `“Write when you arrive.”`,
        `San promised that she would.`,
        `The correspondence desk remained available, the verified routes remained usable and the latest research question remained open for a future visit.`
      ],
      objective: 'Complete the reply and archive the latest expedition findings; retain optional letter-writing, travel and future research quests without imposing a new main-campaign gate.',
      result: 'The reply is written and the latest findings are archived. Letters, routes and future research stay open as options, with no new gate on the main campaign.',
      chronicle: ['The two Sans sit down to write. Nothing about the next visit is decided except that it will happen when there is a reason.', '✉️'] }
  ];
  window.DAYBREAK_CHAPTERS = CHAPTERS;
  const byId = function(id){ return CHAPTERS.find(function(c){ return c.id === id; }); };
  // The comic page for a chapter (art is supplied later by the author; a missing page just says it is not ready yet).
  const comicPath = function(id){ return 'assets/comics/daybreak/ch' + String(id).padStart(3, '0') + '.webp'; };
  window.daybreakComicPath = comicPath;
  // ---- chapter clips: a short video that plays once before the chapter's first reading (Skip is always there), and can be watched again later ----
  // Only chapters with a real file are listed. State: game.daybreakStory.clips = {id: true} once shown. Videos are never pre-cached by the service worker.
  const CLIPS = { 1: 'assets/daybreak/clips/ch001.mp4', 2: 'assets/daybreak/clips/ch002.mp4', 3: 'assets/daybreak/clips/ch003.mp4', 9: 'assets/daybreak/clips/ch009.mp4', 15: 'assets/daybreak/clips/ch015.mp4', 22: 'assets/daybreak/clips/ch022.mp4', 60: 'assets/daybreak/clips/ch060.mp4', 78: 'assets/daybreak/clips/ch078.mp4' };
  // Most clips open the chapter. These show how it ends, so they play after it: a fight chapter after the win, any other after the last line of the scene.
  const AFTER = { 9: true, 15: true, 22: true };
  window.DAYBREAK_CLIPS = CLIPS; window.DAYBREAK_CLIPS_AFTER = AFTER;
  // the game music steps aside while a clip plays (as with the story cinematics), and comes back when it ends or is skipped
  let musicHeld = false;
  function holdMusic(){ try { if (typeof ctAudio !== 'undefined' && ctAudio && !ctAudio.paused) { ctAudio.pause(); musicHeld = true; } } catch (e) {} }
  function releaseMusic(){ if (!musicHeld) return; musicHeld = false; try { if (typeof ctMusicEnabled !== 'undefined' && ctMusicEnabled && typeof ctAudio !== 'undefined' && ctAudio) { const p = ctAudio.play(); if (p && p.catch) p.catch(function(){}); } } catch (e) {} }
  window.daybreakClipMusicHeld = function(){ return musicHeld; };
  function stopClip(){ try { const v = document.getElementById('ctDbClipVideo'); if (v) { v.pause(); v.removeAttribute('src'); v.load(); } } catch (e) {} releaseMusic(); }
  const oldCloseModal = window.closeModal;
  window.closeModal = function(){ stopClip(); return oldCloseModal.apply(this, arguments); };

  // ---- state ----
  function S(){
    const g = game;
    if (!g.daybreakStory) {
      g.daybreakStory = { read: {}, seen: {}, choice: {}, checked: {}, fights: {}, crossed: false };
      // A save that was already in Aethon before the journal: keep its places, and treat the crossing as made.
      try { if (Object.keys(g.daybreakVisited || {}).length) { g.daybreakStory.legacy = 'visited'; g.daybreakStory.crossed = true; g.daybreakStory.read[1] = true; g.daybreakStory.read[2] = true; } } catch (e) {}
    }
    ['read', 'seen', 'choice', 'checked', 'fights'].forEach(function(k){ if (!g.daybreakStory[k]) g.daybreakStory[k] = {}; });
    return g.daybreakStory;
  }
  const read = function(id){ return !!S().read[id]; };
  window.daybreakChapterRead = read;
  window.daybreakStoryState = S;

  // ---- places ----
  function placeOpen(id){
    const st = S();
    if (st.legacy === 'all') return true;
    if (game.daybreakVisited && game.daybreakVisited[id]) return true;
    const g = GATES[id];
    if (g) return read(g);
    return !!(window.daybreakZoneOpen && window.daybreakZoneOpen(id));   // the original zones are charted by their area bosses (scripts/daybreak-zones.js)
  }
  window.daybreakPlaceOpen = placeOpen;
  window.daybreakPlaceChapter = function(id){ return GATES[id] || 0; };
  window.daybreakPlaceHint = function(id){
    const g = GATES[id];
    if (g) { const c = byId(g - 1) || byId(g); return 'Opens as the journal charts it (chapter ' + String(g).padStart(3, '0') + ').'; }
    const z = window.daybreakZoneHint ? window.daybreakZoneHint(id) : '';
    if (z) return z;
    return 'Not yet charted. The journal has not reached it.';
  };
  window.daybreakBossOpen = function(lairId){
    const st = S(); if (st.legacy === 'all') return true;
    const g = BOSS_GATES[lairId];
    if (st.fightOpen === lairId) return true;
    if (st.legacy === 'visited' && game.daybreakVisited && game.daybreakVisited[lairId] && !g) return true;
    if (g) return read(g);
    return !!(window.daybreakZoneBossOpen && window.daybreakZoneBossOpen(lairId) && game.daybreakVisited && game.daybreakVisited[lairId]);   // no chapter gate: open once its zone place is open and visited
  };
  const oldUnlocked = window.isPortUnlocked;
  window.isPortUnlocked = function(id){ const r = oldUnlocked.apply(this, arguments); return isDb(id) ? (r && placeOpen(id)) : r; };

  // ---- group-relative levels: a place or boss is a little under, at, or a little over the group, climbing through the story ----
  window.daybreakLevelOffset = function(dlv){ return Math.round(-10 + (Math.max(1, Number(dlv) || 1) - 1) * 30 / 94); };
  window.daybreakLevelOf = function(dlv){ try { return Math.max(1, level() + window.daybreakLevelOffset(dlv)); } catch (e) { return dlv; } };

  // ---- who is in the scene ----
  function cast(extras){
    let ids;
    try { ids = extras ? window.daybreakPartyFull(extras) : (typeof getFieldedIds === 'function' ? getFieldedIds() : []); } catch (e) { ids = []; }
    const has = function(i){ return ids.indexOf(i) !== -1; };
    return { S: has('senedra'), E: has('eliz'), Z: has('zaki'), R: has('renn') };
  }
  function sceneHtml(ch, extras){
    const c = cast(extras);
    return ch.scene.map(function(p){ const t = typeof p === 'function' ? p(c) : p; return t ? '<p style="margin:0 0 9px;line-height:1.55;">' + t.replace(/&/g, '&amp;').replace(/</g, '&lt;') + '</p>' : ''; }).join('');
  }
  const esc = function(s){ return String(s == null ? '' : s).replace(/[&<>"]/g, function(c){ return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };

  // ---- availability ----
  // LEVEL GATES: each chapter asks for a level that climbs from the crossing's own gate (455, chapter 001) to LEVEL_LAST at chapter LEVEL_CHAPTERS, in a
  // straight line, so the journal keeps pace with the captain. Only chapters you have not read are held back: a read chapter can always be replayed, and a save
  // that is already past a chapter's level never notices. Fights and bosses sit inside their chapters, so they follow the same ramp.
  // The second expedition (chapter 151 onwards) is for a party that has long since passed the first expedition's top gate (600), so its gates start well above
  // that: Level 800 at chapter 151, then a little over one level more for each chapter (about Level 900 at chapter 230), with no upper end. A party at Level 750 or
  // 780 therefore has to climb to read on; the tests show the gates at 151, 170, 190, 210 and 230.
  const LEVEL_LAST = 600, LEVEL_CHAPTERS = 150, PART2_FIRST = 800, PART2_STEP = 1.25;
  function chapterLevel(id){
    id = Number(id);
    if (id > LEVEL_CHAPTERS) return Math.round(PART2_FIRST + (id - (LEVEL_CHAPTERS + 1)) * PART2_STEP);
    const first = Number(window.daybreakGateLevel) || 455, t = Math.max(0, Math.min(1, (id - 1) / (LEVEL_CHAPTERS - 1)));
    return Math.round(first + t * (LEVEL_LAST - first));
  }
  window.daybreakChapterLevel = chapterLevel;
  function levelShort(ch){ try { return !read(ch.id) && level() < chapterLevel(ch.id); } catch (e) { return false; } }
  function levelText(ch){ return 'Reach Level ' + chapterLevel(ch.id) + ' to read this chapter (you are Level ' + level() + ').'; }
  function why(ch){
    if (read(ch.id)) return '';
    if (typeof window.daybreakOpen === 'function' && !window.daybreakOpen()) return 'The Daybreak crossing needs the Lodestar and Level 455.';
    if (ch.id > 1 && !read(ch.id - 1)) return 'Read chapter ' + String(ch.id - 1).padStart(3, '0') + ' first.';
    if (levelShort(ch)) return levelText(ch);
    if (ch.requires && !ch.requires()) return ch.requiresText || 'Something is still missing.';
    if (game.location !== ch.place && ch.place === 'fair_tide' && ch.id > 2) return 'Sail home to Fair Tide with Voyage (in the Daybreak tab) to read this chapter.';
    if (game.location !== ch.place) return seamBlocked(ch.place) ? (inSeamWorld(ch.place) ? 'This chapter is read on the far side of the seam. Cross it from the Mended Grove (the seam card in the Daybreak tab).' : 'Return through the seam to Aethon first (the seam card in the Daybreak tab), then read this chapter.') : 'Be at ' + placeName(ch.place) + ' to read this chapter.';
    return '';
  }
  function placeName(id){ try { const p = PORTS.find(function(x){ return x.id === id; }); return p ? p.name : id; } catch (e) { return id; } }
  // Liang’s former world is across the controlled seam (scripts/daybreak-seam.js): a chapter there cannot be reached by an ordinary sail, nor one in Aethon from there.
  function seamWorld(p){ try { return (window.daybreakSeamWorld && window.daybreakSeamWorld(p)) || null; } catch (e) { return null; } }
  function inSeamWorld(p){ return !!seamWorld(p); }
  function seamBlocked(p){ return seamWorld(p) !== seamWorld(game.location); }
  window.daybreakChapterWhy = why;
  // The first expedition is complete when chapter 150 is read. Derived from the chapters (nothing stored), so a replay or a reload cannot grant it twice.
  window.daybreakFirstExpeditionDone = function(){ return read(150); };

  // ---- The second expedition, Part I (chapters 151 to 170) ----
  // Everything here is derived from the chapters read, or marked once when a chapter is first read (complete() never runs twice for a chapter), so a replay,
  // a reload or a retried fight cannot grant it again. Nothing needs any art.
  //   * Vaeren and Joelle travel as SUPERVISED STORY COMPANIONS (from 151): they are never fielded, never in a fight, never a recruit, and have no
  //     class, skill or gear here. Mez (mezstorm) and Mimi are story companions too. The party chooser says so (daybreak-party.js).
  //   * The phone (156 to 160) is Daybreak San's own recovered cellphone: one physical copy, never in the crew's inventory, and no service afterwards.
  //   * The Vision Machine (169) is a window and nothing else: no travel, no messages. It is built once, using the Horizon Splinter and the Unmended
  //     Thread (marked as used in game.daybreakVision), and shows two scripted views: Daybreak San's family (169) and Fair Tide (170).
  window.daybreakSecondExpedition = function(){ return read(151); };
  window.daybreakPartOneDone = function(){ return read(170); };
  window.daybreakStoryCompanions = function(){
    if (!read(151)) return [];
    return [
      { id: 'vaeren', name: 'Vaeren', note: 'with his parents, supervised at every halt, never in a fight' },
      { id: 'joelle', name: 'Joelle', note: 'with her parents, supervised at every halt, never in a fight' },
      { id: 'mezstorm', name: 'Mez', note: 'a story companion; she does not take a party slot' },
      { id: 'mimi', name: 'Mimi', note: 'leaves the ship for the Daybreak meeting and the research' }
    ];
  };
  // are the twins with the crew in Aethon right now (so a letter to them at Fair Tide would be addressed to the wrong place)?
  window.daybreakTwinsAboard = function(){ try { return read(151) && typeof window.daybreakInAethon === 'function' && window.daybreakInAethon(); } catch (e) { return false; } };
  window.daybreakPhoneState = function(){
    if (read(160)) return 'nosignal';   // repaired, charged once, saved content looked at, still no service
    if (read(159)) return 'charged';
    if (read(157)) return 'repair';
    if (read(156)) return 'found';
    return 'none';
  };
  window.daybreakZulOpen = function(){ return read(158); };
  window.daybreakVisionMachine = function(){
    const v = game.daybreakVision || {};
    return { built: read(169), consumed: !!(v.consumed && v.consumed.splinter && v.consumed.thread), views: { family: read(169), fairTide: read(170) } };
  };
  function onRead(kind, ch){
    if (kind === 'checkpoint') { if (typeof window.daybreakSaveCheckpoint === 'function') window.daybreakSaveCheckpoint(); }
    else if (kind === 'reunion') { if (typeof window.daybreakMarkReunion === 'function') window.daybreakMarkReunion(); }
    else if (kind === 'vision') { const v = game.daybreakVision = game.daybreakVision || {}; v.consumed = { splinter: true, thread: true }; v.built = true; }
    else if (kind === 'fairtide') { const v = game.daybreakVision = game.daybreakVision || {}; v.fairTide = true; }
    // Part II (171 to 190): marked once, when the chapter is first read
    else if (kind === 'seam') { const s = game.daybreakSeam = game.daybreakSeam || {}; s.open = true; s.base = 'db_the_unbroken_vale'; }   // 184: the controlled crossing, with the way back confirmed
    else if (kind === 'warren') { const w = game.daybreakWarren = game.daybreakWarren || {}; w.shutdown = true; }   // 189: the obsolete emergency directive is cancelled, once
    // Parts III and IV (191 to 230)
    else if (kind === 'library') { const l = game.daybreakLibrary = game.daybreakLibrary || {}; l.open = true; }   // 210: the verified Library route, a research hub
    else if (kind === 'tracks') { const l = game.daybreakLibrary = game.daybreakLibrary || {}; l.tracks = true; }   // 212: theory, resonance and safe passage, kept apart
    else if (kind === 'history') { const v = game.daybreakVision = game.daybreakVision || {}; v.history = true; }   // 223: the historical-viewing upgrade, observation only
    else if (kind === 'jovie') { const l = game.daybreakLibrary = game.daybreakLibrary || {}; l.jovie = true; }   // 227: Daybreak Jovie, a non-controllable support at the Guild Hall
    else if (kind === 'tamsin') { const l = game.daybreakLibrary = game.daybreakLibrary || {}; l.tamsin = true; }   // 229
    else if (kind === 'creek') { const l = game.daybreakLibrary = game.daybreakLibrary || {}; l.creek = true; }   // 230: an ordinary story checkpoint, nothing more
    else if (kind === 'signal') { const s = game.daybreakSeam = game.daybreakSeam || {}; s.signal = true; }   // 190: a new response, observed only
  }
  // ---- Part II helpers (derived from the chapters read) ----
  window.daybreakPartTwoDone = function(){ return read(190); };
  window.daybreakLibraryOpen = function(){ return read(210); };
  window.daybreakPartFourDone = function(){ return read(230); };
  window.daybreakPartFiveDone = function(){ return read(250); };
  window.daybreakPartSixDone = function(){ return read(270); };
  window.daybreakPartSevenDone = function(){ return read(290); };
  window.daybreakPartEightDone = function(){ return read(310); };
  window.daybreakPartNineDone = function(){ return read(330); };
  window.daybreakIrisMet = function(){ return read(175); };
  window.daybreakLiangMet = function(){ return read(180); };
  window.daybreakLiangJoined = function(){ return read(182); };
  window.daybreakWarrenShutdown = function(){ return read(189) && !!(game.daybreakWarren && game.daybreakWarren.shutdown); };
  window.daybreakNewSignal = function(){ return read(190) && !!(game.daybreakSeam && game.daybreakSeam.signal); };

  // ---- reading ----
  let ctx = null;   // { extras } for the chapter being read
  function readChapter(id){
    const ch = byId(id); if (!ch) return;
    const done = read(id), problem = why(ch);
    if (problem && !done) { if (typeof toast === 'function') toast('📖 ' + problem, 3600); return; }
    if (ch.chooseParty && !done && !S().seen[id]) {
      if (typeof window.daybreakChoose !== 'function') return;
      window.daybreakChoose({ title: '⛵ Who crosses with the shield?', ok: '📖 Read the chapter', crossing: true }, function(extras){ S().extras = extras.slice(); ctx = { id: id, extras: extras }; openScene(ch); });
      return;
    }
    ctx = { id: id, extras: ch.chooseParty ? S().extras : null };
    openScene(ch);
  }
  function playClip(ch, then){
    const src = CLIPS[ch.id]; if (!src) { if (then) then(); return; }
    let finished = false; holdMusic();
    const done = function(){ if (finished) return; finished = true; stopClip(); closeModal(); if (then) setTimeout(then, 150); };
    showModal(ch.title + ' · clip', '<video id="ctDbClipVideo" src="' + src + '" playsinline controls autoplay preload="auto" style="width:100%;border-radius:8px;background:#000;"></video><div style="font-size:.74rem;opacity:.7;margin-top:6px;">If there is no sound, tap the video once.</div>', [{ text: '⏭ Continue', action: done }]);
    setTimeout(function(){
      const v = document.getElementById('ctDbClipVideo'); if (!v) return;
      v.addEventListener('error', done); v.addEventListener('ended', function(){ const b = document.querySelector('#modalButtons button'); if (b) b.textContent = '📖 Continue to the chapter'; });
      const p = v.play(); if (p && p.catch) p.catch(function(){ v.muted = true; v.play().catch(function(){}); });
    }, 50);
  }
  window.ctDaybreakClip = function(id){ const ch = byId(id); if (ch && CLIPS[id]) playClip(ch, function(){}); };
  // the first reading of a chapter with a clip plays the clip first
  function openScene(ch){
    const st = S();
    if (CLIPS[ch.id] && !AFTER[ch.id] && !read(ch.id) && !(st.clips && st.clips[ch.id])) {
      st.clips = st.clips || {}; st.clips[ch.id] = true; if (typeof saveGameQuiet === 'function') saveGameQuiet();
      playClip(ch, function(){ showScene(ch); }); return;
    }
    showScene(ch);
  }
  function showScene(ch){
    const done = read(ch.id), st = S();
    showModal(ch.title, '<div style="font-size:.78rem;opacity:.75;margin-bottom:8px;">' + esc(ch.where) + '</div>' + sceneHtml(ch, ctx && ctx.extras), (ch.noArt ? [] : [{ text: '🖼️ View comic', action: function(){ if (typeof openComicImage === 'function') openComicImage(comicPath(ch.id)); } }]).concat(CLIPS[ch.id] && (!AFTER[ch.id] || done) ? [{ text: '▶ Watch clip', action: function(){ closeModal(); setTimeout(function(){ playClip(ch, function(){ showScene(ch); }); }, 150); } }] : []).concat([{ text: done ? 'Close' : 'Continue', action: function(){
      closeModal();
      if (!done) { st.seen[ch.id] = true; if (typeof saveGameQuiet === 'function') saveGameQuiet(); setTimeout(function(){ openObjectiveAfterClip(ch); }, 250); }
    } }]));
  }
  // a clip that closes the chapter plays once, just before the objective (a fight chapter plays it after the win, from daybreakResumeChapter)
  function openObjectiveAfterClip(ch){
    const st = S();
    if (CLIPS[ch.id] && AFTER[ch.id] && !(st.clips && st.clips[ch.id]) && (!ch.fight || st.fights[ch.id])) {
      st.clips = st.clips || {}; st.clips[ch.id] = true; if (typeof saveGameQuiet === 'function') saveGameQuiet();
      playClip(ch, function(){ openObjective(ch.id); }); return;
    }
    openObjective(ch.id);
  }
  function openObjective(id, resultText){
    const ch = byId(id); if (!ch) return;
    const st = S(), checked = !!st.checked[id], fought = !!st.fights[id];
    let html = '<div style="font-size:.78rem;opacity:.75;margin-bottom:8px;">' + esc(ch.where) + '</div>' +
      (checked || fought ? '' : '<div style="margin-bottom:8px;"><strong>Purpose</strong><br>' + esc(ch.focus) + '</div>') +
      '<div><strong>Objective</strong><br>' + esc(ch.objective) + '</div>';
    if (ch.fight && fought) html += '<div style="margin-top:10px;color:var(--success);">✓ Victory. The way is clear.</div><div style="margin-top:10px;"><strong>Result</strong><br>' + esc(ch.result) + '</div>';
    if (!ch.choices && !ch.fight) html += '<div style="margin-top:10px;"><strong>Result</strong><br>' + esc(ch.result) + '</div>';
    if (checked) html += '<div style="margin-top:10px;"><strong>Result</strong><br>' + esc(resultText || ch.choices[st.choice[id]][1] + ' ' + ch.result) + '</div>';
    else if (ch.choices) html += '<div style="margin-top:10px;font-size:.84rem;opacity:.85;">Choose how to do it. Each choice has its own result.</div>';
    if (ch.fight && !fought) html += '<div style="margin-top:10px;font-size:.84rem;opacity:.85;">' + esc(ch.fight.text) + '</div>';
    const buttons = []; let canContinue = true;
    if (ch.fight && !fought) {
      canContinue = false;
      buttons.push({ text: ch.fight.label, action: function(){ closeModal(); startStoryFight(ch); } });
    } else if (ch.choices && !checked) {
      canContinue = false;
      ch.choices.forEach(function(c, i){ buttons.push({ text: c[0], action: function(){ choose(ch, i); } }); });
    }
    buttons.push({ text: 'Continue', action: function(){ closeModal(); complete(ch); } });
    showModal('Objective · ' + ch.title, html, buttons);
    if (!canContinue) { const b = document.querySelectorAll('#modalButtons button'); const last = b[b.length - 1]; if (last) { last.disabled = true; last.style.opacity = '.45'; } }
  }
  window.daybreakResumeChapter = function(id){ try { const st = S(); if (!read(id) && st.seen[id]) { const ch = byId(id); if (ch) openObjectiveAfterClip(ch); else openObjective(id); } } catch (e) {} };
  function applyEffect(e){
    if (!e) return;
    if (e.mood && typeof window.addFairTideMood === 'function') window.addFairTideMood(e.mood);
    if (e.goods) Object.keys(e.goods).forEach(function(g){
      if (typeof GOODS === 'undefined' || !GOODS[g]) return;
      game.cargo = game.cargo || {}; game.cargo[g] = (game.cargo[g] || 0) + e.goods[g];
      game.cargoUsed = (game.cargoUsed || 0) + e.goods[g] * ((GOODS[g] && GOODS[g].weight) || 1);
    });
  }
  function choose(ch, i){
    const st = S(); if (st.checked[ch.id]) return;
    st.choice[ch.id] = i; st.checked[ch.id] = true;
    applyEffect(ch.choices[i][2]);
    if (typeof saveGameQuiet === 'function') saveGameQuiet();
    try { updateUI(); } catch (e) {}
    openObjective(ch.id);
  }
  function startStoryFight(ch){
    const st = S(), raid = window.getRaidById && window.getRaidById(ch.fight.raid);
    if (!raid) return;
    const lair = raid.lair;
    st.fightOpen = lair; window.__dbStoryChapter = ch.id;
    if (typeof window.enterRaid === 'function') window.enterRaid(raid.id);
  }
  window.daybreakStoryFightWon = function(raidId){
    const st = S(), id = window.__dbStoryChapter, ch = id ? byId(id) : null;
    if (!ch || !ch.fight || ch.fight.raid !== raidId) return false;
    st.fights[id] = true; st.fightOpen = null;
    if (typeof saveGameQuiet === 'function') saveGameQuiet();
    return true;
  };
  function complete(ch){
    const st = S();
    if (read(ch.id)) return;
    if ((ch.fight && !st.fights[ch.id]) || (ch.choices && !st.checked[ch.id])) return;
    st.read[ch.id] = true;
    try { gainStoryXP(XP); toast('📖 ' + ch.title + ' · +' + XP + ' Story XP', 3200); } catch (e) {}
    if (ch.chronicle && typeof window.recordChronicleEntry === 'function') window.recordChronicleEntry(ch.chronicle[0], ch.chronicle[1]);
    if (ch.after === 'cross') cross();
    if (ch.onRead) { try { onRead(ch.onRead, ch); } catch (e) { console.error('daybreak onRead', e); } }
    if (ch.id === 10) {
      try { game.cargo = game.cargo || {}; [['db_herbs', 3], ['lamp_oil', 3]].forEach(function(p){ if (GOODS[p[0]]) { game.cargo[p[0]] = (game.cargo[p[0]] || 0) + p[1]; game.cargoUsed = (game.cargoUsed || 0) + p[1] * (GOODS[p[0]].weight || 1); } }); } catch (e) {}
    }
    if (typeof saveGameQuiet === 'function') saveGameQuiet();
    if (ch.charts) { try { if (typeof window.notify === 'function') window.notify({ icon: '🗺️', title: 'A new place is charted', text: ch.charts, kind: 'info', duration: 5000 }); } catch (e) {} }
    if (typeof window.renderDaybreak === 'function') { try { window.renderDaybreak(); } catch (e) {} }
  }
  // Chapter 002: the crossing. The party was chosen before the scene; the ship arrives at the inlet and the lock begins.
  function cross(){
    const st = S(), extras = st.extras || [];
    try {
      if (typeof window.daybreakStartTrip === 'function') window.daybreakStartTrip(extras);
      st.crossed = true;
      game.veyrenCheckpoint = { location: game.location, day: game.day };
      game.location = 'db_silver_inlet';
      game.day = (game.day || 0) + 5;
      game.daybreakVisited = game.daybreakVisited || {}; game.daybreakVisited.db_silver_inlet = true;
      if (typeof generateMarketPrices === 'function') generateMarketPrices();
      document.querySelectorAll('.screen').forEach(function(s){ s.classList.remove('active'); });
      const ps = document.getElementById('portScreen'); if (ps) ps.classList.add('active');
      if (typeof updateUI === 'function') updateUI();
      if (typeof window.syncDaybreakNav === 'function') window.syncDaybreakNav();
      if (typeof window.notify === 'function') window.notify({ icon: '🌄', title: 'Aethon', text: 'The Lodestar is anchored in the Silver Inlet. The way back has gone quiet: the main campaign, Crimson Horizon and Veyren’s places are out of reach until the crew find a way home.', kind: 'info', duration: 8000 });
    } catch (e) { console.error('daybreak cross', e); }
  }
  window.ctDaybreakChapter = readChapter;

  // ---- the journal panel in the Daybreak tab ----
  function panel(){
    if (!window.daybreakOpen || !window.daybreakOpen()) return '';
    function row(ch){
      const done = read(ch.id), problem = why(ch), n = String(ch.id).padStart(3, '0');
      let act;
      if (done) act = '<button class="btn btn-small" onclick="ctDaybreakChapter(' + ch.id + ')">↺ Replay</button> ' + (ch.noArt ? '' : '<button class="btn btn-small" onclick="openComicImage(\'' + comicPath(ch.id) + '\')">🖼️ View comic</button>') + (CLIPS[ch.id] ? ' <button class="btn btn-small" onclick="ctDaybreakClip(' + ch.id + ')">▶ Watch clip</button>' : '');
      else if (!problem) act = '<button class="btn btn-small btn-success" onclick="ctDaybreakChapter(' + ch.id + ')">📖 Read Chapter</button>';
      else if (ch.id > 1 && !read(ch.id - 1)) act = '<span style="font-size:.72rem;opacity:.7;">🔒 Read the chapter before it first.</span>';
      else if (levelShort(ch)) act = '<span style="font-size:.74rem;opacity:.75;">🔒 ' + esc(levelText(ch)) + '</span>';
      else if (game.location !== ch.place && isDb(ch.place) && placeOpen(ch.place) && !seamBlocked(ch.place)) act = '<button class="btn btn-small btn-magic" onclick="sailTo(\'' + ch.place + '\')">⛵ Sail to ' + esc(placeName(ch.place)) + '</button>';
      else act = '<span style="font-size:.74rem;opacity:.75;">' + esc(problem) + '</span>';
      return '<article class="quest-item ' + (done ? 'completed' : (!problem ? 'active' : '')) + '"><strong>' + n + ' · ' + esc(ch.title) + '</strong>' + (done ? '' : ' <span class="story-chip">Lv. ' + chapterLevel(ch.id) + '</span>') + '<br><span style="font-size:.74rem;opacity:.7;">' + esc(ch.where) + '</span><br>' +
        '<span style="font-size:.82rem;opacity:.85;">' + esc(ch.focus) + '</span><div class="story-actions" style="margin-top:4px;">' + act + '</div></article>';
    }
    function secondNotes(){
      if (!read(151)) return '';
      const li = function(t){ return '<li style="margin:2px 0;">' + t + '</li>'; }, out = [];
      window.daybreakStoryCompanions().forEach(function(c){ out.push(li('<strong>' + esc(c.name) + '</strong>: ' + esc(c.note) + '.')); });
      const ph = window.daybreakPhoneState();
      if (ph !== 'none') out.push(li('📱 <strong>Daybreak San’s recovered phone</strong>: ' + { found: 'found, not to be opened or tested without her consent', repair: 'with Jorvin for repair', charged: 'repaired and started once', nosignal: 'works on its own saved photographs and messages. No service, no calls, no messages from anywhere. It stays with her; it is not in the crew’s hold' }[ph] + '.'));
      if (read(158)) out.push(li('🚐 <strong>Zul’s transport</strong>: registered. He knows the roads and the safe staging points, but he does not open a locked place or skip a danger. The places the journal has charted are open from where they were.'));
      if (read(162)) out.push(li('🕯️ <strong>The Mended Sanctum</strong>: a safe place to rest in the Unbroken Vale.'));
      if (read(171)) out.push(li('🌿 <strong>The twins on the frontier and across the seam</strong>: they stay at the Mended Grove under designated adult supervision, away from The Thinning, the frontier fights, the seam and Liang’s world.'));
      if (read(173)) out.push(li('🛡️ <strong>The frontier watch</strong>: a supported watch at The Held Line' + (read(177) ? ', shared watch routes between the two groups, and Iris’s local watch at the Farthest Kindling. Nothing here is required to move on.' : '.')));
      if (read(175)) out.push(li('🦊 <strong>Daybreak Iris and Ash</strong>: the original Daybreak scout and her fox, met at the Farthest Kindling. They are not the Iris and Ash of the Crimson Tide crew.'));
      if (read(180)) out.push(li('🐇 <strong>Daybreak KW Liang</strong>' + (read(182) ? ', a member of the Daybreak party since Chapter 182 (a temporary ally in the larger fights, never in your crew)' : ', met at the frontier seam') + '. He is not the KW Liang of the Crimson Tide crew, and his rabbits are not Snowball.'));
      if (read(184)) out.push(li('🌀 <strong>The controlled seam</strong>: open at the Mended Grove, with the way back confirmed. It is separate from Voyage and from the Vision Machine. Use the seam card in the Daybreak tab to cross and return.'));
      if (read(187)) out.push(li('🐇 <strong>The Last Warren</strong>: a refuge with a safe checkpoint, reached through the seam' + (window.daybreakWarrenShutdown() ? '. The obsolete emergency directive has been cancelled (once). The city is not destroyed and not instantly restored: what the Bunnies do next is theirs to decide.' : '.')));
      if (read(191)) out.push(li('🌫️ <strong>The still-forming world</strong>: reached through the controlled seam with the way back checked, and left the same way. The twins stay at the staging point on the Aethon side.'));
      if (read(193)) out.push(li('🏛️ <strong>The Architect’s drafting process</strong> survived its maker. It was the Daybreak party’s Architect, not one the Crimson Tide met.' + (read(194) ? ' The <strong>familiar door</strong> is recorded as unverified' + (read(199) ? ' and left deliberately closed: recognition is not certainty.' : ', and not opened.') : '')));
      if (read(196)) out.push(li('🌫️ <strong>An Unwritten Thing</strong> was not destroyed: it settled into a place of its own, and the site stays as it chose to be.'));
      if (read(201)) out.push(li('🔬 <strong>The Ashgrove Circle</strong>: friendly contact, with their approved field notes copied' + (read(203) ? ', and the ledger of what their one stable door really cost.' : '.')));
      if (read(204)) out.push(li('🗝️ <strong>The complete Index</strong>: recovered with its last warning (a door can be possible to draw without being safe to use). Nothing in it is unlocked by having it.'));
      if (read(209)) out.push(li('🛤️ <strong>The Roadwarden method</strong>: preparation, verification and retreat. It opens one verified route, the Library, and nothing more. It does not replace Voyage or the Vision Machine.'));
      if (read(210)) out.push(li('📚 <strong>The Library</strong>: a research hub, kept by Renn Evergreen (an alchemist and archivist, not DCT Renn). ' + (read(212) ? 'Three tracks are kept apart: the structure of boundaries (Daybreak San), the energy that sustains them (Mezstorm) and safe passage (Daybreak Eliz). ' : '') + (read(214) ? 'The first joint trial was inconclusive. ' : '') + 'No route home has been found, and none is promised.'));
      if (read(216)) out.push(li('🐈 <strong>Soel’s waystation</strong>: a quiet world beyond the Library, reached by a verified route' + (read(229) ? ', kept by Tamsin, who knows Daybreak Soel and does not pretend to know the other Soel.' : '.') + ' The twins visit only the verified garden, with adults.'));
      if (read(221)) out.push(li('🏡 <strong>A third couple, glimpsed</strong>: unresolved, not entered, not named, and not on any map.'));
      if (read(223)) out.push(li('🔮 <strong>The Vision Machine’s historical view</strong>: ' + (read(224) ? 'calibrated once on the earlier repair of Daybreak San’s phone. ' : 'being prepared. ') + 'Observation only: it cannot change anything, carry anyone or anything, or send a message. Further viewings are not part of the journal yet.'));
      if (read(225)) out.push(li('🩺 <strong>Daybreak Jovie</strong>: ' + (read(227) ? 'a non-controllable support in the Guild Hall’s medical area, with Dr AA. ' : 'reunited with the Daybreak couple. ') + 'She is not the Jovie of the Crimson Tide.'));
      if (read(252)) out.push(li('⚓ <strong>The Daybreak guild’s ship</strong>: built by Bren in four stages (the Hull, the Rigging, the Fittings, Ready to Sail). It belongs to the host guild and is separate from the Crimson Tide and the Lodestar; the DCT visitors advise and do not command it, and nothing came from your hold. The children stay in supervised staging.'));
      if (read(253)) out.push(li('🌆 <strong>The mirror ports</strong>: echoes of an earlier world in Aethon’s waters. They are living places, not routes to Earth, and a repeated name proves nothing about any DCT region.'));
      if (read(254)) out.push(li('🧭 <strong>The naval crew</strong>: Parco Molo (navigator), Bapoleon Nonaparte (strategist), Zheng He (quartermaster) and Sinbad (storyteller), with Bren and Ferris. They are the Daybreak guild’s own people and are not in your party. Each port’s own story is still to come.'));
      if (read(258)) out.push(li('📦 <strong>The relief voyage</strong>: delivered once, after a chase that nobody fought. It gave no loot, kill or ship reward.'));
      if (read(261)) out.push(li('🏮 <strong>Shui Gui and Wen</strong>: remembered, and at peace. It was a remembrance and not an exorcism.'));
      if (read(264)) out.push(li('🫖 <strong>The Bangkok teapot</strong>: aboard the Daybreak ship as a narrative resident. It is not a companion or an item.'));
      if (read(267)) out.push(li('🧭 <strong>Parco’s charts</strong>: one hand across many maps. Who he is stays unresolved.'));
      if (read(272)) out.push(li('🌀 <strong>Daybreak San’s sibling</strong>' + (read(280) ? ': after the working in the Library, the same person, with one record, is Mez again, and the years lived as Mezstorm are part of that life and were never a mistake. It was private to them. It unlocks no route, no spell and nothing for anyone else, and your own Mez is a different person and is untouched. Re-reading any chapter changes nothing and never repeats the working.' + (read(283) ? ' The arc is closed.' : '') : ': a private matter that was theirs alone to decide.')));
      if (read(285)) out.push(li('🏴 <strong>The Wraithtide</strong>: the sail from the relief voyage belongs to Captain Marisol Kade, a stranded outsider whose own world and way out are unknown.' + (read(286) ? ' The ships parted with no victory, no kill, no cargo and no ship taken. She stays her own captain.' : ' A parley is the way ahead, and there is nothing to fight.')));
      if (read(289)) out.push(li('🦊 <strong>Huli Jing</strong>: a fox spirit in mirror Singapore who now deals openly with the merchants and crew who took part in the contest. It is a fair trade and nothing more, with no discount, no pet and no recruit, and nothing changes in your hold.'));
      if (read(292)) out.push(li('🏚️ <strong>The Batavia waterfront</strong>: the figure’s interrupted passage was completed with the community and the disturbance is settled. It was not a kill, it names no destination and it opens no route to Earth.'));
      if (read(295)) out.push(li('⛰️ <strong>The Wangliang of the Hanoi hills</strong>: an old presence that needed no rescue. The visit was peaceful and nothing was collected, defeated or gained. The clearing is a friendly place to rest.'));
      if (read(298)) out.push(li('🍚 <strong>The Egui of Manila</strong>: remembered the one meal it longed for, and the market’s trouble is over. It was a story offering: nothing was taken from your provisions, and it is no recipe and no way to control spirits.'));
      if (read(301)) out.push(li('❄️ <strong>Bapoleon’s winter crossing</strong>: a private account he chose to share, and the reason for his caution. It changes nothing about his role, stats or skills.'));
      if (read(304)) out.push(li('🌊 <strong>The rescue of the Wraithtide</strong>: the creature was driven off and both ships stayed afloat. Nothing was sunk or captured, no ship or crew was gained, and what the creature was is unknown. Captain Kade told the crew, by her own choice, how a storm took her into the mirror sea and closed behind her. The Wraithtide is damaged and her own, and she has made no promise to anyone.'));
      if (read(307)) out.push(li('🏛️ <strong>Daybreak San’s wraith</strong>: a private, quiet scene that was hers alone, answered in her own words. Nothing was fought or forgotten, the Hall is as it was, and what she shares, and with whom, is her decision.'));
      if (read(308)) out.push(li('📡 <strong>The Farspeaker</strong>: an ancient device meant to carry a signal across a gap, found through the Library’s oldest margins' + (read(309) ? ', recovered damaged from a sealed chamber' : '') + (read(310) ? ', and tested once, carefully, catching one fragment nobody could identify' : '') + '. It is its own device, apart from the Vision Machine, the phone, the letters, the Horizon Engine and the Lodestar. ' + (read(316) ? 'Daybreak San has spoken with her mother once, briefly, and what was said is hers. The connection is rare and cannot be relied on, with no interval to count on. It is no call and no route, it carries nothing, and no destination is confirmed. Family news still goes by ordinary letter.' : read(315) ? 'Daybreak San has spoken with her mother, briefly. What was said is hers.' : read(314) ? 'Daybreak San recognised a familiar voice in it, though no words were clear.' : 'It is no conversation yet, and no route and no confirmed destination.')));
      if (read(313)) out.push(li('🗂️ <strong>Kade’s storm dossier</strong>: a research record of its own, shared by her choice, with Renn Evergreen and the visitors. It is unresolved. It opens no route home and no alliance, her crossing is not shown to be the same as yours, and the Wraithtide stays hers.'));
      if (read(317)) out.push(li('🗺️ <strong>Four kinds of distance</strong>: verified travel, ordinary letters, observation and the Farspeaker are kept apart. One brief exchange is not an address book, and none of it says how to reach anyone’s original home.'));
      if (read(324)) out.push(li('📦 <strong>The packets</strong>: a research packet and a separate family letter were carried by the known route and delivered once. Neither went through the Farspeaker, and no new route was opened.'));
      if (read(326)) out.push(li('⚓ <strong>The harbour comparison</strong>: Kade’s older notes were held against a harbour the guild already knows. A difference in direction was recorded and it is not proof of an opening between worlds.'));
      if (read(328)) out.push(li('⚓ <strong>The mooring point</strong>: the creature was driven off and not chased, and the waterfront can load ships again. It is not tied to Kade’s storm or to anything else. No ship, recruit or world came of it.'));
      if (read(290)) out.push(li('🏚️ <strong>Mirror Batavia</strong>: a jiangshi was sighted in the warehouse district, and the investigation is open. Nothing is explained, defeated or cleared.'));
      if (read(270)) out.push(li('🌊 <strong>The provisional water connection</strong>: the creek, the drowned world, Kai, Soel and the mirror sea may be linked, and nobody knows how. It is not a route to Earth and not a way to travel.'));
      if (read(233)) out.push(li('🩺 <strong>Daybreak San’s news</strong>: confirmed by Jovie and shared only with the people she chose. It is Daybreak San and Joel’s story, and is not Captain San’s or Aethon’s Codex couple’s. The twins are never in the medical care or the labour.'));
      if (read(240)) out.push(li('👶 <strong>Daybreak San and Joel’s son</strong>' + (read(244) ? ', <strong>Kai</strong>: one child, theirs alone, and not a third DCT child. ' : ', born healthy and ordinary. ') + (read(243) ? 'He grew to a toddler’s size in one night, and nobody claims to know why. ' : '') + (read(245) ? 'He is sensitive to presences others cannot see' + (read(246) ? ' and calmed a frightened spirit once' : '') + '. ' : '') + 'He is a child first: not a combatant, not a recruit and not a tool.'));
      if (read(247)) out.push(li('🌊 <strong>Years in the Daybreak account</strong>: the visitors’ own time is not established, and the main campaign’s calendar is untouched.'));
      if (read(248)) out.push(li('🌊 <strong>The Drowned World</strong>: a protected observation point, reached by an adult-led route with a way back. A presence there did not attack' + (read(249) ? ', and Kai says the water was once clean, and was the same water as the creek’s: a single story revelation, not an item or an effect' : '') + '. The region is not cleared, nothing was defeated, and the twins stay away.'));
      if (read(230)) out.push(li('🌲 <strong>Where the Water Runs Clear</strong>: an ordinary creek and an ordinary night. Nothing more is recorded.'));
      if (window.daybreakNewSignal()) out.push(li('📡 <strong>A new response at the seam</strong>: observed only. Nothing has been entered, named or opened.'));
      if (read(166) && !read(168)) out.push(li('🐲 <strong>Varel’s request</strong>: a Horizon Splinter (Skarrowyn) and an Unmended Thread (Nyxathorne), from the Dragon Hunt. ' + (window.daybreakHorizonSplinter && window.daybreakHorizonSplinter() ? '✓ Splinter' : 'Splinter not yet') + ' · ' + (window.daybreakUnmendedThread && window.daybreakUnmendedThread() ? '✓ Thread' : 'Thread not yet') + '.'));
      const vm = window.daybreakVisionMachine();
      if (vm.built) out.push(li('🔮 <strong>The Vision Machine</strong> (Mended Grove): built once; the Splinter and the Thread are used. Two views are recorded: Daybreak San’s home' + (vm.views.fairTide ? ' and Fair Tide' : '') + '. It is a window only: no travel, no messages, no conversation. Further viewings are not part of the journal yet.'));
      return '<details style="margin-top:6px;"><summary style="cursor:pointer;font-size:.8rem;opacity:.85;">The second expedition: companions and records</summary><ul style="font-size:.78rem;opacity:.9;margin:6px 0 0;padding-left:18px;line-height:1.45;">' + out.join('') + '</ul></details>';
    }
    const readN = CHAPTERS.filter(function(c){ return read(c.id); }).length;
    const next = CHAPTERS.find(function(c){ return !read(c.id); });
    return '<div class="panel" style="margin-top:10px;"><div class="panel-title">📖 When Daybreak meets Crimson Tide <span style="font-size:.74rem;opacity:.7;font-weight:400;">· ' + readN + ' of ' + CHAPTERS.length + ' read</span></div>' +
      '<div style="font-size:.76rem;opacity:.75;margin-bottom:6px;">The crew’s own version of Aethon. Each chapter charts the next place. ' + (read(150) ? 'The first expedition is complete, and Aethon stays open to return to.' : 'More chapters are on the way.') + '</div>' +
      (next ? '<div style="font-size:.74rem;opacity:.75;margin-bottom:2px;">Next chapter</div>' + row(next) : '<div style="font-size:.84rem;margin-bottom:6px;">' + (read(330) ? '✓ Part IX of the second expedition, Across the Distance, is read. The letters, the routes and the research all stay open, and Aethon stays open to return to.' : read(310) ? '✓ Part VIII of the second expedition, The Things That Answer, is read. One fragment is only a beginning, and Aethon stays open to return to.' : read(290) ? '✓ Part VII of the second expedition, Whatever Shape We Take, is read. Batavia is only begun, and Aethon stays open to return to.' : read(270) ? '✓ Part VI of the second expedition, The Same Current, is read. It is not the end of the story, and Aethon stays open to return to.' : read(250) ? '✓ Part V of the second expedition, The Child Who Listens, is read. It closes a family milestone and not the story, and Aethon stays open to return to.' : read(230) ? '✓ Part IV of the second expedition, The Things We Choose to Keep, is read. It ends at an ordinary creek, and more is on the way. Aethon stays open to return to.' : read(210) ? '✓ Part III of the second expedition, A Door Opened on Purpose, is read, and the Library is open. More is on the way, and Aethon stays open to return to.' : read(190) ? '✓ Part II of the second expedition, The Roads That Held, is read. More is on the way, and Aethon stays open to return to.' : read(170) ? '✓ Part I of the second expedition, The Window Between Worlds, is read. More is on the way, and Aethon stays open to return to.' : read(150) ? '✓ The first expedition is complete. The Bridge and Crimson Horizon continue as they were, and Aethon stays open to return to.' : '✓ Every chapter so far is read. More are on the way.') + '</div>') +
      secondNotes() +
      '<details style="margin-top:6px;"><summary style="cursor:pointer;font-size:.8rem;opacity:.85;">Who is in the comics</summary><img src="assets/daybreak/cast.webp" alt="Character reference: San, Joel, Aisyah, Eliz, Senedra, Renn, Erynn, Zaki and Soel" style="width:100%;border-radius:10px;margin-top:6px;display:block;" loading="lazy"><div style="font-size:.74rem;opacity:.75;margin-top:4px;">The comic pages draw this crew. In the game your own party sails; these are the suggested defaults.</div></details>' +
      '<details style="margin-top:6px;"><summary style="cursor:pointer;font-size:.8rem;opacity:.85;">All chapters</summary>' + CHAPTERS.map(row).join('') + '</details></div>';
  }
  const oldRender = window.renderDaybreak;
  window.renderDaybreak = function(){
    const r = oldRender ? oldRender.apply(this, arguments) : undefined;
    try { const el = document.getElementById('daybreakContent'); const p = panel(); if (el && p) { const d = el.querySelector('details'); if (d) d.insertAdjacentHTML('beforebegin', p); else el.insertAdjacentHTML('afterbegin', p); } } catch (e) { console.error('daybreak journal', e); }
    return r;
  };

  // The first chapter is an event at Fair Tide, not a button.
  let nudged = false;
  const oldGo = window.goScreen;
  window.goScreen = function(name){
    const r = oldGo.apply(this, arguments);
    try {
      if (name === 'port' && !nudged && game.location === 'fair_tide' && window.daybreakOpen && window.daybreakOpen() && !read(1)) {
        nudged = true;
        if (typeof window.notify === 'function') window.notify({ icon: '🛡️', title: 'Something in the hold', text: 'A thread of light is moving along an old shield aboard the Lodestar. See the Daybreak tab.', kind: 'info', duration: 7000 });
      }
    } catch (e) {}
    return r;
  };
})();
