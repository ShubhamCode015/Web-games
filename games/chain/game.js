'use strict';
var Kai = window.Kai;
var $ = Kai.$;
var KEY = 'chain_' + Kai.userName();
var audio = Kai.createAudio('chain_muted');
Kai.unlockOnFirstGesture(audio);

var ROUNDS = 5;
var CONF = {
  easy:   { steps: 4, flash: 0.9 },
  normal: { steps: 6, flash: 0.72 },
  hard:   { steps: 8, flash: 0.56 },
  expert: { steps: 10, flash: 0.45 }
};
var ENTER_DL = { easy: 14, normal: 11, hard: 8.5, expert: 6.5 };

var MISSIONS = [
  { id: 'win5', title: 'Jeeto 5 ranked duels', type: 'wins', target: 5, reward: 200 },
  { id: 'win20', title: 'Jeeto 20 ranked duels', type: 'wins', target: 20, reward: 550 },
  { id: 'gold', title: 'Rating 1300 tak pahuncho (Gold 🥇)', type: 'best', target: 1300, reward: 450 },
  { id: 'points25', title: '25 round-points total', type: 'points', target: 25, reward: 350 },
  { id: 'streak5', title: '5 duels lagataar jeeto', type: 'bestStreak', target: 5, reward: 400 }
];
var JOKES = [
  'Dimaag bola: "Running total mat bhoolna!" ⛓️',
  'Ek operation bola: "Mujhe bhool gaya toh gaya!" 😜',
  'Bot bola: "Main chain calculate kar leta hoon!" 🤖',
  'Number bola: "Main badalta rahoon ga, pakad sakte ho?" 🔢'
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
  phase: 'idle', seq: [], seqIdx: 0, seqT: 0, showing: false,
  sel: 0, opts: [], ansIdx: 0, ans: 0,
  enterT: 0, botAt: 999, botAttempts: 0, pickedWrong: {}, locked: false,
  resolveT: 0, claimed: false, finished: false
};
var bot = { name: 'Bot', rating: 1000 };
var RESULT = 0;

