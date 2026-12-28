import { ease, mix, ramp } from './stage.js';
import { exposures } from './buildup.js';
import { glow, hot, cold } from './light.js';
import { glint } from './effects.js';
const { sin, PI } = Math;
const origin = { x: 662, y: 484 };
const windowAt = (f, a, b, c, d) => ease(f, a, b) * (1 - ease(f, c, d));
function drawApproach(c, sky, f) {
  sky.cloud(c, f);
  if (f < 7) {
    const path = (t) => {
      const u = 1 - (1 - Math.max(0, t) / 7) ** 2.05;
      return { x: mix(1265, 667, u), y: mix(815, 461, u) - 43 * sin(PI * u) };
    };
    const tip = path(f),
      tail = path(f - 1.34);
    const q = (1 - f / 7) ** 1.3;
    c.save();
    c.translate(tip.x, tip.y);
    c.rotate(Math.atan2(tail.y - tip.y, tail.x - tip.x));
    const length = Math.hypot(tip.x - tail.x, tip.y - tail.y);
    if (length > 0) {
      for (const [i, colour] of ['#1736de', '#008dff', '#3de8ff', '#ffffff'].entries()) {
        const w = (14 - 3.45 * i) * q;
        c.fillStyle = colour;
        c.beginPath();
        c.moveTo(0, -w);
        c.quadraticCurveTo(0.28 * length, -w, length, 0);
        c.quadraticCurveTo(0.28 * length, w, 0, w);
        c.fill();
      }
      glow(c, { x: length * 0.39, y: 0 }, length, 58 * q, cold[0], 0.73);
    }
    c.restore();
    glint(c, tip, 26 * q, cold, f, -0.13);
  }
  const u = ramp(f, 28, exposures - 1);
  const depth = (0.21 * u) / (1 - 0.79 * u);
  const spread = 30 + 36 * depth;
  const emergence = ease(f, 28, 32);
  for (const [tone, sign, pulse] of [
    [hot, -1, windowAt(f, 10, 13, 14, 18)],
    [cold, 1, windowAt(f, 22, 24, 25, 28)],
  ]) {
    const offset = sign * (f < 28 ? 84 : spread);
    const p = { x: origin.x + offset, y: origin.y - offset * 0.54 + depth * 42 };
    const size = 3.3 * pulse + emergence * (3.4 + 12.4 * depth);
    glow(c, p, size * 14, size * 13, tone[0], 0.61);
    glint(c, p, size, tone, f, -0.1);
  }
}
export { drawApproach };
