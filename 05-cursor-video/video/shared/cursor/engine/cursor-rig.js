import { createCubicBezier } from './bezier.js';
const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const CURSOR_THEMES = {
  shouzhuo: { accentColor: '#2f81f7', outerColor: '#fff' },
  orange: { accentColor: '#d97757', outerColor: '#fff' },
  jade: { accentColor: '#20b976', outerColor: '#fff' },
  github: { accentColor: '#2f81f7', outerColor: '#fff' },
};
const CURSOR_TILT_TIERS = {
  subtle: 22,
  approach: 28,
  strike: 48,
  exit: 52,
};
const CURSOR_CURVES = {
  approach: createCubicBezier(0.18, 0.88, 0.28, 1.0),
  strike: createCubicBezier(0.45, 0.0, 0.22, 1.0),
  exit: createCubicBezier(0.42, 0.0, 1.0, 0.6),
};
function analyzeCurvePeak(curve, samples = 240) {
  let maxDeriv = 0;
  let peakU = 0.34;
  for (let i = 1; i < samples; i += 1) {
    const u0 = (i - 1) / samples;
    const u1 = (i + 1) / samples;
    const d = (curve.progress(u1) - curve.progress(u0)) / (u1 - u0);
    if (d > maxDeriv) {
      maxDeriv = d;
      peakU = i / samples;
    }
  }
  return { peakU, maxDeriv: Math.max(1e-4, maxDeriv) };
}
function makeArcControlPoint(from, to, arcBias = 0.16) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 1e-6) return { x: from.x, y: from.y };
  const nx = -dy / dist;
  const ny = dx / dist;
  return {
    x: (from.x + to.x) * 0.5 + nx * dist * arcBias,
    y: (from.y + to.y) * 0.5 + ny * dist * arcBias,
  };
}
function evalQuadBezier(p0, ctrl, p1, u) {
  const inv = 1 - u;
  const x = inv * inv * p0.x + 2 * inv * u * ctrl.x + u * u * p1.x;
  const y = inv * inv * p0.y + 2 * inv * u * ctrl.y + u * u * p1.y;
  const dxdu = 2 * inv * (ctrl.x - p0.x) + 2 * u * (p1.x - ctrl.x);
  const dydu = 2 * inv * (ctrl.y - p0.y) + 2 * u * (p1.y - ctrl.y);
  return { x, y, dxdu, dydu };
}
function computeAdaptiveTiltDeg({
  vx,
  vy,
  refSpeed,
  tier = 'strike',
  maxTiltDeg = null,
  coordSystem = 'threejs',
  speedExponent = 0.85,
}) {
  const speed = Math.hypot(vx, vy);
  if (speed < 1e-5 || refSpeed <= 1e-5) return 0;
  const cap = maxTiltDeg != null ? maxTiltDeg : (CURSOR_TILT_TIERS[tier] ?? CURSOR_TILT_TIERS.strike);
  const speedNorm = clamp(speed / refSpeed, 0, 1);
  const dirX = Math.tanh(vx / (0.35 * refSpeed));
  const vyDown = coordSystem === 'threejs' ? -vy : vy;
  const dirFallback = (1 - Math.abs(dirX)) * Math.tanh(vyDown / (1.2 * refSpeed)) * 0.25;
  const dirFactor = clamp(dirX + dirFallback, -1, 1);
  const cwDeg = cap * Math.pow(speedNorm, speedExponent) * dirFactor;
  return coordSystem === 'threejs' ? -cwDeg : cwDeg;
}
function evalClickScale(elapsedSec, clickDurSec = 4 / 30) {
  if (elapsedSec <= 0 || elapsedSec >= clickDurSec) return 1;
  const u = clamp(elapsedSec / clickDurSec, 0, 1);
  return 1 - 0.18 * Math.sin(Math.PI * Math.pow(u, 0.75));
}
export {
  CURSOR_CURVES,
  CURSOR_THEMES,
  CURSOR_TILT_TIERS,
  analyzeCurvePeak,
  computeAdaptiveTiltDeg,
  evalClickScale,
  evalQuadBezier,
  makeArcControlPoint,
};
