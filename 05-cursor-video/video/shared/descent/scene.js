import { drawApproach } from './gather.js';
import { shutter } from './shutter.js';
import { W, H } from './stage.js';
import { frameAt } from './flight.js';
import { storm } from './sky.js';
import { artwork } from './artwork.js';
import { behind, front } from './effects.js';
async function prepareDescent(width, height) {
  const sky = await storm();
  const paint = artwork(width / W);
  return (c, f, step, prelude = false) => {
    c.save();
    c.setTransform(width / W, 0, 0, height / H, 0, 0);
    if (prelude) {
      drawApproach(c, sky, f);
      c.restore();
      return null;
    }
    const state = frameAt(f);
    sky.draw(c, state);
    behind(c, state);
    if (state.shot > 1) paint(c, state);
    front(c, state);
    sky.foreground(c, state);
    c.restore();
    return shutter(state, step);
  };
}
export { prepareDescent };
