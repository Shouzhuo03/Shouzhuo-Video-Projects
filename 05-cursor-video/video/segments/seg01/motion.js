import { restAngle, tipRadius } from '../../shared/cursor/engine/flight.js';
import { sample } from '../../shared/cursor/engine/interpolate.js';
import { magnification, glass, seam, act } from '../../shared/desk/edit.js';
import { cursorMove } from '../../shared/cursor/engine/pointer.js';
const clamp = (t) => Math.max(0, Math.min(1, t));
const ramp = (t, a, b) => clamp((t - a) / (b - a));
function ease(t, a, b) {
  const u = ramp(t, a, b);
  return u * u * (3 - 2 * u);
}
const mix = (a, b, k) => a + (b - a) * k;
const rad = Math.PI / 180;
const read = (keys, f) => sample(keys, f)[0];
const themes = ['shouzhuo', 'orange', 'jade'];
function route(keys, first = null, last = null, options = {}) {
  const [a, x, y] = keys[0],
    [b, X, Y] = keys.at(-1);
  const move = cursorMove({
    motion: 'route',
    timing: 'keyframes',
    ...options,
    viewport: { width: 1440, height: 1080 },
    fromTiltDeg: first,
    toTiltDeg: last,
    from: { x, y },
    to: { x: X, y: Y },
    via: keys.slice(1, -1).map(([f, x, y]) => ({ at: (f - a) / 30, x, y })),
    start: a / 30,
    duration: (b - a) / 30,
  });
  return (f) => move(f / 30);
}
function mass(q) {
  const a = restAngle + rad * q.tiltDeg,
    r = tipRadius * q.size * (q.scale ?? 1);
  return { x: q.x - r * Math.cos(a), y: q.y - r * Math.sin(a) };
}
function atMass(x, y, heading, size, scale = 1) {
  const r = tipRadius * size * scale;
  return {
    x: x + r * Math.cos(heading * rad),
    y: y + r * Math.sin(heading * rad),
    tiltDeg: heading - restAngle / rad,
    size,
    scale,
  };
}
const lines = [
  [
    [5, -154, 0],
    [12, 0, 44],
    [18, 318, 54],
    [27, 656, 21],
    [33, 776, 19],
    [50, 1099, 19],
    [63, 1580, 50],
    [73, 2060, 39],
    [77, 2150, 0],
  ],
  [
    [72, -175, 0],
    [78, 0, 39],
    [85, 247, 30],
    [103, 787, 30],
    [112, 1722, 118],
    [118, 2170, 30],
    [123, 2240, 0],
  ],
  [
    [140, -162, 0],
    [146, 0, 32],
    [154, 216, 26],
    [181, 918, 26],
    [190, 1460, 86],
    [197, 2060, 63],
    [202, 2230, 0],
  ],
];
function dividers(f) {
  return lines.map((keys) => read(keys, f));
}
const titleX = (edge, p) => edge - 37 - 4 * p.typeSize;
const drift = [
  [-8, 1530, -36],
  [0, 1246, -23],
  [13, 1042, -8.3],
  [25, 968, -4.25],
  [55, 840.5, -4.25],
  [78, 753, -3.5],
  [142, 529, -3.5],
  [181, 393.8, -3.5],
];
const approach = (f) => read(drift, f);
const topIn = route([
  [106, 0, -258],
  [111, 0, -83],
  [116, 0, 136],
  [122, 0, 239],
  [128, 0, 262],
]);
const baseIn = route([
  [104, 0, 1190],
  [109, 0, 1030],
  [115, 0, 830],
  [122, 0, 722],
  [128, 0, 702],
]);
const enterMotion = [172, 181, 181];
const baseline = (p) => 25 + Math.max(0, p.spread - 231);
const arc = [
  [172, 484.2, 595.26, -3.5, 0],
  [181, 437, 584, -7.4, -2.6],
  [191, 355, 554, -7.6, -2.45],
  [205, 271.77, 535.84, -4.45, -0.52],
];
const yaw = [
  [172, 0, 0],
  [178, -30, -7.4],
  [185, -60, 0],
  [205, -56, 0],
];
const sizes = [
  [172, 1, 0],
  [177, 1.053, 0],
  [187, 0.92, -0.019],
  [205, 0.7464, 0],
];
function leader(f, p) {
  const at = enterMotion[0],
    size = p.size,
    theme = themes[0];
  if (f <= at) return { x: approach(f), y: 482 + baseline(p), size, scale: 1, tiltDeg: 0, theme };
  const [tx, ty, tiltDeg] = seam.tips[0],
    pitch = magnification(p),
    endSize = glass.arrow * pitch;
  const target = mass({
    x: 720 + (tx - seam.x) * pitch,
    y: 540 + (ty - seam.y) * pitch,
    tiltDeg,
    size: endSize,
  });
  const origin = mass(leader(at, p)),
    [x, y] = sample(arc, f),
    k = ease(f, at, act.desk);
  const scale = read(sizes, f) + k * (endSize / size - sizes.at(-1)[1]);
  const angle = read(yaw, f) * (1 + (p.lean - 1) * (1 - ease(f, at + 6, at + 19)));
  return {
    ...atMass(
      x + mix(origin.x - arc[0][1], target.x - arc.at(-1)[1], k),
      y + mix(origin.y - arc[0][2], target.y - arc.at(-1)[2], k),
      restAngle / rad + angle,
      size,
      scale,
    ),
    theme,
  };
}
const exitPoints = seam.tips.map(([x, y]) => [
  720 + (x - seam.x) * glass.pitch,
  540 + (y - seam.y) * glass.pitch,
]);
const out = exitPoints.map(([x, y], i) => {
  const [u, v] = [
    [325, 591],
    [654, 287],
    [654, 727],
  ][i];
  return cursorMove({
    motion: 'route',
    size: glass.arrow * glass.pitch,
    curve: 'strike',
    start: 181 / 30,
    duration: (act.desk - 181) / 30,
    from: { x: u, y: v },
    to: { x, y },
    arc: [0.11, -0.11, 0.1][i],
    carry: [i ? 0.62 : 0.9, i ? 0.5 : 0.69],
    fromTiltDeg: i ? 0 : -60.2,
    toTiltDeg: seam.tips[i][2],
    maxTiltDeg: 0,
  });
});
function across(f, i, p, initial) {
  const q = out[i](f / 30),
    k = ease(f, 181, act.desk);
  const [x, y] = exitPoints[i],
    pitch = magnification(p);
  const [tx, ty] = seam.tips[i];
  const size = glass.arrow * pitch * (i ? p.wingRatio : 1);
  const start = out[i](181 / 30);
  return {
    x: q.x + (initial.x - start.x) * (1 - k) + (720 + (tx - seam.x) * pitch - x) * k,
    y: q.y + (initial.y - start.y) * (1 - k) + (540 + (ty - seam.y) * pitch - y) * k,
    tiltDeg: q.tiltDeg + (initial.tiltDeg - start.tiltDeg) * (1 - k),
    size: mix(initial.size * initial.scale, size, k),
    scale: 1,
    theme: themes[i],
  };
}
const wake = [
  null,
  [
    [181, 0, 0, 0, 0, 0, 0],
    [185, -4, 1, -13, -1.9, 1, -6.8],
    [191, -20, 14, -40, -1.2, 1.7, 0.2],
    [194, -21, 16, -33, 1, -1.3, 3.9],
    [200, -8, 4, -5, 2.5, -1.4, 3],
    [205, 0, 0, 0, 0, 0, 0],
  ],
  [
    [181, 0, 0, 0, 0, 0, 0],
    [187, 1, 8, 12, 0.84, 2.2, 2],
    [192, 7, 18, 19, 0.42, 0.55, -0.4],
    [198, 4, 9, 8, -0.76, -2.4, -2.8],
    [203, 0, 0, 0, 0, 0, 0],
  ],
];
function wing(f, side, p) {
  const i = side < 0 ? 1 : 2,
    at = enterMotion[i],
    theme = themes[i];
  const size = p.size * p.companions,
    shift = side * (p.spread - 220);
  if (f <= at) {
    const k = ease(f, 111, 127);
    const y = (i === 1 ? topIn : baseIn)(f).y + shift * k + baseline(p);
    const entry = i === 1 ? y - Math.max(0, size - 214) * 0.81 * (1 - k) : y;
    return { x: approach(f) + 256, y: entry, tiltDeg: 0, size, scale: 1, theme };
  }
  const q = across(f, i, p, wing(at, side, p));
  if (f >= act.desk) return q;
  const body = mass(q),
    [dx, dy, yaw] = sample(wake[i], f);
  return { ...atMass(body.x + dx, body.y + dy, restAngle / rad + q.tiltDeg + yaw, q.size), theme };
}
export { atMass, clamp, dividers, ease, enterMotion, leader, mass, mix, ramp, route, themes, titleX, wing };
