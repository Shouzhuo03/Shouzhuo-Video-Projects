const W = 1440,
  H = 1080,
  BOX = { w: 1048, h: 520, r: 30 },
  fps = 30;
const rad = Math.PI / 180,
  tau = 2 * Math.PI;
const mix = (a, b, u) => a + (b - a) * u;
const clamp = (u) => Math.max(0, Math.min(1, u));
const ramp = (t, a, b) => clamp((t - a) / (b - a));
function ease(t, a, b) {
  const u = ramp(t, a, b);
  return u * u * (3 - 2 * u);
}
function random(seed = 3) {
  let a = seed | 0;
  return () => {
    a = (Math.imul(a, 1664525) + 1013904223) | 0;
    return (a >>> 0) / 4294967296;
  };
}
function tile(w, h, d = 1, paint) {
  const el = document.createElement('canvas');
  el.width = Math.round(w * d);
  el.height = Math.round(h * d);
  const c = el.getContext('2d');
  c.scale(el.width / w, el.height / h);
  if (paint) paint(c, w, h);
  return el;
}
function gradient(c, x, y, X, Y, stops) {
  return colours(c.createLinearGradient(x, y, X, Y), stops);
}
function colours(g, stops) {
  stops.forEach((v, i) =>
    Array.isArray(v) ? g.addColorStop(...v) : g.addColorStop(i / (stops.length - 1), v),
  );
  return g;
}
function pill(c, x, y, w, h, r, fill) {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  c.fillStyle = fill;
  c.fill();
}
export { BOX, H, W, clamp, colours, ease, fps, gradient, mix, pill, rad, ramp, random, tau, tile };
