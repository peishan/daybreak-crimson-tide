(function(){
  // -------------------------------------------------------------------
  // WHEN DAYBREAK MEETS CRIMSON TIDE: the Daybreak journal for the DCT crew (chapters 001 onward).
  //
  // The crossing is a story, not a button. Chapters 001-002 are read at Fair Tide once the crew own (or have outgrown) the Lodestar and reach Level 700;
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
  const GATES = { db_silver_inlet: 2, db_whispering_woods: 3, db_cursed_catacombs: 4, db_frostspire_ruins: 10, db_abyssal_depths: 16, db_starlight_spire: 22, db_the_astral_maelstrom: 27 };
  // boss lair id -> the chapter that must be read before the area boss can be fought from the Daybreak tab
  const BOSS_GATES = { db_whispering_woods: 4, db_cursed_catacombs: 9, db_abyssal_depths: 22 };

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
      chronicle: ['The Astral Devourer takes the edges off the far slope, and the crew fall back to the marked post.', '🌌'] }
  ];
  window.DAYBREAK_CHAPTERS = CHAPTERS;
  const byId = function(id){ return CHAPTERS.find(function(c){ return c.id === id; }); };
  // The comic page for a chapter (art is supplied later by the author; a missing page just says it is not ready yet).
  const comicPath = function(id){ return 'assets/comics/daybreak/ch' + String(id).padStart(3, '0') + '.webp'; };
  window.daybreakComicPath = comicPath;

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
    return !!g && read(g);
  }
  window.daybreakPlaceOpen = placeOpen;
  window.daybreakPlaceHint = function(id){
    const g = GATES[id];
    if (g) { const c = byId(g - 1) || byId(g); return 'Opens as the journal charts it (chapter ' + String(g).padStart(3, '0') + ').'; }
    return 'Not yet charted. The journal has not reached it.';
  };
  window.daybreakBossOpen = function(lairId){
    const st = S(); if (st.legacy === 'all') return true;
    const g = BOSS_GATES[lairId];
    if (st.fightOpen === lairId) return true;
    if (st.legacy === 'visited' && game.daybreakVisited && game.daybreakVisited[lairId] && !g) return true;
    return !!g && read(g);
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
  function why(ch){
    if (read(ch.id)) return '';
    if (typeof window.daybreakOpen === 'function' && !window.daybreakOpen()) return 'The Daybreak crossing needs the Lodestar and Level 700.';
    if (ch.id > 1 && !read(ch.id - 1)) return 'Read chapter ' + String(ch.id - 1).padStart(3, '0') + ' first.';
    if (game.location !== ch.place) return 'Be at ' + placeName(ch.place) + ' to read this chapter.';
    return '';
  }
  function placeName(id){ try { const p = PORTS.find(function(x){ return x.id === id; }); return p ? p.name : id; } catch (e) { return id; } }
  window.daybreakChapterWhy = why;

  // ---- reading ----
  let ctx = null;   // { extras } for the chapter being read
  function readChapter(id){
    const ch = byId(id); if (!ch) return;
    const done = read(id), problem = why(ch);
    if (problem && !done) { if (typeof toast === 'function') toast('📖 ' + problem, 3600); return; }
    if (ch.chooseParty && !done && !S().seen[id]) {
      if (typeof window.daybreakChoose !== 'function') return;
      window.daybreakChoose({ title: '⛵ Who crosses with the shield?', ok: '📖 Read the chapter', crossing: true }, function(extras){ S().extras = extras.slice(); ctx = { id: id, extras: extras }; showScene(ch); });
      return;
    }
    ctx = { id: id, extras: ch.chooseParty ? S().extras : null };
    showScene(ch);
  }
  function showScene(ch){
    const done = read(ch.id), st = S();
    showModal(ch.title, '<div style="font-size:.78rem;opacity:.75;margin-bottom:8px;">' + esc(ch.where) + '</div>' + sceneHtml(ch, ctx && ctx.extras), [{ text: '🖼️ View comic', action: function(){ if (typeof openComicImage === 'function') openComicImage(comicPath(ch.id)); } }, { text: done ? 'Close' : 'Continue', action: function(){
      closeModal();
      if (!done) { st.seen[ch.id] = true; if (typeof saveGameQuiet === 'function') saveGameQuiet(); setTimeout(function(){ openObjective(ch.id); }, 250); }
    } }]);
  }
  function openObjective(id, resultText){
    const ch = byId(id); if (!ch) return;
    const st = S(), checked = !!st.checked[id], fought = !!st.fights[id];
    let html = '<div style="font-size:.78rem;opacity:.75;margin-bottom:8px;">' + esc(ch.where) + '</div>' +
      (checked || fought ? '' : '<div style="margin-bottom:8px;"><strong>Purpose</strong><br>' + esc(ch.focus) + '</div>') +
      '<div><strong>Objective</strong><br>' + esc(ch.objective) + '</div>';
    if (ch.fight && fought) html += '<div style="margin-top:10px;color:var(--success);">✓ Victory. The way is clear.</div><div style="margin-top:10px;"><strong>Result</strong><br>' + esc(ch.result) + '</div>';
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
  window.daybreakResumeChapter = function(id){ try { const st = S(); if (!read(id) && st.seen[id]) openObjective(id); } catch (e) {} };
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
      if (done) act = '<button class="btn btn-small" onclick="ctDaybreakChapter(' + ch.id + ')">↺ Replay</button> <button class="btn btn-small" onclick="openComicImage(\'' + comicPath(ch.id) + '\')">🖼️ View comic</button>';
      else if (!problem) act = '<button class="btn btn-small btn-success" onclick="ctDaybreakChapter(' + ch.id + ')">📖 Read Chapter</button>';
      else if (ch.id > 1 && !read(ch.id - 1)) act = '<span style="font-size:.72rem;opacity:.7;">🔒 Read the chapter before it first.</span>';
      else if (game.location !== ch.place && isDb(ch.place) && placeOpen(ch.place)) act = '<button class="btn btn-small btn-magic" onclick="sailTo(\'' + ch.place + '\')">⛵ Sail to ' + esc(placeName(ch.place)) + '</button>';
      else act = '<span style="font-size:.74rem;opacity:.75;">' + esc(problem) + '</span>';
      return '<article class="quest-item ' + (done ? 'completed' : (!problem ? 'active' : '')) + '"><strong>' + n + ' · ' + esc(ch.title) + '</strong><br><span style="font-size:.74rem;opacity:.7;">' + esc(ch.where) + '</span><br>' +
        '<span style="font-size:.82rem;opacity:.85;">' + esc(ch.focus) + '</span><div class="story-actions" style="margin-top:4px;">' + act + '</div></article>';
    }
    const readN = CHAPTERS.filter(function(c){ return read(c.id); }).length;
    const next = CHAPTERS.find(function(c){ return !read(c.id); });
    return '<div class="panel" style="margin-top:10px;"><div class="panel-title">📖 When Daybreak meets Crimson Tide <span style="font-size:.74rem;opacity:.7;font-weight:400;">· ' + readN + ' of ' + CHAPTERS.length + ' read</span></div>' +
      '<div style="font-size:.76rem;opacity:.75;margin-bottom:6px;">The crew’s own version of Aethon. Each chapter charts the next place. More chapters are on the way.</div>' +
      (next ? '<div style="font-size:.74rem;opacity:.75;margin-bottom:2px;">Next chapter</div>' + row(next) : '<div style="font-size:.84rem;margin-bottom:6px;">✓ Every chapter so far is read. More are on the way.</div>') +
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
