// Generated from the Legends of Daybreak v2 zone data (region maps, locations, levels, loot) with DCT what-if scenes. See scripts/daybreak-crossover.js.
window.DAYBREAK_GOODS = {
 "db_herbs": {
  "name": "Aethon Herbs",
  "icon": "🌿",
  "basePrice": 30,
  "weight": 1,
  "category": "daybreak"
 },
 "db_seeds": {
  "name": "Verdant Seeds",
  "icon": "🌱",
  "basePrice": 46,
  "weight": 1,
  "category": "daybreak"
 },
 "db_ore": {
  "name": "Aethon Ore",
  "icon": "⛏️",
  "basePrice": 38,
  "weight": 1,
  "category": "daybreak"
 },
 "db_crystal": {
  "name": "Crystal Shards",
  "icon": "💎",
  "basePrice": 72,
  "weight": 1,
  "category": "daybreak"
 },
 "db_essence": {
  "name": "Planar Essence",
  "icon": "✨",
  "basePrice": 96,
  "weight": 1,
  "category": "daybreak"
 },
 "db_embers": {
  "name": "Ember Glass",
  "icon": "🔥",
  "basePrice": 62,
  "weight": 1,
  "category": "daybreak"
 },
 "db_frost": {
  "name": "Frostglass",
  "icon": "❄️",
  "basePrice": 62,
  "weight": 1,
  "category": "daybreak"
 },
 "db_storm": {
  "name": "Storm Cores",
  "icon": "⚡",
  "basePrice": 66,
  "weight": 1,
  "category": "daybreak"
 },
 "db_pearls": {
  "name": "Tidal Pearls",
  "icon": "🌊",
  "basePrice": 84,
  "weight": 1,
  "category": "daybreak"
 },
 "db_scale": {
  "name": "Dragon Scale",
  "icon": "🐉",
  "basePrice": 124,
  "weight": 1,
  "category": "daybreak"
 },
 "db_void": {
  "name": "Voidglass",
  "icon": "🌑",
  "basePrice": 104,
  "weight": 1,
  "category": "daybreak"
 },
 "db_relics": {
  "name": "Ruin Relics",
  "icon": "🏺",
  "basePrice": 52,
  "weight": 1,
  "category": "daybreak"
 },
 "db_ledgers": {
  "name": "Old Ledgers",
  "icon": "📒",
  "basePrice": 44,
  "weight": 1,
  "category": "daybreak"
 }
};
window.DAYBREAK_REGIONS = [
 {
  "id": "starting-lands",
  "name": "The Starting Lands",
  "map": "assets/daybreak/maps/starting-lands.webp",
  "levels": "Daybreak levels 1–9",
  "blurb": "Where Aethon begins: green country, old tombs and small dangers.",
  "locs": [
   {
    "id": "db_silver_inlet",
    "n": "The Silver Inlet",
    "x": 8,
    "y": 52,
    "lv": 1,
    "dg": 1,
    "goods": [
     "db_herbs",
     "db_pearls"
    ],
    "blurb": "A quiet inlet between wooded headlands, where the Lodestar first drops anchor.",
    "scene": "The Lodestar rides at anchor in water as still as a held breath. Pale grass runs down one bank almost to the tide line, and in the last light it takes on a silver cast that the hills have already lost. Joel rests a hand on the old shield and finds it cold. San looks back at the strip of water they came in by and does not say that it looks like any other water. The inlet is quiet in the way a doorway is quiet, and everything past it, she suspects, is not."
   },
   {
    "id": "db_whispering_woods",
    "n": "Whispering Woods",
    "x": 18,
    "y": 34,
    "lv": 1,
    "dg": 1,
    "goods": [
     "db_herbs",
     "db_relics"
    ],
    "blurb": "Mossy paths where goblins lurk.",
    "scene": "The inland road runs into woods that are green and very young. Moss swallows the sound of San’s boots. A goblin sentry in the ferns sees two travellers in sea-coats, a mate with a coil of line at his belt and a captain with a very level gaze, and decides, sensibly, to be elsewhere. Joel counts the rings on a fallen trunk and says it is older than any ship they have owned. San says the air smells like the first morning of something."
   },
   {
    "id": "db_cursed_catacombs",
    "n": "Cursed Catacombs",
    "x": 38,
    "y": 44,
    "lv": 2,
    "dg": 2,
    "goods": [
     "db_ore",
     "db_crystal"
    ],
    "blurb": "Ancient tombs filled with restless dead.",
    "scene": "The tombs are cold in a way that has nothing to do with weather. Joel keeps the lantern low, because the dead here are restless rather than cruel, and the sound of the old bones shifting is a sound he knows from the hold of a ship in a long swell. San reads the names cut over the doors by touch. Nobody has come to read them in a long time, and she says each one aloud, quietly, before they leave."
   },
   {
    "id": "db_crystal_caverns",
    "n": "Crystal Caverns",
    "x": 44,
    "y": 27,
    "lv": 3,
    "dg": 2,
    "goods": [
     "db_crystal",
     "db_herbs"
    ],
    "blurb": "Shimmering caves where crystal spiders weave.",
    "scene": "Silk the colour of dawn hangs between the crystals, and every strand rings faintly when the draught moves it. A spider the size of a cart-horse regards the two strangers from its web and does not move. San has traded with harder customers. She sets a small coil of rope on the stone as a courtesy, and the spider, after a long consideration, takes a single strand of silk and lays it beside it."
   },
   {
    "id": "db_ember_peak",
    "n": "Ember Peak",
    "x": 53,
    "y": 14,
    "lv": 4,
    "dg": 2,
    "goods": [
     "db_embers",
     "db_relics"
    ],
    "blurb": "Volcanic caves with fire elementals.",
    "scene": "The caves breathe warm, and the fire elementals drift through them like lanterns that have lost their keepers. Joel is the first to notice that they follow the sea-salt on his coat, curious, as if the smell of a distant ocean were a rumour of something cool. He holds out a hand. One settles on it, no heavier than a candle flame, and the two of them stand very still while the whole mountain seems to listen."
   },
   {
    "id": "db_stormhold",
    "n": "Stormhold",
    "x": 79,
    "y": 17,
    "lv": 5,
    "dg": 2,
    "goods": [
     "db_storm",
     "db_relics"
    ],
    "blurb": "A crumbling fortress lashed by eternal lightning.",
    "scene": "Lightning walks the broken battlements and never quite lands. San has felt weather like this at sea, and she knows the trick of it: you do not fight a storm, you find its rhythm and cross between the strokes. She counts, and Joel counts with her, and they run the open courtyard in the gap between two flashes, laughing like children, to the shelter of the gatehouse."
   },
   {
    "id": "db_frostspire_ruins",
    "n": "Frostspire Ruins",
    "x": 79,
    "y": 41,
    "lv": 6,
    "dg": 3,
    "goods": [
     "db_frost",
     "db_relics"
    ],
    "blurb": "Frozen castle of a fallen ice lord.",
    "scene": "The castle is still holding its last winter. A frozen knight stands at the foot of the stair with his sword half drawn, and the frost on his shoulders has grown into a small, fine garden. Joel takes off his coat and, after a moment’s thought, drapes it over the sleeping guard’s shoulders. It is a foolish thing to do. San says nothing, and adjusts the collar."
   },
   {
    "id": "db_sunken_temple",
    "n": "Sunken Temple",
    "x": 52,
    "y": 51,
    "lv": 7,
    "dg": 3,
    "goods": [
     "db_pearls",
     "db_relics"
    ],
    "blurb": "An underwater ruin swallowed by the sea.",
    "scene": "Joel has a great respect for the sea and a greater one for what it keeps. The temple stands in clear green water with its doors open, drowned sailors drifting past the columns in slow procession, and he finds, to his surprise, that they are not frightening at all. They are simply waiting for a harbor. San names the nearest the way one hails a ship, and the sailor turns, and bows, and goes on."
   },
   {
    "id": "db_abyssal_depths",
    "n": "Abyssal Depths",
    "x": 27,
    "y": 71,
    "lv": 8,
    "dg": 3,
    "goods": [
     "db_void",
     "db_relics"
    ],
    "blurb": "The void between worlds. Only the brave enter.",
    "scene": "There is no floor here, only the memory of one. The compass does not swing; it simply stops, as if the thing it points at were everywhere. San takes Joel’s hand, which she does not do often in front of anyone, and neither of them says that they are afraid. The dark leans in, curious. After a time it leans away, as one does from people who plainly have somewhere to be home to."
   },
   {
    "id": "db_dragon_s_maw",
    "n": "Dragon’s Maw",
    "x": 52,
    "y": 77,
    "lv": 9,
    "dg": 3,
    "goods": [
     "db_scale",
     "db_embers"
    ],
    "blurb": "The lair of an ancient dragon. Ash falls like snow.",
    "scene": "Ash comes down in slow grey flakes, and the great jaw of the mountain lies open above them. The dragon is not awake, or is pretending not to be. San has seen sleeping things before and has learned the rule of it: be loud enough to be no secret, and quiet enough to be no insult. She says good morning to the dark. A single, enormous, golden eye opens, regards them, and closes."
   },
   {
    "id": "db_serpent_s_coil",
    "n": "Serpent’s Coil",
    "x": 78,
    "y": 79,
    "lv": 9,
    "dg": 3,
    "goods": [
     "db_scale",
     "db_relics"
    ],
    "blurb": "A labyrinth of venomous tunnels where basilisks breed.",
    "scene": "The tunnels twist back on themselves like rope in a locker, and the air tastes of green. Joel marks every turning with chalk, an old sailor’s habit, and the basilisks, which are used to prey that panics, find the neat white arrows more unsettling than any weapon. They keep a respectful distance the whole way out."
   },
   {
    "id": "db_wayside_camp",
    "n": "The Wayside Camp",
    "x": 63,
    "y": 65,
    "lv": 9,
    "dg": 2,
    "goods": [
     "db_ore",
     "db_relics"
    ],
    "blurb": "A staffed camp on the carriers’ road, below a sealed survey door.",
    "scene": "The camp is a few tents, a cookfire and a board of route notes, kept by people who have spent years watching the road for what it might bring down. A carrier makes room on a bench without asking where the crew came from. Joel reads the pinned notes the way he reads a chart. San looks at the hillside, where a door has been sealed for longer than the camp has stood, and thinks that somebody once copied a star above a tower onto it so that someone, one day, would ask."
   },
   {
    "id": "db_the_woodland_trail",
    "n": "The Woodland Trail",
    "x": 19,
    "y": 50,
    "lv": 7,
    "dg": 1,
    "goods": [
     "db_herbs",
     "db_relics"
    ],
    "blurb": "A path that runs inland from a familiar road, recently cleared by local travellers.",
    "scene": "The trail leaves the old road at a fork and runs between wet trunks, and the ground is soft underfoot from the rain. Someone has cut back the brush this season, and the first fence along it is mended with fresh cord. Neither the crew’s charts nor Varel’s notes cover its full length, so the way ahead is mostly a matter of walking it."
   },
   {
    "id": "db_the_woodland_crossing",
    "n": "The Woodland Crossing",
    "x": 30,
    "y": 57,
    "lv": 9,
    "dg": 2,
    "goods": [
     "db_herbs",
     "db_seeds"
    ],
    "blurb": "An old river crossing used by woodcutters, pilgrims and people travelling between settlements.",
    "scene": "Stepping stones and a broken span cross a river that is louder than it looks, with a clearing on the higher bank where woodcutters, pilgrims and carriers stop to rest. A fallen branch is wedged against what is left of the supports, and the water finds its way around it."
   }
  ]
 },
 {
  "id": "arcane-ascent",
  "name": "The Arcane Ascent",
  "map": "assets/daybreak/maps/arcane-ascent.webp",
  "levels": "Daybreak levels 10–22",
  "blurb": "A tower of worlds stacked on top of one another.",
  "locs": [
   {
    "id": "db_starlight_spire",
    "n": "Starlight Spire",
    "x": 32,
    "y": 18,
    "lv": 10,
    "dg": 3,
    "goods": [
     "db_crystal",
     "db_relics"
    ],
    "blurb": "A tower that touches the sky. The final challenge.",
    "scene": "The tower climbs until the stars seem to be part of its masonry. San counts the stairs for the first hundred and then gives it up. At the top there is a landing open to the whole night, and Joel, who has navigated by these constellations all his life, finds that they are the wrong ones. They are older. He says so quietly, and San says that it is exactly what the compass promised."
   },
   {
    "id": "db_arcane_planar_tower",
    "n": "Arcane Planar Tower",
    "x": 32,
    "y": 27,
    "lv": 11,
    "dg": 3,
    "goods": [
     "db_essence",
     "db_crystal"
    ],
    "blurb": "A spire torn between dimensions.",
    "scene": "Gravity changes its mind from floor to floor. On one landing the stairs run up the wall, and on the next a flock of paper cranes drifts past, folded from pages in a language that is almost, but not quite, one the crew knows. Joel secures the line to the Lodestar’s boat-hook around his waist and San’s, and they go up together, tied, like climbers in a gale."
   },
   {
    "id": "db_the_shattered_veil",
    "n": "The Shattered Veil",
    "x": 32,
    "y": 38,
    "lv": 12,
    "dg": 3,
    "goods": [
     "db_essence",
     "db_crystal"
    ],
    "blurb": "Reality tears at the seams.",
    "scene": "Pieces of dead worlds hang in the silence, each in its own small light: a window, a teacup, a stretch of a road that ends in midair. San takes a tea-stained cup from the air and turns it over. The mark of the maker is on its base, and it is no mark she knows. She puts it back where it was, with care, because somebody once drank from it and was glad."
   },
   {
    "id": "db_emberfall_dimension",
    "n": "Emberfall Dimension",
    "x": 32,
    "y": 48,
    "lv": 13,
    "dg": 3,
    "goods": [
     "db_embers",
     "db_relics"
    ],
    "blurb": "A realm where gravity pulls downward into an infinite inferno.",
    "scene": "The ash rains upward and the heat comes from below, and Joel, who has stood a watch in the Doldrums, has never in his life been so grateful for a good hat. They walk the one cooled ledge between two glowing seas, and San tells him, shouting over the roar, that this is the kind of place that makes a ship’s galley seem restful."
   },
   {
    "id": "db_frostbound_eternity",
    "n": "Frostbound Eternity",
    "x": 32,
    "y": 58,
    "lv": 14,
    "dg": 3,
    "goods": [
     "db_frost",
     "db_relics"
    ],
    "blurb": "Time itself freezes here.",
    "scene": "Each snowflake holds a frozen moment, and San, against her better judgement, looks into one. A child is laughing on a quay. It is not her child, and it is not her quay, and it will never stop laughing, and the flake is no bigger than a thumbnail. She closes her hand carefully around it, and then opens it, and lets the cold air take it away, back to wherever the moment lives."
   },
   {
    "id": "db_stormcaller_s_cradle",
    "n": "Stormcaller’s Cradle",
    "x": 32,
    "y": 70,
    "lv": 15,
    "dg": 3,
    "goods": [
     "db_storm",
     "db_relics"
    ],
    "blurb": "Lightning births new life in this storm-womb.",
    "scene": "Everything crackles. Small bright creatures of lightning tumble across the stones like pups in a basket, and the air tastes of copper and new rain. Joel crouches and lets one run along his sleeve. It is warm, and surprised, and very new. He says, in a voice that San has not heard him use since the twins were born, that it is trying to find its feet."
   },
   {
    "id": "db_the_void_between",
    "n": "The Void Between",
    "x": 82,
    "y": 15,
    "lv": 16,
    "dg": 3,
    "goods": [
     "db_void",
     "db_relics"
    ],
    "blurb": "The space between dimensions. Not empty — hungry.",
    "scene": "The hunger is not cruel. It is the hunger of a very large and very lonely thing, and it presses at the edges of the light as the dark presses at a lamp. San gives it the only thing she has that it can use, an honest sentence: that they are only passing through, and that they will not forget the place. The pressure eases. It is, she thinks, mostly a wish to be remembered."
   },
   {
    "id": "db_chronos_spire",
    "n": "Chronos Spire",
    "x": 82,
    "y": 25,
    "lv": 17,
    "dg": 3,
    "goods": [
     "db_essence",
     "db_crystal"
    ],
    "blurb": "A tower where past, present, and future exist simultaneously.",
    "scene": "On the first landing, San meets a woman in a sea-coat who is plainly herself, older, and clearly in the middle of an errand. They nod. Neither says a word, in the way of people who know that some meetings are better left unspoiled. Joel, behind her, meets nobody, and says that he supposes he is either very consistent or very late."
   },
   {
    "id": "db_aetherium_gardens",
    "n": "Aetherium Gardens",
    "x": 82,
    "y": 35,
    "lv": 18,
    "dg": 3,
    "goods": [
     "db_herbs",
     "db_seeds"
    ],
    "blurb": "Floating gardens of pure magic. The flowers sing.",
    "scene": "The flowers sing in two voices, and the water answers. San has been in a good many gardens, but never in one that took an interest in the visitors. A lotus turns to follow her. Joel is greeted by a bed of something blue that clears its throat, tentatively, and begins a very bad rendering of a sea shanty. He joins in. It is the best harbor tune the garden has ever heard."
   },
   {
    "id": "db_the_convergence",
    "n": "The Convergence",
    "x": 82,
    "y": 45,
    "lv": 19,
    "dg": 3,
    "goods": [
     "db_crystal",
     "db_essence"
    ],
    "blurb": "All planar energies meet here.",
    "scene": "Every energy in the world arrives here and argues. The air shimmers with half a dozen colours, each insisting upon itself. San, who has spent a good part of her life settling disputes among sailors, simply stands in the middle and listens, patiently, to each in turn. When she lifts her hand the shimmer settles to something very like harmony, and Joel lets out a long breath and says that he would hire her."
   },
   {
    "id": "db_the_nexus",
    "n": "The Nexus",
    "x": 76,
    "y": 56,
    "lv": 20,
    "dg": 3,
    "goods": [
     "db_essence",
     "db_relics"
    ],
    "blurb": "The heart of all dimensions.",
    "scene": "This is a place of enormous quiet, where the five roads of the world meet in a ring, and in the middle of it the stones are dark where something great once stood. San and Joel come to the edge and stop. The compass, which has led them through a dozen worlds, hangs still in San’s hand. She says that she does not think they are meant to go further. They sit on the cold step together, and watch the quiet."
   },
   {
    "id": "db_the_fractured_veil",
    "n": "The Fractured Veil",
    "x": 82,
    "y": 66,
    "lv": 21,
    "dg": 3,
    "goods": [
     "db_essence",
     "db_crystal"
    ],
    "blurb": "Reality tears at the seams.",
    "scene": "The Veil is thinner here than in its sister place, and through the tears the crew can see other shores: a harbor in snow, a market under a violet sky, a lighthouse. Joel stands a long time at the third tear. He is looking at a stretch of water that he is certain he has sailed, though he cannot say when. San puts a hand on his arm, and the tear, gently, seals itself."
   },
   {
    "id": "db_the_astral_maelstrom",
    "n": "The Astral Maelstrom",
    "x": 82,
    "y": 77,
    "lv": 22,
    "dg": 3,
    "goods": [
     "db_crystal",
     "db_void"
    ],
    "blurb": "A storm of raw planar energy.",
    "scene": "A hurricane of colour wheels in the middle of the sky, and the Lodestar’s compass, for the first time since they set out, spins. San stands at the rail of the little boat that carried them in, and she laughs, because it is so exactly like the worst night of her first year at sea that the old terror has turned, somehow, into joy. Joel keeps both hands on the tiller and tells her that it is not funny. She says that it is, a little."
   }
  ]
 },
 {
  "id": "elemental-wars",
  "name": "The Elemental Wars",
  "map": "assets/daybreak/maps/elemental-wars.webp",
  "levels": "Daybreak levels 23–29",
  "blurb": "Four elements that never agreed, in four ruined realms.",
  "locs": [
   {
    "id": "db_infernal_crucible",
    "n": "Infernal Crucible",
    "x": 50,
    "y": 12,
    "lv": 23,
    "dg": 3,
    "goods": [
     "db_embers",
     "db_relics"
    ],
    "blurb": "The forge where stars are born and die.",
    "scene": "Magma runs uphill into a sky of fire. At the heart of the Crucible there is an anvil the size of a ship, and the heat is so great that Joel’s coat smokes. San, who has watched a hundred forges in a hundred ports, simply stands and admires the work. Somewhere out of sight, a very large hammer comes down, and a new star is, for a moment, an ordinary spark, and then not."
   },
   {
    "id": "db_the_scorched_vein",
    "n": "The Scorched Vein",
    "x": 28,
    "y": 27,
    "lv": 24,
    "dg": 3,
    "goods": [
     "db_embers",
     "db_crystal"
    ],
    "blurb": "A canyon of molten glass where the earth bleeds magma.",
    "scene": "The canyon walls are glass, and the light of the magma in them breaks into every colour. Joel walks the narrow ledge with one hand on the wall and the other on San’s belt. Halfway, he realises that he can see their reflections running ahead of them in the glass, the two of them small and bright and unhurried, and he finds the sight oddly steadying."
   },
   {
    "id": "db_tidal_abyss",
    "n": "Tidal Abyss",
    "x": 76,
    "y": 27,
    "lv": 25,
    "dg": 3,
    "goods": [
     "db_pearls",
     "db_frost"
    ],
    "blurb": "An ocean trench frozen in time.",
    "scene": "Pressure leans on the lungs, and the cold has kept everything exactly as it was: a kraken caught in the act of turning, a shoal of silver fish held in a bright curve like a thrown net. San walks beneath it very slowly. She says that if she were not afraid of breaking something she would stay here a week, simply to look."
   },
   {
    "id": "db_the_shattered_crown",
    "n": "The Shattered Crown",
    "x": 50,
    "y": 42,
    "lv": 26,
    "dg": 3,
    "goods": [
     "db_essence",
     "db_ore"
    ],
    "blurb": "The ruins of a sky-kingdom, shattered by hubris.",
    "scene": "The lightning still seeks the throne, and the throne, long since gone, is a rumour in the air. San and Joel climb through the ruined halls, past a banqueting table that still has its plates, laid by a court that never saw the sky fall. Joel straightens a chair by habit. A distant roll of thunder, which might be approval, answers him."
   },
   {
    "id": "db_the_hollow_throne",
    "n": "The Hollow Throne",
    "x": 28,
    "y": 55,
    "lv": 27,
    "dg": 3,
    "goods": [
     "db_crystal",
     "db_void"
    ],
    "blurb": "A palace built in the space between dimensions.",
    "scene": "The throne is empty, and the hunger in it is a courtly one. A void courtier bows to the visitors from the door and, with perfect manners, offers them a seat. Joel, who has been invited to sit in a great many places that he later regretted, declines with equal courtesy. San asks, instead, for a glass of water. There is a long and unreadable silence. Then a glass is set, quite correctly, on the arm of the empty throne."
   },
   {
    "id": "db_the_final_spire",
    "n": "The Final Spire",
    "x": 76,
    "y": 55,
    "lv": 28,
    "dg": 3,
    "goods": [
     "db_essence",
     "db_crystal"
    ],
    "blurb": "The last tower before the apex of all realities.",
    "scene": "Gravity is optional. San discovers that, if one steps off a stair with enough conviction, the next one rises to meet the foot. They climb with great ceremony and no sense of up. At the top, Joel says that he feels lighter than he has since he was twenty. San says that he should not make a habit of it. He says that he will certainly try."
   },
   {
    "id": "db_the_apex",
    "n": "The Apex",
    "x": 32,
    "y": 78,
    "lv": 29,
    "dg": 3,
    "goods": [
     "db_essence",
     "db_relics"
    ],
    "blurb": "The highest point in all dimensions.",
    "scene": "They stand at the edge of everything. Beyond, the world is a pale suggestion, a notion rather than a place, and the compass in San’s hand points at it with a quiet and total confidence. It would be easy to go. She puts it away. She says, to the wind, that she has a family to be home to, and the wind, after a considerate pause, lets them turn round."
   }
  ]
 },
 {
  "id": "aftermath-roads",
  "name": "The Aftermath Roads",
  "map": "assets/daybreak/maps/aftermath-roads.webp",
  "levels": "Daybreak levels 31–55",
  "blurb": "The long road after a great ruin, and the first mending.",
  "locs": [
   {
    "id": "db_the_breaking",
    "n": "The Breaking",
    "x": 73,
    "y": 78,
    "lv": 30,
    "dg": 3,
    "goods": [
     "db_void",
     "db_relics"
    ],
    "blurb": "The wound where the old world split.",
    "scene": "The ground here has a seam in it, a long pale line that runs to the horizon, and the wind that follows it is the wind of something that has only just stopped screaming. San and Joel walk the edge of it without speaking. In this telling there is no one else on the road, and no story already waiting. There is only a rift in the ground, and two people from the future, who understand that they have arrived after a great deal has been lost."
   },
   {
    "id": "db_the_silent_ruin",
    "n": "The Silent Ruin",
    "x": 35,
    "y": 12,
    "lv": 31,
    "dg": 3,
    "goods": [
     "db_ore",
     "db_embers"
    ],
    "blurb": "What is left of a city that gave up waiting.",
    "scene": "No birdsong. No market noise. Wind moves through broken stone, and a shutter, somewhere, knocks once and is still. Joel finds a child’s boot on the step of a house with no roof. He sets it upright, the way one does with a thing that belongs to somebody. San says the city did not fall so much as stop. They leave a lamp lit on the step, which is all that they can do."
   },
   {
    "id": "db_ashfall_market",
    "n": "Ashfall Market",
    "x": 48,
    "y": 8,
    "lv": 32,
    "dg": 3,
    "goods": [
     "db_ledgers",
     "db_embers"
    ],
    "blurb": "Stalls under falling ash, still trading with no one.",
    "scene": "Ash falls like snow over stalls that once smelled of spice and gold, and someone is still behind a counter. Aisyah would have wept, Joel says, and then priced the ash. San buys a handful of scorched coins from a peddler who does not look up, and pays him in good Fair Tide silver, and he looks at it for a long time with an expression of dawning, careful hope."
   },
   {
    "id": "db_the_drowned_ledger",
    "n": "The Drowned Ledger",
    "x": 67,
    "y": 8,
    "lv": 33,
    "dg": 3,
    "goods": [
     "db_ledgers",
     "db_frost"
    ],
    "blurb": "A flooded counting-house where the sums never balance.",
    "scene": "The water never recedes. In the counting-house the clerks are shapes of damp and habit, and they go on adding columns that were never right. Joel, who has a quartermaster’s respect for a ledger, borrows a pencil and corrects one line. The ghost that kept the book stares at the change. San says that it is only a rounding error, and it is, and it is also the first thing here to be put right in a hundred years."
   },
   {
    "id": "db_rustbound_docks",
    "n": "Rustbound Docks",
    "x": 85,
    "y": 8,
    "lv": 34,
    "dg": 3,
    "goods": [
     "db_ore",
     "db_ledgers"
    ],
    "blurb": "Cranes that never stop and shifts that never end.",
    "scene": "The cranes swing over empty quays, loaded with nothing, and a foreman who is not quite a man calls the shift change to a crew that is not quite there. Joel knows this rhythm in his bones, because he has kept it himself on long nights. He clocks the foreman out, in a fair clear hand, on the nearest board. The cranes grind slowly to a halt, as if somebody had finally said that it was allowed."
   },
   {
    "id": "db_the_widow_s_watch",
    "n": "The Widow’s Watch",
    "x": 30,
    "y": 23,
    "lv": 35,
    "dg": 3,
    "goods": [
     "db_ledgers",
     "db_essence"
    ],
    "blurb": "A lighthouse on a coast that no longer exists.",
    "scene": "The tower stands above a shore that is gone, and someone has kept the lamp lit. At the top, a figure in a grey shawl sits by the glass, watching a sea that has no water in it. San does not interrupt. She sits on the other bench and watches with her, and after an hour, without a word, the watcher puts a small hand on her sleeve, and San leaves her letter, a short one, in the sill."
   },
   {
    "id": "db_forgotten_pemmican_roads",
    "n": "Forgotten Pemmican Roads",
    "x": 48,
    "y": 22,
    "lv": 36,
    "dg": 3,
    "goods": [
     "db_ledgers",
     "db_relics"
    ],
    "blurb": "Trade paths walked by no one now.",
    "scene": "The waymarkers still stand, each with a name cut into it and a distance in a hand that took pride. Joel reads them aloud as they walk, and the road seems to listen. By evening they have recited every stage to a place nobody now remembers, and when they camp, the old toll-house door, which has been shut for years, creaks quietly open, as if somebody wished to offer them the roof."
   },
   {
    "id": "db_the_quiet_nursery",
    "n": "The Quiet Nursery",
    "x": 67,
    "y": 24,
    "lv": 37,
    "dg": 3,
    "goods": [
     "db_void",
     "db_relics"
    ],
    "blurb": "A room made for a child who never came.",
    "scene": "The colours in the room are the colours of a child who could see magic in textures, soft and bright and half-sung. Joel stands in the doorway for a long time. There is a cradle, and a blanket not quite finished, and a rattle with a crack in it. San picks up the blanket and finds the needle still in it. She finishes the row, slowly, because somebody should, and sets it down in the cradle."
   },
   {
    "id": "db_bladeless_barracks",
    "n": "Bladeless Barracks",
    "x": 88,
    "y": 24,
    "lv": 38,
    "dg": 3,
    "goods": [
     "db_embers",
     "db_relics"
    ],
    "blurb": "Barracks that stand now belong to someone harder.",
    "scene": "The drill yard is swept and the racks are empty. Somebody has put the blades away and not said where. An old drillmaster’s whistle hangs from a nail. Joel, who has trained a good many nervous recruits, blows it once, softly, and across the yard, as if from a long way off, a shuffle of boots answers. He says, to the quiet, that the pack is fine. Check it once. That will do."
   },
   {
    "id": "db_the_storm_that_stayed",
    "n": "The Storm That Stayed",
    "x": 33,
    "y": 35,
    "lv": 39,
    "dg": 3,
    "goods": [
     "db_frost",
     "db_ledgers"
    ],
    "blurb": "A storm that never broke, never passed.",
    "scene": "The weather here has an argument it will not give up. A single dark cloud lies over the valley, heavy with rain it will not spend, and the lightning in it is a long, slow, ill-tempered sort. San walks into the middle of the field and stands there, soaked and still. After a long while she says, to the cloud, that she is not going anywhere, and that it may take its time. A drop falls. Then another."
   },
   {
    "id": "db_embercat_s_grave",
    "n": "Embercat’s Grave",
    "x": 51,
    "y": 35,
    "lv": 40,
    "dg": 3,
    "goods": [
     "db_embers",
     "db_relics"
    ],
    "blurb": "A grave for something that cannot be killed.",
    "scene": "There is a small mound, and a guttering ember on it, and a collar with a bell. Joel kneels. It is the kind of place that should not exist, because the thing it mourns always comes back. But the ember is low, and he cups his hands round it against the wind. A moment later, from the dark under a bush, a very small grey cat steps out, shakes herself, and sits in the lee of his coat."
   },
   {
    "id": "db_the_empty_ledger",
    "n": "The Empty Ledger",
    "x": 68,
    "y": 34,
    "lv": 41,
    "dg": 3,
    "goods": [
     "db_ledgers",
     "db_pearls"
    ],
    "blurb": "A ledger kept precisely, with one word in every line.",
    "scene": "Every entry reads gone. The hand that wrote them was steady once, and is steady still, and has had a very long time to practise. San turns the pages and finds, near the back, a blank line. She takes the pen, and, after a moment, writes a single sentence in it: the Lodestar called here, and was glad to see the work kept so carefully. It is not an answer, but it is not gone."
   },
   {
    "id": "db_the_static_fields",
    "n": "The Static Fields",
    "x": 71,
    "y": 38,
    "lv": 41,
    "dg": 3,
    "goods": [
     "db_storm",
     "db_relics"
    ],
    "blurb": "A cracked plain where debris from somewhere else washes up.",
    "scene": "A low electric hum covers the plain, and everywhere there are pieces of another world: a bent door, a lamp, a sign in a script that nobody can read. Joel finds a casing with a light on it that is still faintly blinking, patient, waiting for an answer. He has no way to give one. He sets it on a flat stone facing the sky, where whoever is sending can find it."
   },
   {
    "id": "db_the_weight_you_carry",
    "n": "The Weight You Carry",
    "x": 92,
    "y": 38,
    "lv": 42,
    "dg": 3,
    "goods": [
     "db_frost",
     "db_void"
    ],
    "blurb": "A place made of every night someone said they were fine.",
    "scene": "The floor is made of tiredness, and it holds. San stands on it and recognises the shape of her own unspoken evenings, and the evenings of everyone who has ever kept a ship. Joel tells her, quite plainly, that he knew. She says that she knew he knew. They sit down on the floor, which is allowed, and the weight, having been seen, is a little less."
   },
   {
    "id": "db_the_architect_s_chamber",
    "n": "The Architect’s Chamber",
    "x": 25,
    "y": 46,
    "lv": 43,
    "dg": 3,
    "goods": [
     "db_ledgers",
     "db_essence"
    ],
    "blurb": "The door someone built on purpose and never finished closing.",
    "scene": "The chamber hums with a deliberate silence, the sort a plan makes. Blueprints cover the walls, and one of them, unfinished, shows a door and a hand about to close it. Joel studies it for a long time and says that it was a good door. San says that it was not finished. They decide, by a long look, to leave it exactly as it is."
   },
   {
    "id": "db_what_remains_united",
    "n": "What Remains United",
    "x": 43,
    "y": 46,
    "lv": 44,
    "dg": 3,
    "goods": [
     "db_ledgers",
     "db_storm"
    ],
    "blurb": "A court that does not test you alone.",
    "scene": "Fragments gather round the strangers in a loose ring, each one a story broken off in the middle, and each of them asks the same question in a different voice: why are you still together? San says that she does not know a better answer than that they chose to be. Joel adds that they chose again every morning. The ring, after a long moment, rearranges itself into something nearer to a circle."
   },
   {
    "id": "db_where_the_break_began",
    "n": "Where the Break Began",
    "x": 63,
    "y": 48,
    "lv": 45,
    "dg": 3,
    "goods": [
     "db_void",
     "db_relics"
    ],
    "blurb": "The moment the world fractured, replaying forever.",
    "scene": "The break happens again, and again, in a loop of terrible patience. Joel and San watch it three times, and on the fourth, San steps into the instant itself and puts her hand against the crack. It does not close. But for as long as she holds it, the loop stops. When she lets go it begins again, and she says that it is something, to know that a hand can be put there."
   },
   {
    "id": "db_the_first_repair",
    "n": "The First Repair",
    "x": 21,
    "y": 58,
    "lv": 46,
    "dg": 3,
    "goods": [
     "db_relics",
     "db_ore"
    ],
    "blurb": "Mending is slower than breaking.",
    "scene": "A single seam has been closed in the broken world, and it is the neatest thing in the wasteland: a line of small, patient stitches, in a thread that is almost invisible. Joel kneels to inspect the knots. They are a sailmaker’s knots. He realises, with a start, that he knows whose hands taught the hands that tied them, and he says nothing. San thinks it is the best repair she has ever seen."
   },
   {
    "id": "db_what_almost_broke_again",
    "n": "What Almost Broke Again",
    "x": 37,
    "y": 58,
    "lv": 47,
    "dg": 3,
    "goods": [
     "db_embers",
     "db_relics"
    ],
    "blurb": "Some days the old cracks reopen.",
    "scene": "The old seam is open again, and the work of weeks lies at the bottom of it. San stands with her hands at her sides. She has had days like this, and so has Joel, and they both know the thing that is not said: that it would be easy to stop. They look at each other, and Joel, without a word, picks up the first stone. She picks up the second."
   },
   {
    "id": "db_the_fear_after_the_storm",
    "n": "The Fear After the Storm",
    "x": 56,
    "y": 58,
    "lv": 48,
    "dg": 3,
    "goods": [
     "db_essence",
     "db_void"
    ],
    "blurb": "What happens after?",
    "scene": "The storm is over. The air is clear. That is the trouble. In the great calm, a long grey question stands up in the middle of the road, and asks what they will do now that nothing is wrong. San tells it she has no idea. Joel says that he would like a very good dinner. The question, which has been prepared for despair or heroism, is entirely unready for dinner, and shrinks."
   },
   {
    "id": "db_everyone_together",
    "n": "Everyone, Together",
    "x": 72,
    "y": 58,
    "lv": 49,
    "dg": 3,
    "goods": [
     "db_storm",
     "db_relics"
    ],
    "blurb": "A long table, laid for a family that is, at last, in one place.",
    "scene": "The table is long, and every chair has been set. Nobody is sitting yet. San and Joel stand at the end of it and read the cards, one by one, each in a different, careful hand, and there is a card for each of the crew that they left at home. They sit down at the places marked with their own names, and, in the glow of lamps lit for the absent, it feels like an honest kind of welcome."
   },
   {
    "id": "db_daybreak",
    "n": "Daybreak",
    "x": 48,
    "y": 77,
    "lv": 50,
    "dg": 3,
    "goods": [
     "db_essence",
     "db_relics"
    ],
    "blurb": "The sun that could not rise finally has somewhere to land.",
    "scene": "The first light comes up over a world that has had a very long night. It is not grand. It is a thin line of gold at the edge of a hill, and a rooster, a long way off, beginning to wonder if it is allowed. San and Joel stand on the ridge as it widens. She says that she has seen a great many mornings. This is one of the best of them."
   },
   {
    "id": "db_the_unmapped_road",
    "n": "The Unmapped Road",
    "x": 22,
    "y": 82,
    "lv": 51,
    "dg": 3,
    "goods": [
     "db_ore",
     "db_relics"
    ],
    "blurb": "Past every border, not fleeing anything.",
    "scene": "The road runs on past the last mark of any map, over a hill that has no name yet. San takes out the chart roll, and, with great ceremony, leaves a space. Joel asks what it is for. She says that it is for whoever comes next, and that they should be allowed to fill it in. He thinks that is the best thing that he has ever heard a captain say."
   },
   {
    "id": "db_the_borrowed_coast",
    "n": "The Borrowed Coast",
    "x": 38,
    "y": 86,
    "lv": 52,
    "dg": 3,
    "goods": [
     "db_pearls",
     "db_ledgers"
    ],
    "blurb": "A shoreline that never belonged to anyone for long.",
    "scene": "Coins from a dozen countries lie in the wrack-line, worn smooth, and the tide pushes them softly up and down. Joel picks up a salt-worn piece and finds it blank. He keeps it, as a charm. San says that the best coasts are the ones that know they are borrowed, and are kind to the borrowers. They leave a good rope on the old bollard before they go."
   },
   {
    "id": "db_the_salt_debt",
    "n": "The Salt Debt",
    "x": 56,
    "y": 86,
    "lv": 53,
    "dg": 3,
    "goods": [
     "db_ledgers",
     "db_relics"
    ],
    "blurb": "A settlement built entirely on obligation.",
    "scene": "Everyone here owes someone, and every promise has its price in salt. Joel finds the ledger-keeper in a hut at the end of the quay and, with his eye for a bad contract, begins, gently, to read. By midnight he has found three debts with no owner, and the ledger-keeper, who has never had a visitor with an honest mind for figures, offers him tea, the first of the evening, and then, quietly, the second."
   },
   {
    "id": "db_the_quiet_uprising",
    "n": "The Quiet Uprising",
    "x": 72,
    "y": 82,
    "lv": 54,
    "dg": 3,
    "goods": [
     "db_ledgers",
     "db_void"
    ],
    "blurb": "Something under the debt has been listening.",
    "scene": "Beneath the settlement something has heard every promise made and every one broken. It is not malicious. It is only attentive. San kneels at a crack in the stone and says, aloud, that they have no unpaid promises here. Joel, after a moment, adds that they intend to keep the one that they have just made, which is to come back. The silence under the stone seems to approve, in a small and careful way."
   },
   {
    "id": "db_where_the_walk_leads",
    "n": "Where the Walk Leads",
    "x": 88,
    "y": 74,
    "lv": 55,
    "dg": 3,
    "goods": [
     "db_essence",
     "db_relics"
    ],
    "blurb": "The furthest point this road has got to.",
    "scene": "It is not a destination. It is a stone at the end of a path, with the sea beyond it, and a small, plain bench. San and Joel sit on it. The compass is quiet. After a while they find that they are talking about nothing at all: the twins, the boat, the price of lamp oil. It seems, to both of them, the right way to end a very long walk."
   },
   {
    "id": "db_gatehouse_stronghold",
    "n": "The Gatehouse Stronghold",
    "x": 42,
    "y": 23,
    "lv": 31,
    "dg": 3,
    "goods": [
     "db_ore",
     "db_ledgers"
    ],
    "blurb": "A ruined gate on the hill above the camp, now a shelter for those who climb it.",
    "scene": "The courtyard has a pump, a covered passage and a row of hooks that are slowly filling. Blankets dry on the wall, a pot sits in the watchroom, and a route note hangs at the entrance with a dozen hands added to it. The Last Guard sits in the sun by the wall with a cup beside him, and tells anyone who asks that the watch has been relieved. Joel takes the early shift without being asked. San, looking down the valley road, thinks that a place becomes a refuge the day someone is allowed to put down what they were holding."
   },
   {
    "id": "db_the_upper_landing",
    "n": "The Upper Landing",
    "x": 20,
    "y": 31,
    "lv": 36,
    "dg": 3,
    "goods": [
     "db_ledgers",
     "db_essence"
    ],
    "blurb": "A ring to tie to, steps worn hollow, and two paths going up.",
    "scene": "There is an iron ring to tie the boat to and a run of steps worn hollow in the middle. At the top, one path follows the water and the other climbs out of sight above the bank. San marks the landing on the chart and leaves the space beyond it blank."
   },
   {
    "id": "db_the_ridge_waystation",
    "n": "The Ridge Waystation",
    "x": 23,
    "y": 36,
    "lv": 36,
    "dg": 3,
    "goods": [
     "db_ledgers",
     "db_relics"
    ],
    "blurb": "An old waystation where a keeper has more stone than chairs.",
    "scene": "Small fragments stand along the windowsill, each with a scrap of paper recording where it was found. The keeper has spare blankets and supplies for travellers, and tea for anyone who sits down. Soel finds the patch of sunlight nearest the window."
   },
   {
    "id": "db_the_stonecutters_terrace",
    "n": "The Stonecutters’ Terrace",
    "x": 17,
    "y": 43,
    "lv": 37,
    "dg": 3,
    "goods": [
     "db_ore",
     "db_relics"
    ],
    "blurb": "A broken terrace above a hollow, and a workshop under a carved lintel.",
    "scene": "A section of the terrace has slid into a hollow, leaving a gap between the upper path and the old workshop. Over the door, the lintel carries two curved lines around an empty circle. Inside there are broken stone moulds, metal scraps and a shallow basin of rainwater."
   },
   {
    "id": "db_the_boundary_watch",
    "n": "The Boundary Watch",
    "x": 17,
    "y": 50,
    "lv": 38,
    "dg": 3,
    "goods": [
     "db_essence",
     "db_ledgers"
    ],
    "blurb": "A stone room, a covered table and an open platform facing the hills.",
    "scene": "The boundary station is smaller than expected: a stone room, a covered table and a platform at the rail, where a simple sighting frame points at a distant ridge. The records on the table are handwritten, with gaps where cloud or rain hid the horizon, left blank."
   }
  ]
 },
 {
  "id": "verdant-reach",
  "name": "The Verdant Reach",
  "map": "assets/daybreak/maps/verdant-reach.webp",
  "levels": "Daybreak levels 56–95",
  "blurb": "Ground that remembers being whole.",
  "locs": [
   {
    "id": "db_the_unbroken_vale",
    "n": "The Unbroken Vale",
    "x": 48,
    "y": 12,
    "lv": 56,
    "dg": 3,
    "goods": [
     "db_seeds",
     "db_scale"
    ],
    "blurb": "The first ground that remembers being whole.",
    "scene": "The grass is wet and the air is alive. Birds, after so long, are a shock. San takes off her boots and walks barefoot, which she has not done on land in a great many years. Joel says that it is not dignified. She says that it is exactly the point. A small white flower is growing through the toe of an old gauntlet, and they leave it where it is."
   },
   {
    "id": "db_the_retainer_s_hollow",
    "n": "The Retainer’s Hollow",
    "x": 27,
    "y": 25,
    "lv": 60,
    "dg": 3,
    "goods": [
     "db_ledgers",
     "db_scale"
    ],
    "blurb": "A patch of the Vale that never grew right.",
    "scene": "Silverleaf trees stand bent into the shape of a bow, and nothing quite blooms. Joel finds a torn contract caught in the bark, with a clause that nobody read. He reads it aloud, slowly, and strikes the clause with his thumbnail, and the tree above him, which has been holding itself in a crouch for years, lifts a little and lets out its breath."
   },
   {
    "id": "db_the_verdant_choir",
    "n": "The Verdant Choir",
    "x": 69,
    "y": 29,
    "lv": 65,
    "dg": 3,
    "goods": [
     "db_seeds",
     "db_scale"
    ],
    "blurb": "Fallen columns arranged in a circle, swallowed by bloom.",
    "scene": "A circle of columns, half-hidden in root and flower, still rings when the wind passes through them. San stands in the middle and listens to the long low chord. A bell, deep in the moss, answers. Joel, who has no gift for music, hums the one thing he knows, the harbor shanty that he and the crew sing leaving Fair Tide, and the Choir, after thought, takes it up."
   },
   {
    "id": "db_sunreach_fields",
    "n": "Sunreach Fields",
    "x": 46,
    "y": 45,
    "lv": 75,
    "dg": 3,
    "goods": [
     "db_seeds",
     "db_ledgers"
    ],
    "blurb": "A community living quietly, for who knows how long.",
    "scene": "Fields run to the horizon in neat green rows, and the people in them wave without alarm. They have been here a long time and are not troubled by strangers. A woman gives Joel a handful of grain and San a loaf. Nobody asks where they come from. Nobody asks where they are going. It is the most hospitable afternoon either of them can remember."
   },
   {
    "id": "db_the_treeline_detail",
    "n": "The Treeline Detail",
    "x": 78,
    "y": 52,
    "lv": 82,
    "dg": 3,
    "goods": [
     "db_ledgers",
     "db_void"
    ],
    "blurb": "Another patch of green quietly ruined by something with no business here.",
    "scene": "The shift bell rings, and the workers who answer are not quite workers. They are badges on a rope, tools in motion, and a sullen quiet. Joel has seen the like before, in a different place, and he knows the cure for it. He takes the badge from the nearest, turns it over, and writes on the back, in plain letters, the hour. The tools stop. The trees, after so long, exhale."
   },
   {
    "id": "db_the_rootbound_sanctuary",
    "n": "The Rootbound Sanctuary",
    "x": 38,
    "y": 71,
    "lv": 95,
    "dg": 3,
    "goods": [
     "db_seeds",
     "db_ledgers"
    ],
    "blurb": "The nearest thing to the heart of the mending.",
    "scene": "It is a hall of roots, each as thick as a mast, and at the centre a single sealed bud the size of a lantern. San and Joel stand in front of it for a long time. The bud is warm. It is, she says, not theirs to open, and not theirs to name. They lay a hand each against it. It pulses once, steadily, like a very large and patient heart, and they go away quietly."
   }
  ]
 },
 {
  "id": "the-thinning",
  "name": "The Thinning",
  "map": "assets/daybreak/maps/verdant-reach.webp",
  "levels": "Daybreak levels 96–100",
  "blurb": "The frontier beyond the Mended Grove, where the land itself is becoming hard to make sense of. (The map is the Verdant Reach’s, until a map of its own is drawn.)",
  "locs": [
   {
    "id": "db_the_thinning",
    "n": "The Thinning",
    "x": 20,
    "y": 30,
    "lv": 96,
    "dg": 3,
    "goods": [
     "db_void",
     "db_essence"
    ],
    "blurb": "Beyond the last ordinary ground the land looks as though someone has begun erasing it.",
    "scene": "Colours fade here, sounds arrive late, and the paths no longer agree with where the maps put them. San marks the stretch that was restored and agrees with her counterpart to check it again on the next passage."
   },
   {
    "id": "db_the_held_line",
    "n": "The Held Line",
    "x": 38,
    "y": 46,
    "lv": 97,
    "dg": 3,
    "goods": [
     "db_relics",
     "db_void"
    ],
    "blurb": "Ground that something defended for a very long time, and nearly wore itself through holding.",
    "scene": "Something held this ground. It was not abandoned like the rest of the Thinning, but the effort of holding it has nearly worn the defender through. Aisyah marks where supplies can be left for future visitors, and San says that someone needs to come back before it gets this bad again."
   },
   {
    "id": "db_where_others_still_hold",
    "n": "Where Others Still Hold",
    "x": 55,
    "y": 30,
    "lv": 98,
    "dg": 3,
    "goods": [
     "db_herbs",
     "db_relics"
    ],
    "blurb": "A failing boundary with fresh grass still between the damaged stones, and a worn defensive mark that is intact.",
    "scene": "There is fresh grass between the damaged stones and a defensive mark that still holds. The two parties push the disturbance back and leave supplies where later travellers can reach them. It is a small thing, and it is the kind of work that keeps the next boundary from failing."
   },
   {
    "id": "db_someone_else_s_watch",
    "n": "Someone Else’s Watch",
    "x": 60,
    "y": 58,
    "lv": 99,
    "dg": 3,
    "goods": [
     "db_herbs",
     "db_seeds"
    ],
    "blurb": "A watch kept by someone else: a half-filled waterskin by a tree and a carefully tended fire whose embers have not quite cooled.",
    "scene": "Senedra finds fresh footprints, a half-filled waterskin and the remains of a tended fire. Nobody knows who left the supplies, which matters less than the fact that somebody did. She copies the trail onto the map."
   },
   {
    "id": "db_the_farthest_kindling",
    "n": "The Farthest Kindling",
    "x": 80,
    "y": 40,
    "lv": 100,
    "dg": 3,
    "goods": [
     "db_embers",
     "db_essence"
    ],
    "blurb": "The far end of the frontier, where a scout and her fox keep a watch that has outgrown what the two of them can safely hold.",
    "scene": "Iris and her fox Ash keep a camp at the edge of the boundary. The frontier is still enormous, and there will always be places that need another visit, but the work of keeping it no longer has to be done by two people alone. It can be shared."
   }
  ]
 },
 {
  "id": "the-portal-world",
  "name": "Liang’s Former World",
  "map": "assets/daybreak/maps/aftermath-roads.webp",
  "levels": "Daybreak level 100",
  "blurb": "A world that was already collapsing when Liang found himself in it, reached only through the controlled seam. (The map is the Aftermath Roads’, until a map of its own is drawn.)",
  "locs": [
   {
    "id": "db_the_threshold_district",
    "n": "The Threshold District",
    "x": 22,
    "y": 28,
    "lv": 100,
    "dg": 3,
    "goods": [
     "db_ore",
     "db_storm"
    ],
    "blurb": "A city that keeps behaving as though its people have somewhere to go.",
    "scene": "Unattended streetlights change. Announcement systems repeat the same instructions, and empty shops go on processing transactions for people who are no longer there. Liang recognises the equipment, though the district has changed since he left."
   },
   {
    "id": "db_the_unpaid_ledger",
    "n": "The Unpaid Ledger",
    "x": 40,
    "y": 44,
    "lv": 100,
    "dg": 3,
    "goods": [
     "db_ledgers",
     "db_relics"
    ],
    "blurb": "An abandoned marketplace whose automatic rules still run, with nobody left to change them.",
    "scene": "Automated sentries still enforce rules that nobody is present to change. The adult parties defend themselves, keep Liang clear of the damaged infrastructure, and Senedra finds a route through the market toward the old relay district."
   },
   {
    "id": "db_the_signal_dark",
    "n": "The Signal Dark",
    "x": 58,
    "y": 26,
    "lv": 100,
    "dg": 3,
    "goods": [
     "db_storm",
     "db_ore"
    ],
    "blurb": "The old relay district, caught in a repeating emergency state.",
    "scene": "The relay system repeats the same emergency over and over. The party traces the signal far enough to learn which way it points, and withdraws before the next patrol arrives. Nobody tries to touch the machinery: the direction is enough for now."
   },
   {
    "id": "db_where_the_bunnies_ran",
    "n": "Where the Bunnies Ran",
    "x": 34,
    "y": 62,
    "lv": 100,
    "dg": 3,
    "goods": [
     "db_herbs",
     "db_seeds"
    ],
    "blurb": "A shelter network that has changed, though its hidden storage spaces still feel familiar.",
    "scene": "Two long ears are cut into a support beam, with edges fresh enough to show that somebody left the mark recently. Liang runs a finger close to it without touching. “That’s ours.” A nearby supply cache has been kept up."
   },
   {
    "id": "db_the_last_warren",
    "n": "The Last Warren",
    "x": 62,
    "y": 60,
    "lv": 100,
    "dg": 3,
    "goods": [
     "db_herbs",
     "db_ledgers"
    ],
    "blurb": "A refuge where the surviving Bunnies still live, with their records and the names they want to remember.",
    "scene": "The last symbol is painted openly by a sheltered entrance. The survivors keep the names of the people they lost in the refuge’s records, beside the other things they want to remember. Reyes and the people with her are waiting, and they have had a long time to decide who they are willing to let in."
   },
   {
    "id": "db_the_system_that_won_t_stop",
    "n": "The System That Won’t Stop",
    "x": 80,
    "y": 40,
    "lv": 100,
    "dg": 4,
    "goods": [
     "db_storm",
     "db_ore"
    ],
    "blurb": "A core chamber still obeying an emergency directive that nobody has renewed in a very long time.",
    "scene": "The lights repeat an emergency sequence, and the automated defenders carry out instructions that no living person has renewed. It is not a creature that chose to attack the city: it is a machine still obeying an obsolete order."
   }
  ]
 },
 {
  "id": "the-wider-aethon",
  "name": "The Wider Aethon",
  "map": "assets/daybreak/maps/arcane-ascent.webp",
  "levels": "Daybreak level 100",
  "blurb": "The Architect’s old workings, the uncatalogued regions where others experiment with doors, and an ordinary stop on the road. (The map is the Arcane Ascent’s, until a map of its own is drawn.)",
  "locs": [
   {
    "id": "db_the_architect_s_former_chamber",
    "n": "The Architect’s Former Chamber",
    "x": 18,
    "y": 26,
    "lv": 100,
    "dg": 3,
    "goods": [
     "db_essence",
     "db_relics"
    ],
    "blurb": "The chamber of the being responsible for the original Daybreak conflict, where a stroke of light still appears with nobody drawing it.",
    "scene": "The remains of old plans line the walls. Beyond them a stroke of light appears, then another, and there is nobody drawing them. Defeating a maker does not always end its work, and the Daybreak party had not expected this room to still be at it."
   },
   {
    "id": "db_every_door_it_ever_drew",
    "n": "Every Door It Ever Drew",
    "x": 36,
    "y": 40,
    "lv": 100,
    "dg": 3,
    "goods": [
     "db_essence",
     "db_void"
    ],
    "blurb": "A hall of doorways, some complete and some little more than outlines, one of which a certain couple cannot stop looking at.",
    "scene": "The hall stretches farther than either group can see. Doorways stand in rows, some complete and others only outlines on the wall, and the researchers copy what they can without opening any. One door is ordinary-looking and holds Daybreak San and Joel in front of it without explanation."
   },
   {
    "id": "db_the_scaffold_behind_everything",
    "n": "The Scaffold Behind Everything",
    "x": 54,
    "y": 24,
    "lv": 100,
    "dg": 3,
    "goods": [
     "db_crystal",
     "db_relics"
    ],
    "blurb": "The structure beneath the Architect’s drafting chambers, more complicated than any of the door plans.",
    "scene": "Beneath the drafting chambers the exposed structure is more complicated than any single door plan, and Varel finds something familiar in its underlying organisation. It does not make his work less his own. It suggests that more people may be able to understand it than he used to think."
   },
   {
    "id": "db_what_the_architect_was_actually_drawing",
    "n": "What the Architect Was Actually Drawing",
    "x": 72,
    "y": 36,
    "lv": 100,
    "dg": 4,
    "goods": [
     "db_essence",
     "db_crystal"
    ],
    "blurb": "The last region of the Architect’s work, where a drafting process is still working toward a door.",
    "scene": "A line of light appears beside the familiar door and moves toward its threshold. The site is safe to study and not safe to enter, and the door itself stays closed until the people it belongs to decide, together, to open it."
   },
   {
    "id": "db_what_the_index_now_draws",
    "n": "What the Index Now Draws",
    "x": 20,
    "y": 60,
    "lv": 100,
    "dg": 3,
    "goods": [
     "db_ledgers",
     "db_relics"
    ],
    "blurb": "A camp where traders have brought a copied page of the Architect’s Index, incomplete and not to be trusted as whole.",
    "scene": "A salvaged copy of an Index page lies on the table. Its markings resemble the ones in the Architect’s hall, but several important details are missing or wrongly repeated, and its last owner tried to fill the gaps. It would be dangerous to treat it as complete."
   },
   {
    "id": "db_someone_else_s_careful_door",
    "n": "Someone Else’s Careful Door",
    "x": 38,
    "y": 72,
    "lv": 100,
    "dg": 3,
    "goods": [
     "db_herbs",
     "db_ledgers"
    ],
    "blurb": "The home of the Ashgrove Circle: three researchers and a single carefully maintained threshold.",
    "scene": "Three researchers keep one threshold in careful order. Their log records failed tests and corrections apart from verified crossings, and the passage they allow people to use has stayed stable. They compare procedures with the visitors and do not try to take their designs."
   },
   {
    "id": "db_a_door_forced_open_wrong",
    "n": "A Door Forced Open Wrong",
    "x": 56,
    "y": 64,
    "lv": 100,
    "dg": 4,
    "goods": [
     "db_void",
     "db_storm"
    ],
    "blurb": "An unfinished opening that was forced past its limits, with something caught inside it.",
    "scene": "An unfinished opening was forced beyond its limits. Something remains caught in the unstable space, appearing and vanishing without ever completing its passage, and the people who tried the opening cannot safely go near it again."
   },
   {
    "id": "db_what_patience_actually_costs",
    "n": "What Patience Actually Costs",
    "x": 72,
    "y": 70,
    "lv": 100,
    "dg": 3,
    "goods": [
     "db_ledgers",
     "db_herbs"
    ],
    "blurb": "The Ashgrove Circle’s ledger of what their one stable door really cost.",
    "scene": "The Circle’s successful door cost far more than its short record of stable crossings suggests: abandoned experiments, spent materials and long stretches in which nothing visible happened. The Circle’s advice is to put the costs and difficulties in the plan, and not to leave the first people through to discover them."
   },
   {
    "id": "db_the_last_page_of_the_index",
    "n": "The Last Page of the Index",
    "x": 84,
    "y": 52,
    "lv": 100,
    "dg": 4,
    "goods": [
     "db_relics",
     "db_essence"
    ],
    "blurb": "A guarded vault holding the last part of the Architect’s Index, and its warning.",
    "scene": "The final part of the Index was kept behind a guarded vault. The ward keeps people away from the record and does not sustain another unstable door. What it protects is a warning the Architect understood too late: a door can be possible to draw without being safe to use."
   },
   {
    "id": "db_where_the_water_runs_clear",
    "n": "Where the Water Runs Clear",
    "x": 88,
    "y": 22,
    "lv": 100,
    "dg": 1,
    "goods": [
     "db_herbs",
     "db_seeds"
    ],
    "blurb": "A shallow creek beside a peaceful stretch of road.",
    "scene": "A shallow creek runs over ordinary stones beneath the trees, beside a level stretch of road. There is no ruin, no unusual reading and no stranger waiting with a message. It is a good place to stop for the evening, drink, eat and sleep, and leave the camp tidy in the morning."
   },
   {
    "id": "db_the_drowned_world",
    "n": "The Drowned World",
    "x": 86,
    "y": 78,
    "lv": 100,
    "dg": 2,
    "goods": [
     "db_pearls",
     "db_void"
    ],
    "blurb": "A flooded region the Daybreak travellers met before, reached by a verified adult-led route to a protected observation point.",
    "scene": "Flooded roofs of an older settlement lie just under the surface, and the water has the stillness of something listening. The Daybreak party has been here before, and the guest expedition has checked the border. The observation point is a protected, adult-led position with a clear way back. Nothing here is to be fought."
   }
  ]
 },
 {
  "id": "the-further-worlds",
  "name": "The Further Worlds",
  "map": "assets/daybreak/maps/elemental-wars.webp",
  "levels": "Daybreak level 100",
  "blurb": "Worlds reached only through the controlled seam: a still-forming world, the Steadfast Roads, the Library and a quiet waystation. (The map is the Elemental Wars’, until a map of its own is drawn.)",
  "locs": [
   {
    "id": "db_the_first_uncertainty",
    "n": "The First Uncertainty",
    "x": 10,
    "y": 24,
    "lv": 100,
    "dg": 3,
    "goods": [
     "db_void",
     "db_essence"
    ],
    "blurb": "The first ground of a still-forming world, whose outline seems to change when you look away.",
    "scene": "The ground holds, though its outline seems to change when you look away. In the distance, structures stand only partly defined, and there is no damaged machinery here. Renn asks where to start, and Erynn says: by remembering the way back."
   },
   {
    "id": "db_where_the_map_gives_up",
    "n": "Where the Map Gives Up",
    "x": 24,
    "y": 40,
    "lv": 100,
    "dg": 3,
    "goods": [
     "db_void",
     "db_relics"
    ],
    "blurb": "Ground that rearranges itself, so that the same rise turns up on the wrong side of the path.",
    "scene": "Senedra is sure they have passed the same rise before, and the second time it is on the wrong side of the path. The ground itself has altered. Dreamsight offers several possible arrangements at once, and a Diviner’s sense can feel the change without knowing which shape will stay."
   },
   {
    "id": "db_the_half_finished_hall",
    "n": "The Half-Finished Hall",
    "x": 38,
    "y": 26,
    "lv": 100,
    "dg": 3,
    "goods": [
     "db_crystal",
     "db_essence"
    ],
    "blurb": "A hall whose columns fade before they meet the ceiling.",
    "scene": "Some of the floor is solid stone, and other stretches seem to be deciding whether to remain. Near an unfinished pillar lies a loose fragment bearing a familiar seal. The parties take nothing else, only the observations they need to find it again."
   },
   {
    "id": "db_the_waiting_shape",
    "n": "The Waiting Shape",
    "x": 52,
    "y": 38,
    "lv": 100,
    "dg": 3,
    "goods": [
     "db_essence",
     "db_void"
    ],
    "blurb": "A chamber where the undecided surroundings are gathering into a single enormous shape.",
    "scene": "The doorways are more definite than before, and something ahead gathers the undecided surroundings into one shape. It listens. It watches without attacking, and it changes in response to what the visitors do, so what they do matters more than they realised."
   },
   {
    "id": "db_what_it_was_becoming",
    "n": "What It Was Becoming",
    "x": 66,
    "y": 28,
    "lv": 100,
    "dg": 4,
    "goods": [
     "db_essence",
     "db_crystal"
    ],
    "blurb": "The chamber where An Unwritten Thing chose to become a place.",
    "scene": "The floor is entirely solid, the columns have definite edges and warm light settles across the chamber. The shape is no longer an opponent: the space around it has become a place in its own right, and the visitors leave it as it chose to be."
   },
   {
    "id": "db_a_door_that_knew_it_was_a_door",
    "n": "A Door That Knew It Was a Door",
    "x": 14,
    "y": 62,
    "lv": 100,
    "dg": 2,
    "goods": [
     "db_ore",
     "db_herbs"
    ],
    "blurb": "An intact threshold with its purpose clearly marked, and a garden beyond.",
    "scene": "The threshold is neither an unfinished outline nor a structure struggling to exist. Its access conditions are written down, and the parties go through only after the route is verified. Beyond it is a garden whose paths were laid out with extraordinary care."
   },
   {
    "id": "db_the_garden_that_remembers_every_path",
    "n": "The Garden That Remembers Every Path",
    "x": 28,
    "y": 76,
    "lv": 100,
    "dg": 2,
    "goods": [
     "db_herbs",
     "db_seeds"
    ],
    "blurb": "A planned garden whose paths each lead to a destination, and every one of them back again.",
    "scene": "Even the seemingly decorative arrangements correspond to distinct destinations and directions, and the pattern is designed to make every return path recognisable. Someone understood the importance of the way back long before the Crimson Tide set sail."
   },
   {
    "id": "db_where_they_practiced_leaving_gently",
    "n": "Where They Practised Leaving Gently",
    "x": 44,
    "y": 66,
    "lv": 100,
    "dg": 2,
    "goods": [
     "db_ore",
     "db_relics"
    ],
    "blurb": "A training station of repeated exercises, and a map on which every destination has a return bearing.",
    "scene": "The marks in the stone show repeated exercises, and written instructions give the same procedures at different levels of difficulty. The people who learned here were not trusted with a real passage because they had finished one exercise, and the map further on records a return bearing for every destination."
   },
   {
    "id": "db_the_toll_they_chose_to_pay",
    "n": "The Toll They Chose to Pay",
    "x": 60,
    "y": 56,
    "lv": 100,
    "dg": 2,
    "goods": [
     "db_ledgers",
     "db_ore"
    ],
    "blurb": "A toll gate and a watch post, whose records name the people who kept the roads safe.",
    "scene": "The toll records list what travellers paid for the use and upkeep of the protected passages, so the cost was stated and not left to a consequence on the far side. At the next station a faded inscription names the Roadwardens, who inspected the thresholds and kept the routes safe, patiently and regularly."
   },
   {
    "id": "db_the_last_working_threshold",
    "n": "The Last Working Threshold",
    "x": 74,
    "y": 70,
    "lv": 100,
    "dg": 3,
    "goods": [
     "db_relics",
     "db_ore"
    ],
    "blurb": "A threshold at the end of the road that still answers its controls.",
    "scene": "The threshold still responds to its proper controls, and Varel refuses to activate it to prove what the instruments already show. The Roadwardens’ own written accounts of earlier failures sit nearby, with the corrections they chose not to erase."
   },
   {
    "id": "db_proof_it_can_be_done_gently",
    "n": "Proof It Can Be Done Gently",
    "x": 88,
    "y": 40,
    "lv": 100,
    "dg": 4,
    "goods": [
     "db_relics",
     "db_essence"
    ],
    "blurb": "The final hall of the Roadwardens, where the method they completed is protected.",
    "scene": "The guardian was placed to keep careless visitors from the method, not to make the road impossible to use. Inside, the records give a complete, tested approach: preparation, verification and retreat, and the conditions under which a passage should not be used."
   },
   {
    "id": "db_the_library",
    "n": "The Library",
    "x": 46,
    "y": 16,
    "lv": 100,
    "dg": 1,
    "goods": [
     "db_ledgers",
     "db_relics"
    ],
    "blurb": "An intact library with a lamp burning, where an alchemist and archivist keeps the shelves.",
    "scene": "The shelves are intact and the ceiling has not needed rebuilding. A lamp burns farther inside, where someone was at work before the visitors came. Renn Evergreen keeps the Library and the research that goes on in it, and there is an empty reading table for anyone willing to let the research take as long as it needs."
   },
   {
    "id": "db_the_waystation",
    "n": "The Waystation",
    "x": 70,
    "y": 12,
    "lv": 100,
    "dg": 1,
    "goods": [
     "db_herbs",
     "db_seeds"
    ],
    "blurb": "A small stone waystation among trees, with a wild garden and a good many cats.",
    "scene": "The garden has grown wild and some roof tiles are missing, but the place does not feel abandoned. Cats sleep on the low walls. It is a quiet world beyond a worn path, and the only thing it asks of visitors is that they mind where they sit."
   }
  ]
 },
 {
  "id": "the-mirror-sea",
  "name": "The Mirror Sea",
  "map": "assets/daybreak/maps/starting-lands.webp",
  "levels": "Daybreak level 100",
  "blurb": "Aethon’s own seas, with the Daybreak guild’s ship and ports that echo an earlier world. They are living places and not routes to Earth. (The map is the Starting Lands’, until a map of its own is drawn.)",
  "locs": [
   {
    "id": "db_the_shipyard_coast",
    "n": "The Shipyard Coast",
    "x": 12,
    "y": 50,
    "lv": 100,
    "dg": 1,
    "goods": [
     "db_ore",
     "db_seeds"
    ],
    "blurb": "The coast near the drowned world’s edge where Bren builds the Daybreak guild’s ship.",
    "scene": "Bren’s yard stands on a quiet stretch of coast, with a slip and a half-built hull that grows through four stages: the Hull, the Rigging, the Fittings and the day it is ready to sail. The Crimson Tide’s sailors inspect and advise, and Elian asks his questions from a safe viewing area."
   },
   {
    "id": "db_mirror_singapore",
    "n": "Mirror Singapore",
    "x": 32,
    "y": 32,
    "lv": 100,
    "dg": 1,
    "goods": [
     "db_pearls",
     "db_ledgers"
    ],
    "blurb": "A living port in Aethon’s waters whose skyline feels familiar, an echo of an earlier world.",
    "scene": "The skyline feels familiar to both couples, and it is not the Singapore of any map they carry. Aethon’s waters keep echoes of an earlier world, and this is a living port in them, with its own people. Parco Molo, the navigator, is waiting."
   },
   {
    "id": "db_mirror_malacca",
    "n": "Mirror Malacca",
    "x": 20,
    "y": 66,
    "lv": 100,
    "dg": 1,
    "goods": [
     "db_ledgers",
     "db_ore"
    ],
    "blurb": "An echo-port in the mirror sea, the introductory call where the strategist joins.",
    "scene": "This is a brief introductory call, not the port’s own story. Bapoleon Nonaparte, the Daybreak guild’s strategist, comes aboard here. A repeated name does not make it the Malacca of any DCT region, and its ruins and secrets are left alone for now."
   },
   {
    "id": "db_mirror_palembang",
    "n": "Mirror Palembang",
    "x": 46,
    "y": 70,
    "lv": 100,
    "dg": 2,
    "goods": [
     "db_pearls",
     "db_herbs"
    ],
    "blurb": "An echo-port of lanterns on the water, where Shui Gui remembers someone.",
    "scene": "Palembang’s harbour fills with lanterns at night. The navigator Parco Molo’s home port is here, and so is a spirit who remembers a particular person. The crew speak to her, learn the name Wen, and remember him."
   },
   {
    "id": "db_mirror_manila",
    "n": "Mirror Manila",
    "x": 62,
    "y": 56,
    "lv": 100,
    "dg": 1,
    "goods": [
     "db_ledgers",
     "db_ore"
    ],
    "blurb": "An echo-port in the mirror sea, the introductory call where the quartermaster joins.",
    "scene": "This is a brief introductory call, not the port’s own story. Zheng He, the Daybreak guild’s quartermaster, joins the ship here and sees to the loading and the order of things below decks. The port’s own story is for a later time."
   },
   {
    "id": "db_mirror_hanoi",
    "n": "Mirror Hanoi",
    "x": 74,
    "y": 34,
    "lv": 100,
    "dg": 1,
    "goods": [
     "db_herbs",
     "db_relics"
    ],
    "blurb": "An echo-port in the mirror sea, the introductory call where the storyteller joins.",
    "scene": "This is a brief introductory call, not the port’s own story. Sinbad, the Daybreak guild’s storyteller, comes aboard here with his warnings and his tales of the mirror sea. The port’s own story is for a later time."
   },
   {
    "id": "db_mirror_bangkok",
    "n": "Mirror Bangkok",
    "x": 84,
    "y": 56,
    "lv": 100,
    "dg": 1,
    "goods": [
     "db_herbs",
     "db_seeds"
    ],
    "blurb": "An echo-port with a canal market, where something has been moving the teacups.",
    "scene": "At the canal market a teacup keeps moving by itself. After closing, Bapoleon finds the culprit: a willing, animate teapot, not a monster, who is given a place on a shelf aboard the Daybreak ship. This is Bangkok as the mirror sea has it, and the relief port is a different place, to the south."
   },
   {
    "id": "db_the_southern_landing",
    "n": "A Port South of Bangkok",
    "x": 90,
    "y": 78,
    "lv": 100,
    "dg": 2,
    "goods": [
     "db_herbs",
     "db_ore"
    ],
    "blurb": "A storm-damaged port south of Bangkok where the relief ship delivers its medicine and provisions.",
    "scene": "The settlement has been battered by a storm and needs medicine and provisions. The relief ship delivers them once, and Ferris’s ledger gets its one word for it. It is a separate port to the south of Bangkok, and not Bangkok."
   },
   {
    "id": "db_mirror_batavia",
    "n": "Mirror Batavia",
    "x": 56,
    "y": 84,
    "lv": 100,
    "dg": 1,
    "goods": [
     "db_ledgers",
     "db_herbs"
    ],
    "blurb": "An echo-port with a colonial waterfront, where an investigation has only just begun.",
    "scene": "Batavia’s colonial waterfront runs along a harbour of warehouses and quiet godowns, an echo-port like the others and not the Batavia of any map. In the warehouse district something has been seen that nobody can explain, and the crew have only begun to ask about it. They watch from a distance and keep to the lit street. Nothing here is settled yet."
   },
   {
    "id": "db_the_open_water",
    "n": "The Open Water",
    "x": 38,
    "y": 90,
    "lv": 100,
    "dg": 3,
    "goods": [
     "db_pearls",
     "db_essence"
    ],
    "blurb": "A stretch of open sea in the mirror sea, far from any port, where a ship was found in trouble.",
    "scene": "Open water in the mirror sea, a long way from any port, where the sea is wide and nothing marks the place. It is where the Wraithtide was found in trouble, and it is only passing water. The crew come here on purpose, with the Daybreak ship and with other adults they trust, and the children are never aboard."
   },
   {
    "id": "db_the_mooring_point",
    "n": "The Mooring Point",
    "x": 22,
    "y": 74,
    "lv": 100,
    "dg": 2,
    "goods": [
     "db_ledgers",
     "db_ore"
    ],
    "blurb": "A mooring on the mirror Malacca waterfront that the harbour workers have asked the crews to make safe.",
    "scene": "A stretch of the waterfront in mirror Malacca, where a mooring point has stopped being safe to use. The harbour workers have already kept the public away and cleared a way for themselves. The crew come here at the harbour’s request and not to hunt anything, and the children and bystanders are kept well back."
   }
  ]
 }
];
