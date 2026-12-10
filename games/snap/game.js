'use strict';
var Kai = window.Kai;
var $ = Kai.$;
var KEY = 'snap_' + Kai.userName();
var audio = Kai.createAudio('snap_muted');
Kai.unlockOnFirstGesture(audio);

var ROUNDS = 8;
var CONF = {
  easy:   { cols: 3, flash: 2.0, min: 1,  max: 30 },
  normal: { cols: 4, flash: 1.6, min: 1,  max: 99 },
  hard:   { cols: 4, flash: 1.15, min: 10, max: 99 },
  expert: { cols: 4, flash: 0.8, min: 10, max: 99 }
};
var ASK_DL = { easy: 12, normal: 9, hard: 7, expert: 5.5 };

var MISSIONS = [
  { id: 'win5', title: 'Jeeto 5 ranked duels', type: 'wins', target: 5, reward: 200 },
  { id: 'win20', title: 'Jeeto 20 ranked duels', type: 'wins', target: 20, reward: 550 },
  { id: 'gold', title: 'Rating 1300 tak pahuncho (Gold 🥇)', type: 'best', target: 1300, reward: 450 },
  { id: 'points32', title: '32 round-points total', type: 'points', target: 32, reward: 350 },
  { id: 'streak5', title: '5 duels lagataar jeeto', type: 'bestStreak', target: 5, reward: 400 }
];
var JOKES = [
  'Aankh boli: "Blink mat karna!" 👀',
  'Grid bola: "Mujhe ek jhalak me yaad kar lo!" 📸',
  'Bot bola: "Meri photographic memory hai!" 🤖',
  'Ek number bola: "Main yahan tha, pakka!" 🔢'
];

function defaultState() {
  return { user: Kai.userName(), money: 0, xp: 0, level: 1, best: 1000, games: 0, pointsTotal: 0, totalScore: 0,
    rating: 1000, wins: 0, losses: 0, draws: 0, winStreak: 0, bestWinStreak: 0, diff: 'normal', missions: [] };
}
var state = Kai.fixDuelState(Kai.loadProgress(KEY, defaultState));
if (state.best < state.rating) state.best = state.rating;
function save() { Kai.storeSet(KEY, JSON.stringify(state)); }
function missionValue(def) {
  if (def.type === 'wins') return state.wins;
  if (def.type === 'best') return state.best;
  if (def.type === 'points') return state.pointsTotal;
  if (def.type === 'bestStreak') return state.bestWinStreak;
  return 0;
}
function checkMissions() {
  Kai.syncMissions(state, MISSIONS, missionValue).forEach(function (def) {
    audio.coin();
    Kai.toast('Mission: ' + def.title + ' +' + def.reward + ' 🪙');
  });
}

var game = {
  mode: 'menu', ranked: true, score: 0, round: 1,
  youPts: 0, botPts: 0, roundStreak: 0,
  phase: 'idle', phaseT: 0, vals: [], cols: 4,
  queryPos: 0, queryVal: 0, sel: 0,
  enterT: 0, botAt: 999, botAttempts: 0, wrongCells: {}, locked: false,
  resolveT: 0, claimed: false, finished: false
};
var bot = { name: 'Bot', rating: 1000 };
var RESULT = 0;

