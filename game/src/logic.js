// Striker Rush — the match rules, pure functions, no DOM.
// Pitch coordinates: x 0..960 (left goal is yours, right goal is the CPU's),
// y 0..600. You attack right, CPU attacks left. A goal is scored when the
// ball crosses a goal line inside the goal mouth.
import {
  AI_SHOOT_RANGE,
  AI_SHOOT_SPEED,
  AI_SPEED,
  BALL_FRICTION,
  BALL_RADIUS,
  CHARGE_SECONDS,
  GK_RADIUS,
  GK_SPEED,
  GOAL_DEPTH,
  GOAL_MOUTH,
  GOAL_POINTS,
  KICKOFF_PAUSE,
  KICK_SPEED,
  MATCH_SECONDS,
  PITCH_H,
  PITCH_W,
  PLAYER_RADIUS,
  PLAYER_SPEED,
  SHOOT_BASE_SPEED,
  SHOOT_CHARGE_SPEED,
} from './config.js';

export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

function makePlayer(x, y, radius) {
  return { x, y, vx: 0, vy: 0, radius };
}

export function createGame(seed = 1) {
  const rand = mulberry32(seed);
  void rand;
  const state = {
    status: 'ready',
    timeLeft: MATCH_SECONDS,
    goalsYou: 0,
    goalsCpu: 0,
    points: 0,
    streak: 0,
    bestStreak: 0,
    shots: 0,
    goalsThisMatch: 0,
    charge: 0,
    charging: false,
    goalPause: 0,
    goalFlash: '',
    goalFlashTime: 0,
    endReason: '',
    ball: { x: PITCH_W / 2, y: PITCH_H / 2, vx: 0, vy: 0 },
    you: makePlayer(PITCH_W / 2 - 140, PITCH_H / 2, PLAYER_RADIUS),
    cpu: makePlayer(PITCH_W / 2 + 140, PITCH_H / 2, PLAYER_RADIUS),
    youGk: makePlayer(36, PITCH_H / 2, GK_RADIUS),
    cpuGk: makePlayer(PITCH_W - 36, PITCH_H / 2, GK_RADIUS),
  };
  return state;
}

export function resetKickoff(state, concededBy) {
  const next = { ...state };
  next.ball = { x: PITCH_W / 2, y: PITCH_H / 2, vx: 0, vy: 0 };
  next.you = makePlayer(PITCH_W / 2 - 140, PITCH_H / 2, PLAYER_RADIUS);
  next.cpu = makePlayer(PITCH_W / 2 + 140, PITCH_H / 2, PLAYER_RADIUS);
  next.youGk = makePlayer(36, PITCH_H / 2, GK_RADIUS);
  next.cpuGk = makePlayer(PITCH_W - 36, PITCH_H / 2, GK_RADIUS);
  next.charge = 0;
  next.charging = false;
  next.goalPause = KICKOFF_PAUSE;
  // The team that conceded kicks off: nudge their striker toward the ball.
  if (concededBy === 'you') next.cpu.x = PITCH_W / 2 + 90;
  else next.you.x = PITCH_W / 2 - 90;
  return next;
}

function moveToward(p, tx, ty, speed, dt) {
  const d = dist(p.x, p.y, tx, ty);
  if (d < 1) return;
  const step = Math.min(d, speed * dt);
  p.x += ((tx - p.x) / d) * step;
  p.y += ((ty - p.y) / d) * step;
}

function keepInPitch(p, margin) {
  p.x = clamp(p.x, margin, PITCH_W - margin);
  p.y = clamp(p.y, margin, PITCH_H - margin);
}

function kickBall(ball, from, power, dirX, dirY) {
  const d = Math.hypot(dirX, dirY) || 1;
  ball.vx = (dirX / d) * power;
  ball.vy = (dirY / d) * power;
  void from;
}

