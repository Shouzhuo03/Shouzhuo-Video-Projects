import { screenLens } from '../../shared/desk/lens.js';
import { desktop } from './screen.js';
import { makeRegions } from './regions.js';
import { timingDefaults, glass, act } from '../../shared/desk/edit.js';
import { levelDefaults } from '../../shared/desk/level-controls.js';
import { timeline } from './timeline.js';
import { prepareDescent } from '../../shared/descent/scene.js';
const fps = 30;
async function createSegment({ canvas, width = 1440, height = 1080 }) {
  const [disk, descend] = await Promise.all([
    fetch(new URL('./params.json', import.meta.url), { cache: 'no-store' }).then(async (response) => {
      if (!response.ok) throw Error('无法加载 params.json');
      try {
        return await response.json();
      } catch {
        throw Error('请检查 params.json 的 JSON 格式');
      }
    }),
    prepareDescent(width, height),
    ...[400, 500, 700].map((weight) => document.fonts.load(weight + ' 20px "Video Sans"', '守拙 Skill')),
  ]);
  const draw = makeRegions();
  const params = {
    ...levelDefaults,
    rgb: 1,
    moire: 1,
    focus: 1,
    kick: 1,
    pointer: glass.reference,
    wingRatio: 0.9,
    ...timingDefaults,
    ...disk,
  };
  const lens = screenLens(canvas, width, height);
  const edit = timeline(params);
  function renderAt(t) {
    const frame = Math.max(0, Math.min(edit.frames - 1, Math.round(t * 30)));
    if (frame >= edit.cut) {
      const local = frame - edit.cut,
        src = edit.ending.source;
      const exposure = descend(lens.hero, src(local), src(local + 0.5) - src(local - 0.5));
      lens.finish(t, null, params, exposure);
      return;
    }
    if (frame >= edit.start) {
      descend(lens.hero, edit.cloud.source(frame - edit.start), 1, true);
      lens.finish(t, null, params);
      return;
    }
    const f = edit.intro.source(frame);
    if (f < act.desk) {
      draw(lens.hero, width, height, f, params);
      lens.finish(f / 30, null, params);
    } else {
      const camera = desktop(lens.scene, f, params, draw, edit.intro, frame);
      lens.finish((f < act.grip ? frame : f) / 30, camera, params);
    }
  }
  renderAt(0);
  lens.flushFirstFrame();
  return { renderAt, getMeta: () => ({ fps, frameCount: edit.frames, durationSec: edit.frames / fps }) };
}
export { createSegment };