function genChain() {
  var conf = CONF[state.diff];
  var total = 4 + Kai.rnd(14);
  var seq = ['START ' + total];
  var i;
  for (i = 0; i < conf.steps; i++) {
    var ops = ['+', '−', '+', '×'];
    if (state.diff !== 'easy') ops.push('÷');
    if (state.diff === 'hard' || state.diff === 'expert') ops.push('×', '−');
    var op = Kai.choice(ops);
    var operand, next = null;
    var guard = 0;
    while (next === null && guard < 30) {
      guard++;
      if (op === '+') {
        operand = 2 + Kai.rnd(state.diff === 'expert' ? 40 : state.diff === 'hard' ? 25 : 12);
        next = total + operand;
      } else if (op === '−') {
        operand = 1 + Kai.rnd(Math.max(2, total - 1));
        next = total - operand;
      } else if (op === '×') {
        operand = 2 + Kai.rnd(state.diff === 'easy' ? 3 : state.diff === 'normal' ? 4 : 6);
        next = total * operand;
        if (next > 900) next = null;
      } else { // ÷ choose a divisor
        var divisors = [];
        var d;
        for (d = 2; d <= total; d++) if (total % d === 0 && d <= 12) divisors.push(d);
        if (!divisors.length) { op = '+'; continue; }
        operand = Kai.choice(divisors);
        next = total / operand;
      }
    }
    if (next === null) { op = '+'; operand = 3; next = total + 3; }
    seq.push(op + operand);
    total = next;
  }
  var ans = total;
  var set = {}, opts = [ans];
  set[ans] = true;
  var offs = Kai.shuffle([1, -1, 2, -2, 5, -5, 10, -10, 3, -3, 7, -7]);
  for (i = 0; i < offs.length && opts.length < 4; i++) {
    var cand = ans + offs[i];
    if (cand >= 0 && !set[cand]) { set[cand] = true; opts.push(cand); }
  }
  while (opts.length < 4) { var c2 = ans + opts.length + 1; if (!set[c2]) { set[c2] = true; opts.push(c2); } }
  Kai.shuffle(opts);
  return { seq: seq, opts: opts, ansIdx: opts.indexOf(ans), ans: ans };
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
    if (game.phase === 'enter') {
      var dl = ENTER_DL[state.diff];
      var pct = Kai.clamp((1 - game.enterT / dl) * 100, 0, 100);
      tb.style.width = pct + '%';
      tb.style.background = pct < 30 ? '#ef4444' : '#ffd166';
    } else if (game.phase === 'show') {
      tb.style.width = '100%';
      tb.style.background = '#ffd166';
    }
  }
}
function bigText(txt) {
  var q = $('qtext');
  if (q) { q.textContent = txt; q.style.color = '#ffffff'; }
}
function renderOpts() {
  var grid = $('optgrid');
  if (!grid) return;
  grid.innerHTML = '';
  if (game.phase !== 'enter' && !(game.locked || game.resolveT > 0)) return;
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
function startRound() {
  var g = genChain();
  game.seq = g.seq; game.opts = g.opts; game.ansIdx = g.ansIdx; game.ans = g.ans;
  game.seqIdx = 0; game.seqT = 0; game.showing = false;
  game.phase = 'show';
  game.sel = 0; game.pickedWrong = {}; game.locked = false; game.resolveT = 0;
  game.botAttempts = 0; game.enterT = 0;
  renderOpts();
  setFeedback('Round ' + game.round + '/' + ROUNDS + ' — chain shuru! Dhyaan se dekho 👀', '');
  refreshHud();
}
function beginEnter() {
  game.phase = 'enter';
  game.enterT = 0;
  var diff = Kai.DIFFS[state.diff];
  game.botAt = (2.8 + Math.random() * 1.6) * diff.speedMul;
  bigText('FINAL = ? 🤔');
  var qs = $('qsub');
  // qsub element may not exist in this layout; feedback carries the hint
  setFeedback('Ab final answer chuno! Bot bhi calculate kar raha hai 🤖', '');
  renderOpts();
}
function resolveRound(winner, msg, cls) {
  game.locked = true;
  game.phase = 'resolve';
  game.resolveT = 1.0;
  if (winner === 'you') {
    game.youPts++;
    game.roundStreak++;
    var dl = ENTER_DL[state.diff];
    game.score += 40 + Math.max(0, Math.round((dl - game.enterT) * 4)) + Math.min(10, game.roundStreak * 2);
  } else if (winner === 'bot') {
    game.botPts++;
    game.roundStreak = 0;
  } else {
    game.roundStreak = 0;
  }
  bigText(winner === 'you' ? '✅ ' + game.ans : winner === 'bot' ? '❌ ' + game.ans : game.ans);
  setFeedback(msg, cls);
  renderOpts();
  refreshHud();
}
function pick(idx) {
  if (game.mode !== 'playing' || game.finished || game.phase !== 'enter' || game.locked) return;
  if (game.pickedWrong[idx]) { audio.buzz(); return; }
  game.sel = idx;
  if (idx === game.ansIdx) {
    audio.good(); audio.coin();
    Kai.vibrate(40);
    resolveRound('you', 'Sahi chain! ⛓️ Final tha ' + game.ans, 'good');
  } else {
    game.pickedWrong[idx] = true;
    audio.bad();
    setFeedback('Galat final! Ek step miss ho gaya 😅', 'bad');
    renderOpts();
    refreshHud();
  }
}
function botAct() {
  var diff = Kai.DIFFS[state.diff];
  game.botAttempts++;
  if (Math.random() < diff.acc) {
    audio.tone(280, 0.08, 'square', 0.05, 360);
    resolveRound('bot', bot.name + ' ne chain tod diya! 🤖 Final tha ' + game.ans, 'botline');
  } else {
    audio.buzz();
    setFeedback(bot.name + ' galat final bola! Mauka tumhara 😎', 'good');
    game.botAt = game.enterT + 2.4 * diff.speedMul;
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
    ? 'Tumne bot se tez chain calculate ki! ⛓️'
    : RESULT === 0 ? bot.name + ' ka dimaag chain me tez tha. Dobara try karo!' : 'Points barabar!';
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
function update(dt) {
  if (game.mode !== 'playing') return;
  var conf = CONF[state.diff];
  if (game.phase === 'show') {
    game.seqT += dt;
    var dur = game.showing ? conf.flash : 0.18;
    if (game.seqT >= dur) {
      game.seqT = 0;
      if (game.showing) {
        game.showing = false;
        bigText('·');
        game.seqIdx++;
      } else {
        if (game.seqIdx >= game.seq.length) { beginEnter(); return; }
        game.showing = true;
        bigText(game.seq[game.seqIdx]);
        $('qsub') && ($('qsub').textContent = 'Step ' + (game.seqIdx) + '/' + (game.seq.length - 1));
        audio.tone(480 + game.seqIdx * 35, 0.07, 'triangle', 0.07);
      }
    }
  } else if (game.phase === 'enter') {
    game.enterT += dt;
    if (game.enterT >= ENTER_DL[state.diff]) {
      resolveRound(null, 'Time khatam! Final tha ' + game.ans + ' ⏰', 'bad');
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
  if (game.phase !== 'enter') {
    if (key === 'back' || key === 'star') togglePause();
    return;
  }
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
