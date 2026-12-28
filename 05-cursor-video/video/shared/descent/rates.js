const rateMin = 0.6,
  rateMax = 1.4;
const bound = (v) => Math.min(rateMax, Math.max(rateMin, v));
function speedProfile(early = 1, late = 1) {
  const a = bound(early),
    b = bound(late);
  const v = [1, a, 3 - a - b, b, 1];
  const dist = [0];
  for (let i = 0; i < 4; i++) dist.push(dist[i] + (v[i] + v[i + 1]) / 8);
  const flat = a === 1 && b === 1;
  function speed(u) {
    if (flat || u <= 0 || u >= 1) return 1;
    const i = Math.floor(u * 4);
    return v[i] + ((v[i + 1] - v[i]) * (1 - Math.cos(Math.PI * (u * 4 - i)))) / 2;
  }
  function progress(u) {
    if (flat || u <= 0 || u >= 1) return u;
    const i = Math.floor(u * 4),
      t = u * 4 - i;
    return dist[i] + (v[i] * t + ((v[i + 1] - v[i]) * (t - Math.sin(t * Math.PI) / Math.PI)) / 2) / 4;
  }
  return { speed, progress, flat };
}
export { rateMax, rateMin, speedProfile };
