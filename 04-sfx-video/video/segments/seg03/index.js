import * as THREE from 'three';
import { createCubicBezier } from '../../shared/motion-curves.js';
import {
  CURSOR_CURVES,
  makeArcControlPoint,
  evalQuadBezier,
  computeAdaptiveTiltDeg,
  evalClickScale,
  evaluateLaggedTagAnchor,
} from '../../cursor/cursor-rig.js';
import { drawPoolCursor } from '../../cursor/cursors.js';
import {
  NeonEngine,
  NeonSign,
  createNeonStudioWall,
  createNeonSignLightBank,
  buildSignStandoffs,
  detHash,
  detNoise1D,
} from '../../shared/neon/index.js';

const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smoothstep = (e0, e1, x) => {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
};

function wrapDeg(deg) {
  let d = ((deg + 180) % 360 + 360) % 360 - 180;
  if (d <= -180) d += 360;
  return d;
}

function lerpAngleDeg(a, b, t) {
  return wrapDeg(a + wrapDeg(b - a) * t);
}

function snapFps(sec, fps) {
  return Math.round(sec * fps) / fps;
}

const FONT_STACK = '"Video Sans", "PingFang SC", -apple-system, sans-serif';

const CURSOR_THEMES = [
  { id: 'blue', accentColor: '#2f81f7', label: '守拙' },
  { id: 'orange', accentColor: '#d97757', label: '守拙' },
  { id: 'indigo', accentColor: '#7c63f5', label: '守拙' },
];

const ARROW_NATURAL_TIP_DEG = 122;

const FALLBACK_SEG02_PARAMS = {
  wallPadding: 1.28,
  geminiDropScreens: 0.85,
  deepseekOffsetXScreens: 1.08,
  deepseekOffsetYScreens: 0.78,
  whaleScale: 2.1,
  whaleGap: 1.47,
  tubeRadius: 0.056,
  bloomIntensity: 0.8,
  wallLightIntensity: 7.4,
  wallNormalDepth: 1.35,
  unlitWallRim: 0.45,
};

export const DEFAULT_PARAMS = {
  text1: '开源在这个仓库',
  text2: 'Shouzhuo03/Shouzhuo-SFX-skill',
  text3: '发给你的Ai',
  flashDecayDur: 0.54,
  wallFlightDur: 2.65,
  geminiSwirlDur: 0.50,
  ascendDur: 1.40,
  workDragDur: 4.80,
  finalHoldDur: 2.20,
  cursorScale: 1.30,
  textScale: 1.18,
  boxBorderWidth: 4.5,
  dragTiltScale: 1.60,
  finalTiltScale: 1.20,
  camFollowStrength: 0.0,
};

const WALL_SPINE_CURVE = createCubicBezier(0.36, 0.04, 0.28, 1.0);
const ASCEND_CURSOR_CURVE = createCubicBezier(0.46, 0.0, 0.24, 1.0);
const ASCEND_CAM_CURVE = createCubicBezier(0.56, 0.0, 0.20, 1.0);
const DRAG_SWEEP_CURVE = createCubicBezier(0.24, 0.86, 0.22, 1.0);
const TWEAK_CURVE = createCubicBezier(0.38, 0.0, 0.18, 1.0);
const PARK_CURVE = createCubicBezier(0.26, 0.82, 0.28, 1.0);
const HIGHLIGHT_DRAG_CURVE = createCubicBezier(0.32, 0.0, 0.22, 1.0);

function subtleLiveHum(time, seed) {
  const slow = (detNoise1D(time * 2.2 + seed * 17.3) - 0.5) * 0.022;
  const micro = (detNoise1D(time * 26.0 + seed * 41.7) - 0.5) * 0.010;
  return 1.0 + slow + micro;
}

function evalCubicBezier2D(p0, p1, p2, p3, u) {
  const inv = 1 - u;
  const inv2 = inv * inv;
  const u2 = u * u;
  const x = inv2 * inv * p0.x + 3 * inv2 * u * p1.x + 3 * inv * u2 * p2.x + u2 * u * p3.x;
  const y = inv2 * inv * p0.y + 3 * inv2 * u * p1.y + 3 * inv * u2 * p2.y + u2 * u * p3.y;
  const dx = 3 * inv2 * (p1.x - p0.x) + 6 * inv * u * (p2.x - p1.x) + 3 * u2 * (p3.x - p2.x);
  const dy = 3 * inv2 * (p1.y - p0.y) + 6 * inv * u * (p2.y - p1.y) + 3 * u2 * (p3.y - p2.y);
  return { x, y, dx, dy };
}

