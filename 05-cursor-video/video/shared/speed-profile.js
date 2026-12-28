import { createCubicBezier } from './cursor/engine/bezier.js';
const axes = ['X1', 'Y1', 'X2', 'Y2'];
const linear = [0.33, 0.33, 0.67, 0.67];
const handleKeys = (name) => axes.map((axis) => name + axis);
const unit = (n) => Math.max(0, Math.min(1, n));
const straight = { flat: true, progress: unit, speed: () => 1 };
function speedProfile(values = linear) {
  const [x, y, u, v] = values.map(unit);
  if (x === y && u === v) return straight;
  return { ...createCubicBezier(x, y, u, v), flat: false };
}
export { axes, handleKeys, linear, speedProfile, unit };
