import { smooth, mix, ramp } from './core.js';
import { act, glass, trackFrame, magnification } from './edit.js';
import { pressureAt } from './handles.js';
import { stops, ultraFrame } from './level-controls.js';
import { recoil } from './power.js';
import { createCubicBezier } from '../cursor/engine/bezier.js';
import { sample } from '../cursor/engine/interpolate.js';
import { beat, arrivalPan } from './arrival.js';
const glideToSend = createCubicBezier(0.31, 0, 0.58, 1);
const dockX = 759.5;
const opening = [
  [339, 430, 814, -5.7, 10.3],
  [355, 393, 872, 0, 0],
  [373, 399, 876, 0.4, 0],
  [401, 421, 877, 0.88, 0],
  [430, 437, 877, 0.22, 0],
  [445, 438, 876, 0, 0],
  [454, 438, 876, 0, 0],
];
const typingAgain = [
  [546, 391, 872, 0, 0],
  [564, 396, 876, 0.5, 0.2],
  [591, 413, 881, 0, 0],
  [599, 413, 881, 0, 0],
];
const settle = [
  [638, 735, 866, 0, 0],
  [646, 739, 864, 1.12, -0.62],
  [663, dockX, 852, 0, 0],
];
function pan(a, b, curve) {
  return (t) => {
    const u = curve.progress(ramp(t, a[0], b[0]));
    return [mix(a[1], b[1], u), mix(a[2], b[2], u)];
  };
}
const reply = [485, 404, 707];
const up = pan(opening.at(-1), reply, createCubicBezier(0.5, 0, 0.245, 1));
const down = pan([514, 404, 707], typingAgain[0], createCubicBezier(0.51, 0, 0.25, 1));
const right = pan(typingAgain.at(-1), settle[0], createCubicBezier(0.47, 0, 0.245, 1));
function framing(t) {
  if (t < 454) return sample(opening, t);
  if (t < 514) return up(t);
  if (t < 546) return down(t);
  if (t < 599) return sample(typingAgain, t);
  if (t < 638) return right(t);
  return sample(settle, t);
}
function cameraAt(f, gain = 1, params) {
  const t = f < act.focus ? beat(f) : Infinity;
  let [x, y] = t < 330 ? arrivalPan(t) : f < act.grip ? framing(trackFrame(f)) : [dockX, 852];
  let z = magnification(params);
  if (f >= act.grip && f < act.exit) {
    const widen = smooth(f, ultraFrame, act.release);
    const follow = glideToSend.progress(ramp(f, act.drift, act.aim));
    x = dockX + 19 * smooth(f, stops[0][1], ultraFrame) + 58 * widen + 23 * follow;
    y = 852 - 4 * widen + 16 * follow;
    z = 4.36 - 0.58 * widen;
    const first = smooth(f, 553, 577) * (1 - smooth(f, 598, 607));
    const pair = smooth(f, 609, 640) * (1 - smooth(f, 663, 670));
    const final = smooth(f, 647, 663) * (1 - smooth(f, 664, 667));
    const strain = pressureAt(f);
    z += first * 0.52 + pair * 0.88 + final * 1.17 + strain * 0.16;
    x += first * -15 + pair * 4 + final * 5;
    y += first * 6 + pair * 11 + final * 14;
    z *= magnification(params) / glass.pitch;
  }
  let bank = 0;
  if (f >= act.grip && f < act.exit) {
    const hit = recoil(f, gain, params);
    const lifting =
      smooth(f, act.release - 4, act.release + 1) * (1 - smooth(f, act.drift + 1, act.drift + 9));
    const pressing = smooth(f, act.aim - 7, act.aim) * (1 - smooth(f, act.send, act.send + 2));
    const lock = lifting + pressing;
    const ax = pressing > 0 ? 1007 : 827,
      ay = pressing > 0 ? 939 : 883;
    const dx = ax - x,
      dy = ay - y;
    bank = hit.roll * (1 + 1.46 * lock);
    const k = 1 + hit.zoom * (1 + 2 * lock);
    x += mix(hit.x / z, dx - (dx * Math.cos(bank) + dy * Math.sin(bank)) / k, lock);
    y += mix(hit.y / z, dy - (dy * Math.cos(bank) - dx * Math.sin(bank)) / k, lock);
    z *= k;
  }
  const macro = smooth(z, 1.36, 4.2);
  const glassAngle = smooth(f, act.pass, act.pass + 10);
  const pose = glassAngle * macro;
  return [
    x,
    y,
    z,
    -0.025 * pose + bank,
    -0.041 * pose,
    1 + macro * 5.6,
    glassAngle * (0.04 + pose * 0.042),
    0,
  ];
}
function project(view, x, y) {
  const [cx, cy, z, r] = view;
  const u = (x - cx) * z,
    v = (y - cy) * z;
  return { x: 720 + u * Math.cos(r) - v * Math.sin(r), y: 540 + u * Math.sin(r) + v * Math.cos(r) };
}
function screenView(f, p, edit, frame) {
  const view = cameraAt(f, p.kick, p);
  const [x, y, z] = view;
  if (f === act.grip) return [...view, -0.07822684598737852, -0.07685444518065197, 1];
  const side = f === act.desk ? 1 : -1;
  const from = edit && f < act.grip ? edit.source(frame + side * 0.35) : f + side * 0.35;
  const ref = cameraAt(from, p.kick, p);
  const vx = (ref[0] - x) * z * side,
    vy = (ref[1] - y) * z * side;
  const bound = f >= act.grip ? 6.5 : 10;
  const speed = Math.max(1, Math.hypot(vx, vy) / bound);
  return [...view, vx / speed, vy / speed, 1, 720 + (glass.edge - x) * z];
}
export { cameraAt, project, screenView };
