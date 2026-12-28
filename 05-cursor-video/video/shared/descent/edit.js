import { speedProfile } from './rates.js';
const cues = [
  ['storm', 44, 30, 68],
  ['breach', 8, 6, 16],
  ['fall', 50, 36, 78],
  ['pass', 10, 7, 18],
  ['arc', 26, 20, 44],
  ['lock', 10, 7, 18],
  ['impact', 18, 13, 28],
  ['hold', 40, 30, 96],
];
function timeline(params) {
  let origin = 0,
    frames = 0;
  const spans = cues.map(([id, length, min, max]) => {
    const base = origin,
      start = frames;
    origin += length;
    frames += Math.min(max, Math.max(min, Math.round(params[id + 'Frames'] ?? length)));
    const warp = speedProfile(params[id + 'Early'], params[id + 'Late']);
    return { base, start, end: frames, length, warp };
  });
  function source(f) {
    if (f <= 0) return f;
    if (f >= frames) return origin + f - frames;
    const { base, start, end, length, warp } = spans.find((s) => f < s.end);
    if (warp.flat && end - start === length) return base + f - start;
    return base + length * warp.progress((f - start) / (end - start));
  }
  return { frames, source };
}
export { timeline };