function roundRectPath(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function buildSchedule(params, fps) {
  const flashDecayDur = clamp(Number(params.flashDecayDur ?? 0.54), 0.16, 1.20);
  const wallFlightDur = clamp(Number(params.wallFlightDur ?? 2.65), 0.90, 4.20);
  const geminiSwirlDur = clamp(Number(params.geminiSwirlDur ?? 0.50), 0.20, 1.30);
  const ascendDur = clamp(Number(params.ascendDur ?? 1.40), 0.60, 2.40);
  const workDragDur = clamp(Number(params.workDragDur ?? 4.80), 1.60, 6.00);
  const finalHoldDur = clamp(Number(params.finalHoldDur ?? 2.20), 0.80, 5.50);

  const tFlightStart = snapFps(0.033, fps);
  const tGeminiArr = snapFps(tFlightStart + wallFlightDur, fps);
  const tAscendStart = snapFps(tGeminiArr + geminiSwirlDur, fps);
  const tWorkStart = snapFps(tAscendStart + ascendDur, fps);
  const tSettle = snapFps(tWorkStart + workDragDur, fps);
  const durationSec = snapFps(tSettle + finalHoldDur, fps);

  return {
    flashDecayDur,
    wallFlightDur,
    geminiSwirlDur,
    ascendDur,
    workDragDur,
    finalHoldDur,
    tFlightStart,
    tGeminiArr,
    tAscendStart,
    tWorkStart,
    tSettle,
    durationSec,
  };
}

function createCrispOverlay(width, height) {
  const ovCanvas = document.createElement('canvas');
  ovCanvas.width = width;
  ovCanvas.height = height;
  const ctx = ovCanvas.getContext('2d');

  const texture = new THREE.CanvasTexture(ovCanvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = false;

  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const geo = new THREE.PlaneGeometry(2, 2);
  const mat = new THREE.MeshBasicMaterial({
    map: texture,
    transparent: true,
    toneMapped: false,
    depthTest: false,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  scene.add(mesh);

  function resize(newW, newH) {
    if (ovCanvas.width === newW && ovCanvas.height === newH) return;
    ovCanvas.width = newW;
    ovCanvas.height = newH;
  }

  function dispose() {
    texture.dispose();
    geo.dispose();
    mat.dispose();
  }

  return { canvas: ovCanvas, ctx, texture, scene, camera, resize, dispose };
}

export async function createSegment({ canvas, width, height, fps = 30 }) {
  let params = { ...DEFAULT_PARAMS };
  let seg02Params = { ...FALLBACK_SEG02_PARAMS };

  await Promise.all([
    fetch(`/video/segments/seg03/params.json?v=${Date.now()}`, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((saved) => {
        if (saved) params = { ...DEFAULT_PARAMS, ...saved };
      })
      .catch(() => {}),
    fetch(`/video/segments/seg02/params.json?v=${Date.now()}`, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((saved) => {
        if (saved) seg02Params = { ...FALLBACK_SEG02_PARAMS, ...saved };
      })
      .catch(() => {}),
  ]);

  let schedule = buildSchedule(params, fps);

  const engine = new NeonEngine({
    canvas,
    width,
    height,
    pixelRatio: 1,
    preserveDrawingBuffer: true,
    optical: {
      exposure: 1.08,
      bloomIntensity: seg02Params.bloomIntensity,
      bloomThreshold: 1.02,
      bloomRadius: 0.56,
      backdropSpill: 0.0,
      vignette: 0.0,
      glassReflectivity: 1.18,
      coreBrightness: 1.0,
      filmGrain: 0.0,
      transparentBackground: false,
    },
  });
  engine.setCameraOverride(true);
  engine.scene.background = new THREE.Color(0x020308);

  const studioWall = createNeonStudioWall({
    width: 112,
    height: 72,
    wallZ: -0.38,
    repeatX: 12.8,
    repeatY: 8.2,
    normalScale: seg02Params.wallNormalDepth,
    lightCount: 0,
  });
  engine.scene.add(studioWall.mesh);

  const unlitWallGrazingLight = new THREE.PointLight(0x88b2ff, seg02Params.unlitWallRim * 2.6, 22.0, 1.85);
  engine.scene.add(unlitWallGrazingLight);

  const geminiGroup = new THREE.Group();
  const deepseekGroup = new THREE.Group();
  engine.scene.add(geminiGroup);
  engine.scene.add(deepseekGroup);

  const geminiLights = createNeonSignLightBank({
    wallZ: studioWall.wallZ,
    lightCount: 6,
    colorHex: 0xff4c08,
  });
  geminiGroup.add(geminiLights.group);

  const deepseekLights = createNeonSignLightBank({
    wallZ: studioWall.wallZ,
    lightCount: 6,
    colorHex: 0x0b44ff,
  });
  deepseekGroup.add(deepseekLights.group);

  const overlay = createCrispOverlay(width, height);

  const warmBg = new THREE.Color(0x030202);
  const coolBg = new THREE.Color(0x020308);
  const pureBlack = new THREE.Color(0x000000);
  const warmAmbient = new THREE.Color(0x1c100a);
  const coolAmbient = new THREE.Color(0x0b1224);
  const warmKey = new THREE.Color(0xffc088);
  const coolKey = new THREE.Color(0x6e9eff);
  const warmRim = new THREE.Color(0xff5a18);
  const coolRim = new THREE.Color(0x1848ff);
  const warmGrazing = new THREE.Color(0xffc99e);
  const coolGrazing = new THREE.Color(0x88b2ff);

  function applyBlendedMood(coolWeight, darknessWeight = 0) {
    const w = clamp(coolWeight, 0, 1);
    const dk = clamp(darknessWeight, 0, 1);
    const lightGain = 1 - dk;
    engine.scene.background.copy(warmBg).lerp(coolBg, w).lerp(pureBlack, dk);
    engine.ambientLight.color.copy(warmAmbient).lerp(coolAmbient, w);
    engine.ambientLight.intensity = lerp(0.22, 0.24, w) * lightGain;
    engine.keyLight.color.copy(warmKey).lerp(coolKey, w);
    engine.keyLight.intensity = lerp(0.40, 0.42, w) * lightGain;
    engine.rimLight.color.copy(warmRim).lerp(coolRim, w);
    engine.rimLight.intensity = lerp(0.32, 0.36, w) * lightGain;
    unlitWallGrazingLight.color.copy(warmGrazing).lerp(coolGrazing, w);
    unlitWallGrazingLight.intensity = seg02Params.unlitWallRim * lerp(2.4, 2.6, w) * lightGain;
  }

  function buildTubeOptions(radius) {
    return {
      radius,
      coreRadiusRatio: 0.42,
      tubularDensity: 52,
      radialSegments: 20,
      endBendBack: true,
      endBendDepth: 0.14,
      electrodeCaps: false,
      cornerFillet: Math.max(0.030, radius * 0.68),
      electrodeDimLength: 0.055,
    };
  }

  const tubeOptions = buildTubeOptions(seg02Params.tubeRadius);

  const geminiSign = new NeonSign(
    [
      {
        type: 'shape',
        shape: 'sparkle',
        x: -0.92,
        y: 0.02,
        size: 1.18,
        tag: 'hero-sparkle',
      },
      {
        type: 'text',
        text: 'Gemini 4 Neon',
        x: 0.20,
        y: 0.0,
        size: 1.0,
        letterSpacing: 0.14,
        tag: 'hero-text',
      },
    ],
    {
      color: 'geminiOrange',
      tubeOptions,
      autoCenter: true,
    },
  );
  geminiSign.setGlobalOptical(engine.optical.coreBrightness, engine.optical.glassReflectivity);
  geminiGroup.add(geminiSign.root);
  const geminiStandoffs = buildSignStandoffs(geminiSign, studioWall.wallZ, 1);
  geminiGroup.add(geminiStandoffs.group);
  geminiLights.configureForSign(geminiSign, 0xff4c08);

  const whaleRadius = seg02Params.tubeRadius * 0.90;
  const deepseekSign = new NeonSign(
    [
      {
        type: 'shape',
        shape: 'deepseekWhale',
        x: -seg02Params.whaleGap,
        y: 0.06,
        size: seg02Params.whaleScale,
        aspect: 1.04,
        radius: whaleRadius,
        tag: 'ds-whale',
      },
      {
        type: 'text',
        text: 'deepseek',
        x: 0.08,
        y: 0.0,
        size: 1.18,
        letterSpacing: 0.14,
        tag: 'ds-text',
      },
    ],
    {
      color: 'deepseekBlue',
      tubeOptions,
      autoCenter: true,
    },
  );
  deepseekSign.setGlobalOptical(engine.optical.coreBrightness, engine.optical.glassReflectivity);
  deepseekGroup.add(deepseekSign.root);
  const deepseekStandoffs = buildSignStandoffs(deepseekSign, studioWall.wallZ, 1);
  deepseekGroup.add(deepseekStandoffs.group);
  deepseekLights.configureForSign(deepseekSign, 0x0b44ff);

  let fixedCamZ = 14.0;
  let visHalfW = 5.7;
  let visHalfH = 4.3;
  let geminiStartY = 7.4;
  let dsPosX = 12.6;
  let dsPosY = 6.8;
  let wsCenterY = 18.0;

  function updateWallLayout() {
    const gZ = engine.computeSignDistance(geminiSign, seg02Params.wallPadding);
    const dZ = engine.computeSignDistance(deepseekSign, seg02Params.wallPadding);
    fixedCamZ = Math.max(gZ, dZ);

    const vFovRad = THREE.MathUtils.degToRad(engine.camera.fov);
    visHalfH = fixedCamZ * Math.tan(vFovRad * 0.5);
    visHalfW = visHalfH * engine.camera.aspect;

    const gSize = new THREE.Vector3();
    geminiSign.boundingBox.getSize(gSize);

    const fullFrameW = visHalfW * 2;
    const fullFrameH = visHalfH * 2;

    const minDropY = visHalfH + gSize.y * 0.5 + 0.65;
    geminiStartY = Math.max(minDropY, fullFrameH * seg02Params.geminiDropScreens);

    const minClearX = visHalfW + gSize.x * 0.5 + 1.6;
    const minClearY = visHalfH + gSize.y * 0.5 + 1.2;
    dsPosX = Math.max(minClearX, fullFrameW * seg02Params.deepseekOffsetXScreens);
    dsPosY = Math.max(minClearY, fullFrameH * seg02Params.deepseekOffsetYScreens);

    wsCenterY = fullFrameH * 2.18;

    geminiGroup.position.set(0, 0, 0);
    deepseekGroup.position.set(dsPosX, -dsPosY, 0);
    studioWall.mesh.position.set(dsPosX * 0.5, (geminiStartY - dsPosY) * 0.5, studioWall.wallZ);
  }

  updateWallLayout();

  function measureBoxes() {
    const ctx = overlay.ctx;
    const scale = clamp(Number(params.textScale ?? 1.0), 0.65, 1.45);
    const texts = [
      String(params.text1 || '开源在这个仓库'),
      String(params.text2 || 'Shouzhuo03/Shouzhuo-SFX-skill'),
      String(params.text3 || '发给你的Ai'),
    ];
    const basePxRatios = [0.075, 0.056, 0.075];
    const maxBoxW = width * 0.84;

    return texts.map((text, idx) => {
      let fontPx = Math.round(height * basePxRatios[idx] * scale);
      const weight = 700;
      const trackingRatio = idx === 1 ? -0.014 : -0.020;

      const calcMetrics = (px) => {
        ctx.font = `${weight} ${px}px ${FONT_STACK}`;
        const chars = Array.from(text);
        const tracking = px * trackingRatio;
        const charWidths = chars.map((ch) => ctx.measureText(ch).width);
        const tw = charWidths.reduce((a, b) => a + b, 0) + tracking * Math.max(0, chars.length - 1);
        const padX = Math.round(px * 0.44);
        const padY = Math.round(px * 0.28);
        const bw = tw + padX * 2;
        const bh = Math.round(px * 1.18 + padY * 2);
        return { chars, charWidths, tw, bw, bh, tracking, padX, padY };
      };

      let m = calcMetrics(fontPx);
      if (m.bw > maxBoxW) {
        fontPx = Math.max(20, Math.floor(fontPx * (maxBoxW / m.bw)));
        m = calcMetrics(fontPx);
      }

      const hlCount = Math.min(2, m.chars.length);
      let hlStartPx = -m.tw * 0.5;
      let hlW = 0;
      for (let i = 0; i < hlCount; i += 1) {
        hlW += m.charWidths[i];
        if (i < hlCount - 1) hlW += m.tracking;
      }
      const hlPad = fontPx * 0.06;
      const hlLeftPx = hlStartPx - hlPad;
      const hlRightPx = hlStartPx + hlW + hlPad;
      const hlTopPx = -fontPx * 0.62;
      const hlHeightPx = fontPx * 1.24;

      const worldW = (m.bw / width) * (visHalfW * 2);
      const worldH = (m.bh / height) * (visHalfH * 2);
      const hlLeftWorld = (hlLeftPx / width) * (visHalfW * 2);
      const hlRightWorld = (hlRightPx / width) * (visHalfW * 2);

      return {
        idx,
        text,
        accentColor: CURSOR_THEMES[idx].accentColor,
        fontPx,
        weight,
        tracking: m.tracking,
        boxW: m.bw,
        boxH: m.bh,
        worldW,
        worldH,
        hlLeftPx,
        hlRightPx,
        hlTopPx,
        hlHeightPx,
        hlLeftWorld,
        hlRightWorld,
      };
    });
  }

  let boxMetas = measureBoxes();

  function computeShimmerState(t) {
    const dur = schedule.flashDecayDur;
    if (t >= dur) {
      return { active: false, flickerMult: 1, bloomAdd: 0, lightMult: 1, jitterAmt: 0 };
    }
    const u = clamp(t / Math.max(0.08, dur), 0, 1);
    const dip = Math.sin(Math.PI * clamp((u - 0.14) / 0.34, 0, 1)) * (u >= 0.14 && u <= 0.48 ? 1 : 0);
    const lift = Math.sin(Math.PI * clamp((u - 0.42) / 0.36, 0, 1)) * (u >= 0.42 && u <= 0.78 ? 1 : 0);
    const flickerMult = 1.0 - 0.16 * dip + 0.08 * lift;
    return {
      active: true,
      flickerMult,
      bloomAdd: Math.max(0, (flickerMult - 1.0) * 0.45),
      lightMult: lerp(1.0, flickerMult, 0.7),
      jitterAmt: 0.05 * (1 - u),
    };
  }

  function getOutroPlayTimings() {
    const wDur = schedule.workDragDur;
    const hDur = schedule.finalHoldDur;
    const t0 = schedule.tWorkStart;
    const tSettle = schedule.tSettle;

    const b0Done = t0 + 0.74 * wDur;
    const hlApproach0 = b0Done + 0.32;
    const hlPress0 = hlApproach0 + 0.28;
    const hlDrag0 = hlPress0 + 0.07;
    const hlDrag1 = hlDrag0 + 0.38;
    const hlRelease1 = hlDrag1 + 0.08;
    const hlDrift1 = hlRelease1 + 0.45;

    const b2Done = t0 + 0.90 * wDur;
    const tiltGrabApproach = b2Done + 0.22;
    const tiltGrabStart = tiltGrabApproach + 0.24;
    const tiltDragEnd = tiltGrabStart + 0.36;
    const tiltReleaseEnd = tiltDragEnd + 0.24;

    const attackStart = Math.min(tSettle + hDur * 0.26, schedule.durationSec - 1.22);
    const attackWindupEnd = attackStart + 0.18;
    const attackBonk = attackWindupEnd + 0.22;
    const attackRecoilEnd = attackBonk + 0.42;
    const attackCounterEnd = attackRecoilEnd + 0.34;

    return {
      hlApproach0,
      hlPress0,
      hlDrag0,
      hlDrag1,
      hlRelease1,
      hlDrift1,
      tiltGrabApproach,
      tiltGrabStart,
      tiltDragEnd,
      tiltReleaseEnd,
      attackStart,
      attackWindupEnd,
      attackBonk,
      attackRecoilEnd,
      attackCounterEnd,
    };
  }

  function getBoxFinalLayout() {
    const fullH = visHalfH * 2;
    const finalTilt = Number(params.finalTiltScale ?? 1.2);
    return [
      {
        finalX: 0,
        finalY: wsCenterY + fullH * 0.245,
        finalDeg: -2.2 * finalTilt,
        roughX: -visHalfW * 0.11,
        roughY: wsCenterY + fullH * 0.275,
        roughDeg: -5.4,
        startX: -visHalfW * 1.18,
        startY: wsCenterY + visHalfH * 0.82,
        startDeg: -12.5,
        arcBias: 0.18,
        dragStart: 0.00,
        dragEnd: 0.40,
        tweakStart: 0.52,
        tweakEnd: 0.74,
        parkEnd: 0.84,
        gripFracX: 0.04,
        gripFracY: -0.04,
        parkOffsetW: 0.52,
        parkOffsetH: -0.26,
      },
      {
        finalX: 0,
        finalY: wsCenterY + fullH * 0.005,
        finalDeg: 1.4 * finalTilt,
        roughX: visHalfW * 0.10,
        roughY: wsCenterY - fullH * 0.032,
        roughDeg: 6.2,
        startX: visHalfW * 1.32,
        startY: wsCenterY + visHalfH * 0.24,
        startDeg: 11.5,
        arcBias: -0.15,
        dragStart: 0.12,
        dragEnd: 0.54,
        tweakStart: 0.62,
        tweakEnd: 0.84,
        parkEnd: 0.94,
        gripFracX: 0.02,
        gripFracY: -0.05,
        parkOffsetW: 0.36,
        parkOffsetH: 0.85,
      },
      {
        finalX: 0,
        finalY: wsCenterY - fullH * 0.235,
        finalDeg: -1.8 * finalTilt,
        roughX: -visHalfW * 0.09,
        roughY: wsCenterY - fullH * 0.275,
        roughDeg: -5.8,
        startX: -visHalfW * 1.08,
        startY: wsCenterY - visHalfH * 0.92,
        startDeg: -11.0,
        arcBias: -0.18,
        dragStart: 0.24,
        dragEnd: 0.64,
        tweakStart: 0.70,
        tweakEnd: 0.90,
        parkEnd: 0.96,
        gripFracX: -0.03,
        gripFracY: -0.04,
        parkOffsetW: 0.53,
        parkOffsetH: -0.22,
      },
    ];
  }

  function localToBoxWorld(boxState, localX, localY) {
    const radCCW = (-boxState.rotDeg * Math.PI) / 180;
    const c = Math.cos(radCCW);
    const s = Math.sin(radCCW);
    return {
      x: boxState.x + localX * c - localY * s,
      y: boxState.y + localX * s + localY * c,
    };
  }

  function sampleBoxState(bIdx, t) {
    const layout = getBoxFinalLayout()[bIdx];
    const meta = boxMetas[bIdx];
    const dragTiltScale = clamp(Number(params.dragTiltScale ?? 1.0), 0, 2.0);
    const play = getOutroPlayTimings();

    const wDur = schedule.workDragDur;
    const tDrag0 = schedule.tWorkStart + layout.dragStart * wDur;
    const tDrag1 = schedule.tWorkStart + layout.dragEnd * wDur;
    const tTweak0 = schedule.tWorkStart + layout.tweakStart * wDur;
    const tTweak1 = schedule.tWorkStart + layout.tweakEnd * wDur;
    const tPark1 = schedule.tWorkStart + layout.parkEnd * wDur;

    const preReveal = tDrag0 - 0.14;
    if (t < preReveal) {
      return {
        visible: false,
        alpha: 0,
        scale: 0.85,
        x: layout.startX,
        y: layout.startY,
        rotDeg: layout.startDeg * dragTiltScale,
        gripX: layout.startX,
        gripY: layout.startY,
        parkX: layout.finalX + meta.worldW * layout.parkOffsetW,
        parkY: layout.finalY + meta.worldH * layout.parkOffsetH,
        hlProgress: 0,
        hlPop: 0,
        phase: 'hidden',
        tDrag0,
        tDrag1,
        tTweak0,
        tTweak1,
        tPark1,
      };
    }

    let x = layout.startX;
    let y = layout.startY;
    let rotDeg = layout.startDeg * dragTiltScale;
    const alpha = smoothstep(preReveal, tDrag0 + 0.08, t);
    const scale = lerp(0.86, 1.0, smoothstep(preReveal, tDrag0 + 0.14, t));
    let phase = 'dragging';

    const pStart = { x: layout.startX, y: layout.startY };
    const pRough = { x: layout.roughX, y: layout.roughY };
    const ctrlDrag = makeArcControlPoint(pStart, pRough, layout.arcBias);

    if (t <= tDrag0) {
      x = layout.startX;
      y = layout.startY;
      rotDeg = layout.startDeg * dragTiltScale;
      phase = 'grab_in';
    } else if (t <= tDrag1) {
      const rawU = clamp((t - tDrag0) / Math.max(0.05, tDrag1 - tDrag0), 0, 1);
      const u = DRAG_SWEEP_CURVE.progress(rawU);
      const ev = evalQuadBezier(pStart, ctrlDrag, pRough, u);
      x = ev.x;
      y = ev.y;

      const swing = Math.sin(rawU * Math.PI) * (bIdx === 1 ? 3.8 : -3.6);
      const settleBounce = Math.sin(rawU * Math.PI * 2.0) * Math.exp(-rawU * 3.2) * 2.2;
      rotDeg = (lerp(layout.startDeg, layout.roughDeg, smoothstep(0.0, 0.92, rawU)) + swing + settleBounce) * dragTiltScale;
      phase = 'dragging';
    } else if (t < tTweak0) {
      const dt = t - tDrag1;
      const damp = Math.exp(-dt * 14.0) * Math.sin(dt * 22.0) * 1.3 * dragTiltScale;
      x = layout.roughX;
      y = layout.roughY;
      rotDeg = layout.roughDeg * dragTiltScale + damp;
      phase = 'pause_before_tweak';
    } else if (t <= tTweak1) {
      const rawU = clamp((t - tTweak0) / Math.max(0.05, tTweak1 - tTweak0), 0, 1);
      const u = TWEAK_CURVE.progress(rawU);
      const ctrlTweak = makeArcControlPoint(
        { x: layout.roughX, y: layout.roughY },
        { x: layout.finalX, y: layout.finalY },
        bIdx === 1 ? 0.14 : -0.14,
      );
      const ev = evalQuadBezier(
        { x: layout.roughX, y: layout.roughY },
        ctrlTweak,
        { x: layout.finalX, y: layout.finalY },
        u,
      );
      x = ev.x;
      y = ev.y;
      const startRot = layout.roughDeg * dragTiltScale;
      const levelOvershoot = Math.sin(rawU * Math.PI) * (bIdx === 1 ? -1.4 : 1.4) * dragTiltScale;
      rotDeg = lerp(startRot, layout.finalDeg, u) + levelOvershoot * (1 - rawU * 0.6);
      phase = 'tweaking';
    } else {
      const dt = t - tTweak1;
      const settleDamp = Math.exp(-dt * 16.0) * Math.sin(dt * 26.0) * 0.75 * dragTiltScale;
      x = layout.finalX;
      y = layout.finalY;
      rotDeg = layout.finalDeg + settleDamp;
      phase = t <= tPark1 ? 'parking' : 'settled';

      if (bIdx === 2 && t >= play.tiltGrabStart) {
        const extraAngle = 4.6;  
        if (t <= play.tiltDragEnd) {
          const tu = TWEAK_CURVE.progress(clamp((t - play.tiltGrabStart) / Math.max(0.05, play.tiltDragEnd - play.tiltGrabStart), 0, 1));
          rotDeg = layout.finalDeg + extraAngle * tu;
          y = layout.finalY + visHalfH * 0.018 * Math.sin(tu * Math.PI);
        } else {
          const dt2 = t - play.tiltDragEnd;
          const springBounce = Math.exp(-dt2 * 13.0) * Math.sin(dt2 * 24.0) * 1.1;
          rotDeg = layout.finalDeg + extraAngle + springBounce;
        }
      }
    }

    let hlPop = 0;
    let hlProgress = 0;
    if (bIdx === 0 && t >= play.hlPress0) {
      hlPop = smoothstep(play.hlPress0, play.hlDrag0, t);
      if (t >= play.hlDrag0) {
        const rawU = clamp((t - play.hlDrag0) / Math.max(0.05, play.hlDrag1 - play.hlDrag0), 0, 1);
        hlProgress = HIGHLIGHT_DRAG_CURVE.progress(rawU);
      }
    }

    const baseState = { x, y, rotDeg };
    const gripPt = localToBoxWorld(baseState, meta.worldW * layout.gripFracX, meta.worldH * layout.gripFracY);
    const parkX = layout.finalX + meta.worldW * layout.parkOffsetW + visHalfW * 0.035;
    const parkY = layout.finalY + meta.worldH * layout.parkOffsetH - visHalfH * 0.035;

    return {
      visible: true,
      alpha,
      scale,
      x,
      y,
      rotDeg,
      gripX: gripPt.x,
      gripY: gripPt.y,
      parkX,
      parkY,
      hlProgress,
      hlPop,
      phase,
      tDrag0,
      tDrag1,
      tTweak0,
      tTweak1,
      tPark1,
    };
  }

  const ENTRY_OFFSETS = [0.00, 0.11, 0.22];

  function evalWallSpine(u) {
    const p0 = { x: dsPosX + visHalfW * 1.26, y: -dsPosY };
    const p1 = { x: dsPosX * 0.62, y: -dsPosY * 1.06 };
    const p2 = { x: dsPosX * 0.10, y: -dsPosY * 0.28 };
    const p3 = { x: 0, y: 0 };
    return evalCubicBezier2D(p0, p1, p2, p3, clamp(u, 0, 1));
  }

  const FLIGHT_PROFILES = [
    {
      turns: 1.60,
      phase0: 0.35,
      ampN: 0.44,
      ampT: 0.15,
      entryYOffset: 0.42,
      leadBias: 0.040,
      swirlAngle0: 0.35,
      swirlTurns: 0.60,
      ascendTurns: 1.15,
    },
    {
      turns: 1.25,
      phase0: 0.35 + (Math.PI * 2) / 3,
      ampN: 0.52,
      ampT: 0.19,
      entryYOffset: -0.40,
      leadBias: 0.00,
      swirlAngle0: 0.35 + (Math.PI * 2) / 3,
      swirlTurns: 0.60,
      ascendTurns: 1.15,
    },
    {
      turns: 1.95,
      phase0: 0.35 + (Math.PI * 4) / 3,
      ampN: 0.36,
      ampT: 0.16,
      entryYOffset: 0.06,
      leadBias: -0.032,
      swirlAngle0: 0.35 + (Math.PI * 4) / 3,
      swirlTurns: 0.60,
      ascendTurns: 1.15,
    },
  ];

  function evalGeminiSwirlPoint(cIdx, swirlU) {
    const prof = FLIGHT_PROFILES[cIdx];
    const u = clamp(swirlU, 0, 1);
    const ang = prof.swirlAngle0 + u * prof.swirlTurns * Math.PI * 2;
    const shrink = smoothstep(0.35, 1.0, u);
    const rX = lerp(visHalfW * 0.46, visHalfW * 0.34, shrink);
    const rY = lerp(visHalfH * 0.38, visHalfH * 0.28, shrink);
    return {
      x: Math.cos(ang) * rX,
      y: Math.sin(ang) * rY,
      ang,
      rX,
      rY,
    };
  }

  function evalRawCursorPos(cIdx, t) {
    const prof = FLIGHT_PROFILES[cIdx];
    const t0 = schedule.tFlightStart + ENTRY_OFFSETS[cIdx];

    if (t <= t0) {
      return {
        visible: false,
        x: dsPosX + visHalfW * 1.26,
        y: -dsPosY + visHalfH * prof.entryYOffset,
        depthSin: 0,
        popScale: 1,
        classicBlend: 0,
        clickScale: 1,
        forceRotDeg: null,
        mode: 'offscreen_right',
      };
    }

    if (t <= schedule.tGeminiArr) {
      const flightSpan = Math.max(0.25, schedule.tGeminiArr - t0);
      const rawU = clamp((t - t0) / flightSpan, 0, 1);
      const uSpine = clamp(WALL_SPINE_CURVE.progress(rawU) + prof.leadBias * Math.sin(Math.PI * rawU), 0, 1);
      const sp = evalWallSpine(uSpine);
      const tLen = Math.max(1e-4, Math.hypot(sp.dx, sp.dy));
      const tx = sp.dx / tLen;
      const ty = sp.dy / tLen;
      const nx = -ty;
      const ny = tx;

      const smoothPhaseU = rawU * (1.06 - 0.06 * rawU);
      const helixAng = prof.phase0 + prof.turns * Math.PI * 2 * smoothPhaseU;
      const entryFade = smoothstep(0.0, 0.22, rawU);
      const arrBlend = smoothstep(0.74, 1.0, rawU);

      const entryOffY = visHalfH * prof.entryYOffset * (1 - entryFade);
      const loopAmp = Math.sin(Math.PI * rawU) * (1 - arrBlend * 0.45);
      const offN = Math.sin(helixAng) * visHalfH * prof.ampN * entryFade * (0.46 + 0.62 * loopAmp);
      const offT = Math.cos(helixAng) * visHalfW * prof.ampT * entryFade * (0.36 + 0.62 * loopAmp);

      const flyX = sp.x + nx * offN + tx * offT;
      const flyY = sp.y + entryOffY + ny * offN + ty * offT;

      const swirlEntry = evalGeminiSwirlPoint(cIdx, 0);
      const x = lerp(flyX, swirlEntry.x, arrBlend);
      const y = lerp(flyY, swirlEntry.y, arrBlend);

      return {
        visible: true,
        x,
        y,
        depthSin: Math.sin(helixAng) * entryFade * (1 - arrBlend) + Math.sin(swirlEntry.ang) * arrBlend,
        popScale: 1,
        classicBlend: 0,
        clickScale: 1,
        forceRotDeg: null,
        mode: 'flight',
      };
    }

    if (t <= schedule.tAscendStart) {
      const swirlSpan = Math.max(0.08, schedule.tAscendStart - schedule.tGeminiArr);
      const swirlU = clamp((t - schedule.tGeminiArr) / swirlSpan, 0, 1);
      const pt = evalGeminiSwirlPoint(cIdx, swirlU);
      return {
        visible: true,
        x: pt.x,
        y: pt.y,
        depthSin: Math.sin(pt.ang),
        popScale: 1,
        classicBlend: 0,
        clickScale: 1,
        forceRotDeg: null,
        mode: 'swirl',
      };
    }

    const boxAtStart = sampleBoxState(cIdx, schedule.tWorkStart + getBoxFinalLayout()[cIdx].dragStart * schedule.workDragDur);
    const tGrab = boxAtStart.tDrag0;

    if (t <= tGrab) {
      const ascendSpan = Math.max(0.15, tGrab - schedule.tAscendStart);
      const rawU = clamp((t - schedule.tAscendStart) / ascendSpan, 0, 1);
      const swirlEnd = evalGeminiSwirlPoint(cIdx, 1);

      const swirlOmega = (prof.swirlTurns * Math.PI * 2) / Math.max(0.08, schedule.geminiSwirlDur);
      const slope0 = swirlOmega * ascendSpan;  
      const totalSpin = Math.max(prof.ascendTurns * Math.PI * 2, slope0 * 0.72);
      const spinDelta = slope0 * rawU + (totalSpin - slope0) * rawU * rawU * (3 - 2 * rawU);
      const spinAng = swirlEnd.ang + spinDelta;

      const rShrink = smoothstep(0.0, 0.56, rawU);
      const curRX = lerp(swirlEnd.rX, visHalfW * 0.14, rShrink);
      const curRY = lerp(swirlEnd.rY, visHalfH * 0.07, rShrink);

      const climbU = ASCEND_CURSOR_CURVE.progress(rawU);  
      const fanBlend = smoothstep(0.60, 1.0, rawU);

      const spiralX = Math.cos(spinAng) * curRX;
      const spiralY = lerp(0, wsCenterY, climbU) + Math.sin(spinAng) * curRY;

      const x = lerp(spiralX, boxAtStart.gripX, fanBlend);
      const y = lerp(spiralY, boxAtStart.gripY, fanBlend);

      return {
        visible: true,
        x,
        y,
        depthSin: Math.sin(spinAng) * (1 - fanBlend),
        popScale: 1,
        classicBlend: smoothstep(0.74, 1.0, rawU),
        clickScale: evalClickScale(t - (tGrab - 0.04), 0.13),
        forceRotDeg: null,
        mode: 'ascend',
      };
    }

    const box = sampleBoxState(cIdx, t);

    if (t <= box.tDrag1) {
      const pressU = evalClickScale(t - box.tDrag0, 0.14);
      return {
        visible: true,
        x: box.gripX,
        y: box.gripY,
        depthSin: 0,
        popScale: 1,
        classicBlend: 1,
        clickScale: 0.92 * pressU,
        forceRotDeg: null,
        mode: 'drag',
      };
    }

    if (t < box.tTweak0) {
      const pauseDur = Math.max(0.05, box.tTweak0 - box.tDrag1);
      const u = clamp((t - box.tDrag1) / pauseDur, 0, 1);
      const hoverX = box.gripX + Math.sin(u * Math.PI) * visHalfW * (cIdx === 1 ? -0.05 : 0.05);
      const hoverY = box.gripY + Math.sin(u * Math.PI) * visHalfH * 0.04;
      return {
        visible: true,
        x: hoverX,
        y: hoverY,
        depthSin: 0,
        popScale: 1,
        classicBlend: 1,
        clickScale: lerp(0.92, 1.0, smoothstep(0, 0.35, u)),
        forceRotDeg: null,
        mode: 'hover_work',
      };
    }

    if (t <= box.tTweak1) {
      const press = evalClickScale(t - box.tTweak0, 0.13);
      return {
        visible: true,
        x: box.gripX,
        y: box.gripY,
        depthSin: 0,
        popScale: 1,
        classicBlend: 1,
        clickScale: 0.92 * press,
        forceRotDeg: null,
        mode: 'tweak',
      };
    }

    if (t <= box.tPark1) {
      const parkDur = Math.max(0.08, box.tPark1 - box.tTweak1);
      const rawU = clamp((t - box.tTweak1) / parkDur, 0, 1);
      const u = PARK_CURVE.progress(rawU);
      const ctrl = makeArcControlPoint(
        { x: box.gripX, y: box.gripY },
        { x: box.parkX, y: box.parkY },
        cIdx === 1 ? -0.18 : 0.16,
      );
      const ev = evalQuadBezier({ x: box.gripX, y: box.gripY }, ctrl, { x: box.parkX, y: box.parkY }, u);
      return {
        visible: true,
        x: ev.x,
        y: ev.y,
        depthSin: 0,
        popScale: 1,
        classicBlend: 1,
        clickScale: lerp(0.92, 1.0, smoothstep(0, 0.3, rawU)),
        forceRotDeg: null,
        mode: 'park',
      };
    }

    const play = getOutroPlayTimings();
    const meta = boxMetas[cIdx];

    if (cIdx === 0) {
      const hlStartPt = localToBoxWorld(box, meta.hlLeftWorld, 0);
      const hlEndPt = localToBoxWorld(box, meta.hlRightWorld, 0);
      const watchPt = { x: -visHalfW * 0.78, y: wsCenterY + visHalfH * 0.78 };

      if (t < play.hlApproach0) {
        return { visible: true, x: box.parkX, y: box.parkY, depthSin: 0, popScale: 1, classicBlend: 1, clickScale: 1, forceRotDeg: null, mode: 'play_wait' };
      }
      if (t < play.hlPress0) {
        const u = CURSOR_CURVES.approach.progress(clamp((t - play.hlApproach0) / Math.max(0.05, play.hlPress0 - play.hlApproach0), 0, 1));
        const ctrl = makeArcControlPoint({ x: box.parkX, y: box.parkY }, hlStartPt, -0.26);
        const ev = evalQuadBezier({ x: box.parkX, y: box.parkY }, ctrl, hlStartPt, u);
        return { visible: true, x: ev.x, y: ev.y, depthSin: 0, popScale: 1, classicBlend: 1, clickScale: 1, forceRotDeg: null, mode: 'play_move' };
      }
      if (t < play.hlDrag0) {
        const u = clamp((t - play.hlPress0) / Math.max(0.02, play.hlDrag0 - play.hlPress0), 0, 1);
        return { visible: true, x: hlStartPt.x, y: hlStartPt.y, depthSin: 0, popScale: 1, classicBlend: 1, clickScale: lerp(1.0, 0.88, u), forceRotDeg: null, mode: 'play_press' };
      }
      if (t <= play.hlDrag1) {
        const u = HIGHLIGHT_DRAG_CURVE.progress(clamp((t - play.hlDrag0) / Math.max(0.04, play.hlDrag1 - play.hlDrag0), 0, 1));
        return {
          visible: true,
          x: lerp(hlStartPt.x, hlEndPt.x, u),
          y: lerp(hlStartPt.y, hlEndPt.y, u),
          depthSin: 0,
          popScale: 1,
          classicBlend: 1,
          clickScale: 0.90,
          forceRotDeg: null,
          mode: 'play_hl',
        };
      }
      if (t <= play.hlRelease1) {
        const u = clamp((t - play.hlDrag1) / Math.max(0.02, play.hlRelease1 - play.hlDrag1), 0, 1);
        return { visible: true, x: hlEndPt.x, y: hlEndPt.y, depthSin: 0, popScale: 1, classicBlend: 1, clickScale: lerp(0.90, 1.0, u), forceRotDeg: null, mode: 'play_release' };
      }
      if (t <= play.hlDrift1) {
        const u = PARK_CURVE.progress(clamp((t - play.hlRelease1) / Math.max(0.05, play.hlDrift1 - play.hlRelease1), 0, 1));
        const ctrl = makeArcControlPoint(hlEndPt, watchPt, 0.22);
        const ev = evalQuadBezier(hlEndPt, ctrl, watchPt, u);
        return { visible: true, x: ev.x, y: ev.y, depthSin: 0, popScale: 1, classicBlend: 1, clickScale: 1, forceRotDeg: null, mode: 'play_move' };
      }
      const dt = t - play.hlDrift1;
      const wx = watchPt.x + Math.sin(dt * 1.8) * visHalfW * 0.055;
      const wy = watchPt.y + Math.cos(dt * 1.4) * visHalfH * 0.045;
      return { visible: true, x: wx, y: wy, depthSin: 0, popScale: 1, classicBlend: 1, clickScale: 1, forceRotDeg: null, mode: 'play_roam' };
    }

    const box2Now = sampleBoxState(2, t);
    const box2CornerPt = localToBoxWorld(box2Now, boxMetas[2].worldW * 0.44, -boxMetas[2].worldH * 0.08);
    const indigoAdmirePt = { x: Math.min(visHalfW * 0.62, box2Now.parkX + visHalfW * 0.04), y: box2Now.parkY + visHalfH * 0.02 };
    const indigoDodgePt = { x: Math.min(visHalfW * 0.72, indigoAdmirePt.x + visHalfW * 0.10), y: Math.max(wsCenterY - visHalfH * 0.70, indigoAdmirePt.y - visHalfH * 0.10) };

    if (cIdx === 2) {
      if (t < play.tiltGrabApproach) {
        return { visible: true, x: box.parkX, y: box.parkY, depthSin: 0, popScale: 1, classicBlend: 1, clickScale: 1, forceRotDeg: null, mode: 'play_wait' };
      }
      if (t < play.tiltGrabStart) {
        const u = CURSOR_CURVES.approach.progress(clamp((t - play.tiltGrabApproach) / Math.max(0.04, play.tiltGrabStart - play.tiltGrabApproach), 0, 1));
        const ctrl = makeArcControlPoint({ x: box.parkX, y: box.parkY }, box2CornerPt, -0.18);
        const ev = evalQuadBezier({ x: box.parkX, y: box.parkY }, ctrl, box2CornerPt, u);
        return { visible: true, x: ev.x, y: ev.y, depthSin: 0, popScale: 1, classicBlend: 1, clickScale: 1, forceRotDeg: null, mode: 'play_move' };
      }
      if (t <= play.tiltDragEnd) {
        const press = evalClickScale(t - play.tiltGrabStart, 0.13);
        return { visible: true, x: box2CornerPt.x, y: box2CornerPt.y, depthSin: 0, popScale: 1, classicBlend: 1, clickScale: 0.90 * press, forceRotDeg: null, mode: 'play_tilt' };
      }
      if (t <= play.tiltReleaseEnd) {
        const u = PARK_CURVE.progress(clamp((t - play.tiltDragEnd) / Math.max(0.05, play.tiltReleaseEnd - play.tiltDragEnd), 0, 1));
        const ctrl = makeArcControlPoint(box2CornerPt, indigoAdmirePt, 0.16);
        const ev = evalQuadBezier(box2CornerPt, ctrl, indigoAdmirePt, u);
        return { visible: true, x: ev.x, y: ev.y, depthSin: 0, popScale: 1, classicBlend: 1, clickScale: lerp(0.90, 1.0, smoothstep(0, 0.35, u)), forceRotDeg: null, mode: 'play_move' };
      }
      if (t < play.attackBonk) {
        const dt = t - play.tiltReleaseEnd;
        return {
          visible: true,
          x: indigoAdmirePt.x + Math.sin(dt * 2.4) * visHalfW * 0.012,
          y: indigoAdmirePt.y + Math.cos(dt * 2.0) * visHalfH * 0.014,
          depthSin: 0,
          popScale: 1,
          classicBlend: 1,
          clickScale: 1,
          forceRotDeg: null,
          mode: 'play_admire',
        };
      }
      if (t <= play.attackRecoilEnd) {
        const rawU = clamp((t - play.attackBonk) / Math.max(0.05, play.attackRecoilEnd - play.attackBonk), 0, 1);
        const u = CURSOR_CURVES.approach.progress(rawU);
        const ctrl = makeArcControlPoint(indigoAdmirePt, indigoDodgePt, -0.25);
        const ev = evalQuadBezier(indigoAdmirePt, ctrl, indigoDodgePt, u);
        const wobbleDeg = Math.sin(rawU * Math.PI * 3.0) * Math.exp(-rawU * 2.5) * 36;
        const squash = 1.0 - 0.16 * Math.sin(Math.PI * clamp(rawU / 0.25, 0, 1));
        return {
          visible: true,
          x: ev.x,
          y: ev.y,
          depthSin: 0,
          popScale: 1,
          classicBlend: 1,
          clickScale: squash,
          forceRotDeg: wobbleDeg,
          mode: 'play_bonked',
        };
      }
      const counterU = clamp((t - play.attackRecoilEnd) / Math.max(0.05, play.attackCounterEnd - play.attackRecoilEnd), 0, 1);
      const feint = Math.sin(Math.PI * counterU);
      const dtEnd = Math.max(0, t - play.attackCounterEnd);
      return {
        visible: true,
        x: indigoDodgePt.x + visHalfW * 0.07 * feint + Math.sin(dtEnd * 2.2) * visHalfW * 0.015,
        y: indigoDodgePt.y + visHalfH * 0.13 * feint + Math.cos(dtEnd * 1.9) * visHalfH * 0.015,
        depthSin: 0,
        popScale: 1,
        classicBlend: 1,
        clickScale: 1,
        forceRotDeg: -26 * feint,
        mode: 'play_counter',
      };
    }

    const orangeHomePt = { x: box.parkX, y: box.parkY };
    const windupPt = { x: Math.min(visHalfW * 0.74, orangeHomePt.x + visHalfW * 0.06), y: orangeHomePt.y + visHalfH * 0.14 };
    const bonkTargetPt = { x: indigoAdmirePt.x + visHalfW * 0.025, y: indigoAdmirePt.y + visHalfH * 0.045 };
    const smugPt = { x: Math.min(visHalfW * 0.70, orangeHomePt.x + visHalfW * 0.03), y: orangeHomePt.y + visHalfH * 0.06 };

    if (t < play.attackStart) {
      const dt = t - box.tPark1;
      return {
        visible: true,
        x: orangeHomePt.x + Math.sin(dt * 2.1) * visHalfW * 0.015,
        y: orangeHomePt.y + Math.cos(dt * 1.7) * visHalfH * 0.018,
        depthSin: 0,
        popScale: 1,
        classicBlend: 1,
        clickScale: 1,
        forceRotDeg: null,
        mode: 'play_wait',
      };
    }
    if (t < play.attackWindupEnd) {
      const u = smoothstep(0, 1, (t - play.attackStart) / Math.max(0.04, play.attackWindupEnd - play.attackStart));
      return {
        visible: true,
        x: lerp(orangeHomePt.x, windupPt.x, u),
        y: lerp(orangeHomePt.y, windupPt.y, u),
        depthSin: 0,
        popScale: 1,
        classicBlend: 1,
        clickScale: lerp(1.0, 0.90, u),
        forceRotDeg: lerp(0, -18, u),
        mode: 'play_windup',
      };
    }
    if (t <= play.attackBonk) {
      const u = CURSOR_CURVES.strike.progress(clamp((t - play.attackWindupEnd) / Math.max(0.04, play.attackBonk - play.attackWindupEnd), 0, 1));
      const ctrl = makeArcControlPoint(windupPt, bonkTargetPt, 0.16);
      const ev = evalQuadBezier(windupPt, ctrl, bonkTargetPt, u);
      return {
        visible: true,
        x: ev.x,
        y: ev.y,
        depthSin: 0,
        popScale: 1,
        classicBlend: 0.2,  
        clickScale: 1.04,
        forceRotDeg: null,
        mode: 'play_strike',
      };
    }
    if (t <= play.attackRecoilEnd) {
      const u = PARK_CURVE.progress(clamp((t - play.attackBonk) / Math.max(0.05, play.attackRecoilEnd - play.attackBonk), 0, 1));
      const ctrl = makeArcControlPoint(bonkTargetPt, smugPt, -0.22);
      const ev = evalQuadBezier(bonkTargetPt, ctrl, smugPt, u);
      const pop = evalClickScale(t - play.attackBonk, 0.12);
      return {
        visible: true,
        x: ev.x,
        y: ev.y,
        depthSin: 0,
        popScale: 1,
        classicBlend: smoothstep(0.15, 0.85, u),
        clickScale: pop,
        forceRotDeg: null,
        mode: 'play_rebound',
      };
    }
    const dtSmug = t - play.attackRecoilEnd;
    return {
      visible: true,
      x: smugPt.x + Math.sin(dtSmug * 2.5) * visHalfW * 0.018,
      y: smugPt.y + Math.cos(dtSmug * 2.1) * visHalfH * 0.020,
      depthSin: 0,
      popScale: 1,
      classicBlend: 1,
      clickScale: 1,
      forceRotDeg: null,
      mode: 'play_smug',
    };
  }

  function sampleCursorFull(cIdx, t) {
    const cur = evalRawCursorPos(cIdx, t);
    if (!cur.visible) {
      return { ...cur, vx: 0, vy: 0, tiltDegCanvas: 0 };
    }

    const taps = [-0.024, -0.012, 0, 0.012, 0.024];
    const weights = [0.14, 0.23, 0.26, 0.23, 0.14];
    const eps = 0.006;
    let vx = 0;
    let vy = 0;
    let wSum = 0;

    for (let i = 0; i < taps.length; i += 1) {
      const ts = clamp(t + taps[i], 0, schedule.durationSec);
      const tA = Math.max(0, ts - eps);
      const tB = Math.min(schedule.durationSec + 0.05, ts + eps);
      const pA = evalRawCursorPos(cIdx, tA);
      const pB = evalRawCursorPos(cIdx, tB);
      if (!pA.visible || !pB.visible) continue;
      const dt = Math.max(1e-4, tB - tA);
      vx += ((pB.x - pA.x) / dt) * weights[i];
      vy += ((pB.y - pA.y) / dt) * weights[i];
      wSum += weights[i];
    }

    if (wSum > 1e-4) {
      vx /= wSum;
      vy /= wSum;
    }

    const speed = Math.hypot(vx, vy);
    const velDegYUp = speed > 0.08 ? (Math.atan2(vy, vx) * 180) / Math.PI : ARROW_NATURAL_TIP_DEG;
    const tangentTiltCanvas = wrapDeg(ARROW_NATURAL_TIP_DEG - velDegYUp);

    const adaptiveTiltCanvas = computeAdaptiveTiltDeg({
      vx,
      vy,
      refSpeed: visHalfW * 1.8,
      tier: cur.mode === 'drag' || cur.mode === 'play_strike' ? 'approach' : 'subtle',
      maxTiltDeg: cur.mode === 'drag' ? 24 : 16,
      coordSystem: 'canvas2d',
    });

    let tiltDegCanvas = lerpAngleDeg(tangentTiltCanvas, adaptiveTiltCanvas, cur.classicBlend);
    if (cur.forceRotDeg != null) {
      tiltDegCanvas = cur.forceRotDeg;
    }

    return {
      ...cur,
      vx,
      vy,
      tiltDegCanvas,
    };
  }

  function evalRawCameraTarget(t) {
    if (t <= schedule.tGeminiArr) {
      const flightSpan = Math.max(0.25, schedule.tGeminiArr - schedule.tFlightStart);
      const u = clamp((t - schedule.tFlightStart) / flightSpan, 0, 1);
      const followBlend = smoothstep(0.12, 0.32, u);
      const arriveLock = smoothstep(0.82, 1.0, u);

      let cx = 0;
      let cy = 0;
      let visCount = 0;
      for (let i = 0; i < 3; i += 1) {
        const p = evalRawCursorPos(i, t);
        if (p.visible) {
          cx += p.x;
          cy += p.y;
          visCount += 1;
        }
      }
      const sp = evalWallSpine(WALL_SPINE_CURVE.progress(u));
      if (visCount > 0) {
        cx /= visCount;
        cy /= visCount;
      } else {
        cx = sp.x;
        cy = sp.y;
      }

      const trackX = lerp(sp.x, cx, 0.50);
      const trackY = lerp(sp.y, cy, 0.50);

      const x = lerp(lerp(dsPosX, trackX, followBlend), 0, arriveLock);
      const y = lerp(lerp(-dsPosY, trackY, followBlend), 0, arriveLock);
      return { x, y };
    }

    if (t <= schedule.tAscendStart) {
      let cx = 0;
      let cy = 0;
      for (let i = 0; i < 3; i += 1) {
        const p = evalRawCursorPos(i, t);
        cx += p.x;
        cy += p.y;
      }
      cx /= 3;
      cy /= 3;
      return { x: cx * 0.20, y: cy * 0.20 };
    }

    if (t <= schedule.tWorkStart + 0.18) {
      const camLagStart = schedule.tAscendStart + Math.min(0.16, schedule.ascendDur * 0.14);
      const camSpan = Math.max(0.2, (schedule.tWorkStart + 0.14) - camLagStart);
      const u = clamp((t - camLagStart) / camSpan, 0, 1);
      const ease = ASCEND_CAM_CURVE.progress(u);

      let cx = 0;
      for (let i = 0; i < 3; i += 1) cx += evalRawCursorPos(i, t).x;
      cx /= 3;
      const swayX = cx * 0.18 * Math.sin(Math.PI * u);

      return {
        x: swayX,
        y: lerp(0, wsCenterY, ease),
      };
    }

    const followStrength = clamp(Number(params.camFollowStrength ?? 0.0), 0, 0.9);
    if (followStrength <= 0.001) {
      return { x: 0, y: wsCenterY };
    }

    let sumW = 0;
    let focusX = 0;
    let focusY = 0;
    for (let i = 0; i < 3; i += 1) {
      const c = evalRawCursorPos(i, t);
      const b = sampleBoxState(i, t);
      let w = 0.25;
      if (c.mode === 'drag') w = 1.6;
      else if (c.mode === 'tweak') w = 1.3;
      else if (c.mode === 'park') w = 0.55;
      const px = b.visible ? lerp(b.x, c.x, 0.45) : c.x;
      const py = b.visible ? lerp(b.y, c.y, 0.45) : c.y;
      focusX += px * w;
      focusY += py * w;
      sumW += w;
    }
    if (sumW > 1e-4) {
      focusX /= sumW;
      focusY /= sumW;
    } else {
      focusX = 0;
      focusY = wsCenterY;
    }

    const settleCenterBlend = smoothstep(schedule.tSettle - 0.55, schedule.tSettle + 0.35, t);
    const activeWeight = followStrength * (1 - settleCenterBlend);
    return {
      x: clamp(focusX, -visHalfW * 0.55, visHalfW * 0.55) * activeWeight,
      y: wsCenterY + clamp(focusY - wsCenterY, -visHalfH * 0.48, visHalfH * 0.48) * activeWeight,
    };
  }

  function sampleCameraPos(t) {
    if (t <= 0.001) {
      return { x: dsPosX, y: -dsPosY };
    }
    const lookback = 0.90;
    const tStart = Math.max(0, t - lookback);
    const span = t - tStart;
    if (span < 1e-5) return evalRawCameraTarget(t);

    const subHz = 120;
    const steps = Math.max(1, Math.round(span * subHz));
    const dt = span / steps;

    const omega = 13.5;
    const stiffness = omega * omega;
    const damping = 2.0 * omega * 0.96;

    const p0 = evalRawCameraTarget(tStart);
    const eps = 1 / subHz;
    const pNext = evalRawCameraTarget(Math.min(schedule.durationSec, tStart + eps));

    let x = p0.x;
    let y = p0.y;
    let vx = (pNext.x - p0.x) / eps;
    let vy = (pNext.y - p0.y) / eps;

    for (let i = 1; i <= steps; i += 1) {
      const ti = tStart + i * dt;
      const target = evalRawCameraTarget(ti);
      const ax = stiffness * (target.x - x) - damping * vx;
      const ay = stiffness * (target.y - y) - damping * vy;
      vx += ax * dt;
      vy += ay * dt;
      x += vx * dt;
      y += vy * dt;
    }

    const startLock = smoothstep(0.0, 0.08, t);
    return {
      x: lerp(dsPosX, x, startLock),
      y: lerp(-dsPosY, y, startLock),
    };
  }

  function worldToScreen(wx, wy, camX, camY) {
    return {
      x: (0.5 + (wx - camX) / (visHalfW * 2)) * width,
      y: (0.5 - (wy - camY) / (visHalfH * 2)) * height,
    };
  }

  function drawTrackedCenteredText(ctx, str, cx, cy, trackingPx) {
    const chars = Array.from(str);
    if (!chars.length) return;
    const widths = chars.map((ch) => ctx.measureText(ch).width);
    const totalW = widths.reduce((a, b) => a + b, 0) + trackingPx * Math.max(0, chars.length - 1);
    let x = cx - totalW * 0.5;
    ctx.textAlign = 'left';
    for (let i = 0; i < chars.length; i += 1) {
      ctx.fillText(chars[i], x, cy);
      x += widths[i] + trackingPx;
    }
  }

  function drawTextBox(ctx, meta, state, camX, camY) {
    if (!state.visible || state.alpha <= 0.005) return;
    const pt = worldToScreen(state.x, state.y, camX, camY);
    const borderPx = Math.max(2, Number(params.boxBorderWidth ?? 4.5) * (height / 1080));

    ctx.save();
    ctx.globalAlpha = clamp(state.alpha, 0, 1);
    ctx.translate(pt.x, pt.y);
    ctx.rotate((state.rotDeg * Math.PI) / 180);
    ctx.scale(state.scale, state.scale);

    const hw = meta.boxW * 0.5;
    const hh = meta.boxH * 0.5;

    ctx.fillStyle = '#000000';
    ctx.fillRect(-hw, -hh, meta.boxW, meta.boxH);

    if (state.hlPop > 0.01) {
      const curRight = lerp(meta.hlLeftPx, meta.hlRightPx, state.hlProgress);
      const hlW = Math.max(0, curRight - meta.hlLeftPx);
      const topY = meta.hlTopPx;
      const botY = topY + meta.hlHeightPx;
      const barW = Math.max(2.5, meta.fontPx * 0.048);
      const handleR = Math.max(4.5, meta.fontPx * 0.092) * state.hlPop;

      ctx.save();
      ctx.globalAlpha = clamp(state.alpha * state.hlPop, 0, 1);
      if (hlW > 1) {
        ctx.fillStyle = 'rgba(47, 129, 247, 0.34)';
        ctx.fillRect(meta.hlLeftPx, topY, hlW, meta.hlHeightPx);
      }
      ctx.fillStyle = '#2f81f7';
      ctx.fillRect(meta.hlLeftPx - barW * 0.5, topY, barW, meta.hlHeightPx);
      ctx.beginPath();
      ctx.arc(meta.hlLeftPx, topY, handleR, 0, Math.PI * 2);
      ctx.fill();
      if (state.hlProgress > 0.02) {
        ctx.fillRect(curRight - barW * 0.5, topY, barW, meta.hlHeightPx);
        ctx.beginPath();
        ctx.arc(curRight, botY, handleR, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    ctx.lineWidth = borderPx;
    ctx.strokeStyle = meta.accentColor;
    ctx.lineJoin = 'miter';
    ctx.strokeRect(-hw, -hh, meta.boxW, meta.boxH);

    ctx.fillStyle = '#ffffff';
    ctx.font = `${meta.weight} ${meta.fontPx}px ${FONT_STACK}`;
    ctx.textBaseline = 'middle';
    drawTrackedCenteredText(ctx, meta.text, 0, meta.fontPx * 0.03, meta.tracking);

    ctx.restore();
  }

  function drawBonkSpark(ctx, t, camX, camY) {
    const play = getOutroPlayTimings();
    const dt = t - play.attackBonk;
    if (dt < 0 || dt > 0.24) return;
    const u = clamp(dt / 0.24, 0, 1);
    const box2Now = sampleBoxState(2, t);
    const sparkWorld = {
      x: Math.min(visHalfW * 0.62, box2Now.parkX + visHalfW * 0.04) + visHalfW * 0.015,
      y: box2Now.parkY + visHalfH * 0.035,
    };
    const pt = worldToScreen(sparkWorld.x, sparkWorld.y, camX, camY);
    const r0 = height * (0.014 + 0.036 * smoothstep(0, 1, u));
    const r1 = height * (0.032 + 0.052 * (1 - Math.pow(1 - u, 2.2)));
    const alpha = 1 - smoothstep(0.35, 1.0, u);

    ctx.save();
    ctx.translate(pt.x, pt.y);
    ctx.globalAlpha = alpha;
    ctx.lineCap = 'round';
    ctx.lineWidth = Math.max(2.5, height * 0.0042);

    const angles = [-2.55, -1.75, -0.85, 0.25, 1.35];
    for (let i = 0; i < angles.length; i += 1) {
      const a = angles[i];
      ctx.strokeStyle = i % 2 === 0 ? '#ffffff' : '#d97757';
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
      ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1);
      ctx.stroke();
    }
    ctx.restore();
  }

  function computeTagOffsetPx(cur, cursorPxH, boxW, boxH) {
    const classicX = cursorPxH * 0.52 + boxW * 0.5;
    const classicY = cursorPxH * 0.54 + boxH * 0.5;

    if (cur.classicBlend >= 0.999) {
      return { offX: classicX, offY: classicY };
    }

    const tipCanvasRad = ((cur.tiltDegCanvas - ARROW_NATURAL_TIP_DEG) * Math.PI) / 180;
    const tailX = -Math.cos(tipCanvasRad);
    const tailY = -Math.sin(tipCanvasRad);
    const roamX = tailX * (cursorPxH * 0.54 + boxW * 0.44);
    const roamY = tailY * (cursorPxH * 0.54 + boxH * 0.46);

    return {
      offX: lerp(roamX, classicX, cur.classicBlend),
      offY: lerp(roamY, classicY, cur.classicBlend),
    };
  }

  function drawCursorTagPill(ctx, centerX, centerY, theme, cursorPxH, alpha = 1) {
    const label = theme.label;
    const fontSize = Math.round(cursorPxH * 0.32);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = `600 ${fontSize}px ${FONT_STACK}`;
    const textW = ctx.measureText(label).width;
    const boxH = Math.round(cursorPxH * 0.573);
    const padX = Math.round(cursorPxH * 0.235);
    const boxW = Math.max(Math.round(cursorPxH * 0.92), Math.round(textW + padX * 2));
    const radius = Math.round(boxH * 0.22);

    const x = centerX - boxW * 0.5;
    const y = centerY - boxH * 0.5;

    ctx.shadowColor = 'rgba(0, 0, 0, 0.42)';
    ctx.shadowBlur = Math.round(cursorPxH * 0.16);
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = Math.round(cursorPxH * 0.055);
    roundRectPath(ctx, x, y, boxW, boxH, radius);
    ctx.fillStyle = theme.accentColor;
    ctx.fill();

    ctx.shadowColor = 'transparent';
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, centerX, centerY + 1);
    ctx.restore();
  }

  function measureTagBoxPx(ctx, theme, cursorPxH) {
    const fontSize = Math.round(cursorPxH * 0.32);
    ctx.font = `600 ${fontSize}px ${FONT_STACK}`;
    const textW = ctx.measureText(theme.label).width;
    const boxH = Math.round(cursorPxH * 0.573);
    const padX = Math.round(cursorPxH * 0.235);
    const boxW = Math.max(Math.round(cursorPxH * 0.92), Math.round(textW + padX * 2));
    return { boxW, boxH };
  }

  function evaluateSigns(t, shimmer) {
    const baseTime = 12.0 + t;

    geminiSign.updateAt(baseTime, (time, _segIdx, groupIdx) => ({
      power: 1.0 * subtleLiveHum(time, groupIdx + 1),
      drawProgress: 1,
    }));

    deepseekSign.updateAt(baseTime, (time, segIdx, groupIdx) => {
      let p = 1.0 * subtleLiveHum(time, groupIdx + 7);
      if (shimmer.active) {
        const segSeed = detHash(groupIdx * 19.3 + segIdx * 7.1 + Math.floor(t * 30));
        const jitter = 1.0 + (segSeed - 0.5) * 2.0 * shimmer.jitterAmt;
        p = Math.max(0.65, p * shimmer.flickerMult * jitter);
      }
      return { power: p, drawProgress: 1 };
    });
  }

  function renderAt(tSec) {
    const t = clamp(tSec, 0, schedule.durationSec);

    const shimmer = computeShimmerState(t);
    const cam = sampleCameraPos(t);
    const finalCamX = cam.x;
    const finalCamY = cam.y;

    const blackoutU = smoothstep(visHalfH * 1.15, wsCenterY - visHalfH * 0.45, finalCamY);
    const renderer = engine.renderer;

    if (blackoutU < 0.999) {
      const coolWeight = smoothstep(dsPosX * 0.15, dsPosX * 0.85, finalCamX);
      applyBlendedMood(coolWeight, blackoutU);

      engine.camera.position.set(finalCamX, finalCamY, fixedCamZ);
      engine.camera.lookAt(finalCamX, finalCamY, 0);
      engine.camera.rotation.z = 0;

      unlitWallGrazingLight.position.set(finalCamX - 2.4, finalCamY + 3.0, fixedCamZ * 0.35);

      evaluateSigns(t, shimmer);
      const wallFade = 1 - blackoutU;
      geminiLights.updateFromSign(geminiSign, seg02Params.wallLightIntensity * wallFade, 9.2);
      deepseekLights.updateFromSign(
        deepseekSign,
        seg02Params.wallLightIntensity * 1.22 * shimmer.lightMult * wallFade,
        9.4,
      );

      engine.updateOpticalSettings({
        bloomIntensity: seg02Params.bloomIntensity + shimmer.bloomAdd,
        exposure: 1.08,
      });

      engine.renderComposite(t);
    } else {
      renderer.setRenderTarget(null);
      renderer.setClearColor(0x000000, 1);
      renderer.clear(true, true, true);
    }

    const ctx = overlay.ctx;
    ctx.clearRect(0, 0, width, height);

    if (blackoutU > 0.001 && blackoutU < 0.999) {
      ctx.fillStyle = `rgba(0, 0, 0, ${blackoutU.toFixed(4)})`;
      ctx.fillRect(0, 0, width, height);
    }

    if (t >= schedule.tWorkStart - 0.25) {
      for (let bIdx = 0; bIdx < 3; bIdx += 1) {
        const bState = sampleBoxState(bIdx, t);
        drawTextBox(ctx, boxMetas[bIdx], bState, finalCamX, finalCamY);
      }
      drawBonkSpark(ctx, t, finalCamX, finalCamY);
    }

    const baseCursorH = height * 0.0921 * clamp(Number(params.cursorScale ?? 1.0), 0.65, 1.50);
    const cursorStates = [];
    for (let cIdx = 0; cIdx < 3; cIdx += 1) {
      const st = sampleCursorFull(cIdx, t);
      if (st.visible) {
        cursorStates.push({ cIdx, st });
      }
    }
    cursorStates.sort((a, b) => (a.st.depthSin - b.st.depthSin) || (a.cIdx - b.cIdx));

    for (const { cIdx, st } of cursorStates) {
      const theme = CURSOR_THEMES[cIdx];
      const depthScale = 1.0 + st.depthSin * 0.11;
      const cursorPxH = baseCursorH * st.popScale * depthScale;
      const scr = worldToScreen(st.x, st.y, finalCamX, finalCamY);

      const { boxW, boxH } = measureTagBoxPx(ctx, theme, cursorPxH);
      const startLagSec = schedule.tFlightStart + ENTRY_OFFSETS[cIdx];

      const laggedTagPx = evaluateLaggedTagAnchor(
        (tSample) => {
          const s = sampleCursorFull(cIdx, tSample);
          const cCam = sampleCameraPos(tSample);
          const sPx = worldToScreen(s.x, s.y, cCam.x, cCam.y);
          const sH = baseCursorH * s.popScale * (1.0 + s.depthSin * 0.11);
          const off = computeTagOffsetPx(s, sH, boxW, boxH);
          return { x: sPx.x + off.offX, y: sPx.y + off.offY };
        },
        t,
        {
          startSec: startLagSec,
          stiffness: st.classicBlend > 0.5 ? 280 : 480,
          damping: st.classicBlend > 0.5 ? 26 : 38,
          lookbackSec: 0.36,
          subHz: 120,
        },
      );

      drawCursorTagPill(ctx, laggedTagPx.x, laggedTagPx.y, theme, cursorPxH, 1);

      drawPoolCursor(ctx, {
        kind: 'arrow',
        x: scr.x,
        y: scr.y,
        size: cursorPxH,
        tiltDeg: st.tiltDegCanvas,
        scale: st.clickScale,
        shadow: true,
        outerColor: '#ffffff',
        innerColor: theme.accentColor,
      });
    }

    overlay.texture.needsUpdate = true;

    const prevAutoClear = renderer.autoClear;
    renderer.autoClear = false;
    renderer.setRenderTarget(null);
    renderer.render(overlay.scene, overlay.camera);
    renderer.autoClear = prevAutoClear;
  }

  return {
    renderAt,
    getMeta() {
      return { durationSec: schedule.durationSec };
    },
  };
}