// A goalkeeper clears a slow ball upfield instead of nudging it: without
// this, a ball pinned between the keeper and a striker can sit still
// forever. A fast ball is still a save (see collideBallWithPlayer).
function clearByGk(ball, gk, dirX) {
  const d = dist(ball.x, ball.y, gk.x, gk.y);
  const min = BALL_RADIUS + gk.radius;
  if (d >= min || d === 0) return false;
  const nx = (ball.x - gk.x) / d;
  const ny = (ball.y - gk.y) / d;
  ball.x = gk.x + nx * min;
  ball.y = gk.y + ny * min;
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > 500) {
    // A Power Shot: the keeper saves it, deflecting it away from goal.
    ball.vx = -ball.vx * 0.25;
    ball.vy = (ball.y >= gk.y ? 1 : -1) * 500;
    return true;
  }
  ball.vx = dirX * 520;
  ball.vy = Math.max(-250, Math.min(250, (ball.y - PITCH_H / 2) * 1.5));
  return true;
}

function collideBallWithPlayer(ball, p, power, towardGoalX, blockFast = false) {
  const d = dist(ball.x, ball.y, p.x, p.y);
  const min = BALL_RADIUS + p.radius;
  if (d >= min || d === 0) return false;
  // Push the ball out of the player so it never sticks inside them.
  const nx = (ball.x - p.x) / d;
  const ny = (ball.y - p.y) / d;
  ball.x = p.x + nx * min;
  ball.y = p.y + ny * min;
  const speed = Math.hypot(ball.vx, ball.vy);
  // A fast ball flies past an outfield player: a Power Shot cannot be
  // drained by bumping into a defender frame after frame. Only a
  // goalkeeper can save one, deflecting it away from the goal.
  if (speed > power * 1.5) {
    if (!blockFast) return true;
    ball.vx = -ball.vx * 0.25;
    ball.vy = (ball.y >= p.y ? 1 : -1) * 500;
    return true;
  }
  const push = Math.max(power, speed * 0.6);
  ball.vx = nx * push + (towardGoalX ? 60 : 0);
  ball.vy = ny * push;
  return true;
}

function aiThink(state, dt) {
  const { ball, cpu, cpuGk, you } = state;
  // CPU striker: chase the ball, and shoot at your goal when in range.
  const goalX = 0;
  const goalY = PITCH_H / 2;
  const dGoal = dist(ball.x, ball.y, goalX, goalY);
  const nearBall = dist(cpu.x, cpu.y, ball.x, ball.y) < BALL_RADIUS + cpu.radius + 6;
  if (nearBall && dGoal < AI_SHOOT_RANGE && ball.x < PITCH_W / 2) {
    // Place the shot in the far corner from your keeper, like a player would.
    const aimY = state.youGk.y < PITCH_H / 2 ? PITCH_H / 2 + GOAL_MOUTH / 2 - 15 : PITCH_H / 2 - GOAL_MOUTH / 2 + 15;
    kickBall(ball, cpu, AI_SHOOT_SPEED, goalX - ball.x, aimY - ball.y);
    state.shots += 0; // CPU shots do not count as yours.
  } else {
    // Chase a point slightly ahead of the ball, so the CPU dribbles forward.
    const targetX = ball.x - 30;
    moveToward(cpu, targetX, ball.y, AI_SPEED, dt);
  }
  keepInPitch(cpu, PLAYER_RADIUS);
  // CPU goalkeeper: shuffle along the goal line, tracking the ball — but a
  // fast shot beats reaction time, so the keeper freezes on a Power Shot.
  const ballSpeed = Math.hypot(ball.vx, ball.vy);
  if (ballSpeed <= 600) {
    const gkTargetY = clamp(ball.y, PITCH_H / 2 - GOAL_MOUTH / 2, PITCH_H / 2 + GOAL_MOUTH / 2);
    moveToward(cpuGk, PITCH_W - 36, gkTargetY, GK_SPEED, dt);
  }
  keepInPitch(cpuGk, GK_RADIUS);
}

