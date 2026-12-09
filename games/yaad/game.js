'use strict';
var Kai = window.Kai;
var $ = Kai.$;
var KEY = 'yaad_' + Kai.userName();
var audio = Kai.createAudio('yaad_muted');
Kai.unlockOnFirstGesture(audio);

var MISSIONS = [
  { id: 'score500', title: 'Score 500 in one level', type: 'best', target: 500, reward: 150 },
  { id: 'score1200', title: 'Score 1200 in one level', type: 'best', target: 1200, reward: 450 },
  { id: 'pairs30', title: 'Dhundo 30 pairs total', type: 'pairs', target: 30, reward: 300 },
  { id: 'levels5', title: 'Complete 5 levels total', type: 'wins', target: 5, reward: 350 },
  { id: 'games10', title: 'Play 10 games', type: 'games', target: 10, reward: 200 }
];
var JOKES = [
  'Dimaag bola: “Aaj toh yaad karna hi padega!” 🤪',
  'Ek card bola: “Mera joda kahan hai?” 🃏',
  'Bhoolne wala dost bola: “Sorry bhai!” 😅',
  'Chhupa card bola: “Dekho mat peeche!” 👀'
];
var FACES = ['🤪', '😎', '🥳', '😴', '🤠', '🥸', '😻', '👻', '🍩', '🐸', '🚀', '🍕', '🦊', '🎈'];
var LEVELS = [
  { pairs: 3, cols: 3, peek: 1.8 },
  { pairs: 4, cols: 4, peek: 1.6 },
  { pairs: 6, cols: 4, peek: 1.4 },
  { pairs: 6, cols: 3, peek: 1.2 },
  { pairs: 8, cols: 4, peek: 1.1 },
  { pairs: 10, cols: 5, peek: 1.0 }
];

function defaultState() {
  return { user: Kai.userName(), money: 0, xp: 0, level: 1, best: 0, games: 0, pairs: 0, totalScore: 0, wins: 0, memLevel: 1, missions: [] };
}
var state = Kai.loadProgress(KEY, defaultState);
if (typeof state.memLevel !== 'number' || !isFinite(state.memLevel) || state.memLevel < 1) state.memLevel = 1;
function save() { Kai.storeSet(KEY, JSON.stringify(state)); }
function missionValue(def) {
  if (def.type === 'best') return state.best;
  if (def.type === 'pairs') return state.pairs;
  if (def.type === 'wins') return state.wins;
  if (def.type === 'games') return state.games;
  return 0;
}
function checkMissions() {
  Kai.syncMissions(state, MISSIONS, missionValue).forEach(function (def) {
    audio.coin();
    Kai.toast('Mission: ' + def.title + ' +' + def.reward + ' 🪙');
  });
}
function levelDef() {
  var i = Math.min(state.memLevel - 1, LEVELS.length - 1);
  return LEVELS[i];
}

var game = {
  mode: 'menu', started: false, score: 0, moves: 0, pairsFound: 0,
  streak: 0, bestStreak: 0, elapsed: 0, peekT: 0, peeking: false,
  lockT: 0, first: -1, claimed: false, finished: false
};
var cards = [], sel = 0, soundTick = 0;

function runCoins() { return Math.floor(game.score / 10) + (game.finished ? 40 : 0); }
function refreshHud() {
  var def = levelDef();
  if ($('gscore')) $('gscore').textContent = game.score;
  if ($('gpairs')) $('gpairs').textContent = game.pairsFound + '/' + def.pairs;
  if ($('gmoves')) $('gmoves').textContent = game.moves;
}
function updateMenu() {
  if ($('userinfo')) $('userinfo').textContent = 'Player: ' + state.user + ' · Memory Level ' + state.memLevel;
  if ($('mlevel')) $('mlevel').textContent = state.level;
  if ($('mxp')) $('mxp').textContent = state.xp;
  if ($('mneed')) $('mneed').textContent = Kai.xpNeeded(state.level);
  if ($('mmoney')) $('mmoney').textContent = state.money;
  if ($('mbest')) $('mbest').textContent = state.best;
  if ($('mstats')) $('mstats').textContent = 'Games ' + state.games + ' · Pairs 🃏 ' + state.pairs + ' · Levels jeete ' + state.wins;
  if ($('mjoke')) $('mjoke').textContent = Kai.choice(JOKES);
  var m1 = $('mute'), m2 = $('muteMenu');
  if (m1) m1.textContent = audio.isMuted() ? 'Sound: Off' : 'Sound: On';
  if (m2) m2.textContent = audio.isMuted() ? 'Sound: Off' : 'Sound: On';
}
function addXpToast(n) {
  var gained = Kai.addXp(state, n);
  if (gained) { audio.level(); Kai.toast('Level up! Lv ' + state.level + ' 🎉'); }
}

