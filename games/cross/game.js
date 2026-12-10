'use strict';
var Kai = window.Kai;
var $ = Kai.$;
var KEY = 'cross_' + Kai.userName();
var audio = Kai.createAudio('cross_muted');
Kai.unlockOnFirstGesture(audio);

var TIME_LIMIT = 90;
var CONF = {
  easy:   { max: 9,  hide: 2 },
  normal: { max: 14, hide: 3 },
  hard:   { max: 24, hide: 4 },
  expert: { max: 39, hide: 4 }
};
var MISSIONS = [
  { id: 'win5', title: 'Jeeto 5 ranked duels', type: 'wins', target: 5, reward: 150 },
  { id: 'win20', title: 'Jeeto 20 ranked duels', type: 'wins', target: 20, reward: 450 },
  { id: 'gold', title: 'Rating 1300 tak pahuncho (Gold 🥇)', type: 'best', target: 1300, reward: 400 },
  { id: 'solve15', title: '15 puzzles pura bharo total', type: 'solved', target: 15, reward: 350 },
  { id: 'streak5', title: '5 duels lagataar jeeto', type: 'bestStreak', target: 5, reward: 350 }
];
var JOKES = [
  'Bot bola: "Main toh cross ka baap hoon!" 🤖',
  'Number bola: "Mujhe sahi jagah lagao!" 🔢',
  'Bot bola: "Plus minus me main professor!" 👨‍🏫',
  'Cross bola: "Seedha chalo, cross bano!" ✖️'
];

function defaultState() {
  return { user: Kai.userName(), money: 0, xp: 0, level: 1, best: 1000, games: 0, solved: 0, totalScore: 0,
    rating: 1000, wins: 0, losses: 0, draws: 0, winStreak: 0, bestWinStreak: 0, diff: 'normal', missions: [] };
}
var state = Kai.fixDuelState(Kai.loadProgress(KEY, defaultState));
if (state.best < state.rating) state.best = state.rating;
function save() { Kai.storeSet(KEY, JSON.stringify(state)); }
function missionValue(def) {
  if (def.type === 'wins') return state.wins;
  if (def.type === 'best') return state.best;
  if (def.type === 'solved') return state.solved;
  if (def.type === 'bestStreak') return state.bestWinStreak;
  return 0;
}
function checkMissions() {
  Kai.syncMissions(state, MISSIONS, missionValue).forEach(function (def) {
    audio.coin();
    Kai.toast('Mission: ' + def.title + ' +' + def.reward + ' 🪙');
  });
}

function pickOp() {
  var r = Math.random();
  if (r < 0.3) return '+';
  if (r < 0.55) return '−';
  if (r < 0.85) return '×';
  return '÷';
}
function applyOp(a, op, b) {
  if (op === '+') return a + b;
  if (op === '−') return a >= b ? a - b : null;
  if (op === '×') return a * b <= 300 ? a * b : null;
  if (op === '÷') return (b !== 0 && a % b === 0) ? a / b : null;
  return null;
}
function genPuzzle() {
  var conf = CONF[state.diff];
  for (var attempt = 0; attempt < 400; attempt++) {
    var nums = [], i;
    for (i = 0; i < 6; i++) nums.push(2 + Kai.rnd(conf.max - 1));
    var rowOps = [pickOp(), pickOp(), pickOp()];
    var colOps = [pickOp(), pickOp(), pickOp(), pickOp()];
    var R1 = applyOp(nums[0], rowOps[0], nums[1]);
    var R2 = applyOp(nums[2], rowOps[1], nums[3]);
    var R3 = applyOp(nums[4], rowOps[2], nums[5]);
    var s1 = applyOp(nums[0], colOps[0], nums[2]);
    var R4 = s1 === null ? null : applyOp(s1, colOps[2], nums[4]);
    var s2 = applyOp(nums[1], colOps[1], nums[3]);
    var R5 = s2 === null ? null : applyOp(s2, colOps[3], nums[5]);
    var results = [R1, R2, R3, R4, R5];
    var ok = true;
    results.forEach(function (r) { if (r === null || r < 0 || r > 300) ok = false; });
    if (!ok) continue;
    var hidden = [];
    var order = Kai.shuffle([0, 1, 2, 3, 4, 5]);
    for (i = 0; i < conf.hide; i++) hidden.push(order[i]);
    var bankVals = hidden.map(function (hi) { return nums[hi]; });
    var decoys = 0, guard = 0;
    while (decoys < 2 && guard < 60) {
      guard++;
      var dv = 2 + Kai.rnd(conf.max + 2);
      if (bankVals.indexOf(dv) < 0) { bankVals.push(dv); decoys++; }
    }
    Kai.shuffle(bankVals);
    return { nums: nums, rowOps: rowOps, colOps: colOps, results: results, hidden: hidden, bankVals: bankVals };
  }
  return null;
}

