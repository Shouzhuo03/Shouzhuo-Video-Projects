import { drawPoolCursor } from './cursors.js';
import { cursorRoute } from './route.js';
import {
  CURSOR_THEMES,
  evalClickScale,
  CURSOR_CURVES,
  analyzeCurvePeak,
  evalQuadBezier,
  computeAdaptiveTiltDeg,
  makeArcControlPoint,
} from './cursor-rig.js';
const durationSec = { approach: 0.48, strike: 0.56, exit: 0.36 };
const gestureFrames = { approach: 19, strike: 22, exit: 14 };
function cursorStyle({
  x,
  y,
  height,
  macro = false,
  size,
  kind = 'arrow',
  theme = 'shouzhuo',
  tiltDeg = 0,
  scale = 1,
  shadow = true,
  clickSec,
  tSec,
}) {
  if (!Object.hasOwn(CURSOR_THEMES, theme)) throw Error('未知光标主题 ' + theme);
  if (!['arrow', 'grab', 'hand'].includes(kind)) throw Error('未知光标形态 ' + kind);
  const px = size ?? height * (macro ? 0.1495 : 0.0921);
  if (![x, y, px, tiltDeg, scale].every(Number.isFinite) || px <= 0 || scale <= 0)
    throw Error('请检查热点坐标、尺寸与缩放');
  if (clickSec != null && ![clickSec, tSec].every(Number.isFinite))
    throw Error('点击需要 clickSec 与 tSec（秒）');
  const press = clickSec == null ? 1 : evalClickScale(tSec - clickSec);
  const { outerColor, accentColor: innerColor } = CURSOR_THEMES[theme];
  return {
    kind: kind === 'hand' ? 'grab' : kind,
    x,
    y,
    size: px,
    scale: scale * press,
    tiltDeg,
    shadow,
    outerColor,
    innerColor,
  };
}
function drawCursor(ctx, options) {
  const style = cursorStyle({ ...options, height: options.height ?? ctx.canvas?.height });
  ctx.save();
  try {
    ctx.globalAlpha = 1;
    drawPoolCursor(ctx, style);
  } finally {
    ctx.restore();
  }
}
function cursorMove({
  from,
  to,
  start = 0,
  duration,
  curve,
  arc,
  viewport,
  motion,
  size,
  via,
  fromTiltDeg,
  toTiltDeg,
  minScale,
  timing,
  carry,
  maxTiltDeg,
  heading,
  turnSec,
}) {
  const explicitCurve = curve !== undefined;
  motion ??= 'route';
  if (explicitCurve && !Object.hasOwn(CURSOR_CURVES, curve))
    throw Error('光标曲线可用 approach、strike、exit');
  if (!['classic', 'route'].includes(motion)) throw RangeError('请检查光标动作');
  if (
    viewport !== undefined &&
    (![viewport?.width, viewport?.height].every(Number.isFinite) ||
      viewport.width <= 0 ||
      viewport.height <= 0)
  )
    throw RangeError('需要正数画幅宽高');
  if (maxTiltDeg !== undefined && (!Number.isFinite(maxTiltDeg) || maxTiltDeg < 0))
    throw RangeError('倾角上限须为非负数');
  if (arc === undefined) arc = motion === 'route' && fromTiltDeg === null && toTiltDeg === null ? 0 : 0.16;
  if (
    ![from?.x, from?.y, to?.x, to?.y, start, arc].every(Number.isFinite) ||
    (duration != null && (!Number.isFinite(duration) || duration <= 0)) ||
    (size !== undefined && (!Number.isFinite(size) || size <= 0))
  )
    throw Error('请检查光标起止坐标、时间与弧度');
  const a = { x: from.x, y: from.y },
    b = { x: to.x, y: to.y };
  const distance = Math.hypot(b.x - a.x, b.y - a.y);
  const outside = (p) =>
    !!viewport && (p.x < 0 || p.x >= viewport.width || p.y < 0 || p.y >= viewport.height);
  const entering = outside(a),
    exiting = outside(b);
  const strike = curve === 'strike' && motion === 'classic';
  if (viewport && !strike) size ??= viewport.height * 0.0921;
  if (motion === 'route') {
    if (!size) throw RangeError('连续路径需要 viewport 或 size');
    const gesture = curve ?? (entering && !exiting ? 'approach' : 'strike');
    duration ??= via?.length ? 1.2 : gestureFrames[gesture] / 30;
    if (heading === 'travel' && maxTiltDeg !== undefined)
      throw RangeError('跟随路径时由切线控制方向，不能再指定 maxTiltDeg');
    if (turnSec !== undefined && heading !== 'travel')
      throw RangeError("turnSec 仅适用于 heading: 'travel'");
    if (timing === 'keyframes' && (explicitCurve || carry !== undefined))
      throw RangeError('逐点编排不能同时指定缓动曲线或衔接速度');
    return cursorRoute({
      from: a,
      to: b,
      via,
      fromTiltDeg,
      toTiltDeg,
      minScale,
      curve: gesture,
      arc,
      timing,
      carry,
      maxTiltDeg,
      heading,
      turnSec,
      entering,
      exiting,
      size,
      start,
      duration,
    });
  }
  if ([via, fromTiltDeg, toTiltDeg, minScale, timing, carry, heading, turnSec].some((v) => v !== undefined))
    throw RangeError("途经点、端点朝向和最小缩放需要 motion: 'route'");
  curve ??= 'approach';
  duration ??= durationSec[curve];
  const ctrl = makeArcControlPoint(a, b, arc);
  const ease = CURSOR_CURVES[curve];
  const refSpeed = (distance * analyzeCurvePeak(ease).maxDeriv) / duration;
  const style = size === undefined ? {} : { size };
  function at(tSec) {
    if (!Number.isFinite(tSec)) throw Error('采样时间须为秒数');
    if (tSec < start) return { ...a, ...style, tiltDeg: 0 };
    if (tSec >= start + duration) return { ...b, ...style, tiltDeg: 0 };
    const u = (tSec - start) / duration;
    const { x, y, dxdu, dydu } = evalQuadBezier(a, ctrl, b, ease.progress(u));
    const speed = ease.speed(u) / duration;
    return {
      x,
      y,
      ...style,
      tiltDeg: computeAdaptiveTiltDeg({
        vx: dxdu * speed,
        vy: dydu * speed,
        refSpeed,
        maxTiltDeg,
        tier: curve,
        coordSystem: 'canvas2d',
      }),
    };
  }
  return at;
}
export { cursorMove, drawCursor };
