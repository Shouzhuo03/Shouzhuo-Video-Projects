import { speedProfile, handleKeys, linear } from '../speed-profile.js';
import { stops, ultraFrame, levelDefaults } from './level-controls.js';
import { CURSOR_CURVES } from '../cursor/engine/cursor-rig.js';
const request = '帮我把刚刚的这些动效 打包成一个Skill吧';
const command = '给我打包成Skill！';
const runway = 15;
const act = {
  desk: 190 + runway,
  upperFolder: 211 + runway,
  evade: 215 + runway,
  brace: 219 + runway,
  pass: 222 + runway,
  orbit: 253,
  locate: 270,
  focus: 279,
  query: 292,
  finish: 361,
  say: 373,
  answer: 384,
  arrive: 390,
  answerEnd: 402,
  return: 414,
  rally: 424,
  ready: 433,
  begin: 443,
  commit: 464,
  travel: 470,
  settings: 493,
  grip: stops[0][0] - 2,
  orange: stops[2][0] - 6,
  green: stops[3][0] - 10,
  release: ultraFrame + 12,
  drift: ultraFrame + 14,
  aim: ultraFrame + 65,
  send: ultraFrame + 69,
  closeLevel: ultraFrame + 71,
  exit: ultraFrame + 71,
};
const modelTip = { x: 757, y: 941 };
const messages = [
  [act.focus, act.query, act.finish, act.say, request],
  [act.ready, act.begin, act.commit, act.exit, command],
];
const glass = { edge: 1440, arrow: 26 * 1.6, reference: 1.6, pitch: 4.36 };
const seam = {
  x: 1601,
  y: 660,
  tips: [
    [1480, 659, -56],
    [1558, 613, -56],
    [1560, 706, -58],
  ],
};
const magnification = (p) => glass.pitch * ((p?.pointer ?? glass.reference) / glass.reference);
Object.assign(act, {
  shape: 12,
  color: 78,
  together: 146,
  weave: 181,
  firstUp: act.focus + ((act.query - act.focus) * 4) / 18,
  secondUp: act.ready + ((act.begin - act.ready) * 4) / 18,
  standardStart: stops[0][0],
  standardEnd: stops[0][1],
  highStart: stops[1][0],
  highEnd: stops[1][1],
  maxStart: stops[2][0],
  maxEnd: stops[2][1],
  ultraStart: stops[3][0],
  ultraEnd: ultraFrame,
});
const beats = [
  ['shape', 12, 'nativeFrames', 8, 28],
  ['color', 66, 'shapeFrames', 40, 110],
  ['together', 68, 'colorFrames', 45, 115],
  ['weave', 35, 'lineFrames', 24, 65],
  ['desk', 24, 'weaveFrames', 18, 52],
  ['pass', 32, 'enterFrames', 24, 60],
  ['orbit', 35, 'approachFrames', 26, 66],
  ['locate', 54, 'orbitFrames', 40, 96],
  ['focus', 44, 'dropFrames', 30, 84],
  ['firstUp', 4],
  ['query', 14, 'releaseFrames', 10, 32],
  ['say', 81, 'typeFrames', 71, 126],
  ['arrive', 31, 'riseFrames', 18, 66],
  ['return', 29, 'readFrames', 18, 58],
  ['ready', 32, 'returnFrames', 20, 66],
  ['secondUp', 4],
  ['begin', 14, 'relaunchFrames', 10, 32],
  ['travel', 35, 'retypeFrames', 29, 72],
  ['settings', 39, 'modelFrames', 26, 75],
  ['grip', 25, 'gripFrames', 16, 54],
  ['standardStart', 2],
  ['standardEnd', 15, 'standardFrames', 10, 34, 0],
  ['highStart', 13, 'sweepFrames', 9, 28],
  ['highEnd', 12, 'highFrames', 8, 28, 1],
  ['maxStart', 43, 'braceFrames', 30, 74],
  ['maxEnd', 9, 'maxFrames', 6, 24, 2],
  ['ultraStart', 57, 'chargeFrames', 38, 90],
  ['ultraEnd', 7, 'ultraFrames', 5, 21, 3],
  ['release', act.release - ultraFrame, 'recoilFrames', 9, 28],
  ['drift', act.drift - act.release],
  ['aim', act.aim - act.drift, 'glideFrames', 30, 96],
  ['exit', act.exit - act.aim],
];
const byKey = new Map();
const timingDefaults = {};
for (const [, frames, key, , , stroke] of beats) {
  if (!key) continue;
  const handles = handleKeys(key.slice(0, -6));
  byKey.set(key, { handles, stroke });
  timingDefaults[key] = frames;
  handles.forEach((h, i) => {
    timingDefaults[h] = levelDefaults[h] ?? linear[i];
  });
}
function inverse(fn, value, steps = 34) {
  let lo = 0,
    hi = 1;
  for (let i = 0; i < steps; i++) {
    const mid = (lo + hi) / 2;
    if (fn(mid) < value) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}
const straight = speedProfile();
function timeline(p = {}) {
  const ranges = {},
    spans = [];
  let frames = 0;
  for (const [i, [id, length, key, min, max]] of beats.entries()) {
    const start = frames;
    frames += key ? Math.max(min, Math.min(max, Math.round(p[key] ?? length))) : length;
    const end = frames;
    if (key) ranges[key] = [start, end];
    const a = i ? act[beats[i - 1][0]] : 0,
      b = act[id];
    const ctrl = byKey.get(key);
    const curve =
      ctrl && ctrl.stroke == null
        ? speedProfile(ctrl.handles.map((k) => p[k] ?? timingDefaults[k]))
        : straight;
    const clock = (frame) =>
      curve.flat ? frame : start + (end - start) * curve.progress((frame - start) / (end - start));
    const pins =
      id === 'pass'
        ? [a, act.upperFolder, act.evade, act.brace, b]
        : id === 'maxStart'
          ? [a, act.orange, b]
          : id === 'ultraStart'
            ? [a, act.green, b]
            : [a, b];
    function pin(v) {
      const u = (v - a) / (b - a);
      const t = curve.flat || u === 0 || u === 1 ? u : inverse(curve.progress, u);
      return Math.round(start + (end - start) * t);
    }
    let cursor = start;
    for (let j = 1; j < pins.length; j++) {
      const lo = pins[j - 1],
        hi = pins[j],
        left = cursor;
      const minimum = id === 'pass' && j === 1 ? Math.min(14, Math.ceil((end - start) * 0.5)) : 1;
      const right = (cursor = Math.min(end - (pins.length - j - 1), Math.max(left + minimum, pin(hi))));
      const time = clock(left),
        duration = clock(right) - time;
      const rate = (length * (hi - lo)) / (b - a) / duration;
      spans.push({
        a: lo,
        b: hi,
        start: left,
        end: right,
        key,
        rate,
        in: 1,
        out: 1,
        clock,
        time,
        duration,
        flat: curve.flat,
      });
    }
  }
  for (let i = 1; i < spans.length; i++) {
    const prev = spans[i - 1],
      next = spans[i];
    if (next.a === act.desk) {
      prev.out = Math.min(2.5, 1 / prev.rate);
      next.in = Math.min(2.5, 1 / next.rate);
      continue;
    }
    if (next.a >= act.focus || !prev.key || !next.key || prev.rate === next.rate) continue;
    const v = (2 * prev.rate * next.rate) / (prev.rate + next.rate);
    prev.out = v / prev.rate;
    next.in = v / next.rate;
  }
  function phase(s, u) {
    if (u < 0.25) return u + (s.in - 1) * u * (1 - 4 * u) ** 2;
    if (u > 0.75) return u - (s.out - 1) * (1 - u) * (4 * u - 3) ** 2;
    return u;
  }
  function progress(s, frame) {
    return phase(s, (s.clock(frame) - s.time) / s.duration);
  }
  function source(frame) {
    if (frame <= 0) return frame;
    if (frame >= frames) return act.exit + frame - frames;
    const s = spans.find((k) => frame <= k.end);
    if (frame === s.end) return s.b;
    if (s.flat && s.in === 1 && s.out === 1 && s.b - s.a === s.duration) return s.a + (frame - s.start);
    return s.a + progress(s, frame) * (s.b - s.a);
  }
  function output(f) {
    if (f <= 0) return f;
    if (f >= act.exit) return frames + f - act.exit;
    const s = spans.find((k) => f <= k.b);
    if (f === s.b) return s.end;
    const q = (f - s.a) / (s.b - s.a);
    if (s.flat && (s.in === 1 || q >= 0.25) && (s.out === 1 || q <= 0.75))
      return s.start + q * (s.end - s.start);
    const u = s.flat
      ? inverse((t) => phase(s, t), q, 25)
      : inverse((t) => progress(s, s.start + t * (s.end - s.start)), q);
    return s.start + u * (s.end - s.start);
  }
  function dialogue(frame, f) {
    if (f >= act.query && f < act.say)
      return Math.min(act.say - 1e-6, act.query + frame - ranges.typeFrames[0]);
    if (f >= act.say && f < act.arrive) {
      const [a, b] = ranges.riseFrames;
      return act.say + ((act.arrive - act.say) * (frame - a)) / (b - a);
    }
    if (f >= act.arrive && f < act.return) {
      const t = frame - ranges.readFrames[0];
      return Math.min(act.return - 1e-6, act.arrive + (t * (act.return - act.arrive)) / 29);
    }
    if (f >= act.begin && f < act.travel) {
      const t = frame - ranges.retypeFrames[0];
      return t < 27
        ? act.begin + (t * (act.commit - act.begin)) / 27
        : Math.min(act.travel - 1e-6, act.commit + ((t - 27) * (act.travel - act.commit)) / 8);
    }
    return f;
  }
  return { source, output, ranges, frames, dialogue };
}
const nominal = timeline();
function trackFrame(f) {
  const t = nominal.output(f) - runway;
  if (t < 222 || t >= 355) return t;
  const [a, b] = t < 257 ? [222, 257] : t < 311 ? [257, 311] : [311, 355];
  const u = (t - a) / (b - a);
  const gate = Math.min(1, (t - 222) / 7);
  const weight = 0.14 * gate * gate * (3 - 2 * gate);
  return t + (b - a) * weight * (CURSOR_CURVES.strike.progress(u) - u);
}
export {
  act,
  command,
  glass,
  magnification,
  messages,
  modelTip,
  request,
  runway,
  seam,
  timeline,
  timingDefaults,
  trackFrame,
};
