import { gradient, line, minmax } from './core.js';
const sin = Math.sin,
  fract = (v) => v - Math.floor(v);
const seed = (i) => fract(sin(i * 83.61 + 103.2) * 31787.5);
const symbols = '01#%[]+*&/{}_=<>:';
let ink, caustic;
function atlas() {
  ink = document.createElement('canvas');
  ink.width = symbols.length * 96;
  ink.height = 8 * 96;
  const a = ink.getContext('2d');
  a.font = '600 76px Menlo, monospace';
  a.textAlign = 'center';
  a.textBaseline = 'middle';
  for (let j = 0; j < 8; j++) {
    const v = 12 + Math.round(199 * (j / 7) ** 1.7);
    a.fillStyle = 'rgb(' + Math.floor(v * 0.92) + ',' + v + ',' + Math.floor(v * 1.08) + ')';
    for (let i = 0; i < symbols.length; i++) a.fillText(symbols[i], i * 96 + 48, j * 96 + 49);
  }
  caustic = document.createElement('canvas');
  caustic.width = 384;
  caustic.height = 128;
  const c = caustic.getContext('2d'),
    px = c.createImageData(384, 128);
  for (let j = 0; j < 128; j++)
    for (let i = 0; i < 384; i++) {
      const x = (i - 192) / 192,
        y = (j - 64) / 64,
        e = Math.exp;
      const p = (shift, width, h) => e(-(((x - shift) / width) ** 2 + (y / h) ** 2));
      const veil = 27 * p(0, 0.52, 0.54),
        core = 216 * p(0, 0.145, 0.17) + 51 * p(0, 0.49, 0.04);
      const k = (j * 384 + i) * 4;
      px.data[k] = core + veil + 211 * p(0.25, 0.129, 0.19) + 37 * p(-0.35, 0.114, 0.148);
      px.data[k + 1] = core + veil * 1.1 + 134 * p(0.085, 0.216, 0.217) + 51 * p(-0.195, 0.15, 0.15);
      px.data[k + 2] = core + veil * 1.6 + 208 * p(-0.232, 0.115, 0.198) + 25 * p(0.31, 0.22, 0.177);
      px.data[k + 3] = 255;
    }
  c.putImageData(px, 0, 0);
}
function character(c, x, y, size, code, value) {
  if (size < 1.1 || value <= 0) return;
  if (!ink) atlas();
  const v = Math.round(minmax(value) * 7);
  c.drawImage(ink, (code % symbols.length) * 96, v * 96, 96, 96, x - size / 2, y - size / 2, size, size);
}
function prism(c, x, y, w, h) {
  if (w < 0.08 || h < 0.08) return;
  if (!caustic) atlas();
  c.drawImage(caustic, x - w / 2, y - h / 2, w, h);
}
function field(c, t, from, to, focus, heatAt, charge = 0) {
  c.save();
  c.globalCompositeOperation = 'lighter';
  const middle = Math.max(from + 8, Math.min(to - 8, focus));
  const k = minmax(heatAt(middle), 0, 1.24);
  if (k > 0.002) {
    const width = Math.min(136, 43 + 86 * k);
    const g = gradient(
      c,
      middle - width,
      0,
      middle + width,
      0,
      '#23344700',
      '#436e9263',
      '#98b9de',
      '#fafafa',
      '#dac7ad',
      '#7468975a',
      '#59498500',
    );
    line(c, from, -0.3, to, -0.3, g, 0.27 + 0.62 * k);
    prism(c, middle, -0.55, 94 * k, 5.4 * k);
    if (charge > 0) prism(c, middle, -1.1, 156 * k, 12 * k * charge);
  }
  for (let i = 0; i < (to - from) * 0.87; i++) {
    const s = seed(51 + i),
      time = t * (0.026 + 0.032 * seed(206 + i)) + s;
    const age = fract(time),
      id = i * 19 + Math.floor(time);
    const x0 = from + (to - from) * fract(seed(i + 11) + t * (0.0032 + 0.0041 * seed(i + 25)));
    const h = heatAt(x0);
    if (h < 0.035) continue;
    const phase = 0.058 * (x0 - focus) - t * 0.231;
    const lift =
      1.8 +
      Math.pow(age, 0.94) *
        (18 + 37 * seed(i + 38)) *
        (0.82 + 0.25 * sin(phase) + 0.13 * sin(phase * 1.7)) *
        (0.31 + 0.75 * h);
    const x = x0 + 0.28 * lift * sin(i + phase * 0.37);
    const strength = h * (1 - age ** 2) * (0.43 + 0.72 * seed(78 + i)) * (1 + 0.58 * charge);
    if (i % 8 === 0 || (charge > 0 && i % 8 === 4)) {
      const size = (9 + 5.8 * seed(23 + i)) * (0.65 + 0.49 * h) * (1 - 0.54 * age ** 2);
      const extra = i % 8 === 0 ? 1 : charge;
      character(
        c,
        x,
        -lift * (1 + 0.24 * charge),
        size * (1 + 0.18 * charge),
        Math.floor(79 * seed(id + 48)),
        strength * 1.22 * extra,
      );
    } else {
      const b = Math.floor(23 + 127 * minmax(strength));
      c.fillStyle = 'rgb(' + Math.round(0.84 * b) + ',' + b + ',' + Math.round(1.1 * b) + ')';
      const w = (0.3 + seed(i + 36)) * Math.sqrt(strength) * (1 + 0.22 * charge);
      c.fillRect(x, -lift, w, w);
    }
  }
  for (let j = 0; j < 2; j++) {
    for (let i = 0; i < (to - from) * 0.86; i++) {
      const u = fract(seed(i + 422 + j * 103) + t * (0.008 + 0.002 * j));
      const x = from + (to - from) * u,
        h = heatAt(x);
      if (h < 0.05) continue;
      const p = (x - focus) * 0.048 - t * 0.23 + j * 2.78;
      const ridge = (0.5 + 0.5 * sin(p)) ** 2;
      const lift =
        h * (1 + 0.26 * charge) * (2.7 + (12 + 6 * sin(p * 0.53 + j + t * 0.12)) * ridge + 4.5 * j);
      const y = -2 - lift - (seed(i + 890) - 0.45) * (1.3 + 7 * h);
      const z = seed(i + 93 + j * 277),
        intensity = minmax(h * (0.27 + 0.69 * ridge) * (0.37 + 0.91 * z) * (1 + 0.86 * charge));
      if (i % 49 === 0 || (charge > 0 && i % 49 === 24)) {
        const flare =
          intensity *
          (i % 49 === 0 ? 1 : charge) *
          (1 + charge * (0.27 * sin(i * 18.2 + j + t * 0.13) - 0.01));
        prism(c, x, y, (26 + 34 * z) * flare, (15 + 26 * z) * flare);
      } else if (i % 9 === 1) {
        character(
          c,
          x,
          y,
          (4.6 + 3 * z) * Math.sqrt(h) * (1 + 0.3 * charge),
          i + j,
          intensity * (0.75 + 0.32 * charge),
        );
      } else {
        const v = Math.floor(22 + 168 * intensity);
        c.fillStyle = 'rgb(' + Math.floor(0.88 * v) + ',' + v + ',' + Math.floor(v * 1.08) + ')';
        const w = (0.37 + z * 0.92) * Math.sqrt(h);
        c.fillRect(x, y, w * 1.29, w);
      }
    }
  }
  c.restore();
}
export { character, field, prism, seed };