var game = {
  mode: 'menu', ranked: true, score: 0, timeLeft: TIME_LIMIT,
  botFilled: 0, botT: 2.0, claimed: false, finished: false, solvedFlag: false
};
var bot = { name: 'Bot', rating: 1000 };
var RESULT = 0;
var puzzle = null;
var cells = [];      // per pos 0..5: {hidden, val, bankIdx}
var selectable = []; // hidden pos indices
var sel = 0;         // index into selectable
var zone = 'cell';   // 'cell' | 'bank'
var bank = [];       // {v, usedBy}
var bankSel = 0;

function correctCount() {
  var n = 0;
  cells.forEach(function (c, i) { if (c.hidden && c.val === puzzle.nums[i]) n++; });
  return n;
}
function setFeedback(msg, cls) {
  var el = $('feedback');
  if (!el) return;
  el.textContent = msg;
  el.className = 'feedback' + (cls ? ' ' + cls : '');
}
function refreshHud() {
  var total = puzzle ? puzzle.hidden.length : 3;
  if ($('gscore')) $('gscore').textContent = game.score;
  if ($('gfilled')) $('gfilled').textContent = correctCount() + '/' + total;
  if ($('gtime')) $('gtime').textContent = Math.max(0, Math.ceil(game.timeLeft));
  if ($('barYou')) $('barYou').style.width = Math.round(correctCount() / total * 100) + '%';
  if ($('barBot')) $('barBot').style.width = Math.round(game.botFilled / total * 100) + '%';
  if ($('numYou')) $('numYou').textContent = correctCount();
  if ($('numBot')) $('numBot').textContent = game.botFilled;
  if ($('botNameHud')) $('botNameHud').textContent = bot.name;
}
function posRC(pos) { return { r: (pos / 2) | 0, c: pos % 2 }; }

