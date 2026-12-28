import { project } from './flight.js';
import { gradient, ease } from './stage.js';
import { glow } from './light.js';
function latch(c, s) {
  const { f, socket: p } = s;
  if (f <= 133 || f >= 147) return;
  const q = project(s.arrow, -57, 150);
  const dx = q.x - p.x,
    dy = q.y - p.y,
    L = Math.hypot(dx, dy);
  const k = ease(f, 133, 138) * (1 - ease(f, 143, 147));
  const reach = ease(f, 133, 139);
  const w = k * Math.min(12, L * 0.054);
  const bend = (0.27 + 0.053 * Math.sin(f * 0.87)) * L;
  const hot = ['#ff5128', '#ffb729', '#fff4b9', '#fff'];
  const cold = ['#1e55ff', '#20b9ff', '#a0fcff', '#fff'];
  c.save();
  c.translate(p.x, p.y);
  c.rotate(Math.atan2(dy, dx));
  for (let l = 0; l < 4; l++) {
    c.fillStyle = gradient(c, 0, 0, L, 0, [
      [0, hot[l]],
      [0.31, hot[l]],
      [0.73, cold[l]],
      [1, cold[l]],
    ]);
    c.beginPath();
    for (const side of [1, -1]) {
      for (let i = 0; i <= 48; i++) {
        const u = (reach * (side === 1 ? i : 48 - i)) / 48;
        const curve = Math.sin(Math.PI * u);
        const width = (1 - l * 0.282) * w * (0.69 + 0.41 * Math.sin(19 * u - f * 0.79 + side * 2));
        const y = curve * (bend * (1.35 - 0.84 * u) + width * side);
        c.lineTo(L * u, y);
      }
    }
    c.fill();
  }
  const u = ease(f, 135, 144);
  glow(
    c,
    { x: u * L, y: Math.sin(Math.PI * u) * bend * (1.35 - 0.84 * u) },
    5 * w,
    5 * w,
    u < 0.52 ? '#ff842c' : '#4cdfff',
    0.93,
  );
  c.restore();
}
export { latch };
