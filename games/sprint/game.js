'use strict';
var Kai = window.Kai;
var $ = Kai.$;
var KEY = 'sprint_' + Kai.userName();
var audio = Kai.createAudio('sprint_muted');
Kai.unlockOnFirstGesture(audio);

var TARGET = 10, TIME_LIMIT = 75;
var MISSIONS = [
  { id: 'win5', title: 'Jeeto 5 ranked duels', type: 'wins', target: 5, reward: 150 },
  { id: 'win20', title: 'Jeeto 20 ranked duels', type: 'wins', target: 20, reward: 450 },
  { id: 'gold', title: 'Rating 1300 tak pahuncho (Gold 🥇)', type: 'best', target: 1300, reward: 400 },
  { id: 'streak5', title: '5 duels lagataar jeeto', type: 'bestStreak', target: 5, reward: 350 },
  { id: 'correct200', title: '200 sahi jawab total', type: 'correct', target: 200, reward: 300 }
];
var JOKES = [
  'Bot bola: "Mera calculator kharab hai... shayad!" 🤖',
  'Bot bola: "Tum tez ho, par main turbo hoon!" 💨',
  'Ek bot ne bola: "7 × 8 = 56... pakka?" 🤔',
  'Bot bola: "Yeh toh warm-up tha!" 😎'
];

function defaultState() {
  return { user: Kai.userName(), money: 0, xp: 0, level: 1, best: 1000, games: 0, correctTotal: 0, totalScore: 0,
    rating: 1000, wins: 0, losses: 0, draws: 0, winStreak: 0, bestWinStreak: 0, diff: 'normal', missions: [] };
}
var state = Kai.fixDuelState(Kai.loadProgress(KEY, defaultState));
if (state.best < state.rating) state.best = state.rating;
function save() { Kai.storeSet(KEY, JSON.stringify(state)); }
function missionValue(def) {
  if (def.type === 'wins') return state.wins;
  if (def.type === 'best') return state.best;
  if (def.type === 'bestStreak') return state.bestWinStreak;
  if (def.type === 'correct') return state.correctTotal;
  return 0;
}
function checkMissions() {
  Kai.syncMissions(state, MISSIONS, missionValue).forEach(function (def) {
    audio.coin();
    Kai.toast('Mission: ' + def.title + ' +' + def.reward + ' 🪙');
  });
}

var game = {
  mode: 'menu', ranked: true, score: 0, correct: 0, wrong: 0, streak: 0,
  timeLeft: TIME_LIMIT, qTime: 0, entry: '', ans: 0, qtext: '',
  botCorrect: 0, botT: 1.2, claimed: false, finished: false
};
var bot = { name: 'Bot', rating: 1000 };
var RESULT = 0;

function genQuestion() {
  var d = state.diff, a, b, op, ans, sym;
  var ops = d === 'easy' ? ['+', '-', 'x'] : (d === 'normal' ? ['+', '-', 'x', '÷'] : ['+', '-', 'x', '÷', 'x']);
  op = Kai.choice(ops);
  if (op === '+') {
    var max = d === 'easy' ? 20 : d === 'normal' ? 100 : d === 'hard' ? 400 : 900;
    a = 2 + Kai.rnd(max); b = 2 + Kai.rnd(max); ans = a + b; sym = '+';
  } else if (op === '-') {
    var max2 = d === 'easy' ? 20 : d === 'normal' ? 100 : d === 'hard' ? 400 : 900;
    a = 5 + Kai.rnd(max2); b = 1 + Kai.rnd(a - 1); ans = a - b; sym = '−';
  } else if (op === 'x') {
    var amax = d === 'easy' ? 6 : d === 'normal' ? 13 : d === 'hard' ? 20 : 30;
    var bmax = d === 'easy' ? 10 : d === 'normal' ? 10 : d === 'hard' ? 13 : 16;
    a = 2 + Kai.rnd(amax); b = 2 + Kai.rnd(bmax - 1); ans = a * b; sym = '×';
  } else {
    var qmax = d === 'normal' ? 10 : d === 'hard' ? 13 : 16;
    b = 2 + Kai.rnd(10); var q = 2 + Kai.rnd(qmax - 1);
    a = b * q; ans = q; sym = '÷';
  }
  return { text: a + ' ' + sym + ' ' + b + ' = ?', ans: ans };
}

