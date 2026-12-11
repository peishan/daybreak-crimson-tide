(function(){
  // -------------------------------------------------------------------
  // STORYBOARDS: optional companion illustrations for Crimson Horizon, from Chapter 199 (Arc XIX, The House Above the Snow) onward.
  //
  // Chapters 1 to 198 keep their full comics and the "📖 Read comic" button exactly as before. From Chapter 199 a chapter has no comic; if an approved storyboard
  // illustration covers it, the chapter shows "🖼️ Storyboard" instead, and the Story screen's arc shows a small Storyboard list. Nothing is shown for a chapter with
  // no storyboard: no placeholder, no "art not ready" message, no broken image. A storyboard is only a companion: viewing it never changes progress, XP or an objective,
  // and no chapter needs it.
  //
  // HOW TO ADD ONE: put the image under assets/storyboards/arcNN/ (webp), add one entry to STORYBOARDS below, and set status to 'published' (or 'approved'). One entry can
  // cover several chapters (list their numbers) and reuses one image file. The button appears only when the entry is published AND its file loads, so a planned entry or a
  // missing file stays invisible. Chapter numbers are the numbers shown in the chapter titles (e.g. 205 is "205 · The Last Two Upstream"; its internal id is 206).
  //   { id, arcId, chapters:[205,206], type:'storyboard', title, image:'assets/storyboards/arc19/snowbound-rescue.webp', status:'planned'|'approved'|'published' }
  // A storyboard unlocks once every chapter it covers has been read, the same spoiler rule the comic reader uses.
  // -------------------------------------------------------------------
  const FIRST_STORYBOARD_CHAPTER = 199;
  const STORYBOARDS = [
    { id: 'sb19_snowbound_rescue', arcId: 19, chapters: [205, 206], type: 'storyboard', title: 'The Snowbound Rescue', image: 'assets/storyboards/arc19/snowbound-rescue.webp', status: 'published' },
    { id: 'sb19_mother_daughter_reconciliation', arcId: 19, chapters: [207, 208], type: 'storyboard', title: 'The Mother–Daughter Reconciliation', image: 'assets/storyboards/arc19/mother-daughter-reconciliation.webp', status: 'published' }
  ];
  window.STORYBOARDS = STORYBOARDS;

  // the number in a chapter's title ("205 · The Last Two Upstream" is 205); the prologue is 0
  function chapterNo(ch){ const m = /^(\d+)\s*·/.exec(String((ch && ch.title) || '')); return m ? Number(m[1]) : 0; }
  window.ctChapterNo = chapterNo;
  // the chapters up to 198 are comic-era (full comics); from 199 they are storyboard-era
  window.ctComicEra = function(ch){ return chapterNo(ch) < FIRST_STORYBOARD_CHAPTER; };
  function live(sb){ return !!sb && sb.type === 'storyboard' && (sb.status === 'published' || sb.status === 'approved') && !!sb.image && !!sb.chapters && sb.chapters.length > 0; }
  function listed(){ return STORYBOARDS.filter(live); }

  // does the file really load? checked once per image and remembered; a missing file simply never shows a button
  const known = {}, waiting = {};
  function probe(url, cb){
    if (url in known) { cb(known[url]); return; }
    (waiting[url] = waiting[url] || []).push(cb);
    if (waiting[url].length > 1) return;
    const img = new Image();
    const done = function(ok){ known[url] = ok; const q = waiting[url] || []; delete waiting[url]; q.forEach(function(f){ try { f(ok); } catch (e) {} }); };
    img.onload = function(){ done(true); }; img.onerror = function(){ done(false); };
    img.src = url;
  }
  window.ctStoryboardProbe = probe;

  function readSet(){ return (typeof game !== 'undefined' && game && game.comicProgressCrimsonHorizon) || {}; }
  // chapter number -> the chapter's internal id, from the real chapter list
  function idOf(no){ const list = window.CRIMSON_HORIZON_CHAPTERS || []; const c = list.find(function(x){ return chapterNo(x) === no; }); return c ? c.id : null; }
  function unlocked(sb){ const p = readSet(); return sb.chapters.every(function(no){ const id = idOf(no); return id != null && !!p[id]; }); }
  function rangeText(sb){ const a = sb.chapters, lo = Math.min.apply(null, a), hi = Math.max.apply(null, a); return a.length > 1 ? 'Chapters ' + lo + '–' + hi : 'Chapter ' + lo; }
  window.storyboardsForChapter = function(no){ return listed().filter(function(sb){ return sb.chapters.indexOf(no) >= 0 && unlocked(sb); }); };

  // ---- the viewer: the game's existing comic image overlay, with a caption and a fit-to-screen picture ----
  let caption = null;
  window.openStoryboard = function(id){
    const sb = STORYBOARDS.find(function(x){ return x.id === id; });
    if (!live(sb) || known[sb.image] !== true) return;                       // never opens a missing picture
    const overlay = document.getElementById('comicImageOverlay'), img = document.getElementById('comicImageOverlayImg');
    if (!overlay || !img || typeof openComicImage !== 'function') return;
    openComicImage(sb.image);
    img.alt = 'Storyboard: ' + sb.title;
    img.style.maxHeight = 'calc(100vh - 120px)'; img.style.maxHeight = 'calc(100dvh - 120px)'; img.style.width = 'auto'; img.style.objectFit = 'contain';
    if (!caption) { caption = document.createElement('div'); caption.id = 'ctStoryboardCaption'; caption.style.cssText = 'position:absolute;left:16px;right:120px;top:20px;text-align:left;font-family:Cinzel,Georgia,serif;color:var(--gold,#e8c96a);font-size:.95rem;line-height:1.3;pointer-events:none;'; }
    caption.textContent = '🖼️ Storyboard — ' + sb.title;
    overlay.appendChild(caption);
    overlay.scrollTop = 0;
  };
  const oldClose = window.closeComicImage;
  if (typeof oldClose === 'function') {
    window.closeComicImage = function(){
      const r = oldClose.apply(this, arguments);
      try {
        if (caption && caption.parentNode) caption.parentNode.removeChild(caption);
        const img = document.getElementById('comicImageOverlayImg');
        if (img) { img.style.maxHeight = ''; img.style.width = ''; img.style.objectFit = ''; }
      } catch (e) {}
      return r;
    };
    try { closeComicImage = window.closeComicImage; } catch (e) {}
  }

  // ---- the Story screen: buttons on chapters and a small list on the arc (called by story-collapse.js) ----
  function btn(sb, small){
    const b = document.createElement('button');
    b.className = 'btn btn-small' + (small ? ' sc-readbtn' : ''); b.type = 'button'; b.hidden = true;
    b.textContent = small ? '🖼️ Storyboard' : '🖼️ ' + sb.title + ' · ' + rangeText(sb);
    b.onclick = function(e){ if (e) e.stopPropagation(); window.openStoryboard(sb.id); };
    probe(sb.image, function(ok){ if (ok) b.hidden = false; });
    return b;
  }
  // arts: the chapter articles of this arc in data order; chapters: the matching chapter records; host: where the arc's list goes
  window.ctStoryboardUi = function(arts, chapters, host, anchor){
    try {
      const sbs = listed().filter(function(sb){ return unlocked(sb) && sb.chapters.some(function(no){ return chapters.some(function(c){ return chapterNo(c) === no; }); }); });
      if (!sbs.length) return;
      arts.forEach(function(a, i){
        const c = chapters[i]; if (!c || !/✓ COMPLETE/.test(a.textContent)) return;
        window.storyboardsForChapter(chapterNo(c)).forEach(function(sb){ (a.querySelector('.story-actions') || a).appendChild(btn(sb, true)); });
      });
      const box = document.createElement('div'); box.className = 'sc-storyboards'; box.style.cssText = 'margin:8px 12px;font-size:.82rem;'; box.hidden = true;
      const head = document.createElement('div'); head.style.cssText = 'color:var(--gold);margin-bottom:4px;'; head.textContent = '🖼️ Storyboard'; box.appendChild(head);
      sbs.forEach(function(sb){ const row = document.createElement('div'); row.style.margin = '3px 0'; row.hidden = true; row.appendChild(btn(sb, false)); box.appendChild(row);
        probe(sb.image, function(ok){ if (ok) { row.hidden = false; row.firstChild.hidden = false; box.hidden = false; } }); });
      host.insertBefore(box, anchor || host.firstChild);
    } catch (e) { if (window.console) console.warn('storyboards failed', e); }
  };
})();
