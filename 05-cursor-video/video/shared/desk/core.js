const minmax = (n, a = 0, b = 1) => Math.min(b, Math.max(a, n));
const mix = (a, b, u) => a + (b - a) * u;
const ramp = (t, a, b) => minmax((t - a) / (b - a));
const smooth = (t, a, b) => {
  let u = ramp(t, a, b);
  return u * u * (3 - 2 * u);
};
function rect(c, x, y, w, h, r, color, border, width = 1) {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  if (color) {
    c.fillStyle = color;
    c.fill();
  }
  if (border) {
    c.lineWidth = width;
    c.strokeStyle = border;
    c.stroke();
  }
}
function dot(c, x, y, r, color, border, width = 1) {
  c.beginPath();
  c.arc(x, y, r, 0, 2 * Math.PI);
  if (color) {
    c.fillStyle = color;
    c.fill();
  }
  if (border) {
    c.lineWidth = width;
    c.strokeStyle = border;
    c.stroke();
  }
}
const ink = '#f4f4f6',
  sub = '#a4a4aa',
  dim = '#7e7e84';
const stack = '-apple-system, BlinkMacSystemFont, "PingFang SC", "Video Sans", sans-serif';
const typeTiles = new Map();
function closeType(c, m, s, x, y, w, px, color, weight, align) {
  const mag = 14,
    pad = 6,
    origin = align === 'center' ? x - w / 2 : align === 'right' ? x - w : x;
  const X = m.a * origin + m.c * y + m.e,
    Y = m.b * origin + m.d * y + m.f;
  const radius = (px + pad) * m.a;
  if (
    !s ||
    X > c.canvas.width + radius ||
    X + w * m.a < -radius ||
    Y > c.canvas.height + radius ||
    Y < -radius
  )
    return;
  const id = typeof color === 'string' ? [s, px, color, weight].join('|') : null;
  let tile = id && typeTiles.get(id);
  if (!tile) {
    tile = document.createElement('canvas');
    tile.width = Math.ceil((w + 2 * pad) * mag);
    tile.height = Math.ceil(2 * (px + pad) * mag);
    const tc = tile.getContext('2d', { willReadFrequently: true });
    tc.scale(mag, mag);
    tc.translate(pad - origin, px + pad - y);
    tc.font = c.font;
    tc.textBaseline = 'middle';
    tc.fillStyle = color;
    tc.fillText(s, origin, y);
    if (id) {
      if (typeTiles.size >= 32) typeTiles.delete(typeTiles.keys().next().value);
      typeTiles.set(id, tile);
    }
  }
  c.drawImage(tile, origin - pad, y - px - pad, tile.width / mag, tile.height / mag);
}
function text(c, s, x, y, px = 15, color = ink, weight = 400, align = 'left', maxWidth = Infinity) {
  c.font = weight + ' ' + px + 'px ' + stack;
  c.fillStyle = color;
  c.textAlign = align;
  c.textBaseline = 'middle';
  let width = c.measureText(s).width;
  if (width > maxWidth) {
    px *= maxWidth / width;
    c.font = weight + ' ' + px + 'px ' + stack;
    width = c.measureText(s).width;
  }
  const m = c.canvas.width > 1800 && c.getTransform();
  if (m && m.a > 9) closeType(c, m, s, x, y, width, px, color, weight, align);
  else c.fillText(s, x, y);
  return width;
}
function middle(c, s, x, y, px, color, weight) {
  return text(c, s, x, y, px, color, weight, 'center');
}
function line(c, x, y, a, b, color = '#333337', width = 1) {
  c.beginPath();
  c.moveTo(x, y);
  c.lineTo(a, b);
  c.strokeStyle = color;
  c.lineWidth = width;
  c.stroke();
}
function scaleAt(c, x, y, k) {
  c.translate(x, y);
  c.scale(k, k);
  c.translate(-x, -y);
}
function panel(c, x, y, w, h, r, fill, shadow = 24, border = '#ffffff25') {
  c.save();
  c.shadowBlur = shadow;
  c.shadowOffsetY = shadow * 0.33;
  c.shadowColor = '#0008';
  rect(c, x, y, w, h, r, fill);
  c.restore();
  if (border) rect(c, x, y, w, h, r, null, border, 0.7);
}
function gradient(c, x1, y1, x2, y2, ...stops) {
  let g = c.createLinearGradient(x1, y1, x2, y2);
  stops.forEach((a, i) => g.addColorStop(i / (stops.length - 1), a));
  return g;
}
function glow(c, x, y, r, col) {
  let g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, col);
  g.addColorStop(1, col.slice(0, 7) + '00');
  c.fillStyle = g;
  c.fillRect(x - r, y - r, r * 2, r * 2);
}
const paths = {
  search: 'M16 16L21 21 M18 10.5a7.5 7.5 0 1 1-15 0a7.5 7.5 0 1 1 15 0',
  folder: 'M3 17V6Q3 4 5 4H9L12 7H19Q21 7 21 9V10 M3 18L5 11H22L20 18Q20 20 18 20H5Q3 20 3 18Z',
  back: 'M19 12H4M11 5L4 12L11 19',
  plus: 'M4 12H20 M12 4V20',
  up: 'M12 20V4 M5 11L12 4L19 11',
  dot: 'M12 2Q16 2 18 5Q23 6 21.5 11Q24 16 19 18Q16 23 11 21Q5 22 4 17Q0 14 2.5 10Q2 5 7 5Q8 2 12 2Z M8 9L10 12L8 15 M13 15H16',
  pane: 'M4 4H20Q22 4 22 7V17Q22 20 20 20H4Q2 20 2 17V7Q2 4 4 4Z M9 4V20',
  edit: 'M12 4H6Q3 4 3 8V17Q3 21 7 21H16Q20 21 20 17V13M10 14L11 11L19 3Q21 2 22 5L14 13Z',
  library:
    'M9 7V5Q9 3 12 3H18Q21 3 21 6V14Q21 16 18 16M4 9Q4 7 7 7H14Q17 7 17 10V18Q17 21 14 21H7Q4 21 4 18Z',
  branch:
    'M7 8V16 M7 8a2.7 2.7 0 1 1 .01 0 M7 21a2.6 2.6 0 1 1 .01 0 M17 21a2.6 2.6 0 1 1 .01 0M17 15V11Q17 5 11 5',
  mic: 'M8 6a4 4 0 1 1 8 0V11a4 4 0 1 1-8 0Z M4 11a8 7 0 0 0 16 0M12 18V22',
  cpu: 'M3 16V6Q3 4 6 4H18Q21 4 21 6V16 M2 17H22Q22 20 20 20H4Q2 20 2 17Z',
  gauge: 'M5 19a10 10 0 0 1 10-16 M20 7Q24 13 19 19 M14 12A2 2 0 1 1 10 12A2 2 0 1 1 14 12M14 10L21 3',
  flash: 'M13 2L3 14H11L10 22L21 9H13Z',
  reload: 'M3 4V10H9M3 10A9 9 0 1 1 5 18',
  person: 'M12 2A10 10 0 1 0 12.01 2M12 6A3 3 0 1 0 12.01 6M5 19Q12 11 19 19',
  shield: 'M12 2L21 6V12Q20 19 12 22Q4 19 3 12V6ZM8 12L11 15L16 9',
  reply: 'M3 21L4 16A9 9 0 1 1 8 20Z',
  check: 'M3 12L9 18L21 5',
  play: 'M7 4L20 12L7 20Z',
  x: 'M5 5L19 19 M19 5L5 19',
  minus: 'M6 12H18',
  like: 'M6 11V20H18L21 11H14Q15 3 12 3L6 11H3V20H6',
  more: 'M9 6a3 3 0 1 1-6 0a3 3 0 1 1 6 0 M21 6a3 3 0 1 1-6 0a3 3 0 1 1 6 0 M9 18a3 3 0 1 1-6 0a3 3 0 1 1 6 0 M21 18a3 3 0 1 1-6 0a3 3 0 1 1 6 0',
  send: 'M3 4L22 12L3 20L7 12ZM7 12H20',
};
const icons = Object.fromEntries(Object.entries(paths).map(([k, d]) => [k, new Path2D(d)]));
function icon(c, id, x, y, size = 16, color = ink, width = 1.6, rot = 0) {
  c.save();
  c.translate(x, y);
  c.rotate(rot);
  c.scale(size / 24, size / 24);
  c.translate(-12, -12);
  c.strokeStyle = color;
  c.lineWidth = width;
  c.lineCap = c.lineJoin = 'round';
  if (id === 'plug') middle(c, '@', 12, 11, 22, color, 500);
  else c.stroke(icons[id]);
  c.restore();
}
function lights(c, x = 21, y = 23, hover = false) {
  ['#ff5f57', '#ffbd2e', '#28c840'].forEach((col, i) => {
    dot(c, x + i * 23, y, 7, col, '#ffffff40', 0.6);
  });
  if (hover) {
    icon(c, 'x', x, y, 10, '#71130f', 2);
    icon(c, 'minus', x + 23, y, 13, '#714800', 2);
  }
}
function avatar(c, x, y, r) {
  dot(c, x, y, r, '#454a56');
  icon(c, 'person', x, y, r * 1.78, '#e0e4ed', 1.6);
}
export {
  avatar,
  dim,
  dot,
  glow,
  gradient,
  icon,
  ink,
  lights,
  line,
  middle,
  minmax,
  mix,
  panel,
  ramp,
  rect,
  scaleAt,
  smooth,
  sub,
  text,
};
