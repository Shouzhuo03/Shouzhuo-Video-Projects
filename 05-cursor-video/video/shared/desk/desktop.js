import { fileIcon } from './icons.js';
import { gradient, middle, panel, rect } from './core.js';
import { glass, act } from './edit.js';
import { driftAge } from './arrival.js';
const column = 1354;
const files = [
  { y: 410, name: '色板' },
  { y: 506, name: '片段 A.mov', still: 'coast' },
  { y: 602, name: '分镜', hit: act.upperFolder },
  { y: 698, name: '草稿' },
  { y: 794, name: '素材' },
  { y: 890, name: '片段 B.mov', still: 'violet' },
];
function fileAt(i, f) {
  const { y, hit } = files[i];
  if (!hit || f <= hit) return { x: column, y, angle: 0 };
  const t = driftAge(f);
  const d = 1 - Math.exp(-t / 4.6);
  return { x: column - 10.4 * t - 5 * d, y: y + 2.65 * t + 3 * d, angle: 0.053 * t + 0.09 * d };
}
function item(c, i, f, res) {
  const { name, still } = files[i],
    { x, y, angle } = fileAt(i, f);
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  fileIcon(c, still, i !== 3);
  c.shadowColor = '#000b';
  c.shadowOffsetY = res;
  c.shadowBlur = 2.25 * res;
  middle(c, name, 0, 36, 15.5, '#fff', 650);
  c.restore();
}
function wallpaper(c, f, view) {
  const [x, y, z] = view;
  const t = gradient(c, 0, -225, 0, 1280, '#04091f', '#060c2b', '#0a1548', '#102169', '#213caa');
  c.fillStyle = t;
  c.fillRect(-850, -510, glass.edge + 850, 2060);
  if (x + 960 / z > glass.edge) {
    c.fillStyle = '#6f91ed';
    c.fillRect(glass.edge - 0.58, -510, 0.58, 2060);
    c.fillStyle = '#172037';
    c.fillRect(glass.edge, -510, 1.15, 2060);
  }
  if (f >= act.orbit) return;
  for (let i = 0; i < files.length; i++) {
    const at = fileAt(i, f);
    if (Math.abs(at.x - x) < 960 / z + 64 && Math.abs(at.y - y) < 710 / z + 64)
      item(c, i, f, (c.canvas.width * z) / 1800);
  }
}
function frame(c) {
  panel(c, 0, 0, 1060, 976, 15, '#1e1f22', 45, '#ffffff44');
  rect(c, 0, 0, 1060, 976, 15);
  c.clip();
}
export { fileAt, files, frame, wallpaper };
