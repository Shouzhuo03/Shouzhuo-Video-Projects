import { project, pivot } from './flight.js';
import { ease, gradient, random } from './stage.js';
import { glow, cold, hot } from './light.js';
import { fire, streak } from '../desk/charge-arcs.js';
import { ember } from './jets.js';
const { sin, PI } = Math;
const frac = (t) => t - Math.floor(t);
function peel(c, a, b, sign, thick, t, warm, energy) {
  const dx = b.x - a.x,
    dy = b.y - a.y,
    L = Math.hypot(dx, dy);
  const seed = random(873 + (warm ? 19 : 0) + sign);
  const paint = warm ? ember : fire;
  c.save();
  c.translate(a.x, a.y);
  c.rotate(Math.atan2(dy, dx));
  c.scale(L, thick * sign);
  const axis = (u) => 1.2 + u * (1.7 + 0.65 * sin(13 * u - t * 0.64)) + 0.3 * sin(24 * u - 1.1 * t);
  const k = 0.67 + 0.17 * sin(0.72 * t) + 0.27 * energy;
  for (let j = 0; j < 3; j++) {
    const col = paint[1 + 2 * j][1];
    c.fillStyle = gradient(c, 0, 0, 1.11, 0, [col, col, col + '00']);
    c.beginPath();
    c.moveTo(0, 0);
    for (let i = 0; i <= 50; i++) {
      const u = i / 45;
      const ripple = 0.57 * sin(14 * u - t * 0.73) + 0.41 * sin(38 * u - 1.37 * t);
      const y = k * (axis(u) + ripple * ease(u, 0, 0.28)) * sin(PI * u * 0.9) ** 0.44;
      c.lineTo(u, y * (1 - 0.29 * j));
    }
    c.lineTo(0.91, -1);
    c.lineTo(0.02, -1);
    c.fill();
  }
  for (let i = 0; i < 13; i++) {
    const age = frac(t * (0.047 + 0.043 * seed()) + seed());
    const u = 0.065 + 1.12 * age;
    const w = sin(age * PI) * (0.09 + 0.42 * seed() ** 2);
    const y = k * axis(u) * (0.67 + 0.56 * seed()) + age * (1.4 + seed() ** 2 * 6.7);
    const len = Math.min(0.09 + 0.26 * seed(), u);
    const col = paint[1 + (i % 6)][1];
    streak(c, u, y, len, (y - 1) * (0.2 + 0.51 * seed()), w, col);
  }
  c.restore();
}
function slipstream(c, s) {
  const { f, light, card, arrow } = s;
  if (f < 52 || f >= 122) return;
  const gain = 1 - ease(f, 111, 122);
  const t = f - 52,
    q = 0.77 + 0.32 * light;
  const span = arrow.s * gain;
  const warm = card.s * gain;
  if (f < 112) {
    const A = (x, y) => project(arrow, x - pivot[0], y - pivot[1]);
    peel(c, A(122, 76), A(131, 435), 1, 6.2 * span, t, false, light);
    peel(c, A(168, 36), A(443, 261), -1, 5.9 * span, t + 1, false, light);
    glow(c, A(123, 174), 68 * span, 188 * span, cold[0], 0.62 * q, (arrow.rz * PI) / 180);
    glow(c, A(294, 146), 184 * span, 72 * span, cold[0], 0.54 * q, ((arrow.rz + 40) * PI) / 180);
  }
  const C = (x, y) => project(card, x, y);
  peel(c, C(-507, 253), C(480, 249), 1, 18 * warm, t + 3, true, light);
  peel(c, C(-517, 229), C(-515, -241), -1, 21 * warm, t + 6, true, light);
  glow(c, C(-247, 245), 477 * warm, 130 * warm, hot[0], 0.6 * q, (card.rz * PI) / 180);
  glow(c, C(-518, 68), 144 * warm, 434 * warm, hot[0], 0.6 * q, (card.rz * PI) / 180);
}
export { slipstream };
