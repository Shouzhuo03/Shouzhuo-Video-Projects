import { act } from '../../shared/desk/edit.js';
import { ultraFrame, stops } from '../../shared/desk/level-controls.js';
import { pressureAt } from '../../shared/desk/handles.js';
import { glow, gradient } from '../../shared/desk/core.js';
import { nib, fracture } from '../../shared/desk/impact-ink.js';
import { prism, seed } from '../../shared/desk/charge-fire.js';
import { mass, ease } from './motion.js';
import { trioAt } from './crew.js';
import { screenView } from '../../shared/desk/camera.js';
const { sin, cos, PI, floor } = Math;
const colors = [
  ['#53b9ff', '#1162ff', '#b2eaff'],
  ['#ff8942', '#ff5224', '#ffeab5'],
  ['#51eba3', '#00cb78', '#caffdf'],
];
function approach(c, f, i, at, p) {
  const t = f - at;
  if (t < -6 || t >= 5) return;
  const length = 4.6 * (1 - ease(t, 0, 5));
  const first = Math.min(f, at);
  const points = [];
  for (let j = 0; j <= 10; j++) {
    const tick = first - (length * j) / 10;
    const q = trioAt(tick, p, screenView(tick, p))[i];
    const pt = mass(q);
    if (j === 0) points.push(pt);
    else if (Math.hypot(pt.x - points.at(-1).x, pt.y - points.at(-1).y) > 1) points.push(pt);
  }
  if (points.length < 3) return;
  const a = points[0],
    b = points.at(-1),
    [edge, base, core] = colors[i];
  const force = ease(Math.hypot(b.x - a.x, b.y - a.y), 36, 226) * (1 - ease(t, 0, 5));
  if (force < 0.02) return;
  c.save();
  c.globalCompositeOperation = 'lighter';
  const stroke = (offset, w, tone) => {
    const l = [],
      r = [];
    points.forEach(({ x, y }, j) => {
      const prev = points[Math.max(0, j - 1)],
        next = points[Math.min(j + 1, points.length - 1)];
      const angle = Math.atan2(next.y - prev.y, next.x - prev.x);
      const s = sin(angle),
        d = cos(angle),
        u = j / (points.length - 1);
      const radius = w * force * (1 - u) ** 1.3,
        mid = offset * (1 - 0.66 * u);
      l.push([x - s * (mid - radius), y + d * (mid - radius)]);
      r.push([x - s * (mid + radius), y + d * (mid + radius)]);
    });
    c.fillStyle = gradient(c, a.x, a.y, b.x, b.y, tone, tone.slice(0, 7) + '61', tone.slice(0, 7) + '00');
    c.beginPath();
    for (const pt of [...l, ...r.reverse()]) c.lineTo(...pt);
    c.fill();
  };
  stroke(0, 43, base + '86');
  stroke(0, 19, edge + 'c2');
  stroke(2, 5, core + 'ef');
  stroke(-27, 2, edge + 'cd');
  stroke(32, 1.5, core + 'df');
  c.restore();
}
function pressure(c, f, q, k) {
  const front = q.size * q.scale * 0.46;
  c.save();
  c.translate(q.x, q.y);
  c.globalCompositeOperation = 'lighter';
  const radius = front + 13;
  const focus = front + 5;
  glow(c, focus, 0, 96 * k, '#1967ffad');
  const edge = gradient(
    c,
    0,
    -radius,
    0,
    radius,
    '#459cff00',
    '#3ab3ffcc',
    '#eaffff',
    '#6ee5ffff',
    '#546dff00',
  );
  for (let j = 0; j < 3; j++) {
    const time = (f * 0.167 + j / 3) % 1,
      r = radius + time * (22 - 11 * k);
    const ext = k * (1.23 - 0.44 * time);
    c.lineWidth = (0.9 + 4.2 * (1 - time)) * k;
    c.strokeStyle = edge;
    c.beginPath();
    c.ellipse(focus - r * 0.58, 0, r * 0.58, r, 0, -ext, ext);
    c.stroke();
  }
  for (let j = 0; j < 26; j++) {
    const a = f * 0.14 + seed(j + 302),
      u = a - floor(a);
    const s = j % 2 ? 1 : -1;
    const x = focus - 26 * u - 75 * u * u * seed(j + 27);
    const y = s * (13 + u * (65 + 52 * seed(j + 11))) * k;
    const length = 8 + 54 * seed(j + 20) * u;
    c.save();
    c.translate(x, y);
    nib(
      c,
      Math.atan2(s * 68, -28 - 136 * u),
      0,
      length * k,
      (1 - u) * (1 + seed(j + 1) * 3),
      j % 4 ? '#4bd5ffbf' : '#fbffef',
    );
    c.restore();
  }
  glow(c, focus, 0, 26 * k, '#97e4ff');
  c.translate(focus, 0);
  c.rotate(-0.16);
  prism(c, 0, 0, 148 * k, 30 * k);
  if (k > 0.47) {
    c.rotate(PI * 0.5);
    prism(c, 0, 0, 164 * k, 10 * k);
  }
  c.restore();
}
function assist(c, f, i, at, hit, q, load) {
  if (f < at || f >= hit + 10) return;
  const [edge, base, core] = colors[i],
    s = i === 1 ? -1 : 1;
  const age = f - at,
    contact = 1 - ease(age, 1, 8);
  const kick = ease(f, hit - 5, hit) * (1 - ease(f, hit, hit + 8));
  const drive = load * (1 - ease(f, hit - 1, hit + 4));
  const k = Math.max(drive, kick * 0.78, contact);
  if (k < 0.01) return;
  c.save();
  c.translate(q.x, q.y);
  c.globalCompositeOperation = 'lighter';
  glow(c, 0, 0, 108 * k, base + 'bf');
  glow(c, 0, 0, 42 * k, edge + 'df');
  prism(c, 0, 0, 139 * k, 28 * k);
  if (contact > 0) {
    for (let j = 0; j < 18; j++) {
      const a = PI + sin(j * 24) * 1.34;
      const r = 9 + (age + 0.5) * (9 + 21 * seed(j + 33));
      nib(c, a, r * 0.52, r, contact * (0.7 + 3 * seed(j + 19)), j % 3 ? edge : core, 3);
    }
  }
  const energy = drive * 0.78 + kick;
  if (energy > 0.02) {
    c.rotate(s * -0.04);
    for (let j = 0; j < 24; j++) {
      const a = f * 0.135 + seed(j + 99),
        u = a - floor(a);
      const x = (26 + 153 * u) * (0.72 + 0.6 * seed(j + 80));
      const y = s * (12 + (25 + 64 * seed(j + 33)) * sin(u * 1.5) + 13 * seed(j));
      const reach = energy * (46 + 156 * seed(j + 2) ** 3);
      c.save();
      c.translate(-x, y);
      nib(
        c,
        PI - 0.12 * s,
        0,
        reach * (1.1 - u * 0.4),
        (0.7 + 3.5 * seed(j + 9)) * energy,
        j % 7 === 0 ? core : j % 3 ? edge + 'ab' : base + '88',
        -s * 9,
      );
      c.restore();
    }
  }
  c.restore();
}
function breakthrough(c, f, tip) {
  const t = f - ultraFrame;
  if (t < -16 || t > 8) return;
  const k = ease(t, -16, -2) * (1 - ease(t, -1, 2));
  const hit = t >= 0 ? 1 - ease(t, 0, 8) : 0;
  const x = tip.x + tip.size * 0.43,
    y = tip.y;
  c.save();
  c.translate(x, y);
  if (k > 0) {
    const r = 1030 - k * 735;
    c.fillStyle = gradientRadial(c, r);
    c.fillRect(-1600, -1210, 3200, 2420);
  }
  const power = Math.max(k, hit);
  if (power > 0.03) {
    for (let j = 0; j < 148; j++) {
      const a = (j * PI * 2) / 148 + seed(411 + j) * 0.042;
      const drift = f * 0.075 + seed(71 + j),
        q = drift - floor(drift);
      const dx = cos(a),
        dy = sin(a);
      const edge = Math.min((dx > 0 ? 1440 - x : x) / Math.abs(dx), (dy > 0 ? 1080 - y : y) / Math.abs(dy));
      const span = (0.1 + 0.62 * seed(j + 5) ** 2) * power;
      const far = edge * (1.38 - 0.43 * q);
      const near = Math.max(160, Math.min(far - 10, far - span * edge));
      const w = (0.4 + 7.1 * seed(j + 30) ** 3) * power;
      if (near >= far || (near < 355 && dy < -0.42 && dx < 0.2)) continue;
      const cool =
        j % 8 === 0 ? '#caf8ffe5' : j % 4 === 0 ? '#2785ffdf' : t < 0 ? '#000415d9' : '#63abffb5';
      nib(c, a, near, far, w, cool, t < 0 ? 5 : -4);
    }
  }
  if (t >= -5) {
    c.globalCompositeOperation = 'lighter';
    c.lineJoin = 'bevel';
    const pulse = t < 0 ? ease(t, -6, 0) : hit;
    if (pulse > 0.02) {
      for (let j = 0; j < 3; j++) {
        const dir = PI * (0.65 + 0.37 * j) + 0.11 * sin(f * 0.7 + j);
        const d = 120 + 321 * pulse * (0.75 + 0.35 * seed(j + 8));
        fracture(c, j * 17 + floor(f / 2), 2, -6, d * cos(dir), d * sin(dir), 10 + 19 * pulse, 2.3 * pulse);
      }
      prism(c, 0, 0, 830 * pulse, 54 * pulse);
      glow(c, 0, 0, 158 * pulse, '#4ecbffd4');
    }
    if (t >= 0) {
      for (const side of [-1, 1]) {
        const color = colors[side < 0 ? 1 : 2];
        for (let j = 0; j < 17; j++) {
          const a = PI - side * (0.14 + 1.36 * seed(j + 6)),
            r = (71 + (t + 0.1) * 93) * (0.63 + seed(j + 37) * 0.72);
          nib(
            c,
            a,
            r,
            r + hit * (52 + 223 * seed(j)),
            hit * (1 + 6 * seed(j + 70)),
            j % 3 ? color[0] + 'ae' : color[2],
            -side * 18,
          );
        }
      }
    }
  }
  c.restore();
}
function gradientRadial(c, r) {
  const g = c.createRadialGradient(0, 0, r * 0.47, 0, 0, 1.67 * r);
  g.addColorStop(0, '#00051800');
  g.addColorStop(0.6, '#020c2848');
  g.addColorStop(1, '#000617bb');
  return g;
}
function effort(c, f, p, trio) {
  if (f < 556 || f > ultraFrame + 8) return;
  const press = pressureAt(f);
  breakthrough(c, f, trio[0]);
  if (press > 0.02) pressure(c, f, trio[0], press);
  for (const [i, at, hit] of [
    [1, act.orange, stops[2][1]],
    [2, act.green, ultraFrame],
  ]) {
    approach(c, f, i, at, p);
    if (i === 1 && f >= hit + 10) assist(c, f, i, at, ultraFrame, trio[i], press);
    else assist(c, f, i, at, hit, trio[i], press);
  }
}
export { effort };
