(function(){
  // -------------------------------------------------------------------
  // TIMED REMINDERS: a glass of water every 2 hours, a daily log-in nudge, and guild and boss events.
  //
  // Built on the phone-reminder plumbing in notify-banner.js: while the game is open, a reminder is a banner, and when the page is hidden (another tab, the phone
  // locked, the PWA in the background) it is also a phone notification through the service worker, if the player allowed notifications in Settings.
  // A fully closed app cannot be woken: that needs a push server, and this is a static site. For that case Settings offers a calendar file (.ics) with the
  // same reminders as repeating events, which the phone's own calendar app will fire whether or not the game is open.
  //
  // Per-device preferences (localStorage 'ct_timed_reminders'), not part of the save:
  //   water, guild, login: on or off     waterHours: 1 to 6     quietFrom/quietTo: hours with no reminders     loginHour, guildHour: when the daily ones go out
  // What counts as a guild or boss event (nothing new is tracked, it reads the existing state):
  //   daily  the Drowned Vault / Tide Court runs left today (game.guildGroup) and the Guild Muster not yet won today (game.guildMuster)
  //   Saturday  Event Night, until its chest is claimed (game.guildGroup.eventClaimed)
  //   Sunday  the Tide Court lockout resets on Monday, with how many of the six bosses are still standing
  // The guild and boss reminders wait until the guild groups are open (game.arc42Complete), the same gate as the bosses themselves.
  // Tune: DEFAULTS and the messages below.
  // -------------------------------------------------------------------
  const KEY = 'ct_timed_reminders';
  const DEFAULTS = { water: true, guild: true, login: true, calm: false, waterHours: 2, quietFrom: 22, quietTo: 8, loginHour: 19, guildHour: 18, calmHour: 20, lastWater: 0, sent: {} };
  const DAILY_RUNS = 3, RAID_BOSSES = 6;

  function load(){
    let p = null; try { p = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) {}
    const o = Object.assign({}, DEFAULTS, p || {});
    if (!o.sent || typeof o.sent !== 'object') o.sent = {};
    return o;
  }
  function save(o){ try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) {} }
  function num(v, lo, hi, d){ v = Number(v); return isFinite(v) ? Math.max(lo, Math.min(hi, Math.round(v))) : d; }
  function clean(o){ o.waterHours = num(o.waterHours, 1, 6, 2); ['quietFrom', 'quietTo', 'loginHour', 'guildHour', 'calmHour'].forEach(function(k){ o[k] = num(o[k], 0, 23, DEFAULTS[k]); }); return o; }
  function dayKey(d){ return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); }
  // quiet hours wrap past midnight (22 to 8): quiet when the hour is 22 or later, or before 8
  function quiet(o, d){ const h = d.getHours(), a = o.quietFrom, b = o.quietTo; if (a === b) return false; return a < b ? (h >= a && h < b) : (h >= a || h < b); }
  function gameReady(){ try { return typeof game !== 'undefined' && game && typeof game === 'object'; } catch (e) { return false; } }

  function say(icon, title, text, tag){
    try { if (typeof window.notify === 'function') window.notify({ icon: icon, title: title, text: text, kind: 'info', duration: 7000, remind: true, tag: tag }); } catch (e) {}
  }

  // ---- what is waiting ----
  function guildOpen(){ return gameReady() && !!game.arc42Complete; }
  function runsLeft(d){
    const g = game.guildGroup || {};
    const today = g.day === dayKey(d);                 // a stale count from an earlier day means a fresh three
    return Math.max(0, DAILY_RUNS + (today ? (g.bonusRuns || 0) : 0) - (today ? (g.runsToday || 0) : 0));
  }
  function musterReady(d){ const m = game.guildMuster || {}; return m.won !== dayKey(d); }
  function raidLeft(){ const g = game.guildGroup || {}; if (g.raidCleared) return 0; return Math.max(0, RAID_BOSSES - Object.keys(g.raidKilled || {}).length); }
  function eventUnclaimed(d){ const g = game.guildGroup || {}; if (d.getDay() !== 6) return false; return g.eventClaimed == null || g.eventClaimed !== g.week; }

  // The one scheduler. `now` is injectable so the tests can walk through a day. Returns the list of reminders it raised.
  function tick(now){
    now = now || new Date();
    const o = clean(load()), out = [], t = now.getTime();
    if (!gameReady()) return out;
    if (!o.lastWater) { o.lastWater = t; save(o); }
    if (quiet(o, now)) {
      // a quiet night never builds up a reminder: the water clock restarts when it ends
      if (o.water) o.lastWater = t;
      save(o); return out;
    }
    const today = dayKey(now), hour = now.getHours();
    function once(id, fn){ if (o.sent[id] === today) return; if (fn()) { o.sent[id] = today; out.push(id); } }

    if (o.water && t - o.lastWater >= o.waterHours * 3600000) {
      o.lastWater = t; out.push('water');
      say('💧', 'Time for a glass of water', (o.waterHours === 1 ? 'It has been an hour. A few sips now.' : 'It has been ' + o.waterHours + ' hours. Take a break, drink a glass of water, stretch a little.') + (typeof window.ctWaterLine === 'function' ? ' ' + window.ctWaterLine() : ''), 'water');
    }
    // the Calm Corner check-in: off unless turned on; goes out once an evening, and not at all on a day you already did a reset (scripts/calm-corner.js)
    if (o.calm) once('calm', function(){
      if (hour < o.calmHour || (typeof window.ctCalmDoneToday === 'function' && window.ctCalmDoneToday())) return false;
      say('🕯️', 'A calm moment?', 'A few minutes in the Calm Corner when you are ready. No pressure, and nothing to lose by skipping.', 'calm'); return true;
    });
    if (o.login) once('login', function(){
      if (hour < o.loginHour || game.dailyRewardClaimed !== false) return false;
      say('🌅', 'Your daily reward is waiting', 'Open the game and claim it' + (game.loginStreak ? ' to keep your ' + game.loginStreak + '-day streak going.' : '.'), 'login'); return true;
    });
    if (o.guild && guildOpen()) {
      once('guild-daily', function(){
        if (hour < o.guildHour) return false;
        const runs = runsLeft(now), muster = musterReady(now);
        if (!runs && !muster) return false;
        const bits = []; if (runs) bits.push(runs + ' Vault or Court run' + (runs === 1 ? '' : 's') + ' left today'); if (muster) bits.push('the Guild Muster is ready');
        say('🏰', 'The guild is waiting', bits.join(' and ') + '.', 'guild'); return true;
      });
      once('guild-event', function(){
        if (hour < 10 || !eventUnclaimed(now)) return false;
        say('🎉', 'Event Night is on', 'It is Saturday: the Hall has a chest waiting, and Renown earns half again as much.', 'guild-event'); return true;
      });
      once('guild-reset', function(){
        if (now.getDay() !== 0 || hour < o.guildHour) return false;
        const left = raidLeft(); if (!left) return false;
        say('🗓️', 'The Tide Court resets tomorrow', left + ' of the ' + RAID_BOSSES + ' bosses are still standing this week.', 'guild-reset'); return true;
      });
    }
    // forget what was sent on earlier days so the record stays small
    Object.keys(o.sent).forEach(function(k){ if (o.sent[k] !== today) delete o.sent[k]; });
    save(o); return out;
  }

  // ---- calendar file ----
  function pad(n){ return String(n).padStart(2, '0'); }
  function esc(s){ return String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n'); }
  function fold(line){ const out = []; while (line.length > 74) { out.push(line.slice(0, 74)); line = ' ' + line.slice(74); } out.push(line); return out.join('\r\n'); }
  function icsText(o, now){
    o = clean(Object.assign({}, DEFAULTS, o || load())); now = now || new Date();
    const stamp = now.getUTCFullYear() + pad(now.getUTCMonth() + 1) + pad(now.getUTCDate()) + 'T' + pad(now.getUTCHours()) + pad(now.getUTCMinutes()) + pad(now.getUTCSeconds()) + 'Z';
    const d0 = now.getFullYear() + pad(now.getMonth() + 1) + pad(now.getDate());
    const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Daybreak Crimson Tide//Reminders//EN', 'CALSCALE:GREGORIAN', 'X-WR-CALNAME:Crimson Tide reminders'];
    function ev(id, title, body, hour, rrule){
      L.push('BEGIN:VEVENT', 'UID:' + id + '@daybreak-crimson-tide', 'DTSTAMP:' + stamp, 'DTSTART:' + d0 + 'T' + pad(hour) + '0000', 'DTEND:' + d0 + 'T' + pad(hour) + '1500', 'SUMMARY:' + esc(title), 'DESCRIPTION:' + esc(body), 'RRULE:' + rrule,
        'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + esc(title), 'TRIGGER:PT0S', 'END:VALARM', 'END:VEVENT');
    }
    if (o.water) {
      const hrs = []; for (let h = o.quietTo, n = 0; n < 24; h = (h + o.waterHours) % 24, n++) { if (quiet(o, new Date(2000, 0, 1, h))) break; if (hrs.indexOf(h) < 0) hrs.push(h); }
      if (hrs.length) { hrs.sort(function(a, b){ return a - b; }); ev('water', '💧 Drink a glass of water', 'A short break: a glass of water and a stretch.', hrs[0], 'FREQ=DAILY;BYHOUR=' + hrs.join(',') + ';BYMINUTE=0'); }
    }
    if (o.calm) ev('calm', '🕯️ Crimson Tide: Calm Corner', 'A few minutes in the Calm Corner when you are ready.', o.calmHour, 'FREQ=DAILY');
    if (o.login) ev('login', '🌅 Crimson Tide: daily reward', 'Log in to claim your daily reward and keep your streak.', o.loginHour, 'FREQ=DAILY');
    if (o.guild) {
      ev('guild-daily', '🏰 Crimson Tide: guild runs and Muster', 'Vault and Court runs reset every day, and the Guild Muster is ready.', o.guildHour, 'FREQ=DAILY');
      ev('guild-event', '🎉 Crimson Tide: Event Night', 'Saturday Event Night: claim the Hall chest. Renown +50% today.', 10, 'FREQ=WEEKLY;BYDAY=SA');
      ev('guild-reset', '🗓️ Crimson Tide: Tide Court resets tomorrow', 'The weekly Tide Court lockout resets on Monday. Finish the bosses you still need.', o.guildHour, 'FREQ=WEEKLY;BYDAY=SU');
    }
    L.push('END:VCALENDAR');
    return L.map(fold).join('\r\n') + '\r\n';
  }
  function download(){
    const txt = icsText();
    try {
      const url = URL.createObjectURL(new Blob([txt], { type: 'text/calendar;charset=utf-8' }));
      const a = document.createElement('a'); a.href = url; a.download = 'crimson-tide-reminders.ics'; document.body.appendChild(a); a.click();
      setTimeout(function(){ try { document.body.removeChild(a); URL.revokeObjectURL(url); } catch (e) {} }, 1500);
      return true;
    } catch (e) { return false; }
  }

  // ---- settings ----
  const oldSettings = window.showSettings;
  if (typeof oldSettings === 'function') {
    window.showSettings = function(){
      const r = oldSettings.apply(this, arguments);
      try {
        const diff = document.getElementById('landingDifficultyEdit');
        if (diff && !document.getElementById('ctTimedRemRow')) {
          const o = clean(load());
          const wrap = document.createElement('div'); wrap.id = 'ctTimedRemRow'; wrap.style.cssText = 'display:grid;gap:7px;';
          const sel = 'padding:6px;border:1px solid var(--sand);border-radius:6px;background:rgba(0,0,0,.35);color:var(--parchment);';
          const hours = function(id, v){ let s = '<select id="' + id + '" style="' + sel + '">'; for (let h = 0; h < 24; h++) s += '<option value="' + h + '"' + (h === v ? ' selected' : '') + '>' + pad(h) + ':00</option>'; return s + '</select>'; };
          const chk = function(id, on, text){ return '<label style="display:flex;align-items:center;gap:9px;font-size:.85rem;cursor:pointer;"><input id="' + id + '" type="checkbox"' + (on ? ' checked' : '') + '> ' + text + '</label>'; };
          wrap.innerHTML = '<label style="font-size:.8rem;color:var(--gold);">Timed reminders</label>' +
            chk('ctTrWater', o.water, '💧 Drink water every <select id="ctTrWaterH" style="' + sel + '">' + [1, 2, 3, 4].map(function(h){ return '<option value="' + h + '"' + (h === o.waterHours ? ' selected' : '') + '>' + h + (h === 1 ? ' hour' : ' hours') + '</option>'; }).join('') + '</select>') +
            chk('ctTrGuild', o.guild, '🏰 Guild and boss events (daily runs, Muster, Event Night, Court reset) at ' + hours('ctTrGuildAt', o.guildHour).replace('<select', '<select aria-label="Guild reminder time"')) +
            chk('ctTrLogin', o.login, '🌅 Daily log-in reward at ' + hours('ctTrLoginAt', o.loginHour).replace('<select', '<select aria-label="Log-in reminder time"')) +
            chk('ctTrCalm', o.calm, '🕯️ Calm Corner check-in at ' + hours('ctTrCalmAt', o.calmHour).replace('<select', '<select aria-label="Calm check-in time"')) +
            '<div style="font-size:.82rem;">🌙 Quiet hours: ' + hours('ctTrQFrom', o.quietFrom) + ' to ' + hours('ctTrQTo', o.quietTo) + '</div>' +
            '<div style="font-size:.74rem;opacity:.8;line-height:1.4;">These appear as a banner while the game is open and, with Phone reminders on, as a phone notification while it is in the background. A closed app cannot be woken: add the calendar file below to your phone calendar for that.</div>' +
            '<div style="display:flex;gap:8px;flex-wrap:wrap;"><button type="button" class="btn btn-small" id="ctTrTest">Send a test</button><button type="button" class="btn btn-small" id="ctTrIcs">Download calendar reminders (.ics)</button></div>';
          const read = function(){
            const n = clean(Object.assign(load(), {
              water: wrap.querySelector('#ctTrWater').checked, guild: wrap.querySelector('#ctTrGuild').checked, login: wrap.querySelector('#ctTrLogin').checked, calm: wrap.querySelector('#ctTrCalm').checked, calmHour: wrap.querySelector('#ctTrCalmAt').value,
              waterHours: wrap.querySelector('#ctTrWaterH').value, guildHour: wrap.querySelector('#ctTrGuildAt').value, loginHour: wrap.querySelector('#ctTrLoginAt').value,
              quietFrom: wrap.querySelector('#ctTrQFrom').value, quietTo: wrap.querySelector('#ctTrQTo').value }));
            n.lastWater = Date.now(); save(n);
          };
          wrap.addEventListener('change', read);
          wrap.querySelector('#ctTrTest').onclick = function(){
            say('💧', 'Reminder test', 'This is how a reminder looks. Drink a glass of water!', 'test');
            if (typeof window.ctReminderStatus === 'function' && !window.ctReminderStatus().on && typeof toast === 'function') toast('📵 Turn Phone reminders on above to also get these as phone notifications.', 4200);
            else if (typeof window.ctSendReminder === 'function') window.ctSendReminder('Reminder test', 'This is how a phone reminder looks.', 'test');
          };
          wrap.querySelector('#ctTrIcs').onclick = function(){ if (typeof toast === 'function') toast(download() ? '📅 Calendar file saved. Open it to add the reminders to your calendar.' : '📅 Could not create the calendar file on this device.', 4200); };
          const diffLabel = diff.previousElementSibling;
          // on a narrow phone the widest control (the theme picker) used to stretch the whole column past the screen edge and clip the text: let the column shrink
          try { if (getComputedStyle(diff.parentNode).display === 'grid') diff.parentNode.style.gridTemplateColumns = 'minmax(0,1fr)'; } catch (e) {}
          wrap.style.minWidth = '0';
          diff.parentNode.insertBefore(wrap, diffLabel || diff);
        }
      } catch (e) {}
      return r;
    };
  }

  window.ctTimedReminders = { tick: tick, prefs: function(){ return clean(load()); }, setPrefs: function(p){ const o = clean(Object.assign(load(), p || {})); save(o); return o; }, icsText: icsText, quiet: quiet, DEFAULTS: DEFAULTS };

  // The scheduler runs while the page lives. A background tab is throttled to about a minute, which is fine for hour-sized reminders; when the page becomes
  // visible again it checks at once, so a reminder that came due while the phone was locked is not missed.
  setInterval(function(){ try { tick(); } catch (e) {} }, 30000);
  document.addEventListener('visibilitychange', function(){ if (!document.hidden) { try { tick(); } catch (e) {} } });
})();
