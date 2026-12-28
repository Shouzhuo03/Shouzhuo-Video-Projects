import { rect, gradient } from './core.js';
function folder(c, filled) {
  c.save();
  c.shadowColor = '#0004';
  c.shadowBlur = 2;
  c.shadowOffsetY = 1;
  c.fillStyle = gradient(c, 0, -18, 0, 17, '#57beff', '#0383ed', '#1265bd');
  c.fill(
    new Path2D(
      'M-21 13V-14Q-21-18-17-18H-9C-5-18-6-15-2-15H17Q21-15 21-11V13Q21 17 17 17H-17Q-21 17-21 13Z',
    ),
  );
  c.shadowColor = 'transparent';
  if (filled) rect(c, -19, -13.1, 38, 19, 2.4, '#f4faff');
  rect(
    c,
    -21,
    -10.5,
    42,
    27.5,
    3.5,
    gradient(c, 0, -10.5, 0, 17, '#9ad4ff', '#58aaff', '#2496fc', '#0785f6', '#0073d6'),
    '#5dbaff66',
    0.6,
  );
  c.restore();
}
function coast(c) {
  rect(c, -20, -12, 40, 24, 0, gradient(c, 0, -12, 0, 12, '#7a9ecc', '#d8deef', '#939fba', '#394261'));
  for (const [x, y, s] of [
    [-6, -6, 1.2],
    [16, -4, 3.4],
    [-15, 3, 7.2],
    [2, 0, 6.4],
    [18, 6, 8],
    [1, 10, 3],
  ]) {
    c.save();
    c.translate(x, y);
    c.scale(s, s);
    c.fillStyle = '#4853746b';
    c.fillRect(-1, 0, 2, 0.35);
    c.fillStyle = gradient(c, 0, -0.54, 0, 0.06, '#5e657a', '#121829');
    c.fill(new Path2D('M-1 0L-.62-.21L-.51-.56L.25-.49L.64-.19L1-.05L.2 .14Z'));
    c.restore();
  }
}
function violet(c) {
  rect(c, -20, -12, 40, 24, 0, '#110e26');
  for (const side of [-1, 1]) {
    c.save();
    c.scale(1, side);
    for (let i = 0; i < 6; i++) {
      c.beginPath();
      c.moveTo(-32 + i * 9, -14);
      c.bezierCurveTo(-18 + i * 8, 0, 10 + i * 2, -2, 22, i * 0.7);
      c.lineWidth = 1.7 - i * 0.24;
      c.strokeStyle = gradient(c, 0, -12, 0, 2, '#584377', '#ddd5ff', '#895bf9', '#483072');
      c.stroke();
    }
    c.restore();
  }
}
function fileIcon(c, still, filled) {
  if (!still) return folder(c, filled);
  rect(c, -20, -12, 40, 24, 3.6, '#141419');
  c.save();
  rect(c, -19.5, -11.5, 39, 23, 3);
  c.clip();
  if (still === 'coast') coast(c);
  else violet(c);
  c.restore();
  rect(c, -20, -12, 40, 24, 3.6, null, '#ffffff70', 0.8);
}
export { fileIcon };
