import * as THREE from 'three';
import { createCubicBezier } from '../../shared/motion-curves.js';
import {
  NeonEngine,
  NeonSign,
  NEON_COLOR_PRESETS,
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

export const DEFAULT_PARAMS = {
  wallPadding: 1.28,

  geminiDropScreens: 0.85,
  geminiMoveDur: 1.026,
  geminiIgniteOffset: 0.033,
  geminiIgniteDur: 1.0,
  geminiHoldDur: 1.5,

  cutNoNoDur: 0.662,
  cutNotMeDur: 0.332,
  cutItsDur: 0.893,
  cardFontScale: 1.0,

  deepseekOffsetXScreens: 1.08,
  deepseekOffsetYScreens: 0.78,
  deepseekMoveDur: 1.786,
  deepseekSnapDelay: -0.067,
  deepseekIgniteDur: 0.65,
  deepseekHoldDur: 2.1,
  whaleScale: 2.1,
  whaleGap: 1.47,

  tubeRadius: 0.056,
  bloomIntensity: 0.8,
  wallLightIntensity: 7.4,
  wallNormalDepth: 1.35,
  unlitWallRim: 0.45,
};

const DOWN_WHIP_IN_CURVE = createCubicBezier(0.06, 0.86, 0.18, 1.0);
const WALL_PAN_CURVE = createCubicBezier(0.68, 0.0, 0.16, 1.0);

function snapFps(sec, fps) {
  return Math.round(sec * fps) / fps;
}

function subtleLiveHum(time, seed) {
  const slow = (detNoise1D(time * 2.2 + seed * 17.3) - 0.5) * 0.022;
  const micro = (detNoise1D(time * 26.0 + seed * 41.7) - 0.5) * 0.010;
  return 1.0 + slow + micro;
}

function geminiNaturalFlicker(localT, seed) {
  if (localT <= 0) return 0;

  const p1End = 0.050 + detHash(seed * 3.1) * 0.026;
  if (localT < p1End) {
    const env = smoothstep(0, 0.014, localT) * (1 - smoothstep(p1End - 0.014, p1End, localT));
    return 0.72 * env;
  }

  const gap1End = p1End + 0.036 + detHash(seed * 7.3) * 0.034;
  if (localT < gap1End) return 0.03;

  let lockStart = gap1End;
  if (detHash(seed * 11.7) > 0.38) {
    const p2End = gap1End + 0.040 + detHash(seed * 5.9) * 0.020;
    if (localT < p2End) return 0.88;
    const gap2End = p2End + 0.026 + detHash(seed * 13.1) * 0.020;
    if (localT < gap2End) return 0.08;
    lockStart = gap2End;
  }

  const sinceLock = localT - lockStart;
  const rise = smoothstep(0, 0.044, sinceLock);
  const overshoot = Math.exp(-sinceLock * 9.0) * 0.22 * rise;
  return rise + overshoot;
}

function deepseekSnapIgnition(localT, seed, tubeDur = 0.28) {
  if (localT <= 0) return 0;

  const d = Math.max(0.06, tubeDur);
  const p1End = d * (0.17 + detHash(seed * 4.7) * 0.07);
  if (localT < p1End) {
    const env = smoothstep(0, p1End * 0.35, localT) * (1 - smoothstep(p1End * 0.72, p1End, localT));
    return 0.64 * env;
  }

  const gap1End = p1End + d * (0.14 + detHash(seed * 8.3) * 0.08);
  if (localT < gap1End) return 0.04;

  let lockStart = gap1End;
  if (d >= 0.18 && detHash(seed * 13.1) > 0.35) {
    const p2End = gap1End + d * (0.14 + detHash(seed * 6.1) * 0.06);
    if (localT < p2End) return 0.86;
    const gap2End = p2End + d * (0.09 + detHash(seed * 15.7) * 0.06);
    if (localT < gap2End) return 0.09;
    lockStart = gap2End;
  }

  const sinceSnap = localT - lockStart;
  const riseDur = Math.max(0.024, d * 0.22);
  const rise = smoothstep(0, riseDur, sinceSnap);
  const overshoot = Math.exp(-sinceSnap * (3.6 / Math.max(0.08, d))) * 0.32 * rise;
  return rise + overshoot;
}

function createFlatTitleCardOverlay(width, height) {
  const cardCanvas = document.createElement('canvas');
  cardCanvas.width = width;
  cardCanvas.height = height;
  const ctx = cardCanvas.getContext('2d');

  const texture = new THREE.CanvasTexture(cardCanvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = false;

  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const geo = new THREE.PlaneGeometry(2, 2);
  const mat = new THREE.MeshBasicMaterial({
    map: texture,
    toneMapped: false,
    depthTest: false,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  scene.add(mesh);

  let lastKey = '';

  function drawTrackedCenteredText(context, str, cx, cy, trackingPx) {
    if (!str) return;
    const chars = Array.from(str);
    const widths = chars.map((ch) => context.measureText(ch).width);
    const totalW = widths.reduce((a, b) => a + b, 0) + trackingPx * Math.max(0, chars.length - 1);
    let x = cx - totalW * 0.5;
    context.textAlign = 'left';
    for (let i = 0; i < chars.length; i += 1) {
      context.fillText(chars[i], x, cy);
      x += widths[i] + trackingPx;
    }
    context.textAlign = 'center';
  }

  function draw(text, fontScale = 1.0, animOpts = null) {
    const animStep = animOpts && animOpts.animateEllipsis
      ? Math.round(clamp(animOpts.localT / Math.max(0.05, animOpts.totalDur), 0, 1) * 180)
      : -1;
    const key = `${text}|${cardCanvas.width}x${cardCanvas.height}|${fontScale.toFixed(3)}|${animStep}`;
    if (key === lastKey) return;
    lastKey = key;

    const w = cardCanvas.width;
    const h = cardCanvas.height;
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, w, h);

    const basePx = Math.round(h * 0.215 * fontScale);
    ctx.fillStyle = '#ffffff';
    ctx.font = `900 ${basePx}px "Video Sans", -apple-system, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const tracking = -basePx * 0.022;
    const centerY = h * 0.5 + basePx * 0.02;

    if (animOpts && animOpts.animateEllipsis && text.endsWith('...')) {
      const chars = Array.from(text);
      const widths = chars.map((ch) => ctx.measureText(ch).width);
      const totalW = widths.reduce((a, b) => a + b, 0) + tracking * Math.max(0, chars.length - 1);
      const dotStartIdx = chars.length - 3;
      const localT = Math.max(0, animOpts.localT || 0);
      const totalDur = Math.max(0.15, animOpts.totalDur || 0.85);
      const dotStarts = [totalDur * 0.14, totalDur * 0.35, totalDur * 0.56];
      const dotPopDur = Math.min(0.15, totalDur * 0.18);

      let x = w * 0.5 - totalW * 0.5;
      ctx.textAlign = 'left';
      for (let i = 0; i < chars.length; i += 1) {
        if (i < dotStartIdx) {
          ctx.fillStyle = '#ffffff';
          ctx.fillText(chars[i], x, centerY);
        } else {
          const dIdx = i - dotStartIdx;
          const dt = localT - dotStarts[dIdx];
          if (dt > 0) {
            const u = clamp(dt / Math.max(0.04, dotPopDur), 0, 1);
            const popScale = 1 - Math.pow(1 - u, 3) + Math.sin(Math.PI * u) * 0.18 * (1 - u * 0.4);
            const alpha = smoothstep(0, 0.32, u);
            const liftY = -basePx * 0.085 * Math.sin(Math.PI * u) * (1 - u * 0.35);
            const cxDot = x + widths[i] * 0.5;
            const cyDot = centerY + basePx * 0.24;

            ctx.save();
            ctx.globalAlpha = alpha;
            ctx.translate(cxDot, cyDot + liftY);
            ctx.scale(popScale, popScale);
            ctx.fillStyle = '#ffffff';
            ctx.textAlign = 'center';
            ctx.fillText(chars[i], 0, -basePx * 0.24);
            ctx.restore();
          }
        }
        x += widths[i] + tracking;
      }
      ctx.textAlign = 'center';
    } else {
      drawTrackedCenteredText(ctx, text, w * 0.5, centerY, tracking);
    }
    texture.needsUpdate = true;
  }

  function resize(newW, newH) {
    if (cardCanvas.width === newW && cardCanvas.height === newH) return;
    cardCanvas.width = newW;
    cardCanvas.height = newH;
    lastKey = '';
  }

  function dispose() {
    texture.dispose();
    geo.dispose();
    mat.dispose();
  }

  return { scene, camera, draw, resize, dispose };
}

function buildSchedule(params, fps) {
  const geminiMoveEnd = snapFps(Math.max(0.2, params.geminiMoveDur), fps);
  const geminiIgniteStart = snapFps(Math.max(0.067, geminiMoveEnd + params.geminiIgniteOffset), fps);
  const geminiIgniteEnd = snapFps(geminiIgniteStart + Math.max(0.2, params.geminiIgniteDur), fps);

  const cut1Start = snapFps(geminiIgniteEnd + Math.max(0.3, params.geminiHoldDur), fps);
  const cut2Start = snapFps(cut1Start + Math.max(0.167, params.cutNoNoDur), fps);
  const cut3Start = snapFps(cut2Start + Math.max(0.167, params.cutNotMeDur), fps);

  const dsEnterStart = snapFps(cut3Start + Math.max(0.2, params.cutItsDur), fps);
  const dsMoveEnd = snapFps(dsEnterStart + Math.max(0.2, params.deepseekMoveDur), fps);
  const dsSnapStart = snapFps(dsMoveEnd + params.deepseekSnapDelay, fps);
  const dsIgniteEnd = snapFps(dsSnapStart + Math.max(0.067, params.deepseekIgniteDur), fps);
  const durationSec = snapFps(dsIgniteEnd + Math.max(0.6, params.deepseekHoldDur), fps);

  return {
    geminiMoveEnd,
    geminiIgniteStart,
    geminiIgniteEnd,
    cut1Start,
    cut2Start,
    cut3Start,
    dsEnterStart,
    dsMoveEnd,
    dsSnapStart,
    dsIgniteEnd,
    durationSec,
  };
}

export async function createSegment({ canvas, width, height, fps = 30 }) {
  let params = { ...DEFAULT_PARAMS };
  try {
    const res = await fetch(`/video/segments/seg02/params.json?v=${Date.now()}`, { cache: 'no-store' });
    if (res.ok) {
      const saved = await res.json();
      params = { ...DEFAULT_PARAMS, ...saved };
    }
  } catch {
  }

  let schedule = buildSchedule(params, fps);

  const engine = new NeonEngine({
    canvas,
    width,
    height,
    pixelRatio: 1,
    preserveDrawingBuffer: true,
    optical: {
      exposure: 1.08,
      bloomIntensity: params.bloomIntensity,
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
  engine.scene.background = new THREE.Color(0x020204);

  const studioWall = createNeonStudioWall({
    width: 112,
    height: 72,
    wallZ: -0.38,
    repeatX: 12.8,
    repeatY: 8.2,
    normalScale: params.wallNormalDepth,
    lightCount: 0,  
  });
  studioWall.mesh.position.set(10, -4, studioWall.wallZ);
  engine.scene.add(studioWall.mesh);

  const unlitWallGrazingLight = new THREE.PointLight(0xffd2ae, params.unlitWallRim * 2.4, 22.0, 1.85);
  engine.scene.add(unlitWallGrazingLight);

  const titleCards = createFlatTitleCardOverlay(width, height);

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

  let geminiSign = null;
  let deepseekSign = null;
  let geminiStandoffs = null;
  let deepseekStandoffs = null;

  let fixedCamZ = 14.0;
  let visHalfW = 5.7;
  let visHalfH = 4.3;
  let geminiStartY = 7.4;
  let dsPosX = 12.6;
  let dsPosY = 6.8;

  const warmBg = new THREE.Color(0x030202);
  const coolBg = new THREE.Color(0x020308);
  const warmAmbient = new THREE.Color(0x1c100a);
  const coolAmbient = new THREE.Color(0x0b1224);
  const warmKey = new THREE.Color(0xffc088);
  const coolKey = new THREE.Color(0x6e9eff);
  const warmRim = new THREE.Color(0xff5a18);
  const coolRim = new THREE.Color(0x1848ff);
  const warmGrazing = new THREE.Color(0xffc99e);
  const coolGrazing = new THREE.Color(0x88b2ff);

  function applyBlendedMood(coolWeight) {
    const w = clamp(coolWeight, 0, 1);
    engine.scene.background.copy(warmBg).lerp(coolBg, w);
    engine.ambientLight.color.copy(warmAmbient).lerp(coolAmbient, w);
    engine.ambientLight.intensity = lerp(0.22, 0.24, w);
    engine.keyLight.color.copy(warmKey).lerp(coolKey, w);
    engine.keyLight.intensity = lerp(0.40, 0.42, w);
    engine.rimLight.color.copy(warmRim).lerp(coolRim, w);
    engine.rimLight.intensity = lerp(0.32, 0.36, w);
    unlitWallGrazingLight.color.copy(warmGrazing).lerp(coolGrazing, w);
    unlitWallGrazingLight.intensity = params.unlitWallRim * lerp(2.4, 2.6, w);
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

  function updateWallLayout() {
    if (!geminiSign || !deepseekSign) return;

    const gZ = engine.computeSignDistance(geminiSign, params.wallPadding);
    const dZ = engine.computeSignDistance(deepseekSign, params.wallPadding);
    fixedCamZ = Math.max(gZ, dZ);

    const vFovRad = THREE.MathUtils.degToRad(engine.camera.fov);
    visHalfH = fixedCamZ * Math.tan(vFovRad * 0.5);
    visHalfW = visHalfH * engine.camera.aspect;

    const gSize = new THREE.Vector3();
    const dSize = new THREE.Vector3();
    geminiSign.boundingBox.getSize(gSize);
    deepseekSign.boundingBox.getSize(dSize);

    const fullFrameW = visHalfW * 2;
    const fullFrameH = visHalfH * 2;

    const minDropY = visHalfH + gSize.y * 0.5 + 0.65;
    geminiStartY = Math.max(minDropY, fullFrameH * params.geminiDropScreens);

    const minClearX = visHalfW + gSize.x * 0.5 + 1.6;
    const minClearY = visHalfH + gSize.y * 0.5 + 1.2;
    dsPosX = Math.max(minClearX, fullFrameW * params.deepseekOffsetXScreens);
    dsPosY = Math.max(minClearY, fullFrameH * params.deepseekOffsetYScreens);

    geminiGroup.position.set(0, 0, 0);
    deepseekGroup.position.set(dsPosX, -dsPosY, 0);
    studioWall.mesh.position.set(dsPosX * 0.5, (geminiStartY - dsPosY) * 0.5, studioWall.wallZ);
  }

  function rebuildSigns() {
    if (geminiSign) {
      geminiGroup.remove(geminiSign.root);
      geminiSign.dispose();
    }
    if (geminiStandoffs) {
      geminiGroup.remove(geminiStandoffs.group);
      geminiStandoffs.dispose();
    }
    if (deepseekSign) {
      deepseekGroup.remove(deepseekSign.root);
      deepseekSign.dispose();
    }
    if (deepseekStandoffs) {
      deepseekGroup.remove(deepseekStandoffs.group);
      deepseekStandoffs.dispose();
    }

    const tubeOptions = buildTubeOptions(params.tubeRadius);

    geminiSign = new NeonSign(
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
    geminiStandoffs = buildSignStandoffs(geminiSign, studioWall.wallZ, 1);
    geminiGroup.add(geminiStandoffs.group);
    geminiLights.configureForSign(geminiSign, 0xff4c08);

    const whaleRadius = params.tubeRadius * 0.90;
    deepseekSign = new NeonSign(
      [
        {
          type: 'shape',
          shape: 'deepseekWhale',
          x: -params.whaleGap,
          y: 0.06,
          size: params.whaleScale,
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
    deepseekStandoffs = buildSignStandoffs(deepseekSign, studioWall.wallZ, 1);
    deepseekGroup.add(deepseekStandoffs.group);
    deepseekLights.configureForSign(deepseekSign, 0x0b44ff);

    updateWallLayout();
  }

  rebuildSigns();

  function evaluateGeminiSign(t) {
    const startT = schedule.geminiIgniteStart;
    const span = Math.max(0.25, schedule.geminiIgniteEnd - startT - 0.28);

    geminiSign.updateAt(t, (time, _segIdx, groupIdx, totalGroups) => {
      if (time < startT) {
        return { power: 0, drawProgress: 1 };
      }
      let gStart;
      if (groupIdx === 0) {
        gStart = startT;
      } else {
        const norm = (groupIdx - 1) / Math.max(1, totalGroups - 2);
        gStart = startT + 0.14 + norm * span + detHash(groupIdx * 9.3) * 0.055;
      }
      let p = geminiNaturalFlicker(time - gStart, groupIdx + 3.7);
      if (time > gStart + 0.34) {
        p *= subtleLiveHum(time, groupIdx + 1);
      }
      return { power: p, drawProgress: 1 };
    });
  }

  const FLICKER_PRELUDE_DUR = 1.467;

  function computeOverloadState(t) {
    const startT = schedule.durationSec - FLICKER_PRELUDE_DUR;
    if (t < startT) {
      return {
        active: false,
        inOverload: false,
        u: 0,
        flickerMult: 1,
        tubeJitterAmt: 0,
        bloomAdd: 0,
        exposureAdd: 0,
        lightMult: 1,
        flashAlpha: 0,
        shakeX: 0,
        shakeY: 0,
      };
    }

    const dt = t - startT;  
    const uAll = clamp(dt / FLICKER_PRELUDE_DUR, 0, 1);

    let flickerMult = 1.0;
    let tubeJitterAmt = 0.03;

    const windows = [
      [0.18, 0.36, 0.76, 1.09],
      [0.74, 0.96, 0.72, 1.12],
    ];

    for (let i = 0; i < windows.length; i += 1) {
      const [w0, w1, dip, peak] = windows[i];
      if (dt >= w0 && dt <= w1) {
        const wu = (dt - w0) / (w1 - w0);
        const dipEnv = Math.sin(Math.PI * clamp(wu / 0.45, 0, 1));
        const peakEnv = Math.sin(Math.PI * clamp((wu - 0.38) / 0.62, 0, 1));
        flickerMult = 1.0 - (1.0 - dip) * dipEnv * (wu < 0.48 ? 1 : 0) + (peak - 1.0) * peakEnv * (wu >= 0.38 ? 1 : 0);
        tubeJitterAmt = 0.07;
        break;
      }
    }

    const tailSettle = smoothstep(FLICKER_PRELUDE_DUR - 0.25, FLICKER_PRELUDE_DUR, dt);
    flickerMult = lerp(flickerMult, 1.0, tailSettle);
    tubeJitterAmt = lerp(tubeJitterAmt, 0.02, tailSettle);

    const bloomAdd = Math.max(0, (flickerMult - 1.0) * 0.35);
    const lightMult = lerp(1.0, flickerMult, 0.65);

    return {
      active: true,
      inOverload: false,
      u: uAll * 0.15,
      flickerMult,
      tubeJitterAmt,
      bloomAdd,
      exposureAdd: 0,
      lightMult,
      flashAlpha: 0,
      shakeX: 0,
      shakeY: 0,
    };
  }

  const flashOverlayScene = new THREE.Scene();
  const flashOverlayCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const flashOverlayGeo = new THREE.PlaneGeometry(2, 2);
  const flashOverlayMat = new THREE.MeshBasicMaterial({
    color: 0x9ec5ff,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
    depthTest: false,
    depthWrite: false,
  });
  const flashOverlayMesh = new THREE.Mesh(flashOverlayGeo, flashOverlayMat);
  flashOverlayScene.add(flashOverlayMesh);

  function evaluateDeepSeekSign(t, overload) {
    const snapT = schedule.dsSnapStart;
    const totalDur = Math.max(0.067, schedule.dsIgniteEnd - snapT);
    const staggerSpan = totalDur * 0.56;
    const tubeDur = Math.max(0.06, totalDur * 0.48);

    deepseekSign.updateAt(t, (time, segIdx, groupIdx, totalGroups, tag) => {
      if (time < snapT) {
        return { power: 0, drawProgress: 1 };
      }
      const isWhale = tag && tag.startsWith('ds-whale');
      let groupDelay;
      if (isWhale) {
        groupDelay = Math.min(0.24, segIdx * 0.055) * staggerSpan;
      } else {
        const norm = (groupIdx - 1) / Math.max(1, totalGroups - 2);
        const jitter = (detHash(groupIdx * 13.7 + 1.9) - 0.5) * 0.16;
        groupDelay = clamp(0.18 + norm * 0.78 + jitter, 0.08, 1.0) * staggerSpan;
      }
      const gStart = snapT + groupDelay;
      let p = deepseekSnapIgnition(time - gStart, groupIdx + 11.3 + segIdx * 0.7, tubeDur);
      if (time > gStart + tubeDur * 1.05) {
        p *= subtleLiveHum(time, groupIdx + 7);
      }
      if (overload && overload.active) {
        const segSeed = detHash(groupIdx * 19.3 + segIdx * 7.1 + Math.floor(time * 30));
        const segJitter = 1.0 + (segSeed - 0.5) * 2.0 * overload.tubeJitterAmt;
        p = Math.max(0.02, p * overload.flickerMult * segJitter);
      }
      return { power: p, drawProgress: 1 };
    });
  }

  function renderAt(tSec) {
    const t = clamp(tSec, 0, schedule.durationSec);

    if (t >= schedule.cut1Start && t < schedule.dsEnterStart) {
      let text = 'No, no.';
      let animOpts = null;
      if (t >= schedule.cut3Start) {
        text = "It's...";
        animOpts = {
          animateEllipsis: true,
          localT: t - schedule.cut3Start,
          totalDur: schedule.dsEnterStart - schedule.cut3Start,
        };
      } else if (t >= schedule.cut2Start) {
        text = 'Not me.';
      }
      titleCards.draw(text, params.cardFontScale, animOpts);

      const renderer = engine.renderer;
      renderer.setRenderTarget(null);
      renderer.setClearColor(0x000000, 1);
      renderer.clear(true, true, true);
      renderer.render(titleCards.scene, titleCards.camera);
      return;
    }

    geminiGroup.visible = true;
    deepseekGroup.visible = true;

    let camX = 0;
    let camY = 0;

    if (t < schedule.cut1Start) {
      const moveU = clamp(t / Math.max(0.001, schedule.geminiMoveEnd), 0, 1);
      const moveEase = DOWN_WHIP_IN_CURVE.progress(moveU);

      camX = 0;
      camY = lerp(geminiStartY, 0, moveEase);
      applyBlendedMood(0);
    } else {
      const dsLocalT = t - schedule.dsEnterStart;
      const dsMoveDur = Math.max(0.001, schedule.dsMoveEnd - schedule.dsEnterStart);
      const dsMoveU = clamp(dsLocalT / dsMoveDur, 0, 1);
      const dsEase = WALL_PAN_CURVE.progress(dsMoveU);

      camX = lerp(0, dsPosX, dsEase);
      camY = lerp(0, -dsPosY, dsEase);
      applyBlendedMood(smoothstep(0.15, 0.85, dsEase));
    }

    const overload = computeOverloadState(t);

    const finalCamX = camX + overload.shakeX;
    const finalCamY = camY + overload.shakeY;
    engine.camera.position.set(finalCamX, finalCamY, fixedCamZ);
    engine.camera.lookAt(finalCamX, finalCamY, 0);
    engine.camera.rotation.z = 0;

    unlitWallGrazingLight.position.set(finalCamX - 2.4, finalCamY + 3.0, fixedCamZ * 0.35);

    evaluateGeminiSign(t);
    evaluateDeepSeekSign(t, overload);
    geminiLights.updateFromSign(geminiSign, params.wallLightIntensity, 9.2);
    deepseekLights.updateFromSign(deepseekSign, params.wallLightIntensity * 1.22 * overload.lightMult, 9.4 + overload.u * 4.5);

    engine.updateOpticalSettings({
      bloomIntensity: params.bloomIntensity + overload.bloomAdd,
      exposure: 1.08 + overload.exposureAdd,
    });

    engine.renderComposite(t);

    if (overload.flashAlpha > 0.001) {
      const renderer = engine.renderer;
      const prevAutoClear = renderer.autoClear;
      renderer.autoClear = false;
      flashOverlayMat.color.setHex(overload.u > 0.84 ? 0xdbeeff : 0x2b74ff);
      flashOverlayMat.opacity = overload.flashAlpha;
      renderer.setRenderTarget(null);
      renderer.render(flashOverlayScene, flashOverlayCam);
      renderer.autoClear = prevAutoClear;
    }
  }

  return {
    renderAt,
    getMeta() {
      return { durationSec: schedule.durationSec };
    },
  };
}