function render() {
  var grid = $('xgrid');
  if (!grid || !puzzle) return;
  grid.innerHTML = '';
  function cellAt(r, c) {
    var posMap = { '0,0': 0, '0,2': 1, '2,0': 2, '2,2': 3, '4,0': 4, '4,2': 5 };
    var key = r + ',' + c;
    if (posMap[key] !== undefined) {
      var pi = posMap[key], cell = cells[pi];
      if (!cell.hidden) {
        var d = document.createElement('div');
        d.className = 'xcell res';
        d.textContent = cell.val;
        return d;
      }
      var b = document.createElement('button');
      b.type = 'button';
      var cls = 'xcell';
      if (selectable[sel] === pi && zone === 'cell') cls += ' sel';
      else if (selectable[sel] === pi) cls += ' sel';
      if (cell.val !== null && cell.val !== undefined) {
        cls += (cell.val === puzzle.nums[pi]) ? ' filled' : ' bad';
      } else cls += ' blankcell';
      b.className = cls;
      b.textContent = cell.val !== null && cell.val !== undefined ? cell.val : '?';
      (function (p) {
        b.addEventListener('click', function () {
          audio.ensure();
          var si = selectable.indexOf(p);
          if (si >= 0) { sel = si; zone = 'cell'; audio.move(); render(); }
        });
      })(pi);
      return b;
    }
    var d2 = document.createElement('div');
    var txt = '', cls2 = 'xcell empty';
    if (r === 0 && c === 1) { txt = puzzle.rowOps[0]; cls2 = 'xcell op'; }
    else if (r === 0 && c === 3) { txt = '=' + puzzle.results[0]; cls2 = 'xcell res'; }
    else if (r === 1 && c === 0) { txt = puzzle.colOps[0]; cls2 = 'xcell op'; }
    else if (r === 1 && c === 2) { txt = puzzle.colOps[1]; cls2 = 'xcell op'; }
    else if (r === 2 && c === 1) { txt = puzzle.rowOps[1]; cls2 = 'xcell op'; }
    else if (r === 2 && c === 3) { txt = '=' + puzzle.results[1]; cls2 = 'xcell res'; }
    else if (r === 3 && c === 0) { txt = puzzle.colOps[2]; cls2 = 'xcell op'; }
    else if (r === 3 && c === 2) { txt = puzzle.colOps[3]; cls2 = 'xcell op'; }
    else if (r === 4 && c === 1) { txt = puzzle.rowOps[2]; cls2 = 'xcell op'; }
    else if (r === 4 && c === 3) { txt = '=' + puzzle.results[2]; cls2 = 'xcell res'; }
    else if (r === 5 && c === 0) { txt = '=' + puzzle.results[3]; cls2 = 'xcell res'; }
    else if (r === 5 && c === 2) { txt = '=' + puzzle.results[4]; cls2 = 'xcell res'; }
    d2.className = cls2;
    d2.textContent = txt;
    return d2;
  }
  for (var r = 0; r < 6; r++) {
    for (var c = 0; c < 4; c++) grid.appendChild(cellAt(r, c));
  }
  // bank
  var bankRow = $('bankrow');
  if (bankRow) {
    bankRow.innerHTML = '';
    bank.forEach(function (item, i) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'bankbtn' + (item.usedBy >= 0 ? ' used' : '') + (zone === 'bank' && bankSel === i ? ' sel' : '');
      b.textContent = item.v;
      (function (idx) {
        b.addEventListener('click', function () {
          audio.ensure();
          if (game.mode !== 'playing') return;
          zone = 'bank'; bankSel = idx;
          placeFromBank();
        });
      })(i);
      bankRow.appendChild(b);
    });
    var cb = document.createElement('button');
    cb.type = 'button';
    cb.className = 'bankbtn' + (zone === 'bank' && bankSel === bank.length ? ' sel' : '');
    cb.textContent = '✕';
    cb.addEventListener('click', function () {
      audio.ensure();
      if (game.mode !== 'playing') return;
      zone = 'bank'; bankSel = bank.length;
      placeFromBank();
    });
    bankRow.appendChild(cb);
  }
  var zh = $('zonehint');
  if (zh) zh.innerHTML = zone === 'bank'
    ? 'Bank zone: <b>5</b> lagao · ✕ hatao · D-pad number chuno'
    : 'Cell chuno, <b>5</b> dabao, bank se number lagao!';
  refreshHud();
}
function placeFromBank() {
  if (game.mode !== 'playing' || game.finished) return;
  var pi = selectable[sel];
  if (pi === undefined) return;
  var cell = cells[pi];
  if (bankSel >= bank.length) {
    // clear
    if (cell.bankIdx >= 0) { bank[cell.bankIdx].usedBy = -1; }
    cell.bankIdx = -1; cell.val = null;
    audio.click();
    zone = 'cell';
    setFeedback('Cell khali kar diya.', '');
    render();
    return;
  }
  var item = bank[bankSel];
  if (item.usedBy >= 0 && item.usedBy !== pi) {
    audio.buzz();
    setFeedback('Yeh number pehle se laga hai! Pehle hatao.', 'bad');
    return;
  }
  if (cell.bankIdx >= 0 && cell.bankIdx !== bankSel) bank[cell.bankIdx].usedBy = -1;
  var wasCorrect = cell.hidden && cell.val === puzzle.nums[pi];
  cell.bankIdx = bankSel;
  cell.val = item.v;
  item.usedBy = pi;
  zone = 'cell';
  if (item.v === puzzle.nums[pi]) {
    if (!wasCorrect) game.score += 30;
    audio.good(); audio.coin();
    Kai.vibrate(35);
    setFeedback('Sahi jagah! ✅ ' + correctCount() + '/' + puzzle.hidden.length, 'good');
    render();
    if (correctCount() >= puzzle.hidden.length) {
      game.score += 100;
      game.solvedFlag = true;
      endDuel(1, 'Tumne pura cross pehle bhar diya! ✖️');
    }
  } else {
    audio.bad();
    Kai.vibrate(90);
    setFeedback('Yeh number yahan nahi jayega! 😅', 'bad');
    render();
  }
}
function moveSel(key) {
  if (zone === 'bank') {
    var total = bank.length + 1;
    if (key === 'right' || key === 'down') bankSel = (bankSel + 1) % total;
    else if (key === 'left' || key === 'up') bankSel = (bankSel - 1 + total) % total;
    audio.move();
    render();
    return;
  }
  var pi = selectable[sel];
  var rc = posRC(pi);
  var nr = rc.r, nc = rc.c;
  if (key === 'left') nc = Math.max(0, nc - 1);
  else if (key === 'right') nc = Math.min(1, nc + 1);
  else if (key === 'up') nr = Math.max(0, nr - 1);
  else if (key === 'down') nr = Math.min(2, nr + 1);
  var targetPos = nr * 2 + nc;
  var si = selectable.indexOf(targetPos);
  if (si >= 0 && si !== sel) { sel = si; audio.move(); render(); }
}
function updateMenu() {
  var tier = Kai.tierOf(state.rating);
  if ($('userinfo')) $('userinfo').textContent = 'Player: ' + state.user;
  if ($('mtier')) $('mtier').textContent = tier.icon + ' ' + tier.name + ' · ' + state.rating + (tier.next ? ' · ' + tier.next : '');
  if ($('mstats')) $('mstats').textContent = state.wins + 'W · ' + state.losses + 'L · ' + state.draws + 'D · Puzzles bhare ' + state.solved + ' · Lv ' + state.level + ' · 🪙 ' + state.money;
  if ($('mjoke')) $('mjoke').textContent = Kai.choice(JOKES);
  var btns = document.querySelectorAll('#diffLine button');
  for (var i = 0; i < btns.length; i++) btns[i].className = btns[i].getAttribute('data-diff') === state.diff ? 'on' : '';
  var m1 = $('mute'), m2 = $('muteMenu');
  if (m1) m1.textContent = audio.isMuted() ? 'Sound: Off' : 'Sound: On';
  if (m2) m2.textContent = audio.isMuted() ? 'Sound: Off' : 'Sound: On';
}
function addXpToast(n) {
  var gained = Kai.addXp(state, n);
  if (gained) { audio.level(); Kai.toast('Level up! Lv ' + state.level + ' 🎉'); }
}
function runCoins() {
  var base = Math.floor(game.score / 8) + correctCount() * 5;
  if (game.finished && RESULT === 1) base += 20 + (Kai.DIFFS[state.diff].coinBonus || 0);
  return base;
}
function claimRun() {
  if (game.claimed || !game.finished) return;
  game.claimed = true;
  state.money += runCoins();
  if (game.solvedFlag) state.solved++;
  state.totalScore += game.score;
  addXpToast(RESULT === 1 ? 24 : 6 + correctCount() * 2);
  checkMissions();
  save();
}
function endDuel(result, reason) {
  if (game.mode !== 'playing' || game.finished) return;
  game.finished = true;
  RESULT = result;
  game.mode = 'over';
  audio.stopMusic();
  var delta = 0, tierBefore = Kai.tierOf(state.rating);
  if (game.ranked) delta = Kai.applyDuelResult(state, bot.rating, result);
  else state.best = Math.max(state.best, state.rating);
  state.games++;
  claimRun();
  save();
  var tier = Kai.tierOf(state.rating);
  if (result === 1) { audio.win(); Kai.vibrate(80); }
  else if (result === 0) { audio.lose(); Kai.vibrate(120); }
  else audio.level();
  if ($('otitle')) $('otitle').textContent = result === 1 ? 'Jeet Gaye! 🏆' : result === 0 ? 'Haar Gaye 💀' : 'Draw! 🤝';
  if ($('otext')) $('otext').textContent = (result === 1 ? 'Cross bhar diya bot se pehle! ✖️ ' : result === 0 ? bot.name + ' ne pehle bhar diya. ' : 'Barabar bhar paaye! ') + (reason || '');
  if ($('otier')) $('otier').textContent = tier.icon + ' ' + tier.name + ' · ' + state.rating + (tier.name !== tierBefore.name && result === 1 ? ' · TIER UP! 🎉' : '');
  if ($('orating')) $('orating').innerHTML = game.ranked
    ? 'Rating: <b>' + (delta >= 0 ? '+' : '') + delta + '</b> (vs ' + bot.name + ' ' + bot.rating + ')'
    : '<b>Practice</b> — rating change nahi hua';
  if ($('oscore')) $('oscore').textContent = game.score;
  if ($('ofilled')) $('ofilled').textContent = correctCount() + '/' + puzzle.hidden.length + ' (bot ' + game.botFilled + ')';
  if ($('ocoins')) $('ocoins').textContent = runCoins();
  refreshHud();
  Kai.showOverlay('over');
}
function startDuel(ranked) {
  puzzle = genPuzzle();
  if (!puzzle) { Kai.toast('Puzzle nahi bana, dobara dabao!'); return; }
  game.ranked = !!ranked;
  game.score = 0; game.timeLeft = TIME_LIMIT; game.botFilled = 0; game.botT = 2.2;
  game.claimed = false; game.finished = false; game.solvedFlag = false;
  RESULT = 0;
  bot.name = Kai.botName(state.diff);
  bot.rating = Kai.oppRating(state);
  cells = puzzle.nums.map(function (n, i) {
    var hidden = puzzle.hidden.indexOf(i) >= 0;
    return { hidden: hidden, val: hidden ? null : n, bankIdx: -1 };
  });
  selectable = puzzle.hidden.slice().sort(function (a, b) { return a - b; });
  bank = puzzle.bankVals.map(function (v) { return { v: v, usedBy: -1 }; });
  sel = 0; bankSel = 0; zone = 'cell';
  game.mode = 'playing';
  Kai.showOverlay(null);
  audio.ensure(); audio.click(); audio.startMusic('happy');
  render();
  setFeedback('DUEL! ⚔️ Pehle pura bharo jeetoge!', '');
  Kai.toast(ranked ? 'Ranked! 🥇 Bot: ' + bot.name + ' (' + bot.rating + ')' : 'Practice — maze karo!');
}
function togglePause() {
  if (game.mode === 'playing') {
    game.mode = 'paused'; audio.stopMusic();
    if ($('pscore')) $('pscore').textContent = game.score;
    if ($('pfixed')) $('pfixed').textContent = correctCount();
    Kai.showOverlay('pausev');
  } else if (game.mode === 'paused') {
    game.mode = 'playing'; audio.startMusic('happy');
    Kai.showOverlay(null); audio.click();
  }
}
function openMenu() {
  if (game.mode === 'playing' || game.mode === 'paused') {
    if (game.ranked && !game.finished) Kai.applyDuelResult(state, bot.rating, 0);
    game.finished = true;
    game.mode = 'menu';
    save();
  }
  audio.stopMusic();
  updateMenu();
  Kai.showOverlay('menu');
}

