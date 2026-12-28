import { cut, frameAt, reverse } from './flight.js';
import { ease, rad } from './stage.js';
function shutter(s, step) {
  const { f } = s;
  if (f < cut || f > 122 || (f >= 59 && f <= 104)) return null;
  const exposure =
    0.24 * Math.min(1.6, step) * (1 - ease(f, 53, 59) + ease(f, 104, 109) * (1 - ease(f, 114, 122)));
  const a = frameAt(Math.max(f - 0.23, f < reverse ? cut : reverse));
  const b = frameAt(f < reverse ? Math.min(f + 0.23, reverse - 1e-5) : f + 0.23);
  const k = exposure / (b.f - a.f);
  const rate = (p, q) => [
    (q.x - p.x) * k,
    (q.y - p.y) * k,
    Math.log(q.s / p.s) * k,
    (q.rz - p.rz) * rad * k,
  ];
  return {
    centres: [s.card.x, s.card.y, s.arrow.x, s.arrow.y],
    paper: rate(a.card, b.card),
    cursor: rate(a.arrow, b.arrow),
  };
}
export { shutter };
