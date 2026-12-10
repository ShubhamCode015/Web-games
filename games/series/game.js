'use strict';
var Kai = window.Kai;
var $ = Kai.$;
var KEY = 'series_' + Kai.userName();
var audio = Kai.createAudio('series_muted');
Kai.unlockOnFirstGesture(audio);

var ROUNDS = 10;
var DEADLINE = { easy: 6, normal: 5, hard: 4, expert: 3.2 };
var BOT_BASE = { easy: 3.4, normal: 2.3, hard: 1.5, expert: 0.9 };

var MISSIONS = [
  { id: 'win5', title: 'Jeeto 5 ranked duels', type: 'wins', target: 5, reward: 200 },
  { id: 'win20', title: 'Jeeto 20 ranked duels', type: 'wins', target: 20, reward: 550 },
  { id: 'gold', title: 'Rating 1300 tak pahuncho (Gold 🥇)', type: 'best', target: 1300, reward: 450 },
  { id: 'points40', title: '40 round-points total', type: 'points', target: 40, reward: 350 },
  { id: 'streak5', title: '5 duels lagataar jeeto', type: 'bestStreak', target: 5, reward: 400 }
];
var JOKES = [
  'Pattern bola: "Mujhe pehchano!" 🔗',
  'Number bola: "Main sabse pehle aaya tha!" 1️⃣',
  'Bot bola: "Series toh bachpan se aati hai!" 🤖',
  'Ek series boli: "Mera pattern chhupa hai!" 🕵️'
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
  sel: 0, opts: [], ansIdx: 0, ans: 0,
  rT: 0, botAt: 999, botAttempts: 0, pickedWrong: {}, locked: false,
  resolveT: 0, claimed: false, finished: false
};
var bot = { name: 'Bot', rating: 1000 };
var RESULT = 0;