function yourGkThink(state, dt) {
  const { ball, youGk } = state;
  if (Math.hypot(ball.vx, ball.vy) > 600) {
    keepInPitch(youGk, GK_RADIUS);
    return;
  }
  const gkTargetY = clamp(ball.y, PITCH_H / 2 - GOAL_MOUTH / 2, PITCH_H / 2 + GOAL_MOUTH / 2);
  moveToward(youGk, 36, gkTargetY, GK_SPEED, dt);
  keepInPitch(youGk, GK_RADIUS);
}

export function stepGame(state, input, dt) {
  if (state.status !== 'playing') return state;
  // Sub-step long frames so a fast player can never run straight through
  // the ball (or a goal) in a single step.
  if (dt > 0.02) {
    const half = stepGame(state, input, dt / 2);
    return stepGame(half, input, dt / 2);
  }
  const next = { ...state };
  next.ball = { ...state.ball };
  next.you = { ...state.you };
  next.cpu = { ...state.cpu };
  next.youGk = { ...state.youGk };
  next.cpuGk = { ...state.cpuGk };

  // Clock runs only while play is live, not during the goal pause.
  if (next.goalPause > 0) {
    next.goalPause = Math.max(0, next.goalPause - dt);
    if (next.goalFlashTime > 0) next.goalFlashTime = Math.max(0, next.goalFlashTime - dt);
    return next;
  }
  next.timeLeft = Math.max(0, next.timeLeft - dt);
  if (next.goalFlashTime > 0) next.goalFlashTime = Math.max(0, next.goalFlashTime - dt);

  // Your movement: keyboard vector, or a pointer target if one is set.
  let mx = 0;
  let my = 0;
  if (input.pointer) {
    const d = dist(next.you.x, next.you.y, input.pointer.x, input.pointer.y);
    if (d > 8) {
      mx = (input.pointer.x - next.you.x) / d;
      my = (input.pointer.y - next.you.y) / d;
    }
  } else {
    mx = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    my = (input.down ? 1 : 0) - (input.up ? 1 : 0);
  }
  const mag = Math.hypot(mx, my) || 1;
  next.you.x += (mx / mag) * PLAYER_SPEED * dt * (mx || my ? 1 : 0);
  next.you.y += (my / mag) * PLAYER_SPEED * dt * (mx || my ? 1 : 0);
  keepInPitch(next.you, PLAYER_RADIUS);

  // Power Shot: holding shoot charges, releasing fires toward the CPU goal.
  // While charging you trap the ball at your feet, so dribbling cannot push
  // it away before you release.
  if (input.shoot) {
    next.charging = true;
    next.charge = Math.min(1, next.charge + dt / CHARGE_SECONDS);
    if (dist(next.ball.x, next.ball.y, next.you.x, next.you.y) < 60) {
      next.ball.x = next.you.x + 26;
      next.ball.y = next.you.y;
      next.ball.vx = 0;
      next.ball.vy = 0;
    }
  } else if (next.charging) {
    next.charging = false;
    const near = dist(next.ball.x, next.ball.y, next.you.x, next.you.y) < BALL_RADIUS + next.you.radius + 26;
    if (near) {
      const power = SHOOT_BASE_SPEED + SHOOT_CHARGE_SPEED * next.charge;
      // Place the shot in the far corner: away from where the keeper is
      // standing. A shot straight at the keeper is the easiest save.
      const aimY =
        next.cpuGk.y < PITCH_H / 2
          ? PITCH_H / 2 + GOAL_MOUTH / 2 - 15
          : PITCH_H / 2 - GOAL_MOUTH / 2 + 15;
      kickBall(next.ball, next.you, power, PITCH_W - next.ball.x, aimY - next.ball.y);
      next.shots += 1;
    }
    next.charge = 0;
  }

  // Dribbling: touching the ball nudges it along with you. While you charge
  // a Power Shot the ball is trapped at your feet, so the CPU cannot tackle
  // it away mid-charge.
  collideBallWithPlayer(next.ball, next.you, KICK_SPEED, true);
  if (!next.charging) collideBallWithPlayer(next.ball, next.cpu, KICK_SPEED, false);
  clearByGk(next.ball, next.youGk, 1);
  clearByGk(next.ball, next.cpuGk, -1);

  aiThink(next, dt);
  yourGkThink(next, dt);
  // The CPU striker can also dribble the ball after its AI move.
  if (!next.charging) collideBallWithPlayer(next.ball, next.cpu, KICK_SPEED, false);
  clearByGk(next.ball, next.cpuGk, -1);

  // Ball physics: friction, then walls. Goals are open inside the mouth.
  const friction = Math.max(0, 1 - BALL_FRICTION * dt);
  next.ball.vx *= friction;
  next.ball.vy *= friction;
  next.ball.x += next.ball.vx * dt;
  next.ball.y += next.ball.vy * dt;
  const inMouth = Math.abs(next.ball.y - PITCH_H / 2) < GOAL_MOUTH / 2;
  if (next.ball.y < BALL_RADIUS) {
    next.ball.y = BALL_RADIUS;
    next.ball.vy = Math.abs(next.ball.vy) * 0.7;
  }
  if (next.ball.y > PITCH_H - BALL_RADIUS) {
    next.ball.y = PITCH_H - BALL_RADIUS;
    next.ball.vy = -Math.abs(next.ball.vy) * 0.7;
  }
  if (next.ball.x < BALL_RADIUS && !inMouth) {
    next.ball.x = BALL_RADIUS;
    next.ball.vx = Math.abs(next.ball.vx) * 0.7;
  }
  if (next.ball.x > PITCH_W - BALL_RADIUS && !inMouth) {
    next.ball.x = PITCH_W - BALL_RADIUS;
    next.ball.vx = -Math.abs(next.ball.vx) * 0.7;
  }

  // Goals: the ball crossing the goal line inside the mouth counts at the
  // line itself — a fast shot's downward drift must not carry it out of the
  // mouth before it counts.
  if (next.ball.x < 0 && inMouth) {
    return scoreGoal(next, 'cpu');
  }
  if (next.ball.x > PITCH_W && inMouth) {
    return scoreGoal(next, 'you');
  }

  if (next.timeLeft <= 0) {
    next.status = 'ended';
    next.endReason = next.goalsYou > next.goalsCpu ? 'win' : next.goalsYou < next.goalsCpu ? 'lose' : 'draw';
    next.goalFlash = '';
  }
  return next;
}

