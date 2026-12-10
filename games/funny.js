/* Shared engine for the 5 funny KaiOS games.
 * Offline by design: WebAudio sound/music (no audio files), localStorage
 * progress (same <game>_<user> keys as the older games), keypad + touch.
 * ES5 only, so it also runs on older KaiOS (Gecko 48) browsers. */
(function (root) {
  'use strict';

  function $(id) { return document.getElementById(id); }
  function storeGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function storeSet(k, v) { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } }
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function rnd(max) { return (Math.random() * max) | 0; }
  function choice(arr) { return arr[rnd(arr.length)]; }
  function vibrate(ms) { try { if (root.navigator && root.navigator.vibrate) root.navigator.vibrate(ms); } catch (e) {} }
  function shuffle(arr) {
    for (var i = arr.length - 1; i > 0; i--) {
      var j = rnd(i + 1), t = arr[i]; arr[i] = arr[j]; arr[j] = t;
    }
    return arr;
  }

  function userName() {
    var name = null;
    try {
      var p = new URLSearchParams(root.location.search);
      name = p.get('user');
    } catch (e) {}
    if (!name) {
      try {
        var u = JSON.parse(storeGet('wg_user') || 'null');
        if (u && u.name) name = u.name;
      } catch (e) {}
    }
    return name || 'guest';
  }

  /* ---------- progress: money / xp / level / missions ---------- */
  function xpNeeded(level) { return level * 120; }

  function loadProgress(key, makeDefault) {
    var s = null;
    try { s = JSON.parse(storeGet(key) || 'null'); } catch (e) { s = null; }
    var d = makeDefault();
    if (!s || typeof s !== 'object' || !s.user) s = d;
    for (var k in d) {
      if (Object.prototype.hasOwnProperty.call(d, k)) {
        if (s[k] === undefined) s[k] = d[k];
      }
    }
    ['money', 'xp', 'best', 'games', 'totalScore', 'wins'].forEach(function (f) {
      if (typeof s[f] !== 'number' || !isFinite(s[f]) || s[f] < 0) s[f] = 0;
    });
    if (typeof s.level !== 'number' || !isFinite(s.level) || s.level < 1) s.level = 1;
    if (!Array.isArray(s.missions)) s.missions = [];
    return s;
  }

  function addXp(state, n) {
    if (n <= 0) return 0;
    state.xp += n;
    var gained = 0;
    while (state.xp >= xpNeeded(state.level)) {
      state.xp -= xpNeeded(state.level);
      state.level++;
      state.money += state.level * 25;
      gained++;
    }
    return gained;
  }

  /* missions: defs have {id,title,type,target,reward}; valueOf(def) -> number */
  function syncMissions(state, defs, valueOf) {
    var rewards = [];
    defs.forEach(function (def) {
      var m = null, i;
      for (i = 0; i < state.missions.length; i++) {
        if (state.missions[i] && state.missions[i].id === def.id) { m = state.missions[i]; break; }
      }
      if (!m) { m = { id: def.id, progress: 0, done: false }; state.missions.push(m); }
      m.progress = valueOf(def);
      if (!m.done && m.progress >= def.target) {
        m.done = true;
        state.money += def.reward;
        rewards.push(def);
      }
    });
    return rewards;
  }

  function renderMissions(state, defs, valueOf, el) {
    if (!el) return;
    el.innerHTML = '';
    defs.forEach(function (def) {
      var val = Math.min(valueOf(def), def.target);
      var done = false, i;
      for (i = 0; i < state.missions.length; i++) {
        if (state.missions[i] && state.missions[i].id === def.id) done = !!state.missions[i].done;
      }
      var d = document.createElement('div');
      d.className = 'mitem';
      var bar = document.createElement('div');
      bar.className = 'bar mini';
      var fill = document.createElement('i');
      fill.style.width = Math.round(val / def.target * 100) + '%';
      fill.style.background = done ? '#22c55e' : 'var(--acc)';
      bar.appendChild(fill);
      var t = document.createElement('b');
      t.textContent = def.title;
      var info = document.createElement('span');
      info.textContent = val + '/' + def.target + ' · Reward ' + def.reward + ' coins' + (done ? ' · DONE ✓' : '');
      d.appendChild(t); d.appendChild(info); d.appendChild(bar);
      el.appendChild(d);
    });
  }

  /* ---------- audio: offline WebAudio SFX + tiny music loop ---------- */
  var MUSIC_PATTERNS = {
    happy:  { bass: 131, notes: [262, 330, 392, 330, 440, 392, 330, 294, 262, 330, 392, 523, 440, 392, 330, 294] },
    spooky: { bass: 110, notes: [220, 0, 262, 0, 233, 0, 220, 196, 220, 0, 262, 0, 294, 0, 262, 233] },
    pond:   { bass: 147, notes: [294, 370, 440, 370, 330, 370, 294, 330, 294, 370, 440, 587, 523, 440, 370, 330] },
    kitchen:{ bass: 98,  notes: [196, 247, 294, 247, 330, 294, 247, 196, 220, 247, 294, 392, 330, 294, 247, 220] }
  };

  function createAudio(muteKey) {
    var actx = null, master = null, musicTimer = null, step = 0, tune = null;
    var muted = storeGet(muteKey) === '1';

    function ensure() {
      try {
        if (!actx) {
          var AC = root.AudioContext || root.webkitAudioContext;
          if (!AC) return;
          actx = new AC();
          master = actx.createGain();
          master.gain.value = 0.85;
          master.connect(actx.destination);
        }
        if (actx.state === 'suspended') actx.resume();
      } catch (e) {}
    }

    function tone(freq, dur, type, vol, slideTo, delay) {
      if (!actx || muted) return;
      try {
        var t = actx.currentTime + (delay || 0);
        var o = actx.createOscillator(), g = actx.createGain();
        o.type = type || 'sine';
        o.frequency.setValueAtTime(Math.max(20, freq), t);
        if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(vol || 0.08, t + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        o.connect(g); g.connect(master);
        o.start(t); o.stop(t + dur + 0.03);
      } catch (e) {}
    }

    function noise(dur, vol, low) {
      if (!actx || muted) return;
      try {
        var n = Math.floor(actx.sampleRate * dur);
        var buf = actx.createBuffer(1, n, actx.sampleRate);
        var data = buf.getChannelData(0);
        for (var i = 0; i < n; i++) data[i] = Math.random() * 2 - 1;
        var src = actx.createBufferSource();
        src.buffer = buf;
        var g = actx.createGain();
        g.gain.setValueAtTime(vol || 0.1, actx.currentTime);
        g.gain.exponentialRampToValueAtTime(0.0001, actx.currentTime + dur);
        var f = actx.createBiquadFilter();
        f.type = low ? 'lowpass' : 'bandpass';
        f.frequency.value = low ? 500 : 1200;
        src.connect(f); f.connect(g); g.connect(master);
        src.start(actx.currentTime);
      } catch (e) {}
    }

    function startMusic(kind) {
      stopMusic();
      tune = MUSIC_PATTERNS[kind] || MUSIC_PATTERNS.happy;
      step = 0;
      musicTimer = setInterval(function () {
        if (muted || !actx) return;
        var note = tune.notes[step % tune.notes.length];
        if (note) tone(note, 0.16, 'triangle', 0.028);
        if (step % 8 === 0) tone(tune.bass, 0.35, 'sine', 0.045, tune.bass * 0.98);
        if (step % 8 === 4) tone(tune.bass * 1.5, 0.3, 'sine', 0.033);
        step++;
      }, 165);
    }

    function stopMusic() {
      if (musicTimer) { clearInterval(musicTimer); musicTimer = null; }
    }

    return {
      ensure: ensure,
      tone: tone,
      noise: noise,
      isMuted: function () { return muted; },
      setMuted: function (m) {
        muted = !!m;
        storeSet(muteKey, muted ? '1' : '0');
        if (muted) stopMusic();
      },
      toggle: function () { this.setMuted(!muted); return muted; },
      click: function () { tone(500, 0.06, 'square', 0.045); },
      move: function () { tone(320, 0.03, 'triangle', 0.02, 360); },
      good: function () { tone(740, 0.09, 'triangle', 0.1, 990); },
      coin: function () { tone(988, 0.07, 'square', 0.06); tone(1319, 0.12, 'square', 0.06, null, 0.07); },
      flip: function () { tone(620, 0.08, 'square', 0.06, 900); },
      pop: function () { tone(420, 0.07, 'sine', 0.12, 180); noise(0.06, 0.08, true); },
      slap: function () { noise(0.1, 0.16, false); tone(180, 0.1, 'sine', 0.12, 70); },
      splash: function () { noise(0.3, 0.14, true); tone(300, 0.25, 'sine', 0.06, 90); },
      buzz: function () { tone(190, 0.22, 'sawtooth', 0.05, 150); },
      bad: function () { tone(280, 0.4, 'sawtooth', 0.11, 80); },
      hurt: function () { tone(220, 0.3, 'square', 0.12, 60); noise(0.12, 0.1, true); },
      whoosh: function () { noise(0.18, 0.09, false); },
      level: function () { [523, 659, 784, 1047].forEach(function (f, i) { setTimeout(function () { tone(f, 0.16, 'triangle', 0.1); }, i * 100); }); },
      win: function () { [523, 659, 784, 1047, 784, 1047, 1319].forEach(function (f, i) { setTimeout(function () { tone(f, 0.22, 'triangle', 0.11); }, i * 110); }); },
      lose: function () { [392, 330, 262, 196].forEach(function (f, i) { setTimeout(function () { tone(f, 0.24, 'triangle', 0.1); }, i * 140); }); },
      startMusic: startMusic,
      stopMusic: stopMusic
    };
  }

  function unlockOnFirstGesture(audio) {
    var done = false;
    function go() { if (!done) { done = true; audio.ensure(); } }
    document.addEventListener('pointerdown', go);
    document.addEventListener('touchstart', go, { passive: true });
    document.addEventListener('keydown', go);
  }

  /* ---------- KaiOS keys ---------- */
  /* returns: up down left right ok softleft softright back star hash digit */
  function normalizeKey(e) {
    var k = e.key || '', c = e.keyCode || 0;
    if (k === 'ArrowUp' || k === '2' || c === 38 || c === 50) return 'up';
    if (k === 'ArrowDown' || k === '8' || c === 40 || c === 56) return 'down';
    if (k === 'ArrowLeft' || k === '4' || c === 37 || c === 52) return 'left';
    if (k === 'ArrowRight' || k === '6' || c === 39 || c === 54) return 'right';
    if (k === 'Enter' || k === '5' || k === ' ' || c === 13 || c === 53 || c === 32) return 'ok';
    if (k === 'SoftLeft' || c === 112) return 'softleft';
    if (k === 'SoftRight' || c === 113) return 'softright';
    if (k === 'Escape' || k === 'Backspace' || k === '0' || c === 27 || c === 48 || c === 8) return 'back';
    if (k === '*' || c === 106) return 'star';
    if (k === '#' || c === 35) return 'hash';
    if (k >= '0' && k <= '9') return 'digit';
    return null;
  }

  /* ---------- overlays + menu navigation ---------- */
  function activeOverlay() { return document.querySelector('.overlay:not(.hidden)'); }

  function show(id) {
    var list = document.querySelectorAll('.overlay'), i;
    for (i = 0; i < list.length; i++) list[i].classList.add('hidden');
    if (id) {
      var el = $(id);
      if (el) {
        el.classList.remove('hidden');
        var b = el.querySelector('button');
        if (b) { try { b.focus(); } catch (e) {} }
      }
    }
  }

  /* If an overlay is open, consume navigation keys. Returns true when consumed. */
  function overlayKeys(key) {
    var ov = activeOverlay();
    if (!ov) return false;
    var all = ov.querySelectorAll('button'), out = [], i;
    for (i = 0; i < all.length; i++) if (!all[i].disabled) out.push(all[i]);
    if (!out.length) return false;
    var idx = -1;
    for (i = 0; i < out.length; i++) if (out[i] === document.activeElement) idx = i;
    if (key === 'down' || key === 'right') idx = idx < 0 ? 0 : (idx + 1) % out.length;
    else if (key === 'up' || key === 'left') idx = idx < 0 ? out.length - 1 : (idx - 1 + out.length) % out.length;
    else if (key === 'ok') {
      var target = idx < 0 ? out[0] : out[idx];
      try { target.click(); } catch (e) {}
      return true;
    } else return false;
    try { out[idx].focus(); } catch (e) {}
    return true;
  }

  var toastTimer = null;
  function toast(msg) {
    var el = $('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('show'); }, 2300);
  }

  function rrect(ctx, x, y, w, h, r) {
    var rr = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
  }

  function emoji(ctx, ch, x, y, size, alpha) {
    ctx.save();
    if (alpha !== undefined) ctx.globalAlpha = alpha;
    ctx.font = size + 'px serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(ch, x, y);
    ctx.restore();
  }

  /* floating score texts + burst particles, drawn on a game canvas */
  function makeFx() {
    var parts = [], texts = [];
    return {
      burst: function (x, y, color, n) {
        for (var i = 0; i < (n || 12); i++) {
          var a = Math.random() * Math.PI * 2, sp = 40 + Math.random() * 110;
          parts.push({ x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 40, life: 0.55, max: 0.55, color: color || '#ffd166', size: 2 + Math.random() * 2.5 });
        }
      },
      text: function (x, y, str, color) {
        texts.push({ x: x, y: y, str: str, color: color || '#fff', life: 0.9 });
      },
      update: function (dt) {
        var i;
        for (i = parts.length - 1; i >= 0; i--) {
          var p = parts[i];
          p.life -= dt;
          if (p.life <= 0) { parts.splice(i, 1); continue; }
          p.vy += 170 * dt; p.x += p.vx * dt; p.y += p.vy * dt;
        }
        for (i = texts.length - 1; i >= 0; i--) {
          texts[i].life -= dt;
          texts[i].y -= 34 * dt;
          if (texts[i].life <= 0) texts.splice(i, 1);
        }
      },
      draw: function (ctx) {
        var i;
        for (i = 0; i < parts.length; i++) {
          var p = parts[i];
          ctx.globalAlpha = Math.max(0, p.life / p.max);
          ctx.fillStyle = p.color;
          ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
        }
        ctx.globalAlpha = 1;
        ctx.font = 'bold 15px system-ui,sans-serif';
        ctx.textAlign = 'center';
        for (i = 0; i < texts.length; i++) {
          var t = texts[i];
          ctx.globalAlpha = Math.min(1, t.life * 1.8);
          ctx.fillStyle = '#000';
          ctx.fillText(t.str, t.x + 1, t.y + 1);
          ctx.fillStyle = t.color;
          ctx.fillText(t.str, t.x, t.y);
        }
        ctx.globalAlpha = 1;
      },
      clear: function () { parts = []; texts = []; }
    };
  }

  /* ---------- Matiks-style duel system: tiers, Elo, bot difficulty ---------- */
  var TIERS = [
    { name: 'Novice', icon: '🌱', min: 0 },
    { name: 'Bronze', icon: '🥉', min: 900 },
    { name: 'Silver', icon: '🥈', min: 1100 },
    { name: 'Gold', icon: '🥇', min: 1300 },
    { name: 'Platinum', icon: '💠', min: 1500 },
    { name: 'Diamond', icon: '💎', min: 1700 },
    { name: 'Master', icon: '👑', min: 1900 },
    { name: 'Grandmaster', icon: '🏆', min: 2100 }
  ];
  function tierOf(rating) {
    var t = TIERS[0], i;
    for (i = TIERS.length - 1; i >= 0; i--) {
      if (rating >= TIERS[i].min) { t = TIERS[i]; break; }
    }
    var next = null;
    for (i = 0; i < TIERS.length; i++) {
      if (TIERS[i].min > rating) { next = TIERS[i]; break; }
    }
    return { name: t.name, icon: t.icon, min: t.min, next: next ? (next.min - rating) + ' pts to ' + next.name : null };
  }
  function eloDelta(myRating, oppRating, result) {
    var expected = 1 / (1 + Math.pow(10, (oppRating - myRating) / 400));
    return Math.round(32 * (result - expected));
  }
  var DIFFS = {
    easy:   { label: 'Easy 😊',     offset: -250, acc: 0.62, speedMul: 1.55, coinBonus: 5,  names: ['Chintu Bot', 'Slow-Mo Bot', 'Cutie Bot'] },
    normal: { label: 'Normal 🙂',    offset: -40,  acc: 0.80, speedMul: 1.0,  coinBonus: 15, names: ['Speedy Rani', 'Calc-u-Lator', 'Mathu Bhaiya'] },
    hard:   { label: 'Hard 😤',     offset: 150,  acc: 0.90, speedMul: 0.72, coinBonus: 30, names: ['Turbo Teja', 'Professor Pro', 'Lightning Lekha'] },
    expert: { label: 'Expert 💀',   offset: 320,  acc: 0.97, speedMul: 0.5,  coinBonus: 50, names: ['Turbo Titan', 'Grandma Genius', 'Equation Emperor'] }
  };
  function fixDuelState(state) {
    if (typeof state.rating !== 'number' || !isFinite(state.rating) || state.rating < 100) state.rating = 1000;
    ['wins', 'losses', 'draws', 'winStreak', 'bestWinStreak'].forEach(function (f) {
      if (typeof state[f] !== 'number' || !isFinite(state[f]) || state[f] < 0) state[f] = 0;
    });
    if (!DIFFS[state.diff]) state.diff = 'normal';
    return state;
  }
  function oppRating(state) {
    var d = DIFFS[state.diff] || DIFFS.normal;
    return Math.max(300, Math.round(state.rating + d.offset + (Math.random() * 100 - 50)));
  }
  /* result: 1 win, 0 loss, 0.5 draw. Returns rating delta actually applied. */
  function applyDuelResult(state, opp, result) {
    var delta = eloDelta(state.rating, opp, result);
    state.rating = Math.max(100, state.rating + delta);
    if (result === 1) {
      state.wins++; state.winStreak++;
      state.bestWinStreak = Math.max(state.bestWinStreak, state.winStreak);
      state.best = Math.max(state.best || 0, state.rating);
    } else if (result === 0) {
      state.losses++; state.winStreak = 0;
    } else {
      state.draws++; state.winStreak = 0;
    }
    return delta;
  }
  function botName(diffKey) {
    var d = DIFFS[diffKey] || DIFFS.normal;
    return d.names[rnd(d.names.length)];
  }

  root.Kai = {
    $: $,
    storeGet: storeGet,
    storeSet: storeSet,
    clamp: clamp,
    rnd: rnd,
    choice: choice,
    shuffle: shuffle,
    vibrate: vibrate,
    userName: userName,
    xpNeeded: xpNeeded,
    loadProgress: loadProgress,
    addXp: addXp,
    syncMissions: syncMissions,
    renderMissions: renderMissions,
    createAudio: createAudio,
    unlockOnFirstGesture: unlockOnFirstGesture,
    normalizeKey: normalizeKey,
    activeOverlay: activeOverlay,
    showOverlay: show,
    overlayKeys: overlayKeys,
    toast: toast,
    rrect: rrect,
    emoji: emoji,
    makeFx: makeFx,
    TIERS: TIERS,
    tierOf: tierOf,
    eloDelta: eloDelta,
    DIFFS: DIFFS,
    fixDuelState: fixDuelState,
    oppRating: oppRating,
    applyDuelResult: applyDuelResult,
    botName: botName
  };
})(typeof window !== 'undefined' ? window : this);
