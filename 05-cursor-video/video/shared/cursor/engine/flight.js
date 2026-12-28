import { CURSOR_VIEWBOX, CURSOR_HOTSPOTS } from './cursors.js';
const [hx, hy] = CURSOR_HOTSPOTS.arrow;
const offsetX = 246.75 - hx,
  offsetY = 255.97 - hy;
const restAngle = Math.atan2(-offsetY, -offsetX);
const tipRadius = Math.hypot(offsetX, offsetY) / CURSOR_VIEWBOX;
export { restAngle, tipRadius };
