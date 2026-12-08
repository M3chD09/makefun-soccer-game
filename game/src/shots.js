// The screenshot scenes behind ?shot=start|play|end. Each one stages a real
// match state, so the frame is what a real game looks like — and the same
// scene always gives the same frame.
import { SHOT_PLAY_SECONDS } from './config.js';
import { createGame } from './logic.js';

export const SHOT_SEED = 7;

export function buildShotState(name) {
  if (name === 'start') {
    return createGame(SHOT_SEED);
  }
  if (name === 'play') {
    // Mid-match: you lead 3-2, 38 seconds left, blue No. 10 on the edge of
    // the CPU box, ball separated ahead of you, Power Shot at 92% aimed at
    // the far top corner — the twist, as the visual hero of the frame.
    const state = createGame(SHOT_SEED);
    state.status = 'playing';
    state.timeLeft = 38;
    state.goalsYou = 3;
    state.goalsCpu = 2;
    state.points = 600;
    state.streak = 3;
    state.bestStreak = 3;
    state.shots = 7;
    state.charging = true;
    state.charge = 0.92;
    state.you = { ...state.you, x: 800, y: 300, vx: 0, vy: 0 };
    state.cpu = { ...state.cpu, x: 600, y: 380, vx: 0, vy: 0 };
    state.cpuGk = { ...state.cpuGk, x: 924, y: 345, vx: 0, vy: 0 };
    state.ball = { x: 840, y: 282, vx: 0, vy: 0 };
    return state;
  }
  if (name === 'end') {
    // Full time: you win 3-2, streak x2, best streak 2.
    const state = createGame(SHOT_SEED);
    state.status = 'ended';
    state.timeLeft = 0;
    state.goalsYou = 3;
    state.goalsCpu = 2;
    state.points = 400;
    state.streak = 2;
    state.bestStreak = 2;
    state.shots = 8;
    state.endReason = 'win';
    state.you = { ...state.you, x: 480, y: 260, vx: 0, vy: 0 };
    state.cpu = { ...state.cpu, x: 560, y: 340, vx: 0, vy: 0 };
    state.ball = { x: 480, y: 300, vx: 0, vy: 0 };
    return state;
  }
  throw new Error(`Unknown shot: ${name}`);
}

// Stage a scene into the live game object, paint it, then flag it ready.
export function stageShot(name, game) {
  const state = buildShotState(name);
  game.setState(state);
  if (name === 'start') game.showScreen('start');
  else if (name === 'play') game.showScreen('play');
  else game.showScreen('end');
  game.render();
  if (typeof window !== 'undefined') {
    window.requestAnimationFrame(() => {
      window.__shotReady = true;
    });
  }
}
