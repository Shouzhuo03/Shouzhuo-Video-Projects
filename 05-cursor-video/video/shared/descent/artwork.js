import { latch } from './lock.js';
import { BOX, gradient, ease } from './stage.js';
import { makeCard } from './card.js';
import { pivot, contact } from './flight.js';
import { glow, hot, cold } from './light.js';
import { CURSOR_THEMES } from '../cursor/engine/cursor-rig.js';
import { drawCursor } from '../cursor/engine/pointer.js';
import { CURSOR_PATHS, CURSOR_HOTSPOTS } from '../cursor/engine/cursors.js';
function place(c, p) {
  c.translate(p.x, p.y);
  c.scale(p.s, p.s);
  c.transform(...p.axes, 0, 0);
}
function silhouette(kind) {
  const shape = new Path2D(CURSOR_PATHS.arrow[kind]);
  const c = document.createElement('canvas').getContext('2d');
  const n = 768,
    [cx, cy] = pivot;
  const points = Array.from({ length: n }, (_, i) => {
    const t = (2 * Math.PI * i) / n,
      x = Math.cos(t),
      y = Math.sin(t);
    let a = 0,
      b = 290;
    for (let j = 0; j < 17; j++) {
      const m = (a + b) / 2;
      if (c.isPointInPath(shape, cx + m * x, cy + m * y)) a = m;
      else b = m;
    }
    return [cx + x * a, cy + y * a];
  });
  const path = new Path2D();
  for (let j = 0; j < n; j++) {
    let x = 0,
      y = 0;
    for (let k = -4; k <= 4; k++) {
      const [u, v] = points[(j + n + k) % n],
        weight = (5 - Math.abs(k)) / 25;
      x += u * weight;
      y += v * weight;
    }
    path.lineTo(x, y);
  }
  path.closePath();
  return path;
}
function artwork(d) {
  const outer = silhouette('outer'),
    inner = silhouette('inner');
  const image = makeCard(d, outer);
  const { w, h, r } = BOX;
  const card = new Path2D();
  card.roundRect(-w / 2, -h / 2, w, h, r);
  return (c, s) => {
    const { f } = s;
    const heat = 1 - ease(f, 116, 128);
    c.save();
    place(c, s.card);
    if (heat > 0) {
      c.strokeStyle = '#41112b';
      c.lineWidth = 19 * heat;
      c.stroke(card);
      c.strokeStyle = '#ff8043';
      c.lineWidth = 12 * heat;
      c.stroke(card);
      c.strokeStyle = '#ffe9ad';
      c.lineWidth = 6 * heat;
      c.stroke(card);
    }
    c.drawImage(image, -w / 2, -h / 2, w, h);
    if (heat > 0) {
      c.clip(card);
      const sweep = 1510 * (1 - heat);
      c.fillStyle = gradient(c, -412 + sweep, 225 - sweep * 0.56, 435 + sweep, -273 - sweep * 0.56, [
        [0, '#ff843e00'],
        [0.113, '#ff843e41'],
        [0.32, '#ffbd9921'],
        [0.66, '#30478233'],
        [1, '#113a8661'],
      ]);
      c.fillRect(-w / 2, -h / 2, w, h);
      glow(c, { x: -392, y: 284 }, 344 * heat, 128 * heat, hot[1], 0.39);
    }
    c.restore();
    c.save();
    latch(c, s);
    place(c, s.arrow);
    c.translate(-246.75, -255.97);
    const fly = 1 - ease(f, 135, contact);
    if (fly > 0) {
      c.lineJoin = 'round';
      c.strokeStyle = '#062673';
      c.lineWidth = 10 * fly;
      c.stroke(outer);
      c.strokeStyle = '#69d9ff';
      c.lineWidth = 5 * fly;
      c.stroke(outer);
    }
    const [x, y] = CURSOR_HOTSPOTS.arrow;
    c.fillStyle = CURSOR_THEMES.github.outerColor;
    c.fill(outer);
    c.save();
    c.clip(inner);
    drawCursor(c, { x, y, size: 512, theme: 'github', shadow: false });
    c.restore();
    if (fly > 0) {
      c.save();
      c.clip(inner);
      const push = 328 * (1 - fly);
      c.translate(-push, -push);
      const flare = s.light * 21 + 5 * Math.sin(0.44 * f);
      c.fillStyle = gradient(c, 131, 72, 372, 360, [
        [0, '#50eaff'],
        [0.24, '#2cafff'],
        [0.56, '#2f81f7'],
        [0.93, '#2159e9'],
        [1, '#2f81f7'],
      ]);
      c.fillRect(0, 0, 1024, 1024);
      c.fillStyle = '#245cea';
      c.beginPath();
      c.moveTo(128, 82);
      c.quadraticCurveTo(165, 281, 263, 382);
      c.lineTo(145, 465);
      c.fill();
      c.fillStyle = '#4ad4ff';
      c.beginPath();
      c.moveTo(110, 42);
      c.lineTo(489, 250);
      c.lineTo(477, 322);
      c.bezierCurveTo(390, 244, 216, 115 + flare, 110, 82);
      c.fill();
      glow(c, { x: 166, y: 79 }, 106 + flare, 126 + flare, cold[1], 0.49);
      c.restore();
    }
    c.restore();
  };
}
export { artwork };