function scoreGoal(state, scorer) {
  const next = { ...state };
  if (scorer === 'you') {
    next.goalsYou += 1;
    next.streak += 1;
    next.bestStreak = Math.max(next.bestStreak, next.streak);
    next.points += GOAL_POINTS * next.streak;
    next.goalsThisMatch += 1;
    next.goalFlash = `GOAL! You score — streak x${next.streak}`;
  } else {
    next.goalsCpu += 1;
    next.streak = 0;
    next.goalFlash = 'CPU scores… streak lost';
  }
  next.goalFlashTime = 1.4;
  const kicked = resetKickoff(next, scorer === 'you' ? 'cpu' : 'you');
  kicked.goalFlash = next.goalFlash;
  kicked.goalFlashTime = next.goalFlashTime;
  kicked.goalsYou = next.goalsYou;
  kicked.goalsCpu = next.goalsCpu;
  kicked.points = next.points;
  kicked.streak = next.streak;
  kicked.bestStreak = next.bestStreak;
  kicked.shots = next.shots;
  kicked.goalsThisMatch = next.goalsThisMatch;
  return kicked;
}

export function resultText(state) {
  if (state.goalsYou > state.goalsCpu) return 'You win!';
  if (state.goalsYou < state.goalsCpu) return 'CPU wins';
  return 'Draw';
}

export function formatTime(seconds) {
  const whole = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
}
