// Striker Rush — the browser wiring: screens, input, the clock, and painting.
// All rules live in logic.js; this file only reads the DOM, calls the rules,
// and paints what the state says.
import { PITCH_H, PITCH_W } from './config.js';
import { createGame, formatTime, resultText, stepGame } from './logic.js';
import { drawGame } from './render.js';
import { stageShot } from './shots.js';

const BEST_KEY = 'striker-rush.best';

const canvas = document.querySelector('#pitch');
const ctx = canvas.getContext('2d');

const el = {
  hud: document.querySelector('#hud'),
  hudScore: document.querySelector('#hud-score'),
  hudTime: document.querySelector('#hud-time'),
  hudStreak: document.querySelector('#hud-streak'),
  hudPoints: document.querySelector('#hud-points'),
  hudShots: document.querySelector('#hud-shots'),
  bestTop: document.querySelector('#best-top'),
  screens: {
    start: document.querySelector('#screen-start'),
    play: document.querySelector('#screen-play'),
    paused: document.querySelector('#screen-paused'),
    end: document.querySelector('#screen-end'),
  },
  startBtn: document.querySelector('#start-btn'),
  resumeBtn: document.querySelector('#resume-btn'),
  pauseNewGameBtn: document.querySelector('#pause-new-game-btn'),
  restartBtn: document.querySelector('#restart-btn'),
  pauseBtn: document.querySelector('#pause-btn'),
  shootBtn: document.querySelector('#shoot-btn'),
  endKicker: document.querySelector('#end-kicker'),
  endTitle: document.querySelector('#end-title'),
  endReason: document.querySelector('#end-reason'),
  endScore: document.querySelector('#end-score'),
  endPoints: document.querySelector('#end-points'),
  endStreak: document.querySelector('#end-streak'),
  endDetail: document.querySelector('#end-detail'),
  status: document.querySelector('#status'),
};

let state = createGame(1);
let currentScreen = 'start';
let best = loadBest();
let lastFrameTime = null;
let pointerTarget = null;
let finished = false;

const keys = { up: false, down: false, left: false, right: false, shoot: false };
const shotName = new URLSearchParams(window.location.search).get('shot');

function loadBest() {
  try {
    const saved = window.localStorage.getItem(BEST_KEY);
    return saved ? JSON.parse(saved) : null;
  } catch {
    return null;
  }
}

function saveBest() {
  const record = { goalsYou: state.goalsYou, points: state.points, streak: state.bestStreak };
  const better =
    !best ||
    record.points > best.points ||
    (record.points === best.points && record.goalsYou > best.goalsYou);
  if (!better) return;
  best = record;
  try {
    window.localStorage.setItem(BEST_KEY, JSON.stringify(best));
  } catch {
    // The game stays fully playable when storage is unavailable.
  }
}

function bestLabel() {
  // Best means best points. On the end screen the just-finished match
  // counts at once, so the chip never shows a bare dash after a win.
  const current =
    state.status === 'ended' ? { goalsYou: state.goalsYou, points: state.points } : null;
  const record = !best || (current && current.points > best.points) ? current : best;
  if (!record) return '—';
  return `${record.points} pts`;
}

function announce(message) {
  el.status.textContent = '';
  window.setTimeout(() => {
    el.status.textContent = message;
  }, 20);
}

function showScreen(name) {
  currentScreen = name;
  for (const [screenName, screen] of Object.entries(el.screens)) {
    screen.hidden = screenName !== name;
  }
  el.hud.hidden = name === 'start';
  announce(
    name === 'start'
      ? 'Start screen. Read How to Play, then kick off.'
      : name === 'play'
        ? 'Match in progress.'
        : name === 'paused'
          ? 'Match paused.'
          : `Full time. ${resultText(state)} ${state.goalsYou} - ${state.goalsCpu}.`,
  );
}

function renderHud() {
  el.hudScore.textContent = `${state.goalsYou} – ${state.goalsCpu}`;
  el.hudTime.textContent = formatTime(state.timeLeft);
  el.hudTime.classList.toggle('is-danger', state.timeLeft <= 15 && state.status === 'playing');
  el.hudStreak.textContent = `x${state.streak}`;
  el.hudPoints.textContent = String(state.points);
  el.hudShots.textContent = String(state.shots);
  el.bestTop.textContent = bestLabel();
}

function renderEnd() {
  el.endKicker.textContent = 'Full time';
  el.endTitle.textContent = resultText(state);
  el.endReason.textContent =
    state.endReason === 'win'
      ? 'Most goals in 90 seconds. The crowd goes wild.'
      : state.endReason === 'lose'
        ? 'The CPU edged it this time. Run it back.'
        : 'Level after 90 seconds. Run it back for the win.';
  el.endScore.textContent = `${state.goalsYou} – ${state.goalsCpu}`;
  el.endPoints.textContent = String(state.points);
  el.endStreak.textContent = `x${state.bestStreak}`;
  el.endDetail.textContent = `Shots: ${state.shots} · Best streak: x${state.bestStreak} · Points: ${state.points} (a goal is worth 100 × streak).`;
}

