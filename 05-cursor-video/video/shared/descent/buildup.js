const lead = 42,
  burst = 6,
  exposures = lead + burst;
function buildTiming(params) {
  const duration = Math.max(24, Math.min(78, Math.round(params.cloudFrames ?? lead)));
  return {
    frames: duration + burst,
    source: (t) => (t < duration ? (lead * t) / duration : lead + (t - duration)),
  };
}
export { buildTiming, burst, exposures, lead };
