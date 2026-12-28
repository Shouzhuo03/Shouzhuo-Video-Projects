import { effort } from './effort.js';
import { chat } from '../../shared/desk/chat.js';
import { wallpaper } from '../../shared/desk/desktop.js';
import { screenView } from '../../shared/desk/camera.js';
import { glass, act } from '../../shared/desk/edit.js';
import { atmosphere, releaseInk } from '../../shared/desk/impact-ink.js';
import { onDesktop, toFilm, paintCrew } from './crew.js';
function desktop(c, f, p, backdrop, edit, frame) {
  const view = screenView(f, p, edit, frame);
  const [open, grab] = edit.ranges.gripFrames;
  const age = frame - open;
  const [x, y, z, roll] = view;
  c.save();
  c.setTransform(c.canvas.width / 1800, 0, 0, c.canvas.height / 1350, 0, 0);
  if (x + 960 / z > glass.edge) {
    c.save();
    c.translate(180, 135);
    backdrop(c, 1440, 1080, f, p, true);
    c.restore();
  }
  c.translate(900, 675);
  c.rotate(roll);
  c.scale(z, z);
  c.translate(-x, -y);
  wallpaper(c, f, view);
  if (x - 960 / z < 1060) {
    c.save();
    chat(c, edit.dialogue(frame, f), p, age, f < act.grip ? frame - grab : f - act.grip);
    c.restore();
  }
  if (f >= act.grip && f < act.exit) atmosphere(c, f, view);
  if (f >= act.send) releaseInk(c, f - act.send);
  if (f < act.closeLevel) {
    const trio = onDesktop(f, p, view, age);
    if (f >= act.grip && f < act.release) {
      c.save();
      c.translate(x, y);
      c.scale(1 / z, 1 / z);
      c.rotate(-roll);
      c.translate(-720, -540);
      effort(c, f, p, toFilm(trio, view));
      c.restore();
    }
    paintCrew(c, trio);
  }
  c.restore();
  return view;
}
export { desktop };
