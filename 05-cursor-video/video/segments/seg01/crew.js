import { sample } from '../../shared/cursor/engine/interpolate.js';
import { createCubicBezier } from '../../shared/cursor/engine/bezier.js';
import { act, glass } from '../../shared/desk/edit.js';
import { project, cameraAt } from '../../shared/desk/camera.js';
import { adjustment, gripScale } from '../../shared/desk/handles.js';
import { stops } from '../../shared/desk/level-controls.js';
import { themes, ramp, mix, ease, route } from './motion.js';
import { duringChat, standby } from './flight.js';
import { drawCursor, cursorMove } from '../../shared/cursor/engine/pointer.js';
import { evalClickScale, CURSOR_CURVES } from '../../shared/cursor/engine/cursor-rig.js';
import { CURSOR_VIEWBOX, CURSOR_HOTSPOTS } from '../../shared/cursor/engine/cursors.js';
const arrowSize = (i, p) => glass.arrow * (i ? p.wingRatio : 1);
const endSize = (p) => (30.5 * glass.reference * p.wingRatio) / 0.9;
const angle = (q, ref) => q + 360 * Math.round((ref - q) / 360);
const turn = (a, b, t) => mix(a, angle(b, a), t);
const pose = (a, b, t) => ({
  x: mix(a.x, b.x, t),
  y: mix(a.y, b.y, t),
  tiltDeg: turn(a.tiltDeg, b.tiltDeg, t),
});
const fling = [
  null,
  route([
    [671, 0, 0],
    [676, -44, -33],
    [682, -126, -38],
    [689, -225, -52],
    [698, -254, -60],
    [706, -207, -73],
    [720, -152, -84],
    [731, -119, -80],
    [737, -115, -82],
  ]),
  route([
    [673, 0, 0],
    [678, -23, 52],
    [685, -68, 125],
    [692, -127, 133],
    [699, -159, 109],
    [710, -161, 68],
    [724, -141, 91],
    [734, -123, 92],
    [739, -111, 87],
  ]),
];
const rebound = [
  null,
  [
    [671, 154, 0],
    [679, 133, -2],
    [687, 153, 5],
    [696, 117, -10],
    [708, 22, -5],
    [721, -34, 0],
  ],
  [
    [673, 94, 0],
    [681, 110, 0],
    [694, 65, -6],
    [706, 43, -1],
    [725, 0, 0],
  ],
];
const coast = cursorMove({
  from: { x: 827, y: 883 },
  to: { x: 1007, y: 939 },
  motion: 'classic',
  curve: 'strike',
  arc: 0.268,
  duration: 1,
});
const glide = createCubicBezier(0.31, 0, 0.58, 1);
function driftAt(f) {
  const u = glide.progress(ramp(f, act.drift, act.aim));
  let lo = 0,
    hi = 1;
  for (let j = 0; j < 23; j++) {
    const m = (lo + hi) * 0.5;
    if (CURSOR_CURVES.strike.progress(m) < u) lo = m;
    else hi = m;
  }
  return coast((lo + hi) * 0.5);
}
function freeTip(f, view, p) {
  const q = driftAt(f),
    still = cameraAt(f, 0, p);
  const weight = ease(f, act.release + 1, act.drift + 1) * (1 - ease(f, act.aim - 1, act.aim));
  const a = project(view, q.x, q.y),
    b = project(still, q.x, q.y);
  const dx = ((b.x - a.x) * weight) / view[2],
    dy = ((b.y - a.y) * weight) / view[2],
    r = view[3];
  return {
    x: q.x + dx * Math.cos(r) + dy * Math.sin(r),
    y: q.y - dx * Math.sin(r) + dy * Math.cos(r),
    tiltDeg: 8 * Math.sin(Math.PI * ramp(f, act.drift, act.aim)),
    size: glass.arrow,
    scale: evalClickScale((f - act.send) / 30, 0.17),
  };
}
const rim = [
  null,
  [
    [-18, 32, 190, 0, 0],
    [0, 25, 196, -0.65, 1.8],
    [12, 20, 234, 0.12, 3.8],
    [30, 29, 296, 0.46, 2],
  ],
  [
    [-18, 63, 362, 1, 1.5],
    [0, 87, 394, 1.94, 1.7],
    [12, 111, 415, 2.9, 1.75],
    [30, 149, 442, 1.55, 0.7],
  ],
];
function pressPoint(lead, i, impulse) {
  const [u, v] = sample(rim[i], lead.tiltDeg);
  const [hx, hy] = CURSOR_HOTSPOTS.grab;
  const a = (lead.tiltDeg * Math.PI) / 180,
    k = (lead.size * lead.scale) / CURSOR_VIEWBOX;
  const dx = u - hx + 8 * impulse,
    dy = v - hy;
  return {
    x: lead.x + k * (dx * Math.cos(a) - dy * Math.sin(a)),
    y: lead.y + k * (dx * Math.sin(a) + dy * Math.cos(a)),
  };
}
function push(f, hand, i, p, lead) {
  const s = i === 1 ? -1 : 1,
    at = i === 1 ? act.orange : act.green;
  const pressure = hand.pressure,
    k = gripScale(f, act.grip, act.release);
  const lean = pressure * (1 + 0.18 * Math.sin(f * 2.43));
  const hit = stops.reduce((sum, [, at], i) => {
    const age = f - at;
    return age < 0 || age > 22 ? sum : sum + (9 + i * 2) * Math.sin(1.19 * age) * Math.exp(-0.31 * age);
  }, 0);
  const impulse = Math.sin(Math.PI * ramp(f - at, 0, 6));
  if (!i) {
    return {
      x: hand.x,
      y: hand.y,
      size: 35 * glass.reference,
      kind: 'grab',
      scale: k * (1 - 0.08 * pressure),
      tiltDeg: hand.tilt * 2.15 + 13 * Math.tanh(hand.speed / 8) + 18 * lean + hit - 2,
    };
  }
  const contact = pressPoint(lead, i, impulse);
  const tilt = 124 - s * (30 + 7 * lean + 3 * impulse) + 0.37 * hit + 2 * pressure * Math.sin(2 * f + i);
  return { ...contact, tiltDeg: tilt, size: endSize(p), scale: 1 - 0.12 * impulse - 0.045 * pressure };
}
function helper(f, i, hand, p, lead) {
  const at = i === 1 ? act.orange : act.green,
    leave = i === 1 ? 671 : 673;
  const resident = push(f, hand, i, p, lead);
  const clearance = i === 2 ? Math.max(0, arrowSize(i, p) - 23.4) : 0;
  if (f >= at && f <= leave) return resident;
  if (f > leave) {
    const d = fling[i](f);
    const settle = ease(f, leave, leave + 12);
    const z = pose(
      resident,
      {
        x: lead.x + (d.x - 93) / 3.78,
        y: lead.y + (d.y + (i === 1 ? -28 : 24)) / 3.78 - clearance * 0.7,
        tiltDeg: d.tiltDeg,
      },
      settle,
    );
    const tiltDeg = sample(rebound[i], f)[0];
    return { ...z, tiltDeg, size: mix(resident.size, arrowSize(i, p), settle), scale: 1 };
  }
  const q = standby(f, i);
  q.y -= clearance * ease(f, 624, 640) * 0.9;
  const direction = i === 1 ? 153 : 94;
  const attack = ease(f, at - (i === 1 ? 11 : 12), at - 3);
  const take = ease(f, at - 4, at);
  const kick = stops.reduce((n, [, b], j) => {
    const age = f - b;
    return age < 0 ? n : n + (1.8 + 1.5 * j) * Math.sin(age * 0.47) * Math.exp(-0.145 * age);
  }, 0);
  let look = direction + (i === 1 ? 5 : -5) * Math.sin((f - act.grip) * 0.125);
  if (f < 518) look = q.tiltDeg;
  const moving = {
    ...q,
    x: q.x - kick,
    y: q.y + kick * (i === 1 ? -0.83 : 0.9),
    tiltDeg: turn(look, direction + (i === 1 ? 5 : -3), attack),
  };
  return { ...pose(moving, resident, take), size: mix(arrowSize(i, p), resident.size, attack), scale: 1 };
}
function onDesktop(f, p, view, age) {
  if (f < act.grip)
    return themes.map((theme, i) => {
      const q = duringChat(f, i, age, p.gripFrames, p);
      const size = arrowSize(i, p);
      return { ...q, size, theme, scale: q.scale ?? 1 };
    });
  const hand = adjustment(f, p);
  const a = f <= act.release ? push(f, hand, 0, p) : freeTip(f, view, p);
  return [a, helper(f, 1, hand, p, a), helper(f, 2, hand, p, a)].map((q, i) => ({
    ...q,
    theme: themes[i],
  }));
}
function toFilm(trio, view) {
  return trio.map((q) => ({
    ...q,
    ...project(view, q.x, q.y),
    size: q.size * view[2],
    tiltDeg: q.tiltDeg + (view[3] * 180) / Math.PI,
  }));
}
function trioAt(f, p, view) {
  return toFilm(onDesktop(f, p, view), view);
}
function paintCrew(c, trio) {
  for (const i of [1, 2, 0]) drawCursor(c, { ...trio[i], shadow: false });
}
export { onDesktop, paintCrew, toFilm, trioAt };
