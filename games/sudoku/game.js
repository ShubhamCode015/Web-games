'use strict';
var Kai = window.Kai;
var $ = Kai.$;
var KEY = 'sudoku_' + Kai.userName();
var audio = Kai.createAudio('sudoku_muted');
Kai.unlockOnFirstGesture(audio);

var TIME_LIMIT = 90;
var CONF = { easy: { hide: 5 }, normal: { hide: 7 }, hard: { hide: 9 }, expert: { hide: 11 } };
var MISSIONS = [
  { id: 'win5', title: 'Jeeto 5 ranked duels', type: 'wins', target: 5, reward: 150 },
  { id: 'win20', title: 'Jeeto 20 ranked duels', type: 'wins', target: 20, reward: 450 },
  { id: 'gold', title: 'Rating 1300 tak pahuncho (Gold 🥇)', type: 'best', target: 1300, reward: 400 },
  { id: 'solve15', title: '15 sudoku pura bharo total', type: 'solved', target: 15, reward: 350 },
  { id: 'streak5', title: '5 duels lagataar jeeto', type: 'bestStreak', target: 5, reward: 350 }
];
var JOKES = [
  'Bot bola: "9x9 toh bacha hi kya hai!" 🤖',
  'Cell bola: "Mujhme 3 aayega, pakka!" 😎',
  'Bot bola: "Main sudoku ka badshah!" 👑',
  'Ek number bola: "Main yahan nahi jaunga!" 🔢'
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

function genSolution() {
  var grid = [[1, 2, 3, 4], [3, 4, 1, 2], [2, 1, 4, 3], [4, 3, 2, 1]];
  var digitMap = { 1: 1, 2: 2, 3: 3, 4: 4 };
  var perm = [1, 2, 3, 4];
  // shuffle digit labels by remapping through shuffled list
  var shuffled = Kai.shuffle([1, 2, 3, 4]);
  var map = {};
  perm.forEach(function (d, i) { map[d] = shuffled[i]; });
  digitMap = map;
  var out = grid.map(function (row) { return row.map(function (v) { return digitMap[v]; }); });
  function swapRows(a, b) { var t = out[a]; out[a] = out[b]; out[b] = t; }
  function swapCols(a, b) { out.forEach(function (row) { var t = row[a]; row[a] = row[b]; row[b] = t; }); }
  if (Math.random() < 0.5) swapRows(0, 1);
  if (Math.random() < 0.5) swapRows(2, 3);
  if (Math.random() < 0.5) { swapRows(0, 2); swapRows(1, 3); }
  if (Math.random() < 0.5) swapCols(0, 1);
  if (Math.random() < 0.5) swapCols(2, 3);
  if (Math.random() < 0.5) { swapCols(0, 2); swapCols(1, 3); }
  return out;
}

var game = {
  mode: 'menu', ranked: true, score: 0, timeLeft: TIME_LIMIT,
  botFilled: 0, botT: 2.0, claimed: false, finished: false, solvedFlag: false
};
var bot = { name: 'Bot', rating: 1000 };
var RESULT = 0;
var sol = [], hiddenSet = {}, selectable = [], cells = [];
var sel = 0, zone = 'cell', padSel = 0;
var PAD = [1, 2, 3, 4, 'x'];

function correctCount() {
  var n = 0;
  selectable.forEach(function (idx) { if (cells[idx] === sol[idx]) n++; });
  return n;
}
function setFeedback(msg, cls) {
  var el = $('feedback');
  if (!el) return;
  el.textContent = msg;
  el.className = 'feedback' + (cls ? ' ' + cls : '');
}
function refreshHud() {
  var total = selectable.length || 7;
  if ($('gscore')) $('gscore').textContent = game.score;
  if ($('gfilled')) $('gfilled').textContent = correctCount() + '/' + total;
  if ($('gtime')) $('gtime').textContent = Math.max(0, Math.ceil(game.timeLeft));
  if ($('barYou')) $('barYou').style.width = Math.round(correctCount() / total * 100) + '%';
  if ($('barBot')) $('barBot').style.width = Math.round(game.botFilled / total * 100) + '%';
  if ($('numYou')) $('numYou').textContent = correctCount();
  if ($('numBot')) $('numBot').textContent = game.botFilled;
  if ($('botNameHud')) $('botNameHud').textContent = bot.name;
}
function render() {
  var grid = $('memgrid');
  if (!grid || !sol.length) return;
  grid.innerHTML = '';
  for (var idx = 0; idx < 16; idx++) {
    (function (i) {
      var isHidden = !!hiddenSet[i];
      var b = document.createElement('button');
      b.type = 'button';
      var cls = 'memcard';
      if (!isHidden) cls += ' given face';
      else if (selectable[sel] === i) cls += ' sel' + (cells[i] !== null ? (cells[i] === sol[i] ? ' face done' : ' bad') : '');
      else if (cells[i] !== null) cls += ' face' + (cells[i] === sol[i] ? ' done' : '');
      // wrong-filled cells on KaiOS: memcard.bad not defined globally; style below via inline class fallback
      b.className = cls;
      b.style.margin = '4px';
      b.style.width = 'calc(25% - 8px)';
      b.style.height = '56px';
      b.style.fontSize = '24px';
      if (cells[i] !== null && cells[i] !== sol[i] && isHidden) b.style.background = 'linear-gradient(160deg,#ef4444,#991b1b)';
      b.textContent = cells[i] === null ? '·' : cells[i];
      b.setAttribute('aria-label', 'cell ' + (i + 1));
      if (isHidden) {
        b.addEventListener('click', function () {
          audio.ensure();
          var si = selectable.indexOf(i);
          if (si >= 0) { sel = si; zone = 'cell'; audio.move(); render(); }
        });
      } else {
        b.disabled = true;
      }
      grid.appendChild(b);
    })(idx);
  }
  var pad = $('padrow');
  if (pad) {
    pad.innerHTML = '';
    PAD.forEach(function (v, i) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'bankbtn' + (zone === 'pad' && padSel === i ? ' sel' : '');
      b.textContent = v === 'x' ? '✕' : v;
      b.addEventListener('click', function () {
        audio.ensure();
        if (game.mode !== 'playing') return;
        zone = 'pad'; padSel = i;
        placePad();
      });
      pad.appendChild(b);
    });
  }
  var zh = $('zonehint');
  if (zh) zh.innerHTML = zone === 'pad'
    ? 'Number pad: <b>5</b> lagao · ✕ hatao'
    : 'Cell chuno, <b>5</b> dabao, phir number lagao!';
  refreshHud();
}
function placeValue(v) {
  if (game.mode !== 'playing' || game.finished) return;
  var idx = selectable[sel];
  if (idx === undefined) return;
  if (v === 'x') {
    cells[idx] = null;
    audio.click();
    zone = 'cell';
    setFeedback('Cell khali kar diya.', '');
    render();
    return;
  }
  var wasCorrect = cells[idx] === sol[idx];
  cells[idx] = v;
  zone = 'cell';
  if (v === sol[idx]) {
    if (!wasCorrect) game.score += 25;
    audio.good(); audio.coin();
    Kai.vibrate(35);
    setFeedback('Sahi! ✅ ' + correctCount() + '/' + selectable.length, 'good');
    render();
    if (correctCount() >= selectable.length) {
      game.score += 100;
      game.solvedFlag = true;
      endDuel(1, 'Tumne pura sudoku pehle bhar diya! 🔢');
    }
  } else {
    audio.bad();
    Kai.vibrate(90);
    setFeedback('Yeh number yahan nahi jayega! 😅', 'bad');
    render();
  }
}
function placePad() {
  var v = PAD[padSel];
  placeValue(v);
}
function moveSel(key) {
  if (zone === 'pad') {
    if (key === 'right' || key === 'down') padSel = (padSel + 1) % PAD.length;
    else if (key === 'left' || key === 'up') padSel = (padSel - 1 + PAD.length) % PAD.length;
    audio.move();
    render();
    return;
  }
  var cur = selectable[sel];
  var r = (cur / 4) | 0, c = cur % 4;
  var nr = r, nc = c;
  if (key === 'left') nc = Math.max(0, c - 1);
  else if (key === 'right') nc = Math.min(3, c + 1);
  else if (key === 'up') nr = Math.max(0, r - 1);
  else if (key === 'down') nr = Math.min(3, r + 1);
  // find selectable at (nr,nc), else nearest in that row/col
  var found = -1, i;
  for (i = 0; i < selectable.length; i++) {
    var p = selectable[i];
    if (((p / 4) | 0) === nr && (p % 4) === nc) { found = i; break; }
  }
  if (found < 0) {
    var bestDist = 99;
    for (i = 0; i < selectable.length; i++) {
      var p2 = selectable[i], r2 = (p2 / 4) | 0, c2 = p2 % 4;
      var sameLine = (key === 'left' || key === 'right') ? (r2 === nr) : (c2 === nc);
      if (!sameLine) continue;
      var dist = Math.abs(r2 - nr) + Math.abs(c2 - nc);
      if (dist < bestDist) { bestDist = dist; found = i; }
    }
  }
  if (found >= 0 && found !== sel) { sel = found; audio.move(); render(); }
}
function buildPuzzle() {
  sol = [];
  var g = genSolution();
  var r, c;
  for (r = 0; r < 4; r++) for (c = 0; c < 4; c++) sol.push(g[r][c]);
  var order = Kai.shuffle([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15]);
  var hide = CONF[state.diff].hide;
  hiddenSet = {};
  selectable = [];
  cells = sol.slice();
  for (r = 0; r < hide; r++) {
    hiddenSet[order[r]] = true;
    selectable.push(order[r]);
    cells[order[r]] = null;
  }
  selectable.sort(function (a, b) { return a - b; });
}
function updateMenu() {
  var tier = Kai.tierOf(state.rating);
  if ($('userinfo')) $('userinfo').textContent = 'Player: ' + state.user;
  if ($('mtier')) $('mtier').textContent = tier.icon + ' ' + tier.name + ' · ' + state.rating + (tier.next ? ' · ' + tier.next : '');
  if ($('mstats')) $('mstats').textContent = state.wins + 'W · ' + state.losses + 'L · ' + state.draws + 'D · Sudoku bhare ' + state.solved + ' · Lv ' + state.level + ' · 🪙 ' + state.money;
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
  var base = Math.floor(game.score / 8) + correctCount() * 4;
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
  if ($('otext')) $('otext').textContent = (result === 1 ? 'Sudoku pura bhar diya! 🔢 ' : result === 0 ? bot.name + ' pehle bhar gaya. ' : 'Barabar bhar paaye! ') + (reason || '');
  if ($('otier')) $('otier').textContent = tier.icon + ' ' + tier.name + ' · ' + state.rating + (tier.name !== tierBefore.name && result === 1 ? ' · TIER UP! 🎉' : '');
  if ($('orating')) $('orating').innerHTML = game.ranked
    ? 'Rating: <b>' + (delta >= 0 ? '+' : '') + delta + '</b> (vs ' + bot.name + ' ' + bot.rating + ')'
    : '<b>Practice</b> — rating change nahi hua';
  if ($('oscore')) $('oscore').textContent = game.score;
  if ($('ofilled')) $('ofilled').textContent = correctCount() + '/' + selectable.length + ' (bot ' + game.botFilled + ')';
  if ($('ocoins')) $('ocoins').textContent = runCoins();
  refreshHud();
  Kai.showOverlay('over');
}
function startDuel(ranked) {
  buildPuzzle();
  game.ranked = !!ranked;
  game.score = 0; game.timeLeft = TIME_LIMIT; game.botFilled = 0; game.botT = 2.0;
  game.claimed = false; game.finished = false; game.solvedFlag = false;
  RESULT = 0;
  sel = 0; zone = 'cell'; padSel = 0;
  bot.name = Kai.botName(state.diff);
  bot.rating = Kai.oppRating(state);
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
  if (game.mode !== 'playing') return;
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
    if (Math.random() < diff.acc && game.botFilled < selectable.length) {
      game.botFilled++;
      setFeedback(bot.name + ' ne ek cell bhar diya... ' + game.botFilled + '/' + selectable.length + ' 🤖', 'botline');
      audio.tone(300, 0.05, 'square', 0.02, 340);
      refreshHud();
      if (game.botFilled >= selectable.length) { endDuel(0, bot.name + ' ne pehle pura bhar diya!'); return; }
    }
    game.botT = 3.0 * diff.speedMul * (0.85 + Math.random() * 0.3);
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
  var raw = e.key || '';
  // direct digit placement 1-4 (KaiOS keypad)
  if (/^[1-4]$/.test(raw) && game.mode === 'playing' && !Kai.activeOverlay()) {
    e.preventDefault(); audio.ensure();
    zone = 'cell';
    placeValue(Number(raw));
    return;
  }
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
    if (zone === 'cell') { zone = 'pad'; padSel = 0; audio.flip(); render(); }
    else placePad();
  }
  else if (key === 'back' || key === 'star') {
    if (zone === 'pad') { zone = 'cell'; audio.click(); render(); }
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

buildPuzzle();
render();
updateMenu();
refreshHud();
Kai.showOverlay('menu');
save();
requestAnimationFrame(loop);
