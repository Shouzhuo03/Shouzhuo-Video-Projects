import { exposures } from './buildup.js';
import { W, H } from './stage.js';
import { cut, reverse, length } from './flight.js';
async function storm() {
  const small = matchMedia('(max-width: 900px) and (pointer: coarse)').matches;
  const tiles = [],
    gather = [];
  const count = Math.ceil(length / 16),
    extra = Math.ceil(exposures / 16);
  let k = 0;
  async function load() {
    while (k < count + extra) {
      const isDescent = k < count,
        img = new Image();
      const i = isDescent ? k : k - count,
        set = isDescent ? tiles : gather;
      k++;
      img.src = new URL('./storm/' + (isDescent ? 'sky' : 'gather') + i + '.jpg', import.meta.url).href;
      await img.decode();
      if (typeof createImageBitmap === 'function') {
        try {
          set[i] = await createImageBitmap(
            img,
            small ? { resizeWidth: 1664, resizeHeight: 1248, resizeQuality: 'high' } : {},
          );
          continue;
        } catch {}
      }
      set[i] = img;
    }
  }
  await Promise.all(Array.from({ length: small ? 2 : 5 }, load));
  const veils = await Promise.all(
    [0, 1].map(async (i) => {
      const img = new Image();
      img.src = new URL('./storm/mist' + i + '.png', import.meta.url).href;
      await img.decode();
      return img;
    }),
  );
  function sample(c, f, set = tiles) {
    const sheet = set[f >> 4],
      w = sheet.width / 4,
      h = sheet.height / 4;
    c.drawImage(sheet, w * (f % 4) + 0.5, h * ((f >> 2) % 4) + 0.5, w - 1, h - 1, 0, 0, W, H);
  }
  const draw = (c, { f }) => {
    const i = Math.max(0, Math.min(length - 1, Math.floor(f)));
    sample(c, i);
    if (f > i && ![cut, reverse, length].includes(i + 1)) {
      c.save();
      c.globalAlpha = f - i;
      sample(c, i + 1);
      c.restore();
    }
  };
  function foreground(c, { f }) {
    const a = f - 11;
    if (a < 0 || a >= 32) return;
    const i = Math.floor(a);
    if (a === i || i === 31) return sample(c, i, veils);
    c.save();
    c.globalAlpha = 1 - (a - i);
    sample(c, i, veils);
    c.globalAlpha = a - i;
    sample(c, i + 1, veils);
    c.restore();
  }
  function cloud(c, f) {
    const i = Math.max(0, Math.min(exposures - 1, Math.floor(f)));
    sample(c, i, gather);
    if (f > i && i + 1 < exposures) {
      c.save();
      c.globalAlpha = f - i;
      sample(c, i + 1, gather);
      c.restore();
    }
  }
  return { draw, foreground, cloud };
}
export { storm };