function shownCount() { return (state.diff === 'hard' || state.diff === 'expert') ? 5 : 4; }
function genSeries() {
  var d = state.diff;
  var types = d === 'easy' ? ['arith', 'arith', 'geo']
    : d === 'normal' ? ['arith', 'geo', 'alt', 'diffinc']
    : d === 'hard' ? ['geo', 'alt', 'diffinc', 'square', 'mulsub']
    : ['diffinc', 'square', 'mulsub', 'altsq', 'geo'];
  var type = Kai.choice(types);
  var n = shownCount(), terms = [], ans = 0, i, v;
  if (type === 'arith') {
    var maxd = d === 'easy' ? 9 : d === 'normal' ? 15 : d === 'hard' ? 22 : 31;
    var dd = 2 + Kai.rnd(maxd);
    if (Math.random() < 0.35) dd = -dd;
    var start = dd < 0 ? (-dd) * n + Kai.rnd(10) : 2 + Kai.rnd(18);
    v = start;
    for (i = 0; i < n; i++) { terms.push(v); v += dd; }
    ans = v;
  } else if (type === 'geo') {
    var r = Math.random() < 0.7 ? 2 : 3;
    if (d === 'expert' && Math.random() < 0.3) {
      var s0 = 3 * Math.pow(2, n);
      v = s0;
      for (i = 0; i < n; i++) { terms.push(v); v = v / 2; }
      ans = v;
    } else {
      v = 2 + Kai.rnd(4);
      for (i = 0; i < n; i++) { terms.push(v); v *= r; }
      ans = v;
    }
  } else if (type === 'alt') {
    var a = 2 + Kai.rnd(8), b = 2 + Kai.rnd(2);
    v = 2 + Kai.rnd(6);
    terms.push(v);
    for (i = 1; i < n; i++) {
      v = (i % 2 === 1) ? v + a : v * b;
      terms.push(v);
    }
    var stepIdx = n;
    ans = (stepIdx % 2 === 1) ? v + a : v * b;
  } else if (type === 'diffinc') {
    var d0 = 1 + Kai.rnd(5), inc = d === 'expert' ? 2 + Kai.rnd(4) : 1 + Kai.rnd(3);
    v = 2 + Kai.rnd(9);
    terms.push(v);
    var diff = d0;
    for (i = 1; i < n; i++) { v += diff; terms.push(v); diff += inc; }
    ans = v + diff;
  } else if (type === 'square') {
    var ns = 2 + Kai.rnd(5), c = Kai.rnd(5) - 1;
    for (i = 0; i < n; i++) { var nn = ns + i; terms.push(nn * nn + c); }
    var na = ns + n;
    ans = na * na + c;
  } else if (type === 'mulsub') {
    var m = d === 'expert' ? (Math.random() < 0.5 ? 2 : 3) : 2;
    var k = 1 + Kai.rnd(6);
    v = 3 + Kai.rnd(7);
    terms.push(v);
    for (i = 1; i < n; i++) { v = v * m - k; terms.push(v); }
    ans = v * m - k;
  } else { // altsq: differences are squares
    v = 1 + Kai.rnd(9);
    terms.push(v);
    for (i = 1; i < n; i++) { v += i * i; terms.push(v); }
    ans = v + n * n;
  }
  // distractors
  var set = {}, opts = [ans];
  set[ans] = true;
  var offs = Kai.shuffle([1, -1, 2, -2, 5, -5, 10, -10, 3, -3, 4, -4]);
  for (i = 0; i < offs.length && opts.length < 4; i++) {
    var cand = ans + offs[i];
    if (cand >= 0 && !set[cand]) { set[cand] = true; opts.push(cand); }
  }
  while (opts.length < 4) { var c2 = ans + opts.length + 2; if (!set[c2]) { set[c2] = true; opts.push(c2); } }
  Kai.shuffle(opts);
  return { text: terms.join(', ') + ', ?', opts: opts, ansIdx: opts.indexOf(ans), ans: ans };
}
function botReaction() {
  var base = BOT_BASE[state.diff] - (game.round - 1) * 0.05;
  return Math.max(0.4, base) * (0.85 + Math.random() * 0.35);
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
  if (tb && game.mode === 'playing' && game.resolveT <= 0) {
    var dl = DEADLINE[state.diff];
    var pct = Kai.clamp((1 - game.rT / dl) * 100, 0, 100);
    tb.style.width = pct + '%';
    tb.style.background = pct < 30 ? '#ef4444' : '#ffd166';
  }
}
function renderOpts() {
  var grid = $('optgrid');
  if (!grid) return;
  grid.innerHTML = '';
  game.opts.forEach(function (v, i) {
    var b = document.createElement('button');
    b.type = 'button';
    var cls = 'optbtn';
    if (i === game.sel) cls += ' sel';
    if ((game.locked || game.resolveT > 0) && i === game.ansIdx) cls += ' right';
    else if (game.pickedWrong[i]) cls += ' wrong';
    b.className = cls;
    b.textContent = v;
    (function (idx) {
      b.addEventListener('click', function () { audio.ensure(); game.sel = idx; pick(idx); });
    })(i);
    grid.appendChild(b);
  });
}
function newRound() {
  var g = genSeries();
  game.opts = g.opts; game.ansIdx = g.ansIdx; game.ans = g.ans;
  var q = $('qtext');
  if (q) {
    q.textContent = g.text;
    q.style.fontSize = g.text.length > 20 ? '20px' : '26px';
    q.style.color = '#ffffff';
  }
  game.sel = 0; game.rT = 0; game.locked = false; game.resolveT = 0;
  game.pickedWrong = {}; game.botAttempts = 0;
  game.botAt = botReaction();
  renderOpts();
  refreshHud();
  setFeedback('Round ' + game.round + '/' + ROUNDS + ' — pattern dhundho! 🔍', '');
}
function resolveRound(winner, msg, cls) {
  game.locked = true;
  game.resolveT = 0.8;
  if (winner === 'you') {
    game.youPts++;
    game.roundStreak++;
    var dl = DEADLINE[state.diff];
    game.score += 15 + Math.max(0, Math.round((dl - game.rT) * 6)) + Math.min(10, game.roundStreak * 2);
  } else if (winner === 'bot') {
    game.botPts++;
    game.roundStreak = 0;
  } else {
    game.roundStreak = 0;
  }
  setFeedback(msg, cls);
  renderOpts();
  refreshHud();
}
function pick(idx) {
  if (game.mode !== 'playing' || game.finished || game.locked || game.resolveT > 0) return;
  if (game.pickedWrong[idx]) { audio.buzz(); return; }
  game.sel = idx;
  if (idx === game.ansIdx) {
    audio.good(); audio.coin();
    Kai.vibrate(35);
    resolveRound('you', 'Sahi pattern! 🔗 Agla tha ' + game.ans + ' (' + game.rT.toFixed(1) + 's)', 'good');
  } else {
    game.pickedWrong[idx] = true;
    audio.bad();
    setFeedback('Galat pattern! Ek aur try karo 😅', 'bad');
    renderOpts();
    refreshHud();
  }
}
function botAct() {
  var diff = Kai.DIFFS[state.diff];
  game.botAttempts++;
  if (Math.random() < diff.acc) {
    audio.tone(280, 0.08, 'square', 0.05, 360);
    resolveRound('bot', bot.name + ' ne pattern pakad liya! 🤖 Agla tha ' + game.ans, 'botline');
  } else {
    audio.buzz();
    setFeedback(bot.name + ' galat pattern bola! Mauka tumhara 😎', 'good');
    game.botAt = game.rT + botReaction() * 1.2;
    if (game.botAttempts >= 2) game.botAt = game.rT + 99;
  }
}
function nextRound() {
  if (game.round >= ROUNDS) { endDuel(); return; }
  game.round++;
  newRound();
}
function runCoins() {
  var base = Math.floor(game.score / 10) + game.youPts * 4;
  if (game.finished && RESULT === 1) base += 25 + (Kai.DIFFS[state.diff].coinBonus || 0);
  return base;
}
function claimRun() {
  if (game.claimed || !game.finished) return;
  game.claimed = true;
  state.money += runCoins();
  state.pointsTotal += game.youPts;
  state.totalScore += game.score;
  addXpToast(RESULT === 1 ? 28 : 6 + game.youPts);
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
    ? 'Bot pattern me haar gaya! 🔗'
    : RESULT === 0 ? bot.name + ' ne pattern pehle pakda. Dobara try karo!' : 'Points barabar!';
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
  newRound();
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
function update(dt) {
  if (game.mode !== 'playing') return;
  if (game.resolveT > 0) {
    game.resolveT -= dt;
    if (game.resolveT <= 0) nextRound();
    refreshHud();
    return;
  }
  if (game.locked) return;
  game.rT += dt;
  var dl = DEADLINE[state.diff];
  if (game.rT >= dl) {
    resolveRound(null, 'Time khatam! Agla tha ' + game.ans + ' ⏰', 'bad');
    audio.buzz();
    refreshHud();
    return;
  }
  if (game.rT >= game.botAt) botAct();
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
  if (key === 'left') { game.sel = Math.max(0, game.sel - 1); audio.move(); renderOpts(); }
  else if (key === 'right') { game.sel = Math.min(3, game.sel + 1); audio.move(); renderOpts(); }
  else if (key === 'up') { game.sel = Math.max(0, game.sel - 2); audio.move(); renderOpts(); }
  else if (key === 'down') { game.sel = Math.min(3, game.sel + 2); audio.move(); renderOpts(); }
  else if (key === 'ok') pick(game.sel);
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
