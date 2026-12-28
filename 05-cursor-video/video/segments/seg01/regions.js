import { glyphs } from './lettering.js';
import { dividers, leader, titleX, wing } from './motion.js';
import { drawPoolCursor } from '../../shared/cursor/engine/cursors.js';
import { drawCursor } from '../../shared/cursor/engine/pointer.js';
const W = 1440,
  H = 1080;
const names = ['换个样式', '换个颜色', '添加动效'];
const white = '#ffffff',
  mono = '#111113',
  black = '#000000';
const arrow = new Path2D(
  'M0 0L80 81Q84 86 78 86H56L72 125Q76 136 65 141L60 143Q49 147 45 137L28 98L7 116Q0 121 0 111Z',
);
function drawArrow(c, x, y, k) {
  c.save();
  c.translate(x, y - 4 * k);
  c.scale(k, k);
  c.lineJoin = 'round';
  c.lineWidth = 11;
  c.strokeStyle = '#fff';
  c.fillStyle = '#070709';
  c.shadowColor = '#0006';
  c.shadowBlur = 10;
  c.shadowOffsetY = 5;
  c.stroke(arrow);
  c.shadowColor = 'transparent';
  c.fill(arrow);
  c.restore();
}
function makeRegions() {
  const font = Object.fromEntries(Object.entries(glyphs.Medium).map(([c, d]) => [c, new Path2D(d)]));
  function heading(c, edge, p, id) {
    const x = titleX(edge, p),
      size = p.typeSize;
    if (x >= W || edge <= 0) return;
    c.save();
    c.translate(x, 180 + size * 0.38);
    c.scale(size * 0.001, size * 0.001);
    c.fillStyle = white;
    for (const char of names[id]) {
      c.fill(font[char]);
      c.translate(1000, 0);
    }
    c.restore();
  }
  function clip(c, from, to, paint) {
    const a = Math.max(0, from),
      b = Math.min(W, to);
    if (a >= b) return;
    c.save();
    c.beginPath();
    c.rect(a, 0, b - a, H);
    c.clip();
    paint();
    c.restore();
  }
  return function draw(c, w, h, f, p, backdrop = false) {
    c.save();
    if (!backdrop) c.setTransform(w / W, 0, 0, h / H, 0, 0);
    const edges = dividers(f),
      [first, second, third] = edges;
    if (backdrop) {
      c.fillStyle = black;
      c.fillRect(-180, -135, 1800, 1350);
      c.fillStyle = mono;
      c.fillRect(-180, -135, third + 180, 1350);
      heading(c, third, p, 2);
      c.fillStyle = white;
      c.fillRect(third - p.weight / 2, 0, p.weight, H);
      c.restore();
      return;
    }
    const q = leader(f, p);
    c.fillStyle = black;
    c.fillRect(0, 0, W, H);
    clip(c, first, W, () => {
      const k = (p.size * 0.8125) / 174;
      drawArrow(c, q.x, q.y, k);
    });
    clip(c, second, first, () => {
      c.fillStyle = mono;
      c.fillRect(0, 0, W, H);
      drawPoolCursor(c, { ...q, kind: 'arrow', outerColor: white, innerColor: black, shadow: false });
    });
    clip(c, 0, second, () => {
      if (third > 0) {
        c.fillStyle = mono;
        c.fillRect(0, 0, third, H);
      }
      for (const side of [-1, 1]) drawCursor(c, { ...wing(f, side, p), shadow: false });
      drawCursor(c, { ...q, shadow: false });
    });
    edges.forEach((edge, i) => {
      heading(c, edge, p, i);
      if (edge < -p.weight || edge > W + p.weight) return;
      c.fillStyle = white;
      c.fillRect(edge - p.weight / 2, 0, p.weight, H);
    });
    c.restore();
  };
}
export { makeRegions };