function setFeedback(msg, cls) {
  var el = $('feedback');
  if (!el) return;
  el.textContent = msg;
  el.className = 'feedback' + (cls ? ' ' + cls : '');
}
function refreshHud() {
  if ($('gscore')) $('gscore').textContent = game.score;
  if ($('gcorrect')) $('gcorrect').textContent = game.correct + '/' + TARGET;
  if ($('gtime')) $('gtime').textContent = Math.max(0, Math.ceil(game.timeLeft));
  if ($('barYou')) $('barYou').style.width = Math.round(game.correct / TARGET * 100) + '%';
  if ($('barBot')) $('barBot').style.width = Math.round(game.botCorrect / TARGET * 100) + '%';
  if ($('numYou')) $('numYou').textContent = game.correct;
  if ($('numBot')) $('numBot').textContent = game.botCorrect;
  if ($('botNameHud')) $('botNameHud').textContent = bot.name;
}
function renderEntry() {
  var el = $('entrybox');
  if (!el) return;
  el.textContent = game.entry === '' ? 'type answer' : game.entry;
  el.className = 'entrybox' + (game.entry === '' ? ' empty' : '');
}
function renderQuestion() {
  var q = genQuestion();
  game.ans = q.ans; game.qtext = q.text; game.qTime = 0;
  if ($('qtext')) $('qtext').textContent = q.text;
  game.entry = '';
  renderEntry();
}
function updateMenu() {
  var tier = Kai.tierOf(state.rating);
  if ($('userinfo')) $('userinfo').textContent = 'Player: ' + state.user;
  if ($('mtier')) $('mtier').textContent = tier.icon + ' ' + tier.name + ' · ' + state.rating + (tier.next ? ' · ' + tier.next : '');
  if ($('mstats')) $('mstats').textContent = state.wins + 'W · ' + state.losses + 'L · ' + state.draws + 'D · 🔥 ' + state.winStreak + ' win streak · Lv ' + state.level + ' · 🪙 ' + state.money;
  if ($('mjoke')) $('mjoke').textContent = Kai.choice(JOKES);
  var btns = document.querySelectorAll('#diffLine button');
  for (var i = 0; i < btns.length; i++) {
    btns[i].className = btns[i].getAttribute('data-diff') === state.diff ? 'on' : '';
  }
  var m1 = $('mute'), m2 = $('muteMenu');
  if (m1) m1.textContent = audio.isMuted() ? 'Sound: Off' : 'Sound: On';
  if (m2) m2.textContent = audio.isMuted() ? 'Sound: Off' : 'Sound: On';
}
function addXpToast(n) {
  var gained = Kai.addXp(state, n);
  if (gained) { audio.level(); Kai.toast('Level up! Lv ' + state.level + ' 🎉'); }
}
function runCoins() {
  var base = Math.floor(game.score / 10) + game.correct * 2;
  if (game.finished && RESULT === 1) base += 20 + (Kai.DIFFS[state.diff].coinBonus || 0);
  return base;
}
function claimRun() {
  if (game.claimed || !game.finished) return;
  game.claimed = true;
  state.money += runCoins();
  state.correctTotal += game.correct;
  state.totalScore += game.score;
  addXpToast(RESULT === 1 ? 24 : 6 + game.correct);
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
  if (game.ranked) {
    delta = Kai.applyDuelResult(state, bot.rating, result);
  } else {
    state.best = Math.max(state.best, state.rating);
  }
  state.games++;
  claimRun();
  save();
  var tier = Kai.tierOf(state.rating);
  var tierUp = tier.name !== tierBefore.name && result === 1;
  if (result === 1) { audio.win(); Kai.vibrate(80); }
  else if (result === 0) { audio.lose(); Kai.vibrate(120); }
  else audio.level();
  if ($('otitle')) $('otitle').textContent = result === 1 ? 'Jeet Gaye! 🏆' : result === 0 ? 'Haar Gaye 💀' : 'Draw! 🤝';
  if ($('otext')) $('otext').textContent =
    (result === 1 ? bot.name + ' bola: "Waah! Tum tez ho!" ' : result === 0 ? bot.name + ' jeeta. Agli baar pakka! ' : bot.name + ' ke saath barabar! ') +
    (reason || '');
  if ($('otier')) $('otier').textContent = tier.icon + ' ' + tier.name + ' · ' + state.rating + (tierUp ? ' · TIER UP! 🎉' : '');
  if ($('orating')) {
    $('orating').innerHTML = game.ranked
      ? 'Rating: <b>' + (delta >= 0 ? '+' : '') + delta + '</b> (vs ' + bot.name + ' ' + bot.rating + ')'
      : '<b>Practice</b> — rating change nahi hua';
  }
  if ($('oscore')) $('oscore').textContent = game.score;
  if ($('ocorrect')) $('ocorrect').textContent = game.correct + ' vs bot ' + game.botCorrect;
  if ($('ocoins')) $('ocoins').textContent = runCoins();
  refreshHud();
  Kai.showOverlay('over');
}
function startDuel(ranked) {
  game.ranked = !!ranked;
  game.score = 0; game.correct = 0; game.wrong = 0; game.streak = 0;
  game.timeLeft = TIME_LIMIT; game.botCorrect = 0; game.botT = 1.4;
  game.claimed = false; game.finished = false;
  RESULT = 0;
  bot.name = Kai.botName(state.diff);
  bot.rating = Kai.oppRating(state);
  game.mode = 'playing';
  Kai.showOverlay(null);
  audio.ensure(); audio.click(); audio.startMusic('happy');
  renderQuestion();
  refreshHud();
  setFeedback('DUEL! ⚔️ ' + bot.name + ' (' + bot.rating + ') vs tum (' + state.rating + ')', '');
  Kai.toast(ranked ? 'Ranked! 🥇 Jeet = rating up!' : 'Practice mode — maze karo!');
}
function submitAnswer() {
  if (game.mode !== 'playing' || game.finished) return;
  if (game.entry === '') { audio.buzz(); return; }
  var val = parseInt(game.entry, 10);
  if (val === game.ans) {
    var speedBonus = game.qTime < 2 ? 5 : game.qTime < 4 ? 3 : 0;
    var pts = 10 + speedBonus + Math.min(10, game.streak * 2);
    game.score += pts;
    game.correct++;
    game.streak++;
    setFeedback('Sahi! +' + pts + (game.streak >= 3 ? ' 🔥 Streak ' + game.streak : ''), 'good');
    audio.good(); audio.coin();
    Kai.vibrate(30);
    refreshHud();
    if (game.correct >= TARGET) { endDuel(1, 'Tumne pehle 10 sahi diye!'); return; }
    renderQuestion();
  } else {
    game.wrong++;
    game.streak = 0;
    setFeedback('Galat! Jawab tha ' + game.ans + ' — agla! 😅', 'bad');
    audio.bad();
    Kai.vibrate(90);
    game.entry = '';
    renderEntry();
    renderQuestion();
    refreshHud();
  }
}
function pressDigit(d) {
  if (game.mode !== 'playing' || game.finished) return;
  if (game.entry.length >= 6) return;
  if (d === '0' && game.entry === '') return;
  game.entry += d;
  renderEntry();
  audio.tone(600 + Number(d) * 20, 0.04, 'square', 0.03);
}
function pressDelete() { game.entry = game.entry.slice(0, -1); renderEntry(); }
function pressClear() { game.entry = ''; renderEntry(); audio.click(); }

