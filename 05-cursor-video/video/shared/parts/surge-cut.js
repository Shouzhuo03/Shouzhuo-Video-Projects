function surgeCut({
  glide = 1.45,
  surge = 0.24,
  power = 2.45,
  entryDistance = 0.78,
  glideDistance = 0.44,
  surgeDistance = 1.95 * 0.85,
  tail = 0.58,
  brake = 3.2,
  cruise = 0.11,
  blurGain = 1.25,
} = {}) {
  const positive = [glide, surge, entryDistance, glideDistance, surgeDistance, tail, power, brake, cruise];
  if (
    !positive.every((x) => Number.isFinite(x) && x > 0) ||
    power <= 1 ||
    brake <= 1 ||
    !Number.isFinite(blurGain) ||
    blurGain < 0
  )
    throw RangeError('时长、位移和巡航速度应为正数，两个指数需大于 1');
  const enter = Math.min(0.42, glide * 0.3),
    pre = 0.03;
  const base = glideDistance / glide,
    cut = glide + surge;
  const peak = (surgeDistance * power) / surge,
    cutSpeed = base + peak;
  const adjusted = entryDistance * (enter / (enter + pre)) ** 3;
  const cutDistance = adjusted + cut * base + surgeDistance;
  if (!Number.isFinite(cutSpeed + cutDistance + cut) || cruise > cutSpeed)
    throw RangeError('巡航速度高于切点速度或数值过大');
  const blur = (kick, v) => Math.min(0.42, (0.075 * kick + 0.022 * v) * blurGain);
  function sample(t) {
    if (!Number.isFinite(t)) throw RangeError('时间必须有限');
    if (t < 0) return { distance: 0, speed: 0, blur: 0, phase: 'wait' };
    if (t < cut) {
      const r = Math.max(0, 1 - t / enter),
        u = Math.max(0, (t - glide) / surge);
      const speed = base + (3 * adjusted * r * r) / enter + peak * u ** (power - 1);
      const distance = adjusted * (1 - r ** 3) + t * base + surgeDistance * u ** power;
      return {
        distance,
        speed,
        blur: blur(((r * enter) / (enter + pre)) ** 2, peak * u ** (power - 1)),
        phase: t < enter ? 'enter' : t < glide ? 'glide' : 'surge',
      };
    }
    const age = t - cut,
      remain = Math.max(0, 1 - age / tail);
    const excess = cutSpeed - cruise;
    const distance =
      cutDistance + age * cruise + ((excess * tail) / (brake + 1)) * (1 - remain ** (brake + 1));
    return {
      distance,
      speed: cruise + excess * remain ** brake,
      blur: blur(0, peak * remain ** brake),
      phase: age < tail ? 'brake' : 'cruise',
    };
  }
  return { cut, cutSpeed, cutDistance, enter, sample, next: (age) => sample(cut + age) };
}
export { surgeCut };