function render() {
  renderHud();
  if (currentScreen === 'end') renderEnd();
  drawGame(ctx, state);
}

function newSeed() {
  return (Date.now() ^ Math.floor(performance.now() * 1000)) >>> 0;
}

function startMatch() {
  finished = false;
  lastFrameTime = null;
  pointerTarget = null;
  state = { ...createGame(newSeed()), status: 'playing' };
  showScreen('play');
  render();
}

function pauseMatch() {
  if (state.status !== 'playing' || currentScreen !== 'play') return;
  state = { ...state, status: 'paused' };
  showScreen('paused');
  render();
}

function resumeMatch() {
  if (currentScreen !== 'paused') return;
  state = { ...state, status: 'playing' };
  lastFrameTime = null;
  showScreen('play');
  render();
}

function finishMatch() {
  if (finished || currentScreen === 'end') return;
  finished = true;
  saveBest();
  showScreen('end');
  render();
}

function readInput() {
  return {
    up: keys.up,
    down: keys.down,
    left: keys.left,
    right: keys.right,
    shoot: keys.shoot,
    pointer: pointerTarget,
  };
}

function frame(timestamp) {
  if (lastFrameTime === null) lastFrameTime = timestamp;
  const dt = Math.min((timestamp - lastFrameTime) / 1000, 0.05);
  lastFrameTime = timestamp;
  if (!shotName && currentScreen === 'play' && state.status === 'playing') {
    const before = state.status;
    state = stepGame(state, readInput(), dt);
    if (before === 'playing' && state.status === 'ended') finishMatch();
  }
  if (currentScreen === 'play' || currentScreen === 'start' || currentScreen === 'end') {
    render();
  }
  window.requestAnimationFrame(frame);
}

function canvasPoint(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * PITCH_W,
    y: ((event.clientY - rect.top) / rect.height) * PITCH_H,
  };
}

function handleKey(event, down) {
  const key = event.key;
  if (key === 'ArrowUp' || key === 'w' || key === 'W') keys.up = down;
  else if (key === 'ArrowDown' || key === 's' || key === 'S') keys.down = down;
  else if (key === 'ArrowLeft' || key === 'a' || key === 'A') keys.left = down;
  else if (key === 'ArrowRight' || key === 'd' || key === 'D') keys.right = down;
  else if (key === ' ') keys.shoot = down;
  else return;
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(key)) {
    event.preventDefault();
  }
}

document.addEventListener('keydown', (event) => {
  if (event.repeat) {
    if (event.key === ' ') event.preventDefault();
    return;
  }
  if (event.key === 'Escape' || event.key === 'p' || event.key === 'P') {
    if (currentScreen === 'play' && state.status === 'playing') pauseMatch();
    else if (currentScreen === 'paused') resumeMatch();
    return;
  }
  if (event.key === ' ' && event.target?.tagName !== 'BUTTON') {
    if (currentScreen === 'start' || currentScreen === 'end') {
      event.preventDefault();
      startMatch();
      return;
    }
  }
  handleKey(event, true);
});
document.addEventListener('keyup', (event) => handleKey(event, false));

canvas.addEventListener('pointerdown', (event) => {
  pointerTarget = canvasPoint(event);
  canvas.setPointerCapture(event.pointerId);
});
canvas.addEventListener('pointermove', (event) => {
  if (pointerTarget) pointerTarget = canvasPoint(event);
});
canvas.addEventListener('pointerup', () => {
  pointerTarget = null;
});
canvas.addEventListener('pointercancel', () => {
  pointerTarget = null;
});

el.shootBtn.addEventListener('pointerdown', (event) => {
  event.preventDefault();
  keys.shoot = true;
});
el.shootBtn.addEventListener('pointerup', () => {
  keys.shoot = false;
});
el.shootBtn.addEventListener('pointerleave', () => {
  keys.shoot = false;
});

el.startBtn.addEventListener('click', startMatch);
el.restartBtn.addEventListener('click', startMatch);
el.pauseNewGameBtn.addEventListener('click', startMatch);
el.resumeBtn.addEventListener('click', resumeMatch);
el.pauseBtn.addEventListener('click', pauseMatch);

const gameApi = {
  setState(nextState) {
    state = nextState;
  },
  showScreen,
  render,
};

if (shotName === 'start' || shotName === 'play' || shotName === 'end') {
  stageShot(shotName, gameApi);
} else {
  showScreen('start');
  render();
}

window.requestAnimationFrame(frame);
