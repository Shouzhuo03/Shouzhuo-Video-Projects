import { smooth, glow, line, mix } from './core.js';
import { field, prism, character, seed } from './charge-fire.js';
import { ignition, spill, ultraJet } from './charge-arcs.js';
import { flare, ventRings } from './detent-flare.js';
import { act } from './edit.js';
import { pressureAt, rail } from './handles.js';
import { levelDefaults, stops, ultraFrame, rings } from './level-controls.js';
import { bakeImpacts } from '../parts/impact-bank.js';
const load = (f) => stops.reduce((sum, [, b]) => sum + smooth(f, b - 2, b + 1), 0) / 4;
const tick = (f, b) => smooth(f, b - 1, b + 1) * (1 - smooth(f, b + 1, b + 9));
const sin = Math.sin;
const kickTrack = bakeImpacts({
  hits: [{ at: 0, dir: [1, 0.39, 0.7] }],
  duration: 1,
  hz: 480,
  position: [880, 16],
  rotation: [570, 14],
});
const norm = 1 / Math.hypot(kickTrack(1 / 30).x, kickTrack(0.48 / 30).y);
function recoil(f, gain = 1, p = levelDefaults) {
  let x = 0,
    y = 0,
    roll = 0,
    zoom = 0;
  if (!gain || f < act.grip || f >= act.exit) return { x, y, roll, zoom };
  const base = p.kickBase ?? levelDefaults.kickBase,
    step = p.kickStep ?? levelDefaults.kickStep;
  for (const [j, [, b]] of stops.entries()) {
    const age = f - b;
    if (age < 0 || age >= 22) continue;
    const next = stops[j + 1]?.[1];
    const damp = next ? 1 - smooth(f, next - 5, next) : 1;
    const k = norm * (base + j * step) * gain * (1 - smooth(age, 14, 22)) * damp;
    const hit = kickTrack((age + 1) / 30),
      late = kickTrack((age + 0.48) / 30);
    x -= k * hit.x;
    y += k * late.y;
    roll += k * hit.rz * 0.00106;
    zoom += k * hit.x * 0.00072;
  }
  if (f >= 556 && f < ultraFrame) {
    for (const [at, drive] of [
      [575, 10],
      [act.orange, -12],
      [626, 13],
      [645, 18],
      [act.green, -21],
    ]) {
      const age = f - at;
      if (age < 0 || age > 12) continue;
      const r = kickTrack((age + 0.72) / 30);
      const n = gain * norm * drive * (1 - smooth(age, 6, 12));
      x += n * r.x;
      y += n * r.y * (at === act.green ? -1 : 1);
      roll += n * r.rz * 0.00089;
      zoom -= n * r.x * 0.00041;
    }
    const load = gain * pressureAt(f) ** 2;
    x += load * (4 * sin(2.67 * f) + 2.5 * sin(1.67 * f));
    y += load * (2.6 * sin(1.83 * f) + 1.7 * sin(0.67 * f));
    roll += load * 0.0019 * sin(2.29 * f);
  }
  const t = f - ultraFrame;
  const noise = stops.reduce((n, [, b], j) => n + [0.6, 1.18, 1.94, 5.65][j] * smooth(f, b + 2, b + 7), 0);
  const notch = stops.reduce((k, [, b]) => k * smooth(Math.abs(f - b), 0, 2), 1);
  const k = noise * gain * ((base + step * 3) / 51) * notch * (1 - smooth(f, act.send, act.send + 3));
  x += k * (0.76 * sin(2.07 * t) + 0.46 * sin(0.713 * t + 0.38) + 0.19 * sin(2.83 * t - 0.3));
  y += k * (0.57 * sin(1.79 * t - 1.3) + 0.35 * sin(0.53 * t + 0.11) + 0.18 * sin(2.78 * t));
  roll += k * 0.00048 * (0.77 * sin(1.17 * t - 0.36) + 0.47 * sin(0.57 * t + 0.5));
  zoom += k * 0.00033 * (sin(0.92 * t) + 0.46 * sin(2.18 * t));
  if (f >= act.send) {
    const impulse = kickTrack((f - act.send) / 30).x * norm * gain;
    x += 25 * impulse;
    y += 14 * impulse;
    zoom += 0.086 * impulse;
    roll += 0.028 * impulse;
  }
  return { x, y, roll, zoom };
}
function lightDetents(c, f, x, top, p = {}) {
  const level = load(f);
  if (level <= 0) return;
  spill(c, top, x, 626, 268, 16, level);
  for (const [j, [, b]] of stops.entries()) {
    const age = f - b;
    if (age < 0 || age >= 16 + 3 * j) continue;
    c.save();
    c.translate(rail.x + rail.step * (j + 1), rail.y);
    c.globalCompositeOperation = 'lighter';
    const { key, initial, min, max } = rings[j];
    flare(c, age + 0.72, j, Math.max(min, Math.min(max, p[key] ?? initial)) / 100);
    c.restore();
  }
  if (f >= ultraFrame) {
    c.save();
    c.translate(x, rail.y);
    c.globalCompositeOperation = 'lighter';
    ventRings(c, f - ultraFrame);
    ultraJet(c, f - ultraFrame, rail.infinityX - x);
    c.restore();
  }
}
function boil(c, t, power) {
  if (power < 0.01) return;
  c.save();
  c.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 87; i++) {
    const period = 11 + Math.floor(14 * seed(5 + i)),
      v = (t + period * seed(i + 300)) / period;
    const a = v - Math.floor(v),
      j = 13 * i + Math.floor(v);
    const h = power * (24 + 75 * seed(j + 57)),
      dy = -5 - h * (a * 0.58 + 0.42 * a * a);
    const x = 637 + 238 * seed(j + 41) + 0.33 * h * a + 9 * a * sin(a * 6 + i);
    const energy = power * (1 - a * a) * (0.54 + 0.65 * seed(j + 88));
    if (i % 4 === 1) {
      character(c, x, dy, (7 + 9 * seed(i + 23)) * (1 - 0.25 * a), i + Math.floor(v) + 1000, energy);
      if (i % 3 === 0) character(c, x - 2, dy + 10, 8, i + 6, energy * 0.59);
    } else {
      const len = (2 + 10 * seed(i + 12)) * energy;
      if (len > 0.2)
        line(c, x, dy, x - len * 0.39, dy + len, i % 3 ? '#57c3ffae' : '#bdeeffbf', 0.26 + 0.6 * energy);
    }
  }
  c.restore();
}
function chargeRim(c, f, top = 805) {
  if (f < stops[0][1] - 2 || f >= act.closeLevel) return;
  const t = f - ultraFrame;
  c.save();
  const k = load(f),
    idx = stops.findLastIndex(([, at]) => f >= at - 2);
  const focus = rail.x + rail.step * (idx + 1);
  const fired = tick(f, stops[idx][1]);
  const crest = smooth(t, -1, 1) * (1 - smooth(t, 3, 10));
  const heat = k + 0.18 * fired + 0.07 * k * sin(t * 0.7) + 0.14 * smooth(t, -1, 3) + 0.28 * crest;
  c.translate(0, top);
  field(
    c,
    1.34 * t,
    641,
    878,
    focus,
    (q) => heat * mix(0.2 + 0.53 * k, 1, 1 - smooth(Math.abs(q - focus), 20, 90 + 60 * k)),
    k,
  );
  boil(c, t, k * k);
  if (t >= 0) {
    c.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 7; i++) {
      const p = seed(5 + i) * 1.74 + t * 0.085,
        a = p - Math.floor(p);
      const x = 648 + 32 * i + 9 * sin(0.43 * t + i);
      const power = (0.56 + 0.4 * crest) * (0.88 + 0.27 * sin(t * 0.53 + 2 * i));
      c.save();
      c.translate(x, -4 - a * 13);
      c.scale(1, 0.44);
      glow(c, 0, 0, 39 * power, '#1361ff95');
      c.restore();
      prism(c, x, -2 - a * 7, 79 * power, 9.5 * power);
    }
  }
  c.restore();
}
function sendFlash(c, f) {
  const t = f - act.send;
  if (t < 0) ignition(c, t);
}
export { chargeRim, lightDetents, recoil, sendFlash };
