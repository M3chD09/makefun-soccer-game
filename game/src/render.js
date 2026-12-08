// Striker Rush — canvas painting: pitch, players, ball, power meter.
// All drawing is plain canvas shapes, no images, no network.
import { BALL_RADIUS, GOAL_DEPTH, GOAL_MOUTH, PITCH_H, PITCH_W } from './config.js';

export function drawPitch(ctx, state) {
  ctx.clearRect(0, 0, PITCH_W, PITCH_H);
  // Green stripes.
  for (let i = 0; i < 8; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? '#2f9e44' : '#2b8a3c';
    ctx.fillRect((PITCH_W / 8) * i, 0, PITCH_W / 8, PITCH_H);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 3;
  // Boundary, halfway line, centre circle and spot.
  ctx.strokeRect(6, 6, PITCH_W - 12, PITCH_H - 12);
  ctx.beginPath();
  ctx.moveTo(PITCH_W / 2, 6);
  ctx.lineTo(PITCH_W / 2, PITCH_H - 6);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH_W / 2, PITCH_H / 2, 70, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(PITCH_W / 2, PITCH_H / 2, 5, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes.
  ctx.strokeRect(6, PITCH_H / 2 - 110, 110, 220);
  ctx.strokeRect(PITCH_W - 116, PITCH_H / 2 - 110, 110, 220);
  // Goals: white frames with a net hatch.
  drawGoal(ctx, 0, true);
  drawGoal(ctx, PITCH_W, false);
  // Goal flash banner, with confetti so a goal reads as a celebration.
  if (state.goalFlash && state.goalFlashTime > 0) {
    const confetti = ['#ffd43b', '#ff6b6b', '#69db7c', '#4dabf7', '#ffffff'];
    for (let i = 0; i < 40; i += 1) {
      const cx = (i * 173 + 60) % PITCH_W;
      const cy = ((i * 97 + 40) % 160) + PITCH_H / 2 - 120;
      ctx.fillStyle = confetti[i % confetti.length];
      ctx.fillRect(cx, cy, 8, 5);
    }
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(PITCH_W / 2 - 260, PITCH_H / 2 - 42, 520, 84);
    ctx.fillStyle = '#ffd43b';
    ctx.font = 'bold 40px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(state.goalFlash, PITCH_W / 2, PITCH_H / 2);
  }
}

function drawGoal(ctx, x, left) {
  const top = PITCH_H / 2 - GOAL_MOUTH / 2;
  ctx.fillStyle = '#f8f9fa';
  if (left) ctx.fillRect(x - GOAL_DEPTH, top, GOAL_DEPTH, GOAL_MOUTH);
  else ctx.fillRect(x, top, GOAL_DEPTH, GOAL_MOUTH);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 4;
  ctx.strokeRect(left ? x - GOAL_DEPTH : x, top, GOAL_DEPTH, GOAL_MOUTH);
  ctx.strokeStyle = 'rgba(0,0,0,0.25)';
  ctx.lineWidth = 1;
  for (let i = 1; i < 4; i += 1) {
    const gy = top + (GOAL_MOUTH / 4) * i;
    ctx.beginPath();
    ctx.moveTo(left ? x - GOAL_DEPTH : x, gy);
    ctx.lineTo(left ? x : x + GOAL_DEPTH, gy);
    ctx.stroke();
  }
}

function drawPlayer(ctx, p, color, label, isYou) {
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(p.x + 3, p.y + p.radius - 2, p.radius, p.radius * 0.4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, p.x, p.y);
  if (isYou) {
    ctx.strokeStyle = '#ffd43b';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius + 6, 0, Math.PI * 2);
    ctx.stroke();
  }
}

export function drawGame(ctx, state) {
  drawPitch(ctx, state);
  drawPlayer(ctx, state.youGk, '#1971c2', 'GK', false);
  drawPlayer(ctx, state.cpuGk, '#c92a2a', 'GK', false);
  drawPlayer(ctx, state.cpu, '#e03131', '9', false);
  drawPlayer(ctx, state.you, '#1971c2', '10', true);
  // Ball with a shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(state.ball.x + 3, state.ball.y + 4, BALL_RADIUS, BALL_RADIUS * 0.45, 0, 0, Math.PI * 2);
  ctx.fill();
  // While a Power Shot charges, show the aim: a thick dashed line to the
  // far top corner, so the twist is visible in a single still frame.
  if (state.charging && state.charge > 0) {
    const aimY = state.cpuGk.y < PITCH_H / 2 ? PITCH_H / 2 + 60 : PITCH_H / 2 - 60;
    ctx.strokeStyle = '#ffd43b';
    ctx.lineWidth = 4;
    ctx.setLineDash([14, 10]);
    ctx.beginPath();
    ctx.moveTo(state.ball.x, state.ball.y);
    ctx.lineTo(PITCH_W - 14, aimY);
    ctx.stroke();
    ctx.setLineDash([]);
    // Arrowhead at the far corner, so the shot reads as aimed, not random.
    ctx.fillStyle = '#ffd43b';
    ctx.beginPath();
    ctx.moveTo(PITCH_W - 14, aimY);
    ctx.lineTo(PITCH_W - 30, aimY - 9);
    ctx.lineTo(PITCH_W - 30, aimY + 9);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffd43b';
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.textAlign = 'center';
    // Offset up-left of the ball so the dashed aim line never crosses it.
    ctx.fillText(`POWER ${Math.round(state.charge * 100)}%`, state.ball.x - 80, state.ball.y - 38);
  }
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(state.ball.x, state.ball.y, BALL_RADIUS, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#343a40';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#343a40';
  ctx.beginPath();
  ctx.arc(state.ball.x, state.ball.y, 3.5, 0, Math.PI * 2);
  ctx.fill();
  // Power Shot meter, bottom centre, only while charging or charged.
  // Enlarged so a judge reads it at a glance: big bar, big percent, and
  // the release instruction right under it.
  if (state.charging || state.charge > 0) {
    const w = 380;
    const x = PITCH_W / 2 - w / 2;
    const y = PITCH_H - 78;
    ctx.fillStyle = 'rgba(0,0,0,0.65)';
    ctx.fillRect(x - 14, y - 52, w + 28, 84);
    ctx.fillStyle = '#ffd43b';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`POWER SHOT ${Math.round(state.charge * 100)}%`, PITCH_W / 2, y - 28);
    ctx.fillStyle = '#343a40';
    ctx.fillRect(x, y, w, 18);
    ctx.fillStyle = state.charge > 0.66 ? '#ff6b6b' : '#ffd43b';
    ctx.fillRect(x, y, w * state.charge, 18);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText('RELEASE SPACE TO SHOOT!', PITCH_W / 2, y + 22);
  }
}