function update(dt) {
  if (game.mode !== 'playing' || !puzzle) return;
  game.timeLeft -= dt;
  if (game.timeLeft <= 0) {
    game.timeLeft = 0; refreshHud();
    var mine = correctCount();
    if (mine > game.botFilled) endDuel(1, 'Time khatam — tum aage the!');
    else if (mine < game.botFilled) endDuel(0, 'Time khatam — bot aage tha.');
    else endDuel(0.5, 'Time khatam — barabar bhar paaye!');
    return;
  }
  var diff = Kai.DIFFS[state.diff];
  game.botT -= dt;
  if (game.botT <= 0) {
    if (Math.random() < diff.acc && game.botFilled < puzzle.hidden.length) {
      game.botFilled++;
      setFeedback(bot.name + ' ne ek cell bhar diya... ' + game.botFilled + '/' + puzzle.hidden.length + ' 🤖', 'botline');
      audio.tone(300, 0.05, 'square', 0.02, 340);
      refreshHud();
      if (game.botFilled >= puzzle.hidden.length) { endDuel(0, bot.name + ' ne pehle pura bhar diya!'); return; }
    }
    game.botT = 3.4 * diff.speedMul * (0.85 + Math.random() * 0.3);
  }
  refreshHud();
}
var lastFrame = 0;
function loop(now) {
  if (!lastFrame) lastFrame = now;
  var dt = (now - lastFrame) / 1000;
  lastFrame = now;
  if (dt > 0.1) dt = 0.1;
  update(dt);
  requestAnimationFrame(loop);
}