function buildCards() {
  var def = levelDef();
  var faces = Kai.shuffle(FACES.slice()).slice(0, def.pairs);
  var deck = [];
  faces.forEach(function (f) { deck.push(f); deck.push(f); });
  Kai.shuffle(deck);
  cards = deck.map(function (f) { return { e: f, up: true, matched: false }; });
  sel = 0;
}
function render(popIndex) {
  var grid = $('memgrid');
  if (!grid) return;
  var def = levelDef();
  grid.innerHTML = '';
  cards.forEach(function (card, i) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'memcard cols' + def.cols + (card.up ? ' face' : '') + (card.matched ? ' done' : '') + (i === sel ? ' sel' : '') + (i === popIndex ? ' pop' : '');
    b.textContent = card.up ? card.e : '❓';
    b.setAttribute('aria-label', card.up ? card.e : 'hidden card');
    (function (idx) {
      b.addEventListener('click', function () {
        audio.ensure();
        if (game.mode !== 'playing') return;
        sel = idx;
        flipAt(idx);
      });
    })(i);
    grid.appendChild(b);
  });
  refreshHud();
}
function claimRun(countGame) {
  if (game.claimed || !game.started) return;
  game.claimed = true;
  state.money += runCoins();
  state.best = Math.max(state.best, game.score);
  if (countGame) state.games++;
  state.pairs += game.pairsFound;
  state.totalScore += game.score;
  addXpToast(Math.floor(game.score / 12) + game.pairsFound * 2);
  checkMissions();
  save();
}
function finishLevel() {
  game.finished = true;
  var def = levelDef();
  var ratio = game.moves / Math.max(1, def.pairs);
  var stars = ratio <= 1.35 ? 3 : (ratio <= 2.1 ? 2 : 1);
  var bonus = stars * 60 + (state.memLevel - 1) * 25;
  game.score += bonus;
  state.wins++;
  state.memLevel++;
  var coins = runCoins();
  claimRun(true);
  // claimRun already saved with new memLevel/wins; refresh menu numbers later
  audio.stopMusic();
  audio.win();
  game.mode = 'over';
  Kai.vibrate(80);
  if ($('otitle')) $('otitle').textContent = 'Level Complete! 🎉';
  if ($('otext')) $('otext').textContent = Kai.choice([
    'Kya yaad hai bhai! 🧠 Level ' + state.memLevel + ' khul gaya!',
    'Dimaag tez ho gaya! Agla level aur mushkil 😎',
    'Sab pairs dhundh liye! Champion! 🏆'
  ]);
  if ($('oscore')) $('oscore').textContent = game.score;
  if ($('obest')) $('obest').textContent = state.best;
  if ($('omoves')) $('omoves').textContent = game.moves;
  if ($('ostars')) $('ostars').textContent = '⭐'.repeat(stars) + '☆'.repeat(3 - stars);
  if ($('ocoins')) $('ocoins').textContent = coins;
  refreshHud();
  save();
  Kai.showOverlay('over');
}
function flipAt(idx) {
  if (game.mode !== 'playing' || game.peeking || game.lockT > 0) return;
  var card = cards[idx];
  if (!card || card.up || card.matched) {
    if (card && !card.matched) audio.buzz();
    return;
  }
  card.up = true;
  audio.flip();
  Kai.vibrate(20);
  if (game.first < 0) {
    game.first = idx;
    render(idx);
    return;
  }
  game.moves++;
  var a = cards[game.first], b = card;
  if (a.e === b.e) {
    a.matched = true; b.matched = true;
    game.streak++;
    game.bestStreak = Math.max(game.bestStreak, game.streak);
    game.pairsFound++;
    var pts = 100 + (game.streak - 1) * 25;
    game.score += pts;
    game.first = -1;
    audio.good(); audio.coin();
    Kai.toast('Pair mila! +' + pts + ' ' + b.e + (game.streak >= 2 ? ' 🔥 Streak ' + game.streak : ''));
    Kai.vibrate(45);
    render(idx);
    if (game.pairsFound >= levelDef().pairs) {
      setTimeout(function () { if (game.mode === 'playing') finishLevel(); }, 450);
    }
  } else {
    game.streak = 0;
    game.lockT = 0.75;
    audio.bad();
    Kai.toast(Kai.choice(['Arrey bhool gaya! 😅', 'Yeh wala nahi tha!', 'Dimaag bola: "Oho!" 🤪', 'Galat joda! Phir try karo 💪']));
    render(idx);
  }
  refreshHud();
}
function moveSel(key) {
  if (game.mode !== 'playing') return;
  var def = levelDef(), cols = def.cols, total = cards.length;
  var row = Math.floor(sel / cols), col = sel % cols;
  if (key === 'left') col = Math.max(0, col - 1);
  else if (key === 'right') col = Math.min(cols - 1, col + 1);
  else if (key === 'up') row = Math.max(0, row - 1);
  else if (key === 'down') row = Math.min(Math.ceil(total / cols) - 1, row + 1);
  var ni = row * cols + col;
  if (ni < total && ni !== sel) {
    sel = ni;
    audio.move();
    render(-1);
  }
}
function startGame() {
  buildCards();
  game.score = 0; game.moves = 0; game.pairsFound = 0;
  game.streak = 0; game.bestStreak = 0; game.elapsed = 0;
  game.peekT = levelDef().peek; game.peeking = true;
  game.lockT = 0; game.first = -1;
  game.claimed = false; game.finished = false; game.started = true;
  game.mode = 'playing';
  Kai.showOverlay(null);
  audio.ensure(); audio.click(); audio.startMusic('happy');
  render(-1);
  Kai.toast('Yaad karo! 👀 ' + levelDef().pairs + ' pairs · Level ' + state.memLevel);
}
function togglePause() {
  if (game.mode === 'playing') {
    game.mode = 'paused'; audio.stopMusic();
    if ($('pscore')) $('pscore').textContent = game.score;
    if ($('ppairs')) $('ppairs').textContent = game.pairsFound;
    Kai.showOverlay('pausev');
  } else if (game.mode === 'paused') {
    game.mode = 'playing'; audio.startMusic('happy');
    Kai.showOverlay(null); audio.click();
  }
}
function openMenu() {
  if ((game.mode === 'playing' || game.mode === 'paused') && game.started) claimRun(true);
  game.mode = 'menu';
  game.started = false;
  audio.stopMusic();
  updateMenu();
  Kai.showOverlay('menu');
  render(-1);
}

