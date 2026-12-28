import { gradient, glow, minmax, ramp } from './core.js';
import { seed } from './charge-fire.js';
const tau = Math.PI * 2;
function blade(c, angle, length, w, colour) {
  c.save();
  c.rotate(angle);
  const g = gradient(c, 0, 0, length, 0, colour, '#8abbff38', '#67a3ff00');
  c.beginPath();
  c.moveTo(0, -w);
  c.bezierCurveTo(length * 0.055, -w * 0.05, length * 0.4, -w * 0.029, length, 0);
  c.bezierCurveTo(length * 0.4, w * 0.029, length * 0.055, w * 0.05, 0, w);
  c.fillStyle = g;
  c.fill();
  c.restore();
}
function refraction(c, u, r, j) {
  c.save();
  c.rotate(-0.32 + 0.33 * u);
  c.scale(1.043, 0.958);
  const widthScale = 1 - u * u;
  const crown = c.createConicGradient(-0.7 + u * 0.78, 0, 0);
  const hues = [
    '#9fbcff53',
    '#ffdd9b83',
    '#fffce6de',
    '#629cfd5b',
    '#1a3a741d',
    '#79d9ffac',
    '#fffcedf5',
    '#3271fd83',
    '#ffa35d6b',
    '#618bfb49',
    '#a0eaffb8',
    '#9fbcff53',
  ];
  hues.forEach((color, i) => crown.addColorStop(i / (hues.length - 1), color));
  const cut = (size, a, b, lineWidth, g) => {
    if (lineWidth < 0.025) return;
    c.lineWidth = lineWidth;
    c.strokeStyle = g;
    c.beginPath();
    c.arc(0, 0, size, a, b);
    c.stroke();
  };
  const main = -0.84 + 0.67 * u,
    ext = tau * (0.91 - 0.54 * u ** 1.8);
  cut(r - 0.34, main, main + ext, 2.94 * widthScale, '#6cb6ff32');
  cut(r - 1.1, main, main + ext, 0.39 * widthScale, '#ff885c92');
  cut(r, main + 0.02, main + ext, 0.77 * widthScale, crown);
  cut(r + 0.85, main + 0.06, main + ext, 0.46 * widthScale, '#78c5ffaf');
  for (let k = 0; k < 8 + j * 2; k++) {
    const a = seed(k + 132) * tau + u * 0.44;
    const span = (0.06 + 0.42 * seed(k + 73)) * (1 - u ** 1.2);
    const size = r * (0.974 + 0.018 * (k % 4));
    const width = (0.49 + seed(k) * 0.86) * widthScale;
    cut(size - 0.74, a, a + span, width * 0.5, '#ffac6fba');
    cut(size + 0.65, a + 0.02, a + span + 0.023, width * 0.48, '#1687ffcf');
    cut(size, a, a + span, width * 0.69, crown);
    const x = size * Math.cos(a),
      y = size * Math.sin(a);
    glow(c, x, y, (3.3 + seed(k + 78) * 6) * (1 - u), k % 2 ? '#ffb45d99' : '#68caffbb');
    if (k % 2 === 0) {
      c.save();
      c.translate(x, y);
      c.rotate(a);
      blade(c, 0, r * (0.13 + seed(k + 56) * 0.36) * (1 - u), width, '#c7f5ffde');
      blade(c, Math.PI, r * 0.14 * (1 - u), width * 0.57, '#fff3dabe');
      c.restore();
    }
  }
  c.restore();
}
function flare(c, a, j, scale = 1) {
  const u = ramp(a, 0, 16 + j * 3),
    v = 1 - (1 - u) ** 3;
  const r = [28, 42, 61, 90][j],
    radius = r * (0.48 + 0.68 * v) * scale;
  const hot = (1 - minmax(a / (8 + 2 * j))) ** 1.75;
  c.save();
  const n = 11 + j * 7;
  for (let i = 0; i < n; i++) {
    const b = (i * tau) / n + seed(i + j) * 0.24;
    c.save();
    c.rotate(b);
    const d = radius * (0.83 + 0.26 * seed(i));
    const len = (1 - u) * r * (0.08 + 0.73 * seed(i + 10));
    const g = gradient(
      c,
      d - 5,
      0,
      d + len,
      0,
      '#6388ff00',
      i % 4 === 0 ? '#ffb67aac' : '#98d6ff9d',
      '#459aff08',
    );
    c.strokeStyle = g;
    c.lineWidth = (1 - v) * (0.55 + 1.17 * seed(i + 36)) + 0.06;
    c.beginPath();
    c.moveTo(d - 5, 0);
    c.lineTo(d + len, 0);
    c.stroke();
    c.restore();
  }
  refraction(c, u, radius, j);
  if (hot > 0) {
    glow(c, 0, 0, r * 1.58 * hot, '#594bffa0');
    glow(c, 0, 0, r * 0.86 * hot, '#348effac');
    const size = r * (0.1 + 0.81 * hot);
    for (let d of [0, Math.PI / 2, Math.PI, Math.PI * 1.5]) {
      blade(c, d - 0.07, size * 2.55, size * 0.227, '#a3a1ffbc');
      blade(c, d - 0.07, size * 2.44, size * 0.113, '#fff7df');
    }
    glow(c, 0, 0, size * 0.57, '#fcffffd4');
  }
  c.restore();
}
function ventRings(c, t) {
  for (const [i, at] of [15, 32, 47, 61].entries()) {
    const age = t - at;
    if (age < 0 || age > 21) continue;
    const u = age / 21;
    c.save();
    c.translate(8 * u, -u * 3);
    c.rotate(0.14 * Math.sin(8.7 * i));
    c.scale(0.88, 0.73);
    refraction(c, 0.16 + 0.84 * u, 11 + (50 + 5 * Math.sin(8.7 * i)) * (1 - (1 - u) ** 2.5), 1);
    c.restore();
  }
}
export { flare, ventRings };
