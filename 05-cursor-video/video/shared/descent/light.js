import { clamp, tile, colours } from './stage.js';
const cold = ['#1262ff', '#2accff', '#e9fdff'];
const hot = ['#fa2309', '#ff6a30', '#fff5d9'];
const bulbs = new Map();
function bulb(hue) {
  if (!bulbs.has(hue)) {
    bulbs.set(
      hue,
      tile(384, 384, 1, (c) => {
        c.fillStyle = colours(c.createRadialGradient(192, 192, 0, 192, 192, 192), [
          [0, hue],
          [0.09, hue + 'e2'],
          [0.23, hue + '89'],
          [0.48, hue + '39'],
          [0.74, hue + '10'],
          [1, hue + '00'],
        ]);
        c.fillRect(0, 0, 384, 384);
      }),
    );
  }
  return bulbs.get(hue);
}
function glow(c, p, w, h, hue, amount = 1, a = 0) {
  if (amount <= 0.001 || w <= 0 || h <= 0) return;
  c.save();
  c.globalAlpha = clamp(c.globalAlpha * amount);
  c.globalCompositeOperation = 'lighter';
  c.translate(p.x, p.y);
  if (a) c.rotate(a);
  c.drawImage(bulb(hue), -w, -h, w * 2, h * 2);
  c.restore();
}
export { cold, glow, hot };