/* peek / mismatch timing via rAF loop */
var lastFrame = 0;
function tick(now) {
  if (!lastFrame) lastFrame = now;
  var dt = (now - lastFrame) / 1000;
  lastFrame = now;
  if (dt > 0.1) dt = 0.1;
  if (game.mode === 'playing') {
    game.elapsed += dt;
    if (game.peeking) {
      game.peekT -= dt;
      soundTick += dt;
      if (soundTick > 0.5) { soundTick = 0; audio.move(); }
      if (game.peekT <= 0) {
        game.peeking = false;
        cards.forEach(function (c) { c.up = false; });
        audio.flip();
        Kai.toast('Ab chhup gaye! Dhundho pairs 🔍');
        render(-1);
      }
    } else if (game.lockT > 0) {
      game.lockT -= dt;
      if (game.lockT <= 0) {
        cards.forEach(function (c) { if (!c.matched) c.up = false; });
        game.first = -1;
        render(-1);
      }
    }
  }
  requestAnimationFrame(tick);
}

/* ---------- input ---------- */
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
  else if (key === 'ok') flipAt(sel);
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
bind('start', startGame);
bind('missions', function () { audio.click(); Kai.renderMissions(state, MISSIONS, missionValue, $('mlist')); Kai.showOverlay('missv'); });
bind('back2', function () { audio.click(); updateMenu(); Kai.showOverlay('menu'); if (game.mode === 'menu') render(-1); });
bind('home', function () { audio.click(); location.href = '../../index.html'; });
bind('pauseBtn', function () { if (game.mode === 'playing') togglePause(); });
bind('menuBtn', function () { audio.click(); if (game.mode === 'playing') togglePause(); openMenu(); });
bind('resume', togglePause);
bind('restart', function () { if (game.mode === 'paused') claimRun(true); startGame(); });
bind('menuP', function () { audio.click(); openMenu(); });
bind('retry', startGame);
bind('menu2', function () { audio.click(); openMenu(); });

buildCards();
cards.forEach(function (c) { c.up = false; });
render(-1);
updateMenu();
refreshHud();
Kai.showOverlay('menu');
save();
requestAnimationFrame(tick);
