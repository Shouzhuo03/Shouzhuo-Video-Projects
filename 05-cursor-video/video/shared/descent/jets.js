import { ease, gradient, random } from './stage.js';
import { project, frameAt, reverse } from './flight.js';
import { fire, streak, jetRipple } from '../desk/charge-arcs.js';
import { hot, cold, glow } from './light.js';
const { sin, PI } = Math;
const frac = (x) => x - Math.floor(x);
const ember = fire.map(([width], i) => [
  width,
  ...[
    ['#de2344c4', '#c406458f'],
    ['#ff4728', '#f02232'],
    ['#ff7a29', '#ff4b28'],
    ['#ffb238', '#ff8522'],
    ['#ffdd58', '#ffbf34'],
    ['#fff7ab', '#ffec7f'],
    ['#ffffff', '#fffbeb'],
  ][i],
]);
function ribbon(c, line, t, warm, detail = 1) {
  const layers = warm ? ember : fire;
  const count = line.length;
  for (let k = 0; k < layers.length; k++) {
    const [scale, base, tip] = layers[k];
    const a = line[0],
      b = line[count - 1];
    c.fillStyle = gradient(c, a.x, a.y, b.x, b.y, [base, base, tip]);
    c.beginPath();
    for (const sign of [1, -1]) {
      for (let i = 0; i < count; i++) {
        const q = line[sign > 0 ? i : count - 1 - i];
        const phase = q.phase + sign * 2.16 - 0.23 * k;
        const swash = 1 + q.heat * detail * jetRipple(phase, t);
        const w = sign * q.w * scale * swash;
        c.lineTo(q.x + w * q.nx, q.y + w * q.ny);
      }
    }
    c.closePath();
    c.fill();
  }
}
function plume(c, { p, angle, width, length, t, warm, close = false, taper = false }) {
  if (width < 0.2 || length < 1) return;
  const tones = warm ? ember : fire;
  const [outer, hue] = warm ? hot : cold;
  const gust = 1 + 0.051 * sin(t * 1.13) + 0.041 * sin(t * 0.63);
  const rand = random(warm ? 7381 : 921);
  const span = close ? 1.6 : 3.38;
  function section(u) {
    const x = u * length,
      phase = 2 * PI * (span * u - t * 0.128);
    const heat = ease(u, 0, 0.34);
    const envelope = close
      ? (0.68 + u * 0.63) * (taper ? 1 - ease(u, 0.13, 1) : 1)
      : (0.51 + 0.52 * ease(u, 0, 0.11)) * (1 - ease(u, 0.096, 1)) ** 1.1;
    const w = width * envelope * gust * (1 + 0.064 * sin(phase * 0.63 + 0.19 * t));
    const y = width * heat * (0.069 * sin(phase * 0.74) + 0.049 * sin(phase * 1.47 + 0.11 * t));
    return { x, y, w, heat, phase, nx: 0, ny: 1 };
  }
  c.save();
  c.translate(p.x, p.y);
  c.rotate(angle);
  glow(c, { x: length * 0.33, y: 0 }, length * 0.89, width * 3.35 + 26, outer, 0.86);
  glow(c, { x: length * 0.24, y: 0 }, length * 0.6, width * 1.85 + 11, hue, 0.38);
  const n = close ? 19 : 14;
  for (let j = 0; j < n; j++) {
    const sign = j % 2 ? 1 : -1,
      u = frac(t * (0.063 + rand() * 0.063) + rand());
    const l = 0.14 + rand() * 0.27;
    const a = section(u * 0.92),
      b = section(u + l),
      m = section(u + l * 0.49);
    const reach = b.x - a.x;
    const w = a.w * (0.54 + rand() * 0.62) * sin(PI * u) ** 0.49;
    const base = a.y + sign * a.w * 0.8,
      tip = b.y + sign * (b.w + 1.16 * w);
    c.beginPath();
    c.moveTo(a.x, base);
    c.bezierCurveTo(a.x + 0.29 * reach, base + sign * w * 1.39, m.x, m.y + sign * m.w, b.x, tip);
    c.quadraticCurveTo(m.x + 0.22 * reach, m.y + sign * (m.w + w * 0.21), m.x, m.y + sign * m.w * 0.89);
    c.lineTo(m.x + 0.18 * reach, m.y + sign * m.w * 0.97);
    c.lineTo(a.x + 0.14 * reach, a.y + sign * a.w * 0.53);
    c.fillStyle = tones[j % 3][1];
    c.fill();
  }
  const steps = 104;
  const line = Array.from({ length: steps + 1 }, (_, i) => section(i / steps));
  ribbon(c, line, t, warm, close ? 0.87 : 0.84);
  for (let i = 0; i < (close ? 65 : 39); i++) {
    const u = frac(t * (0.049 + 0.058 * rand()) + rand()),
      sign = i % 2 ? 1 : -1;
    const h = section(u),
      detached = i % 3 !== 0;
    const d = detached ? 1.13 + 0.95 * rand() : 0.15 + 0.74 * rand();
    const y = h.y + sign * d * (detached ? Math.max(h.w, width * 0.62) : h.w);
    const len = Math.min(h.x, (0.02 + 0.28 * rand() ** 1.5) * length);
    const back = section(u - len / length);
    const dy = y - back.y - sign * d * back.w * 0.79;
    const weight = (0.41 + rand() ** 3 * (close ? 4.1 : 2.4)) * sin(u * PI) ** 0.57;
    streak(c, h.x, y, len, dy, weight, tones[(detached ? 1 : 3) + (i % 4)][1]);
  }
  glow(c, { x: width * 0.35, y: 0 }, width * 1.66, width * 1.3, hue, 0.55);
  c.restore();
}
function falling(c, s) {
  const { f, shot, arrow, card, light } = s;
  const rush = 1 + 0.12 * light + 0.11 * ease(f, 99, 109);
  if (shot === 1) {
    for (const warm of [true, false]) {
      const p = warm ? card : arrow,
        t = f + (warm ? 11 : 0);
      const a = 0.712 + (warm ? 0.061 : 0) + 0.013 * sin(f * 0.15);
      const k = 1 + 0.12 * ease(f, 20, 44) + 1.04 * ease(f, 44, 52);
      plume(c, {
        p,
        angle: PI + a,
        width: (warm ? 21 : 24) * k * rush,
        length: (warm ? 572 : 669) * k,
        t,
        warm,
      });
    }
    return;
  }
  if (shot === 2 || f < 125) {
    const power = shot === 2 ? rush : 1 - ease(f, 114, 125);
    for (const warm of [true, false]) {
      if (!warm && shot === 3) continue;
      const p = warm ? project(card, -37, -167) : project(arrow, 29, 43);
      const slant = shot === 2 ? (warm ? 0.078 : -0.13) : -0.32 + 0.37 * ease(f, 112, 125);
      const angle = -PI * 0.5 + slant + 0.03 * sin(f * 0.19 + Number(warm));
      const width = (warm ? 146 * card.s : 62 * arrow.s) * power;
      const len = Math.max(500, p.y + 241);
      plume(c, {
        p,
        angle,
        width,
        length: len * power,
        t: f + (warm ? 0 : 21),
        warm,
        close: true,
        taper: shot === 3,
      });
    }
  }
  if (shot === 3) orbitTrail(c, s);
}
function orbitTrail(c, { f }) {
  if (f >= 148) return;
  const duration = Math.min(f - reverse, 12.3);
  if (duration < 0.05) return;
  const strength = 1 - ease(f, 136, 147);
  if (!strength) return;
  const n = 64;
  const line = Array.from({ length: n + 1 }, (_, i) => {
    const u = i / n;
    const a = frameAt(f - u * duration).arrow;
    const p = project(a, 18, 50);
    const w = (1 - ease(u, 0, 1)) * a.s * 66 * strength;
    return { ...p, w, heat: ease(u, 0, 0.2), phase: u * 11 - 0.74 * f };
  });
  for (let i = 0; i <= n; i++) {
    const a = line[Math.max(0, i - 1)],
      b = line[Math.min(n, i + 1)];
    const dx = b.x - a.x,
      dy = b.y - a.y,
      len = Math.hypot(dx, dy) || 1;
    line[i].nx = -dy / len;
    line[i].ny = dx / len;
    if (i % 5 === 0) glow(c, line[i], a.w * 3.5, a.w * 3.5, cold[0], 0.46);
  }
  ribbon(c, line, f, false, 0.77);
}
export { ember, falling, plume };
