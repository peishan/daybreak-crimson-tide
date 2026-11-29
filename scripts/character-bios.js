(function(){
  // -------------------------------------------------------------------
  // CHARACTER BIOS — one pre-rendered character-sheet image per group,
  // shown via the existing comic-image lightbox (openComicImage/
  // #comicImageOverlay, core-engine.js) rather than building a new
  // modal — same mechanism already used for full comic panels, so this
  // is pure reuse, nothing new to maintain.
  //
  // Art is deployed separately (San's own established workflow — see
  // this session's confirmation) — these paths are placeholders under
  // assets/bios/ for San to upload the actual files to; nothing here
  // depends on them existing yet, a missing file just shows a broken
  // image in the lightbox until uploaded.
  //
  // Gating: each bio's ids list is every character actually depicted in
  // that image. Unlocked only once ALL of them have joined
  // (memberUnlocked({id}) for every id) — deliberately generic rather
  // than hardcoding arc numbers, so it can never drift out of sync with
  // the real recruitment chapters the way "gate to Arc 6" would have
  // for Renn (Arc 5)/Mimi (Arc 4)/Erynn (Arc 7). For a combined image,
  // this naturally gates on whichever of its characters joins last —
  // Caelan (Ch.13) for the Joy/Caelan sheet, Erynn (Arc 7) for the
  // Renn/Erynn/Mimi trio sheet, confirmed against San's own correction.
  //
  // The San/Joel couple portrait is the one exception — gating it on
  // "both recruited" would unlock it on day one, Joel joins in Arc I.
  // Uses customUnlocked instead, tied to the existing San/Joel bond
  // track (SAN_JOEL_TIERS, arc9-and-systems.js) reaching its top tier
  // ("Two Hearts, One Ship") — a relationship-progression reward
  // that already exists and fits a warm, established-couple image far
  // better than a recruitment check ever would.
  //
  // N and Sairen are the same kind of exception, for the opposite
  // reason: neither is ever a recruitable party member (arc28-mechanics.js
  // explicitly keeps N out of ALL_PARTY; Sairen never enters it either),
  // so the ids/memberUnlocked path can never apply to them. Both use
  // customUnlocked tied to the same arc-completion flags achievements.js
  // already reads (game.arc28Complete / game.arc29Complete, set by each
  // arc's own closing chapter) — her Fair Tide stay has to actually be
  // over, and his identity actually confirmed, before either bio reveals
  // who they really were underneath it.
  //
  // Vaeren & Joelle (the twins): was a forward placeholder gated on
  // game.twinsChildStageReached, a flag nothing ever set -- written
  // before the arcs that actually introduce them existed. The replacement
  // bio art is explicitly labeled "Toddler Stage (Arc 36-onwards)", so
  // this reads game.arc36Complete rather than arc37Complete -- gated on
  // whichever arc's completion actually matches the stage the art itself
  // depicts, same principle as arc28Complete/arc29Complete above.
  //
  // Maera: introduced and established at Fair Tide across Arc XXII, so
  // her bio uses the same non-recruitable customUnlocked pattern as N/
  // Sairen, gated on her own arc's completion (game.arc22Complete) rather
  // than a later one -- she's never added to ALL_PARTY, so the ids/
  // memberUnlocked path doesn't apply to her either.
  //
  // Jovie: joins at Arc V Chapter 13 ("Here, Now") as a type:'roster'
  // recruit (arc5-and-objective-chain.js) -- roster recruits only ever
  // set game.fairTideRoster[id], never game.foundCompanions[id], so like
  // Maera/N/Sairen she can never satisfy the default ids path either.
  // customUnlocked reads her exact recruitment chapter directly
  // (game.comicProgress5[13]) instead of a broader arc-complete flag,
  // since Arc V keeps running well past the chapter she joins in.
  //
  // Medical Personnel (Maera, Jovie, Senedra, Dr. AA, Eliz, Sister Wren):
  // Senedra/Dr. AA/Eliz are ordinary ALL_PARTY companions recruited during
  // Arc I; Sister Wren joins at that same arc's climax (memberUnlocked's
  // own special case, game.finalCleared -- that flag is set at Arc I's
  // finale, "The Drowned Passage", not any later point in the game).
  // Maera (Arc XXII) and Jovie (Arc V Ch.13) both join long after those
  // four, so the combined sheet is written as customUnlocked checking all
  // six conditions directly rather than just reusing game.arc22Complete
  // alone -- it still lands on Maera's join being the real gate today, but
  // stays correct even if any of the earlier four ever moved later.
  // -------------------------------------------------------------------

  const CHARACTER_BIOS = [
    { key: 'san_joel_cover',    label: 'San & Joel',                image: 'assets/bios/san-joel.webp',
      customUnlocked: function(){ return typeof window.bondTier === 'function' && window.bondTier('san_joel') >= 4; } },
    { key: 'san',               label: 'San',                       ids: ['san'],                         image: 'assets/bios/san.webp' },
    { key: 'joel',               label: 'Joel',                      ids: ['joel'],                        image: 'assets/bios/joel.webp' },
    { key: 'aisyah_mezstorm',    label: 'Aisyah & Mezstorm',         ids: ['aisyah', 'mezstorm'],          image: 'assets/bios/aisyah-mezstorm.webp' },
    { key: 'eliz_senedra_zaki',  label: 'Eliz, Senedra & Zaki',      ids: ['eliz', 'senedra', 'zaki'],     image: 'assets/bios/eliz-senedra-zaki.webp' },
    { key: 'trio',               label: 'Renn, Erynn & Mimi',        ids: ['renn', 'erynn', 'mimi'],       image: 'assets/bios/trio.webp' },
    { key: 'aldric_wren',        label: 'Ser Aldric & Sister Wren',  ids: ['ser_aldric', 'sister_wren'],   image: 'assets/bios/aldric-wren.webp' },
    { key: 'liang_iris',         label: 'KW Liang & Iris',           ids: ['kw_liang', 'iris'],            image: 'assets/bios/liang-iris.webp' },
    { key: 'aa_bradashah',       label: 'Dr. AA & Brada Shah',       ids: ['dr_aa', 'brada_shah'],         image: 'assets/bios/aa-brada-shah.webp' },
    { key: 'joy_caelan',         label: 'Ate Joy & Caelan',          ids: ['ate_joy', 'caelan'],           image: 'assets/bios/joy-caelan.webp' },
    { key: 'n',                  label: 'N',                         image: 'assets/bios/n.webp',
      customUnlocked: function(){ return !!game.arc28Complete; } },
    { key: 'sairen',             label: 'Sairen',                    image: 'assets/bios/sairen.webp',
      customUnlocked: function(){ return !!game.arc29Complete; } },
    { key: 'vaeren_joelle',      label: 'Vaeren & Joelle',           image: 'assets/bios/vaeren-joelle.webp',
      customUnlocked: function(){ return !!game.arc36Complete; } },
    { key: 'maera',              label: 'Maera',                     image: 'assets/bios/maera.webp',
      customUnlocked: function(){ return !!game.arc22Complete; } },
    { key: 'jovie',               label: 'Jovie',                     image: 'assets/bios/jovie.png',
      customUnlocked: function(){ return !!(game.comicProgress5 && game.comicProgress5[13]); } },
    { key: 'medical_personnel',  label: 'Medical Personnel',         image: 'assets/bios/medical-personnel.png',
      customUnlocked: function(){
        return !!(game.foundCompanions && game.foundCompanions.senedra && game.foundCompanions.dr_aa && game.foundCompanions.eliz) &&
          !!game.finalCleared &&
          !!game.arc22Complete &&
          !!(game.comicProgress5 && game.comicProgress5[13]);
      } },
    // Crossover sheet: San & Joel (Crimson Tide) vs. Jade & Devon (Curse of
    // the Hidden Isle Tribute) -- a standalone crossover character sheet,
    // not a recruit, so it has no ids to unlock against. Gated on
    // game.arc42Complete since Jade and Devon are Arc XLII's own guest
    // characters (arc42.js) and the sheet only makes sense once they've
    // actually appeared in the story.
    { key: 'san_joel_jade_devon', label: 'Crossover: San & Joel × Jade & Devon', image: 'assets/bios/san-joel-jade-devon.webp',
      customUnlocked: function(){ return !!game.arc42Complete; } }
  ];
  window.CHARACTER_BIOS = CHARACTER_BIOS;

  function bioUnlocked(bio){
    if (typeof bio.customUnlocked === 'function') return bio.customUnlocked();
    return bio.ids.every(function(id){
      return typeof memberUnlocked === 'function' && memberUnlocked({ id: id });
    });
  }
  window.characterBioUnlocked = bioUnlocked;

  function renderCharacterBiosPanel(){
    const unlocked = CHARACTER_BIOS.filter(bioUnlocked);
    if (!unlocked.length) return '';
    let html = '<div class="panel-title">📇 Character Bios</div>';
    unlocked.forEach(function(bio){
      html += '<article class="quest-item"><div style="display:flex;gap:10px;align-items:center;">'+
        '<div style="flex:1;"><strong>'+esc(bio.label)+'</strong></div>'+
        '<button class="btn btn-small" onclick="openComicImage(\''+bio.image+'\')">📇 View Bio</button>'+
        '</div></article>';
    });
    return html;
  }
  window.renderCharacterBiosPanel = renderCharacterBiosPanel;

  const oldRenderPartyScreenForBios = window.renderPartyScreen;
  window.renderPartyScreen = function(){
    if (oldRenderPartyScreenForBios) oldRenderPartyScreenForBios();
    const container = document.getElementById('partyDetail');
    if (!container) return;
    const existing = document.getElementById('characterBiosPanelWrap');
    if (existing) existing.remove();
    const panel = renderCharacterBiosPanel();
    if (!panel) return;
    container.insertAdjacentHTML('beforeend', '<div id="characterBiosPanelWrap" class="panel">'+panel+'</div>');
  };
})();
