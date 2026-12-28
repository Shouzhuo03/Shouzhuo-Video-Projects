import { bakeImpacts } from '../parts/impact-bank.js';
import { surgeCut } from '../parts/surge-cut.js';
import { ease, ramp, fps, mix, rad } from './stage.js';
import { CURSOR_HOTSPOTS, CURSOR_VIEWBOX } from '../cursor/engine/cursors.js';
import { cursorMove } from '../cursor/engine/pointer.js';
const cut = 52,
  reverse = 112,
  contact = 148,
  length = 206;
const pivot = [246.75, 255.97];
const tip = CURSOR_HOTSPOTS.arrow.map((n, i) => n - pivot[i]);
const home = [376, -93],
  restSize = 210 / CURSOR_VIEWBOX;
const flight = surgeCut({
  glide: 44 / fps,
  surge: 8 / fps,
  entryDistance: 0.42,
  glideDistance: 4.9,
  surgeDistance: 1.15,
  power: 2.65,
  tail: 0.39,
  brake: 2.7,
  cruise: 1.33,
});
const recoil = bakeImpacts({
  duration: 2.5,
  hits: [{ at: 0, dir: [-0.7, 0.44, -0.95], gain: 5.8 }],
  position: [270, 17],
  rotation: [212, 15],
  maxSpeed: [4.5, 3.6],
});
function track(rows) {
  const last = rows.length - 1;
  const m = rows.map((row, i) =>
    row.map((y, k) => {
      if (!i || i === last) return 0;
      const a = (y - rows[i - 1][k]) / (row[0] - rows[i - 1][0]);
      const b = (rows[i + 1][k] - y) / (rows[i + 1][0] - row[0]);
      return a * b <= 0 ? 0 : (2 * a * b) / (a + b);
    }),
  );
  return (f) => {
    if (f <= rows[0][0]) return rows[0].slice(1);
    const i = rows.findIndex((r) => r[0] > f) - 1;
    if (i < 0) return rows[last].slice(1);
    const a = rows[i],
      b = rows[i + 1],
      dt = b[0] - a[0],
      u = (f - a[0]) / dt;
    return a
      .map(
        (y, k) =>
          mix(y, b[k], u * u * (3 - 2 * u)) + u * (1 - u) * dt * ((1 - u) * m[i][k] - u * m[i + 1][k]),
      )
      .slice(1);
  };
}
function pilot(rows, options = {}) {
  const [f, x, y] = rows[0],
    [end, X, Y] = rows.at(-1);
  const path = cursorMove({
    motion: 'route',
    timing: 'keyframes',
    heading: 'travel',
    size: 512,
    from: { x, y },
    to: { x: X, y: Y },
    start: f / fps,
    duration: (end - f) / fps,
    via: rows.slice(1, -1).map(([t, x, y]) => ({ x, y, at: (t - f) / fps })),
    ...options,
  });
  return (f) => path(f / fps);
}
const lead = pilot([
  [-2, 506, 296],
  [0, 559, 305],
  [6, 630, 355],
  [16, 696, 428],
  [28, 778, 494],
  [40, 818, 531],
  [45, 855, 563],
  [49, 929, 617],
  [53, 1104, 749],
]);
const farCard = track([
  [-2, 386, 345],
  [0, 436, 375],
  [6, 495, 450],
  [16, 532, 537],
  [28, 605, 579],
  [40, 655, 636],
  [45, 655, 655],
  [49, 678, 675],
  [53, 748, 733],
]);
const closeCard = track([
  [51, 456, 476, 0.56, 47, 40, -37],
  [56, 459, 489, 0.65, 40, 28, -28],
  [64, 460, 481, 0.63, 31, 33, -21],
  [82, 445, 459, 0.661, 18, 24, -15],
  [99, 428, 446, 0.708, 25, 22, -12],
  [105, 390, 401, 0.78, 26, 24, -13],
  [110, 218, 321, 1.23, 41, 27, -24],
  [113, -170, 137, 2.3, 51, 38, -36],
]);
const nearPath = pilot([
  [51, 854, 431],
  [57, 942, 556],
  [65, 931, 535],
  [83, 942, 517],
  [100, 953, 538],
  [106, 978, 569],
  [112, 1570, 934],
  [113, 1840, 1120],
]);
const dive = track([
  [51, 1.37, -46, 21, 170],
  [57, 1.87, -34, 31, 172],
  [65, 1.71, -38, 20, 170],
  [83, 1.76, -28, 10, 161],
  [99, 1.93, -17, 10, 163],
  [105, 2.12, -16, 15, 165],
  [110, 3.12, -24, 19, 164],
  [113, 5.8, -34, 22, 170],
]);
const brake = track([
  [110, -457, -274, 2.05, 59, 41, -39],
  [112, 161, 187, 1.16, 54, 37, -33],
  [116, 553, 526, 0.713, 47, 21, -22],
  [121, 692, 657, 0.612, 35, 2, -14],
  [127, 663, 609, 0.726, 16, -17, -3],
  [135, 574, 527, 0.83, 5, -20, 6],
  [142, 557, 549, 0.85, 7, -9, 5],
  [148, 720, 540, 1, 0, 0, 0],
]);
const loop = pilot(
  [
    [110, 366, -704],
    [112, 692, -83],
    [115, 969, 444],
    [119, 1119, 748],
    [123, 1195, 740],
    [127, 1227, 548],
    [132, 1151, 309],
    [137, 1010, 224],
    [141, 975, 221],
    [144, 1015, 270],
    [146, 1081, 330],
    [148, 1096, 447],
  ],
  { turnSec: 10 / fps, fromTiltDeg: 160, toTiltDeg: 0 },
);
const twist = track([
  [110, 3.3, 50, -18],
  [113, 1.65, 36, -24],
  [119, 0.701, 22, -17],
  [125, 0.608, -2, 14],
  [131, 0.76, -20, 13],
  [138, 0.87, -17, -14],
  [142, 0.825, -5, -23],
  [146, 0.58, 7, -11],
  [148, restSize, 0, 0],
]);
const flash = (f, at, d = 1) => Math.exp(-Math.abs(f - at) / d);
function jetPower(f) {
  if (f < cut)
    return (
      0.55 * flash(f, 14, 1) +
      0.23 * flash(f, 16, 0.7) +
      0.43 * flash(f, 34, 0.8) +
      0.6 * flash(f, 49, 1.23)
    );
  if (f < reverse)
    return (
      flash(f, 53, 1.75) +
      0.51 * flash(f, 57, 0.72) +
      0.78 * flash(f, 71, 1.23) +
      0.66 * flash(f, 75, 0.6) +
      0.7 * flash(f, 91, 0.8) +
      0.45 * flash(f, 93, 0.8) +
      0.87 * flash(f, 104, 1.8)
    );
  return flash(f, 113, 1.32) * 0.4 + flash(f, contact, 2.21);
}
function pose(x, y, s, rx, ry, rz) {
  const a = rx * rad * 0.67,
    b = ry * rad * 0.66,
    c = rz * rad;
  const A = Math.cos(a),
    B = Math.cos(b),
    C = Math.cos(c),
    k = Math.sin(c);
  const lean = Math.sin(a) * Math.sin(b) * 0.44;
  return { x, y, s, rz, axes: [B * C, B * k, lean * C - A * k, lean * k + A * C] };
}
function project(p, x, y) {
  const [a, b, c, d] = p.axes;
  return { x: p.x + p.s * (a * x + c * y), y: p.y + p.s * (b * x + d * y), s: p.s };
}
function docked(card) {
  return { ...card, ...project(card, ...home), s: card.s * restSize };
}
function frameAt(f) {
  const shot = f < cut ? 1 : f < reverse ? 2 : 3;
  const surge = flight.sample(f / fps);
  const light = jetPower(f);
  let card, arrow;
  if (shot === 1) {
    const a = lead(f),
      q = 0.69 + 0.3 * ease(f, 0, 14) + 0.49 * ease(f, 24, 45) + 1.8 * ramp(f, 45, 52) ** 3;
    card = pose(...farCard(f), 0.046 * q, 47, 33, -27);
    arrow = pose(a.x, a.y, 0.103 * q, -16, 24, 161);
  } else if (shot === 2) {
    const q = nearPath(f),
      r = dive(f);
    const wobble = 1.2 + light * 3.6 + surge.blur * 15;
    const dx = Math.sin(f * 2.36) * wobble,
      dy = Math.sin(f * 1.54) * wobble;
    const a = closeCard(f);
    card = pose(a[0] + dx, a[1] + dy - 73 * (1 - ease(f, 92, 109)), ...a.slice(2));
    arrow = pose(q.x + dx, q.y + dy, ...r);
  } else if (f < contact) {
    card = pose(...brake(f));
    const a = loop(f),
      r = twist(f);
    arrow = pose(a.x, a.y, ...r, a.tiltDeg);
  } else {
    const t = f - contact,
      p = recoil(t / fps);
    const bank = 11 * Math.sin(t * 0.36) * Math.exp(-0.134 * t);
    const push = 1 + 0.096 * ease(t, 6, 38) - 0.026 * ease(t, 40, 58);
    card = pose(
      720 + p.x * 609,
      540 - p.y * 506,
      push + p.z * 1.35,
      p.rx * 87,
      p.ry * 139,
      bank + p.rz * 37,
    );
    arrow = docked(card);
  }
  const point = project(arrow, ...tip);
  const edge = project(card, -488, 226);
  const socket = project(card, ...home);
  return { f, shot, card, arrow, point, edge, socket, light, surge };
}
export { contact, cut, frameAt, home, jetPower, length, pivot, project, restSize, reverse, tip };
