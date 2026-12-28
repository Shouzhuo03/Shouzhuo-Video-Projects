import { timeline as timeline$1 } from '../../shared/desk/edit.js';
import { timeline as timeline$2 } from '../../shared/descent/edit.js';
import { buildTiming } from '../../shared/descent/buildup.js';
function timeline(params) {
  const intro = timeline$1(params),
    cloud = buildTiming(params),
    ending = timeline$2(params);
  const start = intro.frames,
    cut = start + cloud.frames;
  return { intro, cloud, ending, start, cut, frames: cut + ending.frames };
}
export { timeline };
