function sample(keys, frame) {
  const channels = (keys[0].length - 1) / 2;
  if (frame <= keys[0][0]) return keys[0].slice(1, 1 + channels);
  if (frame >= keys.at(-1)[0]) return keys.at(-1).slice(1, 1 + channels);
  const i = keys.findIndex((key) => key[0] >= frame);
  const a = keys[i - 1],
    b = keys[i];
  const span = b[0] - a[0],
    u = (frame - a[0]) / span,
    v = 1 - u;
  const values = [];
  for (let j = 1; j <= channels; j++) {
    values.push(
      a[j] +
        (b[j] - a[j]) * u * u * (1 + 2 * v) +
        span * u * v * (v * a[j + channels] - u * b[j + channels]),
    );
  }
  return values;
}
export { sample };
