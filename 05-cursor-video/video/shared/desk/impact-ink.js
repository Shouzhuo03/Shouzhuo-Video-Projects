import { glow, gradient, mix, smooth, ramp } from './core.js';
import { prism, seed } from './charge-fire.js';
import { rail } from './handles.js';
import { act } from './edit.js';
import { stops, ultraFrame } from './level-controls.js';
const tau = 2 * Math.PI;
const { sin, cos, floor } = Math;
const fract = (t) => t - floor(t);
function nib(c, a, inner, outer, width, color, bend = 0) {
  const x = cos(a),
    y = sin(a);
  const r = outer * 0.76 + inner * 0.24;
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(x * inner, y * inner);
  c.lineTo(x * r - y * (bend + width), y * r + x * (bend + width));
  c.lineTo(x * outer - y * bend, y * outer + x * bend);
  c.lineTo(x * r - y * (bend - width * 0.57), y * r + x * (bend - width * 0.57));
  c.closePath();
  c.fill();
}
function fracture(c, id, x, y, dx, dy, h, w) {
  const p = new Path2D(),
    s = Math.hypot(dx, dy);
  const rnd = (x) => seed(id * 751 + x + 1478) - 0.5;
  const point = (u, off) => [x + u * dx - (dy * off) / s, y + u * dy + (dx * off) / s];
  const n = 6;
  p.moveTo(x, y);
  let prev = 0,
    d = 0;
  for (let i = 1; i <= n; i++) {
    const u = i === n ? 1 : (i + rnd(i) * 0.59) / n;
    const bend = i === n ? 0 : (rnd(i + 11) * 1.72 + 0.55 * sin(i * 1.1 + id)) * h;
    const half = 0.45 + 0.45 * rnd(i + 22);
    const h1 = mix(prev, u, half),
      h2 = h1 + 0.039 * rnd(i + 36);
    const tooth = mix(d, bend, half) + rnd(i + 67) * 0.79 * h;
    p.lineTo(...point(h1, tooth));
    p.lineTo(...point(h2, tooth + 0.72 * h * rnd(i + 92)));
    p.lineTo(...point(u, bend));
    if (i === 1 || i === 4) {
      const dir = i === 1 ? 1 : -1;
      const len = dir * h * (0.88 + rnd(i + 48));
      p.lineTo(...point(u + 0.067, bend + len * 0.79));
      p.lineTo(...point(u + 0.1, bend + len * 0.6));
      p.lineTo(...point(u + 0.194, bend + len * 1.43));
      p.moveTo(...point(u, bend));
    }
    prev = u;
    d = bend;
  }
  for (const [width, tone] of [
    [8.5, '#132cff3b'],
    [3.2, '#0d67ff7b'],
    [1.65, '#27bfffda'],
    [0.64, '#dcffff'],
  ]) {
    c.strokeStyle = tone;
    c.lineWidth = w * width;
    c.stroke(p);
  }
}
function atmosphere(c, f, view) {
  const j = stops.findLastIndex(([, b]) => f >= b);
  if (j < 0 || f >= act.send + 2) return;
  const [x, y, z, roll] = view;
  const t = f - ultraFrame,
    age = f - stops[j][1];
  const impulse = 1 - smooth(age, 1, 10 + j * 2);
  const energy = [0.045, 0.17, 0.43, 1][j];
  const n = energy * (0.87 + 0.13 * sin(0.46 * t) + 0.45 * impulse);
  c.save();
  c.translate(x, y);
  c.rotate(-roll);
  c.scale(1 / z, 1 / z);
  c.save();
  c.scale(1, 0.75);
  const shade = c.createRadialGradient(30 + 212 * energy, 18 + 97 * energy, 506, 185, 100, 1120);
  shade.addColorStop(0, 'rgba(1,4,22,0)');
  shade.addColorStop(0.59, 'rgba(0,10,36,' + Math.min(0.5, 0.295 * n) + ')');
  shade.addColorStop(1, 'rgba(0,4,26,' + Math.min(0.96, 0.85 * n) + ')');
  c.fillStyle = shade;
  c.fillRect(-1040, -1040, 2080, 2080);
  c.restore();
  const amt = Math.floor(22 + energy * 144);
  const aim = smooth(f, act.drift + 11, act.aim);
  const dx = mix((rail.x + (j + 1) * rail.step - x) * z, (1007 - x) * z, aim * 0.72);
  const dy = mix((rail.y - y) * z, (939 - y) * z, aim * 0.72);
  for (let i = 0; i < amt; i++) {
    const clock = seed(i + 251) + t * (0.052 + 0.064 * seed(51 + i)),
      u = fract(clock);
    const id = i * 37 + floor(clock) + 885;
    const top = i % 3 === 0;
    const X = top ? 1760 * seed(id) - 880 : (i % 2 ? 1 : -1) * (742 + 89 * seed(id + 13));
    const Y = top ? (i % 4 ? 584 : -584) : 1240 * seed(id + 10) - 620;
    if (X > 325 && Y > 53) continue;
    const a = Math.atan2(Y - dy, X - dx),
      d = Math.hypot(X - dx, Y - dy);
    const outer = d + 15 - 92 * u,
      inner = outer - (62 + 142 * seed(i + 6)) * n * (1.38 - 0.89 * u);
    if (inner < 168) continue;
    const width = (0.36 + 3.8 * seed(id + 5) ** 3) * n;
    const color =
      i % 11 === 0 ? '#77b4ff8a' : i % 7 === 0 ? '#2869ffc1' : i % 5 === 0 ? '#435ec36c' : '#000314bb';
    c.save();
    c.translate(dx, dy);
    nib(c, a, inner, outer + 91, width, color);
    if (i % 7 === 0) nib(c, a + 0.006, inner + 44, outer + 160, width * 0.36, '#99dcff87');
    c.restore();
  }
  c.restore();
  if (j < 1) return;
  c.save();
  c.globalCompositeOperation = 'lighter';
  c.lineJoin = 'bevel';
  const top = 805 - 28 * smooth(t, -2, 3);
  const id = floor(f / 2);
  if (impulse > 0.03 && age < (j === 3 ? 8 : 5)) {
    const x = rail.x + rail.step * (j + 1);
    fracture(c, id, x - 4, rail.y + 10, -41 - j * 21, 9, 4 + j, impulse * (0.41 + j * 0.26));
  }
  if (j === 3) {
    const wake = fract((t + 5) / 14);
    const mid = 653 + 160 * wake;
    if (wake < 0.78)
      fracture(
        c,
        id + 24,
        mid,
        top - 0.7,
        40 + seed(id) * 29,
        -4 - 18 * seed(id + 83),
        7,
        1.02 - 0.5 * wake,
      );
    const pulse = fract((t + 1) / 17);
    if (pulse < 0.48) fracture(c, id + 8, 842, 874, 50 + 28 * seed(id + 33), -40, 6.9, 1.12 - 0.72 * pulse);
    if (t > 9 && pulse > 0.59) fracture(c, id + 44, 884, 897, 67 + 31 * seed(id + 16), 10, 3.7, 0.73);
  }
  c.restore();
}
function star(c, clock, r, spikes, gain, pigment) {
  c.beginPath();
  for (let j = 0; j < spikes * 2; j++) {
    const i = floor(j / 2),
      a = (tau * (j + seed(i + 18) * 0.87)) / (spikes * 2) + 0.016 * clock;
    const u = seed(i + clock * 137);
    const h = r * (j % 2 ? 0.66 + 0.28 * u : 1 + gain * (0.16 + u * u * 0.83));
    c.lineTo(h * cos(a), h * sin(a));
    if (j % 2 === 0 && i % 3 === 0) {
      c.lineTo(0.69 * h * cos(a + 0.019), 0.69 * h * sin(a + 0.019));
      c.lineTo(0.77 * h * cos(a + 0.024), 0.77 * h * sin(a + 0.024));
    }
  }
  c.closePath();
  c.fillStyle = pigment;
  c.fill();
}
function cross(c, size, w, color) {
  c.fillStyle = color;
  c.beginPath();
  for (let j = 0; j < 4; j++) {
    const a = j * 0.5 * Math.PI,
      x = cos(a),
      y = sin(a);
    const l = size * (j % 2 ? 0.69 : 1);
    c.lineTo(x * l, y * l);
    c.bezierCurveTo(
      x * w * 2.45 - y * w * 0.25,
      y * w * 2.45 + x * w * 0.25,
      x * w * 0.25 - y * w * 2.45,
      y * w * 0.25 + x * w * 2.45,
      -y * size * (j % 2 ? 1 : 0.69),
      x * size * (j % 2 ? 1 : 0.69),
    );
  }
  c.closePath();
  c.fill();
}
function shock(c, r, t, weight, ink) {
  c.save();
  c.rotate(-0.63);
  c.scale(1, 0.81);
  for (let i = 0; i < 11; i++) {
    const a = (tau * i) / 11 + 0.09 * t + 0.17 * seed(i + 71),
      span = 0.62 * seed(i + 39) + 0.2;
    const width = (0.37 + 0.75 * seed(i + 6)) * weight;
    for (let j = 0; j < 4; j++) {
      c.beginPath();
      const R = r * (0.972 + 0.071 * seed(i * 4 + j + 30));
      for (let h = 0; h <= 24; h++) {
        const u = h / 24,
          k = a + u * span;
        const rad = R + width * 0.84 * sin(u * Math.PI);
        c.lineTo(cos(k) * rad, sin(k) * rad);
      }
      for (let h = 24; h >= 0; h--) {
        const u = h / 24,
          k = a + u * span;
        const rad = R - width * sin(u * Math.PI) * (j === 0 ? 0.78 : 0.11);
        c.lineTo(cos(k) * rad, sin(k) * rad);
      }
      c.closePath();
      c.fillStyle = ink;
      c.fill();
    }
  }
  c.restore();
}
function releaseInk(c, t) {
  c.save();
  c.translate(1007, 939);
  c.lineJoin = 'bevel';
  if (t < 2) {
    c.globalCompositeOperation = 'lighter';
    const k = t === 0 ? 0.68 : 1;
    for (let i = 0; i < 34; i++) {
      const a = (i * tau) / 34 + 0.068 * seed(i + 48);
      const radius = (26 + 135 * seed(i + 8) ** 2) * k;
      nib(c, a, 6, radius, 0.11 + 1.05 * seed(i + 42), '#76bcffb2');
    }
    glow(c, 0, 0, 51 * k, '#216dffce');
    c.rotate(-0.12);
    cross(c, 87 * k, 1.32, '#ebfcff');
    prism(c, 0, 0, 146 * k, 19);
    c.restore();
    return;
  }
  if (t === 2) {
    c.fillStyle = '#02071b';
    c.fillRect(-670, -560, 1340, 1120);
    for (let i = 0; i < 97; i++) {
      const a = tau * seed(745 + i);
      nib(
        c,
        a,
        22 + 152 * seed(48 + i),
        570,
        1 + 6 * seed(85 + i) ** 3,
        i % 5 ? '#0b2775' : '#5899fff0',
        3,
      );
    }
    c.rotate(-0.19);
    shock(c, 64, 2, 1.45, '#5b83ff');
    shock(c, 55, 2, 2.15, '#e6fbff');
    star(c, 0, 18, 24, 1.54, '#55bcff');
    cross(c, 145, 2.5, '#76bfff');
    cross(c, 133, 1.4, '#ffffff');
    star(c, 0, 11, 22, 2, '#fff');
    c.restore();
    return;
  }
  const s = t - 3,
    u = ramp(s, 0, 8);
  const r = 16 + 20 * s + 3.2 * s * s;
  const hue = gradient(c, -325, -279, 54, 44, '#040922', '#092788', '#086af5', '#50bfff', '#f6ffff');
  c.fillStyle = hue;
  c.fillRect(-680, -580, 1360, 1160);
  for (let j = 0; j < 138; j++) {
    const a = seed(j + 468) * tau,
      g = seed(37 + j);
    const h = (r * 0.81 + 84 * seed(j + 73)) * (1 + 1.14 * seed(190 + j));
    const tone = ['#080f31', '#0c2170', '#0a53c7', '#4697ff', '#a6fdff', '#ffffff'][j % 6];
    nib(c, a + 0.007 * s, h, 613, (g ** 3 * 18 + 0.79) * (1 - u * 0.51), tone, 21 * seed(j + 487));
  }
  star(c, s, r * 1.7, 61, 0.87, '#0c42d9');
  star(c, s, r * 1.49, 41, 1.37, '#1e93ff');
  star(c, s, r * 1.35, 52, 0.96, '#72eaff');
  star(c, s, r * 1.16, 35, 0.65, '#e4ffff');
  for (let j = 0; j < 5; j++) {
    const a = 0.6 * j + 2.71 + 0.11 * sin(j * 61 + s * 0.22);
    fracture(c, j + 72 * s, 0, 0, 472 * cos(a), 472 * sin(a), 12 + seed(j + 76) * 15, 1.46);
  }
  shock(c, 52 + 2.47 * r, s, 5.6 + u * 3, '#002496');
  shock(c, 45 + 2.45 * r, s, 3.7 + u * 3, '#c2ffff');
  shock(c, 1.87 * r, s + 1, 1.21, '#fff');
  c.save();
  c.globalCompositeOperation = 'lighter';
  glow(c, 0, 0, r * 1.88, '#48cdffb8');
  c.rotate(-0.19);
  cross(c, 326 + 144 * u, 3 + 4 * u, '#edfaff');
  c.restore();
  star(c, s, 0.96 * r, 74, 0.73, '#fcffff');
  for (let j = 0; j < 113; j++) {
    const a = tau * seed(j + 701);
    const v = r * (0.89 + 0.91 * seed(j + 329)) + ((0.9 * s * j) % 25);
    if (v > 567) continue;
    const len = (13 + 116 * seed(j + 48)) * (0.6 + u);
    nib(c, a, v, v + len, 0.21 + 3 * seed(j + 24), j % 5 ? '#fcffff' : '#196ddd', 0.014 * v);
    if (j % 4 === 0) nib(c, a + 0.007, v + 13, v + 0.73 * len, 0.61, '#fff');
  }
  c.restore();
}
export { atmosphere, cross, fracture, nib, releaseInk, shock, star };