window.addEventListener('keydown', function (e) {
  var key = Kai.normalizeKey(e);
  if (!key) return;
  if (Kai.overlayKeys(key)) { e.preventDefault(); audio.ensure(); return; }
  if (game.mode !== 'playing') {
    if (key === 'back' && game.mode === 'paused') { e.preventDefault(); togglePause(); }
    return;
  }
  e.preventDefault(); audio.ensure();
  if (key === 'up' || key === 'down' || key === 'left' || key === 'right') moveSel(key);
  else if (key === 'ok') {
    if (zone === 'cell') {
      zone = 'bank'; bankSel = 0; audio.flip();
      setFeedback('Bank se number chuno, 5 lagao!', '');
      render();
    } else placeFromBank();
  }
  else if (key === 'back' || key === 'star') {
    if (zone === 'bank') { zone = 'cell'; audio.click(); render(); }
    else togglePause();
  }
});
document.addEventListener('visibilitychange', function () {
  if (document.hidden && game.mode === 'playing') togglePause();
});

function bind(id, fn) { var el = $(id); if (el) el.addEventListener('click', function () { audio.ensure(); fn(); }); }
function toggleMute() {
  audio.toggle();
  updateMenu();
  if (!audio.isMuted()) { audio.ensure(); audio.click(); if (game.mode === 'playing') audio.startMusic('happy'); }
}
bind('mute', toggleMute);
bind('muteMenu', toggleMute);
bind('startRanked', function () { startDuel(true); });
bind('startPractice', function () { startDuel(false); });
bind('missions', function () { audio.click(); Kai.renderMissions(state, MISSIONS, missionValue, $('mlist')); Kai.showOverlay('missv'); });
bind('back2', function () { audio.click(); updateMenu(); Kai.showOverlay('menu'); });
bind('home', function () { audio.click(); location.href = '../../index.html'; });
bind('pauseBtn', function () { if (game.mode === 'playing') togglePause(); });
bind('menuBtn', function () { audio.click(); if (game.mode === 'playing') togglePause(); openMenu(); });
bind('resume', togglePause);
bind('restart', function () { if (game.mode === 'paused') game.finished = true; startDuel(game.ranked); });
bind('menuP', function () { audio.click(); openMenu(); });
bind('retry', function () { startDuel(game.ranked); });
bind('menu2', function () { audio.click(); openMenu(); });

var diffBtns = document.querySelectorAll('#diffLine button');
for (var di = 0; di < diffBtns.length; di++) {
  (function (btn) {
    btn.addEventListener('click', function () {
      audio.ensure(); audio.click();
      state.diff = btn.getAttribute('data-diff');
      save(); updateMenu();
      Kai.toast('Difficulty: ' + Kai.DIFFS[state.diff].label);
    });
  })(diffBtns[di]);
}

puzzle = genPuzzle();
if (puzzle) {
  cells = puzzle.nums.map(function (n, i) {
    var hidden = puzzle.hidden.indexOf(i) >= 0;
    return { hidden: hidden, val: hidden ? null : n, bankIdx: -1 };
  });
  selectable = puzzle.hidden.slice().sort(function (a, b) { return a - b; });
  bank = puzzle.bankVals.map(function (v) { return { v: v, usedBy: -1 }; });
  render();
}
updateMenu();
refreshHud();
Kai.showOverlay('menu');
save();
requestAnimationFrame(loop);