function togglePause() {
  if (game.mode === 'playing') {
    game.mode = 'paused'; audio.stopMusic();
    if ($('pscore')) $('pscore').textContent = game.score;
    if ($('pcorrect')) $('pcorrect').textContent = game.correct;
    Kai.showOverlay('pausev');
  } else if (game.mode === 'paused') {
    game.mode = 'playing'; audio.startMusic('happy');
    Kai.showOverlay(null); audio.click();
  }
}
function openMenu() {
  if (game.mode === 'playing' || game.mode === 'paused') {
    // abandoning mid-duel counts as a loss only in ranked
    if (game.ranked && !game.finished) {
      Kai.applyDuelResult(state, bot.rating, 0);
    }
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
  game.qTime += dt;
  if (game.timeLeft <= 0) {
    game.timeLeft = 0;
    refreshHud();
    if (game.correct > game.botCorrect) endDuel(1, 'Time khatam — tum aage the!');
    else if (game.correct < game.botCorrect) endDuel(0, 'Time khatam — bot aage tha.');
    else endDuel(0.5, 'Time khatam — dono barabar!');
    return;
  }
  // bot solves on its own clock (difficulty = speed + accuracy)
  var diff = Kai.DIFFS[state.diff];
  game.botT -= dt;
  if (game.botT <= 0) {
    if (Math.random() < diff.acc) {
      game.botCorrect++;
      setFeedback(bot.name + ' ne sahi diya... ' + game.botCorrect + '/' + TARGET + ' 🤖', 'botline');
      audio.tone(300, 0.05, 'square', 0.02, 340);
      refreshHud();
      if (game.botCorrect >= TARGET) { endDuel(0, bot.name + ' ne pehle 10 sahi de diye!'); return; }
    }
    game.botT = 2.6 * diff.speedMul * (0.85 + Math.random() * 0.3);
  }
  if ((game.qTime | 0) !== ((game.qTime - dt) | 0)) refreshHud();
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

/* ---------- numpad (touch) ---------- */
(function buildNumpad() {
  var pad = $('numpad');
  if (!pad) return;
  var keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'del', '0', 'go'];
  keys.forEach(function (k) {
    var b = document.createElement('button');
    b.type = 'button';
    if (k === 'del') { b.className = 'npbtn'; b.textContent = '⌫'; }
    else if (k === 'go') { b.className = 'npbtn go'; b.textContent = '✓ Jawab'; }
    else { b.className = 'npbtn'; b.textContent = k; }
    b.addEventListener('click', function () {
      audio.ensure();
      if (k === 'del') pressDelete();
      else if (k === 'go') submitAnswer();
      else pressDigit(k);
      try { b.blur(); } catch (e) {}
    });
    pad.appendChild(b);
  });
})();

/* ---------- input ---------- */
window.addEventListener('keydown', function (e) {
  var raw = e.key || '';
  // physical keypad digits first (0-9, including 5 and 0 which normalizeKey maps elsewhere)
  if (/^[0-9]$/.test(raw) && game.mode === 'playing' && !Kai.activeOverlay()) {
    e.preventDefault(); audio.ensure();
    pressDigit(raw);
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
  if (raw === '#') { pressDelete(); return; }
  if (raw === '*') { pressClear(); return; }
  if (key === 'ok') { submitAnswer(); return; }
  if (key === 'softright') { togglePause(); return; }
  if (key === 'back') { pressDelete(); return; }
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
bind('restart', function () { if (game.mode === 'paused') { game.finished = true; } startDuel(game.ranked); });
bind('menuP', function () { audio.click(); openMenu(); });
bind('retry', function () { startDuel(game.ranked); });
bind('menu2', function () { audio.click(); openMenu(); });

var diffBtns = document.querySelectorAll('#diffLine button');
for (var di = 0; di < diffBtns.length; di++) {
  (function (btn) {
    btn.addEventListener('click', function () {
      audio.ensure(); audio.click();
      state.diff = btn.getAttribute('data-diff');
      save();
      updateMenu();
      Kai.toast('Difficulty: ' + Kai.DIFFS[state.diff].label);
    });
  })(diffBtns[di]);
}

updateMenu();
refreshHud();
Kai.showOverlay('menu');
save();
requestAnimationFrame(loop);
