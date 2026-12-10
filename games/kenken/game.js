'use strict';
var Kai = window.Kai;
var $ = Kai.$;
var KEY = 'kenken_' + Kai.userName();
var audio = Kai.createAudio('kenken_muted');
Kai.unlockOnFirstGesture(audio);

var TIME_LIMIT = 120;
var CONF = { easy: { cages: 8 }, normal: { cages: 7 }, hard: { cages: 6 }, expert: { cages: 5 } };
var CAGE_COLORS = ['#1e3a5f', '#3b2a5d', '#5d2a2a', '#2a4d3a', '#5d4a2a', '#243b55', '#4a2545', '#33524d'];
var MISSIONS = [
  { id: 'win5', title: 'Jeeto 5 ranked duels', type: 'wins', target: 5, reward: 250 },
  { id: 'win20', title: 'Jeeto 20 ranked duels', type: 'wins', target: 20, reward: 600 },
  { id: 'gold', title: 'Rating 1300 tak pahuncho (Gold 🥇)', type: 'best', target: 1300, reward: 500 },
  { id: 'solve15', title: '15 KenKen pura bharo total', type: 'solved', target: 15, reward: 400 },
  { id: 'streak5', title: '5 duels lagataar jeeto', type: 'bestStreak', target: 5, reward: 450 }
];
var JOKES = [
  'Bot bola: "Cage ka baap hoon!" 🤖',
  'Cage bola: "Mera target pura karo!" 🧩',
  'Ek number bola: "Main sirf yahin jaunga!" 😎',
  'Bot bola: "6× cage? Bachcho wala hai!" 👑'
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
  var shuffled = Kai.shuffle([1, 2, 3, 4]);
  var map = {};
  [1, 2, 3, 4].forEach(function (d, i) { map[d] = shuffled[i]; });
  var out = grid.map(function (row) { return row.map(function (v) { return map[v]; }); });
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
function cageTarget(vals, op) {
  var i, res;
  if (op === '+') { res = 0; vals.forEach(function (v) { res += v; }); return res; }
  if (op === '×') { res = 1; vals.forEach(function (v) { res *= v; }); return res; }
  if (op === '−') return Math.max.apply(null, vals) - Math.min.apply(null, vals);
  if (op === '÷') return Math.max.apply(null, vals) / Math.min.apply(null, vals);
  return vals[0];
}
function cageCheck(vals, cage) {
  if (cage.op === null) return vals[0] === cage.target;
  return cageTarget(vals, cage.op) === cage.target;
}
function genPuzzle() {
  var sol2d = genSolution();
  var sol = [];
  var r, c;
  for (r = 0; r < 4; r++) for (c = 0; c < 4; c++) sol.push(sol2d[r][c]);
  // start: each cell own cage, then merge neighbours down to target count
  var groups = [];
  for (r = 0; r < 16; r++) groups.push([r]);
  var targetCages = CONF[state.diff].cages;
  var maxSize = state.diff === 'expert' ? 4 : 3;
  var attempts = 0;
  while (groups.length > targetCages && attempts < 400) {
    attempts++;
    var gi = Kai.rnd(groups.length);
    var cell = Kai.choice(groups[gi]);
    if (groups[gi].length >= maxSize) continue;
    var cr = (cell / 4) | 0, cc = cell % 4;
    var dirs = [];
    if (cc < 3) dirs.push(cell + 1);
    if (cc > 0) dirs.push(cell - 1);
    if (cr < 3) dirs.push(cell + 4);
    if (cr > 0) dirs.push(cell - 4);
    if (!dirs.length) continue;
    var nb = Kai.choice(dirs);
    var gj = -1;
    for (r = 0; r < groups.length; r++) if (groups[r].indexOf(nb) >= 0) { gj = r; break; }
    if (gj < 0 || gj === gi) continue;
    if (groups[gi].length + groups[gj].length > maxSize) continue;
    groups[gi] = groups[gi].concat(groups[gj]);
    groups.splice(gj, 1);
  }
  var cages = [], cellCage = new Array(16);
  groups.forEach(function (cellsIdx, ci) {
    var vals = cellsIdx.map(function (idx) { return sol[idx]; });
    var op = null, target;
    if (cellsIdx.length === 1) {
      target = vals[0];
    } else {
      var options = ['+', '×'];
      if (cellsIdx.length === 2) {
        options.push('−');
        var mx = Math.max.apply(null, vals), mn = Math.min.apply(null, vals);
        if (mn !== 0 && mx % mn === 0 && mx / mn > 1) options.push('÷');
      }
      op = Kai.choice(options);
      target = cageTarget(vals, op);
      if (op === '−' && target === 0) { op = '+'; target = cageTarget(vals, '+'); }
    }
    cages.push({ cells: cellsIdx, op: op, target: target, awarded: false });
    cellsIdx.forEach(function (idx) { cellCage[idx] = ci; });
  });
  return { sol: sol, cages: cages, cellCage: cellCage };
}

var game = {
  mode: 'menu', ranked: true, score: 0, timeLeft: TIME_LIMIT,
  botFilled: 0, botT: 2.0, claimed: false, finished: false, solvedFlag: false
};
var bot = { name: 'Bot', rating: 1000 };
var RESULT = 0;
var puzzle = null;
var cells = [];       // values or null (given cells hold solution value)
var given = {};       // idx -> true for singleton cages
var selectable = [];
var sel = 0, zone = 'cell', padSel = 0;
var PAD = [1, 2, 3, 4, 'x'];

function correctCount() {
  var n = 0;
  selectable.forEach(function (idx) { if (cells[idx] === puzzle.sol[idx]) n++; });
  return n;
}
function cageState(ci) {
  var cage = puzzle.cages[ci];
  var vals = [], full = true;
  cage.cells.forEach(function (idx) {
    if (cells[idx] === null) full = false; else vals.push(cells[idx]);
  });
  if (!full) return 'open';
  return cageCheck(vals, cage) ? 'good' : 'bad';
}
function setFeedback(msg, cls) {
  var el = $('feedback');
  if (!el) return;
  el.textContent = msg;
  el.className = 'feedback' + (cls ? ' ' + cls : '');
}
function refreshHud() {
  var total = selectable.length || 10;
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
  if (!grid || !puzzle) return;
  grid.innerHTML = '';
  for (var idx = 0; idx < 16; idx++) {
    (function (i) {
      var ci = puzzle.cellCage[i];
      var cage = puzzle.cages[ci];
      var st = cageState(ci);
      var b = document.createElement('button');
      b.type = 'button';
      b.style.position = 'relative';
      b.style.margin = '4px';
      b.style.width = 'calc(25% - 8px)';
      b.style.height = '56px';
      b.style.fontSize = '24px';
      b.style.borderRadius = '10px';
      if (given[i]) {
        b.className = 'memcard given face';
        b.disabled = true;
      } else {
        var cls = 'memcard';
        if (selectable[sel] === i) cls += ' sel';
        b.className = cls;
        if (st === 'good') b.style.background = 'linear-gradient(160deg,#22c55e,#15803d)';
        else if (st === 'bad') b.style.background = 'linear-gradient(160deg,#7f1d1d,#450a0a)';
        else b.style.background = CAGE_COLORS[ci % CAGE_COLORS.length];
      }
      b.style.color = '#ffffff';
      var label = document.createElement('span');
      label.className = 'cagelabel';
      label.textContent = cage.op ? (cage.target + cage.op) : '';
      b.appendChild(label);
      var numSpan = document.createElement('span');
      numSpan.textContent = cells[i] === null ? '' : cells[i];
      b.appendChild(numSpan);
      b.setAttribute('aria-label', 'cell ' + (i + 1));
      if (!given[i]) {
        b.addEventListener('click', function () {
          audio.ensure();
          var si = selectable.indexOf(i);
          if (si >= 0) { sel = si; zone = 'cell'; audio.move(); render(); }
        });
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
    : 'Cell chuno, <b>5</b> dabao, cage ka number lagao!';
  refreshHud();
}
function duplicateInLine(idx, v) {
  var r = (idx / 4) | 0, c = idx % 4, i;
  for (i = 0; i < 16; i++) {
    if (i === idx || cells[i] !== v) continue;
    if (((i / 4) | 0) === r || (i % 4) === c) return true;
  }
  return false;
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
  if (cells[idx] !== v && duplicateInLine(idx, v)) {
    audio.buzz();
    Kai.vibrate(80);
    setFeedback('Row/column me ' + v + ' already hai! 😅', 'bad');
    zone = 'cell';
    render();
    return;
  }
  var ci = puzzle.cellCage[idx];
  var cage = puzzle.cages[ci];
  var before = cageState(ci);
  cells[idx] = v;
  zone = 'cell';
  var after = cageState(ci);
  if (after === 'good' && before !== 'good') {
    if (!cage.awarded) { cage.awarded = true; game.score += 40; }
    audio.good(); audio.coin();
    Kai.vibrate(40);
    setFeedback('Cage jeet liya! 🧩 ' + cage.target + cage.op + ' pura!', 'good');
  } else if (after === 'bad') {
    audio.bad();
    setFeedback('Cage galat hai — ' + cage.target + cage.op + ' pura nahi hua 😅', 'bad');
  } else {
    audio.tone(620, 0.05, 'square', 0.04);
    setFeedback('Lagaya ' + v + ' · Cage target: ' + cage.target + cage.op, '');
  }
  render();
  if (correctCount() >= selectable.length) {
    game.score += 120;
    game.solvedFlag = true;
    endDuel(1, 'Tumne pura KenKen pehle bhar diya! 🧩');
  }
}
function placePad() { placeValue(PAD[padSel]); }
function moveSel(key) {
  if (zone === 'pad') {
    if (key === 'right' || key === 'down') padSel = (padSel + 1) % PAD.length;
    else if (key === 'left' || key === 'up') padSel = (padSel - 1 + PAD.length) % PAD.length;
    audio.move(); render();
    return;
  }
  var cur = selectable[sel];
  var r = (cur / 4) | 0, c = cur % 4;
  var nr = r, nc = c;
  if (key === 'left') nc = Math.max(0, c - 1);
  else if (key === 'right') nc = Math.min(3, c + 1);
  else if (key === 'up') nr = Math.max(0, r - 1);
  else if (key === 'down') nr = Math.min(3, r + 1);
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
  puzzle = genPuzzle();
  cells = new Array(16);
  given = {};
  selectable = [];
  var idx;
  for (idx = 0; idx < 16; idx++) {
    var cage = puzzle.cages[puzzle.cellCage[idx]];
    if (cage.cells.length === 1) {
      cells[idx] = puzzle.sol[idx];
      given[idx] = true;
    } else {
      cells[idx] = null;
      selectable.push(idx);
    }
  }
}
function updateMenu() {
  var tier = Kai.tierOf(state.rating);
  if ($('userinfo')) $('userinfo').textContent = 'Player: ' + state.user;
  if ($('mtier')) $('mtier').textContent = tier.icon + ' ' + tier.name + ' · ' + state.rating + (tier.next ? ' · ' + tier.next : '');
  if ($('mstats')) $('mstats').textContent = state.wins + 'W · ' + state.losses + 'L · ' + state.draws + 'D · KenKen bhare ' + state.solved + ' · Lv ' + state.level + ' · 🪙 ' + state.money;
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
  var base = Math.floor(game.score / 10) + correctCount() * 4;
  if (game.finished && RESULT === 1) base += 30 + (Kai.DIFFS[state.diff].coinBonus || 0);
  return base;
}
function claimRun() {
  if (game.claimed || !game.finished) return;
  game.claimed = true;
  state.money += runCoins();
  if (game.solvedFlag) state.solved++;
  state.totalScore += game.score;
  addXpToast(RESULT === 1 ? 30 : 6 + correctCount());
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
  if ($('otext')) $('otext').textContent = (result === 1 ? 'KenKen pura bhar diya! 🧩 ' : result === 0 ? bot.name + ' pehle bhar gaya. ' : 'Barabar bhar paaye! ') + (reason || '');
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
  game.score = 0; game.timeLeft = TIME_LIMIT; game.botFilled = 0; game.botT = 2.4;
  game.claimed = false; game.finished = false; game.solvedFlag = false;
  RESULT = 0;
  sel = 0; zone = 'cell'; padSel = 0;
  bot.name = Kai.botName(state.diff);
  bot.rating = Kai.oppRating(state);
  game.mode = 'playing';
  Kai.showOverlay(null);
  audio.ensure(); audio.click(); audio.startMusic('happy');
  render();
  setFeedback('DUEL! ⚔️ Cage target pura karo, pehle bharo jeetoge!', '');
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
      setFeedback(bot.name + ' ne ek cage aage badhaya... ' + game.botFilled + '/' + selectable.length + ' 🤖', 'botline');
      audio.tone(300, 0.05, 'square', 0.02, 340);
      refreshHud();
      if (game.botFilled >= selectable.length) { endDuel(0, bot.name + ' ne pehle pura bhar diya!'); return; }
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
  var raw = e.key || '';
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
