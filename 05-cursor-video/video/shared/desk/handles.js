import { act } from './edit.js';
import { ramp, minmax, smooth } from './core.js';
import { speedProfile } from '../speed-profile.js';
import { createCubicBezier } from '../cursor/engine/bezier.js';
import { levelDefaults, stops, curveKeys } from './level-controls.js';
import { dragSwing } from '../cursor/drag-swing.js';
const rail = { x: 653, y: 883, step: 43.5, infinityX: 866 };
const gripScale = (f, start, end) =>
  1 - 0.116 * smooth(f, start - 3, start + 1) * (1 - smooth(f, end, end + 4));
function stroke(i) {
  return [...stops[i], i + 1, i];
}
const legs = [
  stroke(0),
  stroke(1),
  [557, 567, 2.56],
  [571, 576, 2],
  [578, 583, 2.16],
  [583, act.orange, 2],
  stroke(2),
  [611, 621, 3.34],
  [623, 627, 3.04],
  [628, 638, 3.57],
  [641, 646, 3],
  stroke(3),
];
const points = legs.map(([, b, value], j) => ({
  x: rail.x + value * rail.step,
  y: rail.y,
  hold: j < legs.length - 1 ? (legs[j + 1][0] - b) / 30 : 0,
}));
const grip = dragSwing({
  from: rail,
  to: points.at(-1),
  via: points.slice(0, -1),
  pin: { x: 0, y: 0 },
  at: 0,
  arc: 0,
  duration: 1,
  tilt: 36,
  swing: 0,
});
const clocks = [];
const strain = createCubicBezier(0.36, 0.58, 0.58, 0.22);
const slip = createCubicBezier(0.68, 0.58, 0.74, 0.22);
const nativeTime = createCubicBezier(0, 0.58, 1, 0.22);
function clock(i, p) {
  const values = curveKeys[i].map((k) => p[k] ?? levelDefaults[k]);
  if (clocks[i]?.values.every((v, j) => v === values[j])) return clocks[i].curve;
  const [x, y, u, v] = values;
  const ease = speedProfile(values);
  const curve =
    y === 0 && v === 1
      ? createCubicBezier(x, 0.58, u, 0.22)
      : {
          progress: (q) => nativeTime.progress(ease.progress(q)),
          velocity: (q) => rail.step * ease.speed(q),
        };
  clocks[i] = { values, curve };
  return curve;
}
function press(f, start, crest, letGo, end) {
  return smooth(f, start, crest) * (1 - smooth(f, letGo, end));
}
function pressureAt(f) {
  return (
    0.72 * press(f, 556, 567, 571, 575) +
    0.48 * press(f, 578, 583, 583, 586) +
    0.82 * press(f, act.orange, 592, 596, 602) +
    0.8 * press(f, 608, 620, 623, 627) +
    0.97 * press(f, 627, 637, 641, 646) +
    press(f, act.green, 657, 661, 666)
  );
}
function adjustment(f, p = levelDefaults) {
  const j = legs.findLastIndex(([a]) => a <= f);
  if (j < 0) return { x: rail.x, y: rail.y, amount: 0, speed: 0, tilt: 0, level: 0, pressure: 0 };
  const [a, b, value, i] = legs[j],
    leg = grip.legs[j],
    q = ramp(f, a, b);
  const time = i != null ? clock(i, p) : value > legs[j - 1][2] ? strain : slip;
  const hand = grip.sample(leg.start + time.progress(q));
  const amount = minmax((hand.x - rail.x) / rail.step, 0, 4);
  const speed = (time.velocity ? time.velocity(q) : hand.vx * time.speed(q)) / (b - a);
  const level = stops.filter(([, b]) => f >= b).length;
  const pressure = pressureAt(f);
  return { x: hand.x, y: hand.y, amount, speed, level, pressure, tilt: hand.tiltDeg };
}
export { adjustment, gripScale, pressureAt, rail, stops };
