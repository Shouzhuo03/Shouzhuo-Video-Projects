function check(flag) {
  if (!flag) throw RangeError('检查事件、时间、方向、弹簧稳定性和采样范围');
}
function vec3(v) {
  check(Array.isArray(v) && (v.length === 2 || v.length === 3) && v.every(Number.isFinite));
  return [v[0], v[1], v[2] ?? 0];
}
function bakeImpacts({
  hits,
  duration,
  hz = 240,
  position = [295, 21.5],
  rotation = [240, 18],
  maxSpeed = [2.6, 2.2],
}) {
  check(
    Array.isArray(hits) &&
      Number.isFinite(duration) &&
      duration > 0 &&
      Number.isInteger(hz) &&
      hz >= 60 &&
      hz <= 4800 &&
      duration * hz <= 2e6,
  );
  for (const pair of [position, rotation, maxSpeed])
    check(Array.isArray(pair) && pair.length === 2 && pair.every((n) => Number.isFinite(n) && n > 0));
  for (const [k, c] of [position, rotation])
    check(Math.sqrt(k) / hz < 0.5 && c / hz < 0.8 && (k * k) / (4 * hz ** 3) < c);
  const n = Math.ceil(duration * hz) + 1,
    steps = new Map(),
    dt = 1 / hz;
  const track = new Float64Array(6 * n),
    pose = new Float64Array(6),
    velocity = new Float64Array(6);
  for (const { at, dir, gain = 1 } of hits) {
    check(
      Number.isFinite(at) && at >= 0 && at <= duration && Number.isFinite(gain) && gain >= 0 && gain <= 1e6,
    );
    const v = vec3(dir),
      length = Math.hypot(...v);
    check(Number.isFinite(length) && length > 1e-12);
    if (gain === 0) continue;
    const [x, y, z] = v.map((q) => q / length);
    const impulse = [1.15 * x, 0.85 * y, 0.55 * z - 0.18, -0.42 * y, 0.72 * x, -0.34 * x];
    const j = Math.ceil(at * hz - 1e-9);
    if (!steps.has(j)) steps.set(j, new Float64Array(6));
    const dv = steps.get(j);
    for (let i = 0; i < 6; i++) dv[i] += impulse[i] * gain;
  }
  for (let j = 0; j < n; j++) {
    const impulse = steps.get(j);
    for (let i = 0; i < 6; i++) {
      const [k, c] = i < 3 ? position : rotation,
        cap = maxSpeed[i < 3 ? 0 : 1];
      const x = pose[i],
        v = impulse ? cap * Math.tanh((velocity[i] + impulse[i]) / cap) : velocity[i];
      track[6 * j + i] = x;
      const xm = x + 0.5 * dt * v,
        vm = v - 0.5 * dt * (k * x + c * v);
      pose[i] = x + dt * vm;
      velocity[i] = v - dt * (k * xm + c * vm);
    }
  }
  return function sample(t) {
    check(Number.isFinite(t));
    const f = Math.min(duration, Math.max(t, 0)) * hz,
      j = Math.floor(f),
      k = Math.min(j + 1, n - 1);
    const read = (i) => track[j * 6 + i] + (track[k * 6 + i] - track[j * 6 + i]) * (f - j);
    return { x: read(0), y: read(1), z: read(2), rx: read(3), ry: read(4), rz: read(5) };
  };
}
export { bakeImpacts };
