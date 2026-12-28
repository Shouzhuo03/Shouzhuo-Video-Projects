import { glow, line, gradient, smooth, ramp, mix } from './core.js';
import { character, prism, seed } from './charge-fire.js';
const sin = Math.sin;
const fire = [
  [1.2, '#1935d6bc', '#1518be89'],
  [1, '#214cff', '#1439ef'],
  [0.82, '#197eff', '#205aff'],
  [0.61, '#25beff', '#189aff'],
  [0.4, '#4eeaff', '#24d7ff'],
  [0.25, '#affdff', '#84faff'],
  [0.12, '#ffffff', '#e2ffff'],
];
function streak(c, x, y, len, dy, w, color) {
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(x, y);
  c.quadraticCurveTo(x - len * 0.54, y - dy * 0.62 - w, x - len, y - dy);
  c.quadraticCurveTo(x - len * 0.52, y - dy * 0.46 + w, x, y);
  c.fill();
}
function jetRipple(phi, t) {
  const p = 0.49 * phi + 0.055 * t;
  const comb = sin(phi) * 0.115 + sin(1.96 * phi + 0.75) * 0.065 + sin(4.29 * phi + 0.75) * 0.032;
  const torn = Math.pow(0.5 + 0.5 * sin(p - 0.8), 4) * (0.52 + 0.48 * sin(phi * 0.63 + t * 0.15));
  return comb + 0.14 * sin(p) + 0.29 * torn;
}
function ultraJet(c, t, keyX) {
  const head = 68 + 246 * (1 - (1 - ramp(t, 0, 4)) ** 2.36);
  const pressure = 1 + 0.076 * sin(t * 1.13) + 0.06 * sin(t * 0.63) + 0.16 * (1 - smooth(t, 2, 9));
  function section(x) {
    const dx = x - keyX,
      far = smooth(x, 54, 141);
    const split = 19.8 * smooth(dx, -33, -2) * (1 - smooth(dx, 3, 39));
    const tilt = -(x - 52) * 0.12;
    const axis = far * (tilt + 2.1 * sin(0.058 * x - 1.16 * t) + 1.9 * sin(0.096 * x - 1.56 * t));
    const width = (13.2 + 0.166 * x) * (1 - (0.59 * split) / 20) * pressure;
    return { split, axis, width, far };
  }
  c.save();
  c.globalCompositeOperation = 'lighter';
  c.save();
  c.translate(25, 0);
  c.scale(1, 0.78);
  glow(c, 0, 0, 90, '#0744ff97');
  glow(c, 0, 0, 52, '#0a86ff9e');
  c.restore();
  c.save();
  c.translate(0.46 * head, -10);
  c.scale(1, 0.42);
  glow(c, 0, 0, 0.66 * head, '#032bffae');
  c.restore();
  c.globalCompositeOperation = 'source-over';
  for (let i = 0; i < 17; i++) {
    const a = t * (0.071 + 0.016 * seed(i + 46)) + seed(21 + i),
      u = a - Math.floor(a);
    const x = 36 + 258 * u,
      root = Math.max(12, x - 41 - 49 * seed(i));
    if (x >= head) continue;
    const row = i % 3,
      h = section(root),
      dy = 12 + seed(i + 8) * 23;
    const y = h.axis - h.split - h.width * 0.81;
    const cy = y - (8 + row * 7) * u - 3 * sin(2 * u + i),
      ey = cy - dy * (0.54 + u);
    const reach = x - root;
    c.beginPath();
    c.moveTo(root, y + 5);
    c.bezierCurveTo(root + 0.24 * reach, y - 23, root + 0.49 * reach, cy + 1, x, ey);
    c.quadraticCurveTo(x - reach * 0.24, ey + dy * 0.77, x - reach * 0.47, cy + 6);
    c.lineTo(root + 0.72 * reach, cy + 4);
    c.lineTo(root + 0.32 * reach, cy + 16);
    c.closePath();
    c.fillStyle = ['#1333dd', '#166efa', '#1697ff'][row];
    c.fill();
  }
  const n = Math.ceil(head);
  const sheet = Array.from({ length: n + 1 }, (_, i) => {
    const x = (i * head) / n;
    return { x, ...section(x) };
  });
  for (const [i, [scale, base, tip]] of fire.entries()) {
    const end = head - 2.6 * i;
    const start = 1 + i * 0.6;
    c.fillStyle = gradient(c, 0, 0, end, 0, base, base, tip, tip);
    for (const sign of [-1, 1]) {
      const edge = [];
      for (const { x, split, axis, width, far } of sheet) {
        if (x > end) break;
        const phi = (x - 14.5 * t) * 0.087 + sign * 2.16 - 0.23 * i;
        const shoulder = (1 + 0.087 * sin(0.13 * x - 0.98 * t + sign * 0.55)) * smooth(x, 7, 25);
        const swash = 1 + far * jetRipple(phi, t);
        const cap = 1 - smooth(x, end - 56, end);
        const tube = width * scale * mix(0.77 + 0.35 * shoulder, swash, far) * smooth(x, start, 11);
        const separation = split * (1.03 + 0.04 * sin(phi * 0.5));
        const reach = separation + tube * (1 - sign * far * 0.22);
        const outer = axis + sign * reach;
        const inner = axis + sign * (separation - tube * 0.69);
        const limit = (v) => (v < 27 ? v : 27 + 11 * Math.tanh((v - 27) / 11));
        edge.push([x, limit(outer) * cap, inner * cap]);
      }
      c.beginPath();
      c.moveTo(edge[0][0], edge[0][1]);
      for (const [x, y] of edge) c.lineTo(x, y);
      for (let j = edge.length - 1; j >= 0; j--) c.lineTo(edge[j][0], edge[j][2]);
      c.closePath();
      c.fill();
    }
  }
  for (let i = 0; i < 109; i++) {
    const phase = t * (0.047 + 0.045 * seed(i + 70)) + seed(6 + i);
    const id = 13 * i + Math.floor(phase),
      a = phase - Math.floor(phase);
    const x = 12 + 300 * a;
    if (x >= head) continue;
    const side = i % 2 ? 1 : -1;
    const { split, axis, width, far } = section(x);
    const outer = i % 5 < 2;
    const d = outer ? 1.13 + 0.72 * seed(id + 29) : 0.13 + 0.8 * seed(id + 12);
    let y = axis + side * (split + width * d * (1 - 0.22 * side * far));
    if (y > 26) y = 26 + 10 * Math.tanh((y - 26) / 13);
    const len = Math.min(x - 9, (22 + 73 * seed(i + 317)) * (0.16 + 0.93 * far));
    const w = (0.16 + 1.31 * seed(i + 312)) * (0.43 + far) * (0.52 + 0.48 * sin(Math.PI * a));
    const rise = side * (0.08 + 0.155 * seed(i + 17)) - 0.085;
    const palette = outer
      ? ['#1938fa', '#1b83ff', '#305dff', '#52e2ff']
      : ['#edffff', '#83faff', '#22bcff', '#147eff'];
    const from = Math.max(12, x - len);
    const back = section(from);
    const base = back.axis + side * (back.split + back.width * d * 0.52);
    const endY = mix(base, y - len * rise, 0.21 + 0.45 * far);
    streak(c, x, y, x - from, y - endY, w, palette[i % 4]);
  }
  c.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 8; i++) {
    const x = 55 + 22 * i;
    if (x > head) break;
    const p = section(x);
    c.save();
    c.translate(x, p.axis);
    c.scale(1.56, 1);
    glow(c, 0, 0, p.width * 1.21, '#0c64e62d');
    c.restore();
  }
  for (const sign of [-1, 1]) {
    c.save();
    c.translate(keyX - 3, sign * 19);
    c.scale(1, 0.51);
    glow(c, 0, 0, 29, '#1389ffd0');
    c.restore();
  }
  c.save();
  c.translate(9, 0);
  c.scale(1, 0.67);
  glow(c, 0, 0, 37 * pressure, '#478efeaa');
  glow(c, 6, 0, 20 * pressure, '#71f9ffb7');
  c.restore();
  c.restore();
}
function spill(c, y, x, left, width, r, energy) {
  if (energy < 0.02) return;
  c.save();
  c.translate(0, y);
  c.beginPath();
  c.roundRect(left, 0, width, 58, r);
  c.clip();
  c.globalCompositeOperation = 'lighter';
  c.save();
  c.translate(x, 0);
  c.scale(1, 0.085);
  glow(c, 0, 0, 135 * energy, '#79a6e454');
  c.restore();
  prism(c, x, 0.03, 175 * energy, 8 * energy);
  c.restore();
}
function ignition(c, age) {
  if (age <= -54 || age >= 0) return;
  c.save();
  c.translate(1007, 939);
  c.globalCompositeOperation = 'lighter';
  const charge = smooth(age, -54, -4),
    t = age + 54;
  const k = charge * (0.89 + 0.11 * sin(0.71 * t));
  c.save();
  c.scale(1, 0.86);
  glow(c, 0, 0, 13 + 22 * k, '#1a98fc86');
  c.restore();
  c.save();
  for (let side of [-1, 1]) {
    c.beginPath();
    const q = (side === 1 ? 0 : Math.PI) + t * 0.14;
    c.arc(0, 0, 16.4 + 1.2 * k, q, q + 1.73 * k);
    c.strokeStyle = '#9beaffd5';
    c.lineWidth = 0.29 + 0.38 * charge;
    c.stroke();
  }
  c.restore();
  for (let i = 0; i < 24; i++) {
    const phase = seed(i + 13) + t * (0.036 + 0.041 * seed(i + 71));
    const u = phase - Math.floor(phase),
      q = 0.87 * Math.PI * u + seed(i) * 1.75;
    const radius = 14 + (31 + 37 * seed(i + 34)) * (1 - u) ** 1.61;
    const x = radius * Math.cos(q),
      y = -radius * (0.34 + 0.66 * Math.sin(q));
    const width = (0.48 + 0.82 * seed(i + 42)) * k;
    if (i % 8 === 0) character(c, x, y, 7.4 * k, i, k * 0.63);
    else if (i % 6 === 1) prism(c, x, y, 14 * k, 8 * k);
    else if (width > 0.04) {
      const r = radius + (6 + 7 * seed(i + 24)) * k * (1 - u);
      line(
        c,
        x,
        y,
        r * Math.cos(q - 0.22 * k),
        -r * (0.34 + 0.66 * Math.sin(q - 0.22 * k)),
        '#8edbffae',
        width,
      );
    }
  }
  const a = t * 0.23;
  prism(c, 15.4 * Math.sin(a), -15.4 * Math.cos(a), 33 * k, 12 * k);
  c.restore();
}
export { fire, ignition, jetRipple, spill, streak, ultraJet };
