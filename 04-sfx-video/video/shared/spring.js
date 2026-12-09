export function simulateSpringTrack({
  durationSec,
  stepHz = 240,
  stiffness = 180,
  damping = 19,
  initial = { x: 0, y: 0, z: 0 },
  targetAt,
}) {
  const dt = 1 / stepHz;
  const totalSteps = Math.ceil(durationSec * stepHz) + 4;
  const xs = new Float64Array(totalSteps);
  const ys = new Float64Array(totalSteps);
  const zs = new Float64Array(totalSteps);
  const vxs = new Float64Array(totalSteps);
  const vys = new Float64Array(totalSteps);
  const vzs = new Float64Array(totalSteps);

  let x = initial.x;
  let y = initial.y;
  let z = initial.z;
  let vx = 0;
  let vy = 0;
  let vz = 0;

  for (let i = 0; i < totalSteps; i += 1) {
    const t = i * dt;
    xs[i] = x;
    ys[i] = y;
    zs[i] = z;
    vxs[i] = vx;
    vys[i] = vy;
    vzs[i] = vz;

    const tgt = targetAt(t);
    const k = tgt.stiffness ?? stiffness;
    const c = tgt.damping ?? damping;

    const ax1 = k * (tgt.x - x) - c * vx;
    const ay1 = k * (tgt.y - y) - c * vy;
    const az1 = k * (tgt.z - z) - c * vz;

    const xm = x + vx * dt * 0.5;
    const ym = y + vy * dt * 0.5;
    const zm = z + vz * dt * 0.5;
    const vxm = vx + ax1 * dt * 0.5;
    const vym = vy + ay1 * dt * 0.5;
    const vzm = vz + az1 * dt * 0.5;

    const tgtMid = targetAt(t + dt * 0.5);
    const km = tgtMid.stiffness ?? stiffness;
    const cm = tgtMid.damping ?? damping;
    const ax2 = km * (tgtMid.x - xm) - cm * vxm;
    const ay2 = km * (tgtMid.y - ym) - cm * vym;
    const az2 = km * (tgtMid.z - zm) - cm * vzm;

    x += vxm * dt;
    y += vym * dt;
    z += vzm * dt;
    vx += ax2 * dt;
    vy += ay2 * dt;
    vz += az2 * dt;
  }

  function sample(tSec) {
    const f = Math.max(0, Math.min(totalSteps - 1.0001, tSec * stepHz));
    const i0 = Math.floor(f);
    const i1 = i0 + 1;
    const a = f - i0;
    const lerp = (arr) => arr[i0] + (arr[i1] - arr[i0]) * a;
    return {
      x: lerp(xs),
      y: lerp(ys),
      z: lerp(zs),
      vx: lerp(vxs),
      vy: lerp(vys),
      vz: lerp(vzs),
    };
  }

  return { sample };
}
