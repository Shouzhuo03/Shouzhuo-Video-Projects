const FISHEYE_ANGLE_SCALE = 1.54;
function computeFisheyeOverscan(distortionK) {
  const k = Math.max(0, Math.min(0.92, Number(distortionK) || 0));
  const a = k * FISHEYE_ANGLE_SCALE;
  if (a < 0.0005) return 1.0;
  return Math.tan(a) / a;
}
export { FISHEYE_ANGLE_SCALE, computeFisheyeOverscan };
