import { ease, random, tau } from './stage.js';
import { glow } from './light.js';
const rand = random(488103);
const drops = Array.from({ length: 236 }, () => [rand(), rand(), rand(), rand(), rand()]);
function streaks(c, s, front) {
  const { f, shot, surge } = s;
  const energy =
    shot === 1
      ? 0.21 + 0.51 * ease(f, 43, 52)
      : shot === 2
        ? 0.38 + 0.6 * (1 - ease(f, 52, 59)) + 0.44 * ease(f, 99, 111)
        : 0.74 * (1 - ease(f, 112, 124));
  if (!energy) return;
  const motion = shot < 3 ? surge.distance + Math.max(0, f - 102) ** 2 * 0.017 : (f - 112) * 0.092;
  c.save();
  c.globalCompositeOperation = 'lighter';
  for (let i = front ? 0 : 49; i < (front ? 49 : drops.length); i++) {
    const [u, v, r, t, k] = drops[i];
    const age = (t + motion * (0.33 + 0.37 * r)) % 1;
    const w = (front ? 1.12 : 0.63) * (0.29 + v ** 3 * 2.5);
    let x, y, dx, dy;
    if (shot === 1) {
      x = 2040 * u - 90 - 810 * age;
      y = 1430 * (1 - age) - 80 + 150 * u;
      dx = -(58 + 230 * v) * energy;
      dy = dx * (0.97 + 0.13 * r);
    } else {
      const a = tau * u,
        dist = 107 + age * 1100;
      x = 650 + Math.cos(a) * dist * 1.18;
      y = 391 + Math.sin(a) * dist;
      const length = (0.036 + v ** 3 * 0.47) * energy;
      dx = (x - 650) * length;
      dy = (y - 391) * length;
    }
    const amount = energy * (front ? 0.75 : 0.46) * Math.sin(age * Math.PI) * (0.14 + 0.91 * r);
    if (amount < 0.032 || x < -200 || x > 1630 || y < -160 || y > 1210) continue;
    c.globalAlpha = amount;
    c.fillStyle = k > 0.69 ? (x < 640 ? '#ff8050' : '#6edcff') : '#c0d5f5';
    const l = Math.hypot(dx, dy),
      nx = (-dy * w) / l,
      ny = (dx * w) / l;
    c.beginPath();
    c.moveTo(x + dx, y + dy);
    c.lineTo(x + nx, y + ny);
    c.lineTo(x - nx, y - ny);
    c.fill();
    if (front && r > 0.78)
      glow(
        c,
        { x: x + dx * 0.35, y: y + dy * 0.35 },
        l * 0.85,
        w * 5,
        c.fillStyle,
        0.47,
        Math.atan2(dy, dx),
      );
  }
  c.restore();
}
export { streaks };