function genGrid() {
  var conf = CONF[state.diff];
  var n = conf.cols * conf.cols;
  var pool = [], v;
  for (v = conf.min; v <= conf.max; v++) pool.push(v);
  Kai.shuffle(pool);
  var vals = pool.slice(0, n);
  var qpos = Kai.rnd(n);
  return { vals: vals, cols: conf.cols, qpos: qpos, qval: vals[qpos] };
}
function setFeedback(msg, cls) {
  var el = $('feedback');
  if (!el) return;
  el.textContent = msg;
  el.className = 'feedback' + (cls ? ' ' + cls : '');
}
function refreshHud() {
  if ($('gscore')) $('gscore').textContent = game.score;
  if ($('gpoints')) $('gpoints').textContent = game.youPts + '-' + game.botPts;
  if ($('ground')) $('ground').textContent = Math.min(game.round, ROUNDS) + '/' + ROUNDS;
  if ($('barYou')) $('barYou').style.width = Math.round(game.youPts / ROUNDS * 100) + '%';
  if ($('barBot')) $('barBot').style.width = Math.round(game.botPts / ROUNDS * 100) + '%';
  if ($('numYou')) $('numYou').textContent = game.youPts;
  if ($('numBot')) $('numBot').textContent = game.botPts;
  if ($('botNameHud')) $('botNameHud').textContent = bot.name;
  var tb = $('timebar');
  if (tb && game.mode === 'playing') {
    if (game.phase === 'ask') {
      var dl = ASK_DL[state.diff];
      var pct = Kai.clamp((1 - game.enterT / dl) * 100, 0, 100);
      tb.style.width = pct + '%';
      tb.style.background = pct < 30 ? '#ef4444' : '#ffd166';
    } else {
      tb.style.width = '100%';
      tb.style.background = '#ffd166';
    }
  }
}
function renderGrid() {
  var grid = $('memgrid');
  if (!grid || !game.vals.length) return;
  grid.innerHTML = '';
  var showVals = (game.phase === 'show');
  var resolved = (game.phase === 'resolve');
  game.vals.forEach(function (v, i) {
    var b = document.createElement('button');
    b.type = 'button';
    var cls = 'memcard' + (game.cols === 3 ? ' cols3' : '');
    if (showVals) cls += ' face';
    else if (resolved && i === game.queryPos) cls += ' face done';
    if (game.phase === 'ask' && i === game.sel) cls += ' sel';
    if (game.wrongCells[i]) cls += ' badcell';
    b.className = cls;
    b.style.position = 'relative';
    if (game.wrongCells[i]) b.style.background = 'linear-gradient(160deg,#ef4444,#991b1b)';
    if (resolved && i === game.queryPos && !game.wrongCells[i]) b.style.background = 'linear-gradient(160deg,#22c55e,#15803d)';
    b.textContent = (showVals || resolved) ? String(v) : '?';
    b.setAttribute('aria-label', 'cell ' + (i + 1));
    (function (idx) {
      b.addEventListener('click', function () {
        audio.ensure();
        if (game.phase !== 'ask') return;
        game.sel = idx;
        pickCell(idx);
      });
    })(i);
    grid.appendChild(b);
  });
}
function startRound() {
  var g = genGrid();
  game.vals = g.vals; game.cols = g.cols;
  game.queryPos = g.qpos; game.queryVal = g.qval;
  game.phase = 'show'; game.phaseT = 0;
  game.sel = 0; game.wrongCells = {}; game.locked = false; game.resolveT = 0;
  game.botAttempts = 0; game.enterT = 0;
  var q = $('qtext');
  if (q) { q.textContent = '👀 Dekho!'; q.style.color = '#ffffff'; }
  setFeedback('Round ' + game.round + '/' + ROUNDS + ' — grid yaad karo! 📸', '');
  renderGrid();
  refreshHud();
}
function beginAsk() {
  game.phase = 'ask';
  game.enterT = 0; game.phaseT = 0;
  var diff = Kai.DIFFS[state.diff];
  game.botAt = (2.6 + Math.random() * 1.4) * diff.speedMul;
  var q = $('qtext');
  if (q) { q.textContent = 'Kahan tha ' + game.queryVal + '? 📍'; q.style.color = '#ffd166'; }
  setFeedback('Woh number kis cell me tha? Tap karo! 👆', '');
  audio.flip();
  renderGrid();
}
function resolveRound(winner, msg, cls) {
  game.locked = true;
  game.phase = 'resolve';
  game.resolveT = 1.1;
  if (winner === 'you') {
    game.youPts++;
    game.roundStreak++;
    var dl = ASK_DL[state.diff];
    game.score += 40 + Math.max(0, Math.round((dl - game.enterT) * 5)) + Math.min(10, game.roundStreak * 2);
  } else if (winner === 'bot') {
    game.botPts++;
    game.roundStreak = 0;
  } else {
    game.roundStreak = 0;
  }
  setFeedback(msg, cls);
  renderGrid();
  refreshHud();
}
function pickCell(idx) {
  if (game.mode !== 'playing' || game.phase !== 'ask' || game.locked) return;
  if (game.wrongCells[idx]) { audio.buzz(); return; }
  game.sel = idx;
  if (idx === game.queryPos) {
    audio.good(); audio.coin();
    Kai.vibrate(40);
    resolveRound('you', 'Sahi jagah! 📍 ' + game.queryVal + ' wahin tha!', 'good');
  } else {
    game.wrongCells[idx] = true;
    audio.bad();
    Kai.vibrate(80);
    setFeedback('Yahan nahi tha! Dobara socho 😅', 'bad');
    renderGrid();
    refreshHud();
  }
}
function botAct() {
  var diff = Kai.DIFFS[state.diff];
  game.botAttempts++;
  if (Math.random() < diff.acc) {
    audio.tone(280, 0.08, 'square', 0.05, 360);
    resolveRound('bot', bot.name + ' ko jagah yaad thi! 🤖 ' + game.queryVal + ' wahan tha', 'botline');
  } else {
    audio.buzz();
    setFeedback(bot.name + ' galat cell bola! Mauka tumhara 😎', 'good');
    game.botAt = game.enterT + 2.2 * diff.speedMul;
    if (game.botAttempts >= 2) game.botAt = game.enterT + 99;
  }
}
function nextRound() {
  if (game.round >= ROUNDS) { endDuel(); return; }
  game.round++;
  startRound();
}
function runCoins() {
  var base = Math.floor(game.score / 12) + game.youPts * 6;
  if (game.finished && RESULT === 1) base += 25 + (Kai.DIFFS[state.diff].coinBonus || 0);
  return base;
}
function claimRun() {
  if (game.claimed || !game.finished) return;
  game.claimed = true;
  state.money += runCoins();
  state.pointsTotal += game.youPts;
  state.totalScore += game.score;
  addXpToast(RESULT === 1 ? 28 : 6 + game.youPts * 2);
  checkMissions();
  save();
}
function addXpToast(n) {
  var gained = Kai.addXp(state, n);
  if (gained) { audio.level(); Kai.toast('Level up! Lv ' + state.level + ' 🎉'); }
}
function endDuel() {
  if (game.finished) return;
  game.finished = true;
  RESULT = game.youPts > game.botPts ? 1 : game.youPts < game.botPts ? 0 : 0.5;
  game.mode = 'over';
  audio.stopMusic();
  var delta = 0, tierBefore = Kai.tierOf(state.rating);
  if (game.ranked) delta = Kai.applyDuelResult(state, bot.rating, RESULT);
  else state.best = Math.max(state.best, state.rating);
  state.games++;
  claimRun();
  save();
  var tier = Kai.tierOf(state.rating);
  if (RESULT === 1) { audio.win(); Kai.vibrate(80); }
  else if (RESULT === 0) { audio.lose(); Kai.vibrate(120); }
  else audio.level();
  if ($('otitle')) $('otitle').textContent = RESULT === 1 ? 'Jeet Gaye! 🏆' : RESULT === 0 ? 'Haar Gaye 💀' : 'Draw! 🤝';
  if ($('otext')) $('otext').textContent = RESULT === 1
    ? 'Tumhari yaad bot se tez nikli! 📸'
    : RESULT === 0 ? bot.name + ' ki photographic memory hai. Dobara try karo!' : 'Points barabar!';
  if ($('otier')) $('otier').textContent = tier.icon + ' ' + tier.name + ' · ' + state.rating + (tier.name !== tierBefore.name && RESULT === 1 ? ' · TIER UP! 🎉' : '');
  if ($('orating')) $('orating').innerHTML = game.ranked
    ? 'Rating: <b>' + (delta >= 0 ? '+' : '') + delta + '</b> (vs ' + bot.name + ' ' + bot.rating + ')'
    : '<b>Practice</b> — rating change nahi hua';
  if ($('oscore')) $('oscore').textContent = game.score;
  if ($('opoints')) $('opoints').textContent = game.youPts + ' - ' + game.botPts;
  if ($('ocoins')) $('ocoins').textContent = runCoins();
  refreshHud();
  Kai.showOverlay('over');
}
function startDuel(ranked) {
  game.ranked = !!ranked;
  game.score = 0; game.round = 1; game.youPts = 0; game.botPts = 0; game.roundStreak = 0;
  game.claimed = false; game.finished = false;
  RESULT = 0;
  bot.name = Kai.botName(state.diff);
  bot.rating = Kai.oppRating(state);
  game.mode = 'playing';
  Kai.showOverlay(null);
  audio.ensure(); audio.click(); audio.startMusic('happy');
  startRound();
  Kai.toast(ranked ? 'Ranked! 🥇 Bot: ' + bot.name + ' (' + bot.rating + ')' : 'Practice — maze karo!');
}
function updateMenu() {
  var tier = Kai.tierOf(state.rating);
  if ($('userinfo')) $('userinfo').textContent = 'Player: ' + state.user;
  if ($('mtier')) $('mtier').textContent = tier.icon + ' ' + tier.name + ' · ' + state.rating + (tier.next ? ' · ' + tier.next : '');
  if ($('mstats')) $('mstats').textContent = state.wins + 'W · ' + state.losses + 'L · ' + state.draws + 'D · 🔥 ' + state.winStreak + ' · Lv ' + state.level + ' · 🪙 ' + state.money;
  if ($('mjoke')) $('mjoke').textContent = Kai.choice(JOKES);
  var btns = document.querySelectorAll('#diffLine button');
  for (var i = 0; i < btns.length; i++) btns[i].className = btns[i].getAttribute('data-diff') === state.diff ? 'on' : '';
  var m1 = $('mute'), m2 = $('muteMenu');
  if (m1) m1.textContent = audio.isMuted() ? 'Sound: Off' : 'Sound: On';
  if (m2) m2.textContent = audio.isMuted() ? 'Sound: Off' : 'Sound: On';
}
function togglePause() {
  if (game.mode === 'playing') {
    game.mode = 'paused'; audio.stopMusic();
    if ($('pscore')) $('pscore').textContent = game.score;
    if ($('ppoints')) $('ppoints').textContent = game.youPts;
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
function moveSel(key) {
  var cols = game.cols, total = game.vals.length;
  var r = (game.sel / cols) | 0, c = game.sel % cols;
  if (key === 'left') c = Math.max(0, c - 1);
  else if (key === 'right') c = Math.min(cols - 1, c + 1);
  else if (key === 'up') r = Math.max(0, r - 1);
  else if (key === 'down') r = Math.min(cols - 1, r + 1);
  var ni = r * cols + c;
  if (ni < total && ni !== game.sel) { game.sel = ni; audio.move(); renderGrid(); }
}
function update(dt) {
  if (game.mode !== 'playing') return;
  if (game.phase === 'show') {
    game.phaseT += dt;
    if (game.phaseT >= CONF[state.diff].flash) {
      game.phase = 'hide';
      game.phaseT = 0;
      var q = $('qtext');
      if (q) q.textContent = '👀...';
      setFeedback('Yaad karo... jagah yaad karo! 🧠', '');
      renderGrid();
    }
  } else if (game.phase === 'hide') {
    game.phaseT += dt;
    if (game.phaseT >= 0.45) beginAsk();
  } else if (game.phase === 'ask') {
    game.enterT += dt;
    if (game.enterT >= ASK_DL[state.diff]) {
      resolveRound(null, 'Time khatam! ' + game.queryVal + ' wahan tha 📍', 'bad');
      audio.buzz();
      return;
    }
    if (game.enterT >= game.botAt) botAct();
  } else if (game.phase === 'resolve') {
    game.resolveT -= dt;
    if (game.resolveT <= 0) nextRound();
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
  if (game.phase !== 'ask') {
    if (key === 'back' || key === 'star') togglePause();
    return;
  }
  if (key === 'up' || key === 'down' || key === 'left' || key === 'right') moveSel(key);
  else if (key === 'ok') pickCell(game.sel);
  else if (key === 'back' || key === 'star') togglePause();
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
updateMenu();
refreshHud();
Kai.showOverlay('menu');
save();
requestAnimationFrame(loop);
